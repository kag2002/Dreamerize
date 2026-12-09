import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getDatabase } from '../db/connection';
import { sanitizeUserText } from '../../shared/moderation/profanityFilter';
import {
  isSafePushEndpointUrl,
  type CreateStudyScheduleInput,
  type UpdateNotificationPrefsInput,
} from '../../shared/schemas/moatSchema';

export interface StudyScheduleItem {
  id: string;
  title: string;
  spaceSlug: string;
  daysOfWeek: number[];
  timeHHMM: string;
  durationMin: number;
  timezoneOffsetMin: number;
  enabled: boolean;
  createdAt: string;
}

export interface UserNotificationItem {
  id: string;
  kind: 'schedule_reminder' | 'friend_joined' | 'new_map' | 'system';
  title: string;
  body: string;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPrefs {
  notifySchedule: boolean;
  notifyFriendJoin: boolean;
  notifyNewMap: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  emailProviderConfigured: 'resend' | 'brevo' | 'none';
}

export interface EmailDispatchResult {
  sent: boolean;
  provider: 'resend' | 'brevo' | 'none';
}

const MAX_SCHEDULES_PER_USER = 12;
const FRIEND_EMAIL_THROTTLE_MS = 60 * 60 * 1000; // Max 1 friend-join email / hour to stay Gmail-safe

function detectEmailProvider(): 'resend' | 'brevo' | 'none' {
  if (process.env.RESEND_API_KEY?.trim()) return 'resend';
  if (process.env.BREVO_API_KEY?.trim()) return 'brevo';
  return 'none';
}

/**
 * Zero-dependency free email sender supporting Resend Free Tier (3,000/mo)
 * and Brevo Free Tier (9,000/mo) over standard HTTPS fetch.
 */
export function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveSafeActionUrl(actionUrl: string | null | undefined, appOrigin: string): string {
  const safeOrigin = /^https?:\/\/[a-z0-9.-]+(?::\d{1,5})?$/i.test(appOrigin)
    ? appOrigin
    : 'http://localhost:5173';
  if (!actionUrl) return safeOrigin;
  const trimmed = actionUrl.trim();
  // Only allow safe relative application paths (prevents open-redirect & javascript: phishing links)
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || /[\r\n\0]/.test(trimmed)) {
    return safeOrigin;
  }
  return `${safeOrigin}${trimmed}`;
}

