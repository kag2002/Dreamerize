import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getDatabase } from '../db/connection';
import { sanitizeUserText } from '../../shared/moderation/profanityFilter';
import type {
  CreateBookmarkInput,
  CreateStudySquadInput,
  CreateWorldRemixInput,
  CreateWorldTraceInput,
  ModerationReportInput,
  RecordFocusSessionInput,
  SoundPresetInput,
  SpatialPingInput,
} from '../../shared/schemas/moatSchema';

export interface SoundscapePreset {
  id: string;
  label: string;
  musicVol: number;
  rainVol: number;
  windVol: number;
  chimeVol: number;
  streamVol: number;
  createdAt: string;
}

export interface SpatialHotspotItem {
  spaceSlug: string;
  position: [number, number, number];
  dwellSec: number;
  hits: number;
}

export interface WorldRemixItem {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  spaceSlug: string;
  position: [number, number, number];
  yaw: number;
  pitch: number;
  weather: 'clear' | 'mist' | 'rain' | 'fireflies';
  timeOfDay: number;
  focusMinutes: number;
  soundPresetLabel?: string;
  usesCount: number;
  createdAt: string;
}

export interface FriendSummary {
  username: string;
  totalFocusSec: number;
  currentStreakDays: number;
  spiritLevel: number;
  spiritTitleVi: string;
  lastSpaceSlug: string | null;
}

export interface UnlockedReward {
  id: string;
  labelVi: string;
  unlocked: boolean;
  requirementVi: string;
}

export interface SanctuaryBookmark {
  id: string;
  label: string;
  spaceSlug: string;
  position: [number, number, number];
  yaw: number;
  pitch: number;
  weather: 'clear' | 'mist' | 'rain' | 'fireflies';
  timeOfDay: number;
  createdAt: string;
}

export interface WorldTraceItem {
  id: string;
  authorName: string;
  spaceSlug: string;
  kind: 'lantern_wish' | 'ema_tag' | 'heritage_note' | 'star_echo';
  message: string;
  position: [number, number, number];
  warmthCount: number;
  createdAt: string;
}

export interface StudySquadItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  spaceSlug: string;
  goalHours: number;
  totalFocusSec: number;
  memberCount: number;
  joined: boolean;
  createdAt: string;
}

export interface EnvironmentFlowRow {
  spaceSlug: string;
  weather: string;
  sessions: number;
  completionRatePct: number;
  avgMinutes: number;
  avgTimeOfDay: number;
}

export interface SpiritRankInfo {
  level: number;
  titleVi: string;
  titleEn: string;
  xp: number;
  nextLevelXp: number;
  auraTier: 'spark' | 'lantern' | 'aurora' | 'celestial';
}

export interface UserMoatProfile {
  authenticated: boolean;
  username: string | null;
  totalFocusSec: number;
  completedSessions: number;
  currentStreakDays: number;
  longestStreakDays: number;
  streakFreezes: number;
  lastFocusDate: string | null;
  spirit: SpiritRankInfo;
  trustScore: number;
  visitedSpaces: string[];
  heritagePassportPct: number;
  landmarkStampsCount: number;
  bookmarks: SanctuaryBookmark[];
  soundPresets: SoundscapePreset[];
  unlockedRewards: UnlockedReward[];
  recommendedFlow: EnvironmentFlowRow | null;
}

export interface PublicFocusProfile {
  username: string;
  totalFocusSec: number;
  completedSessions: number;
  currentStreakDays: number;
  longestStreakDays: number;
  spirit: SpiritRankInfo;
  visitedSpaces: string[];
  heritagePassportPct: number;
  dailyHeatmap: Array<{ date: string; minutes: number }>;
}

const TOTAL_BUILT_IN_WORLDS = 10;
const MAX_BOOKMARKS_PER_USER = 24;
const MAX_SOUND_PRESETS_PER_USER = 16;
const MAX_TRACES_PER_SPACE = 300;
const MAX_HOTSPOTS_PER_SPACE = 500;
const MAX_WORLD_REMIXES = 500;
const MAX_SPATIAL_COORD = 5000;

function computeUnlockedRewards(
  totalFocusSec: number,
  completedSessions: number,
  visitedCount: number,
  landmarkStamps: number,
): UnlockedReward[] {
  const hrs = totalFocusSec / 3600;
  return [
    {
      id: 'aura-lantern',
      labelVi: '🏮 Hào Quang Hoa Đăng',
      unlocked: completedSessions >= 1,
      requirementVi: 'Hoàn thành 1 phiên tập trung',
    },
    {
      id: 'mount-cloud',
      labelVi: '☁️ Danh Hiệu Kỵ Sĩ Mây',
      unlocked: hrs >= 5,
      requirementVi: 'Tích lũy 5 giờ tập trung',
    },
    {
      id: 'passport-explorer',
      labelVi: '🗺️ Hộ Chiếu Lữ Hành 3D',
      unlocked: visitedCount >= 5,
      requirementVi: 'Khám phá 5/10 thế giới 3D',
    },
    {
      id: 'heritage-guardian',
      labelVi: '🏛️ Sứ Giả Di Sản Việt',
      unlocked: landmarkStamps >= 3,
      requirementVi: 'Đóng dấu 3 địa danh di sản',
    },
    {
      id: 'aura-celestial',
      labelVi: '🌌 Hào Quang Chân Tiên',
      unlocked: hrs >= 25,
      requirementVi: 'Tích lũy 25 giờ tập trung',
    },
  ];
}

