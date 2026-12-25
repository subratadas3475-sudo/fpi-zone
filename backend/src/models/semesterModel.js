import {
  COLLECTIONS,
  GENERAL_STATUSES,
} from '../constants/collections.js';
import { v, validatePayload } from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

const semesterSchema = {
  number: {
    required: true,
    validate: v.number({ min: 1, max: 8, integer: true }),
  },
  name: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 60 }),
  },
  status: {
    default: 'active',
    validate: v.enum(GENERAL_STATUSES),
  },
};

export function validateSemester(payload, options = {}) {
  return validatePayload(semesterSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.SEMESTERS,
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.SEMESTERS,
  validate: validateSemester,
});

export const SemesterModel = {
  ...base,

  findByNumber(number) {
    return base.findOne({ number: Number(number) });
  },

  findAllOrdered(options = {}) {
    return base.findMany({}, { sort: { number: 1 }, ...options });
  },
};
