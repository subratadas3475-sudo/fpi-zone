import { GENERAL_STATUSES } from '../constants/collections.js';
import {
  DuplicateKeyError,
  toObjectId,
} from '../db/validators.js';
import {
  SemesterModel,
  StudentModel,
  SubjectModel,
  validateSemester,
} from '../models/index.js';
import { escapeRegex } from '../utils/queryHelpers.js';

function semesterStatsStages() {
  return [
    {
      $lookup: {
        from: 'students',
        localField: '_id',
        foreignField: 'semesterId',
        as: '_students',
      },
    },
    {
      $lookup: {
        from: 'subjects',
        localField: '_id',
        foreignField: 'semesterId',
        as: '_subjects',
      },
    },
    {
      $project: {
        name: 1,
        number: 1,
        status: 1,
        createdAt: 1,
        updatedAt: 1,
        studentCount: { $size: '$_students' },
        subjectCount: { $size: '$_subjects' },
      },
    },
  ];
}

async function assertUniqueSemester(data, { excludeId = null } = {}) {
  const notSelf = excludeId ? { _id: { $ne: excludeId } } : {};
  const [byNumber, byName] = await Promise.all([
    SemesterModel.findOne({ number: data.number, ...notSelf }),
    SemesterModel.findOne({
      name: new RegExp(`^${escapeRegex(data.name)}$`, 'i'),
      ...notSelf,
    }),
  ]);

  const errors = [];
  if (byNumber) {
    errors.push({ field: 'number', message: `Semester ${data.number} already exists.` });
  }
  if (byName) {
    errors.push({ field: 'name', message: 'Semester name already exists.' });
  }
  if (errors.length > 0) {
    const err = new DuplicateKeyError(errors[0].message);
    err.details = errors;
    throw err;
  }
}

export async function listSemesters(req, res, next) {
  try {
    const filter = {};

    if (req.query.search && String(req.query.search).trim()) {
      const term = String(req.query.search).trim();
      const regex = new RegExp(escapeRegex(term), 'i');
      const numeric = Number.parseInt(term, 10);
      filter.$or = [{ name: regex }];
      if (Number.isInteger(numeric)) {
        filter.$or.push({ number: numeric });
      }
    }

    if (req.query.status) {
      if (!GENERAL_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter.' });
      }
      filter.status = req.query.status;
    }

    const semesters = await SemesterModel.getCollection()
      .aggregate([
        { $match: filter },
        { $sort: { number: 1 } },
        ...semesterStatsStages(),
      ])
      .toArray();

    return res.status(200).json({
      success: true,
      count: semesters.length,
      semesters,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSemesterById(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const docs = await SemesterModel.getCollection()
      .aggregate([{ $match: { _id: objectId } }, ...semesterStatsStages()])
      .toArray();

    if (!docs[0]) {
      return res.status(404).json({ success: false, message: 'Semester not found.' });
    }

    return res.status(200).json({ success: true, semester: docs[0] });
  } catch (error) {
    return next(error);
  }
}

export async function createSemester(req, res, next) {
  try {
    const raw = req.body || {};
    const payload = {
      ...raw,
      number: raw.number !== undefined ? Number(raw.number) : undefined,
    };
    const validated = validateSemester(payload, { partial: false });
    await assertUniqueSemester(validated);

    const created = await SemesterModel.create(validated);
    return res.status(201).json({
      success: true,
      message: 'Semester created successfully.',
      semester: { ...created, studentCount: 0, subjectCount: 0 },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateSemester(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const existing = await SemesterModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Semester not found.' });
    }

    const raw = req.body || {};
    const payload = {
      ...raw,
      ...(raw.number !== undefined ? { number: Number(raw.number) } : {}),
    };
    const validated = validateSemester(payload, { partial: true });

    await assertUniqueSemester(
      {
        number: validated.number ?? existing.number,
        name: validated.name || existing.name,
      },
      { excludeId: objectId }
    );

    const updated = await SemesterModel.updateById(objectId, validated);
    const [studentCount, subjectCount] = await Promise.all([
      StudentModel.count({ semesterId: objectId }),
      SubjectModel.count({ semesterId: objectId }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Semester updated successfully.',
      semester: { ...updated, studentCount, subjectCount },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateSemesterStatus(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const status = req.body?.status;

    if (!GENERAL_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either "active" or "inactive".',
      });
    }

    const existing = await SemesterModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Semester not found.' });
    }

    const updated = await SemesterModel.updateById(objectId, { status });
    return res.status(200).json({
      success: true,
      message:
        status === 'active'
          ? 'Semester activated successfully.'
          : 'Semester deactivated successfully.',
      semester: updated,
    });
  } catch (error) {
    return next(error);
  }
}
