import { DAYS_OF_WEEK } from '../constants/collections.js';
import { toObjectId } from '../db/validators.js';
import {
  DepartmentModel,
  NoticeModel,
  RoutineModel,
  StudentModel,
  StudyMaterialModel,
  SubjectModel,
  TeacherModel,
} from '../models/index.js';

function getCurrentDhakaDay() {
  const now = new Date();
  const dhakaTime = new Date(
    now.toLocaleString('en-US', { timeZone: 'Asia/Dhaka' })
  );
  const dayIndex = dhakaTime.getDay();
  const hours = String(dhakaTime.getHours()).padStart(2, '0');
  const minutes = String(dhakaTime.getMinutes()).padStart(2, '0');
  return {
    dayIndex,
    dayName: DAYS_OF_WEEK[dayIndex],
    time24h: `${hours}:${minutes}`,
  };
}

/**
 * Resolves the teacher document linked to the currently authenticated user.
 */
export async function findAuthenticatedTeacher(user) {
  const teacher =
    (await TeacherModel.findOne({ userId: toObjectId(user.id, 'userId') })) ||
    (await TeacherModel.findByEmail(user.email));
  return teacher;
}

/**
 * GET /api/teacher/dashboard
 * Returns strictly scoped real data for the authenticated teacher:
 * - Today's Classes
 * - Assigned Subjects
 * - Total Assigned Students (unique students in the teacher's assigned batches)
 * - Recent Notices (published & relevant to teacher/department)
 * - Recent Study Materials (own uploads or assigned subjects)
 */
