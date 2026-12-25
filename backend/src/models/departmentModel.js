import {
  COLLECTIONS,
  GENERAL_STATUSES,
} from '../constants/collections.js';
import { normalizeCode, v, validatePayload } from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

const departmentSchema = {
  code: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 20, uppercase: true }),
  },
  name: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 150 }),
  },
  shortName: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 40 }),
  },
  description: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 1000 }),
  },
  headTeacherId: {
    default: null,
    nullable: true,
    validate: v.objectId(),
  },
  status: {
    default: 'active',
    validate: v.enum(GENERAL_STATUSES),
  },
};

export function validateDepartment(payload, options = {}) {
  return validatePayload(departmentSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.DEPARTMENTS,
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.DEPARTMENTS,
  validate: validateDepartment,
});

export const DepartmentModel = {
  ...base,

  findByCode(code) {
    return base.findOne({ code: normalizeCode(code) });
  },

  findActive(options = {}) {
    return base.findMany(
      { status: 'active' },
      { sort: { code: 1 }, ...options }
    );
  },
};