export function buildSafeNotificationEmailHtml(payload: {
  subject: string;
  text: string;
  actionUrl?: string | null;
  appOrigin?: string;
}): { safeSubject: string; safeText: string; fullAction: string; html: string } {
  const safeSubject = payload.subject.replace(/[\r\n\0]+/g, ' ').trim().slice(0, 160);
  const safeText = payload.text.replace(/\0/g, '').trim().slice(0, 2000);
  const appOrigin = payload.appOrigin?.trim() || process.env.APP_PUBLIC_URL?.trim() || 'http://localhost:5173';
  const fullAction = resolveSafeActionUrl(payload.actionUrl, appOrigin);
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;background:#020617;color:#f8fafc;padding:24px;border-radius:14px;max-width:520px">
      <div style="color:#fbbf24;font-weight:700;font-size:13px;letter-spacing:0.06em">✦ DREAMERIZE</div>
      <h2 style="margin:10px 0 8px;font-size:20px;color:#f8fafc">${escapeHtml(safeSubject)}</h2>
      <p style="margin:0 0 18px;color:#cbd5e1;line-height:1.55;font-size:15px">${escapeHtml(safeText)}</p>
      <a href="${escapeHtml(fullAction)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#fbbf24;color:#020617;font-weight:700;text-decoration:none">Mở Dreamerize →</a>
    </div>
  `;
  return { safeSubject, safeText, fullAction, html };
}

export async function sendFreeEmailNotification(payload: {
  to: string;
  subject: string;
  text: string;
  actionUrl?: string | null;
}): Promise<EmailDispatchResult> {
  const provider = detectEmailProvider();
  if (provider === 'none') {
    return { sent: false, provider: 'none' };
  }

  const fromEmail = process.env.MAIL_FROM?.trim() || 'Dreamerize <onboarding@resend.dev>';
  const { safeSubject, safeText, fullAction, html } = buildSafeNotificationEmailHtml(payload);

  try {
    if (provider === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [payload.to],
          subject: safeSubject,
          text: `${safeText}\n\n${fullAction}`,
          html,
        }),
        signal: AbortSignal.timeout(8000),
      });
      return { sent: res.ok, provider: 'resend' };
    }

    if (provider === 'brevo') {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': process.env.BREVO_API_KEY!.trim(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'Dreamerize', email: fromEmail.replace(/^.*<([^>]+)>$/, '$1') },
          to: [{ email: payload.to }],
          subject: safeSubject,
          textContent: `${safeText}\n\n${fullAction}`,
          htmlContent: html,
        }),
        signal: AbortSignal.timeout(8000),
      });
      return { sent: res.ok, provider: 'brevo' };
    }
  } catch {
    return { sent: false, provider };
  }
  return { sent: false, provider: 'none' };
}

function ensurePrefsRow(db: DatabaseSync, userId: string): void {
  db.prepare(
    `INSERT OR IGNORE INTO notification_prefs (user_id, updated_at) VALUES (?, ?)`,
  ).run(userId, new Date().toISOString());
}

export function getNotificationPrefs(userId: string, dbInstance?: DatabaseSync): NotificationPrefs {
  const db = dbInstance || getDatabase();
  ensurePrefsRow(db, userId);
  const row = db
    .prepare(`SELECT * FROM notification_prefs WHERE user_id = ?`)
    .get(userId) as Record<string, unknown> | undefined;

  return {
    notifySchedule: Number(row?.notify_schedule ?? 1) === 1,
    notifyFriendJoin: Number(row?.notify_friend_join ?? 1) === 1,
    notifyNewMap: Number(row?.notify_new_map ?? 1) === 1,
    emailEnabled: Number(row?.email_enabled ?? 1) === 1,
    pushEnabled: Number(row?.push_enabled ?? 1) === 1,
    emailProviderConfigured: detectEmailProvider(),
  };
}

export function updateNotificationPrefs(
  userId: string,
  input: UpdateNotificationPrefsInput,
  dbInstance?: DatabaseSync,
): NotificationPrefs {
  const db = dbInstance || getDatabase();
  const cur = getNotificationPrefs(userId, db);
  db.prepare(
    `UPDATE notification_prefs
     SET notify_schedule = ?,
         notify_friend_join = ?,
         notify_new_map = ?,
         email_enabled = ?,
         push_enabled = ?,
         updated_at = ?
     WHERE user_id = ?`,
  ).run(
    (input.notifySchedule ?? cur.notifySchedule) ? 1 : 0,
    (input.notifyFriendJoin ?? cur.notifyFriendJoin) ? 1 : 0,
    (input.notifyNewMap ?? cur.notifyNewMap) ? 1 : 0,
    (input.emailEnabled ?? cur.emailEnabled) ? 1 : 0,
    (input.pushEnabled ?? cur.pushEnabled) ? 1 : 0,
    new Date().toISOString(),
    userId,
  );
  return getNotificationPrefs(userId, db);
}

export function listStudySchedules(userId: string, dbInstance?: DatabaseSync): StudyScheduleItem[] {
  const db = dbInstance || getDatabase();
  const rows = db
    .prepare(`SELECT * FROM study_schedules WHERE user_id = ? ORDER BY time_hhmm ASC, created_at DESC`)
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => {
    let days: number[] = [1, 2, 3, 4, 5];
    try {
      const parsed = JSON.parse(String(r.days_of_week_json || '[]'));
      if (Array.isArray(parsed)) days = parsed.map(Number);
    } catch {}
    return {
      id: String(r.id),
      title: String(r.title),
      spaceSlug: String(r.space_slug),
      daysOfWeek: days,
      timeHHMM: String(r.time_hhmm),
      durationMin: Number(r.duration_min || 45),
      timezoneOffsetMin: Number(r.timezone_offset_min ?? -420),
      enabled: Number(r.enabled ?? 1) === 1,
      createdAt: String(r.created_at),
    };
  });
}

export function createStudySchedule(
  userId: string,
  input: CreateStudyScheduleInput,
  dbInstance?: DatabaseSync,
): StudyScheduleItem {
  const db = dbInstance || getDatabase();
  const existing = listStudySchedules(userId, db);
  if (existing.length >= MAX_SCHEDULES_PER_USER) {
    // Keep schedule list bounded by pruning oldest
    db.prepare(`DELETE FROM study_schedules WHERE id = ?`).run(existing[existing.length - 1].id);
  }
  const id = crypto.randomUUID();
  const safeTitle = sanitizeUserText(input.title, 60, 'Phiên tập trung');
  const uniqueDays = Array.from(new Set(input.daysOfWeek)).sort((a, b) => a - b);
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT INTO study_schedules
      (id, user_id, title, space_slug, days_of_week_json, time_hhmm, duration_min, timezone_offset_min, enabled, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
  ).run(
    id,
    userId,
    safeTitle,
    input.spaceSlug,
    JSON.stringify(uniqueDays),
    input.timeHHMM,
    input.durationMin,
    input.timezoneOffsetMin,
    nowIso,
  );

  return {
    id,
    title: safeTitle,
    spaceSlug: input.spaceSlug,
    daysOfWeek: uniqueDays,
    timeHHMM: input.timeHHMM,
    durationMin: input.durationMin,
    timezoneOffsetMin: input.timezoneOffsetMin,
    enabled: true,
    createdAt: nowIso,
  };
}

export function deleteStudySchedule(
  userId: string,
  scheduleId: string,
  dbInstance?: DatabaseSync,
): StudyScheduleItem[] {
  const db = dbInstance || getDatabase();
  db.prepare(`DELETE FROM study_schedules WHERE id = ? AND user_id = ?`).run(scheduleId, userId);
  return listStudySchedules(userId, db);
}

export function createUserNotification(
  userId: string,
  kind: UserNotificationItem['kind'],
  title: string,
  body: string,
  actionUrl: string | null = null,
  dbInstance?: DatabaseSync,
): UserNotificationItem {
  const db = dbInstance || getDatabase();
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO user_notifications (id, user_id, kind, title, body, action_url, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(id, userId, kind, title, body, actionUrl, nowIso);

  // Keep latest 60 notifications per user
  db.prepare(
    `DELETE FROM user_notifications
     WHERE user_id = ?
       AND id NOT IN (SELECT id FROM user_notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60)`,
  ).run(userId, userId);

  return { id, kind, title, body, actionUrl, isRead: false, createdAt: nowIso };
}

export function listUserNotifications(
  userId: string,
  limit = 25,
  dbInstance?: DatabaseSync,
): { notifications: UserNotificationItem[]; unreadCount: number } {
  const db = dbInstance || getDatabase();
  const safeLimit = Math.max(1, Math.min(60, Math.floor(limit)));
  const rows = db
    .prepare(
      `SELECT * FROM user_notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
    )
    .all(userId, safeLimit) as Array<Record<string, unknown>>;

  const notifications: UserNotificationItem[] = rows.map((r) => ({
    id: String(r.id),
    kind: r.kind as UserNotificationItem['kind'],
    title: String(r.title),
    body: String(r.body),
    actionUrl: r.action_url ? String(r.action_url) : null,
    isRead: Number(r.is_read || 0) === 1,
    createdAt: String(r.created_at),
  }));

  const unreadRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM user_notifications WHERE user_id = ? AND is_read = 0`)
    .get(userId) as { cnt?: number };

  return { notifications, unreadCount: Number(unreadRow?.cnt || 0) };
}

export function markAllNotificationsRead(userId: string, dbInstance?: DatabaseSync): void {
  const db = dbInstance || getDatabase();
  db.prepare(`UPDATE user_notifications SET is_read = 1 WHERE user_id = ?`).run(userId);
}

const MAX_PUSH_SUBSCRIPTIONS_PER_USER = 8;

export function savePushSubscription(
  userId: string,
  endpoint: string,
  p256dh: string,
  auth: string,
  dbInstance?: DatabaseSync,
): void {
  if (!isSafePushEndpointUrl(endpoint)) {
    throw new Error('Invalid push subscription endpoint');
  }
  const db = dbInstance || getDatabase();
  db.prepare(
    `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
  ).run(crypto.randomUUID(), userId, endpoint, p256dh, auth, new Date().toISOString());

  db.prepare(
    `DELETE FROM push_subscriptions
     WHERE id IN (
       SELECT id FROM push_subscriptions
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT -1 OFFSET ?
     )`,
  ).run(userId, MAX_PUSH_SUBSCRIPTIONS_PER_USER);
}

