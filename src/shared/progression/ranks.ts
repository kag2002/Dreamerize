import type {
  AchievementDef,
  AchievementId,
  DailyQuestDef,
  DailyQuestId,
  RankTierDef,
  RankTierId,
  TitleDef,
  TitleId,
} from './types';

export const STREAK_FREEZE_MAX = 2;
export const STREAK_FREEZE_WEEKLY_MILESTONE = 7;
export const CURRENT_SEASON_DEFAULT = '2026-S1';

export const RANK_TIER_IDS: readonly RankTierId[] = [
  'mist',
  'celadon',
  'jade',
  'amber',
  'lapis',
  'celestial',
] as const;

export const RANK_TIERS: readonly RankTierDef[] = [
  {
    id: 'mist',
    index: 0,
    minHarmony: 0,
    label: {
      vi: 'Sương Sớm',
      en: 'Morning Mist',
    },
    accentHex: '#9BA8B4',
    borderGradient: 'linear-gradient(135deg, #CBD5DF 0%, #7C8A98 100%)',
    glowColor: 'rgba(155, 168, 180, 0.22)',
    iconPath: '/assets/ranks/mist-pixel.png',
  },
  {
    id: 'celadon',
    index: 1,
    minHarmony: 150,
    label: {
      vi: 'Gốm Sứ',
      en: 'Celadon Ceramic',
    },
    accentHex: '#7FA89B',
    borderGradient: 'linear-gradient(135deg, #A9C9BE 0%, #5D8276 100%)',
    glowColor: 'rgba(127, 168, 155, 0.25)',
    iconPath: '/assets/ranks/celadon-pixel.png',
  },
  {
    id: 'jade',
    index: 2,
    minHarmony: 450,
    label: {
      vi: 'Ngọc Lục',
      en: 'Emerald Jade',
    },
    accentHex: '#3E8E72',
    borderGradient: 'linear-gradient(135deg, #6BC2A1 0%, #26644E 100%)',
    glowColor: 'rgba(62, 142, 114, 0.28)',
    iconPath: '/assets/ranks/jade-pixel.png',
  },
  {
    id: 'amber',
    index: 3,
    minHarmony: 1000,
    label: {
      vi: 'Hổ Phách',
      en: 'Amber Gold',
    },
    accentHex: '#C9933B',
    borderGradient: 'linear-gradient(135deg, #E5BC6E 0%, #8E5F1F 100%)',
    glowColor: 'rgba(201, 147, 59, 0.30)',
    iconPath: '/assets/ranks/amber-pixel.png',
  },
  {
    id: 'lapis',
    index: 4,
    minHarmony: 2000,
    label: {
      vi: 'Lưu Ly',
      en: 'Lapis Sapphire',
    },
    accentHex: '#3C6BA8',
    borderGradient: 'linear-gradient(135deg, #74A2D8 0%, #224270 100%)',
    glowColor: 'rgba(60, 107, 168, 0.32)',
    iconPath: '/assets/ranks/lapis-pixel.png',
  },
  {
    id: 'celestial',
    index: 5,
    minHarmony: 3600,
    label: {
      vi: 'Tinh Tú',
      en: 'Celestial Starlight',
    },
    accentHex: '#E0C786',
    borderGradient: 'linear-gradient(135deg, #F3E5BE 0%, #B89347 52%, #7D622E 100%)',
    glowColor: 'rgba(224, 199, 134, 0.38)',
    iconPath: '/assets/ranks/celestial-pixel.png',
  },
] as const;

export const RANK_TIER_MAP: Readonly<Record<RankTierId, RankTierDef>> = {
  mist: RANK_TIERS[0],
  celadon: RANK_TIERS[1],
  jade: RANK_TIERS[2],
  amber: RANK_TIERS[3],
  lapis: RANK_TIERS[4],
  celestial: RANK_TIERS[5],
};

export const ACHIEVEMENT_IDS: readonly AchievementId[] = [
  'heritage_explorer',
  'night_owl',
  'quiet_focus',
  'invite_friend',
  'community_vibe',
  'early_pioneer_s1',
] as const;

