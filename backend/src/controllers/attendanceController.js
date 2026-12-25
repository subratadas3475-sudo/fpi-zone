import { ATTENDANCE_STATUSES } from '../constants/collections.js';
import {
  DuplicateKeyError,
  ValidationError,
  isValidObjectId,
  normalizeDateOnly,
  toObjectId,
} from '../db/validators.js';
import {
  AttendanceModel,
  DepartmentModel,
  RoutineModel,
  SemesterModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
} from '../models/index.js';
import { parsePagination } from '../utils/queryHelpers.js';

const MARKABLE_STATUSES = ['present', 'absent', 'late'];

function toDateOnlyString(dateValue) {
  if (!dateValue) return null;
  const d = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function getTodayDhakaDateString() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return parts; // YYYY-MM-DD
}

function computeAttendanceStats(counts = {}) {
  const presentCount = counts.present || 0;
  const absentCount = counts.absent || 0;
  const lateCount = counts.late || 0;
  const excusedCount = counts.excused || 0;
  const totalClasses = presentCount + absentCount + lateCount + excusedCount;
  const attendedCount = presentCount + lateCount + excusedCount;
  const attendancePercentage =
    totalClasses > 0
      ? Number(((attendedCount / totalClasses) * 100).toFixed(1))
      : 0;

  return {
    totalClasses,
    presentCount,
    absentCount,
    lateCount,
    ...(excusedCount > 0 && { excusedCount }),
    attendancePercentage,
  };
}

async function resolveTeacher(user) {
  return (
    (await TeacherModel.findOne({ userId: toObjectId(user.id, 'userId') })) ||
    (await TeacherModel.findByEmail(user.email))
  );
}

async function resolveStudent(user) {
  return (
    (await StudentModel.findOne({ userId: toObjectId(user.id, 'userId') })) ||
    (await StudentModel.findByEmail(user.email))
  );
}

/**
 * Returns the unique set of active Subject ObjectIds assigned to the teacher
 * via teacher.assignedSubjects OR active published class routines.
 */
async function getTeacherAllowedSubjectIds(teacher) {
  const idMap = new Map();

  for (const id of teacher.assignedSubjects || []) {
    idMap.set(id.toString(), id);
  }

  const routineSubjectRows = await RoutineModel.getCollection()
    .aggregate([
      { $match: { teacherId: teacher._id, status: 'published' } },
      { $group: { _id: '$subjectId' } },
    ])
    .toArray();

  for (const row of routineSubjectRows) {
    if (row?._id) idMap.set(row._id.toString(), row._id);
  }

  return Array.from(idMap.values());
}

async function assertTeacherAssignedToSubject(teacher, subjectId) {
  const allowedIds = await getTeacherAllowedSubjectIds(teacher);
  const allowedSet = new Set(allowedIds.map((id) => id.toString()));
  if (!allowedSet.has(subjectId.toString())) {
    const error = new Error(
      'Access denied. You can only manage attendance for your assigned subjects.'
    );
    error.statusCode = 403;
    throw error;
  }
}

function buildDateFilter(query = {}) {
  if (query.date && String(query.date).trim()) {
    return normalizeDateOnly(String(query.date).trim(), 'date');
  }
  const range = {};
  if (query.from && String(query.from).trim()) {
    range.$gte = normalizeDateOnly(String(query.from).trim(), 'from');
  }
  if (query.to && String(query.to).trim()) {
    range.$lte = normalizeDateOnly(String(query.to).trim(), 'to');
  }
  return Object.keys(range).length > 0 ? range : null;
}