export function removePushSubscription(userId: string, endpoint: string, dbInstance?: DatabaseSync): void {
  const db = dbInstance || getDatabase();
  db.prepare(`DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?`).run(userId, endpoint);
}

/**
 * Notify all users who added `actorUserId` as a friend that they started studying in `spaceSlug`.
 * Creates in-app/OS notification + optionally sends throttled free email.
 */
const FRIEND_JOIN_ALERT_COOLDOWN_MS = 10 * 60 * 1000;
const MAX_FRIEND_NOTIFY_FANOUT = 200;

export async function notifyFriendsOfStudyJoin(
  actorUserId: string,
  actorUsername: string,
  spaceSlug: string,
  spaceName?: string,
  dbInstance?: DatabaseSync,
): Promise<{ notifiedCount: number; emailsSent: number }> {
  const db = dbInstance || getDatabase();
  const safeActor = sanitizeUserText(actorUsername, 32, 'Bạn bè');
  const label = sanitizeUserText(spaceName || spaceSlug, 80, spaceSlug);
  const followers = db
    .prepare(
      `SELECT u.id, u.email, p.notify_friend_join, p.email_enabled, p.last_friend_email_at
       FROM friendships f
       JOIN users u ON u.id = f.user_id
       LEFT JOIN notification_prefs p ON p.user_id = u.id
       WHERE f.friend_id = ?
       LIMIT ?`,
    )
    .all(actorUserId, MAX_FRIEND_NOTIFY_FANOUT) as Array<Record<string, unknown>>;

  let notifiedCount = 0;
  let emailsSent = 0;
  const nowMs = Date.now();
  const cooldownCutoffIso = new Date(nowMs - FRIEND_JOIN_ALERT_COOLDOWN_MS).toISOString();
  const actionUrl = `/space/${encodeURIComponent(spaceSlug)}`;

  const recentAlertStmt = db.prepare(
    `SELECT 1 FROM user_notifications
     WHERE user_id = ? AND kind = 'friend_joined' AND title = ? AND created_at >= ?
     LIMIT 1`,
  );

  for (const row of followers) {
    const targetId = String(row.id);
    const wantsFriendAlert = row.notify_friend_join === null || row.notify_friend_join === undefined
      ? true
      : Number(row.notify_friend_join) === 1;
    if (!wantsFriendAlert) continue;

    const title = `🤝 @${safeActor} vừa vào học!`;
    if (recentAlertStmt.get(targetId, title, cooldownCutoffIso)) {
      continue;
    }
    const body = `@${safeActor} đang tập trung tại ${label}. Bấm để bay vào ngồi học cùng ngay!`;
    createUserNotification(targetId, 'friend_joined', title, body, actionUrl, db);
    notifiedCount += 1;

    const emailEnabled = row.email_enabled === null || row.email_enabled === undefined
      ? true
      : Number(row.email_enabled) === 1;
    const lastEmailMs = row.last_friend_email_at ? Date.parse(String(row.last_friend_email_at)) : 0;
    if (emailEnabled && row.email && nowMs - lastEmailMs >= FRIEND_EMAIL_THROTTLE_MS) {
      const res = await sendFreeEmailNotification({
        to: String(row.email),
        subject: title,
        text: body,
        actionUrl,
      });
      if (res.sent) {
        emailsSent += 1;
        ensurePrefsRow(db, targetId);
        db.prepare(`UPDATE notification_prefs SET last_friend_email_at = ? WHERE user_id = ?`).run(
          new Date(nowMs).toISOString(),
          targetId,
        );
      }
    }
  }

  return { notifiedCount, emailsSent };
}

