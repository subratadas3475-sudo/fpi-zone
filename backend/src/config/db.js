import { MongoClient, ServerApiVersion } from 'mongodb';
import env from './env.js';

let cachedClient = null;
let cachedDb = null;
let connectionPromise = null;

function sanitizeErrorMessage(error) {
  const message = error?.message || 'Unknown MongoDB error';
  return message.replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, 'mongodb$1://<redacted>');
}

function resetConnectionCache() {
  cachedClient = null;
  cachedDb = null;
  connectionPromise = null;
}

/**
 * Connects to MongoDB Atlas using the official Node.js driver
 * and caches the client and database instance for reuse.
 */
export async function connectToDatabase() {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  if (!env.MONGODB_URI) {
    throw new Error(
      'MONGODB_URI environment variable is missing. Set it in backend/.env.'
    );
  }

  connectionPromise = (async () => {
    const client = new MongoClient(env.MONGODB_URI, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 10000,
    });

    try {
      await client.connect();

      const db = client.db(env.MONGODB_DB_NAME || undefined);
      await db.command({ ping: 1 });

      client.on('close', () => {
        resetConnectionCache();
      });

      cachedClient = client;
      cachedDb = db;

      console.log(`[MongoDB] Connected to database "${db.databaseName}"`);
      return { client: cachedClient, db: cachedDb };
    } catch (error) {
      await client.close().catch(() => {});
      resetConnectionCache();
      throw new Error(sanitizeErrorMessage(error), { cause: error });
    } finally {
      connectionPromise = null;
    }
  })();

  return connectionPromise;
}

/**
 * Returns the cached database instance.
 * Call connectToDatabase() first before calling getDatabase().
 */
export function getDatabase() {
  if (!cachedDb) {
    throw new Error('Database not initialized. Call connectToDatabase() first.');
  }
  return cachedDb;
}

/**
 * Returns the cached MongoClient instance, or null if not connected.
 */
export function getClient() {
  return cachedClient;
}

/**
 * Returns current connection metadata without triggering a network call.
 */
export function getDatabaseStatus() {
  return {
    connected: Boolean(cachedClient && cachedDb),
    status: cachedClient && cachedDb ? 'connected' : 'disconnected',
    database: cachedDb?.databaseName || env.MONGODB_DB_NAME || null,
  };
}

/**
 * Verifies MongoDB Atlas connectivity by reusing or establishing the
 * connection and running a ping command.
 */
export async function checkDatabaseHealth() {
  const timestamp = new Date().toISOString();

  try {
    const { db } = await connectToDatabase();
    const start = performance.now();
    await db.command({ ping: 1 });
    const latencyMs = Number((performance.now() - start).toFixed(2));

    return {
      connected: true,
      status: 'connected',
      database: db.databaseName,
      latencyMs,
      timestamp,
    };
  } catch (error) {
    return {
      connected: false,
      status: 'disconnected',
      database: env.MONGODB_DB_NAME || null,
      error: sanitizeErrorMessage(error),
      timestamp,
    };
  }
}

/**
 * Gracefully closes the cached MongoDB client connection.
 */
export async function disconnectFromDatabase() {
  if (cachedClient) {
    const clientToClose = cachedClient;
    resetConnectionCache();
    await clientToClose.close();
    console.log('[MongoDB] Connection closed.');
  }
}
