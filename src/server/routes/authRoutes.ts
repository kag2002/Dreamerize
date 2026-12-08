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
import { authMiddleware, optionalAuth } from '../middleware/auth';
import { createRateLimitMiddleware } from '../middleware/rateLimit';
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

const authRateLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
  maxBuckets: 2000,
  message: 'Too many authentication attempts. Please try again later.',
});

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
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : email;
      const db = getDatabase();

      const existing = db
        .prepare('SELECT id FROM users WHERE username = ? OR LOWER(email) = ?')
        .get(username, normalizedEmail) as { id: string } | undefined;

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

      try {
        db.prepare(`
          INSERT INTO users (id, username, email, password_hash, role, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(userId, username, normalizedEmail, passwordHash, assignedRole, now, now);
      } catch (insertErr: any) {
        if (insertErr?.code === 'SQLITE_CONSTRAINT_UNIQUE' || insertErr?.code === 'SQLITE_CONSTRAINT') {
          res.status(400).json({
            error: 'ConflictError',
            message: 'Username or email already exists'
          });
          return;
        }
        throw insertErr;
      }

      res.status(201).json({
        success: true,
        user: {
          id: userId,
          username,
          email: normalizedEmail,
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

// Lightweight session probe returning 200 for guests & authenticated users (avoids noisy 401 console errors on boot)
router.get('/session', optionalAuth, (req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    authenticated: Boolean(req.user),
    user: req.user ?? null
  });
});

router.get('/me', authMiddleware, (req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    user: req.user
  });
});

export default router;
