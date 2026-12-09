import React from 'react';
import { Camera, Flame, Moon, Sparkles, Sun, Sunset, Wind } from 'lucide-react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import type { WindChimeMood } from './spaceViewerHelpers';
import { PopoverHeader, PopoverShell } from './hudPrimitives';
import { HUD_COLORS } from './viewerHudTokens';

export interface WindChimePopoverProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  isVi: boolean;
  windChimeMood: WindChimeMood;
  onSelectMood: (mood: WindChimeMood) => void;
  onOpenWishModal: () => void;
  onReleasePondLantern: () => void;
  onEnterPhotoMode: () => void;
  onClose: () => void;
}

export const WindChimePopover: React.FC<WindChimePopoverProps> = ({
  vp,
  isTouchUi,
  isVi,
  windChimeMood,
  onSelectMood,
  onOpenWishModal,
  onReleasePondLantern,
  onEnterPhotoMode,
  onClose,
}) => {
  const actionBtnStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : undefined,
    padding: isTouchUi ? '9px 10px' : '7px 10px',
    borderRadius: '9px',
    border: `1px solid ${HUD_COLORS.hairline}`,
    background: HUD_COLORS.controlSubtle,
    color: HUD_COLORS.textPrimary,
    fontSize: '0.75rem',
    fontWeight: 500,
    cursor: 'pointer',
  };

  return (
    <PopoverShell testId="wind-chime-sanctuary-bar" vp={vp} width="286px">
      <PopoverHeader
        vp={vp}
        isTouchUi={isTouchUi}
        icon={<Wind size={15} color="#f472b6" />}
        title={isVi ? 'Vườn Chuông Gió' : 'Sanctuary'}
        closeAriaLabel="Đóng"
        onClose={onClose}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
        {(
          [
            { id: 'day', label: isVi ? 'Ngày' : 'Day', icon: <Sun size={13} /> },
            { id: 'sunset', label: isVi ? 'Hoàng hôn' : 'Sunset', icon: <Sunset size={13} /> },
            { id: 'night', label: isVi ? 'Đêm' : 'Night', icon: <Moon size={13} /> },
          ] as const
        ).map((m) => {
          const active = windChimeMood === m.id;
          return (
            <button
              key={m.id}
              type="button"
              className="hud-ctrl-btn"
              onClick={() => onSelectMood(m.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                minHeight: isTouchUi ? (vp.isMobileLandscape ? '36px' : '42px') : undefined,
                padding: isTouchUi ? '8px 6px' : '6px 8px',
                borderRadius: '9px',
                border: active
                  ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                  : `1px solid ${HUD_COLORS.hairline}`,
                background: active ? HUD_COLORS.controlActive : HUD_COLORS.controlSubtle,
                color: active ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                fontSize: '0.73rem',
                fontWeight: active ? 600 : 500,
                cursor: 'pointer',
              }}
            >
              {m.icon}
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
        <button type="button" className="hud-ctrl-btn" onClick={onOpenWishModal} style={actionBtnStyle}>
          <Sparkles size={14} color="#f472b6" />
          <span>{isVi ? 'Treo điều ước Tanzaku' : 'Hang Tanzaku Wish'}</span>
        </button>

        <button type="button" className="hud-ctrl-btn" onClick={onReleasePondLantern} style={actionBtnStyle}>
          <Flame size={14} color="#fbbf24" />
          <span>{isVi ? 'Thả hoa đăng hồ sen' : 'Release Pond Lantern'}</span>
        </button>

        <button type="button" className="hud-ctrl-btn" onClick={onEnterPhotoMode} style={actionBtnStyle}>
          <Camera size={14} color="#93c5fd" />
          <span>{isVi ? 'Chế độ chụp ảnh' : 'Photo Mode'}</span>
        </button>
      </div>
    </PopoverShell>
  );
};
