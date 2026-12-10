import React, { Suspense, useState, useEffect, useCallback } from 'react';
import { Globe, ShieldCheck } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LocaleProvider, useLocale } from './context/LocaleContext';
import { CommunityRulesModal } from './components/rules/CommunityRulesModal';
import {
  COMMUNITY_RULES_VERSION,
  hasAcceptedCommunityRules,
} from '../shared/data/communityRules';
import { SpaceConfig, SpaceEntity } from '../shared/types/space';
import {
  detectGraphicsCapabilities,
  GraphicsCapabilities,
} from './scene/capabilities/WebGPUCapability';
import { getBuiltInSpaceMeta, getLocalizedSpaceMeta } from './scene/framework/SpaceCatalogMeta';
import { telemetryClient } from './services/telemetryClient';
import { useViewportProfile } from './hooks/useViewportProfile';
import { useViewerHudStyles } from './components/viewer/viewerHudTokens';

const loadSpaceViewer = () =>
  import('./components/viewer/SpaceViewer').then((m) => ({ default: m.SpaceViewer }));
const SpaceViewer = React.lazy(loadSpaceViewer);
let spaceViewerPreloaded = false;
function preloadSpaceViewer(): void {
  if (spaceViewerPreloaded) return;
  spaceViewerPreloaded = true;
  loadSpaceViewer().catch(() => {
    spaceViewerPreloaded = false;
  });
}

const AuthModal = React.lazy(() =>
  import('./components/auth/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const Import3DAssetForm = React.lazy(() =>
  import('./components/admin/CreatorControlPanel').then((m) => ({ default: m.Import3DAssetForm }))
);
const GraphicsBackendBadge = React.lazy(() =>
  import('./components/admin/CreatorControlPanel').then((m) => ({ default: m.GraphicsBackendBadge }))
);
const AdminDashboard = React.lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const PublicProfilePage = React.lazy(() =>
  import('./components/moat/PublicProfilePage').then((m) => ({ default: m.PublicProfilePage }))
);

interface SpaceCardItem {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  accentColor: string;
  gradient: string;
  tags: string[];
  entity?: SpaceEntity;
}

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
    subtitle: isGlb
      ? 'Custom GLB PBR • Draco / KTX2 / Meshopt'
      : isSplat
        ? `Custom 3DGS (.${fmt}) • WebGL2 GPU Splatting`
        : 'Custom 3D Art Space',
    description:
      space.description ||
      'Creator-imported surreal 3D environment ready for serene first-person or glide exploration.',
    accentColor: isGlb ? '#fbbf24' : '#60a5fa',
    gradient: isGlb
      ? 'linear-gradient(135deg, #1e293b 0%, #0f766e 55%, #f59e0b 130%)'
      : 'linear-gradient(135deg, #0f172a 0%, #3730a3 55%, #38bdf8 130%)',
    tags: isGlb
      ? ['GLB PBR', 'Draco / KTX2 / Meshopt', 'PMREM Lighting']
      : isSplat
        ? [`3DGS .${fmt?.toUpperCase()}`, 'WebGL2 Covariance Sort', 'Ambient Synth']
        : ['Custom Space', 'WebGL2'],
    entity: { ...space, config: cfg as SpaceConfig },
  };
}

