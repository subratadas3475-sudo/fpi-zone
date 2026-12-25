import { MATERIAL_TYPES } from '../constants/collections.js';
import {
  ValidationError,
  isValidObjectId,
  toObjectId,
} from '../db/validators.js';
import {
  DepartmentModel,
  RoutineModel,
  SemesterModel,
  StudentModel,
  StudyMaterialModel,
  SubjectModel,
  TeacherModel,
  validateStudyMaterial,
} from '../models/index.js';
import {
  getStorageService,
  parseAndValidateMaterialUpload,
} from '../services/storageService.js';
import { escapeRegex, parsePagination } from '../utils/queryHelpers.js';

const HTTP_URL_REGEX = /^https?:\/\/.+/i;

async function resolveTeacher(user) {
  return (
    (await TeacherModel.findOne({ userId: toObjectId(user.id, 'userId') })) ||
    (await TeacherModel.findByEmail(user.email))
  );
}

async function resolveStudent(user) {
  return (
    (await StudentModel.findOne({ userId: toObjectId(user.id, 'userId') })) ||
    (await StudentModel.findByEmail(user.email))
  );
}

async function getTeacherAllowedSubjectIds(teacher) {
  const idMap = new Map();
  for (const id of teacher.assignedSubjects || []) {
    idMap.set(id.toString(), id);
  }
  const routineRows = await RoutineModel.getCollection()
    .aggregate([
      { $match: { teacherId: teacher._id, status: 'published' } },
      { $group: { _id: '$subjectId' } },
    ])
    .toArray();
  for (const row of routineRows) {
    if (row?._id) idMap.set(row._id.toString(), row._id);
  }
  return Array.from(idMap.values());
}

async function assertTeacherAssignedToSubject(teacher, subjectId) {
  const allowedIds = await getTeacherAllowedSubjectIds(teacher);
  const allowedSet = new Set(allowedIds.map((id) => id.toString()));
  if (!allowedSet.has(subjectId.toString())) {
    const err = new Error(
      'Access denied. You can only manage study materials for your assigned subjects.'
    );
    err.statusCode = 403;
    throw err;
  }
}

function materialLookupStages() {
  return [
    {
      $lookup: {
        from: 'departments',
        localField: 'departmentId',
        foreignField: '_id',
        as: '_department',
      },
    },
    {
      $lookup: {
        from: 'semesters',
        localField: 'semesterId',
        foreignField: '_id',
        as: '_semester',
      },
    },
    {
      $lookup: {
        from: 'subjects',
        localField: 'subjectId',
        foreignField: '_id',
        as: '_subject',
      },
    },
    {
      $lookup: {
        from: 'teachers',
        localField: 'teacherId',
        foreignField: '_id',
        as: '_teacher',
      },
    },
    {
      $project: {
        title: 1,
        description: 1,
        departmentId: 1,
        semesterId: 1,
        subjectId: 1,
        uploadedBy: 1,
        teacherId: 1,
        materialType: 1,
        fileUrl: 1,
        fileName: 1,
        fileSizeBytes: 1,
        mimeType: 1,
        storageProvider: 1,
        tags: 1,
        status: 1,
        createdAt: 1,
        updatedAt: 1,
        department: {
          $cond: [
            { $gt: [{ $size: '$_department' }, 0] },
            {
              _id: { $arrayElemAt: ['$_department._id', 0] },
              code: { $arrayElemAt: ['$_department.code', 0] },
              name: { $arrayElemAt: ['$_department.name', 0] },
            },
            null,
          ],
        },
        semester: {
          $cond: [
            { $gt: [{ $size: '$_semester' }, 0] },
            {
              _id: { $arrayElemAt: ['$_semester._id', 0] },
              number: { $arrayElemAt: ['$_semester.number', 0] },
              name: { $arrayElemAt: ['$_semester.name', 0] },
            },
            null,
          ],
        },
        subject: {
          $cond: [
            { $gt: [{ $size: '$_subject' }, 0] },
            {
              _id: { $arrayElemAt: ['$_subject._id', 0] },
              code: { $arrayElemAt: ['$_subject.code', 0] },
              name: { $arrayElemAt: ['$_subject.name', 0] },
            },
            null,
          ],
        },
        teacher: {
          $cond: [
            { $gt: [{ $size: '$_teacher' }, 0] },
            {
              _id: { $arrayElemAt: ['$_teacher._id', 0] },
              teacherId: { $arrayElemAt: ['$_teacher.teacherId', 0] },
              name: { $arrayElemAt: ['$_teacher.name', 0] },
            },
            null,
          ],
        },
      },
    },
  ];
}

