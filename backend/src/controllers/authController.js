import { UserModel } from '../models/index.js';
import {
  clearAuthCookie,
  sanitizeUser,
  setAuthCookie,
  signAuthToken,
  verifyPassword,
} from '../utils/auth.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function login(req, res, next) {
  try {
    const rawEmail = req.body?.email;
    const password = req.body?.password;

    const details = [];
    if (typeof rawEmail !== 'string' || !rawEmail.trim()) {
      details.push({ field: 'email', message: 'Email is required' });
    } else if (!EMAIL_REGEX.test(rawEmail.trim().toLowerCase())) {
      details.push({
        field: 'email',
        message: 'Please enter a valid email address',
      });
    }

    if (typeof password !== 'string' || !password) {
      details.push({ field: 'password', message: 'Password is required' });
    }

    if (details.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Please check your login details and try again.',
        details,
      });
    }

    const email = rawEmail.trim().toLowerCase();
    const user = await UserModel.findByEmail(email, { includePassword: true });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.status}. Please contact the administrator.`,
      });
    }

    await UserModel.updateLastLogin(user._id);
    const token = signAuthToken(user);
    setAuthCookie(res, token);

    const safeUser = sanitizeUser({ ...user, lastLoginAt: new Date() });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user: safeUser,
      redirectPath: safeUser.redirectPath,
    });
  } catch (error) {
    return next(error);
  }
}

export function logout(req, res) {
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

export function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
}
