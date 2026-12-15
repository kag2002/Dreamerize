import React from 'react';
import { Camera, X } from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import type { PhotoFilterMode } from './spaceViewerHelpers';
import { HUD_COLORS, HUD_GLASS_PILL_STYLE } from './viewerHudTokens';

export interface PhotoModeOverlayProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  photoFilter: PhotoFilterMode;
  photoStamp: boolean;
  onSelectFilter: (filter: PhotoFilterMode) => void;
  onToggleStamp: () => void;
  onCapture: () => void;
  onExit: () => void;
}

export const PhotoModeOverlay: React.FC<PhotoModeOverlayProps> = ({
  vp,
  isTouchUi,
  photoFilter,
  photoStamp,
  onSelectFilter,
  onToggleStamp,
  onCapture,
  onExit,
}) => {
  const { t } = useLocale();
  return (
  <>
    {photoStamp && (
      <div
        style={{
          position: 'fixed',
          top: vp.isMobilePortrait ? 'var(--hud-gap-top, 12px)' : 'auto',
          left: vp.isMobilePortrait
            ? 'max(12px, var(--sal, 0px))'
            : 'max(2rem, var(--sal, 0px))',
          bottom: vp.isMobilePortrait
            ? 'auto'
            : vp.isMobileLandscape
              ? 'calc(var(--hud-gap-bottom, 12px) + 4.1rem)'
              : 'max(2rem, calc(var(--sab, 0px) + 1.5rem))',
          zIndex: 45,
          pointerEvents: 'none',
          padding: vp.isMobile ? '0.42rem 0.82rem' : '0.55rem 1.1rem',
          borderRadius: '10px',
          background: 'rgba(15, 18, 28, 0.42)',
          border: '1px solid rgba(255, 214, 170, 0.55)',
          color: '#fff3e2',
          fontFamily: 'Georgia, serif',
          fontSize: vp.isMobile ? '0.88rem' : '1.05rem',
          letterSpacing: '0.08em',
        }}
      >
        {t('風鈴 · Wind Chime Sanctuary', '風鈴 · Vườn Chuông Gió')}
      </div>
    )}
    <div
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      style={{
        ...HUD_GLASS_PILL_STYLE,
        position: 'fixed',
        bottom: 'var(--hud-gap-bottom, 18px)',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 50,
        maxWidth: 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 16px)',
        width: vp.isMobilePortrait ? 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 16px)' : 'auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: vp.isMobilePortrait ? 'wrap' : 'nowrap',
        gap: vp.isMobile ? '6px' : '5px',
        padding: vp.isMobilePortrait ? '8px' : '5px 8px',
        borderRadius: vp.isMobilePortrait ? '18px' : '999px',
      }}
    >
      {(
        [
          { id: 'none', label: t('Original', 'Gốc') },
          { id: 'warm', label: t('Warm Sunset', 'Hoàng hôn ấm') },
          { id: 'film', label: t('Japanese Film', 'Phim Nhật') },
        ] as const
      ).map((f) => (
        <button
          key={f.id}
          type="button"
          className="hud-ctrl-btn"
          onClick={() => onSelectFilter(f.id)}
          style={{
            minHeight: isTouchUi ? (vp.isMobileLandscape ? '36px' : '40px') : undefined,
            padding: isTouchUi ? '6px 11px' : '5px 10px',
            borderRadius: '999px',
            border:
              photoFilter === f.id
                ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                : '1px solid transparent',
            background:
              photoFilter === f.id ? HUD_COLORS.controlActive : 'transparent',
            color:
              photoFilter === f.id ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
            fontSize: '0.74rem',
            fontWeight: 500,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {f.label}
        </button>
      ))}
      <button
        type="button"
        className="hud-ctrl-btn"
        onClick={onToggleStamp}
        style={{
          minHeight: isTouchUi ? (vp.isMobileLandscape ? '36px' : '40px') : undefined,
          padding: isTouchUi ? '6px 11px' : '5px 10px',
          borderRadius: '999px',
          border: photoStamp
            ? `1px solid ${HUD_COLORS.controlActiveBorder}`
            : `1px solid ${HUD_COLORS.hairline}`,
          background: photoStamp ? HUD_COLORS.controlActive : 'transparent',
          color: photoStamp ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
          fontSize: '0.74rem',
          fontWeight: 500,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        {t('Stamp', 'Ấn triện')}
      </button>
      <button
        type="button"
        className="hud-ctrl-btn"
        onClick={onCapture}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          minHeight: isTouchUi ? (vp.isMobileLandscape ? '36px' : '40px') : undefined,
          padding: isTouchUi ? '6px 13px' : '5px 12px',
          borderRadius: '999px',
          border: `1px solid ${HUD_COLORS.controlActiveBorder}`,
          background: HUD_COLORS.controlActive,
          color: HUD_COLORS.textPrimary,
          fontSize: '0.74rem',
          fontWeight: 600,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <Camera size={14} />
        <span>{t('Save PNG', 'Lưu ảnh PNG')}</span>
      </button>
      <button
        type="button"
        className="hud-ctrl-btn hud-touch-btn"
        onClick={onExit}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: isTouchUi ? (vp.isMobileLandscape ? '36px' : '42px') : '28px',
          height: isTouchUi ? (vp.isMobileLandscape ? '36px' : '42px') : '28px',
          borderRadius: '999px',
          border: `1px solid ${HUD_COLORS.hairline}`,
          background: 'rgba(255, 255, 255, 0.05)',
          color: HUD_COLORS.textPrimary,
          cursor: 'pointer',
          flexShrink: 0,
        }}
        aria-label={t('Exit photo mode', 'Thoát chế độ chụp ảnh')}
        title={t('Exit', 'Thoát')}
      >
        <X size={isTouchUi ? 16 : 14} />
      </button>
    </div>
  </>
  );
};
