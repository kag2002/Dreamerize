import express, { Router, Request, Response, NextFunction } from 'express';
import { authMiddleware, requireRole } from '../middleware/auth';
import { analyticsBatchSchema } from '../../shared/schemas/analyticsSchema';
import { telemetryService } from '../services/telemetryService';
import { listSpaces, getSpaceByIdOrSlug, updateSpace, deleteSpace, ForbiddenSpaceError } from '../services/spaceService';
import { NODE_ENV } from '../config';

const analyticsRouter = Router();
const adminRouter = Router();

const BUILTIN_SPACE_SLUGS = new Set([
  'starry-night',
  'cosmic-blackhole',
  'misty-forest',
  'paradise-sanctuary',
  'ghibli-valley',
  'vietnam-heritage',
  'lantern-night',
  'wind-chime-sanctuary',
]);

// Rate limiter for public client telemetry ingestion (120 batches / 15 min per IP, hard-capped map)
const INGEST_WINDOW_MS = 15 * 60 * 1000;
const INGEST_MAX_BATCHES = 120;
const MAX_INGEST_BUCKETS = 2000;
const ingestBuckets = new Map<string, { count: number; resetAt: number }>();

function ingestRateLimit(req: Request, res: Response, next: NextFunction): void {
  if (NODE_ENV === 'test') {
    next();
    return;
  }
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let bucket = ingestBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    if (ingestBuckets.size >= MAX_INGEST_BUCKETS) {
      for (const [k, b] of ingestBuckets) {
        if (now >= b.resetAt) ingestBuckets.delete(k);
      }
      while (ingestBuckets.size >= MAX_INGEST_BUCKETS) {
        const oldestKey = ingestBuckets.keys().next().value;
        if (oldestKey === undefined) break;
        ingestBuckets.delete(oldestKey);
      }
    }
    bucket = { count: 1, resetAt: now + INGEST_WINDOW_MS };
    ingestBuckets.set(ip, bucket);
    next();
    return;
  }
  bucket.count += 1;
  if (bucket.count > INGEST_MAX_BATCHES) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({ error: 'TooManyRequests', message: 'Telemetry rate limit exceeded' });
    return;
  }
  next();
}

// POST /api/analytics/events (supports both application/json and navigator.sendBeacon text/plain)
analyticsRouter.post(
  '/events',
  ingestRateLimit,
  express.text({ type: 'text/plain', limit: '32kb' }),
  (req: Request, res: Response): void => {
    let rawBody: unknown = req.body;
    if (typeof rawBody === 'string') {
      try {
        rawBody = JSON.parse(rawBody);
      } catch {
        res.status(400).json({ error: 'BadRequest', message: 'Invalid JSON telemetry payload' });
        return;
      }
    }

    const parsed = analyticsBatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      res.status(400).json({
        error: 'ValidationError',
        message: parsed.error.issues[0]?.message ?? 'Invalid analytics batch',
      });
      return;
    }

    const accepted = telemetryService.ingestAnalyticsEvents(parsed.data.events);
    res.status(202).json({ success: true, accepted });
  },
);

// All /api/admin/* endpoints strictly require creator (admin) role + no-store caching
adminRouter.use(authMiddleware, requireRole(['creator']), (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  next();
});

function parseRangeHours(raw: unknown): number {
  if (typeof raw !== 'string') return 24;
  switch (raw.trim().toLowerCase()) {
    case '1h':
      return 1;
    case '6h':
      return 6;
    case '24h':
      return 24;
    case '7d':
      return 24 * 7;
    case '30d':
      return 24 * 30;
    default: {
      const n = Number(raw);
      return Number.isFinite(n) && n >= 1 && n <= 720 ? Math.round(n) : 24;
    }
  }
}

// GET /api/admin/overview?range=24h
adminRouter.get('/overview', (req: Request, res: Response): void => {
  const rangeHours = parseRangeHours(req.query.range);
  const overview = telemetryService.getAdminOverview(rangeHours);
  res.status(200).json({ success: true, overview });
});

// GET /api/admin/spaces — lists all spaces (including unpublished drafts) for admin management
adminRouter.get('/spaces', (_req: Request, res: Response): void => {
  const spaces = listSpaces(true);
  res.status(200).json({ success: true, spaces });
});

// PATCH /api/admin/spaces/:id/publish — toggle isPublished flag
adminRouter.patch('/spaces/:id/publish', (req: Request, res: Response): void => {
  const isPublished = req.body?.isPublished;
  if (typeof isPublished !== 'boolean') {
    res.status(400).json({ error: 'BadRequest', message: 'isPublished (boolean) is required' });
    return;
  }
  try {
    const updated = updateSpace(req.params.id, { isPublished }, req.user!.id);
    if (!updated) {
      res.status(404).json({ error: 'NotFound', message: `Space "${req.params.id}" not found` });
      return;
    }
    res.status(200).json({ success: true, space: updated });
  } catch (err: any) {
    if (err instanceof ForbiddenSpaceError) {
      res.status(403).json({ error: 'Forbidden', message: err.message });
      return;
    }
    res.status(400).json({ error: 'BadRequest', message: err?.message || 'Failed to update space' });
  }
});

// DELETE /api/admin/spaces/:id — delete a custom space from admin console (built-in spaces protected)
adminRouter.delete('/spaces/:id', (req: Request, res: Response): void => {
  try {
    const existing = getSpaceByIdOrSlug(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'NotFound', message: `Space "${req.params.id}" not found` });
      return;
    }
    if (BUILTIN_SPACE_SLUGS.has(existing.slug)) {
      res.status(400).json({
        error: 'BadRequest',
        message: 'Cannot delete built-in spaces; hide them via publish toggle instead',
      });
      return;
    }
    const ok = deleteSpace(existing.id, req.user!.id);
    if (!ok) {
      res.status(404).json({ error: 'NotFound', message: `Space "${req.params.id}" not found` });
      return;
    }
    res.status(200).json({ success: true });
  } catch (err: any) {
    if (err instanceof ForbiddenSpaceError) {
      res.status(403).json({ error: 'Forbidden', message: err.message });
      return;
    }
    res.status(400).json({ error: 'BadRequest', message: err?.message || 'Failed to delete space' });
  }
});

// POST /api/admin/analytics/reset — clear analytics events & in-memory traffic counters
adminRouter.post('/analytics/reset', (_req: Request, res: Response): void => {
  telemetryService.resetAll();
  res.status(200).json({ success: true, message: 'Analytics & traffic counters reset' });
});

export { analyticsRouter, adminRouter };
