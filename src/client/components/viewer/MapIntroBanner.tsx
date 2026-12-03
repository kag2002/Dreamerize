import React, { useEffect, useState } from 'react';
import { SkipForward } from 'lucide-react';
import type { MapIntroSpec } from '../../scene/camera/MapIntroDirector';
import { useViewportProfile } from '../../hooks/useViewportProfile';
import { useViewerHudStyles } from './viewerHudTokens';

export interface MapIntroBannerProps {
  spec: MapIntroSpec | null;
  visible: boolean;
  locale?: 'vi' | 'en';
  onSkip?: () => void;
}

export const MapIntroBanner: React.FC<MapIntroBannerProps> = ({
  spec,
  visible,
  locale = 'vi',
  onSkip
}) => {
  useViewerHudStyles();
  const vp = useViewportProfile();
  const [mounted, setMounted] = useState<boolean>(Boolean(spec && visible));

  useEffect(() => {
    if (spec && visible) {
      setMounted(true);
      return;
    }
    if (!visible && mounted) {
      const timer = window.setTimeout(() => setMounted(false), 480);
      return () => window.clearTimeout(timer);
    }
  }, [spec, visible, mounted]);

  if (!spec || (!visible && !mounted)) {
    return null;
  }

  const title = locale === 'en' ? spec.titleEn : spec.titleVi;
  const subtitle = locale === 'en' ? spec.subtitleEn : spec.subtitleVi;
  const isTouch = vp.isCoarsePointer || vp.isMobile;
  const skipLabel = isTouch
    ? locale === 'en'
      ? 'Tap to skip'
      : 'Chạm để bỏ qua'
    : locale === 'en'
      ? 'Skip intro'
      : 'Bỏ qua';

  const topOffset = vp.isMobileLandscape
    ? 'calc(var(--hud-gap-top, 12px) + 48px)'
    : vp.isMobilePortrait
      ? 'calc(var(--hud-gap-top, 12px) + 58px)'
      : 'max(calc(var(--sat, 0px) + 60px), clamp(1.5rem, 11vh, 5.25rem))';

  return (
    <div
      data-testid="map-intro-banner"
      data-slug={spec.slug}
      data-visible={visible ? 'true' : 'false'}
      aria-live="polite"
      aria-hidden={!visible}
      style={{
        position: 'fixed',
        top: topOffset,
        left: '50%',
        transform: visible
          ? 'translate3d(-50%, 0, 0) scale(1)'
          : 'translate3d(-50%, -8px, 0) scale(0.985)',
        opacity: visible ? 1 : 0,
        transition:
          'opacity 460ms cubic-bezier(0.22, 1, 0.36, 1), transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
        animation: visible ? 'dreamerizeIntroFadeIn 520ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
        zIndex: 35,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: vp.isMobileLandscape ? '0.45rem' : '0.65rem',
        maxWidth: 'min(calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 24px), 560px)',
      }}
    >
      <div
        style={{
          textAlign: 'center',
          padding: vp.isMobileLandscape
            ? '0.55rem 1.1rem 0.65rem'
            : vp.isMobilePortrait
              ? '0.8rem 1.15rem 0.88rem'
              : '1.05rem 2.15rem 1.15rem',
          borderRadius: vp.isMobile ? '15px' : '18px',
          background: 'rgba(12, 14, 18, 0.66)',
          backdropFilter: 'blur(20px) saturate(140%)',
          WebkitBackdropFilter: 'blur(20px) saturate(140%)',
          border: '1px solid rgba(255, 255, 255, 0.09)',
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
          color: '#f3f4f6',
          width: '100%',
        }}
      >
        {spec.epigraph && !vp.isMobileLandscape && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              marginBottom: vp.isMobilePortrait ? '0.28rem' : '0.38rem',
              fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
              fontSize: vp.isMobilePortrait ? '0.62rem' : '0.68rem',
              fontWeight: 500,
              letterSpacing: vp.isMobilePortrait ? '0.1em' : '0.18em',
              textTransform: 'uppercase',
              color: '#9ca3af',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '5px',
                height: '5px',
                borderRadius: '9999px',
                backgroundColor: spec.accentColor,
                boxShadow: `0 0 8px ${spec.accentColor}`,
                flexShrink: 0,
              }}
            />
            <span>{spec.epigraph}</span>
          </div>
        )}

        <h2
          style={{
            margin: 0,
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: vp.isMobileLandscape
              ? 'clamp(1.05rem, 2.8vw, 1.35rem)'
              : vp.isMobilePortrait
                ? 'clamp(1.18rem, 4.8vw, 1.55rem)'
                : 'clamp(1.38rem, 2.9vw, 2.18rem)',
            fontWeight: 600,
            lineHeight: 1.2,
            letterSpacing: vp.isMobile ? '0.03em' : '0.07em',
            color: '#f3f4f6',
            textShadow: '0 2px 18px rgba(0, 0, 0, 0.45)',
          }}
        >
          {title}
        </h2>

        <div
          aria-hidden="true"
          style={{
            width: vp.isMobile ? '64px' : '88px',
            height: '1px',
            margin: vp.isMobileLandscape ? '0.35rem auto 0.32rem' : '0.55rem auto 0.52rem',
            background: `linear-gradient(90deg, transparent, ${spec.accentColor}, transparent)`,
          }}
        />

        <p
          style={{
            margin: 0,
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            fontSize: vp.isMobile ? '0.68rem' : '0.78rem',
            fontWeight: 400,
            letterSpacing: vp.isMobile ? '0.05em' : '0.11em',
            textTransform: 'uppercase',
            color: '#9ca3af',
            lineHeight: 1.4,
          }}
        >
          {subtitle}
        </p>
      </div>

      {onSkip && (
        <button
          type="button"
          data-testid="map-intro-skip-btn"
          className="hud-ctrl-btn hud-touch-btn"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onTouchStart={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSkip();
          }}
          style={{
            pointerEvents: visible ? 'auto' : 'none',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            padding: isTouch ? '0.55rem 1.05rem' : '0.38rem 0.85rem',
            minHeight: isTouch ? (vp.isMobileLandscape ? '38px' : '44px') : undefined,
            borderRadius: '9999px',
            background: 'rgba(12, 14, 18, 0.66)',
            backdropFilter: 'blur(20px) saturate(140%)',
            WebkitBackdropFilter: 'blur(20px) saturate(140%)',
            border: '1px solid rgba(255, 255, 255, 0.09)',
            boxShadow:
              'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
            color: '#f3f4f6',
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            fontSize: isTouch ? '0.78rem' : '0.74rem',
            fontWeight: 500,
            letterSpacing: '0.04em',
            cursor: 'pointer',
          }}
        >
          <SkipForward size={14} strokeWidth={1.8} aria-hidden="true" />
          <span>{skipLabel}</span>
        </button>
      )}
    </div>
  );
};

export default MapIntroBanner;
