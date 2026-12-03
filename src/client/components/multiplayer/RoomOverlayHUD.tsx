import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  Cloud,
  Compass,
  Copy,
  Eye,
  Footprints,
  HelpCircle,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  MicOff,
  Rocket,
  Send,
  Settings,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Sticker,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { getLocomotionMountSpec, LOCOMOTION_MOUNTS } from '../../../shared/data/locomotionMounts';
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
  MountCategory,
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

const FONT_STACK = 'Inter, system-ui, -apple-system, sans-serif';

const GLASS_BAR_STYLE: React.CSSProperties = {
  background: 'rgba(12, 14, 18, 0.66)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
  fontFamily: FONT_STACK,
  color: '#f3f4f6',
};

const GLASS_POPOVER_STYLE: React.CSSProperties = {
  background: 'rgba(14, 16, 22, 0.88)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
  fontFamily: FONT_STACK,
  color: '#f3f4f6',
};

const HUD_STYLES = `
@keyframes hudBannerSlideIn {
  0% { opacity: 0; transform: translate(-50%, -10px) scale(0.96); }
  100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
}
@keyframes hudPopoverReveal {
  0% { opacity: 0; transform: translateY(6px) scale(0.98); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
.spirit-hud-btn {
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 120ms ease;
}
.spirit-hud-btn:hover {
  background: rgba(255, 255, 255, 0.1) !important;
  color: #f3f4f6 !important;
}
.spirit-hud-btn:active {
  transform: scale(0.97);
}
.spirit-hud-leave {
  transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
}
.spirit-hud-leave:hover {
  background: rgba(239, 68, 68, 0.16) !important;
  border-color: rgba(248, 113, 113, 0.35) !important;
  color: #fca5a5 !important;
}
`;

const preventSpaceClick = (e: React.KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === ' ') e.preventDefault();
};

function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(clamped / 60)).padStart(2, '0');
  const ss = String(clamped % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function MountCategoryIcon({ category, size = 15 }: { category: MountCategory; size?: number }) {
  if (category === 'flight') return <Cloud size={size} />;
  if (category === 'meme') return <Rocket size={size} />;
  return <Footprints size={size} />;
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
    const id = window.setInterval(syncClock, 5000);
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
        fontSize: '0.75rem',
        fontWeight: 600,
        color: '#f3f4f6',
        letterSpacing: '0.01em',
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

  return (
    <span
      style={{
        fontVariantNumeric: 'tabular-nums',
        fontSize: '0.72rem',
        fontWeight: 500,
        color: '#9ca3af',
      }}
    >
      {formatDuration(sessionSeconds)}
    </span>
  );
});

const HairlineDivider: React.FC<{ height?: number }> = ({ height = 18 }) => (
  <span
    aria-hidden="true"
    style={{
      width: '1px',
      height: `${height}px`,
      background: 'rgba(255, 255, 255, 0.1)',
      flexShrink: 0,
    }}
  />
);

