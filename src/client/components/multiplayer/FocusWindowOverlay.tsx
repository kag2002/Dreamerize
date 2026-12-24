import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Flame,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ROOM_DICTIONARY } from '../../../shared/i18n/roomI18n';
import type { CharacterId, Locale } from '../../../shared/types/multiplayer';
import { createCharacterPreviewDataUrl } from '../../scene/avatars/PixelSpriteBakery';
import { startVisibilityAwareInterval } from './discovery/discoveryPrefs';
import { useViewportProfile } from '../../hooks/useViewportProfile';

export interface FocusCoStudier {
  id: string;
  name: string;
  characterId: CharacterId;
  studyingSince?: number;
}

export interface FocusWindowOverlayProps {
  isOpen: boolean;
  locale: Locale;
  characterId: CharacterId;
  remotePlayersCount: number;
  studierCount: number;
  coStudiers?: FocusCoStudier[];
  localStudyingSince?: number;
  hasBots: boolean;
  onSpawnBots: () => void;
  onClearBots: () => void;
  onBotsStudy: () => void;
  onNudgeHeight: (deltaMeters: number) => void;
  onZoom: (deltaFov: number) => void;
  onResetView: () => void;
  onExit: () => void;
  onTimerCompleteSound?: () => void;
}

const CO_STUDIER_ROOM_SLOTS = [
  { left: '21.5%', top: '7vh', size: 'min(17vw, 200px)', z: 63, dim: 0.46 },
  { left: '1.0%', top: '2vh', size: 'min(15vw, 175px)', z: 62, dim: 0.38 },
  { left: '23.5%', top: '34vh', size: 'min(15.5vw, 182px)', z: 63, dim: 0.44 },
  { left: '13.5%', top: '1.5vh', size: 'min(13.5vw, 155px)', z: 62, dim: 0.34 },
  { left: '26.5%', top: '19.5vh', size: 'min(13.5vw, 155px)', z: 62, dim: 0.36 },
  { left: '0.5%', top: '25vh', size: 'min(13vw, 150px)', z: 62, dim: 0.32 },
];

const CO_STUDIER_PORTRAIT_SLOTS = [
  { left: '4%', top: '3vh', size: 'min(22vw, 96px)', z: 63, dim: 0.46 },
  { left: '28%', top: '2vh', size: 'min(18vw, 82px)', z: 62, dim: 0.38 },
  { left: '54%', top: '2.5vh', size: 'min(18vw, 82px)', z: 62, dim: 0.42 },
  { left: '2%', top: '18vh', size: 'min(18vw, 80px)', z: 62, dim: 0.36 },
  { left: '74%', top: '4vh', size: 'min(18vw, 80px)', z: 62, dim: 0.34 },
  { left: '76%', top: '18vh', size: 'min(17vw, 76px)', z: 62, dim: 0.32 },
];

const FOCUS_AURA_KEYFRAMES = `
@keyframes focusKiTremor {
  0%, 100% { transform: scaleX(-1) rotate(5deg) translate(0px, 0px); }
  25% { transform: scaleX(-1) rotate(5.3deg) translate(1.2px, -1px); }
  50% { transform: scaleX(-1) rotate(4.7deg) translate(-1.2px, 0.8px); }
  75% { transform: scaleX(-1) rotate(5.2deg) translate(0.8px, 1px); }
}
`;

function resolveStudyGlowStyle(elapsedSec: number, studierCount: number): {
  rimColor: string;
  outerColor: string;
  tremorDurationMs: number;
} {
  const effectiveSec = elapsedSec + Math.max(0, studierCount - 1) * 14;
  if (effectiveSec < 15) {
    return {
      rimColor: 'rgba(251, 113, 133, 0.62)', // SSJ God crimson-rose rim
      outerColor: 'rgba(251, 191, 36, 0.34)',
      tremorDurationMs: 0,
    };
  }
  if (effectiveSec < 45) {
    return {
      rimColor: 'rgba(253, 224, 71, 0.78)', // SSJ1 Golden Ki
      outerColor: 'rgba(251, 191, 36, 0.52)',
      tremorDurationMs: 420,
    };
  }
  return {
    rimColor: 'rgba(125, 211, 252, 0.88)', // SSJ2 / Ultra electric cyan + gold
    outerColor: 'rgba(253, 224, 71, 0.68)',
    tremorDurationMs: Math.max(140, 320 - Math.min(180, Math.floor((effectiveSec - 45) * 2))),
  };
}

type SilhouetteStyle = 'meme' | 'spirit';
type TimerPresetMinutes = 15 | 25 | 45 | 60 | 0; // 0 = infinity stopwatch mode

const PRESET_OPTIONS: TimerPresetMinutes[] = [15, 25, 45, 60, 0];

const preventSpaceClick = (e: React.KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === ' ') e.preventDefault();
};

function formatClockSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const HoldButton: React.FC<{
  testId: string;
  label: string;
  isTouch?: boolean;
  onStep: () => void;
  children: React.ReactNode;
}> = ({ testId, label, isTouch = false, onStep, children }) => {
  const timerRef = useRef<number | null>(null);
  const stop = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      data-testid={testId}
      title={label}
      aria-label={label}
      onKeyDown={preventSpaceClick}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        stop();
        onStep();
        timerRef.current = window.setInterval(onStep, 70);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        width: isTouch ? '44px' : '34px',
        height: isTouch ? '44px' : '34px',
        borderRadius: '10px',
        border: '1px solid rgba(165, 180, 252, 0.34)',
        background: 'rgba(13, 10, 18, 0.82)',
        color: '#e0e7ff',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        touchAction: 'none',
      }}
    >
      {children}
    </button>
  );
};

