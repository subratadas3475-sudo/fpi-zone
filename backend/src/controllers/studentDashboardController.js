import { DAYS_OF_WEEK } from '../constants/collections.js';
import { toObjectId } from '../db/validators.js';
import {
  AttendanceModel,
  DepartmentModel,
  NoticeModel,
  ResultModel,
  RoutineModel,
  SemesterModel,
  StudentModel,
  StudyMaterialModel,
  SubjectModel,
} from '../models/index.js';

function getCurrentDhakaClock() {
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

export async function findAuthenticatedStudent(user) {
  return (
    (await StudentModel.findOne({ userId: toObjectId(user.id, 'userId') })) ||
    (await StudentModel.findByEmail(user.email))
  );
}

/**
 * GET /api/student/dashboard
 * Returns strictly scoped real data for the authenticated student only.
 */
export async function getStudentDashboardData(req, res, next) {
  try {
    const student = await findAuthenticatedStudent(req.user);

    if (!student) {
      return res.status(404).json({
        success: false,
        message:
          'No student profile is linked to this account. Please contact the administrator.',
      });
    }

    const { dayName, time24h } = getCurrentDhakaClock();
    const now = new Date();

    const [
      department,
      semester,
      totalSubjects,
      attendanceRows,
      todaysClasses,
      latestResultDocs,
      recentNotices,
      recentStudyMaterials,
    ] = await Promise.all([
      DepartmentModel.findById(student.departmentId, {
        projection: { code: 1, name: 1 },
      }),
      SemesterModel.findById(student.semesterId, {
        projection: { number: 1, name: 1 },
      }),
      SubjectModel.count({
        departmentId: student.departmentId,
        semesterId: student.semesterId,
        status: 'active',
      }),
      AttendanceModel.getCollection()
        .aggregate([
          { $match: { studentId: student._id } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ])
        .toArray(),
      RoutineModel.getCollection()
        .aggregate([
          {
            $match: {
              departmentId: student.departmentId,
              semesterId: student.semesterId,
              session: student.session,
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
              from: 'teachers',
              localField: 'teacherId',
              foreignField: '_id',
              as: '_teacher',
            },
          },
          {
            $project: {
              startTime: 1,
              endTime: 1,
              room: 1,
              classType: 1,
              shift: 1,
              subjectCode: {
                $ifNull: [{ $arrayElemAt: ['$_subject.code', 0] }, null],
              },
              subjectName: {
                $ifNull: [{ $arrayElemAt: ['$_subject.name', 0] }, null],
              },
              teacherName: {
                $ifNull: [{ $arrayElemAt: ['$_teacher.name', 0] }, null],
              },
            },
          },
        ])
        .toArray(),
      ResultModel.getCollection()
        .aggregate([
          {
            $match: {
              studentId: student._id,
              status: 'published',
            },
          },
          { $sort: { publishedAt: -1, updatedAt: -1 } },
          { $limit: 1 },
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
              examType: 1,
              fullMarks: 1,
              obtainedMarks: 1,
              grade: 1,
              gradePoint: 1,
              passStatus: 1,
              publishedAt: 1,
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
                  targetRoles: { $in: ['all', 'student'] },
                },
                {
                  targetAudience: 'student',
                  $or: [
                    { departmentIds: { $size: 0 } },
                    { departmentIds: student.departmentId },
                  ],
                },
                {
                  targetAudience: 'department',
                  departmentIds: student.departmentId,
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
              departmentId: student.departmentId,
              semesterId: student.semesterId,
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

    const attCounts = {};
    for (const row of attendanceRows) {
      attCounts[row._id] = row.count;
    }
    const presentCount = attCounts.present || 0;
    const absentCount = attCounts.absent || 0;
    const lateCount = attCounts.late || 0;
    const totalClasses = presentCount + absentCount + lateCount + (attCounts.excused || 0);
    const attendancePercentage =
      totalClasses > 0
        ? Number((((presentCount + lateCount + (attCounts.excused || 0)) / totalClasses) * 100).toFixed(1))
        : 0;

    return res.status(200).json({
      success: true,
      role: 'student',
      user: req.user,
      student: {
        _id: student._id,
        studentId: student.studentId,
        name: student.name,
        email: student.email,
        roll: student.roll,
        registrationNumber: student.registrationNumber,
        session: student.session,
        phone: student.phone,
        photo: student.photo || null,
        status: student.status,
        department: department
          ? { _id: department._id, code: department.code, name: department.name }
          : null,
        semester: semester
          ? { _id: semester._id, number: semester.number, name: semester.name }
          : null,
      },
      overview: {
        today: dayName,
        currentTime: time24h,
        stats: {
          attendancePercentage,
          totalClasses,
          presentCount,
          absentCount,
          lateCount,
          totalSubjects,
          todaysClasses: todaysClasses.length,
        },
        latestResult: latestResultDocs[0] || null,
        todaysClasses,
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
 * GET /api/student/profile
 * Returns the authenticated student's own profile details.
 */
export async function getStudentProfile(req, res, next) {
  try {
    const student = await findAuthenticatedStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    const [department, semester, subjects] = await Promise.all([
      DepartmentModel.findById(student.departmentId, {
        projection: { code: 1, name: 1 },
      }),
      SemesterModel.findById(student.semesterId, {
        projection: { number: 1, name: 1 },
      }),
      SubjectModel.findMany(
        {
          departmentId: student.departmentId,
          semesterId: student.semesterId,
          status: 'active',
        },
        {
          sort: { code: 1 },
          projection: { code: 1, name: 1, credit: 1, subjectType: 1 },
        }
      ),
    ]);

    return res.status(200).json({
      success: true,
      student: {
        ...student,
        department,
        semester,
        subjects,
      },
    });
  } catch (error) {
    return next(error);
  }
}
