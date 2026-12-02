import React from 'react';
import { RotateCcw, Settings, X } from 'lucide-react';
import type { Locale } from '../../../shared/types/multiplayer';

export const VIEWER_SETTINGS_STORAGE_KEY = 'dreamerize_viewer_settings_v1';

export interface ViewerSettings {
  cameraSpeed: number; // 0.25 .. 3.0 (FPV + Wander cruise speed multiplier)
  lookSensitivity: number; // 0.25 .. 3.0 (mouse / drag / touch / Q-E look sensitivity)
  petSpeed: number; // 0.4 .. 2.5 (local pet walk / flight / auto-wander speed)
  thirdPersonDistance: number; // 4.5 .. 20.0 meters
  autoPanSpeed: number; // 0.2 .. 3.0 (360° auto-pan speed multiplier)
  invertY: boolean;
}

export const DEFAULT_VIEWER_SETTINGS: ViewerSettings = {
  cameraSpeed: 1.0,
  lookSensitivity: 1.0,
  petSpeed: 1.0,
  thirdPersonDistance: 9.5,
  autoPanSpeed: 1.0,
  invertY: false,
};

function clamp(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val * 100) / 100));
}

export function loadViewerSettings(): ViewerSettings {
  try {
    if (typeof window === 'undefined') return { ...DEFAULT_VIEWER_SETTINGS };
    const raw = window.localStorage?.getItem(VIEWER_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VIEWER_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ViewerSettings>;
    return {
      cameraSpeed: clamp(parsed.cameraSpeed, 0.25, 3.0, DEFAULT_VIEWER_SETTINGS.cameraSpeed),
      lookSensitivity: clamp(
        parsed.lookSensitivity,
        0.25,
        3.0,
        DEFAULT_VIEWER_SETTINGS.lookSensitivity
      ),
      petSpeed: clamp(parsed.petSpeed, 0.4, 2.5, DEFAULT_VIEWER_SETTINGS.petSpeed),
      thirdPersonDistance: clamp(
        parsed.thirdPersonDistance,
        4.5,
        20.0,
        DEFAULT_VIEWER_SETTINGS.thirdPersonDistance
      ),
      autoPanSpeed: clamp(parsed.autoPanSpeed, 0.2, 3.0, DEFAULT_VIEWER_SETTINGS.autoPanSpeed),
      invertY: Boolean(parsed.invertY),
    };
  } catch {
    return { ...DEFAULT_VIEWER_SETTINGS };
  }
}

export function saveViewerSettings(settings: ViewerSettings): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.setItem(VIEWER_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    }
  } catch {}
}

export interface ViewerSettingsPopoverProps {
  open: boolean;
  locale?: Locale;
  settings: ViewerSettings;
  isInRoom: boolean;
  isPetAutoWander: boolean;
  onChange: (next: ViewerSettings) => void;
  onReset: () => void;
  onTogglePetAutoWander: () => void;
  onClose: () => void;
}

interface SliderRowProps {
  id: string;
  testId: string;
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  id,
  testId,
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: '0.76rem',
      }}
    >
      <label htmlFor={id} style={{ color: '#e2e8f0', fontWeight: 600 }}>
        {label}
      </label>
      <span
        style={{
          color: '#7dd3fc',
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
          fontSize: '0.74rem',
        }}
      >
        {valueLabel}
      </span>
    </div>
    <input
      id={id}
      data-testid={testId}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      onPointerUp={(e) => e.currentTarget.blur()}
      onMouseUp={(e) => e.currentTarget.blur()}
      onTouchEnd={(e) => e.currentTarget.blur()}
      style={{
        width: '100%',
        accentColor: '#38bdf8',
        cursor: 'pointer',
      }}
    />
  </div>
);

