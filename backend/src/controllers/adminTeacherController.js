import { TEACHER_STATUSES } from '../constants/collections.js';
import {
  DuplicateKeyError,
  ValidationError,
  isValidObjectId,
  toObjectId,
} from '../db/validators.js';
import {
  DepartmentModel,
  SubjectModel,
  TeacherModel,
  UserModel,
  validateTeacher,
} from '../models/index.js';
import { hashPassword } from '../utils/auth.js';
import {
  escapeRegex,
  parsePagination,
  validatePhotoValue,
} from '../utils/queryHelpers.js';

function teacherLookupStages() {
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
        from: 'subjects',
        localField: 'assignedSubjects',
        foreignField: '_id',
        as: '_subjects',
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: 'userId',
        foreignField: '_id',
        as: '_user',
      },
    },
    {
      $project: {
        userId: 1,
        teacherId: 1,
        name: 1,
        email: 1,
        designation: 1,
        departmentId: 1,
        assignedSubjects: 1,
        phone: 1,
        photo: 1,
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
        subjects: {
          $map: {
            input: '$_subjects',
            as: 's',
            in: {
              _id: '$$s._id',
              code: '$$s.code',
              name: '$$s.name',
            },
          },
        },
        account: {
          $cond: [
            { $gt: [{ $size: '$_user' }, 0] },
            {
              _id: { $arrayElemAt: ['$_user._id', 0] },
              email: { $arrayElemAt: ['$_user.email', 0] },
              role: { $arrayElemAt: ['$_user.role', 0] },
              status: { $arrayElemAt: ['$_user.status', 0] },
              lastLoginAt: { $arrayElemAt: ['$_user.lastLoginAt', 0] },
            },
            null,
          ],
        },
      },
    },
  ];
}

async function assertReferencesExist({ departmentId, assignedSubjects = [] }) {
  const department = await DepartmentModel.findById(departmentId);
  const errors = [];

  if (!department) {
    errors.push({
      field: 'departmentId',
      message: 'Selected department does not exist.',
    });
  }

  if (Array.isArray(assignedSubjects) && assignedSubjects.length > 0) {
    const foundCount = await SubjectModel.count({
      _id: { $in: assignedSubjects },
    });
    if (foundCount !== assignedSubjects.length) {
      errors.push({
        field: 'assignedSubjects',
        message: 'One or more selected subjects do not exist.',
      });
    }
  }

  if (errors.length > 0) {
    throw new ValidationError('Invalid academic references.', errors);
  }
}

async function assertUniqueTeacherFields(data, { excludeTeacherId = null, excludeUserId = null } = {}) {
  const teacherNot = excludeTeacherId ? { _id: { $ne: excludeTeacherId } } : {};
  const userNot = excludeUserId ? { _id: { $ne: excludeUserId } } : {};

  const [existingUser, existingTeacherEmail, existingTeacherId] =
    await Promise.all([
      UserModel.findOne({ email: data.email, ...userNot }),
      TeacherModel.findOne({ email: data.email, ...teacherNot }),
      TeacherModel.findOne({ teacherId: data.teacherId, ...teacherNot }),
    ]);

  const errors = [];
  if (existingUser || existingTeacherEmail) {
    errors.push({ field: 'email', message: 'Email address is already in use.' });
  }
  if (existingTeacherId) {
    errors.push({ field: 'teacherId', message: 'Teacher ID is already registered.' });
  }

  if (errors.length > 0) {
    const err = new DuplicateKeyError(errors[0].message);
    err.details = errors;
    throw err;
  }
}

async function findTeacherWithRelations(objectId) {
  const docs = await TeacherModel.getCollection()
    .aggregate([{ $match: { _id: objectId } }, ...teacherLookupStages()])
    .toArray();
  return docs[0] || null;
}

/**
 * GET /api/admin/teachers
 */
