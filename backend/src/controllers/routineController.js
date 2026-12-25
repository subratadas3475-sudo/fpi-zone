import { getDatabase } from '../config/db.js';
import {
  DAYS_OF_WEEK,
  DEFAULT_WORKING_DAYS,
  ROUTINE_STATUSES,
  SHIFTS,
} from '../constants/collections.js';
import {
  DuplicateKeyError,
  ValidationError,
  isValidObjectId,
  toObjectId,
} from '../db/validators.js';
import {
  DepartmentModel,
  RoutineModel,
  SemesterModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
  validateRoutine,
} from '../models/index.js';

const ROUTINE_CONFIG_KEY = 'routine_config';

function getSettingsCollection() {
  return getDatabase().collection('settings');
}

export async function getWorkingDays() {
  const doc = await getSettingsCollection().findOne({
    key: ROUTINE_CONFIG_KEY,
  });
  if (
    doc &&
    Array.isArray(doc.workingDays) &&
    doc.workingDays.length > 0
  ) {
    // Return ordered by standard week order (Sunday -> Saturday)
    return DAYS_OF_WEEK.filter((day) => doc.workingDays.includes(day));
  }
  return [...DEFAULT_WORKING_DAYS];
}

function routineLookupStages() {
  return [
    {
      $lookup: {
        from: 'departments',
        localField: 'departmentId',
        foreignField: '_id',
        as: '_department',
      },
    },
    {
      $lookup: {
        from: 'semesters',
        localField: 'semesterId',
        foreignField: '_id',
        as: '_semester',
      },
    },
    {
      $lookup: {
        from: 'subjects',
        localField: 'subjectId',
        foreignField: '_id',
        as: '_subject',
      },
    },
    {
      $lookup: {
        from: 'teachers',
        localField: 'teacherId',
        foreignField: '_id',
        as: '_teacher',
      },
    },
    {
      $project: {
        departmentId: 1,
        semesterId: 1,
        subjectId: 1,
        teacherId: 1,
        session: 1,
        shift: 1,
        dayOfWeek: 1,
        startTime: 1,
        endTime: 1,
        room: 1,
        classType: 1,
        status: 1,
        publishedAt: 1,
        publishedBy: 1,
        createdAt: 1,
        updatedAt: 1,
        department: {
          $cond: [
            { $gt: [{ $size: '$_department' }, 0] },
            {
              _id: { $arrayElemAt: ['$_department._id', 0] },
              code: { $arrayElemAt: ['$_department.code', 0] },
              name: { $arrayElemAt: ['$_department.name', 0] },
            },
            null,
          ],
        },
        semester: {
          $cond: [
            { $gt: [{ $size: '$_semester' }, 0] },
            {
              _id: { $arrayElemAt: ['$_semester._id', 0] },
              number: { $arrayElemAt: ['$_semester.number', 0] },
              name: { $arrayElemAt: ['$_semester.name', 0] },
            },
            null,
          ],
        },
        subject: {
          $cond: [
            { $gt: [{ $size: '$_subject' }, 0] },
            {
              _id: { $arrayElemAt: ['$_subject._id', 0] },
              code: { $arrayElemAt: ['$_subject.code', 0] },
              name: { $arrayElemAt: ['$_subject.name', 0] },
              subjectType: { $arrayElemAt: ['$_subject.subjectType', 0] },
            },
            null,
          ],
        },
        teacher: {
          $cond: [
            { $gt: [{ $size: '$_teacher' }, 0] },
            {
              _id: { $arrayElemAt: ['$_teacher._id', 0] },
              teacherId: { $arrayElemAt: ['$_teacher.teacherId', 0] },
              name: { $arrayElemAt: ['$_teacher.name', 0] },
              designation: { $arrayElemAt: ['$_teacher.designation', 0] },
            },
            null,
          ],
        },
      },
    },
  ];
}

async function findRoutineWithRelations(objectId) {
  const docs = await RoutineModel.getCollection()
    .aggregate([{ $match: { _id: objectId } }, ...routineLookupStages()])
    .toArray();
  return docs[0] || null;
}