export function computeSpiritRank(xp: number): SpiritRankInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.min(50, Math.floor(Math.sqrt(safeXp / 45)) + 1);
  const nextLevelXp = level * level * 45;
  if (level >= 10) {
    return {
      level,
      titleVi: 'Chân Tiên Vô Hạn',
      titleEn: 'Infinity Sage',
      xp: safeXp,
      nextLevelXp,
      auraTier: 'celestial',
    };
  }
  if (level >= 6) {
    return {
      level,
      titleVi: 'Hiền Giả Mộng Mơ',
      titleEn: 'Dreamweaver',
      xp: safeXp,
      nextLevelXp,
      auraTier: 'aurora',
    };
  }
  if (level >= 3) {
    return {
      level,
      titleVi: 'Người Gác Đèn',
      titleEn: 'Lantern Keeper',
      xp: safeXp,
      nextLevelXp,
      auraTier: 'lantern',
    };
  }
  return {
    level,
    titleVi: 'Tinh Linh Sơ Khai',
    titleEn: 'Wandering Spirit',
    xp: safeXp,
    nextLevelXp,
    auraTier: 'spark',
  };
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysBetweenUtcDates(fromYmd: string, toYmd: string): number {
  const a = Date.parse(`${fromYmd}T00:00:00Z`);
  const b = Date.parse(`${toYmd}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / (24 * 3600 * 1000));
}

function defaultTraceKindForSpace(
  spaceSlug: string,
): 'lantern_wish' | 'ema_tag' | 'heritage_note' | 'star_echo' {
  if (spaceSlug.includes('lantern')) return 'lantern_wish';
  if (spaceSlug.includes('wind-chime')) return 'ema_tag';
  if (spaceSlug.includes('vietnam')) return 'heritage_note';
  return 'star_echo';
}

function parseJsonArray<T>(raw: unknown): T[] {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function slugifySquadName(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base || 'squad'}-${suffix}`;
}

function ensureUserProfileRow(db: DatabaseSync, userId: string): void {
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO user_profiles (user_id, updated_at) VALUES (?, ?)`,
  ).run(userId, nowIso);
}

export function getEnvironmentFlowInsights(
  dbInstance?: DatabaseSync,
  userId?: string | null,
): EnvironmentFlowRow[] {
  const db = dbInstance || getDatabase();
  const rows = userId
    ? (db
        .prepare(
          `SELECT space_slug, weather,
                  COUNT(*) AS sessions,
                  AVG(completed) * 100.0 AS completion_rate_pct,
                  AVG(duration_sec) / 60.0 AS avg_minutes,
                  AVG(time_of_day) AS avg_time_of_day
           FROM focus_sessions
           WHERE user_id = ?
           GROUP BY space_slug, weather
           ORDER BY completion_rate_pct DESC, sessions DESC
           LIMIT 12`,
        )
        .all(userId) as Array<Record<string, unknown>>)
    : [];

  const source =
    rows.length > 0
      ? rows
      : (db
          .prepare(
            `SELECT space_slug, weather,
                    COUNT(*) AS sessions,
                    AVG(completed) * 100.0 AS completion_rate_pct,
                    AVG(duration_sec) / 60.0 AS avg_minutes,
                    AVG(time_of_day) AS avg_time_of_day
             FROM focus_sessions
             GROUP BY space_slug, weather
             ORDER BY completion_rate_pct DESC, sessions DESC
             LIMIT 12`,
          )
          .all() as Array<Record<string, unknown>>);

  return source.map((r) => ({
    spaceSlug: String(r.space_slug),
    weather: String(r.weather),
    sessions: Number(r.sessions || 0),
    completionRatePct: Math.round(Number(r.completion_rate_pct || 0) * 10) / 10,
    avgMinutes: Math.round(Number(r.avg_minutes || 0) * 10) / 10,
    avgTimeOfDay: Math.round(Number(r.avg_time_of_day || 12) * 10) / 10,
  }));
}

export function getUserMoatProfile(
  userId: string | null,
  username: string | null = null,
  dbInstance?: DatabaseSync,
): UserMoatProfile {
  const db = dbInstance || getDatabase();
  const insights = getEnvironmentFlowInsights(db, userId);

  if (!userId) {
    return {
      authenticated: false,
      username: null,
      totalFocusSec: 0,
      completedSessions: 0,
      currentStreakDays: 0,
      longestStreakDays: 0,
      streakFreezes: 1,
      lastFocusDate: null,
      spirit: computeSpiritRank(0),
      trustScore: 70,
      visitedSpaces: [],
      heritagePassportPct: 0,
      landmarkStampsCount: 0,
      bookmarks: [],
      soundPresets: [],
      unlockedRewards: computeUnlockedRewards(0, 0, 0, 0),
      recommendedFlow: insights[0] ?? null,
    };
  }

  ensureUserProfileRow(db, userId);
  const row = db
    .prepare(
      `SELECT p.*, u.username AS db_username
       FROM user_profiles p
       LEFT JOIN users u ON u.id = p.user_id
       WHERE p.user_id = ?`,
    )
    .get(userId) as Record<string, unknown> | undefined;

  const resolvedUsername = username || (row?.db_username ? String(row.db_username) : null);
  const visitedSpaces = parseJsonArray<string>(row?.visited_spaces_json);
  const bookmarks = parseJsonArray<SanctuaryBookmark>(row?.bookmarks_json);
  const soundPresets = parseJsonArray<SoundscapePreset>(row?.sound_presets_json);
  const spiritXp = Number(row?.spirit_xp || 0);
  const totalFocusSec = Number(row?.total_focus_sec || 0);
  const completedSessions = Number(row?.completed_sessions || 0);

  const stampRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM user_landmark_stamps WHERE user_id = ?`)
    .get(userId) as { cnt?: number } | undefined;
  const landmarkStampsCount = Number(stampRow?.cnt || 0);

  const reportRow = resolvedUsername
    ? (db
        .prepare(`SELECT COUNT(*) AS cnt FROM moderation_reports WHERE LOWER(target_username) = LOWER(?)`)
        .get(resolvedUsername) as { cnt?: number } | undefined)
    : undefined;
  const reportPenalty = Math.min(45, Number(reportRow?.cnt || 0) * 15);
  const trustScore = Math.max(
    10,
    Math.min(100, 75 + Math.min(25, completedSessions * 2 + Math.floor(totalFocusSec / 3600)) - reportPenalty),
  );

  return {
    authenticated: true,
    username: resolvedUsername,
    totalFocusSec,
    completedSessions,
    currentStreakDays: Number(row?.current_streak_days || 0),
    longestStreakDays: Number(row?.longest_streak_days || 0),
    streakFreezes: Number(row?.streak_freezes ?? 1),
    lastFocusDate: row?.last_focus_date ? String(row.last_focus_date) : null,
    spirit: computeSpiritRank(spiritXp),
    trustScore,
    visitedSpaces,
    heritagePassportPct: Math.min(
      100,
      Math.round((visitedSpaces.length / TOTAL_BUILT_IN_WORLDS) * 100),
    ),
    landmarkStampsCount,
    bookmarks,
    soundPresets,
    unlockedRewards: computeUnlockedRewards(
      totalFocusSec,
      completedSessions,
      visitedSpaces.length,
      landmarkStampsCount,
    ),
    recommendedFlow: insights[0] ?? null,
  };
}

