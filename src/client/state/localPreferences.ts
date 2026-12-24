import {
  applyProgressionEvent,
  buildProgressionSnapshot,
  createInitialProgressionState,
  isTitleUnlocked,
} from '../../shared/progression/progressionEngine';
import type {
  ApplyProgressionEventResult,
  DailyGoalMinutes,
  ProgressionEvent,
  ProgressionLocale,
  ProgressionSnapshot,
  TitleId,
  UserProgressionState,
} from '../../shared/progression/types';
import { userProgressionStateSchema } from '../../shared/schemas/progressionSchema';

export const PREF_KEYS = {
  localeChosen: 'dreamerize_locale_chosen',
  dailyGoalMinutes: 'dreamerize_daily_goal_minutes',
  lastDisplayName: 'dreamerize_last_display_name',
  lastCharacterId: 'dreamerize_last_character_id',
  lastSpaceSlug: 'dreamerize_last_space_slug',
  guestProgression: 'dreamerize_guest_progression_v1',
  guestEventKeys: 'dreamerize_guest_event_keys_v1',
} as const;

const MAX_GUEST_EVENT_KEYS = 200;

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors (private mode / sandboxed iframe)
  }
  return null;
}

function safeGet(key: string): string | null {
  try {
    return getStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    getStorage()?.setItem(key, value);
  } catch {
    // Ignore quota or security errors
  }
}

export function isLocaleChosen(): boolean {
  return safeGet(PREF_KEYS.localeChosen) === '1';
}

export function markLocaleChosen(): void {
  safeSet(PREF_KEYS.localeChosen, '1');
}

export function parseDailyGoalMinutes(raw: string | null): DailyGoalMinutes {
  if (raw === '5') return 5;
  if (raw === '20') return 20;
  return 10;
}

export function getSavedDailyGoalMinutes(): DailyGoalMinutes {
  return parseDailyGoalMinutes(safeGet(PREF_KEYS.dailyGoalMinutes));
}

export function saveDailyGoalMinutes(minutes: DailyGoalMinutes): void {
  safeSet(PREF_KEYS.dailyGoalMinutes, String(minutes));
}

export function getLastDisplayName(): string | null {
  const val = safeGet(PREF_KEYS.lastDisplayName);
  return val && val.trim().length > 0 ? val.trim() : null;
}

export function saveLastDisplayName(name: string): void {
  const trimmed = name.trim();
  if (trimmed.length > 0) {
    safeSet(PREF_KEYS.lastDisplayName, trimmed.slice(0, 48));
  }
}

export function getLastCharacterId(): string | null {
  const val = safeGet(PREF_KEYS.lastCharacterId);
  return val && val.trim().length > 0 ? val.trim() : null;
}

export function saveLastCharacterId(characterId: string): void {
  const trimmed = characterId.trim();
  if (trimmed.length > 0) {
    safeSet(PREF_KEYS.lastCharacterId, trimmed.slice(0, 64));
  }
}

export function getLastSpaceSlug(): string | null {
  const val = safeGet(PREF_KEYS.lastSpaceSlug);
  return val && val.trim().length > 0 ? val.trim() : null;
}

export function saveLastSpaceSlug(slug: string): void {
  const trimmed = slug.trim();
  if (trimmed.length > 0) {
    safeSet(PREF_KEYS.lastSpaceSlug, trimmed.slice(0, 64));
  }
}

export function loadGuestProgressionState(preferredLocale: ProgressionLocale): UserProgressionState {
  const nowIso = new Date().toISOString();
  const dailyGoalMinutes = getSavedDailyGoalMinutes();
  const raw = safeGet(PREF_KEYS.guestProgression);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const validated = userProgressionStateSchema.safeParse(parsed);
      if (validated.success) {
        return validated.data;
      }
    } catch {
      // Fall back to fresh guest state
    }
  }
  const fresh = createInitialProgressionState('guest', nowIso, {
    dailyGoalMinutes,
    preferredLocale,
  });
  saveGuestProgressionState(fresh);
  return fresh;
}