async function aggregateStats(matchFilter) {
  const rows = await AttendanceModel.getCollection()
    .aggregate([
      { $match: matchFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])
    .toArray();

  const counts = {};
  for (const row of rows) {
    counts[row._id] = row.count;
  }
  return computeAttendanceStats(counts);
}

function attendanceDetailLookupStages() {
  return [
    {
      $lookup: {
        from: 'students',
        localField: 'studentId',
        foreignField: '_id',
        as: '_student',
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
      $project: {
        studentId: 1,
        teacherId: 1,
        subjectId: 1,
        departmentId: 1,
        semesterId: 1,
        session: 1,
        date: 1,
        status: 1,
        remarks: 1,
        createdAt: 1,
        updatedAt: 1,
        student: {
          $cond: [
            { $gt: [{ $size: '$_student' }, 0] },
            {
              _id: { $arrayElemAt: ['$_student._id', 0] },
              studentId: { $arrayElemAt: ['$_student.studentId', 0] },
              name: { $arrayElemAt: ['$_student.name', 0] },
              roll: { $arrayElemAt: ['$_student.roll', 0] },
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
            },
            null,
          ],
        },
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
      },
    },
  ];
}

// ---------- TEACHER ENDPOINTS ----------

/**
 * GET /api/teacher/attendance/options
 * Returns only the authenticated teacher's assigned subjects (with department/semester details).
 */
export async function getTeacherAttendanceOptions(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const subjectIds = await getTeacherAllowedSubjectIds(teacher);
    const subjects =
      subjectIds.length > 0
        ? await SubjectModel.getCollection()
            .aggregate([
              { $match: { _id: { $in: subjectIds }, status: 'active' } },
              { $sort: { code: 1 } },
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
                $project: {
                  code: 1,
                  name: 1,
                  credit: 1,
                  subjectType: 1,
                  departmentId: 1,
                  semesterId: 1,
                  departmentCode: {
                    $ifNull: [{ $arrayElemAt: ['$_department.code', 0] }, null],
                  },
                  departmentName: {
                    $ifNull: [{ $arrayElemAt: ['$_department.name', 0] }, null],
                  },
                  semesterName: {
                    $ifNull: [{ $arrayElemAt: ['$_semester.name', 0] }, null],
                  },
                },
              },
            ])
            .toArray()
        : [];

    return res.status(200).json({
      success: true,
      today: getTodayDhakaDateString(),
      subjects,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/teacher/attendance/sheet?subjectId=...&date=YYYY-MM-DD&session=...
 * Returns assigned students for the subject's batch along with any existing attendance for that date.
 */
export async function getTeacherAttendanceSheet(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    if (!req.query.subjectId || !isValidObjectId(req.query.subjectId)) {
      throw new ValidationError('A valid subjectId is required.', [
        { field: 'subjectId', message: 'Please select an assigned subject.' },
      ]);
    }

    const subjectId = toObjectId(req.query.subjectId, 'subjectId');
    await assertTeacherAssignedToSubject(teacher, subjectId);

    const subject = await SubjectModel.findById(subjectId);
    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found.',
      });
    }

    const dateStr = req.query.date || getTodayDhakaDateString();
    const classDate = normalizeDateOnly(dateStr, 'date');

    const studentFilter = {
      departmentId: subject.departmentId,
      semesterId: subject.semesterId,
      status: 'active',
    };
    if (req.query.session && String(req.query.session).trim()) {
      studentFilter.session = String(req.query.session).trim();
    }

    const [department, semester, students, existingRecords, sessions] =
      await Promise.all([
        DepartmentModel.findById(subject.departmentId, {
          projection: { code: 1, name: 1 },
        }),
        SemesterModel.findById(subject.semesterId, {
          projection: { number: 1, name: 1 },
        }),
        StudentModel.findMany(studentFilter, {
          sort: { roll: 1 },
          projection: {
            studentId: 1,
            name: 1,
            roll: 1,
            registrationNumber: 1,
            session: 1,
            photo: 1,
            departmentId: 1,
            semesterId: 1,
          },
        }),
        AttendanceModel.findMany(
          {
            subjectId,
            date: classDate,
            departmentId: subject.departmentId,
            semesterId: subject.semesterId,
          },
          { sort: { studentId: 1 } }
        ),
        StudentModel.getCollection()
          .aggregate([
            {
              $match: {
                departmentId: subject.departmentId,
                semesterId: subject.semesterId,
                status: 'active',
              },
            },
            { $group: { _id: '$session' } },
            { $sort: { _id: 1 } },
          ])
          .toArray()
          .then((docs) => docs.map((d) => d._id).filter(Boolean)),
      ]);

    const recordByStudent = new Map(
      existingRecords.map((rec) => [rec.studentId.toString(), rec])
    );

    const ownedByOtherTeacher = existingRecords.some(
      (rec) => rec.teacherId.toString() !== teacher._id.toString()
    );

    const rows = students.map((student) => {
      const existing = recordByStudent.get(student._id.toString()) || null;
      return {
        student: {
          _id: student._id,
          studentId: student.studentId,
          name: student.name,
          roll: student.roll,
          registrationNumber: student.registrationNumber,
          session: student.session,
          photo: student.photo || null,
        },
        attendanceId: existing?._id || null,
        status: existing?.status || 'present',
        remarks: existing?.remarks || '',
        alreadyRecorded: Boolean(existing),
        recordedByTeacherId: existing?.teacherId || null,
      };
    });

    const summary = existingRecords.length > 0
      ? computeAttendanceStats(
          existingRecords.reduce((acc, rec) => {
            acc[rec.status] = (acc[rec.status] || 0) + 1;
            return acc;
          }, {})
        )
      : computeAttendanceStats({});

    return res.status(200).json({
      success: true,
      date: toDateOnlyString(classDate),
      subject: {
        _id: subject._id,
        code: subject.code,
        name: subject.name,
        departmentId: subject.departmentId,
        semesterId: subject.semesterId,
        departmentCode: department?.code || null,
        departmentName: department?.name || null,
        semesterName: semester?.name || null,
      },
      sessions: sessions.sort(),
      alreadySubmitted: existingRecords.length > 0,
      lockedByAnotherTeacher: ownedByOtherTeacher,
      summary,
      students: rows,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Shared handler for creating (POST) or updating (PUT) class attendance.
 * - POST rejects duplicates (409) if attendance already exists for any student+subject+date.
 * - PUT updates existing records owned by this teacher and prevents editing another teacher's class (403).
 */
async function saveTeacherAttendance(req, res, next, { mode = 'create' } = {}) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const { subjectId: rawSubjectId, date: rawDate, records } = req.body || {};

    if (!rawSubjectId || !isValidObjectId(rawSubjectId)) {
      throw new ValidationError('A valid subjectId is required.', [
        { field: 'subjectId', message: 'Please select an assigned subject.' },
      ]);
    }
    if (!rawDate) {
      throw new ValidationError('Class date is required.', [
        { field: 'date', message: 'Please select a class date.' },
      ]);
    }
    if (!Array.isArray(records) || records.length === 0) {
      throw new ValidationError('At least one student attendance entry is required.', [
        { field: 'records', message: 'No student records provided.' },
      ]);
    }

    const subjectId = toObjectId(rawSubjectId, 'subjectId');
    await assertTeacherAssignedToSubject(teacher, subjectId);

    const subject = await SubjectModel.findById(subjectId);
    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found.',
      });
    }

    const classDate = normalizeDateOnly(rawDate, 'date');

    // Validate unique studentIds inside request payload
    const seenStudentIds = new Set();
    const normalizedEntries = [];
    for (let i = 0; i < records.length; i += 1) {
      const entry = records[i];
      if (!entry?.studentId || !isValidObjectId(entry.studentId)) {
        throw new ValidationError(`Invalid studentId at row ${i + 1}.`);
      }
      if (!MARKABLE_STATUSES.includes(entry.status)) {
        throw new ValidationError(
          `Invalid status "${entry.status}" at row ${i + 1}. Allowed: ${MARKABLE_STATUSES.join(', ')}.`
        );
      }
      const studentObjId = toObjectId(entry.studentId, 'studentId');
      const key = studentObjId.toHexString();
      if (seenStudentIds.has(key)) {
        throw new DuplicateKeyError(
          'Duplicate student entry detected in attendance submission.'
        );
      }
      seenStudentIds.add(key);

      normalizedEntries.push({
        studentId: studentObjId,
        status: entry.status,
        remarks:
          typeof entry.remarks === 'string' && entry.remarks.trim()
            ? entry.remarks.trim().slice(0, 300)
            : null,
      });
    }

    const targetStudentIds = normalizedEntries.map((e) => e.studentId);
    const validStudents = await StudentModel.findMany(
      {
        _id: { $in: targetStudentIds },
        departmentId: subject.departmentId,
        semesterId: subject.semesterId,
      },
      { projection: { _id: 1, session: 1 } }
    );

    if (validStudents.length !== targetStudentIds.length) {
      throw new ValidationError(
        'One or more students do not belong to the selected subject’s department and semester.'
      );
    }

    const studentMap = new Map(
      validStudents.map((s) => [s._id.toString(), s])
    );

    // Check existing records for this subject + date + students
    const existingRecords = await AttendanceModel.findMany({
      studentId: { $in: targetStudentIds },
      subjectId,
      date: classDate,
    });

    if (existingRecords.length > 0) {
      const ownedByOther = existingRecords.some(
        (rec) => rec.teacherId.toString() !== teacher._id.toString()
      );
      if (ownedByOther) {
        return res.status(403).json({
          success: false,
          message:
            'Attendance for this subject and date was already recorded by another teacher and cannot be modified.',
        });
      }

      if (mode === 'create') {
        throw new DuplicateKeyError(
          `Attendance for ${subject.code} on ${toDateOnlyString(classDate)} has already been submitted. Use Update Attendance to modify it.`
        );
      }
    }

    const saved = [];
    for (const entry of normalizedEntries) {
      const student = studentMap.get(entry.studentId.toString());
      const doc = await AttendanceModel.upsertAttendance({
        studentId: entry.studentId,
        teacherId: teacher._id,
        subjectId,
        departmentId: subject.departmentId,
        semesterId: subject.semesterId,
        session: student.session,
        date: classDate,
        status: entry.status,
        remarks: entry.remarks,
      });
      saved.push(doc);
    }

    const summary = computeAttendanceStats(
      saved.reduce((acc, rec) => {
        acc[rec.status] = (acc[rec.status] || 0) + 1;
        return acc;
      }, {})
    );

    return res.status(mode === 'create' ? 201 : 200).json({
      success: true,
      message:
        mode === 'create'
          ? `Attendance submitted for ${saved.length} student(s).`
          : `Attendance updated for ${saved.length} student(s).`,
      date: toDateOnlyString(classDate),
      summary,
      count: saved.length,
    });
  } catch (error) {
    return next(error);
  }
}

