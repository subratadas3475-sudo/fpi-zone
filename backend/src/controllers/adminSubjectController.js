import { GENERAL_STATUSES, SUBJECT_TYPES } from '../constants/collections.js';
import {
  DuplicateKeyError,
  ValidationError,
  isValidObjectId,
  toObjectId,
} from '../db/validators.js';
import {
  DepartmentModel,
  SemesterModel,
  SubjectModel,
  TeacherModel,
  validateSubject,
} from '../models/index.js';
import { escapeRegex, parsePagination } from '../utils/queryHelpers.js';

function subjectLookupStages() {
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
        from: 'teachers',
        localField: '_id',
        foreignField: 'assignedSubjects',
        as: '_teachers',
      },
    },
    {
      $project: {
        code: 1,
        name: 1,
        departmentId: 1,
        semesterId: 1,
        credit: 1,
        subjectType: 1,
        theoryMarks: 1,
        practicalMarks: 1,
        totalMarks: 1,
        description: 1,
        status: 1,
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
        assignedTeachers: {
          $map: {
            input: '$_teachers',
            as: 't',
            in: {
              _id: '$$t._id',
              teacherId: '$$t.teacherId',
              name: '$$t.name',
              designation: '$$t.designation',
              departmentId: '$$t.departmentId',
              status: '$$t.status',
            },
          },
        },
      },
    },
  ];
}

async function assertReferencesExist({ departmentId, semesterId }) {
  const [department, semester] = await Promise.all([
    DepartmentModel.findById(departmentId),
    SemesterModel.findById(semesterId),
  ]);

  const errors = [];
  if (!department) {
    errors.push({ field: 'departmentId', message: 'Selected department does not exist.' });
  }
  if (!semester) {
    errors.push({ field: 'semesterId', message: 'Selected semester does not exist.' });
  }
  if (errors.length > 0) {
    throw new ValidationError('Invalid academic references.', errors);
  }
}

async function assertUniqueSubjectCode(code, { excludeId = null } = {}) {
  const filter = excludeId ? { code, _id: { $ne: excludeId } } : { code };
  const existing = await SubjectModel.findOne(filter);
  if (existing) {
    const err = new DuplicateKeyError('Subject code already exists.');
    err.details = [{ field: 'code', message: 'Subject code already exists.' }];
    throw err;
  }
}

async function findSubjectWithRelations(objectId) {
  const docs = await SubjectModel.getCollection()
    .aggregate([{ $match: { _id: objectId } }, ...subjectLookupStages()])
    .toArray();
  return docs[0] || null;
}

