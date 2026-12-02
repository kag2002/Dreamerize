import React, { Suspense, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AtmosphereWeather, SpaceEngine, SpaceLoadProgress } from '../../scene/SpaceEngine';
import { MapTransitionOverlay } from './MapTransitionOverlay';
import {
  DEFAULT_VIEWER_SETTINGS,
  loadViewerSettings,
  saveViewerSettings,
  ViewerSettings,
  ViewerSettingsPopover,
} from './ViewerSettingsPopover';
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
import { AvatarManager } from '../../scene/avatars/AvatarManager';
import { createPixelContactSheetDataUrl } from '../../scene/avatars/PixelSpriteBakery';
import { RoomClient } from '../../network/RoomClient';
import { ProximityAudioEngine } from '../../audio/ProximityAudioEngine';
import {
  getInitialRoomLocale,
  ROOM_DICTIONARY,
  saveRoomLocale,
} from '../../../shared/i18n/roomI18n';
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
import { RoomLobbyModal, RoomLobbyJoinPayload } from '../multiplayer/RoomLobbyModal';
import { RoomOverlayHUD } from '../multiplayer/RoomOverlayHUD';
import { FocusWindowOverlay } from '../multiplayer/FocusWindowOverlay';
import {
  FloatingSpiritBubbles,
  FloatingSpiritBubblesHandle,
} from '../multiplayer/FloatingSpiritBubbles';

const CreatorControlPanel = React.lazy(() =>
  import('../admin/CreatorControlPanel').then((m) => ({ default: m.CreatorControlPanel }))
);
const AuthModal = React.lazy(() =>
  import('../auth/AuthModal').then((m) => ({ default: m.AuthModal }))
);

interface SpaceViewerProps {
  slug: string;
  initialSpaceEntity?: SpaceEntity | null;
  onNavigate: (path: string, spaceEntity?: SpaceEntity | null) => void;
}

const ATMOSPHERE_TIME_PRESETS: Array<{ id: string; label: string; hour: number; icon: string }> = [
  { id: 'dawn', label: 'Bình minh 6h', hour: 6, icon: '🌅' },
  { id: 'day', label: 'Ban ngày 13h', hour: 13, icon: '☀️' },
  { id: 'sunset', label: 'Hoàng hôn 17.5h', hour: 17.5, icon: '🌇' },
  { id: 'night', label: 'Đêm 22h', hour: 22, icon: '🌙' },
];

const NOCTURNAL_SPACE_SLUGS = new Set(['starry-night', 'lantern-night', 'cosmic-blackhole']);
function getDefaultAtmosphereHour(slug: string): number {
  const norm = normalizeBuiltInSlug(slug);
  if (NOCTURNAL_SPACE_SLUGS.has(norm)) return 22;
  if (norm === 'wind-chime-sanctuary') return 17.5;
  return 13;
}

type WindChimeMood = 'day' | 'sunset' | 'night';
type PhotoFilterMode = 'none' | 'warm' | 'film';

interface WindChimeInteractiveSpace {
  setAtmosphereMood?: (mood: WindChimeMood) => void;
  getAtmosphereMood?: () => WindChimeMood;
  ringChimeAtScreenPoint?: (ndcX: number, ndcY: number) => { hit: boolean; frequency?: number };
  hangWishTanzaku?: (text: string) => { id: string; position: THREE.Vector3 };
  releasePondLantern?: () => { id: string; position: THREE.Vector3 };
  startIntroFlyIn?: () => void;
  skipIntroFlyIn?: () => void;
  isIntroFlyInActive?: () => boolean;
}

const ATMOSPHERE_WEATHER_PRESETS: Array<{ id: AtmosphereWeather; label: string; icon: string }> = [
  { id: 'clear', label: 'Trong xanh', icon: '✨' },
  { id: 'mist', label: 'Sương sớm', icon: '🌫️' },
  { id: 'rain', label: 'Mưa nhẹ', icon: '🌧️' },
  { id: 'fireflies', label: 'Đom đóm', icon: '🪲' },
];

const QUALITY_TIER_STORAGE_KEY = 'dreamerize_quality_tier';

const QUALITY_TIER_OPTIONS: Array<{ id: QualityTier; label: string }> = [
  { id: 'low', label: 'Thấp' },
  { id: 'medium', label: 'Trung bình' },
  { id: 'high', label: 'Cao' },
  { id: 'ultra', label: 'Tối đa' },
];

function readStoredQualityTier(): QualityTier | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage?.getItem(QUALITY_TIER_STORAGE_KEY);
    if (raw === 'low' || raw === 'medium' || raw === 'high' || raw === 'ultra') {
      return raw;
    }
  } catch { }
  return null;
}

function parseSpaceConfig(rawConfig: SpaceConfig | string | undefined): SpaceConfig | undefined {
  if (!rawConfig) return undefined;
  if (typeof rawConfig === 'string') {
    try {
      return JSON.parse(rawConfig) as SpaceConfig;
    } catch {
      return undefined;
    }
  }
  return rawConfig;
}

