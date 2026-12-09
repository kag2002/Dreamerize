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

export const HUD_SAFE_AREAS = {
  top: 'var(--sat, env(safe-area-inset-top, 0px))',
  right: 'var(--sar, env(safe-area-inset-right, 0px))',
  bottom: 'var(--sab, env(safe-area-inset-bottom, 0px))',
  left: 'var(--sal, env(safe-area-inset-left, 0px))',
  gapTop: 'var(--hud-gap-top, max(12px, calc(env(safe-area-inset-top, 0px) + 8px)))',
  gapBottom: 'var(--hud-gap-bottom, max(12px, calc(env(safe-area-inset-bottom, 0px) + 10px)))',
  gapX: 'var(--hud-gap-x, max(12px, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px)))',
} as const;

export const VIEWER_HUD_STYLE_ID = 'dreamerize-viewer-hud-styles';

export const VIEWER_HUD_CSS = `
:root {
  --sat: env(safe-area-inset-top, 0px);
  --sar: env(safe-area-inset-right, 0px);
  --sab: env(safe-area-inset-bottom, 0px);
  --sal: env(safe-area-inset-left, 0px);
  --hud-gap-top: max(12px, calc(var(--sat) + 8px));
  --hud-gap-bottom: max(12px, calc(var(--sab) + 10px));
  --hud-gap-x: max(12px, var(--sal), var(--sar));
}

@keyframes dreamerizeIntroFadeIn {
  from {
    opacity: 0;
    transform: translate3d(-50%, -10px, 0) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translate3d(-50%, 0, 0) scale(1);
  }
}

.hud-slim-slider {
  -webkit-appearance: none;
  appearance: none;
  background: transparent;
  cursor: pointer;
  height: 16px;
  margin: 0;
  padding: 0;
  outline: none;
  touch-action: none;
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
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease, opacity 0.14s ease, transform 0.1s ease;
}

@media (hover: hover) and (pointer: fine) {
  .hud-ctrl-btn:hover:not(:disabled) {
    background-color: rgba(255, 255, 255, 0.1) !important;
    color: #f3f4f6 !important;
  }
}

.hud-ctrl-btn:active:not(:disabled) {
  background-color: rgba(255, 255, 255, 0.14) !important;
  color: #f3f4f6 !important;
  transform: scale(0.97);
}

.hud-ctrl-btn:focus-visible {
  outline: 1.5px solid rgba(255, 255, 255, 0.35);
  outline-offset: 1px;
}

.hud-primary-cta {
  background: rgba(245, 242, 235, 0.94) !important;
  color: #0f172a !important;
  border: 1px solid rgba(255, 255, 255, 0.65) !important;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;
  transition: transform 0.14s ease, background-color 0.14s ease, box-shadow 0.14s ease !important;
}

@media (hover: hover) and (pointer: fine) {
  .hud-primary-cta:hover:not(:disabled) {
    background: #ffffff !important;
    color: #0f172a !important;
    transform: translateY(-1px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45), inset 0 1px 0 #ffffff !important;
  }
}

.hud-ghost-pill {
  background: rgba(12, 14, 18, 0.44) !important;
  border-color: rgba(255, 255, 255, 0.08) !important;
  opacity: 0.82;
  transition: opacity 0.18s ease, background-color 0.18s ease, border-color 0.18s ease, transform 0.1s ease !important;
}

@media (hover: hover) and (pointer: fine) {
  .hud-ghost-pill:hover:not(:disabled) {
    opacity: 1;
    background: rgba(18, 21, 28, 0.76) !important;
    border-color: rgba(255, 255, 255, 0.16) !important;
  }
}

.hud-quiet-rail {
  opacity: 0.32;
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.hud-quiet-rail:hover,
.hud-quiet-rail:focus-within,
.hud-quiet-rail[data-active="true"] {
  opacity: 1;
}

@media (pointer: coarse) {
  .hud-quiet-rail {
    opacity: 0.78;
  }
}

.hud-audio-group {
  display: inline-flex;
  align-items: center;
}

.hud-audio-tray {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 0;
  opacity: 0;
  overflow: hidden;
  padding-left: 0;
  pointer-events: none;
  transition: max-width 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease, padding-left 0.22s ease;
}

.hud-audio-group:hover .hud-audio-tray,
.hud-audio-group:focus-within .hud-audio-tray {
  max-width: 118px;
  opacity: 1;
  padding-left: 4px;
  pointer-events: auto;
}

.hud-scroll {
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

.hud-scroll::-webkit-scrollbar {
  width: 5px;
  height: 5px;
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

.hud-no-scrollbar {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.hud-no-scrollbar::-webkit-scrollbar {
  display: none;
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

@media (pointer: coarse), (max-width: 767px) {
  .hud-slim-slider {
    height: 36px;
    touch-action: none;
  }

  .hud-slim-slider::-webkit-slider-runnable-track {
    height: 6px;
  }

  .hud-slim-slider::-webkit-slider-thumb {
    width: 22px;
    height: 22px;
    margin-top: -8px;
  }

  .hud-slim-slider::-moz-range-track,
  .hud-slim-slider::-moz-range-progress {
    height: 6px;
  }

  .hud-slim-slider::-moz-range-thumb {
    width: 22px;
    height: 22px;
  }

  .hud-touch-btn {
    min-width: 44px;
    min-height: 44px;
  }

  .hud-mobile-input {
    font-size: 16px !important;
  }
}

@media (max-width: 639px) {
  .hud-mobile-sheet {
    position: fixed !important;
    left: max(8px, var(--sal)) !important;
    right: max(8px, var(--sar)) !important;
    bottom: var(--hud-gap-bottom) !important;
    top: auto !important;
    transform: none !important;
    width: auto !important;
    max-width: none !important;
    max-height: min(72dvh, calc(100dvh - var(--sat) - 72px)) !important;
    overflow-y: auto !important;
    border-radius: 18px !important;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
}

@media (max-height: 500px) and (orientation: landscape) {
  .hud-touch-btn {
    min-width: 38px;
    min-height: 38px;
  }

  .hud-mobile-sheet {
    max-height: calc(100dvh - var(--sat) - var(--sab) - 78px) !important;
    overflow-y: auto !important;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
}
`;

export function useViewerHudStyles(): void {
  useEffect(() => {
    if (typeof document === 'undefined' || !document.head) return;
    const existing = document.getElementById(VIEWER_HUD_STYLE_ID);
    if (existing) {
      if (existing.textContent !== VIEWER_HUD_CSS) {
        existing.textContent = VIEWER_HUD_CSS;
      }
      return;
    }
    const styleEl = document.createElement('style');
    styleEl.id = VIEWER_HUD_STYLE_ID;
    styleEl.textContent = VIEWER_HUD_CSS;
    document.head.appendChild(styleEl);
  }, []);
}