async function assertReferencesExist({
  departmentId,
  semesterId,
  subjectId,
  teacherId,
}) {
  const [department, semester, subject, teacher] = await Promise.all([
    DepartmentModel.findById(departmentId),
    SemesterModel.findById(semesterId),
    SubjectModel.findById(subjectId),
    TeacherModel.findById(teacherId),
  ]);

  const errors = [];
  if (!department) {
    errors.push({ field: 'departmentId', message: 'Department not found.' });
  }
  if (!semester) {
    errors.push({ field: 'semesterId', message: 'Semester not found.' });
  }
  if (!subject) {
    errors.push({ field: 'subjectId', message: 'Subject not found.' });
  }
  if (!teacher) {
    errors.push({ field: 'teacherId', message: 'Teacher not found.' });
  }

  if (errors.length > 0) {
    throw new ValidationError('Invalid routine references.', errors);
  }
}

/**
 * Checks for overlapping schedules across:
 * 1) Teacher (same teacher, session, day, overlapping time)
 * 2) Room (same room, session, day, overlapping time)
 * 3) Class/Batch (same dept, semester, session, shift, day, overlapping time)
 */
async function assertNoSchedulingConflicts(data, { excludeId = null } = {}) {
  const baseMatch = {
    session: data.session,
    dayOfWeek: data.dayOfWeek,
    status: { $ne: 'inactive' },
    startTime: { $lt: data.endTime },
    endTime: { $gt: data.startTime },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  };

  const [teacherConflicts, roomConflicts, classConflicts] = await Promise.all([
    RoutineModel.getCollection()
      .aggregate([
        { $match: { ...baseMatch, teacherId: data.teacherId } },
        { $limit: 1 },
        ...routineLookupStages(),
      ])
      .toArray(),
    RoutineModel.getCollection()
      .aggregate([
        { $match: { ...baseMatch, room: data.room } },
        { $limit: 1 },
        ...routineLookupStages(),
      ])
      .toArray(),
    RoutineModel.getCollection()
      .aggregate([
        {
          $match: {
            ...baseMatch,
            departmentId: data.departmentId,
            semesterId: data.semesterId,
            shift: data.shift,
          },
        },
        { $limit: 1 },
        ...routineLookupStages(),
      ])
      .toArray(),
  ]);

  const errors = [];

  if (teacherConflicts[0]) {
    const c = teacherConflicts[0];
    errors.push({
      field: 'teacherId',
      message: `Teacher conflict: ${c.teacher?.name || 'Teacher'} is already assigned to ${c.subject?.code || 'a class'} (${c.startTime}–${c.endTime}) in room ${c.room} on ${c.dayOfWeek}.`,
    });
  }

  if (roomConflicts[0]) {
    const c = roomConflicts[0];
    errors.push({
      field: 'room',
      message: `Room conflict: Room ${data.room} is already booked for ${c.department?.code || ''} ${c.semester?.name || ''} — ${c.subject?.code || 'a class'} (${c.startTime}–${c.endTime}) on ${c.dayOfWeek}.`,
    });
  }

  if (classConflicts[0]) {
    const c = classConflicts[0];
    errors.push({
      field: 'startTime',
      message: `Class conflict: ${c.department?.code || ''} ${c.semester?.name || ''} (${data.shift} shift) already has ${c.subject?.code || 'a class'} from ${c.startTime}–${c.endTime} on ${c.dayOfWeek}.`,
    });
  }

  if (errors.length > 0) {
    const err = new DuplicateKeyError(errors[0].message);
    err.details = errors;
    throw err;
  }
}

// ---------- ADMIN ENDPOINTS ----------