export const SpaceViewer: React.FC<SpaceViewerProps> = ({
  slug,
  initialSpaceEntity = null,
  onNavigate,
}) => {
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
  const [notFound, setNotFound] = useState<boolean>(false);
  const [checkingSlug, setCheckingSlug] = useState<boolean>(!isBuiltIn && !matchingInitial);
  const [activeSlug, setActiveSlug] = useState<string>(() => normalizeBuiltInSlug(normalizedSlug));
  const [activeSpace, setActiveSpace] = useState<ISpace | null>(null);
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
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [volume, setVolume] = useState<number>(0.7);
  const [audioSuspended, setAudioSuspended] = useState<boolean>(false);
  const [activePois, setActivePois] = useState<IPointOfInterest[]>([]);
  const [showLandmarkPopover, setShowLandmarkPopover] = useState<boolean>(false);
  const [selectedPoiIndex, setSelectedPoiIndex] = useState<number | null>(null);
  const [isCinematicTour, setIsCinematicTour] = useState<boolean>(false);
  const [showAtmospherePopover, setShowAtmospherePopover] = useState<boolean>(false);
  const [atmosphereTime, setAtmosphereTime] = useState<number>(() =>
    getDefaultAtmosphereHour(normalizedSlug)
  );
  const [atmosphereWeather, setAtmosphereWeather] = useState<AtmosphereWeather>('clear');
  const [qualityTier, setQualityTier] = useState<QualityTier>(
    () => readStoredQualityTier() ?? 'high'
  );
  const cinematicActivatedWanderRef = useRef<boolean>(false);
  const [isFullView, setIsFullView] = useState<boolean>(false);
  const [showCreatorPanel, setShowCreatorPanel] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [activeElevateDir, setActiveElevateDir] = useState<-1 | 0 | 1>(0);
  const [elevationOffsetMeters, setElevationOffsetMeters] = useState<number>(0);
  const [cameraSpeedMultiplier, setCameraSpeedMultiplier] = useState<number>(1);
  const [zoomPercent, setZoomPercent] = useState<number>(100);

  // Virtual Spirit Meeting Room (Pixel Avatar + Multiplayer + SCAMPER) state
  const [roomLocale, setRoomLocale] = useState<Locale>(() => getInitialRoomLocale());
  const [showRoomLobby, setShowRoomLobby] = useState<boolean>(false);
  const [roomSnapshot, setRoomSnapshot] = useState<RoomStateSnapshot | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const [recentRoomEvents, setRecentRoomEvents] = useState<RoomEvent[]>([]);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [roomAudioMuted, setRoomAudioMuted] = useState<boolean>(false);
  const [isAvatarFlying, setIsAvatarFlying] = useState<boolean>(false);
  const [isPetAutoWander, setIsPetAutoWander] = useState<boolean>(false);
  const [showSettingsPopover, setShowSettingsPopover] = useState<boolean>(false);
  const [viewerSettings, setViewerSettings] = useState<ViewerSettings>(() => loadViewerSettings());
  const viewerSettingsRef = useRef<ViewerSettings>(viewerSettings);
  const [roomErrorToast, setRoomErrorToast] = useState<string | null>(null);
  const [focusWindowOpen, setFocusWindowOpen] = useState<boolean>(false);
  const savedFocusStatusRef = useRef<string | undefined>(undefined);

  // Wind Chime Sanctuary interactive state (Golden Hour mood, Intro banner, Tanzaku wish, Pond Lantern, Photo Mode)
  const [windChimeMood, setWindChimeMood] = useState<WindChimeMood>('sunset');
  const [showWindChimeIntro, setShowWindChimeIntro] = useState<boolean>(false);
  const [showWishModal, setShowWishModal] = useState<boolean>(false);
  const [wishDraft, setWishDraft] = useState<string>('');
  const [windChimeToast, setWindChimeToast] = useState<string | null>(null);
  const [photoMode, setPhotoMode] = useState<boolean>(false);
  const [photoFilter, setPhotoFilter] = useState<PhotoFilterMode>('none');
  const [photoStamp, setPhotoStamp] = useState<boolean>(true);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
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
        if (showWishModal) {
          setShowWishModal(false);
          return;
        }
        if (photoMode) {
          setPhotoMode(false);
          return;
        }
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
            setShowLandmarkPopover(false);
            setShowAtmospherePopover(false);
            setShowSettingsPopover(false);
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
  }, [focusWindowOpen, showAuthModal, showCreatorPanel, showRoomLobby, showWishModal, photoMode]);

  // Wind Chime Sanctuary: 6.5s Cinematic Intro Fly-In + Calligraphic Banner + instant skip on key/click
  useEffect(() => {
    if (!isWindChimeSanctuary || !activeSpace) {
      setShowWindChimeIntro(false);
      setShowWishModal(false);
      setPhotoMode(false);
      return;
    }

    const wcSpace = activeSpace as unknown as WindChimeInteractiveSpace;
    const currentMood = wcSpace.getAtmosphereMood?.() ?? 'sunset';
    setWindChimeMood(currentMood);

    const search = typeof window !== 'undefined' ? window.location?.search ?? '' : '';
    const skipFlag =
      search.includes('skipIntro=1') ||
      (typeof window !== 'undefined' && Boolean((window as any).__skipWindChimeIntro));

    if (skipFlag) {
      wcSpace.skipIntroFlyIn?.();
      setShowWindChimeIntro(false);
      return;
    }

    wcSpace.startIntroFlyIn?.();
    setShowWindChimeIntro(true);

    const dismissIntro = () => {
      if (wcSpace.isIntroFlyInActive?.()) {
        wcSpace.skipIntroFlyIn?.();
      }
      setShowWindChimeIntro(false);
    };

    const bannerTimer = window.setTimeout(() => {
      setShowWindChimeIntro(false);
    }, 6600);

    window.addEventListener('keydown', dismissIntro, { once: true });
    window.addEventListener('pointerdown', dismissIntro, { once: true });
    return () => {
      window.clearTimeout(bannerTimer);
      window.removeEventListener('keydown', dismissIntro);
      window.removeEventListener('pointerdown', dismissIntro);
    };
  }, [isWindChimeSanctuary, activeSpace]);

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
      setResolvedSpaceEntity({ ...initialSpaceEntity, config: parsedCfg });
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
    setCheckingSlug(true);
    fetch(`/api/spaces/${encodeURIComponent(normalizedSlug)}`, { credentials: 'include' })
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
        if (!cancelled) setCheckingSlug(false);
      });

    return () => {
      cancelled = true;
    };
  }, [normalizedSlug, isBuiltIn, initialSpaceEntity]);

  // Mount WebGL SpaceEngine, CameraController, and AudioManager
  useEffect(() => {
    if (checkingSlug || notFound) return;
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let engine: SpaceEngine | null = null;
    let cameraController: CameraController | null = null;
    let audioManager: AudioManager | null = null;

    const targetConfig = parseSpaceConfig(resolvedSpaceEntity?.config);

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
          cameraController.resetElevation();
          engine?.setCinematicLetterbox(0.0);
          cinematicActivatedWanderRef.current = false;
          setIsCinematicTour(false);
          setActiveElevateDir(0);
          setElevationOffsetMeters(0);
          setCameraSpeedMultiplier(1);
          setShowAtmospherePopover(false);
          setAtmosphereTime(getDefaultAtmosphereHour(nextSlug));
          setAtmosphereWeather('clear');
          setActiveSlug(nextSlug);
          setActiveSpace(nextSpace);
          setActivePois(nextSpace.getPointsOfInterest());
          setSelectedPoiIndex(null);
          setShowLandmarkPopover(false);
          if (!findBuiltInSpace(nextSlug)) {
            const nextCfg = (nextSpace as any).config as SpaceConfig | null;
            const fmtLabel = nextCfg?.assetFormat ? nextCfg.assetFormat.toUpperCase() : '3D';
            setCustomSpaceMeta({
              title: nextSpace.name,
              subtitle: `Custom ${fmtLabel} Space • WebGL2 ACES`,
              accent: fmtLabel === 'GLB' ? '#fbbf24' : '#60a5fa',
            });
          } else {
            setCustomSpaceMeta(null);
          }
          const cfg = (nextSpace as any).config as SpaceConfig | null;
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
        if (!findBuiltInSpace(initialSpace.slug) && resolvedSpaceEntity) {
          const fmtLabel = targetConfig?.assetFormat ? targetConfig.assetFormat.toUpperCase() : '3D';
          setCustomSpaceMeta({
            title: resolvedSpaceEntity.name || initialSpace.name,
            subtitle: `Custom ${fmtLabel} Space • WebGL2 ACES`,
            accent: fmtLabel === 'GLB' ? '#fbbf24' : '#60a5fa',
          });
        } else {
          setCustomSpaceMeta(null);
        }
        activeEngine.start();

        const cfg = (initialSpace as any).config as SpaceConfig | null;
        if (cfg?.audio) {
          setVolume(cfg.audio.defaultVolume ?? 0.7);
          activeAudio.loadAndPlay(cfg.audio);
          setAudioSuspended(activeAudio.isSuspended());
        }

        if (isBuiltIn) {
          fetch(`/api/spaces/${encodeURIComponent(initialSpace.id)}`, { credentials: 'include' })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
              if (disposed || !data?.space?.config) return;
              const remoteConfig = parseSpaceConfig(data.space.config);
              if (!remoteConfig) return;
              if (activeEngine.getActiveSpace() === initialSpace) {
                (initialSpace as any).updateConfig(remoteConfig, true);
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
        name: resolvedSpaceEntity?.name || catalog?.viewerTitle || catalog?.name || normalizedSlug,
        subtitle: catalog?.viewerSubtitle,
        accentColor: catalog?.accentColor,
        gradient: catalog?.gradient,
        phase: 'fetching',
        percent: 14,
        requestId: 0,
      });
      const spaceArg = resolvedSpaceEntity
        ? {
          id: resolvedSpaceEntity.id,
          slug: resolvedSpaceEntity.slug,
          name: resolvedSpaceEntity.name,
          config: targetConfig,
        }
        : normalizedSlug;
      SpaceEngine.createSpaceForConfig(spaceArg, targetConfig).then((initialSpace) => {
        mountWithSpace(initialSpace);
      });
    }

    return () => {
      disposed = true;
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
  }, [checkingSlug, notFound, normalizedSlug, isBuiltIn, resolvedSpaceEntity]);

  if (notFound) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'radial-gradient(circle at 50% 30%, #1e293b 0%, #020617 100%)',
          color: '#f8fafc',
          padding: '2rem',
          textAlign: 'center',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '460px',
            background: 'rgba(15, 23, 42, 0.85)',
            border: '1px solid rgba(148, 163, 184, 0.2)',
            borderRadius: '20px',
            padding: '2.5rem 2rem',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
          }}
        >
          <h1 style={{ margin: '0 0 0.75rem', fontSize: '1.65rem', color: '#fbbf24' }}>
            404 — Space Not Found (Không tìm thấy không gian)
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

  const handleElevateStart = (dir: 1 | -1, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch { }
    audioMgrRef.current?.resume();
    setActiveElevateDir(dir);
    cameraCtrlRef.current?.nudgeElevation(dir * 0.5, activeSpace ?? undefined);
    cameraCtrlRef.current?.setVerticalControl(dir);
  };

  const handleElevateStop = () => {
    setActiveElevateDir(0);
    cameraCtrlRef.current?.setVerticalControl(0);
  };

  const handleResetElevation = () => {
    audioMgrRef.current?.resume();
    setActiveElevateDir(0);
    cameraCtrlRef.current?.resetElevation();
    setElevationOffsetMeters(0);
  };

  const handleZoomBy = (deltaFov: number) => {
    audioMgrRef.current?.resume();
    const ctrl = cameraCtrlRef.current;
    if (!ctrl) return;
    ctrl.zoomBy(deltaFov);
    setZoomPercent(ctrl.getZoomPercent());
  };

  const handleResetZoom = () => {
    audioMgrRef.current?.resume();
    const ctrl = cameraCtrlRef.current;
    if (!ctrl) return;
    ctrl.resetZoom();
    setZoomPercent(ctrl.getZoomPercent());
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

  const handleSelectTimePreset = (hour: number) => {
    audioMgrRef.current?.resume();
    setAtmosphereTime(hour);
    engineRef.current?.setAtmosphereState({ timeOfDay: hour, weather: atmosphereWeather });
    telemetryClient.trackFeatureUse('atmosphere_time', activeSlug, { hour });
  };

  const handleSelectWeatherPreset = (nextWeather: AtmosphereWeather) => {
    audioMgrRef.current?.resume();
    setAtmosphereWeather(nextWeather);
    engineRef.current?.setAtmosphereState({ timeOfDay: atmosphereTime, weather: nextWeather });
    telemetryClient.trackFeatureUse(`weather_${nextWeather}`, activeSlug);
  };

  const handleSelectQualityTier = (tier: QualityTier) => {
    audioMgrRef.current?.resume();
    setQualityTier(tier);
    try {
      window.localStorage?.setItem(QUALITY_TIER_STORAGE_KEY, tier);
    } catch { }
    engineRef.current?.setQualityTier(tier);
    telemetryClient.trackFeatureUse(`quality_${tier}`, activeSlug);
  };

  const handleToggleFullView = () => {
    if (focusWindowOpen) return;
    audioMgrRef.current?.resume();
    setIsFullView((prev) => {
      const next = !prev;
      if (next) {
        telemetryClient.trackFeatureUse('full_view', activeSlug);
        setShowLandmarkPopover(false);
        setShowAtmospherePopover(false);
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
        subtitle: builtInMeta.viewerSubtitle,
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
    testId: entry.tabTestId,
    color: entry.accentColor,
  }));

  const isInRoom = Boolean(roomSnapshot);
  const roomDict = ROOM_DICTIONARY[roomLocale];

  const handleRoomLocaleChange = (nextLocale: Locale) => {
    setRoomLocale(nextLocale);
    saveRoomLocale(nextLocale);
  };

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

    setShowAtmospherePopover(false);
    setShowLandmarkPopover(false);
    setFocusWindowOpen(true);
    roomAudioRef.current?.playUiSelect();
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
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;
    if (!start || !isWindChimeSanctuary || !activeSpace) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    const wcSpace = activeSpace as unknown as WindChimeInteractiveSpace;
    const res = wcSpace.ringChimeAtScreenPoint?.(ndcX, ndcY);
    if (res?.hit) {
      showWindChimeNotification('🎐 Tiếng chuông gió vang ngân trong gió...');
    }
  };

  const localRoomPlayer = roomSnapshot?.players.find((p) => p.id === localPlayerId) ?? null;

  return (
    <div
      ref={viewerRootRef}
      data-full-view={isFullView ? 'true' : 'false'}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: '#040711',
        fontFamily: 'system-ui, -apple-system, sans-serif',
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
        onDoubleClick={handleToggleFullView}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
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

      {/* Phase 0 Calligraphic Intro Title Banner for Wind Chime Sanctuary */}
      {isWindChimeSanctuary && showWindChimeIntro && !photoMode && (
        <div
          data-testid="wind-chime-intro-banner"
          style={{
            position: 'fixed',
            top: '16%',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 35,
            pointerEvents: 'none',
            textAlign: 'center',
            padding: '1.1rem 2.2rem',
            borderRadius: '18px',
            background: 'linear-gradient(135deg, rgba(24, 16, 26, 0.56), rgba(44, 24, 34, 0.44))',
            border: '1px solid rgba(255, 214, 178, 0.42)',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 14px 40px rgba(0, 0, 0, 0.35)',
            color: '#fff6ea',
          }}
        >
          <div
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: 'clamp(1.5rem, 3.2vw, 2.35rem)',
              fontWeight: 600,
              letterSpacing: '0.14em',
              textShadow: '0 2px 16px rgba(255, 176, 128, 0.55)',
            }}
          >
            風鈴 · Vườn Chuông Gió
          </div>
          <div
            style={{
              marginTop: '0.35rem',
              fontSize: '0.82rem',
              letterSpacing: '0.18em',
              color: '#ffd8c4',
              textTransform: 'uppercase',
            }}
          >
            Nhấn phím hoặc chạm để tự do khám phá
          </div>
        </div>
      )}

      {/* Viewer HUD Overlay (hidden cleanly in YouTube-style Full View, Focus Window Mode, or Photo Mode) */}
      {!isFullView && !focusWindowOpen && !photoMode && (
        <div
          data-testid="viewer-hud-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '1.15rem 1.4rem',
            zIndex: 20,
          }}
        >
          {/* Top Bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '1rem',
              flexWrap: 'wrap',
            }}
          >
            {/* Left: Exit + Space Title + 4-Space Switcher */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
                pointerEvents: 'auto',
                background: 'rgba(10, 15, 29, 0.72)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                padding: '0.5rem 0.85rem',
                borderRadius: '14px',
                color: '#f8fafc',
              }}
            >
              <a
                href="/"
                data-testid="back-button"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/');
                }}
                style={{
                  color: '#cbd5e1',
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  padding: '0.35rem 0.65rem',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                ← Exit
              </a>

              <div style={{ paddingRight: '0.4rem' }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>
                  {currentMeta.title}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                  {currentMeta.subtitle}
                </div>
              </div>

              {!isInRoom && (
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  {spaceTabs.map((tab) => {
                    const isActive = activeSlug === tab.slug;
                    const isPendingTarget = Boolean(
                      mapLoadProgress?.active &&
                      mapLoadProgress.phase !== 'ready' &&
                      mapLoadProgress.slug === tab.slug
                    );
                    return (
                      <button
                        key={tab.slug}
                        type="button"
                        data-testid={tab.testId}
                        onClick={() => handleSwitchSpace(tab.slug)}
                        style={{
                          padding: '0.35rem 0.65rem',
                          borderRadius: '8px',
                          border: isPendingTarget
                            ? `1px solid ${tab.color}`
                            : isActive
                              ? `1px solid ${tab.color}`
                              : '1px solid transparent',
                          background: isPendingTarget
                            ? `${tab.color}48`
                            : isActive
                              ? `${tab.color}30`
                              : 'rgba(255, 255, 255, 0.06)',
                          color: isActive || isPendingTarget ? '#f8fafc' : '#cbd5e1',
                          fontSize: '0.78rem',
                          fontWeight: isActive || isPendingTarget ? 600 : 400,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.32rem',
                        }}
                      >
                        <span>{tab.label}</span>
                        {isPendingTarget && (
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: tab.color,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {Math.round(mapLoadProgress?.percent ?? 0)}%
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Spirit Room Entry, Creator Panel Trigger & User Session (hidden inside room so RoomOverlayHUD owns top-right) */}
            {!isInRoom && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  pointerEvents: 'auto',
                }}
              >
                <button
                  type="button"
                  data-testid="open-spirit-room-btn"
                  onClick={handleOpenRoomLobby}
                  style={{
                    padding: '0.52rem 0.92rem',
                    borderRadius: '12px',
                    border: '1px solid rgba(56, 189, 248, 0.55)',
                    background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.25), rgba(168, 85, 247, 0.22))',
                    backdropFilter: 'blur(12px)',
                    color: '#e0f2fe',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.38rem',
                    boxShadow: '0 6px 20px rgba(14, 165, 233, 0.25)',
                  }}
                >
                  <span>🐾</span>
                  <span>{roomDict.hud.joinRoomBtn}</span>
                </button>

                {audioSuspended && (
                  <button
                    type="button"
                    onClick={() => {
                      audioMgrRef.current?.resume();
                      setAudioSuspended(false);
                    }}
                    style={{
                      padding: '0.5rem 0.85rem',
                      borderRadius: '12px',
                      border: '1px solid rgba(56, 189, 248, 0.6)',
                      background: 'rgba(10, 15, 29, 0.86)',
                      backdropFilter: 'blur(12px)',
                      color: '#bae6fd',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
                    }}
                  >
                    🔊 Bật âm thanh & nhạc học tập
                  </button>
                )}

                {user?.role === 'creator' && (
                  <button
                    type="button"
                    data-testid="creator-panel-btn"
                    onClick={() => setShowCreatorPanel((prev) => !prev)}
                    style={{
                      padding: '0.55rem 0.9rem',
                      borderRadius: '12px',
                      border: '1px solid rgba(251, 191, 36, 0.45)',
                      background: showCreatorPanel
                        ? 'rgba(251, 191, 36, 0.25)'
                        : 'rgba(10, 15, 29, 0.78)',
                      backdropFilter: 'blur(12px)',
                      color: '#fde68a',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Creator Settings
                  </button>
                )}

                {user ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      background: 'rgba(10, 15, 29, 0.72)',
                      backdropFilter: 'blur(12px)',
                      border: '1px solid rgba(148, 163, 184, 0.2)',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '0.82rem',
                    }}
                  >
                    <span>{user.username}</span>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        textTransform: 'uppercase',
                        padding: '0.15rem 0.4rem',
                        borderRadius: '6px',
                        background:
                          user.role === 'creator'
                            ? 'rgba(251, 191, 36, 0.2)'
                            : 'rgba(56, 189, 248, 0.2)',
                        color: user.role === 'creator' ? '#fde68a' : '#bae6fd',
                      }}
                    >
                      {user.role}
                    </span>
                    <button
                      type="button"
                      data-testid="logout-btn"
                      onClick={() => logout()}
                      style={{
                        background: 'rgba(255, 255, 255, 0.08)',
                        border: 'none',
                        color: '#cbd5e1',
                        padding: '0.25rem 0.55rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                      }}
                    >
                      Log out
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="login-btn"
                    onClick={() => setShowAuthModal(true)}
                    style={{
                      padding: '0.55rem 0.9rem',
                      borderRadius: '12px',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      background: 'rgba(10, 15, 29, 0.72)',
                      backdropFilter: 'blur(12px)',
                      color: '#f8fafc',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    Log in
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bottom Bar: Camera Mode HUD, Subtle Hint & Audio Loop Controls (hidden when inside Spirit Room to keep map clean) */}
          {!isInRoom && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                gap: '1rem',
                flexWrap: 'wrap',
              }}
            >
              {/* Bottom-Left: Camera Mode Indicator, 360° Look & Pointer Lock */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  flexWrap: 'wrap',
                  pointerEvents: 'auto',
                  background: 'rgba(10, 15, 29, 0.75)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '14px',
                  color: '#f8fafc',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.66rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94a3b8' }}>
                    Navigation Mode
                  </div>
                  <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                    {cameraMode === 'auto_wander' ? 'Auto Wander' : 'First Person View'}
                  </div>
                </div>

                <button
                  type="button"
                  id="mode-toggle"
                  data-testid="mode-toggle"
                  onClick={handleToggleMode}
                  style={{
                    padding: '0.42rem 0.78rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(251, 191, 36, 0.4)',
                    background:
                      cameraMode === 'auto_wander'
                        ? 'rgba(251, 191, 36, 0.24)'
                        : 'rgba(255, 255, 255, 0.08)',
                    color: cameraMode === 'auto_wander' ? '#fde68a' : '#f8fafc',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {cameraMode === 'auto_wander' ? 'Auto Wander: ON' : 'Auto Wander'}
                </button>

                <button
                  type="button"
                  data-testid="cinematic-tour-btn"
                  onClick={handleToggleCinematicTour}
                  title="Cinematic Tour: du ngoạn mượt quanh các địa danh với khung hình điện ảnh 2.39:1"
                  style={{
                    padding: '0.42rem 0.78rem',
                    borderRadius: '10px',
                    border: isCinematicTour
                      ? '1px solid rgba(244, 63, 94, 0.7)'
                      : '1px solid rgba(148, 163, 184, 0.25)',
                    background: isCinematicTour
                      ? 'rgba(244, 63, 94, 0.24)'
                      : 'rgba(255, 255, 255, 0.06)',
                    color: isCinematicTour ? '#fecdd3' : '#e2e8f0',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isCinematicTour ? '🎬 Cinematic Tour: ON' : '🎬 Cinematic Tour'}
                </button>

                <button
                  type="button"
                  data-testid="look-360-btn"
                  onClick={handleToggleAutoPan}
                  title="Tự động xoay nhìn toàn cảnh 360° (hoặc kéo chuột / nhấn Q-E)"
                  style={{
                    padding: '0.42rem 0.72rem',
                    borderRadius: '10px',
                    border: isAutoPan360
                      ? '1px solid rgba(56, 189, 248, 0.65)'
                      : '1px solid rgba(148, 163, 184, 0.25)',
                    background: isAutoPan360
                      ? 'rgba(56, 189, 248, 0.22)'
                      : 'rgba(255, 255, 255, 0.06)',
                    color: isAutoPan360 ? '#bae6fd' : '#e2e8f0',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isAutoPan360 ? '🧭 360° Look: ON' : '🧭 360° Look'}
                </button>

                <button
                  type="button"
                  data-testid="pointer-lock-btn"
                  onClick={handleTogglePointerLock}
                  title="Khóa chuột để xoay tự do 360° không chạm mép màn hình (ESC để thoát)"
                  style={{
                    padding: '0.42rem 0.72rem',
                    borderRadius: '10px',
                    border: isPointerLocked
                      ? '1px solid rgba(74, 222, 128, 0.6)'
                      : '1px solid rgba(148, 163, 184, 0.25)',
                    background: isPointerLocked
                      ? 'rgba(74, 222, 128, 0.2)'
                      : 'rgba(255, 255, 255, 0.06)',
                    color: isPointerLocked ? '#bbf7d0' : '#cbd5e1',
                    fontSize: '0.76rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {isPointerLocked ? '🔓 Đang khóa 360° (ESC)' : '🔒 Khóa chuột 360°'}
                </button>
              </div>

              {/* Bottom-Center Subtle Hint */}
              <div
                style={{
                  fontSize: '0.73rem',
                  color: 'rgba(226, 232, 240, 0.85)',
                  background: 'rgba(10, 15, 29, 0.5)',
                  backdropFilter: 'blur(8px)',
                  padding: '0.4rem 0.85rem',
                  borderRadius: '999px',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                }}
              >
                {isPointerLocked
                  ? 'Đã khóa chuột 360° • Cuộn/+/- Zoom • Space/R nâng & C hạ góc máy • Nhấn ESC để thoát'
                  : cameraMode === 'auto_wander'
                    ? 'Kéo chuột nhìn 360° • Cuộn/+/- Zoom • Q/E xoay • Space/R nâng, C hạ góc máy • F: Full View'
                    : 'Kéo chuột xoay 360° • WASD đi • Cuộn/+/- Zoom • Space/R nâng, C hạ góc máy • Q/E xoay • F: Full View'}
              </div>

              {/* Bottom-Right: Audio Loop, Landmarks & Full View Controls */}
              <div style={{ position: 'relative', pointerEvents: 'auto' }}>
                {showLandmarkPopover && activePois.length >= 4 && (
                  <div
                    data-testid="landmark-library-popover"
                    style={{
                      position: 'absolute',
                      bottom: '3.6rem',
                      right: 0,
                      width: '340px',
                      maxHeight: '64vh',
                      overflowY: 'auto',
                      background: 'rgba(10, 15, 29, 0.94)',
                      backdropFilter: 'blur(16px)',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      borderRadius: '16px',
                      padding: '0.95rem',
                      color: '#f8fafc',
                      boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
                      fontSize: '0.8rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '0.7rem',
                        paddingBottom: '0.5rem',
                        borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
                      }}
                    >
                      <div style={{ fontWeight: 700, color: '#fda4af', fontSize: '0.86rem' }}>
                        📍 Danh thắng &amp; Địa danh ({activePois.length})
                      </div>
                      <button
                        type="button"
                        aria-label="Đóng danh sách địa danh"
                        onClick={() => setShowLandmarkPopover(false)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#94a3b8',
                          fontSize: '1rem',
                          cursor: 'pointer',
                          lineHeight: 1,
                        }}
                      >
                        ×
                      </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {poiSections.map((section) => (
                        <div key={section.region ?? 'all-pois'}>
                          {section.region && (
                            <div
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.07em',
                                color: '#94a3b8',
                                marginBottom: '0.35rem',
                              }}
                            >
                              {section.region} ({section.items.length})
                            </div>
                          )}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                            {section.items.map(({ poi, index }) => {
                              const isSelected = selectedPoiIndex === index;
                              return (
                                <button
                                  key={`${index}-${poi.name}`}
                                  type="button"
                                  data-testid={`landmark-poi-${index}`}
                                  onClick={() => handleSelectLandmark(poi, index)}
                                  style={{
                                    textAlign: 'left',
                                    width: '100%',
                                    padding: '0.5rem 0.65rem',
                                    borderRadius: '10px',
                                    border: isSelected
                                      ? `1px solid ${currentMeta.accent}`
                                      : '1px solid rgba(148, 163, 184, 0.16)',
                                    background: isSelected
                                      ? 'rgba(244, 63, 94, 0.18)'
                                      : 'rgba(255, 255, 255, 0.04)',
                                    color: '#f8fafc',
                                    cursor: 'pointer',
                                    transition: 'background 0.15s ease, border-color 0.15s ease',
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      gap: '0.4rem',
                                      fontWeight: isSelected ? 700 : 600,
                                      fontSize: '0.8rem',
                                      color: isSelected ? '#fda4af' : '#f8fafc',
                                    }}
                                  >
                                    <span>
                                      {index + 1}. {poi.name}
                                    </span>
                                    <span style={{ fontSize: '0.67rem', color: '#94a3b8', flexShrink: 0 }}>
                                      Di chuyển →
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {showAtmospherePopover && (
                  <div
                    data-testid="atmosphere-popover"
                    style={{
                      position: 'absolute',
                      bottom: '3.6rem',
                      right: 0,
                      width: '296px',
                      background: 'rgba(10, 15, 29, 0.94)',
                      backdropFilter: 'blur(16px)',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      borderRadius: '16px',
                      padding: '0.9rem',
                      color: '#f8fafc',
                      boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
                      fontSize: '0.78rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '0.65rem',
                        paddingBottom: '0.45rem',
                        borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
                      }}
                    >
                      <div style={{ fontWeight: 700, color: '#bae6fd', fontSize: '0.84rem' }}>
                        🌤️ Thời gian &amp; Thời tiết
                      </div>
                      <button
                        type="button"
                        aria-label="Đóng bảng không khí"
                        onClick={() => setShowAtmospherePopover(false)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#94a3b8',
                          fontSize: '1rem',
                          cursor: 'pointer',
                          lineHeight: 1,
                        }}
                      >
                        ×
                      </button>
                    </div>

                    <div style={{ marginBottom: '0.75rem' }}>
                      <div
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          color: '#94a3b8',
                          marginBottom: '0.35rem',
                        }}
                      >
                        Thời gian
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                        {ATMOSPHERE_TIME_PRESETS.map((preset) => {
                          const active = Math.abs(atmosphereTime - preset.hour) < 0.1;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              data-testid={`atmosphere-time-${preset.id}`}
                              onClick={() => handleSelectTimePreset(preset.hour)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.42rem 0.55rem',
                                borderRadius: '9px',
                                border: active
                                  ? '1px solid rgba(251, 191, 36, 0.65)'
                                  : '1px solid rgba(148, 163, 184, 0.18)',
                                background: active
                                  ? 'rgba(251, 191, 36, 0.2)'
                                  : 'rgba(255, 255, 255, 0.04)',
                                color: active ? '#fde68a' : '#e2e8f0',
                                fontSize: '0.74rem',
                                fontWeight: active ? 600 : 500,
                                cursor: 'pointer',
                              }}
                            >
                              <span>{preset.icon}</span>
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          color: '#94a3b8',
                          marginBottom: '0.35rem',
                        }}
                      >
                        Thời tiết
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                        {ATMOSPHERE_WEATHER_PRESETS.map((preset) => {
                          const active = atmosphereWeather === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              data-testid={`atmosphere-weather-${preset.id}`}
                              onClick={() => handleSelectWeatherPreset(preset.id)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.42rem 0.55rem',
                                borderRadius: '9px',
                                border: active
                                  ? '1px solid rgba(56, 189, 248, 0.65)'
                                  : '1px solid rgba(148, 163, 184, 0.18)',
                                background: active
                                  ? 'rgba(56, 189, 248, 0.2)'
                                  : 'rgba(255, 255, 255, 0.04)',
                                color: active ? '#bae6fd' : '#e2e8f0',
                                fontSize: '0.74rem',
                                fontWeight: active ? 600 : 500,
                                cursor: 'pointer',
                              }}
                            >
                              <span>{preset.icon}</span>
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          color: '#94a3b8',
                          marginBottom: '0.35rem',
                        }}
                      >
                        Chất lượng đồ họa
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                        {QUALITY_TIER_OPTIONS.map((opt) => {
                          const active = qualityTier === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              data-testid={`quality-tier-${opt.id}`}
                              onClick={() => handleSelectQualityTier(opt.id)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '0.4rem 0.55rem',
                                borderRadius: '9px',
                                border: active
                                  ? '1px solid rgba(52, 211, 153, 0.7)'
                                  : '1px solid rgba(148, 163, 184, 0.18)',
                                background: active
                                  ? 'rgba(52, 211, 153, 0.2)'
                                  : 'rgba(255, 255, 255, 0.04)',
                                color: active ? '#a7f3d0' : '#e2e8f0',
                                fontSize: '0.74rem',
                                fontWeight: active ? 600 : 500,
                                cursor: 'pointer',
                              }}
                            >
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    background: 'rgba(10, 15, 29, 0.75)',
                    backdropFilter: 'blur(12px)',
                    border: '1px solid rgba(148, 163, 184, 0.2)',
                    padding: '0.6rem 0.9rem',
                    borderRadius: '14px',
                    color: '#f8fafc',
                  }}
                >
                  <button
                    type="button"
                    id="mute-btn"
                    data-testid="mute-btn"
                    onClick={handleToggleMute}
                    style={{
                      padding: '0.4rem 0.75rem',
                      borderRadius: '8px',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      background: isMuted ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                      color: isMuted ? '#fca5a5' : '#f8fafc',
                      fontSize: '0.82rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    {isMuted ? 'Unmute' : 'Mute'}
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <label htmlFor="volume-slider" style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      Vol
                    </label>
                    <input
                      id="volume-slider"
                      name="volume"
                      data-testid="volume-slider"
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={volume}
                      onChange={handleVolumeChange}
                      style={{ width: '85px', cursor: 'pointer' }}
                    />
                  </div>

                  <button
                    type="button"
                    data-testid="loop-btn"
                    onClick={handleToggleLoop}
                    title="Bật/tắt phát lặp vô tận (Loop nhạc nền)"
                    style={{
                      padding: '0.35rem 0.65rem',
                      borderRadius: '8px',
                      border: isLooping
                        ? '1px solid rgba(74, 222, 128, 0.55)'
                        : '1px solid rgba(148, 163, 184, 0.25)',
                      background: isLooping
                        ? 'rgba(74, 222, 128, 0.18)'
                        : 'rgba(255, 255, 255, 0.06)',
                      color: isLooping ? '#bbf7d0' : '#94a3b8',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    {isLooping ? '🔁 Loop: ON' : '🔁 Loop: OFF'}
                  </button>

                  <button
                    type="button"
                    data-testid="atmosphere-btn"
                    onClick={() => {
                      audioMgrRef.current?.resume();
                      setShowLandmarkPopover(false);
                      setShowSettingsPopover(false);
                      setShowAtmospherePopover((prev) => !prev);
                    }}
                    title="Chọn thời gian & thời tiết (Bình minh / Ban ngày / Hoàng hôn / Đêm)"
                    style={{
                      padding: '0.35rem 0.65rem',
                      borderRadius: '8px',
                      border:
                        showAtmospherePopover || atmosphereTime !== 13 || atmosphereWeather !== 'clear'
                          ? '1px solid rgba(56, 189, 248, 0.6)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                      background:
                        showAtmospherePopover || atmosphereTime !== 13 || atmosphereWeather !== 'clear'
                          ? 'rgba(56, 189, 248, 0.18)'
                          : 'rgba(255, 255, 255, 0.06)',
                      color:
                        showAtmospherePopover || atmosphereTime !== 13 || atmosphereWeather !== 'clear'
                          ? '#bae6fd'
                          : '#e2e8f0',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    🌤️ Không khí
                  </button>

                  {activePois.length >= 4 && (
                    <button
                      type="button"
                      data-testid="landmark-picker-btn"
                      onClick={() => {
                        setShowAtmospherePopover(false);
                        setShowSettingsPopover(false);
                        setShowLandmarkPopover((prev) => !prev);
                      }}
                      title="Chọn địa danh tham quan ngay"
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '8px',
                        border:
                          showLandmarkPopover || selectedPoiIndex !== null
                            ? `1px solid ${currentMeta.accent}`
                            : '1px solid rgba(148,163,184,0.2)',
                        background:
                          showLandmarkPopover || selectedPoiIndex !== null
                            ? 'rgba(244, 63, 94, 0.18)'
                            : 'rgba(255,255,255,0.06)',
                        color: selectedPoiIndex !== null ? '#fda4af' : '#e2e8f0',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                      }}
                    >
                      {activePois.length >= 30 ? `📍 ${activePois.length} Địa Danh` : '📍 Địa danh'}
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="viewer-settings-btn"
                    onClick={() => {
                      setShowAtmospherePopover(false);
                      setShowLandmarkPopover(false);
                      setShowSettingsPopover((prev) => !prev);
                    }}
                    title="Cài đặt tốc độ camera, độ nhạy chuột, tốc độ pet & tự dạo chơi"
                    style={{
                      padding: '0.35rem 0.65rem',
                      borderRadius: '8px',
                      border: showSettingsPopover
                        ? '1px solid rgba(56, 189, 248, 0.7)'
                        : '1px solid rgba(148, 163, 184, 0.25)',
                      background: showSettingsPopover
                        ? 'rgba(56, 189, 248, 0.2)'
                        : 'rgba(255, 255, 255, 0.06)',
                      color: showSettingsPopover ? '#bae6fd' : '#e2e8f0',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    ⚙️ Cài đặt
                  </button>

                  <button
                    type="button"
                    data-testid="full-view-btn"
                    onClick={handleToggleFullView}
                    title="Xem toàn màn hình kiểu YouTube không chữ & nút đè lên (Phím F hoặc nhấp đúp chuột, Esc để thoát)"
                    aria-label="Full View (YouTube clean fullscreen mode)"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.35rem 0.65rem',
                      borderRadius: '8px',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      background: 'rgba(255, 255, 255, 0.08)',
                      color: '#f8fafc',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                      <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                      <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
                      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                    </svg>
                    <span>Full View</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Middle-Right: Camera Elevation Controls (Nâng / Hạ góc máy) & Long-Hold Speed Boost Indicator */}
          {!isInRoom && (
            <div
              data-testid="camera-elevation-controls"
              style={{
                position: 'fixed',
                right: '1.4rem',
                top: '50%',
                transform: 'translateY(-50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.35rem',
                pointerEvents: 'auto',
                touchAction: 'none',
                background: 'rgba(10, 15, 29, 0.78)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(148, 163, 184, 0.22)',
                padding: '0.55rem 0.5rem',
                borderRadius: '14px',
                color: '#f8fafc',
                boxShadow: '0 12px 32px rgba(0, 0, 0, 0.38)',
              }}
            >
              <div
                style={{
                  fontSize: '0.6rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: '#94a3b8',
                }}
              >
                Góc máy
              </div>

              <button
                type="button"
                data-testid="camera-elevate-up"
                aria-label="Nâng góc máy"
                title="Giữ để nâng góc máy lên cao — giữ lâu tăng tốc (Space / R / PageUp)"
                onPointerDown={(e) => handleElevateStart(1, e)}
                onPointerUp={handleElevateStop}
                onPointerCancel={handleElevateStop}
                onLostPointerCapture={handleElevateStop}
                onContextMenu={(e) => e.preventDefault()}
                style={{
                  width: '54px',
                  padding: '0.45rem 0.25rem',
                  borderRadius: '10px',
                  border:
                    activeElevateDir === 1
                      ? '1px solid rgba(56, 189, 248, 0.85)'
                      : '1px solid rgba(148, 163, 184, 0.24)',
                  background:
                    activeElevateDir === 1
                      ? 'rgba(56, 189, 248, 0.28)'
                      : 'rgba(255, 255, 255, 0.08)',
                  color: activeElevateDir === 1 ? '#bae6fd' : '#f8fafc',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.1rem',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <span style={{ fontSize: '0.85rem', lineHeight: 1 }}>▲</span>
                <span>Nâng</span>
              </button>

              <button
                type="button"
                data-testid="camera-elevation-reset"
                title="Nhấn để đưa góc máy về độ cao mặc định"
                onClick={handleResetElevation}
                style={{
                  width: '54px',
                  padding: '0.22rem 0.2rem',
                  borderRadius: '7px',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  color: Math.abs(elevationOffsetMeters) < 0.2 ? '#94a3b8' : '#fde68a',
                  fontSize: '0.66rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {Math.abs(elevationOffsetMeters) < 0.2
                  ? 'Mặt đất'
                  : `${elevationOffsetMeters > 0 ? '+' : ''}${Math.round(elevationOffsetMeters)}m`}
              </button>

              <button
                type="button"
                data-testid="camera-elevate-down"
                aria-label="Hạ góc máy"
                title="Giữ để hạ góc máy xuống thấp — giữ lâu tăng tốc (C / PageDown)"
                onPointerDown={(e) => handleElevateStart(-1, e)}
                onPointerUp={handleElevateStop}
                onPointerCancel={handleElevateStop}
                onLostPointerCapture={handleElevateStop}
                onContextMenu={(e) => e.preventDefault()}
                style={{
                  width: '54px',
                  padding: '0.45rem 0.25rem',
                  borderRadius: '10px',
                  border:
                    showAtmospherePopover ||
                      atmosphereTime !== getDefaultAtmosphereHour(activeSlug) ||
                      atmosphereWeather !== 'clear'
                      ? '1px solid rgba(56, 189, 248, 0.6)'
                      : '1px solid rgba(148, 163, 184, 0.2)',
                  background:
                    showAtmospherePopover ||
                      atmosphereTime !== getDefaultAtmosphereHour(activeSlug) ||
                      atmosphereWeather !== 'clear'
                      ? 'rgba(56, 189, 248, 0.18)'
                      : 'rgba(255, 255, 255, 0.06)',
                  color:
                    showAtmospherePopover ||
                      atmosphereTime !== getDefaultAtmosphereHour(activeSlug) ||
                      atmosphereWeather !== 'clear'
                      ? '#bae6fd'
                      : '#e2e8f0',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.1rem',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <span>Hạ</span>
                <span style={{ fontSize: '0.85rem', lineHeight: 1 }}>▼</span>
              </button>

              <div
                style={{
                  width: '44px',
                  height: '1px',
                  background: 'rgba(148, 163, 184, 0.22)',
                  margin: '0.15rem 0',
                }}
              />

              <div
                style={{
                  fontSize: '0.6rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: '#94a3b8',
                }}
              >
                Zoom
              </div>

              <button
                type="button"
                data-testid="camera-zoom-in"
                aria-label="Phóng to (Zoom in)"
                title="Phóng to — Cuộn chuột lên hoặc phím +"
                onClick={() => handleZoomBy(-8)}
                style={{
                  width: '54px',
                  padding: '0.32rem 0.25rem',
                  borderRadius: '9px',
                  border: '1px solid rgba(148, 163, 184, 0.24)',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#f8fafc',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  lineHeight: 1.1,
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                +
              </button>

              <button
                type="button"
                data-testid="camera-zoom-reset"
                title="Nhấn để đặt lại Zoom về 100% (phím 0)"
                onClick={handleResetZoom}
                style={{
                  width: '54px',
                  padding: '0.2rem 0.2rem',
                  borderRadius: '7px',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  color: zoomPercent === 100 ? '#94a3b8' : '#7dd3fc',
                  fontSize: '0.66rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {zoomPercent}%
              </button>

              <button
                type="button"
                data-testid="camera-zoom-out"
                aria-label="Thu nhỏ (Zoom out)"
                title="Thu nhỏ — Cuộn chuột xuống hoặc phím -"
                onClick={() => handleZoomBy(8)}
                style={{
                  width: '54px',
                  padding: '0.32rem 0.25rem',
                  borderRadius: '9px',
                  border: '1px solid rgba(148, 163, 184, 0.24)',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#f8fafc',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  lineHeight: 1.1,
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                −
              </button>

              {cameraSpeedMultiplier >= 1.2 && (
                <div
                  data-testid="camera-speed-badge"
                  style={{
                    marginTop: '0.15rem',
                    padding: '0.2rem 0.45rem',
                    borderRadius: '999px',
                    background: 'rgba(56, 189, 248, 0.22)',
                    border: '1px solid rgba(56, 189, 248, 0.5)',
                    color: '#bae6fd',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  ⚡ ×{cameraSpeedMultiplier.toFixed(1)}
                </div>
              )}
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
        />
      )}

      {/* Spirit Meeting Room: Floating Projected Bubbles + Minimalist Top-Right & Bottom HUD */}
      {!isFullView && isInRoom && roomSnapshot && (
        <>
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
                onTimerCompleteSound={() => roomAudioRef.current?.playUiSelect()}
              />
            );
          })()}
        </>
      )}

      {/* Room Error Toast */}
      {roomErrorToast && (
        <div
          style={{
            position: 'fixed',
            top: '4.5rem',
            right: '1.4rem',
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

      {/* Spirit Room Lobby & Avatar Picker Modal */}
      <RoomLobbyModal
        isOpen={showRoomLobby}
        locale={roomLocale}
        onLocaleChange={handleRoomLocaleChange}
        publicRooms={publicRooms}
        initialName={localRoomPlayer?.name ?? user?.username ?? ''}
        initialRole={localRoomPlayer?.role ?? (user?.role === 'creator' ? 'host' : 'member')}
        initialCharacterId={(localRoomPlayer?.characterId as CharacterId) ?? 'meo-huh'}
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
        onRefreshRooms={() => roomClientRef.current?.connect()}
      />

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

      {/* Wind Chime Sanctuary Interactive Toolbar: Mood Toggle + Hang Wish + Release Lantern + Photo Mode */}
      {isWindChimeSanctuary && !isFullView && !focusWindowOpen && !photoMode && (
        <div
          data-testid="wind-chime-sanctuary-bar"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: '5.1rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 26,
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            flexWrap: 'wrap',
            justifyContent: 'center',
            padding: '0.38rem 0.65rem',
            borderRadius: '999px',
            background: 'rgba(18, 16, 28, 0.68)',
            border: '1px solid rgba(255, 206, 178, 0.34)',
            backdropFilter: 'blur(12px)',
            boxShadow: '0 8px 26px rgba(0, 0, 0, 0.28)',
          }}
        >
          {(
            [
              { id: 'day', label: '☀️ Ngày' },
              { id: 'sunset', label: '🌇 Hoàng hôn' },
              { id: 'night', label: '🏮 Đêm đèn lồng' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelectWindChimeMood(m.id)}
              style={{
                padding: '0.28rem 0.68rem',
                borderRadius: '999px',
                border:
                  windChimeMood === m.id
                    ? '1px solid rgba(255, 202, 158, 0.85)'
                    : '1px solid transparent',
                background:
                  windChimeMood === m.id
                    ? 'linear-gradient(135deg, rgba(244, 152, 108, 0.45), rgba(236, 118, 148, 0.38))'
                    : 'rgba(255, 255, 255, 0.06)',
                color: windChimeMood === m.id ? '#fff7ed' : '#e2d7d2',
                fontSize: '0.74rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {m.label}
            </button>
          ))}

          <span style={{ width: '1px', height: '16px', background: 'rgba(255,255,255,0.2)', margin: '0 0.15rem' }} />

          <button
            type="button"
            onClick={() => setShowWishModal(true)}
            style={{
              padding: '0.28rem 0.72rem',
              borderRadius: '999px',
              border: '1px solid rgba(255, 192, 208, 0.48)',
              background: 'rgba(244, 114, 158, 0.22)',
              color: '#ffe4ef',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            🎋 Treo điều ước
          </button>

          <button
            type="button"
            onClick={handleReleasePondLantern}
            style={{
              padding: '0.28rem 0.72rem',
              borderRadius: '999px',
              border: '1px solid rgba(253, 211, 128, 0.5)',
              background: 'rgba(245, 158, 11, 0.22)',
              color: '#fef3c7',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            🏮 Thả hoa đăng
          </button>

          <button
            type="button"
            onClick={() => setPhotoMode(true)}
            style={{
              padding: '0.28rem 0.72rem',
              borderRadius: '999px',
              border: '1px solid rgba(186, 230, 253, 0.45)',
              background: 'rgba(56, 189, 248, 0.18)',
              color: '#e0f2fe',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            📸 Chụp ảnh
          </button>
        </div>
      )}

      {/* Tanzaku Wish Modal */}
      {isWindChimeSanctuary && showWishModal && (
        <div
          onClick={() => setShowWishModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(10, 8, 18, 0.58)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(92vw, 410px)',
              padding: '1.35rem 1.45rem',
              borderRadius: '18px',
              background: 'linear-gradient(155deg, rgba(34, 22, 34, 0.96), rgba(20, 18, 30, 0.96))',
              border: '1px solid rgba(255, 200, 182, 0.45)',
              boxShadow: '0 20px 54px rgba(0, 0, 0, 0.48)',
              color: '#fff5ec',
            }}
          >
            <div style={{ fontSize: '1.05rem', fontWeight: 700, fontFamily: 'Georgia, serif' }}>
              🎋 Viết điều ước lên dải Tanzaku
            </div>
            <p style={{ margin: '0.4rem 0 0.85rem', fontSize: '0.8rem', color: '#e2cfc8', lineHeight: 1.45 }}>
              Dải giấy washi phát sáng sẽ được treo lên cành Anh Đào cổ thụ và đung đưa cùng tiếng chuông gió.
            </p>
            <input
              type="text"
              maxLength={48}
              value={wishDraft}
              onChange={(e) => setWishDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleHangWishSubmit();
              }}
              placeholder="Ví dụ: Bình an, hạnh phúc và thật nhiều nắng ấm..."
              autoFocus
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '0.62rem 0.8rem',
                borderRadius: '10px',
                border: '1px solid rgba(255, 212, 188, 0.42)',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#fff8f0',
                fontSize: '0.86rem',
                outline: 'none',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.55rem', marginTop: '0.95rem' }}>
              <button
                type="button"
                onClick={() => setShowWishModal(false)}
                style={{
                  padding: '0.42rem 0.9rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'transparent',
                  color: '#d6cbc6',
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                }}
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={handleHangWishSubmit}
                style={{
                  padding: '0.42rem 1.05rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(255, 198, 214, 0.7)',
                  background: 'linear-gradient(135deg, #ec6f99, #f59e6b)',
                  color: '#fff',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Treo điều ước
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Mode Overlay (clean HUD-free framing + calligraphy stamp + PNG download) */}
      {isWindChimeSanctuary && photoMode && (
        <>
          {photoStamp && (
            <div
              style={{
                position: 'fixed',
                left: '2rem',
                bottom: '2rem',
                zIndex: 45,
                pointerEvents: 'none',
                padding: '0.55rem 1.1rem',
                borderRadius: '10px',
                background: 'rgba(15, 18, 28, 0.42)',
                border: '1px solid rgba(255, 214, 170, 0.55)',
                color: '#fff3e2',
                fontFamily: 'Georgia, serif',
                fontSize: '1.05rem',
                letterSpacing: '0.08em',
              }}
            >
              風鈴 · Vườn Chuông Gió
            </div>
          )}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              bottom: '1.5rem',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 50,
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.45rem 0.75rem',
              borderRadius: '999px',
              background: 'rgba(16, 16, 26, 0.78)',
              border: '1px solid rgba(255, 214, 180, 0.4)',
              backdropFilter: 'blur(12px)',
            }}
          >
            {(
              [
                { id: 'none', label: 'Gốc' },
                { id: 'warm', label: 'Hoàng hôn ấm' },
                { id: 'film', label: 'Phim Nhật' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPhotoFilter(f.id)}
                style={{
                  padding: '0.3rem 0.65rem',
                  borderRadius: '999px',
                  border: photoFilter === f.id ? '1px solid #ffd5b5' : '1px solid transparent',
                  background: photoFilter === f.id ? 'rgba(255, 180, 140, 0.32)' : 'rgba(255,255,255,0.06)',
                  color: '#fff5ec',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                }}
              >
                {f.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPhotoStamp((s) => !s)}
              style={{
                padding: '0.3rem 0.65rem',
                borderRadius: '999px',
                border: photoStamp ? '1px solid #ffd5b5' : '1px solid rgba(255,255,255,0.18)',
                background: photoStamp ? 'rgba(255, 214, 170, 0.25)' : 'transparent',
                color: '#fff5ec',
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              Ấn triện
            </button>
            <button
              type="button"
              onClick={handleCaptureSanctuaryPhoto}
              style={{
                padding: '0.34rem 0.9rem',
                borderRadius: '999px',
                border: '1px solid rgba(255, 214, 170, 0.8)',
                background: 'linear-gradient(135deg, #f59e6b, #ec6f99)',
                color: '#fff',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              📸 Lưu ảnh PNG
            </button>
            <button
              type="button"
              onClick={() => setPhotoMode(false)}
              style={{
                padding: '0.3rem 0.7rem',
                borderRadius: '999px',
                border: '1px solid rgba(255,255,255,0.22)',
                background: 'transparent',
                color: '#e2d7d2',
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              Thoát
            </button>
          </div>
        </>
      )}

      {/* Wind Chime Sanctuary Poetic Toast */}
      {windChimeToast && (
        <div
          style={{
            position: 'fixed',
            bottom: photoMode ? '5.2rem' : '5.5rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 55,
            pointerEvents: 'none',
            padding: '0.5rem 1.05rem',
            borderRadius: '999px',
            background: 'rgba(24, 18, 30, 0.82)',
            border: '1px solid rgba(255, 206, 178, 0.48)',
            color: '#fff4e6',
            fontSize: '0.8rem',
            fontWeight: 600,
            backdropFilter: 'blur(8px)',
          }}
        >
          {windChimeToast}
        </div>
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
    </div>
  );
};
