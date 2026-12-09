import React from 'react';
import { Compass, Film, Maximize2, X } from 'lucide-react';
import { HUD_COLORS, HUD_GLASS_POPOVER_STYLE } from './viewerHudTokens';

export interface MobileDockOverflowSheetProps {
  isVi: boolean;
  isCinematicTour: boolean;
  isAutoPan360: boolean;
  supportsNativeFullscreen: boolean;
  onToggleCinematicTour: () => void;
  onToggleAutoPan: () => void;
  onToggleFullView: () => void;
  onClose: () => void;
}

export const MobileDockOverflowSheet: React.FC<MobileDockOverflowSheetProps> = ({
  isVi,
  isCinematicTour,
  isAutoPan360,
  supportsNativeFullscreen,
  onToggleCinematicTour,
  onToggleAutoPan,
  onToggleFullView,
  onClose,
}) => {
  const rowStyle = (active: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    minHeight: '44px',
    padding: '8px 12px',
    borderRadius: '10px',
    border: active
      ? `1px solid ${HUD_COLORS.controlActiveBorder}`
      : `1px solid ${HUD_COLORS.hairline}`,
    background: active ? HUD_COLORS.controlActive : HUD_COLORS.controlSubtle,
    color: HUD_COLORS.textPrimary,
    fontSize: '0.8rem',
    fontWeight: 500,
    cursor: 'pointer',
  });

  return (
    <div
      data-testid="mobile-dock-more-sheet"
      className="hud-scroll hud-mobile-sheet"
      onWheel={(e) => e.stopPropagation()}
      style={{
        ...HUD_GLASS_POPOVER_STYLE,
        padding: '12px',
        zIndex: 45,
        pointerEvents: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          width: '36px',
          height: '4px',
          borderRadius: '999px',
          background: 'rgba(255, 255, 255, 0.22)',
          margin: '0 auto 2px',
        }}
      />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '6px',
          borderBottom: `1px solid ${HUD_COLORS.hairline}`,
        }}
      >
        <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
          {isVi ? 'Chế độ camera & hiển thị' : 'Camera & View Modes'}
        </span>
        <button
          type="button"
          className="hud-ctrl-btn hud-touch-btn"
          aria-label={isVi ? 'Đóng' : 'Close'}
          onClick={onClose}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '38px',
            height: '38px',
            borderRadius: '8px',
            border: `1px solid ${HUD_COLORS.hairline}`,
            background: HUD_COLORS.controlSubtle,
            color: HUD_COLORS.textSecondary,
            cursor: 'pointer',
          }}
        >
          <X size={15} />
        </button>
      </div>

      <button
        type="button"
        data-testid="cinematic-tour-btn"
        className="hud-ctrl-btn"
        onClick={() => {
          onToggleCinematicTour();
          onClose();
        }}
        style={rowStyle(isCinematicTour)}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
          <Film size={16} color={isCinematicTour ? '#fb7185' : HUD_COLORS.textSecondary} />
          <span>Cinematic Tour (2.39:1)</span>
        </span>
        <span style={{ fontSize: '0.7rem', color: isCinematicTour ? '#fb7185' : HUD_COLORS.textMuted }}>
          {isCinematicTour ? 'ON' : 'OFF'}
        </span>
      </button>

      <button
        type="button"
        data-testid="look-360-btn"
        className="hud-ctrl-btn"
        onClick={() => {
          onToggleAutoPan();
          onClose();
        }}
        style={rowStyle(isAutoPan360)}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
          <Compass size={16} color={isAutoPan360 ? '#38bdf8' : HUD_COLORS.textSecondary} />
          <span>{isVi ? 'Tự động xoay nhìn 360°' : '360° Auto-Pan'}</span>
        </span>
        <span style={{ fontSize: '0.7rem', color: isAutoPan360 ? '#38bdf8' : HUD_COLORS.textMuted }}>
          {isAutoPan360 ? 'ON' : 'OFF'}
        </span>
      </button>

      <button
        type="button"
        data-testid="full-view-btn"
        className="hud-ctrl-btn"
        onClick={() => {
          onClose();
          onToggleFullView();
        }}
        style={rowStyle(false)}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
          <Maximize2 size={16} color={HUD_COLORS.textSecondary} />
          <span>
            {supportsNativeFullscreen
              ? isVi
                ? 'Xem toàn màn hình sạch'
                : 'Full View'
              : isVi
                ? 'Ẩn giao diện (Clean View)'
                : 'Clean View (Hide HUD)'}
          </span>
        </span>
      </button>
    </div>
  );
};
