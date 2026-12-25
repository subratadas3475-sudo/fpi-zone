import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import env from '../config/env.js';
import {
  NOTICE_AUDIENCES,
  NOTICE_CATEGORIES,
  NOTICE_PRIORITIES,
  NOTICE_STATUSES,
} from '../constants/collections.js';
import {
  ValidationError,
  isValidObjectId,
  toObjectId,
} from '../db/validators.js';
import {
  DepartmentModel,
  NoticeModel,
  StudentModel,
  TeacherModel,
  validateNotice,
} from '../models/index.js';
import { escapeRegex, parsePagination } from '../utils/queryHelpers.js';

const UPLOAD_DIR = path.resolve(
  import.meta.dirname,
  '../../',
  env.LOCAL_UPLOAD_DIR || 'uploads',
  'notices'
);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const SAFE_FILENAME_REGEX = /^[a-f0-9-]+\.(pdf|png|jpg|webp|gif)$/i;

function noticeLookupStages() {
  return [
    {
      $lookup: {
        from: 'departments',
        localField: 'departmentIds',
        foreignField: '_id',
        as: '_departments',
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: 'createdBy',
        foreignField: '_id',
        as: '_author',
      },
    },
    {
      $project: {
        title: 1,
        content: 1,
        category: 1,
        priority: { $ifNull: ['$priority', 'normal'] },
        targetAudience: { $ifNull: ['$targetAudience', 'all'] },
        targetRoles: 1,
        departmentIds: 1,
        semesterIds: 1,
        attachments: 1,
        isPinned: 1,
        status: 1,
        publishedAt: 1,
        expiresAt: 1,
        createdAt: 1,
        updatedAt: 1,
        createdBy: 1,
        departments: {
          $map: {
            input: '$_departments',
            as: 'd',
            in: {
              _id: '$$d._id',
              code: '$$d.code',
              name: '$$d.name',
            },
          },
        },
        author: {
          $cond: [
            { $gt: [{ $size: '$_author' }, 0] },
            {
              _id: { $arrayElemAt: ['$_author._id', 0] },
              name: { $arrayElemAt: ['$_author.name', 0] },
              email: { $arrayElemAt: ['$_author.email', 0] },
            },
            null,
          ],
        },
      },
    },
  ];
}

async function findNoticeWithRelations(objectId) {
  const docs = await NoticeModel.getCollection()
    .aggregate([{ $match: { _id: objectId } }, ...noticeLookupStages()])
    .toArray();
  return docs[0] || null;
}

function normalizeAudienceAndDepartments({ targetAudience, departmentId, departmentIds }) {
  const audience = NOTICE_AUDIENCES.includes(targetAudience)
    ? targetAudience
    : 'all';

  let deptIds = [];
  if (Array.isArray(departmentIds) && departmentIds.length > 0) {
    deptIds = departmentIds.filter(Boolean);
  } else if (departmentId) {
    deptIds = [departmentId];
  }

  let targetRoles = ['all'];
  if (audience === 'teacher') targetRoles = ['teacher'];
  else if (audience === 'student') targetRoles = ['student'];
  else targetRoles = ['all'];

  return { targetAudience: audience, targetRoles, departmentIds: deptIds };
}

function buildRoleVisibilityFilter(role, userDepartmentId) {
  const now = new Date();
  const base = {
    status: 'published',
    $and: [
      { $or: [{ expiresAt: null }, { expiresAt: { $gte: now } }] },
      {
        $or: [
          // Everyone (no dept restriction)
          {
            targetAudience: 'all',
            $or: [{ departmentIds: { $size: 0 } }, { departmentIds: { $exists: false } }],
          },
          // Legacy records without targetAudience field matching role
          {
            targetAudience: { $exists: false },
            targetRoles: { $in: ['all', role] },
          },
          // Explicitly targeting this role (optionally filtered by dept)
          {
            targetAudience: role,
            $or: [
              { departmentIds: { $size: 0 } },
              ...(userDepartmentId ? [{ departmentIds: userDepartmentId }] : []),
            ],
          },
          // Specific department notice matching the user's department
          ...(userDepartmentId
            ? [{ targetAudience: 'department', departmentIds: userDepartmentId }]
            : []),
        ],
      },
    ],
  };
  return base;
}

// ---------- ATTACHMENT UPLOAD & SERVING ----------

