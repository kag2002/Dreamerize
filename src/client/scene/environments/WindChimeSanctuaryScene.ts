import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../ISpace';
import { SpaceConfig } from '../../../shared/types/space';
import { ThreeResourceDisposer } from '../ThreeResourceDisposer';
import { CinematicPipeline } from '../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../framework/WorldRuntime';
import { buildChunkedTerrainGroup, buildWarpedWaterMesh } from '../framework/TerrainChunkBuilder';
import type { QualityTier, WorldPerfMetrics } from '../framework/types';
import { isHeadlessRenderer } from '../textures/hueImperialPbrTextures';
import {
  PbrTextureSet,
  createStoneMasonryPbrTextures,
  createTerracottaRoofPbrTextures,
  createOakBarkPbrTextures,
  createTimberBeamPbrTextures,
  createBotanicalLeafAtlasTexture,
  disposePbrTextureSet,
} from '../textures/pbrTextures';
import {
  WindChimeTexturePack,
  createWindChimeTexturePack,
  disposeWindChimeTexturePack,
} from '../textures/windChimePbrTextures';
import {
  createVietnameseCurvedRoofGeometry,
  createNotchedLotusPadGeometry,
  createForegroundLotusFlowerParts,
  createBronzeIncenseTripodParts,
  createLotusFinialParts,
  createIncenseSmokeSystem,
  IncenseSmokeHandle,
} from './vietnamGeometryHelpers';
import {
  createWeatherParticlesSystem,
  WeatherMode,
  WeatherParticlesHandle,
} from '../shaders/livingNatureSystem';
import {
  WIND_CHIME_WATER_LEVEL,
  WIND_CHIME_DEFAULT_SUN_DIR,
  getWindChimeCanalInfo,
  getWindChimeSanctuaryHeight,
  createWindChimeSkyMaterial,
  createWindChimeTerrainMaterial,
  createWindChimeWaterMaterial,
  createSakuraPetalMaterial,
  createWhiteDoveMaterial,
  createWaterfallCascadeMaterial,
} from '../shaders/windChimeSanctuaryShader';
import { WIND_CHIME_AUDIO_CONFIG } from './windChimeAudioConfig';
import type {
  ChimeSwayInstance,
  FurinBellVariant,
  HeroAnimatedPivot,
  WindChimeBuilderContext,
} from './windChimeBuilderTypes';
import { buildWindChimeFullMapLandscape } from './windChimeFullMapBuilder';
import { buildWindChimeHeroLandmarks } from './windChimeHeroLandmarksBuilder';
import {
  applyWindWavePhases,
  buildWindChimeCanopyField,
  updateWindChimeCanopyFx,
} from './windChimeCanopyFieldBuilder';

export type WindChimeAtmosphereMood = 'day' | 'sunset' | 'night';

interface KoiSwimPivot {
  pivot: THREE.Object3D;
  tailPivot?: THREE.Object3D;
  speed: number;
  phase: number;
  baseY: number;
}

interface FloatingPondLantern {
  group: THREE.Group;
  angle: number;
  radius: number;
  speed: number;
  phase: number;
}

interface SparkleBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  maxAge: number;
}

export { WIND_CHIME_WATER_LEVEL, getWindChimeSanctuaryHeight };
export type {
  ChimeSwayInstance,
  FurinBellVariant,
  HeroAnimatedPivot,
  WindChimeBuilderContext,
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Merges parts preserving UV coordinates when `preserveUv = true` (synthesizes planar UVs if any part lacks them).
 */
function mergeNormalizedParts(parts: THREE.BufferGeometry[], preserveUv = false): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part.clone();
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    if (preserveUv) {
      if (!g.attributes.uv) {
        const pos = g.attributes.position;
        const uvs = new Float32Array(pos.count * 2);
        for (let i = 0; i < pos.count; i++) {
          uvs[i * 2] = pos.getX(i) * 0.5 + 0.5;
          uvs[i * 2 + 1] = pos.getY(i) * 0.5 + 0.5;
        }
        g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      }
    } else if (g.attributes.uv) {
      g.deleteAttribute('uv');
    }
    if (g.attributes.color) {
      g.deleteAttribute('color');
    }
    normalized.push(g);
    part.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  return merged || new THREE.BoxGeometry(0.1, 0.1, 0.1);
}

/**
 * Builds an airy botanical foliage crown out of 5 angled double-sided planes carrying UVs
 * so alpha-cutout cherry blossoms, bamboo sprays, or oak leaf clusters replace primitive sphere blobs.
 */
function createBotanicalCanopyCardClusterGeometry(
  width: number,
  height: number,
  centerY: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tilts: Array<[number, number, number, number]> = [
    [0, 0.2, 0, 0],
    [Math.PI / 3, 0.28, -width * 0.15, 0.08],
    [(Math.PI * 2) / 3, -0.26, width * 0.15, -0.06],
    [Math.PI / 5, 0.56, 0, height * 0.14],
    [-Math.PI / 4, -0.52, -width * 0.08, -height * 0.08],
    [Math.PI * 0.85, 0.38, width * 0.08, height * 0.06],
  ];
  for (const [ry, rx, ox, oy] of tilts) {
    const card = new THREE.PlaneGeometry(width, height, 2, 2);
    const pos = card.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const rNorm = Math.hypot(px / (width * 0.5 + 1e-4), py / (height * 0.5 + 1e-4));
      pos.setZ(i, (1 - Math.min(1, rNorm * 0.65)) * 0.42);
    }
    card.rotateX(rx);
    card.rotateY(ry);
    card.translate(ox, centerY + oy, 0);
    parts.push(card);
  }
  const merged = mergeNormalizedParts(parts, true);
  // Bend vertex normals radially outward from cluster center + skyward bias for soft backlit volume
  const posAttr = merged.attributes.position as THREE.BufferAttribute;
  const normAttr = merged.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const dx = posAttr.getX(i);
    const dy = posAttr.getY(i) - centerY;
    const dz = posAttr.getZ(i);
    const nx = dx;
    const ny = dy + 0.48;
    const nz = dz;
    const len = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(i, nx / len, ny / len, nz / len);
  }
  normAttr.needsUpdate = true;
  return merged;
}

export class WindChimeSanctuaryScene implements ISpace {
  readonly id = 'space-wind-chime-sanctuary';
  readonly name = 'Vườn Chuông Gió Thanh Tịnh';
  readonly slug = 'wind-chime-sanctuary';

