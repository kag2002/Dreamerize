import React from 'react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';

export interface ViewerToastsAndEmbedPillProps {
  vp: ViewportProfile;
  isCleanEmbedMode: boolean;
  activeSlug: string;
  spaceTitle: string;
  moatXpToast: string | null;
  roomErrorToast: string | null;
  windChimeToast: string | null;
  photoMode: boolean;
}

export const ViewerToastsAndEmbedPill: React.FC<ViewerToastsAndEmbedPillProps> = ({
  vp,
  isCleanEmbedMode,
  activeSlug,
  spaceTitle,
  moatXpToast,
  roomErrorToast,
  windChimeToast,
  photoMode,
}) => (
  <>
    {isCleanEmbedMode && (
      <a
        href={`/space/${encodeURIComponent(activeSlug)}`}
        target="_blank"
        rel="noreferrer"
        style={{
          position: 'fixed',
          right: '14px',
          bottom: '14px',
          zIndex: 40,
          padding: '6px 12px',
          borderRadius: '999px',
          background: 'rgba(2, 6, 23, 0.62)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(251, 191, 36, 0.3)',
          color: '#fde68a',
          fontSize: '0.74rem',
          fontWeight: 700,
          textDecoration: 'none',
          letterSpacing: '0.02em',
        }}
      >
        ✦ Dreamerize • {spaceTitle}
      </a>
    )}

    {moatXpToast && (
      <div
        style={{
          position: 'fixed',
          top: 'max(16px, var(--sat, 16px))',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 130,
          padding: '8px 16px',
          borderRadius: '999px',
          background: 'rgba(15, 23, 42, 0.92)',
          border: '1px solid rgba(251, 191, 36, 0.55)',
          color: '#fde68a',
          fontSize: '0.82rem',
          fontWeight: 700,
          boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
        }}
      >
        {moatXpToast}
      </div>
    )}

    {roomErrorToast && (
      <div
        style={{
          position: 'fixed',
          top: 'calc(var(--hud-gap-top, 12px) + 3.4rem)',
          right: 'max(12px, calc(var(--sar, 0px) + 12px))',
          maxWidth: 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 24px)',
          zIndex: 95,
          padding: '0.55rem 0.9rem',
          borderRadius: '10px',
          background: 'rgba(127, 29, 29, 0.92)',
          border: '1px solid rgba(248, 113, 113, 0.55)',
          color: '#fecaca',
          fontSize: '0.8rem',
          fontWeight: 600,
        }}
      >
        {roomErrorToast}
      </div>
    )}

    {windChimeToast && (
      <div
        style={{
          position: 'fixed',
          bottom: photoMode
            ? vp.isMobilePortrait
              ? 'calc(var(--hud-gap-bottom, 12px) + 7.2rem)'
              : 'calc(var(--hud-gap-bottom, 12px) + 4.4rem)'
            : 'calc(var(--hud-gap-bottom, 12px) + 4.8rem)',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 55,
          pointerEvents: 'none',
          maxWidth: 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 24px)',
          textAlign: 'center',
          padding: '0.5rem 1.05rem',
          borderRadius: '999px',
          background: 'rgba(24, 18, 30, 0.82)',
          border: '1px solid rgba(255, 206, 178, 0.48)',
          color: '#fff4e6',
          fontSize: '0.8rem',
          fontWeight: 600,
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        }}
      >
        {windChimeToast}
      </div>
    )}
  </>
);
