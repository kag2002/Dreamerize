import React from 'react';
import { X } from 'lucide-react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import { HUD_COLORS, HUD_FONT_FAMILY, HUD_GLASS_POPOVER_STYLE } from './viewerHudTokens';

export interface ControlsShortcutsPopoverProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  isVi: boolean;
  isWindChimeSanctuary: boolean;
  onClose: () => void;
}

export const ControlsShortcutsPopover: React.FC<ControlsShortcutsPopoverProps> = ({
  vp,
  isTouchUi,
  isVi,
  isWindChimeSanctuary,
  onClose,
}) => (
  <div
    data-testid="controls-help-popover"
    className="hud-scroll hud-mobile-sheet"
    onWheel={(e) => e.stopPropagation()}
    style={{
      ...HUD_GLASS_POPOVER_STYLE,
      position: 'absolute',
      top: 'calc(100% + 8px)',
      right: 0,
      width: '296px',
      maxWidth: 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 2rem)',
      maxHeight: 'calc(100dvh - var(--sat, 0px) - var(--sab, 0px) - 86px)',
      overflowY: 'auto',
      borderRadius: '14px',
      padding: '12px',
      zIndex: 45,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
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
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: '6px',
        borderBottom: `1px solid ${HUD_COLORS.hairline}`,
      }}
    >
      <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
        {isTouchUi
          ? isVi
            ? 'Điều khiển cảm ứng & Phím tắt'
            : 'Touch & Controls Guide'
          : isVi
            ? 'Điều khiển & Phím tắt'
            : 'Controls & Shortcuts'}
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
          width: isTouchUi ? (vp.isMobileLandscape ? '36px' : '40px') : '24px',
          height: isTouchUi ? (vp.isMobileLandscape ? '36px' : '40px') : '24px',
          borderRadius: '7px',
          border: `1px solid ${HUD_COLORS.hairline}`,
          background: HUD_COLORS.controlSubtle,
          color: HUD_COLORS.textSecondary,
          cursor: 'pointer',
        }}
      >
        <X size={isTouchUi ? 15 : 13} />
      </button>
    </div>

    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.74rem' }}>
      {isTouchUi && (
        <>
          {[
            {
              keys: isVi ? 'Cần trái' : 'Left Stick',
              desc: isVi ? 'Di chuyển (kéo xa để chạy nhanh)' : 'Move (push outer ring to sprint)',
            },
            {
              keys: isVi ? 'Vuốt phải' : 'Right Drag',
              desc: isVi ? 'Xoay góc nhìn 360°' : 'Look around 360°',
            },
            {
              keys: isVi ? 'Chụm 2 ngón' : 'Pinch 2 Fingers',
              desc: isVi ? 'Phóng to / thu nhỏ (Zoom)' : 'Zoom camera in / out',
            },
            {
              keys: isVi ? 'Giữ ↑ / ↓' : 'Hold ↑ / ↓',
              desc: isVi ? 'Nâng / hạ độ cao góc máy' : 'Elevate / lower camera',
            },
          ].map((row) => (
            <div
              key={row.keys}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <span style={{ color: HUD_COLORS.textSecondary }}>{row.desc}</span>
              <kbd
                style={{
                  padding: '2px 6px',
                  borderRadius: '6px',
                  background: 'rgba(56, 189, 248, 0.14)',
                  border: '1px solid rgba(56, 189, 248, 0.28)',
                  color: '#e0f2fe',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  fontFamily: HUD_FONT_FAMILY,
                  whiteSpace: 'nowrap',
                }}
              >
                {row.keys}
              </kbd>
            </div>
          ))}
          <div style={{ borderTop: `1px solid ${HUD_COLORS.hairline}`, margin: '2px 0' }} />
        </>
      )}
      {[
        {
          keys: 'WASD',
          desc: isVi ? 'Di chuyển tự do (FPV)' : 'Move around (FPV)',
        },
        {
          keys: isVi ? 'Kéo chuột' : 'Drag',
          desc: isVi ? 'Xoay góc nhìn 360°' : 'Look around 360°',
        },
        {
          keys: 'Q / E',
          desc: isVi ? 'Xoay trái / phải êm' : 'Smooth yaw left / right',
        },
        {
          keys: 'Space / R · C',
          desc: isVi ? 'Nâng / hạ độ cao góc máy' : 'Elevate / lower camera',
        },
        {
          keys: isVi ? 'Cuộn / + −' : 'Scroll / + −',
          desc: isVi ? 'Phóng to / thu nhỏ (0 đặt lại)' : 'Zoom in / out (0 resets)',
        },
        {
          keys: 'F',
          desc: isVi ? 'Toàn màn hình sạch (Full View)' : 'Clean Full View toggle',
        },
        {
          keys: 'ESC',
          desc: isVi ? 'Thoát khóa chuột / Full View' : 'Exit pointer lock / Full View',
        },
      ].map((row) => (
        <div
          key={row.keys}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <span style={{ color: HUD_COLORS.textSecondary }}>{row.desc}</span>
          <kbd
            style={{
              padding: '2px 6px',
              borderRadius: '6px',
              background: 'rgba(255, 255, 255, 0.08)',
              border: `1px solid ${HUD_COLORS.hairline}`,
              color: HUD_COLORS.textPrimary,
              fontSize: '0.68rem',
              fontWeight: 600,
              fontFamily: HUD_FONT_FAMILY,
              whiteSpace: 'nowrap',
            }}
          >
            {row.keys}
          </kbd>
        </div>
      ))}
      {isWindChimeSanctuary && (
        <div
          style={{
            marginTop: '2px',
            paddingTop: '6px',
            borderTop: `1px solid ${HUD_COLORS.hairline}`,
            color: HUD_COLORS.textMuted,
            fontSize: '0.71rem',
          }}
        >
          {isVi
            ? 'Chạm trực tiếp vào chuông gió 3D để ngân vang.'
            : 'Tap or click any 3D wind chime to ring it.'}
        </div>
      )}
    </div>
  </div>
);
