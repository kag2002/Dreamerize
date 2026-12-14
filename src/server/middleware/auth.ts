import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../services/authService';
import { UserRole } from '../../shared/types/auth';

export interface AuthUser {
  id: string;
  username: string;
  email?: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const MAX_AUTH_TOKEN_LENGTH = 2048;
const BEARER_PREFIX_RE = /^bearer\s+/i;
const COMPACT_JWT_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

export function appendVaryHeader(res: Response, tokens: string[]): void {
  const existing = res.getHeader?.('Vary');
  const existingList = (
    Array.isArray(existing) ? existing.join(',') : typeof existing === 'string' ? existing : ''
  )
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  const seen = new Set(existingList.map((v) => v.toLowerCase()));
  for (const token of tokens) {
    if (!seen.has(token.toLowerCase())) {
      existingList.push(token);
      seen.add(token.toLowerCase());
    }
  }
  if (existingList.length > 0) {
    res.setHeader?.('Vary', existingList.join(', '));
  }
}

export function extractAuthToken(req: Pick<Request, 'headers' | 'cookies'>): string | undefined {
  const rawAuth = req.headers.authorization;
  let candidate: string | undefined;
  if (typeof rawAuth === 'string') {
    if (rawAuth.length <= MAX_AUTH_TOKEN_LENGTH + 32 && BEARER_PREFIX_RE.test(rawAuth)) {
      candidate = rawAuth.replace(BEARER_PREFIX_RE, '').trim();
    }
  } else if (typeof req.cookies?.token === 'string') {
    if (req.cookies.token.length <= MAX_AUTH_TOKEN_LENGTH + 16) {
      candidate = req.cookies.token.trim();
    }
  }
  if (!candidate || candidate.length > MAX_AUTH_TOKEN_LENGTH || !COMPACT_JWT_RE.test(candidate)) {
    return undefined;
  }
  return candidate;
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const token = extractAuthToken(req);

  if (!token) {
    res.setHeader?.('Cache-Control', 'no-store');
    res.setHeader?.('WWW-Authenticate', 'Bearer realm="dreamerize"');
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication token is missing. Please log in.'
    });
    return;
  }

  try {
    const payload = verifyToken(token);
    req.user = {
      id: payload.sub,
      username: payload.username,
      email: payload.email,
      role: payload.role
    };
    appendVaryHeader(res, ['Authorization', 'Cookie']);
    res.setHeader?.('Cache-Control', 'private, no-store');
    next();
  } catch {
    res.setHeader?.('Cache-Control', 'no-store');
    res.setHeader?.('WWW-Authenticate', 'Bearer realm="dreamerize", error="invalid_token"');
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired authentication session.'
    });
  }
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.setHeader?.('Cache-Control', 'no-store');
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.setHeader?.('Cache-Control', 'no-store');
      res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied. Insufficient permissions.'
      });
      return;
    }

    next();
  };
}

export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractAuthToken(req);

  if (token) {
    try {
      const payload = verifyToken(token);
      req.user = {
        id: payload.sub,
        username: payload.username,
        email: payload.email,
        role: payload.role
      };
      appendVaryHeader(res, ['Authorization', 'Cookie']);
      res.setHeader?.('Cache-Control', 'private, no-store');
    } catch {
      // Ignore invalid token for optional auth
    }
  }

  next();
}
