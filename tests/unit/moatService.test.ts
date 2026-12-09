import { describe, expect, it, beforeEach } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { runMigrations } from '../../src/server/db/migrations';
import {
  addFriendByUsername,
  addSanctuaryBookmark,
  addSoundPreset,
  computeSpiritRank,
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
} from '../../src/server/services/moatService';
import {
  broadcastNewMapAnnouncement,
  createStudySchedule,
  deleteStudySchedule,
  getNotificationPrefs,
  listStudySchedules,
  listUserNotifications,
  markAllNotificationsRead,
  notifyFriendsOfStudyJoin,
  processDueStudySchedules,
  updateNotificationPrefs,
} from '../../src/server/services/notificationService';

function createTestDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  runMigrations(db);
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, username, email, password_hash, role, created_at, updated_at)
     VALUES ('u1', 'dreamer_one', 'one@example.com', 'hash', 'visitor', ?, ?),
            ('u2', 'dreamer_two', 'two@example.com', 'hash', 'visitor', ?, ?)`,
  ).run(now, now, now, now);
  return db;
}

describe('Moat Roadmap Services (Focus Graph, Streaks, Traces, Squads, Personalization)', () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = createTestDb();
  });

  it('tracks focus sessions, awards Spirit XP, and protects streaks with automatic Streak Freeze', () => {
    // Day 1: 25-minute completed session with 2 co-studiers
    const day1 = recordFocusSession(
      {
        spaceSlug: 'lantern-night',
        intent: 'study',
        mood: 'calm',
        durationSec: 1500,
        completed: true,
        weather: 'rain',
        timeOfDay: 22,
        coStudiersCount: 2,
      },
      'u1',
      new Date('2026-12-01T14:00:00Z'),
      db,
    );
    expect(day1.earnedXp).toBeGreaterThan(100);
    expect(day1.streakFreezeUsed).toBe(false);
    expect(day1.profile.currentStreakDays).toBe(1);
    expect(day1.profile.streakFreezes).toBe(1);
    expect(day1.profile.totalFocusSec).toBe(1500);

    // Day 3 (skipped Day 2): compassionate Streak Freeze auto-consumes to preserve streak!
    const day3 = recordFocusSession(
      {
        spaceSlug: 'vietnam-heritage',
        intent: 'code',
        mood: 'inspired',
        durationSec: 2700,
        completed: true,
        weather: 'clear',
        timeOfDay: 17.5,
        coStudiersCount: 0,
      },
      'u1',
      new Date('2026-12-03T14:00:00Z'),
      db,
    );
    expect(day3.streakFreezeUsed).toBe(true);
    expect(day3.profile.currentStreakDays).toBe(2);
    expect(day3.profile.longestStreakDays).toBe(2);
    expect(day3.profile.streakFreezes).toBe(0);
    expect(day3.profile.visitedSpaces).toEqual(expect.arrayContaining(['lantern-night', 'vietnam-heritage']));

    // Spirit rank scales cleanly with XP
    expect(computeSpiritRank(0).level).toBe(1);
    expect(computeSpiritRank(500).level).toBeGreaterThanOrEqual(4);
    expect(computeSpiritRank(5000).auraTier).toBe('celestial');
  });

  it('records Heritage Passport visits, Sanctuary Corner bookmarks, and Public Verified Focus Profile', () => {
    recordSpaceVisit('u1', 'vietnam-heritage', db);
    recordSpaceVisit('u1', 'infinity-castle', db);
    const prof = getUserMoatProfile('u1', 'dreamer_one', db);
    expect(prof.visitedSpaces).toHaveLength(2);
    expect(prof.heritagePassportPct).toBe(20);

    const added = addSanctuaryBookmark(
      'u1',
      {
        label: 'Cầu Vàng Hoàng Hôn',
        spaceSlug: 'vietnam-heritage',
        position: [12, 40, -80],
        yaw: 1.2,
        pitch: -0.1,
        weather: 'mist',
        timeOfDay: 17.5,
      },
      db,
    );
    expect(added).toHaveLength(1);
    expect(added[0].label).toBe('Cầu Vàng Hoàng Hôn');

    const afterRemove = removeSanctuaryBookmark('u1', added[0].id, db);
    expect(afterRemove).toHaveLength(0);

    recordFocusSession(
      {
        spaceSlug: 'vietnam-heritage',
        intent: 'study',
        mood: 'calm',
        durationSec: 1800,
        completed: true,
        weather: 'clear',
        timeOfDay: 13,
        coStudiersCount: 1,
      },
      'u1',
      new Date(),
      db,
    );

    const pub = getPublicFocusProfile('dreamer_one', db);
    expect(pub).not.toBeNull();
    expect(pub!.username).toBe('dreamer_one');
    expect(pub!.totalFocusSec).toBe(1800);
    expect(pub!.dailyHeatmap.length).toBeGreaterThanOrEqual(1);
  });

  it('persists World Traces (Asynchronous Co-Presence) with thematic kinds and Warmth counter', () => {
    const trace = createWorldTrace(
      {
        spaceSlug: 'lantern-night',
        message: 'Chúc mọi người thi đỗ nguyện vọng 1!',
        position: [5, 3, -12],
      },
      'u1',
      'dreamer_one',
      db,
    );
    expect(trace.kind).toBe('lantern_wish');
    expect(trace.warmthCount).toBe(0);

    const warmed = sendTraceWarmth(trace.id, db);
    expect(warmed?.warmthCount).toBe(1);

    const list = listWorldTraces('lantern-night', 20, db);
    expect(list).toHaveLength(1);
    expect(list[0].warmthCount).toBe(1);
  });

  it('supports Persistent Study Squads and auto-credits member focus sessions + Environment-to-Flow insights', () => {
    const squad = createStudySquad(
      {
        name: 'CLB IELTS 8.0',
        description: 'Học 20h mỗi tối tại Vườn Chuông Gió',
        spaceSlug: 'wind-chime-sanctuary',
        goalHours: 100,
      },
      'u1',
      db,
    );
    expect(squad.memberCount).toBe(1);
    expect(squad.joined).toBe(true);

    const joined = joinStudySquad(squad.slug, 'u2', db);
    expect(joined?.memberCount).toBe(2);

    recordFocusSession(
      {
        spaceSlug: 'wind-chime-sanctuary',
        intent: 'study',
        mood: 'calm',
        durationSec: 3600,
        completed: true,
        weather: 'fireflies',
        timeOfDay: 20,
        coStudiersCount: 3,
      },
      'u2',
      new Date(),
      db,
    );

    const squads = listStudySquads('u2', db);
    expect(squads[0].totalFocusSec).toBe(3600);

    const insights = getEnvironmentFlowInsights(db, 'u2');
    expect(insights[0].spaceSlug).toBe('wind-chime-sanctuary');
    expect(insights[0].weather).toBe('fireflies');
    expect(insights[0].completionRatePct).toBe(100);
  });

  it('supports Sound Presets, Spatial Hotspots, No-Code World Remixes, Friends, Trust Score, Landmark Stamps & Privacy Export/Purge', () => {
    // 1. Soundscape Mixer Presets
    const presets = addSoundPreset(
      'u1',
      { label: 'Mưa đêm code sâu', musicVol: 0.6, rainVol: 0.5, windVol: 0.2, chimeVol: 0.1, streamVol: 0 },
      db,
    );
    expect(presets).toHaveLength(1);
    expect(removeSoundPreset('u1', presets[0].id, db)).toHaveLength(0);

    // 2. Spatial 3D Attention Heatmap
    recordSpatialPing({ spaceSlug: 'infinity-castle', position: [2, 108, 4], dwellSec: 90 }, db);
    recordSpatialPing({ spaceSlug: 'infinity-castle', position: [3, 109, 5], dwellSec: 60 }, db);
    const hotspots = listSpatialHotspots('infinity-castle', 5, db);
    expect(hotspots).toHaveLength(1);
    expect(hotspots[0].dwellSec).toBe(150);
    expect(hotspots[0].hits).toBe(2);

    // 3. No-Code World Remix Presets
    const remix = createWorldRemix(
      {
        title: 'Đêm Mưa Vô Hạn Thành',
        spaceSlug: 'infinity-castle',
        position: [0, 108, 0],
        yaw: 0.5,
        pitch: -0.1,
        weather: 'rain',
        timeOfDay: 22,
        focusMinutes: 45,
      },
      'u1',
      'dreamer_one',
      db,
    );
    expect(listWorldRemixes('infinity-castle', 10, db)).toHaveLength(1);
    const loadedRemix = getWorldRemixBySlug(remix.slug, db);
    expect(loadedRemix?.usesCount).toBe(2);

    // 4. Friend Graph
    const friend = addFriendByUsername('u1', 'dreamer_two', db);
    expect(friend?.username).toBe('dreamer_two');
    expect(listFriends('u1', db)).toHaveLength(1);

    // 5. Landmark Stamps & Earned Rewards
    const s1 = stampLandmark('u1', 'vietnam-heritage', 'Cầu Vàng Bà Nà', db);
    const s2 = stampLandmark('u1', 'vietnam-heritage', 'Chùa Một Cột', db);
    const s3 = stampLandmark('u1', 'vietnam-heritage', 'Tháp Rùa Hồ Gươm', db);
    expect(s1.newlyStamped).toBe(true);
    expect(s2.stampedCount).toBe(2);
    expect(s3.stampedCount).toBe(3);

    const profBeforeReport = getUserMoatProfile('u1', 'dreamer_one', db);
    expect(profBeforeReport.landmarkStampsCount).toBe(3);
    expect(profBeforeReport.unlockedRewards.find((r) => r.id === 'heritage-guardian')?.unlocked).toBe(true);

    // 6. Trust Score drops on moderation reports
    submitModerationReport({ targetUsername: 'dreamer_one', reason: 'spam test', spaceSlug: 'infinity-castle' }, 'u2', db);
    const profAfterReport = getUserMoatProfile('u1', 'dreamer_one', db);
    expect(profAfterReport.trustScore).toBeLessThan(profBeforeReport.trustScore);

    // 7. Privacy-First Export & 1-Click Purge
    const exported = exportUserMoatData('u1', db);
    expect(exported.friends).toHaveLength(1);
    expect(purgeUserMoatData('u1', db).purged).toBe(true);
    expect(listFriends('u1', db)).toHaveLength(0);
  });

  it('runs integrated in-app study schedules, friend-join alerts, new-map announcements & prefs', async () => {
    // 1. Create a recurring schedule at 20:00 UTC+7 (offset -420) on Tuesday (day 2)
    const sched = createStudySchedule(
      'u1',
      {
        title: 'Ôn IELTS 20h',
        spaceSlug: 'wind-chime-sanctuary',
        daysOfWeek: [2],
        timeHHMM: '20:00',
        durationMin: 45,
        timezoneOffsetMin: -420,
      },
      db,
    );
    expect(listStudySchedules('u1', db)).toHaveLength(1);

    // 2026-12-08 is a Tuesday; 12:57 UTC = 19:57 UTC+7 (3 minutes before 20:00!)
    const tick1 = await processDueStudySchedules(new Date('2026-12-08T12:57:00Z'), db);
    expect(tick1.triggeredCount).toBe(1);

    // Second tick same day must NOT duplicate reminder
    const tick2 = await processDueStudySchedules(new Date('2026-12-08T12:59:00Z'), db);
    expect(tick2.triggeredCount).toBe(0);

    // 2. Friend joins to study -> notifies u1 (who added u2 as friend)
    addFriendByUsername('u1', 'dreamer_two', db);
    const friendRes = await notifyFriendsOfStudyJoin('u2', 'dreamer_two', 'lantern-night', 'Đêm Hoa Đăng', db);
    expect(friendRes.notifiedCount).toBe(1);

    // 3. New map broadcast respects user notification prefs
    updateNotificationPrefs('u2', { notifyNewMap: false }, db);
    expect(getNotificationPrefs('u2', db).notifyNewMap).toBe(false);
    const mapRes = await broadcastNewMapAnnouncement('new-realm', 'Vùng Đất Mới', 'Bản đồ 3D mới!', db);
    expect(mapRes.notifiedCount).toBe(1); // Only u1 (u2 opted out)

    const inbox = listUserNotifications('u1', 20, db);
    expect(inbox.unreadCount).toBe(3); // schedule + friend_joined + new_map
    markAllNotificationsRead('u1', db);
    expect(listUserNotifications('u1', 20, db).unreadCount).toBe(0);

    expect(deleteStudySchedule('u1', sched.id, db)).toHaveLength(0);
  });
});
