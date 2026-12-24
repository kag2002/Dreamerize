import {
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    username: text('username').notNull().unique(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_users_username').on(t.username),
    index('idx_users_email').on(t.email),
  ],
);

export const spaces = pgTable(
  'spaces',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    thumbnailUrl: text('thumbnail_url'),
    creatorId: text('creator_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    isPublished: integer('is_published').notNull().default(1),
    config: text('config').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_spaces_slug').on(t.slug),
    index('idx_spaces_creator').on(t.creatorId),
    index('idx_spaces_published').on(t.isPublished),
  ],
);

export const analyticsEvents = pgTable(
  'analytics_events',
  {
    id: serial('id').primaryKey(),
    eventType: text('event_type').notNull(),
    sessionId: text('session_id').notNull(),
    spaceSlug: text('space_slug'),
    featureName: text('feature_name'),
    durationMs: integer('duration_ms').notNull().default(0),
    valueNum: real('value_num').notNull().default(0),
    meta: text('meta'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_analytics_created').on(t.createdAt),
    index('idx_analytics_type_created').on(t.eventType, t.createdAt),
    index('idx_analytics_session').on(t.sessionId),
    index('idx_analytics_type_space').on(t.eventType, t.spaceSlug),
    index('idx_analytics_type_feature').on(t.eventType, t.featureName),
  ],
);

export const userProfiles = pgTable('user_profiles', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  totalFocusSec: integer('total_focus_sec').notNull().default(0),
  completedSessions: integer('completed_sessions').notNull().default(0),
  currentStreakDays: integer('current_streak_days').notNull().default(0),
  longestStreakDays: integer('longest_streak_days').notNull().default(0),
  streakFreezes: integer('streak_freezes').notNull().default(1),
  lastFocusDate: text('last_focus_date'),
  spiritXp: integer('spirit_xp').notNull().default(0),
  favoriteCharacterId: text('favorite_character_id').notNull().default('meo-huh'),
  visitedSpacesJson: text('visited_spaces_json').notNull().default('[]'),
  bookmarksJson: text('bookmarks_json').notNull().default('[]'),
  soundPresetsJson: text('sound_presets_json').notNull().default('[]'),
  updatedAt: text('updated_at').notNull(),
});

export const focusSessions = pgTable(
  'focus_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    sessionKey: text('session_key').notNull(),
    spaceSlug: text('space_slug').notNull(),
    intent: text('intent').notNull().default('focus'),
    mood: text('mood').notNull().default('calm'),
    durationSec: integer('duration_sec').notNull().default(0),
    completed: integer('completed').notNull().default(1),
    weather: text('weather').notNull().default('clear'),
    timeOfDay: real('time_of_day').notNull().default(12),
    coStudiersCount: integer('co_studiers_count').notNull().default(0),
    squadSlug: text('squad_slug'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_focus_sessions_user').on(t.userId, t.createdAt),
    index('idx_focus_sessions_space').on(t.spaceSlug, t.createdAt),
  ],
);

export const worldTraces = pgTable(
  'world_traces',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    spaceSlug: text('space_slug').notNull(),
    kind: text('kind').notNull(),
    message: text('message').notNull(),
    posX: real('pos_x').notNull().default(0),
    posY: real('pos_y').notNull().default(0),
    posZ: real('pos_z').notNull().default(0),
    warmthCount: integer('warmth_count').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_world_traces_space').on(t.spaceSlug, t.createdAt)],
);

export const studySquads = pgTable(
  'study_squads',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    spaceSlug: text('space_slug').notNull().default('vietnam-heritage'),
    ownerId: text('owner_id').references(() => users.id, { onDelete: 'set null' }),
    goalHours: integer('goal_hours').notNull().default(100),
    totalFocusSec: integer('total_focus_sec').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_study_squads_slug').on(t.slug)],
);

