import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Eye,
  Layers,
  Lock,
  LogOut,
  Send,
  Settings,
  Sparkles,
  Sticker,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import { getLocomotionMountSpec } from '../../../shared/data/locomotionMounts';
import { getCharacterById } from '../../../shared/data/pixelCharacters';
import { ROOM_DICTIONARY } from '../../../shared/i18n/roomI18n';
import type {
  CharacterId,
  CombineFormId,
  EmoteId,
  GlassesId,
  HatId,
  HeldId,
  InteractionId,
  Locale,
  LocomotionMode,
  RoomEvent,
  RoomStateSnapshot,
  SignatureVfxType,
  StickerId,
} from '../../../shared/types/multiplayer';
import { createCharacterPreviewDataUrl } from '../../scene/avatars/PixelSpriteBakery';
import { DiscoveryDrawer } from './discovery/DiscoveryDrawer';
import {
  DiscoveryItemKind,
  DiscoveryPrefs,
  loadDiscoveryPrefs,
  PinnedSlotKind,
  PinnedWheelSlot,
  pinToWheelPref,
  recordRecentPref,
  reorderPinnedWheelPref,
  saveDiscoveryPrefs,
  toggleFavoritePref,
  unpinFromWheelPref,
} from './discovery/discoveryPrefs';
import { PinnedSlotIcon, resolvePinnedSlotMeta } from './discovery/PinnedSlotBar';
import { QuickActionTray } from './discovery/QuickActionTray';
import { QuickRadialWheel } from './discovery/QuickRadialWheel';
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
  isPetAutoWander?: boolean;
  onTogglePetAutoWander?: () => void;
  settingsOpen?: boolean;
  onToggleSettings?: () => void;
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
  onSelectCharacter: (characterId: CharacterId) => void;
  onTriggerInteraction: (interactionId: InteractionId) => void;
  onTriggerVfx: (vfxType: SignatureVfxType) => void;
  onUiHover?: () => void;
  onUiSelect?: () => void;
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

const HudWallClock: React.FC = React.memo(() => {
  const [clockText, setClockText] = useState<string>(() => formatClock(new Date()));

  useEffect(() => {
    const syncClock = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setClockText(formatClock(new Date()));
    };
    const id = window.setInterval(syncClock, 1000);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', syncClock);
    }
    return () => {
      window.clearInterval(id);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', syncClock);
      }
    };
  }, []);

  return (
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
  );
});

const HudSessionTimer: React.FC<{ roomCode: string }> = React.memo(({ roomCode }) => {
  const startMsRef = useRef<number>(Date.now());
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);

  useEffect(() => {
    startMsRef.current = Date.now();
    setSessionSeconds(0);
    const syncElapsed = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setSessionSeconds(Math.floor((Date.now() - startMsRef.current) / 1000));
    };
    const id = window.setInterval(syncElapsed, 1000);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', syncElapsed);
    }
    return () => {
      window.clearInterval(id);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', syncElapsed);
      }
    };
  }, [roomCode]);

  return <span>{formatDuration(sessionSeconds)}</span>;
});

