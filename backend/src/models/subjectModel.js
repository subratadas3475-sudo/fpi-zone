import {
  COLLECTIONS,
  GENERAL_STATUSES,
  SUBJECT_TYPES,
} from '../constants/collections.js';
import {
  normalizeCode,
  toObjectId,
  v,
  validatePayload,
} from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

export function inferSubjectType(theoryMarks = 0, practicalMarks = 0) {
  if (theoryMarks > 0 && practicalMarks > 0) return 'both';
  if (practicalMarks > 0) return 'practical';
  return 'theory';
}

export function defaultMarksForSubjectType(subjectType) {
  if (subjectType === 'practical') {
    return { theoryMarks: 0, practicalMarks: 100 };
  }
  if (subjectType === 'theory') {
    return { theoryMarks: 100, practicalMarks: 0 };
  }
  return { theoryMarks: 100, practicalMarks: 100 };
}

const subjectSchema = {
  code: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 20, uppercase: true }),
  },
  name: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 160 }),
  },
  departmentId: {
    required: true,
    validate: v.objectId(),
  },
  semesterId: {
    required: true,
    validate: v.objectId(),
  },
  credit: {
    required: true,
    validate: v.number({ min: 0.5, max: 20 }),
  },
  subjectType: {
    required: false,
    validate: v.enum(SUBJECT_TYPES),
  },
  theoryMarks: {
    required: false,
    validate: v.number({ min: 0 }),
  },
  practicalMarks: {
    required: false,
    validate: v.number({ min: 0 }),
  },
  totalMarks: {
    required: false,
    validate: v.number({ min: 1 }),
  },
  description: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 1000 }),
  },
  status: {
    default: 'active',
    validate: v.enum(GENERAL_STATUSES),
  },
};

export function validateSubject(payload, options = {}) {
  const doc = validatePayload(subjectSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.SUBJECTS,
    customValidate: (output, { partial }) => {
      if (!partial) {
        if (!output.subjectType) {
          output.subjectType = inferSubjectType(
            output.theoryMarks ?? 100,
            output.practicalMarks ?? 0
          );
        }

        const defaults = defaultMarksForSubjectType(output.subjectType);
        if (output.theoryMarks === undefined) {
          output.theoryMarks = defaults.theoryMarks;
        }
        if (output.practicalMarks === undefined) {
          output.practicalMarks = defaults.practicalMarks;
        }

        if (output.totalMarks === undefined) {
          output.totalMarks = output.theoryMarks + output.practicalMarks;
        }
      }

      if (output.subjectType === 'theory' && output.practicalMarks > 0) {
        return [
          {
            field: 'practicalMarks',
            message: 'Theory-only subjects cannot have practical marks > 0.',
          },
        ];
      }
      if (output.subjectType === 'practical' && output.theoryMarks > 0) {
        return [
          {
            field: 'theoryMarks',
            message: 'Practical-only subjects cannot have theory marks > 0.',
          },
        ];
      }
      if (
        output.subjectType === 'both' &&
        output.theoryMarks !== undefined &&
        output.practicalMarks !== undefined &&
        (output.theoryMarks <= 0 || output.practicalMarks <= 0)
      ) {
        return [
          {
            field: 'theoryMarks',
            message:
              'Subjects with type "both" require both theory and practical marks > 0.',
          },
        ];
      }

      if (
        output.theoryMarks !== undefined &&
        output.practicalMarks !== undefined &&
        output.theoryMarks + output.practicalMarks < 1
      ) {
        return [
          {
            field: 'totalMarks',
            message: 'theoryMarks + practicalMarks must be at least 1.',
          },
        ];
      }

      if (
        output.theoryMarks !== undefined &&
        output.practicalMarks !== undefined &&
        output.totalMarks !== undefined &&
        output.totalMarks !== output.theoryMarks + output.practicalMarks
      ) {
        return [
          {
            field: 'totalMarks',
            message: 'totalMarks must equal theoryMarks + practicalMarks.',
          },
        ];
      }

      return [];
    },
  });

  return doc;
}

const base = createBaseModel({
  collectionName: COLLECTIONS.SUBJECTS,
  validate: validateSubject,
});

export const SubjectModel = {
  ...base,

  findByCode(code) {
    return base.findOne({ code: normalizeCode(code) });
  },

  findByDepartmentAndSemester(departmentId, semesterId, options = {}) {
    return base.findMany(
      {
        departmentId: toObjectId(departmentId, 'departmentId'),
        semesterId: toObjectId(semesterId, 'semesterId'),
      },
      { sort: { code: 1 }, ...options }
    );
  },
};
