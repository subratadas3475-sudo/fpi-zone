import env from '../config/env.js';

export function notFoundHandler(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;

  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(Array.isArray(err.details) && err.details.length > 0 && { details: err.details }),
    ...(env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}
