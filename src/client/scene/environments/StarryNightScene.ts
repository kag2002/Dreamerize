import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../ISpace';
import { SpaceConfig } from '../../../shared/types/space';
import { ThreeResourceDisposer } from '../ThreeResourceDisposer';
import { CinematicPipeline } from '../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../framework/types';
import { createStarrySkyMaterial } from '../shaders/starrySkyShader';
import { createStarHaloMaterial } from '../shaders/starHaloShader';
import { createCrescentMoonMaterial } from '../shaders/crescentMoonShader';
import { createCypressMaterial } from '../shaders/cypressShader';
import { createStarryGroundMaterial, createAlpillesRidgeMaterial } from '../shaders/starryGroundShader';
import { createGrassSwayMaterial } from '../shaders/grassSwayShader';
import {
  createWeatherParticlesSystem,
  WeatherMode,
  WeatherParticlesHandle
} from '../shaders/livingNatureSystem';
import {
  PbrTextureSet,
  createCobblestonePbrTextures,
  disposePbrTextureSet
} from '../textures/pbrTextures';
import {
  buildStarryNightTown,
  StarryNightTownHandle,
  getTownRoadCenterX,
  getDistanceToCarriageLane,
  getDistanceToMoulinPath,
  getDistanceToDryStoneWalls,
  getStreamCenterX
} from './starryNightTownBuilder';

/**
 * Analytical height function for "The Starry Night" terrain.
 * h(x, z) = 1.8 * cos(0.03*x) * cos(0.03*z) - 0.0005*(x^2 + z^2) + 0.5 * sin(0.06*x)
 * Evaluates continuous terrain elevation in O(1) time without mesh raycasting.
 */
export function getStarryNightHeight(x: number, z: number): number {
  return 1.8 * Math.cos(0.03 * x) * Math.cos(0.03 * z) - 0.0005 * (x * x + z * z) + 0.5 * Math.sin(0.06 * x);
}

/**
 * Exact analytical surface normal for "The Starry Night" terrain in O(1) time.
 */
export function getStarryNightNormal(x: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
  const dhdx = -0.054 * Math.sin(0.03 * x) * Math.cos(0.03 * z) - 0.001 * x + 0.03 * Math.cos(0.06 * x);
  const dhdz = -0.054 * Math.cos(0.03 * x) * Math.sin(0.03 * z) - 0.001 * z;
  return target.set(-dhdx, 1.0, -dhdz).normalize();
}

/**
 * Seamless outer-valley continuous height field: identical to getStarryNightHeight inside r <= 88m,
 * then smoothly rises into rolling Provençal Alpilles foothills toward the 360° horizon skirt.
 */
export function getStarryNightLandscapeHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const baseH = getStarryNightHeight(x, z);
  if (r <= 88) return baseH;
  const t = Math.min(1, (r - 88) / (122 - 88));
  const st = t * t * (3 - 2 * t);
  const theta = Math.atan2(x, -z);
  const northWeight = 0.52 + 0.48 * Math.cos(theta);
  const foothillWave =
    1.8 +
    2.4 * Math.sin(x * 0.026 + 0.4) * Math.cos(z * 0.024 - 0.3) +
    1.5 * Math.cos(r * 0.042) +
    northWeight * 4.8 * Math.pow(Math.max(0, (r - 88) / 34), 1.2) +
    3.6 * Math.pow(Math.abs(x) / 114, 1.7);
  return THREE.MathUtils.lerp(baseH, foothillWave, st);
}

export function getStarryNightLandscapeNormal(x: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
  if (Math.hypot(x, z) <= 87.5) {
    return getStarryNightNormal(x, z, target);
  }
  const eps = 0.5;
  const hL = getStarryNightLandscapeHeight(x - eps, z);
  const hR = getStarryNightLandscapeHeight(x + eps, z);
  const hD = getStarryNightLandscapeHeight(x, z - eps);
  const hU = getStarryNightLandscapeHeight(x, z + eps);
  return target.set(hL - hR, 2.0 * eps, hD - hU).normalize();
}