async function findMaterialWithRelations(objectId) {
  const docs = await StudyMaterialModel.getCollection()
    .aggregate([{ $match: { _id: objectId } }, ...materialLookupStages()])
    .toArray();
  return docs[0] || null;
}

// ---------- AUTHORIZED FILE DOWNLOAD / PREVIEW ----------

export async function downloadStudyMaterialFile(req, res, next) {
  try {
    const folder = req.params.folder;
    const filename = req.params.filename;
    const storageKey = `${folder}/${filename}`;

    const material = await StudyMaterialModel.findOne({ storageKey });
    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Study material not found.',
      });
    }

    // Strict RBAC access control
    if (req.user.role === 'student') {
      const student = await resolveStudent(req.user);
      if (
        !student ||
        material.status !== 'active' ||
        student.departmentId.toString() !== material.departmentId.toString() ||
        student.semesterId.toString() !== material.semesterId.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. This material is restricted to another class.',
        });
      }
    } else if (req.user.role === 'teacher') {
      const teacher = await resolveTeacher(req.user);
      const isOwner =
        teacher && material.teacherId?.toString() === teacher._id.toString();
      if (!teacher) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
      if (!isOwner) {
        const allowed = await getTeacherAllowedSubjectIds(teacher);
        const allowedSet = new Set(allowed.map((id) => id.toString()));
        if (!allowedSet.has(material.subjectId.toString())) {
          return res.status(403).json({
            success: false,
            message: 'Access denied. You are not assigned to this subject.',
          });
        }
      }
    }
    // Admin always has access

    const storage = getStorageService();
    const resolved = await storage.resolveForDownload(storageKey);

    if (resolved.mode === 'redirect') {
      return res.redirect(resolved.url);
    }

    const downloadName = (material.fileName || filename).replace(/["\r\n]/g, '_');
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';

    res.setHeader('Content-Type', resolved.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${downloadName}"`
    );
    return res.sendFile(resolved.filePath);
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return res.status(404).json({
        success: false,
        message: 'Stored file could not be found.',
      });
    }
    return next(error);
  }
}

// ---------- TEACHER ENDPOINTS ----------

