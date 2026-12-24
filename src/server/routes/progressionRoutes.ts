import { Router, Request, Response, NextFunction } from 'express';
import { appendVaryHeader, authMiddleware } from '../middleware/auth';
import { createRateLimitMiddleware, resolveHttpClientIp } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import {
  equipTitleRequestSchema,
  progressionEventRequestSchema,
  updatePreferencesRequestSchema,
} from '../../shared/schemas/progressionSchema';
import {
  equipUserTitle,
  getLeaderboard,
  getUserProgressionSnapshot,
  ingestProgressionEvent,
  updateUserPreferences,
} from '../db/progressionRepository';

const router = Router();

const rateKey = (req: Request): string => req.user?.id || resolveHttpClientIp(req);

const progressionReadLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 240,
  maxBuckets: 2000,
  keyGenerator: rateKey,
  message: 'Too many requests. Please slow down.',
});

const progressionWriteLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 120,
  maxBuckets: 2000,
  keyGenerator: rateKey,
  message: 'Too many progression updates. Please wait a moment before trying again.',
});

const noStorePrivate = (_req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('Cache-Control', 'private, no-store');
  appendVaryHeader(res, ['Authorization', 'Cookie']);
  next();
};

router.get('/me', authMiddleware, progressionReadLimit, noStorePrivate, (req: Request, res: Response) => {
  const snapshot = getUserProgressionSnapshot(req.user!.id);
  res.json(snapshot);
});

router.post(
  '/event',
  authMiddleware,
  progressionWriteLimit,
  noStorePrivate,
  validateBody(progressionEventRequestSchema),
  (req: Request, res: Response) => {
    const result = ingestProgressionEvent(req.user!.id, req.body);
    res.json({
      snapshot: result.snapshot,
      harmonyDelta: result.harmonyDelta,
      promoted: result.promoted,
      fromTier: result.fromTier,
      toTier: result.toTier,
      newlyUnlockedAchievements: result.newlyUnlockedAchievements,
      freezeConsumed: result.freezeConsumed,
    });
  }
);

router.post(
  '/title',
  authMiddleware,
  progressionWriteLimit,
  noStorePrivate,
  validateBody(equipTitleRequestSchema),
  (req: Request, res: Response) => {
    const result = equipUserTitle(req.user!.id, req.body.titleId);
    if (!result.ok) {
      res.status(403).json({
        error: 'TitleLocked',
        message: 'This title has not been unlocked yet.',
      });
      return;
    }
    res.json(result.snapshot);
  }
);

router.post(
  '/preferences',
  authMiddleware,
  progressionWriteLimit,
  noStorePrivate,
  validateBody(updatePreferencesRequestSchema),
  (req: Request, res: Response) => {
    const snapshot = updateUserPreferences(req.user!.id, req.body);
    res.json(snapshot);
  }
);

router.get('/leaderboard', progressionReadLimit, (req: Request, res: Response) => {
  const rawLimit = Number(req.query.limit ?? 30);
  const safeLimit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(30, Math.floor(rawLimit))) : 30;
  const leaderboard = getLeaderboard(safeLimit);
  res.json(leaderboard);
});

export default router;
