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
import { LiveVfxInteractionPreview } from './LiveVfxInteractionPreview';
import { PinnedSlotBar } from './PinnedSlotBar';
import { useViewportProfile } from '../../../hooks/useViewportProfile';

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

const FONT_STACK = 'Inter, system-ui, -apple-system, sans-serif';

const GLASS_TRAY_SURFACE: React.CSSProperties = {
  background: 'rgba(14, 16, 22, 0.88)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
  fontFamily: FONT_STACK,
  color: '#f3f4f6',
};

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
  const { isMobile, isMobilePortrait, isMobileLandscape, isCoarsePointer, keyboardInsetPx } =
    useViewportProfile();
  const isTouch = isMobile || isCoarsePointer;
  const enDict = ROOM_DICTIONARY.en;
  const viDict = ROOM_DICTIONARY.vi;

  const [tab, setTab] = useState<PinnedSlotKind>('interaction');
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const [hovered, setHovered] = useState<{ kind: PinnedSlotKind; id: string } | null>(null);
  const [showLandscapeExtras, setShowLandscapeExtras] = useState<boolean>(false);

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

  const handleCardTap = (kind: PinnedSlotKind, id: string) => {
    if (isTouch && (!hovered || hovered.kind !== kind || hovered.id !== id)) {
      setHovered({ kind, id });
      onUiHover?.();
      return;
    }
    activateItem(kind, id);
  };

  const trayPositionStyle: React.CSSProperties = isMobilePortrait
    ? {
        position: 'fixed',
        left: 'max(8px, env(safe-area-inset-left))',
        right: 'max(8px, env(safe-area-inset-right))',
        bottom:
          keyboardInsetPx > 0
            ? `${keyboardInsetPx + 8}px`
            : 'calc(max(10px, env(safe-area-inset-bottom)) + 68px)',
        width: 'auto',
        maxHeight:
          keyboardInsetPx > 0
            ? `calc(100dvh - ${keyboardInsetPx + 24}px)`
            : 'min(70dvh, calc(100dvh - 120px))',
      }
    : isMobileLandscape
      ? {
          position: 'fixed',
          left: 'max(10px, env(safe-area-inset-left))',
          right: 'max(10px, env(safe-area-inset-right))',
          bottom:
            keyboardInsetPx > 0
              ? `${keyboardInsetPx + 6}px`
              : 'calc(max(8px, env(safe-area-inset-bottom)) + 58px)',
          width: 'auto',
          maxWidth: '580px',
          margin: '0 auto',
          maxHeight: 'calc(100dvh - 76px)',
        }
      : {
          position: 'fixed',
          bottom: '76px',
          right: '16px',
          width: 'min(420px, calc(100vw - 32px))',
          maxHeight: 'min(520px, calc(100dvh - 150px))',
        };

  return (
    <div
      data-testid="quick-action-tray"
      data-hud-chrome="true"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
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
        ...trayPositionStyle,
        zIndex: 58,
        pointerEvents: 'auto',
        borderRadius: '16px',
        padding: isMobile ? '10px 11px' : '12px 13px',
        display: 'flex',
        flexDirection: 'column',
        gap: isMobileLandscape ? '6px' : '9px',
        overflow: 'hidden',
        boxSizing: 'border-box',
        ...GLASS_TRAY_SURFACE,
      }}
    >
      {/* Top Bar: Tabs + Search + Favorites + Close */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          flexWrap: 'wrap',
          paddingBottom: '6px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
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
                className="spirit-hud-btn"
                onKeyDown={preventSpaceClick}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setTab(item.key);
                  setHovered(null);
                  onUiSelect?.();
                }}
                style={{
                  padding: isTouch ? '6px 10px' : '5px 9px',
                  minHeight: isTouch ? '36px' : undefined,
                  borderRadius: '9px',
                  border: active
                    ? '1px solid rgba(255, 255, 255, 0.22)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                  background: active ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                  color: active ? '#f3f4f6' : '#9ca3af',
                  opacity: hasQuery && !active && item.matchCount === 0 ? 0.5 : 1,
                  fontSize: '0.7rem',
                  fontWeight: 600,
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
            flex: '1 1 130px',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            padding: '4px 8px',
            borderRadius: '9px',
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid rgba(255, 255, 255, 0.09)',
          }}
        >
          <Search size={13} color="#9ca3af" />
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
              color: '#f3f4f6',
              fontSize: isTouch ? '16px' : '0.72rem',
              fontFamily: FONT_STACK,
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
                color: '#9ca3af',
                cursor: 'pointer',
                padding: 0,
                display: 'inline-flex',
              }}
            >
              <X size={12} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="spirit-hud-btn"
          onKeyDown={preventSpaceClick}
          onClick={(e) => {
            e.currentTarget.blur();
            setOnlyFavorites((prev) => !prev);
            setHovered(null);
          }}
          title={t.discovery.filters.favorites}
          style={{
            height: isTouch ? '36px' : '26px',
            minWidth: isTouch ? '36px' : undefined,
            padding: '0 8px',
            borderRadius: '8px',
            border: onlyFavorites
              ? '1px solid rgba(255, 255, 255, 0.22)'
              : '1px solid rgba(255, 255, 255, 0.08)',
            background: onlyFavorites ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.04)',
            color: onlyFavorites ? '#fbbf24' : '#9ca3af',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            fontSize: '0.68rem',
            fontWeight: 600,
          }}
        >
          <Star size={12} fill={onlyFavorites ? '#fbbf24' : 'none'} />
        </button>

        {isMobileLandscape && (
          <button
            type="button"
            className="spirit-hud-btn"
            onClick={() => setShowLandscapeExtras((prev) => !prev)}
            style={{
              height: '36px',
              padding: '0 8px',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              background: showLandscapeExtras ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.04)',
              color: '#e0f2fe',
              fontSize: '0.68rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {showLandscapeExtras ? (locale === 'vi' ? 'Ẩn ghim' : 'Hide Pins') : (locale === 'vi' ? 'Ghim' : 'Pins')}
          </button>
        )}

        <button
          type="button"
          data-testid="quick-tray-close"
          className="spirit-hud-btn"
          onKeyDown={preventSpaceClick}
          onClick={(e) => {
            e.currentTarget.blur();
            onClose();
            onReturnFocus();
          }}
          style={{
            width: isTouch ? '36px' : '26px',
            height: isTouch ? '36px' : '26px',
            borderRadius: '8px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(255, 255, 255, 0.04)',
            color: '#9ca3af',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            padding: 0,
          }}
        >
          <X size={13} />
        </button>
      </div>

      {/* Pinned Mobile-App Drag-and-Drop Bar (Slots 1..8) */}
      {(!isMobileLandscape || showLandscapeExtras) && (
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
      )}

      {/* Body: Live Animated Pixel Preview Bar + Compact 3-Column Grid */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          gap: '8px',
        }}
      >
        {/* Top Live Preview Bar */}
        <div
          data-testid="quick-tray-live-preview"
          style={{
            boxSizing: 'border-box',
            borderRadius: '12px',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            padding: '7px 9px',
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            flexShrink: 0,
          }}
        >
          {activePreview ? (
            <>
              <div
                style={{
                  width: '66px',
                  height: '66px',
                  borderRadius: '11px',
                  background: 'rgba(12, 14, 18, 0.72)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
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
                    size={60}
                  />
                ) : activePreview.kind === 'interaction' ? (
                  <LiveVfxInteractionPreview
                    mode="interaction"
                    vfxId={getInteractionById(activePreview.id as InteractionId).defaultVfx}
                    interactionId={activePreview.id as InteractionId}
                    characterId={activeCharacterId}
                    size={60}
                  />
                ) : (
                  <AnimatedEmotePreview
                    emoteId={activePreview.id as EmoteId}
                    alt={t.options.emotes[activePreview.id as EmoteId]}
                  />
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: '#f3f4f6',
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
                    color: '#9ca3af',
                    lineHeight: 1.28,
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

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flexShrink: 0 }}>
                <button
                  type="button"
                  className="spirit-hud-btn"
                  onKeyDown={preventSpaceClick}
                  onClick={() => activateItem(activePreview.kind, activePreview.id)}
                  style={{
                    padding: '5px 9px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    background: 'rgba(255, 255, 255, 0.14)',
                    color: '#f3f4f6',
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Sparkles size={11} color="#38bdf8" />
                  <span>
                    {activePreview.kind === 'vfx'
                      ? t.discovery.triggerVfx
                      : activePreview.kind === 'interaction'
                        ? t.discovery.triggerAction
                        : t.discovery.triggerEmote}
                  </span>
                </button>
                <button
                  type="button"
                  className="spirit-hud-btn"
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
                    padding: '4px 8px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#d1d5db',
                    fontSize: '0.64rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  <Pin size={10} />
                  <span>{t.discovery.pinBtn}</span>
                </button>
              </div>
            </>
          ) : (
            <div style={{ fontSize: '0.7rem', color: '#6b7280', padding: '6px' }}>
              {t.discovery.emptyState}
            </div>
          )}
        </div>

        {/* Scrollable 3-Column Item Grid */}
        <div
          style={{
            flex: 1,
            minHeight: isMobileLandscape ? 0 : '160px',
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            display: 'grid',
            gridTemplateColumns: isMobilePortrait
              ? 'repeat(2, minmax(0, 1fr))'
              : 'repeat(3, minmax(0, 1fr))',
            gap: '6px',
            alignContent: 'start',
            paddingRight: '3px',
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
                  onClick={() => handleCardTap('interaction', spec.id)}
                  style={{
                    position: 'relative',
                    padding: isTouch ? '10px 8px' : '7px 8px',
                    minHeight: isTouch ? '44px' : undefined,
                    borderRadius: '10px',
                    border: isPreviewed
                      ? '1px solid rgba(255, 255, 255, 0.24)'
                      : pinned
                        ? '1px solid rgba(255, 255, 255, 0.16)'
                        : '1px solid rgba(255, 255, 255, 0.08)',
                    background: isPreviewed
                      ? 'rgba(255, 255, 255, 0.14)'
                      : pinned
                        ? 'rgba(255, 255, 255, 0.08)'
                        : 'rgba(255, 255, 255, 0.04)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ position: 'absolute', top: 2, right: 2, display: 'flex', gap: '2px' }}>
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
                        color: pinned ? '#38bdf8' : '#6b7280',
                        cursor: 'pointer',
                        padding: isTouch ? '6px' : 0,
                      }}
                    >
                      <Pin size={isTouch ? 13 : 11} />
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
                        color: fav ? '#fbbf24' : '#6b7280',
                        cursor: 'pointer',
                        padding: isTouch ? '6px' : 0,
                      }}
                    >
                      <Star size={isTouch ? 13 : 11} fill={fav ? '#fbbf24' : 'none'} />
                    </button>
                  </div>
                  <Zap size={13} color={isPreviewed ? '#f3f4f6' : '#9ca3af'} />
                  <div
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      color: '#f3f4f6',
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
                  onClick={() => handleCardTap('vfx', vfxId)}
                  style={{
                    position: 'relative',
                    padding: isTouch ? '10px 8px' : '7px 8px',
                    minHeight: isTouch ? '44px' : undefined,
                    borderRadius: '10px',
                    border: isPreviewed
                      ? '1px solid rgba(255, 255, 255, 0.24)'
                      : pinned
                        ? '1px solid rgba(255, 255, 255, 0.16)'
                        : '1px solid rgba(255, 255, 255, 0.08)',
                    background: isPreviewed
                      ? 'rgba(255, 255, 255, 0.14)'
                      : pinned
                        ? 'rgba(255, 255, 255, 0.08)'
                        : 'rgba(255, 255, 255, 0.04)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ position: 'absolute', top: 2, right: 2, display: 'flex', gap: '2px' }}>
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
                        color: pinned ? '#38bdf8' : '#6b7280',
                        cursor: 'pointer',
                        padding: isTouch ? '6px' : 0,
                      }}
                    >
                      <Pin size={isTouch ? 13 : 11} />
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
                        color: fav ? '#fbbf24' : '#6b7280',
                        cursor: 'pointer',
                        padding: isTouch ? '6px' : 0,
                      }}
                    >
                      <Star size={isTouch ? 13 : 11} fill={fav ? '#fbbf24' : 'none'} />
                    </button>
                  </div>
                  <Wand2 size={13} color={isPreviewed ? '#f3f4f6' : '#9ca3af'} />
                  <div
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      color: '#f3f4f6',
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
                  onClick={() => handleCardTap('emote', emId)}
                  style={{
                    position: 'relative',
                    padding: isTouch ? '10px 6px' : '7px 6px',
                    minHeight: isTouch ? '44px' : undefined,
                    borderRadius: '10px',
                    border: isPreviewed
                      ? '1px solid rgba(255, 255, 255, 0.24)'
                      : pinned
                        ? '1px solid rgba(255, 255, 255, 0.16)'
                        : '1px solid rgba(255, 255, 255, 0.08)',
                    background: isPreviewed
                      ? 'rgba(255, 255, 255, 0.14)'
                      : pinned
                        ? 'rgba(255, 255, 255, 0.08)'
                        : 'rgba(255, 255, 255, 0.04)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ position: 'absolute', top: 2, right: 2, display: 'flex', gap: '2px' }}>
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
                        color: pinned ? '#38bdf8' : '#6b7280',
                        cursor: 'pointer',
                        padding: isTouch ? '6px' : 0,
                      }}
                    >
                      <Pin size={isTouch ? 13 : 11} />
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
                        color: fav ? '#fbbf24' : '#6b7280',
                        cursor: 'pointer',
                        padding: isTouch ? '6px' : 0,
                      }}
                    >
                      <Star size={isTouch ? 13 : 11} fill={fav ? '#fbbf24' : 'none'} />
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
                      fontWeight: 600,
                      color: '#f3f4f6',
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
