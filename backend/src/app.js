import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import env from './config/env.js';
import apiRoutes from './routes/index.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();

if (env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security & utility middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '16mb' }));
app.use(express.urlencoded({ extended: true, limit: '16mb' }));

if (env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Root info endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    name: 'Feni Government Polytechnic Institute - SMS API',
    version: '1.0.0',
    healthCheck: '/api/health',
    databaseHealthCheck: '/api/health/db',
  });
});

// REST API routes
app.use('/api', apiRoutes);

// 404 & global error handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
