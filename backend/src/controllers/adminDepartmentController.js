import { GENERAL_STATUSES } from '../constants/collections.js';
import {
  DuplicateKeyError,
  toObjectId,
} from '../db/validators.js';
import {
  DepartmentModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
  validateDepartment,
} from '../models/index.js';
import { escapeRegex, parsePagination } from '../utils/queryHelpers.js';

function departmentStatsStages() {
  return [
    {
      $lookup: {
        from: 'students',
        localField: '_id',
        foreignField: 'departmentId',
        as: '_students',
      },
    },
    {
      $lookup: {
        from: 'teachers',
        localField: '_id',
        foreignField: 'departmentId',
        as: '_teachers',
      },
    },
    {
      $lookup: {
        from: 'subjects',
        localField: '_id',
        foreignField: 'departmentId',
        as: '_subjects',
      },
    },
    {
      $project: {
        name: 1,
        code: 1,
        shortName: 1,
        description: 1,
        headTeacherId: 1,
        status: 1,
        createdAt: 1,
        updatedAt: 1,
        studentCount: { $size: '$_students' },
        teacherCount: { $size: '$_teachers' },
        subjectCount: { $size: '$_subjects' },
      },
    },
  ];
}

async function assertUniqueDepartment(data, { excludeId = null } = {}) {
  const notSelf = excludeId ? { _id: { $ne: excludeId } } : {};
  const [byCode, byName] = await Promise.all([
    DepartmentModel.findOne({ code: data.code, ...notSelf }),
    DepartmentModel.findOne({
      name: new RegExp(`^${escapeRegex(data.name)}$`, 'i'),
      ...notSelf,
    }),
  ]);

  const errors = [];
  if (byCode) {
    errors.push({ field: 'code', message: 'Department code already exists.' });
  }
  if (byName) {
    errors.push({ field: 'name', message: 'Department name already exists.' });
  }
  if (errors.length > 0) {
    const err = new DuplicateKeyError(errors[0].message);
    err.details = errors;
    throw err;
  }
}

export async function listDepartments(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
    const filter = {};

    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [{ name: regex }, { code: regex }, { shortName: regex }];
    }

    if (req.query.status) {
      if (!GENERAL_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter.' });
      }
      filter.status = req.query.status;
    }

    const [total, departments] = await Promise.all([
      DepartmentModel.count(filter),
      DepartmentModel.getCollection()
        .aggregate([
          { $match: filter },
          { $sort: { code: 1 } },
          { $skip: skip },
          { $limit: limit },
          ...departmentStatsStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      departments,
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

export async function getDepartmentById(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const docs = await DepartmentModel.getCollection()
      .aggregate([{ $match: { _id: objectId } }, ...departmentStatsStages()])
      .toArray();

    if (!docs[0]) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    return res.status(200).json({ success: true, department: docs[0] });
  } catch (error) {
    return next(error);
  }
}

export async function createDepartment(req, res, next) {
  try {
    const validated = validateDepartment(req.body, { partial: false });
    await assertUniqueDepartment(validated);

    const created = await DepartmentModel.create(validated);
    return res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      department: { ...created, studentCount: 0, teacherCount: 0, subjectCount: 0 },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateDepartment(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await DepartmentModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    const validated = validateDepartment(req.body, { partial: true });
    await assertUniqueDepartment(
      {
        code: validated.code || existing.code,
        name: validated.name || existing.name,
      },
      { excludeId: objectId }
    );

    const updated = await DepartmentModel.updateById(objectId, validated);
    const [studentCount, teacherCount, subjectCount] = await Promise.all([
      StudentModel.count({ departmentId: objectId }),
      TeacherModel.count({ departmentId: objectId }),
      SubjectModel.count({ departmentId: objectId }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Department updated successfully.',
      department: { ...updated, studentCount, teacherCount, subjectCount },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateDepartmentStatus(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const status = req.body?.status;

    if (!GENERAL_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either "active" or "inactive".',
      });
    }

    const existing = await DepartmentModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    const updated = await DepartmentModel.updateById(objectId, { status });
    return res.status(200).json({
      success: true,
      message:
        status === 'active'
          ? 'Department activated successfully.'
          : 'Department deactivated successfully.',
      department: updated,
    });
  } catch (error) {
    return next(error);
  }
}
