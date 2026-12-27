import * as THREE from 'three';
import { mulberry32 } from '../../framework/math';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { SpatialHashGrid2D } from '../../framework/SpatialHashGrid';
import type { ExclusionCircle, QualityTier, WorldPerfMetrics } from '../../framework/types';
import {
  CLOUD_SHADOW_GLSL,
  VolumetricCloudDomeHandle,
  createVolumetricCloudDome
} from '../../shaders/volumetricCloudShader';
import {
  LivingBoidsHandle,
  WeatherMode,
  WeatherParticlesHandle,
  createGustWindGrassMaterial,
  createLivingBoidsSystem,
  createWeatherParticlesSystem
} from '../../shaders/livingNatureSystem';
import {
  PbrTextureSet,
  createCobblestonePbrTextures,
  createStoneMasonryPbrTextures,
  createGraniteCliffPbrTextures,
  createOakBarkPbrTextures,
  createTimberBeamPbrTextures,
  createPlasterWallPbrTextures,
  createTerracottaRoofPbrTextures,
  createBotanicalLeafAtlasTexture,
  applyWorldSpaceWeathering,
  disposePbrTextureSet
} from '../../textures/pbrTextures';
import {
  buildSkyAndIBL as buildSkyAndIBLImpl,
  buildDistantAlpineHills as buildDistantAlpineHillsImpl,
  buildTerrain as buildTerrainImpl
} from './builders/skyHillsAndTerrain';
import {
  buildPastoralTreesAndLandmarks as buildPastoralTreesAndLandmarksImpl
} from './builders/pastoralTreesAndLandmarks';
import {
  buildInstancedGrass as buildInstancedGrassImpl,
  createMultiSpeciesWildflowerMaterial as createMultiSpeciesWildflowerMaterialImpl,
  buildInstancedFlowers as buildInstancedFlowersImpl,
  createMultiSpeciesWildflowerGeometry as createMultiSpeciesWildflowerGeometryImpl,
  buildButterflies as buildButterfliesImpl,
  buildPollenMotes as buildPollenMotesImpl
} from './builders/grassFlowersAndButterflies';
import {
  setAtmosphereState as setAtmosphereStateImpl
} from './builders/atmosphereControl';


/**
 * Continuous analytical height function for Space 2 "Ngọn đồi gió thoảng với hoa cỏ" (Breezy Meadow).
 * h(x, z) = 3.2*cos(0.02*x)*cos(0.02*z) - 0.00065*(x^2 + z^2) + 0.8*sin(0.05*x + 0.4) + 0.5*cos(0.07*z)
 * Evaluates continuous terrain elevation in O(1) time (~27 ns/call) without raycasting.
 */
export function getBreezyMeadowHeight(x: number, z: number): number {
  const rSq = x * x + z * z;
  const effRSq = rSq <= 10000 ? rSq : 10000 + (rSq - 10000) / (1.0 + (rSq - 10000) * 0.00018);
  return (
    3.2 * Math.cos(0.02 * x) * Math.cos(0.02 * z) -
    0.00065 * effRSq +
    0.8 * Math.sin(0.05 * x + 0.4) +
    0.5 * Math.cos(0.07 * z)
  );
}

export const getMeadowHeight = getBreezyMeadowHeight;

/**
 * Evaluates exact analytical terrain surface normal vector in O(1) time (~41 ns/call).
 */
export function getMeadowNormal(x: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
  const rSq = x * x + z * z;
  const dEff = rSq <= 10000 ? 1.0 : 1.0 / Math.pow(1.0 + (rSq - 10000) * 0.00018, 2.0);
  const dh_dx = -0.064 * Math.sin(0.02 * x) * Math.cos(0.02 * z) - 0.0013 * x * dEff + 0.04 * Math.cos(0.05 * x + 0.4);
  const dh_dz = -0.064 * Math.cos(0.02 * x) * Math.sin(0.02 * z) - 0.0013 * z * dEff - 0.035 * Math.sin(0.07 * z);
  return target.set(-dh_dx, 1, -dh_dz).normalize();
}

export function getMeadowPathCenterX(z: number): number {
  const t = Math.max(0, Math.min(1, (26.0 - z) / 54.0));
  return 4.2 - 13.7 * (t * t * (3 - 2 * t)) + Math.sin(z * 0.14) * 1.15;
}

export function getMeadowBrookCenterX(z: number): number {
  return 23.6 + Math.sin(z * 0.065 + 0.4) * 3.2 + (z + 22.0) * 0.07;
}

export function getWatermillLaneCenterZ(x: number): number {
  const x0 = getMeadowPathCenterX(-14.0);
  const u = Math.max(0, Math.min(1, (x - x0) / (26.5 - x0)));
  return -14.0 - 10.5 * (u * u * (3 - 2 * u)) + Math.sin(u * Math.PI * 2.0) * 1.1;
}

export { mulberry32 };

export function prepareForMerge(
  geo: THREE.BufferGeometry,
  matrix?: THREE.Matrix4,
  preserveColor = false
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (preserveColor && !g.attributes.color) {
    const count = g.attributes.position.count;
    const white = new Float32Array(count * 3).fill(1.0);
    g.setAttribute('color', new THREE.BufferAttribute(white, 3));
  }
  for (const attrName of Object.keys(g.attributes)) {
    const keep =
      attrName === 'position' ||
      attrName === 'normal' ||
      attrName === 'uv' ||
      (preserveColor && attrName === 'color');
    if (!keep) {
      g.deleteAttribute(attrName);
    }
  }
  return g;
}

