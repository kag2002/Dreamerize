import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Globe,
  LayoutDashboard,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLocale } from '../../context/LocaleContext';
import { CommunityRulesModal } from '../rules/CommunityRulesModal';
import {
  COMMUNITY_RULES_VERSION,
  hasAcceptedCommunityRules,
} from '../../../shared/data/communityRules';
import type { SpaceConfig, SpaceEntity } from '../../../shared/types/space';
import {
  detectGraphicsCapabilities,
  type GraphicsCapabilities,
} from '../../scene/capabilities/WebGPUCapability';
import { getBuiltInSpaceMeta, getLocalizedSpaceMeta } from '../../scene/framework/SpaceCatalogMeta';
import { telemetryClient } from '../../services/telemetryClient';
import { unlockGlobalAudio } from '../../scene/audio/audioUnlock';
import { useViewportProfile } from '../../hooks/useViewportProfile';
import { useViewerHudStyles } from '../viewer/viewerHudTokens';
import {
  getWorldCategory,
  getWorldMoodTag,
  WORLD_CATEGORIES,
  type SpaceCardItem,
  type WorldCategoryId,
} from './landingData';
import { MoonGateHero } from './MoonGateHero';
import { RevealSection } from './RevealSection';
import { UserStoryShowcase } from './UserStoryShowcase';
import { WorldPortalCard } from './WorldPortalCard';
import { WorldWheelCarousel } from './WorldWheelCarousel';