export async function listSubjects(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 12 });
    const filter = {};

    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [{ code: regex }, { name: regex }];
    }

    if (req.query.departmentId) {
      if (!isValidObjectId(req.query.departmentId)) {
        return res.status(400).json({ success: false, message: 'Invalid department filter.' });
      }
      filter.departmentId = toObjectId(req.query.departmentId, 'departmentId');
    }

    if (req.query.semesterId) {
      if (!isValidObjectId(req.query.semesterId)) {
        return res.status(400).json({ success: false, message: 'Invalid semester filter.' });
      }
      filter.semesterId = toObjectId(req.query.semesterId, 'semesterId');
    }

    if (req.query.subjectType) {
      if (!SUBJECT_TYPES.includes(req.query.subjectType)) {
        return res.status(400).json({ success: false, message: 'Invalid subject type filter.' });
      }
      filter.subjectType = req.query.subjectType;
    }

    if (req.query.status) {
      if (!GENERAL_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter.' });
      }
      filter.status = req.query.status;
    }

    const [total, subjects] = await Promise.all([
      SubjectModel.count(filter),
      SubjectModel.getCollection()
        .aggregate([
          { $match: filter },
          { $sort: { code: 1 } },
          { $skip: skip },
          { $limit: limit },
          ...subjectLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      subjects,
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

export async function getSubjectById(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const subject = await findSubjectWithRelations(objectId);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }
    return res.status(200).json({ success: true, subject });
  } catch (error) {
    return next(error);
  }
}

export async function createSubject(req, res, next) {
  try {
    const raw = req.body || {};
    const payload = {
      ...raw,
      ...(raw.credit !== undefined && raw.credit !== '' ? { credit: Number(raw.credit) } : {}),
      ...(raw.theoryMarks !== undefined && raw.theoryMarks !== ''
        ? { theoryMarks: Number(raw.theoryMarks) }
        : {}),
      ...(raw.practicalMarks !== undefined && raw.practicalMarks !== ''
        ? { practicalMarks: Number(raw.practicalMarks) }
        : {}),
    };

    const validated = validateSubject(payload, { partial: false });
    await assertReferencesExist({
      departmentId: validated.departmentId,
      semesterId: validated.semesterId,
    });
    await assertUniqueSubjectCode(validated.code);

    const created = await SubjectModel.create(validated);
    const enriched = await findSubjectWithRelations(created._id);

    return res.status(201).json({
      success: true,
      message: 'Subject created successfully.',
      subject: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateSubject(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await SubjectModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    const raw = req.body || {};
    const payload = {
      ...raw,
      ...(raw.credit !== undefined && raw.credit !== '' ? { credit: Number(raw.credit) } : {}),
      ...(raw.theoryMarks !== undefined && raw.theoryMarks !== ''
        ? { theoryMarks: Number(raw.theoryMarks) }
        : {}),
      ...(raw.practicalMarks !== undefined && raw.practicalMarks !== ''
        ? { practicalMarks: Number(raw.practicalMarks) }
        : {}),
    };

    const nextSubjectType = payload.subjectType || existing.subjectType;
    const nextTheoryMarks =
      payload.theoryMarks !== undefined ? payload.theoryMarks : existing.theoryMarks;
    const nextPracticalMarks =
      payload.practicalMarks !== undefined ? payload.practicalMarks : existing.practicalMarks;

    const validated = validateSubject(
      {
        ...payload,
        subjectType: nextSubjectType,
        theoryMarks: nextTheoryMarks,
        practicalMarks: nextPracticalMarks,
        totalMarks: nextTheoryMarks + nextPracticalMarks,
      },
      { partial: true }
    );

    await assertReferencesExist({
      departmentId: validated.departmentId || existing.departmentId,
      semesterId: validated.semesterId || existing.semesterId,
    });

    if (validated.code) {
      await assertUniqueSubjectCode(validated.code, { excludeId: objectId });
    }

    await SubjectModel.updateById(objectId, validated);
    const enriched = await findSubjectWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message: 'Subject updated successfully.',
      subject: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateSubjectStatus(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const status = req.body?.status;

    if (!GENERAL_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either "active" or "inactive".',
      });
    }

    const existing = await SubjectModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    await SubjectModel.updateById(objectId, { status });
    const enriched = await findSubjectWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message:
        status === 'active'
          ? 'Subject activated successfully.'
          : 'Subject deactivated successfully.',
      subject: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/admin/subjects/:id/teachers
 * Replaces the set of teachers assigned to a specific subject.
 * Body: { teacherIds: string[] }
 */
export async function syncSubjectTeachers(req, res, next) {
  try {
    const subjectId = toObjectId(req.params.id, 'id');
    const subject = await SubjectModel.findById(subjectId);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    const rawTeacherIds = req.body?.teacherIds;
    if (!Array.isArray(rawTeacherIds)) {
      throw new ValidationError('teacherIds must be an array.', [
        { field: 'teacherIds', message: 'Provide an array of teacher IDs.' },
      ]);
    }

    const uniqueTeacherIds = Array.from(
      new Map(
        rawTeacherIds.map((id) => {
          const objId = toObjectId(id, 'teacherIds');
          return [objId.toHexString(), objId];
        })
      ).values()
    );

    if (uniqueTeacherIds.length > 0) {
      const validCount = await TeacherModel.count({
        _id: { $in: uniqueTeacherIds },
      });
      if (validCount !== uniqueTeacherIds.length) {
        throw new ValidationError('One or more selected teachers do not exist.', [
          { field: 'teacherIds', message: 'One or more teachers were not found.' },
        ]);
      }
    }

    const teachersCollection = TeacherModel.getCollection();
    const now = new Date();

    // Remove this subject from any teacher not in uniqueTeacherIds
    await teachersCollection.updateMany(
      {
        assignedSubjects: subjectId,
        ...(uniqueTeacherIds.length > 0
          ? { _id: { $nin: uniqueTeacherIds } }
          : {}),
      },
      {
        $pull: { assignedSubjects: subjectId },
        $set: { updatedAt: now },
      }
    );

    // Add this subject to every selected teacher
    if (uniqueTeacherIds.length > 0) {
      await teachersCollection.updateMany(
        { _id: { $in: uniqueTeacherIds } },
        {
          $addToSet: { assignedSubjects: subjectId },
          $set: { updatedAt: now },
        }
      );
    }

    const enriched = await findSubjectWithRelations(subjectId);

    return res.status(200).json({
      success: true,
      message: 'Teacher assignments updated successfully.',
      subject: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/admin/subject-assignments
 * Assigns a teacher to a subject (idempotent via $addToSet).
 */
export async function assignTeacherToSubject(req, res, next) {
  try {
    const teacherId = toObjectId(req.body?.teacherId, 'teacherId');
    const subjectId = toObjectId(req.body?.subjectId, 'subjectId');

    const [teacher, subject] = await Promise.all([
      TeacherModel.findById(teacherId),
      SubjectModel.findById(subjectId),
    ]);

    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found.' });
    }
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    await TeacherModel.assignSubject(teacherId, subjectId);
    const enriched = await findSubjectWithRelations(subjectId);

    return res.status(200).json({
      success: true,
      message: `Assigned ${teacher.name} to ${subject.code} — ${subject.name}.`,
      subject: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/admin/subject-assignments
 * Unassigns a teacher from a subject.
 * Body or query: { teacherId, subjectId }
 */
export async function unassignTeacherFromSubject(req, res, next) {
  try {
    const teacherId = toObjectId(
      req.body?.teacherId || req.query?.teacherId,
      'teacherId'
    );
    const subjectId = toObjectId(
      req.body?.subjectId || req.query?.subjectId,
      'subjectId'
    );

    const [teacher, subject] = await Promise.all([
      TeacherModel.findById(teacherId),
      SubjectModel.findById(subjectId),
    ]);

    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found.' });
    }
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    await TeacherModel.unassignSubject(teacherId, subjectId);
    const enriched = await findSubjectWithRelations(subjectId);

    return res.status(200).json({
      success: true,
      message: `Unassigned ${teacher.name} from ${subject.code} — ${subject.name}.`,
      subject: enriched,
    });
  } catch (error) {
    return next(error);
  }
}
