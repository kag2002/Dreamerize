import {
  ACHIEVEMENT_DEFS,
  ACHIEVEMENT_MAP,
  CURRENT_SEASON_DEFAULT,
  DAILY_QUEST_DEFS,
  DAILY_QUEST_IDS,
  MAP_MASTERY_THRESHOLDS,
  RANK_TIERS,
  RANK_TIER_MAP,
  STREAK_FREEZE_MAX,
  STREAK_FREEZE_WEEKLY_MILESTONE,
  TITLE_DEFS,
} from './ranks';
import type {
  AchievementId,
  ApplyProgressionEventResult,
  DailyGoalMinutes,
  DailyQuestId,
  DailyQuestProgress,
  DailyQuestState,
  MapMasteryEntry,
  MapMasteryLevel,
  ProgressionEvent,
  ProgressionLocale,
  ProgressionSnapshot,
  RankProgress,
  RankTierId,
  TitleId,
  UserProgressionState,
} from './types';

const SEASON_ID_RE = /^\d{4}-S[1-4]$/;
const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

export function isValidSeasonId(seasonId: string): boolean {
  return SEASON_ID_RE.test(seasonId);
}

export function getCurrentSeasonId(nowIso: string): string {
  const parsed = new Date(nowIso);
  if (Number.isNaN(parsed.getTime())) {
    return CURRENT_SEASON_DEFAULT;
  }
  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth(); // 0-11
  const seasonNumber = Math.floor(month / 3) + 1;
  return `${year}-S${seasonNumber}`;
}

export function toDayKey(isoOrDayKey: string): string {
  if (DAY_KEY_RE.test(isoOrDayKey)) {
    return isoOrDayKey;
  }
  const parsed = new Date(isoOrDayKey);
  if (Number.isNaN(parsed.getTime())) {
    return '1970-01-01';
  }
  return parsed.toISOString().slice(0, 10);
}

function parseUtcDayMs(dayKey: string): number {
  const [yStr, mStr, dStr] = dayKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  return Date.UTC(y, m - 1, d);
}

export function diffDaysUtc(earlierDayKey: string, laterDayKey: string): number {
  const earlierMs = parseUtcDayMs(toDayKey(earlierDayKey));
  const laterMs = parseUtcDayMs(toDayKey(laterDayKey));
  return Math.round((laterMs - earlierMs) / MS_PER_DAY);
}

export function computeRankTier(harmonyPoints: number): RankTierId {
  const safeHarmony = Number.isFinite(harmonyPoints) ? Math.max(0, harmonyPoints) : 0;
  let result: RankTierId = 'mist';
  for (const tier of RANK_TIERS) {
    if (safeHarmony >= tier.minHarmony) {
      result = tier.id;
    }
  }
  return result;
}

export function getRankProgress(harmonyPoints: number): RankProgress {
  const safeHarmony = Number.isFinite(harmonyPoints) ? Math.max(0, Math.floor(harmonyPoints)) : 0;
  const tierId = computeRankTier(safeHarmony);
  const tierDef = RANK_TIER_MAP[tierId];
  const nextDef = RANK_TIERS[tierDef.index + 1] ?? null;

  if (!nextDef) {
    return {
      tier: tierDef.id,
      tierIndex: tierDef.index,
      harmonyTotal: safeHarmony,
      currentMinHarmony: tierDef.minHarmony,
      nextTier: null,
      nextTierMinHarmony: null,
      harmonyIntoTier: safeHarmony - tierDef.minHarmony,
      harmonyToNextTier: 0,
      progressPercent: 100,
      isMaxTier: true,
    };
  }

  const span = nextDef.minHarmony - tierDef.minHarmony;
  const intoTier = Math.max(0, safeHarmony - tierDef.minHarmony);
  const remaining = Math.max(0, nextDef.minHarmony - safeHarmony);
  const percent = span > 0 ? Math.min(100, Math.round((intoTier / span) * 1000) / 10) : 100;

  return {
    tier: tierDef.id,
    tierIndex: tierDef.index,
    harmonyTotal: safeHarmony,
    currentMinHarmony: tierDef.minHarmony,
    nextTier: nextDef.id,
    nextTierMinHarmony: nextDef.minHarmony,
    harmonyIntoTier: intoTier,
    harmonyToNextTier: remaining,
    progressPercent: percent,
    isMaxTier: false,
  };
}

