import { Router, Request, Response, NextFunction } from 'express';
import { appendVaryHeader, authMiddleware, optionalAuth, requireRole } from '../middleware/auth';
import { createRateLimitMiddleware, resolveHttpClientIp } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import {
  addFriendSchema,
  announceNewMapSchema,
  createBookmarkSchema,
  createStudyScheduleSchema,
  createStudySquadSchema,
  createWorldRemixSchema,
  createWorldTraceSchema,
  moderationReportSchema,
  notifyFriendJoinSchema,
  pushSubscribeSchema,
  recordFocusSessionSchema,
  soundPresetSchema,
  spatialPingSchema,
  stampLandmarkSchema,
  updateNotificationPrefsSchema,
  visitSpaceSchema,
} from '../../shared/schemas/moatSchema';
import {
  broadcastNewMapAnnouncement,
  createStudySchedule,
  deleteStudySchedule,
  getNotificationPrefs,
  listStudySchedules,
  listUserNotifications,
  markAllNotificationsRead,
  notifyFriendsOfStudyJoin,
  removePushSubscription,
  savePushSubscription,
  updateNotificationPrefs,
} from '../services/notificationService';
import {
  addFriendByUsername,
  addSanctuaryBookmark,
  addSoundPreset,
  createStudySquad,
  createWorldRemix,
  createWorldTrace,
  exportUserMoatData,
  getEnvironmentFlowInsights,
  getPublicFocusProfile,
  getUserMoatProfile,
  getWorldRemixBySlug,
  joinStudySquad,
  listFriends,
  listSpatialHotspots,
  listStudySquads,
  listWorldRemixes,
  listWorldTraces,
  purgeUserMoatData,
  recordFocusSession,
  recordSpaceVisit,
  recordSpatialPing,
  removeSanctuaryBookmark,
  removeSoundPreset,
  sendTraceWarmth,
  stampLandmark,
  submitModerationReport,
} from '../services/moatService';

const router = Router();

const rateKey = (req: Request): string => req.user?.id || resolveHttpClientIp(req);

const moatReadLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 240,
  maxBuckets: 2000,
  keyGenerator: rateKey,
  message: 'Too many requests. Please slow down.',
});

const moatWriteLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 60,
  maxBuckets: 2000,
  keyGenerator: rateKey,
  message: 'Too many updates. Please wait a moment before trying again.',
});

const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const SAFE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const MAX_PUSH_ENDPOINT_LENGTH = 2048;

export function isValidPushEndpoint(endpoint: string): boolean {
  if (!endpoint || endpoint.length > MAX_PUSH_ENDPOINT_LENGTH) return false;
  try {
    const parsed = new URL(endpoint);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

const noStorePrivate = (_req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('Cache-Control', 'private, no-store');
  appendVaryHeader(res, ['Authorization', 'Cookie']);
  next();
};

const optionalNoStore = (req: Request, res: Response, next: NextFunction): void => {
  appendVaryHeader(res, ['Authorization', 'Cookie']);
  if (req.user) {
    res.setHeader('Cache-Control', 'private, no-store');
  }
  next();
};

router.get('/profile', optionalAuth, moatReadLimit, optionalNoStore, (req: Request, res: Response) => {
  const profile = getUserMoatProfile(req.user?.id ?? null, req.user?.username ?? null);
  res.json({ profile });
});

router.get('/profile/:username', moatReadLimit, (req: Request, res: Response) => {
  const username = String(req.params.username || '').trim();
  if (!username || username.length > 64) {
    res.status(400).json({ error: 'Invalid username' });
    return;
  }
  const profile = getPublicFocusProfile(username);
  if (!profile) {
    res.status(404).json({ error: 'Profile not found' });
    return;
  }
  res.json({ profile });
});

router.post(
  '/focus-sessions',
  optionalAuth,
  moatWriteLimit,
  validateBody(recordFocusSessionSchema),
  (req: Request, res: Response) => {
    const result = recordFocusSession(req.body, req.user?.id ?? null);
    res.status(201).json(result);
  },
);

router.post(
  '/visit-space',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(visitSpaceSchema),
  (req: Request, res: Response) => {
    const profile = recordSpaceVisit(req.user!.id, req.body.spaceSlug);
    res.json({ profile });
  },
);

router.post(
  '/bookmarks',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(createBookmarkSchema),
  (req: Request, res: Response) => {
    const bookmarks = addSanctuaryBookmark(req.user!.id, req.body);
    res.status(201).json({ bookmarks });
  },
);

router.delete('/bookmarks/:id', authMiddleware, moatWriteLimit, noStorePrivate, (req: Request, res: Response) => {
  const bookmarkId = String(req.params.id || '').trim();
  if (!SAFE_ID_RE.test(bookmarkId)) {
    res.status(400).json({ error: 'Invalid bookmark id' });
    return;
  }
  const bookmarks = removeSanctuaryBookmark(req.user!.id, bookmarkId);
  res.json({ bookmarks });
});

router.get('/traces', moatReadLimit, (req: Request, res: Response) => {
  const spaceSlug = String(req.query.spaceSlug || '').trim();
  if (!spaceSlug || !SAFE_SLUG_RE.test(spaceSlug)) {
    res.status(400).json({ error: 'Valid spaceSlug query parameter is required' });
    return;
  }
  const rawLimit = Number(req.query.limit ?? 40);
  const safeLimit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, Math.floor(rawLimit))) : 40;
  const traces = listWorldTraces(spaceSlug, safeLimit);
  res.json({ traces });
});

