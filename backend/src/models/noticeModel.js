import {
  COLLECTIONS,
  NOTICE_AUDIENCES,
  NOTICE_CATEGORIES,
  NOTICE_PRIORITIES,
  NOTICE_STATUSES,
  NOTICE_TARGET_ROLES,
} from '../constants/collections.js';
import { v, validatePayload } from '../db/validators.js';
import { createBaseModel } from './baseModel.js';

const noticeSchema = {
  title: {
    required: true,
    validate: v.string({ minLength: 3, maxLength: 200 }),
  },
  content: {
    required: true,
    validate: v.string({ minLength: 3, maxLength: 10000 }),
  },
  category: {
    default: 'general',
    validate: v.enum(NOTICE_CATEGORIES),
  },
  priority: {
    default: 'normal',
    validate: v.enum(NOTICE_PRIORITIES),
  },
  targetAudience: {
    default: 'all',
    validate: v.enum(NOTICE_AUDIENCES),
  },
  targetRoles: {
    default: () => ['all'],
    validate: v.enumArray(NOTICE_TARGET_ROLES, { minItems: 1, unique: true }),
  },
  departmentIds: {
    default: () => [],
    validate: v.objectIdArray({ unique: true }),
  },
  semesterIds: {
    default: () => [],
    validate: v.objectIdArray({ unique: true }),
  },
  attachments: {
    default: () => [],
    validate: v.attachments(),
  },
  createdBy: {
    required: true,
    validate: v.objectId(),
  },
  publishedAt: {
    default: null,
    nullable: true,
    validate: v.date(),
  },
  expiresAt: {
    default: null,
    nullable: true,
    validate: v.date(),
  },
  isPinned: {
    default: false,
    validate: v.boolean(),
  },
  status: {
    default: 'draft',
    validate: v.enum(NOTICE_STATUSES),
  },
};

export function validateNotice(payload, options = {}) {
  return validatePayload(noticeSchema, payload, {
    ...options,
    collectionName: COLLECTIONS.NOTICES,
    customValidate: (output, { partial }) => {
      if (!partial) {
        if (output.targetAudience === 'teacher') {
          output.targetRoles = ['teacher'];
        } else if (output.targetAudience === 'student') {
          output.targetRoles = ['student'];
        } else {
          output.targetRoles = ['all'];
        }

        if (
          output.targetAudience === 'department' &&
          (!Array.isArray(output.departmentIds) || output.departmentIds.length === 0)
        ) {
          return [
            {
              field: 'departmentIds',
              message: 'Please select a department for department-specific notices.',
            },
          ];
        }

        if (output.status === 'published' && !output.publishedAt) {
          output.publishedAt = new Date();
        }
      }

      if (
        output.publishedAt &&
        output.expiresAt &&
        output.expiresAt < output.publishedAt
      ) {
        return [
          {
            field: 'expiresAt',
            message: 'expiresAt must be on or after publishedAt',
          },
        ];
      }
      return [];
    },
  });
}

const base = createBaseModel({
  collectionName: COLLECTIONS.NOTICES,
  validate: validateNotice,
});

export const NoticeModel = {
  ...base,

  findPublishedForRole(role, options = {}) {
    return base.findMany(
      {
        status: 'published',
        targetRoles: { $in: ['all', role] },
        $or: [{ expiresAt: null }, { expiresAt: { $gte: new Date() } }],
      },
      { sort: { isPinned: -1, publishedAt: -1 }, ...options }
    );
  },
};
