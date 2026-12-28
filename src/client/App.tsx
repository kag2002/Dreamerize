import React, { Suspense, useEffect, useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { LocaleProvider } from './context/LocaleContext';
import { SpaceEntity } from '../shared/types/space';
import { telemetryClient } from './services/telemetryClient';
import { installGlobalAudioUnlockListeners } from './scene/audio/audioUnlock';
import { LandingPage } from './components/landing/LandingPage';
import { useProgression } from './hooks/useProgression';
import { FirstVisitOnboardingModal } from './components/progression/FirstVisitOnboardingModal';
import { RankBadge } from './components/progression/RankBadge';
import { RankUpOverlay } from './components/progression/RankUpOverlay';
import { ProgressionDrawer } from './components/progression/ProgressionDrawer';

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
const AdminDashboard = React.lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const PublicProfilePage = React.lazy(() =>
  import('./components/moat/PublicProfilePage').then((m) => ({ default: m.PublicProfilePage }))
);

function ProgressionShell({
  disableOverlay,
  hideBadge = false,
}: {
  disableOverlay: boolean;
  hideBadge?: boolean;
}) {
  const progression = useProgression();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  return (
    <>
      <FirstVisitOnboardingModal
        disabled={disableOverlay}
        onComplete={progression.updatePreferences}
      />
      {!disableOverlay && !hideBadge && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open rank and progression drawer"
          style={{
            position: 'fixed',
            left: 'max(14px, var(--safe-left, 0px))',
            bottom: 'max(14px, var(--safe-bottom, 0px))',
            zIndex: 45,
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            borderRadius: 999,
          }}
        >
          <RankBadge
            tier={progression.snapshot.state.rankTier}
            size="sm"
            showLabel
            style={{ backdropFilter: 'blur(8px)' }}
          />
        </button>
      )}
      <ProgressionDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        snapshot={progression.snapshot}
        isGuest={progression.isGuest}
        leaderboard={progression.leaderboard}
        leaderboardSeasonId={progression.leaderboardSeasonId}
        leaderboardLoading={progression.leaderboardLoading}
        onFetchLeaderboard={progression.fetchLeaderboard}
        onEquipTitle={progression.equipTitle}
        onUpdateDailyGoal={(dailyGoalMinutes) => progression.updatePreferences({ dailyGoalMinutes })}
        onOpenLogin={() => setAuthModalOpen(true)}
      />
      {progression.promotionNotice && (
        <RankUpOverlay
          open
          fromTier={progression.promotionNotice.fromTier}
          toTier={progression.promotionNotice.toTier}
          harmonyDelta={progression.promotionNotice.harmonyDelta}
          onDismiss={progression.dismissPromotion}
        />
      )}
      {authModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={authModalOpen}
            initialMode="login"
            onClose={() => setAuthModalOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [selectedSpaceEntity, setSelectedSpaceEntity] = useState<SpaceEntity | null>(null);

  useEffect(() => {
    const cleanupAudioUnlock = installGlobalAudioUnlockListeners();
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
      cleanupAudioUnlock();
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
          <LandingPage onNavigate={navigate} onPreloadViewer={preloadSpaceViewer} />
        )}
        <ProgressionShell
          disableOverlay={isEmbedMode || isAdminRoute}
          hideBadge={Boolean(activeSpaceSlug)}
        />
      </AuthProvider>
    </LocaleProvider>
  );
}
