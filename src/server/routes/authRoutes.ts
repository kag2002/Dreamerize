import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { getDatabase } from '../db/connection';
import {
  hashPassword,
  hashPasswordAsync,
  verifyPasswordAsync,
  generateToken
} from '../services/authService';
import { validateBody } from '../middleware/validate';
import { authMiddleware } from '../middleware/auth';
import { registerSchema, loginSchema } from '../../shared/schemas/authSchema';
import { NODE_ENV } from '../config';

const router = Router();

// Prevent browsers & reverse proxies from caching auth tokens or session payloads
router.use((_req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  next();
});

// Precomputed dummy scrypt hash so login executes identical scrypt work for unknown usernames
// (mitigates timing side-channel username enumeration).
const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(24).toString('hex'));

const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
const AUTH_RATE_MAX_ATTEMPTS = 25;
const MAX_AUTH_BUCKETS = 2000;
const authRateBuckets = new Map<string, { count: number; resetAt: number }>();

function authRateLimit(req: Request, res: Response, next: NextFunction): void {
  if (NODE_ENV === 'test') {
    next();
    return;
  }

  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let bucket = authRateBuckets.get(ip);

  if (!bucket || now >= bucket.resetAt) {
    if (authRateBuckets.size >= MAX_AUTH_BUCKETS) {
      for (const [k, b] of authRateBuckets) {
        if (now >= b.resetAt) authRateBuckets.delete(k);
      }
      while (authRateBuckets.size >= MAX_AUTH_BUCKETS) {
        const oldestKey = authRateBuckets.keys().next().value;
        if (oldestKey === undefined) break;
        authRateBuckets.delete(oldestKey);
      }
    }
    bucket = { count: 1, resetAt: now + AUTH_RATE_WINDOW_MS };
    authRateBuckets.set(ip, bucket);
    next();
    return;
  }

  bucket.count += 1;
  if (bucket.count > AUTH_RATE_MAX_ATTEMPTS) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: 'TooManyRequests',
      message: 'Too many authentication attempts. Please try again later.'
    });
    return;
  }

  next();
}

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 24 * 60 * 60 * 1000,
  path: '/'
};

router.post(
  '/register',
  authRateLimit,
  validateBody(registerSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { username, email, password, role } = req.body;
      const db = getDatabase();

      const existing = db
        .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
        .get(username, email) as { id: string } | undefined;

      if (existing) {
        res.status(400).json({
          error: 'ConflictError',
          message: 'Username or email already exists'
        });
        return;
      }

      const userId = `user-${crypto.randomUUID()}`;
      const passwordHash = await hashPasswordAsync(password);
      const now = new Date().toISOString();
      // Never allow anonymous self-escalation to 'creator' in production.
      const assignedRole = NODE_ENV === 'production' ? 'visitor' : role || 'visitor';

      db.prepare(`
        INSERT INTO users (id, username, email, password_hash, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(userId, username, email, passwordHash, assignedRole, now, now);

      res.status(201).json({
        success: true,
        user: {
          id: userId,
          username,
          email,
          role: assignedRole
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  authRateLimit,
  validateBody(loginSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { username, password } = req.body;
      const db = getDatabase();

      const user = db
        .prepare('SELECT id, username, email, password_hash, role FROM users WHERE username = ?')
        .get(username) as
        | { id: string; username: string; email: string; password_hash: string; role: 'creator' | 'visitor' }
        | undefined;

      const hashToCheck = user ? user.password_hash : DUMMY_PASSWORD_HASH;
      const validPassword = await verifyPasswordAsync(password, hashToCheck);
      if (!user || !validPassword) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid credentials'
        });
        return;
      }

      const token = generateToken({
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      });

      res.cookie('token', token, COOKIE_OPTIONS);

      res.status(200).json({
        success: true,
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', (_req: Request, res: Response): void => {
  const { maxAge: _maxAge, ...clearCookieOptions } = COOKIE_OPTIONS;
  res.clearCookie('token', clearCookieOptions);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
});

router.get('/me', authMiddleware, (req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    user: req.user
  });
});

export default router;
