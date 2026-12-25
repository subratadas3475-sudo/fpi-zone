import env from '../config/env.js';
import { UserModel } from '../models/index.js';
import {
  clearAuthCookie,
  sanitizeUser,
  verifyAuthToken,
} from '../utils/auth.js';

export async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.[env.COOKIE_NAME];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      clearAuthCookie(res);
      return res.status(401).json({
        success: false,
        message: 'Your session is invalid or has expired. Please log in again.',
      });
    }

    const user = await UserModel.findById(payload.sub);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({
        success: false,
        message: 'Account not found. Please log in again.',
      });
    }

    if (user.status !== 'active') {
      clearAuthCookie(res);
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.status}. Please contact the administrator.`,
      });
    }

    req.user = sanitizeUser(user);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission for this resource.',
      });
    }

    return next();
  };
}
