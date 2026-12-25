import { STUDENT_STATUSES } from '../constants/collections.js';
import {
  DuplicateKeyError,
  ValidationError,
  isValidObjectId,
  toObjectId,
} from '../db/validators.js';
import {
  DepartmentModel,
  SemesterModel,
  StudentModel,
  UserModel,
  validateStudent,
} from '../models/index.js';
import { hashPassword } from '../utils/auth.js';
import {
  escapeRegex,
  parsePagination,
  validatePhotoValue,
} from '../utils/queryHelpers.js';

function studentLookupStages() {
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
        from: 'users',
        localField: 'userId',
        foreignField: '_id',
        as: '_user',
      },
    },
    {
      $project: {
        userId: 1,
        studentId: 1,
        name: 1,
        email: 1,
        roll: 1,
        registrationNumber: 1,
        departmentId: 1,
        semesterId: 1,
        session: 1,
        shift: 1,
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

async function assertUniqueStudentFields(data, { excludeStudentId = null, excludeUserId = null } = {}) {
  const studentNot = excludeStudentId ? { _id: { $ne: excludeStudentId } } : {};
  const userNot = excludeUserId ? { _id: { $ne: excludeUserId } } : {};

  const checks = await Promise.all([
    UserModel.findOne({ email: data.email, ...userNot }),
    StudentModel.findOne({ email: data.email, ...studentNot }),
    StudentModel.findOne({ studentId: data.studentId, ...studentNot }),
    StudentModel.findOne({ roll: data.roll, ...studentNot }),
    StudentModel.findOne({ registrationNumber: data.registrationNumber, ...studentNot }),
  ]);

  const errors = [];
  if (checks[0] || checks[1]) {
    errors.push({ field: 'email', message: 'Email address is already in use.' });
  }
  if (checks[2]) {
    errors.push({ field: 'studentId', message: 'Student ID is already registered.' });
  }
  if (checks[3]) {
    errors.push({ field: 'roll', message: 'Roll number is already registered.' });
  }
  if (checks[4]) {
    errors.push({
      field: 'registrationNumber',
      message: 'Registration number is already registered.',
    });
  }

  if (errors.length > 0) {
    const err = new DuplicateKeyError(errors[0].message);
    err.details = errors;
    throw err;
  }
}

async function findStudentWithRelations(objectId) {
  const docs = await StudentModel.getCollection()
    .aggregate([{ $match: { _id: objectId } }, ...studentLookupStages()])
    .toArray();
  return docs[0] || null;
}

/**
 * GET /api/admin/students
 */
export async function listStudents(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [
        { name: regex },
        { studentId: regex },
        { email: regex },
        { roll: regex },
        { registrationNumber: regex },
        { phone: regex },
      ];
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

    if (req.query.session && String(req.query.session).trim()) {
      filter.session = String(req.query.session).trim();
    }

    if (req.query.status) {
      if (!STUDENT_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter.' });
      }
      filter.status = req.query.status;
    }

    const [total, students] = await Promise.all([
      StudentModel.count(filter),
      StudentModel.getCollection()
        .aggregate([
          { $match: filter },
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...studentLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      students,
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
 * GET /api/admin/students/:id
 */
export async function getStudentById(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const student = await findStudentWithRelations(objectId);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
    }

    return res.status(200).json({
      success: true,
      student,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/admin/students
 * Creates a linked user login account (role: student) and student profile.
 */
export async function createStudent(req, res, next) {
  let createdUserId = null;

  try {
    const { password, photo, ...rawFields } = req.body || {};

    if (typeof password !== 'string' || password.length < 8) {
      throw new ValidationError('Validation failed for student account.', [
        { field: 'password', message: 'Password must be at least 8 characters long.' },
      ]);
    }

    const photoCheck = validatePhotoValue(photo);
    if (!photoCheck.valid) {
      throw new ValidationError('Validation failed for student photo.', [
        { field: 'photo', message: photoCheck.message },
      ]);
    }

    const validatedStudent = validateStudent(
      {
        ...rawFields,
        photo: photoCheck.value,
        status: rawFields.status || 'active',
      },
      { partial: false }
    );

    await assertReferencesExist({
      departmentId: validatedStudent.departmentId,
      semesterId: validatedStudent.semesterId,
    });

    await assertUniqueStudentFields(validatedStudent);

    const passwordHash = await hashPassword(password);
    const userStatus = validatedStudent.status === 'active' ? 'active' : 'inactive';

    const createdUser = await UserModel.create({
      name: validatedStudent.name,
      email: validatedStudent.email,
      passwordHash,
      role: 'student',
      status: userStatus,
    });
    createdUserId = createdUser._id;

    const createdStudent = await StudentModel.create({
      ...validatedStudent,
      userId: createdUser._id,
    });

    const enriched = await findStudentWithRelations(createdStudent._id);

    return res.status(201).json({
      success: true,
      message: 'Student account created successfully.',
      student: enriched,
    });
  } catch (error) {
    if (createdUserId) {
      await UserModel.deleteById(createdUserId).catch(() => {});
    }
    return next(error);
  }
}

/**
 * PUT /api/admin/students/:id
 */
export async function updateStudent(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await StudentModel.findById(objectId);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Student not found.',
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
        throw new ValidationError('Validation failed for student photo.', [
          { field: 'photo', message: photoCheck.message },
        ]);
      }
      photoUpdate = { photo: photoCheck.value };
    }

    const validatedUpdates = validateStudent(
      { ...rawFields, ...photoUpdate },
      { partial: true }
    );

    const merged = {
      departmentId: validatedUpdates.departmentId || existing.departmentId,
      semesterId: validatedUpdates.semesterId || existing.semesterId,
      email: validatedUpdates.email || existing.email,
      studentId: validatedUpdates.studentId || existing.studentId,
      roll: validatedUpdates.roll || existing.roll,
      registrationNumber:
        validatedUpdates.registrationNumber || existing.registrationNumber,
    };

    await assertReferencesExist({
      departmentId: merged.departmentId,
      semesterId: merged.semesterId,
    });

    await assertUniqueStudentFields(merged, {
      excludeStudentId: existing._id,
      excludeUserId: existing.userId || null,
    });

    await StudentModel.updateById(objectId, validatedUpdates);

    // Sync linked login account fields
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

    const enriched = await findStudentWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message: 'Student updated successfully.',
      student: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/admin/students/:id/status
 */
export async function updateStudentStatus(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const status = req.body?.status;

    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either "active" or "inactive".',
      });
    }

    const existing = await StudentModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
    }

    await StudentModel.updateById(objectId, { status });

    if (existing.userId) {
      await UserModel.updateById(existing.userId, { status });
    }

    const enriched = await findStudentWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message:
        status === 'active'
          ? 'Student account activated successfully.'
          : 'Student account deactivated successfully.',
      student: enriched,
    });
  } catch (error) {
    return next(error);
  }
}
