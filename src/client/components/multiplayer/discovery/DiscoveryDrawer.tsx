import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Pin,
  Search,
  Sparkles,
  Star,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { getLocomotionMountSpec, LOCOMOTION_MOUNTS } from '../../../../shared/data/locomotionMounts';
import { getCharacterById, PIXEL_CHARACTERS } from '../../../../shared/data/pixelCharacters';
import { getInteractionById, SPIRIT_INTERACTIONS } from '../../../../shared/data/spiritInteractions';
import { ROOM_DICTIONARY } from '../../../../shared/i18n/roomI18n';
import {
  ACCESSORY_OPTIONS,
  CharacterCategory,
  CharacterId,
  EmoteId,
  InteractionCategory,
  InteractionId,
  Locale,
  LocomotionMode,
  MountCategory,
  SignatureVfxType,
} from '../../../../shared/types/multiplayer';
import {
  createCharacterPreviewDataUrl,
  createMountPreviewDataUrl,
  createPixelEmoteDataUrl,
} from '../../../scene/avatars/PixelSpriteBakery';
import {
  DiscoveryItemKind,
  DiscoveryPrefs,
  makeDiscoveryKey,
  matchesDiscoveryQuery,
  PinnedSlotKind,
  PinnedWheelSlot,
  startVisibilityAwareInterval,
} from './discoveryPrefs';
import { LiveVfxInteractionPreview, VFX_ACCENTS } from './LiveVfxInteractionPreview';
import { PinnedSlotBar } from './PinnedSlotBar';
import { useViewportProfile } from '../../../hooks/useViewportProfile';

export interface DiscoveryDrawerProps {
  isOpen: boolean;
  locale: Locale;
  prefs: DiscoveryPrefs;
  activeCharacterId: CharacterId;
  activeLocomotion?: LocomotionMode;
  initialTab?: DiscoveryItemKind;
  onClose: () => void;
  onReturnFocus: () => void;
  onToggleFavorite: (kind: DiscoveryItemKind, id: string) => void;
  onPinToWheel: (
    kind: PinnedSlotKind,
    id: EmoteId | SignatureVfxType | InteractionId
  ) => void;
  onReorderPinned: (fromIndex: number, toIndex: number) => void;
  onUnpinSlot: (index: number) => void;
  onTriggerPinnedSlot: (slot: PinnedWheelSlot) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectEmote: (id: EmoteId) => void;
  onSelectVfx: (id: SignatureVfxType) => void;
  onSelectInteraction: (id: InteractionId) => void;
  onSelectMount: (mode: LocomotionMode) => void;
  onUiHover?: () => void;
  onUiSelect?: () => void;
}

type FilterChip =
  | 'all'
  | 'favorites'
  | 'recent'
  | CharacterCategory
  | InteractionCategory
  | MountCategory;

interface HoveredEntry {
  kind: DiscoveryItemKind;
  id: string;
}

const preventSpaceClick = (e: React.KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === ' ') e.preventDefault();
};

