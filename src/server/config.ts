import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config();

export const PORT = parseInt(process.env.PORT || '3001', 10);
export const NODE_ENV = process.env.NODE_ENV || 'development';

const envJwtSecret = process.env.JWT_SECRET?.trim();
if (NODE_ENV === 'production' && (!envJwtSecret || envJwtSecret.length < 32)) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production');
}
export const JWT_SECRET = envJwtSecret || 'dreamerize-super-secret-jwt-key-2026';
export const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data/dreamerize.db');
