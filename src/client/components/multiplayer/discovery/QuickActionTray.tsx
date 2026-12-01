import React, { useEffect, useMemo, useState } from 'react';
import { Pin, Search, Sparkles, Star, Wand2, X, Zap } from 'lucide-react';
import { getInteractionById, SPIRIT_INTERACTIONS } from '../../../../shared/data/spiritInteractions';
import { ROOM_DICTIONARY } from '../../../../shared/i18n/roomI18n';
import {
  ACCESSORY_OPTIONS,
  CharacterId,
  EmoteId,
  InteractionId,
  Locale,
  SignatureVfxType,
} from '../../../../shared/types/multiplayer';
import { createPixelEmoteDataUrl } from '../../../scene/avatars/PixelSpriteBakery';
import {
  DiscoveryPrefs,
  makeDiscoveryKey,
  matchesDiscoveryQuery,
  PinnedSlotKind,
  PinnedWheelSlot,
  startVisibilityAwareInterval,
} from './discoveryPrefs';
import { LiveVfxInteractionPreview, VFX_ACCENTS } from './LiveVfxInteractionPreview';
import { PinnedSlotBar } from './PinnedSlotBar';

export interface QuickActionTrayProps {
  isOpen: boolean;
  locale: Locale;
  prefs: DiscoveryPrefs;
  activeCharacterId: CharacterId;
  onClose: () => void;
  onReturnFocus: () => void;
  onTriggerSlot: (slot: PinnedWheelSlot) => void;
  onSelectEmote: (id: EmoteId) => void;
  onSelectVfx: (id: SignatureVfxType) => void;
  onSelectInteraction: (id: InteractionId) => void;
  onToggleFavorite: (kind: PinnedSlotKind, id: string) => void;
  onPinToWheel: (kind: PinnedSlotKind, id: EmoteId | SignatureVfxType | InteractionId) => void;
  onReorderPinned: (fromIndex: number, toIndex: number) => void;
  onUnpinSlot: (index: number) => void;
  onUiHover?: () => void;
  onUiSelect?: () => void;
}

const preventSpaceClick = (e: React.KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === ' ') e.preventDefault();
};

const AnimatedEmotePreview = React.memo<{ emoteId: EmoteId; alt: string }>(({ emoteId, alt }) => {
  const [step, setStep] = useState<number>(0);

  useEffect(
    () => startVisibilityAwareInterval(() => setStep((prev) => (prev === 0 ? 1 : 0)), 260),
    []
  );

  return (
    <img
      src={createPixelEmoteDataUrl(emoteId, step)}
      alt={alt}
      width={48}
      height={48}
      style={{ width: 48, height: 48, imageRendering: 'pixelated', objectFit: 'contain' }}
    />
  );
});

