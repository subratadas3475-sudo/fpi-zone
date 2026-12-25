import {
  ROLES,
  USER_STATUSES,
} from '../constants/collections.js';
import {
  StudentModel,
  TeacherModel,
  UserModel,
  validateStudent,
  validateTeacher,
} from '../models/index.js';
import { hashPassword, sanitizeUser } from '../utils/auth.js';

const CREATABLE_ROLES = ['teacher', 'student'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function listUsers(req, res, next) {
  try {
    const filter = {};
    if (req.query.role) {
      if (!ROLES.includes(req.query.role)) {
        return res.status(400).json({
          success: false,
          message: `Invalid role filter. Allowed values: ${ROLES.join(', ')}`,
        });
      }
      filter.role = req.query.role;
    }

    if (req.query.status) {
      if (!USER_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status filter. Allowed values: ${USER_STATUSES.join(', ')}`,
        });
      }
      filter.status = req.query.status;
    }

    const users = await UserModel.findMany(filter, {
      projection: { passwordHash: 0 },
      sort: { createdAt: -1 },
    });

    return res.status(200).json({
      success: true,
      count: users.length,
      users: users.map(sanitizeUser),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Admin-only endpoint to create student or teacher accounts.
 * Public registration is disabled by design.
 */
export async function createUserAccount(req, res, next) {
  try {
    const { name, email, password, role, status = 'active', profile } =
      req.body || {};

    const details = [];
    if (typeof name !== 'string' || name.trim().length < 2) {
      details.push({
        field: 'name',
        message: 'Name must be at least 2 characters long',
      });
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim().toLowerCase())) {
      details.push({
        field: 'email',
        message: 'Please provide a valid email address',
      });
    }
    if (typeof password !== 'string' || password.length < 8) {
      details.push({
        field: 'password',
        message: 'Password must be at least 8 characters long',
      });
    }
    if (!CREATABLE_ROLES.includes(role)) {
      details.push({
        field: 'role',
        message: 'Only "teacher" or "student" accounts can be created here',
      });
    }
    if (!USER_STATUSES.includes(status)) {
      details.push({
        field: 'status',
        message: `Status must be one of: ${USER_STATUSES.join(', ')}`,
      });
    }

    if (details.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Account validation failed.',
        details,
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Validate optional linked profile before creating the user document
    if (profile && typeof profile === 'object') {
      const profilePayload = {
        ...profile,
        name: profile.name || name.trim(),
        email: profile.email || normalizedEmail,
      };
      if (role === 'student') {
        validateStudent(profilePayload, { partial: false });
      } else if (role === 'teacher') {
        validateTeacher(profilePayload, { partial: false });
      }
    }

    const passwordHash = await hashPassword(password);
    const createdUser = await UserModel.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      status,
    });

    let createdProfile = null;
    if (profile && typeof profile === 'object') {
      try {
        const profilePayload = {
          ...profile,
          userId: createdUser._id,
          name: profile.name || createdUser.name,
          email: profile.email || createdUser.email,
        };
        createdProfile =
          role === 'student'
            ? await StudentModel.create(profilePayload)
            : await TeacherModel.create(profilePayload);
      } catch (profileError) {
        // Roll back the user account if linked profile insertion fails
        await UserModel.deleteById(createdUser._id).catch(() => {});
        throw profileError;
      }
    }

    return res.status(201).json({
      success: true,
      message: `${role === 'student' ? 'Student' : 'Teacher'} account created successfully.`,
      user: sanitizeUser(createdUser),
      ...(createdProfile && { profile: createdProfile }),
    });
  } catch (error) {
    return next(error);
  }
}