export async function listTeachers(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [
        { name: regex },
        { teacherId: regex },
        { email: regex },
        { designation: regex },
        { phone: regex },
      ];
    }

    if (req.query.departmentId) {
      if (!isValidObjectId(req.query.departmentId)) {
        return res.status(400).json({ success: false, message: 'Invalid department filter.' });
      }
      filter.departmentId = toObjectId(req.query.departmentId, 'departmentId');
    }

    if (req.query.status) {
      if (!TEACHER_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter.' });
      }
      filter.status = req.query.status;
    }

    const [total, teachers] = await Promise.all([
      TeacherModel.count(filter),
      TeacherModel.getCollection()
        .aggregate([
          { $match: filter },
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...teacherLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      teachers,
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

/**
 * GET /api/admin/teachers/:id
 */
export async function getTeacherById(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const teacher = await findTeacherWithRelations(objectId);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found.',
      });
    }

    return res.status(200).json({
      success: true,
      teacher,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/admin/teachers
 * Creates a linked user login account (role: teacher) and teacher profile.
 */
export async function createTeacher(req, res, next) {
  let createdUserId = null;

  try {
    const { password, photo, ...rawFields } = req.body || {};

    if (typeof password !== 'string' || password.length < 8) {
      throw new ValidationError('Validation failed for teacher account.', [
        { field: 'password', message: 'Password must be at least 8 characters long.' },
      ]);
    }

    const photoCheck = validatePhotoValue(photo);
    if (!photoCheck.valid) {
      throw new ValidationError('Validation failed for teacher photo.', [
        { field: 'photo', message: photoCheck.message },
      ]);
    }

    const validatedTeacher = validateTeacher(
      {
        ...rawFields,
        photo: photoCheck.value,
        assignedSubjects: Array.isArray(rawFields.assignedSubjects)
          ? rawFields.assignedSubjects
          : [],
        status: rawFields.status || 'active',
      },
      { partial: false }
    );

    await assertReferencesExist({
      departmentId: validatedTeacher.departmentId,
      assignedSubjects: validatedTeacher.assignedSubjects,
    });

    await assertUniqueTeacherFields(validatedTeacher);

    const passwordHash = await hashPassword(password);
    const userStatus = validatedTeacher.status === 'active' ? 'active' : 'inactive';

    const createdUser = await UserModel.create({
      name: validatedTeacher.name,
      email: validatedTeacher.email,
      passwordHash,
      role: 'teacher',
      status: userStatus,
    });
    createdUserId = createdUser._id;

    const createdTeacher = await TeacherModel.create({
      ...validatedTeacher,
      userId: createdUser._id,
    });

    const enriched = await findTeacherWithRelations(createdTeacher._id);

    return res.status(201).json({
      success: true,
      message: 'Teacher account created successfully.',
      teacher: enriched,
    });
  } catch (error) {
    if (createdUserId) {
      await UserModel.deleteById(createdUserId).catch(() => {});
    }
    return next(error);
  }
}

/**
 * PUT /api/admin/teachers/:id
 */
export async function updateTeacher(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await TeacherModel.findById(objectId);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found.',
      });
    }

    const { password, photo, ...rawFields } = req.body || {};

    if (password !== undefined && password !== '') {
      if (typeof password !== 'string' || password.length < 8) {
        throw new ValidationError('Validation failed for password reset.', [
          { field: 'password', message: 'Password must be at least 8 characters long.' },
        ]);
      }
    }

    let photoUpdate = {};
    if (Object.prototype.hasOwnProperty.call(req.body || {}, 'photo')) {
      const photoCheck = validatePhotoValue(photo);
      if (!photoCheck.valid) {
        throw new ValidationError('Validation failed for teacher photo.', [
          { field: 'photo', message: photoCheck.message },
        ]);
      }
      photoUpdate = { photo: photoCheck.value };
    }

    const validatedUpdates = validateTeacher(
      { ...rawFields, ...photoUpdate },
      { partial: true }
    );

    const merged = {
      departmentId: validatedUpdates.departmentId || existing.departmentId,
      assignedSubjects:
        validatedUpdates.assignedSubjects !== undefined
          ? validatedUpdates.assignedSubjects
          : existing.assignedSubjects,
      email: validatedUpdates.email || existing.email,
      teacherId: validatedUpdates.teacherId || existing.teacherId,
    };

    await assertReferencesExist({
      departmentId: merged.departmentId,
      assignedSubjects: merged.assignedSubjects,
    });

    await assertUniqueTeacherFields(merged, {
      excludeTeacherId: existing._id,
      excludeUserId: existing.userId || null,
    });

    await TeacherModel.updateById(objectId, validatedUpdates);

    if (existing.userId) {
      const userUpdates = {};
      if (validatedUpdates.name) userUpdates.name = validatedUpdates.name;
      if (validatedUpdates.email) userUpdates.email = validatedUpdates.email;
      if (validatedUpdates.status) {
        userUpdates.status =
          validatedUpdates.status === 'active' ? 'active' : 'inactive';
      }
      if (password && password.length >= 8) {
        userUpdates.passwordHash = await hashPassword(password);
      }
      if (Object.keys(userUpdates).length > 0) {
        await UserModel.updateById(existing.userId, userUpdates);
      }
    }

    const enriched = await findTeacherWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message: 'Teacher updated successfully.',
      teacher: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/teachers/:id/status
 */
export async function updateTeacherStatus(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const status = req.body?.status;

    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either "active" or "inactive".',
      });
    }

    const existing = await TeacherModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found.',
      });
    }

    await TeacherModel.updateById(objectId, { status });

    if (existing.userId) {
      await UserModel.updateById(existing.userId, { status });
    }

    const enriched = await findTeacherWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message:
        status === 'active'
          ? 'Teacher account activated successfully.'
          : 'Teacher account deactivated successfully.',
      teacher: enriched,
    });
  } catch (error) {
    return next(error);
  }
}
