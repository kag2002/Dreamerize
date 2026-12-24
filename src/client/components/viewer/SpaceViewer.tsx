import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeft, ArrowRight, Bug, Camera, Check, ChevronDown, ChevronUp, CloudFog, CloudRain, CloudSun,
  Compass, Crosshair, Film, Flame, HelpCircle, Lock, LogOut, MapPin, Maximize2, Minimize2, Minus,
  Moon, MoreHorizontal, Music, Plus, Repeat, SkipForward, SlidersHorizontal, Sparkles, Sun, Sunrise,
  Sunset, ThumbsDown, ThumbsUp, Unlock, User, Users, Volume2, VolumeX, Wind, Wrench, X, Zap,
} from 'lucide-react';
import { AtmosphereWeather, SpaceEngine, SpaceLoadProgress } from '../../scene/SpaceEngine';
import { MapTransitionOverlay } from './MapTransitionOverlay';
import { MapIntroBanner } from './MapIntroBanner';
import type { MapIntroSpec } from '../../scene/camera/MapIntroDirector';
import { computeLookAtFromYawPitch, isRestorablePosition, normalizeMapSessionSlug, readPersistedMapState, shouldPlayIntroOnLoad, writePersistedMapState } from '../../scene/state/mapSessionState';
import { DEFAULT_VIEWER_SETTINGS, loadViewerSettings, saveViewerSettings, ViewerSettings, ViewerSettingsPopover } from './ViewerSettingsPopover';
import {
  getSliderProgressStyle,
  HUD_COLORS,
  HUD_FONT_FAMILY,
  HUD_GLASS_PILL_STYLE,
  HUD_GLASS_POPOVER_STYLE,
  HUD_HAIRLINE_VERTICAL,
  useViewerHudStyles,
} from './viewerHudTokens';
import { useViewportProfile } from '../../hooks/useViewportProfile';
import { useAtmosphereControls } from '../../hooks/useAtmosphereControls';
import { useCameraElevationAndZoom } from '../../hooks/useCameraElevationAndZoom';
import { MobileTouchControls } from './MobileTouchControls';
import { telemetryClient } from '../../services/telemetryClient';
import type { QualityTier } from '../../scene/framework/types';
import {
  findBuiltInSpace,
  getBuiltInSpaces,
  isKnownBuiltInSlug,
  normalizeBuiltInSlug
} from '../../scene/framework/SpaceCatalog';
import { CameraController } from '../../scene/camera/CameraController';
import { AudioManager } from '../../scene/audio/AudioManager';
import { IPointOfInterest, ISpace } from '../../scene/ISpace';
import { CameraMode, SpaceConfig, SpaceEntity } from '../../../shared/types/space';
import { useAuth } from '../../context/AuthContext';
import { useLocale } from '../../context/LocaleContext';
import { AvatarManager } from '../../scene/avatars/AvatarManager';
import { createPixelContactSheetDataUrl } from '../../scene/avatars/PixelSpriteBakery';
import { RoomClient } from '../../network/RoomClient';
import { ProximityAudioEngine } from '../../audio/ProximityAudioEngine';
import { ROOM_DICTIONARY } from '../../../shared/i18n/roomI18n';
import {
  computeAudioProximityGain,
  STUDY_HUB_HEIGHT,
} from '../../../shared/simulation/RoomSimulation';
import type {
  CharacterId,
  InteractionId,
  Locale,
  PlayerRole,
  RoomEvent,
  RoomStateSnapshot,
  RoomSummary,
  SignatureVfxType,
  StickerId,
} from '../../../shared/types/multiplayer';
import type { RoomLobbyJoinPayload } from '../multiplayer/RoomLobbyModal';
const RoomLobbyModal = React.lazy(() =>
  import('../multiplayer/RoomLobbyModal').then((m) => ({ default: m.RoomLobbyModal }))
);
const RoomOverlayHUD = React.lazy(() =>
  import('../multiplayer/RoomOverlayHUD').then((m) => ({ default: m.RoomOverlayHUD }))
);
const FocusWindowOverlay = React.lazy(() =>
  import('../multiplayer/FocusWindowOverlay').then((m) => ({ default: m.FocusWindowOverlay }))
);
import { moatClient, type SanctuaryBookmark, type WorldRemixItem } from '../../services/moatClient';

const SanctuaryMoatDrawer = React.lazy(() =>
  import('../moat/SanctuaryMoatDrawer').then((m) => ({ default: m.SanctuaryMoatDrawer })),
);
import {
  FloatingSpiritBubbles,
  FloatingSpiritBubblesHandle,
} from '../multiplayer/FloatingSpiritBubbles';
import { CommunityRulesModal } from '../rules/CommunityRulesModal';

const CreatorControlPanel = React.lazy(() =>
  import('../admin/CreatorControlPanel').then((m) => ({ default: m.CreatorControlPanel }))
);
const AuthModal = React.lazy(() =>
  import('../auth/AuthModal').then((m) => ({ default: m.AuthModal }))
);
import {
  formatWorldSubtitle,
  getDefaultAtmosphereHour,
  parseSpaceConfig,
  QUALITY_TIER_STORAGE_KEY,
  readStoredQualityTier,
  supportsTimeOfDay,
  supportsWeather,
  type PhotoFilterMode,
  type WindChimeInteractiveSpace,
  type WindChimeMood,
} from './spaceViewerHelpers';
import { ControlsShortcutsPopover } from './ControlsShortcutsPopover';
import { LandmarksPopover } from './LandmarksPopover';
import { AtmospherePopover } from './AtmospherePopover';
import { ArtworkInspectorCard } from './ArtworkInspectorCard';
import { useWorldInteractiveControls } from '../../hooks/useWorldInteractiveControls';
import { WindChimePopover } from './WindChimePopover';
import { SessionRecapModal } from './SessionRecapModal';
import { TanzakuWishModal } from './TanzakuWishModal';
import { PhotoModeOverlay } from './PhotoModeOverlay';
import { WorldSwitcherPopover } from './WorldSwitcherPopover';
import { CameraRail } from './CameraRail';
import { MobileDockOverflowSheet } from './MobileDockOverflowSheet';
import { ViewerToastsAndEmbedPill } from './ViewerToastsAndEmbedPill';
import { MultiplayerCrowdShell } from '../multiplayer/MultiplayerCrowdShell';

interface SpaceViewerProps {
  slug: string;
  initialSpaceEntity?: SpaceEntity | null;
  onNavigate: (path: string, spaceEntity?: SpaceEntity | null) => void;
  embedMode?: boolean;
}

