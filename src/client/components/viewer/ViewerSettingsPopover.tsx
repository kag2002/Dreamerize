import React from 'react';
import {
  ArrowUpDown,
  Compass,
  Eye,
  Footprints,
  MousePointer,
  Play,
  Repeat,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Locale } from '../../../shared/types/multiplayer';
import { useViewportProfile } from '../../hooks/useViewportProfile';
import {
  getSliderProgressStyle,
  HUD_COLORS,
  HUD_GLASS_POPOVER_STYLE,
  useViewerHudStyles,
} from './viewerHudTokens';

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
  onReplayIntro?: () => void;
  onOpenRules?: () => void;
  // Optional embedded audio controls for compact mobile portrait HUD
  volume?: number;
  isMuted?: boolean;
  isLooping?: boolean;
  onVolumeChange?: (val: number) => void;
  onToggleMute?: () => void;
  onToggleLoop?: () => void;
}

interface SliderRowProps {
  id: string;
  testId: string;
  icon: React.ReactNode;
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
  icon,
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: '0.76rem',
      }}
    >
      <label
        htmlFor={id}
        style={{
          color: HUD_COLORS.textPrimary,
          fontWeight: 500,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '7px',
        }}
      >
        <span style={{ color: HUD_COLORS.textSecondary, display: 'inline-flex' }}>{icon}</span>
        <span>{label}</span>
      </label>
      <span
        style={{
          color: HUD_COLORS.textSecondary,
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
          fontSize: '0.73rem',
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
      className="hud-slim-slider"
      onChange={(e) => onChange(parseFloat(e.target.value))}
      onPointerUp={(e) => e.currentTarget.blur()}
      onMouseUp={(e) => e.currentTarget.blur()}
      onTouchEnd={(e) => e.currentTarget.blur()}
      style={{
        width: '100%',
        ...getSliderProgressStyle(value, min, max),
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
  onReplayIntro,
  onOpenRules,
  volume,
  isMuted,
  isLooping,
  onVolumeChange,
  onToggleMute,
  onToggleLoop,
}) => {
  useViewerHudStyles();
  const vp = useViewportProfile();

  if (!open) return null;

  const isVi = locale === 'vi';
  const isTouchUi = vp.isCoarsePointer || vp.isMobile;
  const rowMinHeight = isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : undefined;
  const showMobileAudio =
    vp.isMobilePortrait &&
    !isInRoom &&
    typeof volume === 'number' &&
    typeof onVolumeChange === 'function';

  const updateField = <K extends keyof ViewerSettings>(key: K, value: ViewerSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <>
      {vp.isMobilePortrait && (
        <div
          aria-hidden="true"
          onClick={onClose}
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 74,
            background: 'rgba(4, 7, 14, 0.42)',
            pointerEvents: 'auto',
          }}
        />
      )}
      <div
        data-testid="viewer-settings-popover"
        className="hud-scroll hud-mobile-sheet"
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        style={{
          ...HUD_GLASS_POPOVER_STYLE,
          position: 'fixed',
          right: 'max(1.25rem, calc(var(--sar, 0px) + 12px))',
          bottom: isInRoom
            ? 'calc(var(--hud-gap-bottom, 12px) + 4.4rem)'
            : 'calc(var(--hud-gap-bottom, 12px) + 3.9rem)',
          zIndex: 75,
          width: '320px',
          maxWidth: 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 2rem)',
          maxHeight: vp.isMobileLandscape
            ? 'calc(100dvh - var(--sat, 0px) - var(--sab, 0px) - 78px)'
            : 'calc(100dvh - var(--sat, 0px) - var(--sab, 0px) - 7.5rem)',
          overflowY: 'auto',
          borderRadius: '16px',
          padding: vp.isMobilePortrait ? '0.75rem 1rem 1rem' : '0.9rem 1rem',
          pointerEvents: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
        }}
      >
        {vp.isMobilePortrait && (
          <div
            aria-hidden="true"
            style={{
              width: '36px',
              height: '4px',
              borderRadius: '999px',
              background: 'rgba(255, 255, 255, 0.22)',
              margin: '0 auto 2px',
              flexShrink: 0,
            }}
          />
        )}

        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${HUD_COLORS.hairline}`,
            paddingBottom: '0.55rem',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
            <SlidersHorizontal size={15} color={HUD_COLORS.textSecondary} style={{ flexShrink: 0 }} />
            <span style={{ fontSize: '0.84rem', fontWeight: 600, letterSpacing: '0.01em' }}>
              {isVi ? 'Cài đặt điều khiển' : 'Control Settings'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
            <button
              type="button"
              data-testid="settings-reset-btn"
              className="hud-ctrl-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onReset();
              }}
              title={isVi ? 'Đặt lại mặc định' : 'Reset to defaults'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: isTouchUi ? '0.4rem 0.65rem' : '0.24rem 0.5rem',
                minHeight: isTouchUi ? (vp.isMobileLandscape ? '36px' : '40px') : undefined,
                borderRadius: '8px',
                border: `1px solid ${HUD_COLORS.hairline}`,
                background: HUD_COLORS.controlSubtle,
                color: HUD_COLORS.textSecondary,
                fontSize: '0.72rem',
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
              className="hud-ctrl-btn hud-touch-btn"
              onClick={onClose}
              aria-label={isVi ? 'Đóng cài đặt' : 'Close settings'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '26px',
                height: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '26px',
                borderRadius: '8px',
                border: `1px solid ${HUD_COLORS.hairline}`,
                background: HUD_COLORS.controlSubtle,
                color: HUD_COLORS.textSecondary,
                cursor: 'pointer',
              }}
            >
              <X size={isTouchUi ? 16 : 14} />
            </button>
          </div>
        </div>

        {/* Mobile Portrait Audio Controls (when compact bottom dock hides the volume slider & loop button) */}
        {showMobileAudio && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
              paddingBottom: '0.65rem',
              borderBottom: `1px solid ${HUD_COLORS.hairline}`,
            }}
          >
            <SliderRow
              id="volume-slider"
              testId="volume-slider"
              icon={isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              label={isVi ? 'Âm lượng nền' : 'Ambient Volume'}
              valueLabel={`${Math.round(volume * 100)}%`}
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={onVolumeChange}
            />
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              {onToggleMute && (
                <button
                  type="button"
                  className="hud-ctrl-btn"
                  onClick={onToggleMute}
                  style={{
                    flex: 1,
                    minHeight: rowMinHeight,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '0.45rem 0.65rem',
                    borderRadius: '10px',
                    border: isMuted
                      ? '1px solid rgba(239, 68, 68, 0.35)'
                      : `1px solid ${HUD_COLORS.hairline}`,
                    background: isMuted ? HUD_COLORS.dangerTint : HUD_COLORS.controlSubtle,
                    color: isMuted ? HUD_COLORS.dangerText : HUD_COLORS.textPrimary,
                    fontSize: '0.76rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span>{isMuted ? (isVi ? 'Đang tắt tiếng' : 'Muted') : isVi ? 'Âm thanh: BẬT' : 'Audio: ON'}</span>
                </button>
              )}
              {onToggleLoop && (
                <button
                  type="button"
                  data-testid="loop-btn"
                  className="hud-ctrl-btn"
                  onClick={onToggleLoop}
                  style={{
                    flex: 1,
                    minHeight: rowMinHeight,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '0.45rem 0.65rem',
                    borderRadius: '10px',
                    border: isLooping
                      ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                      : `1px solid ${HUD_COLORS.hairline}`,
                    background: isLooping ? HUD_COLORS.controlActive : HUD_COLORS.controlSubtle,
                    color: isLooping ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                    fontSize: '0.76rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  <Repeat size={14} />
                  <span>{isLooping ? (isVi ? 'Lặp: BẬT' : 'Loop: ON') : isVi ? 'Lặp: TẮT' : 'Loop: OFF'}</span>
                </button>
              )}
            </div>
          </div>
        )}

      {/* Camera & Movement Sliders */}
      <SliderRow
        id="setting-camera-speed"
        testId="setting-camera-speed"
        icon={<Video size={14} />}
        label={isVi ? 'Tốc độ Camera (FPV & Bay)' : 'Camera Speed (FPV & Cruise)'}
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
        icon={<MousePointer size={14} />}
        label={isVi ? 'Độ nhạy xoay góc nhìn' : 'Look Sensitivity'}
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
        icon={<Footprints size={14} />}
        label={isVi ? 'Tốc độ di chuyển Pet' : 'Pet Move Speed'}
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
        icon={<Eye size={14} />}
        label={isVi ? 'Khoảng cách Camera góc thứ 3' : '3rd-Person Camera Distance'}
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
        icon={<Compass size={14} />}
        label={isVi ? 'Tốc độ xoay 360°' : '360° Auto-Pan Speed'}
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
          borderTop: `1px solid ${HUD_COLORS.hairline}`,
          paddingTop: '0.6rem',
        }}
      >
        {/* Pet Auto-Wander Toggle */}
        <button
          type="button"
          data-testid="setting-pet-auto-wander"
          className="hud-ctrl-btn"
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
            minHeight: rowMinHeight,
            padding: '0.48rem 0.65rem',
            borderRadius: '10px',
            border: isPetAutoWander
              ? `1px solid ${HUD_COLORS.controlActiveBorder}`
              : `1px solid ${HUD_COLORS.hairline}`,
            background: isPetAutoWander ? HUD_COLORS.controlActive : HUD_COLORS.controlSubtle,
            color: !isInRoom
              ? HUD_COLORS.textMuted
              : isPetAutoWander
                ? HUD_COLORS.textPrimary
                : HUD_COLORS.textSecondary,
            fontSize: '0.76rem',
            fontWeight: 500,
            cursor: isInRoom ? 'pointer' : 'not-allowed',
            opacity: isInRoom ? 1 : 0.6,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            <Sparkles size={14} color={isPetAutoWander ? '#34d399' : HUD_COLORS.textSecondary} />
            <span>{isVi ? 'Tự dạo chơi cho Pet' : 'Pet Auto-Wander'}</span>
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '0.12rem 0.45rem',
              borderRadius: '999px',
              fontSize: '0.66rem',
              fontWeight: 700,
              background: isPetAutoWander
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(255, 255, 255, 0.06)',
              color: isPetAutoWander ? HUD_COLORS.textPrimary : HUD_COLORS.textMuted,
            }}
          >
            {isInRoom && isPetAutoWander && (
              <span
                style={{
                  width: '5px',
                  height: '5px',
                  borderRadius: '999px',
                  background: '#34d399',
                }}
              />
            )}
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
          className="hud-ctrl-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            updateField('invertY', !settings.invertY);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            minHeight: rowMinHeight,
            padding: '0.48rem 0.65rem',
            borderRadius: '10px',
            border: settings.invertY
              ? `1px solid ${HUD_COLORS.controlActiveBorder}`
              : `1px solid ${HUD_COLORS.hairline}`,
            background: settings.invertY ? HUD_COLORS.controlActive : HUD_COLORS.controlSubtle,
            color: settings.invertY ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
            fontSize: '0.76rem',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            <ArrowUpDown size={14} color={HUD_COLORS.textSecondary} />
            <span>{isVi ? 'Đảo trục dọc chuột (Invert Y)' : 'Invert Y-Axis'}</span>
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '0.12rem 0.45rem',
              borderRadius: '999px',
              fontSize: '0.66rem',
              fontWeight: 700,
              background: settings.invertY
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(255, 255, 255, 0.06)',
              color: settings.invertY ? HUD_COLORS.textPrimary : HUD_COLORS.textMuted,
            }}
          >
            {settings.invertY && (
              <span
                style={{
                  width: '5px',
                  height: '5px',
                  borderRadius: '999px',
                  background: '#38bdf8',
                }}
              />
            )}
            {settings.invertY ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Optional Post-Merge Integration Actions (Replay Intro / Community Rules) */}
      {(onReplayIntro || onOpenRules) && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
            borderTop: `1px solid ${HUD_COLORS.hairline}`,
            paddingTop: '0.6rem',
          }}
        >
          {onReplayIntro && (
            <button
              type="button"
              data-testid="settings-replay-intro-btn"
              className="hud-ctrl-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onReplayIntro();
                onClose();
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                width: '100%',
                minHeight: rowMinHeight,
                padding: '0.46rem 0.65rem',
                borderRadius: '10px',
                border: `1px solid ${HUD_COLORS.hairline}`,
                background: HUD_COLORS.controlSubtle,
                color: HUD_COLORS.textPrimary,
                fontSize: '0.75rem',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <Play size={14} color={HUD_COLORS.textSecondary} />
              <span>{isVi ? 'Xem lại giới thiệu không gian' : 'Replay Space Intro'}</span>
            </button>
          )}
          {onOpenRules && (
            <button
              type="button"
              data-testid="settings-open-rules-btn"
              className="hud-ctrl-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenRules();
                onClose();
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                width: '100%',
                minHeight: rowMinHeight,
                padding: '0.46rem 0.65rem',
                borderRadius: '10px',
                border: `1px solid ${HUD_COLORS.hairline}`,
                background: HUD_COLORS.controlSubtle,
                color: HUD_COLORS.textPrimary,
                fontSize: '0.75rem',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <ShieldCheck size={14} color={HUD_COLORS.textSecondary} />
              <span>{isVi ? 'Quy tắc cộng đồng & Điều khoản' : 'Community Rules & Terms'}</span>
            </button>
          )}
        </div>
      )}
      </div>
    </>
  );
};