export async function getTeacherMaterialOptions(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const [subjectIds, departments, semesters] = await Promise.all([
      getTeacherAllowedSubjectIds(teacher),
      DepartmentModel.findActive({ projection: { code: 1, name: 1 } }),
      SemesterModel.findAllOrdered({ projection: { number: 1, name: 1 } }),
    ]);

    const subjects =
      subjectIds.length > 0
        ? await SubjectModel.getCollection()
            .aggregate([
              { $match: { _id: { $in: subjectIds }, status: 'active' } },
              { $sort: { code: 1 } },
              {
                $lookup: {
                  from: 'departments',
                  localField: 'departmentId',
                  foreignField: '_id',
                  as: '_department',
                },
              },
              {
                $lookup: {
                  from: 'semesters',
                  localField: 'semesterId',
                  foreignField: '_id',
                  as: '_semester',
                },
              },
              {
                $project: {
                  code: 1,
                  name: 1,
                  departmentId: 1,
                  semesterId: 1,
                  departmentCode: {
                    $ifNull: [{ $arrayElemAt: ['$_department.code', 0] }, null],
                  },
                  semesterName: {
                    $ifNull: [{ $arrayElemAt: ['$_semester.name', 0] }, null],
                  },
                },
              },
            ])
            .toArray()
        : [];

    return res.status(200).json({
      success: true,
      storageProvider: getStorageService().provider,
      departments,
      semesters,
      subjects,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listTeacherMaterials(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 12 });
    const match = { teacherId: teacher._id };

    if (req.query.subjectId && isValidObjectId(req.query.subjectId)) {
      match.subjectId = toObjectId(req.query.subjectId, 'subjectId');
    }
    if (req.query.materialType && MATERIAL_TYPES.includes(req.query.materialType)) {
      match.materialType = req.query.materialType;
    }
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      match.$or = [{ title: regex }, { description: regex }, { fileName: regex }];
    }

    const [total, materials] = await Promise.all([
      StudyMaterialModel.count(match),
      StudyMaterialModel.getCollection()
        .aggregate([
          { $match: match },
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...materialLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      materials,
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

export async function createTeacherMaterial(req, res, next) {
  let savedStorageKey = null;

  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const raw = req.body || {};
    if (!raw.subjectId || !isValidObjectId(raw.subjectId)) {
      throw new ValidationError('Please select an assigned subject.', [
        { field: 'subjectId', message: 'Subject is required.' },
      ]);
    }
    const subjectId = toObjectId(raw.subjectId, 'subjectId');
    await assertTeacherAssignedToSubject(teacher, subjectId);

    const subject = await SubjectModel.findById(subjectId);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    const departmentId = raw.departmentId
      ? toObjectId(raw.departmentId, 'departmentId')
      : subject.departmentId;
    const semesterId = raw.semesterId
      ? toObjectId(raw.semesterId, 'semesterId')
      : subject.semesterId;

    const isExternalLink = raw.sourceType === 'link' || Boolean(raw.externalUrl);
    let materialType;
    let fileUrl;
    let fileName = null;
    let fileSizeBytes = null;
    let mimeType = null;
    let storageProvider = 'external';

    if (isExternalLink) {
      const url = typeof raw.externalUrl === 'string' ? raw.externalUrl.trim() : '';
      if (!HTTP_URL_REGEX.test(url)) {
        throw new ValidationError('Please enter a valid http(s) resource link.', [
          { field: 'externalUrl', message: 'Must start with http:// or https://' },
        ]);
      }
      materialType = 'link';
      fileUrl = url;
      fileName = raw.title ? String(raw.title).trim().slice(0, 120) : url;
    } else {
      const parsed = parseAndValidateMaterialUpload({
        fileName: raw.fileName,
        dataUrl: raw.dataUrl,
      });
      const storage = getStorageService();
      const stored = await storage.save({
        folder: 'materials',
        ext: parsed.ext,
        buffer: parsed.buffer,
        mimeType: parsed.mimeType,
        originalName: parsed.originalName,
      });

      savedStorageKey = stored.storageKey;
      materialType = parsed.materialType;
      fileUrl = stored.fileUrl;
      fileName = parsed.originalName;
      fileSizeBytes = parsed.sizeBytes;
      mimeType = parsed.mimeType;
      storageProvider = stored.storageProvider;
    }

    const validated = validateStudyMaterial(
      {
        title: raw.title,
        description: raw.description?.trim() ? raw.description.trim() : null,
        departmentId,
        semesterId,
        subjectId,
        uploadedBy: req.user._id,
        teacherId: teacher._id,
        materialType,
        fileUrl,
        fileName,
        fileSizeBytes,
        mimeType,
        storageProvider,
        storageKey: savedStorageKey,
        tags: Array.isArray(raw.tags) ? raw.tags : [],
        status: 'active',
      },
      { partial: false }
    );

    const created = await StudyMaterialModel.create(validated);
    const enriched = await findMaterialWithRelations(created._id);

    return res.status(201).json({
      success: true,
      message: 'Study material uploaded successfully.',
      material: enriched,
    });
  } catch (error) {
    if (savedStorageKey) {
      await getStorageService().remove(savedStorageKey).catch(() => {});
    }
    return next(error);
  }
}

export async function updateTeacherMaterial(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher profile not found.' });
    }

    const objectId = toObjectId(req.params.id, 'id');
    const existing = await StudyMaterialModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Study material not found.' });
    }

    if (existing.teacherId?.toString() !== teacher._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only edit your own study materials.',
      });
    }

    const raw = req.body || {};
    const updates = {};

    if (raw.title !== undefined) updates.title = raw.title;
    if (raw.description !== undefined) {
      updates.description = raw.description?.trim() ? raw.description.trim() : null;
    }
    if (raw.subjectId !== undefined) {
      const nextSubjId = toObjectId(raw.subjectId, 'subjectId');
      await assertTeacherAssignedToSubject(teacher, nextSubjId);
      updates.subjectId = nextSubjId;
    }
    if (raw.departmentId !== undefined) {
      updates.departmentId = toObjectId(raw.departmentId, 'departmentId');
    }
    if (raw.semesterId !== undefined) {
      updates.semesterId = toObjectId(raw.semesterId, 'semesterId');
    }
    if (raw.externalUrl !== undefined && existing.materialType === 'link') {
      const url = String(raw.externalUrl).trim();
      if (!HTTP_URL_REGEX.test(url)) {
        throw new ValidationError('Please enter a valid http(s) resource link.', [
          { field: 'externalUrl', message: 'Must start with http:// or https://' },
        ]);
      }
      updates.fileUrl = url;
    }

    const validated = validateStudyMaterial(updates, { partial: true });
    await StudyMaterialModel.updateById(objectId, validated);
    const enriched = await findMaterialWithRelations(objectId);

    return res.status(200).json({
      success: true,
      message: 'Study material updated successfully.',
      material: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteTeacherMaterial(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher profile not found.' });
    }

    const objectId = toObjectId(req.params.id, 'id');
    const existing = await StudyMaterialModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Study material not found.' });
    }

    if (existing.teacherId?.toString() !== teacher._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only delete your own study materials.',
      });
    }

    await StudyMaterialModel.deleteById(objectId);
    if (existing.storageKey) {
      await getStorageService().remove(existing.storageKey).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: 'Study material deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
}