export const ACHIEVEMENT_DEFS: readonly AchievementDef[] = [
  {
    id: 'heritage_explorer',
    title: {
      vi: 'Người Khám Phá Di Sản',
      en: 'Heritage Explorer',
    },
    description: {
      vi: 'Ghé thăm 3 không gian khác nhau trong Dreamerize.',
      en: 'Visit 3 different spaces across Dreamerize.',
    },
    rewardTitleId: 'heritage_keeper',
    harmonyBonus: 60,
    targetCount: 3,
  },
  {
    id: 'night_owl',
    title: {
      vi: 'Người Thức Cùng Đêm',
      en: 'Night Owl',
    },
    description: {
      vi: 'Hoàn thành một hoạt động trong khung giờ 22:00 - 04:59.',
      en: 'Complete an activity between 22:00 and 04:59.',
    },
    rewardTitleId: 'night_listener',
    harmonyBonus: 40,
    targetCount: 1,
  },
  {
    id: 'quiet_focus',
    title: {
      vi: 'Tĩnh Tâm Tập Trung',
      en: 'Quiet Focus',
    },
    description: {
      vi: 'Tích lũy ít nhất 5 phút tập trung yên tĩnh.',
      en: 'Accumulate at least 5 minutes of quiet focus.',
    },
    rewardTitleId: 'quiet_scholar',
    harmonyBonus: 50,
    targetCount: 300,
  },
  {
    id: 'invite_friend',
    title: {
      vi: 'Gửi Lời Mời Phòng',
      en: 'Room Host',
    },
    description: {
      vi: 'Mời một người bạn vào phòng chung qua liên kết ?room=.',
      en: 'Invite a friend to a shared room via a ?room= link.',
    },
    rewardTitleId: 'lantern_host',
    harmonyBonus: 70,
    targetCount: 1,
  },
  {
    id: 'community_vibe',
    title: {
      vi: 'Hội Ngộ Cộng Đồng',
      en: 'Community Vibe',
    },
    description: {
      vi: 'Chia sẻ 3 khoảnh khắc hoặc tương tác tích cực trong phòng chung.',
      en: 'Share 3 calm interactions inside community rooms.',
    },
    rewardTitleId: 'kindred_spirit',
    harmonyBonus: 55,
    targetCount: 3,
  },
  {
    id: 'early_pioneer_s1',
    title: {
      vi: 'Tiên Phong Mùa 1',
      en: 'Season 1 Pioneer',
    },
    description: {
      vi: 'Đồng hành cùng Dreamerize trong Mùa 1 đầu tiên.',
      en: 'Join Dreamerize during its inaugural Season 1.',
    },
    rewardTitleId: 'first_season_pioneer',
    harmonyBonus: 80,
    targetCount: 1,
  },
] as const;

export const ACHIEVEMENT_MAP: Readonly<Record<AchievementId, AchievementDef>> = {
  heritage_explorer: ACHIEVEMENT_DEFS[0],
  night_owl: ACHIEVEMENT_DEFS[1],
  quiet_focus: ACHIEVEMENT_DEFS[2],
  invite_friend: ACHIEVEMENT_DEFS[3],
  community_vibe: ACHIEVEMENT_DEFS[4],
  early_pioneer_s1: ACHIEVEMENT_DEFS[5],
};

export const TITLE_IDS: readonly TitleId[] = [
  'wanderer',
  'heritage_keeper',
  'night_listener',
  'quiet_scholar',
  'lantern_host',
  'kindred_spirit',
  'first_season_pioneer',
  'celestial_steward',
] as const;