export function getPublicFocusProfile(
  username: string,
  dbInstance?: DatabaseSync,
): PublicFocusProfile | null {
  const db = dbInstance || getDatabase();
  const userRow = db
    .prepare(`SELECT id, username FROM users WHERE LOWER(username) = LOWER(?)`)
    .get(username.trim()) as { id: string; username: string } | undefined;
  if (!userRow) return null;

  ensureUserProfileRow(db, userRow.id);
  const profile = getUserMoatProfile(userRow.id, userRow.username, db);

  const cutoff = new Date(Date.now() - 84 * 24 * 3600 * 1000).toISOString();
  const dayRows = db
    .prepare(
      `SELECT SUBSTR(created_at, 1, 10) AS day_key,
              SUM(duration_sec) AS total_sec
       FROM focus_sessions
       WHERE user_id = ? AND created_at >= ?
       GROUP BY day_key
       ORDER BY day_key ASC`,
    )
    .all(userRow.id, cutoff) as Array<{ day_key: string; total_sec: number }>;

  return {
    username: userRow.username,
    totalFocusSec: profile.totalFocusSec,
    completedSessions: profile.completedSessions,
    currentStreakDays: profile.currentStreakDays,
    longestStreakDays: profile.longestStreakDays,
    spirit: profile.spirit,
    visitedSpaces: profile.visitedSpaces,
    heritagePassportPct: profile.heritagePassportPct,
    dailyHeatmap: dayRows.map((d) => ({
      date: d.day_key,
      minutes: Math.round(Number(d.total_sec || 0) / 60),
    })),
  };
}

