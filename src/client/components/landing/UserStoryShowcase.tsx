import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Compass, Headphones, Palette, Users } from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';
import { RevealSection } from './RevealSection';

export interface StoryWorldLink {
  slug: string;
  label: string;
  accentColor: string;
}

export interface UserStoryShowcaseProps {
  isMobile: boolean;
  cultureWorlds: readonly StoryWorldLink[];
  onPreload: () => void;
  onEnterSlug: (slug: string) => void;
}

const CHILL_SLUGS = ['ghibli-valley', 'lantern-night', 'infinity-sea'] as const;

export const UserStoryShowcase: React.FC<UserStoryShowcaseProps> = ({
  isMobile,
  cultureWorlds,
  onPreload,
  onEnterSlug,
}) => {
  const { t } = useLocale();
  const [chillIdx, setChillIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setChillIdx((prev) => (prev + 1) % CHILL_SLUGS.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, []);

  const marqueeItems = cultureWorlds.length > 0 ? [...cultureWorlds, ...cultureWorlds] : [];

  return (
    <section
      id="stories"
      aria-label={t('User stories', 'Câu chuyện trải nghiệm')}
      style={{
        maxWidth: '1240px',
        margin: '0 auto',
        paddingTop: isMobile ? '1.5rem' : '2.5rem',
        paddingBottom: isMobile ? '2rem' : '3rem',
        paddingLeft: isMobile ? 'max(1rem, env(safe-area-inset-left, 0px))' : '2rem',
        paddingRight: isMobile ? 'max(1rem, env(safe-area-inset-right, 0px))' : '2rem',
      }}
    >
      {/* Row 1: Sightseeing & Unwind + Co-Study Together */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
          gap: isMobile ? '1.1rem' : '1.5rem',
          marginBottom: isMobile ? '1.1rem' : '1.5rem',
        }}
      >
        {/* STORY 1: Ngam Canh & Chill */}
        <RevealSection delayMs={0}>
          <button
            type="button"
            className="dm-story-card dm-focus-ring"
            onMouseEnter={onPreload}
            onClick={() => onEnterSlug(CHILL_SLUGS[chillIdx])}
            style={{
              position: 'relative',
              width: '100%',
              minHeight: isMobile ? '270px' : '340px',
              borderRadius: '22px',
              overflow: 'hidden',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              cursor: 'pointer',
              background: '#081020',
              padding: 0,
              textAlign: 'left',
              display: 'block',
            }}
          >
            {CHILL_SLUGS.map((slug, idx) => (
              <img
                key={slug}
                src={`/thumbnails/${slug}.jpg`}
                alt=""
                aria-hidden="true"
                className="dm-ken-burns"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  opacity: idx === chillIdx ? 1 : 0,
                  transition: 'opacity 1100ms ease',
                }}
              />
            ))}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(2,6,23,0.18) 0%, rgba(2,6,23,0.14) 42%, rgba(2,6,23,0.88) 100%)',
              }}
            />

            <div
              style={{
                position: 'absolute',
                top: '1.15rem',
                left: '1.15rem',
                right: '1.15rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                zIndex: 2,
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.42rem',
                  padding: '0.32rem 0.72rem',
                  borderRadius: '999px',
                  background: 'rgba(2, 6, 23, 0.62)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: '#fde68a',
                }}
              >
                <Compass size={13} />
                <span>{t('Sightseeing & Unwind', 'Ngắm cảnh & Chill')}</span>
              </span>

              <div
                aria-hidden="true"
                style={{
                  display: 'inline-flex',
                  alignItems: 'flex-end',
                  gap: '3px',
                  padding: '0.36rem 0.6rem',
                  borderRadius: '999px',
                  background: 'rgba(2, 6, 23, 0.58)',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                }}
              >
                <Headphones size={12} color="#e2e8f0" style={{ marginRight: '3px' }} />
                <span className="dm-eq-bar" style={{ animationDelay: '0ms' }} />
                <span className="dm-eq-bar" style={{ animationDelay: '180ms' }} />
                <span className="dm-eq-bar" style={{ animationDelay: '360ms' }} />
              </div>
            </div>

            <div
              style={{
                position: 'absolute',
                left: '1.35rem',
                right: '1.35rem',
                bottom: '1.35rem',
                zIndex: 2,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: '1rem',
              }}
            >
              <div>
                <h3 style={{ margin: '0 0 0.3rem', fontSize: isMobile ? '1.22rem' : '1.45rem', fontWeight: 700, color: '#f8fafc' }}>
                  {t('Glide & breathe', 'Lướt cảnh & thư thái')}
                </h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'rgba(226, 232, 240, 0.88)' }}>
                  {t(
                    'Soar over sunlit valleys, lantern waters, and ambient music.',
                    'Lướt nhẹ qua thung lũng gió, hồ hoa đăng và nhạc nền liền mạch.'
                  )}
                </p>
              </div>
              <span
                className="dm-story-arrow"
                aria-hidden="true"
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '999px',
                  background: 'rgba(255, 255, 255, 0.14)',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f8fafc',
                  flexShrink: 0,
                }}
              >
                <ArrowUpRight size={18} />
              </span>
            </div>
          </button>
        </RevealSection>

        {/* STORY 2: Hoc Cung Nhau (Clean dark calm backdrop + readable glowing spirit pills + friend tethers) */}
        <RevealSection delayMs={110}>
          <button
            type="button"
            className="dm-story-card dm-focus-ring"
            onMouseEnter={onPreload}
            onClick={() => onEnterSlug('starry-night')}
            style={{
              position: 'relative',
              width: '100%',
              minHeight: isMobile ? '270px' : '340px',
              borderRadius: '22px',
              overflow: 'hidden',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              cursor: 'pointer',
              background: '#081020',
              padding: 0,
              textAlign: 'left',
              display: 'block',
            }}
          >
            <img
              src="/thumbnails/starry-night.jpg"
              alt=""
              aria-hidden="true"
              className="dm-ken-burns-alt"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                filter: 'brightness(0.68)',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(2,6,23,0.34) 0%, rgba(2,6,23,0.28) 45%, rgba(2,6,23,0.92) 100%)',
              }}
            />

            {/* Luminous Friend Tethers + Labeled Spirit Companions (clearly readable!) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 440 210"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '74%',
                pointerEvents: 'none',
                zIndex: 1,
              }}
            >
              <defs>
                <linearGradient id="tetherGradV2" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
                  <stop offset="50%" stopColor="#fbbf24" stopOpacity="1" />
                  <stop offset="100%" stopColor="#34d399" stopOpacity="0.9" />
                </linearGradient>
              </defs>
              <path
                d="M96 122 Q178 72 232 106 T352 94"
                fill="none"
                stroke="url(#tetherGradV2)"
                strokeWidth="2.2"
                strokeDasharray="6 6"
                className="dm-tether-flow"
              />
            </svg>

            {/* Floating Labeled Spirit Companions */}
            {[
              { name: 'Minh · 25:00', left: '14%', top: '42%', color: '#38bdf8', delay: '0s' },
              { name: 'Lan · Focus', left: '44%', top: '32%', color: '#fbbf24', delay: '0.4s' },
              { name: 'An · Online', left: '70%', top: '28%', color: '#34d399', delay: '0.9s' },
            ].map((peer) => (
              <div
                key={peer.name}
                aria-hidden="true"
                className="dm-spirit-bob"
                style={{
                  position: 'absolute',
                  left: peer.left,
                  top: peer.top,
                  zIndex: 2,
                  animationDelay: peer.delay,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.38rem',
                  padding: '0.26rem 0.62rem',
                  borderRadius: '999px',
                  background: 'rgba(2, 6, 23, 0.78)',
                  backdropFilter: 'blur(10px)',
                  border: `1px solid ${peer.color}77`,
                  boxShadow: `0 6px 20px ${peer.color}33`,
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  color: '#f8fafc',
                  whiteSpace: 'nowrap',
                }}
              >
                <span
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '999px',
                    background: peer.color,
                    boxShadow: `0 0 8px ${peer.color}`,
                  }}
                />
                <span>{peer.name}</span>
              </div>
            ))}

            <div
              style={{
                position: 'absolute',
                top: '1.15rem',
                left: '1.15rem',
                right: '1.15rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                zIndex: 2,
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.42rem',
                  padding: '0.32rem 0.72rem',
                  borderRadius: '999px',
                  background: 'rgba(2, 6, 23, 0.66)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: '#bae6fd',
                }}
              >
                <Users size={13} />
                <span>{t('Co-Study Together', 'Học cùng nhau')}</span>
              </span>

              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.3rem 0.65rem',
                  borderRadius: '999px',
                  background: 'rgba(2, 6, 23, 0.68)',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#f8fafc',
                }}
              >
                <span
                  className="dm-pulse-dot"
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '999px',
                    background: '#34d399',
                  }}
                />
                <span>25:00 Focus</span>
              </span>
            </div>

            <div
              style={{
                position: 'absolute',
                left: '1.35rem',
                right: '1.35rem',
                bottom: '1.35rem',
                zIndex: 2,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: '1rem',
              }}
            >
              <div>
                <h3 style={{ margin: '0 0 0.3rem', fontSize: isMobile ? '1.22rem' : '1.45rem', fontWeight: 700, color: '#f8fafc' }}>
                  {t('Study side by side', 'Học chung không cô đơn')}
                </h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'rgba(226, 232, 240, 0.88)' }}>
                  {t(
                    'Join live Spirit Rooms, connect friend tethers, and stay in flow.',
                    'Vào phòng tinh linh, nối sợi dây bạn bè và giữ trọn nhịp tập trung.'
                  )}
                </p>
              </div>
              <span
                className="dm-story-arrow"
                aria-hidden="true"
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '999px',
                  background: 'rgba(255, 255, 255, 0.14)',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f8fafc',
                  flexShrink: 0,
                }}
              >
                <ArrowUpRight size={18} />
              </span>
            </div>
          </button>
        </RevealSection>
      </div>

      {/* STORY 3: Lan Toa Van Hoa & Nghe Thuat (Clean hierarchy + Smooth Living Art Filmstrip) */}
      <RevealSection delayMs={160}>
        <div
          style={{
            position: 'relative',
            borderRadius: '22px',
            overflow: 'hidden',
            border: '1px solid rgba(255, 255, 255, 0.11)',
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.86), rgba(8, 12, 24, 0.94))',
            padding: isMobile ? '1.35rem 0 1.45rem' : '1.75rem 0 1.9rem',
          }}
        >
          <div style={{ padding: isMobile ? '0 1.2rem 1.1rem' : '0 1.7rem 1.35rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.3rem 0.72rem',
                borderRadius: '999px',
                background: 'rgba(251, 191, 36, 0.14)',
                border: '1px solid rgba(251, 191, 36, 0.35)',
                color: '#fde68a',
                fontSize: '0.72rem',
                fontWeight: 600,
                marginBottom: '0.65rem',
              }}
            >
              <Palette size={13} />
              <span>{t('Culture & Living Art', 'Lan tỏa văn hóa & nghệ thuật')}</span>
            </span>
            <h3 style={{ margin: 0, fontSize: isMobile ? '1.15rem' : '1.35rem', fontWeight: 700, color: '#f8fafc' }}>
              {t(
                'Vietnamese heritage and timeless art, alive in 3D',
                'Di sản Việt Nam và nghệ thuật kinh điển, sống động trong 3D'
              )}
            </h3>
          </div>

          <div
            style={{
              position: 'relative',
              overflow: 'hidden',
              maskImage: 'linear-gradient(90deg, transparent 0%, black 6%, black 94%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, black 6%, black 94%, transparent 100%)',
            }}
          >
            <div className="dm-marquee-track" style={{ display: 'flex', gap: '0.9rem', width: 'max-content' }}>
              {marqueeItems.map((item, idx) => (
                <button
                  key={`${item.slug}-${idx}`}
                  type="button"
                  onMouseEnter={onPreload}
                  onClick={() => onEnterSlug(item.slug)}
                  className="dm-marquee-tile dm-focus-ring"
                  style={{
                    position: 'relative',
                    width: isMobile ? '210px' : '270px',
                    height: isMobile ? '124px' : '156px',
                    borderRadius: '16px',
                    overflow: 'hidden',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    padding: 0,
                    cursor: 'pointer',
                    background: '#0f172a',
                    flexShrink: 0,
                  }}
                >
                  <img
                    src={`/thumbnails/${item.slug}.jpg`}
                    alt={item.label}
                    loading="lazy"
                    style={{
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
                      background: 'linear-gradient(180deg, transparent 38%, rgba(2,6,23,0.86) 100%)',
                    }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      left: '0.75rem',
                      right: '0.75rem',
                      bottom: '0.65rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      color: '#f8fafc',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.label}
                    </span>
                    <ArrowUpRight size={14} color={item.accentColor} style={{ flexShrink: 0 }} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </RevealSection>
    </section>
  );
};