  private scene: THREE.Scene;
  private currentConfig: SpaceConfig | null = null;
  private isInitialized = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  private boundRenderer: THREE.WebGLRenderer | null = null;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private pipeline: CinematicPipeline | null = null;
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: true,
    enableShadowTracking: false,
    autoScaleFoliage: false,
    unculledExactNames: [
      'WindChimeSkyDome',
      'WindChimeSanctuaryWater',
      'WindChimeSanctuaryTerrain',
      'WindChimeHorizonMountainRim',
    ],
    noDistanceCullNames: [
      'WindChimeSkyDome',
      'WindChimeSanctuaryWater',
      'WindChimeSanctuaryTerrain',
      'WindChimeHorizonMountainRim',
      'WindChimeFullMapLandscape',
      'WindChimeHeroLandmarks',
      'WindChimeCanopyField',
      'CentralWindChimePlaza',
      'ZenTemplePagodaDistrict',
      'CherryBlossomGardenDistrict',
      'BambooForestStreamDistrict',
      'GrandSerenityParkDistrict',
    ],
  });

  private prevCameraFar = 1000;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0.0;
  private lastChimeAnimTime = -1;

  private ambientLight: THREE.AmbientLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private directionalLight: THREE.DirectionalLight | null = null;
  private frontBounceLight: THREE.DirectionalLight | null = null;
  private nightPointLights: THREE.PointLight[] = [];
  private sunDirection = WIND_CHIME_DEFAULT_SUN_DIR.clone();

  private skyMaterial: THREE.ShaderMaterial | null = null;
  private horizonMountainMaterial: THREE.ShaderMaterial | null = null;
  private chimeShimmerMaterial: THREE.ShaderMaterial | null = null;
  private terrainMaterial: THREE.ShaderMaterial | null = null;
  private waterMaterial: THREE.ShaderMaterial | null = null;
  private sakuraPetalMaterial: THREE.ShaderMaterial | null = null;
  private doveMaterial: THREE.ShaderMaterial | null = null;
  private waterfallMaterial: THREE.ShaderMaterial | null = null;
  private weatherParticles: WeatherParticlesHandle | null = null;
  private incenseSmoke: IncenseSmokeHandle | null = null;

  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private texPack: WindChimeTexturePack | null = null;
  private pbrSets: PbrTextureSet[] = [];
  private botanicalLeafTex: THREE.Texture | null = null;

  private canopyFieldGroup: THREE.Group | null = null;
  private chimeSwayGroups: ChimeSwayInstance[] = [];
  private heroAnimatedPivots: HeroAnimatedPivot[] = [];
  private koiSwimPivots: KoiSwimPivot[] = [];
  private shishiOdoshiPivots: THREE.Object3D[] = [];
  private heroEmissiveLanternMaterials: THREE.MeshStandardMaterial[] = [];
  private pondLanternReflMat: THREE.MeshBasicMaterial | null = null;
  private heroUplightGroup: THREE.Group | null = null;
  private heroSakuraWishAnchors: THREE.Vector3[] = [];
  private wishRibbonGroup: THREE.Group | null = null;
  private wishCount = 0;
  private pondLanterns: FloatingPondLantern[] = [];
  private sparkleBursts: SparkleBurst[] = [];
  private chimeImpulseMap = new Map<THREE.Object3D, { amp: number; decayAt: number }>();

  private atmosphereMood: WindChimeAtmosphereMood = 'sunset';
  private atmosphereState: { timeOfDay: number; weather: WeatherMode } = {
    timeOfDay: 17.5,
    weather: 'clear',
  };

  // Phase 0: 6.5s Cinematic Intro Fly-In state
  private introFlyInActive = false;
  private introFlyInElapsed = 0;
  private readonly introFlyInDuration = 6.5;
  private introPosCurve: THREE.CatmullRomCurve3 | null = null;
  private introLookCurve: THREE.CatmullRomCurve3 | null = null;
  private lastIntroCamPos: THREE.Vector3 | null = null;
  private lastIntroCamQuat: THREE.Quaternion | null = null;

  // Phase 6/7: Click-to-ring raycaster & WebAudio resonant bell synthesizer
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndcVec = new THREE.Vector2();
  private webAudioCtx: AudioContext | null = null;
  private ownsWebAudioCtx = false;
  private chimeNoteIndex = 0;

  private readonly scratchMat4 = new THREE.Matrix4();
  private readonly scratchRotMat = new THREE.Matrix4();
  private readonly scratchEuler = new THREE.Euler();
  private readonly scratchVec3A = new THREE.Vector3();
  private readonly scratchVec3B = new THREE.Vector3();

  constructor() {
    this.scene = new THREE.Scene();
  }

  public getScene(): THREE.Scene {
    return this.scene;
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
    config?: SpaceConfig,
  ): Promise<void> {
    if (this.isInitialized) {
      this.dispose();
    }

    this.scene = new THREE.Scene();
    this.boundRenderer = renderer ?? null;
    this.boundCamera = camera ?? null;
    this.lastDeltaTime = 0.016;
    this.lastElapsedTime = 0.0;
    this.lastChimeAnimTime = -1;
    this.chimeSwayGroups = [];
    this.heroAnimatedPivots = [];
    this.koiSwimPivots = [];
    this.shishiOdoshiPivots = [];
    this.heroEmissiveLanternMaterials = [];
    this.pondLanternReflMat = null;
    this.heroUplightGroup = null;
    this.heroSakuraWishAnchors = [];
    this.introFlyInActive = false;
    this.introFlyInElapsed = 0;
    this.introPosCurve = null;
    this.introLookCurve = null;
    this.lastIntroCamPos = null;
    this.lastIntroCamQuat = null;
    this.wishRibbonGroup = null;
    this.wishCount = 0;
    this.pondLanterns = [];
    this.sparkleBursts = [];
    this.chimeImpulseMap.clear();
    this.nightPointLights = [];
    this.canopyFieldGroup = null;
    this.introFlyInActive = false;
    this.introFlyInElapsed = 0;
    this.pbrSets = [];

    if (camera) {
      this.prevCameraFar = camera.far;
      if (camera.far < 2800) {
        camera.far = 3200;
        camera.updateProjectionMatrix();
      }
    }

    const defaultSunPos: [number, number, number] = [
      WIND_CHIME_DEFAULT_SUN_DIR.x * 220,
      WIND_CHIME_DEFAULT_SUN_DIR.y * 220,
      WIND_CHIME_DEFAULT_SUN_DIR.z * 220,
    ];

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: config?.fog?.color ?? '#e0aca0',
        density: config?.fog?.density ?? 0.00038,
      },
      sky: {
        type: config?.sky?.type ?? 'wind_chime_sky',
        topColor: config?.sky?.topColor ?? '#3a6fb0',
        bottomColor: config?.sky?.bottomColor ?? '#ffb3c6',
        horizonColor: config?.sky?.horizonColor ?? '#ff9e6d',
        swirlSpeed: config?.sky?.swirlSpeed ?? 0.0,
        starDensity: config?.sky?.starDensity ?? 0,
        cloudCoverage: config?.sky?.cloudCoverage ?? 0.52,
        cloudSpeed: config?.sky?.cloudSpeed ?? 0.5,
      },
      wind: {
        speed: config?.wind?.speed ?? 1.9,
        direction: config?.wind?.direction ?? [0.85, 0.05, 0.45],
        gustiness: config?.wind?.gustiness ?? 0.4,
        swayIntensity: config?.wind?.swayIntensity ?? 0.78,
      },
      lighting: {
        ambient: {
          color: config?.lighting?.ambient?.color ?? '#ffd8be',
          intensity: config?.lighting?.ambient?.intensity ?? 0.30,
        },
        directional: {
          color: config?.lighting?.directional?.color ?? '#ffd28e',
          intensity: config?.lighting?.directional?.intensity ?? 2.75,
          position: config?.lighting?.directional?.position ?? defaultSunPos,
          castShadow: true,
        },
        pointLights: config?.lighting?.pointLights ?? [],
      },
      shaders: config?.shaders ?? {},
      audio: (() => {
        const rawUrl = config?.audio?.sourceUrl;
        const isLegacyUrl =
          !rawUrl ||
          rawUrl === '/music/forest-1.mp3' ||
          rawUrl === '/music/wind-chime-sanctuary.mp3' ||
          rawUrl === '/music/wind-chime-zen-meditation.m4a';
        return {
          trackId: config?.audio?.trackId ?? WIND_CHIME_AUDIO_CONFIG.trackId,
          name: isLegacyUrl
            ? WIND_CHIME_AUDIO_CONFIG.name
            : (config?.audio?.name ?? WIND_CHIME_AUDIO_CONFIG.name),
          sourceUrl: isLegacyUrl ? WIND_CHIME_AUDIO_CONFIG.sourceUrl : rawUrl!,
          playlist: isLegacyUrl
            ? WIND_CHIME_AUDIO_CONFIG.playlist
            : (config?.audio?.playlist ?? WIND_CHIME_AUDIO_CONFIG.playlist),
          shuffle: config?.audio?.shuffle ?? WIND_CHIME_AUDIO_CONFIG.shuffle,
          defaultVolume: config?.audio?.defaultVolume ?? WIND_CHIME_AUDIO_CONFIG.defaultVolume,
          loop: config?.audio?.loop ?? WIND_CHIME_AUDIO_CONFIG.loop,
          ambientType: config?.audio?.ambientType ?? WIND_CHIME_AUDIO_CONFIG.ambientType,
          reverb: config?.audio?.reverb ?? WIND_CHIME_AUDIO_CONFIG.reverb,
        };
      })(),
      camera: {
        spawnPosition: config?.camera?.spawnPosition ?? [
          0,
          getWindChimeSanctuaryHeight(0, 42) + 3.55,
          42,
        ],
        lookAt: config?.camera?.lookAt ?? [0, 3.85, -24],
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 18.0,
        wanderSpeed: config?.camera?.wanderSpeed ?? 4.8,
        wanderRadius: config?.camera?.wanderRadius ?? 1150,
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [0, 5.2, 42],
          [0, 5.0, 22],
          [0, 5.2, -165],
          [0, 10.0, -385],
          [460, 8.0, -40],
          [-460, 8.0, -40],
          [79, 5.5, 157],
          [0, 9.0, 460],
        ],
        heightOffset: config?.camera?.heightOffset ?? 3.55,
      },
    };

    const fogColor = new THREE.Color(this.currentConfig.fog.color);
    this.scene.background = fogColor;
    this.scene.fog = new THREE.FogExp2(this.currentConfig.fog.color, this.currentConfig.fog.density);

    const headless = isHeadlessRenderer(renderer);
    const texSize = headless ? 64 : 512;

    // 1. High-resolution Procedural PBR & Botanical Texture Packs
    this.texPack = createWindChimeTexturePack(texSize);
    const stonePbr = createStoneMasonryPbrTextures({ size: texSize, seed: 201, renderer, repeatX: 2, repeatY: 2 });
    const roofPbr = createTerracottaRoofPbrTextures({ size: texSize, seed: 202, renderer, repeatX: 3, repeatY: 3 });
    const barkPbr = createOakBarkPbrTextures({ size: texSize, seed: 203, renderer, repeatX: 1, repeatY: 3 });
    const timberPbr = createTimberBeamPbrTextures({ size: texSize, seed: 204, renderer, repeatX: 2, repeatY: 2 });
    this.pbrSets.push(stonePbr, roofPbr, barkPbr, timberPbr);
    this.botanicalLeafTex = createBotanicalLeafAtlasTexture(renderer, headless ? 64 : 512);

    // 2. Golden Hour Lighting, Real Soft Shadows & PMREM Sky Reflection Environment
    this.ambientLight = new THREE.AmbientLight(
      this.currentConfig.lighting.ambient.color,
      this.currentConfig.lighting.ambient.intensity,
    );
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#ffc9a8', '#344233', 0.48);
    this.scene.add(this.hemiLight);

    const [lx, ly, lz] = this.currentConfig.lighting.directional.position;
    this.sunDirection.set(lx, ly, lz).normalize();
    this.directionalLight = new THREE.DirectionalLight(
      this.currentConfig.lighting.directional.color,
      this.currentConfig.lighting.directional.intensity,
    );
    this.directionalLight.position.set(lx, ly, lz);
    this.directionalLight.target.position.set(0, 0, -6);
    this.scene.add(this.directionalLight.target);
    this.directionalLight.castShadow = !headless;
    if (!headless) {
      this.directionalLight.shadow.mapSize.set(2048, 2048);
      this.directionalLight.shadow.camera.near = 10;
      this.directionalLight.shadow.camera.far = 420;
      const d = 96;
      this.directionalLight.shadow.camera.left = -d;
      this.directionalLight.shadow.camera.right = d;
      this.directionalLight.shadow.camera.top = d;
      this.directionalLight.shadow.camera.bottom = -d;
      this.directionalLight.shadow.bias = -0.00035;
      this.directionalLight.shadow.normalBias = 0.035;
      if (renderer) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
    }
    this.scene.add(this.directionalLight);

    // Warm frontal sun-bounce fill light so shadowed bell glazes, dragon reliefs, and sakura fronts gleam clearly
    this.frontBounceLight = new THREE.DirectionalLight('#ffcfab', 0.36);
    this.frontBounceLight.position.set(22, 24, 68);
    this.frontBounceLight.castShadow = false;
    this.scene.add(this.frontBounceLight);

    // Warm Golden Lantern PointLights for Sunset glow & Lantern Night ambiance
    const lanternPositions: Array<[number, number, number]> = [
      [0, 5.5, -24],
      [0, 3.8, 2],
      [0, 4.8, 12],
      [-4.2, 2.5, 20.2],
      [4.2, 2.5, 20.2],
      [0, 4.4, 54],
      [56, 4.5, 16],
      [0, 7.0, -405],
    ];
    for (const [px, py, pz] of lanternPositions) {
      const pl = new THREE.PointLight('#ffb86c', 1.4, 52, 1.5);
      pl.position.set(px, py, pz);
      this.nightPointLights.push(pl);
      this.scene.add(pl);
    }
    // Warm rose-gold under-canopy accent light boosting Hero Sakura silhouette contrast at dusk & night
    const sakuraGlowLight = new THREE.PointLight('#ff9fc2', 1.65, 38, 1.6);
    sakuraGlowLight.position.set(0, 8.2, -24);
    this.nightPointLights.push(sakuraGlowLight);
    this.scene.add(sakuraGlowLight);

    if (!headless && renderer) {
      this.buildSkyPmremEnvironment(renderer);
    }

    // 3. Sky Dome, Colossal Chunked Terrain (3000m × 3000m) & Water Surface
    this.buildSkyAndGround(headless);

    // 4. Five Richly Sculpted Sanctuary Districts & Three Hero Wind Chime Styles
    this.buildCentralWindChimePlaza(stonePbr, roofPbr, barkPbr, timberPbr);
    this.buildSpawnForecourtAndPondReflections(stonePbr, timberPbr);
    this.buildZenTemplePagodaDistrict(stonePbr, roofPbr, timberPbr);
    this.buildCherryBlossomGardenDistrict(barkPbr, roofPbr, timberPbr, stonePbr);
    this.buildBambooForestStreamDistrict(stonePbr, timberPbr);
    this.buildGrandSerenityParkDistrict(stonePbr, roofPbr, barkPbr, timberPbr);

    // 4b. Interlocking Full-Map Landscape, Grounded Hero Landmarks & Overhead Chime Canopy Field
    const builderCtx: WindChimeBuilderContext = {
      scene: this.scene,
      headless,
      seed: 20261202,
      createRng: mulberry32,
      texPack: this.texPack,
      stonePbr,
      roofPbr,
      barkPbr,
      timberPbr,
      botanicalLeafTex: this.botanicalLeafTex,
      waterLevel: WIND_CHIME_WATER_LEVEL,
      getHeight: getWindChimeSanctuaryHeight,
      mergeNormalizedParts,
      createBotanicalCanopyCardClusterGeometry,
      createSolidPagodaRoofGeometry: (
        baseWidth,
        baseDepth,
        topWidth,
        topDepth,
        height,
        eaveFlare,
        thickness,
        segX,
        segZ,
      ) =>
        this.createSolidPagodaRoofGeometry(
          baseWidth,
          baseDepth,
          topWidth,
          topDepth,
          height,
          eaveFlare,
          thickness,
          segX,
          segZ,
        ),
      createFurinBellGeometry: (variant) => this.createFurinBellGeometry(variant),
      createFurinRibbonGeometry: () => this.createFurinRibbonGeometry(),
      createBronzePagodaChimeGeometry: () => this.createBronzePagodaChimeGeometry(),
      createBambooTubularChimeGeometry: () => this.createBambooTubularChimeGeometry(),
      chimeSwayEntries: [],
      heroAnimatedPivots: [],
      registerChimeSway: (
        mesh,
        matrices,
        swayAmp,
        seedOffset,
        centerX,
        centerZ,
        maxActiveDist,
      ) => this.registerChimeSway(mesh, matrices, swayAmp, seedOffset, centerX, centerZ, maxActiveDist),
    };

    const fullMapGroup = buildWindChimeFullMapLandscape(builderCtx);
    this.scene.add(fullMapGroup);

    const heroLandmarks = buildWindChimeHeroLandmarks(builderCtx);
    this.scene.add(heroLandmarks.group);

    // Capture Wave 1 animated & interactive hooks exported via heroLandmarks.group.userData
    const heroData = heroLandmarks.group.userData as {
      koiSwimPivots?: KoiSwimPivot[];
      shishiOdoshiPivots?: THREE.Object3D[];
      emissiveLanternMaterials?: THREE.MeshStandardMaterial[];
      uplightGroup?: THREE.Group;
      heroSakuraWishAnchors?: THREE.Vector3[];
    };
    if (Array.isArray(heroData.koiSwimPivots)) {
      this.koiSwimPivots = heroData.koiSwimPivots;
    }
    if (Array.isArray(heroData.shishiOdoshiPivots)) {
      this.shishiOdoshiPivots = heroData.shishiOdoshiPivots;
    }
    if (Array.isArray(heroData.emissiveLanternMaterials)) {
      this.heroEmissiveLanternMaterials = heroData.emissiveLanternMaterials;
    }
    if (heroData.uplightGroup) {
      this.heroUplightGroup = heroData.uplightGroup;
    }
    if (Array.isArray(heroData.heroSakuraWishAnchors)) {
      this.heroSakuraWishAnchors = heroData.heroSakuraWishAnchors;
    }

    // Group holding user-hung Tanzaku wishes & floating pond lanterns
    this.wishRibbonGroup = new THREE.Group();
    this.wishRibbonGroup.name = 'UserTanzakuWishes';
    this.scene.add(this.wishRibbonGroup);

    const canopyField = buildWindChimeCanopyField(builderCtx);
    this.canopyFieldGroup = canopyField.group;
    this.scene.add(canopyField.group);

    const registeredChimeMeshes = new Set(this.chimeSwayGroups.map((entry) => entry.mesh));
    for (const entry of [...builderCtx.chimeSwayEntries, ...canopyField.chimeSwayEntries]) {
      if (!registeredChimeMeshes.has(entry.mesh)) {
        registeredChimeMeshes.add(entry.mesh);
        this.chimeSwayGroups.push(entry);
      }
    }
    // Apply propagating spatial wind-wave phases across every instanced chime group
    for (const entry of this.chimeSwayGroups) {
      applyWindWavePhases(entry, 0.14, 0.19);
    }

    const registeredPivots = new Set(this.heroAnimatedPivots.map((entry) => entry.pivot));
    for (const entry of [...builderCtx.heroAnimatedPivots, ...heroLandmarks.heroAnimatedPivots]) {
      if (!registeredPivots.has(entry.pivot)) {
        registeredPivots.add(entry.pivot);
        this.heroAnimatedPivots.push(entry);
      }
    }

    // Enable real directional shadows on key hero & forecourt landmarks near the central sanctuary
    if (!headless) {
      for (const shadowObjName of [
        'SpawnCeremonialForecourt',
        'HeroSpawnFramingArch',
        'CentralWindChimePlaza',
        'AncientHeroSakuraSanctuaryGrounds',
        'TaikoBashiVermilionBridge',
        'CentralPondLifeAndNaturalism',
        'SanctuaryJizoAndWagasaProps',
        'SanctuaryEmaWishArbors',
        'HeroFurinKomichiCedarBays',
        'HeroFurinKomichiVermilionBays',
        'MainZenPagoda',
        'TempleBellTowerShoro',
        'PlazaWindChimeArches',
      ]) {
        const targetObj = this.scene.getObjectByName(shadowObjName);
        targetObj?.traverse((child) => {
          const m = child as THREE.Mesh;
          if (
            m.isMesh &&
            !m.name.includes('Uplight') &&
            !m.name.includes('Glow') &&
            !m.name.includes('ContactAO') &&
            !m.name.includes('Petals')
          ) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
      }
    }

    // 5. Camera-tracking Weather Particles
    this.weatherParticles = createWeatherParticlesSystem({ count: 1400, radius: 75 });
    this.weatherParticles.mesh.name = 'WindChimeWeatherParticles';
    this.weatherParticles.mesh.renderOrder = 4;
    this.scene.add(this.weatherParticles.mesh);

    // 6. Post-processing Pipeline (Golden Hour ACES + warm sunlit bloom; skipped cleanly in headless mode)
    if (!headless && renderer && camera) {
      try {
        this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
          defaultStyle: 'natural',
          bloomStrength: 0.40,
          bloomRadius: 0.52,
          bloomThreshold: 0.72,
          kuwaharaEnabled: false,
        });
      } catch {
        this.pipeline = null;
      }
    }

    // 7. WorldRuntime Optimization Integration
    this.worldRuntime.attach({
      scene: this.scene,
      renderer: headless ? null : renderer,
      camera,
      directionalLight: this.directionalLight,
      pipeline: this.pipeline,
      sunDirection: this.sunDirection,
      fallbackFocusPos: new THREE.Vector3(0, 4, 56),
      protectedMaterials: [
        this.skyMaterial,
        this.horizonMountainMaterial,
        this.chimeShimmerMaterial,
        this.terrainMaterial,
        this.waterMaterial,
        this.sakuraPetalMaterial,
        this.doveMaterial,
        this.waterfallMaterial,
      ],
    });

    this.isInitialized = true;
    this.setAtmosphereMood('sunset');
  }

  private buildSkyPmremEnvironment(renderer: THREE.WebGLRenderer): void {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      const envGeo = new THREE.SphereGeometry(40, 24, 14);
      const envMat = createWindChimeSkyMaterial();
      envScene.add(new THREE.Mesh(envGeo, envMat));

      // Deep dark forest-green & rich warm earth lower hemisphere so curved brass/bronze
      // reflects dramatic dark-to-gold contrast instead of washed-out white sky
      const groundGeo = new THREE.SphereGeometry(37, 20, 10, 0, Math.PI * 2, Math.PI * 0.49, Math.PI * 0.51);
      const groundMat = new THREE.MeshBasicMaterial({ color: '#172919', side: THREE.BackSide });
      envScene.add(new THREE.Mesh(groundGeo, groundMat));

      // Horizon tree-silhouette dark green ring for crisp bronze/ceramic horizon reflections
      const horizonGeo = new THREE.CylinderGeometry(35, 35, 6.5, 24, 1, true);
      const horizonMat = new THREE.MeshBasicMaterial({ color: '#274427', side: THREE.BackSide });
      const horizonRing = new THREE.Mesh(horizonGeo, horizonMat);
      horizonRing.position.y = -1.2;
      envScene.add(horizonRing);

      // High-intensity HDR sun orb + warm sunlit bounce card for gleaming metallic highlights
      const sunProxyGeo = new THREE.SphereGeometry(3.6, 12, 8);
      const sunProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.8, 2.6) });
      const sunProxy = new THREE.Mesh(sunProxyGeo, sunProxyMat);
      sunProxy.position.set(16, 23, 18);
      envScene.add(sunProxy);

      const bounceGeo = new THREE.SphereGeometry(5.5, 10, 8);
      const bounceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.05, 0.55) });
      const bounceProxy = new THREE.Mesh(bounceGeo, bounceMat);
      bounceProxy.position.set(-14, 10, 16);
      envScene.add(bounceProxy);

      this.envRenderTarget = pmrem.fromScene(envScene, 0.03);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 1.05;
      envGeo.dispose();
      envMat.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      horizonGeo.dispose();
      horizonMat.dispose();
      sunProxyGeo.dispose();
      sunProxyMat.dispose();
      bounceGeo.dispose();
      bounceMat.dispose();
      pmrem.dispose();
    } catch {
      // Safe fallback
    }
  }

  private buildSkyAndGround(headless = false): void {
    const skyGeo = new THREE.SphereGeometry(2400, 36, 20);
    this.skyMaterial = createWindChimeSkyMaterial();
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.name = 'WindChimeSkyDome';
    skyMesh.frustumCulled = false;
    this.scene.add(skyMesh);

    this.terrainMaterial = createWindChimeTerrainMaterial();
    const terrainGroup = buildChunkedTerrainGroup({
      groupName: 'WindChimeSanctuaryTerrain',
      halfSpan: 1500,
      chunksPerAxis: 6,
      chunkSegs: 36,
      material: this.terrainMaterial,
      getHeight: getWindChimeSanctuaryHeight,
      warp: true,
      warpLinearWeight: 0.55,
      receiveShadow: !headless,
    });
    this.scene.add(terrainGroup);

    this.waterMaterial = createWindChimeWaterMaterial();
    const waterMesh = buildWarpedWaterMesh({
      name: 'WindChimeSanctuaryWater',
      halfSpan: 1450,
      segments: 88,
      waterLevel: WIND_CHIME_WATER_LEVEL,
      material: this.waterMaterial,
      warp: true,
      warpLinearWeight: 0.55,
      receiveShadow: false,
    });
    this.scene.add(waterMesh);

    // 360° Layered Kyoto Arashiyama Horizon Mountain Rim sealing the 3000×3000m terrain square from top-down views
    this.buildHorizonMountainRim();
  }

  private buildHorizonMountainRim(): void {
    const rings = [
      { rInner: 890, rCrest: 1050, rOuter: 1240, yBase: -14, basePeak: 82, amp: 38, segs: 168, layer: 0.0, seed: 3.4 },
      { rInner: 1120, rCrest: 1320, rOuter: 1520, yBase: -18, basePeak: 118, amp: 46, segs: 168, layer: 0.34, seed: 2.7 },
      { rInner: 1430, rCrest: 1690, rOuter: 1880, yBase: -34, basePeak: 198, amp: 68, segs: 160, layer: 0.68, seed: 1.4 },
      { rInner: 1680, rCrest: 1980, rOuter: 2220, yBase: -58, basePeak: 295, amp: 86, segs: 144, layer: 1.0, seed: 4.1 },
    ];
    const parts: THREE.BufferGeometry[] = [];

    for (const ring of rings) {
      const cols = ring.segs + 1;
      const rows = 5; // inner-foot -> mid-slope -> peak-crest -> outer-slope -> deep-skirt
      const positions = new Float32Array(cols * rows * 3);
      const uvs = new Float32Array(cols * rows * 2);
      const indices: number[] = [];

      for (let i = 0; i < cols; i++) {
        const angle = ((i % ring.segs) / ring.segs) * Math.PI * 2;
        const r1 = Math.pow(Math.max(0, 1.0 - Math.abs(Math.sin(angle * 3.0 + ring.seed))), 1.45);
        const r2 = Math.pow(Math.max(0, 1.0 - Math.abs(Math.cos(angle * 7.0 - ring.seed * 1.3))), 1.5);
        const r3 = Math.sin(angle * 13.0 + ring.seed * 2.1) * 0.5 + 0.5;
        const peakY = ring.basePeak + (r1 * 0.52 + r2 * 0.30 + r3 * 0.18 - 0.30) * ring.amp;

        const profile: Array<[number, number, number]> = [
          [ring.rInner, ring.yBase, 0.0],
          [(ring.rInner + ring.rCrest) * 0.5, ring.yBase * 0.25 + peakY * 0.54, 0.48],
          [ring.rCrest, peakY, 1.0],
          [(ring.rCrest + ring.rOuter) * 0.5, peakY * 0.42, 0.42],
          [ring.rOuter, ring.yBase - 24, 0.0],
        ];

        for (let j = 0; j < rows; j++) {
          const [rad, yVal, vNorm] = profile[j];
          const idx = i * rows + j;
          positions[idx * 3] = Math.cos(angle) * rad;
          positions[idx * 3 + 1] = yVal;
          positions[idx * 3 + 2] = Math.sin(angle) * rad;
          uvs[idx * 2] = ring.layer;
          uvs[idx * 2 + 1] = vNorm;
        }
      }

      for (let i = 0; i < ring.segs; i++) {
        for (let j = 0; j < rows - 1; j++) {
          const a = i * rows + j;
          const b = (i + 1) * rows + j;
          const c = i * rows + (j + 1);
          const d = (i + 1) * rows + (j + 1);
          indices.push(a, b, c, b, d, c);
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      parts.push(g);
    }

    const merged = mergeNormalizedParts(parts, true);
    this.horizonMountainMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: this.sunDirection.clone() },
        uFogColor: { value: new THREE.Color(this.currentConfig?.fog?.color ?? '#e0aca0') },
        uMood: { value: 1.0 },
        uNightAmount: { value: 0.0 },
        uDuskAmount: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vRidgeHeight;
        varying float vLayerDepth;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vLayerDepth = uv.x;
          vRidgeHeight = uv.y;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uMood;
        uniform float uNightAmount;
        uniform float uDuskAmount;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vRidgeHeight;
        varying float vLayerDepth;

        void main() {
          vec3 n = normalize(vWorldNormal);
          float ndl = max(dot(n, normalize(uSunDir)), 0.0);

          vec3 dayBase = mix(vec3(0.14, 0.28, 0.24), vec3(0.32, 0.46, 0.54), vLayerDepth);
          vec3 dayPeak = mix(vec3(0.24, 0.38, 0.36), vec3(0.52, 0.64, 0.72), vLayerDepth);
          vec3 duskBase = mix(vec3(0.14, 0.18, 0.19), vec3(0.26, 0.22, 0.34), vLayerDepth);
          vec3 duskPeak = mix(vec3(0.22, 0.24, 0.30), vec3(0.58, 0.40, 0.46), vLayerDepth);
          vec3 nightBase = vec3(0.04, 0.06, 0.13);
          vec3 nightPeak = vec3(0.09, 0.14, 0.25);

          vec3 baseCol = mix(dayBase, duskBase, uDuskAmount);
          baseCol = mix(baseCol, nightBase, uNightAmount);
          vec3 peakCol = mix(dayPeak, duskPeak, uDuskAmount);
          peakCol = mix(peakCol, nightPeak, uNightAmount);

          vec3 col = mix(baseCol, peakCol, smoothstep(0.15, 0.95, vRidgeHeight));
          vec3 sunTint = mix(vec3(1.0, 0.96, 0.88), vec3(1.0, 0.68, 0.46), uDuskAmount);
          sunTint = mix(sunTint, vec3(0.45, 0.62, 0.92), uNightAmount);
          col += sunTint * ndl * (0.24 - 0.14 * uNightAmount) * smoothstep(0.25, 0.95, vRidgeHeight);

          // Atmospheric valley mist fading gently at foothill bases while keeping upper ridge silhouettes crisp
          float valleyMist = smoothstep(0.48, 0.0, vRidgeHeight) * 0.62 + vLayerDepth * 0.28;
          col = mix(col, uFogColor * 0.82, clamp(valleyMist, 0.0, 0.72));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.DoubleSide,
    });

    const rimMesh = new THREE.Mesh(merged, this.horizonMountainMaterial);
    rimMesh.name = 'WindChimeHorizonMountainRim';
    rimMesh.frustumCulled = false;
    this.scene.add(rimMesh);
  }

  /**
   * Builds a symmetric, watertight 4-sided curved upturned Asian pagoda roof
   * (4 radial hipped slopes + top ridge cap + downward soffit + outer fascia rim —
   * completely symmetric at all 4 corners with zero diagonal PlaneGeometry crinkling).
   */
  private createSolidPagodaRoofGeometry(
    baseWidth: number,
    baseDepth: number,
    topWidth: number,
    topDepth: number,
    height: number,
    eaveFlare = 0.24,
    thickness = 0.22,
    segX = 8,
    segZ = 8,
  ): THREE.BufferGeometry {
    const effSide = Math.min(8, Math.max(2, Math.floor(segX)));
    const effRadial = Math.min(8, Math.max(2, Math.floor(segZ)));
    const dw = baseWidth - topWidth;
    const dd = baseDepth - topDepth;
    const tileRepeatX = Math.max(1.5, baseWidth / 2.2);
    const tileRepeatZ = Math.max(1.5, baseDepth / 2.2);
    const slopeRepeat = Math.max(1.2, Math.hypot(Math.max(baseWidth, baseDepth) * 0.5, height) / 2.0);

    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];

    const pushVert = (x: number, y: number, z: number, u: number, v: number): number => {
      const vi = pos.length / 3;
      pos.push(x, y, z);
      uv.push(u, v);
      return vi;
    };

    const evalPoint = (side: number, r: number, s: number): [number, number, number, number, number] => {
      const w = topWidth + dw * r;
      const d = topDepth + dd * r;
      let x = 0;
      let z = 0;
      let u = 0;
      if (side === 0) {
        x = s * w * 0.5;
        z = d * 0.5;
        u = (s * 0.5 + 0.5) * tileRepeatX;
      } else if (side === 1) {
        x = w * 0.5;
        z = -s * d * 0.5;
        u = (s * 0.5 + 0.5) * tileRepeatZ;
      } else if (side === 2) {
        x = -s * w * 0.5;
        z = -d * 0.5;
        u = (s * 0.5 + 0.5) * tileRepeatX;
      } else {
        x = -w * 0.5;
        z = s * d * 0.5;
        u = (s * 0.5 + 0.5) * tileRepeatZ;
      }
      const concave = Math.pow(1.0 - r, 1.45);
      const cornerDiag = Math.abs(s);
      const upturn = eaveFlare * Math.pow(r, 2.4) * (0.35 + 1.45 * cornerDiag);
      const y = concave * height + upturn;
      const v = r * slopeRepeat;
      return [x, y, z, u, v];
    };

    const cols = effSide + 1;
    const rows = effRadial + 1;

    for (let side = 0; side < 4; side++) {
      const topBase = pos.length / 3;
      for (let ir = 0; ir <= effRadial; ir++) {
        const r = ir / effRadial;
        for (let is = 0; is <= effSide; is++) {
          const s = (is / effSide) * 2 - 1;
          const [x, y, z, u, v] = evalPoint(side, r, s);
          pushVert(x, y, z, u, v);
        }
      }

      const botBase = pos.length / 3;
      for (let ir = 0; ir <= effRadial; ir++) {
        const r = ir / effRadial;
        for (let is = 0; is <= effSide; is++) {
          const s = (is / effSide) * 2 - 1;
          const [x, y, z, u, v] = evalPoint(side, r, s);
          pushVert(x, y - thickness, z, u, v);
        }
      }

      for (let ir = 0; ir < effRadial; ir++) {
        for (let is = 0; is < effSide; is++) {
          const a = topBase + ir * cols + is;
          const b = topBase + (ir + 1) * cols + is;
          const c = topBase + (ir + 1) * cols + (is + 1);
          const d = topBase + ir * cols + (is + 1);
          idx.push(a, b, c, a, c, d);

          const ba = botBase + ir * cols + is;
          const bb = botBase + (ir + 1) * cols + is;
          const bc = botBase + (ir + 1) * cols + (is + 1);
          const bd = botBase + ir * cols + (is + 1);
          idx.push(ba, bc, bb, ba, bd, bc);
        }
      }

      // Outer eave fascia rim along r = 1
      const eaveRow = (rows - 1) * cols;
      for (let is = 0; is < effSide; is++) {
        const t0 = topBase + eaveRow + is;
        const t1 = topBase + eaveRow + is + 1;
        const b0 = botBase + eaveRow + is;
        const b1 = botBase + eaveRow + is + 1;
        idx.push(t0, b0, t1, t1, b0, b1);
      }
    }

    // Flat top ridge cap when topWidth & topDepth are non-zero
    if (topWidth > 0.001 && topDepth > 0.001) {
      const hw = topWidth * 0.5;
      const hd = topDepth * 0.5;
      const c0 = pushVert(-hw, height, -hd, 0, 0);
      const c1 = pushVert(-hw, height, hd, 0, 1);
      const c2 = pushVert(hw, height, hd, 1, 1);
      const c3 = pushVert(hw, height, -hd, 1, 0);
      idx.push(c0, c1, c2, c0, c2, c3);
    }

    const solid = new THREE.BufferGeometry();
    solid.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    solid.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    solid.setIndex(idx);
    solid.computeVertexNormals();
    return solid;
  }

  /**
   * Sculpted Reference Image 1: Nambu Tekki / Ceramic Furin Bell silhouette via smooth 22-seg LatheGeometry
   * (with dome crown, tapered flared lip, small top eyelet & inner clapper — zero upward-protruding rod).
   */
  private createFurinBellGeometry(variant: 'dome' | 'ribbed' | 'pinecone' | 'cone' | 'bowl' = 'dome'): THREE.BufferGeometry {
    let profile: THREE.Vector2[];
    if (variant === 'cone') {
      profile = [
        new THREE.Vector2(0.012, 0.055),
        new THREE.Vector2(0.048, 0.015),
        new THREE.Vector2(0.095, -0.065),
        new THREE.Vector2(0.148, -0.155),
        new THREE.Vector2(0.165, -0.18),
        new THREE.Vector2(0.14, -0.18),
      ];
    } else if (variant === 'pinecone') {
      profile = [
        new THREE.Vector2(0.015, 0.06),
        new THREE.Vector2(0.088, 0.025),
        new THREE.Vector2(0.138, -0.03),
        new THREE.Vector2(0.148, -0.09),
        new THREE.Vector2(0.158, -0.145),
        new THREE.Vector2(0.138, -0.168),
        new THREE.Vector2(0.115, -0.168),
      ];
    } else if (variant === 'bowl') {
      profile = [
        new THREE.Vector2(0.015, 0.055),
        new THREE.Vector2(0.125, 0.042),
        new THREE.Vector2(0.175, -0.02),
        new THREE.Vector2(0.178, -0.085),
        new THREE.Vector2(0.162, -0.125),
        new THREE.Vector2(0.138, -0.125),
      ];
    } else {
      profile = [
        new THREE.Vector2(0.015, 0.052),
        new THREE.Vector2(0.098, 0.032),
        new THREE.Vector2(0.15, -0.028),
        new THREE.Vector2(0.165, -0.095),
        new THREE.Vector2(0.175, -0.148),
        new THREE.Vector2(0.15, -0.15),
      ];
    }
    const bell = new THREE.LatheGeometry(profile, 32);
    // Physical 3D cast-iron relief (vertical ribs, pinecone matsukasa diamond embossing, scalloped petal rim)
    if (variant === 'ribbed' || variant === 'pinecone' || variant === 'bowl') {
      const pos = bell.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const rad = Math.hypot(vx, vz);
        if (rad < 0.025) continue;
        const theta = Math.atan2(vz, vx);
        let radDelta = 0;
        if (variant === 'ribbed') {
          radDelta = Math.cos(theta * 18.0) * 0.0085 * Math.min(1, (0.04 - vy) / 0.12);
          if (vy < -0.10) {
            pos.setY(i, vy + Math.abs(Math.sin(theta * 3.0)) * 0.024);
          }
        } else if (variant === 'pinecone') {
          radDelta = Math.cos(theta * 14.0) * Math.sin(vy * 90.0) * 0.011;
        } else if (variant === 'bowl') {
          radDelta = Math.cos(theta * 16.0) * 0.0045;
          if (vy < -0.075) {
            pos.setY(i, vy + Math.abs(Math.sin(theta * 4.0)) * 0.028);
          }
        }
        const scaleR = (rad + radDelta) / rad;
        pos.setX(i, vx * scaleR);
        pos.setZ(i, vz * scaleR);
      }
      bell.computeVertexNormals();
    }
    const loop = new THREE.TorusGeometry(0.022, 0.006, 6, 12);
    loop.translate(0, 0.066, 0);
    const clapper = new THREE.TorusGeometry(0.036, 0.01, 6, 12);
    clapper.rotateY(Math.PI / 2);
    clapper.translate(0, -0.175, 0);
    return mergeNormalizedParts([bell, loop, clapper], true);
  }

  private createFurinRibbonGeometry(): THREE.BufferGeometry {
    const ribbon = new THREE.PlaneGeometry(0.105, 0.44, 1, 6);
    // Gentle natural paper curl
    const pos = ribbon.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = (0.22 - y) / 0.44; // 0 at top, 1 at bottom
      pos.setZ(i, Math.sin(t * Math.PI * 1.1) * 0.035);
    }
    ribbon.computeVertexNormals();
    ribbon.translate(0, -0.44, 0);
    return ribbon;
  }

  /**
   * Builds a multi-material, ultra-detailed Reference Image 2 Bronze Dragon Pagoda Wind Chime
   * (sculpted coiled bronze dragon with head, horns, ridge spikes, legs & tail + solid ribbed
   * antique-brass pagoda canopy + 3 high-shine brass bells + marbled amber glass agate orb).
   */
  private buildHeroBronzeDragonChimeGroup(scale = 1.0): THREE.Group {
    const tex = this.texPack!;
    const chime = new THREE.Group();

    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: '#2c2116',
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.032,
      metalness: 0.78,
      roughness: 0.28,
      envMapIntensity: 1.2,
    });
    const goldenRoofMat = new THREE.MeshStandardMaterial({
      color: '#ebd078',
      map: tex.bronzePagoda.map,
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.012,
      roughnessMap: tex.bronzePagoda.roughnessMap,
      metalness: 0.78,
      roughness: 0.22,
      envMapIntensity: 1.35,
      side: THREE.DoubleSide,
    });
    const brassBellMat = new THREE.MeshStandardMaterial({
      color: '#f2ce68',
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.006,
      metalness: 0.85,
      roughness: 0.16,
      envMapIntensity: 1.55,
    });
    const amberOrbMat = new THREE.MeshStandardMaterial({
      map: tex.marbledAmberOrb,
      emissive: '#6e2c06',
      emissiveMap: tex.marbledAmberOrb,
      emissiveIntensity: 0.28,
      roughness: 0.06,
      metalness: 0.06,
    });
    const onyxMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.12,
      metalness: 0.18,
    });

    // 1. Sculpted 3D Coiled, Scaled & Horned Antique-Bronze Dragon Crest (Ref Image 2)
    const dragonGroup = new THREE.Group();
    const dragonSpine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.20, 0.45, 0),
      new THREE.Vector3(-0.12, 0.56, 0.02),
      new THREE.Vector3(-0.02, 0.43, 0),
      new THREE.Vector3(0.08, 0.39, 0),
      new THREE.Vector3(0.18, 0.47, 0),
      new THREE.Vector3(0.24, 0.60, 0),
    ]);
    dragonGroup.add(new THREE.Mesh(new THREE.TubeGeometry(dragonSpine, 28, 0.044, 12, false), darkBronzeMat));
    // Crisp sculpted dorsal crest spines along the S-body
    for (let s = 1; s <= 15; s++) {
      const t = s / 16;
      const pt = dragonSpine.getPoint(t);
      const scaleFin = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.056, 4), darkBronzeMat);
      scaleFin.position.set(pt.x, pt.y + 0.046, pt.z);
      scaleFin.rotation.z = -0.22;
      dragonGroup.add(scaleFin);
    }
    // Open-jaw dragon head, brow ridges, nostrils, whiskers & twin swept horns
    const dragonHead = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), darkBronzeMat);
    dragonHead.scale.set(1.35, 0.92, 0.88);
    dragonHead.position.set(-0.23, 0.48, 0);
    dragonGroup.add(dragonHead);
    const upperSnout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.042, 0.11, 8), darkBronzeMat);
    upperSnout.rotation.z = Math.PI / 2 + 0.18;
    upperSnout.position.set(-0.29, 0.49, 0);
    dragonGroup.add(upperSnout);
    const lowerJaw = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.028, 0.095, 7), darkBronzeMat);
    lowerJaw.rotation.z = Math.PI / 2 - 0.25;
    lowerJaw.position.set(-0.28, 0.43, 0);
    dragonGroup.add(lowerJaw);
    for (const sz of [-0.026, 0.026]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.105, 6), darkBronzeMat);
      horn.rotation.z = -0.58;
      horn.rotation.x = sz > 0 ? 0.18 : -0.18;
      horn.position.set(-0.19, 0.56, sz);
      dragonGroup.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), brassBellMat);
      eye.position.set(-0.255, 0.50, sz * 1.15);
      dragonGroup.add(eye);
    }
    // 4 bent clawed legs gripping canopy collar
    for (const lx of [-0.11, 0.11]) {
      for (const lz of [-0.028, 0.028]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.125, 6), darkBronzeMat);
        leg.position.set(lx, 0.37, lz);
        leg.rotation.z = lx < 0 ? 0.16 : -0.16;
        dragonGroup.add(leg);
      }
    }
    // Multi-plume fanned dragon tail (matching Ref Image 2 carved tail plumes)
    for (let f = -2; f <= 2; f++) {
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.115, 5), darkBronzeMat);
      plume.position.set(0.24 + f * 0.016, 0.62 - Math.abs(f) * 0.01, f * 0.012);
      plume.rotation.z = -0.45 + f * 0.16;
      dragonGroup.add(plume);
    }
    const topLoop = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 8, 16), darkBronzeMat);
    topLoop.position.set(-0.02, 0.61, 0);
    dragonGroup.add(topLoop);
    chime.add(dragonGroup);

    // 2. Solid 4-Sided Curved Antique-Brass Pagoda Canopy with embossed tile ribs (zero clumsy sticks!)
    const pagodaGeo = this.createSolidPagodaRoofGeometry(0.76, 0.76, 0.08, 0.08, 0.35, 0.11, 0.042, 8, 8);
    const pagodaCanopy = new THREE.Mesh(pagodaGeo, goldenRoofMat);
    pagodaCanopy.position.set(0, 0.02, 0);
    chime.add(pagodaCanopy);

    // Top bead collar uniting dragon & roof apex
    const collar = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), brassBellMat);
    collar.position.set(0, 0.34, 0);
    chime.add(collar);

    // 3. Central Hanging Marbled Amber Glass Orb + Black Onyx Bead + Brass Wind-Leaf Finial
    const centerCord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 6), onyxMat);
    centerCord.position.set(0, -0.32, 0);
    chime.add(centerCord);

    const amberOrb = new THREE.Mesh(new THREE.SphereGeometry(0.115, 22, 16), amberOrbMat);
    amberOrb.position.set(0, -0.27, 0);
    chime.add(amberOrb);

    const onyxBead = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10), onyxMat);
    onyxBead.position.set(0, -0.49, 0);
    chime.add(onyxBead);

    // 4. Three Gleaming Brushed-Brass Dome Bells suspended beneath upturned pagoda corners
    const bellGeo = this.createFurinBellGeometry('dome');
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + 0.35;
      const r = 0.26;
      const bellY = -0.26 - (k === 1 ? 0.09 : 0);
      const bx = Math.cos(ang) * r;
      const bz = Math.sin(ang) * r;

      const wireH = 0.28 + (k === 1 ? 0.09 : 0);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, wireH, 6), brassBellMat);
      wire.position.set(bx, 0.03 - wireH * 0.5, bz);
      chime.add(wire);

      const capBead = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), brassBellMat);
      capBead.position.set(bx, bellY + 0.075, bz);
      chime.add(capBead);

      const bell = new THREE.Mesh(bellGeo, brassBellMat);
      bell.position.set(bx, bellY, bz);
      bell.scale.setScalar(0.95);
      chime.add(bell);
    }

    chime.scale.setScalar(scale);
    return chime;
  }

  /**
   * Compact solid geometry for Instanced Bronze Dragon Chimes across pagoda eaves & temple racks.
   */
  private createBronzePagodaChimeGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const dragonSpine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.16, 0.32, 0),
      new THREE.Vector3(-0.04, 0.42, 0),
      new THREE.Vector3(0.08, 0.36, 0),
      new THREE.Vector3(0.16, 0.44, 0),
    ]);
    parts.push(new THREE.TubeGeometry(dragonSpine, 12, 0.038, 8, false));
    const canopy = this.createSolidPagodaRoofGeometry(0.64, 0.64, 0.06, 0.06, 0.26, 0.075, 0.036, 6, 6);
    canopy.translate(0, 0.04, 0);
    parts.push(canopy);
    const orb = new THREE.SphereGeometry(0.08, 12, 10);
    orb.translate(0, -0.22, 0);
    parts.push(orb);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const bx = Math.cos(a) * 0.19;
      const bz = Math.sin(a) * 0.19;
      const rod = new THREE.CylinderGeometry(0.006, 0.006, 0.24, 5);
      rod.translate(bx, -0.09, bz);
      parts.push(rod);
      const b = new THREE.SphereGeometry(0.088, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.72);
      b.translate(bx, -0.23, bz);
      parts.push(b);
    }
    return mergeNormalizedParts(parts, true);
  }

  /**
   * Reference Image 3 sculpted geometry: curved arched split-bamboo crown + braided V-cords
   * + 6 hollow open-ended glossy charred bamboo tubes + twin horizontal separator rings
   * + round wooden striker + tapered wooden wind catcher sail.
   */
  private createBambooTubularChimeGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    // Curved arched charred-bamboo node crown with center node swell (Ref Image 3)
    const crownCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.11, 0),
      new THREE.Vector3(-0.10, 0.17, 0),
      new THREE.Vector3(0.0, 0.18, 0),
      new THREE.Vector3(0.10, 0.17, 0),
      new THREE.Vector3(0.24, 0.11, 0),
    ]);
    parts.push(new THREE.TubeGeometry(crownCurve, 16, 0.042, 10, false));
    const centerNode = new THREE.TorusGeometry(0.044, 0.008, 6, 12);
    centerNode.rotateY(Math.PI / 2);
    centerNode.translate(0, 0.18, 0);
    parts.push(centerNode);

    // Sleek braided V-cord meeting apex ring
    for (const sx of [-0.14, 0.14]) {
      const vCord = new THREE.CylinderGeometry(0.0035, 0.0035, 0.25, 5);
      vCord.rotateZ(sx > 0 ? 0.54 : -0.54);
      vCord.translate(sx * 0.5, 0.25, 0);
      parts.push(vCord);
    }

    // Twin sleek dark-stained wooden separator rings holding the 6 bamboo tubes tightly (Ref Image 3)
    for (const barY of [-0.03, -0.34]) {
      const collarRing = new THREE.TorusGeometry(0.095, 0.011, 7, 18);
      collarRing.rotateX(Math.PI / 2);
      collarRing.translate(0, barY, 0);
      parts.push(collarRing);
    }

    // 6 slender hollow open-ended stepped roasted bamboo pipes (tight radius 0.088)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.25;
      const rx = Math.cos(a) * 0.088;
      const rz = Math.sin(a) * 0.088;
      const pipeLen = 0.50 + (k % 3) * 0.10 + (k >= 3 ? 0.05 : 0);
      const outerPipe = new THREE.CylinderGeometry(0.02, 0.021, pipeLen, 10, 1, true);
      outerPipe.translate(rx, 0.09 - pipeLen * 0.5, rz);
      parts.push(outerPipe);
      const collarRing = new THREE.TorusGeometry(0.0195, 0.003, 5, 10);
      collarRing.rotateX(Math.PI / 2);
      collarRing.translate(rx, 0.09 - pipeLen, rz);
      parts.push(collarRing);
    }

    const cord = new THREE.CylinderGeometry(0.004, 0.004, 0.84, 5);
    cord.translate(0, -0.25, 0);
    parts.push(cord);

    const strikerDisc = new THREE.CylinderGeometry(0.068, 0.068, 0.018, 12);
    strikerDisc.translate(0, -0.26, 0);
    parts.push(strikerDisc);

    // Tapered wooden wind catcher sail
    const clapper = new THREE.CylinderGeometry(0.014, 0.038, 0.24, 8);
    clapper.translate(0, -0.76, 0);
    parts.push(clapper);

    return mergeNormalizedParts(parts, true);
  }

  private registerChimeSway(
    mesh: THREE.InstancedMesh,
    matrices: THREE.Matrix4[],
    swayAmp: number,
    seedOffset: number,
    centerX: number,
    centerZ: number,
    maxActiveDist = 340,
  ): ChimeSwayInstance {
    const phases = new Float32Array(matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      phases[i] = (i * 1.37 + seedOffset) % 6.28318;
    }
    const entry: ChimeSwayInstance = {
      mesh,
      baseMatrices: matrices,
      phases,
      swayAmp,
      centerX,
      centerZ,
      maxActiveDistSq: maxActiveDist * maxActiveDist,
    };
    this.chimeSwayGroups.push(entry);
    return entry;
  }

  private buildCentralWindChimePlaza(
    stonePbr: PbrTextureSet,
    roofPbr: PbrTextureSet,
    _barkPbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'CentralWindChimePlaza';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#d4cec2',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.84,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#805336',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughnessMap: timberPbr.roughnessMap,
      roughness: 0.72,
    });
    const vermilionMat = new THREE.MeshStandardMaterial({
      color: '#a82c20',
      normalMap: timberPbr.normalMap,
      roughness: 0.52,
    });
    const darkRoofMat = new THREE.MeshStandardMaterial({
      color: '#344154',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughnessMap: roofPbr.roughnessMap,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ebc258',
      metalness: 0.88,
      roughness: 0.2,
    });

    // 1. Octagonal Meditation Pavilion on scenic east lakeside terrace (56, 16), keeping center vista & frame edges 100% unobstructed!
    const pavY = Math.max(WIND_CHIME_WATER_LEVEL + 0.55, getWindChimeSanctuaryHeight(56, 16));
    const pav = new THREE.Group();
    pav.position.set(56, pavY, 16);

    const baseDeck = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.9, 8), stoneMat);
    baseDeck.position.y = 0.45;
    pav.add(baseDeck);

    const floorTimber = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 7.8, 0.28, 8), woodMat);
    floorTimber.position.y = 1.02;
    pav.add(floorTimber);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 4.8, 12), vermilionMat);
      col.position.set(Math.cos(a) * 6.4, 3.4, Math.sin(a) * 6.4);
      pav.add(col);
    }

    const pavRoof1 = new THREE.Mesh(
      this.createSolidPagodaRoofGeometry(16.8, 16.8, 6.2, 6.2, 2.3, 0.55, 0.26, 6, 6),
      darkRoofMat,
    );
    pavRoof1.position.y = 5.4;
    pav.add(pavRoof1);

    const pavRoof2 = new THREE.Mesh(
      this.createSolidPagodaRoofGeometry(11.4, 11.4, 0.6, 0.6, 2.2, 0.45, 0.24, 6, 6),
      darkRoofMat,
    );
    pavRoof2.position.y = 7.4;
    pav.add(pavRoof2);

    const finialParts = createLotusFinialParts(0, 9.5, 0, 1.35);
    pav.add(new THREE.Mesh(mergeNormalizedParts(finialParts, true), goldMat));
    group.add(pav);

    // 2. Plaza Wind Chime Archways framing lakeside terraces (clear of Furin Komichi x=0, z=+32..+116 & Mirror Koi Pond)
    const archCoords: Array<[number, number, number]> = [
      [-48, 18, Math.PI / 4],
      [48, -18, -Math.PI / 2],
      [-48, -62, -Math.PI / 4],
      [48, -62, Math.PI / 4],
      [-76, -40, Math.PI / 2],
      [76, -40, Math.PI / 2],
      [-32, 34, 0.35],
      [32, 34, -0.35],
    ];

    const archMatrices: THREE.Matrix4[] = [];
    const furinBellMatrices: THREE.Matrix4[] = [];
    const furinColors: THREE.Color[] = [];
    const furinPalette = [
      new THREE.Color('#f4d03f'),
      new THREE.Color('#6f3a20'),
      new THREE.Color('#1f7a4c'),
      new THREE.Color('#4f2d1f'),
      new THREE.Color('#3b7a9e'),
      new THREE.Color('#1d2e4c'),
    ];

    const archPillarL = new THREE.CylinderGeometry(0.28, 0.34, 5.4, 10);
    archPillarL.translate(-4.6, 2.7, 0);
    const archPillarR = new THREE.CylinderGeometry(0.28, 0.34, 5.4, 10);
    archPillarR.translate(4.6, 2.7, 0);
    const archBeamTop = new THREE.BoxGeometry(11.6, 0.44, 0.48);
    archBeamTop.translate(0, 5.35, 0);
    const archBeamLow = new THREE.BoxGeometry(10.0, 0.24, 0.28);
    archBeamLow.translate(0, 4.45, 0);
    const archGeo = mergeNormalizedParts([archPillarL, archPillarR, archBeamTop, archBeamLow], true);

    const archPlinthParts: THREE.BufferGeometry[] = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < archCoords.length; i++) {
      const [ax, az, rotY] = archCoords[i];
      const ay = getWindChimeSanctuaryHeight(ax, az);
      dummy.position.set(ax, ay, az);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      archMatrices.push(dummy.matrix.clone());

      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      for (const pxOff of [-4.6, 4.6]) {
        const plinth = new THREE.CylinderGeometry(0.46, 0.56, 0.56, 8);
        plinth.translate(ax + pxOff * cosR, ay + 0.28, az - pxOff * sinR);
        archPlinthParts.push(plinth);
      }

      for (let c = 0; c < 9; c++) {
        const localX = -3.8 + c * 0.95;
        dummy.position.set(ax + localX * cosR, ay + 4.18, az - localX * sinR);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.setScalar(1.38);
        dummy.updateMatrix();
        furinBellMatrices.push(dummy.matrix.clone());
        furinColors.push(furinPalette[(i + c) % furinPalette.length]);
      }
    }

    const archPlinthMesh = new THREE.Mesh(mergeNormalizedParts(archPlinthParts, true), stoneMat);
    archPlinthMesh.name = 'PlazaArchStonePlinths';
    group.add(archPlinthMesh);

    const archInst = new THREE.InstancedMesh(archGeo, vermilionMat, archMatrices.length);
    archInst.name = 'PlazaWindChimeArches';
    for (let i = 0; i < archMatrices.length; i++) archInst.setMatrixAt(i, archMatrices[i]);
    archInst.instanceMatrix.needsUpdate = true;
    group.add(archInst);

    const furinBellMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      bumpMap: tex.furinIron.bumpMap,
      bumpScale: 0.02,
      roughnessMap: tex.furinIron.roughnessMap,
      metalness: 0.58,
      roughness: 0.4,
    });
    const furinBellInst = new THREE.InstancedMesh(
      this.createFurinBellGeometry('ribbed'),
      furinBellMat,
      furinBellMatrices.length,
    );
    furinBellInst.name = 'CentralFurinChimeBells';
    for (let i = 0; i < furinBellMatrices.length; i++) {
      furinBellInst.setMatrixAt(i, furinBellMatrices[i]);
      furinBellInst.setColorAt(i, furinColors[i]);
    }
    furinBellInst.instanceMatrix.needsUpdate = true;
    if (furinBellInst.instanceColor) furinBellInst.instanceColor.needsUpdate = true;
    group.add(furinBellInst);

    const furinRibbonMat = new THREE.MeshStandardMaterial({
      map: tex.tanzakuPink,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    const furinRibbonInst = new THREE.InstancedMesh(
      this.createFurinRibbonGeometry(),
      furinRibbonMat,
      furinBellMatrices.length,
    );
    furinRibbonInst.name = 'CentralFurinTanzakuRibbons';
    for (let i = 0; i < furinBellMatrices.length; i++) {
      furinRibbonInst.setMatrixAt(i, furinBellMatrices[i]);
      furinRibbonInst.setColorAt(i, furinColors[i].clone().lerp(new THREE.Color('#ffffff'), 0.65));
    }
    furinRibbonInst.instanceMatrix.needsUpdate = true;
    if (furinRibbonInst.instanceColor) furinRibbonInst.instanceColor.needsUpdate = true;
    group.add(furinRibbonInst);

    this.registerChimeSway(furinBellInst, furinBellMatrices, 0.08, 0.2, 0, 0);
    this.registerChimeSway(furinRibbonInst, furinBellMatrices, 0.22, 0.2, 0, 0);

    this.scene.add(group);
  }

  /**
   * Builds the Spawn Ceremonial Forecourt (guardian stone Tōrō lanterns + stepped welcome threshold),
   * an instanced ring of floating Sakura Petal Water Drifts around the Mirror Koi Pond shoreline,
   * and pre-seeds 14 drifting glowing Tōrō Nagashi lotus lanterns circling the Hero Sakura Island.
   */
  private buildSpawnForecourtAndPondReflections(
    stonePbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void {
    const tex = this.texPack!;
    const rand = mulberry32(99123);

    // 1. Spawn Ceremonial Forecourt guiding the eye down x=0 into the Furin Komichi tunnel & Mirror Koi Pond
    const forecourt = new THREE.Group();
    forecourt.name = 'SpawnCeremonialForecourt';

    const stoneParts: THREE.BufferGeometry[] = [];
    const bronzeParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    const pushG = (
      arr: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      x: number,
      y: number,
      z: number,
    ) => {
      geo.translate(x, y, z);
      arr.push(geo);
    };

    // Twin pairs of carved granite guardian Tōrō lanterns flanking spawn (z=39.5 & z=49.5)
    const guardianSpots: Array<[number, number]> = [
      [-5.2, 39.5],
      [5.2, 39.5],
      [-6.4, 49.5],
      [6.4, 49.5],
    ];
    for (const [lx, lz] of guardianSpots) {
      const ly = getWindChimeSanctuaryHeight(lx, lz);
      pushG(stoneParts, new THREE.CylinderGeometry(0.56, 0.68, 0.28, 6), lx, ly + 0.14, lz);
      pushG(stoneParts, new THREE.CylinderGeometry(0.20, 0.26, 1.38, 8), lx, ly + 0.96, lz);
      pushG(stoneParts, new THREE.CylinderGeometry(0.46, 0.28, 0.22, 6), lx, ly + 1.74, lz);
      for (let c = 0; c < 4; c++) {
        const ang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
        pushG(
          stoneParts,
          new THREE.BoxGeometry(0.07, 0.44, 0.07),
          lx + Math.cos(ang) * 0.22,
          ly + 2.08,
          lz + Math.sin(ang) * 0.22,
        );
      }
      pushG(glowParts, new THREE.BoxGeometry(0.32, 0.36, 0.32), lx, ly + 2.08, lz);
      pushG(bronzeParts, new THREE.ConeGeometry(0.66, 0.36, 6), lx, ly + 2.48, lz);
      pushG(bronzeParts, new THREE.SphereGeometry(0.10, 8, 6), lx, ly + 2.72, lz);
    }

    // Broad stepped granite welcome threshold paving stones at spawn (z = 41..48)
    for (let s = 0; s < 5; s++) {
      const sz = 41.2 + s * 1.65;
      const sy = getWindChimeSanctuaryHeight(0, sz);
      pushG(stoneParts, new THREE.BoxGeometry(4.6 + (s % 2) * 0.45, 0.14, 1.25), 0, sy + 0.04, sz);
    }

    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#cbc5b8',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.86,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#48524a',
      metalness: 0.45,
      roughness: 0.48,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: '#fff2cc',
      emissive: new THREE.Color('#ffaa44'),
      emissiveIntensity: 1.85,
      roughness: 0.42,
    });
    this.heroEmissiveLanternMaterials.push(lanternGlowMat);

    const sMesh = new THREE.Mesh(mergeNormalizedParts(stoneParts, true), stoneMat);
    sMesh.name = 'ForecourtStoneLanternsAndSteps';
    sMesh.castShadow = true;
    sMesh.receiveShadow = true;
    const bMesh = new THREE.Mesh(mergeNormalizedParts(bronzeParts, true), bronzeMat);
    bMesh.name = 'ForecourtLanternCaps';
    bMesh.castShadow = true;
    const gMesh = new THREE.Mesh(mergeNormalizedParts(glowParts, true), lanternGlowMat);
    gMesh.name = 'ForecourtLanternGlowCores';
    forecourt.add(sMesh, bMesh, gMesh);

    // Grounded dark contact AO discs under the 4 guardian forecourt Tōrō lanterns
    const guardianAoGeo = new THREE.PlaneGeometry(2.6, 2.6);
    guardianAoGeo.rotateX(-Math.PI / 2);
    const guardianAoMat = new THREE.MeshBasicMaterial({
      map: tex.contactShadowDisc,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    for (const [lx, lz] of guardianSpots) {
      const ly = getWindChimeSanctuaryHeight(lx, lz);
      const ao = new THREE.Mesh(guardianAoGeo, guardianAoMat);
      ao.name = 'ForecourtGuardianContactAO';
      ao.position.set(lx, ly + 0.02, lz);
      forecourt.add(ao);
    }
    this.scene.add(forecourt);

    // 2. Instanced Ring of 150 Floating Sakura Petal Drifts on the Mirror Koi Pond (1 draw call)
    const petalDriftCount = 150;
    const petalGeo = new THREE.PlaneGeometry(0.58, 0.58);
    petalGeo.rotateX(-Math.PI / 2);
    const petalDriftMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.sakuraBlossomSpray,
      alphaTest: 0.34,
      emissive: '#5e283b',
      emissiveIntensity: 0.22,
      roughness: 0.55,
    });
    const petalInst = new THREE.InstancedMesh(petalGeo, petalDriftMat, petalDriftCount);
    petalInst.name = 'MirrorPondPetalDrifts';
    const pDummy = new THREE.Object3D();
    const petalCols = [
      new THREE.Color('#fff1f5'),
      new THREE.Color('#ffc4da'),
      new THREE.Color('#f79ebc'),
    ];
    for (let i = 0; i < petalDriftCount; i++) {
      const ang = (i / petalDriftCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const rad = 15.2 + Math.pow(rand(), 0.75) * 18.0;
      const px = Math.cos(ang) * rad;
      const pz = -24 + Math.sin(ang) * rad;
      pDummy.position.set(px, WIND_CHIME_WATER_LEVEL + 0.032 + (i % 3) * 0.004, pz);
      pDummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const sc = 0.45 + rand() * 0.5;
      pDummy.scale.set(sc, 1, sc);
      pDummy.updateMatrix();
      petalInst.setMatrixAt(i, pDummy.matrix);
      petalInst.setColorAt(i, petalCols[i % petalCols.length]);
    }
    petalInst.instanceMatrix.needsUpdate = true;
    if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
    petalInst.matrixAutoUpdate = false;
    this.scene.add(petalInst);

    // 3. Pre-seed 14 Drifting Glowing Tōrō Nagashi Floating Lotus Lanterns on the Mirror Koi Pond
    const sharedBaseGeo = new THREE.BoxGeometry(0.58, 0.07, 0.58);
    const sharedLotusGeo = new THREE.CylinderGeometry(0.46, 0.34, 0.09, 8);
    const sharedShadeGeo = new THREE.BoxGeometry(0.38, 0.46, 0.38);
    const sharedCapGeo = new THREE.BoxGeometry(0.46, 0.045, 0.46);
    const sharedWoodMat = new THREE.MeshStandardMaterial({
      color: '#5c3a24',
      map: timberPbr.map,
      roughness: 0.82,
    });
    const sharedLotusMat = new THREE.MeshStandardMaterial({
      color: '#ffd1e0',
      emissive: '#ff8cb4',
      emissiveIntensity: 0.32,
      roughness: 0.58,
    });
    const sharedCapMat = new THREE.MeshStandardMaterial({ color: '#46291a', roughness: 0.80 });
    const sharedReflGeo = new THREE.CircleGeometry(1.55, 16);
    sharedReflGeo.rotateX(-Math.PI / 2);
    this.pondLanternReflMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffbe6a'),
      transparent: true,
      opacity: 0.30,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Front-left & front-right mirror pond coves biased first so warm floating lanterns glow beside the bridge arch on frame 1!
    const preSeedAngles = [
      Math.PI * 0.24,
      Math.PI * 0.32,
      Math.PI * 0.39,
      Math.PI * 0.61,
      Math.PI * 0.68,
      Math.PI * 0.76,
    ];
    const preSeedCount = 18;
    for (let i = 0; i < preSeedCount; i++) {
      const angle =
        i < preSeedAngles.length
          ? preSeedAngles[i]
          : (i / preSeedCount) * Math.PI * 2 + 0.28;
      const radius = i < preSeedAngles.length ? 21.0 + (i % 3) * 3.1 : 19.2 + (i % 4) * 3.3;
      const lx = Math.cos(angle) * radius;
      const lz = -24 + Math.sin(angle) * radius;
      const ly = WIND_CHIME_WATER_LEVEL + 0.04;

      const lantern = new THREE.Group();
      lantern.name = `AmbientToroNagashi_${i + 1}`;
      lantern.position.set(lx, ly, lz);

      const baseMesh = new THREE.Mesh(sharedBaseGeo, sharedWoodMat);
      baseMesh.position.y = 0.035;
      lantern.add(baseMesh);

      const lotusMesh = new THREE.Mesh(sharedLotusGeo, sharedLotusMat);
      lotusMesh.position.y = 0.09;
      lantern.add(lotusMesh);

      const shadeMesh = new THREE.Mesh(sharedShadeGeo, lanternGlowMat);
      shadeMesh.position.y = 0.33;
      lantern.add(shadeMesh);

      const capMesh = new THREE.Mesh(sharedCapGeo, sharedCapMat);
      capMesh.position.y = 0.57;
      lantern.add(capMesh);

      // Orbit-locked water reflection shimmer disc directly beneath each floating lantern
      const reflMesh = new THREE.Mesh(sharedReflGeo, this.pondLanternReflMat);
      reflMesh.position.y = -0.016;
      lantern.add(reflMesh);

      this.scene.add(lantern);
      this.pondLanterns.push({
        group: lantern,
        angle,
        radius,
        speed: 0.028 + (i % 3) * 0.006,
        phase: i * 1.15,
      });
    }

    // 4. Curved Pond Stepping-Stone (Sawatari-ishi) Water-Walk Arcs along West & East Mirror Koi Pond (1 merged mesh)
    const stepStoneParts: THREE.BufferGeometry[] = [];
    const arcAngles = [
      // West stepping-stone arc
      Math.PI * 0.72, Math.PI * 0.79, Math.PI * 0.86, Math.PI * 0.93, Math.PI * 1.00,
      Math.PI * 1.07, Math.PI * 1.14, Math.PI * 1.21, Math.PI * 1.28,
      // East stepping-stone arc
      -Math.PI * 0.28, -Math.PI * 0.21, -Math.PI * 0.14, -Math.PI * 0.07, 0.0,
      Math.PI * 0.07, Math.PI * 0.14, Math.PI * 0.21, Math.PI * 0.28,
    ];
    arcAngles.forEach((ang, idx) => {
      const rad = 25.5 + Math.sin(idx * 1.15) * 1.35;
      const sx = Math.cos(ang) * rad;
      const sz = -24 + Math.sin(ang) * rad;
      const slabR = 0.78 + (idx % 3) * 0.14;
      const slab = new THREE.CylinderGeometry(slabR, slabR * 1.12, 0.72, 7);
      slab.rotateY(idx * 0.85);
      slab.translate(sx, WIND_CHIME_WATER_LEVEL - 0.26, sz);
      stepStoneParts.push(slab);
    });
    const stepStoneMesh = new THREE.Mesh(mergeNormalizedParts(stepStoneParts, true), stoneMat);
    stepStoneMesh.name = 'MirrorPondSteppingStones';
    this.scene.add(stepStoneMesh);

    // 5. Twinkling Furin Chime Sun-Shimmer & Blossom Glint Field (1 draw call)
    const glintCount = 120;
    const glintPos = new Float32Array(glintCount * 3);
    const glintPhase = new Float32Array(glintCount);
    for (let i = 0; i < glintCount; i++) {
      if (i < 60) {
        // Along Furin Komichi chime tunnel corridor (z = 12..52)
        glintPos[i * 3] = (rand() - 0.5) * 7.6;
        glintPos[i * 3 + 1] = 2.6 + rand() * 2.8;
        glintPos[i * 3 + 2] = 12.0 + rand() * 40.0;
      } else {
        // Encircling Hero Sakura crown & branch furin bells at (0, -24)
        const ang = rand() * Math.PI * 2;
        const rad = 3.2 + rand() * 11.5;
        glintPos[i * 3] = Math.cos(ang) * rad;
        glintPos[i * 3 + 1] = 3.2 + rand() * 9.5;
        glintPos[i * 3 + 2] = -24.0 + Math.sin(ang) * rad;
      }
      glintPhase[i] = rand() * Math.PI * 2;
    }
    const glintGeo = new THREE.BufferGeometry();
    glintGeo.setAttribute('position', new THREE.BufferAttribute(glintPos, 3));
    glintGeo.setAttribute('aPhase', new THREE.BufferAttribute(glintPhase, 1));
    this.chimeShimmerMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uMood: { value: 1.0 },
        uNightAmount: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        varying float vTwinkle;
        void main() {
          vec3 p = position;
          p.y += sin(uTime * 1.15 + aPhase) * 0.22;
          p.x += cos(uTime * 0.85 + aPhase * 1.3) * 0.16;
          vTwinkle = 0.5 + 0.5 * sin(uTime * 3.4 + aPhase * 2.7);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((36.0 + 26.0 * vTwinkle) / max(1.0, -mv.z), 2.0, 14.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uNightAmount;
        varying float vTwinkle;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c) * 2.0;
          if (d > 1.0) discard;
          float star = exp(-d * d * 4.5);
          vec3 warmCol = mix(vec3(1.0, 0.90, 0.72), vec3(1.0, 0.78, 0.92), uNightAmount * 0.45);
          gl_FragColor = vec4(warmCol, star * (0.35 + 0.55 * vTwinkle));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glintPts = new THREE.Points(glintGeo, this.chimeShimmerMaterial);
    glintPts.name = 'WindChimeShimmerGlints';
    this.scene.add(glintPts);

    // 6. Instanced Golden Lakeside Stone-Lantern Reflection Shimmers on Mirror Koi Pond (1 draw call)
    const reflCount = 8;
    const reflInst = new THREE.InstancedMesh(sharedReflGeo, this.pondLanternReflMat, reflCount);
    reflInst.name = 'MirrorPondLanternReflections';
    const rDummy = new THREE.Object3D();
    for (let i = 0; i < reflCount; i++) {
      const ang = (i / reflCount) * Math.PI * 2 + 0.14;
      const rad = 33.8 + (i % 3) * 1.4;
      rDummy.position.set(
        Math.cos(ang) * rad,
        WIND_CHIME_WATER_LEVEL + 0.024,
        -24 + Math.sin(ang) * rad,
      );
      const sc = 1.15 + (i % 2) * 0.25;
      rDummy.scale.set(sc, 1, sc * 1.25);
      rDummy.rotation.set(0, ang, 0);
      rDummy.updateMatrix();
      reflInst.setMatrixAt(i, rDummy.matrix);
    }
    reflInst.instanceMatrix.needsUpdate = true;
    reflInst.matrixAutoUpdate = false;
    this.scene.add(reflInst);

    // 7. Twin Monumental East & West Ridge Ceremonial Torii Gates framing the central basin from +35m..+60m views
    const toriiGroup = new THREE.Group();
    toriiGroup.name = 'RidgeCeremonialToriiGates';
    const toriiRedParts: THREE.BufferGeometry[] = [];
    const toriiCapParts: THREE.BufferGeometry[] = [];
    const toriiSpecs: Array<{ x: number; z: number; yaw: number }> = [
      { x: 92, z: -24, yaw: Math.PI * 0.5 },
      { x: -92, z: -24, yaw: -Math.PI * 0.5 },
    ];
    for (const ts of toriiSpecs) {
      const ty = getWindChimeSanctuaryHeight(ts.x, ts.z);
      const tMat = new THREE.Matrix4().compose(
        new THREE.Vector3(ts.x, ty, ts.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ts.yaw, 0)),
        new THREE.Vector3(1, 1, 1),
      );
      const pushTorii = (arr: THREE.BufferGeometry[], g: THREE.BufferGeometry, lx: number, ly: number, lz: number, rz = 0) => {
        if (rz !== 0) g.rotateZ(rz);
        g.translate(lx, ly, lz);
        g.applyMatrix4(tMat);
        arr.push(g);
      };
      // Tapered inward-battered vermilion pillars + tie-beam (nuki) + upper lintel (shimaki)
      for (const side of [-1, 1]) {
        pushTorii(toriiRedParts, new THREE.CylinderGeometry(0.32, 0.42, 7.6, 10), side * 3.1, 3.7, 0, side * 0.035);
        pushTorii(toriiCapParts, new THREE.CylinderGeometry(0.52, 0.62, 0.72, 8), side * 3.22, 0.28, 0);
      }
      pushTorii(toriiRedParts, new THREE.BoxGeometry(8.2, 0.36, 0.38), 0, 6.1, 0);
      pushTorii(toriiRedParts, new THREE.BoxGeometry(8.8, 0.42, 0.52), 0, 7.35, 0);
      pushTorii(toriiRedParts, new THREE.BoxGeometry(0.62, 1.15, 0.34), 0, 6.72, 0);
      // Curved upturned dark-slate kasagi roof cap
      pushTorii(toriiCapParts, new THREE.BoxGeometry(9.6, 0.24, 0.72), 0, 7.72, 0);
      pushTorii(toriiCapParts, new THREE.BoxGeometry(2.0, 0.22, 0.74), -4.65, 7.90, 0, -0.18);
      pushTorii(toriiCapParts, new THREE.BoxGeometry(2.0, 0.22, 0.74), 4.65, 7.90, 0, 0.18);
    }
    const toriiVermilionMat = new THREE.MeshStandardMaterial({
      color: '#b22c20',
      normalMap: timberPbr.normalMap,
      roughness: 0.52,
    });
    const toriiSlateMat = new THREE.MeshStandardMaterial({
      color: '#2c343d',
      roughness: 0.78,
    });
    const redMesh = new THREE.Mesh(mergeNormalizedParts(toriiRedParts, true), toriiVermilionMat);
    redMesh.name = 'RidgeToriiVermilionFrames';
    const capMesh = new THREE.Mesh(mergeNormalizedParts(toriiCapParts, true), toriiSlateMat);
    capMesh.name = 'RidgeToriiSlateCaps';
    toriiGroup.add(redMesh, capMesh);
    this.scene.add(toriiGroup);
  }

  private buildZenTemplePagodaDistrict(
    stonePbr: PbrTextureSet,
    roofPbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'ZenTemplePagodaDistrict';
    const centerZ = -420;
    const groundY = getWindChimeSanctuaryHeight(0, centerZ);

    const templeStoneMat = new THREE.MeshStandardMaterial({
      color: '#ccc4b6',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.85,
    });
    const vermilionMat = new THREE.MeshStandardMaterial({
      color: '#9e2820',
      normalMap: timberPbr.normalMap,
      roughness: 0.54,
    });
    const darkRoofMat = new THREE.MeshStandardMaterial({
      color: '#2e3846',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughnessMap: roofPbr.roughnessMap,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const bronzeGoldMat = new THREE.MeshStandardMaterial({
      map: tex.bronzePagoda.map,
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.022,
      roughnessMap: tex.bronzePagoda.roughnessMap,
      metalness: 0.88,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });
    const gravelMat = new THREE.MeshStandardMaterial({ color: '#ddd8ce', roughness: 0.94 });

    // 1. Grand 5-Tier Solid Curved-Eave Pagoda ("Chùa Cổ Thanh Tịnh")
    const pagoda = new THREE.Group();
    pagoda.name = 'MainZenPagoda';
    pagoda.position.set(0, groundY, centerZ);

    const stepTier = new THREE.Mesh(new THREE.BoxGeometry(33, 1.0, 33), templeStoneMat);
    stepTier.position.y = 0.5;
    pagoda.add(stepTier);

    const podium = new THREE.Mesh(new THREE.BoxGeometry(27, 2.2, 27), templeStoneMat);
    podium.position.y = 1.6;
    pagoda.add(podium);

    const shojiGlowMat = new THREE.MeshStandardMaterial({
      color: '#e6c280',
      emissive: '#b56a24',
      emissiveIntensity: 0.24,
      roughness: 0.62,
    });
    const darkTimberMat = new THREE.MeshStandardMaterial({
      color: '#3a2216',
      map: timberPbr.map,
      roughness: 0.78,
    });

    let curY = 2.7;
    for (let tier = 0; tier < 5; tier++) {
      const span = 17.5 - tier * 2.5;
      const storyH = 3.9 - tier * 0.26;

      const core = new THREE.Mesh(new THREE.BoxGeometry(span, storyH, span), vermilionMat);
      core.position.y = curY + storyH * 0.5;
      pagoda.add(core);

      // Corner dark timber pilasters + glowing shoji window panels + kumiko lattice muntins
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.48, storyH, 0.48), darkTimberMat);
          pilaster.position.set(sx * span * 0.49, curY + storyH * 0.5, sz * span * 0.49);
          pagoda.add(pilaster);
        }
      }
      const winW = span * 0.45;
      const winH = storyH * 0.54;
      const winCenterY = curY + storyH * 0.5;
      const shojiF = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, span + 0.08), shojiGlowMat);
      shojiF.position.y = winCenterY;
      const shojiS = new THREE.Mesh(new THREE.BoxGeometry(span + 0.08, winH, winW), shojiGlowMat);
      shojiS.position.y = winCenterY;
      pagoda.add(shojiF, shojiS);

      // Wooden lattice kumiko muntin bars over every glowing shoji screen (zero plain white rectangles!)
      for (const frac of [-0.25, 0, 0.25]) {
        const vBarF = new THREE.Mesh(new THREE.BoxGeometry(0.14, winH + 0.06, span + 0.16), darkTimberMat);
        vBarF.position.set(frac * winW, winCenterY, 0);
        const vBarS = new THREE.Mesh(new THREE.BoxGeometry(span + 0.16, winH + 0.06, 0.14), darkTimberMat);
        vBarS.position.set(0, winCenterY, frac * winW);
        pagoda.add(vBarF, vBarS);
      }
      for (const yFrac of [-0.28, 0.28]) {
        const hBarF = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.12, 0.14, span + 0.16), darkTimberMat);
        hBarF.position.set(0, winCenterY + yFrac * winH, 0);
        const hBarS = new THREE.Mesh(new THREE.BoxGeometry(span + 0.16, 0.14, winW + 0.12), darkTimberMat);
        hBarS.position.set(0, winCenterY + yFrac * winH, 0);
        pagoda.add(hBarF, hBarS);
      }

      const balconyRail = new THREE.Mesh(
        new THREE.BoxGeometry(span + 1.8, 0.55, span + 1.8),
        darkTimberMat,
      );
      balconyRail.position.y = curY + 0.32;
      pagoda.add(balconyRail);

      const roofGeo = this.createSolidPagodaRoofGeometry(
        span + 6.8 - tier * 0.45,
        span + 6.8 - tier * 0.45,
        span * 0.52,
        span * 0.52,
        2.15,
        0.58,
        0.26,
        6,
        6,
      );
      const roofMesh = new THREE.Mesh(roofGeo, darkRoofMat);
      roofMesh.position.y = curY + storyH - 0.1;
      pagoda.add(roofMesh);

      curY += storyH + 1.0;
    }

    const spireMat = new THREE.MeshStandardMaterial({
      color: '#ebd078',
      map: tex.bronzePagoda.map,
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.03,
      metalness: 0.84,
      roughness: 0.18,
      envMapIntensity: 1.45,
    });
    const spireFinial = createLotusFinialParts(0, curY + 1.15, 0, 2.8);
    pagoda.add(new THREE.Mesh(mergeNormalizedParts(spireFinial, true), spireMat));
    group.add(pagoda);

    // Flanking Sanctuary Courtyard Multi-Tier Japanese Black Pines & Weathered Stone Lanterns
    const courtyardPineBarkMat = new THREE.MeshStandardMaterial({ color: '#473022', roughness: 0.92 });
    const courtyardPineLeafMat = new THREE.MeshStandardMaterial({
      color: '#2a5f2e',
      map: tex.bambooLeafSpray,
      alphaTest: 0.26,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    const pineTopGeo = createBotanicalCanopyCardClusterGeometry(6.8, 3.8, 5.8);
    const pineMidGeo = createBotanicalCanopyCardClusterGeometry(8.2, 3.4, 3.9);
    const pineLowGeo = createBotanicalCanopyCardClusterGeometry(5.6, 2.8, 2.5);
    const mergedPineCanopy = mergeNormalizedParts([pineTopGeo, pineMidGeo, pineLowGeo], true);
    const pineOffsets = [
      [-17, -14],
      [17, -14],
      [-28, 4],
      [23, 6],
      [-31, 14],
      [18, 24],
      [-32, 34],
      [28, 36],
    ];
    const pinePlanterParts: THREE.BufferGeometry[] = [];
    const pineSoilParts: THREE.BufferGeometry[] = [];
    for (const [pxOff, pzOff] of pineOffsets) {
      const tx = pxOff;
      const tz = centerZ + pzOff;
      const ty = getWindChimeSanctuaryHeight(tx, tz);
      const tMain = new THREE.CylinderGeometry(0.24, 0.48, 5.4, 8);
      tMain.translate(0, 2.7, 0);
      const tBranch = new THREE.CylinderGeometry(0.12, 0.22, 3.2, 6);
      tBranch.rotateZ(pxOff > 0 ? 0.55 : -0.55);
      tBranch.translate(pxOff > 0 ? -1.1 : 1.1, 3.8, 0);
      const trunkMesh = new THREE.Mesh(mergeNormalizedParts([tMain, tBranch], true), courtyardPineBarkMat);
      trunkMesh.position.set(tx, ty + 0.18, tz);
      const foliage = new THREE.Mesh(mergedPineCanopy, courtyardPineLeafMat);
      foliage.position.set(tx, ty + 0.18, tz);
      foliage.rotation.y = (pxOff + pzOff) * 0.35;
      group.add(trunkMesh, foliage);

      // Carved Mikage-ishi circular stone planter & mossy bed beneath each courtyard pine
      const planterRim = new THREE.CylinderGeometry(1.45, 1.62, 0.42, 10);
      planterRim.translate(tx, ty + 0.21, tz);
      pinePlanterParts.push(planterRim);
      const mossBed = new THREE.CylinderGeometry(1.28, 1.32, 0.46, 10);
      mossBed.translate(tx, ty + 0.23, tz);
      pineSoilParts.push(mossBed);
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(pinePlanterParts, true), templeStoneMat));
    const pineMossMat = new THREE.MeshStandardMaterial({ color: '#355c33', roughness: 0.92 });
    group.add(new THREE.Mesh(mergeNormalizedParts(pineSoilParts, true), pineMossMat));

    // 2. Sculpted Bronze Incense Tripod + Rising Smoke offset to side courtyard (keeps center chime clean)
    const tripodParts = createBronzeIncenseTripodParts(5.4, groundY, centerZ + 28, 1.45);
    if (tripodParts.limestoneParts.length) {
      group.add(new THREE.Mesh(mergeNormalizedParts(tripodParts.limestoneParts, true), templeStoneMat));
    }
    if (tripodParts.bronzeParts.length) {
      group.add(new THREE.Mesh(mergeNormalizedParts(tripodParts.bronzeParts, true), bronzeGoldMat));
    }
    if (tripodParts.goldParts.length) {
      group.add(new THREE.Mesh(mergeNormalizedParts(tripodParts.goldParts, true), bronzeGoldMat));
    }
    this.incenseSmoke = createIncenseSmokeSystem([
      { x: 5.4, y: tripodParts.smokeY, z: centerZ + 28, scale: 1.1 },
    ]);
    this.scene.add(this.incenseSmoke.mesh);

    // 3. Hero Bronze Dragon Pagoda Wind Chimes Showcase Arch right at Temple Entrance (Ref Image 2)
    const heroArchGroup = new THREE.Group();
    const archY = groundY;
    const archZ = centerZ + 38;
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.9, 10), vermilionMat);
    postL.position.set(-2.9, archY + 2.45, archZ);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.9, 10), vermilionMat);
    postR.position.set(2.9, archY + 2.45, archZ);
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.34, 0.38), vermilionMat);
    crossBeam.position.set(0, archY + 4.85, archZ);
    heroArchGroup.add(postL, postR, crossBeam);

    // Mikage-ishi stone plinth collars under Hero Arch & Rack posts
    const templeGatePlinths: THREE.BufferGeometry[] = [];
    for (const gx of [-2.9, 2.9]) {
      const pBase = new THREE.CylinderGeometry(0.46, 0.56, 0.54, 8);
      pBase.translate(gx, archY + 0.27, archZ);
      templeGatePlinths.push(pBase);
    }
    for (const rx of [-33, -23, 23, 33]) {
      const rBase = new THREE.CylinderGeometry(0.44, 0.52, 0.5, 8);
      rBase.translate(rx, groundY + 0.25, centerZ + 32);
      templeGatePlinths.push(rBase);
    }
    heroArchGroup.add(new THREE.Mesh(mergeNormalizedParts(templeGatePlinths, true), templeStoneMat));

    for (let h = -1; h <= 1; h++) {
      const heroChime = this.buildHeroBronzeDragonChimeGroup(h === 0 ? 1.38 : 1.05);
      heroChime.position.set(h * 1.75, archY + 3.92, archZ);
      heroArchGroup.add(heroChime);
      this.heroAnimatedPivots.push({ pivot: heroChime, phase: 1.5 + h * 0.8, amp: 0.06 });
    }
    group.add(heroArchGroup);

    // 4. Instanced Bronze Dragon Pagoda Chimes on Pagoda Eaves & Flanking Racks
    const chimeRacks = new THREE.Group();
    const beamGeo = new THREE.BoxGeometry(12, 0.35, 0.35);
    const postGeo = new THREE.CylinderGeometry(0.24, 0.28, 4.8, 10);
    const rackL = new THREE.Mesh(beamGeo, vermilionMat);
    rackL.position.set(-28, groundY + 4.4, centerZ + 32);
    const rackR = new THREE.Mesh(beamGeo, vermilionMat);
    rackR.position.set(28, groundY + 4.4, centerZ + 32);
    chimeRacks.add(rackL, rackR);
    for (const rx of [-33, -23, 23, 33]) {
      const p = new THREE.Mesh(postGeo, vermilionMat);
      p.position.set(rx, groundY + 2.4, centerZ + 32);
      chimeRacks.add(p);
    }
    group.add(chimeRacks);

    const bronzeChimeMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const eaveSpans = [
      { y: groundY + 6.8, r: 10.6 },
      { y: groundY + 11.8, r: 9.2 },
      { y: groundY + 16.4, r: 7.8 },
    ];
    for (const e of eaveSpans) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          dummy.position.set(sx * e.r, e.y, centerZ + sz * e.r);
          dummy.rotation.set(0, Math.atan2(sz, sx), 0);
          dummy.scale.setScalar(1.55);
          dummy.updateMatrix();
          bronzeChimeMatrices.push(dummy.matrix.clone());
        }
      }
    }
    for (const baseX of [-28, 28]) {
      for (let k = -3; k <= 3; k++) {
        dummy.position.set(baseX + k * 1.45, groundY + 3.9, centerZ + 32);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1.75);
        dummy.updateMatrix();
        bronzeChimeMatrices.push(dummy.matrix.clone());
      }
    }

    const bronzeChimeInst = new THREE.InstancedMesh(
      this.createBronzePagodaChimeGeometry(),
      bronzeGoldMat,
      bronzeChimeMatrices.length,
    );
    bronzeChimeInst.name = 'BronzePagodaWindChimes';
    for (let i = 0; i < bronzeChimeMatrices.length; i++) {
      bronzeChimeInst.setMatrixAt(i, bronzeChimeMatrices[i]);
    }
    bronzeChimeInst.instanceMatrix.needsUpdate = true;
    group.add(bronzeChimeInst);
    this.registerChimeSway(bronzeChimeInst, bronzeChimeMatrices, 0.065, 1.4, 0, centerZ);

    // 5. Temple Stone Tōrō Lanterns (Instanced)
    const lanternStem = new THREE.CylinderGeometry(0.32, 0.48, 1.6, 8);
    lanternStem.translate(0, 0.8, 0);
    const lanternBox = new THREE.BoxGeometry(0.65, 0.65, 0.65);
    lanternBox.translate(0, 1.9, 0);
    const lanternRoof = this.createSolidPagodaRoofGeometry(1.4, 1.4, 0.2, 0.2, 0.55, 0.14, 0.1, 4, 4);
    lanternRoof.translate(0, 2.24, 0);
    const lanternGeo = mergeNormalizedParts([lanternStem, lanternBox, lanternRoof], true);
    const lanternMatrices: THREE.Matrix4[] = [];
    for (let s = 0; s < 28; s++) {
      const side = s % 2 === 0 ? -12 : 12;
      const lz = centerZ + 70 + Math.floor(s / 2) * 14;
      const ly = getWindChimeSanctuaryHeight(side, lz);
      dummy.position.set(side, ly, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      lanternMatrices.push(dummy.matrix.clone());
    }
    const lanternInst = new THREE.InstancedMesh(lanternGeo, templeStoneMat, lanternMatrices.length);
    lanternInst.name = 'TempleStoneLanterns';
    for (let i = 0; i < lanternMatrices.length; i++) lanternInst.setMatrixAt(i, lanternMatrices[i]);
    lanternInst.instanceMatrix.needsUpdate = true;
    group.add(lanternInst);

    this.scene.add(group);
  }

  private buildCherryBlossomGardenDistrict(
    barkPbr: PbrTextureSet,
    roofPbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
    stonePbr: PbrTextureSet,
  ): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'CherryBlossomGardenDistrict';
    const rand = mulberry32(4602026);
    const cx = 460;
    const cz = -40;
    const dummy = new THREE.Object3D();

    // 1. 560+ Botanical Cherry Blossom Trees (Alpha-cutout Blossom Spray Cards — ZERO dodecahedrons!)
    const treeCount = 560;
    const trunkPart = new THREE.CylinderGeometry(0.24, 0.48, 4.4, 8);
    trunkPart.translate(0, 2.2, 0);
    const branchL = new THREE.CylinderGeometry(0.11, 0.20, 2.8, 7);
    branchL.rotateZ(0.58);
    branchL.translate(-0.85, 4.4, 0);
    const branchR = new THREE.CylinderGeometry(0.11, 0.20, 2.8, 7);
    branchR.rotateZ(-0.55);
    branchR.translate(0.9, 4.5, 0.25);
    const trunkGeo = mergeNormalizedParts([trunkPart, branchL, branchR], true);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: '#735b52',
      map: tex.sakuraBark.map,
      normalMap: tex.sakuraBark.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: tex.sakuraBark.roughnessMap,
      roughness: 0.9,
    });

    const canopyGeo = createBotanicalCanopyCardClusterGeometry(5.6, 3.8, 5.5);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.sakuraBlossomSpray,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      emissive: '#4d1f2b',
      emissiveIntensity: 0.16,
      roughness: 0.65,
    });
    canopyMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        float sssMask = smoothstep(0.18, 0.82, gl_FragColor.r);
        gl_FragColor.rgb += vec3(0.28, 0.12, 0.14) * sssMask;
        #include <dithering_fragment>
        `,
      );
    };

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    trunkInst.name = 'SakuraTreeTrunks';
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    canopyInst.name = 'SakuraCanopies';

    const blossomTintPalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#ffe8f1'),
      new THREE.Color('#ffd9e8'),
      new THREE.Color('#fff5f8'),
    ];

    let placed = 0;
    let guard = 0;
    while (placed < treeCount && guard < 2400) {
      guard++;
      const angle = rand() * Math.PI * 2;
      const rad = 18 + Math.sqrt(rand()) * 215;
      const tx = cx + Math.cos(angle) * rad;
      const tz = cz + Math.sin(angle) * rad;
      if (Math.hypot(tx - cx, tz - cz) < 26) continue;
      if (Math.abs(tz - cz) < 8 && tx < cx) continue;

      const ty = getWindChimeSanctuaryHeight(tx, tz);
      const scale = 0.78 + rand() * 0.78;
      dummy.position.set(tx, ty - 0.15, tz);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      dummy.scale.set(scale * (0.9 + rand() * 0.25), scale, scale * (0.9 + rand() * 0.25));
      dummy.updateMatrix();
      trunkInst.setMatrixAt(placed, dummy.matrix);
      dummy.rotation.y += rand() * 1.4;
      dummy.scale.multiplyScalar(0.92 + rand() * 0.28);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(placed, dummy.matrix);
      canopyInst.setColorAt(placed, blossomTintPalette[placed % blossomTintPalette.length]);
      placed++;
    }
    trunkInst.count = placed;
    canopyInst.count = placed;
    trunkInst.matrixAutoUpdate = false;
    canopyInst.matrixAutoUpdate = false;
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, canopyInst);

    // 2. Detailed Curved-Roof Japanese Sakura Tea Pavilion + Eaves Rafters, Railings & Glowing Lanterns
    const pavY = getWindChimeSanctuaryHeight(cx, cz);
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#6b3e28',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughness: 0.72,
    });
    const darkEaveMat = new THREE.MeshStandardMaterial({
      color: '#3a2318',
      map: timberPbr.map,
      roughness: 0.78,
    });
    const pavRoofMat = new THREE.MeshStandardMaterial({
      color: '#2c3446',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughness: 0.58,
      side: THREE.DoubleSide,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: '#fff4d8',
      emissive: '#ffab44',
      emissiveIntensity: 1.15,
      roughness: 0.4,
    });

    const teaStep = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 9.6, 0.35, 6), woodMat);
    teaStep.position.set(cx, pavY + 0.17, cz);
    const teaDeck = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.4, 0.7, 6), woodMat);
    teaDeck.position.set(cx, pavY + 0.48, cz);
    const teaRoof = new THREE.Mesh(
      this.createSolidPagodaRoofGeometry(15.6, 15.6, 1.2, 1.2, 2.8, 0.52, 0.34, 8, 8),
      pavRoofMat,
    );
    teaRoof.position.set(cx, pavY + 4.5, cz);
    const teaFinial = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 1.05, 8),
      new THREE.MeshStandardMaterial({ color: '#c49638', metalness: 0.7, roughness: 0.28 }),
    );
    teaFinial.position.set(cx, pavY + 7.5, cz);
    const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.45, 12), woodMat);
    teaTable.position.set(cx, pavY + 1.05, cz);
    group.add(teaStep, teaDeck, teaRoof, teaFinial, teaTable);

    // Exposed underside timber eaves rafters sloping DOWNWARD along soffit (never piercing roof top!)
    const rafterParts: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 16; r++) {
      const ra = (r / 16) * Math.PI * 2;
      const rafter = new THREE.BoxGeometry(0.14, 0.16, 7.2);
      rafter.rotateX(0.28);
      rafter.rotateY(ra);
      rafter.translate(cx + Math.sin(ra) * 3.7, pavY + 5.05, cz + Math.cos(ra) * 3.7);
      rafterParts.push(rafter);
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(rafterParts, true), darkEaveMat));

    const cushionMat = new THREE.MeshStandardMaterial({ color: '#b83028', roughness: 0.82 });
    const ringBeamMat = darkEaveMat;
    for (let p = 0; p < 6; p++) {
      const pa = (p / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.2, 8), woodMat);
      col.position.set(cx + Math.cos(pa) * 5.8, pavY + 2.4, cz + Math.sin(pa) * 5.8);
      group.add(col);

      // Hanging warm glowing paper lantern inside each bay
      const lAngle = pa + Math.PI / 6;
      const lx = cx + Math.cos(lAngle) * 5.65;
      const lz = cz + Math.sin(lAngle) * 5.65;
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.48, 10), lanternGlowMat);
      lantern.position.set(lx, pavY + 3.85, lz);
      group.add(lantern);

      // Perimeter deck railings (leaving 2 opposite entry bays open)
      if (p % 3 !== 0) {
        const nextA = ((p + 1) / 6) * Math.PI * 2;
        const mx = cx + (Math.cos(pa) + Math.cos(nextA)) * 2.9;
        const mz = cz + (Math.sin(pa) + Math.sin(nextA)) * 2.9;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 0.14), ringBeamMat);
        rail.position.set(mx, pavY + 1.55, mz);
        rail.rotation.y = -(pa + nextA) * 0.5;
        group.add(rail);
      }

      if (p < 4) {
        const ca = (p / 4) * Math.PI * 2 + Math.PI / 4;
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.95), cushionMat);
        cushion.position.set(cx + Math.cos(ca) * 2.3, pavY + 0.9, cz + Math.sin(ca) * 2.3);
        cushion.rotation.y = ca;
        group.add(cushion);
      }
    }

    // Winding spaced stone pavers with mottled granite texture & visible grassy seams (never flat paper ribbon)
    const stepperMat = new THREE.MeshStandardMaterial({
      color: '#a8a296',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.88,
    });
    const toroGraniteMat = new THREE.MeshStandardMaterial({
      color: '#7a7d75',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughness: 0.9,
    });
    const stepperParts: THREE.BufferGeometry[] = [];
    const toroParts: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 22; s++) {
      const a = (s / 22) * Math.PI * 2;
      const r = 10.6 + Math.sin(a * 3.0) * 1.9;
      const sx = cx + Math.cos(a) * r;
      const sz = cz + Math.sin(a) * r;
      const st = new THREE.CylinderGeometry(0.62, 0.68, 0.14, 9);
      st.translate(sx, getWindChimeSanctuaryHeight(sx, sz) + 0.03, sz);
      stepperParts.push(st);
    }
    const walkNodes: Array<[number, number]> = [];
    // Extended spaced foreground flagstone pavers leading toward Shot 5 approach
    for (let w = 0; w < 14; w++) {
      const t = w / 13;
      const wx = cx - 9.8 - t * 14.5 + Math.sin(t * Math.PI * 1.5) * 2.2;
      const wz = cz + 8.8 + t * 14.0 + Math.cos(t * Math.PI) * 1.2;
      walkNodes.push([wx, wz]);
      const rad = 0.56 + (w % 2) * 0.1;
      const st = new THREE.CylinderGeometry(rad, rad + 0.06, 0.14, 8);
      st.scale(1.12, 1.0, 0.92);
      st.rotateY((w * 0.7) % Math.PI);
      st.translate(wx, getWindChimeSanctuaryHeight(wx, wz) + 0.03, wz);
      stepperParts.push(st);
    }
    const isNearGardenWalk = (px: number, pz: number): boolean => {
      if (Math.hypot(px - cx, pz - cz) < 14.2) return true;
      for (const [wx, wz] of walkNodes) {
        if (Math.hypot(px - wx, pz - wz) < 3.6) return true;
      }
      return false;
    };
    // Watertight displaced mossy granite boulders using real stonePbr normal/roughness maps (zero smooth grey blobs!)
    const boulderParts: THREE.BufferGeometry[] = [];
    const mossCapParts: THREE.BufferGeometry[] = [];
    let bPlaced = 0;
    for (let b = 0; b < 140 && bPlaced < 34; b++) {
      const ba = rand() * Math.PI * 2;
      const brad = 13.8 + rand() * 34;
      const bx = cx + Math.cos(ba) * brad;
      const bz = cz + Math.sin(ba) * brad;
      if (isNearGardenWalk(bx, bz)) continue;
      const rSize = 0.52 + rand() * 0.42;
      const rock = new THREE.SphereGeometry(rSize, 12, 8);
      const rPos = rock.attributes.position;
      for (let vi = 0; vi < rPos.count; vi++) {
        const vx = rPos.getX(vi);
        const vy = rPos.getY(vi);
        const vz = rPos.getZ(vi);
        const len = Math.hypot(vx, vy, vz) || 1;
        const nx = vx / len;
        const ny = vy / len;
        const nz = vz / len;
        const disp =
          1.0 +
          0.22 * Math.sin(nx * 5.8 + b) * Math.cos(nz * 5.1 - b) +
          0.14 * Math.cos((ny + nx) * 8.2 + b * 0.7);
        rPos.setXYZ(vi, vx * disp * 1.35, vy * disp * 0.62, vz * disp * 1.15);
      }
      rock.computeVertexNormals();
      const ry = rand() * Math.PI * 2;
      rock.rotateY(ry);
      const by = getWindChimeSanctuaryHeight(bx, bz);
      rock.translate(bx, by + 0.1, bz);
      boulderParts.push(rock);

      // Soft sunken mossy turf mound nestled seamlessly around rock base (zero flat polygonal disc)
      const mossSkirt = new THREE.SphereGeometry(rSize * 1.18, 9, 6);
      mossSkirt.scale(1.25, 0.22, 1.1);
      mossSkirt.rotateY(ry);
      mossSkirt.translate(bx, by - 0.03, bz);
      mossCapParts.push(mossSkirt);
      bPlaced++;
    }
    if (boulderParts.length) {
      const boulderMat = new THREE.MeshStandardMaterial({
        color: '#888c7e',
        map: stonePbr.map,
        normalMap: stonePbr.normalMap,
        roughnessMap: stonePbr.roughnessMap,
        roughness: 0.9,
      });
      group.add(new THREE.Mesh(mergeNormalizedParts(boulderParts, true), boulderMat));
      const mossSkirtMat = new THREE.MeshStandardMaterial({
        color: '#2e582e',
        roughness: 0.94,
      });
      group.add(new THREE.Mesh(mergeNormalizedParts(mossCapParts, true), mossSkirtMat));
    }
    for (let l = 0; l < 6; l++) {
      const la = (l / 6) * Math.PI * 2 + 0.35;
      const lx = cx + Math.cos(la) * 13.5;
      const lz = cz + Math.sin(la) * 13.5;
      const ly = getWindChimeSanctuaryHeight(lx, lz);
      const basePed = new THREE.CylinderGeometry(0.32, 0.38, 0.24, 6);
      basePed.translate(lx, ly + 0.12, lz);
      const post = new THREE.CylinderGeometry(0.15, 0.2, 1.12, 6);
      post.translate(lx, ly + 0.8, lz);
      const platform = new THREE.CylinderGeometry(0.36, 0.28, 0.14, 6);
      platform.translate(lx, ly + 1.38, lz);
      const cap = new THREE.ConeGeometry(0.58, 0.4, 6);
      cap.translate(lx, ly + 1.96, lz);
      const finial = new THREE.SphereGeometry(0.08, 8, 6);
      finial.translate(lx, ly + 2.18, lz);
      toroParts.push(basePed, post, platform, cap, finial);
      // 4 carved granite firebox corner mullions around warm glowing paper chamber
      for (const mx of [-0.18, 0.18]) {
        for (const mz of [-0.18, 0.18]) {
          const mullion = new THREE.BoxGeometry(0.08, 0.42, 0.08);
          mullion.translate(lx + mx, ly + 1.64, lz + mz);
          toroParts.push(mullion);
        }
      }
      const coreGlow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), lanternGlowMat);
      coreGlow.position.set(lx, ly + 1.64, lz);
      group.add(coreGlow);
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(stepperParts, true), stepperMat));
    group.add(new THREE.Mesh(mergeNormalizedParts(toroParts, true), toroGraniteMat));

    // Rich fallen sakura petal carpet drifts across mossy lawn
    const fallenPetalGeo = new THREE.PlaneGeometry(0.11, 0.085);
    fallenPetalGeo.rotateX(-Math.PI / 2);
    const fallenPetalMat = new THREE.MeshStandardMaterial({
      color: '#ffd0e2',
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const fallenPetalInst = new THREE.InstancedMesh(fallenPetalGeo, fallenPetalMat, 1600);
    fallenPetalInst.name = 'SakuraGardenGroundBlossoms';
    for (let f = 0; f < 1600; f++) {
      const a = rand() * Math.PI * 2;
      const rad = 9.5 + Math.sqrt(rand()) * 48;
      const fx = cx + Math.cos(a) * rad;
      const fz = cz + Math.sin(a) * rad;
      dummy.position.set(fx, getWindChimeSanctuaryHeight(fx, fz) + 0.035, fz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.75);
      dummy.updateMatrix();
      fallenPetalInst.setMatrixAt(f, dummy.matrix);
    }
    fallenPetalInst.matrixAutoUpdate = false;
    fallenPetalInst.instanceMatrix.needsUpdate = true;
    group.add(fallenPetalInst);

    // Dense multi-layered botanical Azalea & Hydrangea bushes framing paths & boulders
    const azaleaLeafGeo = createBotanicalCanopyCardClusterGeometry(1.55, 0.95, 0.38);
    const azaleaBloomGeo = createBotanicalCanopyCardClusterGeometry(1.32, 0.82, 0.46);
    const azaleaLeafMat = new THREE.MeshStandardMaterial({
      color: '#34632c',
      map: tex.bambooLeafSpray,
      alphaTest: 0.26,
      side: THREE.DoubleSide,
      roughness: 0.78,
    });
    const azaleaBloomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.sakuraBlossomSpray,
      alphaTest: 0.26,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    const azaleaLeafInst = new THREE.InstancedMesh(azaleaLeafGeo, azaleaLeafMat, 240);
    const azaleaBloomInst = new THREE.InstancedMesh(azaleaBloomGeo, azaleaBloomMat, 240);
    const azaleaTints = [
      new THREE.Color('#ffbcd8'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#f47bb0'),
      new THREE.Color('#c8b6f6'),
    ];
    let azPlaced = 0;
    for (let az = 0; az < 900 && azPlaced < 240; az++) {
      const aa = rand() * Math.PI * 2;
      const ar = 12.8 + rand() * 34;
      const ax = cx + Math.cos(aa) * ar;
      const azz = cz + Math.sin(aa) * ar;
      if (isNearGardenWalk(ax, azz) && Math.hypot(ax - cx, azz - cz) < 13.0) continue;
      // Keep direct center of stepping stone path clear (2.0m) while hugging both path edges!
      let onStone = false;
      for (const [wx, wz] of walkNodes) {
        if (Math.hypot(ax - wx, azz - wz) < 2.1) {
          onStone = true;
          break;
        }
      }
      if (onStone) continue;
      dummy.position.set(ax, getWindChimeSanctuaryHeight(ax, azz) - 0.05, azz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.65);
      dummy.updateMatrix();
      azaleaLeafInst.setMatrixAt(azPlaced, dummy.matrix);
      azaleaBloomInst.setMatrixAt(azPlaced, dummy.matrix);
      azaleaBloomInst.setColorAt(azPlaced, azaleaTints[azPlaced % azaleaTints.length]);
      azPlaced++;
    }
    azaleaLeafInst.count = azPlaced;
    azaleaBloomInst.count = azPlaced;
    azaleaLeafInst.matrixAutoUpdate = false;
    azaleaBloomInst.matrixAutoUpdate = false;
    azaleaLeafInst.instanceMatrix.needsUpdate = true;
    azaleaBloomInst.instanceMatrix.needsUpdate = true;
    if (azaleaBloomInst.instanceColor) azaleaBloomInst.instanceColor.needsUpdate = true;
    group.add(azaleaLeafInst, azaleaBloomInst);

    // Rich Kyoto moss & fern ground cover tufts across the Sakura tea meadow (zero bare pale lawn!)
    const turfGeo = createBotanicalCanopyCardClusterGeometry(1.25, 0.56, 0.2);
    const turfMat = new THREE.MeshStandardMaterial({
      color: '#46743c',
      emissive: '#142a10',
      emissiveIntensity: 0.18,
      map: tex.bambooLeafSpray,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });
    const turfInst = new THREE.InstancedMesh(turfGeo, turfMat, 840);
    let gtPlaced = 0;
    for (let gt = 0; gt < 1600 && gtPlaced < 840; gt++) {
      const ga = rand() * Math.PI * 2;
      const gr = 11 + Math.sqrt(rand()) * 42;
      const gx = cx + Math.cos(ga) * gr;
      const gz = cz + Math.sin(ga) * gr;
      let onStone = false;
      for (const [wx, wz] of walkNodes) {
        if (Math.hypot(gx - wx, gz - wz) < 1.8) {
          onStone = true;
          break;
        }
      }
      if (onStone) continue;
      dummy.position.set(gx, getWindChimeSanctuaryHeight(gx, gz) - 0.04, gz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.6 + rand() * 0.55);
      dummy.updateMatrix();
      turfInst.setMatrixAt(gtPlaced, dummy.matrix);
      gtPlaced++;
    }
    turfInst.count = gtPlaced;
    turfInst.matrixAutoUpdate = false;
    turfInst.instanceMatrix.needsUpdate = true;
    group.add(turfInst);

    // Furin Chimes ONLY attached cleanly under Tea Pavilion Eaves & 4 Wooden Pergola Frames (ZERO floating sky chimes!)
    const sakuraChimeMatrices: THREE.Matrix4[] = [];
    const furinColors: THREE.Color[] = [];
    const palette = [
      new THREE.Color('#f4d03f'),
      new THREE.Color('#6f3a20'),
      new THREE.Color('#1f7a4c'),
      new THREE.Color('#3b7a9e'),
      new THREE.Color('#1d2e4c'),
    ];
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      const fx = cx + Math.cos(a) * 6.35;
      const fz = cz + Math.sin(a) * 6.35;
      dummy.position.set(fx, pavY + 4.18, fz);
      dummy.rotation.set(0, a, 0);
      dummy.scale.setScalar(1.3);
      dummy.updateMatrix();
      sakuraChimeMatrices.push(dummy.matrix.clone());
      furinColors.push(palette[k % palette.length]);
    }
    const pergolaAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
    const pergolaBeamParts: THREE.BufferGeometry[] = [];
    for (let p = 0; p < pergolaAngles.length; p++) {
      const pa = pergolaAngles[p];
      const px = cx + Math.cos(pa) * 19;
      const pz = cz + Math.sin(pa) * 19;
      const py = getWindChimeSanctuaryHeight(px, pz);
      const postL = new THREE.CylinderGeometry(0.16, 0.2, 4.2, 8);
      postL.translate(-2.8, 2.1, 0);
      const postR = new THREE.CylinderGeometry(0.16, 0.2, 4.2, 8);
      postR.translate(2.8, 2.1, 0);
      const plinthL = new THREE.BoxGeometry(0.68, 0.32, 0.68);
      plinthL.translate(-2.8, 0.16, 0);
      const plinthR = new THREE.BoxGeometry(0.68, 0.32, 0.68);
      plinthR.translate(2.8, 0.16, 0);
      const nukiBeam = new THREE.BoxGeometry(6.1, 0.18, 0.22);
      nukiBeam.translate(0, 3.65, 0);
      const kasagiRoof = this.createSolidPagodaRoofGeometry(7.6, 1.35, 6.4, 0.6, 0.42, 0.14, 0.16, 4, 2);
      kasagiRoof.translate(0, 4.18, 0);
      const archMerged = mergeNormalizedParts([postL, postR, plinthL, plinthR, nukiBeam, kasagiRoof], true);
      archMerged.rotateY(-pa + Math.PI / 2);
      archMerged.translate(px, py, pz);
      pergolaBeamParts.push(archMerged);

      // Warm glowing hanging paper lantern at each pergola corner
      const plX = px - Math.sin(pa) * 2.55;
      const plZ = pz + Math.cos(pa) * 2.55;
      const plLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.42, 8), lanternGlowMat);
      plLantern.position.set(plX, py + 3.45, plZ);
      group.add(plLantern);

      for (let c = -2; c <= 2; c++) {
        const perpX = -Math.sin(pa) * c * 1.05;
        const perpZ = Math.cos(pa) * c * 1.05;
        dummy.position.set(px + perpX, py + 3.92, pz + perpZ);
        dummy.rotation.set(0, -pa, 0);
        dummy.scale.setScalar(1.25);
        dummy.updateMatrix();
        sakuraChimeMatrices.push(dummy.matrix.clone());
        furinColors.push(palette[(p + c + 5) % palette.length]);
      }
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(pergolaBeamParts, true), woodMat));
    const sakuraFurinInst = new THREE.InstancedMesh(
      this.createFurinBellGeometry('pinecone'),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        bumpMap: tex.furinIron.bumpMap,
        bumpScale: 0.02,
        roughnessMap: tex.furinIron.roughnessMap,
        metalness: 0.55,
        roughness: 0.4,
      }),
      sakuraChimeMatrices.length,
    );
    sakuraFurinInst.name = 'SakuraFurinChimes';
    for (let i = 0; i < sakuraChimeMatrices.length; i++) {
      sakuraFurinInst.setMatrixAt(i, sakuraChimeMatrices[i]);
      sakuraFurinInst.setColorAt(i, furinColors[i]);
    }
    sakuraFurinInst.instanceMatrix.needsUpdate = true;
    if (sakuraFurinInst.instanceColor) sakuraFurinInst.instanceColor.needsUpdate = true;
    group.add(sakuraFurinInst);
    this.registerChimeSway(sakuraFurinInst, sakuraChimeMatrices, 0.11, 2.1, cx, cz);

    // 3. 1,800 GPU-Animated Drifting Sakura Petals
    const petalCount = 1800;
    const petalGeo = new THREE.PlaneGeometry(0.11, 0.08);
    this.sakuraPetalMaterial = createSakuraPetalMaterial();
    const petalInst = new THREE.InstancedMesh(petalGeo, this.sakuraPetalMaterial, petalCount);
    petalInst.name = 'DriftingSakuraPetals';
    petalInst.frustumCulled = false;
    for (let i = 0; i < petalCount; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 200;
      const px = cx + Math.cos(ang) * rad;
      const pz = cz + Math.sin(ang) * rad;
      const py = getWindChimeSanctuaryHeight(px, pz) + 3.0 + rand() * 8.0;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.setScalar(0.55 + rand() * 0.45);
      dummy.updateMatrix();
      petalInst.setMatrixAt(i, dummy.matrix);
    }
    petalInst.instanceMatrix.needsUpdate = true;
    group.add(petalInst);

    this.scene.add(group);
  }

  private buildBambooForestStreamDistrict(
    stonePbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'BambooForestStreamDistrict';
    const rand = mulberry32(88421);
    const cx = -460;
    const cz = -40;
    const dummy = new THREE.Object3D();

    // 1. Segmented Emerald Bamboo Culms (Ref Image 4: taller 25m culms + arching cathedral lean)
    const bambooCount = 2400;
    const bambooProfile: THREE.Vector2[] = [];
    const totalH = 25.0;
    const segs = 12;
    for (let s = 0; s <= segs; s++) {
      const y = (s / segs) * totalH;
      const taper = 0.28 - (s / segs) * 0.13;
      bambooProfile.push(new THREE.Vector2(taper, y));
      if (s < segs) {
        bambooProfile.push(new THREE.Vector2(taper * 1.16, y + 0.12));
        bambooProfile.push(new THREE.Vector2(taper * 0.99, y + 0.25));
      }
    }
    const culmGeo = new THREE.LatheGeometry(bambooProfile, 12);
    const culmMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.bambooCulm.map,
      bumpMap: tex.bambooCulm.bumpMap,
      bumpScale: 0.028,
      roughnessMap: tex.bambooCulm.roughnessMap,
      roughness: 0.34,
    });

    // Two-level Feathery Bamboo Leaf Spray Cards arching overhead (Ref Image 4)
    const upperLeafGeo = createBotanicalCanopyCardClusterGeometry(8.2, 5.6, 22.2);
    const midLeafGeo = createBotanicalCanopyCardClusterGeometry(5.2, 3.8, 13.8);
    const leafCardGeo = mergeNormalizedParts([upperLeafGeo, midLeafGeo], true);
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.bambooLeafSpray,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });

    const culmInst = new THREE.InstancedMesh(culmGeo, culmMat, bambooCount);
    culmInst.name = 'BambooForestCulms';
    const canopyInst = new THREE.InstancedMesh(leafCardGeo, leafMat, Math.floor(bambooCount / 2));
    canopyInst.name = 'BambooCanopyClusters';

    const greenTint = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#d2e8ba'),
      new THREE.Color('#a4c672'),
      new THREE.Color('#7ca45c'),
      new THREE.Color('#cadc7e'),
    ];

    let bPlaced = 0;
    let cPlaced = 0;
    let guard = 0;
    while (bPlaced < bambooCount && guard < 9500) {
      guard++;
      const ang = rand() * Math.PI * 2;
      const rad = 8 + Math.sqrt(rand()) * 225;
      const bx = cx + Math.cos(ang) * rad;
      const bz = cz + Math.sin(ang) * rad;

      const streamCenterX = -460 + Math.sin(bz * 0.015) * 28;
      const dxStream = bx - streamCenterX;
      if (Math.abs(dxStream) < 12.2) continue;
      if (Math.abs(bz - cz) < 7 && bx > cx - 12) continue;
      if (Math.hypot(bx - (-446), bz - (-50)) < 11.0) continue; // Keep Bamboo Stream Tea House & veranda clear

      const by = getWindChimeSanctuaryHeight(bx, bz);
      if (by < WIND_CHIME_WATER_LEVEL + 0.08) continue;

      const hScale = 0.54 + rand() * 0.82;
      const nearBankLean = Math.abs(dxStream) < 26 ? 0.14 : 0.07;
      const leanSign = dxStream > 0 ? nearBankLean : -nearBankLean;
      dummy.position.set(bx, by - 0.12, bz);
      dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, leanSign + (rand() - 0.5) * 0.04);
      dummy.scale.set(0.88 + rand() * 0.36, hScale, 0.88 + rand() * 0.36);
      dummy.updateMatrix();
      culmInst.setMatrixAt(bPlaced, dummy.matrix);
      culmInst.setColorAt(bPlaced, greenTint[bPlaced % greenTint.length]);
      if (bPlaced % 3 === 0 && cPlaced < canopyInst.count) {
        dummy.scale.setScalar(0.68 + rand() * 0.62);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(cPlaced, dummy.matrix);
        cPlaced++;
      }
      bPlaced++;
    }
    culmInst.count = bPlaced;
    canopyInst.count = cPlaced;
    culmInst.matrixAutoUpdate = false;
    canopyInst.matrixAutoUpdate = false;
    culmInst.instanceMatrix.needsUpdate = true;
    if (culmInst.instanceColor) culmInst.instanceColor.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    group.add(culmInst, canopyInst);

    // Warm paper lantern accents peeking between bamboo stalks along the eastern/front grove edge (04-mid-vista depth!)
    const groveLanternPosts: THREE.BufferGeometry[] = [];
    const groveLanternCores: THREE.BufferGeometry[] = [];
    const groveLanternCaps: THREE.BufferGeometry[] = [];
    for (let gl = 0; gl < 18; gl++) {
      const gx = -265 - (gl % 4) * 26 - rand() * 14;
      const gz = -145 + gl * 11.5;
      const gy = getWindChimeSanctuaryHeight(gx, gz);
      if (gy < WIND_CHIME_WATER_LEVEL + 0.25) continue;
      const postH = 2.6 + (gl % 3) * 0.65;
      const post = new THREE.CylinderGeometry(0.055, 0.07, postH, 6);
      post.translate(gx, gy + postH * 0.5, gz);
      const arm = new THREE.CylinderGeometry(0.035, 0.04, 0.65, 6);
      arm.rotateZ(Math.PI / 2);
      arm.translate(gx + 0.28, gy + postH - 0.1, gz);
      groveLanternPosts.push(post, arm);
      const core = new THREE.CylinderGeometry(0.20, 0.18, 0.48, 8);
      core.translate(gx + 0.55, gy + postH - 0.36, gz);
      groveLanternCores.push(core);
      const cap = new THREE.ConeGeometry(0.28, 0.16, 8);
      cap.translate(gx + 0.55, gy + postH - 0.06, gz);
      groveLanternCaps.push(cap);
    }
    if (groveLanternPosts.length > 0) {
      const postMat = new THREE.MeshStandardMaterial({ color: '#422c1b', roughness: 0.72 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: '#fff0c2',
        emissive: '#ffa63a',
        emissiveIntensity: 1.45,
        roughness: 0.38,
      });
      this.heroEmissiveLanternMaterials.push(glowMat);
      group.add(new THREE.Mesh(mergeNormalizedParts(groveLanternPosts, true), postMat));
      group.add(new THREE.Mesh(mergeNormalizedParts(groveLanternCaps, true), postMat));
      group.add(new THREE.Mesh(mergeNormalizedParts(groveLanternCores, true), glowMat));
    }

    // Terrace geometry helpers & sweeping S-curve boardwalk (defined first so ferns strictly avoid water!)
    const stepZs = [cz + 14, cz + 1, cz - 14, cz - 30]; // -26, -39, -54, -70
    const stepDropH = 0.48;
    const crescentZ = (x: number, wz: number): number => {
      const scx = -460 + Math.sin(wz * 0.015) * 28;
      const u = Math.max(-1, Math.min(1, (x - scx) / 14.5));
      return wz + Math.cos(u * Math.PI * 0.5) * 3.8;
    };
    const getStreamWaterY = (x: number, z: number): number => {
      let tier = 0;
      for (let w = 0; w < stepZs.length; w++) {
        if (z < crescentZ(x, stepZs[w])) tier = w + 1;
      }
      return WIND_CHIME_WATER_LEVEL + 0.04 + tier * stepDropH;
    };
    const getBoardwalkCenterX = (bz: number): number => {
      const streamMid = -460 + Math.sin(bz * 0.015) * 28;
      return streamMid + 6.4 * Math.sin((bz + 28) * 0.045) + 1.8 * Math.cos(bz * 0.028);
    };

    // Dense riverbank emerald ferns grounded smoothly right along the mossy stream banks (ZERO flat polygonal ribbon!)
    const fernGeo = createBotanicalCanopyCardClusterGeometry(2.8, 1.8, 0.52);
    const fernInst = new THREE.InstancedMesh(fernGeo, leafMat, 2000);
    fernInst.name = 'BambooBankFerns';
    let fPlaced = 0;
    for (let f = 0; f < 4400 && fPlaced < 2000; f++) {
      const fz = cz - 160 + rand() * 320;
      const scx = -460 + Math.sin(fz * 0.015) * 28;
      const side = f % 2 === 0 ? 1 : -1;
      const fx = scx + side * (14.4 + rand() * 44);
      const fy = getWindChimeSanctuaryHeight(fx, fz);
      if (fy < getStreamWaterY(fx, fz) - 0.12) continue;
      if (Math.hypot(fx - (-491.0), fz - (-32.0)) < 2.2) continue; // Keep Shot 3 foreground lens clear without leaving bare ground
      if (Math.hypot(fx - (-446), fz - (-50)) < 11.0) continue; // Keep Bamboo Stream Tea House & veranda clear
      dummy.position.set(fx, fy - 0.16, fz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const nearHeroBamboo = Math.hypot(fx - (-492.5), fz - (-34.0)) < 7.5;
      dummy.scale.setScalar((nearHeroBamboo ? 0.55 : 0.85) + rand() * 0.72);
      dummy.updateMatrix();
      fernInst.setMatrixAt(fPlaced, dummy.matrix);
      fPlaced++;
    }
    fernInst.count = fPlaced;
    fernInst.matrixAutoUpdate = false;
    fernInst.instanceMatrix.needsUpdate = true;
    group.add(fernInst);

    // Soft radial golden sunlit mist glow high inside the upper bamboo canopy gap (Ref Image 4)
    const sunMistMat = new THREE.MeshBasicMaterial({
      map: tex.sunGlowSprite,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sunMist = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), sunMistMat);
    sunMist.position.set(-468, 20.5, -108);
    group.add(sunMist);

    // 2. Graceful S-Curved Warm Golden Honey-Bamboo Slatted Boardwalk & Handrails (Ref Image 4)
    const boardwalkMat = new THREE.MeshStandardMaterial({
      color: '#ebc278',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughness: 0.56,
    });
    const railBambooMat = new THREE.MeshStandardMaterial({
      color: '#dfb26b',
      map: timberPbr.map,
      bumpMap: tex.bambooCulm.bumpMap,
      bumpScale: 0.015,
      roughness: 0.46,
    });
    const boardwalkPts: THREE.Vector3[] = [];
    for (let s = -120; s <= 120; s += 5) {
      const bz = cz + s;
      const bx = getBoardwalkCenterX(bz);
      const smoothTier =
        Math.max(0, Math.min(4, (cz + 22 - bz) / 17.0)) * stepDropH + WIND_CHIME_WATER_LEVEL + 0.72;
      boardwalkPts.push(new THREE.Vector3(bx, Math.max(WIND_CHIME_WATER_LEVEL + 0.72, smoothTier), bz));
    }
    const bwCurve = new THREE.CatmullRomCurve3(boardwalkPts);
    const bwParts: THREE.BufferGeometry[] = [];
    const railParts: THREE.BufferGeometry[] = [];

    const steps = 380;
    const railPtsL: THREE.Vector3[] = [];
    const railPtsR: THREE.Vector3[] = [];
    const stringerPtsL: THREE.Vector3[] = [];
    const stringerPtsR: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const pt = bwCurve.getPoint(u);
      const tang = bwCurve.getTangent(u);
      const normX = -tang.z;
      const normZ = tang.x;

      const slat = new THREE.BoxGeometry(3.2, 0.1, 0.48);
      slat.rotateY(Math.atan2(tang.x, tang.z));
      slat.translate(pt.x, pt.y, pt.z);
      bwParts.push(slat);

      const lx = pt.x + normX * 1.54;
      const lz = pt.z + normZ * 1.54;
      const rx = pt.x - normX * 1.54;
      const rz = pt.z - normZ * 1.54;
      if (i % 10 === 0) {
        for (const [px, pz] of [
          [lx, lz],
          [rx, rz],
        ]) {
          const post = new THREE.CylinderGeometry(0.062, 0.072, 1.5, 7);
          post.translate(px, pt.y + 0.36, pz);
          railParts.push(post);
        }
      }
      railPtsL.push(new THREE.Vector3(lx, pt.y + 0.98, lz));
      railPtsR.push(new THREE.Vector3(rx, pt.y + 0.98, rz));
      stringerPtsL.push(new THREE.Vector3(lx * 0.95 + pt.x * 0.05, pt.y - 0.06, lz * 0.95 + pt.z * 0.05));
      stringerPtsR.push(new THREE.Vector3(rx * 0.95 + pt.x * 0.05, pt.y - 0.06, rz * 0.95 + pt.z * 0.05));
    }
    railParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsL), 140, 0.058, 7, false));
    railParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsR), 140, 0.058, 7, false));
    railParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stringerPtsL), 140, 0.075, 6, false));
    railParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stringerPtsR), 140, 0.075, 6, false));

    const boardwalkMesh = new THREE.Group();
    boardwalkMesh.name = 'BambooStreamBoardwalk';
    boardwalkMesh.add(new THREE.Mesh(mergeNormalizedParts(bwParts, true), boardwalkMat));
    boardwalkMesh.add(new THREE.Mesh(mergeNormalizedParts(railParts, true), railBambooMat));
    group.add(boardwalkMesh);

    // 3. Smooth Continuous 4-Step Crescent Turquoise Waterfalls & Frothy Plunge Curtains (Ref Image 4)
    this.waterfallMaterial = createWaterfallCascadeMaterial();
    const curtainGeos: THREE.BufferGeometry[] = [];
    const weirStoneParts: THREE.BufferGeometry[] = [];
    const bankBoulderParts: THREE.BufferGeometry[] = [];
    const splashFoamMat = new THREE.MeshBasicMaterial({
      color: '#e2f6f3',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const foamParts: THREE.BufferGeometry[] = [];
    const upperWaterParts: THREE.BufferGeometry[] = [];

    const arcSegs = 28;
    const weirHalfW = 11.6;
    for (let w = 0; w < stepZs.length; w++) {
      const wz = stepZs[w];
      const scx = -460 + Math.sin(wz * 0.015) * 28;
      const botY = WIND_CHIME_WATER_LEVEL + 0.04 + w * stepDropH;
      const topY = botY + stepDropH;
      const nextWz = w < stepZs.length - 1 ? stepZs[w + 1] : wz - 42;

      const poolPos: number[] = [];
      const poolUv: number[] = [];
      const poolIdx: number[] = [];
      const curtPos: number[] = [];
      const curtUv: number[] = [];
      const curtIdx: number[] = [];
      const stonePos: number[] = [];
      const stoneUv: number[] = [];
      const stoneIdx: number[] = [];
      const foamPos: number[] = [];
      const foamUv: number[] = [];
      const foamIdx: number[] = [];

      for (let s = 0; s <= arcSegs; s++) {
        const uNorm = s / arcSegs;
        const u = uNorm * 2 - 1;
        const px = scx + u * weirHalfW;
        const frontZ = wz + Math.cos(u * Math.PI * 0.5) * 3.8;
        const backZ = w < stepZs.length - 1 ? nextWz + Math.cos(u * Math.PI * 0.5) * 3.6 : nextWz;

        poolPos.push(px, topY, backZ, px, topY, frontZ);
        poolUv.push(uNorm, 0, uNorm, 1);

        // Smooth continuous curved travertine weir crest tucked cleanly behind the water sheet
        stonePos.push(px, topY - 0.01, frontZ - 0.42, px, botY - 0.02, frontZ + 0.08);
        stoneUv.push(uNorm * 6, 0, uNorm * 6, 1);

        // Continuous curved vertical foaming waterfall curtain pouring clearly over rock face
        curtPos.push(px, topY + 0.03, frontZ - 0.02, px, botY - 0.03, frontZ + 0.48);
        curtUv.push(uNorm, 1, uNorm, 0);

        // Continuous smooth frothy plunge mist ribbon along waterfall base
        foamPos.push(px, botY + 0.025, frontZ + 0.34, px, botY + 0.015, frontZ + 1.45);
        foamUv.push(uNorm, 0, uNorm, 1);

        if (s < arcSegs) {
          const b = s * 2;
          poolIdx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
          stoneIdx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
          curtIdx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
          foamIdx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
        }
      }

      // Mossy riverbank granite boulders anchoring both left & right weir abutments cleanly into the banks
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const bx = scx + side * (weirHalfW + 0.35 + k * 1.15);
          const bz = wz - 1.2 + k * 1.4;
          const by = Math.max(botY - 0.1, getWindChimeSanctuaryHeight(bx, bz));
          const rock = new THREE.SphereGeometry(0.95 + (k % 2) * 0.32, 10, 7);
          rock.scale(1.35, 0.72, 1.15);
          rock.rotateY(w * 0.9 + k * 1.2);
          rock.translate(bx, by + 0.15, bz);
          bankBoulderParts.push(rock);
        }
      }

      const buildRibbon = (pos: number[], uv: number[], idx: number[]) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        return geo;
      };
      upperWaterParts.push(buildRibbon(poolPos, poolUv, poolIdx));
      weirStoneParts.push(buildRibbon(stonePos, stoneUv, stoneIdx));
      curtainGeos.push(buildRibbon(curtPos, curtUv, curtIdx));
      foamParts.push(buildRibbon(foamPos, foamUv, foamIdx));
    }

    const mergedCurtainGeo = mergeNormalizedParts(curtainGeos, true);
    const waterfallInst = new THREE.InstancedMesh(mergedCurtainGeo, this.waterfallMaterial, 1);
    waterfallInst.name = 'TerracedWaterfalls';
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    waterfallInst.setMatrixAt(0, dummy.matrix);
    waterfallInst.instanceMatrix.needsUpdate = true;
    group.add(waterfallInst);

    group.add(new THREE.Mesh(mergeNormalizedParts(upperWaterParts, true), this.waterMaterial!));
    const stoneWeirMat = new THREE.MeshStandardMaterial({
      color: '#6b7060',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    group.add(new THREE.Mesh(mergeNormalizedParts(weirStoneParts, true), stoneWeirMat));
    if (bankBoulderParts.length) {
      group.add(new THREE.Mesh(mergeNormalizedParts(bankBoulderParts, true), stoneWeirMat));
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(foamParts, false), splashFoamMat));

    // 4. Multi-Petal Blooming Pink & White Lotus Flowers on Slender Dark Emerald-Green Stems + Golden Cores
    const padCount = 420;
    const padGeo = createNotchedLotusPadGeometry(0.95, 18);
    const padMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.lotusPad.map,
      bumpMap: tex.lotusPad.bumpMap,
      bumpScale: 0.02,
      roughness: 0.52,
    });
    const padInst = new THREE.InstancedMesh(padGeo, padMat, padCount);
    padInst.name = 'LotusStreamPads';

    const lotusFlowerPrototype = createForegroundLotusFlowerParts(0, 0, 0, 0.58, 1.45, 0.95, 0);
    const lotusStemGeo = mergeNormalizedParts(lotusFlowerPrototype.stemParts, true);
    const lotusBloomGeo = mergeNormalizedParts(lotusFlowerPrototype.petalParts, true);
    const lotusCoreGeo = mergeNormalizedParts(lotusFlowerPrototype.coreParts, true);

    const lotusStemMat = new THREE.MeshStandardMaterial({
      color: '#2c5e30',
      roughness: 0.72,
    });
    const lotusFlowerMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.lotusPetal,
      roughness: 0.36,
    });
    const lotusCoreMat = new THREE.MeshStandardMaterial({
      color: '#f2c23a',
      roughness: 0.65,
    });
    const lotusStemInst = new THREE.InstancedMesh(lotusStemGeo, lotusStemMat, padCount);
    lotusStemInst.name = 'LotusStreamStems';
    const lotusInst = new THREE.InstancedMesh(lotusBloomGeo, lotusFlowerMat, padCount);
    lotusInst.name = 'LotusStreamFlowers';
    const lotusCoreInst = new THREE.InstancedMesh(lotusCoreGeo, lotusCoreMat, padCount);
    lotusCoreInst.name = 'LotusStreamCores';

    const lotusPalette = [
      new THREE.Color('#ffdce9'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#f9b4cf'),
    ];
    let lPlaced = 0;
    let lGuard = 0;
    while (lPlaced < padCount && lGuard < 6000) {
      lGuard++;
      const isLeftFg = lPlaced < 95;
      const isRightFg = lPlaced >= 95 && lPlaced < 185;
      const isForegroundCluster = isLeftFg || isRightFg;
      const lz = isLeftFg
        ? cz + 17 + rand() * 7.5
        : isRightFg
          ? cz + 18 + rand() * 7.5
          : cz - 125 + rand() * 250;
      const scx = -460 + Math.sin(lz * 0.015) * 28;
      const bwX = getBoardwalkCenterX(lz);
      const lx = isLeftFg
        ? bwX - 2.65 - rand() * 9.5
        : isRightFg
          ? bwX + 2.75 + rand() * 8.5
          : scx + (rand() * 2 - 1) * 12.8;

      if (Math.abs(lx - bwX) < 2.65) continue;
      let nearWeir = false;
      for (const wz of stepZs) {
        if (Math.abs(lz - crescentZ(lx, wz)) < 2.45) {
          nearWeir = true;
          break;
        }
      }
      if (nearWeir) continue;

      const waterY = getStreamWaterY(lx, lz);
      dummy.position.set(lx, waterY + 0.025, lz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar((isForegroundCluster ? 1.05 : 0.85) + rand() * 0.55);
      dummy.updateMatrix();
      padInst.setMatrixAt(lPlaced, dummy.matrix);
      lotusStemInst.setMatrixAt(lPlaced, dummy.matrix);
      lotusInst.setMatrixAt(lPlaced, dummy.matrix);
      lotusCoreInst.setMatrixAt(lPlaced, dummy.matrix);
      lotusInst.setColorAt(lPlaced, lotusPalette[lPlaced % lotusPalette.length]);
      lPlaced++;
    }
    padInst.count = lPlaced;
    lotusStemInst.count = lPlaced;
    lotusInst.count = lPlaced;
    lotusCoreInst.count = lPlaced;
    padInst.matrixAutoUpdate = false;
    lotusStemInst.matrixAutoUpdate = false;
    lotusInst.matrixAutoUpdate = false;
    lotusCoreInst.matrixAutoUpdate = false;
    padInst.instanceMatrix.needsUpdate = true;
    lotusStemInst.instanceMatrix.needsUpdate = true;
    lotusInst.instanceMatrix.needsUpdate = true;
    lotusCoreInst.instanceMatrix.needsUpdate = true;
    if (lotusInst.instanceColor) lotusInst.instanceColor.needsUpdate = true;
    group.add(padInst, lotusStemInst, lotusInst, lotusCoreInst);

    // 5. Dark-Bamboo Tubular Wind Chimes along Grove Banks (clean open stream vista)
    // + Dedicated Hero Ref-3 Chime tucked deep on west hillside (-492.5, y, -34) with sunlit foliage bokeh
    const bambooChimeMatrices: THREE.Matrix4[] = [];
    const frameParts: THREE.BufferGeometry[] = [];
    const darkBambooPostMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.charredBamboo.map,
      bumpMap: tex.charredBamboo.bumpMap,
      roughnessMap: tex.charredBamboo.roughnessMap,
      roughness: 0.3,
    });
    for (let i = 0; i < 24; i++) {
      let bz = cz - 115 + i * 10.0;
      const side = i % 2 === 0 ? -19.5 : 19.5;
      // Keep Hero Bamboo Chime (-492.5, -34) silhouette free of background chime posts
      if (side < 0 && Math.abs(bz - (-34.0)) < 22.0) {
        bz -= 28.0;
      }
      const bx = -460 + Math.sin(bz * 0.015) * 28 + side;
      const groundAtBank = getWindChimeSanctuaryHeight(bx, bz);
      const hookH = groundAtBank + 3.4;
      const post = new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8);
      post.translate(bx, groundAtBank + 1.8, bz);
      frameParts.push(post);
      const arm = new THREE.CylinderGeometry(0.05, 0.055, 1.3, 7);
      arm.rotateZ(Math.PI / 2);
      arm.translate(bx + (side < 0 ? 0.55 : -0.55), hookH, bz);
      frameParts.push(arm);

      dummy.position.set(bx + (side < 0 ? 1.0 : -1.0), hookH - 0.25, bz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      bambooChimeMatrices.push(dummy.matrix.clone());
    }
    // Dedicated Hero Chime Arbor on west hillside (-492.5, y, -34) with bamboo node post & clear hanging cord
    const heroBx = -492.5;
    const heroBz = -34.0;
    const heroBy = getWindChimeSanctuaryHeight(heroBx, heroBz);
    const nodeSegs = 4;
    for (let ns = 0; ns < nodeSegs; ns++) {
      const segY = heroBy + (ns + 0.5) * (4.9 / nodeSegs);
      const seg = new THREE.CylinderGeometry(0.088, 0.095, 4.9 / nodeSegs - 0.03, 9);
      seg.translate(heroBx - 1.5, segY, heroBz);
      const ring = new THREE.TorusGeometry(0.098, 0.014, 6, 12);
      ring.rotateX(Math.PI / 2);
      ring.translate(heroBx - 1.5, heroBy + (ns + 1) * (4.9 / nodeSegs), heroBz);
      frameParts.push(seg, ring);
    }
    const hArm = new THREE.CylinderGeometry(0.048, 0.058, 2.2, 8);
    hArm.rotateZ(Math.PI / 2);
    hArm.translate(heroBx - 0.45, heroBy + 4.78, heroBz);
    const hCord = new THREE.CylinderGeometry(0.005, 0.005, 0.42, 6);
    hCord.translate(heroBx, heroBy + 4.56, heroBz);
    const hRing = new THREE.TorusGeometry(0.032, 0.006, 6, 12);
    hRing.translate(heroBx, heroBy + 4.35, heroBz);
    frameParts.push(hArm, hCord, hRing);
    dummy.position.set(heroBx, heroBy + 4.02, heroBz);
    dummy.rotation.set(0, 0.35, 0);
    dummy.scale.setScalar(1.1);
    dummy.updateMatrix();
    bambooChimeMatrices.push(dummy.matrix.clone());

    // Real grounded bamboo culms + sunlit golden-green bamboo foliage strictly BEHIND Hero Arbor on west hillside
    const heroFoliageGeo = createBotanicalCanopyCardClusterGeometry(1.75, 1.35, 0);
    const heroFoliageMat = new THREE.MeshStandardMaterial({
      color: '#dce872',
      emissive: '#3e4a14',
      emissiveIntensity: 0.22,
      map: tex.bambooLeafSpray,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.65,
    });
    const heroFoliageInst = new THREE.InstancedMesh(heroFoliageGeo, heroFoliageMat, 18);
    const heroBgCulmInst = new THREE.InstancedMesh(culmGeo, culmMat, 9);
    for (let hc = 0; hc < 9; hc++) {
      const hx = heroBx - 4.5 + hc * 0.65;
      const hz = heroBz - 4.2 - (hc % 3) * 1.4;
      const hy = getWindChimeSanctuaryHeight(hx, hz);
      dummy.position.set(hx, hy - 0.1, hz);
      dummy.rotation.set(0, rand() * Math.PI, (rand() - 0.5) * 0.06);
      dummy.scale.set(0.65, 0.65, 0.65);
      dummy.updateMatrix();
      heroBgCulmInst.setMatrixAt(hc, dummy.matrix);
    }
    heroBgCulmInst.matrixAutoUpdate = false;
    heroBgCulmInst.instanceMatrix.needsUpdate = true;
    group.add(heroBgCulmInst);

    for (let hf = 0; hf < 18; hf++) {
      const hx = heroBx - 4.5 + (hf % 6) * 0.95 + (rand() - 0.5) * 0.4;
      const hz = heroBz - 4.0 - Math.floor(hf / 6) * 1.4 - rand() * 0.6;
      const hy = getWindChimeSanctuaryHeight(hx, hz) + 2.4 + (hf % 3) * 1.15;
      dummy.position.set(hx, hy, hz);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.45);
      dummy.updateMatrix();
      heroFoliageInst.setMatrixAt(hf, dummy.matrix);
    }
    heroFoliageInst.matrixAutoUpdate = false;
    heroFoliageInst.instanceMatrix.needsUpdate = true;
    group.add(heroFoliageInst);

    group.add(new THREE.Mesh(mergeNormalizedParts(frameParts, true), darkBambooPostMat));

    const bambooChimeGeo = this.createBambooTubularChimeGeometry();
    const bambooChimeMat = new THREE.MeshStandardMaterial({
      color: '#a87d56',
      map: tex.charredBamboo.map,
      bumpMap: tex.charredBamboo.bumpMap,
      bumpScale: 0.03,
      roughnessMap: tex.charredBamboo.roughnessMap,
      roughness: 0.4,
      metalness: 0.08,
    });
    const bambooChimeInst = new THREE.InstancedMesh(
      bambooChimeGeo,
      bambooChimeMat,
      bambooChimeMatrices.length,
    );
    bambooChimeInst.name = 'BambooTubularWindChimes';
    for (let i = 0; i < bambooChimeMatrices.length; i++) {
      bambooChimeInst.setMatrixAt(i, bambooChimeMatrices[i]);
    }
    bambooChimeInst.instanceMatrix.needsUpdate = true;
    group.add(bambooChimeInst);
    this.registerChimeSway(bambooChimeInst, bambooChimeMatrices, 0.09, 3.3, cx, cz);

    // 6. Gliding White Doves above Bamboo Canopy (Ref Image 4)
    const doveBody = new THREE.BoxGeometry(0.18, 0.12, 0.55);
    const wingL = new THREE.PlaneGeometry(0.95, 0.34);
    wingL.rotateX(-Math.PI / 2);
    wingL.translate(-0.52, 0.02, 0);
    const wingR = new THREE.PlaneGeometry(0.95, 0.34);
    wingR.rotateX(-Math.PI / 2);
    wingR.translate(0.52, 0.02, 0);
    const doveGeo = mergeNormalizedParts([doveBody, wingL, wingR]);
    this.doveMaterial = createWhiteDoveMaterial();

    const doveCount = 24;
    const doveInst = new THREE.InstancedMesh(doveGeo, this.doveMaterial, doveCount);
    doveInst.name = 'BambooWhiteDoves';
    doveInst.frustumCulled = false;
    for (let i = 0; i < doveCount; i++) {
      dummy.position.set(cx + (rand() - 0.5) * 140, 22 + rand() * 14, cz + (rand() - 0.5) * 180);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(1.25 + rand() * 0.45);
      dummy.updateMatrix();
      doveInst.setMatrixAt(i, dummy.matrix);
    }
    doveInst.instanceMatrix.needsUpdate = true;
    group.add(doveInst);

    this.scene.add(group);
  }

  private buildGrandSerenityParkDistrict(
    stonePbr: PbrTextureSet,
    roofPbr: PbrTextureSet,
    barkPbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'GrandSerenityParkDistrict';
    const rand = mulberry32(9900460);
    const cx = 0;
    const cz = 460;
    const baseY = getWindChimeSanctuaryHeight(cx, cz);
    const dummy = new THREE.Object3D();

    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#d4cec2',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.85,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      map: tex.bronzePagoda.map,
      bumpMap: tex.bronzePagoda.bumpMap,
      roughnessMap: tex.bronzePagoda.roughnessMap,
      metalness: 0.84,
      roughness: 0.24,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#323c4e',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughness: 0.64,
    });
    const barkMat = new THREE.MeshStandardMaterial({
      color: '#5a3d2f',
      map: barkPbr.map,
      normalMap: barkPbr.normalMap,
      roughness: 0.9,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#784c32',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughness: 0.74,
    });

    // Concentric Amphitheater Promenade Rings sized for 100K crowds
    for (const ringR of [48, 92, 136]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(ringR - 3.2, ringR, 64), stoneMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx, baseY + 0.06, cz);
      group.add(ring);
    }

    // Botanical Shade Trees (Alpha-cutout Leaf Cards + Bark Trunks — ZERO dodecahedrons!)
    const treeCount = 360;
    const tTrunk = new THREE.CylinderGeometry(0.28, 0.52, 5.2, 8);
    tTrunk.translate(0, 2.6, 0);
    const tBranch = new THREE.CylinderGeometry(0.12, 0.22, 3.0, 6);
    tBranch.rotateZ(0.55);
    tBranch.translate(-0.9, 4.9, 0);
    const trunkGeo = mergeNormalizedParts([tTrunk, tBranch], true);
    const crownGeo = createBotanicalCanopyCardClusterGeometry(6.8, 4.4, 6.4);
    const crownMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: this.botanicalLeafTex,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, treeCount);
    trunkInst.name = 'ParkShadeTrunks';
    const treeInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    treeInst.name = 'ParkShadeTrees';

    const parkPalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#e3f4d8'),
      new THREE.Color('#cde6c2'),
    ];
    let tPlaced = 0;
    for (let i = 0; i < 2400 && tPlaced < treeCount; i++) {
      const a = rand() * Math.PI * 2;
      const rad = 110 + rand() * 195;
      const tx = cx + Math.cos(a) * rad;
      const tz = cz + Math.sin(a) * rad;
      if (Math.hypot(tx, tz - 535) < 38) continue;
      if (Math.hypot(tx - 84, tz - 166) < 38 || Math.hypot(tx + 97, tz - 191) < 38) continue;
      if (Math.abs(tx) < 12.5) continue;
      if (
        Math.abs(Math.hypot(tx, tz + 20) - 280) < 10 ||
        Math.abs(Math.hypot(tx, tz) - 635) < 10
      ) {
        continue;
      }
      const canalInfo = getWindChimeCanalInfo(tx, tz);
      if (canalInfo.canalMask > 0.01 || canalInfo.bankMask > 0.45) continue;
      const ty = getWindChimeSanctuaryHeight(tx, tz);
      if (ty < WIND_CHIME_WATER_LEVEL + 0.45) continue;
      dummy.position.set(tx, ty - 0.1, tz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.88 + rand() * 0.65);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(tPlaced, dummy.matrix);
      treeInst.setMatrixAt(tPlaced, dummy.matrix);
      treeInst.setColorAt(tPlaced, parkPalette[tPlaced % parkPalette.length]);
      tPlaced++;
    }
    trunkInst.count = tPlaced;
    treeInst.count = tPlaced;
    trunkInst.instanceMatrix.needsUpdate = true;
    treeInst.instanceMatrix.needsUpdate = true;
    if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, treeInst);

    // Sculpted Solid Curved-Roof Wind Chime Gazebos Ring (12 Monumental Gazebos)
    const gPillarL = new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8);
    gPillarL.translate(-2.4, 2.2, 0);
    const gPillarR = new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8);
    gPillarR.translate(2.4, 2.2, 0);
    const gTop = this.createSolidPagodaRoofGeometry(6.8, 2.8, 1.8, 0.6, 1.35, 0.3, 0.18, 4, 4);
    gTop.translate(0, 4.35, 0);
    const gazeboGeo = mergeNormalizedParts([gPillarL, gPillarR, gTop], true);
    const gazeboInst = new THREE.InstancedMesh(gazeboGeo, woodMat, 12);
    gazeboInst.name = 'ParkChimeGazebos';

    const parkChimeMatrices: THREE.Matrix4[] = [];
    for (let g = 0; g < 12; g++) {
      const a = (g / 12) * Math.PI * 2;
      const gx = cx + Math.cos(a) * 72;
      const gz = cz + Math.sin(a) * 72;
      const gy = getWindChimeSanctuaryHeight(gx, gz);
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      gazeboInst.setMatrixAt(g, dummy.matrix);

      for (let c = -1; c <= 1; c++) {
        const localX = c * 1.4;
        dummy.position.set(gx + localX * Math.cos(-a), gy + 3.85, gz - localX * Math.sin(-a));
        dummy.rotation.set(0, -a, 0);
        dummy.scale.setScalar(1.5);
        dummy.updateMatrix();
        parkChimeMatrices.push(dummy.matrix.clone());
      }
    }
    gazeboInst.instanceMatrix.needsUpdate = true;
    group.add(gazeboInst);

    const parkChimeInst = new THREE.InstancedMesh(
      this.createBronzePagodaChimeGeometry(),
      brassMat,
      parkChimeMatrices.length,
    );
    parkChimeInst.name = 'ParkPavilionWindChimes';
    for (let i = 0; i < parkChimeMatrices.length; i++) parkChimeInst.setMatrixAt(i, parkChimeMatrices[i]);
    parkChimeInst.instanceMatrix.needsUpdate = true;
    group.add(parkChimeInst);
    this.registerChimeSway(parkChimeInst, parkChimeMatrices, 0.08, 4.7, cx, cz);

    // Park Timber/Stone Benches
    const benchSeat = new THREE.BoxGeometry(2.6, 0.2, 0.72);
    benchSeat.translate(0, 0.52, 0);
    const benchBack = new THREE.BoxGeometry(2.6, 0.48, 0.14);
    benchBack.rotateX(-0.18);
    benchBack.translate(0, 0.85, -0.34);
    const benchInst = new THREE.InstancedMesh(
      mergeNormalizedParts([benchSeat, benchBack], true),
      stoneMat,
      24,
    );
    benchInst.name = 'ParkBenches';
    for (let b = 0; b < 24; b++) {
      const a = (b / 24) * Math.PI * 2;
      const bx = cx + Math.cos(a) * 52;
      const bz = cz + Math.sin(a) * 52;
      const by = getWindChimeSanctuaryHeight(bx, bz);
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      benchInst.setMatrixAt(b, dummy.matrix);
    }
    benchInst.instanceMatrix.needsUpdate = true;
    group.add(benchInst);

    // Wildflowers rendered via crossed floral petal sprites rather than bare octahedrons
    const flowerGeo = createBotanicalCanopyCardClusterGeometry(0.65, 0.45, 0.25);
    const flowerMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.sakuraBlossomSpray,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, 650);
    flowerInst.name = 'ParkWildflowers';
    const flowerPalette = [
      new THREE.Color('#fde047'),
      new THREE.Color('#fbcfe8'),
      new THREE.Color('#f8fafc'),
      new THREE.Color('#c4b5fd'),
    ];
    let fPlaced = 0;
    for (let f = 0; f < 1400 && fPlaced < 650; f++) {
      const a = rand() * Math.PI * 2;
      const rad = 22 + Math.sqrt(rand()) * 175;
      const fx = cx + Math.cos(a) * rad;
      const fz = cz + Math.sin(a) * rad;
      const canalInfo = getWindChimeCanalInfo(fx, fz);
      if (canalInfo.canalMask > 0.01) continue;
      const fy = getWindChimeSanctuaryHeight(fx, fz);
      if (fy < WIND_CHIME_WATER_LEVEL + 0.15) continue;
      dummy.position.set(fx, fy, fz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.65);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(fPlaced, dummy.matrix);
      flowerInst.setColorAt(fPlaced, flowerPalette[fPlaced % flowerPalette.length]);
      fPlaced++;
    }
    flowerInst.count = fPlaced;
    flowerInst.instanceMatrix.needsUpdate = true;
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
    group.add(flowerInst);

    this.scene.add(group);
  }

  public getAtmosphereMood(): WindChimeAtmosphereMood {
    return this.atmosphereMood;
  }

  private getMoodValue(mood: WindChimeAtmosphereMood = this.atmosphereMood): number {
    return mood === 'day' ? 0.0 : mood === 'night' ? 2.0 : 1.0;
  }

  public setAtmosphereMood(mood: WindChimeAtmosphereMood): void {
    this.atmosphereMood = mood;
    const moodValue = this.getMoodValue(mood);
    const duskAmount = mood === 'sunset' ? 1.0 : 0.0;
    const nightAmount = mood === 'night' ? 1.0 : 0.0;
    this.atmosphereState.timeOfDay = mood === 'day' ? 13.0 : mood === 'night' ? 22.0 : 17.5;

    if (mood === 'sunset') {
      this.sunDirection.copy(WIND_CHIME_DEFAULT_SUN_DIR);
    } else if (mood === 'day') {
      this.sunDirection.set(-0.32, 0.72, -0.62).normalize();
    } else {
      this.sunDirection.set(0.28, 0.55, -0.78).normalize();
    }

    if (this.directionalLight) {
      this.directionalLight.position.copy(this.sunDirection).multiplyScalar(220);
      this.directionalLight.target.position.set(0, 0, -6);
      this.directionalLight.target.updateMatrixWorld();
      if (mood === 'sunset') {
        this.directionalLight.color.set('#ffd28e');
        this.directionalLight.intensity = 2.75;
      } else if (mood === 'day') {
        this.directionalLight.color.set('#fff6e2');
        this.directionalLight.intensity = 2.15;
      } else {
        this.directionalLight.color.set('#8ab4f8');
        this.directionalLight.intensity = 0.52;
      }
    }

    if (this.ambientLight) {
      if (mood === 'sunset') {
        this.ambientLight.color.set('#ffd8be');
        this.ambientLight.intensity = 0.30;
      } else if (mood === 'day') {
        this.ambientLight.color.set('#f4f8ff');
        this.ambientLight.intensity = 0.58;
      } else {
        this.ambientLight.color.set('#28365c');
        this.ambientLight.intensity = 0.24;
      }
    }

    if (this.hemiLight) {
      if (mood === 'sunset') {
        this.hemiLight.color.set('#ffc9a8');
        this.hemiLight.groundColor.set('#344233');
        this.hemiLight.intensity = 0.48;
      } else if (mood === 'day') {
        this.hemiLight.color.set('#cce8ff');
        this.hemiLight.groundColor.set('#4b6b45');
        this.hemiLight.intensity = 0.68;
      } else {
        this.hemiLight.color.set('#2a3b68');
        this.hemiLight.groundColor.set('#141c24');
        this.hemiLight.intensity = 0.34;
      }
    }

    if (this.frontBounceLight) {
      if (mood === 'sunset') {
        this.frontBounceLight.color.set('#ffcfab');
        this.frontBounceLight.intensity = 0.36;
      } else if (mood === 'day') {
        this.frontBounceLight.color.set('#fff5e0');
        this.frontBounceLight.intensity = 0.55;
      } else {
        this.frontBounceLight.color.set('#ffb870');
        this.frontBounceLight.intensity = 0.22;
      }
    }

    const fogColor = new THREE.Color(
      mood === 'sunset' ? '#e0aca0' : mood === 'day' ? '#d4ebf9' : '#0f162c',
    );
    const baseDensity = mood === 'sunset' ? 0.00038 : mood === 'day' ? 0.00028 : 0.00062;
    const weather = this.atmosphereState.weather;
    const fogDensity =
      weather === 'mist' ? Math.max(baseDensity, 0.0013) : weather === 'rain' ? Math.max(baseDensity, 0.00095) : baseDensity;

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogColor);
      this.scene.fog.density = fogDensity;
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(fogColor);
    }

    const syncUniforms = (mat: THREE.ShaderMaterial | null) => {
      if (!mat) return;
      if (mat.uniforms.uMood) mat.uniforms.uMood.value = moodValue;
      if (mat.uniforms.uSunDir) mat.uniforms.uSunDir.value.copy(this.sunDirection);
      if (mat.uniforms.uSunDirection) mat.uniforms.uSunDirection.value.copy(this.sunDirection);
      if (mat.uniforms.uNightAmount) mat.uniforms.uNightAmount.value = nightAmount;
      if (mat.uniforms.uDuskAmount) mat.uniforms.uDuskAmount.value = duskAmount;
      if (mat.uniforms.uFogColor) mat.uniforms.uFogColor.value.copy(fogColor);
      if (mat.uniforms.uFogDensity) mat.uniforms.uFogDensity.value = fogDensity;
    };

    syncUniforms(this.skyMaterial);
    syncUniforms(this.horizonMountainMaterial);
    syncUniforms(this.chimeShimmerMaterial);
    syncUniforms(this.terrainMaterial);
    if (this.pondLanternReflMat) {
      this.pondLanternReflMat.opacity = mood === 'night' ? 0.42 : mood === 'sunset' ? 0.30 : 0.08;
    }
    syncUniforms(this.waterMaterial);
    syncUniforms(this.sakuraPetalMaterial);
    syncUniforms(this.doveMaterial);
    syncUniforms(this.waterfallMaterial);

    // Lantern point lights & emissive stone/paper lanterns glow warmly at sunset and brightly at night
    const lanternLightIntensity = mood === 'night' ? 3.8 : mood === 'sunset' ? 1.4 : 0.0;
    for (const pl of this.nightPointLights) {
      pl.intensity = lanternLightIntensity;
    }
    const emissiveStrength = mood === 'night' ? 2.2 : mood === 'sunset' ? 1.15 : 0.35;
    for (const mat of this.heroEmissiveLanternMaterials) {
      mat.emissiveIntensity = emissiveStrength;
    }
    if (this.heroUplightGroup) {
      this.heroUplightGroup.visible = mood === 'night';
    }

    if (this.canopyFieldGroup) {
      updateWindChimeCanopyFx(this.canopyFieldGroup, this.lastElapsedTime, moodValue);
    }
  }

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

    const inferredMood: WindChimeAtmosphereMood =
      nextHour >= 20.0 || nextHour <= 5.0
        ? 'night'
        : nextHour >= 16.0 || nextHour <= 8.0
          ? 'sunset'
          : 'day';
    this.setAtmosphereMood(inferredMood);
    this.weatherParticles?.setMode(nextWeather);
  }

  public startIntroFlyIn(): void {
    const spawn = this.getSpawnPoint();
    this.introPosCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 18.0, 86),
      new THREE.Vector3(0, 9.5, 62),
      new THREE.Vector3(0, 4.2, 50),
      spawn.position.clone(),
    ]);
    this.introLookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 10.5, -24),
      new THREE.Vector3(0, 8.0, -24),
      new THREE.Vector3(0, 6.8, -24),
      spawn.lookAt.clone(),
    ]);
    this.introFlyInElapsed = 0;
    this.introFlyInActive = true;
    this.lastIntroCamPos = null;
    this.lastIntroCamQuat = null;
  }

  public skipIntroFlyIn(): void {
    if (!this.introFlyInActive) return;
    this.introFlyInActive = false;
    this.introFlyInElapsed = this.introFlyInDuration;
    this.lastIntroCamPos = null;
    this.lastIntroCamQuat = null;
    if (this.boundCamera) {
      const spawn = this.getSpawnPoint();
      this.boundCamera.position.copy(spawn.position);
      this.boundCamera.lookAt(spawn.lookAt);
    }
  }

  public isIntroFlyInActive(): boolean {
    return this.introFlyInActive;
  }

  public setSharedAudioContext(ctx: AudioContext | null): void {
    if (ctx && ctx !== this.webAudioCtx) {
      if (this.webAudioCtx && this.ownsWebAudioCtx) {
        void this.webAudioCtx.close().catch(() => {});
      }
      this.webAudioCtx = ctx;
      this.ownsWebAudioCtx = false;
    }
  }

  private playKoshiFurinNote(pan = 0): number {
    // Japanese Hirajoshi / Koshi pentatonic chime frequencies (Hz)
    const scale = [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51];
    const freq = scale[this.chimeNoteIndex % scale.length];
    this.chimeNoteIndex++;

    try {
      if (typeof window === 'undefined') return freq;
      const sharedCtx = (window as unknown as { __audioContext?: AudioContext | null }).__audioContext ?? null;
      if (!this.webAudioCtx || (this.webAudioCtx.state as string) === 'closed') {
        if (sharedCtx && (sharedCtx.state as string) !== 'closed') {
          this.webAudioCtx = sharedCtx;
          this.ownsWebAudioCtx = false;
        } else {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (!AudioCtx) return freq;
          this.webAudioCtx = new AudioCtx();
          this.ownsWebAudioCtx = true;
        }
      }
      const ctxState = this.webAudioCtx.state as string;
      if (ctxState === 'suspended' || ctxState === 'interrupted') {
        void this.webAudioCtx.resume().catch(() => {});
      }
      const ctx = this.webAudioCtx;
      const now = ctx.currentTime;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.756, now); // glassy furin bell overtone
      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.045, now);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);

      let outputNode: AudioNode = gain;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
        gain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        outputNode.connect(ctx.destination);
      }

      osc1.connect(gain);
      osc2.connect(overtoneGain);
      overtoneGain.connect(gain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 2.7);
      osc2.stop(now + 1.2);
    } catch {
      // Headless / WebAudio restricted environment
    }
    return freq;
  }

  private spawnChimeSparkleBurst(worldPos: THREE.Vector3): void {
    const count = 24;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = worldPos.x + (Math.random() - 0.5) * 0.45;
      positions[i * 3 + 1] = worldPos.y + (Math.random() - 0.5) * 0.35;
      positions[i * 3 + 2] = worldPos.z + (Math.random() - 0.5) * 0.45;
      velocities[i * 3] = (Math.random() - 0.5) * 1.4;
      velocities[i * 3 + 1] = 0.5 + Math.random() * 1.3;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#ffe2b8',
      size: 0.24,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    points.name = 'ChimeSparkleBurst';
    this.scene.add(points);
    this.sparkleBursts.push({ points, velocities, age: 0, maxAge: 1.4 });
  }

  public ringChimeAtScreenPoint(
    ndcX: number,
    ndcY: number,
  ): { hit: boolean; frequency?: number; chimeName?: string } {
    if (!this.isInitialized || !this.boundCamera) return { hit: false };
    this.ndcVec.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndcVec, this.boundCamera);

    const targets: THREE.Object3D[] = this.chimeSwayGroups.map((g) => g.mesh);
    for (const p of this.heroAnimatedPivots) {
      targets.push(p.pivot);
    }

    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length === 0) return { hit: false };

    const hit = hits[0];
    const hitObj = hit.object;
    this.chimeImpulseMap.set(hitObj, { amp: 0.38, decayAt: this.lastElapsedTime + 3.2 });
    if (hitObj.parent) {
      this.chimeImpulseMap.set(hitObj.parent, { amp: 0.38, decayAt: this.lastElapsedTime + 3.2 });
    }
    this.spawnChimeSparkleBurst(hit.point);
    const freq = this.playKoshiFurinNote(ndcX);
    return { hit: true, frequency: freq, chimeName: hitObj.name || 'FurinChime' };
  }

  private createTanzakuWishTexture(text: string): THREE.Texture {
    if (typeof document !== 'undefined') {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 384;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const grad = ctx.createLinearGradient(0, 0, 0, 384);
          grad.addColorStop(0, '#fff4f7');
          grad.addColorStop(0.55, '#ffd7e4');
          grad.addColorStop(1, '#f9c2d6');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 128, 384);
          ctx.strokeStyle = '#d49a52';
          ctx.lineWidth = 4;
          ctx.strokeRect(8, 8, 112, 368);
          ctx.fillStyle = '#3b1e28';
          ctx.font = 'bold 20px Georgia, serif';
          ctx.textAlign = 'center';
          const chars = Array.from(text.slice(0, 14));
          chars.forEach((ch, idx) => {
            ctx.fillText(ch, 64, 46 + idx * 23);
          });
          const tex = new THREE.CanvasTexture(canvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          return tex;
        }
      } catch {
        // Fallback to procedural texture in headless Node
      }
    }
    return this.texPack!.tanzakuPink;
  }

  public hangWishTanzaku(text: string): { id: string; position: THREE.Vector3 } {
    const idx = this.wishCount++;
    const anchor =
      this.heroSakuraWishAnchors.length > 0
        ? this.heroSakuraWishAnchors[idx % this.heroSakuraWishAnchors.length].clone()
        : new THREE.Vector3(
            Math.cos(idx * 1.1) * 5.2,
            getWindChimeSanctuaryHeight(0, -24) + 3.6 + (idx % 3) * 0.35,
            -24 + Math.sin(idx * 1.1) * 5.2,
          );

    const pivot = new THREE.Group();
    const id = `wish-tanzaku-${idx + 1}`;
    pivot.name = id;
    pivot.position.copy(anchor);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.36, 5),
      new THREE.MeshStandardMaterial({ color: '#d8b46c', roughness: 0.7 }),
    );
    cord.position.y = -0.18;
    pivot.add(cord);

    const wishTex = this.createTanzakuWishTexture(text);
    const ribbon = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.56),
      new THREE.MeshStandardMaterial({
        map: wishTex,
        emissive: '#ffb8cf',
        emissiveIntensity: 0.55,
        side: THREE.DoubleSide,
        roughness: 0.55,
      }),
    );
    ribbon.position.y = -0.62;
    pivot.add(ribbon);

    (this.wishRibbonGroup ?? this.scene).add(pivot);
    this.heroAnimatedPivots.push({ pivot, phase: idx * 0.9, amp: 0.14 });
    this.spawnChimeSparkleBurst(anchor);
    this.playKoshiFurinNote(0);
    return { id, position: anchor };
  }

  public releasePondLantern(): { id: string; position: THREE.Vector3 } {
    const idx = this.pondLanterns.length;
    const angle = 0.55 + idx * 0.48;
    const radius = 19.5 + (idx % 4) * 2.8;
    const lx = Math.cos(angle) * radius;
    const lz = -24 + Math.sin(angle) * radius;
    const ly = WIND_CHIME_WATER_LEVEL + 0.04;

    const lantern = new THREE.Group();
    const id = `pond-lantern-${idx + 1}`;
    lantern.name = id;
    lantern.position.set(lx, ly, lz);

    const baseWood = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.07, 0.56),
      new THREE.MeshStandardMaterial({ color: '#5c3a24', roughness: 0.85 }),
    );
    baseWood.position.y = 0.035;
    lantern.add(baseWood);

    const paperShade = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.46, 0.38),
      new THREE.MeshStandardMaterial({
        color: '#fff2cc',
        emissive: '#ffaa44',
        emissiveIntensity: 1.85,
        roughness: 0.45,
      }),
    );
    paperShade.position.y = 0.3;
    lantern.add(paperShade);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.04, 0.44),
      new THREE.MeshStandardMaterial({ color: '#46291a', roughness: 0.82 }),
    );
    cap.position.y = 0.54;
    lantern.add(cap);

    this.scene.add(lantern);
    this.pondLanterns.push({
      group: lantern,
      angle,
      radius,
      speed: 0.035 + (idx % 3) * 0.008,
      phase: idx * 1.3,
    });
    return { id, position: new THREE.Vector3(lx, ly, lz) };
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastDeltaTime = deltaTime;
    this.lastElapsedTime = elapsedTime;

    // Phase 0: 6.5s Cinematic Intro Fly-In camera spline (auto-yields on external camera move/teleport)
    if (this.introFlyInActive && this.boundCamera && this.introPosCurve && this.introLookCurve) {
      const movedExternally =
        (this.lastIntroCamPos !== null &&
          this.boundCamera.position.distanceToSquared(this.lastIntroCamPos) > 1e-4) ||
        (this.lastIntroCamQuat !== null &&
          this.boundCamera.quaternion.angleTo(this.lastIntroCamQuat) > 1e-3);
      if (movedExternally) {
        this.introFlyInActive = false;
        this.lastIntroCamPos = null;
        this.lastIntroCamQuat = null;
      } else {
        this.introFlyInElapsed += Math.min(deltaTime, 0.05);
        const rawT = Math.min(1.0, this.introFlyInElapsed / this.introFlyInDuration);
        const easedT = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
        this.introPosCurve.getPoint(easedT, this.scratchVec3A);
        this.introLookCurve.getPoint(easedT, this.scratchVec3B);
        this.boundCamera.position.copy(this.scratchVec3A);
        this.boundCamera.lookAt(this.scratchVec3B);
        if (!this.lastIntroCamPos) this.lastIntroCamPos = new THREE.Vector3();
        if (!this.lastIntroCamQuat) this.lastIntroCamQuat = new THREE.Quaternion();
        this.lastIntroCamPos.copy(this.boundCamera.position);
        this.lastIntroCamQuat.copy(this.boundCamera.quaternion);
        if (rawT >= 1.0) {
          this.introFlyInActive = false;
          this.lastIntroCamPos = null;
          this.lastIntroCamQuat = null;
        }
      }
    }

    if (this.skyMaterial) this.skyMaterial.uniforms.uTime.value = elapsedTime;
    if (this.waterMaterial) this.waterMaterial.uniforms.uTime.value = elapsedTime;
    if (this.chimeShimmerMaterial) this.chimeShimmerMaterial.uniforms.uTime.value = elapsedTime;
    if (this.sakuraPetalMaterial) this.sakuraPetalMaterial.uniforms.uTime.value = elapsedTime;
    if (this.doveMaterial) this.doveMaterial.uniforms.uTime.value = elapsedTime;
    if (this.waterfallMaterial) this.waterfallMaterial.uniforms.uTime.value = elapsedTime;
    if (this.incenseSmoke) this.incenseSmoke.uniforms.uTime.value = elapsedTime;

    if (this.canopyFieldGroup) {
      updateWindChimeCanopyFx(this.canopyFieldGroup, elapsedTime, this.getMoodValue());
    }

    const windSway = this.currentConfig?.wind?.swayIntensity ?? 0.78;
    for (let i = 0; i < this.heroAnimatedPivots.length; i++) {
      const p = this.heroAnimatedPivots[i];
      let boost = 0;
      const imp = this.chimeImpulseMap.get(p.pivot);
      if (imp) {
        const rem = imp.decayAt - elapsedTime;
        if (rem > 0) {
          boost = imp.amp * (rem / 3.2);
        } else {
          this.chimeImpulseMap.delete(p.pivot);
        }
      }
      const amp = p.amp * windSway + boost;
      p.pivot.rotation.x = Math.sin(elapsedTime * 1.65 + p.phase) * amp;
      p.pivot.rotation.z = Math.cos(elapsedTime * 1.28 + p.phase * 1.2) * amp * 1.3;
    }

    // Living Motion: swimming Koi fish & gentle bamboo Shishi-odoshi water rockers
    for (let i = 0; i < this.koiSwimPivots.length; i++) {
      const k = this.koiSwimPivots[i];
      k.pivot.rotation.y = elapsedTime * k.speed + k.phase;
      k.pivot.position.y = k.baseY + Math.sin(elapsedTime * 1.6 + k.phase) * 0.025;
      if (k.tailPivot) {
        k.tailPivot.rotation.y = Math.sin(elapsedTime * 6.2 + k.phase) * 0.25;
      }
    }
    for (let i = 0; i < this.shishiOdoshiPivots.length; i++) {
      const rocker = this.shishiOdoshiPivots[i];
      const cycle = (elapsedTime * 0.28 + i * 0.5) % 1.0;
      const tip = cycle > 0.85 ? Math.sin(((cycle - 0.85) / 0.15) * Math.PI) * 0.52 : -0.12 + cycle * 0.14;
      rocker.rotation.x = tip;
    }

    // Floating user Pond Lanterns drifting gently on Mirror Koi Pond
    for (let i = 0; i < this.pondLanterns.length; i++) {
      const l = this.pondLanterns[i];
      const ang = l.angle + elapsedTime * l.speed;
      l.group.position.x = Math.cos(ang) * l.radius;
      l.group.position.z = -24 + Math.sin(ang) * l.radius;
      l.group.position.y = WIND_CHIME_WATER_LEVEL + 0.04 + Math.sin(elapsedTime * 1.8 + l.phase) * 0.025;
      l.group.rotation.y = -ang + Math.sin(elapsedTime * 0.7 + l.phase) * 0.12;
    }

    // Click-to-ring golden sparkle bursts
    for (let i = this.sparkleBursts.length - 1; i >= 0; i--) {
      const b = this.sparkleBursts[i];
      b.age += deltaTime;
      if (b.age >= b.maxAge) {
        this.scene.remove(b.points);
        b.points.geometry.dispose();
        (b.points.material as THREE.Material).dispose();
        this.sparkleBursts.splice(i, 1);
        continue;
      }
      const posAttr = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < posAttr.count; k++) {
        posAttr.setXYZ(
          k,
          posAttr.getX(k) + b.velocities[k * 3] * deltaTime,
          posAttr.getY(k) + b.velocities[k * 3 + 1] * deltaTime,
          posAttr.getZ(k) + b.velocities[k * 3 + 2] * deltaTime,
        );
      }
      posAttr.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - b.age / b.maxAge);
    }

    // Distance-culled, 30 Hz throttled propagating wind-wave sway across instanced wind chimes
    if (this.lastChimeAnimTime < 0 || Math.abs(elapsedTime - this.lastChimeAnimTime) >= 0.032) {
      this.lastChimeAnimTime = elapsedTime;
      const camX = this.boundCamera ? this.boundCamera.position.x : 0;
      const camZ = this.boundCamera ? this.boundCamera.position.z : 0;
      for (let g = 0; g < this.chimeSwayGroups.length; g++) {
        const grp = this.chimeSwayGroups[g];
        const dx = camX - grp.centerX;
        const dz = camZ - grp.centerZ;
        if (dx * dx + dz * dz > grp.maxActiveDistSq) continue;

        let meshBoost = 0;
        const imp = this.chimeImpulseMap.get(grp.mesh);
        if (imp) {
          const rem = imp.decayAt - elapsedTime;
          if (rem > 0) {
            meshBoost = imp.amp * 0.45 * (rem / 3.2);
          } else {
            this.chimeImpulseMap.delete(grp.mesh);
          }
        }
        const effAmp = grp.swayAmp * windSway + meshBoost;

        const count = grp.baseMatrices.length;
        for (let i = 0; i < count; i++) {
          const ph = grp.phases[i];
          const rx = Math.sin(elapsedTime * 1.55 + ph) * effAmp;
          const rz = Math.cos(elapsedTime * 1.22 + ph * 1.25) * effAmp * 1.25;
          this.scratchEuler.set(rx, 0, rz);
          this.scratchRotMat.makeRotationFromEuler(this.scratchEuler);
          this.scratchMat4.multiplyMatrices(grp.baseMatrices[i], this.scratchRotMat);
          grp.mesh.setMatrixAt(i, this.scratchMat4);
        }
        grp.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.weatherParticles && this.boundCamera) {
      this.weatherParticles.update(deltaTime, elapsedTime, this.boundCamera.position);
    }

    if (this.boundCamera) {
      this.worldRuntime.update(this.boundCamera, elapsedTime);
    }
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (this.pipeline) {
      this.pipeline.render(this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer?.render?.(this.scene, camera);
  }

  public updateConfig(newConfig: Partial<SpaceConfig>): void {
    if (!this.currentConfig) return;
    this.currentConfig = {
      ...this.currentConfig,
      ...newConfig,
      fog: { ...this.currentConfig.fog, ...(newConfig.fog || {}) },
      sky: { ...this.currentConfig.sky, ...(newConfig.sky || {}) },
      wind: { ...this.currentConfig.wind, ...(newConfig.wind || {}) },
      lighting: { ...this.currentConfig.lighting, ...(newConfig.lighting || {}) },
      camera: { ...this.currentConfig.camera, ...(newConfig.camera || {}) },
    };
    this.onConfigUpdate?.(this.currentConfig);
  }

  public getGroundHeight(x: number, z: number): number {
    return getWindChimeSanctuaryHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const sy = getWindChimeSanctuaryHeight(0, 42) + 2.95;
    return {
      position: new THREE.Vector3(0, sy, 42),
      lookAt: new THREE.Vector3(0, 5.2, -24),
    };
  }

  public getWanderBounds(): IWanderBounds {
    return {
      radius: 1150,
      center: new THREE.Vector3(0, 0, 0),
      minX: -1150,
      maxX: 1150,
      minZ: -1150,
      maxZ: 1150,
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    const poi = (
      name: string,
      region: string,
      x: number,
      z: number,
      lx: number,
      lz: number,
      heightAboveGround = 2.4,
      lookHeight = 6.0,
    ): IPointOfInterest => ({
      name,
      region,
      position: new THREE.Vector3(x, getWindChimeSanctuaryHeight(x, z) + heightAboveGround, z),
      lookAt: new THREE.Vector3(lx, getWindChimeSanctuaryHeight(lx, lz) + lookHeight, lz),
      dwellTime: 18,
    });

    return [
      poi('Đường Hầm Chuông Gió Furin Komichi & Hồ Gương', 'Trung tâm', 0, 22, 0, -24, 2.0, 6.2),
      poi('Cây Anh Đào Cổ Thụ 30m & Cầu Gỗ Đỏ Taiko-bashi', 'Trung tâm', 0, 6, 0, -24, 2.4, 8.5),
      poi('Đường Hầm Chuông Gió Bắc (Furin Komichi)', 'Trung tâm', 0, -128, 0, -210, 2.2, 3.8),
      poi('Đường Hầm Cổng Torii Fushimi Inari', 'Chùa Cổ', 0, -262, 0, -370, 2.2, 4.5),
      poi('Chùa Cổ Ngũ Tầng & Lầu Chuông Shōrō', 'Chùa Cổ', 0, -356, -8, -412, 2.4, 12.0),
      poi('Cổng Chuông Đồng Rồng Mái Chùa', 'Chùa Cổ', 0, -375.2, 0, -382, 3.65, 5.95),
      poi('Vườn Hoa Anh Đào & Trà Quán', 'Vườn Hoa Anh Đào', 438, -20, 460, -40, 3.0, 2.4),
      poi('Con đường Mưa Cánh Hoa Anh Đào', 'Vườn Hoa Anh Đào', 486, -82, 460, -40, 2.4, 5.0),
      poi('Rừng Tre & Cầu Gỗ Suối Sen Thác Nước', 'Rừng Tre & Suối Sen', -460.0, -13.5, -471.0, -55.0, 2.55, 1.95),
      poi('Chuông Gió Ống Trúc & Trà Thất Rừng Tre', 'Rừng Tre & Suối Sen', -491.1, -32.3, -492.5, -34.0, 3.85, 3.85),
      poi('Quảng trường Công Viên Đại Cảnh (100K)', 'Công Viên Đại Cảnh', 0, 390, 0, 460, 2.4, 5.0),
      poi('Thủy Đình Trà Đạo Kênh Sen (Ukimidō)', 'Công Viên Đại Cảnh', 64, 198, 79.3, 157.2, 3.2, 2.8),
      poi('Vòng Vọng Cảnh Chuông Gió Công Viên', 'Công Viên Đại Cảnh', 64, 512, 0, 460, 2.2, 4.0),
    ];
  }

  public dispose(): void {
    this.isInitialized = false;
    this.introFlyInActive = false;
    this.introPosCurve = null;
    this.introLookCurve = null;
    this.lastIntroCamPos = null;
    this.lastIntroCamQuat = null;
    this.chimeSwayGroups = [];
    this.heroAnimatedPivots = [];
    this.koiSwimPivots = [];
    this.shishiOdoshiPivots = [];
    this.heroEmissiveLanternMaterials = [];
    this.pondLanternReflMat = null;
    this.heroUplightGroup = null;
    this.heroSakuraWishAnchors = [];
    this.introFlyInActive = false;
    this.introFlyInElapsed = 0;
    this.introPosCurve = null;
    this.introLookCurve = null;
    this.lastIntroCamPos = null;
    this.lastIntroCamQuat = null;
    this.wishRibbonGroup = null;
    this.pondLanterns = [];
    this.sparkleBursts = [];
    this.chimeImpulseMap.clear();
    this.nightPointLights = [];
    this.canopyFieldGroup = null;
    if (this.webAudioCtx) {
      if (this.ownsWebAudioCtx) {
        void this.webAudioCtx.close().catch(() => {});
      }
      this.webAudioCtx = null;
      this.ownsWebAudioCtx = false;
    }
    this.weatherParticles?.dispose();
    this.weatherParticles = null;
    this.incenseSmoke?.dispose();
    this.incenseSmoke = null;
    this.pipeline?.dispose();
    this.pipeline = null;
    this.worldRuntime.dispose();

    ThreeResourceDisposer.disposeHierarchy(this.scene);

    disposeWindChimeTexturePack(this.texPack);
    this.texPack = null;
    for (const set of this.pbrSets) {
      disposePbrTextureSet(set);
    }
    this.pbrSets = [];
    this.botanicalLeafTex?.dispose();
    this.botanicalLeafTex = null;
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;

    if (this.boundCamera) {
      this.boundCamera.far = this.prevCameraFar;
      this.boundCamera.updateProjectionMatrix();
      this.boundCamera = null;
    }
    this.boundRenderer = null;
    this.skyMaterial = null;
    this.horizonMountainMaterial = null;
    this.chimeShimmerMaterial = null;
    this.terrainMaterial = null;
    this.waterMaterial = null;
    this.sakuraPetalMaterial = null;
    this.doveMaterial = null;
    this.waterfallMaterial = null;
    this.ambientLight = null;
    this.hemiLight = null;
    this.directionalLight = null;
    this.frontBounceLight = null;
    this.scene.clear();
  }
}
