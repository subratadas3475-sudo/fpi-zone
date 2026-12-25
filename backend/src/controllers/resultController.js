import { getDatabase } from '../config/db.js';
import { EXAM_TYPES, RESULT_STATUSES } from '../constants/collections.js';
import {
  DuplicateKeyError,
  ValidationError,
  isValidObjectId,
  toObjectId,
} from '../db/validators.js';
import {
  DepartmentModel,
  ResultModel,
  RoutineModel,
  SemesterModel,
  STARTER_GRADING_RULES,
  StudentModel,
  SubjectModel,
  TeacherModel,
  calculateGrade,
} from '../models/index.js';
import { parsePagination } from '../utils/queryHelpers.js';

const GRADING_CONFIG_KEY = 'grading_rules';

function getSettingsCollection() {
  return getDatabase().collection('settings');
}

export async function getGradingRulesConfig() {
  const doc = await getSettingsCollection().findOne({ key: GRADING_CONFIG_KEY });
  if (doc && Array.isArray(doc.rules) && doc.rules.length > 0) {
    return {
      isConfigured: true,
      name: doc.name || 'Custom Grading Scale',
      maxGradePoint: Number(doc.maxGradePoint) || 4,
      passMarkPercent:
        typeof doc.passMarkPercent === 'number' ? doc.passMarkPercent : 40,
      rules: [...doc.rules].sort((a, b) => b.minPercent - a.minPercent),
      updatedAt: doc.updatedAt || null,
    };
  }
  return {
    isConfigured: false,
    ...STARTER_GRADING_RULES,
    updatedAt: null,
  };
}

function validateGradingRulesPayload(body = {}) {
  const name =
    typeof body.name === 'string' && body.name.trim().length >= 2
      ? body.name.trim().slice(0, 120)
      : 'Custom Grading Scale';
  const passMarkPercent = Number(body.passMarkPercent);
  const rawRules = body.rules;

  if (!Number.isFinite(passMarkPercent) || passMarkPercent < 0 || passMarkPercent > 100) {
    throw new ValidationError('passMarkPercent must be a number between 0 and 100.');
  }

  if (!Array.isArray(rawRules) || rawRules.length < 2) {
    throw new ValidationError('Provide at least 2 grading rule bands.');
  }

  const seenMin = new Set();
  const normalized = rawRules.map((rule, idx) => {
    const minPercent = Number(rule?.minPercent);
    const grade = typeof rule?.grade === 'string' ? rule.grade.trim() : '';
    const gradePoint = Number(rule?.gradePoint);
    const isPass =
      typeof rule?.isPass === 'boolean' ? rule.isPass : minPercent >= passMarkPercent;

    if (!Number.isFinite(minPercent) || minPercent < 0 || minPercent > 100) {
      throw new ValidationError(`Rule ${idx + 1}: minPercent must be 0–100.`);
    }
    if (!grade || grade.length > 10) {
      throw new ValidationError(`Rule ${idx + 1}: grade label is required (max 10 chars).`);
    }
    if (!Number.isFinite(gradePoint) || gradePoint < 0) {
      throw new ValidationError(`Rule ${idx + 1}: gradePoint must be >= 0.`);
    }
    if (seenMin.has(minPercent)) {
      throw new ValidationError(`Duplicate minPercent threshold: ${minPercent}%.`);
    }
    seenMin.add(minPercent);

    return { minPercent, grade, gradePoint: Number(gradePoint.toFixed(2)), isPass };
  });

  normalized.sort((a, b) => b.minPercent - a.minPercent);
  if (normalized[normalized.length - 1].minPercent !== 0) {
    throw new ValidationError('The lowest grading band must start at 0%.');
  }

  const maxGradePoint = Math.max(...normalized.map((r) => r.gradePoint));

  return { name, passMarkPercent, maxGradePoint, rules: normalized };
}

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
      'Access denied. You can only manage results for your assigned subjects.'
    );
    err.statusCode = 403;
    throw err;
  }
}

