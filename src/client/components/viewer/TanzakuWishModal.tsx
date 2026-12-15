import React from 'react';
import { Sparkles } from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import { HUD_COLORS, HUD_FONT_FAMILY, HUD_GLASS_POPOVER_STYLE } from './viewerHudTokens';

export interface TanzakuWishModalProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  wishDraft: string;
  onWishDraftChange: (value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export const TanzakuWishModal: React.FC<TanzakuWishModalProps> = ({
  vp,
  isTouchUi,
  wishDraft,
  onWishDraftChange,
  onSubmit,
  onClose,
}) => {
  const { t } = useLocale();
  return (
  <div
    onClick={onClose}
    onPointerDown={(e) => e.stopPropagation()}
    onTouchStart={(e) => e.stopPropagation()}
    style={{
      position: 'fixed',
      inset: 0,
      zIndex: 60,
      display: 'flex',
      alignItems: vp.isMobileLandscape || vp.keyboardInsetPx > 60 ? 'flex-start' : 'center',
      justifyContent: 'center',
      overflowY: 'auto',
      paddingTop: 'max(0.85rem, env(safe-area-inset-top, 0px))',
      paddingRight: 'max(0.85rem, env(safe-area-inset-right, 0px))',
      paddingBottom: `max(0.85rem, calc(env(safe-area-inset-bottom, 0px) + ${vp.keyboardInsetPx}px))`,
      paddingLeft: 'max(0.85rem, env(safe-area-inset-left, 0px))',
      background: 'rgba(8, 10, 14, 0.6)',
      backdropFilter: 'blur(6px)',
      WebkitBackdropFilter: 'blur(6px)',
    }}
  >
    <div
      className="hud-scroll"
      onClick={(e) => e.stopPropagation()}
      style={{
        ...HUD_GLASS_POPOVER_STYLE,
        width: 'min(92vw, 410px)',
        maxHeight: 'calc(100dvh - 1.7rem)',
        overflowY: 'auto',
        padding: vp.isMobile ? '1.1rem 1.15rem' : '1.25rem 1.35rem',
        borderRadius: '18px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '1rem',
          fontWeight: 600,
        }}
      >
        <Sparkles size={17} color="#f472b6" />
        <span>{t('Write a Tanzaku Wish', 'Viết điều ước lên dải Tanzaku')}</span>
      </div>
      <p
        style={{
          margin: '0.45rem 0 0.85rem',
          fontSize: '0.78rem',
          color: HUD_COLORS.textSecondary,
          lineHeight: 1.5,
        }}
      >
        {t(
          'Your glowing washi strip will be hung on the ancient sakura branch and sway with the wind chimes.',
          'Dải giấy washi phát sáng sẽ được treo lên cành Anh Đào cổ thụ và đung đưa cùng tiếng chuông gió.'
        )}
      </p>
      <input
        type="text"
        className="hud-mobile-input"
        maxLength={48}
        value={wishDraft}
        onChange={(e) => onWishDraftChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSubmit();
        }}
        placeholder={t(
          'e.g. Peace, happiness, and warm sunlight...',
          'Ví dụ: Bình an, hạnh phúc và thật nhiều nắng ấm...'
        )}
        autoFocus={!vp.isCoarsePointer}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: isTouchUi ? '0.7rem 0.85rem' : '0.6rem 0.8rem',
          borderRadius: '10px',
          border: `1px solid ${HUD_COLORS.hairline}`,
          background: 'rgba(255, 255, 255, 0.06)',
          color: HUD_COLORS.textPrimary,
          fontSize: isTouchUi ? '16px' : '0.84rem',
          fontFamily: HUD_FONT_FAMILY,
          outline: 'none',
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.95rem' }}>
        <button
          type="button"
          className="hud-ctrl-btn"
          onClick={onClose}
          style={{
            minHeight: isTouchUi ? '44px' : undefined,
            padding: isTouchUi ? '0.55rem 1rem' : '0.42rem 0.85rem',
            borderRadius: '10px',
            border: `1px solid ${HUD_COLORS.hairline}`,
            background: 'transparent',
            color: HUD_COLORS.textSecondary,
            fontSize: '0.8rem',
            cursor: 'pointer',
          }}
        >
          {t('Close', 'Đóng')}
        </button>
        <button
          type="button"
          className="hud-ctrl-btn"
          onClick={onSubmit}
          style={{
            minHeight: isTouchUi ? '44px' : undefined,
            padding: isTouchUi ? '0.55rem 1.15rem' : '0.42rem 1rem',
            borderRadius: '10px',
            border: `1px solid ${HUD_COLORS.controlActiveBorder}`,
            background: HUD_COLORS.controlActive,
            color: HUD_COLORS.textPrimary,
            fontSize: '0.8rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {t('Hang Wish', 'Treo điều ước')}
        </button>
      </div>
    </div>
  </div>
  );
};