router.post(
  '/traces',
  optionalAuth,
  moatWriteLimit,
  validateBody(createWorldTraceSchema),
  (req: Request, res: Response) => {
    const trace = createWorldTrace(req.body, req.user?.id ?? null, req.user?.username ?? null);
    res.status(201).json({ trace });
  },
);

router.post('/traces/:id/warmth', moatWriteLimit, (req: Request, res: Response) => {
  const traceId = String(req.params.id || '').trim();
  if (!SAFE_ID_RE.test(traceId)) {
    res.status(400).json({ error: 'Invalid trace id' });
    return;
  }
  const updated = sendTraceWarmth(traceId);
  if (!updated) {
    res.status(404).json({ error: 'Trace not found' });
    return;
  }
  res.json(updated);
});

router.get('/squads', optionalAuth, moatReadLimit, optionalNoStore, (req: Request, res: Response) => {
  const squads = listStudySquads(req.user?.id ?? null);
  res.json({ squads });
});

router.post(
  '/squads',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(createStudySquadSchema),
  (req: Request, res: Response) => {
    const squad = createStudySquad(req.body, req.user!.id);
    res.status(201).json({ squad });
  },
);

router.post('/squads/:slug/join', authMiddleware, moatWriteLimit, noStorePrivate, (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').trim();
  if (!slug || !SAFE_SLUG_RE.test(slug)) {
    res.status(400).json({ error: 'Invalid squad slug' });
    return;
  }
  const squad = joinStudySquad(slug, req.user!.id);
  if (!squad) {
    res.status(404).json({ error: 'Squad not found' });
    return;
  }
  res.json({ squad });
});

router.get('/environment-insights', optionalAuth, moatReadLimit, optionalNoStore, (req: Request, res: Response) => {
  const insights = getEnvironmentFlowInsights(undefined, req.user?.id ?? null);
  res.json({ insights });
});

router.post(
  '/sound-presets',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(soundPresetSchema),
  (req: Request, res: Response) => {
    const soundPresets = addSoundPreset(req.user!.id, req.body);
    res.status(201).json({ soundPresets });
  },
);

router.delete('/sound-presets/:id', authMiddleware, moatWriteLimit, noStorePrivate, (req: Request, res: Response) => {
  const presetId = String(req.params.id || '').trim();
  if (!SAFE_ID_RE.test(presetId)) {
    res.status(400).json({ error: 'Invalid preset id' });
    return;
  }
  const soundPresets = removeSoundPreset(req.user!.id, presetId);
  res.json({ soundPresets });
});

router.post(
  '/spatial-ping',
  moatWriteLimit,
  validateBody(spatialPingSchema),
  (req: Request, res: Response) => {
    recordSpatialPing(req.body);
    res.status(204).end();
  },
);

router.get('/spatial-hotspots', moatReadLimit, (req: Request, res: Response) => {
  const spaceSlug = String(req.query.spaceSlug || '').trim();
  if (!spaceSlug || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(spaceSlug)) {
    res.status(400).json({ error: 'Valid spaceSlug is required' });
    return;
  }
  const hotspots = listSpatialHotspots(spaceSlug, 6);
  res.json({ hotspots });
});

router.get('/remixes', moatReadLimit, (req: Request, res: Response) => {
  const rawSlug = typeof req.query.spaceSlug === 'string' ? req.query.spaceSlug.trim() : undefined;
  if (rawSlug && !SAFE_SLUG_RE.test(rawSlug)) {
    res.status(400).json({ error: 'Invalid spaceSlug query parameter' });
    return;
  }
  const remixes = listWorldRemixes(rawSlug || undefined, 20);
  res.json({ remixes });
});

router.post(
  '/remixes',
  optionalAuth,
  moatWriteLimit,
  validateBody(createWorldRemixSchema),
  (req: Request, res: Response) => {
    const remix = createWorldRemix(req.body, req.user?.id ?? null, req.user?.username ?? null);
    res.status(201).json({ remix });
  },
);

