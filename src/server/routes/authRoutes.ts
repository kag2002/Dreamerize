import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { getDatabase } from '../db/connection';
import {
  hashPassword,
  hashPasswordAsync,
  verifyPasswordAsync,
  generateToken
} from '../services/authService';
import {
  buildGoogleAuthUrl,
  deriveBaseUsername,
  exchangeGoogleCodeForProfile,
  isGoogleAuthConfigured,
  resolveGoogleCallbackUrl,
  sanitizeReturnTo,
} from '../services/googleAuthService';
import { validateBody } from '../middleware/validate';
import { authMiddleware, optionalAuth } from '../middleware/auth';
import { createRateLimitMiddleware, resolveHttpClientIp } from '../middleware/rateLimit';
import { createHumanVerifyMiddleware } from '../middleware/humanVerify';
import {
  registerSchema,
  loginSchema,
  updateAccountSchema,
  changePasswordSchema,
  deleteAccountSchema,
} from '../../shared/schemas/authSchema';
import { NODE_ENV } from '../config';

const router = Router();

// Prevent browsers & reverse proxies from caching auth tokens or session payloads
router.use((_req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Vary', 'Authorization, Cookie');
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

// Per-username login rate limiter to block distributed credential-stuffing across rotating IPs
const loginUsernameRateLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  maxBuckets: 2000,
  keyGenerator: (req: Request): string => {
    const raw = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    return raw ? `login-user:${raw.slice(0, 64)}` : `login-ip:${resolveHttpClientIp(req)}`;
  },
  message: 'Too many login attempts for this account. Please try again later.',
});

const sessionReadRateLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 180,
  maxBuckets: 2000,
  keyGenerator: (req: Request): string => req.user?.id || resolveHttpClientIp(req),
  message: 'Too many session checks. Please slow down.',
});

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 24 * 60 * 60 * 1000,
  path: '/'
};

const humanVerify = createHumanVerifyMiddleware();

router.post(
  '/register',
  authRateLimit,
  humanVerify,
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
  loginUsernameRateLimit,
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

router.post('/logout', optionalAuth, sessionReadRateLimit, (_req: Request, res: Response): void => {
  const { maxAge: _maxAge, ...clearCookieOptions } = COOKIE_OPTIONS;
  res.clearCookie('token', clearCookieOptions);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
});

// Lightweight session probe returning 200 for guests & authenticated users (avoids noisy 401 console errors on boot)
router.get('/session', optionalAuth, sessionReadRateLimit, (req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    authenticated: Boolean(req.user),
    user: req.user ?? null
  });
});

router.get('/me', authMiddleware, sessionReadRateLimit, (req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    user: req.user
  });
});

router.get('/account', authMiddleware, sessionReadRateLimit, (req: Request, res: Response): void => {
  const db = getDatabase();
  const row = db
    .prepare(
      'SELECT id, username, email, role, display_name, bio, avatar_url, created_at FROM users WHERE id = ?'
    )
    .get(req.user!.id) as
    | {
        id: string;
        username: string;
        email: string;
        role: 'creator' | 'visitor';
        display_name: string | null;
        bio: string | null;
        avatar_url: string | null;
        created_at: string;
      }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'NotFound', message: 'User not found' });
    return;
  }

  res.status(200).json({
    success: true,
    account: {
      id: row.id,
      username: row.username,
      email: row.email,
      role: row.role,
      displayName: row.display_name || '',
      bio: row.bio || '',
      avatarUrl: row.avatar_url || '',
      createdAt: row.created_at,
    },
  });
});

