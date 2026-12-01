import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Eye,
  Layers,
  LogOut,
  Send,
  Smile,
  Sparkles,
  Sticker,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import { getCharacterById } from '../../../shared/data/pixelCharacters';
import { ROOM_DICTIONARY } from '../../../shared/i18n/roomI18n';
import type {
  CombineFormId,
  EmoteId,
  GlassesId,
  HatId,
  HeldId,
  Locale,
  LocomotionMode,
  RoomEvent,
  RoomStateSnapshot,
  StickerId,
} from '../../../shared/types/multiplayer';
import {
  createCharacterPreviewDataUrl,
  createPixelEmoteDataUrl,
} from '../../scene/avatars/PixelSpriteBakery';
import { DockPopoverTab, QuickDockPopovers } from './QuickDockPopovers';

export interface RoomOverlayHUDProps {
  snapshot: RoomStateSnapshot;
  localPlayerId: string | null;
  recentEvents: RoomEvent[];
  locale: Locale;
  cameraViewMode: 'first_person' | 'third_person';
  audioMuted?: boolean;
  isFlying?: boolean;
  onToggleFlight?: () => void;
  onReturnFocus: () => void;
  onLocaleChange: (locale: Locale) => void;
  onToggleAudioMute?: () => void;
  onToggleCameraView: () => void;
  onOpenLobby: () => void;
  onLeaveRoom: () => void;
  onTypingChange: (isTyping: boolean) => void;
  onSendChat: (text: string) => void;
  onSendEmote: (emoteId: EmoteId) => void;
  onTriggerAction: () => void;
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
  onToggleVotingZone: (active: boolean) => void;
  onBotControl: (action: 'spawn' | 'clear' | 'domino' | 'combo', count?: number) => void;
  onSpawnMicroEvent: () => void;
}

const QUICK_EMOTES: readonly EmoteId[] = [
  'question',
  'laugh',
  'thumbsup',
  'heart',
  'angry',
  'dance',
  'fire',
  'zzz',
];

const HUD_KEYFRAMES = `
@keyframes hudBannerSlideIn {
  0% { opacity: 0; transform: translate(-50%, -12px) scale(0.95); }
  100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
}
`;

const preventSpaceClick = (e: React.KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === ' ') e.preventDefault();
};

