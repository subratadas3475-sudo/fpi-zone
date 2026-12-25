import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import adminRoutes from './adminRoutes.js';
import teacherRoutes from './teacherRoutes.js';
import studentRoutes from './studentRoutes.js';
import { serveNoticeAttachment } from '../controllers/noticeController.js';
import { downloadStudyMaterialFile } from '../controllers/studyMaterialController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/teacher', teacherRoutes);
router.use('/student', studentRoutes);

// Authenticated attachment & study material downloads/previews
router.get('/notices/attachments/:filename', authenticate, serveNoticeAttachment);
router.get('/materials/:folder/:filename', authenticate, downloadStudyMaterialFile);

export default router;
