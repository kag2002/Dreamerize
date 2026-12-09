import { z } from 'zod';

const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

export const focusIntentSchema = z.enum(['study', 'code', 'write', 'relax', 'focus']);
export const focusMoodSchema = z.enum(['calm', 'energized', 'tired', 'inspired', 'stressed']);
export const weatherSchema = z.enum(['clear', 'mist', 'rain', 'fireflies']);
export const traceKindSchema = z.enum(['lantern_wish', 'ema_tag', 'heritage_note', 'star_echo']);

export const recordFocusSessionSchema = z.object({
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  intent: focusIntentSchema.default('focus'),
  mood: focusMoodSchema.default('calm'),
  durationSec: z.number().int().min(30).max(12 * 3600),
  completed: z.boolean().default(true),
  weather: weatherSchema.default('clear'),
  timeOfDay: z.number().min(0).max(24).default(12),
  coStudiersCount: z.number().int().min(0).max(64).default(0),
  squadSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE).optional(),
  sessionKey: z.string().trim().min(1).max(64).optional(),
});

export const visitSpaceSchema = z.object({
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
});

export const createBookmarkSchema = z.object({
  label: z.string().trim().min(1).max(48),
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  position: z.tuple([
    z.number().finite().min(-5000).max(5000),
    z.number().finite().min(-5000).max(5000),
    z.number().finite().min(-5000).max(5000),
  ]),
  yaw: z.number().finite().min(-Math.PI * 4).max(Math.PI * 4).default(0),
  pitch: z.number().finite().min(-1.55).max(1.55).default(0),
  weather: weatherSchema.default('clear'),
  timeOfDay: z.number().min(0).max(24).default(12),
});

export const createWorldTraceSchema = z.object({
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  kind: traceKindSchema.optional(),
  message: z.string().trim().min(2).max(180),
  authorName: z.string().trim().min(1).max(28).optional(),
  position: z
    .tuple([
      z.number().finite().min(-5000).max(5000),
      z.number().finite().min(-5000).max(5000),
      z.number().finite().min(-5000).max(5000),
    ])
    .default([0, 2, 0]),
});

export const createStudySquadSchema = z.object({
  name: z.string().trim().min(2).max(48),
  description: z.string().trim().max(180).default(''),
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE).default('vietnam-heritage'),
  goalHours: z.number().int().min(5).max(10000).default(100),
});

export const soundPresetSchema = z.object({
  label: z.string().trim().min(1).max(40),
  musicVol: z.number().min(0).max(1).default(0.65),
  rainVol: z.number().min(0).max(1).default(0),
  windVol: z.number().min(0).max(1).default(0.25),
  chimeVol: z.number().min(0).max(1).default(0.2),
  streamVol: z.number().min(0).max(1).default(0),
});

export const spatialPingSchema = z.object({
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  position: z.tuple([
    z.number().finite().min(-5000).max(5000),
    z.number().finite().min(-5000).max(5000),
    z.number().finite().min(-5000).max(5000),
  ]),
  dwellSec: z.number().int().min(5).max(3600).default(30),
});

export const createWorldRemixSchema = z.object({
  title: z.string().trim().min(2).max(56),
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  position: z.tuple([
    z.number().finite().min(-5000).max(5000),
    z.number().finite().min(-5000).max(5000),
    z.number().finite().min(-5000).max(5000),
  ]),
  yaw: z.number().finite().min(-Math.PI * 4).max(Math.PI * 4).default(0),
  pitch: z.number().finite().min(-1.55).max(1.55).default(0),
  weather: weatherSchema.default('clear'),
  timeOfDay: z.number().min(0).max(24).default(12),
  focusMinutes: z.number().int().min(5).max(180).default(25),
  soundPresetLabel: z.string().trim().max(40).optional(),
});

export const addFriendSchema = z.object({
  username: z.string().trim().min(2).max(48),
});

export const moderationReportSchema = z.object({
  targetUsername: z.string().trim().min(1).max(48),
  reason: z.string().trim().min(3).max(240),
  spaceSlug: z.string().trim().max(64).optional(),
});

export const stampLandmarkSchema = z.object({
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  landmarkName: z.string().trim().min(1).max(80),
});

export const createStudyScheduleSchema = z.object({
  title: z.string().trim().min(2).max(60),
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  timeHHMM: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  durationMin: z.number().int().min(10).max(240).default(45),
  timezoneOffsetMin: z.number().int().min(-840).max(840).default(-420),
});

export const updateNotificationPrefsSchema = z.object({
  notifySchedule: z.boolean().optional(),
  notifyFriendJoin: z.boolean().optional(),
  notifyNewMap: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
});

export function isSafePushEndpointUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
      return false;
    }
    // Reject raw IPv6 literals or private/loopback/link-local IPv4 literals (SSRF protection)
    if (host.includes(':')) return false;
    const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
    if (ipv4) {
      const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
      if (a === 0 || a === 10 || a === 127) return false;
      if (a === 169 && b === 254) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 192 && b === 168) return false;
      if (a === 100 && b >= 64 && b <= 127) return false;
    }
    return host.includes('.');
  } catch {
    return false;
  }
}

export const pushSubscribeSchema = z.object({
  endpoint: z
    .string()
    .url()
    .max(1024)
    .refine(isSafePushEndpointUrl, { message: 'Push endpoint must be a valid public HTTPS URL' }),
  keys: z.object({
    p256dh: z.string().min(8).max(256),
    auth: z.string().min(8).max(128),
  }),
});

export const notifyFriendJoinSchema = z.object({
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  spaceName: z.string().trim().min(1).max(80).optional(),
});

export const announceNewMapSchema = z.object({
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  spaceName: z.string().trim().min(1).max(80),
  summary: z.string().trim().max(200).optional(),
});

export type RecordFocusSessionInput = z.infer<typeof recordFocusSessionSchema>;
export type CreateBookmarkInput = z.infer<typeof createBookmarkSchema>;
export type CreateWorldTraceInput = z.infer<typeof createWorldTraceSchema>;
export type CreateStudySquadInput = z.infer<typeof createStudySquadSchema>;
export type SoundPresetInput = z.infer<typeof soundPresetSchema>;
export type SpatialPingInput = z.infer<typeof spatialPingSchema>;
export type CreateWorldRemixInput = z.infer<typeof createWorldRemixSchema>;
export type ModerationReportInput = z.infer<typeof moderationReportSchema>;
export type CreateStudyScheduleInput = z.infer<typeof createStudyScheduleSchema>;
export type UpdateNotificationPrefsInput = z.infer<typeof updateNotificationPrefsSchema>;