/**
 * Broadcasts a New Map Announcement to all users with `notify_new_map` enabled.
 */
export async function broadcastNewMapAnnouncement(
  spaceSlug: string,
  spaceName: string,
  summary?: string,
  dbInstance?: DatabaseSync,
): Promise<{ notifiedCount: number; emailsSent: number }> {
  const db = dbInstance || getDatabase();
  const recipients = db
    .prepare(
      `SELECT u.id, u.email, p.notify_new_map, p.email_enabled
       FROM users u
       LEFT JOIN notification_prefs p ON p.user_id = u.id`,
    )
    .all() as Array<Record<string, unknown>>;

  const safeSpaceName = sanitizeUserText(spaceName, 80, spaceSlug);
  const safeSummary = summary ? sanitizeUserText(summary, 200, '') : '';
  const title = `✨ Thế giới 3D mới: ${safeSpaceName}`;
  const body = safeSummary || `Bản đồ 3D "${safeSpaceName}" vừa ra mắt trên Dreamerize. Khám phá ngay hôm nay!`;
  const actionUrl = `/space/${encodeURIComponent(spaceSlug)}`;

  let notifiedCount = 0;
  let emailsSent = 0;

  for (const row of recipients) {
    const wantsNewMap = row.notify_new_map === null || row.notify_new_map === undefined
      ? true
      : Number(row.notify_new_map) === 1;
    if (!wantsNewMap) continue;

    createUserNotification(String(row.id), 'new_map', title, body, actionUrl, db);
    notifiedCount += 1;

    const emailEnabled = row.email_enabled === null || row.email_enabled === undefined
      ? true
      : Number(row.email_enabled) === 1;
    if (emailEnabled && row.email) {
      const res = await sendFreeEmailNotification({
        to: String(row.email),
        subject: title,
        text: body,
        actionUrl,
      });
      if (res.sent) emailsSent += 1;
    }
  }

  return { notifiedCount, emailsSent };
}

