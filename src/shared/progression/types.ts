export type RankTierId = 'mist' | 'celadon' | 'jade' | 'amber' | 'lapis' | 'celestial';

export type ProgressionLocale = 'en' | 'vi';

export type DailyGoalMinutes = 5 | 10 | 20;

export interface LocalizedText {
  en: string;
  vi: string;
}

export interface RankTierDef {
  id: RankTierId;
  index: number;
  minHarmony: number;
  label: LocalizedText;
  accentHex: string;
  borderGradient: string;
  glowColor: string;
  iconPath: string;
}

export type ProgressionEventType =
  | 'focus_session'
  | 'map_visit'
  | 'invite_friend'
  | 'community_vibe'
  | 'daily_checkin'
  | 'daily_quest_complete'
  | 'season_pioneer';

export type AchievementId =
  | 'heritage_explorer'
  | 'night_owl'
  | 'quiet_focus'
  | 'invite_friend'
  | 'community_vibe'
  | 'early_pioneer_s1';

export type TitleId =
  | 'wanderer'
  | 'heritage_keeper'
  | 'night_listener'
  | 'quiet_scholar'
  | 'lantern_host'
  | 'kindred_spirit'
  | 'first_season_pioneer'
  | 'celestial_steward';

export type DailyQuestId =
  | 'daily_visit_space'
  | 'daily_quiet_focus'
  | 'daily_community_vibe';

export interface AchievementDef {
  id: AchievementId;
  title: LocalizedText;
  description: LocalizedText;
  rewardTitleId?: TitleId;
  harmonyBonus: number;
  targetCount: number;
}

export type TitleUnlockCondition =
  | { type: 'default' }
  | { type: 'achievement'; achievementId: AchievementId }
  | { type: 'rank'; rankTier: RankTierId };

export interface TitleDef {
  id: TitleId;
  label: LocalizedText;
  description: LocalizedText;
  unlockCondition: TitleUnlockCondition;
}

export interface DailyQuestDef {
  id: DailyQuestId;
  title: LocalizedText;
  description: LocalizedText;
  target: number;
  harmonyReward: number;
  eventTypes: readonly ProgressionEventType[];
}

export interface DailyQuestState {
  progress: number;
  completed: boolean;
}

export interface DailyQuestProgress {
  id: DailyQuestId;
  progress: number;
  target: number;
  completed: boolean;
  harmonyReward: number;
}

export type MapMasteryLevel = 1 | 2 | 3 | 4 | 5;

export interface MapMasteryEntry {
  spaceSlug: string;
  secondsSpent: number;
  visits: number;
  masteryLevel: MapMasteryLevel;
  updatedAt: string;
}

export interface ProgressionEvent {
  eventType: ProgressionEventType;
  idempotencyKey: string;
  spaceSlug?: string;
  durationSeconds?: number;
  localHour?: number;
  questId?: DailyQuestId;
  metadata?: Record<string, string | number | boolean>;
}

export interface UserProgressionState {
  userId: string;
  harmonyTotal: number;
  seasonId: string;
  seasonHarmony: number;
  rankTier: RankTierId;
  streakCurrent: number;
  streakBest: number;
  streakFreezes: number;
  lastActiveDate: string | null;
  activeTitleId: TitleId;
  dailyGoalMinutes: DailyGoalMinutes;
  preferredLocale: ProgressionLocale;
  unlockedAchievements: AchievementId[];
  mapMastery: Record<string, MapMasteryEntry>;
  dailyQuestDate: string | null;
  dailyQuests: Record<DailyQuestId, DailyQuestState>;
  totalFocusSeconds: number;
  totalInvites: number;
  totalCommunityVibes: number;
  updatedAt: string;
}

export interface RankProgress {
  tier: RankTierId;
  tierIndex: number;
  harmonyTotal: number;
  currentMinHarmony: number;
  nextTier: RankTierId | null;
  nextTierMinHarmony: number | null;
  harmonyIntoTier: number;
  harmonyToNextTier: number;
  progressPercent: number;
  isMaxTier: boolean;
}

export interface ApplyProgressionEventResult {
  nextState: UserProgressionState;
  harmonyDelta: number;
  promoted: boolean;
  fromTier: RankTierId;
  toTier: RankTierId;
  newlyUnlockedAchievements: AchievementId[];
  streakUpdated: boolean;
  freezeConsumed: boolean;
}

export interface ProgressionSnapshot {
  state: UserProgressionState;
  rankProgress: RankProgress;
  unlockedTitleIds: TitleId[];
  dailyQuests: DailyQuestProgress[];
  mapMasteryList: MapMasteryEntry[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  harmonyTotal: number;
  seasonHarmony: number;
  rankTier: RankTierId;
  activeTitleId: TitleId;
  streakCurrent: number;
}
