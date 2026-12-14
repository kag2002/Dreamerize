import * as THREE from 'three';
import type {
  IPointOfInterest,
  ISpace,
  ISpawnPoint,
  IWanderBounds,
  WorldThemeOption,
  WorldViewModeOption,
} from '../../ISpace';
import type { SpaceConfig } from '../../../../shared/types/space';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import type { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import { createOpticalPMREMEnvironment, type ProceduralOpticalEnvironment } from './environment';
import { ExplorationLandmarks } from './ExplorationLandmarks';
import { CHAMBER_HEIGHT, InfinityChamber } from './InfinityChamber';
import { KaleidoscopeCore } from './KaleidoscopeCore';
import {
  DEFAULT_KALEIDOSCOPE_PALETTE_ID,
  getKaleidoscopePalette,
  KALEIDOSCOPE_PALETTES,
  type KaleidoscopePalette,
  type KaleidoscopePaletteId,
} from './palettes';
import { KaleidoscopePostPipeline } from './PostProcessing';
import {
  createKaleidoscopeUniforms,
  DynamicCoreCubeProbe,
  syncPaletteUniforms,
  type KaleidoscopeSymmetryFolds,
  type KaleidoscopeUniforms,
  type KaleidoscopeViewMode,
} from './PrismaticMaterials';
import { createOpticalSkyDomeMaterial, createKaleidoscopeSharedUniforms } from './shaders';

interface RendererStateSnapshot {
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  pixelRatio: number;
}

// Keep walkable wander bounds cleanly inside the 232m Dodecagonal Prism Walls
const WORLD_HALF_EXTENT = 224;
const PULSE_DURATION_SEC = 1.5;
const FOOT_RIPPLE_MIN_STEP = 3.2;

/**
 * Kính Vạn Hoa & Gương Vô Cực — Expanded 464m Explorable Kaleidoscope & Infinity Mirror World
 * Modular Architecture:
 *  - InfinityChamber: Dual Mirror Planes (Reflector floor + downward FrontSide ceiling mirror),
 *    floating Sacred Geometry emissive overlay with 6 live interactive footstep ripples,
 *    48-tier instanced Vertical Infinity Well (-96m .. +188m), and 464m Dodecagonal Prism Walls.
 *  - KaleidoscopeCore: 360-deg reflective Obsidian Mirror Core (dynamic CubeCamera probe) +
 *    3 counter-rotating brushed-gold armillary rings + 192m Volumetric Vertical God Rays +
 *    live N-fold (6/8/12) radial symmetry InstancedMesh crystal/prism tiers + Helical Particle Streams.
 *  - ExplorationLandmarks: 4 walkable cardinal art districts, 4 arched crystal bridges,
 *    4 walkable 24-layer true-parallax Kusama Infinity Portals, Monument Valley elevated stairs &
 *    Geodesic Prism Observatory, 42-spire East Crystal Forest & 6 Chandeliers, West Eclipse Pavilion,
 *    4 Corner Satellite Infinity Well pavilions, 180 Kusama lanterns, and 180 luminous prismatic swarms.
 *  - PostProcessing: EffectComposer -> RenderPass -> UnrealBloomPass -> 3-mode Kaleidoscope &
 *    Chromatic Aberration ShaderPass -> OutputPass.
 */
export class KaleidoscopeSanctuaryScene implements ISpace {
  readonly id = 'space-kaleidoscope-sanctuary';
  readonly name = 'Kính Vạn Hoa & Gương Vô Cực — Kaleidoscope & Infinity Mirror Sanctuary';
  readonly slug = 'kaleidoscope-sanctuary';

  private readonly opticsState = {
    paletteId: DEFAULT_KALEIDOSCOPE_PALETTE_ID as KaleidoscopePaletteId,
    viewMode: 'infinity' as KaleidoscopeViewMode,
    symmetryFolds: 6 as KaleidoscopeSymmetryFolds,
    motionSpeed: 1.0,
    bloomStrength: 0.44,
    reflectionIntensity: 0.85,
    fogDensity: 0.0024,
  };

  private readonly scene = new THREE.Scene();
  private readonly runtime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    autoScaleFoliage: false,
  });
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private pipeline: KaleidoscopePostPipeline | null = null;
  private pmremEnv: ProceduralOpticalEnvironment | null = null;
  private coreProbe: DynamicCoreCubeProbe | null = null;
  private rendererRef: THREE.WebGLRenderer | null = null;
  private rendererSnapshot: RendererStateSnapshot | null = null;

  private palette: KaleidoscopePalette = getKaleidoscopePalette(DEFAULT_KALEIDOSCOPE_PALETTE_ID);
  private uniforms: KaleidoscopeUniforms = createKaleidoscopeUniforms(this.palette);
  private skyUniforms = createKaleidoscopeSharedUniforms(this.palette);

  private chamber: InfinityChamber | null = null;
  private core: KaleidoscopeCore | null = null;
  private landmarks: ExplorationLandmarks | null = null;

  private keyLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;
  private auroraAccentLight: THREE.DirectionalLight | null = null;
  private corePointLight: THREE.PointLight | null = null;
  private wellGlowLight: THREE.PointLight | null = null;

  private pulseRemaining = 0;
  private pulseIntensity = 0;

  // Interactive mirror floor footstep ripple ring-buffer state
  private lastRipplePos = new THREE.Vector2(0, 38);
  private nextRippleSlot = 0;
  private hasInitRipplePos = false;

  // Adaptive performance governor (auto-steps down if GPU frame time stays elevated)
  private isSoftwareGl = false;
  private manualQualityLock = false;
  private emaFrameMs = 16.6;
  private highLoadFrames = 0;
  private autoThrottleCooldown = 3.0;

  private initialized = false;
  private disposed = false;

  private readonly pointsOfInterest: IPointOfInterest[] = [
    {
      name: 'Lõi Hắc Diện Thạch',
      region: 'Trung tâm',
      position: new THREE.Vector3(0.0, 2.2, 38.0),
      lookAt: new THREE.Vector3(0.0, 8.2, 0.0),
      dwellTime: 7,
    },
    {
      name: 'Nhánh Pha Lê Lưỡng Sắc',
      region: 'Trung tâm',
      position: new THREE.Vector3(13.5, 3.6, -9.0),
      lookAt: new THREE.Vector3(0.0, 5.4, -22.0),
      dwellTime: 6,
    },
    {
      name: 'Giếng Gương Vô Cực 48 Tầng',
      region: 'Trung tâm',
      position: new THREE.Vector3(0.0, 11.5, 13.5),
      lookAt: new THREE.Vector3(0.0, -24.0, 0.0),
      dwellTime: 7,
    },
    {
      name: 'Cầu Pha Lê Bắc',
      region: 'Khu Bắc',
      position: new THREE.Vector3(0.0, 4.45, -44.0),
      lookAt: new THREE.Vector3(0.0, 10.5, -120.0),
      dwellTime: 6,
    },
    {
      name: 'Hành Lang Vòm Kính & Đèn Kusama',
      region: 'Khu Bắc',
      position: new THREE.Vector3(0.0, 3.4, -84.0),
      lookAt: new THREE.Vector3(0.0, 11.0, -178.0),
      dwellTime: 7,
    },
    {
      name: 'Đền Gương Vô Cực Bắc',
      region: 'Khu Bắc',
      position: new THREE.Vector3(0.0, 4.2, -162.0),
      lookAt: new THREE.Vector3(0.0, 14.0, -182.0),
      dwellTime: 7,
    },
    {
      name: 'Đại Lộ Cầu Thang Mộng Ảo',
      region: 'Khu Nam',
      position: new THREE.Vector3(0.0, 4.0, 116.0),
      lookAt: new THREE.Vector3(0.0, 14.5, 152.0),
      dwellTime: 6,
    },
    {
      name: 'Đài Vòm Trắc Địa',
      region: 'Khu Nam',
      position: new THREE.Vector3(0.0, 6.2, 138.0),
      lookAt: new THREE.Vector3(0.0, 15.0, 166.0),
      dwellTime: 6,
    },
    {
      name: 'Rừng Pha Lê Tán Sắc',
      region: 'Khu Đông',
      position: new THREE.Vector3(82.0, 3.4, 0.0),
      lookAt: new THREE.Vector3(148.0, 13.0, 0.0),
      dwellTime: 6,
    },
    {
      name: 'Vườn Đèn Chùm & Cổng Gương Đông',
      region: 'Khu Đông',
      position: new THREE.Vector3(152.0, 4.0, 0.0),
      lookAt: new THREE.Vector3(178.0, 14.0, 0.0),
      dwellTime: 6,
    },
    {
      name: 'Thềm Đá Gương & Đàn Bướm Sáng',
      region: 'Khu Tây',
      position: new THREE.Vector3(-84.0, 3.2, 10.0),
      lookAt: new THREE.Vector3(-168.0, 15.5, 0.0),
      dwellTime: 6,
    },
    {
      name: 'Đài Nhật Thực Gương',
      region: 'Khu Tây',
      position: new THREE.Vector3(-148.0, 4.2, 0.0),
      lookAt: new THREE.Vector3(-171.0, 17.5, 0.0),
      dwellTime: 6,
    },
    {
      name: 'Giếng Gương Vệ Tinh Đông Bắc',
      region: 'Tứ Giác',
      position: new THREE.Vector3(95.0, 4.8, -95.0),
      lookAt: new THREE.Vector3(108.0, -8.0, -108.0),
      dwellTime: 6,
    },
    {
      name: 'Toàn Cảnh Mandala 90°',
      region: 'Tứ Giác',
      position: new THREE.Vector3(0.0, 240.0, 28.0),
      lookAt: new THREE.Vector3(0.0, 0.0, 0.0),
      dwellTime: 7,
    },
  ];

  async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    this.disposed = false;
    this.boundCamera = camera ?? null;

    if (typeof config?.fog?.density === 'number') {
      this.opticsState.fogDensity = config.fog.density;
    }

    this.palette = getKaleidoscopePalette(this.opticsState.paletteId);
    this.uniforms = createKaleidoscopeUniforms(this.palette);
    this.skyUniforms = createKaleidoscopeSharedUniforms(this.palette);

    const folds = this.normalizeFolds(this.opticsState.symmetryFolds);
    this.uniforms.uSymmetryFolds.value = folds;
    this.uniforms.uMotionSpeed.value = this.opticsState.motionSpeed;
    this.uniforms.uReflectionIntensity.value = this.opticsState.reflectionIntensity;

    const headless = isHeadlessRenderer(renderer);
    this.isSoftwareGl = false;

    if (renderer && !headless) {
      this.rendererRef = renderer;
      this.rendererSnapshot = {
        toneMapping: renderer.toneMapping,
        toneMappingExposure: renderer.toneMappingExposure,
        pixelRatio: typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : 1,
      };
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
    }

    this.scene.background = new THREE.Color(this.palette.bgHex);
    this.scene.fog = new THREE.FogExp2(this.palette.fogHex, this.opticsState.fogDensity);

    if (renderer && !headless) {
      this.pmremEnv = createOpticalPMREMEnvironment(renderer, this.palette);
      if (this.pmremEnv.texture) {
        this.scene.environment = this.pmremEnv.texture;
      }
      this.coreProbe = new DynamicCoreCubeProbe(renderer, new THREE.Vector3(0, 8.2, 0));
    }

    this.buildLighting();
    this.buildSkyDome();

    const baseEnv = this.pmremEnv?.texture ?? null;
    const coreEnv = this.coreProbe?.getTexture() ?? baseEnv;

    this.chamber = new InfinityChamber({
      renderer: renderer ?? null,
      palette: this.palette,
      uniforms: this.uniforms,
      envMap: baseEnv,
    });
    this.scene.add(this.chamber.group);

    this.core = new KaleidoscopeCore({
      palette: this.palette,
      uniforms: this.uniforms,
      envMap: baseEnv,
      coreEnvMap: coreEnv,
      initialFolds: folds,
    });
    this.scene.add(this.core.group);

    this.landmarks = new ExplorationLandmarks({
      palette: this.palette,
      uniforms: this.uniforms,
      envMap: baseEnv,
    });
    this.scene.add(this.landmarks.group);

    // Initial 360-degree capture for the Obsidian Mirror Core
    if (renderer && this.coreProbe && !isHeadlessRenderer(renderer)) {
      this.coreProbe.update(renderer, this.scene, this.core.getCoreObjectForProbe(), true);
      this.core.setCoreEnvMap(this.coreProbe.getTexture());
    }

    if (camera) {
      this.runtime.attach({
        scene: this.scene,
        renderer: headless ? null : renderer,
        camera,
        directionalLight: this.keyLight,
        fallbackFocusPos: new THREE.Vector3(0, 8.2, 0),
      });
    }

    // Custom PostProcessing Pipeline: RenderPass -> UnrealBloomPass -> KaleidoscopeOpticsShader -> OutputPass
    if (renderer && !headless) {
      try {
        const initCam = camera ?? new THREE.PerspectiveCamera(52, 16 / 9, 0.3, 1800);
        this.pipeline = new KaleidoscopePostPipeline(renderer, this.scene, initCam, {
          bloomStrength: this.opticsState.bloomStrength,
          bloomRadius: 0.56,
          bloomThreshold: 0.8,
          symmetryFolds: folds,
        });
        this.pipeline.setViewMode(this.opticsState.viewMode);
      } catch {
        this.pipeline = null;
      }
    }

    this.applyQualityTier(this.isSoftwareGl ? 'medium' : 'high');
  }

  private normalizeFolds(val: unknown): KaleidoscopeSymmetryFolds {
    if (val === 8 || val === 12) return val;
    return 6;
  }

  private buildLighting(): void {
    const hemi = new THREE.HemisphereLight('#e4f6f4', '#030812', 0.72);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(this.palette.keyLightHex, 1.55);
    this.keyLight.position.set(54, 72, 46);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(this.palette.rimLightHex, 1.05);
    this.rimLight.position.set(-64, 48, -58);
    this.scene.add(this.rimLight);

    this.auroraAccentLight = new THREE.DirectionalLight(this.palette.accentHex, 0.65);
    this.auroraAccentLight.position.set(0, 62, -76);
    this.scene.add(this.auroraAccentLight);

    this.corePointLight = new THREE.PointLight(this.palette.primaryHex, 95, 145, 1.3);
    this.corePointLight.position.set(0, 8.2, 0);
    this.scene.add(this.corePointLight);

    this.wellGlowLight = new THREE.PointLight(this.palette.secondaryHex, 68, 125, 1.35);
    this.wellGlowLight.position.set(0, -12.0, 0);
    this.scene.add(this.wellGlowLight);
  }

  private buildSkyDome(): void {
    const skyGeo = new THREE.SphereGeometry(950, 32, 20);
    const skyMat = createOpticalSkyDomeMaterial(this.skyUniforms);
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.name = 'OpticalSkyDome';
    skyMesh.frustumCulled = false;
    this.scene.add(skyMesh);
  }

  /**
   * Emits a glowing mirror-floor footstep ripple at world (x, z).
   * Used automatically as the explorer walks across the 464m mirror sea!
   */
  emitFootstepRipple(x: number, z: number, elapsed: number, strength = 1.0): void {
    const slots = this.uniforms.uFootRipples.value;
    if (!slots.length) return;
    slots[this.nextRippleSlot].set(x, z, elapsed, strength);
    this.nextRippleSlot = (this.nextRippleSlot + 1) % slots.length;
  }

  /**
   * Triggers a 1.5-second Pulse Surge wave radiating from the central core across
   * the Sacred Geometry floor, cascading down & up the 48 Vertical Infinity Well tiers,
   * racing down all 4 24-layer Infinity Portal Tunnels, and amplifying chromatic dispersion.
   */
  triggerPulseSurge(): void {
    this.pulseRemaining = PULSE_DURATION_SEC;
    this.pulseIntensity = 1.0;
    this.uniforms.uPulseProgress.value = 0.0;
    this.uniforms.uPulseIntensity.value = 1.0;
  }

  /**
   * Computes smooth 40-second Auto-Cinematic Exploration choreography visiting all 4 zones:
   *  Phase A (0..10s): Glide down the North Kaleidoscope Prism Archway toward the North Infinity Portal
   *  Phase B (10..20s): Weave from the East Crystal Forest & Chandeliers back toward the Obsidian Core
   *  Phase C (20..30s): Swoop over the 48-Tier Vertical Infinity Well & ascend along the 192m God-Ray axis
   *  Phase D (30..40s): Sweeping high Mandala panorama showcasing all 4 cardinal districts & 4 corner wells
   */
  evaluateAutoCinematicPose(elapsed: number, outPos: THREE.Vector3, outLook: THREE.Vector3): void {
    const cycle = elapsed % 40.0;
    if (cycle < 10.0) {
      const t = cycle / 10.0;
      const smooth = t * t * (3 - 2 * t);
      outPos.set(Math.sin(smooth * Math.PI) * 6.5, 4.2 + smooth * 3.8, -56.0 - smooth * 96.0);
      outLook.set(0, 12.5, -180.0);
    } else if (cycle < 20.0) {
      const t = (cycle - 10.0) / 10.0;
      const smooth = t * t * (3 - 2 * t);
      outPos.set(148.0 - smooth * 108.0, 8.5 + Math.sin(smooth * Math.PI) * 5.0, Math.sin(smooth * Math.PI * 2) * 18.0);
      outLook.set(0, 8.2, 0);
    } else if (cycle < 30.0) {
      const t = (cycle - 20.0) / 10.0;
      const smooth = t * t * (3 - 2 * t);
      const angle = 0.4 + smooth * Math.PI * 1.15;
      const r = 14.5 + Math.sin(smooth * Math.PI) * 8.0;
      outPos.set(Math.sin(angle) * r, 10.0 + smooth * 26.0, Math.cos(angle) * r);
      outLook.set(0, -24.0 + smooth * 38.0, 0);
    } else {
      const t = (cycle - 30.0) / 10.0;
      const angle = 4.2 + t * Math.PI * 1.05;
      const r = 56.0 + Math.sin(t * Math.PI) * 24.0;
      const y = 32.0 - Math.sin(t * Math.PI) * 8.0;
      outPos.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
      outLook.set(0, 10.0, 0);
    }
  }

  update(dt: number, elapsed: number): void {
    if (this.disposed) return;

    this.uniforms.uTime.value = elapsed;
    this.skyUniforms.uTime.value = elapsed;

    const camera = this.boundCamera;
    if (camera) {
      this.uniforms.uCameraPos.value.copy(camera.position);
      this.skyUniforms.uCameraPos.value.copy(camera.position);

      // Emit interactive expanding mirror ripples beneath the explorer as they walk across the chamber
      if (!this.hasInitRipplePos) {
        this.lastRipplePos.set(camera.position.x, camera.position.z);
        this.hasInitRipplePos = true;
      } else if (camera.position.y < 14.0) {
        const stepDist = Math.hypot(
          camera.position.x - this.lastRipplePos.x,
          camera.position.z - this.lastRipplePos.y,
        );
        if (stepDist >= FOOT_RIPPLE_MIN_STEP) {
          this.emitFootstepRipple(camera.position.x, camera.position.z, elapsed, 1.0);
          this.lastRipplePos.set(camera.position.x, camera.position.z);
        }
      }

      // Automatically dial back exponential fog when flying high overhead in Aerial 90° view
      if (this.scene.fog instanceof THREE.FogExp2) {
        const baseFog = this.opticsState.fogDensity;
        const aerialFactor = THREE.MathUtils.clamp((camera.position.y - CHAMBER_HEIGHT) / 90.0, 0, 1);
        this.scene.fog.density = THREE.MathUtils.lerp(baseFog, Math.min(baseFog, 0.00055), aerialFactor);
      }
    }

    // Advance 1.5-second Pulse Surge envelope
    if (this.pulseRemaining > 0) {
      this.pulseRemaining = Math.max(0, this.pulseRemaining - dt);
      const progress = 1.0 - this.pulseRemaining / PULSE_DURATION_SEC;
      this.pulseIntensity = Math.sin(progress * Math.PI) * (1.0 - 0.25 * progress);
      this.uniforms.uPulseProgress.value = progress;
      this.uniforms.uPulseIntensity.value = this.pulseIntensity;
    } else if (this.pulseIntensity > 0) {
      this.pulseIntensity = 0;
      this.uniforms.uPulseProgress.value = 0;
      this.uniforms.uPulseIntensity.value = 0;
    }

    const speed = Math.max(0.05, this.opticsState.motionSpeed);
    this.chamber?.update(elapsed, speed);
    this.core?.update(elapsed, speed, this.pulseIntensity);
    this.landmarks?.update(elapsed, speed, this.pulseIntensity);
    this.pipeline?.updateUniforms(dt, elapsed, this.pulseIntensity);

    if (this.boundCamera) {
      this.runtime.update(this.boundCamera, elapsed);
    }
  }

  render(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    if (this.disposed) return;

    this.uniforms.uCameraPos.value.copy(camera.position);

    // Frustum-cull & budget real Ping-Pong Floor, Ceiling, Cloister & Perimeter Wall Mirrors
    this.chamber?.prepareMirrorsForFrame(camera);

    // Periodically refresh the Obsidian Mirror Core's 360° CubeCamera reflection map
    if (this.coreProbe && this.core) {
      this.coreProbe.update(renderer, this.scene, this.core.getCoreObjectForProbe(), false);
    }

    if (this.pipeline) {
      this.pipeline.updateCamera(camera);
      this.pipeline.render();
    } else {
      renderer.render(this.scene, camera);
    }
  }

  private applyPalette(paletteId: string): void {
    const nextPalette = getKaleidoscopePalette(paletteId);
    this.palette = nextPalette;
    this.opticsState.paletteId = nextPalette.id;

    syncPaletteUniforms(this.uniforms, nextPalette);
    this.skyUniforms.uBgColor.value.set(nextPalette.bgHex);
    this.skyUniforms.uPrimaryColor.value.set(nextPalette.primaryHex);
    this.skyUniforms.uSecondaryColor.value.set(nextPalette.secondaryHex);
    this.skyUniforms.uAccentColor.value.set(nextPalette.accentHex);

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.set(nextPalette.bgHex);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(nextPalette.fogHex);
    }

    this.keyLight?.color.set(nextPalette.keyLightHex);
    this.rimLight?.color.set(nextPalette.rimLightHex);
    this.auroraAccentLight?.color.set(nextPalette.accentHex);
    this.corePointLight?.color.set(nextPalette.primaryHex);
    this.wellGlowLight?.color.set(nextPalette.secondaryHex);

    this.chamber?.applyPalette(nextPalette);
    this.core?.applyPalette(nextPalette);
    this.landmarks?.applyPalette(nextPalette);

    if (this.rendererRef && this.coreProbe && this.core) {
      this.coreProbe.update(this.rendererRef, this.scene, this.core.getCoreObjectForProbe(), true);
    }
  }

  public getThemeOptions(): readonly WorldThemeOption[] {
    return Object.values(KALEIDOSCOPE_PALETTES).map((p) => ({
      id: p.id,
      labelVi: p.name,
      labelEn: p.name,
      swatches: [...p.swatchHex],
    }));
  }

  public getActiveThemeId(): string {
    return this.opticsState.paletteId;
  }

  public setThemeId(themeId: string): void {
    this.applyPalette(themeId);
  }

  public getViewModeOptions(): readonly WorldViewModeOption[] {
    return [
      { id: 'infinity', labelVi: 'Phòng gương 3D', labelEn: 'Infinity Room' },
      { id: 'prism-frame', labelVi: 'Khung lăng kính', labelEn: 'Prism Frame' },
      { id: 'full-vortex', labelVi: 'Kính vạn hoa', labelEn: 'Kaleidoscope' },
    ];
  }

  public getActiveViewModeId(): string {
    return this.opticsState.viewMode;
  }

  public setViewModeId(modeId: string): void {
    if (modeId !== 'infinity' && modeId !== 'prism-frame' && modeId !== 'full-vortex') {
      return;
    }
    this.opticsState.viewMode = modeId;
    this.pipeline?.setViewMode(modeId);
  }

  public getSymmetryOptions(): readonly number[] {
    return [6, 8, 12];
  }

  public getActiveSymmetry(): number {
    return this.opticsState.symmetryFolds;
  }

  public setSymmetry(folds: number): void {
    const normalized = this.normalizeFolds(folds);
    this.opticsState.symmetryFolds = normalized;
    this.chamber?.setSymmetryFolds(normalized);
    this.core?.setSymmetryFolds(normalized);
    this.pipeline?.setSymmetryFolds(normalized);
    if (this.rendererRef && this.coreProbe && this.core) {
      this.coreProbe.update(this.rendererRef, this.scene, this.core.getCoreObjectForProbe(), true);
    }
  }

  updateConfig(partial: Partial<SpaceConfig>): void {
    if (typeof partial.fog?.density === 'number' && this.scene.fog instanceof THREE.FogExp2) {
      this.opticsState.fogDensity = Math.max(0, Math.min(0.015, partial.fog.density));
      this.scene.fog.density = this.opticsState.fogDensity;
    }
    if (typeof partial.wind?.speed === 'number' && Number.isFinite(partial.wind.speed)) {
      this.opticsState.motionSpeed = Math.max(0.2, Math.min(3.0, partial.wind.speed));
      this.uniforms.uMotionSpeed.value = this.opticsState.motionSpeed;
    }
  }

  getScene(): THREE.Scene {
    return this.scene;
  }

  getGroundHeight(x: number, z: number): number {
    let centralHeight = 0.0;
    const r = Math.hypot(x, z);
    if (r <= 10.5) {
      centralHeight = 0.2;
    } else if (r <= 14.9) {
      centralHeight = 0.28;
    }
    const landmarkHeight = this.landmarks ? this.landmarks.getGroundHeight(x, z) : 0.0;
    return Math.max(centralHeight, landmarkHeight);
  }

  getSpawnPoint(): ISpawnPoint {
    return {
      position: new THREE.Vector3(0.0, 2.2, 38.0),
      lookAt: new THREE.Vector3(0.0, 8.2, 0.0),
    };
  }

  getWanderBounds(): IWanderBounds {
    return {
      radius: WORLD_HALF_EXTENT,
      center: new THREE.Vector3(0, 0, 0),
      minX: -WORLD_HALF_EXTENT,
      maxX: WORLD_HALF_EXTENT,
      minZ: -WORLD_HALF_EXTENT,
      maxZ: WORLD_HALF_EXTENT,
    };
  }

  getPointsOfInterest(): IPointOfInterest[] {
    return this.pointsOfInterest;
  }

  getPipeline(): CinematicPipeline | null {
    return null;
  }

  getQualityTier(): QualityTier {
    return this.runtime.getQualityTier();
  }

  setQualityTier(tier: QualityTier, userManual = false): void {
    if (userManual) {
      this.manualQualityLock = true;
    }
    this.applyQualityTier(tier);
  }

  private applyQualityTier(tier: QualityTier): void {
    this.runtime.setQualityTier(tier);
    this.chamber?.setQualityTier(tier);
    this.core?.setQualityTier(tier);
    this.landmarks?.setQualityTier(tier);
    this.pipeline?.setLowPowerMode(tier === 'low');
  }

  getEstimatedMirrorVramBytes(): number {
    return this.chamber?.getEstimatedMirrorVramBytes() ?? 0;
  }

  getPerfMetrics(): WorldPerfMetrics {
    return this.runtime.getPerfMetrics();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.initialized = false;

    this.pipeline?.dispose();
    this.pipeline = null;

    this.coreProbe?.dispose();
    this.coreProbe = null;

    this.pmremEnv?.dispose();
    this.pmremEnv = null;

    this.chamber?.dispose();
    this.chamber = null;

    this.core?.dispose();
    this.core = null;

    this.landmarks?.dispose();
    this.landmarks = null;

    this.runtime.dispose();
    ThreeResourceDisposer.disposeHierarchy(this.scene);

    this.scene.environment = null;
    this.scene.background = null;
    this.scene.fog = null;
    this.scene.clear();

    if (this.rendererRef && this.rendererSnapshot) {
      this.rendererRef.toneMapping = this.rendererSnapshot.toneMapping;
      this.rendererRef.toneMappingExposure = this.rendererSnapshot.toneMappingExposure;
      if (typeof this.rendererRef.setPixelRatio === 'function') {
        this.rendererRef.setPixelRatio(this.rendererSnapshot.pixelRatio);
      }
    }
    this.rendererRef = null;
    this.rendererSnapshot = null;
    this.keyLight = null;
    this.rimLight = null;
    this.auroraAccentLight = null;
    this.corePointLight = null;
    this.wellGlowLight = null;
    this.hasInitRipplePos = false;
    this.manualQualityLock = false;
    this.emaFrameMs = 16.6;
    this.highLoadFrames = 0;
    this.autoThrottleCooldown = 3.0;
  }
}
