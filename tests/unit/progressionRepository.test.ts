import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../../src/server/db/migrations';
import {
  equipUserTitle,
  getLeaderboard,
  getUserProgressionSnapshot,
  ingestProgressionEvent,
  updateUserPreferences,
} from '../../src/server/db/progressionRepository';

function seedUser(db: DatabaseSync, id: string, username: string): void {
  const now = '2026-01-10T10:00:00.000Z';
  db.prepare(
    `INSERT INTO users (id, username, email, password_hash, role, created_at, updated_at)
     VALUES (?, ?, ?, 'hash', 'visitor', ?, ?)`
  ).run(id, username, `${username}@example.com`, now, now);
}

describe('progressionRepository', () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = new DatabaseSync(':memory:');
    runMigrations(db);
    seedUser(db, 'user-1', 'linh');
    seedUser(db, 'user-2', 'minh');
    seedUser(db, 'user-3', 'an');
  });

  afterEach(() => {
    db.close();
  });

  it('enforces idempotency so replaying the same idempotencyKey grants points once', () => {
    const first = ingestProgressionEvent(
      'user-1',
      {
        eventType: 'focus_session',
        idempotencyKey: 'focus-evt-001',
        spaceSlug: 'vietnam-heritage',
        durationSeconds: 300,
        localHour: 14,
      },
      '2026-01-10T14:00:00.000Z',
      db
    );

    expect(first.duplicate).toBe(false);
    expect(first.harmonyDelta).toBeGreaterThan(0);

    const replay = ingestProgressionEvent(
      'user-1',
      {
        eventType: 'focus_session',
        idempotencyKey: 'focus-evt-001',
        spaceSlug: 'vietnam-heritage',
        durationSeconds: 300,
        localHour: 14,
      },
      '2026-01-10T14:05:00.000Z',
      db
    );

    expect(replay.duplicate).toBe(true);
    expect(replay.harmonyDelta).toBe(0);
    expect(replay.promoted).toBe(false);
    expect(replay.newlyUnlockedAchievements).toEqual([]);
    expect(replay.snapshot.state.harmonyTotal).toBe(first.snapshot.state.harmonyTotal);

    const countRow = db
      .prepare('SELECT COUNT(*) as cnt FROM progression_events WHERE user_id = ?')
      .get('user-1') as unknown as { cnt: number };
    expect(countRow.cnt).toBe(1);
  });

  it('detects rank promotion and persists the new tier', () => {
    const r1 = ingestProgressionEvent(
      'user-1',
      {
        eventType: 'focus_session',
        idempotencyKey: 'promo-1',
        spaceSlug: 'vietnam-heritage',
        durationSeconds: 600,
        localHour: 10,
      },
      '2026-01-10T10:00:00.000Z',
      db
    );

    expect(r1.fromTier).toBe('mist');
    expect(r1.promoted).toBe(true);
    expect(r1.toTier).toBe('celadon');
    expect(r1.snapshot.state.harmonyTotal).toBeGreaterThanOrEqual(150);

    const reloaded = getUserProgressionSnapshot('user-1', '2026-01-10T12:00:00.000Z', db);
    expect(reloaded.state.rankTier).toBe('celadon');
    expect(reloaded.rankProgress.tier).toBe('celadon');
  });

  it('prevents equipping locked titles and allows equipping unlocked titles', () => {
    const lockedAttempt = equipUserTitle(
      'user-1',
      'heritage_keeper',
      '2026-01-10T10:00:00.000Z',
      db
    );
    expect(lockedAttempt.ok).toBe(false);

    // Visit 3 distinct spaces to unlock heritage_explorer -> heritage_keeper title.
    const spaces = ['vietnam-heritage', 'hue-imperial', 'lantern-night'];
    spaces.forEach((spaceSlug, idx) => {
      ingestProgressionEvent(
        'user-1',
        {
          eventType: 'map_visit',
          idempotencyKey: `visit-heritage-${idx}`,
          spaceSlug,
          localHour: 15,
        },
        `2026-01-10T15:0${idx}:00.000Z`,
        db
      );
    });

    const unlockedAttempt = equipUserTitle(
      'user-1',
      'heritage_keeper',
      '2026-01-10T15:10:00.000Z',
      db
    );
    expect(unlockedAttempt.ok).toBe(true);
    if (unlockedAttempt.ok) {
      expect(unlockedAttempt.snapshot.state.activeTitleId).toBe('heritage_keeper');
    }

    const reloaded = getUserProgressionSnapshot('user-1', '2026-01-10T16:00:00.000Z', db);
    expect(reloaded.state.activeTitleId).toBe('heritage_keeper');
  });

  it('persists streak freezes granted at the 7-day milestone and consumes one on a 1-day gap', () => {
    // Days 10..16 (7 consecutive days) -> earns 1 streak freeze on day 16.
    for (let day = 10; day <= 16; day++) {
      ingestProgressionEvent(
        'user-2',
        {
          eventType: 'daily_checkin',
          idempotencyKey: `streak-day-${day}`,
          localHour: 12,
        },
        `2026-01-${day}T12:00:00.000Z`,
        db
      );
    }

    const afterWeek = getUserProgressionSnapshot('user-2', '2026-01-16T12:00:00.000Z', db);
    expect(afterWeek.state.streakCurrent).toBe(7);
    expect(afterWeek.state.streakFreezes).toBe(1);

    // Skip Jan 17, check in on Jan 18 (dayDiff === 2) -> auto-consume freeze.
    const afterGap = ingestProgressionEvent(
      'user-2',
      {
        eventType: 'daily_checkin',
        idempotencyKey: 'streak-day-18',
        localHour: 12,
      },
      '2026-01-18T12:00:00.000Z',
      db
    );

    expect(afterGap.freezeConsumed).toBe(true);
    expect(afterGap.snapshot.state.streakCurrent).toBe(8);
    expect(afterGap.snapshot.state.streakFreezes).toBe(0);

    const persisted = getUserProgressionSnapshot('user-2', '2026-01-18T13:00:00.000Z', db);
    expect(persisted.state.streakCurrent).toBe(8);
    expect(persisted.state.streakBest).toBe(8);
    expect(persisted.state.streakFreezes).toBe(0);
  });

  it('persists preferences and builds ordered weekly leaderboard', () => {
    const updated = updateUserPreferences(
      'user-1',
      { dailyGoalMinutes: 20, preferredLocale: 'en' },
      '2026-01-10T10:00:00.000Z',
      db
    );
    expect(updated.state.dailyGoalMinutes).toBe(20);
    expect(updated.state.preferredLocale).toBe('en');

    ingestProgressionEvent(
      'user-1',
      {
        eventType: 'invite_friend',
        idempotencyKey: 'lb-u1',
        localHour: 11,
      },
      '2026-01-10T11:00:00.000Z',
      db
    );
    ingestProgressionEvent(
      'user-2',
      {
        eventType: 'focus_session',
        idempotencyKey: 'lb-u2',
        spaceSlug: 'vietnam-heritage',
        durationSeconds: 1200,
        localHour: 11,
      },
      '2026-01-10T11:00:00.000Z',
      db
    );
    ingestProgressionEvent(
      'user-3',
      {
        eventType: 'daily_checkin',
        idempotencyKey: 'lb-u3',
        localHour: 11,
      },
      '2026-01-10T11:00:00.000Z',
      db
    );

    const board = getLeaderboard(30, '2026-01-10T12:00:00.000Z', db);
    expect(board.seasonId).toBe('2026-S1');
    expect(board.entries.length).toBe(3);
    expect(board.entries[0].rank).toBe(1);
    expect(board.entries[0].seasonHarmony).toBeGreaterThanOrEqual(board.entries[1].seasonHarmony);
    expect(board.entries[1].seasonHarmony).toBeGreaterThanOrEqual(board.entries[2].seasonHarmony);
  });
});