export const TITLE_DEFS: readonly TitleDef[] = [
  {
    id: 'wanderer',
    label: {
      vi: 'Lữ Khách',
      en: 'Wanderer',
    },
    description: {
      vi: 'Danh hiệu khởi đầu cho mọi hành trình.',
      en: 'Starting title granted to every visitor.',
    },
    unlockCondition: { type: 'default' },
  },
  {
    id: 'heritage_keeper',
    label: {
      vi: 'Người Giữ Di Sản',
      en: 'Heritage Keeper',
    },
    description: {
      vi: 'Mở khóa qua thành tựu Người Khám Phá Di Sản.',
      en: 'Unlocked by earning Heritage Explorer.',
    },
    unlockCondition: { type: 'achievement', achievementId: 'heritage_explorer' },
  },
  {
    id: 'night_listener',
    label: {
      vi: 'Tri Âm Đêm Khuya',
      en: 'Night Listener',
    },
    description: {
      vi: 'Mở khóa qua thành tựu Người Thức Cùng Đêm.',
      en: 'Unlocked by earning Night Owl.',
    },
    unlockCondition: { type: 'achievement', achievementId: 'night_owl' },
  },
  {
    id: 'quiet_scholar',
    label: {
      vi: 'Học Giả Tĩnh Lặng',
      en: 'Quiet Scholar',
    },
    description: {
      vi: 'Mở khóa qua thành tựu Tĩnh Tâm Tập Trung.',
      en: 'Unlocked by earning Quiet Focus.',
    },
    unlockCondition: { type: 'achievement', achievementId: 'quiet_focus' },
  },
  {
    id: 'lantern_host',
    label: {
      vi: 'Chủ Phòng Đèn Lồng',
      en: 'Lantern Host',
    },
    description: {
      vi: 'Mở khóa qua thành tựu Gửi Lời Mời Phòng.',
      en: 'Unlocked by earning Room Host.',
    },
    unlockCondition: { type: 'achievement', achievementId: 'invite_friend' },
  },
  {
    id: 'kindred_spirit',
    label: {
      vi: 'Đồng Điệu',
      en: 'Kindred Spirit',
    },
    description: {
      vi: 'Mở khóa qua thành tựu Hội Ngộ Cộng Đồng.',
      en: 'Unlocked by earning Community Vibe.',
    },
    unlockCondition: { type: 'achievement', achievementId: 'community_vibe' },
  },
  {
    id: 'first_season_pioneer',
    label: {
      vi: 'Tiên Phong S1',
      en: 'S1 Pioneer',
    },
    description: {
      vi: 'Mở khóa qua thành tựu Tiên Phong Mùa 1.',
      en: 'Unlocked by earning Season 1 Pioneer.',
    },
    unlockCondition: { type: 'achievement', achievementId: 'early_pioneer_s1' },
  },
  {
    id: 'celestial_steward',
    label: {
      vi: 'Người Canh Tinh Tú',
      en: 'Celestial Steward',
    },
    description: {
      vi: 'Mở khóa khi đạt bậc Tinh Tú.',
      en: 'Unlocked upon reaching Celestial Starlight.',
    },
    unlockCondition: { type: 'rank', rankTier: 'celestial' },
  },
] as const;

export const TITLE_MAP: Readonly<Record<TitleId, TitleDef>> = {
  wanderer: TITLE_DEFS[0],
  heritage_keeper: TITLE_DEFS[1],
  night_listener: TITLE_DEFS[2],
  quiet_scholar: TITLE_DEFS[3],
  lantern_host: TITLE_DEFS[4],
  kindred_spirit: TITLE_DEFS[5],
  first_season_pioneer: TITLE_DEFS[6],
  celestial_steward: TITLE_DEFS[7],
};

export const DAILY_QUEST_IDS: readonly DailyQuestId[] = [
  'daily_visit_space',
  'daily_quiet_focus',
  'daily_community_vibe',
] as const;

export const DAILY_QUEST_DEFS: readonly DailyQuestDef[] = [
  {
    id: 'daily_visit_space',
    title: {
      vi: 'Ghé thăm một không gian',
      en: 'Visit a space',
    },
    description: {
      vi: 'Bước vào bất kỳ bản đồ nào hôm nay.',
      en: 'Step into any world map today.',
    },
    target: 1,
    harmonyReward: 25,
    eventTypes: ['map_visit'],
  },
  {
    id: 'daily_quiet_focus',
    title: {
      vi: 'Tập trung 5 phút',
      en: 'Focus for 5 minutes',
    },
    description: {
      vi: 'Hoàn thành ít nhất 300 giây tập trung yên tĩnh.',
      en: 'Complete at least 300 seconds of quiet focus.',
    },
    target: 300,
    harmonyReward: 35,
    eventTypes: ['focus_session'],
  },
  {
    id: 'daily_community_vibe',
    title: {
      vi: 'Kết nối phòng chung',
      en: 'Share a room moment',
    },
    description: {
      vi: 'Tham gia một tương tác cộng đồng hoặc mời bạn.',
      en: 'Share a community vibe or invite a friend.',
    },
    target: 1,
    harmonyReward: 30,
    eventTypes: ['community_vibe', 'invite_friend'],
  },
] as const;

export const DAILY_QUEST_MAP: Readonly<Record<DailyQuestId, DailyQuestDef>> = {
  daily_visit_space: DAILY_QUEST_DEFS[0],
  daily_quiet_focus: DAILY_QUEST_DEFS[1],
  daily_community_vibe: DAILY_QUEST_DEFS[2],
};

export const MAP_MASTERY_THRESHOLDS: readonly {
  level: 1 | 2 | 3 | 4 | 5;
  minSeconds: number;
  minVisits: number;
}[] = [
  { level: 1, minSeconds: 0, minVisits: 0 },
  { level: 2, minSeconds: 300, minVisits: 2 },
  { level: 3, minSeconds: 1200, minVisits: 4 },
  { level: 4, minSeconds: 3600, minVisits: 8 },
  { level: 5, minSeconds: 7200, minVisits: 15 },
] as const;
