import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Cloud,
  Flame,
  Footprints,
  Gift,
  Glasses,
  Hand,
  Layers,
  Lock,
  Rocket,
  Smile,
  Sparkles,
  Sticker,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { getLocomotionMountSpec } from '../../../shared/data/locomotionMounts';
import { ROOM_DICTIONARY } from '../../../shared/i18n/roomI18n';
import {
  ACCESSORY_OPTIONS,
  type CombineFormId,
  type EmoteId,
  type GlassesId,
  type HatId,
  type HeldId,
  type Locale,
  type LocomotionMode,
  type MountCategory,
  type RoomStateSnapshot,
  type SpiritPlayerState,
  type StickerId,
} from '../../../shared/types/multiplayer';
import { createPixelEmoteDataUrl, getStickerImageUrl } from '../../scene/avatars/PixelSpriteBakery';
import { useViewportProfile } from '../../hooks/useViewportProfile';

export type DockPopoverTab = 'emotes' | 'accessories' | 'stickers' | 'scamper' | 'botLab' | null;

export interface QuickDockPopoversProps {
  activeTab: DockPopoverTab;
  locale: Locale;
  snapshot: RoomStateSnapshot;
  localPlayer: SpiritPlayerState | undefined;
  onClosePopover: () => void;
  onReturnFocus: () => void;
  onSendEmote: (emoteId: EmoteId) => void;
  onTypingChange?: (typing: boolean) => void;
  onUpdateAccessories: (acc: {
    hat?: HatId;
    glasses?: GlassesId;
    held?: HeldId;
    statusSign?: string;
  }) => void;
  onPlaceSticker: (stickerId: StickerId) => void;
  onSetLocomotion: (mode: LocomotionMode) => void;
  onOfferCombine: (formId?: CombineFormId) => void;
  onToggleMagnifyEmotes: (enabled: boolean) => void;
  onToggleSilentMode: (enabled: boolean) => void;
  onToggleRoleSwap: (enabled: boolean) => void;
  onToggleVotingZone: (
    active: boolean,
    options?: {
      question?: string;
      agreeLabel?: string;
      disagreeLabel?: string;
      keepCenter?: boolean;
    }
  ) => void;
  onBotControl: (action: 'spawn' | 'clear' | 'domino' | 'combo', count?: number) => void;
  onSpawnMicroEvent: () => void;
  onEnterFocusWindow?: () => void;
}

const FONT_STACK = 'Inter, system-ui, -apple-system, sans-serif';

const GLASS_POPOVER_SURFACE: React.CSSProperties = {
  background: 'rgba(14, 16, 22, 0.88)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
  fontFamily: FONT_STACK,
  color: '#f3f4f6',
};

const INPUT_SURFACE: React.CSSProperties = {
  borderRadius: '9px',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  background: 'rgba(255, 255, 255, 0.04)',
  color: '#f3f4f6',
  fontFamily: FONT_STACK,
  outline: 'none',
};

const SECTION_LABEL_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '5px',
  fontSize: '0.67rem',
  fontWeight: 600,
  color: '#9ca3af',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  marginBottom: '6px',
};

const preventSpaceClick = (e: React.KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === ' ') e.preventDefault();
};

function MountCategoryVectorIcon({ category }: { category: MountCategory }) {
  if (category === 'flight') return <Cloud size={14} />;
  if (category === 'meme') return <Rocket size={14} />;
  return <Footprints size={14} />;
}

/** Memoized 50-emote grid so live room snapshot updates do not re-render emote cards. */
const QuickEmotesGrid = React.memo<{
  locale: Locale;
  isTouch?: boolean;
  onPickEmote: (em: EmoteId) => void;
}>(({ locale, isTouch = false, onPickEmote }) => {
  const t = ROOM_DICTIONARY[locale];
  const emoteEntries = useMemo(
    () =>
      ACCESSORY_OPTIONS.emotes.map((em) => ({
        id: em,
        url: createPixelEmoteDataUrl(em, 0),
        label: t.options.emotes[em],
      })),
    [t]
  );

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: '6px',
      }}
    >
      {emoteEntries.map((entry) => (
        <button
          key={entry.id}
          type="button"
          data-testid={`popover-emote-${entry.id}`}
          className="spirit-hud-btn"
          onKeyDown={preventSpaceClick}
          onClick={() => onPickEmote(entry.id)}
          style={{
            padding: isTouch ? '9px 6px' : '7px 5px',
            minHeight: isTouch ? '58px' : undefined,
            borderRadius: '10px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(255, 255, 255, 0.04)',
            color: '#f3f4f6',
            fontSize: '0.67rem',
            fontWeight: 500,
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            textAlign: 'center',
            lineHeight: 1.15,
          }}
        >
          <img
            src={entry.url}
            alt={entry.label}
            style={{
              width: 28,
              height: 28,
              imageRendering: 'pixelated',
              objectFit: 'contain',
              display: 'block',
            }}
          />
          <span
            style={{
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {entry.label}
          </span>
        </button>
      ))}
    </div>
  );
});

