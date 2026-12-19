import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';

export interface WheelWorldItem {
  slug: string;
  name: string;
  tabLabel: string;
  moodTag: string;
  accentColor: string;
  gradient: string;
}

export interface WorldWheelCarouselProps {
  items: readonly WheelWorldItem[];
  isMobile: boolean;
  onPreload: () => void;
  onActiveChange?: (item: WheelWorldItem) => void;
  onEnterSlug: (slug: string) => void;
}

/**
 * Interactive 3D Horizontal Wheel (Coverflow Arc) preview showcase.
 * Cards curve smoothly around a horizontal drum with depth, tilt, drag/swipe,
 * keyboard Left/Right navigation, and click-to-center interaction.
 */
export const WorldWheelCarousel: React.FC<WorldWheelCarouselProps> = ({
  items,
  isMobile,
  onPreload,
  onActiveChange,
  onEnterSlug,
}) => {
  const { t } = useLocale();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const dragStartXRef = useRef<number | null>(null);
  const count = items.length;

  const step = useCallback(
    (delta: number) => {
      if (count === 0) return;
      setActiveIndex((prev) => (prev + delta + count) % count);
    },
    [count]
  );

  // Gentle auto-rotation when user is not interacting
  useEffect(() => {
    if (paused || count <= 1) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5200);
    return () => window.clearInterval(id);
  }, [paused, count]);

  useEffect(() => {
    if (items[activeIndex]) {
      onActiveChange?.(items[activeIndex]);
    }
  }, [activeIndex, items, onActiveChange]);

  if (count === 0) return null;

  const activeItem = items[activeIndex];
  const cardWidth = isMobile ? 276 : 470;
  const cardHeight = isMobile ? 182 : 292;
  const xStep = isMobile ? 168 : 300;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('3D World Preview Wheel', 'Vòng xoay xem trước thế giới 3D')}
      onMouseEnter={() => {
        setPaused(true);
        onPreload();
      }}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          step(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          step(1);
        }
      }}
      style={{
        maxWidth: '1240px',
        margin: '0 auto',
        paddingTop: isMobile ? '2rem' : '3.5rem',
        paddingBottom: isMobile ? '1.5rem' : '2.5rem',
        paddingLeft: isMobile ? 'max(1rem, env(safe-area-inset-left, 0px))' : '2rem',
        paddingRight: isMobile ? 'max(1rem, env(safe-area-inset-right, 0px))' : '2rem',
        outline: 'none',
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: isMobile ? '1rem' : '1.4rem',
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: 'clamp(1.25rem, 2.8vw, 1.75rem)',
              fontWeight: 700,
              letterSpacing: '-0.025em',
              color: '#f8fafc',
            }}
          >
            {t('Preview the Worlds', 'Lướt xem các thế giới')}
          </h2>
        </div>

        {/* Wheel Prev / Counter / Next Controls */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
          <span
            aria-live="polite"
            style={{
              fontSize: '0.78rem',
              color: '#94a3b8',
              fontVariantNumeric: 'tabular-nums',
              marginRight: '0.25rem',
            }}
          >
            {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </span>
          <button
            type="button"
            className="dm-focus-ring"
            aria-label={t('Previous world', 'Thế giới trước')}
            onClick={() => step(-1)}
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              background: 'rgba(15, 23, 42, 0.72)',
              color: '#f8fafc',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="dm-focus-ring"
            aria-label={t('Next world', 'Thế giới tiếp theo')}
            onClick={() => step(1)}
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              background: 'rgba(15, 23, 42, 0.72)',
              color: '#f8fafc',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* 3D Curved Wheel Stage */}
      <div
        onPointerDown={(e) => {
          dragStartXRef.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (dragStartXRef.current === null) return;
          const dx = e.clientX - dragStartXRef.current;
          dragStartXRef.current = null;
          if (Math.abs(dx) > 40) {
            step(dx < 0 ? 1 : -1);
          }
        }}
        onPointerCancel={() => {
          dragStartXRef.current = null;
        }}
        style={{
          position: 'relative',
          height: `${cardHeight + (isMobile ? 48 : 74)}px`,
          perspective: '1250px',
          overflow: 'hidden',
          touchAction: 'pan-y',
          userSelect: 'none',
          maskImage:
            'linear-gradient(90deg, transparent 0%, black 7%, black 93%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(90deg, transparent 0%, black 7%, black 93%, transparent 100%)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transformStyle: 'preserve-3d',
          }}
        >
          {items.map((item, idx) => {
            // Circular shortest offset (-floor(n/2) .. +floor(n/2))
            let offset = idx - activeIndex;
            if (offset > count / 2) offset -= count;
            if (offset < -count / 2) offset += count;

            const absOff = Math.abs(offset);
            if (absOff > 3) return null;

            const isCenter = offset === 0;
            // Curved horizontal wheel math: cards arc backward and drop gently along a drum
            const tx = offset * xStep;
            const ty = absOff * absOff * (isMobile ? 8 : 13);
            const tz = -absOff * (isMobile ? 95 : 150);
            const rotY = -offset * (isMobile ? 22 : 24);
            const rotZ = offset * 2.2;
            const scale = isCenter ? 1 : Math.max(0.68, 1 - absOff * 0.13);
            const opacity = isCenter ? 1 : absOff === 1 ? 0.72 : absOff === 2 ? 0.38 : 0.12;
            const zIndex = 10 - absOff;

            return (
              <button
                key={item.slug}
                type="button"
                className="dm-wheel-card dm-focus-ring"
                aria-label={
                  isCenter
                    ? t(`Enter ${item.name}`, `Vào ${item.name}`)
                    : t(`Preview ${item.name}`, `Xem trước ${item.name}`)
                }
                aria-current={isCenter ? 'true' : undefined}
                onClick={() => {
                  if (isCenter) {
                    onEnterSlug(item.slug);
                  } else {
                    setActiveIndex(idx);
                  }
                }}
                style={{
                  position: 'absolute',
                  width: `${cardWidth}px`,
                  height: `${cardHeight}px`,
                  padding: 0,
                  borderRadius: isMobile ? '18px' : '22px',
                  overflow: 'hidden',
                  cursor: 'pointer',
                  background: item.gradient,
                  border: isCenter
                    ? `1.5px solid ${item.accentColor}99`
                    : '1px solid rgba(255, 255, 255, 0.14)',
                  boxShadow: isCenter
                    ? `0 28px 70px rgba(0, 0, 0, 0.65), 0 0 36px ${item.accentColor}26`
                    : '0 16px 40px rgba(0, 0, 0, 0.45)',
                  transform: `translate3d(${tx}px, ${ty}px, ${tz}px) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${scale})`,
                  opacity,
                  zIndex,
                  textAlign: 'left',
                }}
              >
                <img
                  src={`/thumbnails/${item.slug}.jpg`}
                  alt={item.name}
                  loading="lazy"
                  draggable={false}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(180deg, rgba(2,6,23,0.08) 0%, rgba(2,6,23,0.05) 45%, rgba(2,6,23,0.88) 100%)',
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    top: '0.85rem',
                    left: '0.85rem',
                    padding: '0.26rem 0.65rem',
                    borderRadius: '999px',
                    background: 'rgba(2, 6, 23, 0.62)',
                    backdropFilter: 'blur(10px)',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    fontSize: '0.7rem',
                    fontWeight: 500,
                    color: '#f1f5f9',
                  }}
                >
                  {item.moodTag}
                </span>

                <div
                  style={{
                    position: 'absolute',
                    left: '1.1rem',
                    right: '1.1rem',
                    bottom: '1rem',
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <span
                    style={{
                      fontSize: isMobile ? '1rem' : '1.25rem',
                      fontWeight: 700,
                      letterSpacing: '-0.02em',
                      color: '#ffffff',
                      textShadow: '0 2px 14px rgba(0,0,0,0.6)',
                    }}
                  >
                    {item.name}
                  </span>
                  {isCenter && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        padding: '0.38rem 0.78rem',
                        borderRadius: '999px',
                        background: item.accentColor,
                        color: '#020617',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      <span>{t('Enter', 'Vào ngay')}</span>
                      <ArrowUpRight size={14} strokeWidth={2.5} />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtle Interactive Wheel Dots */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.38rem',
          marginTop: '0.25rem',
        }}
      >
        {items.map((item, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={item.slug}
              type="button"
              className="dm-focus-ring"
              aria-label={item.tabLabel}
              onClick={() => setActiveIndex(idx)}
              style={{
                width: active ? '22px' : '7px',
                height: '7px',
                padding: 0,
                borderRadius: '999px',
                border: 'none',
                background: active ? activeItem.accentColor : 'rgba(148, 163, 184, 0.35)',
                cursor: 'pointer',
                transition: 'width 240ms ease, background-color 240ms ease',
              }}
            />
          );
        })}
      </div>
    </section>
  );
};
