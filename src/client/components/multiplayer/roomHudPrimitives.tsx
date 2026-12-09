import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Footprints, Rocket } from 'lucide-react';
import type { MountCategory } from '../../../shared/types/multiplayer';

export const FONT_STACK = 'Inter, system-ui, -apple-system, sans-serif';

export const GLASS_BAR_STYLE: React.CSSProperties = {
  background: 'rgba(12, 14, 18, 0.66)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
  fontFamily: FONT_STACK,
  color: '#f3f4f6',
};

export const GLASS_POPOVER_STYLE: React.CSSProperties = {
  background: 'rgba(14, 16, 22, 0.88)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
  fontFamily: FONT_STACK,
  color: '#f3f4f6',
};

export const HUD_STYLES = `
@keyframes hudBannerSlideIn {
  0% { opacity: 0; transform: translate(-50%, -10px) scale(0.96); }
  100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
}
@keyframes hudPopoverReveal {
  0% { opacity: 0; transform: translateY(6px) scale(0.98); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes hudPopoverRevealCentered {
  0% { opacity: 0; transform: translateX(-50%) translateY(6px) scale(0.98); }
  100% { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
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

export const preventSpaceClick = (e: React.KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === ' ') e.preventDefault();
};

export function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(clamped / 60)).padStart(2, '0');
  const ss = String(clamped % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function MountCategoryIcon({ category, size = 15 }: { category: MountCategory; size?: number }) {
  if (category === 'flight') return <Cloud size={size} />;
  if (category === 'meme') return <Rocket size={size} />;
  return <Footprints size={size} />;
}

export interface ActiveToast {
  id: string;
  text: string;
  tone: 'combo' | 'event';
}

export const HudWallClock: React.FC = React.memo(() => {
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

export const HudSessionTimer: React.FC<{ roomCode: string }> = React.memo(({ roomCode }) => {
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

export const HairlineDivider: React.FC<{ height?: number }> = ({ height = 18 }) => (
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

export const ActiveDot: React.FC<{ color?: string }> = ({ color = '#38bdf8' }) => (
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

export const ToolMenuCard: React.FC<{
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
