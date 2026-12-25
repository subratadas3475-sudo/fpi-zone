import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(import.meta.dirname, '../../.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const COOKIE_SECURE = process.env.COOKIE_SECURE
  ? process.env.COOKIE_SECURE === 'true'
  : NODE_ENV === 'production';
const rawSameSite = (process.env.COOKIE_SAME_SITE || 'lax').trim().toLowerCase();
const COOKIE_SAME_SITE = ['lax', 'strict', 'none'].includes(rawSameSite)
  ? rawSameSite
  : 'lax';

const env = {
  NODE_ENV,
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI?.trim() || '',
  MONGODB_DB_NAME: process.env.MONGODB_DB_NAME?.trim() || null,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:3000',
  JWT_SECRET: process.env.JWT_SECRET?.trim() || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN?.trim() || '1d',
  COOKIE_NAME: process.env.COOKIE_NAME?.trim() || 'fpi_auth_token',
  COOKIE_SECURE,
  COOKIE_SAME_SITE: COOKIE_SAME_SITE === 'none' && !COOKIE_SECURE ? 'lax' : COOKIE_SAME_SITE,
  BCRYPT_SALT_ROUNDS: Number(process.env.BCRYPT_SALT_ROUNDS) || 12,
  STORAGE_PROVIDER: (process.env.STORAGE_PROVIDER || 'local').trim().toLowerCase(),
  LOCAL_UPLOAD_DIR: process.env.LOCAL_UPLOAD_DIR?.trim() || 'uploads',
  MAX_MATERIAL_SIZE_MB: Number(process.env.MAX_MATERIAL_SIZE_MB) || 10,
};

export default env;
