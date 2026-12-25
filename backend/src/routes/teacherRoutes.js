import { Router } from 'express';
import {
  getTeacherAttendanceHistory,
  getTeacherAttendanceOptions,
  getTeacherAttendanceSheet,
  submitTeacherAttendance,
  updateTeacherAttendance,
} from '../controllers/attendanceController.js';
import {
  getRelevantNoticeById,
  listRelevantNotices,
} from '../controllers/noticeController.js';
import {
  createTeacherResults,
  getGradingRules,
  getTeacherResultOptions,
  getTeacherResultSheet,
  listTeacherResults,
  updateTeacherResults,
  updateTeacherResultStatus,
} from '../controllers/resultController.js';
import { getTeacherRoutines } from '../controllers/routineController.js';
import {
  createTeacherMaterial,
  deleteTeacherMaterial,
  getTeacherMaterialOptions,
  listTeacherMaterials,
  updateTeacherMaterial,
} from '../controllers/studyMaterialController.js';
import {
  getTeacherDashboardData,
  getTeacherProfile,
} from '../controllers/teacherDashboardController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = Router();

// All teacher routes require an authenticated teacher user
router.use(authenticate, authorize('teacher'));

// Dashboard & Profile
router.get('/dashboard', getTeacherDashboardData);
router.get('/profile', getTeacherProfile);

// Routines & Notices (strictly scoped)
router.get('/routines', getTeacherRoutines);
router.get('/notices', listRelevantNotices);
router.get('/notices/:id', getRelevantNoticeById);

// Attendance Management (strictly scoped to assigned subjects & own classes)
router.get('/attendance/options', getTeacherAttendanceOptions);
router.get('/attendance/sheet', getTeacherAttendanceSheet);
router.get('/attendance/history', getTeacherAttendanceHistory);
router.post('/attendance', submitTeacherAttendance);
router.put('/attendance', updateTeacherAttendance);

// Result Management (strictly scoped to assigned subjects & own records)
router.get('/results/grading-rules', getGradingRules);
router.get('/results/options', getTeacherResultOptions);
router.get('/results/sheet', getTeacherResultSheet);
router.get('/results', listTeacherResults);
router.post('/results', createTeacherResults);
router.put('/results', updateTeacherResults);
router.patch('/results/status', updateTeacherResultStatus);

// Study Materials Management (strictly scoped to assigned subjects & own uploads)
router.get('/study-materials/options', getTeacherMaterialOptions);
router.get('/study-materials', listTeacherMaterials);
router.post('/study-materials', createTeacherMaterial);
router.put('/study-materials/:id', updateTeacherMaterial);
router.delete('/study-materials/:id', deleteTeacherMaterial);

export default router;