export const SpaceViewer: React.FC<SpaceViewerProps> = ({
  slug,
  initialSpaceEntity = null,
  onNavigate,
  embedMode = false,
}) => {
  const isCleanEmbedMode =
    embedMode ||
    (typeof window !== 'undefined' &&
      /(?:^|[?&])(embed|obs)=1(?:&|$)/i.test(window.location.search));
  const [showMoatDrawer, setShowMoatDrawer] = useState<boolean>(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const [moatXpToast, setMoatXpToast] = useState<string | null>(null);
  const [sessionRecap, setSessionRecap] = useState<{
    durationMin: number;
    earnedXp: number;
    streakDays: number;
    streakFreezeUsed: boolean;
    coStudiers: number;
  } | null>(null);
  const viewerRootRef = useRef<HTMLDivElement | null>(null);
  const wasNativeFullscreenRef = useRef<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SpaceEngine | null>(null);
  const cameraCtrlRef = useRef<CameraController | null>(null);
  const audioMgrRef = useRef<AudioManager | null>(null);

  const { user, logout } = useAuth();

  const normalizedSlug = (slug || '').trim().toLowerCase();
  const isBuiltIn = isKnownBuiltInSlug(normalizedSlug);

  const matchingInitial =
    initialSpaceEntity && initialSpaceEntity.slug.toLowerCase() === normalizedSlug
      ? {
        ...initialSpaceEntity,
        config: parseSpaceConfig(initialSpaceEntity.config) ?? initialSpaceEntity.config,
      }
      : null;

  const [resolvedSpaceEntity, setResolvedSpaceEntity] = useState<SpaceEntity | null>(matchingInitial);
  const resolvedSpaceEntityRef = useRef<SpaceEntity | null>(resolvedSpaceEntity);
  resolvedSpaceEntityRef.current = resolvedSpaceEntity;
  const [notFound, setNotFound] = useState<boolean>(false);
  const [checkingSlug, setCheckingSlug] = useState<boolean>(!isBuiltIn && !matchingInitial);
  const [activeSlug, setActiveSlug] = useState<string>(() => normalizeBuiltInSlug(normalizedSlug));
  const [activeSpace, setActiveSpace] = useState<ISpace | null>(null);
  const worldUi = useWorldInteractiveControls(activeSpace);

  useEffect(() => {
    if (!user || !activeSlug) return;
    moatClient.recordSpaceVisit(activeSlug).catch(() => {});
  }, [user, activeSlug]);

  // Register Service Worker & poll for unread alerts (triggers free Desktop/Mobile OS notifications!)
  useEffect(() => {
    if (!user || typeof window === 'undefined') return;
    moatClient.registerNotificationWorker();
    let cancelled = false;
    const poll = () => {
      if (document.hidden) return;
      moatClient.listNotifications().then(({ notifications, unreadCount }) => {
        if (cancelled) return;
        setUnreadNotifCount(unreadCount);
        for (const n of notifications) {
          if (!n.isRead && !seenNotifIdsRef.current.has(n.id)) {
            seenNotifIdsRef.current.add(n.id);
            moatClient.showOsNotification(n.title, n.body, n.actionUrl || '/');
          }
        }
      });
    };
    poll();
    const timer = window.setInterval(poll, 45_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [user]);

  // Apply shared ?remix=<slug> World Remix preset or ?room=<CODE> invite link once activeSpace is ready
  useEffect(() => {
    if (!activeSpace || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const inviteRoomCode = params.get('room')?.trim();
    if (inviteRoomCode && !sharedRoomHandledRef.current) {
      sharedRoomHandledRef.current = true;
      setSharedRoomCode(inviteRoomCode.toUpperCase());
      setShowRoomLobby(true);
    }
    const remixSlug = params.get('remix');
    if (!remixSlug) return;
    let cancelled = false;
    moatClient.getWorldRemix(remixSlug).then((rm) => {
      if (cancelled || !rm || rm.spaceSlug !== activeSlug) return;
      const pos = new THREE.Vector3(rm.position[0], rm.position[1], rm.position[2]);
      const look = computeLookAtFromYawPitch(pos, rm.yaw, rm.pitch);
      cameraCtrlRef.current?.teleportTo(pos, look, { preservePerch: true });
      setAtmosphereTime(rm.timeOfDay);
      setAtmosphereWeather(rm.weather);
      atmosphereTimeRef.current = rm.timeOfDay;
      atmosphereWeatherRef.current = rm.weather;
      engineRef.current?.setAtmosphereState({ timeOfDay: rm.timeOfDay, weather: rm.weather });
    });
    return () => {
      cancelled = true;
    };
  }, [activeSpace, activeSlug]);

  // Spatial 3D Attention Heatmap ping every 45s while tab is visible
  useEffect(() => {
    if (!activeSpace || typeof window === 'undefined') return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const cam = engineRef.current?.getCamera();
      if (!cam) return;
      moatClient.recordSpatialPing({
        spaceSlug: activeSlug,
        position: [cam.position.x, cam.position.y, cam.position.z],
        dwellSec: 45,
      });
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [activeSpace, activeSlug]);
  const [mapLoadProgress, setMapLoadProgress] = useState<SpaceLoadProgress | null>(null);
  const [customSpaceMeta, setCustomSpaceMeta] = useState<{
    title: string;
    subtitle: string;
    accent: string;
  } | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('first_person');
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(false);
  const [isDraggingView, setIsDraggingView] = useState<boolean>(false);
  const [isAutoPan360, setIsAutoPan360] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [currentTrack, setCurrentTrack] = useState<{
    url: string;
    title: string;
    rating: 'like' | 'dislike' | null;
    hasPlaylist: boolean;
  } | null>(null);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [volume, setVolume] = useState<number>(0.7);
  const [audioSuspended, setAudioSuspended] = useState<boolean>(false);
  const [activePois, setActivePois] = useState<IPointOfInterest[]>([]);
  const [showLandmarkPopover, setShowLandmarkPopover] = useState<boolean>(false);
  const [selectedPoiIndex, setSelectedPoiIndex] = useState<number | null>(null);
  const [isCinematicTour, setIsCinematicTour] = useState<boolean>(false);
  const [showAtmospherePopover, setShowAtmospherePopover] = useState<boolean>(false);
  const {
    atmosphereTime,
    setAtmosphereTime,
    atmosphereWeather,
    setAtmosphereWeather,
    qualityTier,
    setQualityTier,
    handleSelectTimePreset,
    handleSelectWeatherPreset,
    handleSelectQualityTier,
  } = useAtmosphereControls({
    initialSlug: normalizedSlug,
    activeSlug,
    audioMgrRef,
    engineRef,
  });
  const cinematicActivatedWanderRef = useRef<boolean>(false);
  const [isFullView, setIsFullView] = useState<boolean>(false);
  const [showCreatorPanel, setShowCreatorPanel] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const {
    elevationOffsetMeters,
    setElevationOffsetMeters,
    activeElevateDir,
    setActiveElevateDir,
    zoomPercent,
    setZoomPercent,
    handleElevateStart,
    handleElevateStop,
    handleResetElevation,
    handleZoomBy,
    handleResetZoom,
  } = useCameraElevationAndZoom({
    audioMgrRef,
    cameraCtrlRef,
    activeSpace,
  });
  const [cameraSpeedMultiplier, setCameraSpeedMultiplier] = useState<number>(1);

  // Virtual Spirit Meeting Room (Pixel Avatar + Multiplayer + SCAMPER) state
  const { locale: roomLocale, setLocale: handleRoomLocaleChange } = useLocale();
  const [showRoomLobby, setShowRoomLobby] = useState<boolean>(false);
  const [roomSnapshot, setRoomSnapshot] = useState<RoomStateSnapshot | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const [recentRoomEvents, setRecentRoomEvents] = useState<RoomEvent[]>([]);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [sharedRoomCode, setSharedRoomCode] = useState<string>('');
  const sharedRoomHandledRef = useRef<boolean>(false);

  const fetchLivePublicRooms = useCallback(() => {
    const wsUrl = (
      (import.meta as unknown as { env?: { VITE_ROOM_WS_URL?: string } }).env?.VITE_ROOM_WS_URL ?? ''
    ).trim();
    if (wsUrl) {
      try {
        const parsed = new URL(wsUrl);
        parsed.protocol = parsed.protocol === 'wss:' ? 'https:' : 'http:';
        parsed.pathname = '/rooms';
        parsed.search = '';
        fetch(parsed.toString())
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { rooms?: RoomSummary[] } | null) => {
            if (data && Array.isArray(data.rooms)) {
              setPublicRooms(data.rooms);
            }
          })
          .catch(() => {});
      } catch {
        // Fallback to WebSocket room list
      }
    }
    roomClientRef.current?.connect();
  }, []);

  useEffect(() => {
    if (showRoomLobby) {
      fetchLivePublicRooms();
    }
  }, [showRoomLobby, fetchLivePublicRooms]);
  const [roomAudioMuted, setRoomAudioMuted] = useState<boolean>(false);
  const [isAvatarFlying, setIsAvatarFlying] = useState<boolean>(false);
  const [isPetAutoWander, setIsPetAutoWander] = useState<boolean>(false);
  const [showSettingsPopover, setShowSettingsPopover] = useState<boolean>(false);
  const [showWorldSwitcher, setShowWorldSwitcher] = useState<boolean>(false);
  const [showControlsHelp, setShowControlsHelp] = useState<boolean>(false);
  const [showSanctuaryPopover, setShowSanctuaryPopover] = useState<boolean>(false);
  const [showMobileTopMenu, setShowMobileTopMenu] = useState<boolean>(false);
  const [showMobileDockMore, setShowMobileDockMore] = useState<boolean>(false);
  const [showDesktopMoreTools, setShowDesktopMoreTools] = useState<boolean>(false);
  const [viewerSettings, setViewerSettings] = useState<ViewerSettings>(() => loadViewerSettings());

  useViewerHudStyles();
  const vp = useViewportProfile();
  const isTouchUi = vp.isCoarsePointer || vp.isMobile;
  const supportsNativeFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.fullscreenEnabled) &&
    typeof HTMLElement !== 'undefined' &&
    typeof HTMLElement.prototype.requestFullscreen === 'function';

  const closeAllViewerPopovers = () => {
    setShowWorldSwitcher(false);
    setShowControlsHelp(false);
    setShowAtmospherePopover(false);
    setShowLandmarkPopover(false);
    setShowSanctuaryPopover(false);
    setShowSettingsPopover(false);
    setShowMobileTopMenu(false);
    setShowMobileDockMore(false);
    setShowDesktopMoreTools(false);
  };
  const viewerSettingsRef = useRef<ViewerSettings>(viewerSettings);
  const [roomErrorToast, setRoomErrorToast] = useState<string | null>(null);
  const [focusWindowOpen, setFocusWindowOpen] = useState<boolean>(false);
  const savedFocusStatusRef = useRef<string | undefined>(undefined);

  // Universal Map Intro & Community Rules modal state
  const [showMapIntro, setShowMapIntro] = useState<boolean>(false);
  const [activeIntroSpec, setActiveIntroSpec] = useState<MapIntroSpec | null>(null);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const introCleanupRef = useRef<(() => void) | null>(null);
  const lastStartedIntroSpaceRef = useRef<ISpace | null>(null);
  const skipInitialIntroForSpaceRef = useRef<ISpace | null>(null);
  const lastSavedSlugRef = useRef<string | null>(null);
  const atmosphereTimeRef = useRef<number>(atmosphereTime);
  const atmosphereWeatherRef = useRef<AtmosphereWeather>(atmosphereWeather);
  const elevationOffsetRef = useRef<number>(elevationOffsetMeters);

  atmosphereTimeRef.current = atmosphereTime;
  atmosphereWeatherRef.current = atmosphereWeather;
  elevationOffsetRef.current = elevationOffsetMeters;

  const persistCurrentMapState = (slugOverride?: string) => {
    const engine = engineRef.current;
    const targetSlug = slugOverride ?? engine?.getActiveSpace()?.slug ?? lastSavedSlugRef.current;
    if (!targetSlug) return;
    const cam = engine?.getCamera?.();
    const introActive = Boolean(engine?.isIntroActive?.());
    const payload: Parameters<typeof writePersistedMapState>[0] = {
      slug: targetSlug,
      atmosphereTime: atmosphereTimeRef.current,
      atmosphereWeather: atmosphereWeatherRef.current,
      elevationOffset: elevationOffsetRef.current,
      updatedAt: Date.now(),
    };
    if (cam && !introActive) {
      payload.position = [cam.position.x, cam.position.y, cam.position.z];
      const prevOrder = cam.rotation.order;
      if (prevOrder !== 'YXZ') {
        cam.rotation.reorder('YXZ');
      }
      payload.yaw = cam.rotation.y;
      payload.pitch = cam.rotation.x;
    }
    writePersistedMapState(payload);
  };

  // Wind Chime Sanctuary interactive state (Golden Hour mood, Tanzaku wish, Pond Lantern, Photo Mode)
  const [windChimeMood, setWindChimeMood] = useState<WindChimeMood>('sunset');
  const [showWishModal, setShowWishModal] = useState<boolean>(false);
  const [wishDraft, setWishDraft] = useState<string>('');
  const [windChimeToast, setWindChimeToast] = useState<string | null>(null);
  const [photoMode, setPhotoMode] = useState<boolean>(false);
  const [photoFilter, setPhotoFilter] = useState<PhotoFilterMode>('none');
  const [photoStamp, setPhotoStamp] = useState<boolean>(true);
  const pointerDownPosRef = useRef<{ x: number; y: number; pointerId: number; pointerType: string } | null>(null);
  const introDismissedAtRef = useRef<number>(0);
  const windChimeToastTimerRef = useRef<number | null>(null);
  const isWindChimeSanctuary = normalizeBuiltInSlug(activeSlug) === 'wind-chime-sanctuary';

  const roomClientRef = useRef<RoomClient | null>(null);
  const roomAudioRef = useRef<ProximityAudioEngine | null>(null);
  const avatarMgrRef = useRef<AvatarManager | null>(null);
  const ensureAvatarManagerAttachedRef = useRef<(() => AvatarManager | null) | null>(null);
  const bubblesRef = useRef<FloatingSpiritBubblesHandle | null>(null);
  const roomMoveTimerRef = useRef<number | null>(null);
  const latestRoomSnapRef = useRef<RoomStateSnapshot | null>(null);
  const latestLocalIdRef = useRef<string | null>(null);

  // Synchronize Full View state with native browser Fullscreen & F / Esc hotkeys (YouTube-style)
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const handleFullscreenChange = () => {
      if (document.fullscreenElement) {
        wasNativeFullscreenRef.current = true;
      } else if (wasNativeFullscreenRef.current) {
        wasNativeFullscreenRef.current = false;
        setIsFullView(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditing =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (showRulesModal) {
          setShowRulesModal(false);
          return;
        }
        if (showWishModal) {
          setShowWishModal(false);
          return;
        }
        if (photoMode) {
          setPhotoMode(false);
          return;
        }
        closeAllViewerPopovers();
        setIsFullView((prev) => {
          if (prev) {
            if (document.fullscreenElement) {
              void document.exitFullscreen?.().catch(() => { });
            }
            return false;
          }
          return prev;
        });
        return;
      }

      if (
        !isEditing &&
        !focusWindowOpen &&
        !showAuthModal &&
        !showCreatorPanel &&
        !showRoomLobby &&
        !showRulesModal &&
        !showWishModal &&
        !photoMode &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'f' || e.key === 'F')
      ) {
        e.preventDefault();
        setIsFullView((prev) => {
          const next = !prev;
          if (next) {
            closeAllViewerPopovers();
            if (!document.fullscreenElement) {
              void viewerRootRef.current?.requestFullscreen?.().catch(() => { });
            }
          } else if (document.fullscreenElement) {
            void document.exitFullscreen?.().catch(() => { });
          }
          return next;
        });
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [focusWindowOpen, showAuthModal, showCreatorPanel, showRoomLobby, showRulesModal, showWishModal, photoMode]);

  const clearIntroBannerLifecycle = () => {
    introCleanupRef.current?.();
    introCleanupRef.current = null;
  };

  const handleSkipIntro = () => {
    introDismissedAtRef.current = performance.now();
    clearIntroBannerLifecycle();
    engineRef.current?.skipActiveSpaceIntro?.();
    setShowMapIntro(false);
  };

  const startMapIntro = (spaceOverride?: ISpace) => {
    clearIntroBannerLifecycle();
    const engine = engineRef.current;
    const targetSpace = spaceOverride ?? activeSpace;
    if (!engine || !targetSpace || latestRoomSnapRef.current) {
      setShowMapIntro(false);
      setActiveIntroSpec(null);
      return;
    }

    lastStartedIntroSpaceRef.current = targetSpace;
    const spec = engine.startActiveSpaceIntro?.() ?? null;
    if (!spec) {
      setShowMapIntro(false);
      setActiveIntroSpec(null);
      return;
    }

    setActiveIntroSpec(spec);
    setShowMapIntro(true);

    const dismissIntro = () => {
      clearIntroBannerLifecycle();
      if (engineRef.current?.isIntroActive?.()) {
        engineRef.current.skipActiveSpaceIntro?.();
      }
      setShowMapIntro(false);
    };

    const handleIntroKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') {
        return;
      }
      dismissIntro();
    };

    const handleIntroPointerDown = () => {
      introDismissedAtRef.current = performance.now();
      dismissIntro();
    };

    const hideDelayMs = Math.max(500, Math.round(spec.durationSec * 1000) + 150);
    const bannerTimer = window.setTimeout(() => {
      clearIntroBannerLifecycle();
      setShowMapIntro(false);
    }, hideDelayMs);

    window.addEventListener('keydown', handleIntroKeyDown);
    window.addEventListener('pointerdown', handleIntroPointerDown);

    introCleanupRef.current = () => {
      window.clearTimeout(bannerTimer);
      window.removeEventListener('keydown', handleIntroKeyDown);
      window.removeEventListener('pointerdown', handleIntroPointerDown);
    };
  };

  // Universal Map Intro: Cinematic Fly-In + Editorial Glass Banner for all spaces
  useEffect(() => {
    if (!activeSpace) {
      lastStartedIntroSpaceRef.current = null;
      clearIntroBannerLifecycle();
      setShowMapIntro(false);
      setActiveIntroSpec(null);
      setShowWishModal(false);
      setPhotoMode(false);
      return;
    }

    if (normalizeBuiltInSlug(activeSpace.slug) === 'wind-chime-sanctuary') {
      const wcSpace = activeSpace as unknown as WindChimeInteractiveSpace;
      const currentMood = wcSpace.getAtmosphereMood?.() ?? 'sunset';
      setWindChimeMood(currentMood);
    } else {
      setShowWishModal(false);
      setPhotoMode(false);
    }

    if (latestRoomSnapRef.current) {
      clearIntroBannerLifecycle();
      setShowMapIntro(false);
      return;
    }

    const mountedSpace = activeSpace;
    if (
      lastStartedIntroSpaceRef.current !== mountedSpace &&
      skipInitialIntroForSpaceRef.current !== mountedSpace
    ) {
      startMapIntro(mountedSpace);
    }
    return () => {
      if (lastStartedIntroSpaceRef.current === mountedSpace) {
        clearIntroBannerLifecycle();
      }
    };
  }, [activeSpace]);

  // Continuously persist active map slug, camera position/orientation & atmosphere so reload stays in place
  useEffect(() => {
    if (!activeSpace || typeof window === 'undefined') return;
    const flushState = () => {
      persistCurrentMapState(activeSpace.slug);
    };
    const handleVisibilityChange = () => {
      if (document.hidden) flushState();
    };
    const intervalId = window.setInterval(flushState, 1500);
    window.addEventListener('beforeunload', flushState);
    window.addEventListener('pagehide', flushState);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('beforeunload', flushState);
      window.removeEventListener('pagehide', flushState);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushState();
    };
  }, [activeSpace]);

  useEffect(() => {
    return () => {
      if (windChimeToastTimerRef.current !== null) {
        window.clearTimeout(windChimeToastTimerRef.current);
      }
    };
  }, []);

  // Manage RoomClient + ProximityAudioEngine lifecycle
  useEffect(() => {
    const client = new RoomClient();
    const audio = new ProximityAudioEngine();
    roomClientRef.current = client;
    roomAudioRef.current = audio;
    const tmpFocusAnchor = new THREE.Vector3();

    let lastReactSnapAt = 0;
    let lastReactPlayerCount = -1;
    let lastReactMetaKey = '';

    const getProximityGainAt = (
      pos: [number, number, number],
      cachedLocalPos?: [number, number] | null
    ): number => {
      if (cachedLocalPos) {
        const dist = Math.hypot(pos[0] - cachedLocalPos[0], pos[2] - cachedLocalPos[1]);
        return computeAudioProximityGain(dist);
      }
      const snap = latestRoomSnapRef.current;
      const pid = latestLocalIdRef.current;
      const localPlayer = snap?.players.find((p) => p.id === pid);
      const refPos = avatarMgrRef.current?.getLocalPlayerPosition();
      const lx = refPos ? refPos.x : localPlayer?.pos[0] ?? pos[0];
      const lz = refPos ? refPos.z : localPlayer?.pos[2] ?? pos[2];
      const dist = Math.hypot(pos[0] - lx, pos[2] - lz);
      return computeAudioProximityGain(dist);
    };

    const unsubSnap = client.onSnapshot((snap, pid) => {
      latestRoomSnapRef.current = snap;
      latestLocalIdRef.current = pid;
      const focusCtrl = cameraCtrlRef.current;
      if (focusCtrl && focusCtrl.mode === 'focus_window') {
        const me = snap.players.find((p) => p.id === pid);
        if (me?.studying) {
          tmpFocusAnchor.set(me.pos[0], me.pos[1] + 1.5, me.pos[2]);
          focusCtrl.setFocusAnchor(tmpFocusAnchor);
        }
      }
      audio.setSilentMode(snap.silentMode);
      const activeScene = engineRef.current?.scene;
      let mgr = avatarMgrRef.current;
      if (activeScene && (!mgr || mgr.isDisposed() || mgr.getScene() !== activeScene)) {
        mgr = ensureAvatarManagerAttachedRef.current?.() ?? null;
      }
      mgr?.syncSnapshot(snap, pid);

      // Keep 3D AvatarManager at full tick rate, but throttle React HUD/Bubble re-renders
      // in large crowds (>40 players) unless structural room state changed.
      const nowMs = performance.now();
      const isCrowd = snap.players.length > 40;
      const metaKey = `${pid ?? ''}|${snap.silentMode}|${snap.roleSwapMode}|${snap.magnifyEmotes}|${snap.votingZone.active}|${snap.combineOffers.length}|${snap.stickers.length}|${Boolean(snap.microEvent)}`;
      const structuralChange =
        snap.players.length !== lastReactPlayerCount || metaKey !== lastReactMetaKey;
      if (!isCrowd || structuralChange || nowMs - lastReactSnapAt >= 300) {
        lastReactSnapAt = nowMs;
        lastReactPlayerCount = snap.players.length;
        lastReactMetaKey = metaKey;
        setRoomSnapshot(snap);
        setLocalPlayerId(pid);
      }
    });

    const unsubEvents = client.onEvents((events) => {
      avatarMgrRef.current?.handleRoomEvents(events);
      setRecentRoomEvents(events);

      const snap = latestRoomSnapRef.current;
      const pid = latestLocalIdRef.current;
      const refPos = avatarMgrRef.current?.getLocalPlayerPosition();
      let cachedLocalXZ: [number, number] | null = null;
      if (refPos) {
        cachedLocalXZ = [refPos.x, refPos.z];
      } else if (snap && pid) {
        const lp = snap.players.find((p) => p.id === pid);
        if (lp) cachedLocalXZ = [lp.pos[0], lp.pos[2]];
      }

      let boopSoundsPlayed = 0;
      for (const ev of events) {
        if (ev.type === 'boop') {
          if (boopSoundsPlayed < 3) {
            boopSoundsPlayed += 1;
            audio.playBoop(getProximityGainAt(ev.pos, cachedLocalXZ));
          }
        } else if (ev.type === 'domino') {
          const target = snap?.players.find((p) => p.id === ev.targetId);
          audio.playDomino(target ? getProximityGainAt(target.pos, cachedLocalXZ) : 0.7);
        } else if (ev.type === 'map_combo') {
          audio.playComboFanfare(ev.comboKey);
        } else if (ev.type === 'micro_event_claim') {
          audio.playMicroEventClaim();
        } else if (ev.type === 'interaction') {
          if (ev.playerId !== pid) {
            audio.playInteractionSfx(ev.interactionId, getProximityGainAt(ev.pos, cachedLocalXZ));
          }
        }
      }
    });

    const unsubRooms = client.onPublicRooms((rooms) => {
      setPublicRooms(rooms);
    });

    const unsubErr = client.onError((err) => {
      setRoomErrorToast(err.message);
      window.setTimeout(() => {
        setRoomErrorToast((prev) => (prev === err.message ? null : prev));
      }, 3200);
    });

    return () => {
      unsubSnap();
      unsubEvents();
      unsubRooms();
      unsubErr();
      if (roomMoveTimerRef.current !== null) {
        window.clearInterval(roomMoveTimerRef.current);
        roomMoveTimerRef.current = null;
      }
      client.dispose();
      audio.dispose();
      roomClientRef.current = null;
      roomAudioRef.current = null;
    };
  }, []);

  const applyViewerSettingsNow = (next: ViewerSettings) => {
    viewerSettingsRef.current = next;
    saveViewerSettings(next);

    const ctrl = cameraCtrlRef.current;
    if (ctrl) {
      ctrl.setCameraSpeedMultiplier(next.cameraSpeed);
      ctrl.setLookSensitivityMultiplier(next.lookSensitivity);
      ctrl.setInvertY(next.invertY);
      ctrl.setThirdPersonDistance(next.thirdPersonDistance);
      ctrl.setAutoPanSpeedMultiplier(next.autoPanSpeed);
    }

    const mgr = avatarMgrRef.current;
    if (mgr) {
      mgr.setPetSpeedMultiplier(next.petSpeed);
    }
  };

  // Keep controllers synced on mount/settings updates
  useEffect(() => {
    applyViewerSettingsNow(viewerSettings);
  }, [viewerSettings]);

  // Poll camera elevation & long-hold speed multiplier for HUD display, and clear hold input on window blur
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncTimer = window.setInterval(() => {
      const ctrl = cameraCtrlRef.current;
      if (!ctrl) return;
      const nextOffset = Math.round(ctrl.getElevationOffset() * 10) / 10;
      const nextMult = Math.round(ctrl.getSpeedMultiplier() * 10) / 10;
      const nextZoom = ctrl.getZoomPercent();
      setElevationOffsetMeters((prev) => (prev === nextOffset ? prev : nextOffset));
      setCameraSpeedMultiplier((prev) => (prev === nextMult ? prev : nextMult));
      setZoomPercent((prev) => (prev === nextZoom ? prev : nextZoom));
    }, 120);

    const handleBlur = () => {
      setActiveElevateDir(0);
      cameraCtrlRef.current?.setVerticalControl(0);
    };

    window.addEventListener('blur', handleBlur);
    return () => {
      window.clearInterval(syncTimer);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Resolve DB space entity for custom/non-built-in slugs before mounting WebGL
  useEffect(() => {
    if (
      initialSpaceEntity &&
      initialSpaceEntity.slug.toLowerCase() === normalizedSlug
    ) {
      const parsedCfg = parseSpaceConfig(initialSpaceEntity.config) ?? initialSpaceEntity.config;
      setResolvedSpaceEntity((prev) =>
        prev && prev.id === initialSpaceEntity.id && prev.slug === initialSpaceEntity.slug
          ? prev
          : { ...initialSpaceEntity, config: parsedCfg }
      );
      setNotFound(false);
      setCheckingSlug(false);
      return;
    }

    if (isBuiltIn) {
      setResolvedSpaceEntity(null);
      setNotFound(false);
      setCheckingSlug(false);
      return;
    }

    let cancelled = false;
    const abortController = new AbortController();
    const timeoutId = window.setTimeout(() => abortController.abort(), 10_000);
    setCheckingSlug(true);
    fetch(`/api/spaces/${encodeURIComponent(normalizedSlug)}`, {
      credentials: 'same-origin',
      signal: abortController.signal,
    })
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (data?.space) {
          const parsedCfg = parseSpaceConfig(data.space.config) ?? data.space.config;
          setResolvedSpaceEntity({ ...data.space, config: parsedCfg });
          setNotFound(false);
        } else {
          setNotFound(true);
        }
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (!cancelled) setCheckingSlug(false);
      });

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [normalizedSlug, isBuiltIn, initialSpaceEntity]);

  // Mount WebGL SpaceEngine, CameraController, and AudioManager
  useEffect(() => {
    if (checkingSlug || notFound) return;
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    const remoteConfigAbort = new AbortController();
    let engine: SpaceEngine | null = null;
    let cameraController: CameraController | null = null;
    let audioManager: AudioManager | null = null;

    const currentSpaceEntity = resolvedSpaceEntityRef.current;
    const targetConfig = parseSpaceConfig(currentSpaceEntity?.config);

    const mountWithSpace = (initialSpace: ISpace) => {
      if (disposed) return;

      audioManager = new AudioManager();
      engine = new SpaceEngine(container, { audioManager });
      cameraController = new CameraController(engine.getCamera(), engine.getRenderer().domElement, {
        initialMode: 'first_person',
      });
      const initialSettings = viewerSettingsRef.current;
      cameraController.setCameraSpeedMultiplier(initialSettings.cameraSpeed);
      cameraController.setLookSensitivityMultiplier(initialSettings.lookSensitivity);
      cameraController.setInvertY(initialSettings.invertY);
      cameraController.setThirdPersonDistance(initialSettings.thirdPersonDistance);
      cameraController.setAutoPanSpeedMultiplier(initialSettings.autoPanSpeed);

      engine.cameraController = cameraController;
      engine.audioManager = audioManager;
      engine.onLoadProgress = (prog) => {
        if (!disposed) setMapLoadProgress(prog);
      };

      engineRef.current = engine;
      cameraCtrlRef.current = cameraController;
      audioMgrRef.current = audioManager;

      setAudioSuspended(audioManager.isSuspended());

      cameraController.onModeChange = (nextMode) => {
        if (!disposed) setCameraMode(nextMode);
      };

      cameraController.onLockChange = (locked) => {
        if (!disposed) setIsPointerLocked(locked);
      };

      cameraController.onDragChange = (dragging) => {
        if (!disposed) setIsDraggingView(dragging);
      };

      cameraController.onAutoPanChange = (active) => {
        if (!disposed) setIsAutoPan360(active);
      };

      cameraController.onCinematicModeChange = (active) => {
        if (!disposed) {
          setIsCinematicTour(active);
          engine?.setCinematicLetterbox(active ? 1.0 : 0.0);
        }
      };

      audioManager.onStateChange = () => {
        if (!disposed && audioManager) {
          setIsMuted(audioManager.isMuted());
          setIsLooping(audioManager.isLooping);
          setVolume(audioManager.getVolume());
          setAudioSuspended(audioManager.isSuspended());
          setCurrentTrack(audioManager.getCurrentTrack());
        }
      };

      engine.onSpaceSwitched = (nextSlug, nextSpace) => {
        if (!disposed && cameraController && audioManager) {
          if (roomMoveTimerRef.current !== null) {
            window.clearInterval(roomMoveTimerRef.current);
            roomMoveTimerRef.current = null;
          }
          if (latestRoomSnapRef.current) {
            roomClientRef.current?.leaveRoom();
            latestRoomSnapRef.current = null;
            latestLocalIdRef.current = null;
            setRoomSnapshot(null);
            setLocalPlayerId(null);
          }
          engine?.detachAvatarManager();
          avatarMgrRef.current = null;
          setFocusWindowOpen(false);
          savedFocusStatusRef.current = undefined;
          cameraController.setFollowTarget(null);
          if (
            cameraController.mode === 'third_person' ||
            cameraController.mode === 'focus_window'
          ) {
            cameraController.setMode('first_person', 0);
            setCameraMode('first_person');
          }
          cameraController.setAutoPan360(false);
          cameraController.setCinematicMode(false);
          let initialAerialOffset = 0;
          if (nextSpace && typeof nextSpace.getGroundHeight === 'function') {
            const nextSpawn = nextSpace.getSpawnPoint?.();
            if (nextSpawn) {
              const groundH = nextSpace.getGroundHeight(nextSpawn.position.x, nextSpawn.position.z);
              const fpv = cameraController.getFPVController();
              const diff = nextSpawn.position.y - (groundH + fpv.eyeHeight);
              if (diff > 0.5) {
                initialAerialOffset = diff;
              }
            }
          }
          if (initialAerialOffset > 0) {
            cameraController.getFPVController().setElevationOffset(initialAerialOffset, nextSpace);
          } else {
            cameraController.resetElevation();
          }
          engine?.setCinematicLetterbox(0.0);
          cinematicActivatedWanderRef.current = false;
          setIsCinematicTour(false);
          setActiveElevateDir(0);
          setElevationOffsetMeters(initialAerialOffset);
          setCameraSpeedMultiplier(1);
          closeAllViewerPopovers();
          const nextDefaultHour = getDefaultAtmosphereHour(nextSlug);
          setAtmosphereTime(nextDefaultHour);
          setAtmosphereWeather('clear');
          atmosphereTimeRef.current = nextDefaultHour;
          atmosphereWeatherRef.current = 'clear';
          elevationOffsetRef.current = initialAerialOffset;

          const prevSlug = lastSavedSlugRef.current;
          const isDifferentMap =
            !prevSlug || normalizeMapSessionSlug(prevSlug) !== normalizeMapSessionSlug(nextSlug);
          lastSavedSlugRef.current = nextSlug;

          // Keep browser URL synchronized with the active map so reload never snaps back to a previous map
          if (typeof window !== 'undefined') {
            const targetPath = `/space/${encodeURIComponent(nextSlug)}`;
            if (window.location.pathname !== targetPath) {
              try {
                window.history.replaceState(
                  {},
                  '',
                  `${targetPath}${window.location.search}${window.location.hash}`
                );
              } catch { /* ignore history API restrictions */ }
            }
          }

          setActiveSlug(nextSlug);
          setActiveSpace(nextSpace);
          if (isDifferentMap) {
            skipInitialIntroForSpaceRef.current = null;
            startMapIntro(nextSpace);
          } else {
            skipInitialIntroForSpaceRef.current = nextSpace;
            lastStartedIntroSpaceRef.current = nextSpace;
          }
          writePersistedMapState({
            slug: nextSlug,
            atmosphereTime: nextDefaultHour,
            atmosphereWeather: 'clear',
            elevationOffset: 0,
            updatedAt: Date.now(),
          });
          setActivePois(nextSpace.getPointsOfInterest());
          setSelectedPoiIndex(null);
          if (!findBuiltInSpace(nextSlug)) {
            const nextCfg = nextSpace.config ?? null;
            const fmtLabel = nextCfg?.assetFormat ? nextCfg.assetFormat.toUpperCase() : '3D';
            setCustomSpaceMeta({
              title: nextSpace.name,
              subtitle: `Custom ${fmtLabel} Space • WebGL2 ACES`,
              accent: fmtLabel === 'GLB' ? '#fbbf24' : '#60a5fa',
            });
          } else {
            setCustomSpaceMeta(null);
          }
          const cfg = nextSpace.config ?? null;
          if (cfg?.audio?.defaultVolume !== undefined) {
            setVolume(cfg.audio.defaultVolume);
          }
          setAudioSuspended(audioManager.isSuspended());
        }
      };

      if (typeof window !== 'undefined') {
        const w = window as any;
        w.spaceEngine = engine;
        w.__spaceEngine = engine;
        w.__spaceEngineDisposed = false;
        w.cameraController = cameraController;
        w.__cameraController = cameraController;
        w.audioManager = audioManager;
        w.__audioManager = audioManager;
        w.__audioContext = audioManager.getAudioContext();
        w.__threeRenderer = engine.getRenderer();
        w.__threeCamera = engine.getCamera();
        w.__createPixelContactSheetDataUrl = createPixelContactSheetDataUrl;
      }

      const activeEngine = engine;
      const activeAudio = audioManager;
      const savedTier = readStoredQualityTier();
      if (savedTier) {
        activeEngine.setQualityTier(savedTier);
      }

      activeEngine.loadSpace(initialSpace, targetConfig).then(() => {
        if (disposed) return;
        const spaceTier = initialSpace.getQualityTier?.();
        if (!savedTier && spaceTier) {
          setQualityTier(spaceTier);
        }
        setActiveSlug(initialSpace.slug);
        setActiveSpace(initialSpace);
        setActivePois(initialSpace.getPointsOfInterest());
        setSelectedPoiIndex(null);
        setShowLandmarkPopover(false);
        if (!findBuiltInSpace(initialSpace.slug) && currentSpaceEntity) {
          const fmtLabel = targetConfig?.assetFormat ? targetConfig.assetFormat.toUpperCase() : '3D';
          setCustomSpaceMeta({
            title: currentSpaceEntity.name || initialSpace.name,
            subtitle: `Custom ${fmtLabel} Space • WebGL2 ACES`,
            accent: fmtLabel === 'GLB' ? '#fbbf24' : '#60a5fa',
          });
        } else {
          setCustomSpaceMeta(null);
        }

        const persisted = readPersistedMapState();
        const shouldPlayIntro = shouldPlayIntroOnLoad(initialSpace.slug, persisted);
        lastSavedSlugRef.current = initialSpace.slug;

        if (!shouldPlayIntro) {
          // Same map reload: skip intro fly-in and restore saved camera & atmosphere state
          skipInitialIntroForSpaceRef.current = initialSpace;
          lastStartedIntroSpaceRef.current = initialSpace;

          if (persisted?.position) {
            const bounds = initialSpace.getWanderBounds();
            const isStaleFallenPos =
              Boolean(initialSpace.freeFloatWorld) && persisted.position[1] < -350;
            if (
              !isStaleFallenPos &&
              isRestorablePosition(persisted.position, bounds.center, bounds.radius)
            ) {
              const savedPos = new THREE.Vector3(
                persisted.position[0],
                persisted.position[1],
                persisted.position[2]
              );
              const savedYaw = persisted.yaw ?? 0;
              const savedPitch = persisted.pitch ?? 0;
              const savedLookAt = computeLookAtFromYawPitch(savedPos, savedYaw, savedPitch);
              cameraController?.teleportTo(savedPos, savedLookAt, { preservePerch: true });
              if (initialSpace.freeFloatWorld && cameraController) {
                const fpv = cameraController.getFPVController();
                const gh = initialSpace.getGroundHeight(savedPos.x, savedPos.z);
                const aerialOffset = Math.max(0, savedPos.y - (gh + fpv.eyeHeight));
                fpv.setElevationOffset(aerialOffset, initialSpace);
                setElevationOffsetMeters(aerialOffset);
                elevationOffsetRef.current = aerialOffset;
              }
            }
          }
          if (
            !initialSpace.freeFloatWorld &&
            typeof persisted?.elevationOffset === 'number' &&
            persisted.elevationOffset !== 0
          ) {
            cameraController?.resetElevation();
            cameraController?.nudgeElevation(persisted.elevationOffset, initialSpace);
            setElevationOffsetMeters(persisted.elevationOffset);
            elevationOffsetRef.current = persisted.elevationOffset;
          }
          if (persisted?.atmosphereTime !== undefined || persisted?.atmosphereWeather !== undefined) {
            const restoredHour = persisted.atmosphereTime ?? getDefaultAtmosphereHour(initialSpace.slug);
            const restoredWeather = persisted.atmosphereWeather ?? 'clear';
            setAtmosphereTime(restoredHour);
            setAtmosphereWeather(restoredWeather);
            atmosphereTimeRef.current = restoredHour;
            atmosphereWeatherRef.current = restoredWeather;
            activeEngine.setAtmosphereState({ timeOfDay: restoredHour, weather: restoredWeather });
          }
        } else {
          skipInitialIntroForSpaceRef.current = null;
          startMapIntro(initialSpace);
        }

        persistCurrentMapState(initialSpace.slug);
        if (activeEngine.isIntroActive()) {
          try {
            initialSpace.render(activeEngine.getRenderer(), activeEngine.getCamera());
          } catch { }
        }
        activeEngine.start();

        const cfg = initialSpace.config ?? null;
        if (cfg?.audio) {
          setVolume(cfg.audio.defaultVolume ?? 0.7);
          activeAudio.loadAndPlay(cfg.audio);
          setAudioSuspended(activeAudio.isSuspended());
        }

        if (isBuiltIn && !targetConfig) {
          fetch(`/api/spaces/${encodeURIComponent(initialSpace.id)}`, {
            credentials: 'same-origin',
            signal: remoteConfigAbort.signal,
          })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
              if (disposed || !data?.space?.config) return;
              const remoteConfig = parseSpaceConfig(data.space.config);
              if (!remoteConfig) return;
              if (activeEngine.getActiveSpace() === initialSpace) {
                const currentCfg = initialSpace.config ?? null;
                const isSameConfig =
                  currentCfg != null &&
                  JSON.stringify(remoteConfig) === JSON.stringify(currentCfg);
                if (!isSameConfig) {
                  initialSpace.updateConfig(remoteConfig, true);
                }
                if (remoteConfig?.audio?.defaultVolume !== undefined) {
                  activeAudio.setVolume(remoteConfig.audio.defaultVolume);
                  setVolume(remoteConfig.audio.defaultVolume);
                }
              }
            })
            .catch(() => { });
        }
      });
    };

    const fastSpace = SpaceEngine.createSpaceSyncIfFast(normalizedSlug, targetConfig);
    if (fastSpace) {
      mountWithSpace(fastSpace);
    } else {
      const catalog = findBuiltInSpace(normalizedSlug);
      setMapLoadProgress({
        active: true,
        slug: normalizedSlug,
        name: currentSpaceEntity?.name || catalog?.viewerTitle || catalog?.name || normalizedSlug,
        subtitle: catalog?.viewerSubtitle,
        accentColor: catalog?.accentColor,
        gradient: catalog?.gradient,
        phase: 'fetching',
        percent: 14,
        requestId: 0,
      });
      const spaceArg = currentSpaceEntity
        ? {
          id: currentSpaceEntity.id,
          slug: currentSpaceEntity.slug,
          name: currentSpaceEntity.name,
          config: targetConfig,
        }
        : normalizedSlug;
      SpaceEngine.createSpaceForConfig(spaceArg, targetConfig).then((initialSpace) => {
        mountWithSpace(initialSpace);
      });
    }

    return () => {
      disposed = true;
      remoteConfigAbort.abort();
      setMapLoadProgress(null);
      if (roomMoveTimerRef.current !== null) {
        window.clearInterval(roomMoveTimerRef.current);
        roomMoveTimerRef.current = null;
      }
      if (latestRoomSnapRef.current) {
        roomClientRef.current?.leaveRoom();
        latestRoomSnapRef.current = null;
        latestLocalIdRef.current = null;
        setRoomSnapshot(null);
        setLocalPlayerId(null);
        setRecentRoomEvents([]);
        setIsAvatarFlying(false);
      }
      avatarMgrRef.current = null;
      cameraController?.dispose();
      audioManager?.dispose();
      engine?.dispose();
      engineRef.current = null;
      cameraCtrlRef.current = null;
      audioMgrRef.current = null;
      setIsPointerLocked(false);
      setIsDraggingView(false);
      setIsAutoPan360(false);
      setIsCinematicTour(false);
      setShowAtmospherePopover(false);
      setActiveElevateDir(0);
      setElevationOffsetMeters(0);
      setCameraSpeedMultiplier(1);
    };
  }, [checkingSlug, notFound, normalizedSlug, isBuiltIn, resolvedSpaceEntity?.id ?? null]);

  const hasBlockingMobileOverlay =
    showRoomLobby ||
    showCreatorPanel ||
    showAuthModal ||
    showRulesModal ||
    showWishModal ||
    showWorldSwitcher ||
    showControlsHelp ||
    showAtmospherePopover ||
    showLandmarkPopover ||
    showSanctuaryPopover ||
    showSettingsPopover ||
    showMobileTopMenu ||
    showMobileDockMore;

  const showMobileTouchControls =
    !notFound &&
    !checkingSlug &&
    vp.isCoarsePointer &&
    !isFullView &&
    !photoMode &&
    !focusWindowOpen &&
    !hasBlockingMobileOverlay &&
    (cameraMode === 'first_person' || cameraMode === 'third_person');

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setExternalTouchMoveOnly?.(showMobileTouchControls);
    if (!showMobileTouchControls) {
      engine.setTouchMoveVector?.(0, 0, false);
      engine.setTouchVertical?.(0);
    }
    return () => {
      engine.setExternalTouchMoveOnly?.(false);
      engine.setTouchMoveVector?.(0, 0, false);
      engine.setTouchVertical?.(0);
    };
  }, [showMobileTouchControls, activeSpace]);

  if (notFound) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'radial-gradient(circle at 50% 30%, #1e293b 0%, #020617 100%)',
          color: '#f8fafc',
          padding: vp.isMobile ? '1.25rem' : '2rem',
          textAlign: 'center',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '460px',
            background: 'rgba(15, 23, 42, 0.85)',
            border: '1px solid rgba(148, 163, 184, 0.2)',
            borderRadius: '20px',
            padding: vp.isMobile ? '1.75rem 1.25rem' : '2.5rem 2rem',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
          }}
        >
          <h1 style={{ margin: '0 0 0.75rem', fontSize: '1.65rem', color: '#fbbf24' }}>
            404 - Space Not Found (Không tìm thấy không gian)
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '1.75rem' }}>
            The surreal space slug <code>{slug}</code> does not exist in the gallery.
          </p>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            style={{
              display: 'inline-block',
              padding: '0.75rem 1.5rem',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
              color: '#0f172a',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Home / Quay lại
          </a>
        </div>
      </div>
    );
  }

  const handleToggleMode = () => {
    const ctrl = cameraCtrlRef.current;
    if (!ctrl) return;
    audioMgrRef.current?.resume();
    ctrl.getFPVController().setElevatedPerch(null);
    const nextMode: CameraMode = ctrl.mode === 'first_person' ? 'auto_wander' : 'first_person';
    ctrl.setMode(nextMode, 2.0);
    setCameraMode(nextMode);
  };

  const handleToggleAutoPan = () => {
    const ctrl = cameraCtrlRef.current;
    if (!ctrl) return;
    audioMgrRef.current?.resume();
    const next = ctrl.toggleAutoPan360();
    setIsAutoPan360(next);
  };

  const handleTogglePointerLock = () => {
    const ctrl = cameraCtrlRef.current;
    if (!ctrl) return;
    audioMgrRef.current?.resume();
    if (ctrl.isPointerLocked()) {
      ctrl.unlockPointer();
    } else {
      ctrl.lockPointer();
      telemetryClient.trackFeatureUse('pointer_lock_360', activeSlug);
    }
  };

  const handleToggleMute = () => {
    const mgr = audioMgrRef.current;
    if (!mgr) return;
    mgr.resume();
    const nextMuted = !mgr.isMuted();
    mgr.setMute(nextMuted);
    setIsMuted(nextMuted);
    setAudioSuspended(mgr.isSuspended());
  };

  const handleToggleLoop = () => {
    const mgr = audioMgrRef.current;
    if (!mgr) return;
    mgr.resume();
    const nextLoop = !mgr.isLooping;
    mgr.setLoop(nextLoop);
    setIsLooping(nextLoop);
    setAudioSuspended(mgr.isSuspended());
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    const mgr = audioMgrRef.current;
    if (mgr) {
      mgr.resume();
      mgr.setVolume(val);
      setAudioSuspended(mgr.isSuspended());
    }
  };

  const handleSwitchSpace = (targetSlug: string) => {
    const engine = engineRef.current;
    audioMgrRef.current?.resume();
    if (
      targetSlug === activeSlug &&
      (!mapLoadProgress || !mapLoadProgress.active || mapLoadProgress.phase === 'ready')
    ) {
      return;
    }
    if (activeSlug && targetSlug && targetSlug !== activeSlug) {
      telemetryClient.trackMapTransition(activeSlug, targetSlug);
    }
    if (latestRoomSnapRef.current || avatarMgrRef.current) {
      handleLeaveSpiritRoom();
    }
    try {
      const active = document.activeElement as HTMLElement | null;
      if (active && active !== containerRef.current && active !== document.body) {
        active.blur();
      }
    } catch { }
    if (engine) {
      engine.switchSpace(targetSlug);
    } else {
      onNavigate(`/space/${targetSlug}`);
    }
  };

  const handleToggleCinematicTour = () => {
    const ctrl = cameraCtrlRef.current;
    const engine = engineRef.current;
    if (!ctrl) return;
    audioMgrRef.current?.resume();

    if (!isCinematicTour) {
      ctrl.getFPVController().setElevatedPerch(null);
      cinematicActivatedWanderRef.current = ctrl.mode !== 'auto_wander';
      ctrl.setCinematicMode(true);
      if (ctrl.mode !== 'auto_wander') {
        ctrl.setMode('auto_wander', 2.0);
        setCameraMode('auto_wander');
      }
      engine?.setCinematicLetterbox(1.0);
      setIsCinematicTour(true);
      telemetryClient.trackFeatureUse('cinematic_tour', activeSlug);
    } else {
      ctrl.setCinematicMode(false);
      engine?.setCinematicLetterbox(0.0);
      if (cinematicActivatedWanderRef.current && ctrl.mode === 'auto_wander') {
        ctrl.setMode('first_person', 1.5);
        setCameraMode('first_person');
      }
      cinematicActivatedWanderRef.current = false;
      setIsCinematicTour(false);
    }
  };

  const handleToggleFullView = () => {
    if (focusWindowOpen) return;
    audioMgrRef.current?.resume();
    setIsFullView((prev) => {
      const next = !prev;
      if (next) {
        telemetryClient.trackFeatureUse('full_view', activeSlug);
        closeAllViewerPopovers();
        setShowCreatorPanel(false);
        setShowAuthModal(false);
        if (typeof document !== 'undefined' && !document.fullscreenElement) {
          void viewerRootRef.current?.requestFullscreen?.().catch(() => { });
        }
      } else if (typeof document !== 'undefined' && document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => { });
      }
      return next;
    });
  };

  const handleSelectLandmark = (poi: IPointOfInterest, index: number) => {
    const mgr = audioMgrRef.current;
    mgr?.resume();

    const engine = engineRef.current;
    const cameraCtrl = cameraCtrlRef.current;
    if (!engine || !cameraCtrl) return;

    cinematicActivatedWanderRef.current = false;
    cameraCtrl.teleportTo(
      poi.position,
      poi.lookAt ?? new THREE.Vector3(0, poi.position.y, 0),
      {
        preservePerch: true,
        poiIndex: index,
        switchToFirstPerson: true,
      }
    );
    setCameraMode(cameraCtrl.mode);
    setElevationOffsetMeters(0);
    telemetryClient.trackFeatureUse('poi_teleport', activeSlug, { poiIndex: index });
    if (user && poi.name) {
      moatClient.stampLandmark(activeSlug, poi.name).then((res) => {
        if (res?.newlyStamped) {
          setMoatXpToast(`🏛️ Đã đóng dấu "${poi.name}" vào Hộ Chiếu (+15 XP)`);
          window.setTimeout(() => setMoatXpToast(null), 3200);
        }
      });
    }

    setSelectedPoiIndex(index);
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setShowLandmarkPopover(false);
    }
  };

  const poiSections: Array<{
    region: string | null;
    items: Array<{ poi: IPointOfInterest; index: number }>;
  }> = [];
  if (activePois.some((p) => Boolean(p.region))) {
    const byRegion = new Map<string, Array<{ poi: IPointOfInterest; index: number }>>();
    activePois.forEach((poi, index) => {
      const regionKey = poi.region || 'Địa danh khác';
      let bucket = byRegion.get(regionKey);
      if (!bucket) {
        bucket = [];
        byRegion.set(regionKey, bucket);
        poiSections.push({ region: regionKey, items: bucket });
      }
      bucket.push({ poi, index });
    });
  } else if (activePois.length > 0) {
    poiSections.push({
      region: null,
      items: activePois.map((poi, index) => ({ poi, index })),
    });
  }

  const builtInMeta = findBuiltInSpace(activeSlug);
  const currentMeta =
    (builtInMeta
      ? {
        title: builtInMeta.viewerTitle,
        subtitle: formatWorldSubtitle(
          builtInMeta.slug,
          builtInMeta.viewerSubtitle,
          activePois.length > 0 ? activePois.length : null
        ),
        accent: builtInMeta.accentColor,
      }
      : null) ??
    customSpaceMeta ?? {
      title: activeSpace?.name || slug,
      subtitle: 'Custom 3D Space • WebGL2 ACES',
      accent: '#60a5fa',
    };

  const spaceTabs = getBuiltInSpaces().map((entry) => ({
    slug: entry.slug,
    label: entry.tabLabel,
    title: entry.viewerTitle,
    subtitle: formatWorldSubtitle(
      entry.slug,
      entry.viewerSubtitle,
      entry.slug === activeSlug && activePois.length > 0 ? activePois.length : null
    ),
    testId: entry.tabTestId,
    color: entry.accentColor,
  }));

  const isInRoom = Boolean(roomSnapshot);
  const isVi = roomLocale === 'vi';
  const roomDict = ROOM_DICTIONARY[roomLocale];

  const handleOpenRoomLobby = () => {
    audioMgrRef.current?.resume();
    roomAudioRef.current?.unlock();
    roomClientRef.current?.connect();
    setShowRoomLobby(true);
  };

  const ensureAvatarManagerAttached = (): AvatarManager | null => {
    const engine = engineRef.current;
    const ctrl = cameraCtrlRef.current;
    const space = engine?.getActiveSpace() ?? activeSpace;
    const threeScene = engine?.scene;
    if (!engine || !ctrl || !space || !threeScene) return null;

    const existing = avatarMgrRef.current;
    if (!existing || existing.isDisposed() || existing.getScene() !== threeScene) {
      if (existing) {
        engine.detachAvatarManager();
        avatarMgrRef.current = null;
      }
      const mgr = new AvatarManager(
        threeScene,
        engine.getCamera(),
        space,
        ctrl,
        engine.getRenderer().domElement
      );
      mgr.onProjectBubbles = (bubbles) => {
        bubblesRef.current?.updateProjections(bubbles);
      };
      mgr.onFlightChange = (flying) => {
        setIsAvatarFlying(flying);
      };
      setIsAvatarFlying(mgr.isFlyingNow());
      mgr.setPetSpeedMultiplier(viewerSettingsRef.current.petSpeed);
      mgr.onPetAutoWanderChange = (enabled) => {
        setIsPetAutoWander(enabled);
      };
      mgr.onLocalAction = () => {
        roomClientRef.current?.triggerAction();
        const snap = latestRoomSnapRef.current;
        const pid = latestLocalIdRef.current;
        const localPlayer = snap?.players.find((p) => p.id === pid);
        if (localPlayer) {
          roomAudioRef.current?.playActionSfx(localPlayer.characterId, 1.0);
        }
      };
      mgr.onLocalInteraction = (interactionId: InteractionId) => {
        roomClientRef.current?.triggerInteraction(interactionId);
        roomAudioRef.current?.playInteractionSfx(interactionId, 1.0);
      };
      mgr.onLocalBoop = (partnerId: string) => {
        roomClientRef.current?.reportBoop(partnerId);
        roomAudioRef.current?.playBoop(1.0);
      };
      mgr.onClaimMicroEvent = (eventId: string) => {
        roomClientRef.current?.claimMicroEvent(eventId);
      };
      engine.attachAvatarManager(mgr);
      avatarMgrRef.current = mgr;
      if (typeof window !== 'undefined') {
        (window as unknown as { __avatarManager?: AvatarManager }).__avatarManager = mgr;
      }
    }
    return avatarMgrRef.current;
  };
  ensureAvatarManagerAttachedRef.current = ensureAvatarManagerAttached;

  // Self-heal attachment if a room snapshot arrived while switching or booting a map
  useEffect(() => {
    const snap = latestRoomSnapRef.current;
    if (!snap || !activeSpace) return;
    const activeScene = engineRef.current?.scene;
    if (!activeScene) return;
    const existing = avatarMgrRef.current;
    if (!existing || existing.isDisposed() || existing.getScene() !== activeScene) {
      const mgr = ensureAvatarManagerAttachedRef.current?.();
      mgr?.syncSnapshot(snap, latestLocalIdRef.current);
    }
  }, [activeSpace, roomSnapshot, localPlayerId]);

  const handleJoinSpiritRoom = (payload: RoomLobbyJoinPayload) => {
    const client = roomClientRef.current;
    if (!client) return;

    handleSkipIntro();
    roomAudioRef.current?.unlock();
    const mgr = ensureAvatarManagerAttached();
    const ctrl = cameraCtrlRef.current;
    const space = activeSpace;

    if (ctrl) {
      ctrl.getFPVController().setElevatedPerch(null);
      ctrl.setCinematicMode(false);
      engineRef.current?.setCinematicLetterbox(0.0);
      setIsCinematicTour(false);
      ctrl.setMode('third_person', 0.8);
      setCameraMode('third_person');
    }

    const spawn = space?.getSpawnPoint?.()?.position;
    const spawnTuple: [number, number, number] = spawn
      ? [spawn.x, spawn.y, spawn.z]
      : [0, 0, 0];

    client.joinRoom({
      mode: payload.mode,
      roomCode: payload.roomCode,
      spaceSlug: activeSlug,
      name: payload.name,
      role: payload.role,
      characterId: payload.characterId,
      spawnPos: spawnTuple,
    });
    telemetryClient.trackFeatureUse('room_join', activeSlug, {
      mode: payload.mode,
      role: payload.role,
    });

    if (roomMoveTimerRef.current !== null) {
      window.clearInterval(roomMoveTimerRef.current);
    }
    roomMoveTimerRef.current = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const activeMgr = avatarMgrRef.current;
      const activeClient = roomClientRef.current;
      if (!activeMgr || !activeClient || !latestLocalIdRef.current) return;
      const motion = activeMgr.getLocalMotionState();
      activeClient.sendMoveInput(
        motion.pos,
        motion.vel,
        motion.facing,
        motion.animState
      );
    }, 50);

    if (mgr && latestRoomSnapRef.current) {
      mgr.syncSnapshot(latestRoomSnapRef.current, latestLocalIdRef.current);
    }
    closeAllViewerPopovers();
    setShowRoomLobby(false);
    handleReturnMovementFocus();
  };

  const handleLeaveSpiritRoom = () => {
    if (roomMoveTimerRef.current !== null) {
      window.clearInterval(roomMoveTimerRef.current);
      roomMoveTimerRef.current = null;
    }
    roomClientRef.current?.leaveRoom();
    engineRef.current?.detachAvatarManager();
    avatarMgrRef.current = null;
    latestRoomSnapRef.current = null;
    latestLocalIdRef.current = null;
    setRoomSnapshot(null);
    setLocalPlayerId(null);
    setRecentRoomEvents([]);
    setIsAvatarFlying(false);
    setIsPetAutoWander(false);
    setFocusWindowOpen(false);
    savedFocusStatusRef.current = undefined;

    const ctrl = cameraCtrlRef.current;
    if (ctrl && (ctrl.mode === 'third_person' || ctrl.mode === 'focus_window')) {
      ctrl.setFollowTarget(null);
      ctrl.setMode('first_person', 0.8);
      setCameraMode('first_person');
    }
  };

  // Track map views, dwell time & gentle 30s FPS/draw-call health sampling for Admin analytics
  useEffect(() => {
    if (!activeSlug) return;
    const enterTs = performance.now();
    telemetryClient.trackMapEnter(activeSlug);

    let frames = 0;
    let rafId = 0;
    let sampleStart = performance.now();
    const countFrame = () => {
      frames += 1;
      rafId = window.requestAnimationFrame(countFrame);
    };
    rafId = window.requestAnimationFrame(countFrame);

    const loadReportedTimer = window.setTimeout(() => {
      const loadMs = Math.max(50, Math.round(performance.now() - enterTs));
      telemetryClient.trackMapLoad(activeSlug, loadMs);
    }, 1200);

    const perfTimer = window.setInterval(() => {
      if (document.hidden) {
        frames = 0;
        sampleStart = performance.now();
        return;
      }
      const elapsedSec = (performance.now() - sampleStart) / 1000;
      if (elapsedSec >= 2 && frames > 0) {
        const fps = Math.min(144, frames / elapsedSec);
        const rs = engineRef.current?.lastRenderStats;
        telemetryClient.trackPerfSample(activeSlug, fps, {
          drawCalls: rs?.calls,
          triangles: rs?.triangles,
          geometries: rs?.geometries,
          textures: rs?.textures,
          qualityTier,
        });
      }
      frames = 0;
      sampleStart = performance.now();
    }, 30_000);

    const canvasEl = document.getElementById('space-canvas');
    const handleContextLost = () => {
      telemetryClient.trackClientError('webgl_context_lost', 'WebGL context lost', activeSlug);
    };
    canvasEl?.addEventListener('webglcontextlost', handleContextLost);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(loadReportedTimer);
      window.clearInterval(perfTimer);
      canvasEl?.removeEventListener('webglcontextlost', handleContextLost);
      telemetryClient.recordActiveMapExit();
    };
  }, [activeSlug]);

  const handleTogglePetAutoWander = () => {
    const mgr = avatarMgrRef.current;
    if (!mgr) return;
    const willEnable = !mgr.isPetAutoWander();
    if (willEnable && cameraCtrlRef.current && cameraCtrlRef.current.mode === 'first_person') {
      cameraCtrlRef.current.setMode('third_person', 0.6);
      setCameraMode('third_person');
    }
    mgr.togglePetAutoWander();
    if (willEnable) {
      telemetryClient.trackFeatureUse('pet_auto_wander', activeSlug);
    }
  };

  const handleToggleRoomCameraView = () => {
    const ctrl = cameraCtrlRef.current;
    if (!ctrl || ctrl.mode === 'focus_window') return;
    const nextMode: CameraMode = ctrl.mode === 'third_person' ? 'first_person' : 'third_person';
    ctrl.setMode(nextMode, 0.7);
    setCameraMode(nextMode);
    telemetryClient.trackFeatureUse(`camera_${nextMode}`, activeSlug);
  };

  const handleEnterFocusWindow = () => {
    const ctrl = cameraCtrlRef.current;
    const snap = latestRoomSnapRef.current;
    const client = roomClientRef.current;
    if (!ctrl || !client) return;

    const myId = latestLocalIdRef.current;
    const me = snap?.players.find((p) => p.id === myId);
    const localMotion = avatarMgrRef.current?.getLocalMotionState();
    const feet = me?.pos ?? localMotion?.pos ?? [0, 0, 0];

    // Eye starts at the player's feet and rises with the server-driven lift into the sky hub.
    const eyeNow = new THREE.Vector3(feet[0], feet[1] + 1.5, feet[2]);
    const hub = snap?.studyHub;
    const topPos = hub
      ? new THREE.Vector3(hub[0], hub[1] + 1.5, hub[2])
      : new THREE.Vector3(feet[0], feet[1] + STUDY_HUB_HEIGHT + 1.5, feet[2]);

    // Aim down toward the crowd still playing on the ground (fallback: current facing direction)
    const crowd = (snap?.players ?? []).filter((p) => p.id !== myId && !p.studying);
    let lookAt: THREE.Vector3;
    if (crowd.length > 0) {
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (const rp of crowd) {
        sx += rp.pos[0];
        sy += rp.pos[1];
        sz += rp.pos[2];
      }
      lookAt = new THREE.Vector3(sx / crowd.length, sy / crowd.length + 0.9, sz / crowd.length);
      if (Math.hypot(lookAt.x - topPos.x, lookAt.z - topPos.z) < 3) {
        lookAt.x += 4;
        lookAt.z += 4;
      }
    } else {
      const yaw = ctrl.getThirdPersonYaw();
      lookAt = new THREE.Vector3(
        topPos.x - Math.sin(yaw) * 14,
        feet[1] + 0.5,
        topPos.z - Math.cos(yaw) * 14
      );
    }

    ctrl.setFocusWindowPose(topPos, lookAt, -0.055);
    ctrl.setFocusAnchor(eyeNow);
    ctrl.setMode('focus_window', 1.1);
    setCameraMode('focus_window');
    avatarMgrRef.current?.setInputBlocked(true);

    savedFocusStatusRef.current = me?.accessories.statusSign;
    client.updateAccessories({ statusSign: roomDict.focusWindow.statusSign });
    client.setStudying(true);

    closeAllViewerPopovers();
    setFocusWindowOpen(true);
    roomAudioRef.current?.playUiSelect();
    if (user) {
      moatClient.notifyFriendJoin(activeSlug, currentMeta.title).catch(() => {});
    }
  };

  const handleExitFocusWindow = () => {
    setFocusWindowOpen(false);
    roomClientRef.current?.setStudying(false);
    const ctrl = cameraCtrlRef.current;
    if (ctrl) {
      ctrl.resetFocusView();
      ctrl.resetZoom();
      ctrl.setMode('third_person', 0.9);
      setCameraMode('third_person');
    }
    avatarMgrRef.current?.setInputBlocked(false);
    roomClientRef.current?.updateAccessories({
      statusSign: savedFocusStatusRef.current ?? '',
    });
    savedFocusStatusRef.current = undefined;
    roomAudioRef.current?.playUiSelect();
    handleReturnMovementFocus();
  };

  const handleFocusNudgeHeight = (deltaMeters: number) => {
    cameraCtrlRef.current?.nudgeElevation(deltaMeters);
  };

  const handleFocusZoom = (deltaFov: number) => {
    cameraCtrlRef.current?.zoomBy(deltaFov);
  };

  const handleFocusResetView = () => {
    const ctrl = cameraCtrlRef.current;
    ctrl?.resetFocusView();
    ctrl?.resetZoom();
  };

  const handleReturnMovementFocus = () => {
    try {
      const active = document.activeElement as HTMLElement | null;
      if (active && active !== containerRef.current && active !== document.body) {
        active.blur();
      }
      avatarMgrRef.current?.setInputBlocked(false);
      containerRef.current?.focus({ preventScroll: true });
    } catch { }
  };

  const showWindChimeNotification = (message: string) => {
    setWindChimeToast(message);
    if (windChimeToastTimerRef.current !== null) {
      window.clearTimeout(windChimeToastTimerRef.current);
    }
    windChimeToastTimerRef.current = window.setTimeout(() => {
      setWindChimeToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const handleSelectWindChimeMood = (mood: WindChimeMood) => {
    audioMgrRef.current?.resume();
    setWindChimeMood(mood);
    const hour = mood === 'day' ? 13 : mood === 'night' ? 22 : 17.5;
    setAtmosphereTime(hour);
    const wcSpace = activeSpace as unknown as WindChimeInteractiveSpace | null;
    if (wcSpace?.setAtmosphereMood) {
      wcSpace.setAtmosphereMood(mood);
    } else {
      engineRef.current?.setAtmosphereState({ timeOfDay: hour, weather: atmosphereWeather });
    }
    telemetryClient.trackFeatureUse(`wind_chime_mood_${mood}`, activeSlug);
  };

  const handleHangWishSubmit = () => {
    const trimmed = wishDraft.trim();
    if (!trimmed) return;
    audioMgrRef.current?.resume();
    const wcSpace = activeSpace as unknown as WindChimeInteractiveSpace | null;
    wcSpace?.hangWishTanzaku?.(trimmed);
    if (roomSnapshot && roomClientRef.current) {
      try {
        roomClientRef.current.sendChat(`🎋 Treo điều ước: "${trimmed}"`);
      } catch { }
    }
    setWishDraft('');
    setShowWishModal(false);
    showWindChimeNotification(`🎋 Đã treo dải Tanzaku "${trimmed.slice(0, 32)}" lên cây Anh Đào`);
    telemetryClient.trackFeatureUse('wind_chime_hang_wish', activeSlug);
  };

  const handleReleasePondLantern = () => {
    audioMgrRef.current?.resume();
    const wcSpace = activeSpace as unknown as WindChimeInteractiveSpace | null;
    wcSpace?.releasePondLantern?.();
    showWindChimeNotification('🏮 Hoa đăng đang trôi nhẹ trên mặt hồ sen...');
    telemetryClient.trackFeatureUse('wind_chime_pond_lantern', activeSlug);
  };

  const handleCaptureSanctuaryPhoto = () => {
    const engine = engineRef.current;
    const renderer = engine?.getRenderer?.();
    const srcCanvas = renderer?.domElement;
    if (!srcCanvas) return;
    try {
      // Force fresh draw right before reading WebGL drawing buffer
      const cam = engine?.getCamera?.();
      if (activeSpace && renderer && cam) {
        activeSpace.render(renderer, cam);
      }
      const w = srcCanvas.width || 1280;
      const h = srcCanvas.height || 720;
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx2d = out.getContext('2d');
      if (!ctx2d) return;
      ctx2d.filter =
        photoFilter === 'warm'
          ? 'sepia(0.18) saturate(1.22) contrast(1.04) brightness(1.03)'
          : photoFilter === 'film'
            ? 'contrast(1.08) saturate(1.12) sepia(0.08) hue-rotate(-4deg)'
            : 'none';
      ctx2d.drawImage(srcCanvas, 0, 0, w, h);
      ctx2d.filter = 'none';

      if (photoStamp) {
        const pad = Math.round(Math.min(w, h) * 0.04);
        ctx2d.save();
        ctx2d.fillStyle = 'rgba(15, 18, 28, 0.42)';
        const boxW = Math.round(w * 0.28);
        const boxH = Math.round(h * 0.085);
        ctx2d.fillRect(pad, h - pad - boxH, boxW, boxH);
        ctx2d.strokeStyle = 'rgba(255, 214, 170, 0.55)';
        ctx2d.lineWidth = 1.5;
        ctx2d.strokeRect(pad, h - pad - boxH, boxW, boxH);
        ctx2d.fillStyle = '#fff3e2';
        ctx2d.font = `600 ${Math.max(16, Math.round(h * 0.03))}px Georgia, serif`;
        ctx2d.fillText('風鈴 · Vườn Chuông Gió', pad + 18, h - pad - Math.round(boxH * 0.36));
        ctx2d.restore();
      }

      const dataUrl = out.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `vuon-chuong-gio-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      showWindChimeNotification('📸 Đã lưu ảnh Vườn Chuông Gió!');
      telemetryClient.trackFeatureUse('wind_chime_photo_capture', activeSlug);
    } catch {
      showWindChimeNotification('Không thể chụp ảnh trên trình duyệt này.');
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerDownPosRef.current && pointerDownPosRef.current.pointerId !== e.pointerId) {
      return;
    }
    pointerDownPosRef.current = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
    };
  };

  const handleCanvasPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerDownPosRef.current?.pointerId === e.pointerId) {
      pointerDownPosRef.current = null;
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerDownPosRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    pointerDownPosRef.current = null;
    if (!activeSpace) return;
    const canPick = Boolean(activeSpace.pickArtworkAtScreenPoint);
    if ((!isWindChimeSanctuary && !canPick) || performance.now() - introDismissedAtRef.current < 350) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > (start.pointerType === 'touch' ? 12 : 6)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    if (canPick && worldUi.handlePickArtwork(ndcX, ndcY)) return;
    if (!isWindChimeSanctuary) return;
    const res = (activeSpace as unknown as WindChimeInteractiveSpace).ringChimeAtScreenPoint?.(ndcX, ndcY);
    if (res?.hit) showWindChimeNotification('🎐 Tiếng chuông gió vang ngân trong gió...');
  };

  const localRoomPlayer = roomSnapshot?.players.find((p) => p.id === localPlayerId) ?? null;

  return (
    <div
      ref={viewerRootRef}
      data-full-view={isFullView ? 'true' : 'false'}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100dvh',
        overflow: 'hidden',
        backgroundColor: '#040711',
        fontFamily: HUD_FONT_FAMILY,
        userSelect: 'none',
      }}
      onClick={() => {
        audioMgrRef.current?.resume();
        if (audioMgrRef.current) setAudioSuspended(audioMgrRef.current.isSuspended());
      }}
    >
      {/* 3D WebGL Canvas Mount Container */}
      <div
        ref={containerRef}
        tabIndex={-1}
        onClick={() => {
          closeAllViewerPopovers();
        }}
        onDoubleClick={vp.isCoarsePointer ? undefined : handleToggleFullView}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerCancel}
        onDragStart={(e) => e.preventDefault()}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          cursor: isPointerLocked ? 'crosshair' : isDraggingView ? 'grabbing' : 'grab',
          filter:
            photoMode && photoFilter === 'warm'
              ? 'sepia(0.18) saturate(1.22) contrast(1.04) brightness(1.03)'
              : photoMode && photoFilter === 'film'
                ? 'contrast(1.08) saturate(1.12) sepia(0.08) hue-rotate(-4deg)'
                : 'none',
        }}
      />

      {/* Smooth Non-Blocking Map Transition Progress Overlay */}
      <MapTransitionOverlay progress={mapLoadProgress} locale={roomLocale} />

      {/* Universal Cinematic Map Intro Banner */}
      <MapIntroBanner
        spec={activeIntroSpec}
        visible={showMapIntro && !photoMode && !isFullView}
        locale={roomLocale}
        onSkip={handleSkipIntro}
      />

      {/* Floating Exit Button in Full View (critical for iOS Safari / mobile touch without ESC/F) */}
      {isFullView && !focusWindowOpen && !photoMode && (
        <button
          type="button"
          data-testid="exit-full-view-btn"
          className="hud-ctrl-btn hud-touch-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            handleToggleFullView();
          }}
          aria-label={isVi ? 'Thoát toàn màn hình' : 'Exit Full View'}
          title={isVi ? 'Thoát toàn màn hình (ESC)' : 'Exit Full View (ESC)'}
          style={{
            ...HUD_GLASS_PILL_STYLE,
            position: 'fixed',
            top: 'var(--hud-gap-top, 12px)',
            right: 'max(12px, calc(var(--sar, 0px) + 8px))',
            zIndex: 65,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            minWidth: '44px',
            minHeight: '44px',
            padding: vp.isMobilePortrait ? '0' : '0 12px',
            borderRadius: '999px',
            opacity: 0.72,
            color: HUD_COLORS.textPrimary,
            fontSize: '0.76rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <Minimize2 size={17} />
          {!vp.isMobilePortrait && <span>{isVi ? 'Thoát' : 'Exit'}</span>}
        </button>
      )}

      {/* Mobile Touch Controls (virtual joystick + vertical/jump/action controls on coarse pointer) */}
      {showMobileTouchControls && (
        <MobileTouchControls
          cameraMode={cameraMode}
          inSpiritRoom={isInRoom}
          isFlying={isAvatarFlying}
          locale={roomLocale}
          bottomOffsetPx={isInRoom ? 86 : vp.isMobileLandscape ? 66 : 82}
          onMoveVector={(right, forward, sprint) => {
            audioMgrRef.current?.resume();
            engineRef.current?.setTouchMoveVector?.(right, forward, sprint);
          }}
          onVerticalHold={(dir) => {
            audioMgrRef.current?.resume();
            engineRef.current?.setTouchVertical?.(dir);
          }}
          onJumpOrFlyTap={() => {
            audioMgrRef.current?.resume();
            engineRef.current?.triggerTouchJump?.();
          }}
          onToggleFlight={() => {
            audioMgrRef.current?.resume();
            engineRef.current?.triggerTouchFlightToggle?.();
          }}
          onAvatarAction={() => {
            audioMgrRef.current?.resume();
            engineRef.current?.triggerTouchAvatarAction?.();
          }}
        />
      )}

      {/* Viewer HUD Overlay (hidden cleanly in YouTube-style Full View, Focus Window Mode, Photo Mode, or Embed/OBS Mode) */}
      {!isFullView && !focusWindowOpen && !photoMode && !isCleanEmbedMode && (
        <div
          data-testid="viewer-hud-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            paddingTop: vp.isMobile ? 'var(--hud-gap-top, 12px)' : 'max(16px, var(--sat, 0px))',
            paddingRight: vp.isMobile
              ? 'max(10px, calc(var(--sar, 0px) + 6px))'
              : 'max(18px, var(--sar, 0px))',
            paddingBottom: vp.isMobile
              ? 'var(--hud-gap-bottom, 12px)'
              : 'max(16px, var(--sab, 0px))',
            paddingLeft: vp.isMobile
              ? 'max(10px, calc(var(--sal, 0px) + 6px))'
              : 'max(18px, var(--sal, 0px))',
            zIndex: 20,
            fontFamily: HUD_FONT_FAMILY,
          }}
        >
          {/* Mobile Portrait Bottom-Sheet Dismiss Backdrop (inside viewer-hud-overlay so zIndex: 35 sits below sheets at zIndex: 40-46) */}
          {vp.isMobilePortrait &&
            (showWorldSwitcher ||
              showControlsHelp ||
              showAtmospherePopover ||
              showLandmarkPopover ||
              showSanctuaryPopover ||
              showMobileTopMenu ||
              showMobileDockMore) && (
              <div
                aria-hidden="true"
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  closeAllViewerPopovers();
                }}
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 35,
                  background: 'rgba(4, 7, 14, 0.42)',
                  pointerEvents: 'auto',
                }}
              />
            )}

          {/* Top Bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: vp.isMobile ? '8px' : '12px',
            }}
          >
            {/* Top-Left: Compact Exit + World Switcher Pill & Popover */}
            <div
              style={{
                position: 'relative',
                pointerEvents: 'auto',
                minWidth: 0,
                flex: vp.isMobilePortrait && !isInRoom ? '1 1 auto' : '0 1 auto',
              }}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  ...HUD_GLASS_PILL_STYLE,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: isInRoom && vp.isMobilePortrait ? 'center' : undefined,
                  gap: isInRoom && vp.isMobilePortrait ? '0px' : vp.isMobilePortrait ? '4px' : '6px',
                  padding:
                    isInRoom && vp.isMobilePortrait
                      ? '4px'
                      : vp.isMobilePortrait
                        ? '3px 6px 3px 4px'
                        : '4px 8px 4px 5px',
                  borderRadius: '14px',
                  width: isInRoom && vp.isMobilePortrait ? '44px' : undefined,
                  height: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '38px',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                }}
              >
                <a
                  href="/"
                  data-testid="exit-space-btn"
                  id="back-button"
                  className="hud-ctrl-btn"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/');
                  }}
                  title={isVi ? 'Quay lại thư viện' : 'Exit to Gallery'}
                  aria-label="Exit"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: isTouchUi ? (vp.isMobileLandscape ? '32px' : '36px') : '28px',
                    height: isTouchUi ? (vp.isMobileLandscape ? '32px' : '36px') : '28px',
                    borderRadius: '9px',
                    color: HUD_COLORS.textSecondary,
                    textDecoration: 'none',
                    flexShrink: 0,
                  }}
                >
                  <ArrowLeft size={isTouchUi ? 17 : 16} />
                  <span className="hud-sr-only">Exit</span>
                </a>

                {!(isInRoom && vp.isMobilePortrait) && (
                  <>
                    <span style={HUD_HAIRLINE_VERTICAL} />

                    {!isInRoom ? (
                      <button
                        type="button"
                        data-testid="world-switcher-btn"
                        className="hud-ctrl-btn"
                        aria-expanded={showWorldSwitcher}
                        title={currentMeta.subtitle}
                        onClick={() => {
                          const next = !showWorldSwitcher;
                          closeAllViewerPopovers();
                          setShowWorldSwitcher(next);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: vp.isMobilePortrait ? '6px' : '8px',
                          padding: vp.isMobilePortrait ? '4px 6px' : '4px 8px',
                          height: isTouchUi ? (vp.isMobileLandscape ? '32px' : '36px') : '28px',
                          borderRadius: '9px',
                          border: '1px solid transparent',
                          background: showWorldSwitcher ? HUD_COLORS.controlActive : 'transparent',
                          color: HUD_COLORS.textPrimary,
                          cursor: 'pointer',
                          minWidth: 0,
                          maxWidth: vp.isMobilePortrait ? 'calc(100vw - 175px)' : '280px',
                        }}
                      >
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '999px',
                            background: currentMeta.accent,
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            fontSize: vp.isMobilePortrait ? '0.78rem' : '0.82rem',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {currentMeta.title}
                        </span>
                        <ChevronDown
                          size={14}
                          color={HUD_COLORS.textSecondary}
                          style={{
                            flexShrink: 0,
                            transform: showWorldSwitcher ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'transform 0.16s ease',
                          }}
                        />
                      </button>
                    ) : (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '0 6px',
                          minWidth: 0,
                          maxWidth: '220px',
                        }}
                      >
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '999px',
                            background: currentMeta.accent,
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            color: HUD_COLORS.textPrimary,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {currentMeta.title}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* World Switcher Popover */}
              {!isInRoom && showWorldSwitcher && (
                <WorldSwitcherPopover
                  vp={vp}
                  isTouchUi={isTouchUi}
                  isVi={isVi}
                  activeSlug={activeSlug}
                  spaceTabs={spaceTabs}
                  mapLoadProgress={mapLoadProgress}
                  onSelectWorld={handleSwitchSpace}
                  onClose={() => setShowWorldSwitcher(false)}
                />
              )}
            </div>

            {/* Top-Right: Minimal Actions (hidden in Spirit Room so RoomOverlayHUD owns top-right) */}
            {!isInRoom && (
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: vp.isMobilePortrait ? '6px' : '8px',
                  pointerEvents: 'auto',
                  flexShrink: 0,
                }}
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
              >
                {audioSuspended && (
                  <button
                    type="button"
                    className="hud-ctrl-btn"
                    aria-label={isVi ? 'Bật âm thanh' : 'Enable Audio'}
                    title={isVi ? 'Bật âm thanh' : 'Enable Audio'}
                    onClick={() => {
                      audioMgrRef.current?.resume();
                      setAudioSuspended(false);
                    }}
                    style={{
                      ...HUD_GLASS_PILL_STYLE,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      height: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '36px',
                      minWidth: vp.isMobilePortrait ? '44px' : undefined,
                      padding: vp.isMobilePortrait ? '0' : '0 12px',
                      borderRadius: '999px',
                      color: HUD_COLORS.textPrimary,
                      fontSize: '0.76rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    <Volume2 size={16} color="#fbbf24" />
                    {!vp.isMobilePortrait && <span>{isVi ? 'Bật âm thanh' : 'Enable Audio'}</span>}
                  </button>
                )}

                <button
                  type="button"
                  data-testid="open-moat-drawer-btn"
                  className="hud-ctrl-btn"
                  onClick={() => setShowMoatDrawer(true)}
                  aria-label={isVi ? 'Hành trình' : 'Journey'}
                  title={isVi ? 'Hành trình, dấu ấn và cộng đồng' : 'Journey, traces & community'}
                  style={{
                    ...HUD_GLASS_PILL_STYLE,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    height: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '36px',
                    minWidth: vp.isMobilePortrait ? '44px' : undefined,
                    padding: vp.isMobilePortrait ? '0' : '0 12px',
                    borderRadius: '999px',
                    color: '#fde68a',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={15} color="#fbbf24" />
                  {!vp.isMobilePortrait && <span>{isVi ? 'Hành Trình' : 'Journey'}</span>}
                  {unreadNotifCount > 0 && (
                    <span
                      style={{
                        minWidth: '16px',
                        height: '16px',
                        padding: '0 4px',
                        borderRadius: '999px',
                        background: '#ef4444',
                        color: '#ffffff',
                        fontSize: '0.66rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="open-spirit-room-btn"
                  className="hud-ctrl-btn hud-primary-cta"
                  onClick={handleOpenRoomLobby}
                  aria-label={roomDict.hud.joinRoomBtn}
                  title={roomDict.hud.joinRoomBtn}
                  style={{
                    ...HUD_GLASS_PILL_STYLE,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: vp.isMobilePortrait ? '5px' : '7px',
                    height: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '36px',
                    minWidth: vp.isMobilePortrait ? '44px' : undefined,
                    padding: vp.isMobilePortrait
                      ? vp.width < 400
                        ? '0'
                        : '0 10px'
                      : '0 14px',
                    borderRadius: '999px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    letterSpacing: '-0.01em',
                    cursor: 'pointer',
                  }}
                >
                  <Users size={15} color="#0f172a" />
                  {vp.isMobilePortrait ? (
                    vp.width >= 400 ? (
                      <span>{isVi ? 'Phòng' : 'Room'}</span>
                    ) : null
                  ) : (
                    <span>{roomDict.hud.joinRoomBtn}</span>
                  )}
                </button>

                {!vp.isMobilePortrait ? (
                  <>
                    {user?.role === 'creator' && (
                      <button
                        type="button"
                        data-testid="creator-panel-btn"
                        className="hud-ctrl-btn"
                        onClick={() => {
                          closeAllViewerPopovers();
                          setShowCreatorPanel((prev) => !prev);
                        }}
                        style={{
                          ...HUD_GLASS_PILL_STYLE,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          height: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '36px',
                          padding: '0 12px',
                          borderRadius: '999px',
                          background: showCreatorPanel
                            ? HUD_COLORS.controlActive
                            : HUD_GLASS_PILL_STYLE.background,
                          color: HUD_COLORS.textPrimary,
                          fontSize: '0.78rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        <Wrench size={14} color="#fbbf24" />
                        <span>Creator</span>
                      </button>
                    )}

                    {user ? (
                      <div
                        style={{
                          ...HUD_GLASS_PILL_STYLE,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '7px',
                          height: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '36px',
                          padding: '0 6px 0 11px',
                          borderRadius: '999px',
                          fontSize: '0.78rem',
                        }}
                      >
                        <User size={14} color={HUD_COLORS.textSecondary} />
                        <span style={{ fontWeight: 500, color: HUD_COLORS.textPrimary }}>
                          {user.username}
                        </span>
                        <span
                          style={{
                            fontSize: '0.64rem',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                            padding: '2px 6px',
                            borderRadius: '999px',
                            background: 'rgba(255, 255, 255, 0.08)',
                            color: HUD_COLORS.textSecondary,
                          }}
                        >
                          {user.role}
                        </span>
                        <button
                          type="button"
                          data-testid="logout-btn"
                          className="hud-ctrl-btn"
                          onClick={() => logout()}
                          title={isVi ? 'Đăng xuất' : 'Log out'}
                          aria-label="Log out"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: isTouchUi ? '32px' : '26px',
                            height: isTouchUi ? '32px' : '26px',
                            borderRadius: '999px',
                            border: 'none',
                            background: 'rgba(255, 255, 255, 0.06)',
                            color: HUD_COLORS.textSecondary,
                            cursor: 'pointer',
                          }}
                        >
                          <LogOut size={13} />
                          <span className="hud-sr-only">Log out</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid="login-btn"
                        className="hud-ctrl-btn hud-ghost-pill"
                        onClick={() => setShowAuthModal(true)}
                        style={{
                          ...HUD_GLASS_PILL_STYLE,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          height: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '36px',
                          padding: '0 12px',
                          borderRadius: '999px',
                          color: HUD_COLORS.textPrimary,
                          fontSize: '0.78rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        <User size={14} color={HUD_COLORS.textSecondary} />
                        <span>Log in</span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="controls-help-btn"
                      className="hud-ctrl-btn hud-ghost-pill"
                      aria-label={isVi ? 'Hướng dẫn điều khiển' : 'Controls & Shortcuts'}
                      title={isVi ? 'Điều khiển & Phím tắt' : 'Controls & Shortcuts'}
                      onClick={() => {
                        const next = !showControlsHelp;
                        closeAllViewerPopovers();
                        setShowControlsHelp(next);
                      }}
                      style={{
                        ...HUD_GLASS_PILL_STYLE,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '36px',
                        height: isTouchUi ? (vp.isMobileLandscape ? '38px' : '44px') : '36px',
                        borderRadius: '999px',
                        background: showControlsHelp
                          ? HUD_COLORS.controlActive
                          : HUD_GLASS_PILL_STYLE.background,
                        color: showControlsHelp ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                        cursor: 'pointer',
                      }}
                    >
                      <HelpCircle size={16} />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    data-testid="mobile-top-menu-btn"
                    className="hud-ctrl-btn hud-touch-btn"
                    aria-label={isVi ? 'Menu tài khoản & trợ giúp' : 'Account & Help Menu'}
                    aria-expanded={showMobileTopMenu}
                    onClick={() => {
                      const next = !showMobileTopMenu;
                      closeAllViewerPopovers();
                      setShowMobileTopMenu(next);
                    }}
                    style={{
                      ...HUD_GLASS_PILL_STYLE,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '44px',
                      height: '44px',
                      borderRadius: '999px',
                      background: showMobileTopMenu
                        ? HUD_COLORS.controlActive
                        : HUD_GLASS_PILL_STYLE.background,
                      color: showMobileTopMenu ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                      cursor: 'pointer',
                    }}
                  >
                    <MoreHorizontal size={18} />
                  </button>
                )}

                {/* Mobile Portrait Top Overflow Menu Sheet */}
                {vp.isMobilePortrait && showMobileTopMenu && (
                  <div
                    data-testid="mobile-top-menu-sheet"
                    className="hud-scroll hud-mobile-sheet"
                    onWheel={(e) => e.stopPropagation()}
                    style={{
                      ...HUD_GLASS_POPOVER_STYLE,
                      padding: '12px',
                      zIndex: 45,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      style={{
                        width: '36px',
                        height: '4px',
                        borderRadius: '999px',
                        background: 'rgba(255, 255, 255, 0.22)',
                        margin: '0 auto 2px',
                      }}
                    />
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingBottom: '6px',
                        borderBottom: `1px solid ${HUD_COLORS.hairline}`,
                      }}
                    >
                      <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                        {isVi ? 'Tài khoản & Hỗ trợ' : 'Account & Help'}
                      </span>
                      <button
                        type="button"
                        className="hud-ctrl-btn hud-touch-btn"
                        aria-label={isVi ? 'Đóng' : 'Close'}
                        onClick={() => setShowMobileTopMenu(false)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '38px',
                          height: '38px',
                          borderRadius: '8px',
                          border: `1px solid ${HUD_COLORS.hairline}`,
                          background: HUD_COLORS.controlSubtle,
                          color: HUD_COLORS.textSecondary,
                          cursor: 'pointer',
                        }}
                      >
                        <X size={15} />
                      </button>
                    </div>

                    {user?.role === 'creator' && (
                      <button
                        type="button"
                        data-testid="creator-panel-btn"
                        className="hud-ctrl-btn"
                        onClick={() => {
                          closeAllViewerPopovers();
                          setShowCreatorPanel((prev) => !prev);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          width: '100%',
                          minHeight: '44px',
                          padding: '8px 12px',
                          borderRadius: '10px',
                          border: `1px solid ${HUD_COLORS.hairline}`,
                          background: showCreatorPanel ? HUD_COLORS.controlActive : HUD_COLORS.controlSubtle,
                          color: HUD_COLORS.textPrimary,
                          fontSize: '0.82rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        <Wrench size={16} color="#fbbf24" />
                        <span>Creator Studio</span>
                      </button>
                    )}

                    {user ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          padding: '8px 12px',
                          minHeight: '44px',
                          borderRadius: '10px',
                          border: `1px solid ${HUD_COLORS.hairline}`,
                          background: HUD_COLORS.controlSubtle,
                        }}
                      >
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          <User size={16} color={HUD_COLORS.textSecondary} />
                          <span style={{ fontSize: '0.82rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {user.username}
                          </span>
                          <span
                            style={{
                              fontSize: '0.66rem',
                              textTransform: 'uppercase',
                              padding: '2px 6px',
                              borderRadius: '999px',
                              background: 'rgba(255, 255, 255, 0.08)',
                              color: HUD_COLORS.textSecondary,
                            }}
                          >
                            {user.role}
                          </span>
                        </div>
                        <button
                          type="button"
                          data-testid="logout-btn"
                          className="hud-ctrl-btn"
                          onClick={() => {
                            setShowMobileTopMenu(false);
                            logout();
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            minHeight: '38px',
                            padding: '0 10px',
                            borderRadius: '8px',
                            border: `1px solid ${HUD_COLORS.hairline}`,
                            background: 'rgba(255, 255, 255, 0.06)',
                            color: HUD_COLORS.textPrimary,
                            fontSize: '0.76rem',
                            cursor: 'pointer',
                          }}
                        >
                          <LogOut size={14} />
                          <span>{isVi ? 'Đăng xuất' : 'Log out'}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid="login-btn"
                        className="hud-ctrl-btn"
                        onClick={() => {
                          setShowMobileTopMenu(false);
                          setShowAuthModal(true);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          width: '100%',
                          minHeight: '44px',
                          padding: '8px 12px',
                          borderRadius: '10px',
                          border: `1px solid ${HUD_COLORS.hairline}`,
                          background: HUD_COLORS.controlSubtle,
                          color: HUD_COLORS.textPrimary,
                          fontSize: '0.82rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        <User size={16} color={HUD_COLORS.textSecondary} />
                        <span>{isVi ? 'Đăng nhập / Tài khoản' : 'Log in'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="controls-help-btn"
                      className="hud-ctrl-btn"
                      onClick={() => {
                        closeAllViewerPopovers();
                        setShowControlsHelp(true);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        width: '100%',
                        minHeight: '44px',
                        padding: '8px 12px',
                        borderRadius: '10px',
                        border: `1px solid ${HUD_COLORS.hairline}`,
                        background: HUD_COLORS.controlSubtle,
                        color: HUD_COLORS.textPrimary,
                        fontSize: '0.82rem',
                        fontWeight: 500,
                        cursor: 'pointer',
                      }}
                    >
                      <HelpCircle size={16} color={HUD_COLORS.textSecondary} />
                      <span>{isVi ? 'Hướng dẫn điều khiển cảm ứng' : 'Touch & Controls Guide'}</span>
                    </button>
                  </div>
                )}

                {/* Controls & Shortcuts Popover */}
                {showControlsHelp && (
                  <ControlsShortcutsPopover
                    vp={vp}
                    isTouchUi={isTouchUi}
                    isVi={isVi}
                    isWindChimeSanctuary={isWindChimeSanctuary}
                    onClose={() => setShowControlsHelp(false)}
                  />
                )}
              </div>
            )}
          </div>

          {/* Right-Center Camera Rail (2-column compact cluster in landscape, touch-sized in portrait, ultra-slim on desktop) */}
          {!isInRoom && (
            <CameraRail
              vp={vp}
              isTouchUi={isTouchUi}
              isVi={isVi}
              showMobileTouchControls={showMobileTouchControls}
              activeElevateDir={activeElevateDir}
              elevationOffsetMeters={elevationOffsetMeters}
              zoomPercent={zoomPercent}
              cameraSpeedMultiplier={cameraSpeedMultiplier}
              onElevateStart={handleElevateStart}
              onElevateStop={handleElevateStop}
              onResetElevation={handleResetElevation}
              onZoomBy={handleZoomBy}
              onResetZoom={handleResetZoom}
            />
          )}

          {/* Bottom-Center ONE Unified Single-Row Floating Dock (hidden inside Spirit Room) */}
          {!isInRoom && (
            <div
              style={{
                position: 'fixed',
                bottom: vp.isMobile
                  ? 'var(--hud-gap-bottom, 12px)'
                  : 'max(18px, var(--hud-gap-bottom, 18px))',
                left: vp.isMobilePortrait ? 0 : '50%',
                right: vp.isMobilePortrait ? 0 : undefined,
                transform: vp.isMobilePortrait ? undefined : 'translateX(-50%)',
                display: vp.isMobilePortrait ? 'flex' : undefined,
                justifyContent: vp.isMobilePortrait ? 'center' : undefined,
                zIndex:
                  vp.isMobilePortrait &&
                  (showLandmarkPopover ||
                    showAtmospherePopover ||
                    showSanctuaryPopover ||
                    showMobileDockMore)
                    ? 40
                    : 30,
                pointerEvents: vp.isMobilePortrait ? 'none' : 'auto',
                maxWidth: vp.isMobilePortrait
                  ? undefined
                  : 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 16px)',
              }}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              {/* Landmarks Popover */}
              {showLandmarkPopover && activePois.length >= 4 && (
                <LandmarksPopover
                  vp={vp}
                  isTouchUi={isTouchUi}
                  isVi={isVi}
                  accentColor={currentMeta.accent}
                  activePoisCount={activePois.length}
                  poiSections={poiSections}
                  selectedPoiIndex={selectedPoiIndex}
                  onSelectLandmark={handleSelectLandmark}
                  onClose={() => setShowLandmarkPopover(false)}
                />
              )}

              {/* Atmosphere Popover */}
              {showAtmospherePopover && (
                <AtmospherePopover
                  vp={vp}
                  isTouchUi={isTouchUi}
                  isVi={isVi}
                  atmosphereTime={atmosphereTime}
                  atmosphereWeather={atmosphereWeather}
                  qualityTier={qualityTier}
                  showTimeOfDay={supportsTimeOfDay(activeSlug)}
                  showWeather={supportsWeather(activeSlug)}
                  onSelectTimePreset={handleSelectTimePreset}
                  onSelectWeatherPreset={handleSelectWeatherPreset}
                  onSelectQualityTier={handleSelectQualityTier}
                  {...worldUi.atmosphereWorldProps}
                  onClose={() => setShowAtmospherePopover(false)}
                />
              )}

              {worldUi.inspectorProps && (
                <ArtworkInspectorCard vp={vp} isTouchUi={isTouchUi} isVi={isVi} {...worldUi.inspectorProps} />
              )}

              {/* Wind Chime Sanctuary Popover (Mood + Wish + Pond Lantern + Photo Mode) */}
              {isWindChimeSanctuary && showSanctuaryPopover && (
                <WindChimePopover
                  vp={vp}
                  isTouchUi={isTouchUi}
                  isVi={isVi}
                  windChimeMood={windChimeMood}
                  onSelectMood={handleSelectWindChimeMood}
                  onOpenWishModal={() => {
                    setShowSanctuaryPopover(false);
                    setShowWishModal(true);
                  }}
                  onReleasePondLantern={handleReleasePondLantern}
                  onEnterPhotoMode={() => {
                    setShowSanctuaryPopover(false);
                    setPhotoMode(true);
                  }}
                  onClose={() => setShowSanctuaryPopover(false)}
                />
              )}

              {/* Mobile Portrait Dock Overflow Sheet (Cinematic, 360° Auto-Pan, Full View) */}
              {vp.isMobilePortrait && showMobileDockMore && (
                <MobileDockOverflowSheet
                  isVi={isVi}
                  isCinematicTour={isCinematicTour}
                  isAutoPan360={isAutoPan360}
                  supportsNativeFullscreen={supportsNativeFullscreen}
                  onToggleCinematicTour={handleToggleCinematicTour}
                  onToggleAutoPan={handleToggleAutoPan}
                  onToggleFullView={handleToggleFullView}
                  onClose={() => setShowMobileDockMore(false)}
                />
              )}

              {/* Unified Single-Row Floating Dock (Compact 0-overflow dock on mobile portrait, full dock on landscape/tablet/desktop) */}
              <div
                data-testid="viewer-bottom-dock"
                className="hud-scroll hud-no-scrollbar"
                style={{
                  ...HUD_GLASS_PILL_STYLE,
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'nowrap',
                  gap: vp.isMobilePortrait ? '4px' : '6px',
                  padding: vp.isMobilePortrait ? '4px 6px' : '5px 8px',
                  borderRadius: '16px',
                  overflowX: 'auto',
                  pointerEvents: 'auto',
                  maxWidth: vp.isMobilePortrait
                    ? 'calc(100vw - var(--sal, 0px) - var(--sar, 0px) - 16px)'
                    : undefined,
                }}
              >
                {/* Segment 1: Navigation */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  <button
                    type="button"
                    id="mode-toggle"
                    data-testid="mode-toggle"
                    onClick={handleToggleMode}
                    title={
                      cameraMode === 'auto_wander'
                        ? 'Switch to First Person'
                        : 'Switch to Auto Wander'
                    }
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '2px',
                      padding: '2px',
                      minHeight: isTouchUi ? (vp.isMobileLandscape ? '36px' : '40px') : undefined,
                      borderRadius: '10px',
                      border: `1px solid ${HUD_COLORS.hairline}`,
                      background: 'rgba(255, 255, 255, 0.04)',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        padding: vp.isMobilePortrait ? '6px 7px' : '4px 10px',
                        borderRadius: '8px',
                        fontSize: '0.72rem',
                        fontWeight: cameraMode === 'first_person' ? 600 : 500,
                        background:
                          cameraMode === 'first_person'
                            ? 'rgba(245, 242, 235, 0.94)'
                            : 'transparent',
                        color:
                          cameraMode === 'first_person'
                            ? '#0f172a'
                            : HUD_COLORS.textSecondary,
                        whiteSpace: 'nowrap',
                        transition: 'background-color 0.16s ease, color 0.16s ease',
                      }}
                    >
                      {vp.isMobilePortrait ? 'FPV' : 'First Person'}
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: vp.isMobilePortrait ? '6px 7px' : '4px 10px',
                        borderRadius: '8px',
                        fontSize: '0.72rem',
                        fontWeight: cameraMode === 'auto_wander' ? 600 : 500,
                        background:
                          cameraMode === 'auto_wander'
                            ? 'rgba(245, 242, 235, 0.94)'
                            : 'transparent',
                        color:
                          cameraMode === 'auto_wander'
                            ? '#0f172a'
                            : HUD_COLORS.textSecondary,
                        whiteSpace: 'nowrap',
                        transition: 'background-color 0.16s ease, color 0.16s ease',
                      }}
                    >
                      {cameraMode === 'auto_wander' && (
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '999px',
                            background: '#d97706',
                          }}
                        />
                      )}
                      <span>{vp.isMobilePortrait ? 'Glide' : 'Auto Wander'}</span>
                    </span>
                  </button>

                  {!vp.isMobilePortrait && (
                    <>
                      <button
                        type="button"
                        data-testid="desktop-more-tools-btn"
                        className="hud-ctrl-btn"
                        onClick={() => setShowDesktopMoreTools((prev) => !prev)}
                        aria-label={isVi ? 'Công cụ góc máy' : 'Camera tools'}
                        aria-expanded={showDesktopMoreTools}
                        title={
                          showDesktopMoreTools
                            ? isVi
                              ? 'Ẩn công cụ góc máy'
                              : 'Hide camera tools'
                            : isVi
                              ? 'Hiện công cụ góc máy (Cinematic, 360°, Khóa chuột)'
                              : 'Camera tools (Cinematic, 360°, Pointer Lock)'
                        }
                        style={{
                          position: 'relative',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: isTouchUi ? '38px' : '30px',
                          height: isTouchUi ? '38px' : '32px',
                          borderRadius: '10px',
                          border:
                            showDesktopMoreTools || isCinematicTour || isAutoPan360 || isPointerLocked
                              ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                              : '1px solid transparent',
                          background:
                            showDesktopMoreTools || isCinematicTour || isAutoPan360 || isPointerLocked
                              ? HUD_COLORS.controlActive
                              : 'transparent',
                          color:
                            showDesktopMoreTools || isCinematicTour || isAutoPan360 || isPointerLocked
                              ? HUD_COLORS.textPrimary
                              : HUD_COLORS.textSecondary,
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        <MoreHorizontal size={15} />
                        {!showDesktopMoreTools && (isCinematicTour || isAutoPan360 || isPointerLocked) && (
                          <span
                            style={{
                              position: 'absolute',
                              bottom: '3px',
                              width: '4px',
                              height: '4px',
                              borderRadius: '999px',
                              background: isCinematicTour
                                ? '#fb7185'
                                : isAutoPan360
                                  ? '#38bdf8'
                                  : '#4ade80',
                            }}
                          />
                        )}
                      </button>

                      {(showDesktopMoreTools || isCinematicTour || isAutoPan360 || isPointerLocked) && (
                        <>
                      <button
                        type="button"
                        data-testid="cinematic-tour-btn"
                        className="hud-ctrl-btn"
                        onClick={handleToggleCinematicTour}
                        aria-label="Cinematic Tour"
                        title={isVi ? 'Cinematic Tour (2.39:1)' : 'Cinematic Tour (2.39:1)'}
                        style={{
                          position: 'relative',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: isTouchUi ? '38px' : '32px',
                          height: isTouchUi ? '38px' : '32px',
                          borderRadius: '10px',
                          border: isCinematicTour
                            ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                            : '1px solid transparent',
                          background: isCinematicTour ? HUD_COLORS.controlActive : 'transparent',
                          color: isCinematicTour ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        <Film size={15} />
                        {isCinematicTour && (
                          <span
                            style={{
                              position: 'absolute',
                              bottom: '3px',
                              width: '4px',
                              height: '4px',
                              borderRadius: '999px',
                              background: '#fb7185',
                            }}
                          />
                        )}
                      </button>

                      <button
                        type="button"
                        data-testid="look-360-btn"
                        className="hud-ctrl-btn"
                        onClick={handleToggleAutoPan}
                        aria-label="360° Auto-Pan"
                        title={isVi ? 'Tự động xoay nhìn 360°' : '360° Auto-Pan'}
                        style={{
                          position: 'relative',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: isTouchUi ? '38px' : '32px',
                          height: isTouchUi ? '38px' : '32px',
                          borderRadius: '10px',
                          border: isAutoPan360
                            ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                            : '1px solid transparent',
                          background: isAutoPan360 ? HUD_COLORS.controlActive : 'transparent',
                          color: isAutoPan360 ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        <Compass size={15} />
                        {isAutoPan360 && (
                          <span
                            style={{
                              position: 'absolute',
                              bottom: '3px',
                              width: '4px',
                              height: '4px',
                              borderRadius: '999px',
                              background: '#38bdf8',
                            }}
                          />
                        )}
                      </button>

                      {!vp.isCoarsePointer && (
                        <button
                          type="button"
                          data-testid="pointer-lock-btn"
                          className="hud-ctrl-btn"
                          onClick={handleTogglePointerLock}
                          aria-label={isPointerLocked ? 'Unlock Pointer' : 'Lock Pointer 360°'}
                          title={
                            isPointerLocked
                              ? isVi
                                ? 'Đang khóa chuột 360° (ESC để thoát)'
                                : 'Pointer locked 360° (ESC to exit)'
                              : isVi
                                ? 'Khóa chuột để xoay tự do 360°'
                                : 'Lock pointer for free 360° look'
                          }
                          style={{
                            position: 'relative',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '32px',
                            height: '32px',
                            borderRadius: '10px',
                            border: isPointerLocked
                              ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                              : '1px solid transparent',
                            background: isPointerLocked ? HUD_COLORS.controlActive : 'transparent',
                            color: isPointerLocked ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          {isPointerLocked ? <Unlock size={15} /> : <Lock size={15} />}
                          {isPointerLocked && (
                            <span
                              style={{
                                position: 'absolute',
                                bottom: '3px',
                                width: '4px',
                                height: '4px',
                                borderRadius: '999px',
                                background: '#4ade80',
                              }}
                            />
                          )}
                        </button>
                      )}
                        </>
                      )}
                    </>
                  )}
                </div>

                <span style={HUD_HAIRLINE_VERTICAL} />

                {/* Segment 2: World */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: vp.isMobilePortrait ? '2px' : '4px', flexShrink: 0 }}>
                  {(() => {
                    const isAtmoModified =
                      showAtmospherePopover ||
                      Math.abs(atmosphereTime - getDefaultAtmosphereHour(activeSlug)) > 0.1 ||
                      atmosphereWeather !== 'clear';
                    return (
                      <button
                        type="button"
                        data-testid="atmosphere-btn"
                        className="hud-ctrl-btn"
                        aria-label={isVi ? 'Thời gian & Thời tiết' : 'Atmosphere'}
                        title={isVi ? 'Thời gian, thời tiết & đồ họa' : 'Atmosphere & graphics'}
                        onClick={() => {
                          audioMgrRef.current?.resume();
                          const next = !showAtmospherePopover;
                          closeAllViewerPopovers();
                          setShowAtmospherePopover(next);
                        }}
                        style={{
                          position: 'relative',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: vp.isMobilePortrait ? '40px' : isTouchUi ? '38px' : '32px',
                          height: vp.isMobilePortrait ? '40px' : isTouchUi ? '38px' : '32px',
                          borderRadius: '10px',
                          border: isAtmoModified
                            ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                            : '1px solid transparent',
                          background: isAtmoModified ? HUD_COLORS.controlActive : 'transparent',
                          color: isAtmoModified ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        <CloudSun size={isTouchUi ? 17 : 15} />
                      </button>
                    );
                  })()}

                  {activePois.length >= 4 && (
                    <button
                      type="button"
                      data-testid="landmark-picker-btn"
                      className="hud-ctrl-btn"
                      aria-label={isVi ? `Địa danh (${activePois.length})` : `Landmarks (${activePois.length})`}
                      title={
                        isVi
                          ? `Danh thắng & Địa danh (${activePois.length})`
                          : `Landmarks (${activePois.length})`
                      }
                      onClick={() => {
                        const next = !showLandmarkPopover;
                        closeAllViewerPopovers();
                        setShowLandmarkPopover(next);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        height: vp.isMobilePortrait ? '40px' : isTouchUi ? '38px' : '32px',
                        padding: vp.isMobilePortrait ? '0 7px' : '0 9px',
                        borderRadius: '10px',
                        border:
                          showLandmarkPopover || selectedPoiIndex !== null
                            ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                            : '1px solid transparent',
                        background:
                          showLandmarkPopover || selectedPoiIndex !== null
                            ? HUD_COLORS.controlActive
                            : 'transparent',
                        color:
                          showLandmarkPopover || selectedPoiIndex !== null
                            ? HUD_COLORS.textPrimary
                            : HUD_COLORS.textSecondary,
                        fontSize: '0.73rem',
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <MapPin
                        size={isTouchUi ? 16 : 14}
                        color={
                          selectedPoiIndex !== null ? currentMeta.accent : HUD_COLORS.textSecondary
                        }
                      />
                      <span>{activePois.length}</span>
                    </button>
                  )}

                  {isWindChimeSanctuary && (
                    <button
                      type="button"
                      data-testid="sanctuary-tools-btn"
                      className="hud-ctrl-btn"
                      aria-label={isVi ? 'Công cụ Vườn Chuông Gió' : 'Sanctuary Tools'}
                      title={isVi ? 'Bầu không khí, điều ước, hoa đăng & chụp ảnh' : 'Mood, wish, lantern & photo'}
                      onClick={() => {
                        const next = !showSanctuaryPopover;
                        closeAllViewerPopovers();
                        setShowSanctuaryPopover(next);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        minWidth: vp.isMobilePortrait ? '40px' : undefined,
                        height: vp.isMobilePortrait ? '40px' : isTouchUi ? '38px' : '32px',
                        padding: vp.isMobilePortrait ? '0 7px' : '0 9px',
                        borderRadius: '10px',
                        border: showSanctuaryPopover
                          ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                          : '1px solid transparent',
                        background: showSanctuaryPopover
                          ? HUD_COLORS.controlActive
                          : 'transparent',
                        color: showSanctuaryPopover
                          ? HUD_COLORS.textPrimary
                          : HUD_COLORS.textSecondary,
                        fontSize: '0.73rem',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <Wind size={isTouchUi ? 16 : 14} color="#f472b6" />
                      {!vp.isMobilePortrait && <span>{isVi ? 'Vườn chuông' : 'Sanctuary'}</span>}
                    </button>
                  )}
                </div>

                <span style={HUD_HAIRLINE_VERTICAL} />

                {/* Segment 3: Audio & View */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: vp.isMobilePortrait ? '2px' : '4px', flexShrink: 0 }}>
                  <div className="hud-audio-group">
                    <button
                      type="button"
                      id="mute-btn"
                      data-testid="mute-toggle"
                      className="hud-ctrl-btn"
                      onClick={handleToggleMute}
                      aria-label={isMuted ? 'Unmute' : 'Mute'}
                      title={isMuted ? (isVi ? 'Bật tiếng' : 'Unmute') : isVi ? 'Tắt tiếng (di chuột để chỉnh âm lượng)' : 'Mute (hover for volume)'}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: vp.isMobilePortrait ? '40px' : isTouchUi ? '38px' : '32px',
                        height: vp.isMobilePortrait ? '40px' : isTouchUi ? '38px' : '32px',
                        borderRadius: '10px',
                        border: isMuted
                          ? '1px solid rgba(239, 68, 68, 0.35)'
                          : '1px solid transparent',
                        background: isMuted ? HUD_COLORS.dangerTint : 'transparent',
                        color: isMuted ? HUD_COLORS.dangerText : HUD_COLORS.textSecondary,
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      {isMuted ? <VolumeX size={isTouchUi ? 17 : 15} /> : <Volume2 size={isTouchUi ? 17 : 15} />}
                      <span className="hud-sr-only">{isMuted ? 'Unmute' : 'Mute'}</span>
                    </button>

                    {!vp.isMobilePortrait && currentTrack && (
                      <div
                        data-testid="now-playing-pill"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '0 8px',
                          height: isTouchUi ? '34px' : '28px',
                          borderRadius: '999px',
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: '1px solid rgba(255, 255, 255, 0.14)',
                          color: HUD_COLORS.textPrimary,
                          fontSize: '12px',
                          maxWidth: '240px',
                          flexShrink: 0,
                        }}
                      >
                        <Music size={12} style={{ opacity: 0.8, flexShrink: 0 }} />
                        <span
                          title={currentTrack.title}
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            fontWeight: 500,
                            maxWidth: '125px',
                          }}
                        >
                          {currentTrack.title}
                        </span>
                        <button
                          type="button"
                          title="Like track"
                          aria-label="Like track"
                          onClick={() => {
                            const next = currentTrack.rating === 'like' ? null : 'like';
                            audioMgrRef.current?.setTrackRating(currentTrack.url, next);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '22px',
                            height: '22px',
                            borderRadius: '999px',
                            border: 'none',
                            background: currentTrack.rating === 'like' ? 'rgba(34, 197, 94, 0.25)' : 'transparent',
                            color: currentTrack.rating === 'like' ? '#4ade80' : HUD_COLORS.textSecondary,
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          <ThumbsUp size={12} />
                        </button>
                        <button
                          type="button"
                          title="Dislike & skip track"
                          aria-label="Dislike track"
                          onClick={() => {
                            const next = currentTrack.rating === 'dislike' ? null : 'dislike';
                            audioMgrRef.current?.setTrackRating(currentTrack.url, next);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '22px',
                            height: '22px',
                            borderRadius: '999px',
                            border: 'none',
                            background: currentTrack.rating === 'dislike' ? 'rgba(239, 68, 68, 0.25)' : 'transparent',
                            color: currentTrack.rating === 'dislike' ? '#f87171' : HUD_COLORS.textSecondary,
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          <ThumbsDown size={12} />
                        </button>
                        {currentTrack.hasPlaylist && (
                          <button
                            type="button"
                            title="Next track"
                            aria-label="Next track"
                            onClick={() => {
                              void audioMgrRef.current?.skipToNextTrack();
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '22px',
                              height: '22px',
                              borderRadius: '999px',
                              border: 'none',
                              background: 'transparent',
                              color: HUD_COLORS.textSecondary,
                              cursor: 'pointer',
                              padding: 0,
                            }}
                          >
                            <SkipForward size={12} />
                          </button>
                        )}
                      </div>
                    )}

                    {!vp.isMobilePortrait && (
                      <div className="hud-audio-tray">
                        <input
                          id="volume-slider"
                          name="volume"
                          data-testid="volume-slider"
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={volume}
                          aria-label="Volume"
                          className="hud-slim-slider"
                          onChange={handleVolumeChange}
                          onPointerUp={(e) => e.currentTarget.blur()}
                          style={{
                            width: '64px',
                            flexShrink: 0,
                            ...getSliderProgressStyle(volume, 0, 1),
                          }}
                        />

                        <button
                          type="button"
                          data-testid="loop-btn"
                          className="hud-ctrl-btn"
                          onClick={handleToggleLoop}
                          aria-label={isLooping ? 'Loop: ON' : 'Loop: OFF'}
                          title={
                            isLooping
                              ? isVi
                                ? 'Lặp nhạc nền: BẬT'
                                : 'Ambient Loop: ON'
                              : isVi
                                ? 'Lặp nhạc nền: TẮT'
                                : 'Ambient Loop: OFF'
                          }
                          style={{
                            position: 'relative',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: isTouchUi ? '38px' : '32px',
                            height: isTouchUi ? '38px' : '32px',
                            borderRadius: '10px',
                            border: isLooping
                              ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                              : '1px solid transparent',
                            background: isLooping ? HUD_COLORS.controlActive : 'transparent',
                            color: isLooping ? HUD_COLORS.textPrimary : HUD_COLORS.textMuted,
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Repeat size={15} />
                          <span className="hud-sr-only">{isLooping ? 'Loop: ON' : 'Loop: OFF'}</span>
                          {isLooping && (
                            <span
                              style={{
                                position: 'absolute',
                                bottom: '3px',
                                width: '4px',
                                height: '4px',
                                borderRadius: '999px',
                                background: '#4ade80',
                              }}
                            />
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid="viewer-settings-btn"
                    className="hud-ctrl-btn"
                    aria-label={isVi ? 'Cài đặt' : 'Settings'}
                    title={isVi ? 'Cài đặt camera & điều khiển' : 'Camera & control settings'}
                    onClick={() => {
                      const next = !showSettingsPopover;
                      closeAllViewerPopovers();
                      setShowSettingsPopover(next);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: vp.isMobilePortrait ? '40px' : isTouchUi ? '38px' : '32px',
                      height: vp.isMobilePortrait ? '40px' : isTouchUi ? '38px' : '32px',
                      borderRadius: '10px',
                      border: showSettingsPopover
                        ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                        : '1px solid transparent',
                      background: showSettingsPopover ? HUD_COLORS.controlActive : 'transparent',
                      color: showSettingsPopover
                        ? HUD_COLORS.textPrimary
                        : HUD_COLORS.textSecondary,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <SlidersHorizontal size={isTouchUi ? 17 : 15} />
                  </button>

                  {vp.isMobilePortrait ? (
                    <button
                      type="button"
                      data-testid="mobile-dock-more-btn"
                      className="hud-ctrl-btn"
                      aria-label={isVi ? 'Thêm chế độ xem' : 'More view modes'}
                      aria-expanded={showMobileDockMore}
                      onClick={() => {
                        const next = !showMobileDockMore;
                        closeAllViewerPopovers();
                        setShowMobileDockMore(next);
                      }}
                      style={{
                        position: 'relative',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '40px',
                        height: '40px',
                        borderRadius: '10px',
                        border:
                          showMobileDockMore || isCinematicTour || isAutoPan360
                            ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                            : '1px solid transparent',
                        background:
                          showMobileDockMore || isCinematicTour || isAutoPan360
                            ? HUD_COLORS.controlActive
                            : 'transparent',
                        color:
                          showMobileDockMore || isCinematicTour || isAutoPan360
                            ? HUD_COLORS.textPrimary
                            : HUD_COLORS.textSecondary,
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <MoreHorizontal size={17} />
                      {(isCinematicTour || isAutoPan360) && (
                        <span
                          style={{
                            position: 'absolute',
                            bottom: '4px',
                            width: '4px',
                            height: '4px',
                            borderRadius: '999px',
                            background: isCinematicTour ? '#fb7185' : '#38bdf8',
                          }}
                        />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="full-view-btn"
                      className="hud-ctrl-btn"
                      onClick={handleToggleFullView}
                      title={
                        supportsNativeFullscreen
                          ? isVi
                            ? 'Xem toàn màn hình sạch (Phím F hoặc nhấp đúp, Esc để thoát)'
                            : 'Full View (F or double-click, Esc to exit)'
                          : isVi
                            ? 'Ẩn giao diện (Clean View)'
                            : 'Clean View (Hide HUD)'
                      }
                      aria-label="Full View (YouTube clean fullscreen mode)"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: isTouchUi ? '38px' : '32px',
                        height: isTouchUi ? '38px' : '32px',
                        borderRadius: '10px',
                        border: '1px solid transparent',
                        background: 'transparent',
                        color: HUD_COLORS.textSecondary,
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <Maximize2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Unified Viewer Settings Popover (Camera Speed, Sensitivity, Pet Speed, Auto-Wander) */}
      {!isFullView && (
        <ViewerSettingsPopover
          open={showSettingsPopover}
          locale={roomLocale}
          settings={viewerSettings}
          isInRoom={isInRoom}
          isPetAutoWander={isPetAutoWander}
          onChange={(next) => {
            applyViewerSettingsNow(next);
            setViewerSettings(next);
          }}
          onReset={() => {
            const defaults = { ...DEFAULT_VIEWER_SETTINGS };
            applyViewerSettingsNow(defaults);
            setViewerSettings(defaults);
          }}
          onTogglePetAutoWander={handleTogglePetAutoWander}
          onClose={() => setShowSettingsPopover(false)}
          onReplayIntro={() => {
            setShowSettingsPopover(false);
            startMapIntro();
          }}
          onOpenRules={() => {
            setShowSettingsPopover(false);
            setShowRulesModal(true);
          }}
          volume={volume}
          isMuted={isMuted}
          isLooping={isLooping}
          onVolumeChange={(val) => {
            setVolume(val);
            const mgr = audioMgrRef.current;
            if (mgr) {
              mgr.resume();
              mgr.setVolume(val);
              setAudioSuspended(mgr.isSuspended());
            }
          }}
          onToggleMute={handleToggleMute}
          onToggleLoop={handleToggleLoop}
        />
      )}

      {/* Spirit Meeting Room: Floating Projected Bubbles + Minimalist Top-Right & Bottom HUD */}
      {!isFullView && isInRoom && roomSnapshot && (
        <Suspense fallback={null}>
          <FloatingSpiritBubbles
            ref={bubblesRef}
            snapshot={roomSnapshot}
            localPlayerId={localPlayerId}
            locale={roomLocale}
            onDeclineContagion={() => roomClientRef.current?.declineContagion()}
            onAcceptCombine={(offerId) => roomClientRef.current?.acceptCombine(offerId)}
          />
          {!focusWindowOpen && (
            <RoomOverlayHUD
              snapshot={roomSnapshot}
              localPlayerId={localPlayerId}
              recentEvents={recentRoomEvents}
              locale={roomLocale}
              cameraViewMode={cameraMode === 'first_person' ? 'first_person' : 'third_person'}
              isFlying={isAvatarFlying}
              isPetAutoWander={isPetAutoWander}
              settingsOpen={showSettingsPopover}
              audioMuted={roomAudioMuted}
              onLocaleChange={handleRoomLocaleChange}
              onToggleAudioMute={() => {
                const nextMuted = !roomAudioMuted;
                setRoomAudioMuted(nextMuted);
                roomAudioRef.current?.setMuted(nextMuted);
              }}
              onToggleCameraView={handleToggleRoomCameraView}
              onToggleFlight={() => {
                avatarMgrRef.current?.toggleFlight();
              }}
              onTogglePetAutoWander={handleTogglePetAutoWander}
              onToggleSettings={() => {
                setShowSettingsPopover((prev) => !prev);
              }}
              onReturnFocus={handleReturnMovementFocus}
              onOpenLobby={() => {
                roomClientRef.current?.connect();
                setShowRoomLobby(true);
              }}
              onLeaveRoom={handleLeaveSpiritRoom}
              onTypingChange={(typing) => avatarMgrRef.current?.setInputBlocked(typing)}
              onSendChat={(text) => {
                roomClientRef.current?.sendChat(text);
                roomAudioRef.current?.playChatBlip(0.8);
                telemetryClient.trackFeatureUse('room_chat', activeSlug);
              }}
              onSendEmote={(emoteId) => {
                roomClientRef.current?.sendEmote(emoteId);
                roomAudioRef.current?.playChatBlip(0.9);
                telemetryClient.trackFeatureUse('room_emote', activeSlug);
              }}
              onTriggerAction={() => avatarMgrRef.current?.triggerLocalAction()}
              onSelectCharacter={(charId) => {
                roomClientRef.current?.changeCharacter(charId);
                avatarMgrRef.current?.triggerCharacterSwapFx(charId);
                roomAudioRef.current?.playActionSfx(charId, 0.9);
                telemetryClient.trackFeatureUse('character_swap', activeSlug);
                handleReturnMovementFocus();
              }}
              onTriggerInteraction={(interactionId) => {
                avatarMgrRef.current?.triggerLocalInteraction(interactionId);
                telemetryClient.trackFeatureUse('room_interaction', activeSlug);
              }}
              onTriggerVfx={(vfxType: SignatureVfxType) => {
                avatarMgrRef.current?.triggerLocalVfx(vfxType);
                roomAudioRef.current?.playVfxSfx(vfxType, 1.0);
              }}
              onUiHover={() => roomAudioRef.current?.playUiHover()}
              onUiSelect={() => roomAudioRef.current?.playUiSelect()}
              onUpdateAccessories={(acc) => roomClientRef.current?.updateAccessories(acc)}
              onPlaceSticker={(stickerId: StickerId) => {
                const pos = avatarMgrRef.current?.getLocalMotionState().pos ?? [0, 0, 0];
                const yaw =
                  cameraCtrlRef.current?.mode === 'third_person'
                    ? cameraCtrlRef.current.getThirdPersonYaw()
                    : (engineRef.current?.getCamera()?.rotation.y ?? 0);
                roomClientRef.current?.placeSticker(stickerId, pos, yaw);
                telemetryClient.trackFeatureUse('room_sticker', activeSlug);
              }}
              onSetLocomotion={(mode) => {
                roomClientRef.current?.setLocomotion(mode);
                roomAudioRef.current?.playMountSfx(mode, 1);
              }}
              onOfferCombine={(formId) => roomClientRef.current?.offerCombine(undefined, formId)}
              onToggleMagnifyEmotes={(enabled) => roomClientRef.current?.toggleMagnifyEmotes(enabled)}
              onToggleSilentMode={(enabled) => roomClientRef.current?.toggleSilentMode(enabled)}
              onToggleRoleSwap={(enabled) => roomClientRef.current?.toggleRoleSwap(enabled)}
              onToggleVotingZone={(active, options) => {
                const pos = avatarMgrRef.current?.getLocalMotionState().pos ?? [0, 0, 0];
                roomClientRef.current?.toggleVotingZone(
                  active,
                  options?.keepCenter ? undefined : pos,
                  options
                );
              }}
              onBotControl={(action, count) => roomClientRef.current?.botControl(action, count)}
              onSpawnMicroEvent={() => roomClientRef.current?.spawnMicroEvent()}
              onEnterFocusWindow={handleEnterFocusWindow}
            />
          )}
          {focusWindowOpen && (() => {
            let remotePlayersCount = 0;
            let studierCount = 0;
            let hasBots = false;
            const coStudiers: Array<{
              id: string;
              name: string;
              characterId: CharacterId;
              studyingSince?: number;
            }> = [];
            for (let i = 0; i < roomSnapshot.players.length; i++) {
              const p = roomSnapshot.players[i];
              if (p.isBot) hasBots = true;
              if (p.studying) {
                studierCount += 1;
                if (p.id !== localPlayerId) {
                  coStudiers.push({
                    id: p.id,
                    name: p.name,
                    characterId: p.characterId,
                    studyingSince: p.studyingSince,
                  });
                }
              }
              if (p.id !== localPlayerId) {
                remotePlayersCount += 1;
              }
            }
            return (
              <FocusWindowOverlay
                isOpen={focusWindowOpen}
                locale={roomLocale}
                characterId={(localRoomPlayer?.characterId as CharacterId) ?? 'meo-huh'}
                remotePlayersCount={remotePlayersCount}
                studierCount={studierCount}
                coStudiers={coStudiers}
                localStudyingSince={localRoomPlayer?.studyingSince}
                hasBots={hasBots}
                onSpawnBots={() => roomClientRef.current?.botControl('spawn', 5)}
                onClearBots={() => roomClientRef.current?.botControl('clear')}
                onBotsStudy={() => roomClientRef.current?.botControl('study')}
                onNudgeHeight={handleFocusNudgeHeight}
                onZoom={handleFocusZoom}
                onResetView={handleFocusResetView}
                onExit={handleExitFocusWindow}
                onTimerCompleteSound={() => {
                  roomAudioRef.current?.playUiSelect();
                  const startedAt = localRoomPlayer?.studyingSince;
                  const elapsedSec = startedAt
                    ? Math.max(60, Math.round((Date.now() - startedAt) / 1000))
                    : 1500;
                  moatClient
                    .recordFocusSession({
                      spaceSlug: activeSlug,
                      intent: 'study',
                      mood: 'calm',
                      durationSec: elapsedSec,
                      completed: true,
                      weather: atmosphereWeatherRef.current,
                      timeOfDay: atmosphereTimeRef.current,
                      coStudiersCount: Math.max(0, studierCount - 1),
                    })
                    .then((res) => {
                      if (res) {
                        setSessionRecap({
                          durationMin: Math.max(1, Math.round(elapsedSec / 60)),
                          earnedXp: res.earnedXp,
                          streakDays: res.profile.currentStreakDays,
                          streakFreezeUsed: res.streakFreezeUsed,
                          coStudiers: Math.max(0, studierCount - 1),
                        });
                      }
                    });
                }}
              />
            );
          })()}
        </Suspense>
      )}

      {/* Lazy Sanctuary Moat Drawer (Focus Profile, Heritage Passport, Persistent World Traces, Study Squads & Notion/OBS Embed) */}
      {showMoatDrawer && (
        <Suspense fallback={null}>
          <SanctuaryMoatDrawer
            isOpen={showMoatDrawer}
            activeSlug={activeSlug}
            activeSpaceName={currentMeta.title}
            onClose={() => setShowMoatDrawer(false)}
            getCurrentCameraSnapshot={() => {
              const cam = engineRef.current?.getCamera();
              const fpv = cameraCtrlRef.current?.getFPVController();
              return {
                position: cam ? [cam.position.x, cam.position.y, cam.position.z] : [0, 2, 0],
                yaw: fpv ? fpv.getYaw() : 0,
                pitch: fpv ? fpv.getPitch() : 0,
                weather: atmosphereWeatherRef.current,
                timeOfDay: atmosphereTimeRef.current,
              };
            }}
            onApplyBookmark={(bm: SanctuaryBookmark) => {
              if (bm.spaceSlug !== activeSlug) {
                handleSwitchSpace(bm.spaceSlug);
                setShowMoatDrawer(false);
                return;
              }
              const pos = new THREE.Vector3(bm.position[0], bm.position[1], bm.position[2]);
              const look = computeLookAtFromYawPitch(pos, bm.yaw, bm.pitch);
              cameraCtrlRef.current?.teleportTo(pos, look, { preservePerch: true });
              setAtmosphereTime(bm.timeOfDay);
              setAtmosphereWeather(bm.weather);
              atmosphereTimeRef.current = bm.timeOfDay;
              atmosphereWeatherRef.current = bm.weather;
              engineRef.current?.setAtmosphereState({ timeOfDay: bm.timeOfDay, weather: bm.weather });
              setShowMoatDrawer(false);
            }}
            onTeleportToPosition={(pos) => {
              const target = new THREE.Vector3(pos[0], pos[1], pos[2]);
              const look = new THREE.Vector3(pos[0], pos[1], pos[2] - 12);
              cameraCtrlRef.current?.teleportTo(target, look, { preservePerch: true });
            }}
            onApplyRemix={(rm: WorldRemixItem) => {
              if (rm.spaceSlug !== activeSlug) {
                handleSwitchSpace(rm.spaceSlug);
                return;
              }
              const pos = new THREE.Vector3(rm.position[0], rm.position[1], rm.position[2]);
              const look = computeLookAtFromYawPitch(pos, rm.yaw, rm.pitch);
              cameraCtrlRef.current?.teleportTo(pos, look, { preservePerch: true });
              setAtmosphereTime(rm.timeOfDay);
              setAtmosphereWeather(rm.weather);
              atmosphereTimeRef.current = rm.timeOfDay;
              atmosphereWeatherRef.current = rm.weather;
              engineRef.current?.setAtmosphereState({ timeOfDay: rm.timeOfDay, weather: rm.weather });
            }}
            onSwitchSpace={(targetSlug) => {
              handleSwitchSpace(targetSlug);
              setShowMoatDrawer(false);
            }}
            onNavigate={onNavigate}
            onOpenAuth={() => setShowAuthModal(true)}
          />
        </Suspense>
      )}

      {/* Session Reflection Recap Card (Wrapped Mini after completing Focus Timer) */}
      {sessionRecap && (
        <SessionRecapModal
          title={currentMeta.title}
          recap={sessionRecap}
          onOpenMoatDrawer={() => {
            setSessionRecap(null);
            setShowMoatDrawer(true);
          }}
          onClose={() => setSessionRecap(null)}
        />
      )}

      {/* Embed Attribution Pill & Global Status Toasts */}
      <ViewerToastsAndEmbedPill
        vp={vp}
        isCleanEmbedMode={isCleanEmbedMode}
        activeSlug={activeSlug}
        spaceTitle={currentMeta.title}
        moatXpToast={moatXpToast}
        roomErrorToast={roomErrorToast}
        windChimeToast={windChimeToast}
        photoMode={photoMode}
      />
      <MultiplayerCrowdShell roomClient={roomClientRef.current} spaceSlug={activeSlug} locale={roomLocale} isCleanEmbedMode={isCleanEmbedMode} onSwitchQuieterMap={() => setShowWorldSwitcher(true)} onPowerModeChange={(m) => engineRef.current?.setPowerMode(m)} />

      {/* Spirit Room Lobby & Avatar Picker Modal */}
      {showRoomLobby && (
        <Suspense fallback={null}>
          <RoomLobbyModal
            isOpen={showRoomLobby}
            locale={roomLocale}
            onLocaleChange={handleRoomLocaleChange}
            publicRooms={publicRooms}
            initialName={localRoomPlayer?.name ?? user?.username ?? ''}
            initialRole={localRoomPlayer?.role ?? (user?.role === 'creator' ? 'host' : 'member')}
            initialCharacterId={(localRoomPlayer?.characterId as CharacterId) ?? 'meo-huh'}
            initialRoomCode={sharedRoomCode}
            isInRoom={isInRoom}
            onClose={() => {
              setShowRoomLobby(false);
              handleReturnMovementFocus();
            }}
            onJoinRoom={handleJoinSpiritRoom}
            onSwitchCharacterOnly={(charId) => {
              roomClientRef.current?.changeCharacter(charId);
              setShowRoomLobby(false);
              handleReturnMovementFocus();
            }}
            onRefreshRooms={fetchLivePublicRooms}
          />
        </Suspense>
      )}

      {/* Creator Live Control Panel */}
      {!isFullView && user?.role === 'creator' && showCreatorPanel && (
        <Suspense fallback={null}>
          <CreatorControlPanel
            space={activeSpace}
            audioManager={audioMgrRef.current}
            onClose={() => setShowCreatorPanel(false)}
            onSpaceCreated={(createdSpace) => {
              setShowCreatorPanel(false);
              const engine = engineRef.current;
              if (engine) {
                const parsedCfg = parseSpaceConfig(createdSpace.config) ?? createdSpace.config;
                engine.switchSpace(
                  { id: createdSpace.id, slug: createdSpace.slug, name: createdSpace.name, config: parsedCfg },
                  parsedCfg
                );
              } else {
                onNavigate(`/space/${createdSpace.slug}`, createdSpace);
              }
            }}
          />
        </Suspense>
      )}

      {/* Tanzaku Wish Modal */}
      {isWindChimeSanctuary && showWishModal && (
        <TanzakuWishModal
          vp={vp}
          isTouchUi={isTouchUi}
          wishDraft={wishDraft}
          onWishDraftChange={setWishDraft}
          onSubmit={handleHangWishSubmit}
          onClose={() => setShowWishModal(false)}
        />
      )}

      {/* Photo Mode Overlay (clean HUD-free framing + calligraphy stamp + PNG download) */}
      {isWindChimeSanctuary && photoMode && (
        <PhotoModeOverlay
          vp={vp}
          isTouchUi={isTouchUi}
          photoFilter={photoFilter}
          photoStamp={photoStamp}
          onSelectFilter={setPhotoFilter}
          onToggleStamp={() => setPhotoStamp((s) => !s)}
          onCapture={handleCaptureSanctuaryPhoto}
          onExit={() => setPhotoMode(false)}
        />
      )}

      {/* Auth Modal */}
      {!isFullView && showAuthModal && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={showAuthModal}
            onClose={() => setShowAuthModal(false)}
          />
        </Suspense>
      )}

      {/* Community Rules & Terms Modal (View Mode) */}
      <CommunityRulesModal
        isOpen={showRulesModal}
        mode="view"
        locale={roomLocale}
        onClose={() => setShowRulesModal(false)}
      />
    </div>
  );
};
