import {
  ACCESSORY_OPTIONS,
  CharacterId,
  EmoteId,
  InteractionId,
  SignatureVfxType,
} from '../../../../shared/types/multiplayer';

export type DiscoveryItemKind = 'character' | 'emote' | 'vfx' | 'interaction' | 'mount';
export type PinnedSlotKind = 'emote' | 'vfx' | 'interaction';

export interface PinnedWheelSlot {
  kind: PinnedSlotKind;
  id: EmoteId | SignatureVfxType | InteractionId;
}

export interface DiscoveryPrefs {
  favorites: string[]; // encoded as `${kind}:${id}`
  recent: string[]; // MRU list encoded as `${kind}:${id}`
  pinnedWheel: PinnedWheelSlot[]; // 8 slots for Q radial wheel & bottom quick dock
}

export const DISCOVERY_PREFS_STORAGE_KEY = 'dreamerize_discovery_prefs_v1';

export const DEFAULT_PINNED_WHEEL: PinnedWheelSlot[] = [
  { kind: 'emote', id: 'question' },
  { kind: 'emote', id: 'laugh' },
  { kind: 'emote', id: 'heart' },
  { kind: 'emote', id: 'bonk' },
  { kind: 'interaction', id: 'wave-hi' },
  { kind: 'interaction', id: 'high-five' },
  { kind: 'vfx', id: 'rainbow_stars' },
  { kind: 'interaction', id: 'confetti-pop' },
];

export function makeDiscoveryKey(kind: DiscoveryItemKind, id: string): string {
  return `${kind}:${id}`;
}

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function matchesDiscoveryQuery(query: string, ...fields: Array<string | undefined>): boolean {
  const normQ = normalizeSearchText(query);
  if (!normQ) return true;
  const tokens = normQ.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = normalizeSearchText(fields.filter(Boolean).join(' '));
  return tokens.every((tok) => haystack.includes(tok));
}

function isValidPinnedSlot(slot: unknown): slot is PinnedWheelSlot {
  if (!slot || typeof slot !== 'object') return false;
  const candidate = slot as { kind?: unknown; id?: unknown };
  if (candidate.kind === 'emote' && typeof candidate.id === 'string') {
    return (ACCESSORY_OPTIONS.emotes as readonly string[]).includes(candidate.id);
  }
  if (candidate.kind === 'vfx' && typeof candidate.id === 'string') {
    return (ACCESSORY_OPTIONS.vfx as readonly string[]).includes(candidate.id);
  }
  if (candidate.kind === 'interaction' && typeof candidate.id === 'string') {
    return (ACCESSORY_OPTIONS.interactions as readonly string[]).includes(candidate.id);
  }
  return false;
}

export function loadDiscoveryPrefs(): DiscoveryPrefs {
  const fallback: DiscoveryPrefs = {
    favorites: [],
    recent: [],
    pinnedWheel: DEFAULT_PINNED_WHEEL.map((s) => ({ ...s })),
  };
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(DISCOVERY_PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DiscoveryPrefs>;
    const favorites = Array.isArray(parsed.favorites)
      ? parsed.favorites.filter((x): x is string => typeof x === 'string').slice(0, 64)
      : [];
    const recent = Array.isArray(parsed.recent)
      ? parsed.recent.filter((x): x is string => typeof x === 'string').slice(0, 16)
      : [];
    const rawPins = Array.isArray(parsed.pinnedWheel)
      ? parsed.pinnedWheel.filter(isValidPinnedSlot)
      : [];
    const seen = new Set<string>();
    const validPins: PinnedWheelSlot[] = [];
    for (const pin of rawPins) {
      const k = `${pin.kind}:${pin.id}`;
      if (!seen.has(k)) {
        seen.add(k);
        validPins.push(pin);
      }
    }
    const pinnedWheel =
      validPins.length === 8
        ? validPins
        : [
            ...validPins,
            ...DEFAULT_PINNED_WHEEL.filter(
              (d) => !seen.has(`${d.kind}:${d.id}`)
            ),
          ].slice(0, 8);
    return { favorites, recent, pinnedWheel };
  } catch {
    return fallback;
  }
}

