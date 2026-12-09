import type {
  FriendSummary,
  PublicFocusProfile,
  SanctuaryBookmark,
  SoundscapePreset,
  SpatialHotspotItem,
  StudySquadItem,
  UserMoatProfile,
  WorldRemixItem,
  WorldTraceItem,
} from '../../server/services/moatService';

import type {
  NotificationPrefs,
  StudyScheduleItem,
  UserNotificationItem,
} from '../../server/services/notificationService';

export type {
  FriendSummary,
  NotificationPrefs,
  PublicFocusProfile,
  SanctuaryBookmark,
  SoundscapePreset,
  SpatialHotspotItem,
  StudyScheduleItem,
  StudySquadItem,
  UserMoatProfile,
  UserNotificationItem,
  WorldRemixItem,
  WorldTraceItem,
};

export interface FocusSessionRecordPayload {
  spaceSlug: string;
  intent?: 'study' | 'code' | 'write' | 'relax' | 'focus';
  mood?: 'calm' | 'energized' | 'tired' | 'inspired' | 'stressed';
  durationSec: number;
  completed?: boolean;
  weather?: 'clear' | 'mist' | 'rain' | 'fireflies';
  timeOfDay?: number;
  coStudiersCount?: number;
  squadSlug?: string;
}

export interface FocusSessionRecordResult {
  sessionId: string;
  earnedXp: number;
  streakFreezeUsed: boolean;
  profile: UserMoatProfile;
}

const MOAT_FETCH_TIMEOUT_MS = 10_000;

export function sanitizeDownloadFilenameSlug(raw: string | null | undefined, fallback = 'user'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned || fallback;
}