const ActiveDot: React.FC<{ color?: string }> = ({ color = '#38bdf8' }) => (
  <span
    aria-hidden="true"
    style={{
      width: '5px',
      height: '5px',
      borderRadius: '999px',
      background: color,
      boxShadow: `0 0 6px ${color}99`,
      flexShrink: 0,
    }}
  />
);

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
  const isVi = locale === 'vi';
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [chatText, setChatText] = useState<string>('');
  const [chatFocused, setChatFocused] = useState<boolean>(false);
  const [activeDockTab, setActiveDockTab] = useState<DockPopoverTab>(null);
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const [discoveryOpen, setDiscoveryOpen] = useState<boolean>(false);
  const [discoveryInitialTab, setDiscoveryInitialTab] = useState<DiscoveryItemKind>('character');
  const [quickTrayOpen, setQuickTrayOpen] = useState<boolean>(false);
  const [discoveryPrefs, setDiscoveryPrefs] = useState<DiscoveryPrefs>(() => loadDiscoveryPrefs());
  const [radialOpen, setRadialOpen] = useState<boolean>(false);
  const [radialSelectedIndex, setRadialSelectedIndex] = useState<number | null>(null);
  const [dockDragIdx, setDockDragIdx] = useState<number | null>(null);

  // Clean HUD popovers (one open at a time)
  const [controlsHelpOpen, setControlsHelpOpen] = useState<boolean>(false);
  const [mountsPopoverOpen, setMountsPopoverOpen] = useState<boolean>(false);
  const [reactionsOpen, setReactionsOpen] = useState<boolean>(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState<boolean>(false);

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

  const closeTransientMenus = useCallback(() => {
    setControlsHelpOpen(false);
    setMountsPopoverOpen(false);
    setReactionsOpen(false);
    setToolsMenuOpen(false);
  }, []);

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

  // Dismiss lightweight HUD popovers when clicking outside into the 3D scene
  useEffect(() => {
    if (!controlsHelpOpen && !mountsPopoverOpen && !reactionsOpen && !toolsMenuOpen) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-hud-chrome="true"]')) return;
      closeTransientMenus();
    };
    window.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => window.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [controlsHelpOpen, mountsPopoverOpen, reactionsOpen, toolsMenuOpen, closeTransientMenus]);

  // Mobile-app-style pointer drag-and-drop on the 6 quick slots inside the Reactions strip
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
        setReactionsOpen(false);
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

  // Global Tab (Discovery Catalog), Hold-Q (Quick Radial Wheel), G (Quick Tray), Enter (Chat), Escape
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
        closeTransientMenus();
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

      const anyMenuOpen =
        radialOpen ||
        quickTrayOpen ||
        activeDockTab !== null ||
        controlsHelpOpen ||
        mountsPopoverOpen ||
        reactionsOpen ||
        toolsMenuOpen;

      if (e.key === 'Escape' && !discoveryOpen && anyMenuOpen) {
        e.preventDefault();
        setRadialOpen(false);
        setRadialSelectedIndex(null);
        setQuickTrayOpen(false);
        setActiveDockTab(null);
        closeTransientMenus();
        onReturnFocus();
        return;
      }

      if (e.key === 'Enter' && !discoveryOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const targetEl = e.target as HTMLElement | null;
        if (!targetEl || targetEl === document.body || targetEl.tagName === 'CANVAS') {
          e.preventDefault();
          chatInputRef.current?.focus();
          return;
        }
      }

      if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !discoveryOpen) {
        e.preventDefault();
        setRadialOpen(false);
        setActiveDockTab(null);
        closeTransientMenus();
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
        closeTransientMenus();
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
  }, [
    discoveryOpen,
    radialOpen,
    quickTrayOpen,
    activeDockTab,
    controlsHelpOpen,
    mountsPopoverOpen,
    reactionsOpen,
    toolsMenuOpen,
    closeTransientMenus,
    onReturnFocus,
    triggerPinnedSlot,
  ]);

  const localPlayer = useMemo(
    () => snapshot.players.find((p) => p.id === localPlayerId),
    [snapshot.players, localPlayerId]
  );

  const avatarThumb = useMemo(() => {
    const charId = localPlayer?.characterId ?? 'meo-huh';
    return createCharacterPreviewDataUrl(charId, false, 0);
  }, [localPlayer?.characterId]);

  const avatarName = useMemo(() => {
    const charId = localPlayer?.characterId ?? 'meo-huh';
    return t.characters[charId]?.name ?? getCharacterById(charId).id;
  }, [localPlayer?.characterId, t.characters]);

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
    closeTransientMenus();
    setActiveDockTab((prev) => (prev === tab ? null : tab));
  };

  const currentLocomotion: LocomotionMode = localPlayer?.locomotion ?? 'walk';
  const currentMountSpec = getLocomotionMountSpec(currentLocomotion);
  const hasActiveStudioMode =
    isPetAutoWander ||
    snapshot.silentMode ||
    snapshot.magnifyEmotes ||
    snapshot.roleSwapMode ||
    snapshot.votingZone.active ||
    activeDockTab === 'accessories' ||
    activeDockTab === 'stickers' ||
    activeDockTab === 'scamper' ||
    activeDockTab === 'botLab';

  const { votingZone } = snapshot;
  const agreeCount = votingZone.agreeCount + votingZone.quickVoteAgree;
  const disagreeCount = votingZone.disagreeCount + votingZone.quickVoteDisagree;
  const totalVotes = agreeCount + disagreeCount;
  const showVotingPill = votingZone.active || totalVotes > 0;
  const agreePct = totalVotes > 0 ? Math.round((agreeCount / totalVotes) * 100) : 50;
  const disagreePct = totalVotes > 0 ? 100 - agreePct : 50;

  return (
    <>
      <style>{HUD_STYLES}</style>

      {/* 1. Top-Right Cohesive Room Status Bar */}
      <div
        data-testid="room-top-right-hud"
        data-hud-chrome="true"
        style={{
          position: 'fixed',
          top: '14px',
          right: '16px',
          zIndex: 50,
          pointerEvents: 'auto',
          maxWidth: 'calc(100vw - 32px)',
          height: '38px',
          borderRadius: '999px',
          padding: '0 6px 0 10px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          ...GLASS_BAR_STYLE,
        }}
      >
        {/* Live status dot + #CODE (click to copy) */}
        <button
          type="button"
          data-testid="copy-room-code-btn"
          className="spirit-hud-btn"
          title={copiedCode ? t.hud.copied : t.hud.copyCode}
          onKeyDown={preventSpaceClick}
          onClick={(e) => {
            e.currentTarget.blur();
            handleCopyCode();
            onReturnFocus();
          }}
          style={{
            height: '26px',
            padding: '0 8px',
            borderRadius: '999px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            background: copiedCode ? 'rgba(52, 211, 153, 0.14)' : 'rgba(255, 255, 255, 0.05)',
            color: copiedCode ? '#a7f3d0' : '#f3f4f6',
            fontSize: '0.74rem',
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '0.02em',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            flexShrink: 0,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '999px',
              background: '#34d399',
              boxShadow: '0 0 8px rgba(52, 211, 153, 0.55)',
            }}
          />
          <span>#{snapshot.roomCode}</span>
          {copiedCode ? (
            <Check size={12} color="#34d399" />
          ) : (
            <Copy size={12} color="#9ca3af" />
          )}
        </button>

        <HairlineDivider height={16} />

        {/* Online count + Vibe pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.73rem',
            color: '#9ca3af',
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            title={`${snapshot.players.length} ${t.hud.onlineLabel}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            <Users size={13} color="#9ca3af" />
            <span style={{ color: '#f3f4f6', fontWeight: 600 }}>{snapshot.players.length}</span>
          </span>

          <span
            style={{
              height: '22px',
              padding: '0 7px',
              borderRadius: '999px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.71rem',
              color: '#9ca3af',
            }}
          >
            <Sparkles size={11} color="#9ca3af" />
            <span>{t.hud.vibeLabel}</span>
            <span style={{ color: '#f3f4f6', fontWeight: 600 }}>
              {snapshot.vibeMetrics.vibeScore}
            </span>
          </span>

          {snapshot.silentMode && (
            <span
              title={t.hud.silentBadge}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                color: '#fca5a5',
              }}
            >
              <MicOff size={13} />
            </span>
          )}
        </div>

        <HairlineDivider height={16} />

        {/* Wall clock & session timer */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            whiteSpace: 'nowrap',
          }}
        >
          <HudWallClock />
          <span style={{ color: '#6b7280', fontSize: '0.7rem' }}>/</span>
          <HudSessionTimer roomCode={snapshot.roomCode} />
        </div>

        <HairlineDivider height={16} />

        {/* Utility Icon Cluster: Audio Mute, Settings, Language, Controls (?), Leave */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
          {onToggleAudioMute && (
            <button
              type="button"
              className="spirit-hud-btn"
              aria-label={audioMuted ? 'Unmute SFX' : 'Mute SFX'}
              title={audioMuted ? 'Unmute SFX' : 'Mute SFX'}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAudioMute();
                onReturnFocus();
              }}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                border: '1px solid transparent',
                background: audioMuted ? 'rgba(239, 68, 68, 0.14)' : 'transparent',
                color: audioMuted ? '#fca5a5' : '#9ca3af',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
            >
              {audioMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          )}

          {onToggleSettings && (
            <button
              type="button"
              data-testid="room-settings-btn"
              className="spirit-hud-btn"
              title={isVi ? 'Cài đặt tốc độ & độ nhạy' : 'Camera & Pet Settings'}
              aria-label={isVi ? 'Cài đặt tốc độ & độ nhạy' : 'Camera & Pet Settings'}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                setControlsHelpOpen(false);
                onToggleSettings();
              }}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                border: settingsOpen
                  ? '1px solid rgba(255, 255, 255, 0.18)'
                  : '1px solid transparent',
                background: settingsOpen ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
                color: settingsOpen ? '#f3f4f6' : '#9ca3af',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
            >
              <Settings size={15} />
            </button>
          )}

          <button
            type="button"
            data-testid="hud-locale-toggle"
            className="spirit-hud-btn"
            title={isVi ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onLocaleChange(locale === 'en' ? 'vi' : 'en');
              onReturnFocus();
            }}
            style={{
              height: '26px',
              padding: '0 7px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              background: 'rgba(255, 255, 255, 0.05)',
              color: '#d1d5db',
              fontSize: '0.68rem',
              fontWeight: 600,
              letterSpacing: '0.03em',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {locale.toUpperCase()}
          </button>

          <button
            type="button"
            data-testid="room-controls-help-btn"
            className="spirit-hud-btn"
            title={isVi ? 'Phím tắt & Điều khiển' : 'Controls & Shortcuts'}
            aria-label={isVi ? 'Phím tắt & Điều khiển' : 'Controls & Shortcuts'}
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              setMountsPopoverOpen(false);
              setReactionsOpen(false);
              setToolsMenuOpen(false);
              setControlsHelpOpen((prev) => !prev);
              onReturnFocus();
            }}
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '999px',
              border: controlsHelpOpen
                ? '1px solid rgba(255, 255, 255, 0.18)'
                : '1px solid transparent',
              background: controlsHelpOpen ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
              color: controlsHelpOpen ? '#f3f4f6' : '#9ca3af',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
            }}
          >
            <HelpCircle size={15} />
          </button>

          <button
            type="button"
            data-testid="dock-leave-btn"
            className="spirit-hud-leave"
            title={t.hud.leaveRoom}
            aria-label={t.hud.leaveRoom}
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onLeaveRoom();
              onReturnFocus();
            }}
            style={{
              height: '28px',
              padding: '0 9px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              background: 'rgba(255, 255, 255, 0.05)',
              color: '#d1d5db',
              fontSize: '0.72rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              flexShrink: 0,
            }}
          >
            <LogOut size={14} />
            <span>{t.hud.leaveRoom}</span>
          </button>
        </div>
      </div>

      {/* Controls & Shortcuts Popover (folded from bottom strip into Top-Right ? button) */}
      {controlsHelpOpen && (
        <div
          data-testid="room-controls-popover"
          data-hud-chrome="true"
          style={{
            position: 'fixed',
            top: '60px',
            right: '16px',
            width: 'min(300px, calc(100vw - 32px))',
            zIndex: 56,
            pointerEvents: 'auto',
            borderRadius: '14px',
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            animation: 'hudPopoverReveal 140ms ease-out',
            ...GLASS_POPOVER_STYLE,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              paddingBottom: '6px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.78rem',
                fontWeight: 600,
                color: '#f3f4f6',
              }}
            >
              <HelpCircle size={14} color="#9ca3af" />
              <span>{isVi ? 'Phím tắt & Điều khiển' : 'Controls & Shortcuts'}</span>
            </span>
            <button
              type="button"
              aria-label="Close shortcuts"
              onKeyDown={preventSpaceClick}
              onClick={() => {
                setControlsHelpOpen(false);
                onReturnFocus();
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#9ca3af',
                cursor: 'pointer',
                padding: '2px',
                display: 'inline-flex',
              }}
            >
              <X size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.72rem' }}>
            {[
              { k: 'WASD', v: isVi ? 'Di chuyển linh thú' : 'Move spirit' },
              { k: 'Space', v: isVi ? 'Nhảy / Bay lên' : 'Jump / Fly up' },
              { k: 'E', v: isVi ? 'Tuyệt chiêu nhân vật' : 'Signature skill' },
              { k: 'Hold Q', v: isVi ? 'Vòng xoay hành động nhanh' : 'Quick action wheel' },
              { k: 'G', v: isVi ? 'Bảng VFX & Tương tác' : 'Quick VFX & Actions tray' },
              { k: 'Tab', v: isVi ? 'Kho Khám Phá Linh Thú' : 'Spirit Discovery Catalog' },
              { k: 'Enter', v: isVi ? 'Mở ô chat nhanh' : 'Focus chat input' },
              { k: 'Esc', v: isVi ? 'Đóng bảng / trả chuột' : 'Close menu / return focus' },
            ].map((row) => (
              <div
                key={row.k}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span style={{ color: '#9ca3af' }}>{row.v}</span>
                <kbd
                  style={{
                    padding: '2px 6px',
                    borderRadius: '6px',
                    background: 'rgba(255, 255, 255, 0.06)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: '#f3f4f6',
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    fontFamily: FONT_STACK,
                  }}
                >
                  {row.k}
                </kbd>
              </div>
            ))}
          </div>

          <div
            data-testid="room-controls-hint"
            style={{
              marginTop: '2px',
              paddingTop: '6px',
              borderTop: '1px solid rgba(255, 255, 255, 0.07)',
              fontSize: '0.66rem',
              color: '#6b7280',
              lineHeight: 1.35,
            }}
          >
            {t.hud.controlsHint}
          </div>
        </div>
      )}

      {/* Spatial Voting Counter Pill (Top-Center, only when active or votes exist) */}
      {showVotingPill && (
        <div
          data-testid="spatial-voting-pill"
          style={{
            position: 'fixed',
            top: '62px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 48,
            pointerEvents: 'auto',
            minWidth: '280px',
            maxWidth: 'min(420px, 86vw)',
            padding: '8px 14px',
            borderRadius: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
            ...GLASS_POPOVER_STYLE,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <span
              data-testid="spatial-voting-question"
              style={{
                fontSize: '0.76rem',
                fontWeight: 600,
                color: '#f3f4f6',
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
              className="spirit-hud-btn"
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleTab('scamper');
                onReturnFocus();
              }}
              style={{
                padding: '2px 8px',
                borderRadius: '999px',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                background: 'rgba(255, 255, 255, 0.06)',
                color: '#d1d5db',
                fontSize: '0.64rem',
                fontWeight: 600,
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
              gap: '10px',
              fontSize: '0.68rem',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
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
              height: '5px',
              borderRadius: '999px',
              background: 'rgba(239, 68, 68, 0.6)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${agreePct}%`,
                height: '100%',
                background: '#22c55e',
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
            top: showVotingPill ? '132px' : '64px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 52,
            pointerEvents: 'none',
            padding: '7px 14px',
            borderRadius: '999px',
            fontSize: '0.78rem',
            fontWeight: 600,
            letterSpacing: '0.01em',
            animation: 'hudBannerSlideIn 200ms ease-out forwards',
            whiteSpace: 'nowrap',
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            ...GLASS_POPOVER_STYLE,
            border: '1px solid rgba(255, 255, 255, 0.14)',
          }}
        >
          <Sparkles size={14} color={toast.tone === 'combo' ? '#fbbf24' : '#34d399'} />
          <span>{toast.text}</span>
        </div>
      )}

      {/* Mounts Quick Picker Popover (anchored above Zone 1) */}
      {mountsPopoverOpen && (
        <div
          data-testid="dock-mounts-popover"
          data-hud-chrome="true"
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
              e.preventDefault();
              setMountsPopoverOpen(false);
              onReturnFocus();
            }
          }}
          style={{
            position: 'fixed',
            bottom: '76px',
            left: '50%',
            transform: 'translateX(-220px)',
            width: 'min(320px, calc(100vw - 32px))',
            maxHeight: 'min(52vh, 360px)',
            zIndex: 55,
            pointerEvents: 'auto',
            borderRadius: '16px',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            animation: 'hudPopoverReveal 140ms ease-out',
            ...GLASS_POPOVER_STYLE,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              paddingBottom: '6px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#f3f4f6',
              }}
            >
              <Rocket size={15} color="#9ca3af" />
              <span>{t.hud.mountsBtn}</span>
            </span>
            <button
              type="button"
              aria-label="Close mounts"
              onKeyDown={preventSpaceClick}
              onClick={() => {
                setMountsPopoverOpen(false);
                onReturnFocus();
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#9ca3af',
                cursor: 'pointer',
                padding: '2px',
                display: 'inline-flex',
              }}
            >
              <X size={14} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '5px',
              overflowY: 'auto',
              paddingRight: '2px',
            }}
          >
            {LOCOMOTION_MOUNTS.map((mount) => {
              const active = currentLocomotion === mount.id;
              return (
                <button
                  key={mount.id}
                  type="button"
                  data-testid={`mount-option-${mount.id}`}
                  className="spirit-hud-btn"
                  onKeyDown={preventSpaceClick}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSetLocomotion(mount.id);
                    updatePrefs((prev) => recordRecentPref(prev, 'mount', mount.id));
                    onUiSelect?.();
                    setMountsPopoverOpen(false);
                    onReturnFocus();
                  }}
                  style={{
                    padding: '7px 9px',
                    borderRadius: '10px',
                    border: active
                      ? '1px solid rgba(255, 255, 255, 0.22)'
                      : '1px solid rgba(255, 255, 255, 0.07)',
                    background: active ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                    color: active ? '#f3f4f6' : '#d1d5db',
                    fontSize: '0.73rem',
                    fontWeight: active ? 600 : 500,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ color: active ? '#f3f4f6' : '#9ca3af', display: 'inline-flex' }}>
                    <MountCategoryIcon category={mount.category} size={14} />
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
                    {t.options.locomotion[mount.id]}
                  </span>
                  {active && <ActiveDot color="#38bdf8" />}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="spirit-hud-btn"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              setMountsPopoverOpen(false);
              setActiveDockTab(null);
              setQuickTrayOpen(false);
              setDiscoveryInitialTab('mount');
              setDiscoveryOpen(true);
              onUiSelect?.();
            }}
            style={{
              padding: '6px 10px',
              borderRadius: '9px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              background: 'rgba(255, 255, 255, 0.04)',
              color: '#9ca3af',
              fontSize: '0.7rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
            }}
          >
            <Compass size={13} />
            <span>
              {isVi ? 'Xem chi tiết trong Kho đồ' : 'Inspect All in Catalog'}
            </span>
          </button>
        </div>
      )}

      {/* Floating Quick-Reactions Strip (anchored above Zone 2 Smile button) */}
      {reactionsOpen && (
        <div
          data-testid="dock-reactions-popover"
          data-hud-chrome="true"
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
              e.preventDefault();
              setReactionsOpen(false);
              onReturnFocus();
            }
          }}
          style={{
            position: 'fixed',
            bottom: '76px',
            left: '50%',
            transform: 'translateX(-50%)',
            maxWidth: 'min(92vw, 420px)',
            zIndex: 55,
            pointerEvents: 'auto',
            borderRadius: '16px',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            animation: 'hudPopoverReveal 140ms ease-out',
            ...GLASS_POPOVER_STYLE,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.76rem',
                fontWeight: 600,
                color: '#f3f4f6',
              }}
            >
              <Smile size={14} color="#9ca3af" />
              <span>{isVi ? 'Biểu cảm nhanh' : 'Quick Reactions'}</span>
            </span>
            <span style={{ fontSize: '0.65rem', color: '#6b7280' }}>
              {isVi ? 'Giữ Q: Vòng xoay' : 'Hold Q: Wheel'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
            {discoveryPrefs.pinnedWheel.slice(0, 6).map((slot, idx) => {
              const { label } = resolvePinnedSlotMeta(slot, locale);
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
                  className="spirit-hud-btn"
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
                    e.currentTarget.blur();
                    if (e.detail === 0) {
                      triggerPinnedSlot(slot);
                      setReactionsOpen(false);
                      onReturnFocus();
                    }
                  }}
                  style={{
                    width: '38px',
                    height: '38px',
                    padding: 0,
                    borderRadius: '10px',
                    border: isDragging
                      ? '1px dashed rgba(255, 255, 255, 0.45)'
                      : '1px solid rgba(255, 255, 255, 0.09)',
                    background: isDragging ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.05)',
                    color: '#f3f4f6',
                    cursor: dockDragIdx !== null ? 'grabbing' : 'pointer',
                    transform: isDragging ? 'scale(1.08)' : 'scale(1)',
                    transition: 'transform 100ms ease',
                    userSelect: 'none',
                    touchAction: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <PinnedSlotIcon slot={slot} locale={locale} size={24} />
                </button>
              );
            })}

            <HairlineDivider height={24} />

            <button
              type="button"
              data-testid="dock-tab-emotes"
              className="spirit-hud-btn"
              title={t.docks.emotes}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleTab('emotes');
                onReturnFocus();
              }}
              style={{
                height: '38px',
                padding: '0 10px',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                background: 'rgba(255, 255, 255, 0.05)',
                color: '#d1d5db',
                fontSize: '0.71rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Smile size={14} />
              <span>{t.docks.emotes}</span>
            </button>

            <button
              type="button"
              data-testid="dock-quick-tray-btn"
              className="spirit-hud-btn"
              title={t.discovery.quickTrayBtn}
              aria-label={t.discovery.quickTrayBtn}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                setReactionsOpen(false);
                setActiveDockTab(null);
                setDiscoveryOpen(false);
                setQuickTrayOpen((prev) => !prev);
                onUiSelect?.();
                onReturnFocus();
              }}
              style={{
                height: '38px',
                padding: '0 9px',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                background: 'rgba(255, 255, 255, 0.05)',
                color: '#d1d5db',
                fontSize: '0.71rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Sparkles size={14} />
              <span>[G]</span>
            </button>
          </div>
        </div>
      )}

      {/* Tools / Studio Popover (anchored above Zone 3) */}
      {toolsMenuOpen && (
        <div
          data-testid="dock-tools-popover"
          data-hud-chrome="true"
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
              e.preventDefault();
              setToolsMenuOpen(false);
              onReturnFocus();
            }
          }}
          style={{
            position: 'fixed',
            bottom: '76px',
            left: '50%',
            transform: 'translateX(60px)',
            width: 'min(312px, calc(100vw - 32px))',
            zIndex: 55,
            pointerEvents: 'auto',
            borderRadius: '16px',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            animation: 'hudPopoverReveal 140ms ease-out',
            ...GLASS_POPOVER_STYLE,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              paddingBottom: '6px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#f3f4f6',
              }}
            >
              <SlidersHorizontal size={14} color="#9ca3af" />
              <span>{isVi ? 'Công cụ Studio' : 'Studio Tools'}</span>
            </span>
            <button
              type="button"
              aria-label="Close studio tools"
              onKeyDown={preventSpaceClick}
              onClick={() => {
                setToolsMenuOpen(false);
                onReturnFocus();
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#9ca3af',
                cursor: 'pointer',
                padding: '2px',
                display: 'inline-flex',
              }}
            >
              <X size={14} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <ToolMenuCard
              testId="dock-tab-accessories"
              icon={<Wand2 size={15} />}
              label={t.docks.accessories}
              subtitle={isVi ? 'Mũ, kính & bảng tên' : 'Gear & status'}
              active={activeDockTab === 'accessories'}
              onClick={() => {
                toggleTab('accessories');
                onReturnFocus();
              }}
            />
            <ToolMenuCard
              testId="dock-tab-stickers"
              icon={<Sticker size={15} />}
              label={t.docks.stickers}
              subtitle={isVi ? 'Dán sàn 30s' : 'Floor drops'}
              active={activeDockTab === 'stickers'}
              onClick={() => {
                toggleTab('stickers');
                onReturnFocus();
              }}
            />
            <ToolMenuCard
              testId="dock-tab-scamper"
              icon={<Layers size={15} />}
              label={t.docks.scamper}
              subtitle={
                snapshot.silentMode
                  ? t.hud.silentBadge
                  : snapshot.votingZone.active
                    ? t.hud.votingDefaultTitle
                    : isVi
                      ? 'Biến hình & Poll'
                      : 'Modes & Polls'
              }
              active={
                activeDockTab === 'scamper' ||
                snapshot.silentMode ||
                snapshot.magnifyEmotes ||
                snapshot.roleSwapMode ||
                snapshot.votingZone.active
              }
              accentColor={snapshot.silentMode ? '#f87171' : '#38bdf8'}
              onClick={() => {
                toggleTab('scamper');
                onReturnFocus();
              }}
            />
            <ToolMenuCard
              testId="dock-tab-botLab"
              icon={<Bot size={15} />}
              label={t.docks.botLab}
              subtitle={isVi ? 'Bot & sự kiện' : 'Bots & events'}
              active={activeDockTab === 'botLab'}
              onClick={() => {
                toggleTab('botLab');
                onReturnFocus();
              }}
            />
          </div>

          {(onEnterFocusWindow || onTogglePetAutoWander) && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '5px',
                paddingTop: '4px',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              {onEnterFocusWindow && (
                <button
                  type="button"
                  data-testid="dock-focus-lock-btn"
                  className="spirit-hud-btn"
                  onKeyDown={preventSpaceClick}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setToolsMenuOpen(false);
                    setActiveDockTab(null);
                    setDiscoveryOpen(false);
                    setQuickTrayOpen(false);
                    onUiSelect?.();
                    onEnterFocusWindow();
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    background: 'rgba(255, 255, 255, 0.04)',
                    color: '#f3f4f6',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <Lock size={15} color="#9ca3af" />
                    <span>{t.hud.focusLockBtn}</span>
                  </span>
                  <span style={{ fontSize: '0.67rem', color: '#6b7280' }}>
                    {isVi ? 'Cửa sổ học' : 'Study view'}
                  </span>
                </button>
              )}

              {onTogglePetAutoWander && (
                <button
                  type="button"
                  data-testid="dock-pet-auto-wander-toggle"
                  className="spirit-hud-btn"
                  onKeyDown={preventSpaceClick}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTogglePetAutoWander();
                    onReturnFocus();
                  }}
                  title={
                    isVi
                      ? 'Bật/tắt chế độ Pet tự đi dạo quanh bản đồ (nhấn WASD để lấy lại điều khiển)'
                      : 'Toggle Pet Auto-Wander (press WASD anytime to take control)'
                  }
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '10px',
                    border: isPetAutoWander
                      ? '1px solid rgba(255, 255, 255, 0.2)'
                      : '1px solid rgba(255, 255, 255, 0.08)',
                    background: isPetAutoWander
                      ? 'rgba(255, 255, 255, 0.12)'
                      : 'rgba(255, 255, 255, 0.04)',
                    color: '#f3f4f6',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <Footprints size={15} color={isPetAutoWander ? '#34d399' : '#9ca3af'} />
                    <span>{isVi ? 'Tự đi dạo' : 'Auto Wander'}</span>
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      background: isPetAutoWander
                        ? 'rgba(52, 211, 153, 0.16)'
                        : 'rgba(255, 255, 255, 0.06)',
                      color: isPetAutoWander ? '#a7f3d0' : '#9ca3af',
                      fontSize: '0.64rem',
                      fontWeight: 600,
                    }}
                  >
                    {isPetAutoWander && <ActiveDot color="#34d399" />}
                    <span>{isPetAutoWander ? 'ON' : 'OFF'}</span>
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Quick Dock Popovers (Gear, Stickers, SCAMPER, Bot Lab, All Emotes) */}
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

      {/* 2. Decluttered 3-Zone Centered Bottom Dock */}
      <div
        data-testid="room-bottom-dock"
        data-hud-chrome="true"
        onKeyDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          bottom: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 50,
          pointerEvents: 'auto',
          width: 'max-content',
          maxWidth: 'min(92vw, 780px)',
          minHeight: '48px',
          borderRadius: '999px',
          padding: '5px 8px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          flexWrap: 'nowrap',
          overflowX: 'auto',
          scrollbarWidth: 'none',
          ...GLASS_BAR_STYLE,
        }}
      >
        {/* Zone 1 - Presence & Move */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <button
            type="button"
            data-testid="dock-avatar-btn"
            className="spirit-hud-btn"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              closeTransientMenus();
              onOpenLobby();
              onReturnFocus();
            }}
            title={`${t.hud.switchSpirit}: ${avatarName}`}
            aria-label={`${t.hud.switchSpirit}: ${avatarName}`}
            style={{
              height: '36px',
              padding: '0 8px 0 5px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              background: 'rgba(255, 255, 255, 0.05)',
              color: '#f3f4f6',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              flexShrink: 0,
            }}
          >
            <img
              src={avatarThumb}
              alt={avatarName}
              width={24}
              height={24}
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '999px',
                background: 'rgba(255, 255, 255, 0.06)',
                imageRendering: 'pixelated',
                objectFit: 'contain',
              }}
            />
            <ChevronDown size={13} color="#9ca3af" />
          </button>

          {/* Segmented 3rd / 1st View Toggle */}
          <button
            type="button"
            data-testid="dock-camera-toggle"
            className="spirit-hud-btn"
            title={
              cameraViewMode === 'third_person' ? t.hud.thirdPersonCam : t.hud.firstPersonCam
            }
            aria-label={
              cameraViewMode === 'third_person' ? t.hud.thirdPersonCam : t.hud.firstPersonCam
            }
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCameraView();
              onReturnFocus();
            }}
            style={{
              height: '36px',
              padding: '3px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              background: 'rgba(255, 255, 255, 0.04)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2px',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                height: '28px',
                padding: '0 8px',
                borderRadius: '999px',
                background:
                  cameraViewMode === 'third_person' ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
                color: cameraViewMode === 'third_person' ? '#f3f4f6' : '#9ca3af',
                fontSize: '0.7rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Eye size={13} />
              <span>3rd</span>
            </span>
            <span
              style={{
                height: '28px',
                padding: '0 8px',
                borderRadius: '999px',
                background:
                  cameraViewMode === 'first_person' ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
                color: cameraViewMode === 'first_person' ? '#f3f4f6' : '#9ca3af',
                fontSize: '0.7rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              1st
            </span>
          </button>

          {/* Fly Toggle */}
          <button
            type="button"
            data-testid="dock-fly-toggle"
            className="spirit-hud-btn"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFlight?.();
              onReturnFocus();
            }}
            title={isFlying ? t.hud.landingBtn : t.hud.flyBtn}
            style={{
              height: '36px',
              padding: '0 10px',
              borderRadius: '999px',
              border: isFlying
                ? '1px solid rgba(255, 255, 255, 0.2)'
                : '1px solid rgba(255, 255, 255, 0.08)',
              background: isFlying ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.05)',
              color: isFlying ? '#f3f4f6' : '#d1d5db',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
            }}
          >
            <Wind size={15} color={isFlying ? '#38bdf8' : '#9ca3af'} />
            <span>{t.hud.flyBtn}</span>
            {isFlying && <ActiveDot color="#38bdf8" />}
          </button>

          {/* Mounts Popover Trigger */}
          <button
            type="button"
            data-testid="dock-mounts-btn"
            className="spirit-hud-btn"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveDockTab(null);
              setQuickTrayOpen(false);
              setControlsHelpOpen(false);
              setReactionsOpen(false);
              setToolsMenuOpen(false);
              setMountsPopoverOpen((prev) => !prev);
              onUiSelect?.();
            }}
            title={`${t.hud.mountsBtn}: ${t.options.locomotion[currentLocomotion]}`}
            style={{
              height: '36px',
              padding: '0 10px',
              borderRadius: '999px',
              border:
                mountsPopoverOpen || currentLocomotion !== 'walk'
                  ? '1px solid rgba(255, 255, 255, 0.2)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
              background:
                mountsPopoverOpen || currentLocomotion !== 'walk'
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(255, 255, 255, 0.05)',
              color:
                mountsPopoverOpen || currentLocomotion !== 'walk' ? '#f3f4f6' : '#d1d5db',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
            }}
          >
            <MountCategoryIcon category={currentMountSpec.category} size={15} />
            <span>{t.hud.mountsBtn}</span>
            {currentLocomotion !== 'walk' && <ActiveDot color="#38bdf8" />}
          </button>
        </div>

        <HairlineDivider height={20} />

        {/* Zone 2 - Chat & Express */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <form
            onSubmit={handleSubmitChat}
            style={{
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              background: chatFocused ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 255, 255, 0.05)',
              border: chatFocused
                ? '1px solid rgba(255, 255, 255, 0.22)'
                : '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '999px',
              padding: '0 4px 0 11px',
              transition: 'background-color 150ms ease, border-color 150ms ease',
            }}
          >
            <input
              ref={chatInputRef}
              type="text"
              data-testid="room-chat-input"
              maxLength={140}
              value={chatText}
              placeholder={
                snapshot.silentMode
                  ? t.hud.chatMutedHint
                  : isVi
                    ? 'Nhắn gì đó...'
                    : 'Say something...'
              }
              onFocus={() => {
                setChatFocused(true);
                onTypingChange(true);
              }}
              onBlur={() => {
                setChatFocused(false);
                onTypingChange(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.currentTarget.blur();
                  setChatFocused(false);
                  onTypingChange(false);
                  onReturnFocus();
                }
              }}
              onChange={(e) => setChatText(e.target.value)}
              style={{
                width: chatFocused || chatText.length > 0 ? '185px' : '128px',
                transition: 'width 180ms ease',
                background: 'transparent',
                border: 'none',
                color: '#f3f4f6',
                fontSize: '0.75rem',
                fontFamily: FONT_STACK,
                outline: 'none',
              }}
            />
            <button
              type="submit"
              aria-label={t.hud.send}
              className="spirit-hud-btn"
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                if (!chatText.trim()) {
                  e.currentTarget.blur();
                  onReturnFocus();
                }
              }}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                border: 'none',
                background: chatText.trim()
                  ? 'rgba(255, 255, 255, 0.16)'
                  : 'rgba(255, 255, 255, 0.06)',
                color: chatText.trim() ? '#f3f4f6' : '#9ca3af',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              <Send size={13} />
            </button>
          </form>

          {/* Single Crisp Quick-Reactions Trigger */}
          <button
            type="button"
            data-testid="dock-reactions-btn"
            className="spirit-hud-btn"
            title={isVi ? 'Biểu cảm nhanh & VFX' : 'Quick Reactions & Emotes'}
            aria-label={isVi ? 'Biểu cảm nhanh & VFX' : 'Quick Reactions & Emotes'}
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveDockTab(null);
              setDiscoveryOpen(false);
              setControlsHelpOpen(false);
              setMountsPopoverOpen(false);
              setToolsMenuOpen(false);
              setReactionsOpen((prev) => !prev);
              onUiSelect?.();
              onReturnFocus();
            }}
            style={{
              width: '36px',
              height: '36px',
              padding: 0,
              borderRadius: '999px',
              border:
                reactionsOpen || quickTrayOpen || activeDockTab === 'emotes'
                  ? '1px solid rgba(255, 255, 255, 0.22)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
              background:
                reactionsOpen || quickTrayOpen || activeDockTab === 'emotes'
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(255, 255, 255, 0.05)',
              color:
                reactionsOpen || quickTrayOpen || activeDockTab === 'emotes'
                  ? '#f3f4f6'
                  : '#d1d5db',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Smile size={16} />
          </button>

          {/* Signature Skill [E] */}
          <button
            type="button"
            data-testid="dock-skill-btn"
            className="spirit-hud-btn"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerAction();
              onReturnFocus();
            }}
            style={{
              height: '36px',
              padding: '0 11px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              background: 'rgba(255, 255, 255, 0.08)',
              color: '#f3f4f6',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              whiteSpace: 'nowrap',
            }}
          >
            <Zap size={15} color="#fbbf24" />
            <span>{t.hud.actionKeyHint}</span>
          </button>
        </div>

        <HairlineDivider height={20} />

        {/* Zone 3 - Catalog & Studio Tools */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <button
            type="button"
            data-testid="dock-discovery-btn"
            className="spirit-hud-btn"
            title={t.hud.discoveryHint}
            aria-label={t.hud.discoveryHint}
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveDockTab(null);
              setQuickTrayOpen(false);
              closeTransientMenus();
              setDiscoveryInitialTab('character');
              setDiscoveryOpen((prev) => !prev);
              onUiSelect?.();
            }}
            style={{
              height: '36px',
              padding: '0 10px',
              borderRadius: '999px',
              border: discoveryOpen
                ? '1px solid rgba(255, 255, 255, 0.22)'
                : '1px solid rgba(255, 255, 255, 0.08)',
              background: discoveryOpen
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(255, 255, 255, 0.05)',
              color: discoveryOpen ? '#f3f4f6' : '#d1d5db',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
            }}
          >
            <Compass size={15} color={discoveryOpen ? '#38bdf8' : '#9ca3af'} />
            <span>{t.discovery.buttonLabel}</span>
            <span
              style={{
                fontSize: '0.63rem',
                color: '#6b7280',
                fontWeight: 600,
              }}
            >
              [Tab]
            </span>
          </button>

          <button
            type="button"
            data-testid="dock-tools-btn"
            className="spirit-hud-btn"
            title={isVi ? 'Công cụ Studio' : 'Studio Tools'}
            aria-label={isVi ? 'Công cụ Studio' : 'Studio Tools'}
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              setDiscoveryOpen(false);
              setQuickTrayOpen(false);
              setControlsHelpOpen(false);
              setMountsPopoverOpen(false);
              setReactionsOpen(false);
              setToolsMenuOpen((prev) => !prev);
              onUiSelect?.();
              onReturnFocus();
            }}
            style={{
              position: 'relative',
              width: '36px',
              height: '36px',
              padding: 0,
              borderRadius: '999px',
              border:
                toolsMenuOpen || hasActiveStudioMode
                  ? '1px solid rgba(255, 255, 255, 0.22)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
              background:
                toolsMenuOpen || hasActiveStudioMode
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(255, 255, 255, 0.05)',
              color: toolsMenuOpen || hasActiveStudioMode ? '#f3f4f6' : '#d1d5db',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <LayoutGrid size={15} />
            {hasActiveStudioMode && (
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: '5px',
                  right: '5px',
                  width: '5px',
                  height: '5px',
                  borderRadius: '999px',
                  background: isPetAutoWander ? '#34d399' : '#38bdf8',
                  boxShadow: `0 0 6px ${isPetAutoWander ? '#34d399' : '#38bdf8'}`,
                }}
              />
            )}
          </button>
        </div>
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

      {/* Contextual Quick VFX & Interactions Tray (above dock, [G] or Quick Reactions button) */}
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

const ToolMenuCard: React.FC<{
  testId: string;
  icon: React.ReactNode;
  label: string;
  subtitle: string;
  active: boolean;
  accentColor?: string;
  onClick: () => void;
}> = ({ testId, icon, label, subtitle, active, accentColor = '#38bdf8', onClick }) => (
  <button
    type="button"
    data-testid={testId}
    className="spirit-hud-btn"
    onKeyDown={preventSpaceClick}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    style={{
      padding: '8px 10px',
      borderRadius: '10px',
      border: active
        ? '1px solid rgba(255, 255, 255, 0.22)'
        : '1px solid rgba(255, 255, 255, 0.08)',
      background: active ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.04)',
      color: '#f3f4f6',
      cursor: 'pointer',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      gap: '3px',
      textAlign: 'left',
    }}
  >
    <div
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '6px',
      }}
    >
      <span style={{ color: active ? '#f3f4f6' : '#9ca3af', display: 'inline-flex' }}>
        {icon}
      </span>
      {active && <ActiveDot color={accentColor} />}
    </div>
    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#f3f4f6' }}>{label}</span>
    <span
      style={{
        fontSize: '0.64rem',
        color: '#9ca3af',
        maxWidth: '100%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {subtitle}
    </span>
  </button>
);