export function submitTeacherAttendance(req, res, next) {
  return saveTeacherAttendance(req, res, next, { mode: 'create' });
}

export function updateTeacherAttendance(req, res, next) {
  return saveTeacherAttendance(req, res, next, { mode: 'update' });
}

/**
 * GET /api/teacher/attendance/history
 * Returns attendance history strictly for classes recorded by the authenticated teacher,
 * grouped into class sessions + overall summary stats.
 */
export async function getTeacherAttendanceHistory(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 15 });
    const match = { teacherId: teacher._id };

    if (req.query.subjectId) {
      if (!isValidObjectId(req.query.subjectId)) {
        return res.status(400).json({ success: false, message: 'Invalid subjectId.' });
      }
      const subjectId = toObjectId(req.query.subjectId, 'subjectId');
      await assertTeacherAssignedToSubject(teacher, subjectId);
      match.subjectId = subjectId;
    }

    const dateFilter = buildDateFilter(req.query);
    if (dateFilter) match.date = dateFilter;

    if (req.query.status && ATTENDANCE_STATUSES.includes(req.query.status)) {
      match.status = req.query.status;
    }

    const [summary, sessionDocs, totalRecords, records] = await Promise.all([
      aggregateStats(match),
      AttendanceModel.getCollection()
        .aggregate([
          { $match: match },
          {
            $group: {
              _id: {
                date: '$date',
                subjectId: '$subjectId',
                departmentId: '$departmentId',
                semesterId: '$semesterId',
                session: '$session',
              },
              totalClasses: { $sum: 1 },
              presentCount: {
                $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] },
              },
              absentCount: {
                $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] },
              },
              lateCount: {
                $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] },
              },
              updatedAt: { $max: '$updatedAt' },
            },
          },
          { $sort: { '_id.date': -1, updatedAt: -1 } },
          { $limit: 30 },
          {
            $lookup: {
              from: 'subjects',
              localField: '_id.subjectId',
              foreignField: '_id',
              as: '_subject',
            },
          },
          {
            $lookup: {
              from: 'departments',
              localField: '_id.departmentId',
              foreignField: '_id',
              as: '_department',
            },
          },
          {
            $lookup: {
              from: 'semesters',
              localField: '_id.semesterId',
              foreignField: '_id',
              as: '_semester',
            },
          },
          {
            $project: {
              _id: 0,
              date: '$_id.date',
              subjectId: '$_id.subjectId',
              session: '$_id.session',
              totalClasses: 1,
              presentCount: 1,
              absentCount: 1,
              lateCount: 1,
              updatedAt: 1,
              subjectCode: {
                $ifNull: [{ $arrayElemAt: ['$_subject.code', 0] }, null],
              },
              subjectName: {
                $ifNull: [{ $arrayElemAt: ['$_subject.name', 0] }, null],
              },
              departmentCode: {
                $ifNull: [{ $arrayElemAt: ['$_department.code', 0] }, null],
              },
              semesterName: {
                $ifNull: [{ $arrayElemAt: ['$_semester.name', 0] }, null],
              },
            },
          },
        ])
        .toArray(),
      AttendanceModel.count(match),
      AttendanceModel.getCollection()
        .aggregate([
          { $match: match },
          { $sort: { date: -1, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...attendanceDetailLookupStages(),
        ])
        .toArray(),
    ]);

    const sessions = sessionDocs.map((s) => ({
      ...s,
      date: toDateOnlyString(s.date),
      attendancePercentage:
        s.totalClasses > 0
          ? Number(
              (((s.presentCount + s.lateCount) / s.totalClasses) * 100).toFixed(1)
            )
          : 0,
    }));

    return res.status(200).json({
      success: true,
      summary,
      sessions,
      records: records.map((r) => ({ ...r, date: toDateOnlyString(r.date) })),
      pagination: {
        total: totalRecords,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(totalRecords / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

// ---------- STUDENT ENDPOINT ----------

/**
 * GET /api/student/attendance
 * Students can view ONLY their own attendance records with stats & subject breakdown.
 */
export async function getStudentAttendance(req, res, next) {
  try {
    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found for this account.',
      });
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 15 });
    const match = { studentId: student._id };

    if (req.query.subjectId) {
      if (!isValidObjectId(req.query.subjectId)) {
        return res.status(400).json({ success: false, message: 'Invalid subjectId.' });
      }
      match.subjectId = toObjectId(req.query.subjectId, 'subjectId');
    }

    const dateFilter = buildDateFilter(req.query);
    if (dateFilter) match.date = dateFilter;

    if (req.query.status && ATTENDANCE_STATUSES.includes(req.query.status)) {
      match.status = req.query.status;
    }

    const [
      department,
      semester,
      availableSubjects,
      summary,
      subjectStatsRaw,
      totalRecords,
      records,
    ] = await Promise.all([
      DepartmentModel.findById(student.departmentId, {
        projection: { code: 1, name: 1 },
      }),
      SemesterModel.findById(student.semesterId, {
        projection: { number: 1, name: 1 },
      }),
      SubjectModel.findMany(
        {
          departmentId: student.departmentId,
          semesterId: student.semesterId,
          status: 'active',
        },
        { sort: { code: 1 }, projection: { code: 1, name: 1 } }
      ),
      aggregateStats(match),
      AttendanceModel.getCollection()
        .aggregate([
          {
            $match: {
              studentId: student._id,
              ...(dateFilter ? { date: dateFilter } : {}),
            },
          },
          {
            $group: {
              _id: '$subjectId',
              totalClasses: { $sum: 1 },
              presentCount: {
                $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] },
              },
              absentCount: {
                $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] },
              },
              lateCount: {
                $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] },
              },
            },
          },
          {
            $lookup: {
              from: 'subjects',
              localField: '_id',
              foreignField: '_id',
              as: '_subject',
            },
          },
          {
            $project: {
              _id: 0,
              subjectId: '$_id',
              totalClasses: 1,
              presentCount: 1,
              absentCount: 1,
              lateCount: 1,
              subjectCode: {
                $ifNull: [{ $arrayElemAt: ['$_subject.code', 0] }, '—'],
              },
              subjectName: {
                $ifNull: [{ $arrayElemAt: ['$_subject.name', 0] }, 'Unknown Subject'],
              },
            },
          },
          { $sort: { subjectCode: 1 } },
        ])
        .toArray(),
      AttendanceModel.count(match),
      AttendanceModel.getCollection()
        .aggregate([
          { $match: match },
          { $sort: { date: -1, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...attendanceDetailLookupStages(),
        ])
        .toArray(),
    ]);

    const subjectBreakdown = subjectStatsRaw.map((row) => ({
      ...row,
      attendancePercentage:
        row.totalClasses > 0
          ? Number(
              (((row.presentCount + row.lateCount) / row.totalClasses) * 100).toFixed(1)
            )
          : 0,
    }));

    return res.status(200).json({
      success: true,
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
      subjects: availableSubjects,
      summary,
      subjectBreakdown,
      records: records.map((r) => ({ ...r, date: toDateOnlyString(r.date) })),
      pagination: {
        total: totalRecords,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(totalRecords / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

// ---------- ADMIN OVERVIEW ENDPOINT ----------

/**
 * GET /api/admin/attendance
 * Read-only institutional attendance monitoring with filters and summary stats.
 */
export async function listAdminAttendance(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
    const match = {};

    if (req.query.departmentId && isValidObjectId(req.query.departmentId)) {
      match.departmentId = toObjectId(req.query.departmentId, 'departmentId');
    }
    if (req.query.semesterId && isValidObjectId(req.query.semesterId)) {
      match.semesterId = toObjectId(req.query.semesterId, 'semesterId');
    }
    if (req.query.subjectId && isValidObjectId(req.query.subjectId)) {
      match.subjectId = toObjectId(req.query.subjectId, 'subjectId');
    }
    if (req.query.status && ATTENDANCE_STATUSES.includes(req.query.status)) {
      match.status = req.query.status;
    }

    const dateFilter = buildDateFilter(req.query);
    if (dateFilter) match.date = dateFilter;

    const [summary, total, records] = await Promise.all([
      aggregateStats(match),
      AttendanceModel.count(match),
      AttendanceModel.getCollection()
        .aggregate([
          { $match: match },
          { $sort: { date: -1, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...attendanceDetailLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      summary,
      records: records.map((r) => ({ ...r, date: toDateOnlyString(r.date) })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}
