import {
  COLLECTIONS,
  SHIFTS,
  STUDENT_STATUSES,
} from '../constants/collections.js';
import {
  normalizeEmail,
  toObjectId,
  v,
  validatePayload,
} from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

const studentSchema = {
  userId: {
    default: null,
    nullable: true,
    validate: v.objectId(),
  },
  studentId: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 40, uppercase: true }),
  },
  name: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 120 }),
  },
  email: {
    required: true,
    validate: v.email(),
  },
  roll: {
    required: true,
    validate: v.string({ minLength: 1, maxLength: 30 }),
  },
  registrationNumber: {
    required: true,
    validate: v.string({ minLength: 1, maxLength: 40 }),
  },
  departmentId: {
    required: true,
    validate: v.objectId(),
  },
  semesterId: {
    required: true,
    validate: v.objectId(),
  },
  session: {
    required: true,
    validate: v.session(),
  },
  shift: {
    default: null,
    nullable: true,
    validate: v.enum(SHIFTS),
  },
  phone: {
    required: true,
    validate: v.phone(),
  },
  photo: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 400000 }),
  },
  status: {
    default: 'active',
    validate: v.enum(STUDENT_STATUSES),
  },
};

export function validateStudent(payload, options = {}) {
  return validatePayload(studentSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.STUDENTS,
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.STUDENTS,
  validate: validateStudent,
});

export const StudentModel = {
  ...base,

  findByStudentId(studentId) {
    return base.findOne({ studentId: String(studentId).trim().toUpperCase() });
  },

  findByEmail(email) {
    return base.findOne({ email: normalizeEmail(email) });
  },

  findByRoll(roll) {
    return base.findOne({ roll: String(roll).trim() });
  },

  findByRegistrationNumber(registrationNumber) {
    return base.findOne({
      registrationNumber: String(registrationNumber).trim(),
    });
  },

  findByBatch({ departmentId, semesterId, session }, options = {}) {
    const filter = {
      departmentId: toObjectId(departmentId, 'departmentId'),
      semesterId: toObjectId(semesterId, 'semesterId'),
    };
    if (session) filter.session = String(session).trim();
    return base.findMany(filter, { sort: { roll: 1 }, ...options });
  },
};
