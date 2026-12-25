import {
  COLLECTIONS,
  EXAM_TYPES,
  GRADE_SCALE,
  PASS_STATUSES,
  RESULT_STATUSES,
} from '../constants/collections.js';
import {
  handleMongoError,
  toObjectId,
  v,
  validatePayload,
  withTimestamps,
} from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

/**
 * Default starter grading rules used only until an admin saves custom rules
 * in MongoDB (settings collection, key: 'grading_rules').
 */
export const STARTER_GRADING_RULES = Object.freeze({
  name: 'Configurable Grading Scale (Starter)',
  maxGradePoint: 4.0,
  passMarkPercent: 40,
  rules: GRADE_SCALE.map((entry) => ({
    minPercent: entry.minPercent,
    grade: entry.grade,
    gradePoint: entry.gradePoint,
    isPass: entry.minPercent >= 40,
  })),
});

/**
 * Computes grade, gradePoint, and passStatus dynamically from configurable grading rules.
 */
export function calculateGrade(obtainedMarks, fullMarks = 100, config = STARTER_GRADING_RULES) {
  if (typeof fullMarks !== 'number' || fullMarks <= 0) {
    throw new Error('fullMarks must be a positive number');
  }
  if (typeof obtainedMarks !== 'number' || obtainedMarks < 0 || obtainedMarks > fullMarks) {
    throw new Error(`obtainedMarks must be between 0 and ${fullMarks}`);
  }

  const percent = (obtainedMarks / fullMarks) * 100;
  const rules = Array.isArray(config?.rules) && config.rules.length > 0
    ? [...config.rules].sort((a, b) => b.minPercent - a.minPercent)
    : [...STARTER_GRADING_RULES.rules].sort((a, b) => b.minPercent - a.minPercent);

  const match = rules.find((entry) => percent >= entry.minPercent) || rules[rules.length - 1];
  const passPercent =
    typeof config?.passMarkPercent === 'number' ? config.passMarkPercent : 40;
  const isPass =
    typeof match.isPass === 'boolean' ? match.isPass : percent >= passPercent;

  return {
    percent: Number(percent.toFixed(2)),
    grade: match.grade,
    gradePoint: Number(match.gradePoint),
    passStatus: isPass ? 'pass' : 'fail',
  };
}

const resultSchema = {
  studentId: {
    required: true,
    validate: v.objectId(),
  },
  subjectId: {
    required: true,
    validate: v.objectId(),
  },
  teacherId: {
    default: null,
    nullable: true,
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
  session: {
    required: true,
    validate: v.session(),
  },
  examType: {
    required: true,
    validate: v.enum(EXAM_TYPES),
  },
  fullMarks: {
    required: true,
    validate: v.number({ min: 1 }),
  },
  obtainedMarks: {
    required: true,
    validate: v.number({ min: 0 }),
  },
  theoryMarks: {
    default: 0,
    validate: v.number({ min: 0 }),
  },
  practicalMarks: {
    default: 0,
    validate: v.number({ min: 0 }),
  },
  totalMarks: {
    required: false,
    validate: v.number({ min: 0 }),
  },
  grade: {
    required: true,
    validate: v.string({ minLength: 1, maxLength: 10 }),
  },
  gradePoint: {
    required: true,
    validate: v.number({ min: 0 }),
  },
  passStatus: {
    required: true,
    validate: v.enum(PASS_STATUSES),
  },
  remarks: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 300 }),
  },
  publishedBy: {
    default: null,
    nullable: true,
    validate: v.objectId(),
  },
  publishedAt: {
    default: null,
    nullable: true,
    validate: v.date(),
  },
  status: {
    default: 'draft',
    validate: v.enum(RESULT_STATUSES),
  },
};

export function validateResult(payload, options = {}) {
  return validatePayload(resultSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.RESULTS,
    customValidate: (output, { partial }) => {
      if (
        output.fullMarks !== undefined &&
        output.obtainedMarks !== undefined &&
        output.obtainedMarks > output.fullMarks
      ) {
        return [
          {
            field: 'obtainedMarks',
            message: `obtainedMarks (${output.obtainedMarks}) cannot exceed fullMarks (${output.fullMarks}).`,
          },
        ];
      }

      if (!partial && output.totalMarks === undefined) {
        output.totalMarks = output.obtainedMarks;
      }

      if (!partial && output.status === 'published' && !output.publishedAt) {
        output.publishedAt = new Date();
      }

      return [];
    },
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.RESULTS,
  validate: validateResult,
});

export const ResultModel = {
  ...base,
  calculateGrade,

  /**
   * Inserts or updates a result for a unique (student, subject, semester, session, examType).
   * Backed by the unique index uniq_results_student_subject_sem_session_exam.
   */
  async upsertResult(payload) {
    const validated = validateResult(payload, { partial: false });
    const now = new Date();
    const {
      studentId,
      subjectId,
      semesterId,
      session,
      examType,
      ...mutableFields
    } = validated;

    try {
      return await base.getCollection().findOneAndUpdate(
        { studentId, subjectId, semesterId, session, examType },
        {
          $set: withTimestamps(mutableFields, { isCreate: false }),
          $setOnInsert: {
            studentId,
            subjectId,
            semesterId,
            session,
            examType,
            createdAt: now,
          },
        },
        { upsert: true, returnDocument: 'after' }
      );
    } catch (error) {
      handleMongoError(error, COLLECTIONS.RESULTS);
    }
  },

  findByStudent(studentId, { semesterId, status } = {}, options = {}) {
    const filter = { studentId: toObjectId(studentId, 'studentId') };
    if (semesterId) filter.semesterId = toObjectId(semesterId, 'semesterId');
    if (status) filter.status = status;
    return base.findMany(filter, { sort: { semesterId: 1, subjectId: 1 }, ...options });
  },
};
