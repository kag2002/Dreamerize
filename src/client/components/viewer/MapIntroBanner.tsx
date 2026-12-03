import React, { useEffect, useState } from 'react';
import { SkipForward } from 'lucide-react';
import type { MapIntroSpec } from '../../scene/camera/MapIntroDirector';

export interface MapIntroBannerProps {
  spec: MapIntroSpec | null;
  visible: boolean;
  locale?: 'vi' | 'en';
  onSkip?: () => void;
}

const BANNER_ANIMATION_CSS = `
@keyframes dreamerizeIntroFadeIn {
  from {
    opacity: 0;
    transform: translate3d(-50%, -10px, 0) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translate3d(-50%, 0, 0) scale(1);
  }
}
`;

export const MapIntroBanner: React.FC<MapIntroBannerProps> = ({
  spec,
  visible,
  locale = 'vi',
  onSkip
}) => {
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
  const skipLabel = locale === 'en' ? 'Skip intro' : 'Bỏ qua';

  return (
    <>
      <style>{BANNER_ANIMATION_CSS}</style>
      <div
        data-testid="map-intro-banner"
        data-slug={spec.slug}
        data-visible={visible ? 'true' : 'false'}
        aria-live="polite"
        aria-hidden={!visible}
        style={{
          position: 'fixed',
          top: 'clamp(1.5rem, 11vh, 5.25rem)',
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
          gap: '0.65rem',
          maxWidth: 'min(92vw, 560px)'
        }}
      >
        <div
          style={{
            textAlign: 'center',
            padding: '1.05rem 2.15rem 1.15rem',
            borderRadius: '18px',
            background: 'rgba(12, 14, 18, 0.66)',
            backdropFilter: 'blur(20px) saturate(140%)',
            WebkitBackdropFilter: 'blur(20px) saturate(140%)',
            border: '1px solid rgba(255, 255, 255, 0.09)',
            boxShadow:
              'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
            color: '#f3f4f6'
          }}
        >
          {spec.epigraph && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                marginBottom: '0.38rem',
                fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
                fontSize: '0.68rem',
                fontWeight: 500,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: '#9ca3af'
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: '5px',
                  height: '5px',
                  borderRadius: '9999px',
                  backgroundColor: spec.accentColor,
                  boxShadow: `0 0 8px ${spec.accentColor}`
                }}
              />
              <span>{spec.epigraph}</span>
            </div>
          )}

          <h2
            style={{
              margin: 0,
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: 'clamp(1.38rem, 2.9vw, 2.18rem)',
              fontWeight: 600,
              lineHeight: 1.2,
              letterSpacing: '0.07em',
              color: '#f3f4f6',
              textShadow: '0 2px 18px rgba(0, 0, 0, 0.45)'
            }}
          >
            {title}
          </h2>

          <div
            aria-hidden="true"
            style={{
              width: '88px',
              height: '1px',
              margin: '0.55rem auto 0.52rem',
              background: `linear-gradient(90deg, transparent, ${spec.accentColor}, transparent)`
            }}
          />

          <p
            style={{
              margin: 0,
              fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
              fontSize: '0.78rem',
              fontWeight: 400,
              letterSpacing: '0.11em',
              textTransform: 'uppercase',
              color: '#9ca3af',
              lineHeight: 1.45
            }}
          >
            {subtitle}
          </p>
        </div>

        {onSkip && (
          <button
            type="button"
            data-testid="map-intro-skip-btn"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            style={{
              pointerEvents: visible ? 'auto' : 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.38rem 0.85rem',
              borderRadius: '9999px',
              background: 'rgba(12, 14, 18, 0.66)',
              backdropFilter: 'blur(20px) saturate(140%)',
              WebkitBackdropFilter: 'blur(20px) saturate(140%)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              boxShadow:
                'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 12px 36px rgba(0, 0, 0, 0.42)',
              color: '#f3f4f6',
              fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
              fontSize: '0.74rem',
              fontWeight: 500,
              letterSpacing: '0.04em',
              cursor: 'pointer'
            }}
          >
            <SkipForward size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>{skipLabel}</span>
          </button>
        )}
      </div>
    </>
  );
};

export default MapIntroBanner;