router.get('/remixes/:slug', moatReadLimit, (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').trim();
  if (!slug || !SAFE_SLUG_RE.test(slug)) {
    res.status(400).json({ error: 'Invalid remix slug' });
    return;
  }
  const remix = getWorldRemixBySlug(slug);
  if (!remix) {
    res.status(404).json({ error: 'Remix not found' });
    return;
  }
  res.json({ remix });
});

router.get('/friends', authMiddleware, moatReadLimit, noStorePrivate, (req: Request, res: Response) => {
  const friends = listFriends(req.user!.id);
  res.json({ friends });
});

router.post(
  '/friends/add',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(addFriendSchema),
  (req: Request, res: Response) => {
    const friend = addFriendByUsername(req.user!.id, req.body.username);
    if (!friend) {
      res.status(404).json({ error: 'User not found or cannot add self' });
      return;
    }
    res.status(201).json({ friend });
  },
);

router.post(
  '/reports',
  optionalAuth,
  moatWriteLimit,
  validateBody(moderationReportSchema),
  (req: Request, res: Response) => {
    const result = submitModerationReport(req.body, req.user?.id ?? null);
    res.status(201).json(result);
  },
);

router.post(
  '/stamp-landmark',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(stampLandmarkSchema),
  (req: Request, res: Response) => {
    const result = stampLandmark(req.user!.id, req.body.spaceSlug, req.body.landmarkName);
    res.json(result);
  },
);

router.get('/export-my-data', authMiddleware, moatReadLimit, noStorePrivate, (req: Request, res: Response) => {
  const data = exportUserMoatData(req.user!.id);
  res.setHeader('Content-Disposition', 'attachment; filename="dreamerize-my-data.json"');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.json(data);
});

router.delete('/my-data', authMiddleware, moatWriteLimit, noStorePrivate, (req: Request, res: Response) => {
  const result = purgeUserMoatData(req.user!.id);
  res.json(result);
});

// --- Integrated Study Schedules & Free OS/Email Notifications ---
router.get('/schedules', authMiddleware, moatReadLimit, noStorePrivate, (req: Request, res: Response) => {
  const schedules = listStudySchedules(req.user!.id);
  res.json({ schedules });
});

router.post(
  '/schedules',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(createStudyScheduleSchema),
  (req: Request, res: Response) => {
    const schedule = createStudySchedule(req.user!.id, req.body);
    res.status(201).json({ schedule });
  },
);

router.delete('/schedules/:id', authMiddleware, moatWriteLimit, noStorePrivate, (req: Request, res: Response) => {
  const id = String(req.params.id || '').trim();
  if (!SAFE_ID_RE.test(id)) {
    res.status(400).json({ error: 'Invalid schedule id' });
    return;
  }
  const schedules = deleteStudySchedule(req.user!.id, id);
  res.json({ schedules });
});

router.get('/notifications', authMiddleware, moatReadLimit, noStorePrivate, (req: Request, res: Response) => {
  const data = listUserNotifications(req.user!.id, 25);
  res.json(data);
});

router.post('/notifications/read-all', authMiddleware, moatWriteLimit, noStorePrivate, (req: Request, res: Response) => {
  markAllNotificationsRead(req.user!.id);
  res.json({ ok: true });
});

router.get('/notification-prefs', authMiddleware, moatReadLimit, noStorePrivate, (req: Request, res: Response) => {
  const prefs = getNotificationPrefs(req.user!.id);
  res.json({ prefs });
});

router.put(
  '/notification-prefs',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(updateNotificationPrefsSchema),
  (req: Request, res: Response) => {
    const prefs = updateNotificationPrefs(req.user!.id, req.body);
    res.json({ prefs });
  },
);

router.post(
  '/push-subscribe',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(pushSubscribeSchema),
  (req: Request, res: Response) => {
    savePushSubscription(req.user!.id, req.body.endpoint, req.body.keys.p256dh, req.body.keys.auth);
    res.status(201).json({ ok: true });
  },
);

router.delete('/push-subscribe', authMiddleware, moatWriteLimit, noStorePrivate, (req: Request, res: Response) => {
  const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
  if (endpoint) {
    if (!isValidPushEndpoint(endpoint)) {
      res.status(400).json({ error: 'Invalid push subscription endpoint' });
      return;
    }
    removePushSubscription(req.user!.id, endpoint);
  }
  res.json({ ok: true });
});

router.post(
  '/notify-friend-join',
  authMiddleware,
  moatWriteLimit,
  noStorePrivate,
  validateBody(notifyFriendJoinSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await notifyFriendsOfStudyJoin(
        req.user!.id,
        req.user!.username,
        req.body.spaceSlug,
        req.body.spaceName,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/announce-new-map',
  authMiddleware,
  requireRole(['creator']),
  moatWriteLimit,
  noStorePrivate,
  validateBody(announceNewMapSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await broadcastNewMapAnnouncement(
        req.body.spaceSlug,
        req.body.spaceName,
        req.body.summary,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