export async function getTeacherDashboardData(req, res, next) {
  try {
    const teacher = await findAuthenticatedTeacher(req.user);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message:
          'No teacher profile is linked to this account. Please contact the administrator.',
      });
    }

    const { dayName, time24h } = getCurrentDhakaDay();
    const now = new Date();

    const assignedSubjectIds = Array.isArray(teacher.assignedSubjects)
      ? teacher.assignedSubjects
      : [];

    const [
      department,
      assignedSubjects,
      todaysClasses,
      routineBatches,
      recentNotices,
      recentStudyMaterials,
    ] = await Promise.all([
      DepartmentModel.findById(teacher.departmentId, {
        projection: { code: 1, name: 1 },
      }),
      assignedSubjectIds.length > 0
        ? SubjectModel.getCollection()
            .aggregate([
              {
                $match: {
                  _id: { $in: assignedSubjectIds },
                  status: 'active',
                },
              },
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
        : Promise.resolve([]),
      RoutineModel.getCollection()
        .aggregate([
          {
            $match: {
              teacherId: teacher._id,
              dayOfWeek: dayName,
              status: 'published',
            },
          },
          { $sort: { startTime: 1 } },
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
              dayOfWeek: 1,
              startTime: 1,
              endTime: 1,
              room: 1,
              classType: 1,
              shift: 1,
              session: 1,
              subjectCode: {
                $ifNull: [{ $arrayElemAt: ['$_subject.code', 0] }, null],
              },
              subjectName: {
                $ifNull: [{ $arrayElemAt: ['$_subject.name', 0] }, null],
              },
              departmentCode: {
                $ifNull: [{ $arrayElemAt: ['$_department.code', 0] }, null],
              },
              semesterName: {
                $ifNull: [{ $arrayElemAt: ['$_semester.name', 0] }, null],
              },
            },
          },
        ])
        .toArray(),
      RoutineModel.getCollection()
        .find(
          { teacherId: teacher._id, status: 'published' },
          { projection: { departmentId: 1, semesterId: 1, session: 1 } }
        )
        .toArray(),
      NoticeModel.findMany(
        {
          status: 'published',
          $and: [
            { $or: [{ expiresAt: null }, { expiresAt: { $gte: now } }] },
            {
              $or: [
                {
                  targetAudience: 'all',
                  $or: [
                    { departmentIds: { $size: 0 } },
                    { departmentIds: { $exists: false } },
                  ],
                },
                {
                  targetAudience: { $exists: false },
                  targetRoles: { $in: ['all', 'teacher'] },
                },
                {
                  targetAudience: 'teacher',
                  $or: [
                    { departmentIds: { $size: 0 } },
                    { departmentIds: teacher.departmentId },
                  ],
                },
                {
                  targetAudience: 'department',
                  departmentIds: teacher.departmentId,
                },
              ],
            },
          ],
        },
        {
          sort: { isPinned: -1, publishedAt: -1, createdAt: -1 },
          limit: 5,
          projection: {
            title: 1,
            content: 1,
            category: 1,
            priority: 1,
            isPinned: 1,
            publishedAt: 1,
            createdAt: 1,
          },
        }
      ),
      StudyMaterialModel.getCollection()
        .aggregate([
          {
            $match: {
              status: 'active',
              $or: [
                { teacherId: teacher._id },
                { uploadedBy: toObjectId(req.user.id, 'userId') },
                ...(assignedSubjectIds.length > 0
                  ? [{ subjectId: { $in: assignedSubjectIds } }]
                  : []),
              ],
            },
          },
          { $sort: { createdAt: -1 } },
          { $limit: 5 },
          {
            $lookup: {
              from: 'subjects',
              localField: 'subjectId',
              foreignField: '_id',
              as: '_subject',
            },
          },
          {
            $project: {
              title: 1,
              materialType: 1,
              fileUrl: 1,
              fileName: 1,
              createdAt: 1,
              subjectCode: {
                $ifNull: [{ $arrayElemAt: ['$_subject.code', 0] }, null],
              },
              subjectName: {
                $ifNull: [{ $arrayElemAt: ['$_subject.name', 0] }, null],
              },
            },
          },
        ])
        .toArray(),
    ]);

    // Calculate unique active students across assigned subject batches & routine batches
    const batchMap = new Map();
    for (const subj of assignedSubjects) {
      const key = `${subj.departmentId}|${subj.semesterId}`;
      batchMap.set(key, {
        departmentId: subj.departmentId,
        semesterId: subj.semesterId,
      });
    }
    for (const r of routineBatches) {
      const key = `${r.departmentId}|${r.semesterId}`;
      batchMap.set(key, {
        departmentId: r.departmentId,
        semesterId: r.semesterId,
      });
    }

    const batchFilters = Array.from(batchMap.values());
    const totalAssignedStudents =
      batchFilters.length > 0
        ? await StudentModel.count({
            status: 'active',
            $or: batchFilters,
          })
        : 0;

    return res.status(200).json({
      success: true,
      role: 'teacher',
      user: req.user,
      teacher: {
        _id: teacher._id,
        teacherId: teacher.teacherId,
        name: teacher.name,
        email: teacher.email,
        designation: teacher.designation,
        phone: teacher.phone,
        photo: teacher.photo,
        status: teacher.status,
        department: department
          ? { _id: department._id, code: department.code, name: department.name }
          : null,
      },
      overview: {
        today: dayName,
        currentTime: time24h,
        stats: {
          todaysClasses: todaysClasses.length,
          assignedSubjects: assignedSubjects.length,
          totalAssignedStudents,
          recentNotices: recentNotices.length,
          recentStudyMaterials: recentStudyMaterials.length,
        },
        todaysClasses,
        assignedSubjects,
        recentNotices,
        recentStudyMaterials,
        generatedAt: now.toISOString(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/teacher/profile
 * Returns the authenticated teacher's full profile with assigned subjects.
 */
export async function getTeacherProfile(req, res, next) {
  try {
    const teacher = await findAuthenticatedTeacher(req.user);
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found.',
      });
    }

    const [department, subjects] = await Promise.all([
      DepartmentModel.findById(teacher.departmentId, {
        projection: { code: 1, name: 1 },
      }),
      Array.isArray(teacher.assignedSubjects) && teacher.assignedSubjects.length > 0
        ? SubjectModel.findMany(
            { _id: { $in: teacher.assignedSubjects } },
            { sort: { code: 1 }, projection: { code: 1, name: 1, credit: 1, subjectType: 1 } }
          )
        : Promise.resolve([]),
    ]);

    return res.status(200).json({
      success: true,
      teacher: {
        ...teacher,
        department,
        subjects,
      },
    });
  } catch (error) {
    return next(error);
  }
}
