import {
  CLASS_TYPES,
  COLLECTIONS,
  DAYS_OF_WEEK,
  ROUTINE_STATUSES,
  SHIFTS,
} from '../constants/collections.js';
import { toObjectId, v, validatePayload } from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

const routineSchema = {
  departmentId: {
    required: true,
    validate: v.objectId(),
  },
  semesterId: {
    required: true,
    validate: v.objectId(),
  },
  subjectId: {
    required: true,
    validate: v.objectId(),
  },
  teacherId: {
    required: true,
    validate: v.objectId(),
  },
  session: {
    required: true,
    validate: v.session(),
  },
  shift: {
    default: 'first',
    validate: v.enum(SHIFTS),
  },
  dayOfWeek: {
    required: true,
    validate: v.enum(DAYS_OF_WEEK),
  },
  startTime: {
    required: true,
    validate: v.time24h(),
  },
  endTime: {
    required: true,
    validate: v.time24h(),
  },
  room: {
    required: true,
    validate: v.string({ minLength: 1, maxLength: 40, uppercase: true }),
  },
  classType: {
    default: 'theory',
    validate: v.enum(CLASS_TYPES),
  },
  status: {
    default: 'draft',
    validate: v.enum(ROUTINE_STATUSES),
  },
  publishedAt: {
    default: null,
    nullable: true,
    validate: v.date(),
  },
  publishedBy: {
    default: null,
    nullable: true,
    validate: v.objectId(),
  },
};

export function validateRoutine(payload, options = {}) {
  return validatePayload(routineSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.ROUTINES,
    customValidate: (output, { partial }) => {
      if (
        output.startTime &&
        output.endTime &&
        output.endTime <= output.startTime
      ) {
        return [
          {
            field: 'endTime',
            message: 'endTime must be later than startTime',
          },
        ];
      }
      if (!partial && output.status === 'published' && !output.publishedAt) {
        output.publishedAt = new Date();
      }
      return [];
    },
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.ROUTINES,
  validate: validateRoutine,
});

export const RoutineModel = {
  ...base,

  findByBatch({ departmentId, semesterId, session, shift }, options = {}) {
    const filter = {
      departmentId: toObjectId(departmentId, 'departmentId'),
      semesterId: toObjectId(semesterId, 'semesterId'),
      session: String(session).trim(),
    };
    if (shift) filter.shift = shift;
    return base.findMany(filter, {
      sort: { dayOfWeek: 1, startTime: 1 },
      ...options,
    });
  },

  findByTeacher(teacherId, { session } = {}, options = {}) {
    const filter = { teacherId: toObjectId(teacherId, 'teacherId') };
    if (session) filter.session = String(session).trim();
    return base.findMany(filter, {
      sort: { dayOfWeek: 1, startTime: 1 },
      ...options,
    });
  },
};
