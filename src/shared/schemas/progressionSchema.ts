import { z } from 'zod';

const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const SAFE_IDEMPOTENCY_KEY_RE = /^[a-zA-Z0-9_.:-]{4,96}$/;
const SAFE_DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_SEASON_ID_RE = /^\d{4}-S[1-4]$/;
const META_KEY_RE = /^[a-zA-Z0-9_.:-]{1,48}$/;
const FORBIDDEN_META_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const rankTierIdSchema = z.enum([
  'mist',
  'celadon',
  'jade',
  'amber',
  'lapis',
  'celestial',
]);

export const progressionLocaleSchema = z.enum(['en', 'vi']);

export const dailyGoalMinutesSchema = z.union([z.literal(5), z.literal(10), z.literal(20)]);

export const progressionEventTypeSchema = z.enum([
  'focus_session',
  'map_visit',
  'invite_friend',
  'community_vibe',
  'daily_checkin',
  'daily_quest_complete',
  'season_pioneer',
]);

export const achievementIdSchema = z.enum([
  'heritage_explorer',
  'night_owl',
  'quiet_focus',
  'invite_friend',
  'community_vibe',
  'early_pioneer_s1',
]);

export const titleIdSchema = z.enum([
  'wanderer',
  'heritage_keeper',
  'night_listener',
  'quiet_scholar',
  'lantern_host',
  'kindred_spirit',
  'first_season_pioneer',
  'celestial_steward',
]);

export const dailyQuestIdSchema = z.enum([
  'daily_visit_space',
  'daily_quiet_focus',
  'daily_community_vibe',
]);

export const mapMasteryLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

export const progressionEventRequestSchema = z.object({
  eventType: progressionEventTypeSchema,
  idempotencyKey: z.string().trim().regex(SAFE_IDEMPOTENCY_KEY_RE, 'Invalid idempotencyKey'),
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE).optional(),
  durationSeconds: z.number().int().min(0).max(12 * 3600).optional(),
  localHour: z.number().int().min(0).max(23).optional(),
  questId: dailyQuestIdSchema.optional(),
  metadata: z
    .record(z.union([z.string().max(120), z.number().finite(), z.boolean()]))
    .refine(
      (obj) => {
        const keys = Object.keys(obj);
        if (keys.length > 10) return false;
        return keys.every((k) => META_KEY_RE.test(k) && !FORBIDDEN_META_KEYS.has(k));
      },
      { message: 'Metadata must have at most 10 safe keys' }
    )
    .optional(),
});

export const equipTitleRequestSchema = z.object({
  titleId: titleIdSchema,
});

export const updatePreferencesRequestSchema = z
  .object({
    dailyGoalMinutes: dailyGoalMinutesSchema.optional(),
    preferredLocale: progressionLocaleSchema.optional(),
  })
  .refine(
    (data) => data.dailyGoalMinutes !== undefined || data.preferredLocale !== undefined,
    { message: 'At least one preference field is required' }
  );

export const dailyQuestStateSchema = z.object({
  progress: z.number().int().min(0),
  completed: z.boolean(),
});

export const dailyQuestProgressSchema = z.object({
  id: dailyQuestIdSchema,
  progress: z.number().int().min(0),
  target: z.number().int().min(1),
  completed: z.boolean(),
  harmonyReward: z.number().int().min(0),
});

export const mapMasteryEntrySchema = z.object({
  spaceSlug: z.string().trim().min(1).max(64).regex(SAFE_SLUG_RE),
  secondsSpent: z.number().int().min(0),
  visits: z.number().int().min(0),
  masteryLevel: mapMasteryLevelSchema,
  updatedAt: z.string().min(1),
});

export const userProgressionStateSchema = z.object({
  userId: z.string().min(1).max(128),
  harmonyTotal: z.number().int().min(0),
  seasonId: z.string().regex(SAFE_SEASON_ID_RE),
  seasonHarmony: z.number().int().min(0),
  rankTier: rankTierIdSchema,
  streakCurrent: z.number().int().min(0),
  streakBest: z.number().int().min(0),
  streakFreezes: z.number().int().min(0).max(2),
  lastActiveDate: z.string().regex(SAFE_DAY_KEY_RE).nullable(),
  activeTitleId: titleIdSchema,
  dailyGoalMinutes: dailyGoalMinutesSchema,
  preferredLocale: progressionLocaleSchema,
  unlockedAchievements: z.array(achievementIdSchema),
  mapMastery: z.record(mapMasteryEntrySchema),
  dailyQuestDate: z.string().regex(SAFE_DAY_KEY_RE).nullable(),
  dailyQuests: z.object({
    daily_visit_space: dailyQuestStateSchema,
    daily_quiet_focus: dailyQuestStateSchema,
    daily_community_vibe: dailyQuestStateSchema,
  }),
  totalFocusSeconds: z.number().int().min(0),
  totalInvites: z.number().int().min(0),
  totalCommunityVibes: z.number().int().min(0),
  updatedAt: z.string().min(1),
});

export const rankProgressSchema = z.object({
  tier: rankTierIdSchema,
  tierIndex: z.number().int().min(0).max(5),
  harmonyTotal: z.number().int().min(0),
  currentMinHarmony: z.number().int().min(0),
  nextTier: rankTierIdSchema.nullable(),
  nextTierMinHarmony: z.number().int().min(0).nullable(),
  harmonyIntoTier: z.number().int().min(0),
  harmonyToNextTier: z.number().int().min(0),
  progressPercent: z.number().min(0).max(100),
  isMaxTier: z.boolean(),
});

export const progressionSnapshotSchema = z.object({
  state: userProgressionStateSchema,
  rankProgress: rankProgressSchema,
  unlockedTitleIds: z.array(titleIdSchema),
  dailyQuests: z.array(dailyQuestProgressSchema),
  mapMasteryList: z.array(mapMasteryEntrySchema),
});

export const progressionEventResponseSchema = z.object({
  snapshot: progressionSnapshotSchema,
  harmonyDelta: z.number().int().min(0),
  promoted: z.boolean(),
  fromTier: rankTierIdSchema,
  toTier: rankTierIdSchema,
  newlyUnlockedAchievements: z.array(achievementIdSchema),
  freezeConsumed: z.boolean(),
});

export const leaderboardEntrySchema = z.object({
  rank: z.number().int().min(1),
  userId: z.string().min(1).max(128),
  displayName: z.string().min(1).max(80),
  harmonyTotal: z.number().int().min(0),
  seasonHarmony: z.number().int().min(0),
  rankTier: rankTierIdSchema,
  activeTitleId: titleIdSchema,
  streakCurrent: z.number().int().min(0),
});

export const leaderboardResponseSchema = z.object({
  seasonId: z.string().regex(SAFE_SEASON_ID_RE),
  entries: z.array(leaderboardEntrySchema),
});

export type ProgressionEventRequest = z.infer<typeof progressionEventRequestSchema>;
export type EquipTitleRequest = z.infer<typeof equipTitleRequestSchema>;
export type UpdatePreferencesRequest = z.infer<typeof updatePreferencesRequestSchema>;
export type ProgressionEventResponse = z.infer<typeof progressionEventResponseSchema>;
export type LeaderboardResponse = z.infer<typeof leaderboardResponseSchema>;
