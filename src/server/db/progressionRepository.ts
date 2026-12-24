import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getDatabase } from './connection';
import {
  applyProgressionEvent,
  buildProgressionSnapshot,
  createEmptyDailyQuests,
  createInitialProgressionState,
  getCurrentSeasonId,
  isTitleUnlocked,
  toDayKey,
} from '../../shared/progression/progressionEngine';
import { DAILY_QUEST_DEFS, RANK_TIER_IDS, TITLE_IDS, ACHIEVEMENT_IDS } from '../../shared/progression/ranks';
import type {
  AchievementId,
  DailyGoalMinutes,
  DailyQuestId,
  DailyQuestState,
  LeaderboardEntry,
  MapMasteryEntry,
  MapMasteryLevel,
  ProgressionEvent,
  ProgressionEventType,
  ProgressionLocale,
  ProgressionSnapshot,
  RankTierId,
  TitleId,
  UserProgressionState,
} from '../../shared/progression/types';

interface UserProgressionRow {
  user_id: string;
  harmony_total: number;
  season_id: string;
  season_harmony: number;
  rank_tier: string;
  streak_current: number;
  streak_best: number;
  streak_freezes: number;
  last_active_date: string | null;
  active_title_id: string | null;
  daily_goal_minutes: number;
  preferred_locale: string;
  updated_at: string;
}

interface AchievementRow {
  achievement_id: string;
  unlocked_at: string;
}

interface MapMasteryRow {
  space_slug: string;
  seconds_spent: number;
  visits: number;
  mastery_level: number;
  updated_at: string;
}

interface EventLedgerRow {
  event_type: string;
  metadata_json: string;
  created_at: string;
}

interface LeaderboardRow {
  user_id: string;
  username: string;
  harmony_total: number;
  season_harmony: number;
  rank_tier: string;
  active_title_id: string | null;
  streak_current: number;
}

interface EventMetadataPayload {
  durationSeconds?: number;
  localHour?: number;
  questId?: DailyQuestId;
  extra?: Record<string, string | number | boolean>;
}

const RANK_TIER_SET = new Set<string>(RANK_TIER_IDS);
const TITLE_SET = new Set<string>(TITLE_IDS);
const ACHIEVEMENT_SET = new Set<string>(ACHIEVEMENT_IDS);

function parseRankTier(value: string): RankTierId {
  return RANK_TIER_SET.has(value) ? (value as RankTierId) : 'mist';
}

function parseTitleId(value: string | null): TitleId {
  if (value && TITLE_SET.has(value)) {
    return value as TitleId;
  }
  return 'wanderer';
}

function parseDailyGoal(value: number): DailyGoalMinutes {
  if (value === 5 || value === 10 || value === 20) {
    return value;
  }
  return 10;
}

function parseLocale(value: string): ProgressionLocale {
  return value === 'en' ? 'en' : 'vi';
}

function parseMasteryLevel(value: number): MapMasteryLevel {
  if (value === 2 || value === 3 || value === 4 || value === 5) {
    return value;
  }
  return 1;
}

function parseEventMetadata(raw: string): EventMetadataPayload {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const obj = parsed as Record<string, unknown>;
    const payload: EventMetadataPayload = {};
    if (typeof obj.durationSeconds === 'number' && Number.isFinite(obj.durationSeconds)) {
      payload.durationSeconds = Math.max(0, Math.floor(obj.durationSeconds));
    }
    if (typeof obj.localHour === 'number' && Number.isFinite(obj.localHour)) {
      payload.localHour = Math.max(0, Math.min(23, Math.floor(obj.localHour)));
    }
    if (
      obj.questId === 'daily_visit_space' ||
      obj.questId === 'daily_quiet_focus' ||
      obj.questId === 'daily_community_vibe'
    ) {
      payload.questId = obj.questId;
    }
    return payload;
  } catch {
    return {};
  }
}

function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback failure when the transaction is already closed.
    }
    throw err;
  }
}

