import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config();

const parsedPort = Number.parseInt(process.env.PORT || '3001', 10);
export const PORT =
  Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535 ? parsedPort : 3001;
export const NODE_ENV = process.env.NODE_ENV || 'development';

const DEV_FALLBACK_JWT_SECRET = 'dreamerize-super-secret-jwt-key-2026';
const envJwtSecret = process.env.JWT_SECRET?.trim();
if (
  NODE_ENV === 'production' &&
  (!envJwtSecret || envJwtSecret.length < 32 || envJwtSecret === DEV_FALLBACK_JWT_SECRET)
) {
  throw new Error('JWT_SECRET must be set to a unique secret of at least 32 characters in production');
}
export const JWT_SECRET = envJwtSecret || DEV_FALLBACK_JWT_SECRET;
export const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data/dreamerize.db');
export const MEDIA_CDN_URL = (process.env.MEDIA_CDN_URL || '').trim().replace(/\/+$/, '');
export const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
export const REDIS_URL = (process.env.REDIS_URL || '').trim();