const AuthModal = React.lazy(() =>
  import('../auth/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const AccountSettingsModal = React.lazy(() =>
  import('../auth/AccountSettingsModal').then((m) => ({ default: m.AccountSettingsModal }))
);
const Import3DAssetForm = React.lazy(() =>
  import('../admin/CreatorControlPanel').then((m) => ({ default: m.Import3DAssetForm }))
);
const GraphicsBackendBadge = React.lazy(() =>
  import('../admin/CreatorControlPanel').then((m) => ({ default: m.GraphicsBackendBadge }))
);

const DEFAULT_SPACES: SpaceCardItem[] = getBuiltInSpaceMeta().map((entry) => ({
  id: entry.id,
  slug: entry.slug,
  name: entry.name,
  subtitle: entry.gallerySubtitle,
  description: entry.description,
  accentColor: entry.accentColor,
  gradient: entry.gradient,
  tags: [...entry.tags],
}));

function buildCustomCardFromEntity(space: SpaceEntity): SpaceCardItem {
  const cfg: Partial<SpaceConfig> =
    typeof space.config === 'string'
      ? (() => {
          try {
            return JSON.parse(space.config) as SpaceConfig;
          } catch {
            return {};
          }
        })()
      : space.config || {};
  const fmt = cfg.assetFormat;
  const isGlb = fmt === 'glb';
  const isSplat = fmt === 'splat' || fmt === 'ply';

  return {
    id: space.id,
    slug: space.slug,
    name: space.name,
    subtitle: isGlb ? 'Custom GLB' : isSplat ? `3DGS .${fmt}` : 'Custom 3D',
    description: space.description || '',
    accentColor: isGlb ? '#fbbf24' : '#60a5fa',
    gradient: isGlb
      ? 'linear-gradient(135deg, #1e293b 0%, #0f766e 55%, #f59e0b 130%)'
      : 'linear-gradient(135deg, #0f172a 0%, #3730a3 55%, #38bdf8 130%)',
    tags: isGlb ? ['Custom 3D'] : isSplat ? ['3D Scan'] : ['Custom Space'],
    entity: { ...space, config: cfg as SpaceConfig },
  };
}

const LANDING_CSS = `
  .dm-landing-root {
    --font-display: "Cormorant Garamond", Georgia, "Times New Roman", serif;
    --font-sans: "Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-family: var(--font-sans);
    scroll-behavior: smooth;
  }
  .dm-focus-ring:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 2px;
  }
  .dm-reveal {
    opacity: 0;
    transform: translate3d(0, 26px, 0) scale(0.985);
    transition: opacity 620ms cubic-bezier(0.22, 1, 0.36, 1), transform 680ms cubic-bezier(0.22, 1, 0.36, 1);
    will-change: opacity, transform;
  }
  .dm-reveal-visible {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
  .dm-wheel-card {
    transition: transform 560ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease, border-color 300ms ease, box-shadow 360ms ease;
    will-change: transform, opacity;
  }
  @keyframes dmKenBurns {
    0% { transform: scale(1.0) translate3d(0, 0, 0); }
    100% { transform: scale(1.08) translate3d(-1.2%, -0.8%, 0); }
  }
  @keyframes dmKenBurnsAlt {
    0% { transform: scale(1.07) translate3d(-0.8%, 0, 0); }
    100% { transform: scale(1.0) translate3d(0.8%, -0.8%, 0); }
  }
  @keyframes dmMarquee {
    0% { transform: translateX(0); }
    100% { transform: translateX(-50%); }
  }
  @keyframes dmEqBounce {
    0%, 100% { height: 4px; }
    50% { height: 13px; }
  }
  @keyframes dmTetherFlow {
    0% { stroke-dashoffset: 24; }
    100% { stroke-dashoffset: 0; }
  }
  @keyframes dmSpiritBob {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-5px); }
  }
  @keyframes dmPulseDot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.45; transform: scale(0.82); }
  }
  @keyframes dmProgressFill {
    0% { transform: scaleX(0); }
    100% { transform: scaleX(1); }
  }
  @keyframes dmMoonSpin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  .dm-moongate-rings {
    animation: dmMoonSpin 90s linear infinite;
  }
  .dm-moongate-btn {
    transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .dm-moongate-btn:hover {
    filter: brightness(1.04);
  }
  .dm-moongate-hint {
    opacity: 0;
    transition: opacity 220ms ease, transform 220ms ease;
  }
  .dm-moongate-btn:hover .dm-moongate-hint,
  .dm-moongate-btn:focus-visible .dm-moongate-hint {
    opacity: 1;
  }
  .dm-ken-burns {
    animation: dmKenBurns 14s ease-in-out infinite alternate;
  }
  .dm-ken-burns-alt {
    animation: dmKenBurnsAlt 16s ease-in-out infinite alternate;
  }
  .dm-marquee-track {
    animation: dmMarquee 36s linear infinite;
  }
  .dm-marquee-track:hover {
    animation-play-state: paused;
  }
  .dm-marquee-tile {
    transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), border-color 220ms ease;
  }
  .dm-marquee-tile:hover {
    transform: translateY(-3px) scale(1.02);
    border-color: rgba(255, 255, 255, 0.38) !important;
  }
  .dm-eq-bar {
    width: 2.5px;
    height: 8px;
    border-radius: 99px;
    background: #fbbf24;
    display: inline-block;
    animation: dmEqBounce 1.1s ease-in-out infinite;
  }
  .dm-tether-flow {
    animation: dmTetherFlow 1.8s linear infinite;
  }
  .dm-spirit-bob {
    animation: dmSpiritBob 3.2s ease-in-out infinite;
  }
  .dm-pulse-dot {
    animation: dmPulseDot 2s ease-in-out infinite;
  }
  .dm-story-card {
    transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1), border-color 240ms ease, box-shadow 260ms ease;
  }
  .dm-story-card:hover {
    transform: translateY(-4px);
    border-color: rgba(255, 255, 255, 0.28) !important;
    box-shadow: 0 26px 60px rgba(0, 0, 0, 0.55);
  }
  .dm-story-card:hover .dm-story-arrow {
    transform: translate(2px, -2px);
  }
  .dm-story-arrow {
    transition: transform 200ms ease;
  }
  .dm-portal-card {
    transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1), border-color 240ms ease, box-shadow 260ms ease;
  }
  .dm-portal-card::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    transition: opacity 260ms ease;
    background: radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(255, 255, 255, 0.14), transparent 60%);
    z-index: 2;
  }
  .dm-portal-img {
    transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .dm-portal-card:hover {
    transform: translateY(-4px);
    border-color: rgba(255, 255, 255, 0.32) !important;
    box-shadow: 0 28px 66px rgba(0, 0, 0, 0.58) !important;
  }
  .dm-portal-card:hover::before {
    opacity: 1;
  }
  .dm-portal-card:hover .dm-portal-img {
    transform: scale(1.06);
  }
  .dm-portal-cta-badge {
    transition: transform 200ms ease, background-color 200ms ease, color 200ms ease, border-color 200ms ease;
  }
  .dm-portal-card:hover .dm-portal-cta-badge,
  .dm-portal-card:focus-visible .dm-portal-cta-badge {
    transform: translate(1px, -1px) scale(1.06);
    background: var(--card-accent) !important;
    border-color: var(--card-accent) !important;
    color: #020617 !important;
  }
  .dm-hero-thumb {
    transition: transform 200ms ease, border-color 200ms ease, opacity 200ms ease;
  }
  .dm-hero-thumb:hover {
    transform: translateY(-2px);
    opacity: 1 !important;
  }
  .dm-nav-link {
    color: #cbd5e1;
    text-decoration: none;
    font-size: 0.84rem;
    font-weight: 500;
    transition: color 160ms ease;
  }
  .dm-nav-link:hover {
    color: #ffffff;
  }
  @media (prefers-reduced-motion: reduce) {
    .dm-landing-root { scroll-behavior: auto; }
    .dm-reveal { opacity: 1 !important; transform: none !important; transition: none !important; }
    .dm-ken-burns, .dm-ken-burns-alt, .dm-marquee-track, .dm-eq-bar, .dm-tether-flow, .dm-spirit-bob, .dm-pulse-dot, .dm-moongate-rings {
      animation: none !important;
    }
    .dm-portal-card, .dm-portal-img, .dm-story-card, .dm-hero-thumb, .dm-wheel-card { transition: none !important; }
    .dm-portal-card:hover, .dm-story-card:hover { transform: none !important; }
  }
`;

const CULTURE_SLUGS = [
  'vietnam-heritage',
  'dong-ho-world',
  'mother-of-pearl-world',
  'ceramic-world',
  'lantern-night',
  'ink-wash-sanctuary',
  'starry-night',
  'van-gogh-sunflower',
] as const;

export interface LandingPageProps {
  onNavigate: (path: string, spaceEntity?: SpaceEntity | null) => void;
  onPreloadViewer: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onPreloadViewer }) => {
  useViewerHudStyles();
  const vp = useViewportProfile();
  const isTouchUi = vp.isCoarsePointer || vp.isMobile;
  const { user, logout } = useAuth();
  const { locale, setLocale: handleLocaleChange, t } = useLocale();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [rulesModalMode, setRulesModalMode] = useState<'gate' | 'view'>('view');
  const [pendingSpace, setPendingSpace] = useState<{
    path: string;
    entity: SpaceEntity | null;
    name: string;
  } | null>(null);
  const [spaces, setSpaces] = useState<SpaceCardItem[]>(DEFAULT_SPACES);
  const [graphicsCaps, setGraphicsCaps] = useState<GraphicsCapabilities | null>(null);

  const [activeCategory, setActiveCategory] = useState<WorldCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [heroAccent, setHeroAccent] = useState<string>('#eab308');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    let style = document.getElementById('dreamerize-landing-styles') as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = 'dreamerize-landing-styles';
      document.head.appendChild(style);
    }
    style.textContent = LANDING_CSS;
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const openRulesView = () => {
    setPendingSpace(null);
    setRulesModalMode('view');
    setRulesModalOpen(true);
  };

  const handleEnterSpace = useCallback(
    (space: SpaceCardItem) => {
      unlockGlobalAudio();
      const nextPath = `/space/${space.slug}`;
      const entity = space.entity ?? null;
      if (!hasAcceptedCommunityRules()) {
        setPendingSpace({ path: nextPath, entity, name: space.name });
        setRulesModalMode('gate');
        setRulesModalOpen(true);
        return;
      }
      onNavigate(nextPath, entity);
    },
    [onNavigate]
  );

  const fetchSpaces = useCallback(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10_000);
    fetch('/api/spaces', { credentials: 'same-origin', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.spaces || !Array.isArray(data.spaces)) return;
        const dbSpaces = data.spaces as SpaceEntity[];
        const bySlug = new Map<string, SpaceEntity>();
        for (const sp of dbSpaces) {
          if (sp.slug === '3dgs-coastal-sanctuary') continue;
          bySlug.set(sp.slug, sp);
        }

        const mergedDefaults = DEFAULT_SPACES.map((def) => {
          const match = bySlug.get(def.slug);
          if (!match) return def;
          bySlug.delete(def.slug);
          const parsedCfg =
            typeof match.config === 'string'
              ? (() => {
                  try {
                    return JSON.parse(match.config);
                  } catch {
                    return def;
                  }
                })()
              : match.config;
          return {
            ...def,
            id: match.id,
            name: match.name || def.name,
            description: match.description || def.description,
            entity: { ...match, config: parsedCfg },
          };
        });

        const customCards = Array.from(bySlug.values()).map(buildCustomCardFromEntity);
        setSpaces([...mergedDefaults, ...customCards]);
      })
      .catch(() => {})
      .finally(() => {
        window.clearTimeout(timer);
      });
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    return fetchSpaces();
  }, [fetchSpaces, user]);

  useEffect(() => {
    let cancelled = false;
    detectGraphicsCapabilities()
      .then((caps) => {
        if (!cancelled) setGraphicsCaps(caps);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    telemetryClient.trackLandingView();
    const staleCanvas = document.getElementById('space-canvas');
    if (staleCanvas && staleCanvas.parentElement) {
      staleCanvas.parentElement.removeChild(staleCanvas);
    }
    if (typeof window !== 'undefined') {
      window.__isRenderLoopRunning = false;
      window.__spaceEngineDisposed = true;
    }
  }, []);

  const builtInMetaBySlug = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getBuiltInSpaceMeta>[number]>();
    for (const m of getBuiltInSpaceMeta()) {
      map.set(m.slug, m);
    }
    return map;
  }, []);

  const enrichedSpaces = useMemo(() => {
    return spaces.map((space) => {
      const meta = builtInMetaBySlug.get(space.slug);
      const localized = meta ? getLocalizedSpaceMeta(meta, locale) : null;
      const tabLabel = localized ? localized.tabLabel : space.name;
      return {
        space,
        category: getWorldCategory(space.slug),
        displayName: localized ? localized.name : space.name,
        moodTag: getWorldMoodTag(space.slug, locale, tabLabel),
        tabLabel,
      };
    });
  }, [spaces, builtInMetaBySlug, locale]);

  const wheelItems = useMemo(
    () =>
      enrichedSpaces.map((item) => ({
        slug: item.space.slug,
        name: item.displayName,
        tabLabel: item.tabLabel,
        moodTag: item.moodTag,
        accentColor: item.space.accentColor,
        gradient: item.space.gradient,
      })),
    [enrichedSpaces]
  );

  const cultureWorlds = useMemo(() => {
    return CULTURE_SLUGS.map((slug) => {
      const found = enrichedSpaces.find((item) => item.space.slug === slug);
      if (!found) return null;
      return {
        slug: found.space.slug,
        label: found.tabLabel,
        accentColor: found.space.accentColor,
      };
    }).filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [enrichedSpaces]);

  const categoryCounts = useMemo(() => {
    const counts: Record<WorldCategoryId, number> = {
      all: enrichedSpaces.length,
      heritage: 0,
      nature: 0,
      art: 0,
      cosmos: 0,
    };
    for (const item of enrichedSpaces) {
      counts[item.category]++;
    }
    return counts;
  }, [enrichedSpaces]);

  const filteredSpaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedSpaces.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.moodTag.toLowerCase().includes(q) ||
        item.space.slug.toLowerCase().includes(q)
      );
    });
  }, [enrichedSpaces, activeCategory, searchQuery]);

  const handleEnterBySlug = useCallback(
    (slug: string) => {
      const match = enrichedSpaces.find((item) => item.space.slug === slug);
      if (match) {
        handleEnterSpace({ ...match.space, name: match.displayName });
      }
    },
    [enrichedSpaces, handleEnterSpace]
  );

  const containerPaddingX = vp.isMobile ? 'max(1rem, env(safe-area-inset-left, 0px))' : '2rem';

  return (
    <div
      className="dm-landing-root"
      style={{
        minHeight: '100dvh',
        overflowX: 'hidden',
        background: '#020617',
        color: '#f8fafc',
      }}
    >
      {/* Floating Translucent Header */}
      <header
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          background: scrolled
            ? 'rgba(2, 6, 23, 0.86)'
            : 'linear-gradient(180deg, rgba(2,6,23,0.72) 0%, transparent 100%)',
          backdropFilter: scrolled ? 'blur(18px) saturate(140%)' : 'none',
          WebkitBackdropFilter: scrolled ? 'blur(18px) saturate(140%)' : 'none',
          borderBottom: scrolled ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid transparent',
          transition: 'background-color 220ms ease, border-color 220ms ease',
        }}
      >
        <div
          style={{
            maxWidth: '1240px',
            margin: '0 auto',
            paddingTop: vp.isMobile ? 'max(0.7rem, env(safe-area-inset-top, 0px))' : '0.9rem',
            paddingBottom: vp.isMobile ? '0.7rem' : '0.9rem',
            paddingLeft: containerPaddingX,
            paddingRight: vp.isMobile ? 'max(1rem, env(safe-area-inset-right, 0px))' : '2rem',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: vp.isMobile ? '0.6rem' : '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
            <div
              aria-hidden="true"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: 'rgba(2, 6, 23, 0.78)',
                border: `1px solid ${heroAccent}77`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <svg width="19" height="19" viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="11" stroke={heroAccent} strokeWidth="2.2" />
                <ellipse cx="16" cy="16" rx="11" ry="4.8" transform="rotate(-28 16 16)" stroke="#f8fafc" strokeWidth="1.3" opacity="0.75" />
                <circle cx="16" cy="16" r="3" fill={heroAccent} />
              </svg>
            </div>
            <h1
              data-testid="app-title"
              style={{
                margin: 0,
                fontSize: vp.isMobile ? '1.1rem' : '1.22rem',
                fontWeight: 700,
                letterSpacing: '-0.025em',
              }}
            >
              Dreamerize
            </h1>

            {!vp.isMobile && (
              <nav
                aria-label={t('Primary navigation', 'Điều hướng chính')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1.35rem',
                  marginLeft: '1.4rem',
                  paddingLeft: '1.4rem',
                  borderLeft: '1px solid rgba(255, 255, 255, 0.16)',
                }}
              >
                <a href="#stories" className="dm-nav-link dm-focus-ring">
                  {t('Stories', 'Trải nghiệm')}
                </a>
                <a href="#worlds" className="dm-nav-link dm-focus-ring">
                  {t('Worlds', 'Thế giới')} ({spaces.length})
                </a>
              </nav>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: vp.isMobile ? '0.42rem' : '0.55rem',
              flexWrap: 'wrap',
              width: vp.isMobilePortrait ? '100%' : 'auto',
            }}
          >
            <div
              role="group"
              aria-label={t('Select language', 'Chọn ngôn ngữ')}
              data-testid="landing-locale-switcher"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                padding: '0.18rem',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                background: 'rgba(2, 6, 23, 0.62)',
                backdropFilter: 'blur(12px)',
              }}
            >
              <Globe size={13} style={{ color: '#cbd5e1', marginLeft: '0.35rem', marginRight: '0.1rem' }} />
              {(['en', 'vi'] as const).map((code) => {
                const active = locale === code;
                return (
                  <button
                    key={code}
                    type="button"
                    data-testid={`landing-locale-${code}`}
                    className="dm-focus-ring"
                    onClick={() => handleLocaleChange(code)}
                    style={{
                      padding: isTouchUi ? '0.36rem 0.56rem' : '0.24rem 0.48rem',
                      borderRadius: '7px',
                      border: 'none',
                      background: active ? 'rgba(56, 189, 248, 0.28)' : 'transparent',
                      color: active ? '#f0f9ff' : '#94a3b8',
                      fontSize: '0.73rem',
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                      textTransform: 'uppercase',
                    }}
                  >
                    {code}
                  </button>
                );
              })}
            </div>

            {!vp.isMobilePortrait && (
              <button
                type="button"
                data-testid="landing-rules-btn"
                className="hud-ctrl-btn dm-focus-ring"
                onClick={openRulesView}
                style={{
                  padding: isTouchUi ? '0.48rem 0.72rem' : '0.42rem 0.76rem',
                  minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '42px') : undefined,
                  borderRadius: '10px',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  background: 'rgba(2, 6, 23, 0.62)',
                  backdropFilter: 'blur(12px)',
                  color: '#f1f5f9',
                  fontSize: '0.79rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <ShieldCheck size={14} />
                <span>{t('Rules', 'Quy tắc')}</span>
              </button>
            )}

            {user ? (
              <>
                {user.role === 'creator' && (
                  <>
                    <button
                      type="button"
                      data-testid="admin-dashboard-btn"
                      className="hud-ctrl-btn dm-focus-ring"
                      onClick={() => onNavigate('/admin')}
                      style={{
                        padding: '0.42rem 0.8rem',
                        borderRadius: '10px',
                        border: '1px solid rgba(52, 211, 153, 0.45)',
                        background: 'rgba(16, 185, 129, 0.2)',
                        color: '#6ee7b7',
                        fontSize: '0.79rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <LayoutDashboard size={14} />
                      <span>Admin</span>
                    </button>
                    <button
                      type="button"
                      data-testid="import-3d-btn"
                      className="hud-ctrl-btn dm-focus-ring"
                      onClick={() => setImportModalOpen(true)}
                      style={{
                        padding: '0.42rem 0.8rem',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #38bdf8, #818cf8)',
                        color: '#020617',
                        fontSize: '0.79rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.28rem',
                      }}
                    >
                      <Plus size={14} strokeWidth={2.5} />
                      <span>Import 3D</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  data-testid="account-settings-btn"
                  className="hud-ctrl-btn dm-focus-ring"
                  onClick={() => setAccountSettingsOpen(true)}
                  style={{
                    padding: '0.42rem 0.82rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    background: 'rgba(2, 6, 23, 0.65)',
                    color: '#f8fafc',
                    fontSize: '0.79rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('Settings', 'Cài đặt')}
                </button>
                <button
                  type="button"
                  data-testid="logout-btn"
                  className="hud-ctrl-btn dm-focus-ring"
                  onClick={() => logout()}
                  style={{
                    padding: '0.42rem 0.82rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    background: 'rgba(2, 6, 23, 0.65)',
                    color: '#f8fafc',
                    fontSize: '0.79rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('Log out', 'Đăng xuất')}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="login-btn"
                  className="hud-ctrl-btn dm-focus-ring"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthModalOpen(true);
                  }}
                  style={{
                    padding: isTouchUi ? '0.48rem 0.8rem' : '0.42rem 0.85rem',
                    minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '42px') : undefined,
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    background: 'rgba(2, 6, 23, 0.62)',
                    backdropFilter: 'blur(12px)',
                    color: '#f8fafc',
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {t('Log in', 'Đăng nhập')}
                </button>
                <button
                  type="button"
                  data-testid="register-btn"
                  className="hud-ctrl-btn dm-focus-ring"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthModalOpen(true);
                  }}
                  style={{
                    padding: isTouchUi ? '0.48rem 0.85rem' : '0.42rem 0.9rem',
                    minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '42px') : undefined,
                    borderRadius: '10px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
                    color: '#0f172a',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {t('Register', 'Đăng ký')}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Concept 2: East Asian Circular Moon Gate Portal Hero + 1-Tap Ambient Audio + Cursor Aura */}
      <MoonGateHero
        isMobile={vp.isMobile}
        onPreload={onPreloadViewer}
        onAccentChange={setHeroAccent}
        onEnterSlug={handleEnterBySlug}
      />

      {/* Highlighted 3 Visual Animated User Stories */}
      <UserStoryShowcase
        isMobile={vp.isMobile}
        cultureWorlds={cultureWorlds}
        onPreload={onPreloadViewer}
        onEnterSlug={handleEnterBySlug}
      />

      {/* 3D Horizontal Wheel Preview Carousel (Scroll-Revealed Discovery) */}
      <RevealSection>
        <WorldWheelCarousel
          items={wheelItems}
          isMobile={vp.isMobile}
          onPreload={onPreloadViewer}
          onEnterSlug={handleEnterBySlug}
        />
      </RevealSection>

      {/* Uniform Visual-First 17-World Gallery (Scroll-Revealed) */}
      <main
        id="worlds"
        style={{
          maxWidth: '1240px',
          margin: '0 auto',
          paddingTop: vp.isMobile ? '1.25rem' : '2rem',
          paddingBottom: vp.isMobile ? '3.5rem' : '5rem',
          paddingLeft: containerPaddingX,
          paddingRight: vp.isMobile ? 'max(1rem, env(safe-area-inset-right, 0px))' : '2rem',
        }}
      >
        <RevealSection>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              marginBottom: '1.5rem',
            }}
          >
            <div
              role="tablist"
              aria-label={t('World categories', 'Danh mục thế giới')}
              style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}
            >
              {WORLD_CATEGORIES.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    className="dm-focus-ring"
                    onClick={() => setActiveCategory(cat.id)}
                    style={{
                      minHeight: '38px',
                      padding: '0.42rem 0.9rem',
                      borderRadius: '999px',
                      border: active
                        ? '1px solid rgba(251, 191, 36, 0.55)'
                        : '1px solid rgba(148, 163, 184, 0.18)',
                      background: active ? 'rgba(251, 191, 36, 0.14)' : 'rgba(15, 23, 42, 0.55)',
                      color: active ? '#fde68a' : '#cbd5e1',
                      fontSize: '0.8rem',
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <span>{locale === 'vi' ? cat.labelVi : cat.labelEn}</span>
                    <span style={{ fontSize: '0.7rem', opacity: 0.72 }}>{categoryCounts[cat.id]}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ position: 'relative', width: vp.isMobile ? '100%' : '250px' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: '0.8rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#64748b',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="search"
                className="dm-focus-ring"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Search worlds...', 'Tìm thế giới...')}
                aria-label={t('Search 3D worlds', 'Tìm kiếm thế giới 3D')}
                style={{
                  width: '100%',
                  minHeight: '38px',
                  padding: '0.45rem 2rem 0.45rem 2.2rem',
                  borderRadius: '999px',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  background: 'rgba(15, 23, 42, 0.65)',
                  color: '#f8fafc',
                  fontSize: '0.82rem',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="dm-focus-ring"
                  aria-label={t('Clear search', 'Xóa tìm kiếm')}
                  onClick={() => setSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: '0.5rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: '0.2rem',
                    display: 'inline-flex',
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {filteredSpaces.length === 0 ? (
            <div
              role="status"
              style={{
                padding: '3rem 1.5rem',
                borderRadius: '18px',
                border: '1px dashed rgba(148, 163, 184, 0.25)',
                textAlign: 'center',
                color: '#94a3b8',
              }}
            >
              <button
                type="button"
                className="dm-focus-ring"
                onClick={() => {
                  setActiveCategory('all');
                  setSearchQuery('');
                }}
                style={{
                  padding: '0.55rem 1.1rem',
                  borderRadius: '999px',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  background: 'rgba(15, 23, 42, 0.8)',
                  color: '#f8fafc',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                {t('Show all worlds', 'Hiện tất cả thế giới')}
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
                gap: vp.isMobile ? '1rem' : '1.35rem',
              }}
            >
              {filteredSpaces.map((item) => (
                <WorldPortalCard
                  key={item.space.id}
                  space={item.space}
                  displayName={item.displayName}
                  moodTag={item.moodTag}
                  isMobile={vp.isMobile}
                  onPreload={onPreloadViewer}
                  onHoverAccent={setHeroAccent}
                  onEnter={() => handleEnterSpace({ ...item.space, name: item.displayName })}
                />
              ))}
            </div>
          )}
        </RevealSection>
      </main>

      {/* Minimal Footer */}
      <footer
        style={{
          borderTop: '1px solid rgba(148, 163, 184, 0.1)',
          background: 'rgba(2, 6, 23, 0.94)',
        }}
      >
        <div
          style={{
            maxWidth: '1240px',
            margin: '0 auto',
            paddingTop: '1.25rem',
            paddingBottom: vp.isMobile
              ? 'max(1.6rem, calc(env(safe-area-inset-bottom, 0px) + 1rem))'
              : '1.8rem',
            paddingLeft: containerPaddingX,
            paddingRight: vp.isMobile ? 'max(1rem, env(safe-area-inset-right, 0px))' : '2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
            flexWrap: 'wrap',
            color: '#64748b',
            fontSize: '0.78rem',
          }}
        >
          <span>Dreamerize · v{COMMUNITY_RULES_VERSION}</span>
          <button
            type="button"
            className="hud-ctrl-btn dm-focus-ring"
            onClick={openRulesView}
            style={{
              padding: isTouchUi ? '0.48rem 0.85rem' : '0.38rem 0.74rem',
              borderRadius: '9px',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              background: 'rgba(15, 23, 42, 0.7)',
              color: '#94a3b8',
              fontSize: '0.76rem',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.38rem',
            }}
          >
            <ShieldCheck size={14} />
            <span>{t('Rules & Terms', 'Quy tắc & Điều khoản')}</span>
          </button>
        </div>
      </footer>

      <CommunityRulesModal
        isOpen={rulesModalOpen}
        mode={rulesModalMode}
        locale={locale}
        targetSpaceName={pendingSpace?.name}
        onAccept={() => {
          unlockGlobalAudio();
          const target = pendingSpace;
          setRulesModalOpen(false);
          setPendingSpace(null);
          if (target) {
            onNavigate(target.path, target.entity);
          }
        }}
        onClose={() => {
          setRulesModalOpen(false);
          setPendingSpace(null);
        }}
      />

      {authModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={authModalOpen}
            initialMode={authMode}
            onClose={() => setAuthModalOpen(false)}
          />
        </Suspense>
      )}
      {accountSettingsOpen && (
        <Suspense fallback={null}>
          <AccountSettingsModal
            isOpen={accountSettingsOpen}
            onClose={() => setAccountSettingsOpen(false)}
          />
        </Suspense>
      )}

      {importModalOpen && (
        <div
          data-testid="import-3d-modal"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(4, 7, 17, 0.78)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            padding:
              'max(0.75rem, env(safe-area-inset-top, 0px)) max(0.75rem, env(safe-area-inset-right, 0px)) max(0.75rem, env(safe-area-inset-bottom, 0px)) max(0.75rem, env(safe-area-inset-left, 0px))',
          }}
          onClick={() => setImportModalOpen(false)}
        >
          <div
            className="hud-scroll"
            style={{
              width: '100%',
              maxWidth: '480px',
              maxHeight: '90dvh',
              overflowY: 'auto',
              background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.96), rgba(8, 13, 26, 0.98))',
              border: '1px solid rgba(56, 189, 248, 0.28)',
              borderRadius: '18px',
              padding: vp.isMobile ? '1.15rem' : '1.75rem',
              color: '#f8fafc',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: vp.isMobile ? '1.1rem' : '1.26rem', fontWeight: 700 }}>
                {t('Import 3DGS / GLB Space', 'Nhập tệp 3DGS / GLB')}
              </h2>
              <button
                type="button"
                aria-label={t('Close', 'Đóng')}
                className="hud-ctrl-btn hud-touch-btn dm-focus-ring"
                onClick={() => setImportModalOpen(false)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: isTouchUi ? '44px' : '32px',
                  height: isTouchUi ? '44px' : '32px',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  color: '#94a3b8',
                  fontSize: '1.35rem',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                ×
              </button>
            </div>

            <Suspense fallback={null}>
              <Import3DAssetForm
                onCancel={() => setImportModalOpen(false)}
                onSpaceCreated={(createdSpace) => {
                  setImportModalOpen(false);
                  fetchSpaces();
                  onNavigate(`/space/${createdSpace.slug}`, createdSpace);
                }}
              />
              <GraphicsBackendBadge capabilities={graphicsCaps} />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  );
};