export async function uploadNoticeAttachment(req, res, next) {
  try {
    const { name, dataUrl } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Attachment file name is required.',
      });
    }

    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid attachment payload.',
      });
    }

    const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported attachment encoding.',
      });
    }

    const mimeType = match[1].toLowerCase();
    const ext = ALLOWED_MIME_TYPES[mimeType];
    if (!ext) {
      return res.status(400).json({
        success: false,
        message: 'Only PDF and image files (PNG, JPG, WEBP, GIF) are allowed.',
      });
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_ATTACHMENT_BYTES) {
      return res.status(400).json({
        success: false,
        message: 'Attachment size must be between 1 byte and 5 MB.',
      });
    }

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const storedName = `${crypto.randomUUID()}.${ext}`;
    const filePath = path.join(UPLOAD_DIR, storedName);
    await fs.writeFile(filePath, buffer);

    return res.status(201).json({
      success: true,
      message: 'Attachment uploaded successfully.',
      attachment: {
        name: name.trim().slice(0, 200),
        url: `/api/notices/attachments/${storedName}`,
        mimeType,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function serveNoticeAttachment(req, res, next) {
  try {
    const filename = req.params.filename;
    if (!SAFE_FILENAME_REGEX.test(filename)) {
      return res.status(400).json({ success: false, message: 'Invalid filename.' });
    }

    const filePath = path.join(UPLOAD_DIR, path.basename(filename));
    const ext = path.extname(filename).toLowerCase().slice(1);
    const mimeByExt = {
      pdf: 'application/pdf',
      png: 'image/png',
      jpg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
    };

    try {
      await fs.access(filePath);
    } catch {
      return res.status(404).json({ success: false, message: 'Attachment not found.' });
    }

    res.setHeader('Content-Type', mimeByExt[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    return res.sendFile(filePath);
  } catch (error) {
    return next(error);
  }
}

// ---------- ADMIN ENDPOINTS ----------

export async function listAdminNotices(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 12 });
    const filter = {};

    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [{ title: regex }, { content: regex }];
    }

    if (req.query.category && NOTICE_CATEGORIES.includes(req.query.category)) {
      filter.category = req.query.category;
    }

    if (req.query.priority && NOTICE_PRIORITIES.includes(req.query.priority)) {
      filter.priority = req.query.priority;
    }

    if (req.query.status && NOTICE_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    if (req.query.targetAudience && NOTICE_AUDIENCES.includes(req.query.targetAudience)) {
      filter.targetAudience = req.query.targetAudience;
    }

    if (req.query.departmentId && isValidObjectId(req.query.departmentId)) {
      filter.departmentIds = toObjectId(req.query.departmentId, 'departmentId');
    }

    const [total, notices] = await Promise.all([
      NoticeModel.count(filter),
      NoticeModel.getCollection()
        .aggregate([
          { $match: filter },
          { $sort: { isPinned: -1, publishedAt: -1, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...noticeLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      notices,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAdminNoticeById(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const notice = await findNoticeWithRelations(objectId);
    if (!notice) {
      return res.status(404).json({ success: false, message: 'Notice not found.' });
    }
    return res.status(200).json({ success: true, notice });
  } catch (error) {
    return next(error);
  }
}

export async function createNotice(req, res, next) {
  try {
    const raw = req.body || {};
    const { targetAudience, targetRoles, departmentIds } =
      normalizeAudienceAndDepartments(raw);

    if (departmentIds.length > 0) {
      const deptObjIds = departmentIds.map((id) => toObjectId(id, 'departmentIds'));
      const count = await DepartmentModel.count({ _id: { $in: deptObjIds } });
      if (count !== deptObjIds.length) {
        throw new ValidationError('Selected department does not exist.', [
          { field: 'departmentIds', message: 'Selected department was not found.' },
        ]);
      }
    }

    const payload = {
      title: raw.title,
      content: raw.content,
      category: raw.category || 'general',
      priority: raw.priority || 'normal',
      targetAudience,
      targetRoles,
      departmentIds: targetAudience === 'all' ? [] : departmentIds,
      semesterIds: Array.isArray(raw.semesterIds) ? raw.semesterIds : [],
      attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
      createdBy: req.user._id,
      publishedAt: raw.publishedAt ? new Date(raw.publishedAt) : null,
      expiresAt: raw.expiresAt ? new Date(raw.expiresAt) : null,
      isPinned: Boolean(raw.isPinned || raw.priority === 'urgent'),
      status: raw.status || 'draft',
    };

    const validated = validateNotice(payload, { partial: false });
    const created = await NoticeModel.create(validated);
    const enriched = await findNoticeWithRelations(created._id);

    return res.status(201).json({
      success: true,
      message:
        validated.status === 'published'
          ? 'Notice created and published successfully.'
          : 'Notice saved as draft successfully.',
      notice: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateNotice(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await NoticeModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Notice not found.' });
    }

    const raw = req.body || {};
    const updates = {};

    if (raw.title !== undefined) updates.title = raw.title;
    if (raw.content !== undefined) updates.content = raw.content;
    if (raw.category !== undefined) updates.category = raw.category;
    if (raw.priority !== undefined) updates.priority = raw.priority;
    if (raw.isPinned !== undefined) updates.isPinned = Boolean(raw.isPinned);
    if (raw.status !== undefined) updates.status = raw.status;
    if (raw.attachments !== undefined) updates.attachments = raw.attachments;
    if (raw.publishedAt !== undefined) {
      updates.publishedAt = raw.publishedAt ? new Date(raw.publishedAt) : null;
    }
    if (raw.expiresAt !== undefined) {
      updates.expiresAt = raw.expiresAt ? new Date(raw.expiresAt) : null;
    }

    if (
      raw.targetAudience !== undefined ||
      raw.departmentId !== undefined ||
      raw.departmentIds !== undefined
    ) {
      const { targetAudience, targetRoles, departmentIds } =
        normalizeAudienceAndDepartments({
          targetAudience: raw.targetAudience ?? existing.targetAudience ?? 'all',
          departmentId: raw.departmentId,
          departmentIds: raw.departmentIds,
        });

      if (targetAudience === 'department' && departmentIds.length === 0) {
        throw new ValidationError('Select a department for department-specific notices.', [
          { field: 'departmentIds', message: 'Please select a department.' },
        ]);
      }

      if (departmentIds.length > 0) {
        const deptObjIds = departmentIds.map((id) => toObjectId(id, 'departmentIds'));
        const count = await DepartmentModel.count({ _id: { $in: deptObjIds } });
        if (count !== deptObjIds.length) {
          throw new ValidationError('Selected department does not exist.', [
            { field: 'departmentIds', message: 'Selected department was not found.' },
          ]);
        }
      }

      updates.targetAudience = targetAudience;
      updates.targetRoles = targetRoles;
      updates.departmentIds = targetAudience === 'all' ? [] : departmentIds;
    }

    if (updates.status === 'published' && !updates.publishedAt && !existing.publishedAt) {
      updates.publishedAt = new Date();
    }

    const validated = validateNotice(updates, { partial: true });
    await NoticeModel.updateById(objectId, validated);
    const enriched = await findNoticeWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message: 'Notice updated successfully.',
      notice: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateNoticeStatus(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const status = req.body?.status;

    if (!NOTICE_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${NOTICE_STATUSES.join(', ')}`,
      });
    }

    const existing = await NoticeModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Notice not found.' });
    }

    const updates = { status };
    if (status === 'published' && !existing.publishedAt) {
      updates.publishedAt = new Date();
    }

    await NoticeModel.updateById(objectId, updates);
    const enriched = await findNoticeWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message:
        status === 'published'
          ? 'Notice published successfully.'
          : status === 'draft'
            ? 'Notice unpublished (moved to draft).'
            : 'Notice archived.',
      notice: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteNotice(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await NoticeModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Notice not found.' });
    }

    await NoticeModel.deleteById(objectId);

    // Best-effort cleanup of local uploaded attachment files
    for (const att of existing.attachments || []) {
      if (typeof att?.url === 'string' && att.url.startsWith('/api/notices/attachments/')) {
        const filename = path.basename(att.url);
        if (SAFE_FILENAME_REGEX.test(filename)) {
          await fs.unlink(path.join(UPLOAD_DIR, filename)).catch(() => {});
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Notice deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
}

// ---------- TEACHER & STUDENT ENDPOINTS ----------

async function getProfileDepartmentId(user) {
  if (user.role === 'teacher') {
    const teacher =
      (await TeacherModel.findOne({ userId: toObjectId(user.id, 'userId') })) ||
      (await TeacherModel.findByEmail(user.email));
    return teacher?.departmentId || null;
  }
  if (user.role === 'student') {
    const student =
      (await StudentModel.findOne({ userId: toObjectId(user.id, 'userId') })) ||
      (await StudentModel.findByEmail(user.email));
    return student?.departmentId || null;
  }
  return null;
}

export async function listRelevantNotices(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 12 });
    const deptId = await getProfileDepartmentId(req.user);
    const filter = buildRoleVisibilityFilter(req.user.role, deptId);

    if (req.query.category && NOTICE_CATEGORIES.includes(req.query.category)) {
      filter.category = req.query.category;
    }

    if (req.query.priority && NOTICE_PRIORITIES.includes(req.query.priority)) {
      filter.priority = req.query.priority;
    }

    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$and.push({ $or: [{ title: regex }, { content: regex }] });
    }

    const [total, notices] = await Promise.all([
      NoticeModel.count(filter),
      NoticeModel.getCollection()
        .aggregate([
          { $match: filter },
          { $sort: { isPinned: -1, publishedAt: -1, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...noticeLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      notices,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getRelevantNoticeById(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const deptId = await getProfileDepartmentId(req.user);
    const visibility = buildRoleVisibilityFilter(req.user.role, deptId);

    const docs = await NoticeModel.getCollection()
      .aggregate([
        { $match: { _id: objectId, ...visibility } },
        ...noticeLookupStages(),
      ])
      .toArray();

    if (!docs[0]) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found or you do not have access to view it.',
      });
    }

    return res.status(200).json({
      success: true,
      notice: docs[0],
    });
  } catch (error) {
    return next(error);
  }
}