export const QuickActionTray: React.FC<QuickActionTrayProps> = ({
  isOpen,
  locale,
  prefs,
  activeCharacterId,
  onClose,
  onReturnFocus,
  onTriggerSlot,
  onSelectEmote,
  onSelectVfx,
  onSelectInteraction,
  onToggleFavorite,
  onPinToWheel,
  onReorderPinned,
  onUnpinSlot,
  onUiHover,
  onUiSelect,
}) => {
  const t = ROOM_DICTIONARY[locale];
  const enDict = ROOM_DICTIONARY.en;
  const viDict = ROOM_DICTIONARY.vi;

  const [tab, setTab] = useState<PinnedSlotKind>('interaction');
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const [hovered, setHovered] = useState<{ kind: PinnedSlotKind; id: string } | null>(null);

  const favoriteSet = useMemo(() => new Set(prefs.favorites), [prefs.favorites]);
  const pinnedKeySet = useMemo(
    () => new Set(prefs.pinnedWheel.map((s) => makeDiscoveryKey(s.kind, s.id))),
    [prefs.pinnedWheel]
  );

  const filteredInteractions = useMemo(() => {
    if (!isOpen) return [];
    return SPIRIT_INTERACTIONS.filter((spec) => {
      if (onlyFavorites && !favoriteSet.has(makeDiscoveryKey('interaction', spec.id))) {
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
  }, [isOpen, onlyFavorites, query, favoriteSet, enDict, viDict]);

  const filteredVfx = useMemo(() => {
    if (!isOpen) return [];
    return ACCESSORY_OPTIONS.vfx.filter((vfxId) => {
      if (onlyFavorites && !favoriteSet.has(makeDiscoveryKey('vfx', vfxId))) {
        return false;
      }
      return matchesDiscoveryQuery(
        query,
        vfxId,
        enDict.vfx[vfxId].name,
        enDict.vfx[vfxId].desc,
        viDict.vfx[vfxId].name,
        viDict.vfx[vfxId].desc
      );
    });
  }, [isOpen, onlyFavorites, query, favoriteSet, enDict, viDict]);

  const filteredEmotes = useMemo(() => {
    if (!isOpen) return [];
    return ACCESSORY_OPTIONS.emotes.filter((em) => {
      if (onlyFavorites && !favoriteSet.has(makeDiscoveryKey('emote', em))) {
        return false;
      }
      return matchesDiscoveryQuery(query, em, enDict.options.emotes[em], viDict.options.emotes[em]);
    });
  }, [isOpen, onlyFavorites, query, favoriteSet, enDict, viDict]);

  if (!isOpen) return null;

  const hasQuery = query.trim().length > 0;
  const hoveredVisible =
    hovered !== null &&
    hovered.kind === tab &&
    ((tab === 'interaction' && filteredInteractions.some((spec) => spec.id === hovered.id)) ||
      (tab === 'vfx' && filteredVfx.includes(hovered.id as SignatureVfxType)) ||
      (tab === 'emote' && filteredEmotes.includes(hovered.id as EmoteId)));

  const activePreview =
    hoveredVisible && hovered
      ? hovered
      : tab === 'interaction' && filteredInteractions[0]
        ? { kind: 'interaction' as const, id: filteredInteractions[0].id }
        : tab === 'vfx' && filteredVfx[0]
          ? { kind: 'vfx' as const, id: filteredVfx[0] }
          : tab === 'emote' && filteredEmotes[0]
            ? { kind: 'emote' as const, id: filteredEmotes[0] }
            : null;

  const activateItem = (kind: PinnedSlotKind, id: string) => {
    onUiSelect?.();
    if (kind === 'interaction') onSelectInteraction(id as InteractionId);
    else if (kind === 'vfx') onSelectVfx(id as SignatureVfxType);
    else onSelectEmote(id as EmoteId);
    (document.activeElement as HTMLElement | null)?.blur();
    onReturnFocus();
  };

  return (
    <div
      data-testid="quick-action-tray"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
          onClose();
          onReturnFocus();
        }
      }}
      style={{
        position: 'fixed',
        bottom: '116px',
        right: '1rem',
        width: 'min(420px, calc(100vw - 2rem))',
        maxHeight: 'min(520px, calc(100vh - 196px))',
        zIndex: 58,
        pointerEvents: 'auto',
        borderRadius: '18px',
        background: 'rgba(10, 15, 29, 0.94)',
        border: '1px solid rgba(56, 189, 248, 0.32)',
        backdropFilter: 'blur(16px)',
        boxShadow: '0 22px 60px rgba(0, 0, 0, 0.68)',
        color: '#f8fafc',
        padding: '0.72rem 0.8rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.52rem',
        overflow: 'hidden',
      }}
    >
      {/* Top Bar: Tabs + Search + Close */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.26rem' }}>
          {(
            [
              {
                key: 'interaction',
                total: SPIRIT_INTERACTIONS.length,
                matchCount: filteredInteractions.length,
                title: t.discovery.tabs.interactions,
              },
              {
                key: 'vfx',
                total: ACCESSORY_OPTIONS.vfx.length,
                matchCount: filteredVfx.length,
                title: t.discovery.tabs.vfx,
              },
              {
                key: 'emote',
                total: ACCESSORY_OPTIONS.emotes.length,
                matchCount: filteredEmotes.length,
                title: t.discovery.tabs.emotes,
              },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            const shownCount = hasQuery ? item.matchCount : item.total;
            return (
              <button
                key={item.key}
                type="button"
                data-testid={`quick-tray-tab-${item.key}`}
                onKeyDown={preventSpaceClick}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setTab(item.key);
                  setHovered(null);
                  onUiSelect?.();
                }}
                style={{
                  padding: '0.28rem 0.56rem',
                  borderRadius: '9px',
                  border: active
                    ? '1px solid rgba(56, 189, 248, 0.78)'
                    : '1px solid rgba(148, 163, 184, 0.2)',
                  background: active ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                  color: active ? '#e0f2fe' : '#94a3b8',
                  opacity: hasQuery && !active && item.matchCount === 0 ? 0.55 : 1,
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {`${item.title} (${shownCount})`}
              </button>
            );
          })}
        </div>

        <div
          style={{
            flex: '1 1 140px',
            display: 'flex',
            alignItems: 'center',
            gap: '0.32rem',
            padding: '0.24rem 0.5rem',
            borderRadius: '9px',
            background: 'rgba(2, 6, 23, 0.75)',
            border: '1px solid rgba(148, 163, 184, 0.25)',
          }}
        >
          <Search size={12} color="#7dd3fc" />
          <input
            type="text"
            data-testid="quick-tray-search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHovered(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && activePreview) {
                e.preventDefault();
                e.stopPropagation();
                activateItem(activePreview.kind, activePreview.id);
              }
            }}
            placeholder={t.discovery.searchPlaceholder}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#f8fafc',
              fontSize: '0.72rem',
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                setHovered(null);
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
              <X size={11} />
            </button>
          )}
        </div>

        <button
          type="button"
          onKeyDown={preventSpaceClick}
          onClick={(e) => {
            e.currentTarget.blur();
            setOnlyFavorites((prev) => !prev);
            setHovered(null);
          }}
          title={t.discovery.filters.favorites}
          style={{
            padding: '0.28rem 0.48rem',
            borderRadius: '9px',
            border: onlyFavorites
              ? '1px solid rgba(251, 191, 36, 0.75)'
              : '1px solid rgba(148, 163, 184, 0.2)',
            background: onlyFavorites ? 'rgba(251, 191, 36, 0.18)' : 'rgba(255, 255, 255, 0.04)',
            color: onlyFavorites ? '#fde68a' : '#94a3b8',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.2rem',
            fontSize: '0.68rem',
            fontWeight: 700,
          }}
        >
          <Star size={11} fill={onlyFavorites ? '#fbbf24' : 'none'} />
        </button>

        <button
          type="button"
          data-testid="quick-tray-close"
          onKeyDown={preventSpaceClick}
          onClick={(e) => {
            e.currentTarget.blur();
            onClose();
            onReturnFocus();
          }}
          style={{
            width: '26px',
            height: '26px',
            borderRadius: '8px',
            border: '1px solid rgba(148, 163, 184, 0.24)',
            background: 'rgba(255, 255, 255, 0.05)',
            color: '#cbd5e1',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={13} />
        </button>
      </div>

      {/* Pinned Mobile-App Drag-and-Drop Bar (Slots 1..8) */}
      <PinnedSlotBar
        slots={prefs.pinnedWheel}
        locale={locale}
        compact
        onTriggerSlot={onTriggerSlot}
        onReorder={onReorderPinned}
        onUnpin={onUnpinSlot}
        onUiHover={onUiHover}
        onReturnFocus={onReturnFocus}
      />

      {/* Body: Live Animated Pixel Preview Bar + Compact 3-Column Grid */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          gap: '0.5rem',
        }}
      >
        {/* Top Live Preview Bar */}
        <div
          data-testid="quick-tray-live-preview"
          style={{
            boxSizing: 'border-box',
            borderRadius: '12px',
            background: 'rgba(2, 6, 23, 0.72)',
            border: '1px solid rgba(148, 163, 184, 0.18)',
            padding: '0.45rem 0.55rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem',
            flexShrink: 0,
          }}
        >
          {activePreview ? (
            <>
              <div
                style={{
                  width: '68px',
                  height: '68px',
                  borderRadius: '12px',
                  background: 'rgba(15, 23, 42, 0.92)',
                  border: '1px solid rgba(56, 189, 248, 0.38)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {activePreview.kind === 'vfx' ? (
                  <LiveVfxInteractionPreview
                    mode="vfx"
                    vfxId={activePreview.id as SignatureVfxType}
                    characterId={activeCharacterId}
                    size={62}
                  />
                ) : activePreview.kind === 'interaction' ? (
                  <LiveVfxInteractionPreview
                    mode="interaction"
                    vfxId={getInteractionById(activePreview.id as InteractionId).defaultVfx}
                    interactionId={activePreview.id as InteractionId}
                    characterId={activeCharacterId}
                    size={62}
                  />
                ) : (
                  <AnimatedEmotePreview
                    emoteId={activePreview.id as EmoteId}
                    alt={t.options.emotes[activePreview.id as EmoteId]}
                  />
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.16rem' }}>
                <div
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    color: '#f8fafc',
                    lineHeight: 1.2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {activePreview.kind === 'vfx'
                    ? t.vfx[activePreview.id as SignatureVfxType].name
                    : activePreview.kind === 'interaction'
                      ? t.interactions[activePreview.id as InteractionId].name
                      : t.options.emotes[activePreview.id as EmoteId]}
                </div>
                <div
                  style={{
                    fontSize: '0.66rem',
                    color: '#94a3b8',
                    lineHeight: 1.25,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {activePreview.kind === 'vfx'
                    ? t.vfx[activePreview.id as SignatureVfxType].desc
                    : activePreview.kind === 'interaction'
                      ? t.interactions[activePreview.id as InteractionId].desc
                      : t.discovery.hoverPrompt}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', flexShrink: 0 }}>
                <button
                  type="button"
                  onKeyDown={preventSpaceClick}
                  onClick={() => activateItem(activePreview.kind, activePreview.id)}
                  style={{
                    padding: '0.34rem 0.56rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(56, 189, 248, 0.7)',
                    background: 'rgba(56, 189, 248, 0.24)',
                    color: '#e0f2fe',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Sparkles size={10} style={{ marginRight: 3, verticalAlign: '-1px' }} />
                  {activePreview.kind === 'vfx'
                    ? t.discovery.triggerVfx
                    : activePreview.kind === 'interaction'
                      ? t.discovery.triggerAction
                      : t.discovery.triggerEmote}
                </button>
                <button
                  type="button"
                  onKeyDown={preventSpaceClick}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPinToWheel(
                      activePreview.kind,
                      activePreview.id as EmoteId | SignatureVfxType | InteractionId
                    );
                    onUiSelect?.();
                  }}
                  title={t.discovery.pinBtn}
                  style={{
                    padding: '0.24rem 0.45rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(251, 191, 36, 0.5)',
                    background: 'rgba(251, 191, 36, 0.16)',
                    color: '#fde68a',
                    fontSize: '0.64rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.22rem',
                  }}
                >
                  <Pin size={10} />
                  <span>{t.discovery.pinBtn}</span>
                </button>
              </div>
            </>
          ) : (
            <div style={{ fontSize: '0.7rem', color: '#64748b', padding: '0.4rem' }}>
              {t.discovery.emptyState}
            </div>
          )}
        </div>

        {/* Scrollable 3-Column Item Grid */}
        <div
          style={{
            flex: 1,
            minHeight: '160px',
            overflowY: 'auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '0.38rem',
            alignContent: 'start',
            paddingRight: '0.2rem',
          }}
        >
          {tab === 'interaction' &&
            filteredInteractions.map((spec) => {
              const pinned = pinnedKeySet.has(makeDiscoveryKey('interaction', spec.id));
              const fav = favoriteSet.has(makeDiscoveryKey('interaction', spec.id));
              const isPreviewed =
                activePreview?.kind === 'interaction' && activePreview.id === spec.id;
              return (
                <div
                  key={spec.id}
                  data-testid={`quick-tray-item-interaction-${spec.id}`}
                  onMouseEnter={() => {
                    setHovered({ kind: 'interaction', id: spec.id });
                    onUiHover?.();
                  }}
                  onClick={() => activateItem('interaction', spec.id)}
                  style={{
                    position: 'relative',
                    padding: '0.45rem 0.45rem',
                    borderRadius: '10px',
                    border: isPreviewed
                      ? '1.5px solid rgba(56, 189, 248, 0.82)'
                      : `1px solid ${pinned ? spec.accentColor : `${spec.accentColor}44`}`,
                    background: isPreviewed
                      ? 'rgba(30, 41, 59, 0.88)'
                      : pinned
                        ? `${spec.accentColor}1c`
                        : 'rgba(15, 23, 42, 0.72)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem',
                  }}
                >
                  <div style={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: '0.15rem' }}>
                    <button
                      type="button"
                      data-testid={`quick-pin-interaction-${spec.id}`}
                      title={t.discovery.pinBtn}
                      onKeyDown={preventSpaceClick}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        onPinToWheel('interaction', spec.id);
                        onUiSelect?.();
                      }}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: pinned ? '#38bdf8' : '#64748b',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <Pin size={11} />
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
                        padding: 0,
                      }}
                    >
                      <Star size={11} fill={fav ? '#fbbf24' : 'none'} />
                    </button>
                  </div>
                  <Zap size={13} color={spec.accentColor} />
                  <div
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: '#f8fafc',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t.interactions[spec.id].name}
                  </div>
                </div>
              );
            })}

          {tab === 'vfx' &&
            filteredVfx.map((vfxId) => {
              const accent = VFX_ACCENTS[vfxId] ?? '#38bdf8';
              const pinned = pinnedKeySet.has(makeDiscoveryKey('vfx', vfxId));
              const fav = favoriteSet.has(makeDiscoveryKey('vfx', vfxId));
              const isPreviewed = activePreview?.kind === 'vfx' && activePreview.id === vfxId;
              return (
                <div
                  key={vfxId}
                  data-testid={`quick-tray-item-vfx-${vfxId}`}
                  onMouseEnter={() => {
                    setHovered({ kind: 'vfx', id: vfxId });
                    onUiHover?.();
                  }}
                  onClick={() => activateItem('vfx', vfxId)}
                  style={{
                    position: 'relative',
                    padding: '0.45rem 0.45rem',
                    borderRadius: '10px',
                    border: isPreviewed
                      ? '1.5px solid rgba(56, 189, 248, 0.82)'
                      : `1px solid ${pinned ? accent : `${accent}44`}`,
                    background: isPreviewed
                      ? 'rgba(30, 41, 59, 0.88)'
                      : pinned
                        ? `${accent}1c`
                        : 'rgba(15, 23, 42, 0.72)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem',
                  }}
                >
                  <div style={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: '0.15rem' }}>
                    <button
                      type="button"
                      data-testid={`quick-pin-vfx-${vfxId}`}
                      title={t.discovery.pinBtn}
                      onKeyDown={preventSpaceClick}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        onPinToWheel('vfx', vfxId);
                        onUiSelect?.();
                      }}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: pinned ? '#38bdf8' : '#64748b',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <Pin size={11} />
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
                        padding: 0,
                      }}
                    >
                      <Star size={11} fill={fav ? '#fbbf24' : 'none'} />
                    </button>
                  </div>
                  <Wand2 size={13} color={accent} />
                  <div
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: '#f8fafc',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t.vfx[vfxId].name}
                  </div>
                </div>
              );
            })}

          {tab === 'emote' &&
            filteredEmotes.map((emId) => {
              const pinned = pinnedKeySet.has(makeDiscoveryKey('emote', emId));
              const fav = favoriteSet.has(makeDiscoveryKey('emote', emId));
              const isPreviewed = activePreview?.kind === 'emote' && activePreview.id === emId;
              return (
                <div
                  key={emId}
                  data-testid={`quick-tray-item-emote-${emId}`}
                  onMouseEnter={() => {
                    setHovered({ kind: 'emote', id: emId });
                    onUiHover?.();
                  }}
                  onClick={() => activateItem('emote', emId)}
                  style={{
                    position: 'relative',
                    padding: '0.45rem 0.4rem',
                    borderRadius: '10px',
                    border: isPreviewed
                      ? '1.5px solid rgba(56, 189, 248, 0.82)'
                      : pinned
                        ? '1px solid rgba(56, 189, 248, 0.7)'
                        : '1px solid rgba(148, 163, 184, 0.22)',
                    background: isPreviewed ? 'rgba(30, 41, 59, 0.88)' : 'rgba(15, 23, 42, 0.72)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.2rem',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: '0.15rem' }}>
                    <button
                      type="button"
                      data-testid={`quick-pin-emote-${emId}`}
                      title={t.discovery.pinBtn}
                      onKeyDown={preventSpaceClick}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        onPinToWheel('emote', emId);
                        onUiSelect?.();
                      }}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: pinned ? '#38bdf8' : '#64748b',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <Pin size={11} />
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
                        padding: 0,
                      }}
                    >
                      <Star size={11} fill={fav ? '#fbbf24' : 'none'} />
                    </button>
                  </div>
                  <img
                    src={createPixelEmoteDataUrl(emId, 0)}
                    alt={t.options.emotes[emId]}
                    width={28}
                    height={28}
                    style={{ width: 28, height: 28, imageRendering: 'pixelated', objectFit: 'contain' }}
                  />
                  <div
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      color: '#f8fafc',
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t.options.emotes[emId]}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
