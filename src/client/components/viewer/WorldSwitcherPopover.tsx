import React from 'react';
import { Check, X } from 'lucide-react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import type { SpaceLoadProgress } from '../../scene/SpaceEngine';
import { HUD_COLORS, HUD_GLASS_POPOVER_STYLE } from './viewerHudTokens';

export interface WorldSwitcherTab {
  slug: string;
  testId: string;
  title: string;
  subtitle: string;
  color: string;
}

export interface WorldSwitcherPopoverProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  isVi: boolean;
  activeSlug: string;
  spaceTabs: WorldSwitcherTab[];
  mapLoadProgress: SpaceLoadProgress | null;
  onSelectWorld: (slug: string) => void;
  onClose: () => void;
}

export const WorldSwitcherPopover: React.FC<WorldSwitcherPopoverProps> = ({
  vp,
  isTouchUi,
  isVi,
  activeSlug,
  spaceTabs,
  mapLoadProgress,
  onSelectWorld,
  onClose,
}) => (
  <div
    data-testid="world-switcher-popover"
    className="hud-scroll hud-mobile-sheet"
    onWheel={(e) => e.stopPropagation()}
    style={{
      ...HUD_GLASS_POPOVER_STYLE,
      position: 'absolute',
      top: 'calc(100% + 8px)',
      left: 0,
      width: '332px',
      maxWidth: 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 2rem)',
      maxHeight: vp.isMobileLandscape
        ? 'calc(100dvh - var(--sat, 0px) - var(--sab, 0px) - 82px)'
        : '68dvh',
      overflowY: 'auto',
      borderRadius: '14px',
      padding: vp.isMobilePortrait ? '10px' : '8px',
      zIndex: 45,
      display: 'flex',
      flexDirection: 'column',
      gap: '4px',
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
          margin: '0 auto 4px',
          flexShrink: 0,
        }}
      />
    )}
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '4px 8px 6px',
        borderBottom: `1px solid ${HUD_COLORS.hairline}`,
        marginBottom: '2px',
      }}
    >
      <span
        style={{
          fontSize: '0.68rem',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: HUD_COLORS.textMuted,
        }}
      >
        {isVi ? 'Chuyển không gian 3D' : 'Switch 3D World'}
      </span>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '0.68rem', color: HUD_COLORS.textMuted }}>
          {spaceTabs.length} {isVi ? 'thế giới' : 'worlds'}
        </span>
        {vp.isMobilePortrait && (
          <button
            type="button"
            className="hud-ctrl-btn hud-touch-btn"
            aria-label={isVi ? 'Đóng' : 'Close'}
            onClick={onClose}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              border: `1px solid ${HUD_COLORS.hairline}`,
              background: HUD_COLORS.controlSubtle,
              color: HUD_COLORS.textSecondary,
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>
    </div>

    {spaceTabs.map((tab) => {
      const isActive = activeSlug === tab.slug;
      const isPendingTarget = Boolean(
        mapLoadProgress?.active &&
          mapLoadProgress.phase !== 'ready' &&
          mapLoadProgress.slug === tab.slug
      );
      return (
        <button
          key={tab.slug}
          type="button"
          data-testid={tab.testId}
          className="hud-ctrl-btn"
          onClick={() => {
            onSelectWorld(tab.slug);
            onClose();
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            width: '100%',
            minHeight: isTouchUi ? '44px' : undefined,
            textAlign: 'left',
            padding: isTouchUi ? '10px 10px' : '8px 10px',
            borderRadius: '10px',
            border:
              isActive || isPendingTarget
                ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                : '1px solid transparent',
            background:
              isActive || isPendingTarget ? HUD_COLORS.controlActive : 'transparent',
            color: isActive ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
            cursor: 'pointer',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              minWidth: 0,
            }}
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '999px',
                background: tab.color,
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.8rem',
                  fontWeight: isActive ? 600 : 500,
                  color: HUD_COLORS.textPrimary,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {tab.title}
              </div>
              <div
                style={{
                  fontSize: '0.69rem',
                  color: HUD_COLORS.textMuted,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  marginTop: '1px',
                }}
              >
                {tab.subtitle}
              </div>
            </div>
          </div>

          {isPendingTarget ? (
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 600,
                color: HUD_COLORS.textPrimary,
                fontVariantNumeric: 'tabular-nums',
                flexShrink: 0,
              }}
            >
              {Math.round(mapLoadProgress?.percent ?? 0)}%
            </span>
          ) : isActive ? (
            <Check size={14} color={HUD_COLORS.textPrimary} style={{ flexShrink: 0 }} />
          ) : null}
        </button>
      );
    })}
  </div>
);