export const QuickDockPopovers: React.FC<QuickDockPopoversProps> = ({
  activeTab,
  locale,
  snapshot,
  localPlayer,
  onClosePopover,
  onReturnFocus,
  onSendEmote,
  onTypingChange,
  onUpdateAccessories,
  onPlaceSticker,
  onSetLocomotion,
  onOfferCombine,
  onToggleMagnifyEmotes,
  onToggleSilentMode,
  onToggleRoleSwap,
  onToggleVotingZone,
  onBotControl,
  onSpawnMicroEvent,
  onEnterFocusWindow,
}) => {
  const t = ROOM_DICTIONARY[locale];
  const { isMobile, isMobilePortrait, isMobileLandscape, isCoarsePointer, keyboardInsetPx } =
    useViewportProfile();
  const isTouch = isMobile || isCoarsePointer;
  const statusInputRef = useRef<HTMLInputElement | null>(null);
  const [statusInput, setStatusInput] = useState<string>(
    localPlayer?.accessories.statusSign ?? ''
  );
  const [selectedCombineForm, setSelectedCombineForm] = useState<CombineFormId>('loaf-cat');
  const [pollQuestion, setPollQuestion] = useState<string>(snapshot.votingZone.question ?? '');
  const [pollAgreeLabel, setPollAgreeLabel] = useState<string>(snapshot.votingZone.agreeLabel ?? '');
  const [pollDisagreeLabel, setPollDisagreeLabel] = useState<string>(
    snapshot.votingZone.disagreeLabel ?? ''
  );

  useEffect(() => {
    setStatusInput(localPlayer?.accessories.statusSign ?? '');
  }, [localPlayer?.accessories.statusSign]);

  useEffect(() => {
    setPollQuestion(snapshot.votingZone.question ?? '');
    setPollAgreeLabel(snapshot.votingZone.agreeLabel ?? '');
    setPollDisagreeLabel(snapshot.votingZone.disagreeLabel ?? '');
  }, [
    snapshot.votingZone.question,
    snapshot.votingZone.agreeLabel,
    snapshot.votingZone.disagreeLabel,
  ]);

  const handlePickEmote = useCallback(
    (em: EmoteId) => {
      onSendEmote(em);
      (document.activeElement as HTMLElement | null)?.blur();
      onClosePopover();
      onReturnFocus();
    },
    [onSendEmote, onClosePopover, onReturnFocus]
  );

  if (!activeTab) return null;

  const finishAction = (closeMenu: boolean) => {
    (document.activeElement as HTMLElement | null)?.blur();
    if (closeMenu) {
      onClosePopover();
    }
    onReturnFocus();
  };

  const title =
    activeTab === 'emotes'
      ? t.docks.emotes
      : activeTab === 'accessories'
        ? t.docks.accessories
        : activeTab === 'stickers'
          ? t.docks.stickers
          : activeTab === 'scamper'
            ? t.docks.scamper
            : t.docks.botLab;

  const HeaderIcon =
    activeTab === 'emotes'
      ? Smile
      : activeTab === 'accessories'
        ? Wand2
        : activeTab === 'stickers'
          ? Sticker
          : activeTab === 'scamper'
            ? Layers
            : Bot;

  const currentHat = localPlayer?.accessories.hat ?? 'none';
  const currentGlasses = localPlayer?.accessories.glasses ?? 'none';
  const currentHeld = localPlayer?.accessories.held ?? 'none';
  const currentLocomotion = localPlayer?.locomotion ?? 'walk';
  const focusLockTitle = t.focusWindow.scamperTitle.replace(/^\S+\s+(?=Focus|Tự)/, '');

  const popoverPositionStyle: React.CSSProperties = isMobilePortrait
    ? {
        position: 'fixed',
        left: 'max(8px, env(safe-area-inset-left))',
        right: 'max(8px, env(safe-area-inset-right))',
        bottom:
          keyboardInsetPx > 0
            ? `${keyboardInsetPx + 8}px`
            : 'calc(max(10px, env(safe-area-inset-bottom)) + 64px)',
        width: 'auto',
        maxHeight:
          keyboardInsetPx > 0
            ? `calc(100dvh - ${keyboardInsetPx + 20}px)`
            : 'min(72dvh, calc(100dvh - 118px))',
      }
    : isMobileLandscape
      ? {
          position: 'fixed',
          left: 'max(10px, env(safe-area-inset-left))',
          right: 'max(10px, env(safe-area-inset-right))',
          bottom:
            keyboardInsetPx > 0
              ? `${keyboardInsetPx + 6}px`
              : 'calc(max(8px, env(safe-area-inset-bottom)) + 56px)',
          width: 'auto',
          maxWidth: '520px',
          margin: '0 auto',
          maxHeight:
            keyboardInsetPx > 0
              ? `calc(100dvh - ${keyboardInsetPx + 14}px)`
              : 'calc(100dvh - 76px)',
        }
      : {
          position: 'fixed',
          bottom: '76px',
          right: '16px',
          width: 'min(352px, calc(100vw - 32px))',
          maxHeight: 'min(60dvh, calc(100dvh - 150px))',
        };

  return (
    <div
      data-testid={`dock-popover-${activeTab}`}
      data-hud-chrome="true"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          onTypingChange?.(false);
          finishAction(true);
        }
      }}
      style={{
        ...popoverPositionStyle,
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        boxSizing: 'border-box',
        zIndex: 55,
        pointerEvents: 'auto',
        borderRadius: '16px',
        padding: isMobile ? '12px' : '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        ...GLASS_POPOVER_SURFACE,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          paddingBottom: '8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            fontSize: '0.84rem',
            fontWeight: 600,
            color: '#f3f4f6',
          }}
        >
          <HeaderIcon size={15} color="#9ca3af" />
          <span>{title}</span>
        </div>
        <button
          type="button"
          aria-label="Close popover"
          className="spirit-hud-btn"
          onKeyDown={preventSpaceClick}
          onClick={() => finishAction(true)}
          style={{
            width: isTouch ? '40px' : '26px',
            height: isTouch ? '40px' : '26px',
            borderRadius: '8px',
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            color: '#9ca3af',
            cursor: 'pointer',
            padding: 0,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={isTouch ? 16 : 14} />
        </button>
      </div>

      {/* EMOTES (50 Custom Pixel Art Emotes Grid) */}
      {activeTab === 'emotes' && (
        <QuickEmotesGrid locale={locale} isTouch={isTouch} onPickEmote={handlePickEmote} />
      )}

      {/* ACCESSORIES / GEAR */}
      {activeTab === 'accessories' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <OptionGroup
            label={t.docks.hats}
            options={ACCESSORY_OPTIONS.hats}
            active={currentHat}
            isTouch={isTouch}
            getLabel={(id) => t.options.hats[id]}
            onSelect={(hat) => {
              onUpdateAccessories({ hat });
              finishAction(false);
            }}
          />
          <OptionGroup
            icon={<Glasses size={12} />}
            label={t.docks.glasses}
            options={ACCESSORY_OPTIONS.glasses}
            active={currentGlasses}
            isTouch={isTouch}
            getLabel={(id) => t.options.glasses[id]}
            onSelect={(glasses) => {
              onUpdateAccessories({ glasses });
              finishAction(false);
            }}
          />
          <OptionGroup
            icon={<Hand size={12} />}
            label={t.docks.heldItem}
            options={ACCESSORY_OPTIONS.held}
            active={currentHeld}
            isTouch={isTouch}
            getLabel={(id) => t.options.held[id]}
            onSelect={(held) => {
              onUpdateAccessories({ held });
              finishAction(false);
            }}
          />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateAccessories({ statusSign: statusInput.trim() });
              statusInputRef.current?.blur();
              onTypingChange?.(false);
              finishAction(false);
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}
          >
            <span style={{ ...SECTION_LABEL_STYLE, marginBottom: 0 }}>{t.docks.statusSign}</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                ref={statusInputRef}
                type="text"
                maxLength={32}
                value={statusInput}
                placeholder={t.docks.statusPlaceholder}
                onFocus={() => onTypingChange?.(true)}
                onBlur={() => onTypingChange?.(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onTypingChange?.(false);
                    finishAction(false);
                  }
                }}
                onChange={(e) => setStatusInput(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: isTouch ? '9px 11px' : '6px 9px',
                  minHeight: isTouch ? '42px' : undefined,
                  boxSizing: 'border-box',
                  fontSize: isTouch ? '16px' : '0.75rem',
                  ...INPUT_SURFACE,
                }}
              />
              <button
                type="submit"
                className="spirit-hud-btn"
                onKeyDown={preventSpaceClick}
                style={{
                  padding: isTouch ? '9px 14px' : '6px 12px',
                  minHeight: isTouch ? '42px' : undefined,
                  borderRadius: '9px',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  background: 'rgba(255, 255, 255, 0.12)',
                  color: '#f3f4f6',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {t.docks.applyStatus}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STICKERS */}
      {activeTab === 'stickers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>{t.docks.stickerHint}</div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '7px',
              maxHeight: isMobile ? 'none' : '300px',
              overflowY: isMobile ? 'visible' : 'auto',
              paddingRight: '2px',
            }}
          >
            {ACCESSORY_OPTIONS.stickers.map((stickerId) => (
              <button
                key={stickerId}
                type="button"
                data-testid={`place-sticker-${stickerId}`}
                className="spirit-hud-btn"
                onKeyDown={preventSpaceClick}
                onClick={() => {
                  onPlaceSticker(stickerId);
                  finishAction(true);
                }}
                style={{
                  padding: '8px',
                  borderRadius: '11px',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  color: '#f3f4f6',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  textAlign: 'center',
                }}
              >
                <img
                  src={getStickerImageUrl(stickerId)}
                  alt={t.options.stickers[stickerId]}
                  width={60}
                  height={60}
                  style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '10px',
                    objectFit: 'cover',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
                    display: 'block',
                  }}
                />
                <span>{t.options.stickers[stickerId]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SCAMPER LAB */}
      {activeTab === 'scamper' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Substitute Locomotion */}
          <div>
            <div style={SECTION_LABEL_STYLE}>{t.docks.locomotionTitle}</div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px',
                maxHeight: isMobile ? 'none' : '210px',
                overflowY: isMobile ? 'visible' : 'auto',
                paddingRight: '2px',
              }}
            >
              {ACCESSORY_OPTIONS.locomotion.map((mode) => {
                const active = currentLocomotion === mode;
                const spec = getLocomotionMountSpec(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    className="spirit-hud-btn"
                    onKeyDown={preventSpaceClick}
                    onClick={() => {
                      onSetLocomotion(mode);
                      finishAction(false);
                    }}
                    style={{
                      padding: isTouch ? '9px 10px' : '7px 9px',
                      minHeight: isTouch ? '42px' : undefined,
                      borderRadius: '9px',
                      border: active
                        ? '1px solid rgba(255, 255, 255, 0.22)'
                        : '1px solid rgba(255, 255, 255, 0.08)',
                      background: active ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                      color: active ? '#f3f4f6' : '#d1d5db',
                      fontSize: '0.73rem',
                      fontWeight: active ? 600 : 500,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ color: active ? '#f3f4f6' : '#9ca3af', display: 'inline-flex' }}>
                      <MountCategoryVectorIcon category={spec.category} />
                    </span>
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {t.options.locomotion[mode]}
                    </span>
                    {active && (
                      <span
                        aria-hidden="true"
                        style={{
                          width: '5px',
                          height: '5px',
                          borderRadius: '999px',
                          background: '#38bdf8',
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Combine Morph */}
          <div>
            <div style={SECTION_LABEL_STYLE}>{t.docks.combineTitle}</div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <select
                value={selectedCombineForm}
                onChange={(e) => {
                  setSelectedCombineForm(e.target.value as CombineFormId);
                  e.currentTarget.blur();
                  onReturnFocus();
                }}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: isTouch ? '9px 10px' : '6px 8px',
                  minHeight: isTouch ? '42px' : undefined,
                  fontSize: isTouch ? '16px' : '0.74rem',
                  backgroundColor: '#12151c',
                  ...INPUT_SURFACE,
                }}
              >
                {ACCESSORY_OPTIONS.combineForms.map((formId) => (
                  <option key={formId} value={formId} style={{ background: '#12151c', color: '#f3f4f6' }}>
                    {t.options.combineForms[formId]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="spirit-hud-btn"
                onKeyDown={preventSpaceClick}
                onClick={() => {
                  onOfferCombine(selectedCombineForm);
                  finishAction(false);
                }}
                style={{
                  padding: isTouch ? '9px 12px' : '6px 10px',
                  minHeight: isTouch ? '42px' : undefined,
                  borderRadius: '9px',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  background: 'rgba(255, 255, 255, 0.12)',
                  color: '#f3f4f6',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {t.docks.combineBtn}
              </button>
            </div>
          </div>

          {/* Creative Mode Toggles */}
          <div>
            <div style={SECTION_LABEL_STYLE}>{t.docks.togglesTitle}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <ToggleRow
                label={t.docks.magnifyEmotes}
                active={snapshot.magnifyEmotes}
                dotColor="#fbbf24"
                isTouch={isTouch}
                onToggle={() => {
                  onToggleMagnifyEmotes(!snapshot.magnifyEmotes);
                  finishAction(false);
                }}
              />
              <ToggleRow
                label={t.docks.silentMode}
                active={snapshot.silentMode}
                dotColor="#f87171"
                isTouch={isTouch}
                onToggle={() => {
                  onToggleSilentMode(!snapshot.silentMode);
                  finishAction(false);
                }}
              />
              <ToggleRow
                label={t.docks.roleSwapMode}
                active={snapshot.roleSwapMode}
                dotColor="#38bdf8"
                isTouch={isTouch}
                onToggle={() => {
                  onToggleRoleSwap(!snapshot.roleSwapMode);
                  finishAction(false);
                }}
              />
              <ToggleRow
                label={t.docks.spatialVoteMode}
                active={snapshot.votingZone.active}
                dotColor="#34d399"
                isTouch={isTouch}
                onToggle={() => {
                  onToggleVotingZone(!snapshot.votingZone.active, {
                    question: pollQuestion,
                    agreeLabel: pollAgreeLabel,
                    disagreeLabel: pollDisagreeLabel,
                  });
                  finishAction(false);
                }}
              />
              {onEnterFocusWindow && (
                <button
                  type="button"
                  data-testid="scamper-focus-lock-btn"
                  className="spirit-hud-btn"
                  onKeyDown={preventSpaceClick}
                  onClick={() => {
                    onEnterFocusWindow();
                    finishAction(true);
                  }}
                  style={{
                    marginTop: '2px',
                    padding: '8px 10px',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    background: 'rgba(255, 255, 255, 0.06)',
                    color: '#f3f4f6',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Lock size={14} color="#9ca3af" />
                    <span>{focusLockTitle}</span>
                  </span>
                  <span style={{ fontSize: '0.65rem', fontWeight: 400, color: '#9ca3af', lineHeight: 1.35 }}>
                    {t.focusWindow.scamperDesc}
                  </span>
                </button>
              )}
            </div>

            {/* Poll Topic & Choice Labels Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onToggleVotingZone(true, {
                  question: pollQuestion,
                  agreeLabel: pollAgreeLabel,
                  disagreeLabel: pollDisagreeLabel,
                  keepCenter: snapshot.votingZone.active,
                });
                onTypingChange?.(false);
                finishAction(false);
              }}
              style={{
                marginTop: '8px',
                padding: '9px',
                borderRadius: '11px',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ fontSize: '0.67rem', fontWeight: 600, color: '#9ca3af' }}>
                {t.docks.votingQuestionLabel}
              </div>
              <input
                type="text"
                data-testid="voting-question-input"
                maxLength={96}
                value={pollQuestion}
                placeholder={t.docks.votingQuestionPlaceholder}
                onFocus={() => onTypingChange?.(true)}
                onBlur={() => onTypingChange?.(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onTypingChange?.(false);
                    onReturnFocus();
                  }
                }}
                onChange={(e) => setPollQuestion(e.target.value)}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: isTouch ? '9px 10px' : '6px 9px',
                  minHeight: isTouch ? '42px' : undefined,
                  fontSize: isTouch ? '16px' : '0.74rem',
                  ...INPUT_SURFACE,
                }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: isMobilePortrait ? '1fr' : '1fr 1fr', gap: '6px' }}>
                <input
                  type="text"
                  data-testid="voting-agree-input"
                  maxLength={24}
                  value={pollAgreeLabel}
                  placeholder={t.docks.votingAgreePlaceholder}
                  onFocus={() => onTypingChange?.(true)}
                  onBlur={() => onTypingChange?.(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      onTypingChange?.(false);
                      onReturnFocus();
                    }
                  }}
                  onChange={(e) => setPollAgreeLabel(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: isTouch ? '8px 10px' : '5px 8px',
                    minHeight: isTouch ? '42px' : undefined,
                    fontSize: isTouch ? '16px' : '0.71rem',
                    ...INPUT_SURFACE,
                    borderColor: 'rgba(74, 222, 128, 0.25)',
                  }}
                />
                <input
                  type="text"
                  data-testid="voting-disagree-input"
                  maxLength={24}
                  value={pollDisagreeLabel}
                  placeholder={t.docks.votingDisagreePlaceholder}
                  onFocus={() => onTypingChange?.(true)}
                  onBlur={() => onTypingChange?.(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      onTypingChange?.(false);
                      onReturnFocus();
                    }
                  }}
                  onChange={(e) => setPollDisagreeLabel(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: isTouch ? '8px 10px' : '5px 8px',
                    minHeight: isTouch ? '42px' : undefined,
                    fontSize: isTouch ? '16px' : '0.71rem',
                    ...INPUT_SURFACE,
                    borderColor: 'rgba(248, 113, 113, 0.25)',
                  }}
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {t.docks.votingPresets.map((preset) => (
                  <button
                    key={preset.question}
                    type="button"
                    className="spirit-hud-btn"
                    onKeyDown={preventSpaceClick}
                    onClick={() => {
                      setPollQuestion(preset.question);
                      setPollAgreeLabel(preset.agree);
                      setPollDisagreeLabel(preset.disagree);
                    }}
                    style={{
                      padding: isTouch ? '6px 10px' : '3px 8px',
                      minHeight: isTouch ? '32px' : undefined,
                      borderRadius: '999px',
                      border: '1px solid rgba(255, 255, 255, 0.09)',
                      background: 'rgba(255, 255, 255, 0.04)',
                      color: '#d1d5db',
                      fontSize: '0.64rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    {preset.question}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                data-testid="voting-apply-btn"
                className="spirit-hud-btn"
                onKeyDown={preventSpaceClick}
                style={{
                  padding: isTouch ? '9px 12px' : '6px 10px',
                  minHeight: isTouch ? '42px' : undefined,
                  borderRadius: '9px',
                  border: '1px solid rgba(255, 255, 255, 0.18)',
                  background: 'rgba(255, 255, 255, 0.14)',
                  color: '#f3f4f6',
                  fontSize: '0.73rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {snapshot.votingZone.active ? t.docks.votingUpdateBtn : t.docks.votingStartBtn}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* BOT TEST LAB */}
      {Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV) && activeTab === 'botLab' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px' }}>
            <button
              type="button"
              data-testid="bot-spawn-5"
              className="spirit-hud-btn"
              onKeyDown={preventSpaceClick}
              onClick={() => {
                onBotControl('spawn', 5);
                finishAction(false);
              }}
              style={botActionBtnStyle(false, isTouch)}
            >
              <Users size={14} color="#9ca3af" />
              <span>{t.docks.spawnBots}</span>
            </button>
            <button
              type="button"
              data-testid="bot-clear"
              className="spirit-hud-leave"
              onKeyDown={preventSpaceClick}
              onClick={() => {
                onBotControl('clear');
                finishAction(false);
              }}
              style={botActionBtnStyle(true, isTouch)}
            >
              <X size={14} />
              <span>{t.docks.clearBots}</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="bot-test-domino"
            className="spirit-hud-btn"
            onKeyDown={preventSpaceClick}
            onClick={() => {
              onBotControl('domino');
              finishAction(false);
            }}
            style={botActionBtnStyle(false, isTouch)}
          >
            <Sparkles size={14} color="#9ca3af" />
            <span>{t.docks.testDomino}</span>
          </button>

          <button
            type="button"
            data-testid="bot-test-combo"
            className="spirit-hud-btn"
            onKeyDown={preventSpaceClick}
            onClick={() => {
              onBotControl('combo');
              finishAction(false);
            }}
            style={botActionBtnStyle(false, isTouch)}
          >
            <Flame size={14} color="#9ca3af" />
            <span>{t.docks.testCombo}</span>
          </button>

          <button
            type="button"
            data-testid="spawn-micro-event"
            className="spirit-hud-btn"
            onKeyDown={preventSpaceClick}
            onClick={() => {
              onSpawnMicroEvent();
              finishAction(false);
            }}
            style={botActionBtnStyle(false, isTouch)}
          >
            <Gift size={14} color="#9ca3af" />
            <span>{t.docks.spawnMicroEvent}</span>
          </button>
        </div>
      )}
    </div>
  );
};

function botActionBtnStyle(mutedDanger = false, isTouch = false): React.CSSProperties {
  return {
    padding: isTouch ? '10px 12px' : '8px 10px',
    minHeight: isTouch ? '44px' : undefined,
    borderRadius: '10px',
    border: '1px solid rgba(255, 255, 255, 0.09)',
    background: 'rgba(255, 255, 255, 0.05)',
    color: mutedDanger ? '#d1d5db' : '#f3f4f6',
    fontSize: '0.75rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
  };
}

interface OptionGroupProps<T extends string> {
  label: string;
  icon?: React.ReactNode;
  options: readonly T[];
  active: T;
  isTouch?: boolean;
  getLabel: (id: T) => string;
  onSelect: (id: T) => void;
}

function OptionGroup<T extends string>({
  label,
  icon,
  options,
  active,
  isTouch = false,
  getLabel,
  onSelect,
}: OptionGroupProps<T>) {
  return (
    <div>
      <div style={SECTION_LABEL_STYLE}>
        {icon}
        <span>{label}</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
        {options.map((opt) => {
          const isSelected = opt === active;
          return (
            <button
              key={opt}
              type="button"
              className="spirit-hud-btn"
              onKeyDown={preventSpaceClick}
              onClick={() => onSelect(opt)}
              style={{
                padding: isTouch ? '7px 11px' : '5px 9px',
                minHeight: isTouch ? '36px' : undefined,
                borderRadius: '8px',
                border: isSelected
                  ? '1px solid rgba(255, 255, 255, 0.22)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
                background: isSelected ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                color: isSelected ? '#f3f4f6' : '#d1d5db',
                fontSize: '0.72rem',
                fontWeight: isSelected ? 600 : 500,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              {isSelected && (
                <span
                  aria-hidden="true"
                  style={{
                    width: '5px',
                    height: '5px',
                    borderRadius: '999px',
                    background: '#38bdf8',
                  }}
                />
              )}
              <span>{getLabel(opt)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const ToggleRow: React.FC<{
  label: string;
  active: boolean;
  dotColor: string;
  isTouch?: boolean;
  onToggle: () => void;
}> = ({ label, active, dotColor, isTouch = false, onToggle }) => (
  <button
    type="button"
    className="spirit-hud-btn"
    onKeyDown={preventSpaceClick}
    onClick={onToggle}
    style={{
      width: '100%',
      padding: isTouch ? '10px 12px' : '7px 10px',
      minHeight: isTouch ? '44px' : undefined,
      borderRadius: '10px',
      border: active
        ? '1px solid rgba(255, 255, 255, 0.2)'
        : '1px solid rgba(255, 255, 255, 0.08)',
      background: active ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.04)',
      color: active ? '#f3f4f6' : '#d1d5db',
      fontSize: '0.73rem',
      fontWeight: 500,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px',
      textAlign: 'left',
    }}
  >
    <span>{label}</span>
    <span
      style={{
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: '2px 7px',
        borderRadius: '999px',
        background: active ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.05)',
        color: active ? '#f3f4f6' : '#9ca3af',
        fontSize: '0.63rem',
        fontWeight: 600,
      }}
    >
      {active && (
        <span
          aria-hidden="true"
          style={{
            width: '5px',
            height: '5px',
            borderRadius: '999px',
            background: dotColor,
          }}
        />
      )}
      <span>{active ? 'ON' : 'OFF'}</span>
    </span>
  </button>
);
