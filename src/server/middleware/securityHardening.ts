import type { NextFunction, Request, Response } from 'express';
import { NODE_ENV } from '../config';

const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Recursively strips prototype-pollution keys (`__proto__`, `constructor`, `prototype`)
 * from parsed JSON objects/arrays in-place.
 */
export function stripDangerousKeys(value: unknown, depth = 0): void {
  if (depth > 16 || !value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      stripDangerousKeys(value[i], depth + 1);
    }
    return;
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (DANGEROUS_KEYS.has(key)) {
      delete obj[key];
      continue;
    }
    stripDangerousKeys(obj[key], depth + 1);
  }
}

/**
 * Express middleware that neutralizes JSON prototype pollution on `req.body` and `req.query`.
 */
export function createPrototypePollutionGuard(): (req: Request, res: Response, next: NextFunction) => void {
  return (req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      stripDangerousKeys(req.body);
    }
    if (req.query && typeof req.query === 'object') {
      stripDangerousKeys(req.query);
    }
    next();
  };
}

/**
 * Defense-in-depth CSRF guard for cookie-authenticated state-changing requests (`POST/PUT/PATCH/DELETE`):
 * - Uses browser `Sec-Fetch-Site` when present (blocks `cross-site` requests carrying cookies).
 * - In production, also verifies `Origin` matches `Host` or `ALLOWED_ORIGINS`.
 */
export function createCsrfOriginGuard(
  allowedOriginsRaw = process.env.ALLOWED_ORIGINS || '',
  env = NODE_ENV,
): (req: Request, res: Response, next: NextFunction) => void {
  const allowedOrigins = new Set(
    allowedOriginsRaw
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
      .filter(Boolean),
  );

  return (req, res, next) => {
    if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const hasCookie = typeof req.headers.cookie === 'string' && req.headers.cookie.length > 0;
    if (!hasCookie) {
      next();
      return;
    }

    const secFetchSite = typeof req.headers['sec-fetch-site'] === 'string'
      ? req.headers['sec-fetch-site'].trim().toLowerCase()
      : '';
    if (secFetchSite === 'cross-site') {
      res.status(403).json({
        error: 'ForbiddenError',
        message: 'Cross-site state-changing request blocked',
      });
      return;
    }

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim().replace(/\/+$/, '').toLowerCase() : '';
    if (env === 'production' && origin) {
      const host = typeof req.headers.host === 'string' ? req.headers.host.trim().toLowerCase() : '';
      let originHost = '';
      try {
        originHost = new URL(origin).host.toLowerCase();
      } catch {
        res.status(403).json({ error: 'ForbiddenError', message: 'Invalid Origin header' });
        return;
      }
      const isSameHost = Boolean(host && originHost === host);
      const isAllowedOrigin = allowedOrigins.has(origin);
      if (!isSameHost && !isAllowedOrigin) {
        res.status(403).json({
          error: 'ForbiddenError',
          message: 'Cross-origin state-changing request blocked',
        });
        return;
      }
    }

    next();
  };
}

const PRIVATE_IPV4_RE =
  /^(?:127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;

/**
 * SSRF guard for external HTTPS URLs (e.g. Web Push endpoints or webhooks).
 * Blocks non-HTTPS schemes, localhost, link-local cloud metadata (`169.254.169.254`),
 * and private RFC1918 IPv4 / loopback IPv6 addresses.
 */
export function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.length > 2048) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      PRIVATE_IPV4_RE.test(host) ||
      host.startsWith('fe80:') ||
      /^f[cd][0-9a-f]{2}:/.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
