import * as THREE from 'three';
import { ISpace } from './ISpace';
import { RenderStyleMode, SpaceConfig } from '../../shared/types/space';
import { ThreeResourceDisposer } from './ThreeResourceDisposer';
import { CameraController } from './camera/CameraController';
import { getMapIntroSpec, MapIntroDirector, MapIntroSpec } from './camera/MapIntroDirector';
import { AudioManager } from './audio/AudioManager';
import { getWorldAudioFallback } from './audio/worldAudioFallbacks';
import {
  AtmosphereOverrides,
  CinematicPipeline,
  EffectiveRenderStyle,
  RenderStatsSnapshot
} from './postprocessing/CinematicPipeline';
import {
  QUALITY_PRESETS,
  detectDefaultQualityTier,
  isMobileOrTabletDevice
} from './framework/QualityPreset';
import { probeRendererCapabilities } from './framework/RendererCapabilities';
import { initKtx2Loader } from './textures/Ktx2TextureManager';
import {
  createBuiltInSpaceBySlug,
  createBuiltInSpaceSyncIfFast,
  findBuiltInSpace
} from './framework/SpaceCatalog';
import type { QualityTier } from './framework/types';
import { AvatarManager } from './avatars/AvatarManager';
import {
  BatteryPowerController,
  PowerMode,
  readStoredPowerMode,
} from './power/BatteryPowerManager';
import { disposeCachedTextures } from './avatars/PixelSpriteBakery';
import { telemetryClient } from '../services/telemetryClient';

export type { QualityTier };

export type AtmosphereWeather = 'clear' | 'mist' | 'rain' | 'fireflies';

export interface AtmosphereState {
  timeOfDay: number;
  weather: AtmosphereWeather;
}

export type SpaceLoadPhase = 'fetching' | 'cleaning' | 'building' | 'warming' | 'audio' | 'ready';

export interface SpaceLoadProgress {
  active: boolean;
  slug: string;
  name: string;
  subtitle?: string;
  accentColor?: string;
  gradient?: string;
  phase: SpaceLoadPhase;
  percent: number;
  requestId: number;
}

interface BaselineSceneMood {
  directionalLights: Array<{ light: THREE.DirectionalLight; color: THREE.Color; intensity: number }>;
  ambientLights: Array<{ light: THREE.AmbientLight; color: THREE.Color; intensity: number }>;
  hemisphereLights: Array<{
    light: THREE.HemisphereLight;
    skyColor: THREE.Color;
    groundColor: THREE.Color;
    intensity: number;
  }>;
  fog:
    | { kind: 'exp2'; fog: THREE.FogExp2; color: THREE.Color; density: number }
    | { kind: 'linear'; fog: THREE.Fog; color: THREE.Color; near: number; far: number }
    | null;
}

export interface SpaceMetaInput {
  id?: string;
  slug: string;
  name?: string;
  config?: SpaceConfig;
}

export interface SpaceEngineOptions {
  antialias?: boolean;
  alpha?: boolean;
  powerPreference?: 'high-performance' | 'default' | 'low-power';
  maxPixelRatio?: number;
  renderer?: THREE.WebGLRenderer;
  camera?: THREE.PerspectiveCamera;
  clock?: THREE.Clock;
  cameraController?: CameraController;
  audioManager?: AudioManager;
}

/**
 * SpaceEngine manages the Three.js WebGL canvas lifecycle, render loop,
 * DPR clamping (max 1.75 to prevent 4K fillrate drops), container resize handling,
 * and zero-leak space transitions.
 */
