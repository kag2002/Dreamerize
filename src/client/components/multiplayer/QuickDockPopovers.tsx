import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Flame,
  Gift,
  Glasses,
  Hand,
  Layers,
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
  type RoomStateSnapshot,
  type SpiritPlayerState,
  type StickerId,
} from '../../../shared/types/multiplayer';
import { createPixelEmoteDataUrl, getStickerImageUrl } from '../../scene/avatars/PixelSpriteBakery';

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

const STICKER_BADGE: Record<StickerId, string> = {
  huh: '❓ Huh?!',
  bonk: '🔨 BONK!',
  chill: '🍊 Chill',
  stonks: '📈 Stonks',
  fire: '🔥 Fine',
  heart10: '💖 10/10',
  sadge: '🌧️ Sadge',
  smudge: '🥗 WTF?!',
  doge: '🐕 Wow',
  pedro: '🦝 Pedro!',
};

const preventSpaceClick = (e: React.KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === ' ') e.preventDefault();
};

/** Memoized 50-emote grid so live room snapshot updates do not re-render emote cards. */
const QuickEmotesGrid = React.memo<{
  locale: Locale;
  onPickEmote: (em: EmoteId) => void;
}>(({ locale, onPickEmote }) => {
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
        gap: '0.42rem',
      }}
    >
      {emoteEntries.map((entry) => (
        <button
          key={entry.id}
          type="button"
          data-testid={`popover-emote-${entry.id}`}
          onKeyDown={preventSpaceClick}
          onClick={() => onPickEmote(entry.id)}
          style={{
            padding: '0.46rem 0.32rem',
            borderRadius: '11px',
            border: '1px solid rgba(148, 163, 184, 0.22)',
            background: 'rgba(255, 255, 255, 0.05)',
            color: '#f8fafc',
            fontSize: '0.67rem',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.26rem',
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

  return (
    <div
      data-testid={`dock-popover-${activeTab}`}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          onTypingChange?.(false);
          finishAction(true);
        }
      }}
      style={{
        position: 'fixed',
        bottom: '116px',
        right: '1rem',
        width: 'min(340px, calc(100vw - 2rem))',
        maxHeight: 'min(58vh, calc(100vh - 196px))',
        overflowY: 'auto',
        zIndex: 55,
        pointerEvents: 'auto',
        borderRadius: '18px',
        background: 'linear-gradient(160deg, rgba(15, 23, 42, 0.92), rgba(7, 11, 24, 0.95))',
        border: '1px solid rgba(148, 163, 184, 0.24)',
        backdropFilter: 'blur(16px)',
        boxShadow: '0 22px 54px rgba(0, 0, 0, 0.6)',
        color: '#f8fafc',
        padding: '0.85rem 0.95rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.78rem',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
          paddingBottom: '0.45rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontSize: '0.84rem',
            fontWeight: 700,
            color: '#bae6fd',
          }}
        >
          <HeaderIcon size={15} />
          <span>{title}</span>
        </div>
        <button
          type="button"
          aria-label="Close popover"
          onKeyDown={preventSpaceClick}
          onClick={() => finishAction(true)}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            cursor: 'pointer',
            padding: '0.15rem',
            display: 'inline-flex',
          }}
        >
          <X size={15} />
        </button>
      </div>

      {/* EMOTES (50 Custom Pixel Art Emotes Grid) */}
      {activeTab === 'emotes' && (
        <QuickEmotesGrid locale={locale} onPickEmote={handlePickEmote} />
      )}

      {/* ACCESSORIES / GEAR */}
      {activeTab === 'accessories' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <OptionGroup
            label={t.docks.hats}
            options={ACCESSORY_OPTIONS.hats}
            active={currentHat}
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
            style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}
          >
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: '#94a3b8',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              {t.docks.statusSign}
            </span>
            <div style={{ display: 'flex', gap: '0.35rem' }}>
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
                  padding: '0.38rem 0.55rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(148, 163, 184, 0.24)',
                  background: 'rgba(2, 6, 23, 0.65)',
                  color: '#f8fafc',
                  fontSize: '0.76rem',
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                onKeyDown={preventSpaceClick}
                style={{
                  padding: '0.38rem 0.68rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(56, 189, 248, 0.5)',
                  background: 'rgba(56, 189, 248, 0.22)',
                  color: '#bae6fd',
                  fontSize: '0.74rem',
                  fontWeight: 700,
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
            {t.docks.stickerHint}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.45rem',
              maxHeight: '300px',
              overflowY: 'auto',
              paddingRight: '0.18rem',
            }}
          >
            {ACCESSORY_OPTIONS.stickers.map((stickerId) => (
              <button
                key={stickerId}
                type="button"
                data-testid={`place-sticker-${stickerId}`}
                onKeyDown={preventSpaceClick}
                onClick={() => {
                  onPlaceSticker(stickerId);
                  finishAction(true);
                }}
                style={{
                  padding: '0.42rem',
                  borderRadius: '11px',
                  border: '1px solid rgba(251, 191, 36, 0.3)',
                  background: 'rgba(255, 255, 255, 0.05)',
                  color: '#f8fafc',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.32rem',
                  textAlign: 'center',
                }}
              >
                <img
                  src={getStickerImageUrl(stickerId)}
                  alt={t.options.stickers[stickerId]}
                  width={64}
                  height={64}
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '10px',
                    objectFit: 'cover',
                    border: '2px solid #ffffff',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.72rem' }}>
          {/* Substitute Locomotion */}
          <div>
            <div
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: '#94a3b8',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '0.35rem',
              }}
            >
              {t.docks.locomotionTitle}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '0.35rem',
                maxHeight: '220px',
                overflowY: 'auto',
                paddingRight: '0.18rem',
              }}
            >
              {ACCESSORY_OPTIONS.locomotion.map((mode) => {
                const active = currentLocomotion === mode;
                const spec = getLocomotionMountSpec(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    onKeyDown={preventSpaceClick}
                    onClick={() => {
                      onSetLocomotion(mode);
                      finishAction(false);
                    }}
                    style={{
                      padding: '0.4rem 0.5rem',
                      borderRadius: '9px',
                      border: active
                        ? `1px solid ${spec.accentColor}`
                        : '1px solid rgba(148, 163, 184, 0.18)',
                      background: active ? `${spec.accentColor}26` : 'rgba(255, 255, 255, 0.04)',
                      color: active ? '#f8fafc' : '#e2e8f0',
                      fontSize: '0.73rem',
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.32rem',
                      textAlign: 'left',
                    }}
                  >
                    <span>{spec.icon}</span>
                    <span>{t.options.locomotion[mode]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Combine Morph */}
          <div>
            <div
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: '#94a3b8',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '0.35rem',
              }}
            >
              {t.docks.combineTitle}
            </div>
            <div style={{ display: 'flex', gap: '0.35rem' }}>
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
                  padding: '0.38rem 0.5rem',
                  borderRadius: '9px',
                  border: '1px solid rgba(192, 132, 252, 0.35)',
                  background: 'rgba(15, 23, 42, 0.92)',
                  color: '#f8fafc',
                  fontSize: '0.74rem',
                  outline: 'none',
                }}
              >
                {ACCESSORY_OPTIONS.combineForms.map((formId) => (
                  <option key={formId} value={formId}>
                    {t.options.combineForms[formId]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onKeyDown={preventSpaceClick}
                onClick={() => {
                  onOfferCombine(selectedCombineForm);
                  finishAction(false);
                }}
                style={{
                  padding: '0.38rem 0.65rem',
                  borderRadius: '9px',
                  border: '1px solid rgba(192, 132, 252, 0.6)',
                  background: 'rgba(168, 85, 247, 0.26)',
                  color: '#f3e8ff',
                  fontSize: '0.72rem',
                  fontWeight: 700,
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
            <div
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: '#94a3b8',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '0.35rem',
              }}
            >
              {t.docks.togglesTitle}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <ToggleRow
                label={t.docks.magnifyEmotes}
                active={snapshot.magnifyEmotes}
                accent="rgba(251, 191, 36, 0.7)"
                onToggle={() => {
                  onToggleMagnifyEmotes(!snapshot.magnifyEmotes);
                  finishAction(false);
                }}
              />
              <ToggleRow
                label={t.docks.silentMode}
                active={snapshot.silentMode}
                accent="rgba(244, 63, 94, 0.7)"
                onToggle={() => {
                  onToggleSilentMode(!snapshot.silentMode);
                  finishAction(false);
                }}
              />
              <ToggleRow
                label={t.docks.roleSwapMode}
                active={snapshot.roleSwapMode}
                accent="rgba(168, 85, 247, 0.7)"
                onToggle={() => {
                  onToggleRoleSwap(!snapshot.roleSwapMode);
                  finishAction(false);
                }}
              />
              <ToggleRow
                label={t.docks.spatialVoteMode}
                active={snapshot.votingZone.active}
                accent="rgba(34, 197, 94, 0.7)"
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
                  onKeyDown={preventSpaceClick}
                  onClick={() => {
                    onEnterFocusWindow();
                    finishAction(true);
                  }}
                  style={{
                    marginTop: '0.12rem',
                    padding: '0.45rem 0.62rem',
                    borderRadius: '9px',
                    border: '1px solid rgba(129, 140, 248, 0.5)',
                    background: 'rgba(99, 102, 241, 0.2)',
                    color: '#e0e7ff',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.14rem',
                  }}
                >
                  <span>{t.focusWindow.scamperTitle}</span>
                  <span style={{ fontSize: '0.64rem', fontWeight: 500, color: '#c7d2fe', lineHeight: 1.3 }}>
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
                marginTop: '0.52rem',
                padding: '0.52rem',
                borderRadius: '10px',
                background: 'rgba(2, 6, 23, 0.55)',
                border: '1px solid rgba(56, 189, 248, 0.24)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.38rem',
              }}
            >
              <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#7dd3fc' }}>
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
                  padding: '0.36rem 0.52rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  background: 'rgba(15, 23, 42, 0.85)',
                  color: '#f8fafc',
                  fontSize: '0.74rem',
                  outline: 'none',
                }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.34rem' }}>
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
                    padding: '0.32rem 0.48rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(34, 197, 94, 0.45)',
                    background: 'rgba(20, 83, 45, 0.28)',
                    color: '#bbf7d0',
                    fontSize: '0.71rem',
                    outline: 'none',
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
                    padding: '0.32rem 0.48rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(239, 68, 68, 0.45)',
                    background: 'rgba(127, 29, 29, 0.28)',
                    color: '#fecaca',
                    fontSize: '0.71rem',
                    outline: 'none',
                  }}
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.26rem' }}>
                {t.docks.votingPresets.map((preset) => (
                  <button
                    key={preset.question}
                    type="button"
                    onKeyDown={preventSpaceClick}
                    onClick={() => {
                      setPollQuestion(preset.question);
                      setPollAgreeLabel(preset.agree);
                      setPollDisagreeLabel(preset.disagree);
                    }}
                    style={{
                      padding: '0.2rem 0.44rem',
                      borderRadius: '999px',
                      border: '1px solid rgba(148, 163, 184, 0.22)',
                      background: 'rgba(255, 255, 255, 0.05)',
                      color: '#cbd5e1',
                      fontSize: '0.64rem',
                      fontWeight: 600,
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
                onKeyDown={preventSpaceClick}
                style={{
                  padding: '0.38rem 0.6rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(34, 197, 94, 0.72)',
                  background: 'rgba(34, 197, 94, 0.22)',
                  color: '#dcfce7',
                  fontSize: '0.73rem',
                  fontWeight: 700,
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
      {activeTab === 'botLab' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
            <button
              type="button"
              data-testid="bot-spawn-5"
              onKeyDown={preventSpaceClick}
              onClick={() => {
                onBotControl('spawn', 5);
                finishAction(false);
              }}
              style={botActionBtnStyle('rgba(56, 189, 248, 0.2)', 'rgba(56, 189, 248, 0.5)', '#bae6fd')}
            >
              <Users size={13} />
              <span>{t.docks.spawnBots}</span>
            </button>
            <button
              type="button"
              data-testid="bot-clear"
              onKeyDown={preventSpaceClick}
              onClick={() => {
                onBotControl('clear');
                finishAction(false);
              }}
              style={botActionBtnStyle('rgba(239, 68, 68, 0.16)', 'rgba(239, 68, 68, 0.45)', '#fecaca')}
            >
              <X size={13} />
              <span>{t.docks.clearBots}</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="bot-test-domino"
            onKeyDown={preventSpaceClick}
            onClick={() => {
              onBotControl('domino');
              finishAction(false);
            }}
            style={botActionBtnStyle('rgba(168, 85, 247, 0.2)', 'rgba(192, 132, 252, 0.5)', '#e9d5ff')}
          >
            <Sparkles size={13} />
            <span>{t.docks.testDomino}</span>
          </button>

          <button
            type="button"
            data-testid="bot-test-combo"
            onKeyDown={preventSpaceClick}
            onClick={() => {
              onBotControl('combo');
              finishAction(false);
            }}
            style={botActionBtnStyle('rgba(249, 115, 22, 0.2)', 'rgba(251, 146, 60, 0.5)', '#fed7aa')}
          >
            <Flame size={13} />
            <span>{t.docks.testCombo}</span>
          </button>

          <button
            type="button"
            data-testid="spawn-micro-event"
            onKeyDown={preventSpaceClick}
            onClick={() => {
              onSpawnMicroEvent();
              finishAction(false);
            }}
            style={botActionBtnStyle('rgba(16, 185, 129, 0.2)', 'rgba(52, 211, 153, 0.5)', '#a7f3d0')}
          >
            <Gift size={13} />
            <span>{t.docks.spawnMicroEvent}</span>
          </button>
        </div>
      )}
    </div>
  );
};

function botActionBtnStyle(
  bg: string,
  border: string,
  color: string
): React.CSSProperties {
  return {
    padding: '0.48rem 0.62rem',
    borderRadius: '10px',
    border: `1px solid ${border}`,
    background: bg,
    color,
    fontSize: '0.75rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.35rem',
  };
}

interface OptionGroupProps<T extends string> {
  label: string;
  icon?: React.ReactNode;
  options: readonly T[];
  active: T;
  getLabel: (id: T) => string;
  onSelect: (id: T) => void;
}

function OptionGroup<T extends string>({
  label,
  icon,
  options,
  active,
  getLabel,
  onSelect,
}: OptionGroupProps<T>) {
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.3rem',
          fontSize: '0.68rem',
          fontWeight: 700,
          color: '#94a3b8',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          marginBottom: '0.3rem',
        }}
      >
        {icon}
        <span>{label}</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
        {options.map((opt) => {
          const isSelected = opt === active;
          return (
            <button
              key={opt}
              type="button"
              onKeyDown={preventSpaceClick}
              onClick={() => onSelect(opt)}
              style={{
                padding: '0.28rem 0.52rem',
                borderRadius: '8px',
                border: isSelected
                  ? '1px solid rgba(56, 189, 248, 0.7)'
                  : '1px solid rgba(148, 163, 184, 0.18)',
                background: isSelected ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                color: isSelected ? '#bae6fd' : '#cbd5e1',
                fontSize: '0.72rem',
                fontWeight: isSelected ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              {getLabel(opt)}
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
  accent: string;
  onToggle: () => void;
}> = ({ label, active, accent, onToggle }) => (
  <button
    type="button"
    onKeyDown={preventSpaceClick}
    onClick={onToggle}
    style={{
      width: '100%',
      padding: '0.42rem 0.58rem',
      borderRadius: '10px',
      border: active ? `1px solid ${accent}` : '1px solid rgba(148, 163, 184, 0.18)',
      background: active ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 255, 255, 0.03)',
      color: active ? '#f8fafc' : '#cbd5e1',
      fontSize: '0.73rem',
      fontWeight: 600,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '0.5rem',
      textAlign: 'left',
    }}
  >
    <span>{label}</span>
    <span
      style={{
        flexShrink: 0,
        padding: '0.12rem 0.42rem',
        borderRadius: '999px',
        background: active ? accent : 'rgba(148, 163, 184, 0.2)',
        color: '#ffffff',
        fontSize: '0.64rem',
        fontWeight: 800,
      }}
    >
      {active ? 'ON' : 'OFF'}
    </span>
  </button>
);
