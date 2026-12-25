import { Router } from 'express';
import { listAdminAttendance } from '../controllers/attendanceController.js';
import { getAdminDashboardData } from '../controllers/adminDashboardController.js';
import {
  createDepartment,
  getDepartmentById,
  listDepartments,
  updateDepartment,
  updateDepartmentStatus,
} from '../controllers/adminDepartmentController.js';
import { getAcademicOptions } from '../controllers/adminOptionsController.js';
import {
  createSemester,
  getSemesterById,
  listSemesters,
  updateSemester,
  updateSemesterStatus,
} from '../controllers/adminSemesterController.js';
import {
  createStudent,
  getStudentById,
  listStudents,
  updateStudent,
  updateStudentStatus,
} from '../controllers/adminStudentController.js';
import {
  assignTeacherToSubject,
  createSubject,
  getSubjectById,
  listSubjects,
  syncSubjectTeachers,
  unassignTeacherFromSubject,
  updateSubject,
  updateSubjectStatus,
} from '../controllers/adminSubjectController.js';
import {
  createTeacher,
  getTeacherById,
  listTeachers,
  updateTeacher,
  updateTeacherStatus,
} from '../controllers/adminTeacherController.js';
import {
  createUserAccount,
  listUsers,
} from '../controllers/adminUserController.js';
import {
  createNotice,
  deleteNotice,
  getAdminNoticeById,
  listAdminNotices,
  updateNotice,
  updateNoticeStatus,
  uploadNoticeAttachment,
} from '../controllers/noticeController.js';
import {
  getGradingRules,
  listAdminResults,
  updateAdminResultStatus,
  updateGradingRules,
} from '../controllers/resultController.js';
import {
  createRoutine,
  deleteRoutine,
  getRoutineSettings,
  listAdminRoutines,
  publishRoutine,
  publishRoutineBatch,
  updateRoutine,
  updateRoutineSettings,
} from '../controllers/routineController.js';
import {
  deleteAdminMaterial,
  listAdminMaterials,
} from '../controllers/studyMaterialController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = Router();

// All admin routes require an authenticated admin user
router.use(authenticate, authorize('admin'));

// Dashboard & academic reference options
router.get('/dashboard', getAdminDashboardData);
router.get('/options', getAcademicOptions);

// Admin-only user accounts
router.get('/users', listUsers);
router.post('/users', createUserAccount);

// Student Management REST API
router.get('/students', listStudents);
router.get('/students/:id', getStudentById);
router.post('/students', createStudent);
router.put('/students/:id', updateStudent);
router.patch('/students/:id/status', updateStudentStatus);

// Teacher Management REST API
router.get('/teachers', listTeachers);
router.get('/teachers/:id', getTeacherById);
router.post('/teachers', createTeacher);
router.put('/teachers/:id', updateTeacher);
router.patch('/teachers/:id/status', updateTeacherStatus);

// Department Management REST API
router.get('/departments', listDepartments);
router.get('/departments/:id', getDepartmentById);
router.post('/departments', createDepartment);
router.put('/departments/:id', updateDepartment);
router.patch('/departments/:id/status', updateDepartmentStatus);

// Semester Management REST API
router.get('/semesters', listSemesters);
router.get('/semesters/:id', getSemesterById);
router.post('/semesters', createSemester);
router.put('/semesters/:id', updateSemester);
router.patch('/semesters/:id/status', updateSemesterStatus);

// Subject Management & Teacher-Subject Assignment REST API
router.get('/subjects', listSubjects);
router.get('/subjects/:id', getSubjectById);
router.post('/subjects', createSubject);
router.put('/subjects/:id', updateSubject);
router.patch('/subjects/:id/status', updateSubjectStatus);
router.put('/subjects/:id/teachers', syncSubjectTeachers);

router.post('/subject-assignments', assignTeacherToSubject);
router.delete('/subject-assignments', unassignTeacherFromSubject);

// Class Routine Management REST API
router.get('/routines/settings', getRoutineSettings);
router.put('/routines/settings', updateRoutineSettings);
router.post('/routines/publish-batch', publishRoutineBatch);
router.get('/routines', listAdminRoutines);
router.post('/routines', createRoutine);
router.put('/routines/:id', updateRoutine);
router.patch('/routines/:id/publish', publishRoutine);
router.delete('/routines/:id', deleteRoutine);

// Notice Management REST API
router.post('/notices/upload', uploadNoticeAttachment);
router.get('/notices', listAdminNotices);
router.get('/notices/:id', getAdminNoticeById);
router.post('/notices', createNotice);
router.put('/notices/:id', updateNotice);
router.patch('/notices/:id/status', updateNoticeStatus);
router.delete('/notices/:id', deleteNotice);

// Attendance Monitoring API
router.get('/attendance', listAdminAttendance);

// Result Management & Configurable Grading Rules API
router.get('/results/grading-rules', getGradingRules);
router.put('/results/grading-rules', updateGradingRules);
router.get('/results', listAdminResults);
router.patch('/results/:id/status', updateAdminResultStatus);

// Study Materials Monitoring API
router.get('/study-materials', listAdminMaterials);
router.delete('/study-materials/:id', deleteAdminMaterial);

export default router;