function createCypressNeedleAtlasTexture(renderer?: THREE.WebGLRenderer): THREE.Texture {
  if (typeof document === 'undefined') {
    const sz = 64;
    const data = new Uint8Array(sz * sz * 4);
    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const u = (x / sz - 0.5) * 2.0;
        const v = y / sz;
        const plume = Math.abs(u) < (1.0 - v * 0.72) * (0.45 + 0.35 * Math.sin(v * 24.0 + u * 12.0));
        const idx = (y * sz + x) * 4;
        data[idx] = 28;
        data[idx + 1] = 68;
        data[idx + 2] = 48;
        data[idx + 3] = plume && v > 0.06 && v < 0.96 ? 255 : 0;
      }
    }
    const tex = new THREE.DataTexture(data, sz, sz, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let s = 4291;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // Draw lush overlapping botanical cypress scale-foliage clusters (dense velvety silhouettes, zero jagged 2D spikes!)
  const drawBranchlet = (bx: number, by: number, angle: number, len: number, spread: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);

    // Inner velvety conifer foliage pad giving solid organic bough volume
    const padCount = 7;
    for (let p = 0; p < padCount; p++) {
      const pt = (p + 0.5) / padCount;
      const py = -pt * len * 0.92;
      const prx = spread * (0.42 + 0.36 * Math.sin(pt * Math.PI)) * (0.85 + rand() * 0.3);
      const pry = len * 0.16;
      const g = Math.floor(62 + pt * 46 + rand() * 24);
      const r = Math.floor(20 + pt * 22 + rand() * 14);
      const b = Math.floor(42 + pt * 36 + rand() * 20);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.88)`;
      ctx.beginPath();
      ctx.ellipse((rand() - 0.5) * prx * 0.35, py, prx, pry, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Feathery overlapping cypress scale-needle tufts along cluster edges
    const tufts = Math.floor(len * 0.72);
    for (let i = 0; i < tufts; i++) {
      const t = i / Math.max(1, tufts);
      const y = -t * len;
      const side = i % 2 === 0 ? -1 : 1;
      const twigAng = side * (0.20 + rand() * 0.32);
      const twigLen = spread * (0.95 - t * 0.45) * (0.68 + rand() * 0.45);
      const g = Math.floor(78 + t * 52 + rand() * 30);
      const r = Math.floor(26 + t * 26 + rand() * 16);
      const b = Math.floor(54 + t * 40 + rand() * 22);
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.94)`;
      ctx.lineWidth = 2.2 + rand() * 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(
        Math.sin(twigAng) * twigLen * 0.5,
        y - twigLen * 0.48,
        Math.sin(twigAng) * twigLen,
        y - twigLen * 0.92
      );
      ctx.stroke();
    }
    ctx.restore();
  };

  for (let i = 0; i < 20; i++) {
    const cx = size * (0.24 + (i / 19) * 0.52) + (rand() - 0.5) * 16;
    const cy = size * (0.80 + rand() * 0.14);
    const ang = (cx / size - 0.5) * 0.65 + (rand() - 0.5) * 0.22;
    const len = size * (0.50 + rand() * 0.32);
    drawBranchlet(cx, cy, ang, len, 18 + rand() * 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  if (renderer && typeof (renderer as any).initTexture === 'function') {
    try {
      (renderer as any).initTexture(tex);
    } catch { }
  }
  return tex;
}

/**
 * StarryNightScene implements ISpace for Vincent van Gogh's "The Starry Night".
 * 100% procedural WebGL assets:
 * - Dynamic dual-vortex celestial sky dome + baked PMREM nocturnal sky IBL
 * - 11 pulsating golden star halos with audio FFT reactivity
 * - Procedural circle-difference SDF crescent moon with radiating aureole
 * - Organic flame-shaped wind-swaying cypress tree with curl-flow brushwork & drifting cypress leaves
 * - Distant Alpilles mountain ridges with Van Gogh curl-flow brushwork & moonlit rim illumination
 * - Detailed Saint-Rémy Provençal village, Gothic church steeple, 16-segment streetlamps & reflective Rhone stream
 * - Swirl-following fireflies & continuous analytical hill terrain
 */
export class StarryNightScene implements ISpace {
  readonly id = 'space-starry-night';
  readonly name = 'The Starry Night';
  readonly slug = 'starry-night';

  private scene: THREE.Scene;
  private currentConfig: SpaceConfig | null = null;
  private isInitialized = false;
  private hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  // Rendering & IBL Pipeline
  private pipeline: CinematicPipeline | null = null;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false
  });
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private sharedCobblePbr: PbrTextureSet | null = null;
  private townHandle: StarryNightTownHandle | null = null;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;

  // Shader Materials & Animated Meshes
  private skyMaterial: THREE.ShaderMaterial | null = null;
  private groundMaterial: THREE.ShaderMaterial | null = null;
  private nightGrassMaterial: THREE.ShaderMaterial | null = null;
  private moonMaterial: THREE.ShaderMaterial | null = null;
  private cypressMaterial: THREE.ShaderMaterial | null = null;
  private cypressFoliageMaterial: THREE.MeshStandardMaterial | null = null;
  private cypressDepthMaterial: THREE.MeshDepthMaterial | null = null;
  private cypressLeafTex: THREE.Texture | null = null;
  private cypressWindTime = { value: 0.0 };
  private cypressWindStrength = { value: 0.45 };
  private ridgeMaterials: THREE.ShaderMaterial[] = [];
  private starMaterials: THREE.ShaderMaterial[] = [];
  private fireflyMaterial: THREE.ShaderMaterial | null = null;
  private leafDriftMaterial: THREE.ShaderMaterial | null = null;
  private valleyMistMaterial: THREE.ShaderMaterial | null = null;
  private shootingStarMesh: THREE.Mesh | null = null;
  private shootingStarMaterial: THREE.ShaderMaterial | null = null;

  // Scene Lights
  private ambientLight: THREE.AmbientLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private directionalLight: THREE.DirectionalLight | null = null;
  private moonDirectionalLight: THREE.DirectionalLight | null = null;
  private rimDirectionalLight: THREE.DirectionalLight | null = null;

  // Camera-following Weather & Atmosphere Sync
  private weatherParticles: WeatherParticlesHandle | null = null;
  private readonly weatherFocusCenter = new THREE.Vector3(0, 4, 0);
  private atmosphereState: { timeOfDay: number; weather: WeatherMode } = {
    timeOfDay: 22,
    weather: 'clear'
  };
  private baseFogColor = new THREE.Color('#1d325c');
  private baseFogDensity = 0.0052;
  private baseSkyTop = new THREE.Color('#081542');
  private baseSkyBottom = new THREE.Color('#1f3e78');
  private baseSkyHorizon = new THREE.Color('#285249');
  private baseSwirlSpeed = 1.2;
  private baseMoonGlow = 1.05;
  private baseAmbientColor = new THREE.Color('#243c70');
  private baseAmbientIntensity = 0.65;
  private baseHemiSkyColor = new THREE.Color('#3b5fa8');
  private baseHemiGroundColor = new THREE.Color('#1b2240');
  private baseHemiIntensity = 1.25;
  private baseDirColor = new THREE.Color('#fefcd7');
  private baseDirIntensity = 0.85;
  private baseMoonDirColor = new THREE.Color('#7da4f8');
  private baseMoonDirIntensity = 1.15;
  private baseRimDirColor = new THREE.Color('#6b8fd8');
  private baseRimDirIntensity = 0.55;
  private starBasePulseMul = 1.0;
  private weatherFireflyBoost = 0.0;
  private lastAudioMidTreble = 0.0;

  constructor() {
    this.scene = new THREE.Scene();
  }

  public getPipeline(): CinematicPipeline | null {
    return this.pipeline;
  }

  public getQualityTier(): QualityTier {
    return this.worldRuntime.getQualityTier();
  }

  public setQualityTier(tier: QualityTier): void {
    this.worldRuntime.setQualityTier(tier);
  }

  public getPerfMetrics(): WorldPerfMetrics {
    return this.worldRuntime.getPerfMetrics();
  }

  public async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.isInitialized) {
      this.dispose();
      this.scene = new THREE.Scene();
    }
    this.boundCamera = camera ?? null;

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: config?.fog?.color ?? '#0b142d',
        density: config?.fog?.density ?? 0.0095
      },
      sky: {
        type: 'starry_night_flow',
        topColor: config?.sky?.topColor ?? '#081542',
        bottomColor: config?.sky?.bottomColor ?? '#1f3e78',
        horizonColor: config?.sky?.horizonColor ?? '#285249',
        swirlSpeed: config?.sky?.swirlSpeed ?? 1.2,
        starDensity: config?.sky?.starDensity ?? 500,
        moonGlow: config?.sky?.moonGlow ?? 0.95
      },
      wind: {
        speed: config?.wind?.speed ?? 1.5,
        direction: config?.wind?.direction ?? [0.8, 0.1, 0.5],
        gustiness: config?.wind?.gustiness ?? 0.35,
        swayIntensity: config?.wind?.swayIntensity ?? 0.4
      },
      lighting: {
        ambient: {
          color: config?.lighting?.ambient?.color ?? '#243c70',
          intensity: config?.lighting?.ambient?.intensity ?? 0.65
        },
        directional: {
          color: config?.lighting?.directional?.color ?? '#fefcd7',
          intensity: config?.lighting?.directional?.intensity ?? 0.85,
          position: config?.lighting?.directional?.position ?? [30, 45, -25],
          castShadow: config?.lighting?.directional?.castShadow ?? true
        },
        pointLights: config?.lighting?.pointLights ?? [
          { color: '#ffb703', intensity: 1.5, distance: 20, position: [0, 3, 0] },
          { color: '#fb8500', intensity: 1.0, distance: 15, position: [15, 2, -10] }
        ]
      },
      shaders: config?.shaders ?? {
        swirlFlow: { frequency: 2.2, amplitude: 0.75, timeScale: 1.1 }
      },
      audio: {
        trackId: config?.audio?.trackId ?? 'starry-night-ambient',
        name: config?.audio?.name ?? 'StarryNight Horizon',
        sourceUrl: config?.audio?.sourceUrl ?? '/music/starry-night-horizon.mp3',
        defaultVolume: config?.audio?.defaultVolume ?? 0.7,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 2.5, wet: 0.3 }
      },
      camera: {
        spawnPosition:
          !config?.camera?.spawnPosition ||
          (config.camera.spawnPosition[0] === 0 && config.camera.spawnPosition[2] === 12)
            ? [4.2, 1.7, 12.0]
            : config.camera.spawnPosition,
        lookAt:
          !config?.camera?.lookAt ||
          (config.camera.lookAt[0] === 0 && config.camera.lookAt[1] === 12.5 && config.camera.lookAt[2] === -26)
            ? [0.8, 10.4, -26.0]
            : config.camera.lookAt,
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 3.8,
        wanderSpeed: config?.camera?.wanderSpeed ?? 1.0,
        wanderRadius: config?.camera?.wanderRadius ?? 70,
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [0, 2.5, 12],
          [10, 4.0, -5],
          [-8, 3.5, -15],
          [2, 6.0, 0]
        ],
        heightOffset: config?.camera?.heightOffset ?? 1.7
      }
    };

    // 1. Configure Atmospheric Nocturnal Fog (harmonized luminous indigo matching distant horizon mist)
    const rawFogColor = config?.fog?.color;
    const isLegacyDarkFog = !rawFogColor || rawFogColor === '#070b19' || rawFogColor === '#0b142d';
    const fogColor = isLegacyDarkFog ? '#1d325c' : rawFogColor;
    const rawFogDensity = config?.fog?.density;
    const fogDensity =
      typeof rawFogDensity === 'number' && Number.isFinite(rawFogDensity)
        ? isLegacyDarkFog
          ? Math.min(rawFogDensity, 0.0052)
          : rawFogDensity
        : 0.0052;
    this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);

    // 2. Setup Nocturnal Moonlight, Sky-to-Ground Hemisphere Fill & Rim Lighting (fixes crushed dark lower half)
    this.setupLighting(renderer, config);

    // 3. Celestial Inverted Sky Dome & PMREM Night-Sky IBL
    this.buildSkyDome(config);
    this.bakeNightEnvironment(renderer, config);

    // 4. Crescent Moon
    this.buildCrescentMoon(config);

    // 5. 11 Van Gogh Star Halos
    this.buildStars(config);

    // 6. Shared 512x512 Cobblestone PBR + Undulating Terrain Hill with Van Gogh Curl-Flow Ground Shader
    const hasWebGLContext = Boolean(renderer && typeof (renderer as any).getContext === 'function');
    const cobbleSize = hasWebGLContext ? 512 : 256;
    this.sharedCobblePbr = createCobblestonePbrTextures({
      size: cobbleSize,
      seed: 101,
      renderer,
      normalStrength: 3.4
    });
    this.buildTerrain(renderer);

    // 6b. Moonlit Painted Grass Brushstrokes
    this.buildNightGrass(config);

    // 7. Monumental Flame-Shaped Cypress Tree + Botanical Needle Foliage + Drifting Cypress Leaves
    this.buildCypressTree(config, renderer);
    this.buildDriftingCypressLeaves(config);

    // 8. Distant Alpilles Mountain Ridges with Curl-Flow Brushstrokes & Moonlit Rim + Valley Mist
    this.buildAlpillesRidges();
    this.buildValleyMist();
    this.buildShootingStar();

    // 9. Detailed Saint-Rémy Provençal Village, Church Steeple, 16-Segment Lamps & Reflective Stream
    this.townHandle = buildStarryNightTown(
      this.scene,
      getStarryNightLandscapeHeight,
      getStarryNightLandscapeNormal,
      renderer,
      this.sharedCobblePbr
    );

    // 10. Swirl-Following Nocturnal Fireflies & Camera-Tracking Full-Map Weather System
    this.buildSwirlFireflies();
    this.weatherParticles = createWeatherParticlesSystem({ count: 1400, radius: 74 });
    this.weatherParticles.mesh.name = 'StarryNightWeatherParticles';
    this.weatherParticles.mesh.renderOrder = 4;
    this.scene.add(this.weatherParticles.mesh);

    // Snapshot exact nocturnal baseline for reversible weather/time-of-day modulation
    this.baseFogColor.set(fogColor);
    this.baseFogDensity = fogDensity;
    this.baseSkyTop.set(this.currentConfig.sky.topColor);
    this.baseSkyBottom.set(this.currentConfig.sky.bottomColor);
    this.baseSkyHorizon.set(this.currentConfig.sky.horizonColor);
    this.baseSwirlSpeed = this.currentConfig.sky.swirlSpeed;
    this.baseMoonGlow = config?.sky?.moonGlow ?? 1.05;
    if (this.ambientLight) {
      this.baseAmbientColor.copy(this.ambientLight.color);
      this.baseAmbientIntensity = this.ambientLight.intensity;
    }
    if (this.hemiLight) {
      this.baseHemiSkyColor.copy(this.hemiLight.color);
      this.baseHemiGroundColor.copy(this.hemiLight.groundColor);
      this.baseHemiIntensity = this.hemiLight.intensity;
    }
    if (this.directionalLight) {
      this.baseDirColor.copy(this.directionalLight.color);
      this.baseDirIntensity = this.directionalLight.intensity;
    }
    if (this.moonDirectionalLight) {
      this.baseMoonDirColor.copy(this.moonDirectionalLight.color);
      this.baseMoonDirIntensity = this.moonDirectionalLight.intensity;
    }
    if (this.rimDirectionalLight) {
      this.baseRimDirColor.copy(this.rimDirectionalLight.color);
      this.baseRimDirIntensity = this.rimDirectionalLight.intensity;
    }
    this.atmosphereState = { timeOfDay: 22, weather: 'clear' };
    this.starBasePulseMul = 1.0;
    this.weatherFireflyBoost = 0.0;

    // 11. HDR Cinematic Post-Processing Pipeline (AgX Tone Mapping + Crisp Bloom)
    this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
      defaultStyle: 'natural',
      bloomStrength: 0.34,
      bloomRadius: 0.45,
      bloomThreshold: 0.86
    });

    this.worldRuntime.attach({
      scene: this.scene,
      renderer,
      camera,
      directionalLight: this.moonDirectionalLight ?? this.directionalLight,
      pipeline: this.pipeline,
      fallbackFocusPos: this.getSpawnPoint().position,
      protectedMaterials: this.townHandle?.windowMaterials
    });

    this.isInitialized = true;
  }

  private setupLighting(renderer: THREE.WebGLRenderer, config?: SpaceConfig): void {
    const ambientColor = config?.lighting?.ambient?.color ?? '#243c70';
    const ambientIntensity = Math.max(config?.lighting?.ambient?.intensity ?? 0.65, 0.55);
    this.ambientLight = new THREE.AmbientLight(ambientColor, ambientIntensity);
    this.scene.add(this.ambientLight);

    // Sky-to-ground hemisphere light (#3b5fa8 -> #1b2240) so shadows remain luminous cobalt-indigo
    this.hemiLight = new THREE.HemisphereLight('#3b5fa8', '#1b2240', 1.25);
    this.scene.add(this.hemiLight);

    // Config-compatible primary directional key light
    const dirColor = config?.lighting?.directional?.color ?? '#fefcd7';
    const dirIntensity = config?.lighting?.directional?.intensity ?? 0.85;
    const dirPos = config?.lighting?.directional?.position ?? [30, 45, -25];
    this.directionalLight = new THREE.DirectionalLight(dirColor, dirIntensity);
    this.directionalLight.position.set(dirPos[0], dirPos[1], dirPos[2]);
    this.scene.add(this.directionalLight);

    // Dedicated Moonlight Directional Fill (#7da4f8 intensity ~1.15) from Crescent Moon direction (115, 125, -165)
    this.moonDirectionalLight = new THREE.DirectionalLight('#7da4f8', 1.15);
    this.moonDirectionalLight.position.set(62, 68, -90);
    if (renderer && typeof (renderer as any).getContext === 'function') {
      try {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.moonDirectionalLight.castShadow = true;
        this.moonDirectionalLight.shadow.mapSize.set(2048, 2048);
        this.moonDirectionalLight.shadow.camera.near = 10;
        this.moonDirectionalLight.shadow.camera.far = 260;
        const d = 68;
        this.moonDirectionalLight.shadow.camera.left = -d;
        this.moonDirectionalLight.shadow.camera.right = d;
        this.moonDirectionalLight.shadow.camera.top = d;
        this.moonDirectionalLight.shadow.camera.bottom = -d;
        this.moonDirectionalLight.shadow.bias = -0.0003;
        this.moonDirectionalLight.shadow.normalBias = 0.04;
      } catch {
        // Safe no-op in headless test environments
      }
    }
    this.scene.add(this.moonDirectionalLight);

    // Opposite sky-bounce rim light for vivid village facades, cypress lobes & hill contours
    this.rimDirectionalLight = new THREE.DirectionalLight('#6b8fd8', 0.55);
    this.rimDirectionalLight.position.set(-55, 28, 60);
    this.scene.add(this.rimDirectionalLight);
  }

  private bakeNightEnvironment(renderer?: THREE.WebGLRenderer, config?: SpaceConfig): void {
    if (!renderer || typeof (renderer as any).getContext !== 'function') return;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();

      const envScene = new THREE.Scene();
      const envSkyGeo = new THREE.SphereGeometry(120, 32, 16);
      const envSkyMat = createStarrySkyMaterial({
        swirlSpeed: config?.sky?.swirlSpeed ?? 1.2,
        topColor: config?.sky?.topColor ?? '#081542',
        bottomColor: config?.sky?.bottomColor ?? '#1f3e78',
        horizonColor: config?.sky?.horizonColor ?? '#285249'
      });
      const envSkyMesh = new THREE.Mesh(envSkyGeo, envSkyMat);
      envScene.add(envSkyMesh);

      // Luminous moon & warm village horizon bounce proxies for PBR reflections
      const proxyGeo = new THREE.SphereGeometry(10, 12, 10);
      const moonProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.3, 0.95) });
      const moonProxy = new THREE.Mesh(proxyGeo, moonProxyMat);
      moonProxy.position.set(60, 65, -86);
      envScene.add(moonProxy);

      const villageProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.34, 0.10) });
      const villageProxy = new THREE.Mesh(proxyGeo, villageProxyMat);
      villageProxy.position.set(0, 6, -65);
      envScene.add(villageProxy);

      this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.95;

      envSkyGeo.dispose();
      envSkyMat.dispose();
      proxyGeo.dispose();
      moonProxyMat.dispose();
      villageProxyMat.dispose();
      pmrem.dispose();
    } catch {
      // Safe fallback on headless mock renderers
    }
  }

  private buildSkyDome(config?: SpaceConfig): void {
    const skyGeo = new THREE.SphereGeometry(300, 64, 32);
    this.skyMaterial = createStarrySkyMaterial({
      swirlSpeed: config?.sky?.swirlSpeed ?? 1.2,
      topColor: config?.sky?.topColor ?? '#050a30',
      bottomColor: config?.sky?.bottomColor ?? '#1f305e',
      horizonColor: config?.sky?.horizonColor ?? '#1e3c38'
    });
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.name = 'SkyDome';
    this.scene.add(skyMesh);
  }

  private buildCrescentMoon(config?: SpaceConfig): void {
    const moonGeo = new THREE.PlaneGeometry(54, 54);
    this.moonMaterial = createCrescentMoonMaterial({
      glowIntensity: config?.sky?.moonGlow ?? 1.05,
      aureoleSpeed: 1.25
    });
    const moonMesh = new THREE.Mesh(moonGeo, this.moonMaterial);
    moonMesh.name = 'CrescentMoon';
    moonMesh.position.set(100, 102, -165);
    moonMesh.lookAt(0, 0, 0);
    this.scene.add(moonMesh);
  }

  private buildStars(config?: SpaceConfig): void {
    this.starMaterials = [];

    // 11 Calibrated Star Positions across the swirling night sky with clear size/intensity hierarchy
    const starConfigs = [
      { pos: new THREE.Vector3(-45, 90, -165), size: 30, pulseSpeed: 1.7, intensity: 1.45 }, // Morning Star (Venus)
      { pos: new THREE.Vector3(24, 102, -170), size: 24, pulseSpeed: 1.4, intensity: 1.22 },
      { pos: new THREE.Vector3(0, 84, -155), size: 23, pulseSpeed: 1.9, intensity: 1.25 },
      { pos: new THREE.Vector3(70, 104, -148), size: 17, pulseSpeed: 1.3, intensity: 1.02 },
      { pos: new THREE.Vector3(52, 78, -165), size: 22, pulseSpeed: 1.6, intensity: 1.18 },
      { pos: new THREE.Vector3(-76, 76, -155), size: 16, pulseSpeed: 1.5, intensity: 0.96 },
      { pos: new THREE.Vector3(-15, 98, -180), size: 19, pulseSpeed: 1.6, intensity: 1.10 },
      { pos: new THREE.Vector3(-35, 60, -175), size: 15, pulseSpeed: 1.2, intensity: 0.92 },
      { pos: new THREE.Vector3(16, 120, -142), size: 20, pulseSpeed: 1.8, intensity: 1.14 },
      { pos: new THREE.Vector3(92, 86, -150), size: 18, pulseSpeed: 1.4, intensity: 1.00 },
      { pos: new THREE.Vector3(-90, 56, -145), size: 16, pulseSpeed: 1.5, intensity: 0.94 }
    ];

    const starDensityScale = (config?.sky?.starDensity ?? 500) / 500;

    starConfigs.forEach((cfg, index) => {
      const geo = new THREE.PlaneGeometry(cfg.size, cfg.size);
      const mat = createStarHaloMaterial({
        intensity: cfg.intensity * starDensityScale,
        pulseSpeed: cfg.pulseSpeed,
        coreSigma: 0.095,
        haloSigma: 0.42,
        waveFreq: 15.0 + index * 0.5,
        phaseOffset: index * 1.37
      });
      this.starMaterials.push(mat);

      const starMesh = new THREE.Mesh(geo, mat);
      starMesh.name = `StarHalo_${index + 1}`;
      starMesh.position.copy(cfg.pos);
      starMesh.lookAt(0, 0, 0);
      this.scene.add(starMesh);
    });
  }

  private buildTerrain(renderer?: THREE.WebGLRenderer): void {
    const width = 220;
    const depth = 220;
    const segments = 128;

    const terrainGeo = new THREE.PlaneGeometry(width, depth, segments, segments);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const R_TERRAIN = 114.0;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const maxAbs = Math.max(Math.abs(x), Math.abs(z));
      let wx = x;
      let wz = z;
      if (maxAbs > 74) {
        const tEdge = Math.min(1, (maxAbs - 74) / (110 - 74));
        const smoothT = tEdge * tEdge * (3 - 2 * tEdge);
        const rEuclid = Math.hypot(x, z) || 1;
        const scaleToCircle = (maxAbs * (R_TERRAIN / 110)) / rEuclid;
        wx = THREE.MathUtils.lerp(x, x * scaleToCircle, smoothT);
        wz = THREE.MathUtils.lerp(z, z * scaleToCircle, smoothT);
      }
      const y = getStarryNightLandscapeHeight(wx, wz);
      posAttr.setXYZ(i, wx, y, wz);
    }
    terrainGeo.computeVertexNormals();

    // 256x256 procedural PBR soil, turf, dry pine-straw litter & limestone grit micro-detail texture
    const hasDom = typeof document !== 'undefined';
    const dSize = hasDom ? 256 : 32;
    const texData = new Uint8Array(dSize * dSize * 4);
    let ds = 7919;
    const dRand = () => {
      ds = (ds * 1664525 + 1013904223) >>> 0;
      return ds / 4294967296;
    };
    for (let y = 0; y < dSize; y++) {
      for (let x = 0; x < dSize; x++) {
        const idx = (y * dSize + x) * 4;
        const nCoarse = Math.sin((x / dSize) * Math.PI * 6.0) * Math.cos((y / dSize) * Math.PI * 6.0);
        const nMid = Math.sin((x / dSize) * Math.PI * 18.0 + nCoarse) * Math.cos((y / dSize) * Math.PI * 16.0);
        const grain = dRand();
        const strawFlecks = grain > 0.92 ? 28 : grain < 0.10 ? -28 : 0;
        const base = 185 + nCoarse * 18 + nMid * 14 + (grain - 0.5) * 44 + strawFlecks;
        const val = Math.max(85, Math.min(255, Math.round(base)));
        texData[idx] = val;
        texData[idx + 1] = Math.max(85, Math.min(255, val + (strawFlecks > 0 ? 6 : 0)));
        texData[idx + 2] = Math.max(80, Math.min(255, val - (strawFlecks > 0 ? 10 : 0)));
        texData[idx + 3] = 255;
      }
    }
    const detailTex = new THREE.DataTexture(texData, dSize, dSize, THREE.RGBAFormat);
    detailTex.wrapS = THREE.RepeatWrapping;
    detailTex.wrapT = THREE.RepeatWrapping;
    detailTex.magFilter = THREE.LinearFilter;
    detailTex.minFilter = THREE.LinearMipmapLinearFilter;
    detailTex.generateMipmaps = true;
    detailTex.needsUpdate = true;
    if (renderer && typeof (renderer as any).initTexture === 'function') {
      try {
        (renderer as any).initTexture(detailTex);
      } catch { }
    }

    this.groundMaterial = createStarryGroundMaterial(
      new THREE.Vector3(115, 125, -165),
      detailTex,
      this.sharedCobblePbr ?? undefined
    );

    const terrainMesh = new THREE.Mesh(terrainGeo, this.groundMaterial);
    terrainMesh.name = 'UndulatingHillTerrain';
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);

    // Seamless 360° rolling Provençal foothill skirt closing circular perimeter r=114 smoothly to r=296
    const angSegs = 128;
    const radSegs = 14;
    const stride = radSegs + 1;
    const skirtPositions: number[] = [];
    const skirtUvs: number[] = [];
    const skirtIndices: number[] = [];

    for (let ia = 0; ia <= angSegs; ia++) {
      const theta = (ia / angSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const rInner = R_TERRAIN - 0.8;
      const rEdge = R_TERRAIN;
      const rOuter = 296.0;
      const yEdge = getStarryNightLandscapeHeight(rEdge * cosT, rEdge * sinT);
      const az = Math.atan2(cosT, -sinT);
      const northBias = 0.5 + 0.5 * Math.cos(az);
      const hillRoll =
        10.5 +
        northBias * 11.0 +
        4.2 * Math.sin(az * 3.0 + 0.5) +
        2.8 * Math.cos(az * 5.0 - 1.1) +
        1.6 * Math.sin(az * 9.0 + 0.3);

      for (let ir = 0; ir <= radSegs; ir++) {
        const t = ir / radSegs;
        let r: number;
        let y: number;
        if (ir === 0) {
          r = rInner;
          y = getStarryNightLandscapeHeight(r * cosT, r * sinT) - 0.16;
        } else if (ir === 1) {
          r = rEdge;
          y = yEdge;
        } else {
          const u = (ir - 1) / (radSegs - 1);
          const smoothU = u * u * (3 - 2 * u);
          r = rEdge + (rOuter - rEdge) * (0.35 * smoothU + 0.65 * u);
          const risePhase = Math.sin(Math.min(1, u * 1.18) * Math.PI * 0.65);
          const outerDrop = Math.pow(Math.max(0, (u - 0.72) / 0.28), 1.6) * 16.0;
          y = yEdge * (1.0 - smoothU) + hillRoll * risePhase - outerDrop;
        }
        skirtPositions.push(r * cosT, y, r * sinT);
        skirtUvs.push(ia / angSegs, t);
      }
    }

    for (let ia = 0; ia < angSegs; ia++) {
      for (let ir = 0; ir < radSegs; ir++) {
        const a = ia * stride + ir;
        const b = (ia + 1) * stride + ir;
        const c = (ia + 1) * stride + ir + 1;
        const d = ia * stride + ir + 1;
        skirtIndices.push(a, b, c, a, c, d);
      }
    }

    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
    skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUvs, 2));
    skirtGeo.setIndex(skirtIndices);
    skirtGeo.computeVertexNormals();
    skirtGeo.computeBoundingSphere();

    const skirtMesh = new THREE.Mesh(skirtGeo, this.groundMaterial);
    skirtMesh.name = 'TerrainHorizonSkirt';
    skirtMesh.receiveShadow = true;
    this.scene.add(skirtMesh);
  }

  private buildNightGrass(config?: SpaceConfig): void {
    const count = 36000;
    // Supple 8-blade curved botanical meadow tuft (4-segment arching blades with natural droop — zero stiff V-spikes!)
    const bladeParts: THREE.BufferGeometry[] = [];
    const bladeSpecs: Array<{ ox: number; oz: number; rotY: number; lean: number; droop: number; h: number; w: number }> = [
      { ox: 0.0, oz: 0.0, rotY: 0.15, lean: 0.18, droop: 0.03, h: 0.44, w: 0.048 },
      { ox: -0.05, oz: 0.04, rotY: 1.05, lean: 0.24, droop: 0.05, h: 0.38, w: 0.044 },
      { ox: 0.06, oz: 0.03, rotY: 1.95, lean: 0.21, droop: 0.04, h: 0.42, w: 0.046 },
      { ox: -0.04, oz: -0.05, rotY: 2.85, lean: 0.26, droop: 0.06, h: 0.34, w: 0.042 },
      { ox: 0.05, oz: -0.04, rotY: 3.75, lean: 0.20, droop: 0.04, h: 0.40, w: 0.045 },
      { ox: -0.07, oz: -0.01, rotY: 4.55, lean: 0.28, droop: 0.07, h: 0.30, w: 0.040 },
      { ox: 0.02, oz: 0.07, rotY: 5.35, lean: 0.23, droop: 0.05, h: 0.36, w: 0.042 },
      { ox: -0.01, oz: -0.07, rotY: 5.95, lean: 0.17, droop: 0.03, h: 0.46, w: 0.046 }
    ];
    for (const sp of bladeSpecs) {
      const w0 = sp.w;
      const w1 = sp.w * 0.78;
      const w2 = sp.w * 0.50;
      const w3 = sp.w * 0.22;
      const h = sp.h;
      const l1 = sp.lean * 0.16;
      const l2 = sp.lean * 0.46;
      const l3 = sp.lean * 0.80;
      const l4 = sp.lean;
      const pos = new Float32Array([
        -w0 * 0.5, 0.0, 0.0,
         w0 * 0.5, 0.0, 0.0,
        -w1 * 0.5, 0.28 * h, l1,
         w1 * 0.5, 0.28 * h, l1,
        -w2 * 0.5, 0.58 * h, l2,
         w2 * 0.5, 0.58 * h, l2,
        -w3 * 0.5, 0.84 * h - sp.droop * 0.4, l3,
         w3 * 0.5, 0.84 * h - sp.droop * 0.4, l3,
        0.0, h - sp.droop, l4
      ]);
      const nrm = new Float32Array([
        0, 0.28, 0.96, 0, 0.28, 0.96,
        0, 0.40, 0.92, 0, 0.40, 0.92,
        0, 0.55, 0.84, 0, 0.55, 0.84,
        0, 0.72, 0.69, 0, 0.72, 0.69,
        0, 0.84, 0.54
      ]);
      const uvs = new Float32Array([
        0.0, 0.0, 1.0, 0.0,
        0.06, 0.28, 0.94, 0.28,
        0.16, 0.58, 0.84, 0.58,
        0.30, 0.84, 0.70, 0.84,
        0.5, 1.0
      ]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4, 4, 5, 7, 4, 7, 6, 6, 7, 8]);
      g.rotateY(sp.rotY);
      g.translate(sp.ox, 0, sp.oz);
      bladeParts.push(g.toNonIndexed());
      g.dispose();
    }
    const bladeGeo = mergeGeometries(bladeParts, false)!;
    bladeParts.forEach((g) => g.dispose());
    bladeGeo.computeBoundingSphere();

    this.nightGrassMaterial = createGrassSwayMaterial({
      windSpeed: config?.wind?.speed ?? 1.5,
      windDirection: [0.8, 0.5],
      windStrength: (config?.wind?.swayIntensity ?? 0.4) * 0.85,
      gustiness: config?.wind?.gustiness ?? 0.35,
      baseColor: '#091b18',
      tipColor: '#215442',
      sunDirection: [115, 125, -165]
    });

    const grassMesh = new THREE.InstancedMesh(bladeGeo, this.nightGrassMaterial, count);
    grassMesh.name = 'InstancedNightGrass';

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const scale = new THREE.Vector3();
    const col = new THREE.Color();
    const goldenAngle = 2.399963229728653;

    let placed = 0;
    for (let i = 0; placed < count && i < count * 2.8; i++) {
      const j1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1.0;
      const j2 = Math.abs(Math.sin(i * 78.233) * 19341.123) % 1.0;

      // Dense inner/midground meadow (0.6..64m) + noise-feathered outer meadow clumps to 100m (zero cutoff ring!)
      const isOuterFeathered = i % 5 === 0;
      const rRatio = Math.pow((i + j1) / (count * 1.6), isOuterFeathered ? 0.52 : 0.72);
      const r = 0.6 + rRatio * (isOuterFeathered ? 98.0 : 64.0);
      const theta = i * goldenAngle + (j2 - 0.5) * 0.45;
      const x = r * Math.cos(theta) + (j1 - 0.5) * 1.1;
      const z = r * Math.sin(theta) + (j2 - 0.5) * 1.1;

      // Clear cobblestone path, plaza, church forecourt, Moulin courtyard/path, carriage boulevard, dry-stone walls, cypresses, bories & stream
      if (Math.abs(x - getTownRoadCenterX(z)) < 2.45) continue;
      if (Math.abs(x - getStreamCenterX(z)) < 3.35) continue;
      if (getDistanceToDryStoneWalls(x, z) < 0.95) continue;
      if (getDistanceToCarriageLane(x, z) < 2.50) continue;
      if (getDistanceToMoulinPath(x, z) < 1.85) continue;
      const viaductZ = -66.5 - 3.5 * Math.cos(x * 0.025);
      if (Math.abs(z - viaductZ) < 2.4) continue;
      if (x >= -17.0 && x <= 11.5 && z >= -32.8 && z <= -16.4) continue;
      if (x >= 3.4 && x <= 14.6 && z >= -57.8 && z <= -38.8) continue;
      if (Math.hypot(x - 32.5, z + 10.5) < 5.5) continue;
      if (Math.hypot(x + 32.0, z - 12.0) < 3.4) continue;
      if (Math.hypot(x - 38.0, z + 36.0) < 3.4) continue;
      if (Math.hypot(x + 62.0, z - 26.0) < 3.4) continue;
      if (Math.hypot(x - 64.0, z + 52.0) < 3.4) continue;
      if (Math.hypot(x - (getTownRoadCenterX(7.2) + 2.55), z - 7.2) < 1.2) continue;
      if (Math.hypot(x + 16.0, z - 14.0) < 2.4) continue;
      if (Math.hypot(x - 29.0, z - 14.0) < 2.4) continue;
      if (Math.hypot(x + 19.0, z + 14.5) < 2.6) continue;
      if (Math.hypot(x + 34.5, z + 5.5) < 2.1) continue;
      if (Math.hypot(x + 45.0, z + 16.0) < 1.9) continue;

      const y = getStarryNightLandscapeHeight(x, z);
      pos.set(x, y - 0.03, z);
      quat.setFromAxisAngle(upAxis, j1 * Math.PI * 2);
      const patchScale = 0.80 + 0.42 * (0.5 + 0.5 * Math.sin(x * 0.14 + z * 0.11));
      const sy = (0.64 + j2 * 0.58) * patchScale;
      scale.set(1.05 + j1 * 0.45, sy, 1.05 + j2 * 0.45);
      dummy.compose(pos, quat, scale);
      grassMesh.setMatrixAt(placed, dummy);

      if (placed % 8 === 0) {
        col.set('#647644'); // moonlit dry-sage olive glint
      } else if (placed % 4 === 0) {
        col.set('#3e6a92'); // cool moonlight cobalt reflection
      } else if (placed % 5 === 0) {
        col.set('#345f58'); // deep teal-sage turf
      } else {
        col.set('#467858'); // lush nocturnal viridian-meadow
      }
      grassMesh.setColorAt(placed, col);
      placed++;
    }

    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.scene.add(grassMesh);
  }

  private buildCypressTree(config?: SpaceConfig, renderer?: THREE.WebGLRenderer): void {
    const treeHeight = 27.5;
    const cypressGeo = new THREE.CylinderGeometry(0.035, 1.48, treeHeight, 22, 46, true);
    cypressGeo.translate(0, treeHeight / 2, 0);

    const windSpeed = config?.wind?.speed ?? 1.5;
    const sway = config?.wind?.swayIntensity ?? 0.4;

    this.cypressMaterial = createCypressMaterial({
      treeHeight,
      windStrength: sway * (windSpeed / 1.5),
      windDirection: [0.85, 0.35],
      baseColor: '#030a0a',
      midColor: '#0a221b',
      rimColor: '#2d5296'
    });
    this.cypressWindStrength.value = sway * (windSpeed / 1.5);

    const cypressMesh = new THREE.Mesh(cypressGeo, this.cypressMaterial);
    cypressMesh.name = 'MonumentalCypressTree';
    cypressMesh.castShadow = true;

    const treeX = -19.0;
    const treeZ = -14.5;
    const groundY = getStarryNightLandscapeHeight(treeX, treeZ);
    cypressMesh.position.set(treeX, groundY - 0.25, treeZ);

    // 5 asymmetrical flame-tongue inner bough cores
    const flameTongues: Array<{
      name: string;
      ox: number;
      oz: number;
      rBot: number;
      h: number;
      rotY: number;
      leanX: number;
      leanZ: number;
    }> = [
      { name: 'CypressTongue_1', ox: -1.05, oz: 0.70, rBot: 0.78, h: 21.8, rotY: 0.7, leanX: -0.05, leanZ: 0.04 },
      { name: 'CypressTongue_2', ox: 0.95, oz: 0.62, rBot: 0.72, h: 19.5, rotY: 2.1, leanX: 0.06, leanZ: 0.02 },
      { name: 'CypressTongue_3', ox: -0.72, oz: -0.88, rBot: 0.68, h: 17.2, rotY: 3.6, leanX: -0.04, leanZ: -0.05 },
      { name: 'CypressTongue_4', ox: 0.82, oz: -0.74, rBot: 0.64, h: 14.4, rotY: 4.9, leanX: 0.05, leanZ: -0.03 },
      { name: 'CypressTongue_5', ox: -1.35, oz: 0.12, rBot: 0.56, h: 11.6, rotY: 1.4, leanX: -0.07, leanZ: 0.02 }
    ];

    for (const ft of flameTongues) {
      const fGeo = new THREE.CylinderGeometry(0.03, ft.rBot, ft.h, 14, 24, true);
      fGeo.translate(0, ft.h / 2, 0);
      const fMesh = new THREE.Mesh(fGeo, this.cypressMaterial);
      fMesh.name = ft.name;
      fMesh.castShadow = true;
      fMesh.position.set(ft.ox, 0, ft.oz);
      fMesh.rotation.set(ft.leanZ, ft.rotY, ft.leanX);
      cypressMesh.add(fMesh);
    }

    this.scene.add(cypressMesh);

    // Relocated western framing cypress (opens 03-entry-right-45 sightline cleanly across the stone wall!)
    const fgHeight = 14.5;
    const fgGeo = new THREE.CylinderGeometry(0.035, 0.96, fgHeight, 18, 32, true);
    fgGeo.translate(0, fgHeight / 2, 0);
    const fgCypress = new THREE.Mesh(fgGeo, this.cypressMaterial);
    fgCypress.name = 'ForegroundCypressFrame';
    fgCypress.castShadow = true;
    const fgX = -34.5;
    const fgZ = -5.5;
    fgCypress.position.set(fgX, getStarryNightLandscapeHeight(fgX, fgZ) - 0.25, fgZ);

    const fgTongues: Array<{ ox: number; oz: number; rBot: number; h: number; rotY: number; leanZ: number }> = [
      { ox: -0.62, oz: 0.40, rBot: 0.54, h: 11.8, rotY: 1.1, leanZ: 0.05 },
      { ox: 0.58, oz: 0.34, rBot: 0.50, h: 10.2, rotY: 2.8, leanZ: -0.04 },
      { ox: -0.26, oz: -0.54, rBot: 0.44, h: 8.6, rotY: 4.2, leanZ: 0.03 }
    ];
    const cypressMat = this.cypressMaterial;
    fgTongues.forEach((ft, idx) => {
      const tGeo = new THREE.CylinderGeometry(0.025, ft.rBot, ft.h, 12, 20, true);
      tGeo.translate(0, ft.h / 2, 0);
      const tMesh = new THREE.Mesh(tGeo, cypressMat);
      tMesh.name = `ForegroundCypressTongue_${idx + 1}`;
      tMesh.castShadow = true;
      tMesh.position.set(ft.ox, 0, ft.oz);
      tMesh.rotation.set(0, ft.rotY, ft.leanZ);
      fgCypress.add(tMesh);
    });

    this.scene.add(fgCypress);

    // 2 slender Provençal sentinel flame cypresses + 16 outer flank & viaduct ridge cypresses
    const sentinels: Array<{ name: string; x: number; z: number; h: number; rBot: number; rotY: number }> = [
      { name: 'SentinelCypress_WestRidge', x: -45.0, z: -16.0, h: 13.8, rBot: 0.78, rotY: 1.2 },
      { name: 'SentinelCypress_ChurchFlank', x: 15.2, z: -54.5, h: 13.6, rBot: 0.78, rotY: 2.9 }
    ];
    for (const st of sentinels) {
      const sGeo = new THREE.CylinderGeometry(0.03, st.rBot, st.h, 14, 24, true);
      sGeo.translate(0, st.h / 2, 0);
      const sMesh = new THREE.Mesh(sGeo, cypressMat);
      sMesh.name = st.name;
      sMesh.castShadow = true;
      sMesh.position.set(st.x, getStarryNightLandscapeHeight(st.x, st.z) - 0.25, st.z);
      sMesh.rotation.y = st.rotY;

      for (let ti = 0; ti < 2; ti++) {
        const sign = ti === 0 ? -1 : 1;
        const th = st.h * (ti === 0 ? 0.78 : 0.64);
        const tGeo = new THREE.CylinderGeometry(0.025, st.rBot * 0.62, th, 10, 18, true);
        tGeo.translate(0, th / 2, 0);
        const tMesh = new THREE.Mesh(tGeo, cypressMat);
        tMesh.name = `${st.name}_Tongue_${ti + 1}`;
        tMesh.castShadow = true;
        tMesh.position.set(sign * 0.42, 0, sign * 0.28);
        tMesh.rotation.set(0, ti * 2.1 + 0.5, sign * 0.045);
        sMesh.add(tMesh);
      }
      this.scene.add(sMesh);
    }

    // Flank cypress spires across outer-west, outer-east, SW/SE pastures & viaduct cliff ridges
    const flankCypresses: Array<{ x: number; z: number; h: number; rBot: number }> = [
      { x: -54, z: -12, h: 13.5, rBot: 0.85 },
      { x: -62, z: -26, h: 15.0, rBot: 0.92 },
      { x: -70, z: 6, h: 12.8, rBot: 0.80 },
      { x: -58, z: 24, h: 14.2, rBot: 0.88 },
      { x: -24.5, z: 21.5, h: 12.2, rBot: 0.82 }, // SW pasture flame cypress
      { x: 37.5, z: 22.0, h: 12.6, rBot: 0.84 }, // SE meadow flame cypress
      { x: -76, z: -42, h: 15.6, rBot: 0.95 },
      { x: -82, z: -61, h: 16.5, rBot: 1.05 }, // crowns West viaduct tunnel cliff
      { x: -87, z: -69, h: 14.8, rBot: 0.92 },
      { x: 52, z: -16, h: 13.8, rBot: 0.86 },
      { x: 64, z: -28, h: 15.2, rBot: 0.94 },
      { x: 56, z: 14, h: 13.0, rBot: 0.82 },
      { x: 70, z: 4, h: 14.4, rBot: 0.88 },
      { x: 62, z: 32, h: 12.5, rBot: 0.78 },
      { x: 74, z: -44, h: 15.4, rBot: 0.95 },
      { x: 82, z: -61, h: 16.5, rBot: 1.05 }, // crowns East viaduct tunnel cliff
      { x: 87, z: -69, h: 14.8, rBot: 0.92 },
      { x: -42, z: -72, h: 13.2, rBot: 0.84 }
    ];

    // Layered Botanical Conifer Cluster Geometry wrapping ALL cypresses (dense sculptural clusters, zero 2D strip look!)
    this.cypressLeafTex = createCypressNeedleAtlasTexture(renderer);
    const frondParts: THREE.BufferGeometry[] = [];
    for (const [ry, tiltX] of [
      [0.0, 0.14],
      [Math.PI * 0.5, -0.12],
      [Math.PI, 0.14],
      [Math.PI * 1.5, -0.12]
    ]) {
      const p = new THREE.PlaneGeometry(1.38, 1.72);
      p.translate(0, 0.62, 0.14);
      p.rotateX(tiltX);
      p.rotateY(ry);
      frondParts.push(p.index ? p.toNonIndexed() : p);
      if (p.index) p.dispose();
    }
    const frondGeo = mergeGeometries(frondParts, false)!;
    frondParts.forEach((g) => g.dispose());
    frondGeo.computeBoundingSphere();

    const windTimeU = this.cypressWindTime;
    const windStrU = this.cypressWindStrength;
    this.cypressFoliageMaterial = new THREE.MeshStandardMaterial({
      map: this.cypressLeafTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.0
    });
    this.cypressFoliageMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windTimeU;
      shader.uniforms.uWindStrength = windStrU;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uWindStrength;
          varying vec3 vCypressWorldPos;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instBase = vec3(instanceMatrix[3].xyz);
          #else
            vec3 instBase = vec3(0.0);
          #endif
          float cPhase = instBase.x * 0.45 + instBase.z * 0.45 + instBase.y * 0.35;
          float cTip = clamp(uv.y, 0.0, 1.0);
          float cSway = sin(uTime * 2.1 + cPhase) * 0.14 * uWindStrength * cTip;
          transformed.x += cSway;
          transformed.z += cos(uTime * 1.7 + cPhase) * 0.09 * uWindStrength * cTip;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          #ifdef USE_INSTANCING
            vCypressWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
            vCypressWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vCypressWorldPos;`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 cView = normalize(cameraPosition - vCypressWorldPos);
          vec3 cMoon = normalize(vec3(115.0, 125.0, -165.0));
          float cRim = pow(clamp(dot(cView, -cMoon), 0.0, 1.0), 2.4);
          outgoingLight += diffuseColor.rgb * cRim * vec3(0.32, 0.54, 0.96) * 0.36;
          #include <opaque_fragment>`
        );
    };
    this.cypressFoliageMaterial.customProgramCacheKey = () => 'starry-cypress-fronds-v1';

    this.cypressDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: this.cypressLeafTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide
    });

    interface CypressTarget {
      x: number;
      z: number;
      h: number;
      rBot: number;
      fronds: number;
      isFlank?: boolean;
    }
    const allCypresses: CypressTarget[] = [
      { x: treeX, z: treeZ, h: 27.5, rBot: 1.85, fronds: 245 },
      { x: fgX, z: fgZ, h: 14.5, rBot: 1.18, fronds: 145 },
      { x: -45.0, z: -16.0, h: 13.8, rBot: 0.95, fronds: 105 },
      { x: 15.2, z: -54.5, h: 13.6, rBot: 0.95, fronds: 100 },
      ...flankCypresses.map((fc) => ({ x: fc.x, z: fc.z, h: fc.h, rBot: fc.rBot * 1.05, fronds: 66, isFlank: true }))
    ];

    const totalFronds = allCypresses.reduce((sum, c) => sum + c.fronds, 0);
    const frondMesh = new THREE.InstancedMesh(frondGeo, this.cypressFoliageMaterial, totalFronds);
    frondMesh.name = 'CypressBotanicalFoliage';
    frondMesh.castShadow = true;
    frondMesh.receiveShadow = true;
    frondMesh.customDepthMaterial = this.cypressDepthMaterial;

    const cDummy = new THREE.Matrix4();
    const cPos = new THREE.Vector3();
    const cQuat = new THREE.Quaternion();
    const cEuler = new THREE.Euler();
    const cScale = new THREE.Vector3();
    const frondPalette = [
      new THREE.Color('#133024'),
      new THREE.Color('#183d2c'),
      new THREE.Color('#0e241f'),
      new THREE.Color('#1c4238'),
      new THREE.Color('#203e52')
    ];

    // Instanced unit-cylinder flank cores in LOCAL space (eliminates world-pos radial spike extrusion!)
    const flankUnitGeo = new THREE.CylinderGeometry(0.035, 0.72, 1.0, 12, 20, true);
    flankUnitGeo.translate(0, 0.5, 0);
    flankUnitGeo.computeBoundingSphere();
    const flankCoresMesh = new THREE.InstancedMesh(flankUnitGeo, this.cypressMaterial, flankCypresses.length);
    flankCoresMesh.name = 'FlankCypressCores';
    flankCoresMesh.castShadow = true;

    let fIdx = 0;
    let flankIdx = 0;
    for (let ci = 0; ci < allCypresses.length; ci++) {
      const cy = allCypresses[ci];
      const baseY = getStarryNightLandscapeHeight(cy.x, cy.z) - 0.25;

      if (cy.isFlank) {
        cPos.set(cy.x, baseY, cy.z);
        cQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ci * 1.1);
        cScale.set(cy.rBot, cy.h, cy.rBot);
        cDummy.compose(cPos, cQuat, cScale);
        flankCoresMesh.setMatrixAt(flankIdx++, cDummy);
      }

      for (let k = 0; k < cy.fronds; k++) {
        const hRatio = 0.04 + (k / cy.fronds) * 0.93;
        const j1 = Math.abs(Math.sin((ci * 97 + k) * 12.9898) * 43758.5453) % 1.0;
        const j2 = Math.abs(Math.cos((ci * 53 + k) * 78.233) * 19341.123) % 1.0;
        // True sinuous Van Gogh flame taper: lush lower/mid crown tapering cleanly to a sculpted flame tip
        const tipPinch = 1.0 - Math.pow(Math.max(0, (hRatio - 0.38) / 0.62), 1.25) * 0.80;
        const flameEnvelope = Math.pow(Math.sin(Math.min(1, hRatio * 1.03) * Math.PI * 0.94), 0.64) * tipPinch;
        const radiusAtH = cy.rBot * (0.14 + 0.82 * flameEnvelope) * (0.64 + 0.38 * j1);
        const ang = k * 2.3999632 + ci * 1.1;
        const flameCurveX = Math.pow(hRatio, 1.38) * 0.95 * Math.sin(hRatio * 5.1) * (cy.h / 27.5);
        const flameCurveZ = Math.pow(hRatio, 1.55) * 0.42 * Math.cos(hRatio * 4.8) * (cy.h / 27.5);
        const fx = cy.x + Math.cos(ang) * radiusAtH + flameCurveX;
        const fz = cy.z + Math.sin(ang) * radiusAtH + flameCurveZ;
        const fy = baseY + hRatio * cy.h * 0.96;

        cPos.set(fx, fy, fz);
        // Upward-curving flame bough cluster orientation (zero flat outward-jutting strip edges!)
        cEuler.set(0.10 + j1 * 0.14, -ang + Math.PI * 0.5, (j2 - 0.5) * 0.22, 'YXZ');
        cQuat.setFromEuler(cEuler);
        const s = (0.36 + 0.66 * flameEnvelope) * (0.82 + 0.32 * j2) * Math.min(1.25, Math.max(0.70, cy.h / 18.0));
        cScale.set(s * Math.max(0.32, tipPinch), s * (0.88 + 0.28 * (1 - hRatio * 0.35)), s * Math.max(0.32, tipPinch));
        cDummy.compose(cPos, cQuat, cScale);
        frondMesh.setMatrixAt(fIdx, cDummy);
        frondMesh.setColorAt(fIdx, frondPalette[(ci + k) % frondPalette.length]);
        fIdx++;
      }
    }
    frondMesh.count = fIdx;
    frondMesh.instanceMatrix.needsUpdate = true;
    if (frondMesh.instanceColor) frondMesh.instanceColor.needsUpdate = true;
    this.scene.add(frondMesh);

    if (flankIdx > 0) {
      flankCoresMesh.count = flankIdx;
      flankCoresMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(flankCoresMesh);
    }

    // Grounded dark slate-earth root collars around outer hill cypresses (zero pale rounded stone blobs at central cypresses!)
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x263442,
      roughness: 0.92,
      metalness: 0.02
    });
    const rockParts: THREE.BufferGeometry[] = [];
    const baseRockClusters: Array<[number, number, number]> = [
      [fgX - 1.1, fgZ + 0.9, 0.72],
      [-45.0 + 1.0, -16.0 - 0.8, 0.68]
    ];
    for (let i = 0; i < baseRockClusters.length; i++) {
      const [rx, rz, rs] = baseRockClusters[i];
      const ry = getStarryNightLandscapeHeight(rx, rz);
      const rg = new THREE.DodecahedronGeometry(0.65 * rs, 0);
      rg.scale(1.4, 0.42, 1.15);
      rg.rotateY(i * 1.3);
      rg.translate(rx, ry + 0.04 * rs, rz);
      rockParts.push(rg.index ? rg.toNonIndexed() : rg);
      if (rg.index) rg.dispose();
    }
    const mergedRocks = mergeGeometries(rockParts, false);
    rockParts.forEach((g) => g.dispose());
    if (mergedRocks) {
      const rockMesh = new THREE.Mesh(mergedRocks, rockMat);
      rockMesh.name = 'CypressBaseRocks';
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      this.scene.add(rockMesh);
    }
  }

  private buildDriftingCypressLeaves(config?: SpaceConfig): void {
    const leafCount = 140;
    // Tapered 2-triangle diamond cypress needle leaf geometry (strictly finite)
    const leafPos = new Float32Array([
      0.0, 0.14, 0.0,
      -0.05, 0.0, 0.015,
      0.0, -0.14, 0.0,
      0.05, 0.0, -0.015
    ]);
    const leafNorm = new Float32Array([
      0, 0, 1,
      0, 0, 1,
      0, 0, 1,
      0, 0, 1
    ]);
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
    leafGeo.setAttribute('normal', new THREE.BufferAttribute(leafNorm, 3));
    leafGeo.setIndex([0, 1, 2, 0, 2, 3]);
    leafGeo.computeBoundingSphere();

    const windDir = config?.wind?.direction ?? [0.8, 0.5];
    const wx = Number.isFinite(windDir[0]) ? windDir[0] : 0.8;
    const wz = Number.isFinite(windDir[2] ?? windDir[1]) ? (windDir[2] ?? windDir[1]) : 0.5;
    const wLen = Math.hypot(wx, wz) || 1.0;

    this.leafDriftMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0.0 },
          uWindSpeed: { value: config?.wind?.speed ?? 1.5 },
          uWindDirection: { value: new THREE.Vector2(wx / wLen, wz / wLen) }
        }
      ]),
      fog: true,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        uniform float uTime;
        uniform float uWindSpeed;
        uniform vec2 uWindDirection;
        varying vec3 vColor;

        void main() {
          vec3 baseOrigin = vec3(instanceMatrix[3].xyz);
          float seed = fract(sin(dot(baseOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);
          float life = fract(uTime * (0.065 + 0.03 * uWindSpeed) + seed);

          // Helical Van Gogh swirl trajectory rising off the cypress flame crown
          float angle = life * 6.28318 * 1.4 + seed * 6.283;
          float radius = 1.6 + life * 16.0;
          vec3 driftPos = baseOrigin;
          driftPos.x += uWindDirection.x * life * 28.0 + cos(angle) * radius * 0.45;
          driftPos.z += uWindDirection.y * life * 22.0 + sin(angle) * radius * 0.45;
          driftPos.y += sin(life * 3.14159) * 4.5 + life * 3.2;

          // Tumble rotation per leaf
          float rot = uTime * (2.2 + seed * 1.8) + seed * 12.0;
          float c = cos(rot);
          float s = sin(rot);
          vec3 local = position * (0.55 + seed * 0.42);
          vec3 spun = vec3(local.x * c - local.y * s, local.x * s + local.y * c, local.z + local.x * s * 0.4);

          vColor = mix(vec3(0.010, 0.036, 0.026), vec3(0.022, 0.056, 0.105), seed);

          vec4 worldPos = vec4(driftPos + spun, 1.0);
          vec4 mvPosition = viewMatrix * worldPos;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        varying vec3 vColor;
        void main() {
          gl_FragColor = vec4(vColor, 1.0);
          #include <fog_fragment>
        }
      `
    });

    const leafMesh = new THREE.InstancedMesh(leafGeo, this.leafDriftMaterial, leafCount);
    leafMesh.name = 'DriftingCypressLeaves';
    leafMesh.frustumCulled = false;

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const treeBaseY = getStarryNightHeight(-19.0, -14.5);

    for (let i = 0; i < leafCount; i++) {
      const f1 = Math.abs(Math.sin(i * 19.13 + 0.7) * 43758.5453) % 1.0;
      const f2 = Math.abs(Math.cos(i * 41.71 + 1.3) * 19341.123) % 1.0;
      const f3 = (i / leafCount);
      const ang = f1 * Math.PI * 2;
      const rad = 0.8 + f2 * 2.0;
      const x = -19.0 + Math.cos(ang) * rad;
      const z = -14.5 + Math.sin(ang) * rad;
      const y = treeBaseY + 3.0 + f3 * 18.0;
      pos.set(x, y, z);
      dummy.compose(pos, quat, scale);
      leafMesh.setMatrixAt(i, dummy);
    }
    leafMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(leafMesh);
  }

  private buildSwirlFireflies(): void {
    const ambientCount = 280;
    const focalAnchors: Array<[number, number, number, number]> = [
      [1.2, -24.5, 4.6, 16], // Central Village Fountain
      [-9.2, -21.2, 4.8, 16], // Café Terrace Plaza
      [-16.5, -10.5, 5.2, 12], // Monumental Cypress Foot
      [getStreamCenterX(4.0), 4.0, 4.4, 12], // Rhone Stream Footbridge
      [getTownRoadCenterX(8.0), 8.0, 4.5, 12], // Foreground Spawn Road Bend
      [9.0, -43.5, 5.0, 12] // Saint-Rémy Church Forecourt
    ];
    const focalTotal = focalAnchors.reduce((acc, a) => acc + a[3], 0);
    const count = ambientCount + focalTotal;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const seeds = new Float32Array(count);

    for (let i = 0; i < ambientCount; i++) {
      const r1 = Math.abs(Math.sin(i * 12.9898 + 1.1) * 43758.5453) % 1.0;
      const r2 = Math.abs(Math.sin(i * 78.233 + 2.3) * 19341.123) % 1.0;
      const r3 = Math.abs(Math.cos(i * 37.719 + 0.5) * 28411.713) % 1.0;

      const angle = r1 * Math.PI * 2;
      const radius = 5.0 + Math.sqrt(r2) * 52.0;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius - 10.0;
      const groundY = getStarryNightHeight(x, z);
      const y = groundY + 0.6 + r3 * 3.8;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      phases[i] = r1;
      seeds[i] = r2;
    }

    let fi = ambientCount;
    for (let a = 0; a < focalAnchors.length; a++) {
      const [ax, az, rad, n] = focalAnchors[a];
      for (let k = 0; k < n; k++) {
        const idx = fi;
        const r1 = Math.abs(Math.sin(idx * 17.31 + a * 3.7) * 43758.5453) % 1.0;
        const r2 = Math.abs(Math.cos(idx * 53.19 + k * 1.9) * 19341.123) % 1.0;
        const r3 = Math.abs(Math.sin(idx * 29.43 + a * 5.1) * 28411.713) % 1.0;
        const ang = r1 * Math.PI * 2;
        const dist = 0.6 + Math.sqrt(r2) * rad;
        const x = ax + Math.cos(ang) * dist;
        const z = az + Math.sin(ang) * dist;
        const y = getStarryNightHeight(x, z) + 0.75 + r3 * 2.6;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;
        phases[idx] = r1;
        seeds[idx] = r2;
        fi++;
      }
    }

    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    fireflyGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    fireflyGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    fireflyGeo.computeBoundingSphere();

    this.fireflyMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0.0 },
          uAudioEnergy: { value: 0.0 }
        }
      ]),
      fog: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        uniform float uTime;
        uniform float uAudioEnergy;
        attribute float aPhase;
        attribute float aSeed;
        varying float vPulse;
        varying float vSeed;

        void main() {
          vSeed = aSeed;
          float t = uTime * (0.45 + 0.35 * aSeed) + aPhase * 6.28318;

          // Curl-swirl elliptical hover path matching Van Gogh eddies
          vec3 p = position;
          p.x += sin(t * 0.85 + p.z * 0.08) * 1.45 + cos(t * 0.35) * 0.65;
          p.z += cos(t * 0.78 + p.x * 0.08) * 1.45 + sin(t * 0.32) * 0.65;
          p.y += sin(t * 1.35 + aPhase * 12.0) * 0.55;

          float audioBoost = 1.0 + clamp(uAudioEnergy, 0.0, 1.5) * 0.45;
          vPulse = (0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * (2.4 + aSeed * 2.2) + aPhase * 19.0))) * audioBoost;

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp((210.0 * (0.75 + 0.5 * vPulse)) / max(-mvPosition.z, 1.0), 4.0, 22.0);
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        varying float vPulse;
        varying float vSeed;

        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;

          float core = exp(-d * d * 26.0);
          float halo = smoothstep(0.5, 0.05, d) * 0.48;
          vec3 warmGold = vec3(1.15, 0.86, 0.24);
          vec3 chartreuse = vec3(0.74, 1.05, 0.32);
          vec3 col = mix(warmGold, chartreuse, vSeed * 0.45);
          gl_FragColor = vec4(col * (core + halo) * vPulse, (core + halo * 0.7) * vPulse);
          #include <fog_fragment>
        }
      `
    });

    const fireflyPoints = new THREE.Points(fireflyGeo, this.fireflyMaterial);
    fireflyPoints.name = 'SwirlFireflies';
    fireflyPoints.frustumCulled = false;
    this.scene.add(fireflyPoints);
  }

  private buildAlpillesRidges(): void {
    this.ridgeMaterials = [];
    const moonDir = new THREE.Vector3(115, 125, -165);

    // 3 true 3D subdivided craggy Provençal Alpilles limestone mountain rings outside r=114m
    const ridgeConfigs = [
      { rInner: 117, rCrest: 148, rOuter: 184, basePeak: 27.5, amp: 17.5, seed: 0.9 },
      { rInner: 160, rCrest: 200, rOuter: 240, basePeak: 39.5, amp: 22.0, seed: 2.3 },
      { rInner: 210, rCrest: 252, rOuter: 294, basePeak: 52.0, amp: 26.0, seed: 4.1 }
    ];

    ridgeConfigs.forEach((cfg, idx) => {
      const angSegs = 384;
      const rows = 21; // dense serrated limestone crags, rocky buttresses & forested foothill spurs
      const cols = angSegs + 1;
      const positions = new Float32Array(cols * rows * 3);
      const uvs = new Float32Array(cols * rows * 2);
      const indices: number[] = [];

      for (let i = 0; i < cols; i++) {
        const theta = ((i % angSegs) / angSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        // theta=0 corresponds to North (-Z)
        const northMask = 0.36 + 0.64 * (0.5 + 0.5 * cosT);
        // Multi-octave ridged multifractal skyline for jagged Provençal Alpilles limestone peaks (Les Baux / Mont Gaussier)
        const h1 = Math.sin(theta * 2.0 + cfg.seed) * 0.34;
        const h2 = Math.cos(theta * 3.0 - cfg.seed * 0.7) * 0.28;
        const ridge1 = Math.pow(1.0 - Math.abs(Math.sin(theta * 5.0 + cfg.seed * 1.4)), 1.7) * 0.44;
        const ridge2 = Math.pow(1.0 - Math.abs(Math.cos(theta * 11.0 - idx * 1.2 + cfg.seed)), 1.9) * 0.30;
        const ridge3 = (1.0 - Math.abs(Math.sin(theta * 19.0 + idx * 2.1))) * 0.18;
        const cragDetail =
          Math.sin(theta * 31.0 + idx * 2.7) * 0.10 +
          Math.cos(theta * 47.0 - cfg.seed) * 0.07 +
          Math.sin(theta * 71.0 + idx * 1.3) * 0.04;
        const peakY =
          (cfg.basePeak + (h1 + h2 + ridge1 + ridge2 + ridge3 + cragDetail) * cfg.amp) * northMask +
          (1.0 - northMask) * (13.0 + idx * 5.0);

        const spur =
          Math.sin(theta * 8.0 + cfg.seed * 2.1) * 7.2 +
          Math.cos(theta * 17.0 - idx) * 4.4 +
          Math.sin(theta * 29.0 + cfg.seed) * 2.2;
        const benchStep = (j: number) =>
          Math.sin(theta * 14.0 + j * 1.9) * 1.85 +
          (1.0 - Math.abs(Math.cos(theta * 24.0 - j))) * 1.35 +
          Math.sin(theta * 38.0 + j * 0.8) * 0.65;
        const profile: Array<[number, number, number]> = [
          [cfg.rInner, -8.0, 0.0],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.08) + spur * 0.32, peakY * 0.07 + benchStep(1) * 0.35, 0.07],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.16) + spur * 0.48, peakY * 0.14 + benchStep(2) * 0.50, 0.14],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.24) + spur * 0.65, peakY * 0.22 + benchStep(3) * 0.65, 0.22],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.33) + spur * 0.78, peakY * 0.32 + benchStep(4) * 0.85, 0.32],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.42) + spur * 0.72, peakY * 0.42 + benchStep(5) * 0.95, 0.42],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.52) + spur * 0.62, peakY * 0.54 + benchStep(6) * 1.00, 0.54],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.64) + spur * 0.50, peakY * 0.66 + benchStep(7) * 0.85, 0.66],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.76) + spur * 0.38, peakY * 0.78 + benchStep(8) * 0.65, 0.78],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.88) + spur * 0.26, peakY * 0.90 + benchStep(9) * 0.45, 0.90],
          [cfg.rCrest + spur * 0.18, peakY, 1.0],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.12) + spur * 0.24, peakY * 0.88 + benchStep(11) * 0.45, 0.88],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.24) + spur * 0.34, peakY * 0.74 + benchStep(12) * 0.65, 0.74],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.36) + spur * 0.42, peakY * 0.60 + benchStep(13) * 0.75, 0.60],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.48) + spur * 0.46, peakY * 0.46 + benchStep(14) * 0.70, 0.46],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.60) + spur * 0.40, peakY * 0.32 + benchStep(15) * 0.55, 0.32],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.72) + spur * 0.32, peakY * 0.20 + benchStep(16) * 0.40, 0.20],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.82), peakY * 0.12, 0.12],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.90), peakY * 0.06, 0.06],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.96), peakY * 0.02, 0.02],
          [cfg.rOuter, -12.0, 0.0]
        ];

        for (let j = 0; j < rows; j++) {
          const [rad, yVal, vNorm] = profile[j];
          const vIdx = i * rows + j;
          positions[vIdx * 3] = sinT * rad;
          positions[vIdx * 3 + 1] = yVal;
          positions[vIdx * 3 + 2] = -cosT * rad;
          uvs[vIdx * 2] = i / angSegs;
          uvs[vIdx * 2 + 1] = vNorm;
        }
      }

      for (let i = 0; i < angSegs; i++) {
        for (let j = 0; j < rows - 1; j++) {
          const a = i * rows + j;
          const b = (i + 1) * rows + j;
          const c = i * rows + (j + 1);
          const d = (i + 1) * rows + (j + 1);
          indices.push(a, b, c, b, d, c);
        }
      }

      const ridgeGeo = new THREE.BufferGeometry();
      ridgeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      ridgeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      ridgeGeo.setIndex(indices);
      ridgeGeo.computeVertexNormals();
      ridgeGeo.computeBoundingSphere();

      const ridgeMat = createAlpillesRidgeMaterial(moonDir, idx);
      this.ridgeMaterials.push(ridgeMat);

      const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
      ridgeMesh.name = `AlpillesRidge_${idx + 1}`;
      ridgeMesh.receiveShadow = true;
      this.scene.add(ridgeMesh);
    });

    // Distant Provençal Foothill Cypress & Pine Silhouette Groves dotting the lower Alpilles slopes
    if (this.cypressMaterial) {
      const groveGeo = new THREE.CylinderGeometry(0.05, 0.95, 1.0, 7, 4, true);
      groveGeo.translate(0, 0.5, 0);
      groveGeo.computeBoundingSphere();
      const groveCount = 68;
      const groveMesh = new THREE.InstancedMesh(groveGeo, this.cypressMaterial, groveCount);
      groveMesh.name = 'AlpillesFoothillCypressGroves';
      const gDummy = new THREE.Matrix4();
      const gPos = new THREE.Vector3();
      const gQuat = new THREE.Quaternion();
      const gScale = new THREE.Vector3();
      const upVec = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < groveCount; i++) {
        const j1 = Math.abs(Math.sin(i * 23.17 + 0.5) * 43758.5453) % 1.0;
        const j2 = Math.abs(Math.cos(i * 41.89 + 1.1) * 19341.123) % 1.0;
        const az = (i / groveCount) * Math.PI * 2 + (j1 - 0.5) * 0.14;
        const r = 104.0 + j2 * 26.0;
        const gx = Math.sin(az) * r;
        let gz = -Math.cos(az) * r;
        const viaductZ = -66.5 - 3.5 * Math.cos(gx * 0.025);
        if (Math.abs(gz - viaductZ) < 6.5) {
          gz -= 7.5;
        }
        const gy = getStarryNightLandscapeHeight(gx, gz) - 0.4;
        const h = 8.5 + j1 * 7.5;
        const w = 1.1 + j2 * 1.25;
        gPos.set(gx, gy, gz);
        gQuat.setFromAxisAngle(upVec, j1 * Math.PI * 2);
        gScale.set(w, h, w);
        gDummy.compose(gPos, gQuat, gScale);
        groveMesh.setMatrixAt(i, gDummy);
      }
      groveMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(groveMesh);
    }
  }

  private buildValleyMist(): void {
    this.valleyMistMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float mHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 31.4);
          return fract(p.x * p.y);
        }

        float mNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mHash(i), mHash(i + vec2(1.0, 0.0)), u.x),
            mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec2 uvFlow = vec2(vUv.x * 6.0 - uTime * 0.025, vUv.y * 2.5);
          float n1 = mNoise(uvFlow);
          float n2 = mNoise(uvFlow * 2.3 + vec2(uTime * 0.015, 2.7));
          float wisps = smoothstep(0.28, 0.86, n1 * 0.65 + n2 * 0.35);

          float edgeX = smoothstep(0.0, 0.34, vUv.x) * (1.0 - smoothstep(0.66, 1.0, vUv.x));
          float edgeY = smoothstep(0.0, 0.42, vUv.y) * (1.0 - smoothstep(0.40, 0.92, vUv.y));
          float alpha = wisps * edgeX * edgeY * 0.075;
          if (alpha < 0.004) discard;

          vec3 mistCol = mix(vec3(0.012, 0.032, 0.110), vec3(0.026, 0.064, 0.195), n2 * 0.65 + vUv.y * 0.35);
          gl_FragColor = vec4(mistCol, alpha);
        }
      `
    });

    const mistGroup = new THREE.Group();
    mistGroup.name = 'ValleyMistBand';

    const mistBands: Array<{ z: number; y: number; w: number; h: number; curveDepth: number }> = [
      { z: -68, y: 1.8, w: 185, h: 11, curveDepth: 22 },
      { z: -85, y: 3.2, w: 220, h: 13, curveDepth: 28 }
    ];

    mistBands.forEach((cfg, idx) => {
      const geo = new THREE.PlaneGeometry(cfg.w, cfg.h, 36, 4);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const nx = x / (cfg.w * 0.5);
        pos.setZ(i, nx * nx * cfg.curveDepth);
      }
      geo.computeBoundingSphere();

      const mesh = new THREE.Mesh(geo, this.valleyMistMaterial!);
      mesh.name = `ValleyMistRibbon_${idx + 1}`;
      mesh.position.set(0, cfg.y, cfg.z);
      mesh.renderOrder = 2;
      mistGroup.add(mesh);
    });

    // Horizontal contoured valley-floor mist blanket so high-elevation (+17m..+40m) views see lush volumetric mist
    const blanketGeo = new THREE.PlaneGeometry(210, 62, 40, 14);
    blanketGeo.rotateX(-Math.PI / 2);
    const bPos = blanketGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const wx = bPos.getX(i);
      const wz = bPos.getZ(i) - 82.0;
      const wy = getStarryNightLandscapeHeight(wx, wz) + 2.4 + Math.sin(wx * 0.06) * 0.55;
      bPos.setXYZ(i, wx, wy, wz);
    }
    blanketGeo.computeVertexNormals();
    blanketGeo.computeBoundingSphere();
    const blanketMesh = new THREE.Mesh(blanketGeo, this.valleyMistMaterial!);
    blanketMesh.name = 'ValleyMistFloorBlanket';
    blanketMesh.renderOrder = 2;
    mistGroup.add(blanketMesh);

    this.scene.add(mistGroup);
  }

  private buildShootingStar(): void {
    const streakGeo = new THREE.PlaneGeometry(14, 0.55);
    this.shootingStarMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0.0 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float head = smoothstep(0.0, 0.92, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          float crossDist = abs(vUv.y - 0.5) * 2.0;
          float core = exp(-crossDist * crossDist * 9.0);
          float alpha = head * core * uOpacity;
          if (alpha < 0.004) discard;
          vec3 col = mix(vec3(0.35, 0.78, 1.0), vec3(1.25, 1.10, 0.65), smoothstep(0.5, 0.95, vUv.x));
          gl_FragColor = vec4(col * alpha * 1.4, alpha);
        }
      `
    });

    this.shootingStarMesh = new THREE.Mesh(streakGeo, this.shootingStarMaterial);
    this.shootingStarMesh.name = 'ShootingStar';
    this.shootingStarMesh.visible = false;
    this.shootingStarMesh.position.set(-20, 105, -165);
    this.scene.add(this.shootingStarMesh);
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastDeltaTime = deltaTime;
    this.lastElapsedTime = elapsedTime;

    // 1. Advance Sky Swirl Shader & Impasto Ground Shader
    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.groundMaterial) {
      this.groundMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.nightGrassMaterial) {
      this.nightGrassMaterial.uniforms.uTime.value = elapsedTime;
    }

    // 2. Advance Crescent Moon Aureole
    if (this.moonMaterial) {
      this.moonMaterial.uniforms.uTime.value = elapsedTime;
    }

    // 3. Advance Cypress Flame Wind Sway & Drifting Cypress Leaves
    if (this.cypressMaterial) {
      this.cypressMaterial.uniforms.uTime.value = elapsedTime;
    }
    this.cypressWindTime.value = elapsedTime;
    if (this.leafDriftMaterial) {
      this.leafDriftMaterial.uniforms.uTime.value = elapsedTime;
    }

    // 4. Advance Alpilles Ridges, Valley Mist, Swirl Fireflies & Rare Shooting Star
    for (const rMat of this.ridgeMaterials) {
      rMat.uniforms.uTime.value = elapsedTime;
    }
    if (this.valleyMistMaterial) {
      this.valleyMistMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.fireflyMaterial) {
      this.fireflyMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.shootingStarMesh && this.shootingStarMaterial) {
      const cycle = elapsedTime % 28.0;
      if (cycle >= 4.0 && cycle < 5.5) {
        const p = (cycle - 4.0) / 1.5;
        this.shootingStarMesh.visible = true;
        this.shootingStarMesh.position.set(
          THREE.MathUtils.lerp(-58, 42, p),
          THREE.MathUtils.lerp(116, 74, p),
          -164
        );
        this.shootingStarMesh.lookAt(0, 0, 0);
        this.shootingStarMesh.rotateZ(-0.42);
        this.shootingStarMaterial.uniforms.uOpacity.value = Math.sin(p * Math.PI);
      } else {
        this.shootingStarMesh.visible = false;
        this.shootingStarMaterial.uniforms.uOpacity.value = 0.0;
      }
    }

    // 5. Advance Star Halos Pulsation
    for (const mat of this.starMaterials) {
      mat.uniforms.uTime.value = elapsedTime;
    }

    // 6. Advance Detailed Saint-Rémy Village, Church, Stream, Train, Carriage & Chimney Smoke
    if (this.townHandle) {
      const weatherWindBoost = this.atmosphereState.weather === 'rain' ? 1.55 : 1.0;
      const windSpeed = (this.currentConfig?.wind?.speed ?? 1.5) * weatherWindBoost;
      const wd = this.currentConfig?.wind?.direction ?? [0.85, 0.1, 0.45];
      this.townHandle.update(deltaTime, elapsedTime, windSpeed, [wd[0], wd[2] ?? wd[1] ?? 0.45]);
    }

    // 7. Keep Weather Volume centered on active camera so rain/mist/fireflies cover 100% of the map at any elevation
    if (this.weatherParticles) {
      if (this.boundCamera) {
        const cx = this.boundCamera.position.x;
        const cz = this.boundCamera.position.z;
        const groundY = getStarryNightHeight(cx, cz);
        const cy = Math.max(this.boundCamera.position.y, groundY + 4.5);
        this.weatherFocusCenter.set(cx, cy, cz);
      }
      this.weatherParticles.update(deltaTime, elapsedTime, this.weatherFocusCenter);
    }

    this.worldRuntime.update(this.boundCamera, elapsedTime);
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (this.pipeline) {
      this.pipeline.renderFrame(renderer, camera, this.lastDeltaTime, this.lastElapsedTime);
    } else {
      renderer.render(this.scene, camera);
    }
  }

  public setAudioEnergy(bass: number, mid: number, treble: number): void {
    if (!this.isInitialized) return;
    const safeBass = Number.isFinite(bass) ? Math.max(0, Math.min(2, bass)) : 0;
    const safeMid = Number.isFinite(mid) ? Math.max(0, Math.min(2, mid)) : 0;
    const safeTreble = Number.isFinite(treble) ? Math.max(0, Math.min(2, treble)) : 0;

    if (this.skyMaterial?.uniforms?.uBassEnergy) {
      this.skyMaterial.uniforms.uBassEnergy.value = safeBass;
    }
    if (this.moonMaterial?.uniforms?.uBassEnergy) {
      this.moonMaterial.uniforms.uBassEnergy.value = safeBass;
    }
    for (const mat of this.starMaterials) {
      if (mat.uniforms?.uPulseIntensity) {
        mat.uniforms.uPulseIntensity.value = (1.0 + safeBass * 0.35 + safeTreble * 0.18) * this.starBasePulseMul;
      }
      if (mat.uniforms?.uTrebleEnergy) {
        mat.uniforms.uTrebleEnergy.value = safeTreble;
      }
    }
    this.lastAudioMidTreble = safeMid * 0.5 + safeTreble * 0.5;
    if (this.fireflyMaterial?.uniforms?.uAudioEnergy) {
      this.fireflyMaterial.uniforms.uAudioEnergy.value = Math.min(
        2.0,
        this.lastAudioMidTreble + this.weatherFireflyBoost
      );
    }
    if (this.townHandle?.setAudioEnergy) {
      this.townHandle.setAudioEnergy(safeBass, safeMid, safeTreble);
    }
  }

  /**
   * Synchronized atmosphere & weather hook for SpaceEngine (`{ timeOfDay, weather }`).
   * Keeps custom shaders (sky dome, moon, stars, cypress, grass, ground fog), lights,
   * and camera-tracking 3D weather particles (rain, mist, fireflies) completely cohesive.
   */
  public setAtmosphereState(state: Partial<{ timeOfDay: number; weather: WeatherMode }>): void {
    if (!this.isInitialized || !state || typeof state !== 'object') return;

    const nextHour =
      typeof state.timeOfDay === 'number' && Number.isFinite(state.timeOfDay)
        ? ((state.timeOfDay % 24) + 24) % 24
        : this.atmosphereState.timeOfDay;

    const nextWeather: WeatherMode =
      state.weather === 'clear' ||
      state.weather === 'mist' ||
      state.weather === 'rain' ||
      state.weather === 'fireflies'
        ? state.weather
        : this.atmosphereState.weather;

    this.atmosphereState = { timeOfDay: nextHour, weather: nextWeather };

    // Start from authentic Van Gogh nocturnal baseline
    const skyTop = this.baseSkyTop.clone();
    const skyBottom = this.baseSkyBottom.clone();
    const skyHorizon = this.baseSkyHorizon.clone();
    const fogColor = this.baseFogColor.clone();
    let fogDensity = this.baseFogDensity;
    let swirlSpeed = this.baseSwirlSpeed;
    let moonGlow = this.baseMoonGlow;
    let starMul = 1.0;

    const dirColor = this.baseDirColor.clone();
    let dirIntensity = this.baseDirIntensity;
    const moonDirColor = this.baseMoonDirColor.clone();
    let moonDirIntensity = this.baseMoonDirIntensity;
    const ambientColor = this.baseAmbientColor.clone();
    let ambientIntensity = this.baseAmbientIntensity;
    const hemiSky = this.baseHemiSkyColor.clone();
    const hemiGround = this.baseHemiGroundColor.clone();
    let hemiIntensity = this.baseHemiIntensity;
    let rimIntensity = this.baseRimDirIntensity;
    let godRayStrength: number | null = null;
    let exposureBias = 1.0;

    if (nextHour >= 4.5 && nextHour < 8.5) {
      // Painterly Provence Dawn (Indigo zenith -> golden-rose horizon)
      skyTop.set('#14255c');
      skyBottom.set('#3d5a94');
      skyHorizon.set('#8c6b58');
      fogColor.set('#222a4a');
      dirColor.set('#ffd199');
      dirIntensity = this.baseDirIntensity * 1.15;
      moonDirColor.set('#ffb880');
      moonDirIntensity = this.baseMoonDirIntensity * 0.95;
      ambientColor.set('#3f4d7a');
      ambientIntensity = this.baseAmbientIntensity * 1.12;
      hemiSky.set('#6d86bd');
      hemiIntensity = this.baseHemiIntensity * 1.08;
      moonGlow = this.baseMoonGlow * 0.72;
      starMul = 0.65;
      godRayStrength = 0.16;
    } else if (nextHour >= 8.5 && nextHour < 15.5) {
      // Sunlit Van Gogh Provence Daytime (vivid cobalt-cerulean sky)
      skyTop.set('#18489c');
      skyBottom.set('#3c78c8');
      skyHorizon.set('#6aa0a8');
      fogColor.set('#355684');
      fogDensity = this.baseFogDensity * 0.78;
      dirColor.set('#fff3d1');
      dirIntensity = this.baseDirIntensity * 1.42;
      moonDirColor.set('#b7d5ff');
      moonDirIntensity = this.baseMoonDirIntensity * 1.12;
      ambientColor.set('#5c7bb0');
      ambientIntensity = this.baseAmbientIntensity * 1.32;
      hemiSky.set('#7fa8e0');
      hemiGround.set('#2c3c54');
      hemiIntensity = this.baseHemiIntensity * 1.2;
      moonGlow = this.baseMoonGlow * 0.45;
      starMul = 0.35;
    } else if (nextHour >= 15.5 && nextHour < 19.5) {
      // Golden-Violet Saint-Rémy Twilight
      skyTop.set('#111b4f');
      skyBottom.set('#443875');
      skyHorizon.set('#965c44');
      fogColor.set('#262040');
      dirColor.set('#ff9b63');
      dirIntensity = this.baseDirIntensity * 1.08;
      moonDirColor.set('#f5a673');
      moonDirIntensity = this.baseMoonDirIntensity * 0.92;
      ambientColor.set('#44396b');
      ambientIntensity = this.baseAmbientIntensity * 1.05;
      hemiSky.set('#78639e');
      moonGlow = this.baseMoonGlow * 0.88;
      starMul = 0.82;
      godRayStrength = 0.18;
    }

    // Apply Weather modulation cleanly on top of chosen time-of-day
    let windMul = 1.0;
    let swayMul = 1.0;
    this.weatherFireflyBoost = 0.0;

    if (nextWeather === 'mist') {
      fogDensity *= 1.85;
      fogColor.lerp(new THREE.Color('#2c4368'), 0.48);
      skyHorizon.lerp(new THREE.Color('#3e5a78'), 0.42);
      moonGlow *= 0.88;
      windMul = 0.72;
      swayMul = 0.80;
    } else if (nextWeather === 'rain') {
      fogDensity *= 1.55;
      fogColor.lerp(new THREE.Color('#13223b'), 0.58);
      skyTop.lerp(new THREE.Color('#060c1f'), 0.45);
      skyBottom.lerp(new THREE.Color('#142540'), 0.50);
      skyHorizon.lerp(new THREE.Color('#1c3048'), 0.50);
      dirIntensity *= 0.74;
      moonDirIntensity *= 0.78;
      ambientIntensity *= 0.88;
      rimIntensity *= 0.75;
      moonGlow *= 0.65;
      starMul *= 0.62;
      swirlSpeed *= 1.38;
      windMul = 1.65;
      swayMul = 1.55;
      godRayStrength = 0.04;
      exposureBias = 0.98;
    } else if (nextWeather === 'fireflies') {
      fogDensity *= 1.12;
      fogColor.lerp(new THREE.Color('#091329'), 0.35);
      starMul *= 1.18;
      moonGlow *= 1.06;
      windMul = 0.75;
      swayMul = 0.82;
      this.weatherFireflyBoost = 1.25;
      exposureBias = 1.03;
    }

    this.starBasePulseMul = starMul;
    this.weatherParticles?.setMode(nextWeather);

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogColor);
      this.scene.fog.density = fogDensity;
    }
    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uTopColor.value.copy(skyTop);
      this.skyMaterial.uniforms.uBottomColor.value.copy(skyBottom);
      this.skyMaterial.uniforms.uHorizonColor.value.copy(skyHorizon);
      this.skyMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    }
    if (this.moonMaterial?.uniforms?.uGlowIntensity) {
      this.moonMaterial.uniforms.uGlowIntensity.value = moonGlow;
    }
    for (const mat of this.starMaterials) {
      if (mat.uniforms?.uPulseIntensity) {
        mat.uniforms.uPulseIntensity.value = starMul;
      }
    }
    if (this.fireflyMaterial?.uniforms?.uAudioEnergy) {
      this.fireflyMaterial.uniforms.uAudioEnergy.value = Math.min(
        2.0,
        this.lastAudioMidTreble + this.weatherFireflyBoost
      );
    }

    if (this.directionalLight) {
      this.directionalLight.color.copy(dirColor);
      this.directionalLight.intensity = dirIntensity;
    }
    if (this.moonDirectionalLight) {
      this.moonDirectionalLight.color.copy(moonDirColor);
      this.moonDirectionalLight.intensity = moonDirIntensity;
    }
    if (this.ambientLight) {
      this.ambientLight.color.copy(ambientColor);
      this.ambientLight.intensity = ambientIntensity;
    }
    if (this.hemiLight) {
      this.hemiLight.color.copy(hemiSky);
      this.hemiLight.groundColor.copy(hemiGround);
      this.hemiLight.intensity = hemiIntensity;
    }
    if (this.rimDirectionalLight) {
      this.rimDirectionalLight.color.copy(this.baseRimDirColor);
      this.rimDirectionalLight.intensity = rimIntensity;
    }

    const baseWindSpeed = this.currentConfig?.wind?.speed ?? 1.5;
    const baseSway = this.currentConfig?.wind?.swayIntensity ?? 0.4;
    if (this.cypressMaterial?.uniforms?.uWindStrength) {
      this.cypressMaterial.uniforms.uWindStrength.value = baseSway * swayMul;
    }
    this.cypressWindStrength.value = baseSway * swayMul;
    if (this.nightGrassMaterial?.uniforms) {
      if (this.nightGrassMaterial.uniforms.uWindStrength) {
        this.nightGrassMaterial.uniforms.uWindStrength.value = baseSway * 0.9 * swayMul;
      }
      if (this.nightGrassMaterial.uniforms.uWindSpeed) {
        this.nightGrassMaterial.uniforms.uWindSpeed.value = baseWindSpeed * windMul;
      }
    }
    if (this.leafDriftMaterial?.uniforms?.uWindSpeed) {
      this.leafDriftMaterial.uniforms.uWindSpeed.value = baseWindSpeed * windMul;
    }

    this.pipeline?.setAtmosphereOverrides({ godRayStrength, exposureBias });
  }

  public updateConfig(newConfig: Partial<SpaceConfig>, isInitialHydration = false): void {
    if (!this.isInitialized || !newConfig || typeof newConfig !== 'object') return;
    if (isInitialHydration && this.hasUserMutation) return;
    if (!isInitialHydration) {
      this.hasUserMutation = true;
    }

    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (newConfig.fog.color && typeof newConfig.fog.color === 'string') {
        this.scene.fog.color.set(newConfig.fog.color);
        if (this.currentConfig?.fog) this.currentConfig.fog.color = newConfig.fog.color;
      }
      if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density) && newConfig.fog.density >= 0) {
        this.scene.fog.density = newConfig.fog.density;
        if (this.currentConfig?.fog) this.currentConfig.fog.density = newConfig.fog.density;
      }
    }

    if (newConfig.sky && this.skyMaterial) {
      if (typeof newConfig.sky.swirlSpeed === 'number' && Number.isFinite(newConfig.sky.swirlSpeed) && newConfig.sky.swirlSpeed >= 0) {
        this.skyMaterial.uniforms.uSwirlSpeed.value = newConfig.sky.swirlSpeed;
        if (this.currentConfig?.sky) this.currentConfig.sky.swirlSpeed = newConfig.sky.swirlSpeed;
      }
      if (typeof newConfig.sky.starDensity === 'number' && Number.isFinite(newConfig.sky.starDensity) && newConfig.sky.starDensity >= 0) {
        if (this.currentConfig?.sky) this.currentConfig.sky.starDensity = newConfig.sky.starDensity;
      }
      if (newConfig.sky.topColor && typeof newConfig.sky.topColor === 'string') {
        this.skyMaterial.uniforms.uTopColor.value.set(newConfig.sky.topColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.topColor = newConfig.sky.topColor;
      }
      if (newConfig.sky.bottomColor && typeof newConfig.sky.bottomColor === 'string') {
        this.skyMaterial.uniforms.uBottomColor.value.set(newConfig.sky.bottomColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.bottomColor = newConfig.sky.bottomColor;
      }
      if (newConfig.sky.horizonColor && typeof newConfig.sky.horizonColor === 'string') {
        this.skyMaterial.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.horizonColor = newConfig.sky.horizonColor;
      }
    }

    if (newConfig.sky && this.moonMaterial && typeof newConfig.sky.moonGlow === 'number' && Number.isFinite(newConfig.sky.moonGlow)) {
      this.moonMaterial.uniforms.uGlowIntensity.value = newConfig.sky.moonGlow;
      if (this.currentConfig?.sky) this.currentConfig.sky.moonGlow = newConfig.sky.moonGlow;
    }

    if (newConfig.wind) {
      if (this.cypressMaterial) {
        if (typeof newConfig.wind.swayIntensity === 'number' && Number.isFinite(newConfig.wind.swayIntensity)) {
          this.cypressMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
          this.cypressWindStrength.value = newConfig.wind.swayIntensity;
          if (this.currentConfig?.wind) this.currentConfig.wind.swayIntensity = newConfig.wind.swayIntensity;
        }
        if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
          if (this.currentConfig?.wind) this.currentConfig.wind.speed = newConfig.wind.speed;
        }
        if (typeof newConfig.wind.gustiness === 'number' && Number.isFinite(newConfig.wind.gustiness)) {
          if (this.currentConfig?.wind) this.currentConfig.wind.gustiness = newConfig.wind.gustiness;
        }
        if (newConfig.wind.direction && Array.isArray(newConfig.wind.direction)) {
          this.cypressMaterial.uniforms.uWindDirection.value.set(
            newConfig.wind.direction[0],
            newConfig.wind.direction[1]
          );
          if (this.currentConfig?.wind) this.currentConfig.wind.direction = newConfig.wind.direction as [number, number, number];
        }
      }
      if (this.nightGrassMaterial) {
        if (typeof newConfig.wind.swayIntensity === 'number' && Number.isFinite(newConfig.wind.swayIntensity)) {
          this.nightGrassMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity * 0.9;
        }
        if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
          this.nightGrassMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        }
      }
      if (this.leafDriftMaterial) {
        if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
          this.leafDriftMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        }
        if (newConfig.wind.direction && Array.isArray(newConfig.wind.direction)) {
          const wx = newConfig.wind.direction[0] ?? 0.8;
          const wz = newConfig.wind.direction[2] ?? newConfig.wind.direction[1] ?? 0.5;
          const wLen = Math.hypot(wx, wz) || 1.0;
          this.leafDriftMaterial.uniforms.uWindDirection.value.set(wx / wLen, wz / wLen);
        }
      }
    }

    if (newConfig.audio && this.currentConfig?.audio) {
      if (typeof newConfig.audio.defaultVolume === 'number' && Number.isFinite(newConfig.audio.defaultVolume)) {
        this.currentConfig.audio.defaultVolume = newConfig.audio.defaultVolume;
      }
      if (newConfig.audio.trackId) {
        this.currentConfig.audio.trackId = newConfig.audio.trackId;
      }
    }

    if (newConfig.lighting) {
      if (newConfig.lighting.ambient && this.ambientLight) {
        if (newConfig.lighting.ambient.color) this.ambientLight.color.set(newConfig.lighting.ambient.color);
        if (typeof newConfig.lighting.ambient.intensity === 'number' && Number.isFinite(newConfig.lighting.ambient.intensity)) {
          this.ambientLight.intensity = newConfig.lighting.ambient.intensity;
        }
      }
      if (newConfig.lighting.directional && this.directionalLight) {
        if (newConfig.lighting.directional.color) this.directionalLight.color.set(newConfig.lighting.directional.color);
        if (typeof newConfig.lighting.directional.intensity === 'number' && Number.isFinite(newConfig.lighting.directional.intensity)) {
          this.directionalLight.intensity = newConfig.lighting.directional.intensity;
        }
      }
    }

    if (this.currentConfig && this.onConfigUpdate) {
      this.onConfigUpdate(this.currentConfig);
    }

    if (
      !isInitialHydration &&
      this.currentConfig &&
      typeof window !== 'undefined' &&
      (window as any).__currentUserRole === 'creator' &&
      typeof fetch === 'function'
    ) {
      fetch(`/api/spaces/${this.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ config: this.currentConfig })
      }).catch(() => { });
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getStarryNightHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? 0;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 12;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 1.7;

    const lookAtX = this.currentConfig?.camera?.lookAt?.[0] ?? 0;
    const lookAtY = this.currentConfig?.camera?.lookAt?.[1] ?? 12.5;
    const lookAtZ = this.currentConfig?.camera?.lookAt?.[2] ?? -26;

    return {
      position: new THREE.Vector3(x, groundY + heightOffset, z),
      lookAt: new THREE.Vector3(lookAtX, lookAtY, lookAtZ)
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = this.currentConfig?.camera?.wanderRadius ?? 70;
    return {
      radius,
      center: new THREE.Vector3(0, 0, 0),
      minX: -radius,
      maxX: radius,
      minZ: -radius,
      maxZ: radius
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    return [
      {
        name: 'Village Overlook',
        position: new THREE.Vector3(10.0, this.getGroundHeight(10.0, -15.0) + 2.5, -15.0),
        lookAt: new THREE.Vector3(2.0, this.getGroundHeight(2.0, -45.0) + 4.5, -45.0),
        dwellTime: 8.0
      },
      {
        name: 'Cypress Foot',
        position: new THREE.Vector3(-15.0, this.getGroundHeight(-15.0, -10.5) + 2.0, -10.5),
        lookAt: new THREE.Vector3(-19.0, this.getGroundHeight(-19.0, -14.5) + 8.0, -14.5),
        dwellTime: 10.0
      },
      {
        name: 'Moon Gazer',
        position: new THREE.Vector3(4.0, this.getGroundHeight(4.0, 5.0) + 3.0, 5.0),
        lookAt: new THREE.Vector3(45.0, 48.0, -90.0),
        dwellTime: 12.0
      },
      {
        name: 'Starry Ridge',
        position: new THREE.Vector3(0.0, this.getGroundHeight(0.0, 15.0) + 2.0, 15.0),
        lookAt: new THREE.Vector3(0.0, 10.0, -50.0),
        dwellTime: 8.0
      },
      {
        name: 'Moulin Hilltop',
        position: new THREE.Vector3(24.0, this.getGroundHeight(24.0, -4.0) + 2.8, -4.0),
        lookAt: new THREE.Vector3(32.5, this.getGroundHeight(32.5, -10.5) + 5.5, -10.5),
        dwellTime: 8.0
      }
    ];
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public dispose(): void {
    if (!this.isInitialized) return;

    this.pipeline?.dispose();
    this.pipeline = null;

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    this.scene.environment = null;

    if (this.moonDirectionalLight?.shadow?.map) {
      this.moonDirectionalLight.shadow.map.dispose();
    }

    if (this.townHandle) {
      this.townHandle.pbrSets.forEach((set) => disposePbrTextureSet(set));
      this.townHandle.extraTextures.forEach((tex) => tex.dispose());
      this.townHandle.extraMaterials.forEach((mat) => mat.dispose());
      this.townHandle = null;
    }

    if (this.sharedCobblePbr) {
      disposePbrTextureSet(this.sharedCobblePbr);
      this.sharedCobblePbr = null;
    }

    if (this.cypressDepthMaterial) {
      this.cypressDepthMaterial.dispose();
      this.cypressDepthMaterial = null;
    }
    if (this.cypressLeafTex) {
      this.cypressLeafTex.dispose();
      this.cypressLeafTex = null;
    }

    this.weatherParticles?.dispose();
    this.weatherParticles = null;

    this.worldRuntime.dispose();

    ThreeResourceDisposer.disposeHierarchy(this.scene);

    this.boundCamera = null;

    this.skyMaterial = null;
    this.groundMaterial = null;
    this.nightGrassMaterial = null;
    this.moonMaterial = null;
    this.cypressMaterial = null;
    this.cypressFoliageMaterial = null;
    this.ridgeMaterials = [];
    this.starMaterials = [];
    this.fireflyMaterial = null;
    this.leafDriftMaterial = null;
    this.valleyMistMaterial = null;
    this.shootingStarMesh = null;
    this.shootingStarMaterial = null;
    this.ambientLight = null;
    this.hemiLight = null;
    this.directionalLight = null;
    this.moonDirectionalLight = null;
    this.rimDirectionalLight = null;

    this.isInitialized = false;
  }
}
