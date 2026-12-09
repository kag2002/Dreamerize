import React from 'react';
import { X } from 'lucide-react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import { HUD_COLORS, HUD_GLASS_POPOVER_STYLE } from './viewerHudTokens';

export interface PopoverShellProps {
  testId: string;
  vp: ViewportProfile;
  width: string;
  anchor?: 'top-right' | 'top-left' | 'bottom-center';
  maxHeight?: string;
  padding?: string;
  borderRadius?: string;
  gap?: string;
  fontSize?: string;
  children: React.ReactNode;
}

export const PopoverShell: React.FC<PopoverShellProps> = ({
  testId,
  vp,
  width,
  anchor = 'bottom-center',
  maxHeight,
  padding = '12px',
  borderRadius = '16px',
  gap = '10px',
  fontSize,
  children,
}) => {
  const positionStyle: React.CSSProperties =
    anchor === 'top-right'
      ? { top: 'calc(100% + 8px)', right: 0 }
      : anchor === 'top-left'
        ? { top: 'calc(100% + 8px)', left: 0 }
        : { bottom: 'calc(100% + 12px)', left: '50%', transform: 'translateX(-50%)' };

  return (
    <div
      data-testid={testId}
      className="hud-scroll hud-mobile-sheet"
      onWheel={(e) => e.stopPropagation()}
      style={{
        ...HUD_GLASS_POPOVER_STYLE,
        position: 'absolute',
        ...positionStyle,
        width,
        maxWidth: 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 24px)',
        maxHeight:
          maxHeight ?? 'calc(100dvh - var(--sat, 0px) - var(--sab, 0px) - 82px)',
        overflowY: 'auto',
        borderRadius,
        padding,
        fontSize,
        display: 'flex',
        flexDirection: 'column',
        gap,
        zIndex: 45,
        pointerEvents: 'auto',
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
      {children}
    </div>
  );
};

export interface PopoverHeaderProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  icon?: React.ReactNode;
  title: React.ReactNode;
  closeAriaLabel: string;
  onClose: () => void;
}

export const PopoverHeader: React.FC<PopoverHeaderProps> = ({
  vp,
  isTouchUi,
  icon,
  title,
  closeAriaLabel,
  onClose,
}) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingBottom: '7px',
      borderBottom: `1px solid ${HUD_COLORS.hairline}`,
    }}
  >
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        fontWeight: 600,
        color: HUD_COLORS.textPrimary,
        fontSize: '0.83rem',
      }}
    >
      {icon}
      <span>{title}</span>
    </div>
    <button
      type="button"
      className="hud-ctrl-btn hud-touch-btn"
      aria-label={closeAriaLabel}
      onClick={onClose}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: isTouchUi ? (vp.isMobileLandscape ? '36px' : '40px') : '26px',
        height: isTouchUi ? (vp.isMobileLandscape ? '36px' : '40px') : '26px',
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
);

export const HudSectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    style={{
      fontSize: '0.66rem',
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: '0.06em',
      color: HUD_COLORS.textMuted,
      marginBottom: '6px',
    }}
  >
    {children}
  </div>
);