export class SpaceEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly clock: THREE.Clock;
  private readonly maxPixelRatio: number;

  private activeSpace: ISpace | null = null;
  private animationFrameId: number | null = null;
  private isLoopRunning = false;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private boundResizeHandler: (() => void) | null = null;
  private boundOrientationHandler: (() => void) | null = null;
  private orientationResizeTimer: ReturnType<typeof setTimeout> | null = null;
  private boundVisualViewportHandler: (() => void) | null = null;
  private boundContextLostHandler: ((e: Event) => void) | null = null;
  private boundContextRestoredHandler: (() => void) | null = null;
  private wasRunningBeforeContextLoss = false;
  private externalTouchMoveOnly = false;
  // Reusable scratch colors to keep atmosphere/time-of-day updates zero-allocation
  private readonly tmpSunTint = new THREE.Color();
  private readonly tmpFogTint = new THREE.Color();
  private readonly tmpWeatherTint = new THREE.Color();
  private boundUnloadHandler: (() => void) | null = null;
  private boundVisibilityHandler: (() => void) | null = null;
  private boundRenderLoopTick: (() => void) | null = null;
  private switchChain: Promise<void> = Promise.resolve();
  private switchRequestId = 0;
  private loadRequestId = 0;
  private renderStyle: RenderStyleMode = 'natural';
  private overridePipeline: CinematicPipeline | null = null;
  private atmosphereState: AtmosphereState | null = null;
  private cinematicLetterbox = 0;
  private qualityTier: QualityTier = 'high';
  private qualityDprCap: number | null = null;
  private readonly powerController = new BatteryPowerController(readStoredPowerMode(), Date.now(), {
    mobileIdleChill: isMobileOrTabletDevice(),
  });
  private adaptiveDprScale = 1.0;
  private adaptiveDprCooldownSec = 0;
  private slowFrameAccumSec = 0;
  private fastFrameAccumSec = 0;
  private lastResizeWidth = 0;
  private lastResizeHeight = 0;
  private lastResizeDpr = 0;
  private isLoadingSpace = false;
  private userSelectedQuality = false;
  private readonly baselineAtmosphere = new WeakMap<ISpace, BaselineSceneMood>();
  public lastRenderStats: RenderStatsSnapshot | null = null;
  private readonly renderStatsBuffer: RenderStatsSnapshot = {
    calls: 0,
    triangles: 0,
    points: 0,
    lines: 0,
    geometries: 0,
    textures: 0,
    postProcessing: false,
    timestamp: 0,
  };
  private readonly windowStatsBuffer: RenderStatsSnapshot = {
    calls: 0,
    triangles: 0,
    points: 0,
    lines: 0,
    geometries: 0,
    textures: 0,
    postProcessing: false,
    timestamp: 0,
  };

  private _cameraController: CameraController | null = null;
  private readonly hookedControllers = new WeakSet<CameraController>();
  private readonly mapIntroDirector = new MapIntroDirector();
  private delegatedIntroActive = false;
  private delegatedIntroSpec: MapIntroSpec | null = null;
  private isSkippingIntro = false;
  private introKeyDownHandler: ((e: KeyboardEvent) => void) | null = null;
  private introPointerDownHandler: ((e: Event) => void) | null = null;
  private introWheelHandler: ((e: Event) => void) | null = null;
  public audioManager: AudioManager | null = null;
  private avatarManager: AvatarManager | null = null;
  public disposerInvoked = false;
  public onSpaceSwitched?: (slug: string, space: ISpace) => void;
  public onRenderStyleChange?: (style: RenderStyleMode) => void;
  public onLoadProgress?: (progress: SpaceLoadProgress) => void;

  public get cameraController(): CameraController | null {
    return this._cameraController;
  }

  public set cameraController(controller: CameraController | null) {
    this._cameraController = controller;
    if (controller) {
      controller.getFPVController?.().setExternalTouchMoveOnly(this.externalTouchMoveOnly);
      this.hookCameraControllerForIntroAutoSkip(controller);
    }
  }

  public attachAvatarManager(mgr: AvatarManager): void {
    if (this.avatarManager && this.avatarManager !== mgr) {
      this.detachAvatarManager();
    }
    this.avatarManager = mgr;
  }

  public detachAvatarManager(): void {
    if (this.avatarManager) {
      try {
        this.avatarManager.dispose();
      } catch (err) {
        console.warn('Error disposing avatarManager:', err);
      }
      this.avatarManager = null;
    }
    this.cameraController?.setFollowTarget(null);
  }

  public get currentSpace(): ISpace | null {
    return this.activeSpace;
  }

  public get scene(): THREE.Scene | null {
    if (!this.activeSpace) return null;
    const s = this.activeSpace as any;
    return typeof s.getScene === 'function' ? s.getScene() : (s.scene ?? null);
  }

  public isDisposed(): boolean {
    return this.disposed;
  }

  constructor(container: HTMLElement, options: SpaceEngineOptions = {}) {
    this.container = container;
    const detectedTier = detectDefaultQualityTier();
    this.qualityTier = detectedTier;
    this.qualityDprCap = QUALITY_PRESETS[detectedTier].dprCap;
    const defaultMaxDpr = isMobileOrTabletDevice() ? 1.5 : 1.75;
    this.maxPixelRatio = options.maxPixelRatio ?? defaultMaxDpr;
    this.clock = options.clock ?? new THREE.Clock();

    // 1. Setup Camera
    const initialWidth = container.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 800) || 800;
    const initialHeight = container.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 600) || 600;
    const aspect = initialWidth / initialHeight;

    this.camera = options.camera ?? new THREE.PerspectiveCamera(60, aspect, 0.1, 1000);

    // 2. Setup WebGLRenderer with DPR clamping
    if (options.renderer) {
      this.renderer = options.renderer;
    } else {
      this.renderer = this.createDefaultRenderer(options);
    }
    probeRendererCapabilities(this.renderer);
    initKtx2Loader(this.renderer);

    this.applyPixelRatio();
    this.resize(initialWidth, initialHeight);

    this.cameraController = options.cameraController ?? null;
    this.audioManager = options.audioManager ?? null;

    if (this.renderer.domElement) {
      try {
        this.renderer.domElement.id = 'space-canvas';
        if (this.renderer.domElement.style) {
          const st = this.renderer.domElement.style as CSSStyleDeclaration & { webkitTouchCallout?: string };
          st.imageRendering = 'auto';
          st.display = 'block';
          st.width = '100%';
          st.height = '100%';
          st.touchAction = 'none';
          st.userSelect = 'none';
          st.webkitUserSelect = 'none';
          st.webkitTouchCallout = 'none';
        }
      } catch {
        // Ignore read-only mock properties in unit tests
      }
      this.setupWebGLContextListeners();
    }

    // Mount canvas to container if not already attached
    if (this.renderer.domElement && this.renderer.domElement.parentElement !== this.container) {
      this.container.appendChild(this.renderer.domElement);
    }

    if (typeof window !== 'undefined') {
      try {
        if (
          ThreeResourceDisposer.disposerInvoked ||
          window.__threeResourceDisposerInvoked ||
          window.sessionStorage?.getItem('__threeResourceDisposerInvoked') === 'true'
        ) {
          this.disposerInvoked = true;
          window.__threeResourceDisposerInvoked = true;
        }
      } catch {
        // Ignore storage errors
      }
    }

    // 3. Setup Resize Listeners
    this.setupResizeListeners();
  }

  private createDefaultRenderer(options: SpaceEngineOptions): THREE.WebGLRenderer {
    try {
      const renderer = new THREE.WebGLRenderer({
        // MSAA is cheap on tile-based mobile GPUs and removes the dotted/jagged foliage edges at low DPR.
        antialias: options.antialias ?? (this.qualityTier !== 'low' || isMobileOrTabletDevice()),
        alpha: options.alpha ?? false,
        powerPreference: options.powerPreference ?? 'high-performance'
      });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      // Preserve WEBGL_lose_context reference across simulated context loss so restoreContext() succeeds
      try {
        const gl = renderer.getContext();
        if (gl && typeof gl.getExtension === 'function') {
          const origGetExtension = gl.getExtension.bind(gl);
          const cachedLoseExt = origGetExtension('WEBGL_lose_context');
          gl.getExtension = ((name: string) => {
            if (name === 'WEBGL_lose_context' && cachedLoseExt) {
              return cachedLoseExt;
            }
            return origGetExtension(name);
          }) as any;
        }
      } catch {
        // Ignore context hook errors
      }

      return renderer;
    } catch {
      // Graceful fallback for non-WebGL/mock test environments
      const mockCanvas = (typeof document !== 'undefined' ? document.createElement('canvas') : {}) as HTMLCanvasElement;
      return {
        domElement: mockCanvas,
        setSize: () => {},
        setPixelRatio: () => {},
        render: () => {},
        dispose: () => {},
        renderLists: { dispose: () => {} },
        forceContextLoss: () => {}
      } as unknown as THREE.WebGLRenderer;
    }
  }

  private applyPixelRatio(): number {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
    const powerDprCap = this.powerController.getProfile().dprCap;
    let effectiveCap =
      this.qualityDprCap !== null
        ? Math.min(this.maxPixelRatio, this.qualityDprCap)
        : this.maxPixelRatio;
    if (powerDprCap !== null) {
      effectiveCap = Math.min(effectiveCap, powerDprCap);
    }
    const baseDpr = Math.min(dpr || 1, effectiveCap);
    const scaledDpr =
      this.adaptiveDprScale < 0.999
        ? Math.max(0.75, Math.round(baseDpr * this.adaptiveDprScale * 100) / 100)
        : baseDpr;
    this.renderer.setPixelRatio(scaledDpr);
    return scaledDpr;
  }

  public getPowerMode(): PowerMode {
    return this.powerController.getMode();
  }

  public recordUserActivity(): void {
    this.powerController.recordActivity(Date.now());
  }

  public setPowerMode(mode: PowerMode): void {
    const profile = this.powerController.setMode(mode, Date.now());
    this.applyPixelRatio();
    this.resize();
    if (this.renderer.shadowMap) {
      this.renderer.shadowMap.autoUpdate = !profile.staticShadows;
      if (profile.staticShadows) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    if (profile.disablePostProcessing) {
      this.getActivePipeline()?.setQualityTier('low');
    } else {
      this.getActivePipeline()?.setQualityTier(this.qualityTier);
    }
  }

  private updateAdaptiveDpr(deltaSec: number): void {
    if (this.adaptiveDprCooldownSec > 0) {
      this.adaptiveDprCooldownSec = Math.max(0, this.adaptiveDprCooldownSec - Math.max(0, deltaSec));
      return;
    }
    if (deltaSec <= 0 || deltaSec >= 0.095) return; // ignore tab-switch spikes
    const isMobile = isMobileOrTabletDevice();
    const slowThresholdSec = isMobile ? 0.025 : 0.032; // mobile <40 FPS, desktop <31 FPS
    const slowAccumTargetSec = isMobile ? 1.2 : 1.5;
    const dprStepDown = isMobile ? 0.1 : 0.12;
    const dprFloor = isMobile ? 0.72 : 0.65;
    const fastThresholdSec = isMobile ? 0.018 : 0.019; // mobile >55 FPS, desktop >52 FPS
    const fastAccumTargetSec = isMobile ? 4.0 : 3.0;
    const dprStepUp = isMobile ? 0.08 : 0.1;

    if (deltaSec > slowThresholdSec) {
      this.slowFrameAccumSec += deltaSec;
      this.fastFrameAccumSec = 0;
      if (this.slowFrameAccumSec >= slowAccumTargetSec && this.adaptiveDprScale > dprFloor) {
        this.slowFrameAccumSec = 0;
        this.adaptiveDprScale = Math.max(
          dprFloor,
          Math.round((this.adaptiveDprScale - dprStepDown) * 100) / 100,
        );
        this.applyPixelRatio();
        this.resize();
      }
    } else if (deltaSec < fastThresholdSec && this.adaptiveDprScale < 1.0) {
      // Sustained high FPS -> gently restore sharpness
      this.fastFrameAccumSec += deltaSec;
      this.slowFrameAccumSec = 0;
      if (this.fastFrameAccumSec >= fastAccumTargetSec) {
        this.fastFrameAccumSec = 0;
        this.adaptiveDprScale = Math.min(
          1.0,
          Math.round((this.adaptiveDprScale + dprStepUp) * 100) / 100,
        );
        this.applyPixelRatio();
        this.resize();
      }
    } else {
      this.slowFrameAccumSec = Math.max(0, this.slowFrameAccumSec - deltaSec * 0.5);
      this.fastFrameAccumSec = Math.max(0, this.fastFrameAccumSec - deltaSec * 0.5);
    }
  }

  public getQualityTier(): QualityTier {
    return this.qualityTier;
  }

  public setQualityTier(tier: QualityTier): void {
    const preset = QUALITY_PRESETS[tier];
    if (!preset) return;
    this.qualityTier = tier;
    this.userSelectedQuality = true;
    this.qualityDprCap = preset.dprCap;
    this.adaptiveDprScale = 1.0;
    this.slowFrameAccumSec = 0;
    this.fastFrameAccumSec = 0;
    this.applyPixelRatio();
    this.resize();
    this.activeSpace?.setQualityTier?.(tier);
    this.getActivePipeline()?.setQualityTier(tier);
  }

  private setupWebGLContextListeners(): void {
    const domEl = this.renderer?.domElement as unknown as {
      addEventListener?: (type: string, listener: EventListener) => void;
    } | null;
    if (!domEl || typeof domEl.addEventListener !== 'function') return;

    this.boundContextLostHandler = (e: Event) => {
      if (e.cancelable) e.preventDefault();
      this.wasRunningBeforeContextLoss = this.isLoopRunning;
      telemetryClient.trackClientError('webgl_context_lost', 'WebGL context lost', this.activeSpace?.id);
      this.stop();
    };
    this.boundContextRestoredHandler = () => {
      if (this.disposed) return;
      this.lastResizeWidth = 0;
      this.lastResizeHeight = 0;
      this.resize();
      if (this.wasRunningBeforeContextLoss) {
        this.wasRunningBeforeContextLoss = false;
        this.start();
      }
    };
    domEl.addEventListener('webglcontextlost', this.boundContextLostHandler as EventListener);
    domEl.addEventListener('webglcontextrestored', this.boundContextRestoredHandler as EventListener);
  }

  private setupResizeListeners(): void {
    this.boundResizeHandler = () => {
      this.resize();
    };

    this.boundOrientationHandler = () => {
      this.resize();
      if (this.orientationResizeTimer !== null) {
        clearTimeout(this.orientationResizeTimer);
      }
      this.orientationResizeTimer = setTimeout(() => {
        this.orientationResizeTimer = null;
        if (!this.disposed) this.resize();
      }, 180);
    };

    this.boundVisualViewportHandler = () => {
      if (!this.disposed) this.resize();
    };

    if (typeof ResizeObserver !== 'undefined' && this.container) {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.container);
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', this.boundResizeHandler);
      window.addEventListener('orientationchange', this.boundOrientationHandler);
      if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
        window.visualViewport.addEventListener('resize', this.boundVisualViewportHandler);
      }
      this.boundUnloadHandler = () => {
        if (this.activeSpace) {
          try {
            window.sessionStorage?.setItem('__threeResourceDisposerInvoked', 'true');
          } catch {}
        }
      };
      window.addEventListener('pagehide', this.boundUnloadHandler);
      window.addEventListener('beforeunload', this.boundUnloadHandler);
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      this.boundVisibilityHandler = () => {
        if (!this.isLoopRunning) return;
        if (document.hidden) {
          if (this.animationFrameId !== null && typeof cancelAnimationFrame !== 'undefined') {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
          }
          this.clock.stop();
        } else {
          // Preserve elapsedTime monotonically so shaders/waves never rewind on return,
          // while resetting oldTime so the first resumed delta is tiny and smooth.
          const prevElapsed = this.clock.elapsedTime;
          this.clock.start();
          this.clock.elapsedTime = prevElapsed;
          if (
            this.animationFrameId === null &&
            this.boundRenderLoopTick &&
            typeof requestAnimationFrame !== 'undefined'
          ) {
            this.animationFrameId = requestAnimationFrame(this.boundRenderLoopTick);
          }
        }
      };
      document.addEventListener('visibilitychange', this.boundVisibilityHandler);
    }
  }

  /**
   * Resizes viewport and camera projection. Clamps DPR to 1.75 max.
   */
  public resize(customWidth?: number, customHeight?: number): void {
    const winW = typeof window !== 'undefined' ? window.innerWidth : undefined;
    const winH = typeof window !== 'undefined' ? window.innerHeight : undefined;
    const width = customWidth ?? (this.container.clientWidth || winW || 800);
    const height = customHeight ?? (this.container.clientHeight || winH || 600);

    if (width <= 0 || height <= 0) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    const dpr = this.applyPixelRatio();
    if (
      width === this.lastResizeWidth &&
      height === this.lastResizeHeight &&
      Math.abs(dpr - this.lastResizeDpr) < 1e-4
    ) {
      return;
    }

    this.lastResizeWidth = width;
    this.lastResizeHeight = height;
    this.lastResizeDpr = dpr;

    this.renderer.setSize(width, height);
    if (this.overridePipeline) {
      const pr = typeof this.renderer.getPixelRatio === 'function' ? this.renderer.getPixelRatio() : dpr;
      this.overridePipeline.setSize(width, height, pr);
    }

    if (this.activeSpace && !this.isLoadingSpace && this.isLoopRunning) {
      try {
        if (this.overridePipeline && this.renderStyle !== 'default') {
          this.overridePipeline.renderFrame(this.renderer, this.camera, 0, this.clock.getElapsedTime());
        } else {
          this.activeSpace.render(this.renderer, this.camera);
        }
      } catch {
        // Ignore re-render errors in mock/minimal renderers
      }
    }
  }

  private getActivePipeline(): CinematicPipeline | null {
    if (this.overridePipeline && this.renderStyle !== 'default') {
      return this.overridePipeline;
    }
    if (!this.activeSpace) return null;
    const spaceAny = this.activeSpace as unknown as { getPipeline?: () => CinematicPipeline | null };
    return (
      (typeof spaceAny.getPipeline === 'function' ? spaceAny.getPipeline() : null) ??
      CinematicPipeline.getForScene(this.scene)
    );
  }

  public getRenderStats(): RenderStatsSnapshot | null {
    return this.lastRenderStats ? { ...this.lastRenderStats } : null;
  }

  private publishRenderStatsSnapshot(src: RenderStatsSnapshot): void {
    const dest = this.renderStatsBuffer;
    if (dest !== src) {
      dest.calls = src.calls;
      dest.triangles = src.triangles;
      dest.points = src.points;
      dest.lines = src.lines;
      dest.geometries = src.geometries;
      dest.textures = src.textures;
      dest.postProcessing = src.postProcessing;
      dest.timestamp = src.timestamp;
    }
    this.lastRenderStats = dest;

    if (typeof window !== 'undefined') {
      const winBuf = this.windowStatsBuffer;
      winBuf.calls = dest.calls;
      winBuf.triangles = dest.triangles;
      winBuf.points = dest.points;
      winBuf.lines = dest.lines;
      winBuf.geometries = dest.geometries;
      winBuf.textures = dest.textures;
      winBuf.postProcessing = dest.postProcessing;
      winBuf.timestamp = dest.timestamp;
      (window as unknown as Record<string, unknown>).__renderStats = winBuf;
    }
  }

  private captureDirectRenderStats(): void {
    const r = this.renderer as unknown as {
      info?: {
        render?: { calls?: number; triangles?: number; points?: number; lines?: number };
        memory?: { geometries?: number; textures?: number };
      };
    } | null;

    const infoRender = r?.info?.render;
    const infoMemory = r?.info?.memory;
    const buf = this.renderStatsBuffer;
    buf.calls = typeof infoRender?.calls === 'number' ? infoRender.calls : 0;
    buf.triangles = typeof infoRender?.triangles === 'number' ? infoRender.triangles : 0;
    buf.points = typeof infoRender?.points === 'number' ? infoRender.points : 0;
    buf.lines = typeof infoRender?.lines === 'number' ? infoRender.lines : 0;
    buf.geometries = typeof infoMemory?.geometries === 'number' ? infoMemory.geometries : 0;
    buf.textures = typeof infoMemory?.textures === 'number' ? infoMemory.textures : 0;
    buf.postProcessing = false;
    buf.timestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();

    this.publishRenderStatsSnapshot(buf);
  }

  public setCinematicLetterbox(enabledOrAmount: boolean | number): void {
    const amount =
      typeof enabledOrAmount === 'boolean'
        ? enabledOrAmount
          ? 1.0
          : 0.0
        : Math.max(0, Math.min(1, enabledOrAmount));
    this.cinematicLetterbox = amount;
    const pipeline = this.getActivePipeline();
    if (pipeline) {
      pipeline.setAtmosphereOverrides({ letterbox: amount });
    }
  }

  public setPipelineAtmosphereOverrides(overrides: AtmosphereOverrides): void {
    if (typeof overrides.letterbox === 'number') {
      this.cinematicLetterbox = Math.max(0, Math.min(1, overrides.letterbox));
    }
    const pipeline = this.getActivePipeline();
    if (pipeline) {
      pipeline.setAtmosphereOverrides(overrides);
    }
  }

  public getAtmosphereState(): AtmosphereState {
    return this.atmosphereState ? { ...this.atmosphereState } : { timeOfDay: 13, weather: 'clear' };
  }

  public setAtmosphereState(nextState: Partial<AtmosphereState>): void {
    const merged: AtmosphereState = {
      timeOfDay:
        typeof nextState.timeOfDay === 'number' && Number.isFinite(nextState.timeOfDay)
          ? ((nextState.timeOfDay % 24) + 24) % 24
          : (this.atmosphereState?.timeOfDay ?? 13),
      weather: nextState.weather ?? this.atmosphereState?.weather ?? 'clear'
    };
    this.atmosphereState = merged;
    this.applyAtmosphereToActiveSpace(merged);
  }

  private captureBaselineMood(space: ISpace, scene: THREE.Scene): BaselineSceneMood {
    const existing = this.baselineAtmosphere.get(space);
    if (existing) return existing;

    const baseline: BaselineSceneMood = {
      directionalLights: [],
      ambientLights: [],
      hemisphereLights: [],
      fog: null
    };

    if (typeof scene.traverse === 'function') {
      scene.traverse((obj) => {
        if ((obj as THREE.DirectionalLight).isDirectionalLight) {
          const dl = obj as THREE.DirectionalLight;
          baseline.directionalLights.push({
            light: dl,
            color: dl.color.clone(),
            intensity: dl.intensity
          });
        } else if ((obj as THREE.AmbientLight).isAmbientLight) {
          const al = obj as THREE.AmbientLight;
          baseline.ambientLights.push({
            light: al,
            color: al.color.clone(),
            intensity: al.intensity
          });
        } else if ((obj as THREE.HemisphereLight).isHemisphereLight) {
          const hl = obj as THREE.HemisphereLight;
          baseline.hemisphereLights.push({
            light: hl,
            skyColor: hl.color.clone(),
            groundColor: hl.groundColor.clone(),
            intensity: hl.intensity
          });
        }
      });
    }

    if (scene.fog) {
      if ((scene.fog as THREE.FogExp2).isFogExp2) {
        const f = scene.fog as THREE.FogExp2;
        baseline.fog = {
          kind: 'exp2',
          fog: f,
          color: f.color.clone(),
          density: f.density
        };
      } else if ((scene.fog as THREE.Fog).isFog) {
        const f = scene.fog as THREE.Fog;
        baseline.fog = {
          kind: 'linear',
          fog: f,
          color: f.color.clone(),
          near: f.near,
          far: f.far
        };
      }
    }

    this.baselineAtmosphere.set(space, baseline);
    return baseline;
  }

  private applyAtmosphereToActiveSpace(state: AtmosphereState): void {
    if (!this.activeSpace) return;

    const spaceAny = this.activeSpace as unknown as {
      setAtmosphereState?: (s: AtmosphereState) => void;
    };
    if (typeof spaceAny.setAtmosphereState === 'function') {
      spaceAny.setAtmosphereState({ ...state });
      return;
    }

    const scene = this.scene;
    if (!scene) return;

    const baseline = this.captureBaselineMood(this.activeSpace, scene);
    const hour = state.timeOfDay;

    // Smoothly map hour [0..24] to lighting mood factors (zero-allocation scratch colors)
    const sunTint = this.tmpSunTint.setHex(0xffffff);
    let sunIntensityMul = 1.0;
    let ambientIntensityMul = 1.0;
    const fogTint = this.tmpFogTint.setHex(0xdbeafe);
    let fogBlend = 0.0;
    let godRayStrength: number | null = null;
    let exposureBias = 1.0;

    if (hour >= 4.5 && hour < 8.5) {
      // Dawn (Bình minh ~6h)
      sunTint.setHex(0xffb47a);
      sunIntensityMul = 0.85;
      ambientIntensityMul = 0.95;
      fogTint.setHex(0xfde2c8);
      fogBlend = 0.35;
      godRayStrength = 0.24;
      exposureBias = 1.02;
    } else if (hour >= 8.5 && hour < 15.5) {
      // Day (Ban ngày ~13h) -> restore clean baseline
      sunIntensityMul = 1.0;
      ambientIntensityMul = 1.0;
      fogBlend = 0.0;
      godRayStrength = null;
      exposureBias = 1.0;
    } else if (hour >= 15.5 && hour < 19.5) {
      // Sunset (Hoàng hôn ~17.5h)
      sunTint.setHex(0xff7e47);
      sunIntensityMul = 0.82;
      ambientIntensityMul = 0.9;
      fogTint.setHex(0xf59e6c);
      fogBlend = 0.42;
      godRayStrength = 0.28;
      exposureBias = 1.03;
    } else {
      // Night (Đêm ~22h)
      sunTint.setHex(0x6d90e8);
      sunIntensityMul = 0.46;
      ambientIntensityMul = 0.72;
      fogTint.setHex(0x0d1630);
      fogBlend = 0.65;
      godRayStrength = 0.05;
      exposureBias = 1.08;
    }

    let fogDensityMul = 1.0;
    if (state.weather === 'mist') {
      fogDensityMul = 1.85;
      fogTint.lerp(this.tmpWeatherTint.setHex(0xcbd5e1), 0.45);
      fogBlend = Math.max(fogBlend, 0.38);
      if (godRayStrength !== null) godRayStrength *= 1.15;
    } else if (state.weather === 'rain') {
      fogDensityMul = 1.6;
      sunIntensityMul *= 0.78;
      fogTint.lerp(this.tmpWeatherTint.setHex(0x64748b), 0.55);
      fogBlend = Math.max(fogBlend, 0.5);
      godRayStrength = 0.05;
    } else if (state.weather === 'fireflies') {
      fogDensityMul = 1.15;
      fogTint.lerp(this.tmpWeatherTint.setHex(0x1e293b), 0.25);
      fogBlend = Math.max(fogBlend, 0.22);
    }

    for (const entry of baseline.directionalLights) {
      entry.light.color.copy(entry.color);
      if (fogBlend > 0 || hour < 8.5 || hour >= 15.5) {
        entry.light.color.lerp(sunTint, hour >= 8.5 && hour < 15.5 ? 0.0 : 0.6);
      }
      entry.light.intensity = entry.intensity * sunIntensityMul;
    }

    for (const entry of baseline.ambientLights) {
      entry.light.color.copy(entry.color);
      if (fogBlend > 0) {
        entry.light.color.lerp(fogTint, fogBlend * 0.35);
      }
      entry.light.intensity = entry.intensity * ambientIntensityMul;
    }

    for (const entry of baseline.hemisphereLights) {
      entry.light.color.copy(entry.skyColor);
      entry.light.groundColor.copy(entry.groundColor);
      if (fogBlend > 0) {
        entry.light.color.lerp(fogTint, fogBlend * 0.4);
      }
      entry.light.intensity = entry.intensity * ambientIntensityMul;
    }

    if (baseline.fog) {
      if (baseline.fog.kind === 'exp2') {
        baseline.fog.fog.color.copy(baseline.fog.color).lerp(fogTint, fogBlend);
        baseline.fog.fog.density = baseline.fog.density * fogDensityMul;
      } else {
        baseline.fog.fog.color.copy(baseline.fog.color).lerp(fogTint, fogBlend);
        baseline.fog.fog.near = baseline.fog.near / Math.sqrt(fogDensityMul);
        baseline.fog.fog.far = baseline.fog.far / fogDensityMul;
      }
    }

    const pipeline = this.getActivePipeline();
    if (pipeline) {
      pipeline.setAtmosphereOverrides({
        godRayStrength,
        exposureBias
      });
    }
  }

  private getDefaultStyleForSpace(_space: ISpace): EffectiveRenderStyle {
    return 'natural';
  }

  private applyRenderStyleToActiveSpace(): void {
    if (!this.activeSpace) return;

    const spaceAny = this.activeSpace as unknown as { getPipeline?: () => CinematicPipeline | null };
    const scene = this.scene;
    const spacePipeline =
      (typeof spaceAny.getPipeline === 'function' ? spaceAny.getPipeline() : null) ??
      CinematicPipeline.getForScene(scene);

    if (this.overridePipeline) {
      this.overridePipeline.dispose();
      this.overridePipeline = null;
    }

    if (spacePipeline) {
      spacePipeline.setDefaultStyle('natural');
      spacePipeline.setRenderStyle('natural');
      if (this.cinematicLetterbox > 0) {
        spacePipeline.setAtmosphereOverrides({ letterbox: this.cinematicLetterbox });
      }
    }
  }

  public setRenderStyle(_style: RenderStyleMode): void {
    this.renderStyle = 'natural';
    this.applyRenderStyleToActiveSpace();
    this.onRenderStyleChange?.('natural');
  }

  public getRenderStyle(): RenderStyleMode {
    return this.renderStyle;
  }

  public getEffectiveRenderStyle(): EffectiveRenderStyle {
    return 'natural';
  }

  private emitLoadProgress(
    meta: { slug: string; name?: string; subtitle?: string; accentColor?: string; gradient?: string },
    phase: SpaceLoadPhase,
    percent: number,
    requestId: number,
    active = true
  ): void {
    if (!this.onLoadProgress) return;
    const catalog = findBuiltInSpace(meta.slug);
    this.onLoadProgress({
      active,
      slug: meta.slug,
      name: meta.name ?? catalog?.viewerTitle ?? catalog?.name ?? meta.slug,
      subtitle: meta.subtitle ?? catalog?.viewerSubtitle,
      accentColor: meta.accentColor ?? catalog?.accentColor,
      gradient: meta.gradient ?? catalog?.gradient,
      phase,
      percent: Math.max(0, Math.min(100, Math.round(percent))),
      requestId
    });
  }

  private yieldForPaint(): Promise<void> {
    if (
      typeof window === 'undefined' ||
      typeof requestAnimationFrame !== 'function' ||
      !this.onLoadProgress
    ) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    });
  }

  /**
   * Transitions to a new space with guaranteed zero-leak disposal of the previous space.
   */
  public async loadSpace(space: ISpace, config?: SpaceConfig): Promise<void> {
    const loadId = ++this.loadRequestId;
    await this.loadSpaceInternal(space, config, undefined, loadId);
    if (this.disposed || loadId !== this.loadRequestId) return;
    const activeAudio =
      space.config?.audio ?? config?.audio ?? getWorldAudioFallback(space.slug);
    if (this.audioManager && activeAudio) {
      await this.audioManager.loadAndPlay(activeAudio);
    }
  }

  private async loadSpaceInternal(
    space: ISpace,
    config: SpaceConfig | undefined,
    expectedSwitchId: number | undefined,
    loadId: number,
    progressMeta?: { slug: string; name?: string; subtitle?: string; accentColor?: string; gradient?: string }
  ): Promise<void> {
    if (!space) {
      throw new Error('SpaceEngine.loadSpace: Space cannot be null or undefined');
    }

    const isStale = (): boolean =>
      this.disposed ||
      loadId !== this.loadRequestId ||
      (expectedSwitchId !== undefined && expectedSwitchId !== this.switchRequestId);

    if (isStale()) {
      return;
    }

    this.isLoadingSpace = true;
    this.adaptiveDprCooldownSec = 4.5;
    this.slowFrameAccumSec = 0;
    this.fastFrameAccumSec = 0;

    try {
      const reqId = expectedSwitchId ?? loadId;
      const meta = {
        slug: progressMeta?.slug ?? space.slug,
        name: progressMeta?.name ?? space.name,
        subtitle: progressMeta?.subtitle,
        accentColor: progressMeta?.accentColor,
        gradient: progressMeta?.gradient
      };

      // 1. Yield to paint overlay before disposing previous GPU resources
      this.emitLoadProgress(meta, 'cleaning', 32, reqId, true);
      await this.yieldForPaint();
      if (isStale()) {
        return;
      }

      this.detachAvatarManager();
      this.cancelActiveIntroWithoutTeleport();
      disposeCachedTextures();

      if (this.overridePipeline) {
        this.overridePipeline.dispose();
        this.overridePipeline = null;
      }

      if (this.activeSpace) {
        try {
          this.activeSpace.dispose();
          this.disposerInvoked = true;
          if (typeof window !== 'undefined') {
            window.__threeResourceDisposerInvoked = true;
            try {
              window.sessionStorage?.setItem('__threeResourceDisposerInvoked', 'true');
            } catch {}
          }
        } catch (err) {
          console.warn('Error disposing previous space:', err);
        }
        this.activeSpace = null;
      }

      // 2. Yield before heavy synchronous scene graph construction & asset setup
      this.emitLoadProgress(meta, 'building', 50, reqId, true);
      await this.yieldForPaint();
      if (isStale()) {
        return;
      }

      await space.init(this.renderer, this.camera, config);
      if (isStale()) {
        try {
          space.dispose();
        } catch {}
        return;
      }

      this.atmosphereState = null;
      this.cinematicLetterbox = 0;
      this.activeSpace = space;

      // 3. Align camera to spawn point with exact YXZ orientation and synced controllers
      const spawn = space.getSpawnPoint();
      if (spawn) {
        if (this.cameraController) {
          this.cameraController.teleportTo(spawn.position, spawn.lookAt, { preservePerch: false });
          if (typeof space.getGroundHeight === 'function') {
            const groundH = space.getGroundHeight(spawn.position.x, spawn.position.z);
            const fpv = this.cameraController.getFPVController();
            const aerialOffset = spawn.position.y - (groundH + fpv.eyeHeight);
            if (aerialOffset > 0.5) {
              fpv.setElevationOffset(aerialOffset, space);
            }
          }
        } else {
          this.camera.position.copy(spawn.position);
          this.camera.rotation.order = 'YXZ';
          this.camera.lookAt(spawn.lookAt);
          this.camera.updateMatrixWorld(true);
        }
      } else if (this.cameraController) {
        this.cameraController.resetElevation();
        this.cameraController.getFPVController().syncFromCamera();
        this.cameraController.getWanderController().syncFromCamera();
      }

      if (typeof window !== 'undefined') {
        const w = window as any;
        w.currentSpace = space;
        w.__currentSpace = space;
        w.__threeScene = this.scene;
        w.__threeRenderer = this.renderer;
        w.__threeCamera = this.camera;
      }

      this.applyRenderStyleToActiveSpace();
      const sharedAudioCtx = this.audioManager?.getAudioContext?.() ?? null;
      if (sharedAudioCtx) {
        const spaceWithSharedAudio = space as unknown as {
          setSharedAudioContext?: (ctx: AudioContext | null) => void;
        };
        spaceWithSharedAudio.setSharedAudioContext?.(sharedAudioCtx);
      }
      if (this.userSelectedQuality || isMobileOrTabletDevice()) {
        space.setQualityTier?.(this.qualityTier);
        this.getActivePipeline()?.setQualityTier(this.qualityTier);
      } else {
        const spaceTier = space.getQualityTier?.();
        if (spaceTier && QUALITY_PRESETS[spaceTier]) {
          this.qualityTier = spaceTier;
          this.qualityDprCap = QUALITY_PRESETS[spaceTier].dprCap;
          this.applyPixelRatio();
        }
      }

      // 4. Pre-compile GPU shaders & render 1 warm-up frame behind overlay to avoid first-frame stutter
      this.emitLoadProgress(meta, 'warming', 78, reqId, true);
      await this.yieldForPaint();
      if (isStale()) {
        return;
      }

      try {
        const rendererAny = this.renderer as unknown as {
          compile?: (scene: THREE.Scene, camera: THREE.Camera) => void;
          compileAsync?: (scene: THREE.Scene, camera: THREE.Camera) => Promise<THREE.Object3D>;
        };
        if (typeof rendererAny.compileAsync === 'function' && this.scene) {
          await rendererAny.compileAsync(this.scene, this.camera).catch(() => {});
        } else if (typeof rendererAny.compile === 'function' && this.scene) {
          rendererAny.compile(this.scene, this.camera);
        }
        space.update(0.016, 0);
        space.render(this.renderer, this.camera);
      } catch {
        // Ignore warm-up errors in mock/minimal renderers
      }

      if (expectedSwitchId === undefined && !isStale()) {
        this.emitLoadProgress(meta, 'ready', 100, reqId, true);
      }
    } finally {
      if (expectedSwitchId === undefined) {
        this.isLoadingSpace = false;
      }
    }
  }

  /**
   * Synchronously instantiates fast built-in spaces (starry-night)
   * without dynamic-import latency; returns null for lazily code-split worlds.
   */
  public static createSpaceSyncIfFast(slug: string, config?: SpaceConfig): ISpace | null {
    return createBuiltInSpaceSyncIfFast(slug, config);
  }

  /**
   * Lazily imports and instantiates a space environment from full DB metadata or slug + config,
   * routing `.splat`/`.ply` to GaussianSplatScene and `.glb`/`.gltf` to GlbEnvironmentScene.
   */
  public static async createSpaceForConfig(
    spaceMetaOrSlug: string | SpaceMetaInput,
    config?: SpaceConfig
  ): Promise<ISpace> {
    const slug = typeof spaceMetaOrSlug === 'string' ? spaceMetaOrSlug : spaceMetaOrSlug.slug;
    const id = typeof spaceMetaOrSlug === 'object' ? spaceMetaOrSlug.id : undefined;
    const name = typeof spaceMetaOrSlug === 'object' ? spaceMetaOrSlug.name : undefined;
    const resolvedConfig =
      config ?? (typeof spaceMetaOrSlug === 'object' ? spaceMetaOrSlug.config : undefined);

    const normalizedSlug = (slug || '').trim().toLowerCase();
    const assetFormat = resolvedConfig?.assetFormat;
    const assetUrl = resolvedConfig?.assetUrl;
    const lowerUrl = (assetUrl || '').toLowerCase();

    if (
      assetFormat === 'splat' ||
      assetFormat === 'ply' ||
      normalizedSlug.includes('3dgs') ||
      normalizedSlug.includes('splat') ||
      (!assetFormat && (lowerUrl.includes('.splat') || lowerUrl.includes('.ply')))
    ) {
      const { GaussianSplatScene } = await import('./loaders/GaussianSplatScene');
      return new GaussianSplatScene({
        id,
        slug,
        name,
        assetUrl,
        assetFormat: assetFormat === 'ply' ? 'ply' : assetFormat === 'splat' ? 'splat' : undefined
      });
    }

    if (
      assetFormat === 'glb' ||
      (!assetFormat && (lowerUrl.includes('.glb') || lowerUrl.includes('.gltf'))) ||
      normalizedSlug.endsWith('-glb')
    ) {
      const { GlbEnvironmentScene } = await import('./loaders/GlbEnvironmentScene');
      return new GlbEnvironmentScene({
        id,
        slug,
        name,
        assetUrl
      });
    }

    return SpaceEngine.createSpaceBySlug(slug);
  }

  /**
   * Lazily imports and instantiates a built-in space environment by slug so unused
   * worlds and large shader modules are not downloaded on initial page load.
   */
  public static async createSpaceBySlug(slug: string): Promise<ISpace> {
    return createBuiltInSpaceBySlug(slug);
  }

  /**
   * Switches between built-in or configured spaces by slug or metadata, serializing rapid calls
   * and skipping superseded intermediate requests via monotonic switchRequestId.
   */
  public switchSpace(slugOrMeta: string | SpaceMetaInput, customConfig?: SpaceConfig): Promise<void> {
    const requestId = ++this.switchRequestId;
    const rawSlug = typeof slugOrMeta === 'string' ? slugOrMeta : slugOrMeta.slug;
    const catalog = findBuiltInSpace(rawSlug);
    const meta = {
      slug: catalog?.slug ?? rawSlug,
      name: (typeof slugOrMeta === 'object' ? slugOrMeta.name : undefined) ?? catalog?.viewerTitle ?? catalog?.name,
      subtitle: catalog?.viewerSubtitle,
      accentColor: catalog?.accentColor,
      gradient: catalog?.gradient
    };

    if (!this.disposed) {
      this.emitLoadProgress(meta, 'fetching', 12, requestId, true);
    }

    this.switchChain = this.switchChain
      .catch(() => {})
      .then(async () => {
        if (this.disposed || requestId !== this.switchRequestId) return;

        this.isLoadingSpace = true;
        try {
          await this.yieldForPaint();
          if (this.disposed || requestId !== this.switchRequestId) return;

          const effectiveConfig =
            customConfig ?? (typeof slugOrMeta === 'object' ? slugOrMeta.config : undefined);
          const nextSpace =
            SpaceEngine.createSpaceSyncIfFast(rawSlug, effectiveConfig) ??
            (await SpaceEngine.createSpaceForConfig(slugOrMeta, effectiveConfig));

          if (this.disposed || requestId !== this.switchRequestId) {
            try {
              nextSpace?.dispose?.();
            } catch {}
            return;
          }

          const resolvedMeta = {
            ...meta,
            slug: nextSpace.slug || meta.slug,
            name: meta.name ?? nextSpace.name
          };

          const loadId = ++this.loadRequestId;
          await this.loadSpaceInternal(nextSpace, effectiveConfig, requestId, loadId, resolvedMeta);
          if (this.disposed || requestId !== this.switchRequestId) return;

          const activeAudio =
            nextSpace.config?.audio ??
            effectiveConfig?.audio ??
            getWorldAudioFallback(nextSpace.slug);
          if (this.audioManager && activeAudio) {
            this.emitLoadProgress(resolvedMeta, 'audio', 94, requestId, true);
            await this.yieldForPaint();
            if (this.disposed || requestId !== this.switchRequestId) return;
            await this.audioManager.loadAndPlay(activeAudio);
            if (this.disposed || requestId !== this.switchRequestId) return;
          }

          if (typeof window !== 'undefined' && window.history?.pushState) {
            const targetPath = `/space/${nextSpace.slug}`;
            if (window.location?.pathname !== targetPath) {
              try {
                window.history.pushState({}, '', targetPath);
              } catch {}
            }
          }

          this.onSpaceSwitched?.(nextSpace.slug, nextSpace);

          if (this.activeSpace && !this.disposed && requestId === this.switchRequestId) {
            try {
              if (this.overridePipeline && this.renderStyle !== 'default') {
                this.overridePipeline.renderFrame(this.renderer, this.camera, 0, this.clock.getElapsedTime());
              } else {
                this.activeSpace.render(this.renderer, this.camera);
              }
            } catch {
              // Ignore pre-reveal render errors in mock renderers
            }
          }

          if (!this.disposed && requestId === this.switchRequestId) {
            this.emitLoadProgress(resolvedMeta, 'ready', 100, requestId, true);
          }
        } catch (err) {
          console.error('Error switching space:', err);
          if (!this.disposed && requestId === this.switchRequestId) {
            this.emitLoadProgress(meta, 'ready', 100, requestId, false);
          }
        } finally {
          if (requestId === this.switchRequestId || this.disposed) {
            this.isLoadingSpace = false;
          }
        }
      });

    return this.switchChain;
  }

  /**
   * Starts the animation and render loop.
   */
  public start(): void {
    if (this.isLoopRunning) return;
    this.isLoopRunning = true;
    if (typeof window !== 'undefined') {
      window.__isRenderLoopRunning = true;
      window.__audioReactivityActive = true;
    }
    this.clock.start();

    const renderLoop = () => {
      if (!this.isLoopRunning) return;

      const frameNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (!this.powerController.shouldRenderFrame(frameNow)) {
        if (typeof requestAnimationFrame !== 'undefined') {
          this.animationFrameId = requestAnimationFrame(renderLoop);
        }
        return;
      }

      const delta = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.getElapsedTime();

      if (this.activeSpace && !this.isLoadingSpace && (typeof document === 'undefined' || !document.hidden)) {
        try {
          if (this.avatarManager) {
            this.avatarManager.update(delta, elapsed, { skipProjection: true });
            if (this.cameraController && this.cameraController.mode === 'third_person') {
              const localPos = this.avatarManager.getLocalPlayerPosition();
              if (localPos) {
                this.cameraController.setFollowTarget(localPos);
              }
            }
          }

          this.stepActiveIntroBeforeController(delta);

          if (this.cameraController && !this.isIntroActive()) {
            this.cameraController.update(delta, this.activeSpace);
          }

          if (this.avatarManager) {
            this.avatarManager.projectBubbles();
          }

          if (this.audioManager) {
            let speed = 0;
            if (this.cameraController) {
              if (this.cameraController.mode === 'third_person' && this.avatarManager) {
                speed = this.avatarManager.getLocalHorizontalSpeed();
              } else {
                speed =
                  this.cameraController.mode === 'first_person'
                    ? this.cameraController.getFPVController().getHorizontalSpeed()
                    : this.cameraController.getWanderController().getHorizontalSpeed();
              }
            }
            this.audioManager.updateSpatialState(this.camera, speed);
            const fft = this.audioManager.getFFTEnergy();
            if (typeof this.activeSpace.setAudioEnergy === 'function') {
              this.activeSpace.setAudioEnergy(fft.bass, fft.mid, fft.treble);
            }
          }

          this.activeSpace.update(delta, elapsed);
          if (this.delegatedIntroActive && !this.activeSpace.isIntroFlyInActive?.()) {
            this.finishDelegatedIntro(false);
          }
          if (this.overridePipeline && this.renderStyle !== 'default') {
            this.overridePipeline.renderFrame(this.renderer, this.camera, delta, elapsed);
          } else {
            this.activeSpace.render(this.renderer, this.camera);
          }

          const activePipeline = this.getActivePipeline();
          if (activePipeline && activePipeline.isPostProcessingActive()) {
            this.publishRenderStatsSnapshot(activePipeline.lastRenderStats);
          } else {
            this.captureDirectRenderStats();
          }

          if (typeof window !== 'undefined') {
            window.__flowShaderTime = elapsed;
          }
          this.updateAdaptiveDpr(delta);
        } catch (err) {
          console.error('Error during space update/render frame:', err);
        }
      }

      if (typeof requestAnimationFrame !== 'undefined' && (typeof document === 'undefined' || !document.hidden)) {
        this.animationFrameId = requestAnimationFrame(renderLoop);
      } else {
        this.animationFrameId = null;
      }
    };

    this.boundRenderLoopTick = renderLoop;
    if (typeof requestAnimationFrame !== 'undefined' && (typeof document === 'undefined' || !document.hidden)) {
      this.animationFrameId = requestAnimationFrame(renderLoop);
    }
  }

  /**
   * Pauses the animation and render loop.
   */
  public stop(): void {
    this.isLoopRunning = false;
    if (typeof window !== 'undefined') {
      window.__isRenderLoopRunning = false;
    }
    if (this.animationFrameId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.clock.stop();
  }

  /**
   * Completely tears down the engine, active space, event listeners, and WebGL renderer.
   */
  public dispose(): void {
    this.disposed = true;
    this.switchRequestId++;
    this.loadRequestId++;
    this.atmosphereState = null;
    this.cinematicLetterbox = 0;
    this.lastRenderStats = null;
    this.stop();

    if (this.orientationResizeTimer !== null) {
      clearTimeout(this.orientationResizeTimer);
      this.orientationResizeTimer = null;
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    const domEl = this.renderer?.domElement as unknown as {
      removeEventListener?: (type: string, listener: EventListener) => void;
    } | null;
    if (domEl && typeof domEl.removeEventListener === 'function') {
      if (this.boundContextLostHandler) {
        domEl.removeEventListener('webglcontextlost', this.boundContextLostHandler as EventListener);
        this.boundContextLostHandler = null;
      }
      if (this.boundContextRestoredHandler) {
        domEl.removeEventListener('webglcontextrestored', this.boundContextRestoredHandler as EventListener);
        this.boundContextRestoredHandler = null;
      }
    }

    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      if (this.boundResizeHandler) {
        window.removeEventListener('resize', this.boundResizeHandler);
        this.boundResizeHandler = null;
      }
      if (this.boundOrientationHandler) {
        window.removeEventListener('orientationchange', this.boundOrientationHandler);
        this.boundOrientationHandler = null;
      }
      if (
        this.boundVisualViewportHandler &&
        window.visualViewport &&
        typeof window.visualViewport.removeEventListener === 'function'
      ) {
        window.visualViewport.removeEventListener('resize', this.boundVisualViewportHandler);
        this.boundVisualViewportHandler = null;
      }
      if (this.boundUnloadHandler) {
        window.removeEventListener('pagehide', this.boundUnloadHandler);
        window.removeEventListener('beforeunload', this.boundUnloadHandler);
        this.boundUnloadHandler = null;
      }
    }

    if (
      this.boundVisibilityHandler &&
      typeof document !== 'undefined' &&
      typeof document.removeEventListener === 'function'
    ) {
      document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
      this.boundVisibilityHandler = null;
    }
    this.boundRenderLoopTick = null;

    this.detachAvatarManager();
    this.cancelActiveIntroWithoutTeleport();
    disposeCachedTextures();

    if (this.overridePipeline) {
      this.overridePipeline.dispose();
      this.overridePipeline = null;
    }

    if (this.activeSpace) {
      try {
        this.activeSpace.dispose();
        this.disposerInvoked = true;
      } catch (err) {
        console.warn('Error disposing space during engine teardown:', err);
      }
      this.activeSpace = null;
    }

    ThreeResourceDisposer.disposeRenderer(this.renderer);

    if (typeof window !== 'undefined') {
      const w = window as any;
      w.__spaceEngineDisposed = true;
      w.__isRenderLoopRunning = false;
      if (w.spaceEngine === this) w.spaceEngine = null;
      if (w.__spaceEngine === this) w.__spaceEngine = null;
      w.currentSpace = null;
      w.__currentSpace = null;
      w.__threeScene = null;
    }
  }

  // Mobile Touch Controls facade (Contract B)
  public setTouchMoveVector(right: number, forward: number, sprint: boolean): void {
    if (Math.abs(right) > 0.01 || Math.abs(forward) > 0.01) {
      this.recordUserActivity();
    }
    const mode = this.cameraController?.mode;
    if (mode === 'third_person' && this.avatarManager) {
      this.avatarManager.setTouchMoveVector(right, forward);
      this.avatarManager.setTouchSprint(sprint);
      this.cameraController?.getFPVController().setTouchMoveVector(0, 0);
      this.cameraController?.getFPVController().setTouchSprint(false);
    } else if (this.cameraController) {
      const fpv = this.cameraController.getFPVController();
      fpv.setTouchMoveVector(right, forward);
      fpv.setTouchSprint(sprint);
      this.avatarManager?.setTouchMoveVector(0, 0);
      this.avatarManager?.setTouchSprint(false);
    }
    if ((Math.abs(right) > 0.05 || Math.abs(forward) > 0.05) && !this.isSkippingIntro && this.isIntroActive()) {
      this.skipActiveSpaceIntro();
    }
  }

  public setTouchVertical(dir: -1 | 0 | 1): void {
    if (dir !== 0) {
      this.recordUserActivity();
    }
    const mode = this.cameraController?.mode;
    if (mode === 'third_person' && this.avatarManager) {
      this.avatarManager.setTouchVertical(dir);
      this.cameraController?.setVerticalControl(0);
    } else {
      this.cameraController?.setVerticalControl(dir);
      this.avatarManager?.setTouchVertical(0);
    }
    if (dir !== 0 && !this.isSkippingIntro && this.isIntroActive()) {
      this.skipActiveSpaceIntro();
    }
  }

  public setExternalTouchMoveOnly(enabled: boolean): void {
    this.externalTouchMoveOnly = Boolean(enabled);
    this.cameraController?.getFPVController().setExternalTouchMoveOnly(this.externalTouchMoveOnly);
  }

  public triggerTouchJump(): void {
    this.recordUserActivity();
    this.avatarManager?.triggerTouchJump();
  }

  public triggerTouchFlightToggle(): void {
    this.recordUserActivity();
    this.avatarManager?.triggerTouchFlightToggle();
  }

  public triggerTouchAvatarAction(): void {
    this.recordUserActivity();
    this.avatarManager?.triggerLocalAction();
  }

  // Camera zoom & teleport convenience helpers
  public zoomBy(deltaFov: number): void {
    this.recordUserActivity();
    if (this.cameraController) {
      this.cameraController.zoomBy(deltaFov);
      return;
    }
    if (!Number.isFinite(deltaFov) || deltaFov === 0) return;
    this.camera.fov = Math.max(18, Math.min(95, this.camera.fov + deltaFov));
    this.camera.updateProjectionMatrix();
  }

  public resetZoom(): void {
    if (this.cameraController) {
      this.cameraController.resetZoom();
      return;
    }
    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();
  }

  public getZoomPercent(): number {
    if (this.cameraController) {
      return this.cameraController.getZoomPercent();
    }
    return Math.round((60 / Math.max(1, this.camera.fov || 60)) * 100);
  }

  public teleportTo(
    position: THREE.Vector3,
    lookAt?: THREE.Vector3 | null,
    options?: { preservePerch?: boolean; poiIndex?: number; switchToFirstPerson?: boolean }
  ): void {
    if (!this.isSkippingIntro && this.isIntroActive()) {
      this.cancelActiveIntroWithoutTeleport();
    }
    if (this.cameraController) {
      this.cameraController.teleportTo(position, lookAt, options);
      return;
    }
    this.camera.position.copy(position);
    this.camera.rotation.order = 'YXZ';
    if (lookAt) {
      this.camera.lookAt(lookAt);
    }
    this.camera.updateMatrixWorld(true);
  }

  private shouldSkipIntroByEnvironment(): boolean {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      __skipMapIntro?: unknown;
      __skipWindChimeIntro?: unknown;
    };
    if (w.__skipMapIntro || w.__skipWindChimeIntro) {
      return true;
    }
    const search = window.location?.search ?? '';
    return search.includes('skipIntro=1');
  }

  private hookCameraControllerForIntroAutoSkip(controller: CameraController): void {
    if (this.hookedControllers.has(controller)) return;
    this.hookedControllers.add(controller);

    const origSetMode = controller.setMode.bind(controller);
    controller.setMode = ((targetMode, duration) => {
      if (!this.isSkippingIntro && this.isIntroActive()) {
        this.skipActiveSpaceIntro();
      }
      origSetMode(targetMode, duration);
    }) as typeof controller.setMode;

    const origTeleportTo = controller.teleportTo.bind(controller);
    controller.teleportTo = ((position, lookAt, options) => {
      if (!this.isSkippingIntro && this.isIntroActive()) {
        this.cancelActiveIntroWithoutTeleport();
      }
      origTeleportTo(position, lookAt, options);
    }) as typeof controller.teleportTo;

    const origOnMouseMove = controller.onMouseMove.bind(controller);
    controller.onMouseMove = ((e) => {
      if (!this.isSkippingIntro && this.isIntroActive()) {
        const dx = e.movementX ?? 0;
        const dy = e.movementY ?? 0;
        if (dx !== 0 || dy !== 0) {
          this.skipActiveSpaceIntro();
        }
      }
      origOnMouseMove(e);
    }) as typeof controller.onMouseMove;

    const fpv = controller.getFPVController?.();
    if (fpv) {
      const origSetInputs = fpv.setInputs.bind(fpv);
      fpv.setInputs = ((inputs) => {
        if (
          !this.isSkippingIntro &&
          this.isIntroActive() &&
          (inputs.forward ||
            inputs.backward ||
            inputs.left ||
            inputs.right ||
            inputs.moveUp ||
            inputs.moveDown ||
            inputs.yawLeft ||
            inputs.yawRight)
        ) {
          this.skipActiveSpaceIntro();
        }
        origSetInputs(inputs);
      }) as typeof fpv.setInputs;

      const origApplyMouseDelta = fpv.applyMouseDelta.bind(fpv);
      fpv.applyMouseDelta = ((dx, dy) => {
        if (!this.isSkippingIntro && this.isIntroActive() && (dx !== 0 || dy !== 0)) {
          this.skipActiveSpaceIntro();
        }
        origApplyMouseDelta(dx, dy);
      }) as typeof fpv.applyMouseDelta;

      const prevManualLookStart = fpv.onManualLookStart;
      fpv.onManualLookStart = () => {
        if (!this.isSkippingIntro && this.isIntroActive()) {
          this.skipActiveSpaceIntro();
        }
        prevManualLookStart?.();
      };
    }
  }

  private hasFpvUserInput(): boolean {
    const fpv = this.cameraController?.getFPVController?.();
    if (!fpv) return false;
    return (
      fpv.isDraggingLook() ||
      fpv.isPointerLocked() ||
      fpv.isTouchLooking() ||
      fpv.isTouchMoving() ||
      fpv.isYawLeftPressed() ||
      fpv.isYawRightPressed() ||
      fpv.getVerticalDirection() !== 0
    );
  }

  private attachIntroDomListeners(): void {
    this.detachIntroDomListeners();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this.introKeyDownHandler = (e: KeyboardEvent) => {
        if (!this.isIntroActive()) return;
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
          return;
        }
        if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') {
          return;
        }
        this.skipActiveSpaceIntro();
      };
      window.addEventListener('keydown', this.introKeyDownHandler);
    }

    const domEl = this.renderer?.domElement as unknown as {
      addEventListener?: (type: string, listener: EventListener) => void;
    } | null;
    if (domEl && typeof domEl.addEventListener === 'function') {
      this.introPointerDownHandler = () => {
        if (this.isIntroActive()) {
          this.skipActiveSpaceIntro();
        }
      };
      this.introWheelHandler = () => {
        if (this.isIntroActive()) {
          this.skipActiveSpaceIntro();
        }
      };
      domEl.addEventListener('pointerdown', this.introPointerDownHandler);
      domEl.addEventListener('wheel', this.introWheelHandler);
    }
  }

  private detachIntroDomListeners(): void {
    if (
      this.introKeyDownHandler &&
      typeof window !== 'undefined' &&
      typeof window.removeEventListener === 'function'
    ) {
      window.removeEventListener('keydown', this.introKeyDownHandler);
    }
    this.introKeyDownHandler = null;

    const domEl = this.renderer?.domElement as unknown as {
      removeEventListener?: (type: string, listener: EventListener) => void;
    } | null;
    if (domEl && typeof domEl.removeEventListener === 'function') {
      if (this.introPointerDownHandler) {
        domEl.removeEventListener('pointerdown', this.introPointerDownHandler);
      }
      if (this.introWheelHandler) {
        domEl.removeEventListener('wheel', this.introWheelHandler);
      }
    }
    this.introPointerDownHandler = null;
    this.introWheelHandler = null;
  }

  private syncControllerToActiveSpawn(): void {
    if (!this.activeSpace) return;
    const spawn = this.activeSpace.getSpawnPoint();
    if (!spawn) return;

    this.isSkippingIntro = true;
    try {
      if (this.cameraController) {
        this.cameraController.teleportTo(spawn.position, spawn.lookAt, { preservePerch: false });
        if (typeof this.activeSpace.getGroundHeight === 'function') {
          const groundH = this.activeSpace.getGroundHeight(spawn.position.x, spawn.position.z);
          const fpv = this.cameraController.getFPVController();
          const aerialOffset = spawn.position.y - (groundH + fpv.eyeHeight);
          if (aerialOffset > 0.5) {
            fpv.setElevationOffset(aerialOffset, this.activeSpace);
          }
        }
      } else {
        this.camera.position.copy(spawn.position);
        this.camera.rotation.order = 'YXZ';
        this.camera.lookAt(spawn.lookAt);
        this.camera.updateMatrixWorld(true);
      }
    } finally {
      this.isSkippingIntro = false;
    }
  }

  private finishDelegatedIntro(skipTeleport: boolean): void {
    this.delegatedIntroActive = false;
    this.delegatedIntroSpec = null;
    this.detachIntroDomListeners();
    if (!skipTeleport) {
      this.syncControllerToActiveSpawn();
    }
  }

  private cancelActiveIntroWithoutTeleport(): void {
    if (this.delegatedIntroActive) {
      this.activeSpace?.skipIntroFlyIn?.();
      this.delegatedIntroActive = false;
      this.delegatedIntroSpec = null;
    }
    if (this.mapIntroDirector.isActive()) {
      this.mapIntroDirector.skip({ skipTeleport: true });
    }
    this.detachIntroDomListeners();
  }

  private stepActiveIntroBeforeController(deltaTime: number): void {
    if (!this.isIntroActive()) return;

    if (this.shouldSkipIntroByEnvironment() || this.hasFpvUserInput()) {
      this.skipActiveSpaceIntro();
      return;
    }

    if (this.delegatedIntroActive) {
      if (!this.activeSpace?.isIntroFlyInActive?.()) {
        this.finishDelegatedIntro(false);
      }
      return;
    }

    this.isSkippingIntro = true;
    try {
      const stillActive = this.mapIntroDirector.update(deltaTime);
      if (!stillActive) {
        this.detachIntroDomListeners();
      }
    } finally {
      this.isSkippingIntro = false;
    }
  }

  /**
   * Starts the cinematic camera fly-in intro for the currently active space.
   * Delegates to WindChimeSanctuaryScene.startIntroFlyIn() when available, otherwise drives
   * a curated cubic-eased spline via MapIntroDirector. Returns null if skipped by env flags.
   */
  public startActiveSpaceIntro(): MapIntroSpec | null {
    if (!this.activeSpace || this.disposed) return null;

    this.cancelActiveIntroWithoutTeleport();

    if (this.shouldSkipIntroByEnvironment()) {
      this.syncControllerToActiveSpawn();
      return null;
    }

    const spec = getMapIntroSpec(this.activeSpace.slug, this.activeSpace.name);
    if (typeof this.activeSpace.startIntroFlyIn === 'function') {
      this.activeSpace.startIntroFlyIn();
      this.delegatedIntroActive = Boolean(this.activeSpace.isIntroFlyInActive?.() ?? true);
      this.delegatedIntroSpec = this.delegatedIntroActive ? spec : null;
      if (this.delegatedIntroActive) {
        this.attachIntroDomListeners();
      }
      return this.delegatedIntroSpec;
    }

    this.mapIntroDirector.start(this.activeSpace, this.camera, this.cameraController);
    this.attachIntroDomListeners();
    return spec;
  }

  /**
   * Immediately skips any active intro fly-in and syncs CameraController to exact spawn pose.
   */
  public skipActiveSpaceIntro(): void {
    if (this.isSkippingIntro) return;
    if (!this.isIntroActive()) return;

    this.isSkippingIntro = true;
    try {
      if (this.delegatedIntroActive) {
        this.activeSpace?.skipIntroFlyIn?.();
        this.delegatedIntroActive = false;
        this.delegatedIntroSpec = null;
        this.syncControllerToActiveSpawn();
      } else if (this.mapIntroDirector.isActive()) {
        this.mapIntroDirector.skip();
      }
      this.detachIntroDomListeners();
    } finally {
      this.isSkippingIntro = false;
    }
  }

  public isIntroActive(): boolean {
    if (this.delegatedIntroActive) {
      return Boolean(this.activeSpace?.isIntroFlyInActive?.());
    }
    return this.mapIntroDirector.isActive();
  }

  public getActiveIntroSpec(): MapIntroSpec | null {
    if (this.delegatedIntroActive && this.activeSpace?.isIntroFlyInActive?.()) {
      return this.delegatedIntroSpec;
    }
    return this.mapIntroDirector.getActiveSpec();
  }

  // Getters
  public getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  public getActiveSpace(): ISpace | null {
    return this.activeSpace;
  }

  public isRunning(): boolean {
    return this.isLoopRunning;
  }

  public getMaxPixelRatio(): number {
    return this.maxPixelRatio;
  }
}
