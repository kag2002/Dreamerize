import type React from 'react';
import { useEffect } from 'react';

export const HUD_FONT_FAMILY =
  "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif";

export const HUD_COLORS = {
  textPrimary: '#f3f4f6',
  textSecondary: '#9ca3af',
  textMuted: '#6b7280',
  hairline: 'rgba(255, 255, 255, 0.09)',
  specularTop: 'rgba(255, 255, 255, 0.07)',
  controlIdle: 'transparent',
  controlSubtle: 'rgba(255, 255, 255, 0.05)',
  controlActive: 'rgba(255, 255, 255, 0.14)',
  controlActiveBorder: 'rgba(255, 255, 255, 0.16)',
  dangerTint: 'rgba(239, 68, 68, 0.16)',
  dangerText: '#fca5a5',
} as const;

export const HUD_GLASS_PILL_STYLE: React.CSSProperties = {
  background: 'rgba(12, 14, 18, 0.66)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
  color: HUD_COLORS.textPrimary,
  fontFamily: HUD_FONT_FAMILY,
};

export const HUD_GLASS_POPOVER_STYLE: React.CSSProperties = {
  background: 'rgba(14, 16, 22, 0.88)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
  color: HUD_COLORS.textPrimary,
  fontFamily: HUD_FONT_FAMILY,
};

export const HUD_HAIRLINE_VERTICAL: React.CSSProperties = {
  width: '1px',
  height: '18px',
  background: HUD_COLORS.hairline,
  flexShrink: 0,
};

export const HUD_HAIRLINE_HORIZONTAL: React.CSSProperties = {
  width: '100%',
  height: '1px',
  background: HUD_COLORS.hairline,
  flexShrink: 0,
};

export function getSliderProgressStyle(
  value: number,
  min: number,
  max: number
): React.CSSProperties {
  const span = max - min;
  const pct =
    span > 0
      ? Math.max(0, Math.min(100, ((value - min) / span) * 100))
      : 0;
  return {
    ['--slider-pct' as string]: `${pct.toFixed(1)}%`,
  };
}

export const VIEWER_HUD_STYLE_ID = 'dreamerize-viewer-hud-styles';

export const VIEWER_HUD_CSS = `
.hud-slim-slider {
  -webkit-appearance: none;
  appearance: none;
  background: transparent;
  cursor: pointer;
  height: 16px;
  margin: 0;
  padding: 0;
  outline: none;
}

.hud-slim-slider::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    rgba(243, 244, 246, 0.72) 0%,
    rgba(243, 244, 246, 0.72) var(--slider-pct, 50%),
    rgba(255, 255, 255, 0.14) var(--slider-pct, 50%),
    rgba(255, 255, 255, 0.14) 100%
  );
  transition: background 0.12s ease;
}

.hud-slim-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: #f3f4f6;
  border: 1px solid rgba(12, 14, 18, 0.45);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
  margin-top: -4px;
  transition: transform 0.12s ease, background-color 0.12s ease;
}

.hud-slim-slider:hover::-webkit-slider-thumb,
.hud-slim-slider:active::-webkit-slider-thumb {
  transform: scale(1.16);
  background: #ffffff;
}

.hud-slim-slider::-moz-range-track {
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
}

.hud-slim-slider::-moz-range-progress {
  height: 4px;
  border-radius: 999px;
  background: rgba(243, 244, 246, 0.72);
}

.hud-slim-slider::-moz-range-thumb {
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: #f3f4f6;
  border: 1px solid rgba(12, 14, 18, 0.45);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
  transition: transform 0.12s ease, background-color 0.12s ease;
}

.hud-ctrl-btn {
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease, opacity 0.14s ease;
}

.hud-ctrl-btn:hover:not(:disabled) {
  background-color: rgba(255, 255, 255, 0.1) !important;
  color: #f3f4f6 !important;
}

.hud-ctrl-btn:focus-visible {
  outline: 1.5px solid rgba(255, 255, 255, 0.35);
  outline-offset: 1px;
}

.hud-scroll::-webkit-scrollbar {
  width: 5px;
}

.hud-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.hud-scroll::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.14);
  border-radius: 999px;
}

.hud-scroll::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.24);
}

.hud-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
`;

export function useViewerHudStyles(): void {
  useEffect(() => {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById(VIEWER_HUD_STYLE_ID)) return;
    const styleEl = document.createElement('style');
    styleEl.id = VIEWER_HUD_STYLE_ID;
    styleEl.textContent = VIEWER_HUD_CSS;
    document.head.appendChild(styleEl);
  }, []);
}
