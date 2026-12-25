import { Router } from 'express';
import { getStudentAttendance } from '../controllers/attendanceController.js';
import {
  getRelevantNoticeById,
  listRelevantNotices,
} from '../controllers/noticeController.js';
import { getStudentResults } from '../controllers/resultController.js';
import { getStudentRoutines } from '../controllers/routineController.js';
import {
  getStudentDashboardData,
  getStudentProfile,
} from '../controllers/studentDashboardController.js';
import { getStudentMaterials } from '../controllers/studyMaterialController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = Router();

// All student routes require an authenticated student user
router.use(authenticate, authorize('student'));

// Dashboard & Profile (strictly own personal record)
router.get('/dashboard', getStudentDashboardData);
router.get('/profile', getStudentProfile);

// Personal academic modules
router.get('/routines', getStudentRoutines);
router.get('/notices', listRelevantNotices);
router.get('/notices/:id', getRelevantNoticeById);
router.get('/attendance', getStudentAttendance);
router.get('/results', getStudentResults);
router.get('/study-materials', getStudentMaterials);

export default router;