/**
 * Evaluates all enabled in-app study schedules and triggers reminders up to 5 minutes before start time.
 */
export async function processDueStudySchedules(
  now: Date = new Date(),
  dbInstance?: DatabaseSync,
): Promise<{ triggeredCount: number; emailsSent: number }> {
  const db = dbInstance || getDatabase();
  const rows = db
    .prepare(
      `SELECT s.*, u.email, p.notify_schedule, p.email_enabled
       FROM study_schedules s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN notification_prefs p ON p.user_id = s.user_id
       WHERE s.enabled = 1`,
    )
    .all() as Array<Record<string, unknown>>;

  let triggeredCount = 0;
  let emailsSent = 0;

  for (const r of rows) {
    const wantsSchedule = r.notify_schedule === null || r.notify_schedule === undefined
      ? true
      : Number(r.notify_schedule) === 1;
    if (!wantsSchedule) continue;

    // Convert UTC `now` into schedule's local clock using JS getTimezoneOffset convention (-420 for UTC+7)
    const offsetMin = Number(r.timezone_offset_min ?? -420);
    const localMs = now.getTime() - offsetMin * 60_000;
    const localDate = new Date(localMs);
    const localDayKey = localDate.toISOString().slice(0, 10);
    if (r.last_reminded_date === localDayKey) continue;

    const localDow = localDate.getUTCDay(); // 0=Sun..6=Sat
    let days: number[] = [];
    try {
      days = JSON.parse(String(r.days_of_week_json || '[]'));
    } catch {}
    if (!days.includes(localDow)) continue;

    const [hh, mm] = String(r.time_hhmm || '20:00').split(':').map(Number);
    const schedMin = hh * 60 + mm;
    const nowMin = localDate.getUTCHours() * 60 + localDate.getUTCMinutes();
    const diff = schedMin - nowMin;

    // Trigger within 5 minutes before start (or exact minute)
    if (diff >= 0 && diff <= 5) {
      const title = `⏰ Sắp đến giờ học: ${String(r.title)}`;
      const body = `Phiên tập trung ${Number(r.duration_min || 45)} phút lúc ${String(r.time_hhmm)} tại ${String(r.space_slug)}. Sẵn sàng bước vào không gian 3D!`;
      const actionUrl = `/space/${encodeURIComponent(String(r.space_slug))}`;

      createUserNotification(String(r.user_id), 'schedule_reminder', title, body, actionUrl, db);
      db.prepare(`UPDATE study_schedules SET last_reminded_date = ? WHERE id = ?`).run(
        localDayKey,
        String(r.id),
      );
      triggeredCount += 1;

      const emailEnabled = r.email_enabled === null || r.email_enabled === undefined
        ? true
        : Number(r.email_enabled) === 1;
      if (emailEnabled && r.email) {
        const res = await sendFreeEmailNotification({
          to: String(r.email),
          subject: title,
          text: body,
          actionUrl,
        });
        if (res.sent) emailsSent += 1;
      }
    }
  }

  return { triggeredCount, emailsSent };
}
