import {
  COLLECTIONS,
  GENERAL_STATUSES,
  MATERIAL_TYPES,
} from '../constants/collections.js';
import { toObjectId, v, validatePayload } from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

const studyMaterialSchema = {
  title: {
    required: true,
    validate: v.string({ minLength: 2, maxLength: 200 }),
  },
  description: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 2000 }),
  },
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
  uploadedBy: {
    required: true,
    validate: v.objectId(),
  },
  teacherId: {
    default: null,
    nullable: true,
    validate: v.objectId(),
  },
  materialType: {
    required: true,
    validate: v.enum(MATERIAL_TYPES),
  },
  fileUrl: {
    required: true,
    validate: v.string({ minLength: 1, maxLength: 1000 }),
  },
  fileName: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 255 }),
  },
  fileSizeBytes: {
    default: null,
    nullable: true,
    validate: v.number({ min: 0 }),
  },
  mimeType: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 150 }),
  },
  storageProvider: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 40 }),
  },
  storageKey: {
    default: null,
    nullable: true,
    validate: v.string({ minLength: 1, maxLength: 300 }),
  },
  tags: {
    default: () => [],
    validate: v.stringArray({ lowercase: true, unique: true }),
  },
  status: {
    default: 'active',
    validate: v.enum(GENERAL_STATUSES),
  },
};

export function validateStudyMaterial(payload, options = {}) {
  return validatePayload(studyMaterialSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.STUDY_MATERIALS,
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.STUDY_MATERIALS,
  validate: validateStudyMaterial,
});

export const StudyMaterialModel = {
  ...base,

  findBySubject({ departmentId, semesterId, subjectId }, options = {}) {
    const filter = { status: 'active' };
    if (departmentId) filter.departmentId = toObjectId(departmentId, 'departmentId');
    if (semesterId) filter.semesterId = toObjectId(semesterId, 'semesterId');
    if (subjectId) filter.subjectId = toObjectId(subjectId, 'subjectId');
    return base.findMany(filter, { sort: { createdAt: -1 }, ...options });
  },
};
