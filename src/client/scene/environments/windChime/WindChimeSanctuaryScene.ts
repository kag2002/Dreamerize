import * as THREE from 'three';
import { mulberry32 } from '../../framework/math';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { buildChunkedTerrainGroup, buildWarpedWaterMesh } from '../../framework/TerrainChunkBuilder';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import {
  PbrTextureSet,
  createStoneMasonryPbrTextures,
  createTerracottaRoofPbrTextures,
  createOakBarkPbrTextures,
  createTimberBeamPbrTextures,
  createBotanicalLeafAtlasTexture,
  disposePbrTextureSet,
} from '../../textures/pbrTextures';
import {
  WindChimeTexturePack,
  createWindChimeTexturePack,
  disposeWindChimeTexturePack,
} from '../../textures/windChimePbrTextures';
import {
  createVietnameseCurvedRoofGeometry,
  createNotchedLotusPadGeometry,
  createForegroundLotusFlowerParts,
  createBronzeIncenseTripodParts,
  createLotusFinialParts,
  createIncenseSmokeSystem,
  IncenseSmokeHandle,
} from '../vietnam/vietnamGeometryHelpers';
import {
  createWeatherParticlesSystem,
  WeatherMode,
  WeatherParticlesHandle,
} from '../../shaders/livingNatureSystem';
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
} from '../../shaders/windChimeSanctuaryShader';
import { WIND_CHIME_AUDIO_CONFIG } from './windChimeAudioConfig';
import type {
  ChimeSwayInstance,
  FurinBellVariant,
  HeroAnimatedPivot,
  WindChimeBuilderContext,
} from './windChimeBuilderTypes';
import { buildWindChimeFullMapLandscape } from './windChimeFullMapBuilder';
import { mergeStaticMeshesByMaterial } from '../../framework/StaticMeshMerger';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';
import { buildWindChimeHeroLandmarks } from './windChimeHeroLandmarksBuilder';
import {
  applyWindWavePhases,
  buildWindChimeCanopyField,
  updateWindChimeCanopyFx,
} from './windChimeCanopyFieldBuilder';
import {
  buildSkyPmremEnvironment as buildSkyPmremEnvironmentImpl,
  buildHorizonMountainRim as buildHorizonMountainRimImpl,
  createSolidPagodaRoofGeometry as createSolidPagodaRoofGeometryImpl,
  createFurinBellGeometry as createFurinBellGeometryImpl,
  buildHeroBronzeDragonChimeGroup as buildHeroBronzeDragonChimeGroupImpl,
  createBambooTubularChimeGeometry as createBambooTubularChimeGeometryImpl,
  buildCentralWindChimePlaza as buildCentralWindChimePlazaImpl
} from './builders/skyHorizonAndChimeGeometry';
import {
  buildSpawnForecourtAndPondReflections as buildSpawnForecourtAndPondReflectionsImpl,
  buildZenTemplePagodaDistrict as buildZenTemplePagodaDistrictImpl
} from './builders/forecourtAndZenTemple';
import {
  buildCherryBlossomGardenDistrict as buildCherryBlossomGardenDistrictImpl
} from './builders/cherryBlossomDistrict';
import {
  buildBambooForestStreamDistrict as buildBambooForestStreamDistrictImpl,
  buildGrandSerenityParkDistrict as buildGrandSerenityParkDistrictImpl,
  setAtmosphereMood as setAtmosphereMoodImpl,
  playKoshiFurinNote as playKoshiFurinNoteImpl
} from './builders/bambooParkMoodAndAudio';


export type WindChimeAtmosphereMood = 'day' | 'sunset' | 'night';

export interface KoiSwimPivot {
  pivot: THREE.Object3D;
  tailPivot?: THREE.Object3D;
  speed: number;
  phase: number;
  baseY: number;
}

export interface FloatingPondLantern {
  group: THREE.Group;
  angle: number;
  radius: number;
  speed: number;
  phase: number;
}