export async function getRoutineSettings(req, res, next) {
  try {
    const workingDays = await getWorkingDays();
    return res.status(200).json({
      success: true,
      workingDays,
      allDays: DAYS_OF_WEEK,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateRoutineSettings(req, res, next) {
  try {
    const rawDays = req.body?.workingDays;
    if (!Array.isArray(rawDays) || rawDays.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one working day.',
      });
    }

    const normalized = DAYS_OF_WEEK.filter((day) =>
      rawDays.map((d) => String(d).trim().toLowerCase()).includes(day)
    );

    if (normalized.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Working days must be selected from: ${DAYS_OF_WEEK.join(', ')}`,
      });
    }

    await getSettingsCollection().updateOne(
      { key: ROUTINE_CONFIG_KEY },
      {
        $set: {
          key: ROUTINE_CONFIG_KEY,
          workingDays: normalized,
          updatedBy: req.user?._id || null,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Working days updated successfully.',
      workingDays: normalized,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listAdminRoutines(req, res, next) {
  try {
    const filter = {};

    if (req.query.departmentId) {
      if (!isValidObjectId(req.query.departmentId)) {
        return res.status(400).json({ success: false, message: 'Invalid departmentId.' });
      }
      filter.departmentId = toObjectId(req.query.departmentId, 'departmentId');
    }

    if (req.query.semesterId) {
      if (!isValidObjectId(req.query.semesterId)) {
        return res.status(400).json({ success: false, message: 'Invalid semesterId.' });
      }
      filter.semesterId = toObjectId(req.query.semesterId, 'semesterId');
    }

    if (req.query.teacherId) {
      if (!isValidObjectId(req.query.teacherId)) {
        return res.status(400).json({ success: false, message: 'Invalid teacherId.' });
      }
      filter.teacherId = toObjectId(req.query.teacherId, 'teacherId');
    }

    if (req.query.session && String(req.query.session).trim()) {
      filter.session = String(req.query.session).trim();
    }

    if (req.query.shift) {
      if (!SHIFTS.includes(req.query.shift)) {
        return res.status(400).json({ success: false, message: 'Invalid shift filter.' });
      }
      filter.shift = req.query.shift;
    }

    if (req.query.dayOfWeek) {
      if (!DAYS_OF_WEEK.includes(req.query.dayOfWeek)) {
        return res.status(400).json({ success: false, message: 'Invalid day filter.' });
      }
      filter.dayOfWeek = req.query.dayOfWeek;
    }

    if (req.query.status) {
      if (!ROUTINE_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter.' });
      }
      filter.status = req.query.status;
    }

    const [workingDays, routines] = await Promise.all([
      getWorkingDays(),
      RoutineModel.getCollection()
        .aggregate([
          { $match: filter },
          {
            $addFields: {
              _dayIndex: { $indexOfArray: [DAYS_OF_WEEK, '$dayOfWeek'] },
            },
          },
          { $sort: { _dayIndex: 1, startTime: 1, room: 1 } },
          ...routineLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      workingDays,
      count: routines.length,
      routines,
    });
  } catch (error) {
    return next(error);
  }
}

export async function createRoutine(req, res, next) {
  try {
    const validated = validateRoutine(
      {
        ...req.body,
        shift: req.body?.shift || 'first',
        classType: req.body?.classType || 'theory',
        status: req.body?.status || 'draft',
        ...(req.body?.status === 'published' && {
          publishedBy: req.user._id,
          publishedAt: new Date(),
        }),
      },
      { partial: false }
    );

    const workingDays = await getWorkingDays();
    if (!workingDays.includes(validated.dayOfWeek)) {
      throw new ValidationError('Selected day is not a configured working day.', [
        {
          field: 'dayOfWeek',
          message: `"${validated.dayOfWeek}" is disabled in Working Days settings. Enabled days: ${workingDays.join(', ')}.`,
        },
      ]);
    }

    await assertReferencesExist(validated);
    await assertNoSchedulingConflicts(validated);

    const created = await RoutineModel.create(validated);
    const enriched = await findRoutineWithRelations(created._id);

    return res.status(201).json({
      success: true,
      message:
        validated.status === 'published'
          ? 'Routine created and published successfully.'
          : 'Routine saved as draft successfully.',
      routine: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateRoutine(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await RoutineModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Routine not found.' });
    }

    const validated = validateRoutine(req.body, { partial: true });

    const merged = {
      departmentId: validated.departmentId || existing.departmentId,
      semesterId: validated.semesterId || existing.semesterId,
      subjectId: validated.subjectId || existing.subjectId,
      teacherId: validated.teacherId || existing.teacherId,
      session: validated.session || existing.session,
      shift: validated.shift || existing.shift,
      dayOfWeek: validated.dayOfWeek || existing.dayOfWeek,
      startTime: validated.startTime || existing.startTime,
      endTime: validated.endTime || existing.endTime,
      room: validated.room || existing.room,
      status: validated.status || existing.status,
    };

    if (merged.endTime <= merged.startTime) {
      throw new ValidationError('End time must be later than start time.', [
        { field: 'endTime', message: 'endTime must be later than startTime' },
      ]);
    }

    const workingDays = await getWorkingDays();
    if (!workingDays.includes(merged.dayOfWeek)) {
      throw new ValidationError('Selected day is not a configured working day.', [
        {
          field: 'dayOfWeek',
          message: `"${merged.dayOfWeek}" is disabled in Working Days settings.`,
        },
      ]);
    }

    await assertReferencesExist(merged);
    if (merged.status !== 'inactive') {
      await assertNoSchedulingConflicts(merged, { excludeId: objectId });
    }

    if (validated.status === 'published' && existing.status !== 'published') {
      validated.publishedAt = new Date();
      validated.publishedBy = req.user._id;
    }

    await RoutineModel.updateById(objectId, validated);
    const enriched = await findRoutineWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message: 'Routine updated successfully.',
      routine: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

export async function publishRoutine(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await RoutineModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Routine not found.' });
    }

    await assertNoSchedulingConflicts(existing, { excludeId: objectId });

    await RoutineModel.updateById(objectId, {
      status: 'published',
      publishedAt: new Date(),
      publishedBy: req.user._id,
    });

    const enriched = await findRoutineWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message: 'Routine published successfully.',
      routine: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

export async function publishRoutineBatch(req, res, next) {
  try {
    const filter = { status: 'draft' };

    if (req.body?.departmentId) {
      filter.departmentId = toObjectId(req.body.departmentId, 'departmentId');
    }
    if (req.body?.semesterId) {
      filter.semesterId = toObjectId(req.body.semesterId, 'semesterId');
    }
    if (req.body?.session && String(req.body.session).trim()) {
      filter.session = String(req.body.session).trim();
    }
    if (req.body?.shift && SHIFTS.includes(req.body.shift)) {
      filter.shift = req.body.shift;
    }

    const result = await RoutineModel.getCollection().updateMany(filter, {
      $set: {
        status: 'published',
        publishedAt: new Date(),
        publishedBy: req.user._id,
        updatedAt: new Date(),
      },
    });

    return res.status(200).json({
      success: true,
      message:
        result.modifiedCount > 0
          ? `Published ${result.modifiedCount} draft routine(s) successfully.`
          : 'No draft routines matched the selected filter.',
      publishedCount: result.modifiedCount,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteRoutine(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const deleted = await RoutineModel.deleteById(objectId);

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Routine not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Routine deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
}

// ---------- TEACHER ENDPOINT ----------

export async function getTeacherRoutines(req, res, next) {
  try {
    const teacher =
      (await TeacherModel.findOne({ userId: toObjectId(req.user.id, 'userId') })) ||
      (await TeacherModel.findByEmail(req.user.email));

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const workingDays = await getWorkingDays();
    const routines = await RoutineModel.getCollection()
      .aggregate([
        {
          $match: {
            teacherId: teacher._id,
            status: 'published',
          },
        },
        {
          $addFields: {
            _dayIndex: { $indexOfArray: [DAYS_OF_WEEK, '$dayOfWeek'] },
          },
        },
        { $sort: { _dayIndex: 1, startTime: 1 } },
        ...routineLookupStages(),
      ])
      .toArray();

    return res.status(200).json({
      success: true,
      workingDays,
      teacher: {
        _id: teacher._id,
        teacherId: teacher.teacherId,
        name: teacher.name,
        designation: teacher.designation,
      },
      count: routines.length,
      routines,
    });
  } catch (error) {
    return next(error);
  }
}

// ---------- STUDENT ENDPOINT ----------

export async function getStudentRoutines(req, res, next) {
  try {
    const student =
      (await StudentModel.findOne({ userId: toObjectId(req.user.id, 'userId') })) ||
      (await StudentModel.findByEmail(req.user.email));

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found for this account.',
      });
    }

    const [workingDays, department, semester, routines] = await Promise.all([
      getWorkingDays(),
      DepartmentModel.findById(student.departmentId),
      SemesterModel.findById(student.semesterId),
      RoutineModel.getCollection()
        .aggregate([
          {
            $match: {
              departmentId: student.departmentId,
              semesterId: student.semesterId,
              session: student.session,
              status: 'published',
            },
          },
          {
            $addFields: {
              _dayIndex: { $indexOfArray: [DAYS_OF_WEEK, '$dayOfWeek'] },
            },
          },
          { $sort: { _dayIndex: 1, startTime: 1 } },
          ...routineLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      workingDays,
      student: {
        _id: student._id,
        studentId: student.studentId,
        name: student.name,
        roll: student.roll,
        session: student.session,
        departmentCode: department?.code || null,
        departmentName: department?.name || null,
        semesterName: semester?.name || null,
      },
      count: routines.length,
      routines,
    });
  } catch (error) {
    return next(error);
  }
}