router.patch(
  '/account',
  authMiddleware,
  authRateLimit,
  validateBody(updateAccountSchema),
  (req: Request, res: Response): void => {
    const db = getDatabase();
    const { displayName, bio, avatarUrl } = req.body as {
      displayName?: string;
      bio?: string;
      avatarUrl?: string;
    };
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE users
       SET display_name = COALESCE(?, display_name),
           bio = COALESCE(?, bio),
           avatar_url = COALESCE(?, avatar_url),
           updated_at = ?
       WHERE id = ?`
    ).run(
      displayName !== undefined ? displayName : null,
      bio !== undefined ? bio : null,
      avatarUrl !== undefined ? avatarUrl : null,
      now,
      req.user!.id
    );

    const updated = db
      .prepare(
        'SELECT id, username, email, role, display_name, bio, avatar_url, created_at FROM users WHERE id = ?'
      )
      .get(req.user!.id) as
      | {
          id: string;
          username: string;
          email: string;
          role: 'creator' | 'visitor';
          display_name: string | null;
          bio: string | null;
          avatar_url: string | null;
          created_at: string;
        }
      | undefined;

    res.status(200).json({
      success: true,
      account: updated
        ? {
            id: updated.id,
            username: updated.username,
            email: updated.email,
            role: updated.role,
            displayName: updated.display_name || '',
            bio: updated.bio || '',
            avatarUrl: updated.avatar_url || '',
            createdAt: updated.created_at,
          }
        : null,
    });
  }
);

router.post(
  '/change-password',
  authMiddleware,
  authRateLimit,
  validateBody(changePasswordSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { currentPassword, newPassword } = req.body as {
        currentPassword: string;
        newPassword: string;
      };
      const db = getDatabase();
      const row = db
        .prepare('SELECT password_hash FROM users WHERE id = ?')
        .get(req.user!.id) as { password_hash: string } | undefined;

      if (!row) {
        res.status(404).json({ error: 'NotFound', message: 'User not found' });
        return;
      }

      const valid = await verifyPasswordAsync(currentPassword, row.password_hash);
      if (!valid) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'Current password is incorrect',
        });
        return;
      }

      const nextHash = await hashPasswordAsync(newPassword);
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
        nextHash,
        new Date().toISOString(),
        req.user!.id
      );

      res.status(200).json({
        success: true,
        message: 'Password updated successfully',
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/account',
  authMiddleware,
  authRateLimit,
  validateBody(deleteAccountSchema),
  (req: Request, res: Response): void => {
    const { confirmUsername } = req.body as { confirmUsername: string };
    if (confirmUsername !== req.user!.username) {
      res.status(400).json({
        error: 'ValidationError',
        message: 'Confirmation username does not match',
      });
      return;
    }

    const db = getDatabase();
    db.prepare('DELETE FROM users WHERE id = ?').run(req.user!.id);

    const { maxAge: _maxAge, ...clearCookieOptions } = COOKIE_OPTIONS;
    res.clearCookie('token', clearCookieOptions);
    res.status(200).json({
      success: true,
      message: 'Account deleted permanently',
    });
  }
);

router.get('/providers', sessionReadRateLimit, (_req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    providers: {
      google: isGoogleAuthConfigured(),
    },
  });
});

const GOOGLE_STATE_COOKIE = 'dreamerize_google_oauth';
const GOOGLE_STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 10 * 60 * 1000,
  path: '/api/auth/google',
};

router.get('/google', authRateLimit, (req: Request, res: Response): void => {
  if (!isGoogleAuthConfigured()) {
    res.status(503).json({
      error: 'ServiceUnavailable',
      message: 'Google sign-in is not configured on this server',
    });
    return;
  }
  const state = crypto.randomBytes(24).toString('hex');
  const returnTo = sanitizeReturnTo(req.query.returnTo);
  const redirectUri = resolveGoogleCallbackUrl(req);
  res.cookie(
    GOOGLE_STATE_COOKIE,
    JSON.stringify({ state, returnTo }),
    GOOGLE_STATE_COOKIE_OPTIONS
  );
  res.redirect(302, buildGoogleAuthUrl(redirectUri, state));
});

router.get(
  '/google/callback',
  authRateLimit,
  async (req: Request, res: Response): Promise<void> => {
    const clearStateCookie = () => {
      const { maxAge: _maxAge, ...clearOpts } = GOOGLE_STATE_COOKIE_OPTIONS;
      res.clearCookie(GOOGLE_STATE_COOKIE, clearOpts);
    };

    const redirectWithError = (returnTo: string, code: string) => {
      const sep = returnTo.includes('?') ? '&' : '?';
      res.redirect(302, `${returnTo}${sep}authError=${encodeURIComponent(code)}`);
    };

    let returnTo = '/';
    let expectedState = '';
    const rawCookie = req.cookies?.[GOOGLE_STATE_COOKIE];
    if (typeof rawCookie === 'string' && rawCookie.length > 0) {
      try {
        const parsed = JSON.parse(rawCookie) as { state?: string; returnTo?: string };
        expectedState = typeof parsed.state === 'string' ? parsed.state : '';
        returnTo = sanitizeReturnTo(parsed.returnTo);
      } catch {
        expectedState = '';
      }
    }
    clearStateCookie();

    if (!isGoogleAuthConfigured()) {
      redirectWithError(returnTo, 'google_not_configured');
      return;
    }

    const queryError = typeof req.query.error === 'string' ? req.query.error : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const receivedState = typeof req.query.state === 'string' ? req.query.state : '';

    if (queryError || !code || !expectedState || !receivedState) {
      redirectWithError(returnTo, queryError || 'google_cancelled');
      return;
    }

    const expectedBuf = Buffer.from(expectedState, 'utf8');
    const receivedBuf = Buffer.from(receivedState, 'utf8');
    if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
      redirectWithError(returnTo, 'google_state_mismatch');
      return;
    }

    try {
      const redirectUri = resolveGoogleCallbackUrl(req);
      const profile = await exchangeGoogleCodeForProfile(code, redirectUri);
      if (!profile.emailVerified) {
        redirectWithError(returnTo, 'google_email_unverified');
        return;
      }

      const db = getDatabase();
      let user = db
        .prepare('SELECT id, username, email, role FROM users WHERE LOWER(email) = ?')
        .get(profile.email) as
        | { id: string; username: string; email: string; role: 'creator' | 'visitor' }
        | undefined;

      if (!user) {
        const baseUsername = deriveBaseUsername(profile);
        let candidateUsername = baseUsername;
        for (let attempt = 0; attempt < 6; attempt++) {
          const exists = db
            .prepare('SELECT id FROM users WHERE username = ?')
            .get(candidateUsername) as { id: string } | undefined;
          if (!exists) break;
          candidateUsername = `${baseUsername.slice(0, 22)}_${crypto.randomBytes(2).toString('hex')}`;
        }

        const userId = `user-${crypto.randomUUID()}`;
        const randomPasswordHash = await hashPasswordAsync(crypto.randomBytes(32).toString('hex'));
        const now = new Date().toISOString();
        const role: 'visitor' = 'visitor';

        db.prepare(`
          INSERT INTO users (id, username, email, password_hash, role, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(userId, candidateUsername, profile.email, randomPasswordHash, role, now, now);

        user = { id: userId, username: candidateUsername, email: profile.email, role };
      }

      const token = generateToken({
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      });

      res.cookie('token', token, COOKIE_OPTIONS);
      res.redirect(302, returnTo);
    } catch {
      redirectWithError(returnTo, 'google_auth_failed');
    }
  }
);

export default router;
