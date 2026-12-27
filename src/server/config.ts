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
export const MEDIA_SIGNING_SECRET = (process.env.MEDIA_SIGNING_SECRET || '').trim();
export const MEDIA_WORKER_URL = (process.env.MEDIA_WORKER_URL || '').trim().replace(/\/+$/, '');
export const MEDIA_ORIGIN_SECRET = (process.env.MEDIA_ORIGIN_SECRET || '').trim();
export const MUSIC_PROTECT_DIRECT =
  process.env.MUSIC_PROTECT_DIRECT === '1' ||
  process.env.MUSIC_PROTECT_DIRECT === 'true' ||
  (NODE_ENV === 'production' && process.env.MUSIC_PROTECT_DIRECT !== '0');
export const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
export const REDIS_URL = (process.env.REDIS_URL || '').trim();
export const APP_PUBLIC_URL = (process.env.APP_PUBLIC_URL || '').trim().replace(/\/+$/, '');
export const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
export const GOOGLE_CLIENT_SECRET = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
export const GOOGLE_CALLBACK_URL = (process.env.GOOGLE_CALLBACK_URL || '').trim();
