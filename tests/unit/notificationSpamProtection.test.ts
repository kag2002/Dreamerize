import { describe, it, expect, beforeAll } from 'vitest';
import { getDatabase } from '../../src/server/db/connection';
import { seedDatabase } from '../../src/server/db/seed';
import { notifyFriendsOfStudyJoin, listUserNotifications } from '../../src/server/services/notificationService';

describe('notificationService friend-join spam cooldown & sanitization', () => {
  beforeAll(() => {
    const db = getDatabase();
    seedDatabase(db);
  });

  it('deduplicates rapid burst friend-join notifications and strips Bidi spoofing chars', async () => {
    const db = getDatabase();
    const suffix = Date.now();
    const actorId = `actor-${suffix}`;
    const followerId = `follower-${suffix}`;
    const nowIso = new Date().toISOString();

    db.prepare(
      `INSERT INTO users (id, username, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, 'scrypt$0000000000000000$00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000', 'visitor', ?, ?)`,
    ).run(actorId, `act_${suffix}`, `act_${suffix}@example.com`, nowIso, nowIso);
    db.prepare(
      `INSERT INTO users (id, username, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, 'scrypt$0000000000000000$00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000', 'visitor', ?, ?)`,
    ).run(followerId, `fol_${suffix}`, `fol_${suffix}@example.com`, nowIso, nowIso);
    db.prepare(
      `INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)`,
    ).run(followerId, actorId, nowIso);

    const first = await notifyFriendsOfStudyJoin(
      actorId,
      `act_${suffix}`,
      'vietnam-heritage',
      'Vietnam\u202EHeritage',
      db,
    );
    const second = await notifyFriendsOfStudyJoin(
      actorId,
      `act_${suffix}`,
      'vietnam-heritage',
      'VietnamHeritage',
      db,
    );

    expect(first.notifiedCount).toBe(1);
    expect(second.notifiedCount).toBe(0);

    const tray = listUserNotifications(followerId, 10, db);
    expect(tray.notifications.length).toBe(1);
    expect(tray.notifications[0].body).not.toContain('\u202E');
  });
});
