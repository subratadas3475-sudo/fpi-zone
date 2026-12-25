import { Router } from 'express';
import {
  getDatabaseHealth,
  getHealthStatus,
} from '../controllers/healthController.js';

const router = Router();

// GET /api/health
router.get('/', getHealthStatus);

// GET /api/health/db
router.get('/db', getDatabaseHealth);

export default router;