export interface SparkleBurst {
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

export { mulberry32 };

/**
 * Merges parts preserving UV coordinates when `preserveUv = true` (synthesizes planar UVs if any part lacks them).
 */
export function mergeNormalizedParts(parts: THREE.BufferGeometry[], preserveUv = false): THREE.BufferGeometry {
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
export function createBotanicalCanopyCardClusterGeometry(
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

  /** @internal */ scene: THREE.Scene;
  /** @internal */ currentConfig: SpaceConfig | null = null;
  /** @internal */ isInitialized = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  /** @internal */ boundRenderer: THREE.WebGLRenderer | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ pipeline: CinematicPipeline | null = null;
  /** @internal */ readonly worldRuntime = new WorldRuntime({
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

  /** @internal */ prevCameraFar = 1000;
  /** @internal */ lastDeltaTime = 0.016;
  /** @internal */ lastElapsedTime = 0.0;
  /** @internal */ lastChimeAnimTime = -1;

  /** @internal */ ambientLight: THREE.AmbientLight | null = null;
  /** @internal */ hemiLight: THREE.HemisphereLight | null = null;
  /** @internal */ directionalLight: THREE.DirectionalLight | null = null;
  /** @internal */ frontBounceLight: THREE.DirectionalLight | null = null;
  /** @internal */ nightPointLights: THREE.PointLight[] = [];
  /** @internal */ sunDirection = WIND_CHIME_DEFAULT_SUN_DIR.clone();

  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonMountainMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ chimeShimmerMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ terrainMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ sakuraPetalMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ doveMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterfallMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ weatherParticles: WeatherParticlesHandle | null = null;
  /** @internal */ incenseSmoke: IncenseSmokeHandle | null = null;

  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;
  /** @internal */ texPack: WindChimeTexturePack | null = null;
  /** @internal */ pbrSets: PbrTextureSet[] = [];
  /** @internal */ botanicalLeafTex: THREE.Texture | null = null;

  /** @internal */ canopyFieldGroup: THREE.Group | null = null;
  /** @internal */ chimeSwayGroups: ChimeSwayInstance[] = [];
  /** @internal */ heroAnimatedPivots: HeroAnimatedPivot[] = [];
  /** @internal */ koiSwimPivots: KoiSwimPivot[] = [];
  /** @internal */ shishiOdoshiPivots: THREE.Object3D[] = [];
  /** @internal */ heroEmissiveLanternMaterials: THREE.MeshStandardMaterial[] = [];
  /** @internal */ pondLanternReflMat: THREE.MeshBasicMaterial | null = null;
  /** @internal */ heroUplightGroup: THREE.Group | null = null;
  /** @internal */ heroSakuraWishAnchors: THREE.Vector3[] = [];
  /** @internal */ wishRibbonGroup: THREE.Group | null = null;
  /** @internal */ wishCount = 0;
  /** @internal */ pondLanterns: FloatingPondLantern[] = [];
  /** @internal */ sparkleBursts: SparkleBurst[] = [];
  /** @internal */ chimeImpulseMap = new Map<THREE.Object3D, { amp: number; decayAt: number }>();

  /** @internal */ atmosphereMood: WindChimeAtmosphereMood = 'sunset';
  /** @internal */ atmosphereState: { timeOfDay: number; weather: WeatherMode } = {
    timeOfDay: 17.5,
    weather: 'clear',
  };

  // Phase 0: 6.5s Cinematic Intro Fly-In state
  /** @internal */ introFlyInActive = false;
  /** @internal */ introFlyInElapsed = 0;
  /** @internal */ readonly introFlyInDuration = 6.5;
  /** @internal */ introPosCurve: THREE.CatmullRomCurve3 | null = null;
  /** @internal */ introLookCurve: THREE.CatmullRomCurve3 | null = null;
  /** @internal */ lastIntroCamPos: THREE.Vector3 | null = null;
  /** @internal */ lastIntroCamQuat: THREE.Quaternion | null = null;

  // Phase 6/7: Click-to-ring raycaster & WebAudio resonant bell synthesizer
  /** @internal */ readonly raycaster = new THREE.Raycaster();
  /** @internal */ readonly ndcVec = new THREE.Vector2();
  /** @internal */ webAudioCtx: AudioContext | null = null;
  /** @internal */ ownsWebAudioCtx = false;
  /** @internal */ chimeNoteIndex = 0;

  /** @internal */ readonly scratchMat4 = new THREE.Matrix4();
  /** @internal */ readonly scratchRotMat = new THREE.Matrix4();
  /** @internal */ readonly scratchEuler = new THREE.Euler();
  /** @internal */ readonly scratchVec3A = new THREE.Vector3();
  /** @internal */ readonly scratchVec3B = new THREE.Vector3();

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
    this.introFlyInElapsed = 0;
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
      entry.pivot.userData.animated = true;
      if (!registeredPivots.has(entry.pivot)) {
        registeredPivots.add(entry.pivot);
        this.heroAnimatedPivots.push(entry);
      }
    }

    mergeStaticMeshesByMaterial(fullMapGroup, {
      excludeNames: [/water|pond|stream|canal|cascade|waterfall|koi|dove|lantern|chime|furin|petal|firefly|wheel|shishi|toro|bell/i],
      labelPrefix: 'WindChimeStaticMerged',
    });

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

  /** @internal */ buildSkyPmremEnvironment(renderer: THREE.WebGLRenderer): void { return buildSkyPmremEnvironmentImpl.call(this, renderer); }

  /** @internal */ buildSkyAndGround(headless = false): void {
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

  /** @internal */ buildHorizonMountainRim(): void { return buildHorizonMountainRimImpl.call(this); }

  /**
   * Builds a symmetric, watertight 4-sided curved upturned Asian pagoda roof
   * (4 radial hipped slopes + top ridge cap + downward soffit + outer fascia rim -
   * completely symmetric at all 4 corners with zero diagonal PlaneGeometry crinkling).
   */
  /** @internal */ createSolidPagodaRoofGeometry(
    baseWidth: number,
    baseDepth: number,
    topWidth: number,
    topDepth: number,
    height: number,
    eaveFlare = 0.24,
    thickness = 0.22,
    segX = 8,
    segZ = 8,
  ): THREE.BufferGeometry { return createSolidPagodaRoofGeometryImpl.call(this, baseWidth, baseDepth, topWidth, topDepth, height, eaveFlare, thickness, segX, segZ); }

  /**
   * Sculpted Reference Image 1: Nambu Tekki / Ceramic Furin Bell silhouette via smooth 22-seg LatheGeometry
   * (with dome crown, tapered flared lip, small top eyelet & inner clapper - zero upward-protruding rod).
   */
  /** @internal */ createFurinBellGeometry(variant: 'dome' | 'ribbed' | 'pinecone' | 'cone' | 'bowl' = 'dome'): THREE.BufferGeometry { return createFurinBellGeometryImpl.call(this, variant); }

  /** @internal */ createFurinRibbonGeometry(): THREE.BufferGeometry {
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
  /** @internal */ buildHeroBronzeDragonChimeGroup(scale = 1.0): THREE.Group { return buildHeroBronzeDragonChimeGroupImpl.call(this, scale); }

  /**
   * Compact solid geometry for Instanced Bronze Dragon Chimes across pagoda eaves & temple racks.
   */
  /** @internal */ createBronzePagodaChimeGeometry(): THREE.BufferGeometry {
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
  /** @internal */ createBambooTubularChimeGeometry(): THREE.BufferGeometry { return createBambooTubularChimeGeometryImpl.call(this); }

  /** @internal */ registerChimeSway(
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

  /** @internal */ buildCentralWindChimePlaza(
    stonePbr: PbrTextureSet,
    roofPbr: PbrTextureSet,
    _barkPbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void { return buildCentralWindChimePlazaImpl.call(this, stonePbr, roofPbr, _barkPbr, timberPbr); }

  /**
   * Builds the Spawn Ceremonial Forecourt (guardian stone Tōrō lanterns + stepped welcome threshold),
   * an instanced ring of floating Sakura Petal Water Drifts around the Mirror Koi Pond shoreline,
   * and pre-seeds 14 drifting glowing Tōrō Nagashi lotus lanterns circling the Hero Sakura Island.
   */
  /** @internal */ buildSpawnForecourtAndPondReflections(
    stonePbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void { return buildSpawnForecourtAndPondReflectionsImpl.call(this, stonePbr, timberPbr); }

  /** @internal */ buildZenTemplePagodaDistrict(
    stonePbr: PbrTextureSet,
    roofPbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void { return buildZenTemplePagodaDistrictImpl.call(this, stonePbr, roofPbr, timberPbr); }

  /** @internal */ buildCherryBlossomGardenDistrict(
    barkPbr: PbrTextureSet,
    roofPbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
    stonePbr: PbrTextureSet,
  ): void { return buildCherryBlossomGardenDistrictImpl.call(this, barkPbr, roofPbr, timberPbr, stonePbr); }

  /** @internal */ buildBambooForestStreamDistrict(
    stonePbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void { return buildBambooForestStreamDistrictImpl.call(this, stonePbr, timberPbr); }

  /** @internal */ buildGrandSerenityParkDistrict(
    stonePbr: PbrTextureSet,
    roofPbr: PbrTextureSet,
    barkPbr: PbrTextureSet,
    timberPbr: PbrTextureSet,
  ): void { return buildGrandSerenityParkDistrictImpl.call(this, stonePbr, roofPbr, barkPbr, timberPbr); }

  public getAtmosphereMood(): WindChimeAtmosphereMood {
    return this.atmosphereMood;
  }

  /** @internal */ getMoodValue(mood: WindChimeAtmosphereMood = this.atmosphereMood): number {
    return mood === 'day' ? 0.0 : mood === 'night' ? 2.0 : 1.0;
  }

  public setAtmosphereMood(mood: WindChimeAtmosphereMood): void { return setAtmosphereMoodImpl.call(this, mood); }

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

  /** @internal */ playKoshiFurinNote(pan = 0): number { return playKoshiFurinNoteImpl.call(this, pan); }

  /** @internal */ spawnChimeSparkleBurst(worldPos: THREE.Vector3): void {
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

  /** @internal */ createTanzakuWishTexture(text: string): THREE.Texture {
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
      const mobile = isMobileOrTabletDevice();
      for (let g = 0; g < this.chimeSwayGroups.length; g++) {
        const grp = this.chimeSwayGroups[g];
        const dx = camX - grp.centerX;
        const dz = camZ - grp.centerZ;
        const distSq = dx * dx + dz * dz;
        if (mobile) {
          const cullDistSq = Math.max(grp.maxActiveDistSq * 2.1, 220 * 220);
          grp.mesh.visible = distSq <= cullDistSq;
        }
        if (distSq > grp.maxActiveDistSq) continue;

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
    this.introFlyInElapsed = 0;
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
    this.scene.environment = null;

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
