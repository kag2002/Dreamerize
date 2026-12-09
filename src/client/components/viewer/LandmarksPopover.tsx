import React from 'react';
import { ArrowRight, MapPin, X } from 'lucide-react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import type { IPointOfInterest } from '../../scene/ISpace';
import { HUD_COLORS, HUD_GLASS_POPOVER_STYLE } from './viewerHudTokens';

export interface PoiSection {
  region: string | null;
  items: Array<{ poi: IPointOfInterest; index: number }>;
}

export interface LandmarksPopoverProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  isVi: boolean;
  accentColor: string;
  activePoisCount: number;
  poiSections: PoiSection[];
  selectedPoiIndex: number | null;
  onSelectLandmark: (poi: IPointOfInterest, index: number) => void;
  onClose: () => void;
}

export const LandmarksPopover: React.FC<LandmarksPopoverProps> = ({
  vp,
  isTouchUi,
  isVi,
  accentColor,
  activePoisCount,
  poiSections,
  selectedPoiIndex,
  onSelectLandmark,
  onClose,
}) => (
  <div
    data-testid="landmark-library-popover"
    className="hud-scroll hud-mobile-sheet"
    onWheel={(e) => e.stopPropagation()}
    style={{
      ...HUD_GLASS_POPOVER_STYLE,
      position: 'absolute',
      bottom: 'calc(100% + 12px)',
      left: '50%',
      transform: 'translateX(-50%)',
      width: '340px',
      maxWidth: 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 24px)',
      maxHeight: vp.isMobileLandscape
        ? 'calc(100dvh - var(--sat, 0px) - var(--sab, 0px) - 82px)'
        : '60dvh',
      overflowY: 'auto',
      borderRadius: '16px',
      padding: '12px',
      fontSize: '0.8rem',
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
          margin: '0 auto 8px',
        }}
      />
    )}
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '10px',
        paddingBottom: '8px',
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
          fontSize: '0.84rem',
        }}
      >
        <MapPin size={15} color={accentColor} />
        <span>
          {isVi ? 'Danh thắng & Địa danh' : 'Landmarks'} ({activePoisCount})
        </span>
      </div>
      <button
        type="button"
        className="hud-ctrl-btn hud-touch-btn"
        aria-label="Đóng danh sách địa danh"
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

    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {poiSections.map((section) => (
        <div key={section.region ?? 'all-pois'}>
          {section.region && (
            <div
              style={{
                fontSize: '0.67rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                color: HUD_COLORS.textMuted,
                marginBottom: '5px',
              }}
            >
              {section.region} ({section.items.length})
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {section.items.map(({ poi, index }) => {
              const isSelected = selectedPoiIndex === index;
              return (
                <button
                  key={`${index}-${poi.name}`}
                  type="button"
                  data-testid={`landmark-poi-${index}`}
                  className="hud-ctrl-btn"
                  onClick={() => onSelectLandmark(poi, index)}
                  style={{
                    textAlign: 'left',
                    width: '100%',
                    minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : undefined,
                    padding: isTouchUi ? '9px 10px' : '7px 10px',
                    borderRadius: '10px',
                    border: isSelected
                      ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                      : '1px solid transparent',
                    background: isSelected
                      ? HUD_COLORS.controlActive
                      : HUD_COLORS.controlSubtle,
                    color: HUD_COLORS.textPrimary,
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      fontWeight: isSelected ? 600 : 500,
                      fontSize: '0.79rem',
                      color: isSelected
                        ? HUD_COLORS.textPrimary
                        : HUD_COLORS.textSecondary,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      {isSelected && (
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '999px',
                            background: accentColor,
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span>
                        {index + 1}. {poi.name}
                      </span>
                    </span>
                    <ArrowRight
                      size={13}
                      color={HUD_COLORS.textMuted}
                      style={{ flexShrink: 0 }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  </div>
);
