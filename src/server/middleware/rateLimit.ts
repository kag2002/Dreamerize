import { isIP } from 'node:net';
import type { NextFunction, Request, Response } from 'express';
import { NODE_ENV } from '../config';

export interface RateLimitOptions {
  /** Sliding/fixed window duration in milliseconds. */
  windowMs: number;
  /** Maximum permitted requests per key within one window. */
  maxRequests: number;
  /** Maximum tracked buckets before evicting expired/oldest entries (OOM guard). */
  maxBuckets?: number;
  /** Error message returned with HTTP 429 Too Many Requests. */
  message: string;
  /** Optional key extraction function (defaults to client IP). */
  keyGenerator?: (req: Request) => string;
  /** Whether to bypass limiting when NODE_ENV === 'test' (default true). */
  bypassInTest?: boolean;
}

/** Normalizes IPv4-mapped IPv6 addresses (e.g. ::ffff:1.2.3.4 or ::FFFF:1.2.3.4 -> 1.2.3.4) so dual-stack clients share one bucket. */
export function normalizeClientIp(raw: string): string {
  const trimmed = raw.trim();
  if (/^::ffff:/i.test(trimmed)) {
    const v4 = trimmed.slice(7);
    if (isIP(v4) === 4) return v4;
  }
  return trimmed;
}

/** Resolves client IP cleanly, honoring validated Cloudflare header when Express trust proxy is enabled. */
export function resolveHttpClientIp(req: Request): string {
  const trustProxy = Boolean(req.app?.get('trust proxy'));
  if (trustProxy) {
    const cfIp = req.headers['cf-connecting-ip'];
    if (typeof cfIp === 'string') {
      const trimmed = cfIp.trim();
      if (trimmed.length > 0 && trimmed.length <= 45 && isIP(trimmed) !== 0) {
        return normalizeClientIp(trimmed);
      }
    }
  }
  return normalizeClientIp(req.ip || req.socket.remoteAddress || 'unknown');
}

/**
 * Shared bounded-memory rate-limiting middleware factory used across server routes.
 */
export function createRateLimitMiddleware(
  options: RateLimitOptions,
): (req: Request, res: Response, next: NextFunction) => void {
  const windowMs = Math.max(1_000, Math.floor(options.windowMs));
  const maxRequests = Math.max(1, Math.floor(options.maxRequests));
  const maxBuckets = Math.max(1, Math.floor(options.maxBuckets ?? 2000));
  const {
    message,
    keyGenerator = resolveHttpClientIp,
    bypassInTest = true,
  } = options;

  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (bypassInTest && NODE_ENV === 'test') {
      next();
      return;
    }

    const rawKey = keyGenerator(req) || 'unknown';
    const key = rawKey.length > 128 ? rawKey.slice(0, 128) : rawKey;
    const now = Date.now();
    let bucket = buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      if (bucket) {
        // Refresh Map insertion order so active keys are not evicted ahead of older idle keys.
        buckets.delete(key);
      }
      if (buckets.size >= maxBuckets) {
        for (const [k, b] of buckets) {
          if (now >= b.resetAt) buckets.delete(k);
        }
        // Prefer evicting non-exceeded buckets first so active rate-limited attackers cannot flush their own blocks.
        if (buckets.size >= maxBuckets) {
          for (const [k, b] of buckets) {
            if (b.count <= maxRequests) {
              buckets.delete(k);
              if (buckets.size < maxBuckets) break;
            }
          }
        }
        while (buckets.size >= maxBuckets) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey === undefined) break;
          buckets.delete(oldestKey);
        }
      }
      bucket = { count: 1, resetAt: now + windowMs };
      buckets.set(key, bucket);
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
      next();
      return;
    }

    bucket.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - bucket.count)));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
    if (bucket.count > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('Cache-Control', 'no-store');
      res.status(429).json({
        error: 'TooManyRequests',
        message,
      });
      return;
    }

    next();
  };
}