export const ViewerSettingsPopover: React.FC<ViewerSettingsPopoverProps> = ({
  open,
  locale = 'vi',
  settings,
  isInRoom,
  isPetAutoWander,
  onChange,
  onReset,
  onTogglePetAutoWander,
  onClose,
}) => {
  if (!open) return null;

  const isVi = locale === 'vi';

  const updateField = <K extends keyof ViewerSettings>(key: K, value: ViewerSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div
      data-testid="viewer-settings-popover"
      onMouseDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        right: '1.35rem',
        bottom: isInRoom ? '5.4rem' : '4.9rem',
        zIndex: 75,
        width: '320px',
        maxWidth: 'calc(100vw - 2rem)',
        maxHeight: 'calc(100vh - 8rem)',
        overflowY: 'auto',
        borderRadius: '16px',
        background: 'rgba(10, 15, 29, 0.94)',
        border: '1px solid rgba(56, 189, 248, 0.32)',
        backdropFilter: 'blur(16px)',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
        padding: '0.95rem 1.05rem',
        color: '#f8fafc',
        pointerEvents: 'auto',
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
          borderBottom: '1px solid rgba(148, 163, 184, 0.18)',
          paddingBottom: '0.55rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Settings size={16} color="#38bdf8" />
          <span style={{ fontSize: '0.88rem', fontWeight: 700, letterSpacing: '0.01em' }}>
            {isVi ? 'Cài đặt điều khiển' : 'Control Settings'}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <button
            type="button"
            data-testid="settings-reset-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onReset();
            }}
            title={isVi ? 'Đặt lại mặc định' : 'Reset to defaults'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
              padding: '0.24rem 0.5rem',
              borderRadius: '8px',
              border: '1px solid rgba(148, 163, 184, 0.28)',
              background: 'rgba(255, 255, 255, 0.06)',
              color: '#cbd5e1',
              fontSize: '0.68rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={12} />
            <span>{isVi ? 'Mặc định' : 'Reset'}</span>
          </button>
          <button
            type="button"
            data-testid="settings-close-btn"
            onClick={onClose}
            aria-label={isVi ? 'Đóng cài đặt' : 'Close settings'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '26px',
              height: '26px',
              borderRadius: '8px',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              background: 'rgba(255, 255, 255, 0.06)',
              color: '#cbd5e1',
              cursor: 'pointer',
            }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Camera & Movement Sliders */}
      <SliderRow
        id="setting-camera-speed"
        testId="setting-camera-speed"
        label={isVi ? '🎥 Tốc độ Camera (FPV & Bay)' : '🎥 Camera Speed (FPV & Cruise)'}
        valueLabel={`${settings.cameraSpeed.toFixed(2)}×`}
        min={0.25}
        max={3.0}
        step={0.05}
        value={settings.cameraSpeed}
        onChange={(v) => updateField('cameraSpeed', v)}
      />

      <SliderRow
        id="setting-look-sensitivity"
        testId="setting-look-sensitivity"
        label={isVi ? '🖱️ Độ nhạy chuột / xoay góc nhìn' : '🖱️ Look Sensitivity'}
        valueLabel={`${settings.lookSensitivity.toFixed(2)}×`}
        min={0.25}
        max={3.0}
        step={0.05}
        value={settings.lookSensitivity}
        onChange={(v) => updateField('lookSensitivity', v)}
      />

      <SliderRow
        id="setting-pet-speed"
        testId="setting-pet-speed"
        label={isVi ? '🐾 Tốc độ di chuyển Pet' : '🐾 Pet Move Speed'}
        valueLabel={`${settings.petSpeed.toFixed(2)}×`}
        min={0.4}
        max={2.5}
        step={0.05}
        value={settings.petSpeed}
        onChange={(v) => updateField('petSpeed', v)}
      />

      <SliderRow
        id="setting-tp-distance"
        testId="setting-tp-distance"
        label={isVi ? '🔭 Khoảng cách Camera góc thứ 3' : '🔭 3rd-Person Camera Distance'}
        valueLabel={`${settings.thirdPersonDistance.toFixed(1)}m`}
        min={4.5}
        max={20.0}
        step={0.5}
        value={settings.thirdPersonDistance}
        onChange={(v) => updateField('thirdPersonDistance', v)}
      />

      <SliderRow
        id="setting-autopan-speed"
        testId="setting-autopan-speed"
        label={isVi ? '🧭 Tốc độ xoay 360°' : '🧭 360° Auto-Pan Speed'}
        valueLabel={`${settings.autoPanSpeed.toFixed(1)}×`}
        min={0.2}
        max={3.0}
        step={0.1}
        value={settings.autoPanSpeed}
        onChange={(v) => updateField('autoPanSpeed', v)}
      />

      {/* Toggles */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem',
          borderTop: '1px solid rgba(148, 163, 184, 0.16)',
          paddingTop: '0.6rem',
        }}
      >
        {/* Pet Auto-Wander Toggle */}
        <button
          type="button"
          data-testid="setting-pet-auto-wander"
          disabled={!isInRoom}
          onClick={(e) => {
            e.currentTarget.blur();
            onTogglePetAutoWander();
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            padding: '0.48rem 0.65rem',
            borderRadius: '10px',
            border: isPetAutoWander
              ? '1px solid rgba(52, 211, 153, 0.65)'
              : '1px solid rgba(148, 163, 184, 0.24)',
            background: isPetAutoWander
              ? 'rgba(16, 185, 129, 0.2)'
              : 'rgba(255, 255, 255, 0.05)',
            color: !isInRoom ? '#64748b' : isPetAutoWander ? '#a7f3d0' : '#e2e8f0',
            fontSize: '0.76rem',
            fontWeight: 600,
            cursor: isInRoom ? 'pointer' : 'not-allowed',
            opacity: isInRoom ? 1 : 0.65,
          }}
        >
          <span>
            {isVi ? '🐾 Tự dạo chơi cho Pet (Auto Wander)' : '🐾 Pet Auto-Wander'}
          </span>
          <span
            style={{
              padding: '0.12rem 0.45rem',
              borderRadius: '999px',
              fontSize: '0.68rem',
              fontWeight: 800,
              background: isPetAutoWander ? 'rgba(16, 185, 129, 0.35)' : 'rgba(148, 163, 184, 0.2)',
            }}
          >
            {!isInRoom
              ? isVi
                ? 'Vào phòng'
                : 'Join Room'
              : isPetAutoWander
                ? 'ON'
                : 'OFF'}
          </span>
        </button>

        {/* Invert Y Toggle */}
        <button
          type="button"
          data-testid="setting-invert-y"
          onClick={(e) => {
            e.currentTarget.blur();
            updateField('invertY', !settings.invertY);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            padding: '0.48rem 0.65rem',
            borderRadius: '10px',
            border: settings.invertY
              ? '1px solid rgba(56, 189, 248, 0.65)'
              : '1px solid rgba(148, 163, 184, 0.24)',
            background: settings.invertY
              ? 'rgba(56, 189, 248, 0.18)'
              : 'rgba(255, 255, 255, 0.05)',
            color: settings.invertY ? '#bae6fd' : '#e2e8f0',
            fontSize: '0.76rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <span>{isVi ? '↕️ Đảo trục dọc chuột (Invert Y)' : '↕️ Invert Y-Axis'}</span>
          <span
            style={{
              padding: '0.12rem 0.45rem',
              borderRadius: '999px',
              fontSize: '0.68rem',
              fontWeight: 800,
              background: settings.invertY ? 'rgba(56, 189, 248, 0.35)' : 'rgba(148, 163, 184, 0.2)',
            }}
          >
            {settings.invertY ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>
    </div>
  );
};