function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(clamped / 60)).padStart(2, '0');
  const ss = String(clamped % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

interface ActiveToast {
  id: string;
  text: string;
  tone: 'combo' | 'event';
}

export const RoomOverlayHUD: React.FC<RoomOverlayHUDProps> = ({
  snapshot,
  localPlayerId,
  recentEvents,
  locale,
  cameraViewMode,
  audioMuted = false,
  isFlying = false,
  onToggleFlight,
  onReturnFocus,
  onLocaleChange,
  onToggleAudioMute,
  onToggleCameraView,
  onOpenLobby,
  onLeaveRoom,
  onTypingChange,
  onSendChat,
  onSendEmote,
  onTriggerAction,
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
}) => {
  const t = ROOM_DICTIONARY[locale];
  const [clockText, setClockText] = useState<string>(() => formatClock(new Date()));
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [chatText, setChatText] = useState<string>('');
  const [activeDockTab, setActiveDockTab] = useState<DockPopoverTab>(null);
  const [toast, setToast] = useState<ActiveToast | null>(null);

  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const toastTimerRef = useRef<number | null>(null);
  const lastSeenEventTsRef = useRef<number>(0);

  const localPlayer = useMemo(
    () => snapshot.players.find((p) => p.id === localPlayerId),
    [snapshot.players, localPlayerId]
  );

  const avatarThumb = useMemo(() => {
    const charId = localPlayer?.characterId ?? 'meo-huh';
    return createCharacterPreviewDataUrl(charId, false, 0);
  }, [localPlayer?.characterId]);

  const avatarAccent = useMemo(() => {
    const charId = localPlayer?.characterId ?? 'meo-huh';
    return getCharacterById(charId).accentColor;
  }, [localPlayer?.characterId]);

  // 1s live clock + session timer
  useEffect(() => {
    sessionStartRef.current = Date.now();
    setSessionSeconds(0);
    const id = window.setInterval(() => {
      const now = new Date();
      setClockText(formatClock(now));
      setSessionSeconds(Math.floor((Date.now() - sessionStartRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [snapshot.roomCode]);

  // 2.5s auto-hide banner for map_combo & micro_event_claim
  useEffect(() => {
    if (!recentEvents || recentEvents.length === 0) return;
    let latestBanner: ActiveToast | null = null;

    for (const ev of recentEvents) {
      if (ev.timestamp <= lastSeenEventTsRef.current) continue;
      if (ev.type === 'map_combo') {
        const key =
          ev.comboKey === 'deal' || ev.comboKey === 'fire' || ev.comboKey === 'rip'
            ? ev.comboKey
            : 'emote';
        latestBanner = {
          id: `combo-${ev.timestamp}`,
          text: `${t.hud.comboBanner[key]} (${ev.participantCount})`,
          tone: 'combo',
        };
        lastSeenEventTsRef.current = ev.timestamp;
      } else if (ev.type === 'micro_event_claim') {
        latestBanner = {
          id: `event-${ev.timestamp}`,
          text: `${ev.playerName} ${t.hud.microEventClaimed} ${t.options.powerUps[ev.reward]}`,
          tone: 'event',
        };
        lastSeenEventTsRef.current = ev.timestamp;
      }
    }

    if (!latestBanner) return;
    setToast(latestBanner);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2500);
  }, [recentEvents, t]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleCopyCode = () => {
    try {
      navigator.clipboard?.writeText(snapshot.roomCode).catch(() => {});
    } catch {}
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (trimmed) {
      onSendChat(trimmed);
      setChatText('');
    }
    chatInputRef.current?.blur();
    (document.activeElement as HTMLElement | null)?.blur();
    onTypingChange(false);
    onReturnFocus();
  };

  const toggleTab = (tab: Exclude<DockPopoverTab, null>) => {
    setActiveDockTab((prev) => (prev === tab ? null : tab));
  };

  const { votingZone } = snapshot;
  const agreeCount = votingZone.agreeCount + votingZone.quickVoteAgree;
  const disagreeCount = votingZone.disagreeCount + votingZone.quickVoteDisagree;
  const totalVotes = agreeCount + disagreeCount;
  const showVotingPill = votingZone.active || totalVotes > 0;
  const agreePct = totalVotes > 0 ? Math.round((agreeCount / totalVotes) * 100) : 50;
  const disagreePct = totalVotes > 0 ? 100 - agreePct : 50;

  return (
    <>
      <style>{HUD_KEYFRAMES}</style>

      {/* Top-Right Minimalist 2-Tier Glassmorphism HUD */}
      <div
        data-testid="room-top-right-hud"
        style={{
          position: 'fixed',
          top: '1rem',
          right: '1rem',
          zIndex: 50,
          pointerEvents: 'auto',
          borderRadius: '14px',
          background: 'rgba(10, 15, 29, 0.78)',
          border: '1px solid rgba(148, 163, 184, 0.22)',
          backdropFilter: 'blur(14px)',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.4)',
          padding: '0.48rem 0.72rem',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.26rem',
          minWidth: '215px',
        }}
      >
        {/* Line 1: Live Clock + EN/VI + Copy Room Code */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.45rem',
          }}
        >
          <span
            style={{
              fontVariantNumeric: 'tabular-nums',
              fontSize: '0.78rem',
              fontWeight: 700,
              color: '#e2e8f0',
              letterSpacing: '0.03em',
            }}
          >
            {clockText}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem' }}>
            {onToggleAudioMute && (
              <button
                type="button"
                aria-label={audioMuted ? 'Unmute SFX' : 'Mute SFX'}
                onKeyDown={preventSpaceClick}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleAudioMute();
                  onReturnFocus();
                }}
                style={{
                  padding: '0.18rem 0.34rem',
                  borderRadius: '7px',
                  border: '1px solid rgba(148, 163, 184, 0.22)',
                  background: audioMuted ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.06)',
                  color: audioMuted ? '#fca5a5' : '#cbd5e1',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                {audioMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
              </button>
            )}

            <button
              type="button"
              data-testid="hud-locale-toggle"
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                onLocaleChange(locale === 'en' ? 'vi' : 'en');
                onReturnFocus();
              }}
              style={{
                padding: '0.14rem 0.42rem',
                borderRadius: '7px',
                border: '1px solid rgba(148, 163, 184, 0.24)',
                background: 'rgba(255, 255, 255, 0.06)',
                color: '#cbd5e1',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {locale.toUpperCase()}
            </button>

            <button
              type="button"
              data-testid="copy-room-code-btn"
              title={t.hud.copyCode}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                handleCopyCode();
                onReturnFocus();
              }}
              style={{
                padding: '0.14rem 0.48rem',
                borderRadius: '7px',
                border: copiedCode
                  ? '1px solid rgba(52, 211, 153, 0.65)'
                  : '1px solid rgba(56, 189, 248, 0.42)',
                background: copiedCode
                  ? 'rgba(16, 185, 129, 0.24)'
                  : 'rgba(56, 189, 248, 0.16)',
                color: copiedCode ? '#a7f3d0' : '#bae6fd',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.26rem',
              }}
            >
              <span>#{snapshot.roomCode}</span>
              {copiedCode ? <Check size={11} /> : <Copy size={11} />}
            </button>
          </div>
        </div>

        {/* Line 2: Compact Session Timer • Online • Vibe / Boops / Combos */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.42rem',
            fontSize: '0.71rem',
            fontWeight: 600,
            color: '#94a3b8',
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          <span>{formatDuration(sessionSeconds)}</span>
          <span>•</span>
          <span style={{ color: '#a7f3d0' }}>
            {snapshot.players.length} {t.hud.onlineLabel}
          </span>
          <span>•</span>
          <span style={{ color: '#fde68a' }}>
            {t.hud.vibeLabel} {snapshot.vibeMetrics.vibeScore}
          </span>
          {snapshot.silentMode && (
            <>
              <span>•</span>
              <span style={{ color: '#fda4af' }}>🔇</span>
            </>
          )}
        </div>
      </div>

      {/* Spatial Voting Counter Pill (Top-Center, only when active or votes exist) */}
      {showVotingPill && (
        <div
          data-testid="spatial-voting-pill"
          style={{
            position: 'fixed',
            top: '1rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 48,
            pointerEvents: 'none',
            minWidth: '250px',
            padding: '0.45rem 0.85rem',
            borderRadius: '999px',
            background: 'rgba(10, 15, 29, 0.84)',
            border: '1px solid rgba(148, 163, 184, 0.24)',
            backdropFilter: 'blur(12px)',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.26rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.68rem',
              fontWeight: 800,
              letterSpacing: '0.04em',
            }}
          >
            <span style={{ color: '#4ade80' }}>
              {t.hud.agreeZone} {agreePct}% ({agreeCount})
            </span>
            <span style={{ color: '#f87171' }}>
              ({disagreeCount}) {disagreePct}% {t.hud.disagreeZone}
            </span>
          </div>
          <div
            style={{
              width: '100%',
              height: '6px',
              borderRadius: '999px',
              background: 'rgba(239, 68, 68, 0.72)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${agreePct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #22c55e, #4ade80)',
                transition: 'width 220ms ease',
              }}
            />
          </div>
        </div>
      )}

      {/* Map Combo / Micro-Event Toast Banner (2.5s auto-hide) */}
      {toast && (
        <div
          key={toast.id}
          data-testid="room-event-toast"
          style={{
            position: 'fixed',
            top: showVotingPill ? '4.6rem' : '1.1rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 52,
            pointerEvents: 'none',
            padding: '0.52rem 1rem',
            borderRadius: '999px',
            background:
              toast.tone === 'combo'
                ? 'linear-gradient(135deg, rgba(249, 115, 22, 0.92), rgba(236, 72, 153, 0.92))'
                : 'linear-gradient(135deg, rgba(16, 185, 129, 0.92), rgba(14, 165, 233, 0.92))',
            border: '1px solid rgba(255, 255, 255, 0.45)',
            color: '#ffffff',
            fontSize: '0.82rem',
            fontWeight: 800,
            letterSpacing: '0.01em',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.5)',
            animation: 'hudBannerSlideIn 220ms ease-out forwards',
            whiteSpace: 'nowrap',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
          }}
        >
          <Sparkles size={15} />
          <span>{toast.text}</span>
        </div>
      )}

      {/* Quick Dock Popovers anchored above bottom-right dock */}
      <QuickDockPopovers
        activeTab={activeDockTab}
        locale={locale}
        snapshot={snapshot}
        localPlayer={localPlayer}
        onClosePopover={() => setActiveDockTab(null)}
        onReturnFocus={onReturnFocus}
        onSendEmote={onSendEmote}
        onTypingChange={onTypingChange}
        onUpdateAccessories={onUpdateAccessories}
        onPlaceSticker={onPlaceSticker}
        onSetLocomotion={onSetLocomotion}
        onOfferCombine={onOfferCombine}
        onToggleMagnifyEmotes={onToggleMagnifyEmotes}
        onToggleSilentMode={onToggleSilentMode}
        onToggleRoleSwap={onToggleRoleSwap}
        onToggleVotingZone={onToggleVotingZone}
        onBotControl={onBotControl}
        onSpawnMicroEvent={onSpawnMicroEvent}
      />

      {/* Minimalist Bottom Floating Dock */}
      <div
        data-testid="room-bottom-dock"
        onKeyDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          bottom: '1.5rem',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 50,
          pointerEvents: 'auto',
          maxWidth: 'calc(100vw - 1.5rem)',
          borderRadius: '18px',
          background: 'rgba(10, 15, 29, 0.84)',
          border: '1px solid rgba(148, 163, 184, 0.24)',
          backdropFilter: 'blur(16px)',
          boxShadow: '0 16px 42px rgba(0, 0, 0, 0.52)',
          padding: '0.42rem 0.6rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.55rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        {/* Left: Avatar + Camera View Toggle + Fly Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.36rem' }}>
          <button
            type="button"
            data-testid="dock-avatar-btn"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLobby();
              onReturnFocus();
            }}
            title={t.hud.switchSpirit}
            style={{
              padding: '0.28rem 0.55rem 0.28rem 0.34rem',
              borderRadius: '11px',
              border: `1px solid ${avatarAccent}66`,
              background: 'rgba(255, 255, 255, 0.06)',
              color: '#f8fafc',
              fontSize: '0.74rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <img
              src={avatarThumb}
              alt="Spirit"
              width={22}
              height={22}
              style={{
                width: '22px',
                height: '22px',
                imageRendering: 'pixelated',
                objectFit: 'contain',
              }}
            />
            <span>{t.hud.switchSpirit}</span>
          </button>

          <button
            type="button"
            data-testid="dock-camera-toggle"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCameraView();
              onReturnFocus();
            }}
            style={{
              padding: '0.38rem 0.58rem',
              borderRadius: '11px',
              border: '1px solid rgba(148, 163, 184, 0.24)',
              background:
                cameraViewMode === 'third_person'
                  ? 'rgba(56, 189, 248, 0.2)'
                  : 'rgba(255, 255, 255, 0.05)',
              color: cameraViewMode === 'third_person' ? '#bae6fd' : '#e2e8f0',
              fontSize: '0.73rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              whiteSpace: 'nowrap',
            }}
          >
            <Eye size={13} />
            <span>
              {cameraViewMode === 'third_person'
                ? t.hud.thirdPersonCam
                : t.hud.firstPersonCam}
            </span>
          </button>

          <button
            type="button"
            data-testid="dock-fly-toggle"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFlight?.();
              onReturnFocus();
            }}
            title={isFlying ? t.hud.landingBtn : t.hud.flyBtn}
            style={{
              padding: '0.38rem 0.58rem',
              borderRadius: '11px',
              border: isFlying
                ? '1px solid rgba(34, 211, 238, 0.8)'
                : '1px solid rgba(148, 163, 184, 0.24)',
              background: isFlying
                ? 'rgba(6, 182, 212, 0.24)'
                : 'rgba(255, 255, 255, 0.05)',
              color: isFlying ? '#a5f3fc' : '#e2e8f0',
              boxShadow: isFlying ? '0 0 14px rgba(34, 211, 238, 0.35)' : 'none',
              fontSize: '0.73rem',
              fontWeight: isFlying ? 700 : 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              whiteSpace: 'nowrap',
            }}
          >
            <span>{isFlying ? '☁️' : '🚀'}</span>
            <span>{isFlying ? t.hud.landingBtn : t.hud.flyBtn}</span>
          </button>
        </div>

        {/* Center: Quick Chat Input + 8 Pixel Emotes + All Emotes (12) + Skill [E] */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', flexWrap: 'wrap' }}>
          <form
            onSubmit={handleSubmitChat}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.26rem',
              background: 'rgba(2, 6, 23, 0.65)',
              border: '1px solid rgba(148, 163, 184, 0.24)',
              borderRadius: '11px',
              padding: '0.18rem 0.26rem 0.18rem 0.52rem',
            }}
          >
            <input
              ref={chatInputRef}
              type="text"
              data-testid="room-chat-input"
              maxLength={140}
              value={chatText}
              placeholder={snapshot.silentMode ? t.hud.chatMutedHint : t.hud.chatPlaceholder}
              onFocus={() => onTypingChange(true)}
              onBlur={() => onTypingChange(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.currentTarget.blur();
                  onTypingChange(false);
                  onReturnFocus();
                }
              }}
              onChange={(e) => setChatText(e.target.value)}
              style={{
                width: 'clamp(140px, 18vw, 230px)',
                background: 'transparent',
                border: 'none',
                color: '#f8fafc',
                fontSize: '0.76rem',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              aria-label={t.hud.send}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                if (!chatText.trim()) {
                  e.currentTarget.blur();
                  onReturnFocus();
                }
              }}
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '8px',
                border: 'none',
                background: 'rgba(56, 189, 248, 0.26)',
                color: '#bae6fd',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Send size={12} />
            </button>
          </form>

          {/* 8 Custom Pixel Art Quick Emote Buttons + All Emotes (12) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.18rem' }}>
            {QUICK_EMOTES.map((emId) => (
              <button
                key={emId}
                type="button"
                data-testid={`emote-btn-${emId}`}
                title={t.options.emotes[emId]}
                onKeyDown={preventSpaceClick}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSendEmote(emId);
                  onReturnFocus();
                }}
                style={{
                  width: '30px',
                  height: '30px',
                  padding: 0,
                  borderRadius: '9px',
                  border: '1px solid rgba(148, 163, 184, 0.18)',
                  background: 'rgba(255, 255, 255, 0.05)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <img
                  src={createPixelEmoteDataUrl(emId, 0)}
                  alt={t.options.emotes[emId]}
                  style={{
                    width: 22,
                    height: 22,
                    imageRendering: 'pixelated',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              </button>
            ))}

            <button
              type="button"
              data-testid="dock-tab-emotes"
              title={`${t.docks.emotes} (12)`}
              aria-label={`${t.docks.emotes} (12)`}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleTab('emotes');
                onReturnFocus();
              }}
              style={{
                padding: '0.32rem 0.48rem',
                borderRadius: '9px',
                border:
                  activeDockTab === 'emotes'
                    ? '1px solid rgba(56, 189, 248, 0.7)'
                    : '1px solid rgba(148, 163, 184, 0.22)',
                background:
                  activeDockTab === 'emotes'
                    ? 'rgba(56, 189, 248, 0.24)'
                    : 'rgba(255, 255, 255, 0.05)',
                color: activeDockTab === 'emotes' ? '#bae6fd' : '#cbd5e1',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.22rem',
                whiteSpace: 'nowrap',
              }}
            >
              <Smile size={13} />
              <span>(12)</span>
            </button>
          </div>

          {/* Signature Skill [E] */}
          <button
            type="button"
            data-testid="dock-skill-btn"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerAction();
              onReturnFocus();
            }}
            style={{
              padding: '0.38rem 0.62rem',
              borderRadius: '11px',
              border: '1px solid rgba(251, 191, 36, 0.55)',
              background: 'rgba(245, 158, 11, 0.22)',
              color: '#fde68a',
              fontSize: '0.74rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.26rem',
              whiteSpace: 'nowrap',
            }}
          >
            <Zap size={13} />
            <span>{t.hud.actionKeyHint}</span>
          </button>
        </div>

        {/* Right: Gear, Stickers, SCAMPER, Bot Lab, Leave */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
          <DockIconButton
            icon={<Wand2 size={14} />}
            label={t.docks.accessories}
            active={activeDockTab === 'accessories'}
            onClick={() => toggleTab('accessories')}
            onReturnFocus={onReturnFocus}
            testId="dock-tab-accessories"
          />
          <DockIconButton
            icon={<Sticker size={14} />}
            label={t.docks.stickers}
            active={activeDockTab === 'stickers'}
            onClick={() => toggleTab('stickers')}
            onReturnFocus={onReturnFocus}
            testId="dock-tab-stickers"
          />
          <DockIconButton
            icon={<Layers size={14} />}
            label={t.docks.scamper}
            active={activeDockTab === 'scamper'}
            onClick={() => toggleTab('scamper')}
            onReturnFocus={onReturnFocus}
            testId="dock-tab-scamper"
          />
          <DockIconButton
            icon={<Bot size={14} />}
            label={t.docks.botLab}
            active={activeDockTab === 'botLab'}
            onClick={() => toggleTab('botLab')}
            onReturnFocus={onReturnFocus}
            testId="dock-tab-botLab"
          />

          <button
            type="button"
            data-testid="dock-leave-btn"
            title={t.hud.leaveRoom}
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onLeaveRoom();
              onReturnFocus();
            }}
            style={{
              padding: '0.38rem 0.54rem',
              borderRadius: '11px',
              border: '1px solid rgba(239, 68, 68, 0.42)',
              background: 'rgba(239, 68, 68, 0.16)',
              color: '#fecaca',
              fontSize: '0.73rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.26rem',
            }}
          >
            <LogOut size={13} />
            <span>{t.hud.leaveRoom}</span>
          </button>
        </div>
      </div>

      {/* Subtle Controls Hint Strip */}
      <div
        data-testid="room-controls-hint"
        style={{
          position: 'fixed',
          bottom: '0.22rem',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 49,
          pointerEvents: 'none',
          padding: '0.1rem 0.65rem',
          borderRadius: '999px',
          background: 'rgba(10, 15, 29, 0.64)',
          border: '1px solid rgba(148, 163, 184, 0.16)',
          color: '#94a3b8',
          fontSize: '0.64rem',
          fontWeight: 600,
          letterSpacing: '0.02em',
          whiteSpace: 'nowrap',
        }}
      >
        {t.hud.controlsHint}
      </div>
    </>
  );
};

const DockIconButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  onReturnFocus: () => void;
  testId: string;
}> = ({ icon, label, active, onClick, onReturnFocus, testId }) => (
  <button
    type="button"
    data-testid={testId}
    title={label}
    aria-label={label}
    onKeyDown={preventSpaceClick}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
      onReturnFocus();
    }}
    style={{
      padding: '0.38rem 0.52rem',
      borderRadius: '11px',
      border: active
        ? '1px solid rgba(56, 189, 248, 0.7)'
        : '1px solid rgba(148, 163, 184, 0.22)',
      background: active ? 'rgba(56, 189, 248, 0.24)' : 'rgba(255, 255, 255, 0.05)',
      color: active ? '#bae6fd' : '#cbd5e1',
      fontSize: '0.72rem',
      fontWeight: 600,
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.26rem',
      whiteSpace: 'nowrap',
    }}
  >
    {icon}
    <span>{label}</span>
  </button>
);
