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
const COMPACT_JWT_CHARS_RE = /^[A-Za-z0-9._-]+$/;

function extractAuthToken(req: Request): string | undefined {
  const rawAuth = req.headers.authorization;
  const candidate =
    typeof rawAuth === 'string' && BEARER_PREFIX_RE.test(rawAuth)
      ? rawAuth.replace(BEARER_PREFIX_RE, '').trim()
      : typeof req.cookies?.token === 'string'
        ? req.cookies.token.trim()
        : undefined;
  if (!candidate || candidate.length > MAX_AUTH_TOKEN_LENGTH || !COMPACT_JWT_CHARS_RE.test(candidate)) {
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
    res.setHeader?.('Vary', 'Authorization, Cookie');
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

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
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
    } catch {
      // Ignore invalid token for optional auth
    }
  }

  next();
}
