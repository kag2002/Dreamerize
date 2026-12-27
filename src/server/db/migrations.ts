import { DatabaseSync } from 'node:sqlite';
import { getDatabase } from './connection';

export function runMigrations(dbInstance?: DatabaseSync): void {
  const db = dbInstance || getDatabase();

  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('creator', 'visitor')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

    CREATE TABLE IF NOT EXISTS spaces (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      thumbnail_url TEXT,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      is_published INTEGER NOT NULL DEFAULT 1 CHECK(is_published IN (0, 1)),
      config TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_spaces_slug ON spaces(slug);
    CREATE INDEX IF NOT EXISTS idx_spaces_creator ON spaces(creator_id);
    CREATE INDEX IF NOT EXISTS idx_spaces_published ON spaces(is_published);

    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL CHECK(event_type IN ('map_view', 'map_exit', 'map_load', 'feature_use', 'perf_sample', 'client_error')),
      session_id TEXT NOT NULL,
      space_slug TEXT,
      feature_name TEXT,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      value_num REAL NOT NULL DEFAULT 0,
      meta TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events(event_type, created_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id);
    CREATE INDEX IF NOT EXISTS idx_analytics_type_space ON analytics_events(event_type, space_slug);
    CREATE INDEX IF NOT EXISTS idx_analytics_type_feature ON analytics_events(event_type, feature_name);

    -- Moat Pillar 1 & 2: Persistent User Progression, Compassionate Streaks & Personalization
    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      total_focus_sec INTEGER NOT NULL DEFAULT 0,
      completed_sessions INTEGER NOT NULL DEFAULT 0,
      current_streak_days INTEGER NOT NULL DEFAULT 0,
      longest_streak_days INTEGER NOT NULL DEFAULT 0,
      streak_freezes INTEGER NOT NULL DEFAULT 1,
      last_focus_date TEXT,
      spirit_xp INTEGER NOT NULL DEFAULT 0,
      favorite_character_id TEXT NOT NULL DEFAULT 'meo-huh',
      visited_spaces_json TEXT NOT NULL DEFAULT '[]',
      bookmarks_json TEXT NOT NULL DEFAULT '[]',
      sound_presets_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    -- Moat Pillar 1: Focus & Presence Graph + Environment-to-Flow Proprietary Dataset
    CREATE TABLE IF NOT EXISTS focus_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      session_key TEXT NOT NULL,
      space_slug TEXT NOT NULL,
      intent TEXT NOT NULL DEFAULT 'focus',
      mood TEXT NOT NULL DEFAULT 'calm',
      duration_sec INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 1 CHECK(completed IN (0, 1)),
      weather TEXT NOT NULL DEFAULT 'clear',
      time_of_day REAL NOT NULL DEFAULT 12,
      co_studiers_count INTEGER NOT NULL DEFAULT 0,
      squad_slug TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_focus_sessions_user ON focus_sessions(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_focus_sessions_space ON focus_sessions(space_slug, created_at);

    -- Moat Pillar 5: Asynchronous Co-Presence (Persistent World Traces: Lantern Wishes, Ema Tags, Heritage Notes)
    CREATE TABLE IF NOT EXISTS world_traces (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      space_slug TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('lantern_wish', 'ema_tag', 'heritage_note', 'star_echo')),
      message TEXT NOT NULL,
      pos_x REAL NOT NULL DEFAULT 0,
      pos_y REAL NOT NULL DEFAULT 0,
      pos_z REAL NOT NULL DEFAULT 0,
      warmth_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_world_traces_space ON world_traces(space_slug, created_at);

    -- Moat Pillar 5: Persistent Study Squads (Network Effect)
    CREATE TABLE IF NOT EXISTS study_squads (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      space_slug TEXT NOT NULL DEFAULT 'vietnam-heritage',
      owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      goal_hours INTEGER NOT NULL DEFAULT 100,
      total_focus_sec INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_study_squads_slug ON study_squads(slug);

    CREATE TABLE IF NOT EXISTS squad_members (
      squad_id TEXT NOT NULL REFERENCES study_squads(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('owner', 'member')),
      contributed_sec INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (squad_id, user_id)
    );

    -- Moat Pillar 1.2: Spatial 3D Attention & Comfort Heatmap
    CREATE TABLE IF NOT EXISTS spatial_hotspots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_slug TEXT NOT NULL,
      cell_x INTEGER NOT NULL,
      cell_y INTEGER NOT NULL,
      cell_z INTEGER NOT NULL,
      pos_x REAL NOT NULL,
      pos_y REAL NOT NULL,
      pos_z REAL NOT NULL,
      dwell_sec INTEGER NOT NULL DEFAULT 30,
      hits INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      UNIQUE(space_slug, cell_x, cell_y, cell_z)
    );

    CREATE INDEX IF NOT EXISTS idx_spatial_hotspots_space ON spatial_hotspots(space_slug, dwell_sec DESC);

    -- Moat Pillar 6.1: No-Code World Remix Presets (UGC)
    CREATE TABLE IF NOT EXISTS world_remixes (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      space_slug TEXT NOT NULL,
      config_json TEXT NOT NULL,
      uses_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_world_remixes_space ON world_remixes(space_slug, uses_count DESC);

    -- Moat Pillar 5.3: Friend Graph
    CREATE TABLE IF NOT EXISTS friendships (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      friend_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, friend_id)
    );

    -- Moat Pillar 4.2: Safe-Space Moderation Reports (for Trust Score)
    CREATE TABLE IF NOT EXISTS moderation_reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      target_username TEXT NOT NULL,
      reason TEXT NOT NULL,
      space_slug TEXT,
      created_at TEXT NOT NULL
    );

    -- Moat Pillar 8.1: Per-landmark Heritage Passport stamps
    CREATE TABLE IF NOT EXISTS user_landmark_stamps (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      space_slug TEXT NOT NULL,
      landmark_name TEXT NOT NULL,
      stamped_at TEXT NOT NULL,
      PRIMARY KEY (user_id, space_slug, landmark_name)
    );

    -- Integrated In-App Study Schedules (replaces manual .ics file workflow)
    CREATE TABLE IF NOT EXISTS study_schedules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      space_slug TEXT NOT NULL,
      days_of_week_json TEXT NOT NULL DEFAULT '[1,2,3,4,5]',
      time_hhmm TEXT NOT NULL,
      duration_min INTEGER NOT NULL DEFAULT 45,
      timezone_offset_min INTEGER NOT NULL DEFAULT -420,
      enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0, 1)),
      last_reminded_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_study_schedules_user ON study_schedules(user_id);

    -- In-App & Free OS/Email Notification Center
    CREATE TABLE IF NOT EXISTS user_notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK(kind IN ('schedule_reminder', 'friend_joined', 'new_map', 'system')),
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      action_url TEXT,
      is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0, 1)),
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_user_notifications_user ON user_notifications(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS notification_prefs (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      notify_schedule INTEGER NOT NULL DEFAULT 1 CHECK(notify_schedule IN (0, 1)),
      notify_friend_join INTEGER NOT NULL DEFAULT 1 CHECK(notify_friend_join IN (0, 1)),
      notify_new_map INTEGER NOT NULL DEFAULT 1 CHECK(notify_new_map IN (0, 1)),
      email_enabled INTEGER NOT NULL DEFAULT 1 CHECK(email_enabled IN (0, 1)),
      push_enabled INTEGER NOT NULL DEFAULT 1 CHECK(push_enabled IN (0, 1)),
      last_friend_email_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT UNIQUE NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Progression Event Ledger + Materialized State
    CREATE TABLE IF NOT EXISTS progression_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      space_slug TEXT,
      harmony_delta INTEGER NOT NULL DEFAULT 0,
      idempotency_key TEXT UNIQUE NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_progression_events_user ON progression_events(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_progression_events_type ON progression_events(event_type, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_progression (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      harmony_total INTEGER NOT NULL DEFAULT 0,
      season_id TEXT NOT NULL,
      season_harmony INTEGER NOT NULL DEFAULT 0,
      rank_tier TEXT NOT NULL DEFAULT 'mist',
      streak_current INTEGER NOT NULL DEFAULT 0,
      streak_best INTEGER NOT NULL DEFAULT 0,
      streak_freezes INTEGER NOT NULL DEFAULT 1,
      last_active_date TEXT,
      active_title_id TEXT,
      daily_goal_minutes INTEGER NOT NULL DEFAULT 10 CHECK(daily_goal_minutes IN (5, 10, 20)),
      preferred_locale TEXT NOT NULL DEFAULT 'vi' CHECK(preferred_locale IN ('en', 'vi')),
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_user_progression_season_harmony ON user_progression(season_id, season_harmony DESC, harmony_total DESC);

    CREATE TABLE IF NOT EXISTS user_achievements (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      achievement_id TEXT NOT NULL,
      unlocked_at TEXT NOT NULL,
      PRIMARY KEY (user_id, achievement_id)
    );

    CREATE TABLE IF NOT EXISTS user_map_mastery (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      space_slug TEXT NOT NULL,
      seconds_spent INTEGER NOT NULL DEFAULT 0,
      visits INTEGER NOT NULL DEFAULT 0,
      mastery_level INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, space_slug)
    );
  `);

  // Additive profile columns on users table for existing databases
  const userCols = new Set(
    (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!userCols.has('display_name')) {
    db.exec('ALTER TABLE users ADD COLUMN display_name TEXT;');
  }
  if (!userCols.has('bio')) {
    db.exec('ALTER TABLE users ADD COLUMN bio TEXT;');
  }
  if (!userCols.has('avatar_url')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar_url TEXT;');
  }
}
