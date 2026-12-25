import env from '../config/env.js';
import { checkDatabaseHealth, getDatabaseStatus } from '../config/db.js';

export function getHealthStatus(req, res) {
  const database = getDatabaseStatus();

  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'feni-polytechnic-management-system-api',
    message: 'API is running',
    environment: env.NODE_ENV,
    uptime: Number(process.uptime().toFixed(2)),
    timestamp: new Date().toISOString(),
    database,
  });
}

export async function getDatabaseHealth(req, res) {
  const health = await checkDatabaseHealth();
  const statusCode = health.connected ? 200 : 503;

  res.status(statusCode).json({
    success: health.connected,
    status: health.connected ? 'ok' : 'error',
    service: 'mongodb',
    message: health.connected
      ? 'MongoDB connection is healthy'
      : 'MongoDB connection failed',
    database: health,
  });
}