export function sanitizeClientActionUrl(actionUrl: string | undefined | null): string {
  if (typeof actionUrl !== 'string') return '/';
  const trimmed = actionUrl.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || /[\r\n\0]/.test(trimmed)) {
    return '/';
  }
  return trimmed;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), MOAT_FETCH_TIMEOUT_MS) : null;
  try {
    const res = await fetch(url, {
      credentials: 'same-origin',
      signal: init?.signal ?? controller?.signal,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
      ...init,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const moatClient = {
  async getProfile(): Promise<UserMoatProfile | null> {
    const data = await fetchJson<{ profile: UserMoatProfile }>('/api/moat/profile');
    return data?.profile ?? null;
  },

  async recordFocusSession(payload: FocusSessionRecordPayload): Promise<FocusSessionRecordResult | null> {
    return fetchJson<FocusSessionRecordResult>('/api/moat/focus-sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async recordSpaceVisit(spaceSlug: string): Promise<UserMoatProfile | null> {
    const data = await fetchJson<{ profile: UserMoatProfile }>('/api/moat/visit-space', {
      method: 'POST',
      body: JSON.stringify({ spaceSlug }),
    });
    return data?.profile ?? null;
  },

  async addBookmark(payload: {
    label: string;
    spaceSlug: string;
    position: [number, number, number];
    yaw: number;
    pitch: number;
    weather: 'clear' | 'mist' | 'rain' | 'fireflies';
    timeOfDay: number;
  }): Promise<SanctuaryBookmark[] | null> {
    const data = await fetchJson<{ bookmarks: SanctuaryBookmark[] }>('/api/moat/bookmarks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data?.bookmarks ?? null;
  },

  async removeBookmark(id: string): Promise<SanctuaryBookmark[] | null> {
    const data = await fetchJson<{ bookmarks: SanctuaryBookmark[] }>(
      `/api/moat/bookmarks/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    return data?.bookmarks ?? null;
  },

  async listTraces(spaceSlug: string, limit = 30): Promise<WorldTraceItem[]> {
    const data = await fetchJson<{ traces: WorldTraceItem[] }>(
      `/api/moat/traces?spaceSlug=${encodeURIComponent(spaceSlug)}&limit=${limit}`,
    );
    return data?.traces ?? [];
  },

  async createTrace(payload: {
    spaceSlug: string;
    message: string;
    authorName?: string;
    position: [number, number, number];
  }): Promise<WorldTraceItem | null> {
    const data = await fetchJson<{ trace: WorldTraceItem }>('/api/moat/traces', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data?.trace ?? null;
  },

  async sendWarmth(traceId: string): Promise<{ id: string; warmthCount: number } | null> {
    return fetchJson<{ id: string; warmthCount: number }>(
      `/api/moat/traces/${encodeURIComponent(traceId)}/warmth`,
      { method: 'POST' },
    );
  },

  async listSquads(): Promise<StudySquadItem[]> {
    const data = await fetchJson<{ squads: StudySquadItem[] }>('/api/moat/squads');
    return data?.squads ?? [];
  },

  async createSquad(payload: {
    name: string;
    description: string;
    spaceSlug: string;
    goalHours: number;
  }): Promise<StudySquadItem | null> {
    const data = await fetchJson<{ squad: StudySquadItem }>('/api/moat/squads', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data?.squad ?? null;
  },

  async joinSquad(slug: string): Promise<StudySquadItem | null> {
    const data = await fetchJson<{ squad: StudySquadItem }>(
      `/api/moat/squads/${encodeURIComponent(slug)}/join`,
      { method: 'POST' },
    );
    return data?.squad ?? null;
  },

  async getPublicProfile(username: string): Promise<PublicFocusProfile | null> {
    const data = await fetchJson<{ profile: PublicFocusProfile }>(
      `/api/moat/profile/${encodeURIComponent(username)}`,
    );
    return data?.profile ?? null;
  },

  async addSoundPreset(payload: {
    label: string;
    musicVol: number;
    rainVol: number;
    windVol: number;
    chimeVol: number;
    streamVol: number;
  }): Promise<SoundscapePreset[] | null> {
    const data = await fetchJson<{ soundPresets: SoundscapePreset[] }>('/api/moat/sound-presets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data?.soundPresets ?? null;
  },

  async removeSoundPreset(id: string): Promise<SoundscapePreset[] | null> {
    const data = await fetchJson<{ soundPresets: SoundscapePreset[] }>(
      `/api/moat/sound-presets/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    return data?.soundPresets ?? null;
  },

  async recordSpatialPing(payload: {
    spaceSlug: string;
    position: [number, number, number];
    dwellSec: number;
  }): Promise<void> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), MOAT_FETCH_TIMEOUT_MS) : null;
    try {
      await fetch('/api/moat/spatial-ping', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller?.signal,
      });
    } catch {
      // Ignore transient ping errors
    } finally {
      if (timer) clearTimeout(timer);
    }
  },

  async listSpatialHotspots(spaceSlug: string): Promise<SpatialHotspotItem[]> {
    const data = await fetchJson<{ hotspots: SpatialHotspotItem[] }>(
      `/api/moat/spatial-hotspots?spaceSlug=${encodeURIComponent(spaceSlug)}`,
    );
    return data?.hotspots ?? [];
  },

  async listWorldRemixes(spaceSlug?: string): Promise<WorldRemixItem[]> {
    const qs = spaceSlug ? `?spaceSlug=${encodeURIComponent(spaceSlug)}` : '';
    const data = await fetchJson<{ remixes: WorldRemixItem[] }>(`/api/moat/remixes${qs}`);
    return data?.remixes ?? [];
  },

  async createWorldRemix(payload: {
    title: string;
    spaceSlug: string;
    position: [number, number, number];
    yaw: number;
    pitch: number;
    weather: 'clear' | 'mist' | 'rain' | 'fireflies';
    timeOfDay: number;
    focusMinutes: number;
    soundPresetLabel?: string;
  }): Promise<WorldRemixItem | null> {
    const data = await fetchJson<{ remix: WorldRemixItem }>('/api/moat/remixes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data?.remix ?? null;
  },

  async getWorldRemix(slug: string): Promise<WorldRemixItem | null> {
    const data = await fetchJson<{ remix: WorldRemixItem }>(
      `/api/moat/remixes/${encodeURIComponent(slug)}`,
    );
    return data?.remix ?? null;
  },

  async listFriends(): Promise<FriendSummary[]> {
    const data = await fetchJson<{ friends: FriendSummary[] }>('/api/moat/friends');
    return data?.friends ?? [];
  },

  async addFriend(username: string): Promise<FriendSummary | null> {
    const data = await fetchJson<{ friend: FriendSummary }>('/api/moat/friends/add', {
      method: 'POST',
      body: JSON.stringify({ username }),
    });
    return data?.friend ?? null;
  },

  async stampLandmark(spaceSlug: string, landmarkName: string): Promise<{ stampedCount: number; newlyStamped: boolean } | null> {
    return fetchJson<{ stampedCount: number; newlyStamped: boolean }>('/api/moat/stamp-landmark', {
      method: 'POST',
      body: JSON.stringify({ spaceSlug, landmarkName }),
    });
  },

  async exportMyData(): Promise<Record<string, unknown> | null> {
    return fetchJson<Record<string, unknown>>('/api/moat/export-my-data');
  },

  async purgeMyData(): Promise<boolean> {
    const data = await fetchJson<{ purged: boolean }>('/api/moat/my-data', { method: 'DELETE' });
    return Boolean(data?.purged);
  },

  // --- Integrated In-App Study Schedules & Free OS/Email Notifications ---
  async listSchedules(): Promise<StudyScheduleItem[]> {
    const data = await fetchJson<{ schedules: StudyScheduleItem[] }>('/api/moat/schedules');
    return data?.schedules ?? [];
  },

  async createSchedule(payload: {
    title: string;
    spaceSlug: string;
    daysOfWeek: number[];
    timeHHMM: string;
    durationMin: number;
    timezoneOffsetMin: number;
  }): Promise<StudyScheduleItem | null> {
    const data = await fetchJson<{ schedule: StudyScheduleItem }>('/api/moat/schedules', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data?.schedule ?? null;
  },

  async deleteSchedule(id: string): Promise<StudyScheduleItem[]> {
    const data = await fetchJson<{ schedules: StudyScheduleItem[] }>(
      `/api/moat/schedules/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    return data?.schedules ?? [];
  },

  async listNotifications(): Promise<{ notifications: UserNotificationItem[]; unreadCount: number }> {
    const data = await fetchJson<{ notifications: UserNotificationItem[]; unreadCount: number }>(
      '/api/moat/notifications',
    );
    return data ?? { notifications: [], unreadCount: 0 };
  },

  async markAllNotificationsRead(): Promise<void> {
    await fetchJson('/api/moat/notifications/read-all', { method: 'POST' });
  },

  async getNotificationPrefs(): Promise<NotificationPrefs | null> {
    const data = await fetchJson<{ prefs: NotificationPrefs }>('/api/moat/notification-prefs');
    return data?.prefs ?? null;
  },

  async updateNotificationPrefs(payload: Partial<{
    notifySchedule: boolean;
    notifyFriendJoin: boolean;
    notifyNewMap: boolean;
    emailEnabled: boolean;
    pushEnabled: boolean;
  }>): Promise<NotificationPrefs | null> {
    const data = await fetchJson<{ prefs: NotificationPrefs }>('/api/moat/notification-prefs', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return data?.prefs ?? null;
  },

  async notifyFriendJoin(spaceSlug: string, spaceName?: string): Promise<void> {
    await fetchJson('/api/moat/notify-friend-join', {
      method: 'POST',
      body: JSON.stringify({ spaceSlug, spaceName }),
    });
  },

  async registerNotificationWorker(): Promise<ServiceWorkerRegistration | null> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
    try {
      return await navigator.serviceWorker.register('/sw.js');
    } catch {
      return null;
    }
  },

  async requestOsNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    try {
      return await Notification.requestPermission();
    } catch {
      return 'denied';
    }
  },

  async showOsNotification(title: string, body: string, actionUrl = '/'): Promise<void> {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;
    try {
      const safeUrl = sanitizeClientActionUrl(actionUrl);
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('/sw.js');
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            data: { actionUrl: safeUrl },
            tag: `dreamerize-${Date.now()}`,
          });
          return;
        }
      }
      const n = new Notification(title, { body });
      n.onclick = () => {
        window.focus();
        window.location.href = safeUrl;
      };
    } catch {
      // Ignore browser notification restrictions
    }
  },
};