export function saveGuestProgressionState(state: UserProgressionState): void {
  try {
    safeSet(PREF_KEYS.guestProgression, JSON.stringify(state));
  } catch {
    // Ignore serialization errors
  }
}

export function loadGuestProgressionSnapshot(
  preferredLocale: ProgressionLocale
): ProgressionSnapshot {
  const nowIso = new Date().toISOString();
  const state = loadGuestProgressionState(preferredLocale);
  return buildProgressionSnapshot(state, nowIso);
}

function loadGuestEventKeys(): string[] {
  const raw = safeGet(PREF_KEYS.guestEventKeys);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string');
    }
  } catch {
    // Ignore corrupt key list
  }
  return [];
}

function saveGuestEventKeys(keys: string[]): void {
  const trimmed = keys.slice(-MAX_GUEST_EVENT_KEYS);
  safeSet(PREF_KEYS.guestEventKeys, JSON.stringify(trimmed));
}

export function applyGuestProgressionEvent(
  event: ProgressionEvent,
  preferredLocale: ProgressionLocale
): { result: ApplyProgressionEventResult; snapshot: ProgressionSnapshot; duplicate: boolean } {
  const nowIso = new Date().toISOString();
  const currentState = loadGuestProgressionState(preferredLocale);
  const existingKeys = loadGuestEventKeys();

  if (existingKeys.includes(event.idempotencyKey)) {
    return {
      result: {
        nextState: currentState,
        harmonyDelta: 0,
        promoted: false,
        fromTier: currentState.rankTier,
        toTier: currentState.rankTier,
        newlyUnlockedAchievements: [],
        streakUpdated: false,
        freezeConsumed: false,
      },
      snapshot: buildProgressionSnapshot(currentState, nowIso),
      duplicate: true,
    };
  }

  const result = applyProgressionEvent(currentState, event, nowIso);
  saveGuestProgressionState(result.nextState);
  saveGuestEventKeys([...existingKeys, event.idempotencyKey]);

  return {
    result,
    snapshot: buildProgressionSnapshot(result.nextState, nowIso),
    duplicate: false,
  };
}

export function equipGuestTitle(
  titleId: TitleId,
  preferredLocale: ProgressionLocale
): { ok: boolean; snapshot: ProgressionSnapshot; error?: string } {
  const nowIso = new Date().toISOString();
  const currentState = loadGuestProgressionState(preferredLocale);
  if (!isTitleUnlocked(currentState, titleId)) {
    return {
      ok: false,
      snapshot: buildProgressionSnapshot(currentState, nowIso),
      error: 'Title is not unlocked yet',
    };
  }
  const nextState: UserProgressionState = {
    ...currentState,
    activeTitleId: titleId,
    updatedAt: nowIso,
  };
  saveGuestProgressionState(nextState);
  return {
    ok: true,
    snapshot: buildProgressionSnapshot(nextState, nowIso),
  };
}

export function updateGuestPreferences(
  prefs: { dailyGoalMinutes?: DailyGoalMinutes; preferredLocale?: ProgressionLocale },
  fallbackLocale: ProgressionLocale
): ProgressionSnapshot {
  const nowIso = new Date().toISOString();
  const currentState = loadGuestProgressionState(fallbackLocale);
  const nextGoal = prefs.dailyGoalMinutes ?? currentState.dailyGoalMinutes;
  const nextLocale = prefs.preferredLocale ?? currentState.preferredLocale;
  if (prefs.dailyGoalMinutes !== undefined) {
    saveDailyGoalMinutes(prefs.dailyGoalMinutes);
  }
  const nextState: UserProgressionState = {
    ...currentState,
    dailyGoalMinutes: nextGoal,
    preferredLocale: nextLocale,
    updatedAt: nowIso,
  };
  saveGuestProgressionState(nextState);
  return buildProgressionSnapshot(nextState, nowIso);
}