export function computeMapMasteryLevel(secondsSpent: number, visits: number): MapMasteryLevel {
  const safeSeconds = Math.max(0, secondsSpent);
  const safeVisits = Math.max(0, visits);
  let level: MapMasteryLevel = 1;
  for (const threshold of MAP_MASTERY_THRESHOLDS) {
    if (safeSeconds >= threshold.minSeconds || safeVisits >= threshold.minVisits) {
      level = threshold.level;
    }
  }
  return level;
}

export function createEmptyDailyQuests(): Record<DailyQuestId, DailyQuestState> {
  return {
    daily_visit_space: { progress: 0, completed: false },
    daily_quiet_focus: { progress: 0, completed: false },
    daily_community_vibe: { progress: 0, completed: false },
  };
}

export function createInitialProgressionState(
  userId: string,
  nowIso: string,
  options?: {
    dailyGoalMinutes?: DailyGoalMinutes;
    preferredLocale?: ProgressionLocale;
  }
): UserProgressionState {
  const seasonId = getCurrentSeasonId(nowIso);
  return {
    userId,
    harmonyTotal: 0,
    seasonId,
    seasonHarmony: 0,
    rankTier: 'mist',
    streakCurrent: 0,
    streakBest: 0,
    streakFreezes: 0,
    lastActiveDate: null,
    activeTitleId: 'wanderer',
    dailyGoalMinutes: options?.dailyGoalMinutes ?? 10,
    preferredLocale: options?.preferredLocale ?? 'vi',
    unlockedAchievements: [],
    mapMastery: {},
    dailyQuestDate: toDayKey(nowIso),
    dailyQuests: createEmptyDailyQuests(),
    totalFocusSeconds: 0,
    totalInvites: 0,
    totalCommunityVibes: 0,
    updatedAt: nowIso,
  };
}

export function getUnlockedTitleIds(
  state: Pick<UserProgressionState, 'unlockedAchievements' | 'rankTier'>
): TitleId[] {
  const achievementSet = new Set(state.unlockedAchievements);
  const currentRankIndex = RANK_TIER_MAP[state.rankTier].index;
  const unlocked: TitleId[] = [];

  for (const def of TITLE_DEFS) {
    if (def.unlockCondition.type === 'default') {
      unlocked.push(def.id);
    } else if (
      def.unlockCondition.type === 'achievement' &&
      achievementSet.has(def.unlockCondition.achievementId)
    ) {
      unlocked.push(def.id);
    } else if (
      def.unlockCondition.type === 'rank' &&
      currentRankIndex >= RANK_TIER_MAP[def.unlockCondition.rankTier].index
    ) {
      unlocked.push(def.id);
    }
  }
  return unlocked;
}

export function isTitleUnlocked(
  state: Pick<UserProgressionState, 'unlockedAchievements' | 'rankTier'>,
  titleId: TitleId
): boolean {
  return getUnlockedTitleIds(state).includes(titleId);
}

export function computeEventHarmonyDelta(event: ProgressionEvent): number {
  switch (event.eventType) {
    case 'focus_session': {
      const durationSec = Math.max(0, Math.min(event.durationSeconds ?? 0, 12 * 3600));
      if (durationSec === 0) return 15;
      const blocks = Math.floor(durationSec / 300);
      return Math.min(180, 15 + blocks * 12);
    }
    case 'map_visit':
      return 15;
    case 'invite_friend':
      return 50;
    case 'community_vibe':
      return 20;
    case 'daily_checkin':
      return 20;
    case 'daily_quest_complete': {
      const match = DAILY_QUEST_DEFS.find((q) => q.id === event.questId);
      return match ? match.harmonyReward : 0;
    }
    case 'season_pioneer':
      return 40;
  }
}

function getEffectiveHour(event: ProgressionEvent, nowIso: string): number {
  if (
    typeof event.localHour === 'number' &&
    Number.isFinite(event.localHour) &&
    event.localHour >= 0 &&
    event.localHour <= 23
  ) {
    return Math.floor(event.localHour);
  }
  const parsed = new Date(nowIso);
  if (Number.isNaN(parsed.getTime())) {
    return 12;
  }
  return parsed.getUTCHours();
}

function cloneMapMastery(
  source: Record<string, MapMasteryEntry>
): Record<string, MapMasteryEntry> {
  const copy: Record<string, MapMasteryEntry> = {};
  for (const [slug, entry] of Object.entries(source)) {
    copy[slug] = { ...entry };
  }
  return copy;
}

function cloneDailyQuests(
  source: Record<DailyQuestId, DailyQuestState>
): Record<DailyQuestId, DailyQuestState> {
  const copy = createEmptyDailyQuests();
  for (const id of DAILY_QUEST_IDS) {
    const existing = source[id];
    if (existing) {
      copy[id] = { progress: existing.progress, completed: existing.completed };
    }
  }
  return copy;
}

