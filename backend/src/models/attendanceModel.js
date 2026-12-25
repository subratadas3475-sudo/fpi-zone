import {
  ATTENDANCE_STATUSES,
  COLLECTIONS,
} from '../constants/collections.js';
import {
  handleMongoError,
  normalizeDateOnly,
  toObjectId,
  v,
  validatePayload,
  withTimestamps,
} from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

const attendanceSchema = {
  studentId: {
    required: true,
    validate: v.objectId(),
  },
  subjectId: {
    required: true,
    validate: v.objectId(),
  },
  departmentId: {
    required: true,
    validate: v.objectId(),
  },
  semesterId: {
    required: true,
    validate: v.objectId(),
  },
  teacherId: {
    required: true,
    validate: v.objectId(),
  },
  routineId: {
    default: null,
    nullable: true,
    validate: v.objectId(),
  },
  session: {
    required: true,
    validate: v.session(),
  },
  date: {
    required: true,
    validate: v.date({ dateOnly: true }),
  },
  status: {
    required: true,
    validate: v.enum(ATTENDANCE_STATUSES),
  },
  remarks: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 300 }),
  },
};

export function validateAttendance(payload, options = {}) {
  return validatePayload(attendanceSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.ATTENDANCES,
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.ATTENDANCES,
  validate: validateAttendance,
});

export const AttendanceModel = {
  ...base,

  /**
   * Inserts or updates a student's attendance for a subject on a single calendar day.
   * Backed by the unique index { studentId: 1, subjectId: 1, date: 1 }.
   */
  async upsertAttendance(payload) {
    const validated = validateAttendance(payload, { partial: false });
    const now = new Date();
    const { studentId, subjectId, date, ...mutableFields } = validated;

    try {
      return await base.getCollection().findOneAndUpdate(
        { studentId, subjectId, date },
        {
          $set: withTimestamps(mutableFields, { isCreate: false }),
          $setOnInsert: { studentId, subjectId, date, createdAt: now },
        },
        { upsert: true, returnDocument: 'after' }
      );
    } catch (error) {
      handleMongoError(error, COLLECTIONS.ATTENDANCES);
    }
  },

  findByStudent(studentId, { subjectId, from, to } = {}, options = {}) {
    const filter = { studentId: toObjectId(studentId, 'studentId') };
    if (subjectId) filter.subjectId = toObjectId(subjectId, 'subjectId');
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = normalizeDateOnly(from, 'from');
      if (to) filter.date.$lte = normalizeDateOnly(to, 'to');
    }
    return base.findMany(filter, { sort: { date: -1 }, ...options });
  },

  findByClassDate({ departmentId, semesterId, subjectId, date }, options = {}) {
    return base.findMany(
      {
        departmentId: toObjectId(departmentId, 'departmentId'),
        semesterId: toObjectId(semesterId, 'semesterId'),
        subjectId: toObjectId(subjectId, 'subjectId'),
        date: normalizeDateOnly(date, 'date'),
      },
      { sort: { studentId: 1 }, ...options }
    );
  },
};
