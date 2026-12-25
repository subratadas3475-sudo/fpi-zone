import { Router } from 'express';
import {
  getCurrentUser,
  login,
  logout,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

// Public authentication endpoints (no public registration)
router.post('/login', login);
router.post('/logout', logout);

// Protected current-user endpoint
router.get('/me', authenticate, getCurrentUser);

export default router;