export function recordFocusSession(
  input: RecordFocusSessionInput,
  userId: string | null,
  nowDate: Date = new Date(),
  dbInstance?: DatabaseSync,
): {
  sessionId: string;
  earnedXp: number;
  streakFreezeUsed: boolean;
  profile: UserMoatProfile;
} {
  const db = dbInstance || getDatabase();
  const sessionId = crypto.randomUUID();
  const nowIso = nowDate.toISOString();
  const todayKey = toUtcDateKey(nowDate);
  const sessionKey = input.sessionKey || `anon-${crypto.randomBytes(6).toString('hex')}`;

  db.prepare(
    `INSERT INTO focus_sessions
      (id, user_id, session_key, space_slug, intent, mood, duration_sec, completed, weather, time_of_day, co_studiers_count, squad_slug, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    sessionId,
    userId,
    sessionKey,
    input.spaceSlug,
    input.intent,
    input.mood,
    input.durationSec,
    input.completed ? 1 : 0,
    input.weather,
    input.timeOfDay,
    input.coStudiersCount,
    input.squadSlug ?? null,
    nowIso,
  );

  const baseXp = Math.max(5, Math.round(input.durationSec / 60) * 4);
  const coBonus = Math.min(20, input.coStudiersCount * 4);
  const completionBonus = input.completed ? 15 : 0;
  const earnedXp = baseXp + coBonus + completionBonus;
  let streakFreezeUsed = false;

  if (userId) {
    ensureUserProfileRow(db, userId);
    const cur = db
      .prepare(`SELECT * FROM user_profiles WHERE user_id = ?`)
      .get(userId) as Record<string, unknown>;

    const prevTotal = Number(cur.total_focus_sec || 0);
    const prevCompleted = Number(cur.completed_sessions || 0);
    let currentStreak = Number(cur.current_streak_days || 0);
    let longestStreak = Number(cur.longest_streak_days || 0);
    let streakFreezes = Number(cur.streak_freezes ?? 1);
    const lastDate = cur.last_focus_date ? String(cur.last_focus_date) : null;
    const prevXp = Number(cur.spirit_xp || 0);

    if (!lastDate) {
      currentStreak = 1;
    } else {
      const gap = daysBetweenUtcDates(lastDate, todayKey);
      if (gap === 0) {
        currentStreak = Math.max(1, currentStreak);
      } else if (gap === 1) {
        currentStreak += 1;
      } else if (gap === 2 && streakFreezes > 0) {
        // Compassionate Streak: automatically consume 1 Streak Freeze to protect momentum
        streakFreezes -= 1;
        streakFreezeUsed = true;
        currentStreak += 1;
      } else if (gap > 1) {
        currentStreak = 1;
      }
    }

    const nextCompleted = prevCompleted + (input.completed ? 1 : 0);
    // Earn +1 Streak Freeze every 5 completed focus sessions (max 3)
    if (input.completed && nextCompleted > 0 && nextCompleted % 5 === 0 && streakFreezes < 3) {
      streakFreezes += 1;
    }
    longestStreak = Math.max(longestStreak, currentStreak);

    const visited = new Set<string>(parseJsonArray<string>(cur.visited_spaces_json));
    visited.add(input.spaceSlug);

    db.prepare(
      `UPDATE user_profiles
       SET total_focus_sec = ?,
           completed_sessions = ?,
           current_streak_days = ?,
           longest_streak_days = ?,
           streak_freezes = ?,
           last_focus_date = ?,
           spirit_xp = ?,
           visited_spaces_json = ?,
           updated_at = ?
       WHERE user_id = ?`,
    ).run(
      prevTotal + input.durationSec,
      nextCompleted,
      currentStreak,
      longestStreak,
      streakFreezes,
      todayKey,
      prevXp + earnedXp,
      JSON.stringify(Array.from(visited)),
      nowIso,
      userId,
    );

    // Credit user's joined study squads automatically
    db.prepare(
      `UPDATE squad_members
       SET contributed_sec = contributed_sec + ?
       WHERE user_id = ?`,
    ).run(input.durationSec, userId);

    db.prepare(
      `UPDATE study_squads
       SET total_focus_sec = total_focus_sec + ?
       WHERE id IN (SELECT squad_id FROM squad_members WHERE user_id = ?)`,
    ).run(input.durationSec, userId);
  }

  return {
    sessionId,
    earnedXp,
    streakFreezeUsed,
    profile: getUserMoatProfile(userId, null, db),
  };
}

export function recordSpaceVisit(
  userId: string,
  spaceSlug: string,
  dbInstance?: DatabaseSync,
): UserMoatProfile {
  const db = dbInstance || getDatabase();
  ensureUserProfileRow(db, userId);
  const cur = db
    .prepare(`SELECT visited_spaces_json, spirit_xp FROM user_profiles WHERE user_id = ?`)
    .get(userId) as { visited_spaces_json: string; spirit_xp: number };

  const visited = new Set<string>(parseJsonArray<string>(cur.visited_spaces_json));
  const isNewDiscovery = !visited.has(spaceSlug);
  visited.add(spaceSlug);

  db.prepare(
    `UPDATE user_profiles
     SET visited_spaces_json = ?,
         spirit_xp = spirit_xp + ?,
         updated_at = ?
     WHERE user_id = ?`,
  ).run(
    JSON.stringify(Array.from(visited)),
    isNewDiscovery ? 25 : 0,
    new Date().toISOString(),
    userId,
  );

  return getUserMoatProfile(userId, null, db);
}

export function addSanctuaryBookmark(
  userId: string,
  input: CreateBookmarkInput,
  dbInstance?: DatabaseSync,
): SanctuaryBookmark[] {
  const db = dbInstance || getDatabase();
  ensureUserProfileRow(db, userId);
  const cur = db
    .prepare(`SELECT bookmarks_json FROM user_profiles WHERE user_id = ?`)
    .get(userId) as { bookmarks_json: string };

  const bookmarks = parseJsonArray<SanctuaryBookmark>(cur.bookmarks_json);
  const safeLabel = sanitizeUserText(input.label, 48, 'Góc yêu thích');
  const next: SanctuaryBookmark = {
    id: crypto.randomUUID(),
    label: safeLabel,
    spaceSlug: input.spaceSlug,
    position: input.position,
    yaw: input.yaw,
    pitch: input.pitch,
    weather: input.weather,
    timeOfDay: input.timeOfDay,
    createdAt: new Date().toISOString(),
  };

  const updated = [next, ...bookmarks].slice(0, MAX_BOOKMARKS_PER_USER);
  db.prepare(
    `UPDATE user_profiles SET bookmarks_json = ?, updated_at = ? WHERE user_id = ?`,
  ).run(JSON.stringify(updated), new Date().toISOString(), userId);

  return updated;
}

export function removeSanctuaryBookmark(
  userId: string,
  bookmarkId: string,
  dbInstance?: DatabaseSync,
): SanctuaryBookmark[] {
  const db = dbInstance || getDatabase();
  ensureUserProfileRow(db, userId);
  const cur = db
    .prepare(`SELECT bookmarks_json FROM user_profiles WHERE user_id = ?`)
    .get(userId) as { bookmarks_json: string };

  const updated = parseJsonArray<SanctuaryBookmark>(cur.bookmarks_json).filter(
    (b) => b.id !== bookmarkId,
  );
  db.prepare(
    `UPDATE user_profiles SET bookmarks_json = ?, updated_at = ? WHERE user_id = ?`,
  ).run(JSON.stringify(updated), new Date().toISOString(), userId);

  return updated;
}

export function listWorldTraces(
  spaceSlug: string,
  limit = 40,
  dbInstance?: DatabaseSync,
): WorldTraceItem[] {
  const db = dbInstance || getDatabase();
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const rows = db
    .prepare(
      `SELECT id, author_name, space_slug, kind, message, pos_x, pos_y, pos_z, warmth_count, created_at
       FROM world_traces
       WHERE space_slug = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(spaceSlug, safeLimit) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    authorName: String(r.author_name),
    spaceSlug: String(r.space_slug),
    kind: r.kind as WorldTraceItem['kind'],
    message: String(r.message),
    position: [Number(r.pos_x || 0), Number(r.pos_y || 0), Number(r.pos_z || 0)],
    warmthCount: Number(r.warmth_count || 0),
    createdAt: String(r.created_at),
  }));
}

