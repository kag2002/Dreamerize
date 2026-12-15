import type React from 'react';
import type { WorldTraceItem } from '../../services/moatClient';
import { HUD_COLORS, HUD_FONT_FAMILY } from '../viewer/viewerHudTokens';

export type DrawerTab = 'journey' | 'traces' | 'community';

export const TRACE_KIND_LABELS: Record<WorldTraceItem['kind'], string> = {
  lantern_wish: 'Hoa đăng',
  ema_tag: 'Chuông gió',
  heritage_note: 'Di sản',
  star_echo: 'Dư âm',
};

export const TRACE_KIND_LABELS_EN: Record<WorldTraceItem['kind'], string> = {
  lantern_wish: 'Lotus Lantern',
  ema_tag: 'Wind Chime',
  heritage_note: 'Heritage Note',
  star_echo: 'Star Echo',
};

export const WEATHER_LABELS: Record<string, string> = {
  clear: 'Quang đãng',
  mist: 'Sương mù',
  rain: 'Mưa nhẹ',
  fireflies: 'Đom đóm',
};

export const WEATHER_LABELS_EN: Record<string, string> = {
  clear: 'Clear',
  mist: 'Mist',
  rain: 'Light Rain',
  fireflies: 'Fireflies',
};

export const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const DAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const ACCENT_WARM = '#e5b96c';
export const ACCENT_WARM_SOFT = 'rgba(229, 185, 108, 0.14)';
export const ACCENT_WARM_BORDER = 'rgba(229, 185, 108, 0.32)';

export function stripLeadingEmoji(text: string): string {
  return text.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim() || text;
}

export function formatHours(sec: number): string {
  const hrs = sec / 3600;
  if (hrs >= 10) return `${hrs.toFixed(1)}h`;
  const mins = Math.round(sec / 60);
  if (mins < 60) return `${mins}p`;
  return `${Math.floor(mins / 60)}h ${mins % 60}p`;
}

export function buildGoogleCalendarUrl(
  title: string,
  spaceUrl: string,
  timeHHMM: string,
  durationMin: number,
): string {
  const [hh, mm] = timeHHMM.split(':').map(Number);
  const start = new Date();
  start.setHours(Number.isFinite(hh) ? hh : 20, Number.isFinite(mm) ? mm : 0, 0, 0);
  if (start.getTime() < Date.now()) start.setDate(start.getDate() + 1);
  const end = new Date(start.getTime() + durationMin * 60_000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Dreamerize - ${title}`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: `Vào không gian 3D tập trung tại: ${spaceUrl}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const SURFACE_CARD: React.CSSProperties = {
  padding: '14px',
  borderRadius: '14px',
  background: 'rgba(255, 255, 255, 0.03)',
  border: `1px solid ${HUD_COLORS.hairline}`,
};

export const INPUT_STYLE: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '8px 11px',
  borderRadius: '10px',
  border: '1px solid rgba(255, 255, 255, 0.1)',
  background: 'rgba(6, 8, 12, 0.65)',
  color: HUD_COLORS.textPrimary,
  fontSize: '0.8rem',
  fontFamily: HUD_FONT_FAMILY,
  outline: 'none',
};

export const SECTION_LABEL: React.CSSProperties = {
  fontSize: '0.73rem',
  fontWeight: 600,
  color: HUD_COLORS.textSecondary,
  letterSpacing: '0.02em',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
};

export const SUBTLE_BTN: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '5px',
  padding: '5px 10px',
  borderRadius: '8px',
  border: `1px solid ${HUD_COLORS.hairline}`,
  background: HUD_COLORS.controlSubtle,
  color: HUD_COLORS.textPrimary,
  fontSize: '0.73rem',
  fontWeight: 500,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};
