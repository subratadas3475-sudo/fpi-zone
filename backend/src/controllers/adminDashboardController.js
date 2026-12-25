import { DAYS_OF_WEEK } from '../constants/collections.js';
import {
  DepartmentModel,
  NoticeModel,
  RoutineModel,
  StudentModel,
  SubjectModel,
  TeacherModel,
} from '../models/index.js';

/**
 * Returns the current day-of-week index (0 = sunday .. 6 = saturday)
 * and current HH:MM string in Bangladesh Standard Time (Asia/Dhaka, UTC+6).
 */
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

/**
 * GET /api/admin/dashboard
 * Returns real MongoDB counts, recent notices, recent students,
 * and upcoming scheduled classes without any hardcoded/fake statistics.
 */
export async function getAdminDashboardData(req, res, next) {
  try {
    const { dayIndex, time24h } = getCurrentDhakaClock();

    const orderedDays = [
      ...DAYS_OF_WEEK.slice(dayIndex),
      ...DAYS_OF_WEEK.slice(0, dayIndex),
    ];

    const [
      totalStudents,
      totalTeachers,
      totalDepartments,
      totalSubjects,
      recentNotices,
      recentStudents,
      upcomingClasses,
    ] = await Promise.all([
      StudentModel.count({}),
      TeacherModel.count({}),
      DepartmentModel.count({}),
      SubjectModel.count({}),
      NoticeModel.findMany(
        { status: { $ne: 'archived' } },
        {
          sort: { isPinned: -1, publishedAt: -1, createdAt: -1 },
          limit: 5,
          projection: {
            title: 1,
            content: 1,
            category: 1,
            targetRoles: 1,
            isPinned: 1,
            status: 1,
            publishedAt: 1,
            createdAt: 1,
          },
        }
      ),
      StudentModel.getCollection()
        .aggregate([
          { $sort: { createdAt: -1 } },
          { $limit: 5 },
          {
            $lookup: {
              from: 'departments',
              localField: 'departmentId',
              foreignField: '_id',
              as: 'department',
            },
          },
          {
            $lookup: {
              from: 'semesters',
              localField: 'semesterId',
              foreignField: '_id',
              as: 'semester',
            },
          },
          {
            $project: {
              studentId: 1,
              name: 1,
              email: 1,
              roll: 1,
              registrationNumber: 1,
              session: 1,
              phone: 1,
              status: 1,
              createdAt: 1,
              departmentName: {
                $ifNull: [{ $arrayElemAt: ['$department.name', 0] }, null],
              },
              departmentCode: {
                $ifNull: [{ $arrayElemAt: ['$department.code', 0] }, null],
              },
              semesterName: {
                $ifNull: [{ $arrayElemAt: ['$semester.name', 0] }, null],
              },
            },
          },
        ])
        .toArray(),
      RoutineModel.getCollection()
        .aggregate([
          { $match: { status: 'published' } },
          {
            $addFields: {
              _dayOffset: { $indexOfArray: [orderedDays, '$dayOfWeek'] },
              _isPastToday: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$dayOfWeek', orderedDays[0]] },
                      { $lt: ['$endTime', time24h] },
                    ],
                  },
                  7,
                  0,
                ],
              },
            },
          },
          {
            $addFields: {
              _sortOrder: { $add: ['$_dayOffset', '$_isPastToday'] },
            },
          },
          { $sort: { _sortOrder: 1, startTime: 1 } },
          { $limit: 6 },
          {
            $lookup: {
              from: 'subjects',
              localField: 'subjectId',
              foreignField: '_id',
              as: 'subject',
            },
          },
          {
            $lookup: {
              from: 'teachers',
              localField: 'teacherId',
              foreignField: '_id',
              as: 'teacher',
            },
          },
          {
            $lookup: {
              from: 'departments',
              localField: 'departmentId',
              foreignField: '_id',
              as: 'department',
            },
          },
          {
            $lookup: {
              from: 'semesters',
              localField: 'semesterId',
              foreignField: '_id',
              as: 'semester',
            },
          },
          {
            $project: {
              dayOfWeek: 1,
              startTime: 1,
              endTime: 1,
              room: 1,
              shift: 1,
              session: 1,
              status: 1,
              subjectName: {
                $ifNull: [{ $arrayElemAt: ['$subject.name', 0] }, null],
              },
              subjectCode: {
                $ifNull: [{ $arrayElemAt: ['$subject.code', 0] }, null],
              },
              teacherName: {
                $ifNull: [{ $arrayElemAt: ['$teacher.name', 0] }, null],
              },
              departmentCode: {
                $ifNull: [{ $arrayElemAt: ['$department.code', 0] }, null],
              },
              semesterName: {
                $ifNull: [{ $arrayElemAt: ['$semester.name', 0] }, null],
              },
            },
          },
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      role: 'admin',
      message: 'Admin portal access granted.',
      user: req.user,
      overview: {
        stats: {
          totalStudents,
          totalTeachers,
          totalDepartments,
          totalSubjects,
        },
        recentNotices,
        recentStudents,
        upcomingClasses,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return next(error);
  }
}
