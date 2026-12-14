import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import type { InspectedArtworkInfo } from '../../scene/ISpace';
import {
  getSliderProgressStyle,
  HUD_COLORS,
  HUD_GLASS_POPOVER_STYLE,
  HUD_HAIRLINE_HORIZONTAL,
  HUD_SAFE_AREAS,
} from './viewerHudTokens';

export interface ArtworkInspectorCardProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  isVi: boolean;
  artwork: InspectedArtworkInfo;
  onChangeScale: (scale: number) => void;
  onChangeGlobalScale: (scale: number) => void;
  onResetScales: () => void;
  onClose: () => void;
}

export const ArtworkInspectorCard: React.FC<ArtworkInspectorCardProps> = ({
  vp,
  isTouchUi,
  isVi,
  artwork,
  onChangeScale,
  onChangeGlobalScale,
  onResetScales,
  onClose,
}) => {
  const title = !isVi && artwork.titleEn ? artwork.titleEn : artwork.titleVi;
  const subtitle = !isVi && artwork.subtitleEn ? artwork.subtitleEn : artwork.subtitleVi;
  const category = !isVi && artwork.categoryEn ? artwork.categoryEn : artwork.categoryVi;
  const description = !isVi && artwork.descriptionEn ? artwork.descriptionEn : artwork.descriptionVi;

  const indivScale = artwork.scale ?? 1.0;
  const globalScale = artwork.globalScale ?? 1.0;

  return (
    <aside
      data-testid="artwork-inspector-card"
      role="dialog"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="hud-scroll"
      style={{
        ...HUD_GLASS_POPOVER_STYLE,
        position: 'fixed',
        left: vp.isMobilePortrait ? HUD_SAFE_AREAS.gapX : HUD_SAFE_AREAS.gapX,
        right: vp.isMobilePortrait ? HUD_SAFE_AREAS.gapX : undefined,
        bottom: vp.isMobilePortrait
          ? 'calc(var(--hud-gap-bottom) + 64px)'
          : 'calc(var(--hud-gap-bottom) + 64px)',
        width: vp.isMobilePortrait ? 'auto' : '336px',
        maxWidth: 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 24px)',
        maxHeight: 'calc(100dvh - var(--sat, 0px) - var(--sab, 0px) - 148px)',
        overflowY: 'auto',
        borderRadius: '16px',
        padding: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        zIndex: 44,
        pointerEvents: 'auto',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '10px',
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          {(category || subtitle) && (
            <div
              style={{
                fontSize: '0.66rem',
                fontWeight: 600,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                color: HUD_COLORS.textSecondary,
                marginBottom: '3px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {category || subtitle}
            </div>
          )}
          <h3
            style={{
              margin: 0,
              fontSize: '0.92rem',
              fontWeight: 600,
              lineHeight: 1.32,
              color: HUD_COLORS.textPrimary,
            }}
          >
            {title}
          </h3>
          {category && subtitle && (
            <div
              style={{
                marginTop: '2px',
                fontSize: '0.73rem',
                lineHeight: 1.38,
                color: HUD_COLORS.textSecondary,
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
        <button
          type="button"
          data-testid="artwork-inspector-close"
          onClick={onClose}
          aria-label={isVi ? 'Đóng thẻ tác phẩm' : 'Close artwork details'}
          className="hud-ctrl-btn"
          style={{
            width: isTouchUi ? '34px' : '26px',
            height: isTouchUi ? '34px' : '26px',
            borderRadius: '8px',
            border: `1px solid ${HUD_COLORS.hairline}`,
            background: HUD_COLORS.controlSubtle,
            color: HUD_COLORS.textSecondary,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <X size={14} />
        </button>
      </div>

      {artwork.imageSrc && (
        <div
          style={{
            background: 'rgba(6, 7, 10, 0.72)',
            border: `1px solid ${HUD_COLORS.hairline}`,
            borderRadius: '10px',
            padding: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <img
            src={artwork.imageSrc}
            alt={title}
            loading="lazy"
            style={{
              display: 'block',
              maxWidth: '100%',
              maxHeight: '164px',
              width: 'auto',
              height: 'auto',
              objectFit: 'contain',
              borderRadius: '6px',
            }}
          />
        </div>
      )}

      <p
        style={{
          margin: 0,
          fontSize: '0.77rem',
          lineHeight: 1.5,
          color: HUD_COLORS.textSecondary,
        }}
      >
        {description}
      </p>

      {artwork.canEditScale && (
        <>
          <div style={HUD_HAIRLINE_HORIZONTAL} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span
                style={{
                  fontSize: '0.67rem',
                  fontWeight: 600,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: HUD_COLORS.textMuted,
                }}
              >
                {isVi ? 'Chỉnh kích thước' : 'Scale Adjustment'}
              </span>
              <button
                type="button"
                data-testid="artwork-scale-reset"
                onClick={onResetScales}
                className="hud-ctrl-btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '2px 7px',
                  borderRadius: '6px',
                  border: `1px solid ${HUD_COLORS.hairline}`,
                  background: HUD_COLORS.controlSubtle,
                  color: HUD_COLORS.textSecondary,
                  fontSize: '0.68rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={11} />
                <span>{isVi ? 'Đặt lại' : 'Reset'}</span>
              </button>
            </div>

            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
                fontSize: '0.73rem',
                color: HUD_COLORS.textSecondary,
              }}
            >
              <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{isVi ? 'Tác phẩm này' : 'This work'}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums', color: HUD_COLORS.textPrimary }}>
                  {indivScale.toFixed(2)}×
                </span>
              </span>
              <input
                type="range"
                data-testid="artwork-scale-individual"
                className="hud-slim-slider"
                min={0.35}
                max={4.0}
                step={0.05}
                value={indivScale}
                onChange={(e) => onChangeScale(Number(e.target.value))}
                style={getSliderProgressStyle(indivScale, 0.35, 4.0)}
              />
            </label>

            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
                fontSize: '0.73rem',
                color: HUD_COLORS.textSecondary,
              }}
            >
              <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{isVi ? 'Toàn bộ tác phẩm' : 'All works'}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums', color: HUD_COLORS.textPrimary }}>
                  {globalScale.toFixed(2)}×
                </span>
              </span>
              <input
                type="range"
                data-testid="artwork-scale-global"
                className="hud-slim-slider"
                min={0.45}
                max={2.5}
                step={0.05}
                value={globalScale}
                onChange={(e) => onChangeGlobalScale(Number(e.target.value))}
                style={getSliderProgressStyle(globalScale, 0.45, 2.5)}
              />
            </label>
          </div>
        </>
      )}
    </aside>
  );
};