export function createWorldTrace(
  input: CreateWorldTraceInput,
  userId: string | null,
  username: string | null,
  dbInstance?: DatabaseSync,
): WorldTraceItem {
  const db = dbInstance || getDatabase();
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const kind = input.kind ?? defaultTraceKindForSpace(input.spaceSlug);
  const safeAuthor = sanitizeUserText(username || input.authorName || 'Tinh Linh Ẩn Danh', 28, 'Tinh Linh');
  const safeMessage = sanitizeUserText(input.message, 180, 'Chúc một ngày an yên ✨');

  db.prepare(
    `INSERT INTO world_traces
      (id, user_id, author_name, space_slug, kind, message, pos_x, pos_y, pos_z, warmth_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    id,
    userId,
    safeAuthor,
    input.spaceSlug,
    kind,
    safeMessage,
    input.position[0],
    input.position[1],
    input.position[2],
    nowIso,
  );

  // Prune oldest traces beyond per-space cap to keep SQLite bounded
  db.prepare(
    `DELETE FROM world_traces
     WHERE space_slug = ?
       AND id NOT IN (
         SELECT id FROM world_traces WHERE space_slug = ? ORDER BY created_at DESC LIMIT ?
       )`,
  ).run(input.spaceSlug, input.spaceSlug, MAX_TRACES_PER_SPACE);

  if (userId) {
    ensureUserProfileRow(db, userId);
    db.prepare(`UPDATE user_profiles SET spirit_xp = spirit_xp + 10, updated_at = ? WHERE user_id = ?`).run(
      nowIso,
      userId,
    );
  }

  return {
    id,
    authorName: safeAuthor,
    spaceSlug: input.spaceSlug,
    kind,
    message: safeMessage,
    position: input.position,
    warmthCount: 0,
    createdAt: nowIso,
  };
}

export function sendTraceWarmth(
  traceId: string,
  dbInstance?: DatabaseSync,
): { id: string; warmthCount: number } | null {
  const db = dbInstance || getDatabase();
  const res = db
    .prepare(`UPDATE world_traces SET warmth_count = warmth_count + 1 WHERE id = ?`)
    .run(traceId);
  if (!res.changes) return null;
  const row = db
    .prepare(`SELECT id, warmth_count FROM world_traces WHERE id = ?`)
    .get(traceId) as { id: string; warmth_count: number } | undefined;
  return row ? { id: row.id, warmthCount: Number(row.warmth_count) } : null;
}

export function listStudySquads(
  userId: string | null,
  dbInstance?: DatabaseSync,
): StudySquadItem[] {
  const db = dbInstance || getDatabase();
  const rows = db
    .prepare(
      `SELECT s.*,
              (SELECT COUNT(*) FROM squad_members m WHERE m.squad_id = s.id) AS member_count,
              CASE WHEN ? IS NOT NULL AND EXISTS (
                SELECT 1 FROM squad_members m2 WHERE m2.squad_id = s.id AND m2.user_id = ?
              ) THEN 1 ELSE 0 END AS is_joined
       FROM study_squads s
       ORDER BY s.total_focus_sec DESC, member_count DESC, s.created_at DESC
       LIMIT 30`,
    )
    .all(userId, userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description || ''),
    spaceSlug: String(r.space_slug),
    goalHours: Number(r.goal_hours || 100),
    totalFocusSec: Number(r.total_focus_sec || 0),
    memberCount: Number(r.member_count || 0),
    joined: Number(r.is_joined || 0) === 1,
    createdAt: String(r.created_at),
  }));
}

export function createStudySquad(
  input: CreateStudySquadInput,
  userId: string,
  dbInstance?: DatabaseSync,
): StudySquadItem {
  const db = dbInstance || getDatabase();
  const id = crypto.randomUUID();
  const safeName = sanitizeUserText(input.name, 48, 'Nhóm Tập Trung');
  const safeDesc = sanitizeUserText(input.description, 180, '');
  const slug = slugifySquadName(safeName);
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT INTO study_squads (id, slug, name, description, space_slug, owner_id, goal_hours, total_focus_sec, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(id, slug, safeName, safeDesc, input.spaceSlug, userId, input.goalHours, nowIso);

  db.prepare(
    `INSERT OR IGNORE INTO squad_members (squad_id, user_id, role, contributed_sec, joined_at)
     VALUES (?, ?, 'owner', 0, ?)`,
  ).run(id, userId, nowIso);

  return {
    id,
    slug,
    name: safeName,
    description: safeDesc,
    spaceSlug: input.spaceSlug,
    goalHours: input.goalHours,
    totalFocusSec: 0,
    memberCount: 1,
    joined: true,
    createdAt: nowIso,
  };
}

export function joinStudySquad(
  slug: string,
  userId: string,
  dbInstance?: DatabaseSync,
): StudySquadItem | null {
  const db = dbInstance || getDatabase();
  const squad = db
    .prepare(`SELECT id FROM study_squads WHERE slug = ?`)
    .get(slug) as { id: string } | undefined;
  if (!squad) return null;

  db.prepare(
    `INSERT OR IGNORE INTO squad_members (squad_id, user_id, role, contributed_sec, joined_at)
     VALUES (?, ?, 'member', 0, ?)`,
  ).run(squad.id, userId, new Date().toISOString());

  const list = listStudySquads(userId, db);
  return list.find((s) => s.id === squad.id) ?? null;
}

// --- Soundscape Mixer Presets (Pillar 1.4 & 3.2) ---
export function addSoundPreset(
  userId: string,
  input: SoundPresetInput,
  dbInstance?: DatabaseSync,
): SoundscapePreset[] {
  const db = dbInstance || getDatabase();
  ensureUserProfileRow(db, userId);
  const cur = db
    .prepare(`SELECT sound_presets_json FROM user_profiles WHERE user_id = ?`)
    .get(userId) as { sound_presets_json: string };

  const existing = parseJsonArray<SoundscapePreset>(cur.sound_presets_json);
  const next: SoundscapePreset = {
    id: crypto.randomUUID(),
    label: sanitizeUserText(input.label, 40, 'Công thức âm thanh'),
    musicVol: input.musicVol,
    rainVol: input.rainVol,
    windVol: input.windVol,
    chimeVol: input.chimeVol,
    streamVol: input.streamVol,
    createdAt: new Date().toISOString(),
  };
  const updated = [next, ...existing].slice(0, MAX_SOUND_PRESETS_PER_USER);
  db.prepare(`UPDATE user_profiles SET sound_presets_json = ?, updated_at = ? WHERE user_id = ?`).run(
    JSON.stringify(updated),
    new Date().toISOString(),
    userId,
  );
  return updated;
}

export function removeSoundPreset(
  userId: string,
  presetId: string,
  dbInstance?: DatabaseSync,
): SoundscapePreset[] {
  const db = dbInstance || getDatabase();
  ensureUserProfileRow(db, userId);
  const cur = db
    .prepare(`SELECT sound_presets_json FROM user_profiles WHERE user_id = ?`)
    .get(userId) as { sound_presets_json: string };
  const updated = parseJsonArray<SoundscapePreset>(cur.sound_presets_json).filter(
    (p) => p.id !== presetId,
  );
  db.prepare(`UPDATE user_profiles SET sound_presets_json = ?, updated_at = ? WHERE user_id = ?`).run(
    JSON.stringify(updated),
    new Date().toISOString(),
    userId,
  );
  return updated;
}

// --- Spatial 3D Attention & Comfort Heatmap (Pillar 1.2) ---
export function recordSpatialPing(
  input: SpatialPingInput,
  dbInstance?: DatabaseSync,
): void {
  const db = dbInstance || getDatabase();
  const clampCoord = (v: number): number =>
    Number.isFinite(v) ? Math.max(-MAX_SPATIAL_COORD, Math.min(MAX_SPATIAL_COORD, v)) : 0;
  const px = clampCoord(input.position[0]);
  const py = clampCoord(input.position[1]);
  const pz = clampCoord(input.position[2]);
  const cellSize = 18;
  const cellX = Math.round(px / cellSize);
  const cellY = Math.round(py / cellSize);
  const cellZ = Math.round(pz / cellSize);
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT INTO spatial_hotspots (space_slug, cell_x, cell_y, cell_z, pos_x, pos_y, pos_z, dwell_sec, hits, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
     ON CONFLICT(space_slug, cell_x, cell_y, cell_z)
     DO UPDATE SET
       dwell_sec = dwell_sec + excluded.dwell_sec,
       hits = hits + 1,
       pos_x = (pos_x * hits + excluded.pos_x) / (hits + 1),
       pos_y = (pos_y * hits + excluded.pos_y) / (hits + 1),
       pos_z = (pos_z * hits + excluded.pos_z) / (hits + 1),
       updated_at = excluded.updated_at`,
  ).run(
    input.spaceSlug,
    cellX,
    cellY,
    cellZ,
    px,
    py,
    pz,
    input.dwellSec,
    nowIso,
  );

  // Enforce bounded table growth per space by pruning lowest-dwell/oldest overflow cells
  db.prepare(
    `DELETE FROM spatial_hotspots
     WHERE rowid IN (
       SELECT rowid FROM spatial_hotspots
       WHERE space_slug = ?
       ORDER BY dwell_sec DESC, updated_at DESC
       LIMIT -1 OFFSET ?
     )`,
  ).run(input.spaceSlug, MAX_HOTSPOTS_PER_SPACE);
}

