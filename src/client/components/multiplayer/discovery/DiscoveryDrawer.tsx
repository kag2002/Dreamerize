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
} from './discoveryPrefs';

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
  onPinToWheel: (kind: 'emote' | 'interaction', id: EmoteId | InteractionId) => void;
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

const VFX_ACCENTS: Record<SignatureVfxType, string> = {
  question: '#fde047',
  fire_wheelie: '#f97316',
  knife_rage: '#ef4444',
  tangerine_onsen: '#38bdf8',
  bonk_wave: '#facc15',
  bongo_notes: '#f43f5e',
  rainbow_stars: '#34d399',
  dragon_orb: '#60a5fa',
  sakura_tails: '#f472b6',
  phoenix_flame: '#fb7185',
  gold_coins: '#fbbf24',
  holo_scan: '#22d3ee',
  sadge_rain: '#38bdf8',
  doge_wow_burst: '#facc15',
  nyan_rainbow_trail: '#ec4899',
  banana_tear_splash: '#fde047',
  void_ember_vortex: '#a855f7',
  popcat_bubbles: '#fb7185',
  tea_steam_chill: '#4ade80',
  bamboo_leaves: '#22c55e',
  jade_lotus_ripple: '#34d399',
  ecto_spirit_wisps: '#a5b4fc',
  hamster_violin_notes: '#f472b6',
  frost_ice_shards: '#38bdf8',
  ocean_bubble_pop: '#fb7185',
  thunder_tiger_claw: '#22d3ee',
  deal_shades_flash: '#38bdf8',
  heart_blush_burst: '#f472b6',
  moon_crescent_glow: '#fde047',
  forest_firefly_swirl: '#4ade80',
  pedro_disco_spin: '#f43f5e',
  moo_deng_splash: '#fb7185',
  fine_fire_ring: '#f97316',
  salad_nope_wave: '#22c55e',
  maxwell_synth_spin: '#a855f7',
  sad_thumbs_spark: '#facc15',
  uiia_vortex: '#22d3ee',
  laser_glare: '#ef4444',
  pink_gill_bubbles: '#f472b6',
  golden_honk_bell: '#fbbf24',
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
  onSelectCharacter,
  onSelectEmote,
  onSelectVfx,
  onSelectInteraction,
  onSelectMount,
  onUiHover,
  onUiSelect,
}) => {
  const t = ROOM_DICTIONARY[locale];
  const enDict = ROOM_DICTIONARY.en;
  const viDict = ROOM_DICTIONARY.vi;

  const [tab, setTab] = useState<DiscoveryItemKind>(initialTab ?? 'character');
  const [filter, setFilter] = useState<FilterChip>('all');
  const [query, setQuery] = useState<string>('');
  const [keepOpen, setKeepOpen] = useState<boolean>(false);
  const [hovered, setHovered] = useState<HoveredEntry | null>(null);
  const [animStep, setAnimStep] = useState<number>(0);

  const searchRef = useRef<HTMLInputElement | null>(null);
  const lastHoverKeyRef = useRef<string>('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialTab) {
      setTab(initialTab);
      setFilter('all');
    }
    const focusTimer = window.setTimeout(() => {
      searchRef.current?.focus();
    }, 20);
    const animTimer = window.setInterval(() => {
      setAnimStep((prev) => (prev === 0 ? 1 : 0));
    }, 260);
    return () => {
      window.clearTimeout(focusTimer);
      window.clearInterval(animTimer);
    };
  }, [isOpen, initialTab]);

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

  const filteredCharacters = useMemo(() => {
    return PIXEL_CHARACTERS.filter((c) => {
      const key = makeDiscoveryKey('character', c.id);
      if (filter === 'favorites' && !prefs.favorites.includes(key)) return false;
      if (filter === 'recent' && !prefs.recent.includes(key)) return false;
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
  }, [filter, query, prefs.favorites, prefs.recent, enDict, viDict]);

  const filteredEmotes = useMemo(() => {
    return ACCESSORY_OPTIONS.emotes.filter((em) => {
      const key = makeDiscoveryKey('emote', em);
      if (filter === 'favorites' && !prefs.favorites.includes(key)) return false;
      if (filter === 'recent' && !prefs.recent.includes(key)) return false;
      return matchesDiscoveryQuery(
        query,
        em,
        enDict.options.emotes[em],
        viDict.options.emotes[em]
      );
    });
  }, [filter, query, prefs.favorites, prefs.recent, enDict, viDict]);

  const filteredVfx = useMemo(() => {
    return ACCESSORY_OPTIONS.vfx.filter((vfxId) => {
      const key = makeDiscoveryKey('vfx', vfxId);
      if (filter === 'favorites' && !prefs.favorites.includes(key)) return false;
      if (filter === 'recent' && !prefs.recent.includes(key)) return false;
      return matchesDiscoveryQuery(
        query,
        vfxId,
        enDict.vfx[vfxId].name,
        enDict.vfx[vfxId].desc,
        viDict.vfx[vfxId].name,
        viDict.vfx[vfxId].desc
      );
    });
  }, [filter, query, prefs.favorites, prefs.recent, enDict, viDict]);

  const filteredInteractions = useMemo(() => {
    return SPIRIT_INTERACTIONS.filter((spec) => {
      const key = makeDiscoveryKey('interaction', spec.id);
      if (filter === 'favorites' && !prefs.favorites.includes(key)) return false;
      if (filter === 'recent' && !prefs.recent.includes(key)) return false;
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
  }, [filter, query, prefs.favorites, prefs.recent, enDict, viDict]);

  const filteredMounts = useMemo(() => {
    return LOCOMOTION_MOUNTS.filter((spec) => {
      const key = makeDiscoveryKey('mount', spec.id);
      if (filter === 'favorites' && !prefs.favorites.includes(key)) return false;
      if (filter === 'recent' && !prefs.recent.includes(key)) return false;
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
  }, [filter, query, prefs.favorites, prefs.recent, enDict, viDict]);

  if (!isOpen) return null;

  const filterChips: FilterChip[] =
    tab === 'character'
      ? ['all', 'favorites', 'recent', 'meme', 'mythic', 'animal', 'elemental']
      : tab === 'interaction'
        ? ['all', 'favorites', 'recent', 'social', 'playful', 'zen', 'solo']
        : tab === 'mount'
          ? ['all', 'favorites', 'recent', 'flight', 'meme', 'ground']
          : ['all', 'favorites', 'recent'];

  const activePreview: HoveredEntry | null =
    hovered && hovered.kind === tab
      ? hovered
      : tab === 'character'
        ? { kind: 'character', id: filteredCharacters[0]?.id ?? activeCharacterId }
        : tab === 'emote' && filteredEmotes[0]
          ? { kind: 'emote', id: filteredEmotes[0] }
          : tab === 'vfx' && filteredVfx[0]
            ? { kind: 'vfx', id: filteredVfx[0] }
            : tab === 'mount'
              ? { kind: 'mount', id: filteredMounts[0]?.id ?? activeLocomotion }
              : tab === 'interaction' && filteredInteractions[0]
                ? { kind: 'interaction', id: filteredInteractions[0].id }
                : null;

  return (
    <div
      data-testid="discovery-drawer-backdrop"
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
        padding: '1rem',
        pointerEvents: 'auto',
      }}
    >
      <div
        data-testid="discovery-drawer"
        role="dialog"
        aria-label={t.discovery.title}
        style={{
          width: 'min(940px, 96vw)',
          maxHeight: 'min(640px, 88vh)',
          borderRadius: '20px',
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
            padding: '0.85rem 1.1rem',
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.65rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Sparkles size={16} color="#38bdf8" />
              <span style={{ fontSize: '0.98rem', fontWeight: 800 }}>{t.discovery.title}</span>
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
            </div>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '0.12rem' }}>
              {t.discovery.subtitle}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 260px', maxWidth: '390px' }}>
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: '0.42rem',
                padding: '0.38rem 0.65rem',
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
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    closeAndReturnFocus();
                  }
                }}
                placeholder={t.discovery.searchPlaceholder}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#f8fafc',
                  fontSize: '0.8rem',
                }}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery('');
                    searchRef.current?.focus();
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'inline-flex',
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              data-testid="discovery-close-btn"
              onKeyDown={preventSpaceClick}
              onClick={closeAndReturnFocus}
              style={{
                width: '32px',
                height: '32px',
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
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Category Tabs & Quick Filters */}
        <div
          style={{
            padding: '0.55rem 1.1rem',
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            background: 'rgba(15, 23, 42, 0.45)',
          }}
        >
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {(
              [
                { id: 'character', label: `${t.discovery.tabs.characters} (${PIXEL_CHARACTERS.length})` },
                { id: 'mount', label: `${t.discovery.tabs.mounts} (${LOCOMOTION_MOUNTS.length})` },
                { id: 'emote', label: `${t.discovery.tabs.emotes} (${ACCESSORY_OPTIONS.emotes.length})` },
                { id: 'vfx', label: `${t.discovery.tabs.vfx} (${ACCESSORY_OPTIONS.vfx.length})` },
                { id: 'interaction', label: `${t.discovery.tabs.interactions} (${SPIRIT_INTERACTIONS.length})` },
              ] as const
            ).map((entry) => {
              const active = tab === entry.id;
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
                  }}
                  style={{
                    padding: '0.34rem 0.72rem',
                    borderRadius: '10px',
                    border: active
                      ? '1px solid rgba(56, 189, 248, 0.75)'
                      : '1px solid rgba(148, 163, 184, 0.2)',
                    background: active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                    color: active ? '#e0f2fe' : '#cbd5e1',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {entry.label}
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

        {/* Main Content: Scrollable Item Grid + Live Pixel Preview */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 248px',
            flex: 1,
            minHeight: '300px',
            overflow: 'hidden',
          }}
        >
          {/* Left: Item Grid */}
          <div
            style={{
              padding: '0.85rem 1rem',
              overflowY: 'auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(144px, 1fr))',
              gap: '0.58rem',
              alignContent: 'start',
            }}
          >
            {tab === 'character' &&
              filteredCharacters.map((char) => {
                const fav = prefs.favorites.includes(makeDiscoveryKey('character', char.id));
                const isEquipped = char.id === activeCharacterId;
                const info = t.characters[char.id];
                return (
                  <div
                    key={char.id}
                    data-testid={`discovery-item-character-${char.id}`}
                    onMouseEnter={() => handleHoverItem('character', char.id)}
                    onClick={() => handleActivateItem('character', char.id)}
                    style={{
                      position: 'relative',
                      padding: '0.58rem 0.5rem',
                      borderRadius: '13px',
                      border: isEquipped
                        ? `1.5px solid ${char.accentColor}`
                        : '1px solid rgba(148, 163, 184, 0.2)',
                      background: isEquipped
                        ? 'rgba(56, 189, 248, 0.14)'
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
                        top: '0.35rem',
                        right: '0.35rem',
                        border: 'none',
                        background: 'transparent',
                        color: fav ? '#fbbf24' : '#64748b',
                        cursor: 'pointer',
                        padding: '0.1rem',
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
              filteredEmotes.map((emId) => {
                const fav = prefs.favorites.includes(makeDiscoveryKey('emote', emId));
                const pinned = prefs.pinnedWheel.some((s) => s.kind === 'emote' && s.id === emId);
                return (
                  <div
                    key={emId}
                    data-testid={`discovery-item-emote-${emId}`}
                    onMouseEnter={() => handleHoverItem('emote', emId)}
                    onClick={() => handleActivateItem('emote', emId)}
                    style={{
                      position: 'relative',
                      padding: '0.65rem 0.5rem',
                      borderRadius: '13px',
                      border: pinned
                        ? '1px solid rgba(56, 189, 248, 0.55)'
                        : '1px solid rgba(148, 163, 184, 0.2)',
                      background: 'rgba(15, 23, 42, 0.65)',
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
                const fav = prefs.favorites.includes(makeDiscoveryKey('vfx', vfxId));
                const accent = VFX_ACCENTS[vfxId] ?? '#38bdf8';
                const info = t.vfx[vfxId];
                return (
                  <div
                    key={vfxId}
                    data-testid={`discovery-item-vfx-${vfxId}`}
                    onMouseEnter={() => handleHoverItem('vfx', vfxId)}
                    onClick={() => handleActivateItem('vfx', vfxId)}
                    style={{
                      position: 'relative',
                      padding: '0.72rem 0.6rem',
                      borderRadius: '13px',
                      border: `1px solid ${accent}44`,
                      background: 'rgba(15, 23, 42, 0.68)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.28rem',
                    }}
                  >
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
                        position: 'absolute',
                        top: '0.35rem',
                        right: '0.35rem',
                        border: 'none',
                        background: 'transparent',
                        color: fav ? '#fbbf24' : '#64748b',
                        cursor: 'pointer',
                      }}
                    >
                      <Star size={12} fill={fav ? '#fbbf24' : 'none'} />
                    </button>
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
                const fav = prefs.favorites.includes(makeDiscoveryKey('interaction', spec.id));
                const pinned = prefs.pinnedWheel.some(
                  (s) => s.kind === 'interaction' && s.id === spec.id
                );
                const info = t.interactions[spec.id];
                return (
                  <div
                    key={spec.id}
                    data-testid={`discovery-item-interaction-${spec.id}`}
                    onMouseEnter={() => handleHoverItem('interaction', spec.id)}
                    onClick={() => handleActivateItem('interaction', spec.id)}
                    style={{
                      position: 'relative',
                      padding: '0.72rem 0.6rem',
                      borderRadius: '13px',
                      border: `1px solid ${spec.accentColor}44`,
                      background: 'rgba(15, 23, 42, 0.68)',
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
                const fav = prefs.favorites.includes(makeDiscoveryKey('mount', spec.id));
                const isEquipped = spec.id === activeLocomotion;
                const info = t.mounts[spec.id];
                return (
                  <div
                    key={spec.id}
                    data-testid={`discovery-item-mount-${spec.id}`}
                    onMouseEnter={() => handleHoverItem('mount', spec.id)}
                    onClick={() => handleActivateItem('mount', spec.id)}
                    style={{
                      position: 'relative',
                      padding: '0.58rem 0.5rem',
                      borderRadius: '13px',
                      border: isEquipped
                        ? `1.5px solid ${spec.accentColor}`
                        : `1px solid ${spec.accentColor}44`,
                      background: isEquipped
                        ? `${spec.accentColor}26`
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
                        top: '0.35rem',
                        right: '0.35rem',
                        border: 'none',
                        background: 'transparent',
                        color: fav ? '#fbbf24' : '#64748b',
                        cursor: 'pointer',
                        padding: '0.1rem',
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
                      src={createMountPreviewDataUrl(activeCharacterId, spec.id, animStep)}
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

          {/* Right: Live Pixel Preview Pane */}
          <div
            data-testid="discovery-live-preview"
            style={{
              borderLeft: '1px solid rgba(148, 163, 184, 0.16)',
              background: 'rgba(2, 6, 23, 0.5)',
              padding: '0.9rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.65rem',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#7dd3fc', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {t.discovery.previewTitle}
            </div>

            {activePreview ? (
              <LivePreviewContent
                entry={activePreview}
                activeCharacterId={activeCharacterId}
                animStep={animStep}
                locale={locale}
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
  animStep: number;
  locale: Locale;
  onActivate: () => void;
}> = ({ entry, activeCharacterId, animStep, locale, onActivate }) => {
  const t = ROOM_DICTIONARY[locale];

  if (entry.kind === 'character') {
    const charId = entry.id as CharacterId;
    const spec = getCharacterById(charId);
    const info = t.characters[charId];
    return (
      <>
        <div
          style={{
            width: '132px',
            height: '132px',
            borderRadius: '18px',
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
            width={108}
            height={108}
            style={{ width: 108, height: 108, imageRendering: 'pixelated', objectFit: 'contain' }}
          />
        </div>
        <div>
          <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc' }}>{info.name}</div>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: spec.accentColor, marginTop: '0.15rem' }}>
            {info.actionName}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.28rem', lineHeight: 1.4 }}>
            {info.tagline}
          </div>
        </div>
        <button
          type="button"
          onKeyDown={preventSpaceClick}
          onClick={onActivate}
          style={{
            width: '100%',
            padding: '0.5rem',
            borderRadius: '11px',
            border: `1px solid ${spec.accentColor}`,
            background: `${spec.accentColor}30`,
            color: '#f8fafc',
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {t.discovery.applyCharacter}
        </button>
      </>
    );
  }

  if (entry.kind === 'emote') {
    const emoteId = entry.id as EmoteId;
    return (
      <>
        <div
          style={{
            width: '118px',
            height: '118px',
            borderRadius: '18px',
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
            width={84}
            height={84}
            style={{ width: 84, height: 84, imageRendering: 'pixelated', objectFit: 'contain' }}
          />
        </div>
        <div>
          <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc' }}>
            {t.options.emotes[emoteId]}
          </div>
          <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: '0.2rem' }}>
            24×24 Pixel Art • 2-Frame
          </div>
        </div>
        <button
          type="button"
          onKeyDown={preventSpaceClick}
          onClick={onActivate}
          style={{
            width: '100%',
            padding: '0.5rem',
            borderRadius: '11px',
            border: '1px solid rgba(56, 189, 248, 0.7)',
            background: 'rgba(56, 189, 248, 0.24)',
            color: '#e0f2fe',
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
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
    return (
      <>
        <div
          style={{
            width: '118px',
            height: '118px',
            borderRadius: '18px',
            background: `radial-gradient(circle, ${accent}33, rgba(15, 23, 42, 0.92))`,
            border: `1.5px solid ${accent}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: accent,
            transform: animStep === 1 ? 'scale(1.06)' : 'scale(1)',
            transition: 'transform 160ms ease',
          }}
        >
          <Wand2 size={44} />
        </div>
        <div>
          <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc' }}>{info.name}</div>
          <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.24rem', lineHeight: 1.4 }}>
            {info.desc}
          </div>
        </div>
        <button
          type="button"
          onKeyDown={preventSpaceClick}
          onClick={onActivate}
          style={{
            width: '100%',
            padding: '0.5rem',
            borderRadius: '11px',
            border: `1px solid ${accent}`,
            background: `${accent}2c`,
            color: '#f8fafc',
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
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
            width: '132px',
            height: '132px',
            borderRadius: '18px',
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
            width={108}
            height={108}
            style={{ width: 108, height: 108, imageRendering: 'pixelated', objectFit: 'contain' }}
          />
        </div>
        <div>
          <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc' }}>
            {spec.icon} {info.name}
          </div>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: spec.accentColor, marginTop: '0.15rem' }}>
            {spec.autoFloat ? t.discovery.mountFlightBadge : t.discovery.mountGroundBadge} • ×
            {spec.speedMultiplier.toFixed(2)}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.26rem', lineHeight: 1.4 }}>
            {info.desc}
          </div>
        </div>
        <button
          type="button"
          onKeyDown={preventSpaceClick}
          onClick={onActivate}
          style={{
            width: '100%',
            padding: '0.5rem',
            borderRadius: '11px',
            border: `1px solid ${spec.accentColor}`,
            background: `${spec.accentColor}30`,
            color: '#f8fafc',
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {t.discovery.applyMount}
        </button>
      </>
    );
  }

  const interId = entry.id as InteractionId;
  const spec = getInteractionById(interId);
  const info = t.interactions[interId];
  return (
    <>
      <div
        style={{
          width: '118px',
          height: '118px',
          borderRadius: '18px',
          background: `radial-gradient(circle, ${spec.accentColor}33, rgba(15, 23, 42, 0.92))`,
          border: `1.5px solid ${spec.accentColor}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: spec.accentColor,
          transform: animStep === 1 ? 'translateY(-3px) scale(1.05)' : 'translateY(0) scale(1)',
          transition: 'transform 160ms ease',
        }}
      >
        <Zap size={44} />
      </div>
      <div>
        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc' }}>{info.name}</div>
        <div style={{ fontSize: '0.68rem', color: spec.accentColor, fontWeight: 700, marginTop: '0.15rem' }}>
          +{spec.vibeBonus} Vibe {spec.radius > 0 ? `• ${spec.radius}m` : ''}
        </div>
        <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.24rem', lineHeight: 1.4 }}>
          {info.desc}
        </div>
      </div>
      <button
        type="button"
        onKeyDown={preventSpaceClick}
        onClick={onActivate}
        style={{
          width: '100%',
          padding: '0.5rem',
          borderRadius: '11px',
          border: `1px solid ${spec.accentColor}`,
          background: `${spec.accentColor}2c`,
          color: '#f8fafc',
          fontSize: '0.78rem',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        {t.discovery.triggerAction}
      </button>
    </>
  );
};