function ensureUserProgressionRow(
  db: DatabaseSync,
  userId: string,
  nowIso: string
): UserProgressionRow {
  const existing = db
    .prepare(
      `SELECT user_id, harmony_total, season_id, season_harmony, rank_tier,
              streak_current, streak_best, streak_freezes, last_active_date,
              active_title_id, daily_goal_minutes, preferred_locale, updated_at
       FROM user_progression
       WHERE user_id = ?
       LIMIT 1`
    )
    .get(userId) as unknown as UserProgressionRow | undefined;

  if (existing) {
    return existing;
  }

  const initial = createInitialProgressionState(userId, nowIso);
  db.prepare(
    `INSERT OR IGNORE INTO user_progression (
       user_id, harmony_total, season_id, season_harmony, rank_tier,
       streak_current, streak_best, streak_freezes, last_active_date,
       active_title_id, daily_goal_minutes, preferred_locale, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    initial.userId,
    initial.harmonyTotal,
    initial.seasonId,
    initial.seasonHarmony,
    initial.rankTier,
    initial.streakCurrent,
    initial.streakBest,
    initial.streakFreezes,
    initial.lastActiveDate,
    initial.activeTitleId,
    initial.dailyGoalMinutes,
    initial.preferredLocale,
    initial.updatedAt
  );

  return db
    .prepare(
      `SELECT user_id, harmony_total, season_id, season_harmony, rank_tier,
              streak_current, streak_best, streak_freezes, last_active_date,
              active_title_id, daily_goal_minutes, preferred_locale, updated_at
       FROM user_progression
       WHERE user_id = ?
       LIMIT 1`
    )
    .get(userId) as unknown as UserProgressionRow;
}

function deriveLedgerMetrics(
  db: DatabaseSync,
  userId: string,
  todayKey: string
): {
  totalFocusSeconds: number;
  totalInvites: number;
  totalCommunityVibes: number;
  dailyQuests: Record<DailyQuestId, DailyQuestState>;
} {
  const rows = db
    .prepare(
      `SELECT event_type, metadata_json, created_at
       FROM progression_events
       WHERE user_id = ?
       ORDER BY created_at ASC`
    )
    .all(userId) as unknown as EventLedgerRow[];

  let totalFocusSeconds = 0;
  let totalInvites = 0;
  let totalCommunityVibes = 0;
  const dailyQuests = createEmptyDailyQuests();

  for (const row of rows) {
    const meta = parseEventMetadata(row.metadata_json);
    const eventType = row.event_type as ProgressionEventType;

    if (eventType === 'focus_session') {
      totalFocusSeconds += Math.max(0, Math.min(meta.durationSeconds ?? 0, 12 * 3600));
    } else if (eventType === 'invite_friend') {
      totalInvites += 1;
    } else if (eventType === 'community_vibe') {
      totalCommunityVibes += 1;
    }

    if (toDayKey(row.created_at) !== todayKey) {
      continue;
    }

    for (const def of DAILY_QUEST_DEFS) {
      const matches =
        def.eventTypes.includes(eventType) ||
        (eventType === 'daily_quest_complete' && meta.questId === def.id);
      if (!matches) continue;

      const current = dailyQuests[def.id];
      if (current.completed) continue;

      const increment =
        eventType === 'focus_session' && def.id === 'daily_quiet_focus'
          ? Math.max(1, meta.durationSeconds ?? 0)
          : eventType === 'daily_quest_complete'
            ? def.target
            : 1;
      const nextProgress = Math.min(def.target, current.progress + increment);
      dailyQuests[def.id] = {
        progress: nextProgress,
        completed: nextProgress >= def.target,
      };
    }
  }

  return { totalFocusSeconds, totalInvites, totalCommunityVibes, dailyQuests };
}

function loadUserProgressionState(
  db: DatabaseSync,
  userId: string,
  nowIso: string
): UserProgressionState {
  const row = ensureUserProgressionRow(db, userId, nowIso);
  const todayKey = toDayKey(nowIso);

  const achievementRows = db
    .prepare(
      `SELECT achievement_id, unlocked_at
       FROM user_achievements
       WHERE user_id = ?`
    )
    .all(userId) as unknown as AchievementRow[];

  const unlockedAchievements: AchievementId[] = [];
  for (const r of achievementRows) {
    if (ACHIEVEMENT_SET.has(r.achievement_id)) {
      unlockedAchievements.push(r.achievement_id as AchievementId);
    }
  }

  const masteryRows = db
    .prepare(
      `SELECT space_slug, seconds_spent, visits, mastery_level, updated_at
       FROM user_map_mastery
       WHERE user_id = ?`
    )
    .all(userId) as unknown as MapMasteryRow[];

  const mapMastery: Record<string, MapMasteryEntry> = {};
  for (const r of masteryRows) {
    mapMastery[r.space_slug] = {
      spaceSlug: r.space_slug,
      secondsSpent: Math.max(0, r.seconds_spent),
      visits: Math.max(0, r.visits),
      masteryLevel: parseMasteryLevel(r.mastery_level),
      updatedAt: r.updated_at,
    };
  }

  const metrics = deriveLedgerMetrics(db, userId, todayKey);

  return {
    userId: row.user_id,
    harmonyTotal: Math.max(0, row.harmony_total),
    seasonId: row.season_id,
    seasonHarmony: Math.max(0, row.season_harmony),
    rankTier: parseRankTier(row.rank_tier),
    streakCurrent: Math.max(0, row.streak_current),
    streakBest: Math.max(0, row.streak_best),
    streakFreezes: Math.max(0, Math.min(2, row.streak_freezes)),
    lastActiveDate: row.last_active_date,
    activeTitleId: parseTitleId(row.active_title_id),
    dailyGoalMinutes: parseDailyGoal(row.daily_goal_minutes),
    preferredLocale: parseLocale(row.preferred_locale),
    unlockedAchievements,
    mapMastery,
    dailyQuestDate: todayKey,
    dailyQuests: metrics.dailyQuests,
    totalFocusSeconds: metrics.totalFocusSeconds,
    totalInvites: metrics.totalInvites,
    totalCommunityVibes: metrics.totalCommunityVibes,
    updatedAt: row.updated_at,
  };
}

export interface IngestProgressionEventResult {
  snapshot: ProgressionSnapshot;
  harmonyDelta: number;
  promoted: boolean;
  fromTier: RankTierId;
  toTier: RankTierId;
  newlyUnlockedAchievements: AchievementId[];
  freezeConsumed: boolean;
  duplicate: boolean;
}

export function getUserProgressionSnapshot(
  userId: string,
  nowIso: string = new Date().toISOString(),
  dbInstance?: DatabaseSync
): ProgressionSnapshot {
  const db = dbInstance || getDatabase();
  const state = loadUserProgressionState(db, userId, nowIso);
  return buildProgressionSnapshot(state, nowIso);
}

export function ingestProgressionEvent(
  userId: string,
  event: ProgressionEvent,
  nowIso: string = new Date().toISOString(),
  dbInstance?: DatabaseSync
): IngestProgressionEventResult {
  const db = dbInstance || getDatabase();

  return withTransaction(db, () => {
    const existingEvent = db
      .prepare(
        `SELECT id
         FROM progression_events
         WHERE idempotency_key = ?
         LIMIT 1`
      )
      .get(event.idempotencyKey) as unknown as { id: string } | undefined;

    if (existingEvent) {
      const currentState = loadUserProgressionState(db, userId, nowIso);
      return {
        snapshot: buildProgressionSnapshot(currentState, nowIso),
        harmonyDelta: 0,
        promoted: false,
        fromTier: currentState.rankTier,
        toTier: currentState.rankTier,
        newlyUnlockedAchievements: [],
        freezeConsumed: false,
        duplicate: true,
      };
    }

    const currentState = loadUserProgressionState(db, userId, nowIso);
    const applied = applyProgressionEvent(currentState, event, nowIso);
    const { nextState } = applied;

    const metadataPayload: Record<string, unknown> = {};
    if (event.durationSeconds !== undefined) {
      metadataPayload.durationSeconds = event.durationSeconds;
    }
    if (event.localHour !== undefined) {
      metadataPayload.localHour = event.localHour;
    }
    if (event.questId !== undefined) {
      metadataPayload.questId = event.questId;
    }
    if (event.metadata !== undefined) {
      metadataPayload.extra = event.metadata;
    }

    db.prepare(
      `INSERT INTO progression_events (
         id, user_id, event_type, space_slug, harmony_delta,
         idempotency_key, metadata_json, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      userId,
      event.eventType,
      event.spaceSlug ?? null,
      applied.harmonyDelta,
      event.idempotencyKey,
      JSON.stringify(metadataPayload),
      nowIso
    );

    db.prepare(
      `UPDATE user_progression
       SET harmony_total = ?,
           season_id = ?,
           season_harmony = ?,
           rank_tier = ?,
           streak_current = ?,
           streak_best = ?,
           streak_freezes = ?,
           last_active_date = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(
      nextState.harmonyTotal,
      nextState.seasonId,
      nextState.seasonHarmony,
      nextState.rankTier,
      nextState.streakCurrent,
      nextState.streakBest,
      nextState.streakFreezes,
      nextState.lastActiveDate,
      nowIso,
      userId
    );

    if (applied.newlyUnlockedAchievements.length > 0) {
      const insertAchievement = db.prepare(
        `INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, unlocked_at)
         VALUES (?, ?, ?)`
      );
      for (const achievementId of applied.newlyUnlockedAchievements) {
        insertAchievement.run(userId, achievementId, nowIso);
      }
    }

    if (event.spaceSlug) {
      const mastery = nextState.mapMastery[event.spaceSlug];
      if (mastery) {
        db.prepare(
          `INSERT INTO user_map_mastery (
             user_id, space_slug, seconds_spent, visits, mastery_level, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, space_slug) DO UPDATE SET
             seconds_spent = excluded.seconds_spent,
             visits = excluded.visits,
             mastery_level = excluded.mastery_level,
             updated_at = excluded.updated_at`
        ).run(
          userId,
          mastery.spaceSlug,
          mastery.secondsSpent,
          mastery.visits,
          mastery.masteryLevel,
          mastery.updatedAt
        );
      }
    }

    return {
      snapshot: buildProgressionSnapshot(nextState, nowIso),
      harmonyDelta: applied.harmonyDelta,
      promoted: applied.promoted,
      fromTier: applied.fromTier,
      toTier: applied.toTier,
      newlyUnlockedAchievements: applied.newlyUnlockedAchievements,
      freezeConsumed: applied.freezeConsumed,
      duplicate: false,
    };
  });
}

export type EquipTitleResult =
  | { ok: true; snapshot: ProgressionSnapshot }
  | { ok: false; reason: 'locked' };

export function equipUserTitle(
  userId: string,
  titleId: TitleId,
  nowIso: string = new Date().toISOString(),
  dbInstance?: DatabaseSync
): EquipTitleResult {
  const db = dbInstance || getDatabase();
  return withTransaction(db, () => {
    const state = loadUserProgressionState(db, userId, nowIso);
    if (!isTitleUnlocked(state, titleId)) {
      return { ok: false, reason: 'locked' };
    }

    db.prepare(
      `UPDATE user_progression
       SET active_title_id = ?, updated_at = ?
       WHERE user_id = ?`
    ).run(titleId, nowIso, userId);

    const updatedState: UserProgressionState = {
      ...state,
      activeTitleId: titleId,
      updatedAt: nowIso,
    };
    return {
      ok: true,
      snapshot: buildProgressionSnapshot(updatedState, nowIso),
    };
  });
}

export function updateUserPreferences(
  userId: string,
  prefs: {
    dailyGoalMinutes?: DailyGoalMinutes;
    preferredLocale?: ProgressionLocale;
  },
  nowIso: string = new Date().toISOString(),
  dbInstance?: DatabaseSync
): ProgressionSnapshot {
  const db = dbInstance || getDatabase();
  return withTransaction(db, () => {
    const state = loadUserProgressionState(db, userId, nowIso);
    const nextGoal = prefs.dailyGoalMinutes ?? state.dailyGoalMinutes;
    const nextLocale = prefs.preferredLocale ?? state.preferredLocale;

    db.prepare(
      `UPDATE user_progression
       SET daily_goal_minutes = ?, preferred_locale = ?, updated_at = ?
       WHERE user_id = ?`
    ).run(nextGoal, nextLocale, nowIso, userId);

    const updatedState: UserProgressionState = {
      ...state,
      dailyGoalMinutes: nextGoal,
      preferredLocale: nextLocale,
      updatedAt: nowIso,
    };
    return buildProgressionSnapshot(updatedState, nowIso);
  });
}

export function getLeaderboard(
  limit: number = 30,
  nowIso: string = new Date().toISOString(),
  dbInstance?: DatabaseSync
): { seasonId: string; entries: LeaderboardEntry[] } {
  const db = dbInstance || getDatabase();
  const safeLimit = Math.max(1, Math.min(30, Math.floor(limit)));
  const seasonId = getCurrentSeasonId(nowIso);

  const rows = db
    .prepare(
      `SELECT up.user_id, u.username, up.harmony_total, up.season_harmony,
              up.rank_tier, up.active_title_id, up.streak_current
       FROM user_progression up
       INNER JOIN users u ON u.id = up.user_id
       WHERE up.season_id = ?
       ORDER BY up.season_harmony DESC, up.harmony_total DESC, up.streak_current DESC, u.username ASC
       LIMIT ?`
    )
    .all(seasonId, safeLimit) as unknown as LeaderboardRow[];

  const entries: LeaderboardEntry[] = rows.map((row, index) => ({
    rank: index + 1,
    userId: row.user_id,
    displayName: row.username,
    harmonyTotal: Math.max(0, row.harmony_total),
    seasonHarmony: Math.max(0, row.season_harmony),
    rankTier: parseRankTier(row.rank_tier),
    activeTitleId: parseTitleId(row.active_title_id),
    streakCurrent: Math.max(0, row.streak_current),
  }));

  return { seasonId, entries };
}