export function listSpatialHotspots(
  spaceSlug: string,
  limit = 6,
  dbInstance?: DatabaseSync,
): SpatialHotspotItem[] {
  const db = dbInstance || getDatabase();
  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
  const rows = db
    .prepare(
      `SELECT space_slug, pos_x, pos_y, pos_z, dwell_sec, hits
       FROM spatial_hotspots
       WHERE space_slug = ?
       ORDER BY dwell_sec DESC, hits DESC
       LIMIT ?`,
    )
    .all(spaceSlug, safeLimit) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    spaceSlug: String(r.space_slug),
    position: [
      Math.round(Number(r.pos_x || 0) * 10) / 10,
      Math.round(Number(r.pos_y || 0) * 10) / 10,
      Math.round(Number(r.pos_z || 0) * 10) / 10,
    ],
    dwellSec: Number(r.dwell_sec || 0),
    hits: Number(r.hits || 0),
  }));
}

// --- No-Code World Remix Presets (Pillar 6.1) ---
export function createWorldRemix(
  input: CreateWorldRemixInput,
  userId: string | null,
  username: string | null,
  dbInstance?: DatabaseSync,
): WorldRemixItem {
  const db = dbInstance || getDatabase();
  const id = crypto.randomUUID();
  const safeTitle = sanitizeUserText(input.title, 56, 'Không gian phối cảnh');
  const safeAuthor = sanitizeUserText(username || 'Creator Ẩn Danh', 28, 'Creator');
  const slug = slugifySquadName(safeTitle);
  const nowIso = new Date().toISOString();
  const safeSoundLabel = input.soundPresetLabel
    ? sanitizeUserText(input.soundPresetLabel, 40, '')
    : undefined;
  const config = {
    position: input.position,
    yaw: input.yaw,
    pitch: input.pitch,
    weather: input.weather,
    timeOfDay: input.timeOfDay,
    focusMinutes: input.focusMinutes,
    soundPresetLabel: safeSoundLabel || undefined,
  };

  db.prepare(
    `INSERT INTO world_remixes (id, slug, title, author_id, author_name, space_slug, config_json, uses_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
  ).run(id, slug, safeTitle, userId, safeAuthor, input.spaceSlug, JSON.stringify(config), nowIso);

  db.prepare(
    `DELETE FROM world_remixes
     WHERE id IN (
       SELECT id FROM world_remixes
       ORDER BY uses_count DESC, created_at DESC
       LIMIT -1 OFFSET ?
     )`,
  ).run(MAX_WORLD_REMIXES);

  return {
    id,
    slug,
    title: safeTitle,
    authorName: safeAuthor,
    spaceSlug: input.spaceSlug,
    ...config,
    usesCount: 1,
    createdAt: nowIso,
  };
}

function hydrateWorldRemix(r: Record<string, unknown>): WorldRemixItem {
  let cfg: Record<string, unknown> = {};
  try {
    cfg = JSON.parse(String(r.config_json || '{}'));
  } catch {}
  const pos = Array.isArray(cfg.position) && cfg.position.length === 3
    ? ([Number(cfg.position[0]), Number(cfg.position[1]), Number(cfg.position[2])] as [number, number, number])
    : ([0, 2, 0] as [number, number, number]);
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    authorName: String(r.author_name),
    spaceSlug: String(r.space_slug),
    position: pos,
    yaw: Number(cfg.yaw || 0),
    pitch: Number(cfg.pitch || 0),
    weather: (cfg.weather as WorldRemixItem['weather']) || 'clear',
    timeOfDay: Number(cfg.timeOfDay ?? 12),
    focusMinutes: Number(cfg.focusMinutes ?? 25),
    soundPresetLabel: typeof cfg.soundPresetLabel === 'string' ? cfg.soundPresetLabel : undefined,
    usesCount: Number(r.uses_count || 0),
    createdAt: String(r.created_at),
  };
}

export function listWorldRemixes(
  spaceSlug?: string,
  limit = 20,
  dbInstance?: DatabaseSync,
): WorldRemixItem[] {
  const db = dbInstance || getDatabase();
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const rows = spaceSlug
    ? (db
        .prepare(
          `SELECT * FROM world_remixes WHERE space_slug = ? ORDER BY uses_count DESC, created_at DESC LIMIT ?`,
        )
        .all(spaceSlug, safeLimit) as Array<Record<string, unknown>>)
    : (db
        .prepare(`SELECT * FROM world_remixes ORDER BY uses_count DESC, created_at DESC LIMIT ?`)
        .all(safeLimit) as Array<Record<string, unknown>>);
  return rows.map(hydrateWorldRemix);
}

export function getWorldRemixBySlug(
  slug: string,
  dbInstance?: DatabaseSync,
): WorldRemixItem | null {
  const db = dbInstance || getDatabase();
  const row = db
    .prepare(`SELECT * FROM world_remixes WHERE slug = ?`)
    .get(slug) as Record<string, unknown> | undefined;
  if (!row) return null;
  db.prepare(`UPDATE world_remixes SET uses_count = uses_count + 1 WHERE slug = ?`).run(slug);
  return hydrateWorldRemix({ ...row, uses_count: Number(row.uses_count || 0) + 1 });
}

// --- Friend Graph (Pillar 5.3) ---
export function addFriendByUsername(
  userId: string,
  friendUsername: string,
  dbInstance?: DatabaseSync,
): FriendSummary | null {
  const db = dbInstance || getDatabase();
  const target = db
    .prepare(`SELECT id, username FROM users WHERE LOWER(username) = LOWER(?)`)
    .get(friendUsername.trim()) as { id: string; username: string } | undefined;
  if (!target || target.id === userId) return null;

  db.prepare(
    `INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)`,
  ).run(userId, target.id, new Date().toISOString());

  const list = listFriends(userId, db);
  return list.find((f) => f.username.toLowerCase() === target.username.toLowerCase()) ?? null;
}

export function listFriends(userId: string, dbInstance?: DatabaseSync): FriendSummary[] {
  const db = dbInstance || getDatabase();
  const rows = db
    .prepare(
      `SELECT u.username,
              COALESCE(p.total_focus_sec, 0) AS total_focus_sec,
              COALESCE(p.current_streak_days, 0) AS current_streak_days,
              COALESCE(p.spirit_xp, 0) AS spirit_xp,
              p.visited_spaces_json
       FROM friendships f
       JOIN users u ON u.id = f.friend_id
       LEFT JOIN user_profiles p ON p.user_id = f.friend_id
       WHERE f.user_id = ?
       ORDER BY total_focus_sec DESC, u.username ASC
       LIMIT 50`,
    )
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => {
    const rank = computeSpiritRank(Number(r.spirit_xp || 0));
    const visited = parseJsonArray<string>(r.visited_spaces_json);
    return {
      username: String(r.username),
      totalFocusSec: Number(r.total_focus_sec || 0),
      currentStreakDays: Number(r.current_streak_days || 0),
      spiritLevel: rank.level,
      spiritTitleVi: rank.titleVi,
      lastSpaceSlug: visited.length > 0 ? visited[visited.length - 1] : null,
    };
  });
}

// --- Safe-Space Moderation Report (Pillar 4.2) & Heritage Landmark Stamps (Pillar 8.1) ---
export function submitModerationReport(
  input: ModerationReportInput,
  reporterId: string | null,
  dbInstance?: DatabaseSync,
): { id: string } {
  const db = dbInstance || getDatabase();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO moderation_reports (id, reporter_id, target_username, reason, space_slug, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    reporterId,
    sanitizeUserText(input.targetUsername, 48, 'unknown'),
    sanitizeUserText(input.reason, 240, 'report'),
    input.spaceSlug ?? null,
    new Date().toISOString(),
  );
  return { id };
}

export function stampLandmark(
  userId: string,
  spaceSlug: string,
  landmarkName: string,
  dbInstance?: DatabaseSync,
): { stampedCount: number; newlyStamped: boolean } {
  const db = dbInstance || getDatabase();
  ensureUserProfileRow(db, userId);
  const safeName = sanitizeUserText(landmarkName, 80, 'Landmark');
  const res = db
    .prepare(
      `INSERT OR IGNORE INTO user_landmark_stamps (user_id, space_slug, landmark_name, stamped_at)
       VALUES (?, ?, ?, ?)`,
    )
    .run(userId, spaceSlug, safeName, new Date().toISOString());
  const newlyStamped = Number(res.changes || 0) > 0;
  if (newlyStamped) {
    db.prepare(`UPDATE user_profiles SET spirit_xp = spirit_xp + 15, updated_at = ? WHERE user_id = ?`).run(
      new Date().toISOString(),
      userId,
    );
  }
  const cntRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM user_landmark_stamps WHERE user_id = ?`)
    .get(userId) as { cnt?: number };
  return { stampedCount: Number(cntRow?.cnt || 0), newlyStamped };
}