export const RoomOverlayHUD: React.FC<RoomOverlayHUDProps> = ({
  snapshot,
  localPlayerId,
  recentEvents,
  locale,
  cameraViewMode,
  audioMuted = false,
  isFlying = false,
  onToggleFlight,
  isPetAutoWander = false,
  onTogglePetAutoWander,
  settingsOpen = false,
  onToggleSettings,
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
  onSelectCharacter,
  onTriggerInteraction,
  onTriggerVfx,
  onUiHover,
  onUiSelect,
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
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [chatText, setChatText] = useState<string>('');
  const [activeDockTab, setActiveDockTab] = useState<DockPopoverTab>(null);
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const [discoveryOpen, setDiscoveryOpen] = useState<boolean>(false);
  const [discoveryInitialTab, setDiscoveryInitialTab] = useState<DiscoveryItemKind>('character');
  const [quickTrayOpen, setQuickTrayOpen] = useState<boolean>(false);
  const [discoveryPrefs, setDiscoveryPrefs] = useState<DiscoveryPrefs>(() => loadDiscoveryPrefs());
  const [radialOpen, setRadialOpen] = useState<boolean>(false);
  const [radialSelectedIndex, setRadialSelectedIndex] = useState<number | null>(null);
  const [dockDragIdx, setDockDragIdx] = useState<number | null>(null);

  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastSeenEventTsRef = useRef<number>(0);
  const radialIndexRef = useRef<number | null>(null);
  const radialSlotsRef = useRef(discoveryPrefs.pinnedWheel);
  const dockSlotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dockDragRef = useRef<{ idx: number; startX: number; startY: number; moved: boolean } | null>(
    null
  );
  radialIndexRef.current = radialSelectedIndex;
  radialSlotsRef.current = discoveryPrefs.pinnedWheel;

  const updatePrefs = useCallback((updater: (prev: DiscoveryPrefs) => DiscoveryPrefs) => {
    setDiscoveryPrefs((prev) => {
      const next = updater(prev);
      saveDiscoveryPrefs(next);
      return next;
    });
  }, []);

  const triggerPinnedSlot = useCallback(
    (slot: PinnedWheelSlot) => {
      if (slot.kind === 'emote') {
        onSendEmote(slot.id as EmoteId);
        updatePrefs((prev) => recordRecentPref(prev, 'emote', slot.id));
      } else if (slot.kind === 'vfx') {
        onTriggerVfx(slot.id as SignatureVfxType);
        updatePrefs((prev) => recordRecentPref(prev, 'vfx', slot.id));
      } else {
        onTriggerInteraction(slot.id as InteractionId);
        updatePrefs((prev) => recordRecentPref(prev, 'interaction', slot.id));
      }
      onUiSelect?.();
    },
    [onSendEmote, onTriggerInteraction, onTriggerVfx, onUiSelect, updatePrefs]
  );

  const handleReorderPinned = useCallback(
    (fromIndex: number, toIndex: number) => {
      updatePrefs((prev) => reorderPinnedWheelPref(prev, fromIndex, toIndex));
    },
    [updatePrefs]
  );

  // Mobile-app-style pointer drag-and-drop directly on the 6 Bottom Dock quick slots
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const ds = dockDragRef.current;
      if (!ds) return;
      const dist = Math.hypot(e.clientX - ds.startX, e.clientY - ds.startY);
      if (!ds.moved && dist > 5) {
        ds.moved = true;
        setDockDragIdx(ds.idx);
        onUiHover?.();
      }
      if (!ds.moved) return;

      for (let i = 0; i < dockSlotRefs.current.length; i++) {
        if (i === ds.idx) continue;
        const el = dockSlotRefs.current[i];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (
          e.clientX >= r.left - 2 &&
          e.clientX <= r.right + 2 &&
          e.clientY >= r.top - 4 &&
          e.clientY <= r.bottom + 4
        ) {
          const from = ds.idx;
          ds.idx = i;
          setDockDragIdx(i);
          handleReorderPinned(from, i);
          onUiHover?.();
          break;
        }
      }
    };

    const handlePointerUp = () => {
      const ds = dockDragRef.current;
      if (!ds) return;
      dockDragRef.current = null;
      const wasMoved = ds.moved;
      const slot = radialSlotsRef.current[ds.idx];
      setDockDragIdx(null);
      if (!wasMoved && slot) {
        triggerPinnedSlot(slot);
      }
      (document.activeElement as HTMLElement | null)?.blur();
      onReturnFocus();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [handleReorderPinned, onReturnFocus, onUiHover, triggerPinnedSlot]);

  // Global Tab (Discovery Catalog) & Hold-Q (Quick Radial Wheel) without interrupting WASD
  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null): boolean => {
      const node = el as HTMLElement | null;
      if (!node) return false;
      const tag = node.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(node.isContentEditable);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setRadialOpen(false);
        setActiveDockTab(null);
        setQuickTrayOpen(false);
        setDiscoveryInitialTab('character');
        setDiscoveryOpen((prev) => {
          const next = !prev;
          if (!next) {
            window.setTimeout(() => onReturnFocus(), 0);
          }
          return next;
        });
        return;
      }

      if (e.key === 'Escape' && !discoveryOpen && (radialOpen || quickTrayOpen || activeDockTab !== null)) {
        e.preventDefault();
        setRadialOpen(false);
        setRadialSelectedIndex(null);
        setQuickTrayOpen(false);
        setActiveDockTab(null);
        onReturnFocus();
        return;
      }

      if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !discoveryOpen) {
        e.preventDefault();
        setRadialOpen(false);
        setActiveDockTab(null);
        setQuickTrayOpen((prev) => {
          const next = !prev;
          if (!next) {
            window.setTimeout(() => onReturnFocus(), 0);
          }
          return next;
        });
        return;
      }

      if (e.code === 'KeyQ' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !discoveryOpen) {
        e.preventDefault();
        setActiveDockTab(null);
        setQuickTrayOpen(false);
        setRadialSelectedIndex(null);
        setRadialOpen(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyQ' && radialOpen) {
        e.preventDefault();
        const idx = radialIndexRef.current;
        const slots = radialSlotsRef.current;
        setRadialOpen(false);
        setRadialSelectedIndex(null);
        if (idx !== null && idx >= 0 && idx < slots.length) {
          triggerPinnedSlot(slots[idx]);
        }
        (document.activeElement as HTMLElement | null)?.blur();
        onReturnFocus();
      }
    };

    const handleBlur = () => {
      setRadialOpen(false);
      setRadialSelectedIndex(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [discoveryOpen, radialOpen, quickTrayOpen, activeDockTab, onReturnFocus, triggerPinnedSlot]);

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
    setQuickTrayOpen(false);
    setDiscoveryOpen(false);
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
          <HudWallClock />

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

            {onToggleSettings && (
              <button
                type="button"
                data-testid="room-settings-btn"
                title={locale === 'vi' ? 'Cài đặt tốc độ & độ nhạy' : 'Camera & Pet Settings'}
                onKeyDown={preventSpaceClick}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleSettings();
                }}
                style={{
                  padding: '0.16rem 0.4rem',
                  borderRadius: '7px',
                  border: settingsOpen
                    ? '1px solid rgba(56, 189, 248, 0.7)'
                    : '1px solid rgba(148, 163, 184, 0.24)',
                  background: settingsOpen
                    ? 'rgba(56, 189, 248, 0.22)'
                    : 'rgba(255, 255, 255, 0.06)',
                  color: settingsOpen ? '#bae6fd' : '#cbd5e1',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Settings size={13} />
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
          <HudSessionTimer roomCode={snapshot.roomCode} />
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
            pointerEvents: 'auto',
            minWidth: '280px',
            maxWidth: 'min(440px, 86vw)',
            padding: '0.48rem 0.88rem',
            borderRadius: '16px',
            background: 'rgba(10, 15, 29, 0.86)',
            border: '1px solid rgba(56, 189, 248, 0.32)',
            backdropFilter: 'blur(12px)',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.28rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <span
              data-testid="spatial-voting-question"
              style={{
                fontSize: '0.76rem',
                fontWeight: 800,
                color: '#f8fafc',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {votingZone.question || t.hud.votingDefaultTitle}
            </span>
            <button
              type="button"
              data-testid="edit-voting-poll-btn"
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveDockTab('scamper');
                onReturnFocus();
              }}
              style={{
                padding: '0.14rem 0.42rem',
                borderRadius: '999px',
                border: '1px solid rgba(56, 189, 248, 0.4)',
                background: 'rgba(56, 189, 248, 0.16)',
                color: '#bae6fd',
                fontSize: '0.62rem',
                fontWeight: 700,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {t.hud.editPollBtn}
            </button>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.65rem',
              fontSize: '0.68rem',
              fontWeight: 800,
              letterSpacing: '0.03em',
            }}
          >
            <span style={{ color: '#4ade80' }}>
              {votingZone.agreeLabel || t.hud.agreeZone} {agreePct}% ({agreeCount})
            </span>
            <span style={{ color: '#f87171' }}>
              ({disagreeCount}) {disagreePct}% {votingZone.disagreeLabel || t.hud.disagreeZone}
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
        onEnterFocusWindow={onEnterFocusWindow}
      />

      {/* Minimalist Bottom Floating Dock */}
      <div
        data-testid="room-bottom-dock"
        onKeyDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          bottom: '1.35rem',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 50,
          pointerEvents: 'auto',
          width: 'max-content',
          maxWidth: 'calc(100vw - 1.5rem)',
          borderRadius: '16px',
          background: 'rgba(10, 15, 29, 0.84)',
          border: '1px solid rgba(148, 163, 184, 0.24)',
          backdropFilter: 'blur(16px)',
          boxShadow: '0 16px 42px rgba(0, 0, 0, 0.52)',
          padding: '0.38rem 0.56rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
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
            <span>{isFlying ? getLocomotionMountSpec(localPlayer?.locomotion ?? 'walk').icon : '🚀'}</span>
            <span>{isFlying ? t.hud.landingBtn : t.hud.flyBtn}</span>
          </button>

          {onTogglePetAutoWander && (
            <button
              type="button"
              data-testid="dock-pet-auto-wander-toggle"
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePetAutoWander();
                onReturnFocus();
              }}
              title={
                locale === 'vi'
                  ? 'Bật/tắt chế độ Pet tự đi dạo quanh bản đồ (nhấn WASD để lấy lại điều khiển)'
                  : 'Toggle Pet Auto-Wander (press WASD anytime to take control)'
              }
              style={{
                padding: '0.38rem 0.58rem',
                borderRadius: '11px',
                border: isPetAutoWander
                  ? '1px solid rgba(52, 211, 153, 0.8)'
                  : '1px solid rgba(148, 163, 184, 0.24)',
                background: isPetAutoWander
                  ? 'rgba(16, 185, 129, 0.24)'
                  : 'rgba(255, 255, 255, 0.05)',
                color: isPetAutoWander ? '#a7f3d0' : '#e2e8f0',
                boxShadow: isPetAutoWander ? '0 0 14px rgba(16, 185, 129, 0.35)' : 'none',
                fontSize: '0.73rem',
                fontWeight: isPetAutoWander ? 700 : 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                whiteSpace: 'nowrap',
              }}
            >
              <span>🐾</span>
              <span>
                {locale === 'vi'
                  ? isPetAutoWander
                    ? 'Tự dạo: ON'
                    : 'Tự dạo'
                  : isPetAutoWander
                    ? 'Auto Wander: ON'
                    : 'Auto Wander'}
              </span>
            </button>
          )}

          <button
            type="button"
            data-testid="dock-mounts-btn"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveDockTab(null);
              setDiscoveryInitialTab('mount');
              setDiscoveryOpen(true);
              onUiSelect?.();
            }}
            title={t.hud.mountsBtn}
            style={{
              padding: '0.38rem 0.58rem',
              borderRadius: '11px',
              border: `1px solid ${getLocomotionMountSpec(localPlayer?.locomotion ?? 'walk').accentColor}66`,
              background: `${getLocomotionMountSpec(localPlayer?.locomotion ?? 'walk').accentColor}22`,
              color: '#f8fafc',
              fontSize: '0.73rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              whiteSpace: 'nowrap',
            }}
          >
            <span>{getLocomotionMountSpec(localPlayer?.locomotion ?? 'walk').icon}</span>
            <span>{t.hud.mountsBtn}</span>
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

          {/* 6 Pinned Quick Slots (Draggable) + Contextual Quick Tray [G] + Catalog [Tab] */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
            {discoveryPrefs.pinnedWheel.slice(0, 6).map((slot, idx) => {
              const { label, accent } = resolvePinnedSlotMeta(slot, locale);
              const isDragging = dockDragIdx === idx;
              return (
                <button
                  key={`${slot.kind}-${slot.id}`}
                  ref={(el) => {
                    dockSlotRefs.current[idx] = el;
                  }}
                  type="button"
                  data-testid={
                    slot.kind === 'emote' ? `emote-btn-${slot.id}` : `dock-quick-slot-${idx}`
                  }
                  data-slot-key={`${slot.kind}:${slot.id}`}
                  title={`${label} • ${t.discovery.dragReorderHint}`}
                  aria-label={label}
                  onMouseEnter={() => onUiHover?.()}
                  onKeyDown={preventSpaceClick}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    dockDragRef.current = {
                      idx,
                      startX: e.clientX,
                      startY: e.clientY,
                      moved: false,
                    };
                  }}
                  onClick={(e) => {
                    // Keyboard activation (Enter) triggers directly; pointer clicks fire on pointerup
                    e.currentTarget.blur();
                    if (e.detail === 0) {
                      triggerPinnedSlot(slot);
                      onReturnFocus();
                    }
                  }}
                  style={{
                    width: '30px',
                    height: '30px',
                    padding: 0,
                    borderRadius: '9px',
                    border: isDragging ? `1.5px dashed ${accent}` : `1px solid ${accent}44`,
                    background: isDragging ? `${accent}2c` : 'rgba(255, 255, 255, 0.05)',
                    color: accent,
                    cursor: dockDragIdx !== null ? 'grabbing' : 'pointer',
                    transform: isDragging ? 'scale(1.1)' : 'scale(1)',
                    transition: 'transform 100ms ease',
                    userSelect: 'none',
                    touchAction: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <PinnedSlotIcon slot={slot} locale={locale} size={22} />
                </button>
              );
            })}

            <button
              type="button"
              data-testid="dock-quick-tray-btn"
              title={t.discovery.quickTrayBtn}
              aria-label={t.discovery.quickTrayBtn}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveDockTab(null);
                setDiscoveryOpen(false);
                setQuickTrayOpen((prev) => !prev);
                onUiSelect?.();
                onReturnFocus();
              }}
              style={{
                width: '30px',
                height: '30px',
                padding: 0,
                borderRadius: '9px',
                border: quickTrayOpen
                  ? '1px solid rgba(56, 189, 248, 0.85)'
                  : '1px solid rgba(148, 163, 184, 0.3)',
                background: quickTrayOpen
                  ? 'rgba(56, 189, 248, 0.28)'
                  : 'rgba(255, 255, 255, 0.06)',
                color: quickTrayOpen ? '#bae6fd' : '#cbd5e1',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {quickTrayOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            </button>

            <button
              type="button"
              data-testid="dock-discovery-btn"
              title={t.hud.discoveryHint}
              aria-label={t.hud.discoveryHint}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveDockTab(null);
                setQuickTrayOpen(false);
                setDiscoveryInitialTab('character');
                setDiscoveryOpen((prev) => !prev);
                onUiSelect?.();
              }}
              style={{
                padding: '0.32rem 0.56rem',
                borderRadius: '9px',
                border: discoveryOpen
                  ? '1px solid rgba(56, 189, 248, 0.85)'
                  : '1px solid rgba(56, 189, 248, 0.42)',
                background: discoveryOpen
                  ? 'rgba(56, 189, 248, 0.28)'
                  : 'rgba(56, 189, 248, 0.14)',
                color: '#e0f2fe',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.26rem',
                whiteSpace: 'nowrap',
              }}
            >
              <Compass size={13} />
              <span>{t.discovery.buttonLabel} [Tab]</span>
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

          {onEnterFocusWindow && (
            <button
              type="button"
              data-testid="dock-focus-lock-btn"
              title={t.hud.focusLockBtn}
              aria-label={t.hud.focusLockBtn}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveDockTab(null);
                setDiscoveryOpen(false);
                setQuickTrayOpen(false);
                onUiSelect?.();
                onEnterFocusWindow();
              }}
              style={{
                padding: '0.38rem 0.56rem',
                borderRadius: '11px',
                border: '1px solid rgba(129, 140, 248, 0.54)',
                background: 'rgba(99, 102, 241, 0.22)',
                color: '#e0e7ff',
                fontSize: '0.73rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.26rem',
                whiteSpace: 'nowrap',
              }}
            >
              <Lock size={13} />
              <span>{t.hud.focusLockBtn}</span>
            </button>
          )}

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

      {/* Hold-Q Quick Radial Wheel */}
      <QuickRadialWheel
        isOpen={radialOpen}
        locale={locale}
        slots={discoveryPrefs.pinnedWheel}
        selectedIndex={radialSelectedIndex}
        onSelectIndex={setRadialSelectedIndex}
        onUiHover={onUiHover}
      />

      {/* Contextual Quick VFX & Interactions Tray (above dock, [G] or chevron button) */}
      <QuickActionTray
        isOpen={quickTrayOpen}
        locale={locale}
        prefs={discoveryPrefs}
        activeCharacterId={localPlayer?.characterId ?? 'meo-huh'}
        onClose={() => setQuickTrayOpen(false)}
        onReturnFocus={onReturnFocus}
        onTriggerSlot={triggerPinnedSlot}
        onSelectEmote={(emId) => {
          onSendEmote(emId);
          updatePrefs((prev) => recordRecentPref(prev, 'emote', emId));
        }}
        onSelectVfx={(vfxId) => {
          onTriggerVfx(vfxId);
          updatePrefs((prev) => recordRecentPref(prev, 'vfx', vfxId));
        }}
        onSelectInteraction={(interId) => {
          onTriggerInteraction(interId);
          updatePrefs((prev) => recordRecentPref(prev, 'interaction', interId));
        }}
        onToggleFavorite={(kind: PinnedSlotKind, id: string) => {
          updatePrefs((prev) => toggleFavoritePref(prev, kind, id));
        }}
        onPinToWheel={(kind, id) => {
          updatePrefs((prev) => pinToWheelPref(prev, { kind, id }));
        }}
        onReorderPinned={handleReorderPinned}
        onUnpinSlot={(idx) => {
          updatePrefs((prev) => unpinFromWheelPref(prev, idx));
        }}
        onUiHover={onUiHover}
        onUiSelect={onUiSelect}
      />

      {/* Progressive Disclosure Discovery Catalog Drawer (Tab) */}
      <DiscoveryDrawer
        isOpen={discoveryOpen}
        locale={locale}
        prefs={discoveryPrefs}
        activeCharacterId={localPlayer?.characterId ?? 'meo-huh'}
        activeLocomotion={localPlayer?.locomotion ?? 'walk'}
        initialTab={discoveryInitialTab}
        onClose={() => setDiscoveryOpen(false)}
        onReturnFocus={onReturnFocus}
        onToggleFavorite={(kind: DiscoveryItemKind, id: string) => {
          updatePrefs((prev) => toggleFavoritePref(prev, kind, id));
        }}
        onPinToWheel={(kind, id) => {
          updatePrefs((prev) => pinToWheelPref(prev, { kind, id }));
        }}
        onReorderPinned={handleReorderPinned}
        onUnpinSlot={(idx) => {
          updatePrefs((prev) => unpinFromWheelPref(prev, idx));
        }}
        onTriggerPinnedSlot={triggerPinnedSlot}
        onSelectCharacter={(charId) => {
          onSelectCharacter(charId);
          updatePrefs((prev) => recordRecentPref(prev, 'character', charId));
        }}
        onSelectEmote={(emId) => {
          onSendEmote(emId);
          updatePrefs((prev) => recordRecentPref(prev, 'emote', emId));
        }}
        onSelectVfx={(vfxId) => {
          onTriggerVfx(vfxId);
          updatePrefs((prev) => recordRecentPref(prev, 'vfx', vfxId));
        }}
        onSelectInteraction={(interId) => {
          onTriggerInteraction(interId);
          updatePrefs((prev) => recordRecentPref(prev, 'interaction', interId));
        }}
        onSelectMount={(mountId) => {
          onSetLocomotion(mountId);
          updatePrefs((prev) => recordRecentPref(prev, 'mount', mountId));
        }}
        onUiHover={onUiHover}
        onUiSelect={onUiSelect}
      />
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