function resultLookupStages() {
  return [
    {
      $lookup: {
        from: 'students',
        localField: 'studentId',
        foreignField: '_id',
        as: '_student',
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
        studentId: 1,
        subjectId: 1,
        teacherId: 1,
        departmentId: 1,
        semesterId: 1,
        session: 1,
        examType: 1,
        fullMarks: 1,
        obtainedMarks: 1,
        theoryMarks: 1,
        practicalMarks: 1,
        totalMarks: 1,
        grade: 1,
        gradePoint: 1,
        passStatus: 1,
        remarks: 1,
        status: 1,
        publishedAt: 1,
        createdAt: 1,
        updatedAt: 1,
        student: {
          $cond: [
            { $gt: [{ $size: '$_student' }, 0] },
            {
              _id: { $arrayElemAt: ['$_student._id', 0] },
              studentId: { $arrayElemAt: ['$_student.studentId', 0] },
              name: { $arrayElemAt: ['$_student.name', 0] },
              roll: { $arrayElemAt: ['$_student.roll', 0] },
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
              credit: { $arrayElemAt: ['$_subject.credit', 0] },
              totalMarks: { $arrayElemAt: ['$_subject.totalMarks', 0] },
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
      },
    },
  ];
}

function summarizeResults(records = []) {
  const totalSubjects = records.length;
  const passedCount = records.filter((r) => r.passStatus === 'pass').length;
  const failedCount = records.filter((r) => r.passStatus === 'fail').length;
  const totalFullMarks = records.reduce((sum, r) => sum + (Number(r.fullMarks) || 0), 0);
  const totalObtainedMarks = records.reduce((sum, r) => sum + (Number(r.obtainedMarks) || 0), 0);
  const percentage =
    totalFullMarks > 0
      ? Number(((totalObtainedMarks / totalFullMarks) * 100).toFixed(2))
      : 0;

  let weightedPoints = 0;
  let totalCredits = 0;
  for (const r of records) {
    const credit = Number(r.subject?.credit) || 1;
    weightedPoints += (Number(r.gradePoint) || 0) * credit;
    totalCredits += credit;
  }
  const gpa =
    totalCredits > 0 ? Number((weightedPoints / totalCredits).toFixed(2)) : 0;

  return {
    totalSubjects,
    passedCount,
    failedCount,
    totalFullMarks,
    totalObtainedMarks,
    percentage,
    gpa,
  };
}

// ---------- SHARED GRADING CONFIG ENDPOINTS ----------

export async function getGradingRules(req, res, next) {
  try {
    const config = await getGradingRulesConfig();
    return res.status(200).json({
      success: true,
      gradingConfig: config,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateGradingRules(req, res, next) {
  try {
    const validated = validateGradingRulesPayload(req.body);

    await getSettingsCollection().updateOne(
      { key: GRADING_CONFIG_KEY },
      {
        $set: {
          key: GRADING_CONFIG_KEY,
          ...validated,
          updatedBy: req.user?._id || null,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true }
    );

    const updated = await getGradingRulesConfig();
    return res.status(200).json({
      success: true,
      message: 'Grading rules updated successfully.',
      gradingConfig: updated,
    });
  } catch (error) {
    return next(error);
  }
}

// ---------- TEACHER ENDPOINTS ----------

export async function getTeacherResultOptions(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const [subjectIds, gradingConfig] = await Promise.all([
      getTeacherAllowedSubjectIds(teacher),
      getGradingRulesConfig(),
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
                  credit: 1,
                  subjectType: 1,
                  totalMarks: 1,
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
      examTypes: EXAM_TYPES,
      gradingConfig,
      subjects,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/teacher/results/sheet?subjectId=...&examType=...&session=...
 * Loads assigned students for a subject and any existing results (draft/published).
 */
export async function getTeacherResultSheet(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    if (!req.query.subjectId || !isValidObjectId(req.query.subjectId)) {
      throw new ValidationError('A valid subjectId is required.');
    }
    const examType = req.query.examType || 'semester_final';
    if (!EXAM_TYPES.includes(examType)) {
      throw new ValidationError(`Invalid examType. Allowed: ${EXAM_TYPES.join(', ')}`);
    }

    const subjectId = toObjectId(req.query.subjectId, 'subjectId');
    await assertTeacherAssignedToSubject(teacher, subjectId);

    const subject = await SubjectModel.findById(subjectId);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    const sessionFilter = req.query.session ? String(req.query.session).trim() : '';
    const studentFilter = {
      departmentId: subject.departmentId,
      semesterId: subject.semesterId,
      status: 'active',
      ...(sessionFilter ? { session: sessionFilter } : {}),
    };

    const [gradingConfig, department, semester, students, sessions] =
      await Promise.all([
        getGradingRulesConfig(),
        DepartmentModel.findById(subject.departmentId, { projection: { code: 1, name: 1 } }),
        SemesterModel.findById(subject.semesterId, { projection: { number: 1, name: 1 } }),
        StudentModel.findMany(studentFilter, {
          sort: { roll: 1 },
          projection: {
            studentId: 1,
            name: 1,
            roll: 1,
            registrationNumber: 1,
            session: 1,
            photo: 1,
          },
        }),
        StudentModel.getCollection()
          .aggregate([
            {
              $match: {
                departmentId: subject.departmentId,
                semesterId: subject.semesterId,
                status: 'active',
              },
            },
            { $group: { _id: '$session' } },
            { $sort: { _id: 1 } },
          ])
          .toArray()
          .then((docs) => docs.map((d) => d._id).filter(Boolean)),
      ]);

    const existingResults =
      students.length > 0
        ? await ResultModel.findMany({
            studentId: { $in: students.map((s) => s._id) },
            subjectId,
            semesterId: subject.semesterId,
            examType,
            ...(sessionFilter ? { session: sessionFilter } : {}),
          })
        : [];

    const resultMap = new Map(
      existingResults.map((r) => [r.studentId.toString(), r])
    );

    const lockedByOther = existingResults.some(
      (r) => r.teacherId && r.teacherId.toString() !== teacher._id.toString()
    );

    const rows = students.map((student) => {
      const existing = resultMap.get(student._id.toString()) || null;
      return {
        student: {
          _id: student._id,
          studentId: student.studentId,
          name: student.name,
          roll: student.roll,
          registrationNumber: student.registrationNumber,
          session: student.session,
          photo: student.photo || null,
        },
        resultId: existing?._id || null,
        obtainedMarks: existing ? existing.obtainedMarks : '',
        fullMarks: existing?.fullMarks || subject.totalMarks || 100,
        grade: existing?.grade || null,
        gradePoint: existing?.gradePoint ?? null,
        passStatus: existing?.passStatus || null,
        remarks: existing?.remarks || '',
        status: existing?.status || null,
        alreadyRecorded: Boolean(existing),
      };
    });

    const defaultFullMarks = existingResults[0]?.fullMarks || subject.totalMarks || 100;

    return res.status(200).json({
      success: true,
      gradingConfig,
      subject: {
        _id: subject._id,
        code: subject.code,
        name: subject.name,
        credit: subject.credit,
        totalMarks: subject.totalMarks,
        departmentCode: department?.code || null,
        semesterName: semester?.name || null,
      },
      examType,
      sessions,
      defaultFullMarks,
      alreadySubmitted: existingResults.length > 0,
      lockedByAnotherTeacher: lockedByOther,
      students: rows,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Shared bulk/single result save handler for Teachers.
 * - POST rejects duplicates (409) when results already exist for student+subject+semester+session+examType.
 * - PUT updates existing records owned by this teacher (403 if owned by another teacher).
 */
async function saveTeacherResults(req, res, next, { mode = 'create' } = {}) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const {
      subjectId: rawSubjectId,
      examType = 'semester_final',
      fullMarks: rawFullMarks,
      status = 'draft',
      records,
    } = req.body || {};

    if (!rawSubjectId || !isValidObjectId(rawSubjectId)) {
      throw new ValidationError('A valid subjectId is required.');
    }
    if (!EXAM_TYPES.includes(examType)) {
      throw new ValidationError(`Invalid examType. Allowed: ${EXAM_TYPES.join(', ')}`);
    }
    if (!RESULT_STATUSES.includes(status)) {
      throw new ValidationError(`Invalid status. Allowed: ${RESULT_STATUSES.join(', ')}`);
    }

    const fullMarks = Number(rawFullMarks);
    if (!Number.isFinite(fullMarks) || fullMarks < 1) {
      throw new ValidationError('Full marks must be a positive number.', [
        { field: 'fullMarks', message: 'Full marks must be >= 1.' },
      ]);
    }

    if (!Array.isArray(records) || records.length === 0) {
      throw new ValidationError('Provide at least one student mark entry.');
    }

    const subjectId = toObjectId(rawSubjectId, 'subjectId');
    await assertTeacherAssignedToSubject(teacher, subjectId);

    const subject = await SubjectModel.findById(subjectId);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    const gradingConfig = await getGradingRulesConfig();
    const seen = new Set();
    const entries = [];

    for (let i = 0; i < records.length; i += 1) {
      const row = records[i];
      if (!row?.studentId || !isValidObjectId(row.studentId)) {
        throw new ValidationError(`Row ${i + 1}: Invalid studentId.`);
      }

      const obtainedMarks = Number(row.obtainedMarks);
      if (
        row.obtainedMarks === '' ||
        row.obtainedMarks === null ||
        row.obtainedMarks === undefined ||
        !Number.isFinite(obtainedMarks) ||
        obtainedMarks < 0 ||
        obtainedMarks > fullMarks
      ) {
        throw new ValidationError(
          `Row ${i + 1}: Obtained marks must be between 0 and ${fullMarks}.`
        );
      }

      const studentObjId = toObjectId(row.studentId, 'studentId');
      const key = studentObjId.toHexString();
      if (seen.has(key)) {
        throw new DuplicateKeyError('Duplicate student entry in marks submission.');
      }
      seen.add(key);

      entries.push({
        studentId: studentObjId,
        obtainedMarks: Number(obtainedMarks.toFixed(2)),
        remarks:
          typeof row.remarks === 'string' && row.remarks.trim()
            ? row.remarks.trim().slice(0, 300)
            : null,
      });
    }

    const studentIds = entries.map((e) => e.studentId);
    const validStudents = await StudentModel.findMany(
      {
        _id: { $in: studentIds },
        departmentId: subject.departmentId,
        semesterId: subject.semesterId,
      },
      { projection: { _id: 1, session: 1 } }
    );

    if (validStudents.length !== studentIds.length) {
      throw new ValidationError(
        'One or more students do not belong to this subject’s department and semester.'
      );
    }

    const studentMap = new Map(validStudents.map((s) => [s._id.toString(), s]));

    // Check existing records for duplicate / ownership enforcement
    const existingRecords = await ResultModel.findMany({
      studentId: { $in: studentIds },
      subjectId,
      semesterId: subject.semesterId,
      examType,
    });

    if (existingRecords.length > 0) {
      const ownedByOther = existingRecords.some(
        (rec) => rec.teacherId && rec.teacherId.toString() !== teacher._id.toString()
      );
      if (ownedByOther) {
        return res.status(403).json({
          success: false,
          message:
            'Results for this subject and exam were recorded by another teacher and cannot be overwritten.',
        });
      }

      if (mode === 'create') {
        const duplicateConflict = existingRecords.some((rec) => {
          const st = studentMap.get(rec.studentId.toString());
          return st && st.session === rec.session;
        });
        if (duplicateConflict) {
          throw new DuplicateKeyError(
            `Results already exist for ${subject.code} (${examType}). Use Update Results to modify them.`
          );
        }
      }
    }

    const saved = [];
    for (const entry of entries) {
      const student = studentMap.get(entry.studentId.toString());
      const computed = calculateGrade(entry.obtainedMarks, fullMarks, gradingConfig);

      const doc = await ResultModel.upsertResult({
        studentId: entry.studentId,
        subjectId,
        teacherId: teacher._id,
        departmentId: subject.departmentId,
        semesterId: subject.semesterId,
        session: student.session,
        examType,
        fullMarks,
        obtainedMarks: entry.obtainedMarks,
        theoryMarks: entry.obtainedMarks,
        practicalMarks: 0,
        totalMarks: entry.obtainedMarks,
        grade: computed.grade,
        gradePoint: computed.gradePoint,
        passStatus: computed.passStatus,
        remarks: entry.remarks,
        status,
        publishedBy: status === 'published' ? req.user._id : null,
        publishedAt: status === 'published' ? new Date() : null,
      });
      saved.push(doc);
    }

    return res.status(mode === 'create' ? 201 : 200).json({
      success: true,
      message:
        mode === 'create'
          ? `Saved ${saved.length} result(s) as ${status}.`
          : `Updated ${saved.length} result(s) (${status}).`,
      count: saved.length,
      results: saved,
    });
  } catch (error) {
    return next(error);
  }
}

export function createTeacherResults(req, res, next) {
  return saveTeacherResults(req, res, next, { mode: 'create' });
}

export function updateTeacherResults(req, res, next) {
  return saveTeacherResults(req, res, next, { mode: 'update' });
}

export async function listTeacherResults(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found for this account.',
      });
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
    const match = { teacherId: teacher._id };

    if (req.query.subjectId) {
      if (!isValidObjectId(req.query.subjectId)) {
        return res.status(400).json({ success: false, message: 'Invalid subjectId.' });
      }
      const subjectId = toObjectId(req.query.subjectId, 'subjectId');
      await assertTeacherAssignedToSubject(teacher, subjectId);
      match.subjectId = subjectId;
    }

    if (req.query.examType && EXAM_TYPES.includes(req.query.examType)) {
      match.examType = req.query.examType;
    }

    if (req.query.status && RESULT_STATUSES.includes(req.query.status)) {
      match.status = req.query.status;
    }

    const [total, results] = await Promise.all([
      ResultModel.count(match),
      ResultModel.getCollection()
        .aggregate([
          { $match: match },
          { $sort: { updatedAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...resultLookupStages(),
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      summary: summarizeResults(results),
      results,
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

export async function updateTeacherResultStatus(req, res, next) {
  try {
    const teacher = await resolveTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher profile not found.' });
    }

    const { subjectId: rawSubjectId, examType, status } = req.body || {};
    if (!rawSubjectId || !isValidObjectId(rawSubjectId)) {
      return res.status(400).json({ success: false, message: 'Invalid subjectId.' });
    }
    if (!EXAM_TYPES.includes(examType)) {
      return res.status(400).json({ success: false, message: 'Invalid examType.' });
    }
    if (!['draft', 'published'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be "draft" or "published".',
      });
    }

    const subjectId = toObjectId(rawSubjectId, 'subjectId');
    await assertTeacherAssignedToSubject(teacher, subjectId);

    const resUpdate = await ResultModel.getCollection().updateMany(
      { teacherId: teacher._id, subjectId, examType },
      {
        $set: {
          status,
          publishedBy: status === 'published' ? req.user._id : null,
          publishedAt: status === 'published' ? new Date() : null,
          updatedAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      success: true,
      message:
        resUpdate.modifiedCount > 0
          ? `Marked ${resUpdate.modifiedCount} result(s) as ${status}.`
          : 'No matching results found to update.',
      modifiedCount: resUpdate.modifiedCount,
    });
  } catch (error) {
    return next(error);
  }
}

// ---------- STUDENT ENDPOINT ----------

/**
 * GET /api/student/results
 * Students can view ONLY their own PUBLISHED results.
 */
export async function getStudentResults(req, res, next) {
  try {
    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found for this account.',
      });
    }

    const match = {
      studentId: student._id,
      status: 'published',
    };

    if (req.query.semesterId && isValidObjectId(req.query.semesterId)) {
      match.semesterId = toObjectId(req.query.semesterId, 'semesterId');
    }
    if (req.query.examType && EXAM_TYPES.includes(req.query.examType)) {
      match.examType = req.query.examType;
    }

    const [gradingConfig, department, semester, semesters, results] =
      await Promise.all([
        getGradingRulesConfig(),
        DepartmentModel.findById(student.departmentId, { projection: { code: 1, name: 1 } }),
        SemesterModel.findById(student.semesterId, { projection: { number: 1, name: 1 } }),
        SemesterModel.findAllOrdered({ projection: { number: 1, name: 1 } }),
        ResultModel.getCollection()
          .aggregate([
            { $match: match },
            { $sort: { semesterId: 1, subjectId: 1, examType: 1 } },
            ...resultLookupStages(),
          ])
          .toArray(),
      ]);

    return res.status(200).json({
      success: true,
      student: {
        _id: student._id,
        studentId: student.studentId,
        name: student.name,
        roll: student.roll,
        registrationNumber: student.registrationNumber,
        session: student.session,
        departmentCode: department?.code || null,
        departmentName: department?.name || null,
        semesterName: semester?.name || null,
      },
      semesters,
      examTypes: EXAM_TYPES,
      gradingConfig,
      summary: summarizeResults(results),
      results,
    });
  } catch (error) {
    return next(error);
  }
}

// ---------- ADMIN ENDPOINTS ----------

export async function listAdminResults(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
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
    if (req.query.examType && EXAM_TYPES.includes(req.query.examType)) {
      match.examType = req.query.examType;
    }
    if (req.query.status && RESULT_STATUSES.includes(req.query.status)) {
      match.status = req.query.status;
    }

    const [total, results, gradingConfig] = await Promise.all([
      ResultModel.count(match),
      ResultModel.getCollection()
        .aggregate([
          { $match: match },
          { $sort: { updatedAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          ...resultLookupStages(),
        ])
        .toArray(),
      getGradingRulesConfig(),
    ]);

    return res.status(200).json({
      success: true,
      gradingConfig,
      summary: summarizeResults(results),
      results,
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

export async function updateAdminResultStatus(req, res, next) {
  try {
    const objectId = toObjectId(req.params.id, 'id');
    const status = req.body?.status;

    if (!RESULT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${RESULT_STATUSES.join(', ')}`,
      });
    }

    const existing = await ResultModel.findById(objectId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Result not found.' });
    }

    await ResultModel.updateById(objectId, {
      status,
      publishedBy: status === 'published' ? req.user._id : null,
      publishedAt: status === 'published' ? new Date() : null,
    });

    return res.status(200).json({
      success: true,
      message: `Result status updated to ${status}.`,
    });
  } catch (error) {
    return next(error);
  }
}
