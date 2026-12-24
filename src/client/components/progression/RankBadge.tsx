import React from 'react';
import { RANK_TIER_MAP, TITLE_MAP } from '../../../shared/progression/ranks';
import type { RankTierId, TitleId } from '../../../shared/progression/types';
import { useLocale } from '../../context/LocaleContext';

export interface RankBadgeProps {
  tier: RankTierId;
  titleId?: TitleId;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  showTitle?: boolean;
  style?: React.CSSProperties;
}

const SIZE_MAP = {
  sm: { icon: 22, padding: '2px 8px 2px 3px', fontSize: 12, gap: 6, titleFont: 10 },
  md: { icon: 32, padding: '4px 10px 4px 5px', fontSize: 13, gap: 8, titleFont: 11 },
  lg: { icon: 56, padding: '8px 14px 8px 10px', fontSize: 16, gap: 12, titleFont: 12 },
} as const;

export const RankBadge: React.FC<RankBadgeProps> = ({
  tier,
  titleId,
  size = 'md',
  showLabel = true,
  showTitle = false,
  style,
}) => {
  const { locale } = useLocale();
  const tierDef = RANK_TIER_MAP[tier];
  const dims = SIZE_MAP[size];
  const titleDef = titleId ? TITLE_MAP[titleId] : null;
  const label = locale === 'vi' ? tierDef.label.vi : tierDef.label.en;
  const titleLabel = titleDef ? (locale === 'vi' ? titleDef.label.vi : titleDef.label.en) : null;

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: dims.gap,
        padding: showLabel || (showTitle && titleLabel) ? dims.padding : 2,
        borderRadius: size === 'lg' ? 14 : 999,
        background: 'rgba(11, 18, 28, 0.82)',
        border: `1px solid ${tierDef.accentHex}55`,
        boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 0 12px ${tierDef.glowColor}`,
        color: '#f1f5f9',
        fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
        ...style,
      }}
      title={label}
    >
      <div
        style={{
          width: dims.icon,
          height: dims.icon,
          borderRadius: '50%',
          background: 'rgba(2, 6, 23, 0.72)',
          border: `1px solid ${tierDef.accentHex}80`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          overflow: 'hidden',
        }}
      >
        <img
          src={tierDef.iconPath}
          alt={label}
          width={dims.icon}
          height={dims.icon}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            imageRendering: 'pixelated',
            display: 'block',
          }}
        />
      </div>
      {(showLabel || (showTitle && titleLabel)) && (
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, lineHeight: 1.2 }}>
          {showLabel && (
            <span
              style={{
                fontSize: dims.fontSize,
                fontWeight: 600,
                color: tierDef.accentHex,
                letterSpacing: '0.01em',
                whiteSpace: 'nowrap',
              }}
            >
              {label}
            </span>
          )}
          {showTitle && titleLabel && (
            <span
              style={{
                fontSize: dims.titleFont,
                fontWeight: 500,
                color: '#cbd5e1',
                letterSpacing: '0.03em',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {titleLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
