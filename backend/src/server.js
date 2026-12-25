import app from './app.js';
import env from './config/env.js';
import { connectToDatabase, disconnectFromDatabase } from './config/db.js';

async function startServer() {
  try {
    await connectToDatabase();
  } catch (error) {
    console.warn(`[MongoDB] Initial connection failed: ${error.message}`);
    console.warn(
      '[MongoDB] Server will continue running so health checks remain accessible.'
    );
  }

  const server = app.listen(env.PORT, () => {
    console.log(
      `[Server] Running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`
    );
    console.log(`[Server] API health check: http://localhost:${env.PORT}/api/health`);
    console.log(
      `[Server] DB health check:  http://localhost:${env.PORT}/api/health/db`
    );
  });

  const gracefulShutdown = async (signal) => {
    console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      try {
        await disconnectFromDatabase();
      } catch (error) {
        console.error(`[MongoDB] Error closing connection: ${error.message}`);
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer();
