import {
  COLLECTIONS,
  TEACHER_STATUSES,
} from '../constants/collections.js';
import {
  handleMongoError,
  normalizeEmail,
  toObjectId,
  v,
  validatePayload,
} from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

const teacherSchema = {
  userId: {
    default: null,
    nullable: true,
    validate: v.objectId(),
  },
  teacherId: {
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
  designation: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 100 }),
  },
  departmentId: {
    required: true,
    validate: v.objectId(),
  },
  assignedSubjects: {
    default: () => [],
    validate: v.objectIdArray({ unique: true }),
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
    validate: v.enum(TEACHER_STATUSES),
  },
};

export function validateTeacher(payload, options = {}) {
  return validatePayload(teacherSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.TEACHERS,
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.TEACHERS,
  validate: validateTeacher,
});

export const TeacherModel = {
  ...base,

  findByTeacherId(teacherId) {
    return base.findOne({ teacherId: String(teacherId).trim().toUpperCase() });
  },

  findByEmail(email) {
    return base.findOne({ email: normalizeEmail(email) });
  },

  findByDepartment(departmentId, options = {}) {
    return base.findMany(
      { departmentId: toObjectId(departmentId, 'departmentId') },
      { sort: { name: 1 }, ...options }
    );
  },

  async assignSubject(teacherObjectId, subjectId) {
    try {
      return await base.getCollection().findOneAndUpdate(
        { _id: toObjectId(teacherObjectId, '_id') },
        {
          $addToSet: { assignedSubjects: toObjectId(subjectId, 'subjectId') },
          $set: { updatedAt: new Date() },
        },
        { returnDocument: 'after' }
      );
    } catch (error) {
      handleMongoError(error, COLLECTIONS.TEACHERS);
    }
  },

  async unassignSubject(teacherObjectId, subjectId) {
    try {
      return await base.getCollection().findOneAndUpdate(
        { _id: toObjectId(teacherObjectId, '_id') },
        {
          $pull: { assignedSubjects: toObjectId(subjectId, 'subjectId') },
          $set: { updatedAt: new Date() },
        },
        { returnDocument: 'after' }
      );
    } catch (error) {
      handleMongoError(error, COLLECTIONS.TEACHERS);
    }
  },
};