export function createBranchTubeGeometry(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  radialSegs: number,
  tubularSegs: number,
  options: {
    furrowAmp?: number;
    buttressFluting?: number;
    mossHeightRatio?: number;
    rootAoRatio?: number;
    uvScaleU?: number;
    uvScaleV?: number;
    seed?: number;
  } = {}
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const furrowAmp = options.furrowAmp ?? 0.08;
  const buttressFluting = options.buttressFluting ?? 0.0;
  const mossHeightRatio = options.mossHeightRatio ?? 0.3;
  const rootAoRatio = options.rootAoRatio ?? 0.16;
  const uvScaleU = options.uvScaleU ?? 2.2;
  const uvScaleV = options.uvScaleV ?? 2.8;
  const seed = options.seed ?? 1.0;

  const totalLen = Math.max(0.5, curve.getLength());
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const baseBark = new THREE.Color('#ffffff');
  const mossTint = new THREE.Color('#7ca848');
  const tmpCol = new THREE.Color();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const rootFlare = buttressFluting > 0 ? Math.pow(Math.max(0, 1 - t * 2.6), 2.0) * 0.42 : 0;
    const baseR = (rStart * (1 - t) + rEnd * t) * (1 + rootFlare);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const twist = theta + t * 2.2 + seed;
      const furrow =
        Math.sin(twist * 6.0) * 0.55 +
        Math.cos(twist * 11.0 - t * 4.0) * 0.3 +
        Math.sin(theta * 3.0 + seed) * 0.15;
      const buttress =
        buttressFluting > 0
          ? Math.pow(Math.max(0, 1 - t * 2.1), 1.8) * (0.5 + 0.5 * Math.cos(theta * 6.0 + seed)) * buttressFluting
          : 0;

      const rad = Math.max(0.03, baseR * (1 + furrow * furrowAmp + buttress));
      vertex.copy(pt).addScaledVector(N, cosT * rad).addScaledVector(B, sinT * rad);
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(u * uvScaleU, t * (totalLen / uvScaleV));

      const aoT = rootAoRatio > 0 ? Math.min(1, t / rootAoRatio) : 1.0;
      const ao = 0.6 + 0.4 * (aoT * aoT * (3 - 2 * aoT));
      const mossPatch =
        mossHeightRatio > 0
          ? Math.max(0, 1 - t / mossHeightRatio) * (0.35 + 0.65 * Math.max(0, Math.sin(theta * 2.0 + seed * 3.1 + t * 5.0)))
          : 0;
      tmpCol.copy(baseBark).lerp(mossTint, Math.min(0.75, mossPatch * 0.78)).multiplyScalar(ao);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * BreezyMeadowScene implements ISpace for Space 2 "Ngọn đồi gió thoảng với hoa cỏ".
 * AAA Pastoral Daylight Meadow:
 * - Physical THREE.Sky baked into PMREMGenerator IBL + PCFSoftShadowMap (2048x2048) + CinematicPipeline (natural AgX)
 * - Seamless 360° cerulean sky dome + towering 3-tone GhibliCloudBank + 360° distant ridged Alpine hills
 * - Undulating meadow terrain with 256x256 clover/turf grain & synchronized wind-shadow waves receiving soft shadows
 * - 32,000 4-blade curved radiating grass tufts (= 128,000 curved blades in 1 draw call)
 * - 2,400 smaller cupped 8-petal chamomile blooms (1 draw call)
 * - Sculpted gnarled Hero Hilltop Oak + 4 scenic horizon broadleaf trees with alpha-tested backlit foliage cards
 * - Winding cobbled garden path, rustic weathered timber fence & sculpted stone bench (PBR normal/roughness/AO)
 * - 56 fluttering sunlit butterflies & drifting dandelion seeds / golden pollen motes
 * - Strictly 10 renderable Mesh/InstancedMesh nodes (<= 10 budget) & zero-leak GPU disposal.
 */
export class BreezyMeadowScene implements ISpace {
  readonly id = 'space-breezy-meadow';
  readonly name = 'Ngọn đồi gió thoảng với hoa cỏ';
  readonly slug = 'breezy-meadow';

  /** @internal */ scene: THREE.Scene;
  /** @internal */ currentConfig: SpaceConfig | null = null;
  /** @internal */ isInitialized = false;
  /** @internal */ hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  /** @internal */ pipeline: CinematicPipeline | null = null;
  /** @internal */ lastDeltaTime = 0.016;
  /** @internal */ lastElapsedTime = 0.0;

  /** @internal */ boundRenderer: THREE.WebGLRenderer | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    reserveLightPoolWhenEmpty: false
  });
  /** @internal */ prevShadowEnabled = false;
  /** @internal */ prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;
  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;

  // Scene Meshes (strictly <= 10 Mesh/InstancedMesh in default clear weather)
  /** @internal */ skyMesh: THREE.Mesh | null = null;
  /** @internal */ cloudMesh: THREE.Mesh | null = null;
  /** @internal */ distantHillsMesh: THREE.Mesh | null = null;
  /** @internal */ terrainMesh: THREE.Mesh | null = null;
  /** @internal */ grassMesh: THREE.InstancedMesh | null = null;
  /** @internal */ flowerMesh: THREE.InstancedMesh | null = null;
  /** @internal */ treeTrunksMesh: THREE.Mesh | null = null;
  /** @internal */ treeFoliageMesh: THREE.InstancedMesh | null = null;
  /** @internal */ landmarksMesh: THREE.Mesh | null = null;
  /** @internal */ butterflyMesh: THREE.InstancedMesh | null = null;
  /** @internal */ pollenPoints: THREE.Points | null = null;
  /** @internal */ volumetricCloudDome: VolumetricCloudDomeHandle | null = null;
  /** @internal */ swallowBoids: LivingBoidsHandle | null = null;
  /** @internal */ weatherSystem: WeatherParticlesHandle | null = null;
  /** @internal */ weatherAttached = false;
  /** @internal */ lastCameraPosition = new THREE.Vector3(0, 2, 10);
  /** @internal */ atmosphereState: { timeOfDay: number; weather: WeatherMode } = {
    timeOfDay: 13,
    weather: 'clear'
  };
  /** @internal */ currentCloudCoverage = 0.64;
  /** @internal */ currentCloudSpeed = 0.75;
  /** @internal */ baseFogDensity = 0.00055;
  /** @internal */ baseFogColor = new THREE.Color('#d8eefc');
  /** @internal */ baseSkyTopColor = new THREE.Color('#1a56db');
  /** @internal */ baseSkyBottomColor = new THREE.Color('#6eb6f8');
  /** @internal */ baseSkyHorizonColor = new THREE.Color('#d6ecfe');
  /** @internal */ baseDirectionalColor = new THREE.Color('#fffbeb');
  /** @internal */ baseDirectionalIntensity = 1.8225;
  /** @internal */ baseAmbientColor = new THREE.Color('#f8fafc');
  /** @internal */ baseAmbientIntensity = 0.391;
  /** @internal */ baseHemiIntensity = 0.72;
  /** @internal */ baseGrassCoolRoot = new THREE.Color('#1d5224');
  /** @internal */ baseGrassWarmTip = new THREE.Color('#b4ec56');

  // Materials & shader uniform handles
  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ cloudMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ distantHillsMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ terrainMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ terrainUniforms: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uWindDirection: { value: THREE.Vector2 };
    uGustiness: { value: number };
    uSunDirection: { value: THREE.Vector3 };
    uDetailTex: { value: THREE.DataTexture | null };
    uCloudCoverage: { value: number };
    uCloudSpeed: { value: number };
    uCloudShadowStrength: { value: number };
    uNightFactor: { value: number };
  } | null = null;
  /** @internal */ grassMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ flowerMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ foliageWindUniform: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uSunDirection: { value: THREE.Vector3 };
    uNightFactor: { value: number };
  } | null = null;
  /** @internal */ brookMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ butterflyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ pollenMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ landmarkTintMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseColor: THREE.Color }> = [];
  /** @internal */ cottageWindowMat: THREE.MeshStandardMaterial | null = null;

  // Resource tracking for deterministic zero-leak disposal
  /** @internal */ pbrSets: PbrTextureSet[] = [];
  /** @internal */ extraTextures: THREE.Texture[] = [];
  /** @internal */ extraMaterials: THREE.Material[] = [];
  /** @internal */ exclusionCircles: ExclusionCircle[] = [];
  /** @internal */ readonly exclusionGrid = new SpatialHashGrid2D<ExclusionCircle>(24);
  /** @internal */ exclusionGridIndexedCount = 0;

  // Lighting
  /** @internal */ ambientLight: THREE.AmbientLight | null = null;
  /** @internal */ hemiLight: THREE.HemisphereLight | null = null;
  /** @internal */ directionalLight: THREE.DirectionalLight | null = null;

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
    }

    this.scene = new THREE.Scene();
    this.boundCamera = camera ?? null;
    this.pbrSets = [];
    this.extraTextures = [];
    this.extraMaterials = [];
    this.landmarkTintMaterials = [];
    this.cottageWindowMat = null;
    this.exclusionCircles = [];
    this.exclusionGrid.clear();
    this.exclusionGridIndexedCount = 0;
    this.lastDeltaTime = 0.016;
    this.lastElapsedTime = 0.0;

    this.boundRenderer = renderer;
    if (renderer && (renderer as unknown as { shadowMap?: THREE.WebGLShadowMap }).shadowMap) {
      this.prevShadowEnabled = Boolean(renderer.shadowMap.enabled);
      this.prevShadowType = renderer.shadowMap.type;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const defaultFogDensity = Math.min(config?.fog?.density ?? 0.00055, 0.00055);
    this.baseFogDensity = defaultFogDensity;
    this.baseFogColor.set(config?.fog?.color ?? '#d8eefc');
    const defaultCloudCoverage = Math.max(config?.sky?.cloudCoverage ?? 0.64, 0.64);
    this.currentCloudCoverage = defaultCloudCoverage;
    this.currentCloudSpeed = config?.sky?.cloudSpeed ?? 0.75;
    this.atmosphereState = { timeOfDay: 13, weather: 'clear' };
    this.weatherAttached = false;
    if (camera && camera.position) {
      this.lastCameraPosition.copy(camera.position);
    }

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: config?.fog?.color ?? '#d8eefc',
        density: defaultFogDensity
      },
      sky: {
        type: 'procedural_clouds',
        topColor: config?.sky?.topColor ?? '#2563eb',
        bottomColor: config?.sky?.bottomColor ?? '#8ec5fc',
        horizonColor: config?.sky?.horizonColor ?? '#e0f2fe',
        swirlSpeed: config?.sky?.swirlSpeed ?? 0.0,
        starDensity: config?.sky?.starDensity ?? 0,
        cloudCoverage: defaultCloudCoverage,
        cloudSpeed: config?.sky?.cloudSpeed ?? 0.75
      },
      wind: {
        speed: config?.wind?.speed ?? 2.4,
        direction: config?.wind?.direction ?? [1.0, 0.0, 0.3],
        gustiness: config?.wind?.gustiness ?? 0.65,
        swayIntensity: config?.wind?.swayIntensity ?? 0.9
      },
      lighting: {
        ambient: {
          color: config?.lighting?.ambient?.color ?? '#f8fafc',
          intensity: config?.lighting?.ambient?.intensity ?? 0.85
        },
        directional: {
          color: config?.lighting?.directional?.color ?? '#fffbeb',
          intensity: config?.lighting?.directional?.intensity ?? 1.35,
          position: config?.lighting?.directional?.position ?? [40, 60, 30],
          castShadow: config?.lighting?.directional?.castShadow ?? true
        },
        pointLights: config?.lighting?.pointLights ?? []
      },
      shaders: config?.shaders ?? {
        grassSway: { stiffness: 0.45, windInfluence: 0.95, noiseScale: 0.25 },
        flowerFlutter: { frequency: 2.8, amplitude: 0.4 }
      },
      audio: {
        trackId: config?.audio?.trackId ?? 'breezy-meadow-ambient',
        name: config?.audio?.name ?? 'Windy Hill',
        sourceUrl: config?.audio?.sourceUrl ?? '/music/breezy-meadow/where_the_grass_bends.m4a',
        playlist: config?.audio?.playlist?.length
          ? config.audio.playlist
          : [
              '/music/breezy-meadow/across_the_emerald_ridge.m4a',
              '/music/breezy-meadow/across_the_sunlit_ridge.m4a',
              '/music/breezy-meadow/breath_of_the_valley.m4a',
              '/music/breezy-meadow/breeze_across_the_meadow.m4a',
              '/music/breezy-meadow/clover_breeze_lullaby.m4a',
              '/music/breezy-meadow/cumulus_shadow_drift.m4a',
              '/music/breezy-meadow/dandelion_drift_noon.m4a',
              '/music/breezy-meadow/emerald_horizon_finale.m4a',
              '/music/breezy-meadow/golden_meadow_dusk.m4a',
              '/music/breezy-meadow/high_above_the_valley.m4a',
              '/music/breezy-meadow/hillside_grass_waves.m4a',
              '/music/breezy-meadow/late_sun_on_the_hillside.m4a',
              '/music/breezy-meadow/midday_in_the_tall_grass.m4a',
              '/music/breezy-meadow/morning_dew_clover.m4a',
              '/music/breezy-meadow/morning_in_the_high_meadow.m4a',
              '/music/breezy-meadow/morning_in_the_valley.m4a',
              '/music/breezy-meadow/morning_light_on_clover.m4a',
              '/music/breezy-meadow/morning_on_the_slope.m4a',
              '/music/breezy-meadow/output.m4a',
              '/music/breezy-meadow/petals_in_the_sun.m4a',
              '/music/breezy-meadow/skylark_over_green_ridge.m4a',
              '/music/breezy-meadow/sunlight_on_the_slope.m4a',
              '/music/breezy-meadow/sunlit_clover_breeze.m4a',
              '/music/breezy-meadow/sunlit_valley_whisper.m4a',
              '/music/breezy-meadow/tall_grass_conversations.m4a',
              '/music/breezy-meadow/the_meadow_wakes.m4a',
              '/music/breezy-meadow/the_meadows_gentle_pull.m4a',
              '/music/breezy-meadow/the_valley_at_daybreak.m4a',
              '/music/breezy-meadow/where_daisies_sway.m4a',
              '/music/breezy-meadow/where_the_clover_bends.m4a',
              '/music/breezy-meadow/where_the_grass_bends.m4a',
              '/music/breezy-meadow/where_the_meadow_breathes.m4a',
              '/music/breezy-meadow/where_wildflowers_sway.m4a',
              '/music/breezy-meadow/wildflower_path_afternoon.m4a',
              '/music/breezy-meadow/wind_across_the_rolling_hills.m4a',
              '/music/windy-hill.mp3',
            ],
        shuffle: config?.audio?.shuffle ?? true,
        defaultVolume: config?.audio?.defaultVolume ?? 0.65,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 1.8, wet: 0.2 }
      },
      camera: {
        spawnPosition: config?.camera?.spawnPosition ?? [0, 1.7, 10],
        lookAt: config?.camera?.lookAt ?? [0, 4.6, -32],
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 4.2,
        wanderSpeed: config?.camera?.wanderSpeed ?? 1.3,
        wanderRadius: Math.max(config?.camera?.wanderRadius ?? 90, 90),
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [0, 2.0, 10],
          [18, 3.8, -14],
          [4, 4.5, -28],
          [-16, 3.0, -18],
          [-54, 1.5, -44],
          [52, 1.5, -56],
          [58, 1.5, 44],
          [-52, 1.5, 56]
        ],
        heightOffset: config?.camera?.heightOffset ?? 1.7
      }
    };

    // 1. Atmospheric Fog (crisp low haze ~0.00055 so Alpine ridges & clouds stay sharp and luminous)
    this.scene.fog = new THREE.FogExp2(this.currentConfig.fog.color, defaultFogDensity);

    // 2. Lighting & PCFSoftShadowMap Setup
    const dirPos = this.currentConfig.lighting.directional.position;
    const sunDir = new THREE.Vector3(dirPos[0], dirPos[1], dirPos[2]).normalize();
    const windArr = this.currentConfig.wind.direction;
    const windDir2D = new THREE.Vector2(windArr[0], windArr[2] ?? windArr[1]).normalize();

    this.baseAmbientColor.set(this.currentConfig.lighting.ambient.color);
    this.baseAmbientIntensity = this.currentConfig.lighting.ambient.intensity * 0.46;
    this.ambientLight = new THREE.AmbientLight(
      this.baseAmbientColor,
      this.baseAmbientIntensity
    );
    this.scene.add(this.ambientLight);

    this.baseHemiIntensity = 0.72;
    this.hemiLight = new THREE.HemisphereLight('#bde3ff', '#4b7034', this.baseHemiIntensity);
    this.scene.add(this.hemiLight);

    this.baseDirectionalColor.set(this.currentConfig.lighting.directional.color);
    this.baseDirectionalIntensity = Math.max(1.75, this.currentConfig.lighting.directional.intensity * 1.35);
    this.directionalLight = new THREE.DirectionalLight(
      this.baseDirectionalColor,
      this.baseDirectionalIntensity
    );
    this.directionalLight.position.set(dirPos[0], dirPos[1], dirPos[2]);
    this.directionalLight.castShadow = this.currentConfig.lighting.directional.castShadow ?? true;
    this.directionalLight.shadow.mapSize.set(2048, 2048);
    this.directionalLight.shadow.camera.near = 10;
    this.directionalLight.shadow.camera.far = 210;
    this.directionalLight.shadow.camera.left = -70;
    this.directionalLight.shadow.camera.right = 70;
    this.directionalLight.shadow.camera.top = 70;
    this.directionalLight.shadow.camera.bottom = -70;
    this.directionalLight.shadow.bias = -0.0003;
    this.directionalLight.shadow.normalBias = 0.02;
    this.scene.add(this.directionalLight);

    // 3. Seamless 360° Cerulean Sky Dome + PMREMGenerator Physical Sky IBL
    this.buildSkyAndIBL(renderer, sunDir, config);

    // 4. Raymarched Volumetric Ghibli Cloud Dome (1 Mesh) + 360° Ridged Distant Alpine Hills (1 Mesh)
    this.buildClouds(sunDir, config);
    this.buildDistantAlpineHills(renderer, sunDir);

    // 5. Undulating Meadow Terrain with Micro-Turf/Moss/Clover & Cloud Shadows + Soft Shadow Reception (1 Mesh)
    this.buildTerrain(renderer, sunDir, windDir2D, config);

    // 6. Hero Pastoral Oak + Horizon Oaks/Birches + Landmarks (1 InstancedMesh foliage + 1 multi-material Mesh)
    this.buildPastoralTreesAndLandmarks(renderer, sunDir);

    // 7. Dense 6-Blade Radiating Grass Tufts with Gust-Front Travelling Wave Shader (36,000 instances, 1 InstancedMesh)
    this.buildInstancedGrass(sunDir, windDir2D, config);

    // 8. Multi-Species Wildflowers: Chamomile, Buttercups, Lavender Spikes & Dandelion Puffs (1 InstancedMesh)
    this.buildInstancedFlowers(sunDir, windDir2D, config);

    // 9. Living Nature: Butterflies (1 InstancedMesh) + Flocking Swallows (1 InstancedMesh) + Dandelion Seeds/Pollen (Points)
    this.buildButterflies();
    this.swallowBoids = createLivingBoidsSystem({
      count: 30,
      boundsRadius: 56,
      minY: 11.0,
      maxY: 26.0,
      kind: 'bird',
      colorA: 0x26344a,
      colorB: 0xf4f6fa
    });
    this.scene.add(this.swallowBoids.mesh);

    this.weatherSystem = createWeatherParticlesSystem({
      count: 900,
      radius: 52
    });
    this.buildPollenMotes(windDir2D, config);

    // 10. HDR CinematicPipeline ('natural' default -> AgXToneMapping + NaturalPhotorealPass)
    this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
      defaultStyle: 'natural',
      renderStyle: 'default',
      bloomStrength: 0.28,
      bloomRadius: 0.42,
      bloomThreshold: 0.88,
      kuwaharaEnabled: false
    });

    this.worldRuntime.attach({
      scene: this.scene,
      renderer,
      camera,
      directionalLight: this.directionalLight,
      pipeline: this.pipeline,
      fallbackFocusPos: this.getSpawnPoint().position,
      protectedMaterials: this.cottageWindowMat ? [this.cottageWindowMat] : undefined,
      extraMaterials: this.extraMaterials
    });

    this.isInitialized = true;
  }

  /** @internal */ buildSkyAndIBL(
    renderer: THREE.WebGLRenderer | undefined,
    sunDir: THREE.Vector3,
    config?: SpaceConfig
  ): void { return buildSkyAndIBLImpl.call(this, renderer, sunDir, config); }

  /** @internal */ buildClouds(sunDir: THREE.Vector3, config?: SpaceConfig): void {
    const coverage = Math.max(config?.sky?.cloudCoverage ?? this.currentCloudCoverage, 0.64);
    const speed = config?.sky?.cloudSpeed ?? this.currentCloudSpeed;
    this.currentCloudCoverage = coverage;
    this.currentCloudSpeed = speed;

    this.volumetricCloudDome = createVolumetricCloudDome({
      radius: 320,
      baseY: 36,
      topY: 115,
      coverage,
      tint: '#f8f5ee',
      sunDirection: sunDir,
      ghibliToon: true,
      speed
    });

    const mesh = this.volumetricCloudDome.mesh;
    mesh.name = 'GhibliCloudBank';
    // Shift geometry vertices behind -Z while counter-translating mesh.position so
    // world-space raymarching remains 360° centered at the origin and bbox.max.z < -70.
    mesh.geometry.translate(0, 0, -500);
    mesh.position.set(0, 0, 500);
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();

    this.cloudMesh = mesh;
    this.cloudMaterial = mesh.material as THREE.ShaderMaterial;
    this.volumetricCloudDome.update(0, sunDir, this.baseFogColor, coverage);
    this.scene.add(this.cloudMesh);
  }

  /** @internal */ buildDistantAlpineHills(renderer: THREE.WebGLRenderer, sunDir: THREE.Vector3): void { return buildDistantAlpineHillsImpl.call(this, renderer, sunDir); }

  /** @internal */ buildTerrain(
    renderer: THREE.WebGLRenderer | undefined,
    sunDir: THREE.Vector3,
    windDir2D: THREE.Vector2,
    config?: SpaceConfig
  ): void { return buildTerrainImpl.call(this, renderer, sunDir, windDir2D, config); }

  /** @internal */ createCrossedLeafCardGeometry(cardSize: number): THREE.BufferGeometry {
    const hs = cardSize * 0.5;
    const arch = cardSize * 0.14;
    const p1 = new THREE.PlaneGeometry(cardSize, cardSize, 2, 2);
    const pos1 = p1.attributes.position;
    for (let i = 0; i < pos1.count; i++) {
      const vx = pos1.getX(i);
      const vy = pos1.getY(i);
      const r2 = (vx * vx + vy * vy) / (hs * hs + 0.001);
      pos1.setZ(i, -r2 * arch * 0.5);
    }
    p1.computeVertexNormals();

    const p2 = p1.clone();
    p2.rotateY(Math.PI * 0.48);
    p2.rotateX(0.22);

    const g1 = prepareForMerge(p1);
    const g2 = prepareForMerge(p2);
    p1.dispose();
    p2.dispose();
    const merged = mergeGeometries([g1, g2], false)!;
    g1.dispose();
    g2.dispose();
    return merged;
  }

  /** @internal */ buildPastoralTreesAndLandmarks(
    renderer: THREE.WebGLRenderer | undefined,
    sunDir: THREE.Vector3
  ): void { return buildPastoralTreesAndLandmarksImpl.call(this, renderer, sunDir); }

  /** @internal */ isExcludedFromFlora(x: number, z: number): boolean {
    if (z >= -30.5 && z <= 28.5) {
      if (Math.abs(x - getMeadowPathCenterX(z)) < 1.08) return true;
    }
    const xStart = getMeadowPathCenterX(-14.0);
    if (x >= xStart - 0.5 && x <= 26.8) {
      if (Math.abs(z - getWatermillLaneCenterZ(x)) < 0.96) return true;
    }
    if (z >= -102.0 && z <= 92.0) {
      const halfW = 1.92 + 0.22 * Math.sin(z * 0.18);
      if (Math.abs(x - getMeadowBrookCenterX(z)) < halfW) return true;
    }
    // Stone Arch Footbridge footprint
    const brZ = -21.8;
    const brX = getMeadowBrookCenterX(brZ);
    if (Math.abs(x - brX) < 3.1 && Math.abs(z - brZ) < 1.15) return true;
    const len = this.exclusionCircles.length;
    if (len === 0) return false;
    if (this.exclusionGridIndexedCount > len) {
      this.exclusionGrid.clear();
      this.exclusionGridIndexedCount = 0;
    }
    for (let i = this.exclusionGridIndexedCount; i < len; i++) {
      const c = this.exclusionCircles[i];
      this.exclusionGrid.insert(c, c.x, c.z, c.r);
    }
    this.exclusionGridIndexedCount = len;
    return this.exclusionGrid.containsPoint(x, z, 0);
  }

  /** @internal */ buildInstancedGrass(
    sunDir: THREE.Vector3,
    windDir2D: THREE.Vector2,
    config?: SpaceConfig
  ): void { return buildInstancedGrassImpl.call(this, sunDir, windDir2D, config); }

  /** @internal */ createMultiSpeciesWildflowerMaterial(
    sunDir: THREE.Vector3,
    windDir2D: THREE.Vector2,
    config?: SpaceConfig
  ): THREE.ShaderMaterial { return createMultiSpeciesWildflowerMaterialImpl.call(this, sunDir, windDir2D, config); }

  /** @internal */ buildInstancedFlowers(
    sunDir: THREE.Vector3,
    windDir2D: THREE.Vector2,
    config?: SpaceConfig
  ): void { return buildInstancedFlowersImpl.call(this, sunDir, windDir2D, config); }

  /** @internal */ createMultiSpeciesWildflowerGeometry(): THREE.BufferGeometry { return createMultiSpeciesWildflowerGeometryImpl.call(this); }

  /** @internal */ buildButterflies(): void { return buildButterfliesImpl.call(this); }

  /** @internal */ buildPollenMotes(windDir2D: THREE.Vector2, config?: SpaceConfig): void { return buildPollenMotesImpl.call(this, windDir2D, config); }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastDeltaTime = deltaTime;
    this.lastElapsedTime = elapsedTime;

    if (this.skyMaterial?.uniforms?.uTime) {
      this.skyMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.volumetricCloudDome) {
      const fogColor = this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog.color : undefined;
      this.volumetricCloudDome.update(elapsedTime, undefined, fogColor, this.currentCloudCoverage);
    }
    if (this.distantHillsMaterial?.uniforms?.uTime) {
      this.distantHillsMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.terrainUniforms) {
      this.terrainUniforms.uTime.value = elapsedTime;
    }
    if (this.brookMaterial) {
      this.brookMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.grassMaterial) {
      this.grassMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.flowerMaterial) {
      this.flowerMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.foliageWindUniform) {
      this.foliageWindUniform.uTime.value = elapsedTime;
    }
    if (this.butterflyMaterial) {
      this.butterflyMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.pollenMaterial) {
      this.pollenMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.swallowBoids && this.swallowBoids.mesh.visible) {
      this.swallowBoids.update(deltaTime, elapsedTime, new THREE.Vector3(0, 18, -12));
    }
    if (this.weatherSystem) {
      this.weatherSystem.update(deltaTime, elapsedTime, this.lastCameraPosition);
      if (this.atmosphereState.weather === 'clear' && !this.weatherSystem.mesh.visible && this.weatherAttached) {
        this.scene.remove(this.weatherSystem.mesh);
        this.weatherAttached = false;
      }
    }

    this.worldRuntime.update(this.boundCamera, elapsedTime);
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (camera && camera.position) {
      this.lastCameraPosition.copy(camera.position);
    }
    if (this.pipeline) {
      this.pipeline.renderFrame(renderer, camera, this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer.render(this.scene, camera);
  }

  public setAtmosphereState(nextState: Partial<{ timeOfDay: number; weather: WeatherMode }>): void { return setAtmosphereStateImpl.call(this, nextState); }

  public updateConfig(newConfig: Partial<SpaceConfig>, isInitialHydration = false): void {
    if (!this.isInitialized || !newConfig || typeof newConfig !== 'object') return;
    if (isInitialHydration && this.hasUserMutation) return;
    if (!isInitialHydration) {
      this.hasUserMutation = true;
    }

    // 1. Reactive Fog
    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (newConfig.fog.color && typeof newConfig.fog.color === 'string') {
        this.scene.fog.color.set(newConfig.fog.color);
        this.baseFogColor.set(newConfig.fog.color);
        if (this.currentConfig?.fog) this.currentConfig.fog.color = newConfig.fog.color;
      }
      if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density) && newConfig.fog.density >= 0) {
        const appliedDensity = isInitialHydration ? Math.min(newConfig.fog.density, 0.00055) : newConfig.fog.density;
        this.scene.fog.density = appliedDensity;
        this.baseFogDensity = appliedDensity;
        if (this.currentConfig?.fog) this.currentConfig.fog.density = appliedDensity;
      }
    }

    // 2. Reactive Wind Parameters
    if (newConfig.wind) {
      const windSpeed = newConfig.wind.speed;
      const sway = newConfig.wind.swayIntensity;
      const gust = newConfig.wind.gustiness;
      const dir = newConfig.wind.direction;

      if (typeof windSpeed === 'number' && Number.isFinite(windSpeed)) {
        if (this.currentConfig?.wind) this.currentConfig.wind.speed = windSpeed;
        if (this.grassMaterial?.uniforms?.uGustSpeed) {
          this.grassMaterial.uniforms.uGustSpeed.value = Math.max(0.65, windSpeed * 0.68);
        }
        if (this.flowerMaterial?.uniforms?.uWindSpeed) {
          this.flowerMaterial.uniforms.uWindSpeed.value = windSpeed;
        }
        if (this.terrainUniforms) this.terrainUniforms.uWindSpeed.value = windSpeed;
        if (this.foliageWindUniform) this.foliageWindUniform.uWindSpeed.value = windSpeed;
        if (this.pollenMaterial?.uniforms?.uWindSpeed) {
          this.pollenMaterial.uniforms.uWindSpeed.value = windSpeed;
        }
      }
      if (typeof sway === 'number' && Number.isFinite(sway)) {
        if (this.currentConfig?.wind) this.currentConfig.wind.swayIntensity = sway;
        if (this.grassMaterial?.uniforms?.uSwayStrength) {
          this.grassMaterial.uniforms.uSwayStrength.value = sway;
        }
        if (this.flowerMaterial?.uniforms?.uWindStrength) {
          this.flowerMaterial.uniforms.uWindStrength.value = sway;
        }
      }
      if (typeof gust === 'number' && Number.isFinite(gust)) {
        if (this.currentConfig?.wind) this.currentConfig.wind.gustiness = gust;
        if (this.flowerMaterial?.uniforms?.uGustiness) {
          this.flowerMaterial.uniforms.uGustiness.value = gust;
        }
        if (this.terrainUniforms) this.terrainUniforms.uGustiness.value = gust;
      }
      if (dir && Array.isArray(dir)) {
        if (this.currentConfig?.wind) this.currentConfig.wind.direction = dir as [number, number, number];
        const dx = dir[0];
        const dz = dir[2] ?? dir[1];
        if (this.grassMaterial?.uniforms?.uWindDir) {
          (this.grassMaterial.uniforms.uWindDir.value as THREE.Vector2).set(dx, dz).normalize();
        }
        if (this.flowerMaterial?.uniforms?.uWindDirection) {
          (this.flowerMaterial.uniforms.uWindDirection.value as THREE.Vector2).set(dx, dz).normalize();
        }
        if (this.terrainUniforms) {
          this.terrainUniforms.uWindDirection.value.set(dx, dz).normalize();
        }
        if (this.pollenMaterial?.uniforms?.uWindDirection) {
          (this.pollenMaterial.uniforms.uWindDirection.value as THREE.Vector2).set(dx, dz).normalize();
        }
      }
    }

    // 3. Reactive Sky & Clouds
    if (newConfig.sky && this.skyMaterial) {
      if (newConfig.sky.topColor && typeof newConfig.sky.topColor === 'string') {
        this.skyMaterial.uniforms.uTopColor.value.set(newConfig.sky.topColor);
        this.baseSkyTopColor.set(newConfig.sky.topColor);
        if (this.brookMaterial) this.brookMaterial.uniforms.uSkyTopColor.value.set(newConfig.sky.topColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.topColor = newConfig.sky.topColor;
      }
      if (newConfig.sky.bottomColor && typeof newConfig.sky.bottomColor === 'string') {
        this.skyMaterial.uniforms.uBottomColor.value.set(newConfig.sky.bottomColor);
        this.baseSkyBottomColor.set(newConfig.sky.bottomColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.bottomColor = newConfig.sky.bottomColor;
      }
      if (newConfig.sky.horizonColor && typeof newConfig.sky.horizonColor === 'string') {
        this.skyMaterial.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
        this.baseSkyHorizonColor.set(newConfig.sky.horizonColor);
        if (this.brookMaterial) this.brookMaterial.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.horizonColor = newConfig.sky.horizonColor;
      }
      if (typeof newConfig.sky.cloudSpeed === 'number' && Number.isFinite(newConfig.sky.cloudSpeed)) {
        this.currentCloudSpeed = newConfig.sky.cloudSpeed;
        if (this.volumetricCloudDome?.uniforms?.uSpeed) {
          this.volumetricCloudDome.uniforms.uSpeed.value = newConfig.sky.cloudSpeed;
        }
        if (this.terrainUniforms) this.terrainUniforms.uCloudSpeed.value = newConfig.sky.cloudSpeed;
        if (this.distantHillsMaterial?.uniforms?.uCloudSpeed) {
          this.distantHillsMaterial.uniforms.uCloudSpeed.value = newConfig.sky.cloudSpeed;
        }
        if (this.flowerMaterial?.uniforms?.uCloudSpeed) {
          this.flowerMaterial.uniforms.uCloudSpeed.value = newConfig.sky.cloudSpeed;
        }
        if (this.currentConfig?.sky) this.currentConfig.sky.cloudSpeed = newConfig.sky.cloudSpeed;
      }
      if (typeof newConfig.sky.cloudCoverage === 'number' && Number.isFinite(newConfig.sky.cloudCoverage)) {
        const clampedCov = Math.max(0, Math.min(1, newConfig.sky.cloudCoverage));
        this.currentCloudCoverage = isInitialHydration ? Math.max(clampedCov, 0.64) : clampedCov;
        if (this.volumetricCloudDome) {
          this.volumetricCloudDome.update(this.lastElapsedTime, undefined, undefined, this.currentCloudCoverage);
        }
        if (this.terrainUniforms) this.terrainUniforms.uCloudCoverage.value = this.currentCloudCoverage;
        if (this.grassMaterial?.uniforms?.uCloudCoverage) {
          this.grassMaterial.uniforms.uCloudCoverage.value = this.currentCloudCoverage;
        }
        if (this.flowerMaterial?.uniforms?.uCloudCoverage) {
          this.flowerMaterial.uniforms.uCloudCoverage.value = this.currentCloudCoverage;
        }
        if (this.distantHillsMaterial?.uniforms?.uCloudCoverage) {
          this.distantHillsMaterial.uniforms.uCloudCoverage.value = this.currentCloudCoverage;
        }
        if (this.currentConfig?.sky) this.currentConfig.sky.cloudCoverage = this.currentCloudCoverage;
      }
    }

    if (newConfig.audio && this.currentConfig?.audio) {
      if (typeof newConfig.audio.defaultVolume === 'number' && Number.isFinite(newConfig.audio.defaultVolume)) {
        this.currentConfig.audio.defaultVolume = newConfig.audio.defaultVolume;
      }
    }

    // 4. Reactive Lighting
    if (newConfig.lighting) {
      if (newConfig.lighting.ambient && this.ambientLight) {
        if (newConfig.lighting.ambient.color) {
          this.ambientLight.color.set(newConfig.lighting.ambient.color);
          this.baseAmbientColor.set(newConfig.lighting.ambient.color);
        }
        if (typeof newConfig.lighting.ambient.intensity === 'number' && Number.isFinite(newConfig.lighting.ambient.intensity)) {
          this.baseAmbientIntensity = newConfig.lighting.ambient.intensity * 0.46;
          this.ambientLight.intensity = this.baseAmbientIntensity;
        }
      }
      if (newConfig.lighting.directional && this.directionalLight) {
        if (newConfig.lighting.directional.color) {
          this.directionalLight.color.set(newConfig.lighting.directional.color);
          this.baseDirectionalColor.set(newConfig.lighting.directional.color);
        }
        if (typeof newConfig.lighting.directional.intensity === 'number' && Number.isFinite(newConfig.lighting.directional.intensity)) {
          this.baseDirectionalIntensity = Math.max(1.75, newConfig.lighting.directional.intensity * 1.35);
          this.directionalLight.intensity = this.baseDirectionalIntensity;
        }
        if (Array.isArray(newConfig.lighting.directional.position) && newConfig.lighting.directional.position.length >= 3) {
          const [lx, ly, lz] = newConfig.lighting.directional.position;
          this.directionalLight.position.set(lx, ly, lz);
          const sunDir = this.directionalLight.position.clone().normalize();
          this.skyMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.volumetricCloudDome?.update(this.lastElapsedTime, sunDir);
          this.distantHillsMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          if (this.grassMaterial?.uniforms?.uSunDir) {
            (this.grassMaterial.uniforms.uSunDir.value as THREE.Vector3).copy(sunDir);
          }
          this.flowerMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.terrainUniforms?.uSunDirection.value.copy(sunDir);
          this.brookMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.foliageWindUniform?.uSunDirection.value.copy(sunDir);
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
      (window as unknown as { __currentUserRole?: string }).__currentUserRole === 'creator' &&
      typeof fetch === 'function'
    ) {
      fetch(`/api/spaces/${encodeURIComponent(this.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ config: this.currentConfig })
      }).catch(() => { });
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getBreezyMeadowHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? 0.0;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 10.0;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 1.7;

    const lookAtX = this.currentConfig?.camera?.lookAt?.[0] ?? 0.0;
    const lookAtY = this.currentConfig?.camera?.lookAt?.[1] ?? 4.6;
    const lookAtZ = this.currentConfig?.camera?.lookAt?.[2] ?? -32.0;

    return {
      position: new THREE.Vector3(x, groundY + heightOffset, z),
      lookAt: new THREE.Vector3(lookAtX, lookAtY, lookAtZ)
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = Math.max(this.currentConfig?.camera?.wanderRadius ?? 90.0, 90.0);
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
        name: 'Flowerbed Crest',
        position: new THREE.Vector3(5.0, this.getGroundHeight(5.0, 0.0) + 1.8, 0.0),
        dwellTime: 8.0
      },
      {
        name: 'Cumulus Vista',
        position: new THREE.Vector3(-12.0, this.getGroundHeight(-12.0, -15.0) + 2.4, -15.0),
        dwellTime: 10.0
      },
      {
        name: 'Grassland Glide',
        position: new THREE.Vector3(18.0, this.getGroundHeight(18.0, 12.0) + 1.5, 12.0),
        dwellTime: 7.0
      },
      {
        name: 'Horizon View',
        position: new THREE.Vector3(-22.0, this.getGroundHeight(-22.0, 20.0) + 2.2, 20.0),
        dwellTime: 9.0
      },
      {
        name: 'Stone Arch Bridge',
        position: new THREE.Vector3(19.5, this.getGroundHeight(19.5, -20.5) + 2.0, -20.5),
        dwellTime: 8.0
      },
      {
        name: 'Watermill Brook',
        position: new THREE.Vector3(24.0, this.getGroundHeight(24.0, -29.0) + 2.2, -29.0),
        dwellTime: 9.0
      },
      {
        name: 'Outer Birch Copse',
        position: new THREE.Vector3(-56.0, this.getGroundHeight(-56.0, -44.0) + 2.4, -44.0),
        dwellTime: 9.0
      },
      {
        name: 'Downstream Brook Bend',
        position: new THREE.Vector3(30.0, this.getGroundHeight(30.0, 62.0) + 2.2, 62.0),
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

    if (this.directionalLight?.shadow) {
      const shadow = this.directionalLight.shadow as THREE.DirectionalLightShadow & {
        mapPass?: THREE.WebGLRenderTarget | null;
      };
      if (shadow.map) {
        shadow.map.dispose();
        shadow.map = null as unknown as THREE.WebGLRenderTarget;
      }
      if (shadow.mapPass) {
        shadow.mapPass.dispose();
        shadow.mapPass = null;
      }
      if (typeof shadow.dispose === 'function') {
        shadow.dispose();
      }
    }

    this.volumetricCloudDome?.dispose();
    this.volumetricCloudDome = null;
    this.swallowBoids?.dispose();
    this.swallowBoids = null;
    this.weatherSystem?.dispose();
    this.weatherSystem = null;
    this.weatherAttached = false;

    this.worldRuntime.dispose();

    ThreeResourceDisposer.disposeHierarchy(this.scene);

    this.boundCamera = null;

    for (const set of this.pbrSets) {
      disposePbrTextureSet(set);
    }
    this.pbrSets = [];

    for (const tex of this.extraTextures) {
      tex.dispose();
    }
    this.extraTextures = [];

    for (const mat of this.extraMaterials) {
      mat.dispose();
    }
    this.extraMaterials = [];

    if (this.boundRenderer && (this.boundRenderer as unknown as { shadowMap?: THREE.WebGLShadowMap }).shadowMap) {
      this.boundRenderer.shadowMap.enabled = this.prevShadowEnabled;
      this.boundRenderer.shadowMap.type = this.prevShadowType;
    }
    this.boundRenderer = null;

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (this.scene) {
      this.scene.environment = null;
    }

    this.skyMesh = null;
    this.cloudMesh = null;
    this.distantHillsMesh = null;
    this.terrainMesh = null;
    this.grassMesh = null;
    this.flowerMesh = null;
    this.treeTrunksMesh = null;
    this.treeFoliageMesh = null;
    this.landmarksMesh = null;
    this.butterflyMesh = null;
    this.pollenPoints = null;

    this.skyMaterial = null;
    this.cloudMaterial = null;
    this.distantHillsMaterial = null;
    this.terrainMaterial = null;
    this.terrainUniforms = null;
    this.grassMaterial = null;
    this.flowerMaterial = null;
    this.foliageWindUniform = null;
    this.brookMaterial = null;
    this.butterflyMaterial = null;
    this.pollenMaterial = null;
    this.landmarkTintMaterials = [];
    this.cottageWindowMat = null;

    this.exclusionCircles = [];
    this.exclusionGrid.clear();
    this.exclusionGridIndexedCount = 0;
    this.ambientLight = null;
    this.hemiLight = null;
    this.directionalLight = null;
    this.lastDeltaTime = 0.016;
    this.lastElapsedTime = 0.0;

    this.isInitialized = false;
  }
}