/** Static bedroom wall, oval window cutout, and Venetian blinds memoized against 1s countdown ticks. */
const FocusWindowBackdropSvg = React.memo<{ blindsOpacity: number; isMobilePortrait: boolean }>(
  ({ blindsOpacity, isMobilePortrait }) => {
    if (isMobilePortrait) {
      return (
        <svg
          viewBox="0 0 900 1600"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <radialGradient id="focusRoomWallGradP" cx="30%" cy="68%" r="78%">
              <stop offset="0%" stopColor="#3b1c22" />
              <stop offset="55%" stopColor="#261015" />
              <stop offset="100%" stopColor="#14070a" />
            </radialGradient>
            <radialGradient id="focusWindowGlowP" cx="55%" cy="35%" r="45%">
              <stop offset="68%" stopColor="rgba(186, 230, 253, 0)" />
              <stop offset="95%" stopColor="rgba(224, 242, 254, 0.14)" />
              <stop offset="100%" stopColor="rgba(224, 242, 254, 0)" />
            </radialGradient>
            <mask id="focusWindowCutoutMaskP">
              <rect x="0" y="0" width="900" height="1600" fill="white" />
              <ellipse cx="520" cy="540" rx="360" ry="420" transform="rotate(-6 520 540)" fill="black" />
            </mask>
            <clipPath id="focusWindowClipP">
              <ellipse cx="520" cy="540" rx="356" ry="416" transform="rotate(-6 520 540)" />
            </clipPath>
            <linearGradient id="focusBlindSlatGradP" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#8577b3" />
              <stop offset="32%" stopColor="#655693" />
              <stop offset="82%" stopColor="#46396b" />
              <stop offset="100%" stopColor="#261e3e" />
            </linearGradient>
          </defs>

          <ellipse
            cx="520"
            cy="540"
            rx="356"
            ry="416"
            transform="rotate(-6 520 540)"
            fill="url(#focusWindowGlowP)"
          />

          <g clipPath="url(#focusWindowClipP)" opacity={blindsOpacity}>
            <g transform="rotate(7 520 540)">
              {[80, 195, 310, 425, 540, 655, 770, 885, 1000].map((yPos, idx) => (
                <g key={yPos}>
                  <rect x="80" y={yPos + 14} width="900" height="11" rx="2" fill="rgba(22, 16, 40, 0.28)" />
                  <rect
                    x="80"
                    y={yPos}
                    width="900"
                    height="22"
                    rx="2"
                    fill="url(#focusBlindSlatGradP)"
                    stroke="#201836"
                    strokeWidth="3"
                  />
                  <line
                    x1="85"
                    y1={yPos + 3}
                    x2="975"
                    y2={yPos + 3}
                    stroke={idx % 2 === 0 ? 'rgba(226, 232, 240, 0.34)' : 'rgba(199, 210, 254, 0.24)'}
                    strokeWidth="2"
                  />
                </g>
              ))}
              <line x1="340" y1="0" x2="340" y2="1080" stroke="rgba(32, 23, 56, 0.5)" strokeWidth="3" />
              <line x1="700" y1="0" x2="700" y2="1080" stroke="rgba(32, 23, 56, 0.45)" strokeWidth="3" />
            </g>
          </g>

          <rect
            x="0"
            y="0"
            width="900"
            height="1600"
            fill="url(#focusRoomWallGradP)"
            mask="url(#focusWindowCutoutMaskP)"
          />
          <ellipse
            cx="520"
            cy="540"
            rx="368"
            ry="428"
            transform="rotate(-6 520 540)"
            fill="none"
            stroke="#4b292e"
            strokeWidth="24"
          />
          <ellipse
            cx="520"
            cy="540"
            rx="358"
            ry="418"
            transform="rotate(-6 520 540)"
            fill="none"
            stroke="#19090c"
            strokeWidth="8"
          />
        </svg>
      );
    }

    return (
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
    <defs>
      {/* Bedroom interior dark maroon wall gradient */}
      <radialGradient id="focusRoomWallGrad" cx="22%" cy="46%" r="72%">
        <stop offset="0%" stopColor="#3b1c22" />
        <stop offset="55%" stopColor="#261015" />
        <stop offset="100%" stopColor="#14070a" />
      </radialGradient>

      {/* Subtle cool window daylight rim glow */}
      <radialGradient id="focusWindowGlow" cx="68%" cy="48%" r="48%">
        <stop offset="68%" stopColor="rgba(186, 230, 253, 0)" />
        <stop offset="95%" stopColor="rgba(224, 242, 254, 0.14)" />
        <stop offset="100%" stopColor="rgba(224, 242, 254, 0)" />
      </radialGradient>

      {/* Window opening mask: white = visible maroon wall, black = transparent window cutout */}
      <mask id="focusWindowCutoutMask">
        <rect x="0" y="0" width="1600" height="900" fill="white" />
        <ellipse
          cx="1115"
          cy="415"
          rx="515"
          ry="475"
          transform="rotate(-9 1115 415)"
          fill="black"
        />
      </mask>

      {/* Clip path inside the window cutout for blinds */}
      <clipPath id="focusWindowClip">
        <ellipse
          cx="1115"
          cy="415"
          rx="512"
          ry="472"
          transform="rotate(-9 1115 415)"
        />
      </clipPath>

      {/* Blind slat metallic lavender gradient */}
      <linearGradient id="focusBlindSlatGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#8577b3" />
        <stop offset="32%" stopColor="#655693" />
        <stop offset="82%" stopColor="#46396b" />
        <stop offset="100%" stopColor="#261e3e" />
      </linearGradient>
    </defs>

    {/* Subtle sunlit atmospheric wash inside the window pane */}
    <ellipse
      cx="1115"
      cy="415"
      rx="512"
      ry="472"
      transform="rotate(-9 1115 415)"
      fill="url(#focusWindowGlow)"
    />

    {/* Slanted Venetian Blinds clipped inside the window */}
    <g clipPath="url(#focusWindowClip)" opacity={blindsOpacity}>
      {/* Angled slats tilted ~8.5deg matching classic Squidward meme blinds */}
      <g transform="rotate(8.5 1115 415)">
        {[-45, 70, 185, 300, 415, 530, 645, 760, 875].map((yPos, idx) => (
          <g key={yPos}>
            {/* Soft drop shadow underneath slat */}
            <rect
              x="480"
              y={yPos + 14}
              width="1260"
              height="11"
              rx="2"
              fill="rgba(22, 16, 40, 0.28)"
            />
            {/* Main Venetian blind slat */}
            <rect
              x="480"
              y={yPos}
              width="1260"
              height="23"
              rx="2"
              fill="url(#focusBlindSlatGrad)"
              stroke="#201836"
              strokeWidth="3"
            />
            {/* Subtle sunlit top edge highlight */}
            <line
              x1="485"
              y1={yPos + 3}
              x2="1730"
              y2={yPos + 3}
              stroke={idx % 2 === 0 ? 'rgba(226, 232, 240, 0.34)' : 'rgba(199, 210, 254, 0.24)'}
              strokeWidth="2"
            />
          </g>
        ))}
        {/* Thin vertical blind pull strings */}
        <line
          x1="825"
          y1="-140"
          x2="825"
          y2="980"
          stroke="rgba(32, 23, 56, 0.5)"
          strokeWidth="3"
        />
        <line
          x1="1380"
          y1="-140"
          x2="1380"
          y2="980"
          stroke="rgba(32, 23, 56, 0.45)"
          strokeWidth="3"
        />
      </g>
    </g>

    {/* Maroon Indoor Wall with oval window cutout */}
    <rect
      x="0"
      y="0"
      width="1600"
      height="900"
      fill="url(#focusRoomWallGrad)"
      mask="url(#focusWindowCutoutMask)"
    />

    {/* Subtle wall texture speckles / indoor shadow depth */}
    <g mask="url(#focusWindowCutoutMask)" opacity="0.24">
      <circle cx="145" cy="140" r="90" fill="#120508" />
      <circle cx="380" cy="640" r="130" fill="#120508" />
      <circle cx="95" cy="810" r="110" fill="#0d0406" />
      <circle cx="485" cy="210" r="70" fill="#462027" />
    </g>

    {/* Wooden Window Trim & Inner Bevel */}
    <ellipse
      cx="1115"
      cy="415"
      rx="523"
      ry="483"
      transform="rotate(-9 1115 415)"
      fill="none"
      stroke="#4b292e"
      strokeWidth="24"
    />
    <ellipse
      cx="1115"
      cy="415"
      rx="513"
      ry="473"
      transform="rotate(-9 1115 415)"
      fill="none"
      stroke="#19090c"
      strokeWidth="8"
    />
  </svg>
    );
  }
);

