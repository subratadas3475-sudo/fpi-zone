import {
  COLLECTIONS,
  ROLES,
  USER_STATUSES,
} from '../constants/collections.js';
import {
  normalizeEmail,
  v,
  validatePayload,
} from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

const userSchema = {
  name: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 120 }),
  },
  email: {
    required: true,
    validate: v.email(),
  },
  passwordHash: {
    required: true,
    validate: v.string({ minLength: 10, maxLength: 500, trim: false }),
  },
  role: {
    required: true,
    validate: v.enum(ROLES),
  },
  status: {
    default: 'active',
    validate: v.enum(USER_STATUSES),
  },
  lastLoginAt: {
    default: null,
    nullable: true,
    validate: v.date(),
  },
};

export function validateUser(payload, options = {}) {
  return validatePayload(userSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.USERS,
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.USERS,
  validate: validateUser,
});

export const UserModel = {
  ...base,

  findByEmail(email, { includePassword = false } = {}) {
    const projection = includePassword ? undefined : { passwordHash: 0 };
    return base.findOne({ email: normalizeEmail(email) }, { projection });
  },

  findByRole(role, options = {}) {
    return base.findMany(
      { role },
      { projection: { passwordHash: 0 }, ...options }
    );
  },

  updateLastLogin(id) {
    return base.updateById(id, { lastLoginAt: new Date() });
  },
};
