import React, { useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { SpaceCardItem } from './landingData';

export interface WorldPortalCardProps {
  space: SpaceCardItem;
  displayName: string;
  moodTag: string;
  isMobile: boolean;
  onPreload: () => void;
  onHoverAccent: (accent: string) => void;
  onEnter: () => void;
}

/**
 * Uniform visual-first world card: full-bleed real 3D preview, subtle glass arrow
 * that illuminates with the world's accent color on hover/focus, and zero text clutter.
 */
export const WorldPortalCard: React.FC<WorldPortalCardProps> = ({
  space,
  displayName,
  moodTag,
  isMobile,
  onPreload,
  onHoverAccent,
  onEnter,
}) => {
  const cardRef = useRef<HTMLAnchorElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType === 'touch' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    cardRef.current.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <a
      ref={cardRef}
      href={`/space/${space.slug}`}
      data-testid={`space-card-${space.slug}`}
      className="dm-portal-card dm-focus-ring"
      onPointerMove={handlePointerMove}
      onMouseEnter={() => {
        onPreload();
        onHoverAccent(space.accentColor);
      }}
      onFocus={onPreload}
      onClick={(e) => {
        e.preventDefault();
        onEnter();
      }}
      style={
        {
          '--card-accent': space.accentColor,
          position: 'relative',
          display: 'block',
          aspectRatio: '16 / 10',
          borderRadius: isMobile ? '16px' : '20px',
          overflow: 'hidden',
          border: '1px solid rgba(255, 255, 255, 0.11)',
          background: space.gradient,
          textDecoration: 'none',
          color: '#f8fafc',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.42)',
        } as React.CSSProperties
      }
    >
      {!imgFailed && (
        <img
          src={`/thumbnails/${space.slug}.jpg`}
          alt={displayName}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="dm-portal-img"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      )}

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(2,6,23,0.08) 0%, rgba(2,6,23,0.04) 44%, rgba(2,6,23,0.88) 100%)',
          pointerEvents: 'none',
        }}
      />

      <span
        style={{
          position: 'absolute',
          top: '0.8rem',
          left: '0.8rem',
          zIndex: 2,
          padding: '0.26rem 0.64rem',
          borderRadius: '999px',
          background: 'rgba(2, 6, 23, 0.62)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          fontSize: '0.7rem',
          fontWeight: 500,
          color: '#f1f5f9',
        }}
      >
        {moodTag}
      </span>

      <div
        style={{
          position: 'absolute',
          left: '1rem',
          right: '1rem',
          bottom: '0.9rem',
          zIndex: 2,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: isMobile ? '1.02rem' : '1.1rem',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            lineHeight: 1.22,
            color: '#f8fafc',
            textShadow: '0 2px 12px rgba(0, 0, 0, 0.6)',
          }}
        >
          {displayName}
        </h3>
        <span
          className="dm-portal-cta-badge"
          aria-hidden="true"
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '10px',
            background: 'rgba(255, 255, 255, 0.12)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            color: '#f8fafc',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <ArrowUpRight size={16} strokeWidth={2.2} />
        </span>
      </div>
    </a>
  );
};