export const FocusWindowOverlay: React.FC<FocusWindowOverlayProps> = ({
  isOpen,
  locale,
  characterId,
  remotePlayersCount,
  studierCount,
  coStudiers = [],
  localStudyingSince,
  hasBots,
  onSpawnBots,
  onClearBots,
  onBotsStudy,
  onNudgeHeight,
  onZoom,
  onResetView,
  onExit,
  onTimerCompleteSound,
}) => {
  const t = ROOM_DICTIONARY[locale];
  const { isMobile, isMobilePortrait, isMobileLandscape, isCoarsePointer } = useViewportProfile();
  const isTouch = isMobile || isCoarsePointer;
  const [silhouetteMode, setSilhouetteMode] = useState<SilhouetteStyle>('spirit');
  const [denseBlinds, setDenseBlinds] = useState<boolean>(true);
  const [presetMinutes, setPresetMinutes] = useState<TimerPresetMinutes>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [completedSession, setCompletedSession] = useState<boolean>(false);
  const [camControlsCollapsed, setCamControlsCollapsed] = useState<boolean>(false);
  const [cardCollapsed, setCardCollapsed] = useState<boolean>(false);
  const [studyElapsedSec, setStudyElapsedSec] = useState<number>(0);

  const spiritPreviewUrl = useMemo(
    () => (isOpen ? createCharacterPreviewDataUrl(characterId, false, 0) : ''),
    [isOpen, characterId]
  );

  const visibleCoStudiers = useMemo(() => {
    if (!isOpen) return [];
    return coStudiers.slice(0, CO_STUDIER_ROOM_SLOTS.length).map((buddy) => ({
      ...buddy,
      previewUrl: createCharacterPreviewDataUrl(buddy.characterId, false, 0),
    }));
  }, [isOpen, coStudiers]);

  // Track elapsed focus duration for progressive Ki rim glow & tremor inside the room
  useEffect(() => {
    if (!isOpen) {
      setStudyElapsedSec(0);
      return;
    }
    const baseMs = localStudyingSince ?? Date.now();
    const tick = () => setStudyElapsedSec(Math.max(0, (Date.now() - baseMs) / 1000));
    tick();
    const stopTicker = startVisibilityAwareInterval(tick, 1000);
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        tick();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      stopTicker();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [isOpen, localStudyingSince]);

  // Escape key exits Focus Window cleanly and restores WASD/Space keyboard focus
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (typeof document !== 'undefined' && document.fullscreenElement) return;
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur();
      onExit();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onExit]);

  // Reset & start automatically when opening Focus Window Mode
  useEffect(() => {
    if (!isOpen) return;
    setCompletedSession(false);
    setElapsedSeconds(0);
    setSecondsLeft(presetMinutes === 0 ? 0 : presetMinutes * 60);
    setIsRunning(true);
  }, [isOpen]);

  const onTimerCompleteSoundRef = useRef(onTimerCompleteSound);
  onTimerCompleteSoundRef.current = onTimerCompleteSound;

  // 1s Focus timer tick
  useEffect(() => {
    if (!isOpen || !isRunning) return;
    const id = window.setInterval(() => {
      if (presetMinutes === 0) {
        setElapsedSeconds((prev) => prev + 1);
      } else {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            setIsRunning(false);
            setCompletedSession(true);
            onTimerCompleteSoundRef.current?.();
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, isRunning, presetMinutes]);

  if (!isOpen) return null;

  const handleSelectPreset = (minutes: TimerPresetMinutes) => {
    setPresetMinutes(minutes);
    setCompletedSession(false);
    setElapsedSeconds(0);
    setSecondsLeft(minutes === 0 ? 0 : minutes * 60);
    setIsRunning(true);
  };

  const handleResetTimer = () => {
    setCompletedSession(false);
    setElapsedSeconds(0);
    setSecondsLeft(presetMinutes === 0 ? 0 : presetMinutes * 60);
    setIsRunning(false);
  };

  const totalTargetSeconds = presetMinutes === 0 ? 1 : presetMinutes * 60;
  const progressRatio =
    presetMinutes === 0
      ? 1
      : Math.max(0, Math.min(1, (totalTargetSeconds - secondsLeft) / totalTargetSeconds));

  const displayTime =
    presetMinutes === 0 ? formatClockSeconds(elapsedSeconds) : formatClockSeconds(secondsLeft);

  const blindsOpacity = denseBlinds ? 0.94 : 0.42;
  const localAuraStyle = resolveStudyGlowStyle(studyElapsedSec, studierCount);

  return (
    <div
      data-testid="focus-window-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 62,
        pointerEvents: 'none',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      <style>{FOCUS_AURA_KEYFRAMES}</style>
      {/* LAYER 1 & 2: Full-Viewport Maroon Bedroom Wall + Tilted Oval Window Cutout + Slanted Blinds */}
      <FocusWindowBackdropSvg blindsOpacity={blindsOpacity} isMobilePortrait={isMobilePortrait} />

      {/* LAYER 2.8: Co-Studiers inside the room behind you (layered depth, you stay on front layer) */}
      {visibleCoStudiers.map((buddy, idx) => {
        const slot = (isMobilePortrait ? CO_STUDIER_PORTRAIT_SLOTS : CO_STUDIER_ROOM_SLOTS)[idx];
        const buddySec = buddy.studyingSince
          ? Math.max(0, (Date.now() - buddy.studyingSince) / 1000)
          : studyElapsedSec;
        const buddyGlow = resolveStudyGlowStyle(buddySec, studierCount);
        return (
          <div
            key={buddy.id}
            data-testid={`focus-co-studier-${idx}`}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: slot.left,
              top: slot.top,
              width: slot.size,
              height: slot.size,
              zIndex: slot.z,
              pointerEvents: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                transform: 'scaleX(-1) rotate(4deg)',
                animation:
                  buddyGlow.tremorDurationMs > 0
                    ? `focusKiTremor ${buddyGlow.tremorDurationMs}ms ease-in-out infinite`
                    : undefined,
              }}
            >
              <img
                src={buddy.previewUrl}
                alt=""
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  imageRendering: 'pixelated',
                  filter: `brightness(${slot.dim}) contrast(1.22) drop-shadow(-4px 0 8px ${buddyGlow.rimColor}) drop-shadow(0 0 14px ${buddyGlow.outerColor})`,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  opacity: denseBlinds ? 0.48 : 0.2,
                  WebkitMaskImage: `url(${buddy.previewUrl})`,
                  maskImage: `url(${buddy.previewUrl})`,
                  WebkitMaskSize: 'contain',
                  maskSize: 'contain',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                  WebkitMaskPosition: 'center',
                  maskPosition: 'center',
                  background:
                    'repeating-linear-gradient(171.5deg, transparent 0px, transparent 26px, rgba(12, 16, 24, 0.86) 26px, rgba(12, 16, 24, 0.86) 42px)',
                }}
              />
            </div>
            <span
              style={{
                position: 'absolute',
                bottom: '-10px',
                left: '50%',
                transform: 'translateX(-50%)',
                padding: '0.12rem 0.44rem',
                borderRadius: '999px',
                background: 'rgba(13, 10, 18, 0.82)',
                border: '1px solid rgba(253, 224, 71, 0.36)',
                color: '#fef08a',
                fontSize: '0.6rem',
                fontWeight: 700,
                lineHeight: 1.2,
                maxWidth: '126px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              🔥 {buddy.name}
            </span>
          </div>
        );
      })}

      {/* LAYER 3: Left Foreground Watcher Silhouette - YOU are always on the front layer (zIndex: 64) */}
      {silhouetteMode === 'meme' ? (
        <svg
          data-testid="focus-silhouette-meme"
          viewBox="0 0 540 760"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: isMobilePortrait ? '1%' : '2%',
            top: isMobilePortrait ? '2vh' : '-1%',
            height: isMobilePortrait ? '36vh' : isMobileLandscape ? '56vh' : '72vh',
            width: 'auto',
            maxWidth: isMobilePortrait ? '42vw' : isMobileLandscape ? '26vw' : '40vw',
            zIndex: 64,
            pointerEvents: 'none',
            filter: `drop-shadow(8px 0 12px ${localAuraStyle.rimColor}) drop-shadow(10px 14px 24px rgba(0, 0, 0, 0.55))`,
          }}
        >
          <defs>
            {/* Lit teal-grey head silhouette matching indoor shadow & window rim light */}
            <linearGradient id="squidHeadGrad" x1="15%" y1="30%" x2="96%" y2="55%">
              <stop offset="0%" stopColor="#3d5049" />
              <stop offset="65%" stopColor="#587067" />
              <stop offset="100%" stopColor="#728e83" />
            </linearGradient>

            {/* Clip path matching Squidward silhouette so blind shadow bands only fall on character */}
            <clipPath id="squidShadowBandsClip">
              <path d="M126 575 C60 520, 42 440, 74 395 C102 356, 152 365, 162 342 C108 320, 48 258, 40 165 C30 58, 128 -18, 250 -10 C376 -2, 466 86, 466 196 C466 286, 406 346, 378 368 C394 404, 396 472, 368 498 C342 520, 316 492, 302 454 C294 480, 272 522, 240 545 L242 595 L168 602 Z" />
            </clipPath>
          </defs>

          {/* Back shoulder / brown polo collar */}
          <path
            d="M118 765 L142 608 C148 585, 178 575, 224 576 C268 577, 294 590, 306 616 L342 765 Z"
            fill="#694b2d"
            stroke="#131614"
            strokeWidth="7"
            strokeLinejoin="round"
          />
          <path
            d="M148 614 C188 642, 246 640, 288 608"
            fill="none"
            stroke="#131614"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <line x1="196" y1="636" x2="180" y2="762" stroke="#2f2012" strokeWidth="4" opacity="0.65" />
          <line x1="252" y1="634" x2="274" y2="762" stroke="#2f2012" strokeWidth="4" opacity="0.65" />

          {/* Lower neck */}
          <path
            d="M172 512 L166 595 C186 612, 232 612, 252 592 L248 504 Z"
            fill="#50665d"
            stroke="#131614"
            strokeWidth="6.5"
          />

          {/* Iconic bulbous tilted head + side cheek + drooping nose */}
          <path
            d="M126 515 C64 470, 40 418, 66 372 C92 328, 152 342, 160 322 C106 300, 46 244, 38 158 C28 50, 130 -18, 254 -10 C380 -2, 468 86, 466 198 C464 288, 406 346, 378 368 C395 408, 396 474, 366 500 C338 524, 314 494, 302 454 C290 490, 260 526, 214 532 C176 537, 146 528, 126 515 Z"
            fill="url(#squidHeadGrad)"
            stroke="#121614"
            strokeWidth="7.5"
            strokeLinejoin="round"
          />

          {/* Subtle brow crease on back of head */}
          <path
            d="M150 324 C215 338, 290 335, 355 316"
            fill="none"
            stroke="#151b19"
            strokeWidth="4.5"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* Cast diagonal blind-shadow stripes across Squidward's head matching 8.5deg blinds */}
          <g clipPath="url(#squidShadowBandsClip)" opacity={denseBlinds ? 0.56 : 0.25}>
            <g transform="rotate(8.5 240 260)">
              {[-20, 72, 164, 256, 348, 440, 532].map((bandY) => (
                <rect
                  key={bandY}
                  x="-60"
                  y={bandY}
                  width="640"
                  height="30"
                  fill="#151e1b"
                />
              ))}
            </g>
          </g>
        </svg>
      ) : (
        /* User's own Pixel Spirit Silhouette looking out the window (front layer zIndex: 64) */
        <div
          data-testid="focus-silhouette-spirit"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: isMobilePortrait ? '2%' : '3.2%',
            top: isMobilePortrait ? '6vh' : isMobileLandscape ? '4vh' : '8vh',
            width: isMobilePortrait
              ? 'min(36vw, 150px)'
              : isMobileLandscape
                ? 'min(20vw, 160px)'
                : 'min(28vw, 330px)',
            height: isMobilePortrait
              ? 'min(24vh, 150px)'
              : isMobileLandscape
                ? 'min(38vh, 160px)'
                : 'min(44vh, 330px)',
            zIndex: 64,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: 'scaleX(-1) rotate(5deg)',
            animation:
              localAuraStyle.tremorDurationMs > 0
                ? `focusKiTremor ${localAuraStyle.tremorDurationMs}ms ease-in-out infinite`
                : undefined,
          }}
        >
          <img
            src={spiritPreviewUrl}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              imageRendering: 'pixelated',
              filter: `brightness(0.42) contrast(1.24) drop-shadow(-8px 0 14px ${localAuraStyle.rimColor}) drop-shadow(0 0 22px ${localAuraStyle.outerColor}) drop-shadow(0 14px 26px rgba(0,0,0,0.68))`,
            }}
          />
          {/* Cast blind stripes masked cleanly to the spirit sprite silhouette */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              opacity: denseBlinds ? 0.52 : 0.22,
              WebkitMaskImage: `url(${spiritPreviewUrl})`,
              maskImage: `url(${spiritPreviewUrl})`,
              WebkitMaskSize: 'contain',
              maskSize: 'contain',
              WebkitMaskRepeat: 'no-repeat',
              maskRepeat: 'no-repeat',
              WebkitMaskPosition: 'center',
              maskPosition: 'center',
              background:
                'repeating-linear-gradient(171.5deg, transparent 0px, transparent 32px, rgba(12, 16, 24, 0.88) 32px, rgba(12, 16, 24, 0.88) 52px)',
            }}
          />
        </div>
      )}

      {/* Free-look camera controls (right edge): collapsible sideways drawer for height, zoom, reset */}
      <div
        data-testid="focus-camera-controls"
        data-expanded={camControlsCollapsed ? 'false' : 'true'}
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          right: 'env(safe-area-inset-right)',
          top: isMobilePortrait ? '34%' : '50%',
          transform: camControlsCollapsed
            ? `translateY(-50%) translateX(calc(100% - ${isTouch ? 34 : 22}px))`
            : 'translateY(-50%) translateX(0)',
          transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          zIndex: 66,
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <button
          type="button"
          data-testid="focus-camera-controls-toggle"
          title={camControlsCollapsed ? t.focusWindow.showCamControls : t.focusWindow.hideCamControls}
          aria-label={
            camControlsCollapsed ? t.focusWindow.showCamControls : t.focusWindow.hideCamControls
          }
          aria-expanded={!camControlsCollapsed}
          onKeyDown={preventSpaceClick}
          onClick={(e) => {
            e.currentTarget.blur();
            setCamControlsCollapsed((prev) => !prev);
          }}
          style={{
            width: isTouch ? '34px' : '22px',
            height: '56px',
            borderRadius: '10px 0 0 10px',
            border: '1px solid rgba(165, 180, 252, 0.34)',
            borderRight: 'none',
            background: 'rgba(13, 10, 18, 0.86)',
            color: '#c7d2fe',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '-6px 0 18px rgba(0, 0, 0, 0.4)',
          }}
        >
          {camControlsCollapsed ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </button>

        <div
          data-testid="focus-camera-controls-panel"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.34rem',
            padding: '0.42rem 0.55rem 0.42rem 0.36rem',
            borderRadius: '12px 0 0 12px',
            background: 'rgba(13, 10, 18, 0.78)',
            border: '1px solid rgba(165, 180, 252, 0.24)',
            borderRight: 'none',
            backdropFilter: 'blur(12px)',
            boxShadow: '-8px 8px 24px rgba(0, 0, 0, 0.45)',
            pointerEvents: camControlsCollapsed ? 'none' : 'auto',
            opacity: camControlsCollapsed ? 0.35 : 1,
            transition: 'opacity 180ms ease',
          }}
        >
          <HoldButton testId="focus-height-up" label={t.focusWindow.heightUp} isTouch={isTouch} onStep={() => onNudgeHeight(0.45)}>
            <ChevronUp size={16} />
          </HoldButton>
          <HoldButton testId="focus-height-down" label={t.focusWindow.heightDown} isTouch={isTouch} onStep={() => onNudgeHeight(-0.45)}>
            <ChevronDown size={16} />
          </HoldButton>
          <HoldButton testId="focus-zoom-in" label={t.focusWindow.zoomIn} isTouch={isTouch} onStep={() => onZoom(-1.6)}>
            <ZoomIn size={15} />
          </HoldButton>
          <HoldButton testId="focus-zoom-out" label={t.focusWindow.zoomOut} isTouch={isTouch} onStep={() => onZoom(1.6)}>
            <ZoomOut size={15} />
          </HoldButton>
          <button
            type="button"
            data-testid="focus-reset-view"
            title={t.focusWindow.resetView}
            aria-label={t.focusWindow.resetView}
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onResetView();
            }}
            style={{
              width: isTouch ? '44px' : '34px',
              height: isTouch ? '44px' : '34px',
              borderRadius: '10px',
              border: '1px solid rgba(148, 163, 184, 0.3)',
              background: 'rgba(13, 10, 18, 0.82)',
              color: '#cbd5e1',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div
        data-testid="focus-look-hint"
        style={{
          position: 'fixed',
          ...(isMobilePortrait
            ? {
                top: 'max(10px, env(safe-area-inset-top))',
                right: 'max(10px, env(safe-area-inset-right))',
              }
            : {
                bottom: 'max(1rem, env(safe-area-inset-bottom))',
                right: 'max(1rem, env(safe-area-inset-right))',
              }),
          zIndex: 65,
          pointerEvents: 'none',
          padding: '0.22rem 0.62rem',
          borderRadius: '999px',
          background: 'rgba(13, 10, 18, 0.7)',
          border: '1px solid rgba(165, 180, 252, 0.2)',
          color: '#a5b4fc',
          fontSize: '0.66rem',
          fontWeight: 600,
          maxWidth: 'calc(100vw - 24px)',
        }}
      >
        {isTouch
          ? locale === 'vi'
            ? 'Kéo để nhìn quanh'
            : 'Drag to look around'
          : t.focusWindow.freeLookHint}
      </div>

      {/* LAYER 4: Compact Bottom-Left Focus Control Card (bottom sheet on mobile portrait, compact scrollable on landscape) */}
      <div
        data-testid="focus-control-card"
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          left: isMobile ? 'max(10px, env(safe-area-inset-left))' : '1rem',
          right: isMobilePortrait ? 'max(10px, env(safe-area-inset-right))' : undefined,
          bottom: isMobile ? 'max(10px, env(safe-area-inset-bottom))' : '1rem',
          zIndex: 66,
          width: isMobilePortrait ? 'auto' : isMobileLandscape ? 'min(296px, 46vw)' : '306px',
          maxWidth: isMobilePortrait ? 'none' : 'calc(100vw - 2rem)',
          maxHeight: isMobilePortrait
            ? '48dvh'
            : isMobileLandscape
              ? 'calc(100dvh - 18px)'
              : undefined,
          overflowY: isMobile ? 'auto' : undefined,
          WebkitOverflowScrolling: 'touch',
          boxSizing: 'border-box',
          pointerEvents: 'auto',
          borderRadius: '16px',
          background: 'rgba(13, 10, 18, 0.86)',
          border: '1px solid rgba(165, 180, 252, 0.28)',
          backdropFilter: 'blur(16px)',
          boxShadow: '0 18px 46px rgba(0, 0, 0, 0.65)',
          padding: isMobileLandscape ? '0.58rem 0.68rem' : '0.78rem 0.88rem',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          gap: isMobileLandscape ? '0.42rem' : '0.58rem',
        }}
      >
        {/* Title + 1 Fixed Angle Badge + Mobile Collapse Toggle */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.45rem',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.14rem', minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.84rem',
                fontWeight: 800,
                color: '#e0e7ff',
              }}
            >
              <BookOpen size={15} color="#a5b4fc" />
              <span>{t.focusWindow.title}</span>
              {isMobile && cardCollapsed && (
                <span style={{ fontVariantNumeric: 'tabular-nums', color: '#86efac', marginLeft: '0.25rem' }}>
                  {displayTime}
                </span>
              )}
            </div>
            {!cardCollapsed && (
              <div style={{ fontSize: '0.67rem', color: '#94a3b8', lineHeight: 1.3 }}>
                {t.focusWindow.subtitle}
              </div>
            )}
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
            {!cardCollapsed && (
              <span
                data-testid="focus-locked-cam-badge"
                style={{
                  flexShrink: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.22rem',
                  padding: '0.16rem 0.44rem',
                  borderRadius: '999px',
                  background: 'rgba(99, 102, 241, 0.2)',
                  border: '1px solid rgba(129, 140, 248, 0.42)',
                  color: '#c7d2fe',
                  fontSize: '0.61rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                <Lock size={10} />
                <span>{t.focusWindow.lockedCamBadge}</span>
              </span>
            )}
            {isMobile && (
              <button
                type="button"
                aria-label={cardCollapsed ? 'Expand focus controls' : 'Minimize focus controls'}
                onClick={() => setCardCollapsed((prev) => !prev)}
                style={{
                  width: '36px',
                  height: '32px',
                  borderRadius: '8px',
                  border: '1px solid rgba(165, 180, 252, 0.3)',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#e0e7ff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                {cardCollapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            )}
          </div>
        </div>

        {!cardCollapsed && (
          <>

        {/* Pomodoro Timer Display + Progress Bar */}
        <div
          style={{
            padding: '0.52rem 0.65rem',
            borderRadius: '12px',
            background: 'rgba(30, 27, 46, 0.72)',
            border: '1px solid rgba(148, 163, 184, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.45rem',
            }}
          >
            <span
              data-testid="focus-timer-clock"
              style={{
                fontVariantNumeric: 'tabular-nums',
                fontSize: '1.52rem',
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: completedSession ? '#86efac' : '#f8fafc',
                lineHeight: 1.05,
              }}
            >
              {displayTime}
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
              <button
                type="button"
                data-testid="focus-timer-toggle"
                onKeyDown={preventSpaceClick}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (completedSession) {
                    handleSelectPreset(presetMinutes);
                  } else {
                    setIsRunning((prev) => !prev);
                  }
                }}
                style={{
                  padding: isTouch ? '0.45rem 0.65rem' : '0.32rem 0.56rem',
                  minHeight: isTouch ? '40px' : undefined,
                  borderRadius: '8px',
                  border: isRunning
                    ? '1px solid rgba(251, 191, 36, 0.52)'
                    : '1px solid rgba(56, 189, 248, 0.58)',
                  background: isRunning
                    ? 'rgba(245, 158, 11, 0.2)'
                    : 'rgba(56, 189, 248, 0.22)',
                  color: isRunning ? '#fde68a' : '#bae6fd',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.24rem',
                }}
              >
                {isRunning ? <Pause size={12} /> : <Play size={12} />}
                <span>{isRunning ? t.focusWindow.pauseTimer : t.focusWindow.startTimer}</span>
              </button>

              <button
                type="button"
                data-testid="focus-timer-reset"
                title={t.focusWindow.resetTimer}
                aria-label={t.focusWindow.resetTimer}
                onKeyDown={preventSpaceClick}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleResetTimer();
                }}
                style={{
                  width: isTouch ? '40px' : '28px',
                  height: isTouch ? '40px' : '28px',
                  borderRadius: '8px',
                  border: '1px solid rgba(148, 163, 184, 0.26)',
                  background: 'rgba(255, 255, 255, 0.06)',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <RotateCcw size={12} />
              </button>
            </div>
          </div>

          {/* Slim Progress Track */}
          <div
            style={{
              height: '4px',
              borderRadius: '999px',
              background: 'rgba(15, 23, 42, 0.85)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.round(progressRatio * 100)}%`,
                height: '100%',
                borderRadius: '999px',
                background: completedSession
                  ? 'linear-gradient(90deg, #4ade80, #22d3ee)'
                  : 'linear-gradient(90deg, #818cf8, #38bdf8)',
                transition: 'width 0.4s ease',
              }}
            />
          </div>

          {/* Presets 15m / 25m / 45m / 60m / ∞ */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.24rem' }}>
            {PRESET_OPTIONS.map((mins) => {
              const active = presetMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  data-testid={`focus-preset-${mins}`}
                  onKeyDown={preventSpaceClick}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleSelectPreset(mins);
                  }}
                  style={{
                    flex: 1,
                    padding: isTouch ? '0.38rem 0.25rem' : '0.22rem 0.25rem',
                    minHeight: isTouch ? '36px' : undefined,
                    borderRadius: '7px',
                    border: active
                      ? '1px solid rgba(129, 140, 248, 0.72)'
                      : '1px solid rgba(148, 163, 184, 0.16)',
                    background: active ? 'rgba(99, 102, 241, 0.28)' : 'rgba(255, 255, 255, 0.04)',
                    color: active ? '#e0e7ff' : '#94a3b8',
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {mins === 0 ? t.focusWindow.freeMode : `${mins}m`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Timer Completion Celebration */}
        {completedSession && (
          <div
            data-testid="focus-complete-banner"
            style={{
              padding: '0.38rem 0.55rem',
              borderRadius: '9px',
              background: 'rgba(20, 83, 45, 0.55)',
              border: '1px solid rgba(74, 222, 128, 0.55)',
              color: '#bbf7d0',
              fontSize: '0.7rem',
              fontWeight: 700,
              textAlign: 'center',
            }}
          >
            {t.focusWindow.doneBanner}
          </div>
        )}

        {/* Silhouette Switch + Blinds Toggle + Outside Players Count */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.32rem',
          }}
        >
          <button
            type="button"
            data-testid="focus-silhouette-toggle"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              setSilhouetteMode((prev) => (prev === 'meme' ? 'spirit' : 'meme'));
            }}
            style={{
              flex: 1,
              padding: '0.32rem 0.45rem',
              borderRadius: '8px',
              border: '1px solid rgba(148, 163, 184, 0.24)',
              background: 'rgba(255, 255, 255, 0.06)',
              color: '#e2e8f0',
              fontSize: '0.67rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.26rem',
              whiteSpace: 'nowrap',
            }}
          >
            <Sparkles size={12} color="#c4b5fd" />
            <span>
              {silhouetteMode === 'meme'
                ? t.focusWindow.silhouetteSquid
                : t.focusWindow.silhouetteSpirit}
            </span>
          </button>

          <button
            type="button"
            data-testid="focus-blinds-toggle"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              setDenseBlinds((prev) => !prev);
            }}
            style={{
              padding: '0.32rem 0.52rem',
              borderRadius: '8px',
              border: denseBlinds
                ? '1px solid rgba(167, 139, 250, 0.55)'
                : '1px solid rgba(148, 163, 184, 0.24)',
              background: denseBlinds ? 'rgba(139, 92, 246, 0.22)' : 'rgba(255, 255, 255, 0.06)',
              color: denseBlinds ? '#ddd6fe' : '#cbd5e1',
              fontSize: '0.67rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.24rem',
              whiteSpace: 'nowrap',
            }}
          >
            <Eye size={12} />
            <span>{t.focusWindow.blindsLabel}</span>
          </button>

          <span
            data-testid="focus-outside-count"
            title={`${remotePlayersCount} ${t.focusWindow.outsideCountLabel} • ${studierCount} ${t.focusWindow.studiersLabel}`}
            style={{
              padding: '0.32rem 0.46rem',
              borderRadius: '8px',
              background: 'rgba(15, 23, 42, 0.72)',
              border: '1px solid rgba(148, 163, 184, 0.16)',
              color: '#7dd3fc',
              fontSize: '0.67rem',
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            👀 {remotePlayersCount} · 🔥 {studierCount}
          </span>
        </div>

        {/* Quick Spawn/Clear Friends Below + Unlock & Go Play */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.34rem' }}>
          {Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV) && (
            <button
              type="button"
              data-testid="focus-spawn-bots-btn"
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                onSpawnBots();
              }}
              style={{
                flex: 1,
                padding: '0.38rem 0.5rem',
                borderRadius: '9px',
                border: '1px solid rgba(56, 189, 248, 0.48)',
                background: 'rgba(56, 189, 248, 0.16)',
                color: '#bae6fd',
                fontSize: '0.69rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.26rem',
                whiteSpace: 'nowrap',
              }}
            >
              <Users size={12} />
              <span>{t.focusWindow.spawnBotsBtn}</span>
            </button>
          )}

          {Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV) && hasBots && (
            <button
              type="button"
              data-testid="focus-bots-study-btn"
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                onBotsStudy();
              }}
              style={{
                flex: 1,
                padding: '0.38rem 0.5rem',
                borderRadius: '9px',
                border: '1px solid rgba(251, 191, 36, 0.5)',
                background: 'rgba(245, 158, 11, 0.16)',
                color: '#fde68a',
                fontSize: '0.69rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.26rem',
                whiteSpace: 'nowrap',
              }}
            >
              <Flame size={12} />
              <span>{t.focusWindow.botsStudyBtn}</span>
            </button>
          )}

          {hasBots && (
            <button
              type="button"
              data-testid="focus-clear-bots-btn"
              title={t.focusWindow.clearBotsBtn}
              aria-label={t.focusWindow.clearBotsBtn}
              onKeyDown={preventSpaceClick}
              onClick={(e) => {
                e.currentTarget.blur();
                onClearBots();
              }}
              style={{
                padding: '0.38rem 0.48rem',
                borderRadius: '9px',
                border: '1px solid rgba(248, 113, 113, 0.42)',
                background: 'rgba(239, 68, 68, 0.16)',
                color: '#fecaca',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>

        <button
          type="button"
          data-testid="focus-unlock-btn"
          onKeyDown={preventSpaceClick}
          onClick={(e) => {
            e.currentTarget.blur();
            onExit();
          }}
          style={{
            width: '100%',
            padding: '0.48rem 0.72rem',
            minHeight: isTouch ? '44px' : undefined,
            borderRadius: '10px',
            border: '1px solid rgba(74, 222, 128, 0.65)',
            background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.28), rgba(16, 185, 129, 0.22))',
            color: '#dcfce7',
            fontSize: '0.78rem',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.35rem',
          }}
        >
          <Unlock size={14} />
          <span>{t.focusWindow.unlockBtn}</span>
        </button>
          </>
        )}
      </div>
    </div>
  );
};