export const squadMembers = pgTable(
  'squad_members',
  {
    squadId: text('squad_id')
      .notNull()
      .references(() => studySquads.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('member'),
    contributedSec: integer('contributed_sec').notNull().default(0),
    joinedAt: text('joined_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.squadId, t.userId] })],
);

export const spatialHotspots = pgTable(
  'spatial_hotspots',
  {
    id: serial('id').primaryKey(),
    spaceSlug: text('space_slug').notNull(),
    cellX: integer('cell_x').notNull(),
    cellY: integer('cell_y').notNull(),
    cellZ: integer('cell_z').notNull(),
    posX: real('pos_x').notNull(),
    posY: real('pos_y').notNull(),
    posZ: real('pos_z').notNull(),
    dwellSec: integer('dwell_sec').notNull().default(30),
    hits: integer('hits').notNull().default(1),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_spatial_hotspots_cell').on(t.spaceSlug, t.cellX, t.cellY, t.cellZ),
    index('idx_spatial_hotspots_space').on(t.spaceSlug, t.dwellSec),
  ],
);

export const worldRemixes = pgTable(
  'world_remixes',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    authorId: text('author_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    spaceSlug: text('space_slug').notNull(),
    configJson: text('config_json').notNull(),
    usesCount: integer('uses_count').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_world_remixes_space').on(t.spaceSlug, t.usesCount)],
);

export const friendships = pgTable(
  'friendships',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    friendId: text('friend_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.friendId] })],
);

export const moderationReports = pgTable('moderation_reports', {
  id: text('id').primaryKey(),
  reporterId: text('reporter_id').references(() => users.id, { onDelete: 'set null' }),
  targetUsername: text('target_username').notNull(),
  reason: text('reason').notNull(),
  spaceSlug: text('space_slug'),
  createdAt: text('created_at').notNull(),
});

export const userLandmarkStamps = pgTable(
  'user_landmark_stamps',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    spaceSlug: text('space_slug').notNull(),
    landmarkName: text('landmark_name').notNull(),
    stampedAt: text('stamped_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.spaceSlug, t.landmarkName] })],
);

export const studySchedules = pgTable(
  'study_schedules',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    spaceSlug: text('space_slug').notNull(),
    daysOfWeekJson: text('days_of_week_json').notNull().default('[1,2,3,4,5]'),
    timeHhmm: text('time_hhmm').notNull(),
    durationMin: integer('duration_min').notNull().default(45),
    timezoneOffsetMin: integer('timezone_offset_min').notNull().default(-420),
    enabled: integer('enabled').notNull().default(1),
    lastRemindedDate: text('last_reminded_date'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_study_schedules_user').on(t.userId)],
);

export const userNotifications = pgTable(
  'user_notifications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    actionUrl: text('action_url'),
    isRead: integer('is_read').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_user_notifications_user').on(t.userId, t.createdAt)],
);

export const notificationPrefs = pgTable('notification_prefs', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  notifySchedule: integer('notify_schedule').notNull().default(1),
  notifyFriendJoin: integer('notify_friend_join').notNull().default(1),
  notifyNewMap: integer('notify_new_map').notNull().default(1),
  emailEnabled: integer('email_enabled').notNull().default(1),
  pushEnabled: integer('push_enabled').notNull().default(1),
  lastFriendEmailAt: text('last_friend_email_at'),
  updatedAt: text('updated_at').notNull(),
});

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  createdAt: text('created_at').notNull(),
});

export const progressionEvents = pgTable(
  'progression_events',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    eventType: text('event_type').notNull(),
    spaceSlug: text('space_slug'),
    harmonyDelta: integer('harmony_delta').notNull().default(0),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    metadataJson: text('metadata_json').notNull().default('{}'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_progression_events_user').on(t.userId, t.createdAt),
    index('idx_progression_events_type').on(t.eventType, t.createdAt),
  ],
);

export const userProgression = pgTable(
  'user_progression',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    harmonyTotal: integer('harmony_total').notNull().default(0),
    seasonId: text('season_id').notNull(),
    seasonHarmony: integer('season_harmony').notNull().default(0),
    rankTier: text('rank_tier').notNull().default('mist'),
    streakCurrent: integer('streak_current').notNull().default(0),
    streakBest: integer('streak_best').notNull().default(0),
    streakFreezes: integer('streak_freezes').notNull().default(1),
    lastActiveDate: text('last_active_date'),
    activeTitleId: text('active_title_id'),
    dailyGoalMinutes: integer('daily_goal_minutes').notNull().default(10),
    preferredLocale: text('preferred_locale').notNull().default('vi'),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_user_progression_season_harmony').on(
      t.seasonId,
      t.seasonHarmony,
      t.harmonyTotal,
    ),
  ],
);

export const userAchievements = pgTable(
  'user_achievements',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    achievementId: text('achievement_id').notNull(),
    unlockedAt: text('unlocked_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.achievementId] })],
);

export const userMapMastery = pgTable(
  'user_map_mastery',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    spaceSlug: text('space_slug').notNull(),
    secondsSpent: integer('seconds_spent').notNull().default(0),
    visits: integer('visits').notNull().default(0),
    masteryLevel: integer('mastery_level').notNull().default(1),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.spaceSlug] })],
);