const LandingPage: React.FC<{ onNavigate: (path: string, spaceEntity?: SpaceEntity | null) => void }> = ({
  onNavigate,
}) => {
  useViewerHudStyles();
  const vp = useViewportProfile();
  const isTouchUi = vp.isCoarsePointer || vp.isMobile;
  const { user, logout } = useAuth();
  const { locale, setLocale: handleLocaleChange, t } = useLocale();
  const [authModalOpen, setAuthModalOpen] = useState(false);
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

  const openRulesView = () => {
    setPendingSpace(null);
    setRulesModalMode('view');
    setRulesModalOpen(true);
  };

  const handleEnterSpace = (space: SpaceCardItem) => {
    const nextPath = `/space/${space.slug}`;
    const entity = space.entity ?? null;
    if (!hasAcceptedCommunityRules()) {
      setPendingSpace({ path: nextPath, entity, name: space.name });
      setRulesModalMode('gate');
      setRulesModalOpen(true);
      return;
    }
    onNavigate(nextPath, entity);
  };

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
    // Ensure any lingering WebGL canvas is removed when on landing page
    const staleCanvas = document.getElementById('space-canvas');
    if (staleCanvas && staleCanvas.parentElement) {
      staleCanvas.parentElement.removeChild(staleCanvas);
    }
    if (typeof window !== 'undefined') {
      window.__isRenderLoopRunning = false;
      window.__spaceEngineDisposed = true;
    }
  }, []);

  return (
    <div
      style={{
        minHeight: '100dvh',
        overflowX: 'hidden',
        background: 'radial-gradient(circle at 50% 0%, #0f172a 0%, #020617 75%)',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* Navigation Header */}
      <header
        style={{
          maxWidth: '1160px',
          margin: '0 auto',
          paddingTop: vp.isMobile
            ? 'max(0.85rem, env(safe-area-inset-top, 0px))'
            : '1.5rem',
          paddingRight: vp.isMobile
            ? 'max(1rem, env(safe-area-inset-right, 0px))'
            : '2rem',
          paddingBottom: vp.isMobile ? '0.85rem' : '1.5rem',
          paddingLeft: vp.isMobile
            ? 'max(1rem, env(safe-area-inset-left, 0px))'
            : '2rem',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: vp.isMobile ? '0.75rem' : '1rem',
          borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #fbbf24, #38bdf8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#020617',
              fontWeight: 800,
              fontSize: '1.1rem',
              flexShrink: 0,
            }}
          >
            D
          </div>
          <div style={{ minWidth: 0 }}>
            <h1
              data-testid="app-title"
              style={{
                margin: 0,
                fontSize: vp.isMobile ? '1.18rem' : '1.35rem',
                fontWeight: 700,
                letterSpacing: '-0.02em',
              }}
            >
              Dreamerize
            </h1>
            {(!vp.isMobilePortrait || vp.width >= 430) && (
              <span
                style={{
                  display: 'block',
                  fontSize: '0.74rem',
                  color: '#94a3b8',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {locale === 'vi'
                  ? 'Không gian Nghệ thuật 3D cho Học tập & Thư giãn'
                  : 'Surreal 3D Art Spaces for Study & Relaxation'}
              </span>
            )}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: vp.isMobile ? '0.5rem' : '0.75rem',
            flexWrap: 'wrap',
            width: vp.isMobilePortrait ? '100%' : 'auto',
          }}
        >
          <div
            role="group"
            aria-label={locale === 'vi' ? 'Chọn ngôn ngữ' : 'Select language'}
            data-testid="landing-locale-switcher"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.2rem',
              padding: '0.2rem',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              background: 'rgba(12, 14, 18, 0.66)',
              backdropFilter: 'blur(20px) saturate(140%)',
              WebkitBackdropFilter: 'blur(20px) saturate(140%)',
            }}
          >
            <Globe size={14} style={{ color: '#9ca3af', marginLeft: '0.35rem', marginRight: '0.15rem', flexShrink: 0 }} />
            {(['en', 'vi'] as const).map((code) => {
              const active = locale === code;
              return (
                <button
                  key={code}
                  type="button"
                  data-testid={`landing-locale-${code}`}
                  onClick={() => handleLocaleChange(code)}
                  style={{
                    padding: isTouchUi ? '0.38rem 0.6rem' : '0.28rem 0.52rem',
                    borderRadius: '7px',
                    border: 'none',
                    background: active ? 'rgba(56, 189, 248, 0.24)' : 'transparent',
                    color: active ? '#e0f2fe' : '#94a3b8',
                    fontSize: '0.76rem',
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
          <button
            type="button"
            data-testid="landing-rules-btn"
            className="hud-ctrl-btn"
            onClick={openRulesView}
            style={{
              padding: isTouchUi ? '0.55rem 0.85rem' : '0.48rem 0.85rem',
              minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : undefined,
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              background: 'rgba(12, 14, 18, 0.66)',
              backdropFilter: 'blur(20px) saturate(140%)',
              WebkitBackdropFilter: 'blur(20px) saturate(140%)',
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07)',
              color: '#f3f4f6',
              fontSize: vp.isMobile ? '0.78rem' : '0.82rem',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.42rem',
            }}
          >
            <ShieldCheck size={15} style={{ color: '#9ca3af', flexShrink: 0 }} />
            <span>{locale === 'vi' ? 'Quy tắc & Điều khoản' : 'Rules & Terms'}</span>
          </button>
          {user ? (
            <>
              {user.role === 'creator' && (
                <>
                  <button
                    type="button"
                    data-testid="admin-dashboard-btn"
                    className="hud-ctrl-btn"
                    onClick={() => onNavigate('/admin')}
                    style={{
                      padding: isTouchUi ? '0.55rem 0.9rem' : '0.5rem 0.95rem',
                      minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : undefined,
                      borderRadius: '10px',
                      border: '1px solid rgba(52, 211, 153, 0.45)',
                      background: 'rgba(16, 185, 129, 0.16)',
                      color: '#6ee7b7',
                      fontSize: vp.isMobile ? '0.8rem' : '0.85rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    📊 Admin
                  </button>
                  <button
                    type="button"
                    data-testid="import-3d-btn"
                    className="hud-ctrl-btn"
                    onClick={() => setImportModalOpen(true)}
                    style={{
                      padding: isTouchUi ? '0.55rem 0.9rem' : '0.5rem 0.95rem',
                      minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : undefined,
                      borderRadius: '10px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #38bdf8, #818cf8)',
                      color: '#020617',
                      fontSize: vp.isMobile ? '0.8rem' : '0.85rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    ＋ Import 3DGS / GLB
                  </button>
                </>
              )}
              <span
                style={{
                  fontSize: '0.82rem',
                  color: '#e2e8f0',
                  padding: '0.4rem 0.75rem',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.06)',
                  maxWidth: '100%',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user.username} ({user.role})
              </span>
              <button
                type="button"
                data-testid="logout-btn"
                className="hud-ctrl-btn"
                onClick={() => logout()}
                style={{
                  padding: isTouchUi ? '0.55rem 0.9rem' : '0.5rem 0.95rem',
                  minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : undefined,
                  borderRadius: '10px',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  background: 'rgba(15, 23, 42, 0.8)',
                  color: '#f8fafc',
                  fontSize: vp.isMobile ? '0.8rem' : '0.85rem',
                  cursor: 'pointer',
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                data-testid="login-btn"
                className="hud-ctrl-btn"
                onClick={() => {
                  setAuthMode('login');
                  setAuthModalOpen(true);
                }}
                style={{
                  padding: isTouchUi ? '0.55rem 0.95rem' : '0.5rem 1rem',
                  minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : undefined,
                  borderRadius: '10px',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  background: 'rgba(15, 23, 42, 0.8)',
                  color: '#f8fafc',
                  fontSize: vp.isMobile ? '0.8rem' : '0.85rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Log in
              </button>
              <button
                type="button"
                data-testid="register-btn"
                className="hud-ctrl-btn"
                onClick={() => {
                  setAuthMode('register');
                  setAuthModalOpen(true);
                }}
                style={{
                  padding: isTouchUi ? '0.55rem 0.95rem' : '0.5rem 1rem',
                  minHeight: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : undefined,
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
                  color: '#0f172a',
                  fontSize: vp.isMobile ? '0.8rem' : '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Register
              </button>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main
        style={{
          maxWidth: '1160px',
          margin: '0 auto',
          paddingTop: vp.isMobile ? '1.6rem' : '3.5rem',
          paddingRight: vp.isMobile
            ? 'max(1rem, env(safe-area-inset-right, 0px))'
            : '2rem',
          paddingBottom: vp.isMobile ? '3rem' : '5rem',
          paddingLeft: vp.isMobile
            ? 'max(1rem, env(safe-area-inset-left, 0px))'
            : '2rem',
        }}
      >
        <div style={{ maxWidth: '720px', marginBottom: vp.isMobile ? '1.6rem' : '3rem' }}>
          <div
            style={{
              display: 'inline-block',
              padding: '0.3rem 0.75rem',
              borderRadius: '999px',
              background: 'rgba(251, 191, 36, 0.12)',
              border: '1px solid rgba(251, 191, 36, 0.3)',
              color: '#fde68a',
              fontSize: '0.72rem',
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: vp.isMobile ? '0.75rem' : '1rem',
            }}
          >
            WebGL 2.0 Procedural Sanctuaries
          </div>
          <div
            style={{
              margin: '0 0 0.85rem',
              fontSize: 'clamp(1.6rem, 5.2vw, 2.6rem)',
              fontWeight: 700,
              lineHeight: 1.15,
              letterSpacing: '-0.03em',
            }}
          >
            {t(
              'Step inside living paintings for deep focus & tranquility.',
              'Bước vào những bức tranh sống cho sự tập trung sâu và thư thái.'
            )}
          </div>
          <p
            style={{
              margin: 0,
              fontSize: 'clamp(0.92rem, 2.4vw, 1.05rem)',
              color: '#94a3b8',
              lineHeight: 1.6,
            }}
          >
            {t(
              'Explore surreal 3D environments in first-person or let the autonomous glider camera carry you across swirling skies and windswept hills with gapless ambient soundscapes.',
              'Khám phá không gian 3D nghệ thuật ở góc nhìn thứ nhất hoặc để camera lướt tự động đưa bạn qua những bầu trời sao xoáy và đồi gió lộng cùng âm thanh thư giãn liền mạch.'
            )}
          </p>
        </div>

        {/* Space Gallery Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
            gap: vp.isMobile ? '1.15rem' : '2rem',
          }}
        >
          {spaces.map((space) => {
            const builtInMeta = getBuiltInSpaceMeta().find((m) => m.slug === space.slug);
            const localized = builtInMeta ? getLocalizedSpaceMeta(builtInMeta, locale) : null;
            const displayName = localized ? localized.name : space.name;
            const displayDesc = localized ? localized.description : space.description;
            const displayTags = localized ? localized.tags : space.tags;
            return (
            <div
              key={space.id}
              style={{
                borderRadius: vp.isMobile ? '16px' : '20px',
                border: '1px solid rgba(148, 163, 184, 0.18)',
                background: 'rgba(15, 23, 42, 0.7)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
              }}
            >
              {/* Artwork Preview Banner */}
              <div
                style={{
                  minHeight: vp.isMobile ? '156px' : '190px',
                  background: space.gradient,
                  padding: vp.isMobile ? '1.1rem' : '1.5rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {displayTags.map((tag) => (
                    <span
                      key={tag}
                      style={{
                        padding: '0.25rem 0.6rem',
                        borderRadius: '999px',
                        background: 'rgba(2, 6, 23, 0.55)',
                        backdropFilter: 'blur(8px)',
                        WebkitBackdropFilter: 'blur(8px)',
                        color: '#f8fafc',
                        fontSize: '0.71rem',
                        fontWeight: 500,
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'rgba(255, 255, 255, 0.85)', fontWeight: 500 }}>
                  {space.subtitle}
                </div>
              </div>

              {/* Card Body */}
              <div
                style={{
                  padding: vp.isMobile ? '1.25rem' : '1.75rem',
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <h3
                  style={{
                    margin: '0 0 0.55rem',
                    fontSize: vp.isMobile ? '1.2rem' : '1.4rem',
                    fontWeight: 700,
                  }}
                >
                  {displayName}
                </h3>
                <p
                  style={{
                    margin: '0 0 1.25rem',
                    fontSize: vp.isMobile ? '0.88rem' : '0.92rem',
                    color: '#94a3b8',
                    lineHeight: 1.6,
                    flex: 1,
                  }}
                >
                  {displayDesc}
                </p>

                <a
                  href={`/space/${space.slug}`}
                  data-testid={`space-card-${space.slug}`}
                  onMouseEnter={preloadSpaceViewer}
                  onFocus={preloadSpaceViewer}
                  onClick={(e) => {
                    e.preventDefault();
                    handleEnterSpace({ ...space, name: displayName });
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '44px',
                    padding: '0.75rem 1.25rem',
                    borderRadius: '12px',
                    background: space.accentColor,
                    color: '#020617',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    textDecoration: 'none',
                  }}
                >
                  {t(`Enter ${displayName} →`, `Vào ${displayName} →`)}
                </a>
              </div>
            </div>
            );
          })}
        </div>
      </main>

      <footer
        style={{
          maxWidth: '1160px',
          margin: '0 auto',
          paddingTop: vp.isMobile ? '1.2rem' : '1.5rem',
          paddingRight: vp.isMobile
            ? 'max(1rem, env(safe-area-inset-right, 0px))'
            : '2rem',
          paddingBottom: vp.isMobile
            ? 'max(1.75rem, calc(env(safe-area-inset-bottom, 0px) + 1rem))'
            : '2.5rem',
          paddingLeft: vp.isMobile
            ? 'max(1rem, env(safe-area-inset-left, 0px))'
            : '2rem',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.85rem',
          flexWrap: 'wrap',
          color: '#6b7280',
          fontSize: '0.8rem',
        }}
      >
        <span>Dreamerize Sanctuaries · v{COMMUNITY_RULES_VERSION}</span>
        <button
          type="button"
          className="hud-ctrl-btn"
          onClick={openRulesView}
          style={{
            padding: isTouchUi ? '0.55rem 0.9rem' : '0.4rem 0.78rem',
            minHeight: isTouchUi ? '44px' : undefined,
            borderRadius: '9px',
            border: '1px solid rgba(255, 255, 255, 0.09)',
            background: 'rgba(12, 14, 18, 0.66)',
            color: '#9ca3af',
            fontSize: '0.78rem',
            fontWeight: 500,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <ShieldCheck size={15} />
          <span>{locale === 'vi' ? 'Quy tắc & Điều khoản' : 'Rules & Terms'}</span>
        </button>
      </footer>

      <CommunityRulesModal
        isOpen={rulesModalOpen}
        mode={rulesModalMode}
        locale={locale}
        targetSpaceName={pendingSpace?.name}
        onAccept={() => {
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
              <div>
                <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#38bdf8', fontWeight: 700 }}>
                  Creator Studio Import
                </div>
                <h2 style={{ margin: '0.15rem 0 0', fontSize: vp.isMobile ? '1.12rem' : '1.3rem', fontWeight: 700 }}>
                  Import 3DGS / GLB Space
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                className="hud-ctrl-btn hud-touch-btn"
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

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [selectedSpaceEntity, setSelectedSpaceEntity] = useState<SpaceEntity | null>(null);

  useEffect(() => {
    telemetryClient.installGlobalErrorTracking();
    const profileTimer = window.setTimeout(() => {
      telemetryClient.trackDeviceProfile();
    }, 1500);
    const handlePopState = () => {
      setPathname(window.location.pathname);
      setSelectedSpaceEntity(null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.clearTimeout(profileTimer);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const navigate = (nextPath: string, spaceEntity: SpaceEntity | null = null) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setSelectedSpaceEntity(spaceEntity);
    setPathname(nextPath);
  };

  const [adminAuthOpen, setAdminAuthOpen] = useState(false);

  const profileMatch = pathname.match(/^\/@([^/?#]+)/);
  const embedSpaceMatch = pathname.match(/^\/embed\/space\/([^/?#]+)/);
  const spaceMatch = pathname.match(/^\/space\/([^/?#]+)/);
  const activeSpaceSlug = embedSpaceMatch?.[1] ?? spaceMatch?.[1] ?? null;
  const isEmbedMode = Boolean(embedSpaceMatch);
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  return (
    <LocaleProvider>
      <AuthProvider>
        {isAdminRoute ? (
          <Suspense
            fallback={
              <div style={{ minHeight: '100dvh', background: '#020617', color: '#94a3b8', padding: '3rem', textAlign: 'center' }}>
                Loading Admin Dashboard...
              </div>
            }
          >
            <AdminDashboard onNavigate={navigate} onOpenLogin={() => setAdminAuthOpen(true)} />
            {adminAuthOpen && (
              <AuthModal
                isOpen={adminAuthOpen}
                initialMode="login"
                onClose={() => setAdminAuthOpen(false)}
              />
            )}
          </Suspense>
        ) : profileMatch ? (
          <Suspense
            fallback={
              <div style={{ minHeight: '100dvh', background: '#020617', color: '#94a3b8', padding: '3rem', textAlign: 'center' }}>
                Loading Focus Profile...
              </div>
            }
          >
            <PublicProfilePage username={decodeURIComponent(profileMatch[1])} onNavigate={navigate} />
          </Suspense>
        ) : activeSpaceSlug ? (
          <Suspense
            fallback={
              <div
                style={{
                  minHeight: '100dvh',
                  background: '#020617',
                  color: '#94a3b8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'system-ui, -apple-system, sans-serif',
                }}
              >
                Initializing 3D Space...
              </div>
            }
          >
            <SpaceViewer
              slug={decodeURIComponent(activeSpaceSlug)}
              initialSpaceEntity={selectedSpaceEntity}
              onNavigate={navigate}
              embedMode={isEmbedMode}
            />
          </Suspense>
        ) : (
          <LandingPage onNavigate={navigate} />
        )}
      </AuthProvider>
    </LocaleProvider>
  );
}