// --- Privacy-First Trust: Full Data Export & 1-Click Purge (Pillar 4.3) ---
export function exportUserMoatData(userId: string, dbInstance?: DatabaseSync): Record<string, unknown> {
  const db = dbInstance || getDatabase();
  const profile = getUserMoatProfile(userId, null, db);
  const sessions = db
    .prepare(`SELECT * FROM focus_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 500`)
    .all(userId);
  const traces = db
    .prepare(`SELECT * FROM world_traces WHERE user_id = ? ORDER BY created_at DESC LIMIT 200`)
    .all(userId);
  const stamps = db
    .prepare(`SELECT space_slug, landmark_name, stamped_at FROM user_landmark_stamps WHERE user_id = ?`)
    .all(userId);
  const friends = listFriends(userId, db);
  return {
    exportedAt: new Date().toISOString(),
    profile,
    focusSessions: sessions,
    worldTraces: traces,
    landmarkStamps: stamps,
    friends,
  };
}

export function purgeUserMoatData(userId: string, dbInstance?: DatabaseSync): { purged: boolean } {
  const db = dbInstance || getDatabase();
  db.prepare(`DELETE FROM focus_sessions WHERE user_id = ?`).run(userId);
  db.prepare(`DELETE FROM world_traces WHERE user_id = ?`).run(userId);
  db.prepare(`DELETE FROM user_landmark_stamps WHERE user_id = ?`).run(userId);
  db.prepare(`DELETE FROM friendships WHERE user_id = ? OR friend_id = ?`).run(userId, userId);
  db.prepare(`DELETE FROM squad_members WHERE user_id = ?`).run(userId);
  db.prepare(`DELETE FROM user_profiles WHERE user_id = ?`).run(userId);
  return { purged: true };
}
