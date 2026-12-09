import React from 'react';
import { ChevronDown, ChevronUp, Crosshair, Minus, Plus, Zap } from 'lucide-react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import { HUD_COLORS, HUD_GLASS_PILL_STYLE } from './viewerHudTokens';

export interface CameraRailProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  isVi: boolean;
  showMobileTouchControls: boolean;
  activeElevateDir: -1 | 0 | 1;
  elevationOffsetMeters: number;
  zoomPercent: number;
  cameraSpeedMultiplier: number;
  onElevateStart: (dir: 1 | -1, e: React.PointerEvent<HTMLButtonElement>) => void;
  onElevateStop: () => void;
  onResetElevation: () => void;
  onZoomBy: (deltaFov: number) => void;
  onResetZoom: () => void;
}

export const CameraRail: React.FC<CameraRailProps> = ({
  vp,
  isTouchUi,
  isVi,
  showMobileTouchControls,
  activeElevateDir,
  elevationOffsetMeters,
  zoomPercent,
  cameraSpeedMultiplier,
  onElevateStart,
  onElevateStop,
  onResetElevation,
  onZoomBy,
  onResetZoom,
}) => (
  <div
    style={{
      position: 'fixed',
      right: vp.isMobile
        ? 'max(10px, calc(var(--sar, 0px) + 6px))'
        : 'max(16px, calc(var(--sar, 0px) + 10px))',
      top:
        vp.isMobileLandscape && showMobileTouchControls
          ? 'calc(var(--hud-gap-top, 12px) + 46px)'
          : vp.isMobilePortrait
            ? '38%'
            : '50%',
      transform:
        vp.isMobileLandscape && showMobileTouchControls ? 'none' : 'translateY(-50%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '6px',
      pointerEvents: 'auto',
      zIndex: 25,
    }}
    onClick={(e) => e.stopPropagation()}
    onPointerDown={(e) => e.stopPropagation()}
    onTouchStart={(e) => e.stopPropagation()}
  >
    <div
      data-testid="camera-elevation-controls"
      className="hud-quiet-rail"
      data-active={activeElevateDir !== 0 ? 'true' : 'false'}
      style={
        vp.isMobileLandscape
          ? {
              ...HUD_GLASS_PILL_STYLE,
              padding: '5px',
              borderRadius: '18px',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              alignItems: 'center',
              justifyItems: 'center',
              gap: '3px',
              touchAction: 'none',
            }
          : {
              ...HUD_GLASS_PILL_STYLE,
              width: isTouchUi ? '46px' : '38px',
              padding: isTouchUi ? '6px 4px' : '5px 4px',
              borderRadius: '999px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: isTouchUi ? '4px' : '2px',
              touchAction: 'none',
            }
      }
    >
      <button
        type="button"
        data-testid="camera-elevate-up"
        className="hud-ctrl-btn"
        aria-label="Nâng góc máy"
        title={isVi ? 'Giữ để nâng góc máy (Space / R)' : 'Hold to elevate camera (Space / R)'}
        onPointerDown={(e) => onElevateStart(1, e)}
        onPointerUp={onElevateStop}
        onPointerCancel={onElevateStop}
        onLostPointerCapture={onElevateStop}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          width: vp.isMobileLandscape ? '36px' : isTouchUi ? '38px' : '28px',
          height: vp.isMobileLandscape ? '34px' : isTouchUi ? '36px' : '26px',
          borderRadius: '999px',
          border: 'none',
          background: activeElevateDir === 1 ? HUD_COLORS.controlActive : 'transparent',
          color: activeElevateDir === 1 ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        <ChevronUp size={isTouchUi ? 17 : 15} />
      </button>

      {vp.isMobileLandscape && (
        <button
          type="button"
          data-testid="camera-zoom-in"
          className="hud-ctrl-btn"
          aria-label="Phóng to (Zoom in)"
          title={isVi ? 'Phóng to (+)' : 'Zoom in (+)'}
          onClick={() => onZoomBy(-8)}
          style={{
            width: '36px',
            height: '34px',
            borderRadius: '999px',
            border: 'none',
            background: 'transparent',
            color: HUD_COLORS.textSecondary,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          <Plus size={16} />
        </button>
      )}

      <button
        type="button"
        data-testid="camera-elevation-reset"
        className="hud-ctrl-btn"
        title={isVi ? 'Đưa góc máy về mặt đất' : 'Reset elevation to ground'}
        onClick={onResetElevation}
        style={{
          width: vp.isMobileLandscape ? '36px' : isTouchUi ? '38px' : '30px',
          height: vp.isMobileLandscape ? '28px' : isTouchUi ? '30px' : '22px',
          borderRadius: '999px',
          border: 'none',
          background: 'transparent',
          color:
            Math.abs(elevationOffsetMeters) < 0.2
              ? HUD_COLORS.textMuted
              : HUD_COLORS.textPrimary,
          fontSize: '0.62rem',
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
        }}
      >
        {Math.abs(elevationOffsetMeters) < 0.2 ? (
          <Crosshair size={13} />
        ) : (
          `${elevationOffsetMeters > 0 ? '+' : ''}${Math.round(elevationOffsetMeters)}m`
        )}
      </button>

      {vp.isMobileLandscape && (
        <button
          type="button"
          data-testid="camera-zoom-reset"
          className="hud-ctrl-btn"
          title={isVi ? 'Đặt lại Zoom 100% (0)' : 'Reset zoom to 100% (0)'}
          onClick={onResetZoom}
          style={{
            width: '36px',
            height: '28px',
            borderRadius: '999px',
            border: 'none',
            background: 'transparent',
            color: zoomPercent === 100 ? HUD_COLORS.textMuted : HUD_COLORS.textPrimary,
            fontSize: '0.6rem',
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          {zoomPercent}%
        </button>
      )}

      <button
        type="button"
        data-testid="camera-elevate-down"
        className="hud-ctrl-btn"
        aria-label="Hạ góc máy"
        title={isVi ? 'Giữ để hạ góc máy (C)' : 'Hold to lower camera (C)'}
        onPointerDown={(e) => onElevateStart(-1, e)}
        onPointerUp={onElevateStop}
        onPointerCancel={onElevateStop}
        onLostPointerCapture={onElevateStop}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          width: vp.isMobileLandscape ? '36px' : isTouchUi ? '38px' : '28px',
          height: vp.isMobileLandscape ? '34px' : isTouchUi ? '36px' : '26px',
          borderRadius: '999px',
          border: 'none',
          background: activeElevateDir === -1 ? HUD_COLORS.controlActive : 'transparent',
          color: activeElevateDir === -1 ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        <ChevronDown size={isTouchUi ? 17 : 15} />
      </button>

      {vp.isMobileLandscape ? (
        <button
          type="button"
          data-testid="camera-zoom-out"
          className="hud-ctrl-btn"
          aria-label="Thu nhỏ (Zoom out)"
          title={isVi ? 'Thu nhỏ (-)' : 'Zoom out (-)'}
          onClick={() => onZoomBy(8)}
          style={{
            width: '36px',
            height: '34px',
            borderRadius: '999px',
            border: 'none',
            background: 'transparent',
            color: HUD_COLORS.textSecondary,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          <Minus size={16} />
        </button>
      ) : (
        <>
          <div
            style={{
              width: '18px',
              height: '1px',
              background: HUD_COLORS.hairline,
              margin: '3px 0',
            }}
          />

          <button
            type="button"
            data-testid="camera-zoom-in"
            className="hud-ctrl-btn"
            aria-label="Phóng to (Zoom in)"
            title={isVi ? 'Phóng to (+)' : 'Zoom in (+)'}
            onClick={() => onZoomBy(-8)}
            style={{
              width: isTouchUi ? '38px' : '28px',
              height: isTouchUi ? '36px' : '26px',
              borderRadius: '999px',
              border: 'none',
              background: 'transparent',
              color: HUD_COLORS.textSecondary,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <Plus size={isTouchUi ? 16 : 14} />
          </button>

          <button
            type="button"
            data-testid="camera-zoom-reset"
            className="hud-ctrl-btn"
            title={isVi ? 'Đặt lại Zoom 100% (0)' : 'Reset zoom to 100% (0)'}
            onClick={onResetZoom}
            style={{
              width: isTouchUi ? '38px' : '30px',
              height: isTouchUi ? '28px' : '20px',
              borderRadius: '999px',
              border: 'none',
              background: 'transparent',
              color: zoomPercent === 100 ? HUD_COLORS.textMuted : HUD_COLORS.textPrimary,
              fontSize: '0.6rem',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {zoomPercent}%
          </button>

          <button
            type="button"
            data-testid="camera-zoom-out"
            className="hud-ctrl-btn"
            aria-label="Thu nhỏ (Zoom out)"
            title={isVi ? 'Thu nhỏ (-)' : 'Zoom out (-)'}
            onClick={() => onZoomBy(8)}
            style={{
              width: isTouchUi ? '38px' : '28px',
              height: isTouchUi ? '36px' : '26px',
              borderRadius: '999px',
              border: 'none',
              background: 'transparent',
              color: HUD_COLORS.textSecondary,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <Minus size={isTouchUi ? 16 : 14} />
          </button>
        </>
      )}
    </div>

    {cameraSpeedMultiplier >= 1.2 && (
      <div
        data-testid="camera-speed-badge"
        style={{
          ...HUD_GLASS_PILL_STYLE,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          padding: '3px 7px',
          borderRadius: '999px',
          color: HUD_COLORS.textPrimary,
          fontSize: '0.64rem',
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
        }}
      >
        <Zap size={10} color="#38bdf8" />
        <span>×{cameraSpeedMultiplier.toFixed(1)}</span>
      </div>
    )}
  </div>
);
