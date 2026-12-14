import express, { Router, Request, Response } from 'express';
import { authMiddleware, requireRole } from '../middleware/auth';
import { createRateLimitMiddleware, resolveHttpClientIp } from '../middleware/rateLimit';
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
  'infinity-castle',
  'van-gogh-sunflower',
  'ink-wash-sanctuary',
  'kaleidoscope-sanctuary',
  'celestial-piano-sanctuary',
  'infinity-sea',
  'ceramic-world',
  'mother-of-pearl-world',
  'dong-ho-world',
]);

// Rate limiter for public client telemetry ingestion (120 batches / 15 min per IP, hard-capped map)
const ingestRateLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 120,
  maxBuckets: 2000,
  message: 'Telemetry rate limit exceeded',
});

const ADMIN_SPACE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function isValidAdminSpaceId(raw: string | undefined): raw is string {
  return typeof raw === 'string' && ADMIN_SPACE_ID_RE.test(raw);
}

// POST /api/analytics/events (supports both application/json and navigator.sendBeacon text/plain)
analyticsRouter.post(
  '/events',
  ingestRateLimit,
  express.text({ type: 'text/plain', limit: '32kb' }),
  (req: Request, res: Response): void => {
    res.setHeader('Cache-Control', 'no-store');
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

const adminRateLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 120,
  maxBuckets: 500,
  keyGenerator: (req) => req.user?.id || resolveHttpClientIp(req),
  message: 'Admin API rate limit exceeded',
});

// All /api/admin/* endpoints strictly require creator (admin) role + rate limiting + no-store caching
adminRouter.use(authMiddleware, requireRole(['creator']), adminRateLimit, (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  next();
});

function parseRangeHours(raw: unknown): number {
  if (typeof raw !== 'string' || raw.length > 16) return 24;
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

// GET /api/admin/spaces — lists spaces scoped to owning creator (or all spaces for root admin)
adminRouter.get('/spaces', (req: Request, res: Response): void => {
  const isRootAdmin = req.user?.id === 'user-creator-admin';
  const spaces = listSpaces(true, isRootAdmin ? undefined : req.user?.id);
  res.status(200).json({ success: true, spaces });
});

// PATCH /api/admin/spaces/:id/publish — toggle isPublished flag
adminRouter.patch('/spaces/:id/publish', (req: Request, res: Response): void => {
  if (!isValidAdminSpaceId(req.params.id)) {
    res.status(400).json({ error: 'BadRequest', message: 'Invalid space identifier' });
    return;
  }
  const isPublished = req.body?.isPublished;
  if (typeof isPublished !== 'boolean') {
    res.status(400).json({ error: 'BadRequest', message: 'isPublished (boolean) is required' });
    return;
  }
  try {
    const updated = updateSpace(req.params.id, { isPublished }, req.user!.id);
    if (!updated) {
      res.status(404).json({ error: 'NotFound', message: 'Space not found' });
      return;
    }
    res.status(200).json({ success: true, space: updated });
  } catch (err: any) {
    if (err instanceof ForbiddenSpaceError) {
      res.status(403).json({ error: 'Forbidden', message: err.message });
      return;
    }
    res.status(400).json({
      error: 'BadRequest',
      message: NODE_ENV === 'production' ? 'Failed to update space' : err?.message || 'Failed to update space',
    });
  }
});

// DELETE /api/admin/spaces/:id — delete a custom space from admin console (built-in spaces protected)
adminRouter.delete('/spaces/:id', (req: Request, res: Response): void => {
  if (!isValidAdminSpaceId(req.params.id)) {
    res.status(400).json({ error: 'BadRequest', message: 'Invalid space identifier' });
    return;
  }
  try {
    const existing = getSpaceByIdOrSlug(req.params.id, true, req.user?.id);
    if (!existing) {
      res.status(404).json({ error: 'NotFound', message: 'Space not found' });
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
      res.status(404).json({ error: 'NotFound', message: 'Space not found' });
      return;
    }
    res.status(200).json({ success: true });
  } catch (err: any) {
    if (err instanceof ForbiddenSpaceError) {
      res.status(403).json({ error: 'Forbidden', message: err.message });
      return;
    }
    res.status(400).json({
      error: 'BadRequest',
      message: NODE_ENV === 'production' ? 'Failed to delete space' : err?.message || 'Failed to delete space',
    });
  }
});

// POST /api/admin/analytics/reset — clear global analytics events & in-memory traffic counters (root admin only)
adminRouter.post('/analytics/reset', (req: Request, res: Response): void => {
  if (req.user?.id !== 'user-creator-admin') {
    res.status(403).json({
      error: 'Forbidden',
      message: 'Only root administrator can reset global analytics counters',
    });
    return;
  }
  telemetryService.resetAll();
  res.status(200).json({ success: true, message: 'Analytics & traffic counters reset' });
});

export { analyticsRouter, adminRouter };