export const DiscoveryDrawer: React.FC<DiscoveryDrawerProps> = ({
  isOpen,
  locale,
  prefs,
  activeCharacterId,
  activeLocomotion = 'walk',
  initialTab,
  onClose,
  onReturnFocus,
  onToggleFavorite,
  onPinToWheel,
  onReorderPinned,
  onUnpinSlot,
  onTriggerPinnedSlot,
  onSelectCharacter,
  onSelectEmote,
  onSelectVfx,
  onSelectInteraction,
  onSelectMount,
  onUiHover,
  onUiSelect,
}) => {
  const t = ROOM_DICTIONARY[locale];
  const { width, isMobile, isMobilePortrait, isMobileLandscape, isCoarsePointer, keyboardInsetPx } =
    useViewportProfile();
  const isTouch = isMobile || isCoarsePointer;
  const isStacked = width < 768 && !isMobileLandscape;
  const enDict = ROOM_DICTIONARY.en;
  const viDict = ROOM_DICTIONARY.vi;

  const [tab, setTab] = useState<DiscoveryItemKind>(initialTab ?? 'character');
  const [filter, setFilter] = useState<FilterChip>('all');
  const [query, setQuery] = useState<string>('');
  const [keepOpen, setKeepOpen] = useState<boolean>(false);
  const [hovered, setHovered] = useState<HoveredEntry | null>(null);
  // Progressive frame-paced catalog rendering (prevents 58 synchronous 64x64 canvas bakes on open)
  const [renderBudget, setRenderBudget] = useState<number>(20);

  const searchRef = useRef<HTMLInputElement | null>(null);
  const lastHoverKeyRef = useRef<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setRenderBudget(20);
    let rafId = 0;
    const step = () => {
      setRenderBudget((prev) => {
        if (prev >= 120) return prev;
        rafId = window.requestAnimationFrame(step);
        return prev + 20;
      });
    };
    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isOpen, tab, filter, query]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTab) {
      setTab(initialTab);
      setFilter('all');
    }
    // Avoid auto-popping the virtual keyboard on touch/mobile devices
    if (isTouch) return;
    const focusTimer = window.setTimeout(() => {
      searchRef.current?.focus();
    }, 20);
    return () => {
      window.clearTimeout(focusTimer);
    };
  }, [isOpen, initialTab, isTouch]);

  const closeAndReturnFocus = () => {
    (document.activeElement as HTMLElement | null)?.blur();
    onClose();
    onReturnFocus();
  };

  const handleHoverItem = (kind: DiscoveryItemKind, id: string) => {
    const key = makeDiscoveryKey(kind, id);
    if (lastHoverKeyRef.current !== key) {
      lastHoverKeyRef.current = key;
      onUiHover?.();
    }
    setHovered({ kind, id });
  };

  const handleActivateItem = (kind: DiscoveryItemKind, id: string) => {
    onUiSelect?.();
    if (kind === 'character') onSelectCharacter(id as CharacterId);
    else if (kind === 'emote') onSelectEmote(id as EmoteId);
    else if (kind === 'vfx') onSelectVfx(id as SignatureVfxType);
    else if (kind === 'mount') onSelectMount(id as LocomotionMode);
    else onSelectInteraction(id as InteractionId);

    (document.activeElement as HTMLElement | null)?.blur();
    if (!keepOpen) {
      onClose();
    }
    onReturnFocus();
  };

  const handleCardSelect = (kind: DiscoveryItemKind, id: string) => {
    if (isTouch && (!hovered || hovered.kind !== kind || hovered.id !== id)) {
      handleHoverItem(kind, id);
      return;
    }
    handleActivateItem(kind, id);
  };

  const favoriteSet = useMemo(() => new Set(prefs.favorites), [prefs.favorites]);
  const pinnedKeySet = useMemo(
    () => new Set(prefs.pinnedWheel.map((s) => makeDiscoveryKey(s.kind, s.id))),
    [prefs.pinnedWheel]
  );
  const recentRank = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < prefs.recent.length; i++) {
      map.set(prefs.recent[i], i);
    }
    return map;
  }, [prefs.recent]);

  const filteredCharacters = useMemo(() => {
    if (!isOpen) return [];
    const list = PIXEL_CHARACTERS.filter((c) => {
      const key = makeDiscoveryKey('character', c.id);
      if (filter === 'favorites' && !favoriteSet.has(key)) return false;
      if (filter === 'recent' && !recentRank.has(key)) return false;
      if (
        (filter === 'meme' || filter === 'mythic' || filter === 'animal' || filter === 'elemental') &&
        c.category !== filter
      ) {
        return false;
      }
      return matchesDiscoveryQuery(
        query,
        c.id,
        c.category,
        enDict.characters[c.id].name,
        enDict.characters[c.id].tagline,
        enDict.characters[c.id].actionName,
        viDict.characters[c.id].name,
        viDict.characters[c.id].tagline,
        viDict.characters[c.id].actionName
      );
    });
    if (filter === 'recent') {
      list.sort(
        (a, b) =>
          (recentRank.get(makeDiscoveryKey('character', a.id)) ?? 999) -
          (recentRank.get(makeDiscoveryKey('character', b.id)) ?? 999)
      );
    }
    return list;
  }, [isOpen, filter, query, favoriteSet, recentRank, enDict, viDict]);

  const filteredEmotes = useMemo(() => {
    if (!isOpen) return [];
    const list = ACCESSORY_OPTIONS.emotes.filter((em) => {
      const key = makeDiscoveryKey('emote', em);
      if (filter === 'favorites' && !favoriteSet.has(key)) return false;
      if (filter === 'recent' && !recentRank.has(key)) return false;
      return matchesDiscoveryQuery(
        query,
        em,
        enDict.options.emotes[em],
        viDict.options.emotes[em]
      );
    });
    if (filter === 'recent') {
      list.sort(
        (a, b) =>
          (recentRank.get(makeDiscoveryKey('emote', a)) ?? 999) -
          (recentRank.get(makeDiscoveryKey('emote', b)) ?? 999)
      );
    }
    return list;
  }, [isOpen, filter, query, favoriteSet, recentRank, enDict, viDict]);

  const filteredVfx = useMemo(() => {
    if (!isOpen) return [];
    const list = ACCESSORY_OPTIONS.vfx.filter((vfxId) => {
      const key = makeDiscoveryKey('vfx', vfxId);
      if (filter === 'favorites' && !favoriteSet.has(key)) return false;
      if (filter === 'recent' && !recentRank.has(key)) return false;
      return matchesDiscoveryQuery(
        query,
        vfxId,
        enDict.vfx[vfxId].name,
        enDict.vfx[vfxId].desc,
        viDict.vfx[vfxId].name,
        viDict.vfx[vfxId].desc
      );
    });
    if (filter === 'recent') {
      list.sort(
        (a, b) =>
          (recentRank.get(makeDiscoveryKey('vfx', a)) ?? 999) -
          (recentRank.get(makeDiscoveryKey('vfx', b)) ?? 999)
      );
    }
    return list;
  }, [isOpen, filter, query, favoriteSet, recentRank, enDict, viDict]);

  const filteredInteractions = useMemo(() => {
    if (!isOpen) return [];
    const list = SPIRIT_INTERACTIONS.filter((spec) => {
      const key = makeDiscoveryKey('interaction', spec.id);
      if (filter === 'favorites' && !favoriteSet.has(key)) return false;
      if (filter === 'recent' && !recentRank.has(key)) return false;
      if (
        (filter === 'solo' || filter === 'social' || filter === 'playful' || filter === 'zen') &&
        spec.category !== filter
      ) {
        return false;
      }
      return matchesDiscoveryQuery(
        query,
        spec.id,
        spec.category,
        enDict.interactions[spec.id].name,
        enDict.interactions[spec.id].desc,
        viDict.interactions[spec.id].name,
        viDict.interactions[spec.id].desc
      );
    });
    if (filter === 'recent') {
      list.sort(
        (a, b) =>
          (recentRank.get(makeDiscoveryKey('interaction', a.id)) ?? 999) -
          (recentRank.get(makeDiscoveryKey('interaction', b.id)) ?? 999)
      );
    }
    return list;
  }, [isOpen, filter, query, favoriteSet, recentRank, enDict, viDict]);

  const filteredMounts = useMemo(() => {
    if (!isOpen) return [];
    const list = LOCOMOTION_MOUNTS.filter((spec) => {
      const key = makeDiscoveryKey('mount', spec.id);
      if (filter === 'favorites' && !favoriteSet.has(key)) return false;
      if (filter === 'recent' && !recentRank.has(key)) return false;
      if (
        (filter === 'flight' || filter === 'meme' || filter === 'ground') &&
        spec.category !== filter
      ) {
        return false;
      }
      return matchesDiscoveryQuery(
        query,
        spec.id,
        spec.category,
        enDict.mounts[spec.id].name,
        enDict.mounts[spec.id].desc,
        enDict.options.locomotion[spec.id],
        viDict.mounts[spec.id].name,
        viDict.mounts[spec.id].desc,
        viDict.options.locomotion[spec.id]
      );
    });
    if (filter === 'recent') {
      list.sort(
        (a, b) =>
          (recentRank.get(makeDiscoveryKey('mount', a.id)) ?? 999) -
          (recentRank.get(makeDiscoveryKey('mount', b.id)) ?? 999)
      );
    }
    return list;
  }, [isOpen, filter, query, favoriteSet, recentRank, enDict, viDict]);

  if (!isOpen) return null;

  const filterChips: FilterChip[] =
    tab === 'character'
      ? ['all', 'favorites', 'recent', 'meme', 'mythic', 'animal', 'elemental']
      : tab === 'interaction'
        ? ['all', 'favorites', 'recent', 'social', 'playful', 'zen', 'solo']
        : tab === 'mount'
          ? ['all', 'favorites', 'recent', 'flight', 'meme', 'ground']
          : ['all', 'favorites', 'recent'];

  const hasQuery = query.trim().length > 0;
  const hoveredVisible =
    hovered !== null &&
    hovered.kind === tab &&
    ((tab === 'character' && filteredCharacters.some((c) => c.id === hovered.id)) ||
      (tab === 'mount' && filteredMounts.some((m) => m.id === hovered.id)) ||
      (tab === 'emote' && filteredEmotes.includes(hovered.id as EmoteId)) ||
      (tab === 'vfx' && filteredVfx.includes(hovered.id as SignatureVfxType)) ||
      (tab === 'interaction' && filteredInteractions.some((i) => i.id === hovered.id)));

  const activePreview: HoveredEntry | null =
    hoveredVisible && hovered
      ? hovered
      : tab === 'character'
        ? filteredCharacters[0]
          ? { kind: 'character', id: filteredCharacters[0].id }
          : !hasQuery
            ? { kind: 'character', id: activeCharacterId }
            : null
        : tab === 'emote' && filteredEmotes[0]
          ? { kind: 'emote', id: filteredEmotes[0] }
          : tab === 'vfx' && filteredVfx[0]
            ? { kind: 'vfx', id: filteredVfx[0] }
            : tab === 'mount'
              ? filteredMounts[0]
                ? { kind: 'mount', id: filteredMounts[0].id }
                : !hasQuery
                  ? { kind: 'mount', id: activeLocomotion }
                  : null
              : tab === 'interaction' && filteredInteractions[0]
                ? { kind: 'interaction', id: filteredInteractions[0].id }
                : null;

  return (
    <div
      data-testid="discovery-drawer-backdrop"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeAndReturnFocus();
        }
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          closeAndReturnFocus();
        } else if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          closeAndReturnFocus();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 75,
        background: 'rgba(2, 6, 23, 0.56)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: isMobile ? 'max(0.4rem, env(safe-area-inset-top))' : '1rem',
        paddingBottom:
          keyboardInsetPx > 0
            ? `${keyboardInsetPx + 6}px`
            : isMobile
              ? 'max(0.4rem, env(safe-area-inset-bottom))'
              : '1rem',
        paddingLeft: isMobile ? 'max(0.4rem, env(safe-area-inset-left))' : '1rem',
        paddingRight: isMobile ? 'max(0.4rem, env(safe-area-inset-right))' : '1rem',
        pointerEvents: 'auto',
      }}
    >
      <div
        data-testid="discovery-drawer"
        role="dialog"
        aria-label={t.discovery.title}
        style={{
          width: isMobile ? '100%' : 'min(940px, 96vw)',
          maxHeight: isMobile
            ? keyboardInsetPx > 0
              ? `calc(100dvh - ${keyboardInsetPx + 14}px)`
              : '94dvh'
            : 'min(640px, 88dvh)',
          borderRadius: isMobile ? '16px' : '20px',
          background: 'rgba(10, 15, 29, 0.94)',
          border: '1px solid rgba(148, 163, 184, 0.28)',
          boxShadow: '0 28px 70px rgba(0, 0, 0, 0.65)',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header + Search Bar */}
        <div
          style={{
            padding: isMobile ? '0.6rem 0.8rem' : '0.85rem 1.1rem',
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: isMobile ? '0.45rem' : '0.65rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Sparkles size={16} color="#38bdf8" />
              <span style={{ fontSize: isMobile ? '0.9rem' : '0.98rem', fontWeight: 800 }}>
                {t.discovery.title}
              </span>
              {!isTouch && (
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    padding: '0.12rem 0.42rem',
                    borderRadius: '999px',
                    background: 'rgba(56, 189, 248, 0.18)',
                    color: '#bae6fd',
                  }}
                >
                  Tab
                </span>
              )}
            </div>
            {!isMobileLandscape && (
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '0.12rem' }}>
                {t.discovery.subtitle}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              flex: isMobilePortrait ? '1 1 100%' : '1 1 260px',
              maxWidth: isMobilePortrait ? 'none' : '390px',
            }}
          >
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: '0.42rem',
                padding: isTouch ? '0.45rem 0.68rem' : '0.38rem 0.65rem',
                minHeight: isTouch ? '44px' : undefined,
                boxSizing: 'border-box',
                borderRadius: '11px',
                background: 'rgba(2, 6, 23, 0.78)',
                border: '1px solid rgba(56, 189, 248, 0.38)',
              }}
            >
              <Search size={14} color="#7dd3fc" />
              <input
                ref={searchRef}
                type="text"
                data-testid="discovery-search-input"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHovered(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    closeAndReturnFocus();
                  } else if (e.key === 'Enter' && activePreview) {
                    e.preventDefault();
                    e.stopPropagation();
                    handleActivateItem(activePreview.kind, activePreview.id);
                  }
                }}
                placeholder={t.discovery.searchPlaceholder}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#f8fafc',
                  fontSize: isTouch ? '16px' : '0.8rem',
                }}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery('');
                    setHovered(null);
                    if (!isTouch) searchRef.current?.focus();
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: isTouch ? '6px' : 0,
                    display: 'inline-flex',
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              type="button"
              data-testid="discovery-close-btn"
              onKeyDown={preventSpaceClick}
              onClick={closeAndReturnFocus}
              style={{
                width: isTouch ? '44px' : '32px',
                height: isTouch ? '44px' : '32px',
                flexShrink: 0,
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.24)',
                background: 'rgba(255, 255, 255, 0.06)',
                color: '#cbd5e1',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Category Tabs & Quick Filters */}
        <div
          style={{
            padding: isMobile ? '0.45rem 0.8rem' : '0.55rem 1.1rem',
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.45rem',
            background: 'rgba(15, 23, 42, 0.45)',
          }}
        >
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {(
              [
                {
                  id: 'character',
                  total: PIXEL_CHARACTERS.length,
                  matchCount: filteredCharacters.length,
                  title: t.discovery.tabs.characters,
                },
                {
                  id: 'mount',
                  total: LOCOMOTION_MOUNTS.length,
                  matchCount: filteredMounts.length,
                  title: t.discovery.tabs.mounts,
                },
                {
                  id: 'emote',
                  total: ACCESSORY_OPTIONS.emotes.length,
                  matchCount: filteredEmotes.length,
                  title: t.discovery.tabs.emotes,
                },
                {
                  id: 'vfx',
                  total: ACCESSORY_OPTIONS.vfx.length,
                  matchCount: filteredVfx.length,
                  title: t.discovery.tabs.vfx,
                },
                {
                  id: 'interaction',
                  total: SPIRIT_INTERACTIONS.length,
                  matchCount: filteredInteractions.length,
                  title: t.discovery.tabs.interactions,
                },
              ] as const
            ).map((entry) => {
              const active = tab === entry.id;
              const shownCount = hasQuery ? entry.matchCount : entry.total;
              return (
                <button
                  key={entry.id}
                  type="button"
                  data-testid={`discovery-tab-${entry.id}`}
                  onKeyDown={preventSpaceClick}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setTab(entry.id);
                    setFilter('all');
                    setHovered(null);
                  }}
                  style={{
                    padding: '0.34rem 0.72rem',
                    borderRadius: '10px',
                    border: active
                      ? '1px solid rgba(56, 189, 248, 0.75)'
                      : '1px solid rgba(148, 163, 184, 0.2)',
                    background: active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                    color: active ? '#e0f2fe' : '#cbd5e1',
                    opacity: hasQuery && !active && entry.matchCount === 0 ? 0.55 : 1,
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {`${entry.title} (${shownCount})`}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '0.28rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {filterChips.map((chip) => {
              const active = filter === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  data-testid={`discovery-filter-${chip}`}
                  onKeyDown={preventSpaceClick}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setFilter(chip);
                    setHovered(null);
                  }}
                  style={{
                    padding: '0.24rem 0.54rem',
                    borderRadius: '999px',
                    border: active
                      ? '1px solid rgba(251, 191, 36, 0.75)'
                      : '1px solid rgba(148, 163, 184, 0.18)',
                    background: active ? 'rgba(251, 191, 36, 0.18)' : 'rgba(255, 255, 255, 0.04)',
                    color: active ? '#fde68a' : '#94a3b8',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.22rem',
                  }}
                >
                  {chip === 'favorites' && <Star size={10} />}
                  {chip === 'recent' && <Clock size={10} />}
                  <span>{t.discovery.filters[chip]}</span>
                </button>
              );
            })}

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.28rem',
                fontSize: '0.68rem',
                color: '#94a3b8',
                marginLeft: '0.35rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={keepOpen}
                onChange={(e) => {
                  setKeepOpen(e.target.checked);
                  e.currentTarget.blur();
                }}
              />
              <span>{t.discovery.keepOpenLabel}</span>
            </label>
          </div>
        </div>

        {/* Main Content: Scrollable Item Grid + Live Pixel Preview (stacks cleanly on < 768px portrait) */}
        <div
          style={{
            display: isStacked ? 'flex' : 'grid',
            flexDirection: isStacked ? 'column-reverse' : undefined,
            gridTemplateColumns: isStacked
              ? undefined
              : isMobileLandscape
                ? 'minmax(0, 1fr) 210px'
                : 'minmax(0, 1fr) 248px',
            flex: 1,
            minHeight: isMobile ? 0 : '300px',
            overflow: 'hidden',
          }}
        >
          {/* Left: Item Grid + Draggable Pinned Strip */}
          <div
            style={{
              flex: isStacked ? 1 : undefined,
              minHeight: 0,
              padding: isMobile ? '0.65rem 0.75rem' : '0.85rem 1rem',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              display: 'grid',
              gridTemplateColumns: isMobilePortrait
                ? 'repeat(2, minmax(0, 1fr))'
                : 'repeat(auto-fill, minmax(144px, 1fr))',
              gap: '0.58rem',
              alignContent: 'start',
            }}
          >
            {(tab === 'emote' || tab === 'vfx' || tab === 'interaction') && (
              <div style={{ gridColumn: '1 / -1', marginBottom: '0.2rem' }}>
                <PinnedSlotBar
                  slots={prefs.pinnedWheel}
                  locale={locale}
                  compact
                  onTriggerSlot={(slot) => {
                    onTriggerPinnedSlot(slot);
                    (document.activeElement as HTMLElement | null)?.blur();
                    if (!keepOpen) onClose();
                    onReturnFocus();
                  }}
                  onReorder={onReorderPinned}
                  onUnpin={onUnpinSlot}
                  onUiHover={onUiHover}
                  onReturnFocus={keepOpen ? undefined : onReturnFocus}
                />
              </div>
            )}
            {tab === 'character' &&
              filteredCharacters.slice(0, renderBudget).map((char) => {
                const fav = favoriteSet.has(makeDiscoveryKey('character', char.id));
                const isEquipped = char.id === activeCharacterId;
                const isPreviewed = activePreview?.kind === 'character' && activePreview.id === char.id;
                const info = t.characters[char.id];
                return (
                  <div
                    key={char.id}
                    data-testid={`discovery-item-character-${char.id}`}
                    onMouseEnter={() => handleHoverItem('character', char.id)}
                    onClick={() => handleCardSelect('character', char.id)}
                    style={{
                      position: 'relative',
                      padding: '0.58rem 0.5rem',
                      borderRadius: '13px',
                      border: isEquipped
                        ? `1.5px solid ${char.accentColor}`
                        : isPreviewed
                          ? '1.5px solid rgba(56, 189, 248, 0.78)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                      background: isEquipped
                        ? 'rgba(56, 189, 248, 0.14)'
                        : isPreviewed
                          ? 'rgba(30, 41, 59, 0.85)'
                          : 'rgba(15, 23, 42, 0.65)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.32rem',
                      textAlign: 'center',
                    }}
                  >
                    <button
                      type="button"
                      aria-label={t.discovery.favoriteBtn}
                      onKeyDown={preventSpaceClick}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        onToggleFavorite('character', char.id);
                      }}
                      style={{
                        position: 'absolute',
                        top: '0.2rem',
                        right: '0.2rem',
                        border: 'none',
                        background: 'transparent',
                        color: fav ? '#fbbf24' : '#64748b',
                        cursor: 'pointer',
                        padding: isTouch ? '0.45rem' : '0.1rem',
                      }}
                    >
                      <Star size={13} fill={fav ? '#fbbf24' : 'none'} />
                    </button>
                    <img
                      src={createCharacterPreviewDataUrl(char.id, false, 0)}
                      alt={info.name}
                      width={52}
                      height={52}
                      style={{ width: 52, height: 52, imageRendering: 'pixelated', objectFit: 'contain' }}
                    />
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#f8fafc' }}>
                      {info.name}
                    </div>
                    <div style={{ fontSize: '0.64rem', color: char.accentColor, fontWeight: 600 }}>
                      {info.actionName}
                    </div>
                  </div>
                );
              })}

            {tab === 'emote' &&
              filteredEmotes.slice(0, renderBudget).map((emId) => {
                const fav = favoriteSet.has(makeDiscoveryKey('emote', emId));
                const pinned = pinnedKeySet.has(makeDiscoveryKey('emote', emId));
                const isPreviewed = activePreview?.kind === 'emote' && activePreview.id === emId;
                return (
                  <div
                    key={emId}
                    data-testid={`discovery-item-emote-${emId}`}
                    onMouseEnter={() => handleHoverItem('emote', emId)}
                    onClick={() => handleCardSelect('emote', emId)}
                    style={{
                      position: 'relative',
                      padding: '0.65rem 0.5rem',
                      borderRadius: '13px',
                      border: isPreviewed
                        ? '1.5px solid rgba(56, 189, 248, 0.82)'
                        : pinned
                          ? '1px solid rgba(56, 189, 248, 0.55)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                      background: isPreviewed ? 'rgba(30, 41, 59, 0.85)' : 'rgba(15, 23, 42, 0.65)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.35rem',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ position: 'absolute', top: '0.32rem', right: '0.32rem', display: 'flex', gap: '0.18rem' }}>
                      <button
                        type="button"
                        title={t.discovery.pinBtn}
                        onKeyDown={preventSpaceClick}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onPinToWheel('emote', emId);
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: pinned ? '#38bdf8' : '#64748b',
                          cursor: 'pointer',
                          padding: '0.1rem',
                        }}
                      >
                        <Pin size={12} />
                      </button>
                      <button
                        type="button"
                        title={t.discovery.favoriteBtn}
                        onKeyDown={preventSpaceClick}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onToggleFavorite('emote', emId);
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: fav ? '#fbbf24' : '#64748b',
                          cursor: 'pointer',
                          padding: '0.1rem',
                        }}
                      >
                        <Star size={12} fill={fav ? '#fbbf24' : 'none'} />
                      </button>
                    </div>
                    <img
                      src={createPixelEmoteDataUrl(emId, 0)}
                      alt={t.options.emotes[emId]}
                      width={42}
                      height={42}
                      style={{ width: 42, height: 42, imageRendering: 'pixelated', objectFit: 'contain' }}
                    />
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#f8fafc' }}>
                      {t.options.emotes[emId]}
                    </div>
                  </div>
                );
              })}

            {tab === 'vfx' &&
              filteredVfx.map((vfxId) => {
                const fav = favoriteSet.has(makeDiscoveryKey('vfx', vfxId));
                const pinned = pinnedKeySet.has(makeDiscoveryKey('vfx', vfxId));
                const isPreviewed = activePreview?.kind === 'vfx' && activePreview.id === vfxId;
                const accent = VFX_ACCENTS[vfxId] ?? '#38bdf8';
                const info = t.vfx[vfxId];
                return (
                  <div
                    key={vfxId}
                    data-testid={`discovery-item-vfx-${vfxId}`}
                    onMouseEnter={() => handleHoverItem('vfx', vfxId)}
                    onClick={() => handleCardSelect('vfx', vfxId)}
                    style={{
                      position: 'relative',
                      padding: '0.72rem 0.6rem',
                      borderRadius: '13px',
                      border: isPreviewed
                        ? '1.5px solid rgba(56, 189, 248, 0.82)'
                        : pinned
                          ? `1.5px solid ${accent}`
                          : `1px solid ${accent}44`,
                      background: isPreviewed ? 'rgba(30, 41, 59, 0.85)' : 'rgba(15, 23, 42, 0.68)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.28rem',
                    }}
                  >
                    <div style={{ position: 'absolute', top: '0.32rem', right: '0.32rem', display: 'flex', gap: '0.18rem' }}>
                      <button
                        type="button"
                        data-testid={`discovery-pin-vfx-${vfxId}`}
                        title={t.discovery.pinBtn}
                        onKeyDown={preventSpaceClick}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onPinToWheel('vfx', vfxId);
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: pinned ? '#38bdf8' : '#64748b',
                          cursor: 'pointer',
                          padding: '0.1rem',
                        }}
                      >
                        <Pin size={12} />
                      </button>
                      <button
                        type="button"
                        title={t.discovery.favoriteBtn}
                        onKeyDown={preventSpaceClick}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onToggleFavorite('vfx', vfxId);
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: fav ? '#fbbf24' : '#64748b',
                          cursor: 'pointer',
                          padding: '0.1rem',
                        }}
                      >
                        <Star size={12} fill={fav ? '#fbbf24' : 'none'} />
                      </button>
                    </div>
                    <div
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '9px',
                        background: `${accent}24`,
                        border: `1px solid ${accent}66`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: accent,
                      }}
                    >
                      <Wand2 size={15} />
                    </div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#f8fafc' }}>
                      {info.name}
                    </div>
                    <div style={{ fontSize: '0.65rem', color: '#94a3b8', lineHeight: 1.35 }}>
                      {info.desc}
                    </div>
                  </div>
                );
              })}

            {tab === 'interaction' &&
              filteredInteractions.map((spec) => {
                const fav = favoriteSet.has(makeDiscoveryKey('interaction', spec.id));
                const pinned = pinnedKeySet.has(makeDiscoveryKey('interaction', spec.id));
                const isPreviewed = activePreview?.kind === 'interaction' && activePreview.id === spec.id;
                const info = t.interactions[spec.id];
                return (
                  <div
                    key={spec.id}
                    data-testid={`discovery-item-interaction-${spec.id}`}
                    onMouseEnter={() => handleHoverItem('interaction', spec.id)}
                    onClick={() => handleCardSelect('interaction', spec.id)}
                    style={{
                      position: 'relative',
                      padding: '0.72rem 0.6rem',
                      borderRadius: '13px',
                      border: isPreviewed
                        ? '1.5px solid rgba(56, 189, 248, 0.82)'
                        : `1px solid ${spec.accentColor}44`,
                      background: isPreviewed ? 'rgba(30, 41, 59, 0.85)' : 'rgba(15, 23, 42, 0.68)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.28rem',
                    }}
                  >
                    <div style={{ position: 'absolute', top: '0.32rem', right: '0.32rem', display: 'flex', gap: '0.18rem' }}>
                      <button
                        type="button"
                        title={t.discovery.pinBtn}
                        onKeyDown={preventSpaceClick}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onPinToWheel('interaction', spec.id);
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: pinned ? '#38bdf8' : '#64748b',
                          cursor: 'pointer',
                          padding: '0.1rem',
                        }}
                      >
                        <Pin size={12} />
                      </button>
                      <button
                        type="button"
                        title={t.discovery.favoriteBtn}
                        onKeyDown={preventSpaceClick}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onToggleFavorite('interaction', spec.id);
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: fav ? '#fbbf24' : '#64748b',
                          cursor: 'pointer',
                          padding: '0.1rem',
                        }}
                      >
                        <Star size={12} fill={fav ? '#fbbf24' : 'none'} />
                      </button>
                    </div>
                    <div
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '9px',
                        background: `${spec.accentColor}24`,
                        border: `1px solid ${spec.accentColor}66`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: spec.accentColor,
                      }}
                    >
                      <Zap size={15} />
                    </div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#f8fafc' }}>
                      {info.name}
                    </div>
                    <div style={{ fontSize: '0.65rem', color: '#94a3b8', lineHeight: 1.35 }}>
                      {info.desc}
                    </div>
                  </div>
                );
              })}

            {tab === 'mount' &&
              filteredMounts.map((spec) => {
                const fav = favoriteSet.has(makeDiscoveryKey('mount', spec.id));
                const isEquipped = spec.id === activeLocomotion;
                const isPreviewed = activePreview?.kind === 'mount' && activePreview.id === spec.id;
                const info = t.mounts[spec.id];
                return (
                  <div
                    key={spec.id}
                    data-testid={`discovery-item-mount-${spec.id}`}
                    onMouseEnter={() => handleHoverItem('mount', spec.id)}
                    onClick={() => handleCardSelect('mount', spec.id)}
                    style={{
                      position: 'relative',
                      padding: '0.58rem 0.5rem',
                      borderRadius: '13px',
                      border: isEquipped
                        ? `1.5px solid ${spec.accentColor}`
                        : isPreviewed
                          ? '1.5px solid rgba(56, 189, 248, 0.82)'
                          : `1px solid ${spec.accentColor}44`,
                      background: isEquipped
                        ? `${spec.accentColor}26`
                        : isPreviewed
                          ? 'rgba(30, 41, 59, 0.85)'
                          : 'rgba(15, 23, 42, 0.65)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.28rem',
                      textAlign: 'center',
                    }}
                  >
                    <button
                      type="button"
                      aria-label={t.discovery.favoriteBtn}
                      onKeyDown={preventSpaceClick}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        onToggleFavorite('mount', spec.id);
                      }}
                      style={{
                        position: 'absolute',
                        top: '0.2rem',
                        right: '0.2rem',
                        border: 'none',
                        background: 'transparent',
                        color: fav ? '#fbbf24' : '#64748b',
                        cursor: 'pointer',
                        padding: isTouch ? '0.45rem' : '0.1rem',
                      }}
                    >
                      <Star size={13} fill={fav ? '#fbbf24' : 'none'} />
                    </button>
                    <span
                      style={{
                        position: 'absolute',
                        top: '0.32rem',
                        left: '0.4rem',
                        fontSize: '0.78rem',
                      }}
                    >
                      {spec.icon}
                    </span>
                    <img
                      src={createMountPreviewDataUrl(activeCharacterId, spec.id, 0)}
                      alt={info.name}
                      width={54}
                      height={54}
                      style={{ width: 54, height: 54, imageRendering: 'pixelated', objectFit: 'contain' }}
                    />
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#f8fafc' }}>
                      {info.name}
                    </div>
                    <div style={{ fontSize: '0.62rem', color: spec.accentColor, fontWeight: 700 }}>
                      {spec.autoFloat ? t.discovery.mountFlightBadge : t.discovery.mountGroundBadge} • ×
                      {spec.speedMultiplier.toFixed(2)}
                    </div>
                  </div>
                );
              })}

            {((tab === 'character' && filteredCharacters.length === 0) ||
              (tab === 'mount' && filteredMounts.length === 0) ||
              (tab === 'emote' && filteredEmotes.length === 0) ||
              (tab === 'vfx' && filteredVfx.length === 0) ||
              (tab === 'interaction' && filteredInteractions.length === 0)) && (
              <div
                style={{
                  gridColumn: '1 / -1',
                  padding: '2.5rem 1rem',
                  textAlign: 'center',
                  color: '#94a3b8',
                  fontSize: '0.82rem',
                }}
              >
                {t.discovery.emptyState}
              </div>
            )}
          </div>

          {/* Right (or Top Compact Strip on Mobile Portrait): Live Pixel Preview Pane */}
          <div
            data-testid="discovery-live-preview"
            style={{
              borderLeft: isStacked ? 'none' : '1px solid rgba(148, 163, 184, 0.16)',
              borderBottom: isStacked ? '1px solid rgba(148, 163, 184, 0.16)' : 'none',
              background: 'rgba(2, 6, 23, 0.5)',
              padding: isStacked ? '0.55rem 0.75rem' : isMobileLandscape ? '0.55rem 0.65rem' : '0.9rem',
              display: 'flex',
              flexDirection: isStacked ? 'row' : 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: isStacked ? '0.65rem' : '0.55rem',
              textAlign: isStacked ? 'left' : 'center',
              flexShrink: 0,
              overflowY: isMobileLandscape ? 'auto' : undefined,
            }}
          >
            {!isStacked && (
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#7dd3fc', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {t.discovery.previewTitle}
              </div>
            )}

            {activePreview ? (
              <LivePreviewContent
                entry={activePreview}
                activeCharacterId={activeCharacterId}
                locale={locale}
                compactHorizontal={isStacked}
                onActivate={() => handleActivateItem(activePreview.kind, activePreview.id)}
              />
            ) : (
              <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                {t.discovery.hoverPrompt}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const LivePreviewContent: React.FC<{
  entry: HoveredEntry;
  activeCharacterId: CharacterId;
  locale: Locale;
  compactHorizontal?: boolean;
  onActivate: () => void;
}> = ({ entry, activeCharacterId, locale, compactHorizontal = false, onActivate }) => {
  const t = ROOM_DICTIONARY[locale];
  const [animStep, setAnimStep] = useState<number>(0);
  const needsFrameTicker =
    entry.kind === 'character' || entry.kind === 'emote' || entry.kind === 'mount';

  useEffect(() => {
    if (!needsFrameTicker) return;
    return startVisibilityAwareInterval(() => {
      setAnimStep((prev) => (prev === 0 ? 1 : 0));
    }, 260);
  }, [needsFrameTicker]);

  const boxSize = compactHorizontal ? 62 : 132;
  const spriteSize = compactHorizontal ? 50 : 108;
  const ctaStyle = (borderColor: string, bg: string): React.CSSProperties => ({
    width: compactHorizontal ? 'auto' : '100%',
    flexShrink: 0,
    padding: compactHorizontal ? '0.5rem 0.78rem' : '0.5rem',
    minHeight: compactHorizontal ? '40px' : undefined,
    borderRadius: '11px',
    border: `1px solid ${borderColor}`,
    background: bg,
    color: '#f8fafc',
    fontSize: '0.76rem',
    fontWeight: 700,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  if (entry.kind === 'character') {
    const charId = entry.id as CharacterId;
    const spec = getCharacterById(charId);
    const info = t.characters[charId];
    return (
      <>
        <div
          style={{
            width: `${boxSize}px`,
            height: `${boxSize}px`,
            flexShrink: 0,
            borderRadius: compactHorizontal ? '12px' : '18px',
            background: 'radial-gradient(circle, rgba(56, 189, 248, 0.16), rgba(15, 23, 42, 0.9))',
            border: `1.5px solid ${spec.accentColor}77`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <img
            src={createCharacterPreviewDataUrl(charId, animStep === 1, animStep)}
            alt={info.name}
            width={spriteSize}
            height={spriteSize}
            style={{ width: spriteSize, height: spriteSize, imageRendering: 'pixelated', objectFit: 'contain' }}
          />
        </div>
        <div style={{ flex: compactHorizontal ? 1 : undefined, minWidth: 0 }}>
          <div style={{ fontSize: compactHorizontal ? '0.84rem' : '0.92rem', fontWeight: 800, color: '#f8fafc' }}>{info.name}</div>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: spec.accentColor, marginTop: '0.1rem' }}>
            {info.actionName}
          </div>
          {!compactHorizontal && (
            <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.28rem', lineHeight: 1.4 }}>
              {info.tagline}
            </div>
          )}
        </div>
        <button
          type="button"
          onKeyDown={preventSpaceClick}
          onClick={onActivate}
          style={ctaStyle(spec.accentColor, `${spec.accentColor}30`)}
        >
          {t.discovery.applyCharacter}
        </button>
      </>
    );
  }

  if (entry.kind === 'emote') {
    const emoteId = entry.id as EmoteId;
    const emoteBox = compactHorizontal ? 58 : 118;
    const emoteImg = compactHorizontal ? 44 : 84;
    return (
      <>
        <div
          style={{
            width: `${emoteBox}px`,
            height: `${emoteBox}px`,
            flexShrink: 0,
            borderRadius: compactHorizontal ? '12px' : '18px',
            background: 'rgba(15, 23, 42, 0.9)',
            border: '1.5px solid rgba(56, 189, 248, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <img
            src={createPixelEmoteDataUrl(emoteId, animStep)}
            alt={t.options.emotes[emoteId]}
            width={emoteImg}
            height={emoteImg}
            style={{ width: emoteImg, height: emoteImg, imageRendering: 'pixelated', objectFit: 'contain' }}
          />
        </div>
        <div style={{ flex: compactHorizontal ? 1 : undefined, minWidth: 0 }}>
          <div style={{ fontSize: compactHorizontal ? '0.84rem' : '0.92rem', fontWeight: 800, color: '#f8fafc' }}>
            {t.options.emotes[emoteId]}
          </div>
          {!compactHorizontal && (
            <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: '0.2rem' }}>
              24×24 Pixel Art • 2-Frame
            </div>
          )}
        </div>
        <button
          type="button"
          onKeyDown={preventSpaceClick}
          onClick={onActivate}
          style={ctaStyle('rgba(56, 189, 248, 0.7)', 'rgba(56, 189, 248, 0.24)')}
        >
          {t.discovery.triggerEmote}
        </button>
      </>
    );
  }

  if (entry.kind === 'vfx') {
    const vfxId = entry.id as SignatureVfxType;
    const accent = VFX_ACCENTS[vfxId] ?? '#38bdf8';
    const info = t.vfx[vfxId];
    const vfxBox = compactHorizontal ? 60 : 126;
    return (
      <>
        <div
          style={{
            width: `${vfxBox}px`,
            height: `${vfxBox}px`,
            flexShrink: 0,
            borderRadius: compactHorizontal ? '12px' : '18px',
            background: `radial-gradient(circle, ${accent}26, rgba(15, 23, 42, 0.94))`,
            border: `1.5px solid ${accent}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          <LiveVfxInteractionPreview
            mode="vfx"
            vfxId={vfxId}
            characterId={activeCharacterId}
            size={compactHorizontal ? 54 : 116}
          />
        </div>
        <div style={{ flex: compactHorizontal ? 1 : undefined, minWidth: 0 }}>
          <div style={{ fontSize: compactHorizontal ? '0.84rem' : '0.92rem', fontWeight: 800, color: '#f8fafc' }}>{info.name}</div>
          {!compactHorizontal && (
            <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.24rem', lineHeight: 1.4 }}>
              {info.desc}
            </div>
          )}
        </div>
        <button
          type="button"
          onKeyDown={preventSpaceClick}
          onClick={onActivate}
          style={ctaStyle(accent, `${accent}2c`)}
        >
          {t.discovery.triggerVfx}
        </button>
      </>
    );
  }

  if (entry.kind === 'mount') {
    const mountId = entry.id as LocomotionMode;
    const spec = getLocomotionMountSpec(mountId);
    const info = t.mounts[mountId];
    return (
      <>
        <div
          style={{
            width: `${boxSize}px`,
            height: `${boxSize}px`,
            flexShrink: 0,
            borderRadius: compactHorizontal ? '12px' : '18px',
            background: `radial-gradient(circle, ${spec.accentColor}2e, rgba(15, 23, 42, 0.92))`,
            border: `1.5px solid ${spec.accentColor}88`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <img
            src={createMountPreviewDataUrl(activeCharacterId, mountId, animStep)}
            alt={info.name}
            width={spriteSize}
            height={spriteSize}
            style={{ width: spriteSize, height: spriteSize, imageRendering: 'pixelated', objectFit: 'contain' }}
          />
        </div>
        <div style={{ flex: compactHorizontal ? 1 : undefined, minWidth: 0 }}>
          <div style={{ fontSize: compactHorizontal ? '0.84rem' : '0.92rem', fontWeight: 800, color: '#f8fafc' }}>
            {spec.icon} {info.name}
          </div>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, color: spec.accentColor, marginTop: '0.1rem' }}>
            {spec.autoFloat ? t.discovery.mountFlightBadge : t.discovery.mountGroundBadge} • ×
            {spec.speedMultiplier.toFixed(2)}
          </div>
          {!compactHorizontal && (
            <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.26rem', lineHeight: 1.4 }}>
              {info.desc}
            </div>
          )}
        </div>
        <button
          type="button"
          onKeyDown={preventSpaceClick}
          onClick={onActivate}
          style={ctaStyle(spec.accentColor, `${spec.accentColor}30`)}
        >
          {t.discovery.applyMount}
        </button>
      </>
    );
  }

  const interId = entry.id as InteractionId;
  const spec = getInteractionById(interId);
  const info = t.interactions[interId];
  const interBox = compactHorizontal ? 60 : 126;
  return (
    <>
      <div
        style={{
          width: `${interBox}px`,
          height: `${interBox}px`,
          flexShrink: 0,
          borderRadius: compactHorizontal ? '12px' : '18px',
          background: `radial-gradient(circle, ${spec.accentColor}26, rgba(15, 23, 42, 0.94))`,
          border: `1.5px solid ${spec.accentColor}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <LiveVfxInteractionPreview
          mode="interaction"
          vfxId={spec.defaultVfx}
          interactionId={interId}
          characterId={activeCharacterId}
          size={compactHorizontal ? 54 : 116}
        />
      </div>
      <div style={{ flex: compactHorizontal ? 1 : undefined, minWidth: 0 }}>
        <div style={{ fontSize: compactHorizontal ? '0.84rem' : '0.92rem', fontWeight: 800, color: '#f8fafc' }}>{info.name}</div>
        <div style={{ fontSize: '0.66rem', color: spec.accentColor, fontWeight: 700, marginTop: '0.1rem' }}>
          +{spec.vibeBonus} Vibe {spec.radius > 0 ? `• ${spec.radius}m` : ''}
        </div>
        {!compactHorizontal && (
          <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.24rem', lineHeight: 1.4 }}>
            {info.desc}
          </div>
        )}
      </div>
      <button
        type="button"
        onKeyDown={preventSpaceClick}
        onClick={onActivate}
        style={ctaStyle(spec.accentColor, `${spec.accentColor}2c`)}
      >
        {t.discovery.triggerAction}
      </button>
    </>
  );
};
