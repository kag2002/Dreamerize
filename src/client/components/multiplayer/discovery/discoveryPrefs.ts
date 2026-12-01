import {
  ACCESSORY_OPTIONS,
  CharacterId,
  EmoteId,
  InteractionId,
  SignatureVfxType,
} from '../../../../shared/types/multiplayer';

export type DiscoveryItemKind = 'character' | 'emote' | 'vfx' | 'interaction' | 'mount';

export interface PinnedWheelSlot {
  kind: 'emote' | 'interaction';
  id: EmoteId | InteractionId;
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
  { kind: 'interaction', id: 'spin-twirl' },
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
    const validPins = Array.isArray(parsed.pinnedWheel)
      ? parsed.pinnedWheel.filter(isValidPinnedSlot)
      : [];
    const pinnedWheel =
      validPins.length === 8
        ? validPins
        : [
            ...validPins,
            ...DEFAULT_PINNED_WHEEL.filter(
              (d) => !validPins.some((v) => v.kind === d.kind && v.id === d.id)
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
  slot: PinnedWheelSlot
): DiscoveryPrefs {
  const existingIdx = prefs.pinnedWheel.findIndex(
    (s) => s.kind === slot.kind && s.id === slot.id
  );
  if (existingIdx !== -1) {
    // Move to slot 0 so user sees immediate prominence
    const next = prefs.pinnedWheel.slice();
    const [picked] = next.splice(existingIdx, 1);
    next.unshift(picked);
    return { ...prefs, pinnedWheel: next };
  }
  const next = [slot, ...prefs.pinnedWheel].slice(0, 8);
  return { ...prefs, pinnedWheel: next };
}

export type DiscoverySelection =
  | { kind: 'character'; id: CharacterId }
  | { kind: 'emote'; id: EmoteId }
  | { kind: 'vfx'; id: SignatureVfxType }
  | { kind: 'interaction'; id: InteractionId };