export function buildProgressionSnapshot(
  state: UserProgressionState,
  nowIso?: string
): ProgressionSnapshot {
  const todayKey = nowIso ? toDayKey(nowIso) : state.dailyQuestDate;
  const questSource =
    todayKey && state.dailyQuestDate === todayKey
      ? state.dailyQuests
      : createEmptyDailyQuests();

  const dailyQuests: DailyQuestProgress[] = DAILY_QUEST_DEFS.map((def) => {
    const q = questSource[def.id] ?? { progress: 0, completed: false };
    return {
      id: def.id,
      progress: Math.min(def.target, q.progress),
      target: def.target,
      completed: q.completed,
      harmonyReward: def.harmonyReward,
    };
  });

  const mapMasteryList = Object.values(state.mapMastery).sort((a, b) => {
    if (b.masteryLevel !== a.masteryLevel) return b.masteryLevel - a.masteryLevel;
    return b.secondsSpent - a.secondsSpent;
  });

  return {
    state,
    rankProgress: getRankProgress(state.harmonyTotal),
    unlockedTitleIds: getUnlockedTitleIds(state),
    dailyQuests,
    mapMasteryList,
  };
}

export function applyProgressionEvent(
  state: UserProgressionState,
  event: ProgressionEvent,
  nowIso: string
): ApplyProgressionEventResult {
  const todayKey = toDayKey(nowIso);
  const currentSeasonId = getCurrentSeasonId(nowIso);
  const fromTier = state.rankTier;

  const seasonRolled = currentSeasonId !== state.seasonId;
  let seasonHarmony = seasonRolled ? 0 : state.seasonHarmony;

  let streakCurrent = state.streakCurrent;
  let streakBest = state.streakBest;
  let streakFreezes = Math.min(STREAK_FREEZE_MAX, Math.max(0, state.streakFreezes));
  let lastActiveDate = state.lastActiveDate;
  let streakUpdated = false;
  let freezeConsumed = false;

  if (lastActiveDate === null) {
    streakCurrent = 1;
    streakBest = Math.max(streakBest, streakCurrent);
    lastActiveDate = todayKey;
    streakUpdated = true;
  } else {
    const dayDiff = diffDaysUtc(lastActiveDate, todayKey);
    if (dayDiff === 1) {
      streakCurrent += 1;
      streakBest = Math.max(streakBest, streakCurrent);
      lastActiveDate = todayKey;
      streakUpdated = true;
      if (streakCurrent % STREAK_FREEZE_WEEKLY_MILESTONE === 0) {
        streakFreezes = Math.min(STREAK_FREEZE_MAX, streakFreezes + 1);
      }
    } else if (dayDiff === 2 && streakFreezes > 0) {
      streakFreezes -= 1;
      freezeConsumed = true;
      streakCurrent += 1;
      streakBest = Math.max(streakBest, streakCurrent);
      lastActiveDate = todayKey;
      streakUpdated = true;
      if (streakCurrent % STREAK_FREEZE_WEEKLY_MILESTONE === 0) {
        streakFreezes = Math.min(STREAK_FREEZE_MAX, streakFreezes + 1);
      }
    } else if (dayDiff >= 2) {
      streakCurrent = 1;
      streakBest = Math.max(streakBest, streakCurrent);
      lastActiveDate = todayKey;
      streakUpdated = true;
    }
  }

  const mapMastery = cloneMapMastery(state.mapMastery);
  const safeDuration = Math.max(0, Math.min(event.durationSeconds ?? 0, 12 * 3600));
  if (event.spaceSlug) {
    const existing = mapMastery[event.spaceSlug] ?? {
      spaceSlug: event.spaceSlug,
      secondsSpent: 0,
      visits: 0,
      masteryLevel: 1 as MapMasteryLevel,
      updatedAt: nowIso,
    };
    const nextVisits =
      event.eventType === 'map_visit' || existing.visits === 0
        ? existing.visits + 1
        : existing.visits;
    const nextSeconds =
      event.eventType === 'focus_session'
        ? existing.secondsSpent + safeDuration
        : existing.secondsSpent;
    mapMastery[event.spaceSlug] = {
      spaceSlug: event.spaceSlug,
      secondsSpent: nextSeconds,
      visits: nextVisits,
      masteryLevel: computeMapMasteryLevel(nextSeconds, nextVisits),
      updatedAt: nowIso,
    };
  }

  const totalFocusSeconds =
    event.eventType === 'focus_session'
      ? state.totalFocusSeconds + safeDuration
      : state.totalFocusSeconds;
  const totalInvites =
    event.eventType === 'invite_friend' ? state.totalInvites + 1 : state.totalInvites;
  const totalCommunityVibes =
    event.eventType === 'community_vibe'
      ? state.totalCommunityVibes + 1
      : state.totalCommunityVibes;

  const isStaleQuestDate = state.dailyQuestDate !== todayKey;
  const dailyQuests = isStaleQuestDate
    ? createEmptyDailyQuests()
    : cloneDailyQuests(state.dailyQuests);
  let questBonusHarmony = 0;

  for (const def of DAILY_QUEST_DEFS) {
    const matchesEvent =
      def.eventTypes.includes(event.eventType) ||
      (event.eventType === 'daily_quest_complete' && event.questId === def.id);
    if (!matchesEvent) continue;

    const current = dailyQuests[def.id];
    if (current.completed) continue;

    const increment =
      event.eventType === 'focus_session' && def.id === 'daily_quiet_focus'
        ? Math.max(1, safeDuration)
        : event.eventType === 'daily_quest_complete'
          ? def.target
          : 1;

    const nextProgress = Math.min(def.target, current.progress + increment);
    const nowCompleted = nextProgress >= def.target;
    dailyQuests[def.id] = { progress: nextProgress, completed: nowCompleted };
    if (nowCompleted && event.eventType !== 'daily_quest_complete') {
      questBonusHarmony += def.harmonyReward;
    }
  }

  const unlockedSet = new Set<AchievementId>(state.unlockedAchievements);
  const newlyUnlockedAchievements: AchievementId[] = [];
  let achievementBonusHarmony = 0;

  const effectiveHour = getEffectiveHour(event, nowIso);
  const isNightHour = effectiveHour >= 22 || effectiveHour <= 4;
  const visitedSpacesCount = Object.keys(mapMastery).length;

  const unlockIfEligible = (id: AchievementId, eligible: boolean): void => {
    if (!eligible || unlockedSet.has(id)) return;
    unlockedSet.add(id);
    newlyUnlockedAchievements.push(id);
    achievementBonusHarmony += ACHIEVEMENT_MAP[id].harmonyBonus;
  };

  for (const def of ACHIEVEMENT_DEFS) {
    switch (def.id) {
      case 'heritage_explorer':
        unlockIfEligible(def.id, visitedSpacesCount >= def.targetCount);
        break;
      case 'night_owl':
        unlockIfEligible(def.id, isNightHour);
        break;
      case 'quiet_focus':
        unlockIfEligible(def.id, totalFocusSeconds >= def.targetCount);
        break;
      case 'invite_friend':
        unlockIfEligible(def.id, totalInvites >= def.targetCount);
        break;
      case 'community_vibe':
        unlockIfEligible(def.id, totalCommunityVibes >= def.targetCount);
        break;
      case 'early_pioneer_s1':
        unlockIfEligible(
          def.id,
          event.eventType === 'season_pioneer' || currentSeasonId.endsWith('-S1')
        );
        break;
    }
  }

  const baseHarmony = computeEventHarmonyDelta(event);
  const harmonyDelta = Math.max(0, baseHarmony + questBonusHarmony + achievementBonusHarmony);
  const harmonyTotal = Math.max(state.harmonyTotal, state.harmonyTotal + harmonyDelta);
  seasonHarmony = Math.max(0, seasonHarmony + harmonyDelta);

  const computedTier = computeRankTier(harmonyTotal);
  const toTier =
    RANK_TIER_MAP[computedTier].index >= RANK_TIER_MAP[fromTier].index
      ? computedTier
      : fromTier;
  const promoted = RANK_TIER_MAP[toTier].index > RANK_TIER_MAP[fromTier].index;

  const nextState: UserProgressionState = {
    ...state,
    harmonyTotal,
    seasonId: currentSeasonId,
    seasonHarmony,
    rankTier: toTier,
    streakCurrent,
    streakBest,
    streakFreezes,
    lastActiveDate,
    unlockedAchievements: Array.from(unlockedSet),
    mapMastery,
    dailyQuestDate: todayKey,
    dailyQuests,
    totalFocusSeconds,
    totalInvites,
    totalCommunityVibes,
    updatedAt: nowIso,
  };

  return {
    nextState,
    harmonyDelta,
    promoted,
    fromTier,
    toTier,
    newlyUnlockedAchievements,
    streakUpdated,
    freezeConsumed,
  };
}