// ---------- STUDENT ENDPOINT ----------

export async function getStudentMaterials(req, res, next) {
  try {
    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found for this account.',
      });
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 12 });
    const match = {
      status: 'active',
      departmentId: student.departmentId,
      semesterId: student.semesterId,
    };

    if (req.query.subjectId && isValidObjectId(req.query.subjectId)) {
      match.subjectId = toObjectId(req.query.subjectId, 'subjectId');
    }
    if (req.query.materialType && MATERIAL_TYPES.includes(req.query.materialType)) {
      match.materialType = req.query.materialType;
    }
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      match.$or = [{ title: regex }, { description: regex }, { fileName: regex }];
    }

    const [subjects, department, semester, total, materials] = await Promise.all([
      SubjectModel.findMany(
        {
          departmentId: student.departmentId,
          semesterId: student.semesterId,
          status: 'active',
        },
        { sort: { code: 1 }, projection: { code: 1, name: 1 } }
      ),
      DepartmentModel.findById(student.departmentId, { projection: { code: 1, name: 1 } }),
      SemesterModel.findById(student.semesterId, { projection: { name: 1 } }),
      StudyMaterialModel.count(match),
      StudyMaterialModel.getCollection()
        .aggregate([
          { $match: match },
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...materialLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      student: {
        _id: student._id,
        name: student.name,
        departmentCode: department?.code || null,
        semesterName: semester?.name || null,
      },
      subjects,
      materials,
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

// ---------- ADMIN ENDPOINTS ----------

export async function listAdminMaterials(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 15 });
    const match = {};

    if (req.query.departmentId && isValidObjectId(req.query.departmentId)) {
      match.departmentId = toObjectId(req.query.departmentId, 'departmentId');
    }
    if (req.query.semesterId && isValidObjectId(req.query.semesterId)) {
      match.semesterId = toObjectId(req.query.semesterId, 'semesterId');
    }
    if (req.query.subjectId && isValidObjectId(req.query.subjectId)) {
      match.subjectId = toObjectId(req.query.subjectId, 'subjectId');
    }
    if (req.query.materialType && MATERIAL_TYPES.includes(req.query.materialType)) {
      match.materialType = req.query.materialType;
    }
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      match.$or = [{ title: regex }, { description: regex }, { fileName: regex }];
    }

    const [total, materials] = await Promise.all([
      StudyMaterialModel.count(match),
      StudyMaterialModel.getCollection()
        .aggregate([
          { $match: match },
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...materialLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      materials,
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

export async function deleteAdminMaterial(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await StudyMaterialModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Study material not found.' });
    }

    await StudyMaterialModel.deleteById(objectId);
    if (existing.storageKey) {
      await getStorageService().remove(existing.storageKey).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: 'Study material deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
}