export function saveDiscoveryPrefs(prefs: DiscoveryPrefs): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DISCOVERY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch {}
}

export function toggleFavoritePref(
  prefs: DiscoveryPrefs,
  kind: DiscoveryItemKind,
  id: string
): DiscoveryPrefs {
  const key = makeDiscoveryKey(kind, id);
  const exists = prefs.favorites.includes(key);
  const favorites = exists
    ? prefs.favorites.filter((k) => k !== key)
    : [key, ...prefs.favorites].slice(0, 64);
  return { ...prefs, favorites };
}

export function recordRecentPref(
  prefs: DiscoveryPrefs,
  kind: DiscoveryItemKind,
  id: string
): DiscoveryPrefs {
  const key = makeDiscoveryKey(kind, id);
  const recent = [key, ...prefs.recent.filter((k) => k !== key)].slice(0, 16);
  return { ...prefs, recent };
}

export function pinToWheelPref(
  prefs: DiscoveryPrefs,
  slot: PinnedWheelSlot,
  targetIndex?: number
): DiscoveryPrefs {
  const existingIdx = prefs.pinnedWheel.findIndex(
    (s) => s.kind === slot.kind && s.id === slot.id
  );
  const next = prefs.pinnedWheel.slice();
  if (existingIdx !== -1) {
    next.splice(existingIdx, 1);
  }

  if (typeof targetIndex === 'number' && Number.isFinite(targetIndex)) {
    const clampedIdx = Math.max(0, Math.min(7, Math.round(targetIndex)));
    if (existingIdx === -1 && next.length >= 8) {
      next.splice(clampedIdx, 1, slot);
    } else {
      next.splice(Math.min(clampedIdx, next.length), 0, slot);
    }
    return { ...prefs, pinnedWheel: next.slice(0, 8) };
  }

  next.unshift(slot);
  return { ...prefs, pinnedWheel: next.slice(0, 8) };
}

export function reorderPinnedWheelPref(
  prefs: DiscoveryPrefs,
  fromIndex: number,
  toIndex: number
): DiscoveryPrefs {
  const len = prefs.pinnedWheel.length;
  if (len <= 1) return prefs;
  const from = Math.max(0, Math.min(len - 1, Math.round(fromIndex)));
  const to = Math.max(0, Math.min(len - 1, Math.round(toIndex)));
  if (from === to) return prefs;
  const next = prefs.pinnedWheel.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return { ...prefs, pinnedWheel: next };
}

export function unpinFromWheelPref(
  prefs: DiscoveryPrefs,
  index: number
): DiscoveryPrefs {
  const len = prefs.pinnedWheel.length;
  if (index < 0 || index >= len) return prefs;
  const next = prefs.pinnedWheel.slice();
  next.splice(index, 1);
  for (const fallback of DEFAULT_PINNED_WHEEL) {
    if (next.length >= 8) break;
    if (!next.some((s) => s.kind === fallback.kind && s.id === fallback.id)) {
      next.push({ ...fallback });
    }
  }
  return { ...prefs, pinnedWheel: next.slice(0, 8) };
}

export type DiscoverySelection =
  | { kind: 'character'; id: CharacterId }
  | { kind: 'emote'; id: EmoteId }
  | { kind: 'vfx'; id: SignatureVfxType }
  | { kind: 'interaction'; id: InteractionId };

/** Runs an interval timer that automatically pauses while the browser tab is hidden. */
export function startVisibilityAwareInterval(callback: () => void, intervalMs: number): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let timer: number | null = null;
  const syncTimer = () => {
    const isHidden = typeof document !== 'undefined' && document.hidden;
    if (isHidden) {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
      return;
    }
    if (timer === null) {
      timer = window.setInterval(callback, intervalMs);
    }
  };

  syncTimer();
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', syncTimer);
  }

  return () => {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', syncTimer);
    }
  };
}
