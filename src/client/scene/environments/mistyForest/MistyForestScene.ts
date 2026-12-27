import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { createGrassSwayMaterial } from '../../shaders/grassSwayShader';
import {
  PbrTextureSet,
  createOakBarkPbrTextures,
  createStoneMasonryPbrTextures,
  createGraniteCliffPbrTextures,
  applyWorldSpaceWeathering,
  disposePbrTextureSet
} from '../../textures/pbrTextures';
import {
  ConiferBoughMaterialHandle,
  FernMaterialHandle,
  PineTrunkWindUniforms,
  ValleyTerrainMaterialHandle,
  applyPineTrunkWindShader,
  applyWaterfallCliffStrataShader,
  createAlpineRidgeMaterial,
  createBirdFlockMaterial,
  createConiferBoughAtlasTexture,
  createConiferBoughMaterial,
  createFernFrondAtlasTexture,
  createFernMaterial,
  createForestFloorDetailTexture,
  createForestMotesMaterial,
  createForestWaterMaterial,
  createPineBarkPbrTextures,
  createRiverGranitePbrTextures,
  createStreamFogRibbonMaterial,
  createSunbeamMaterial,
  createTroutMaterial,
  createTroutRippleMaterial,
  createUnderstoryShrubAtlasTexture,
  createValleyMistMaterial,
  createValleyTerrainMaterial,
  createWaterfallMaterial,
  createWaterfallMistParticlesMaterial,
  createWaterfallPlungeFoamMaterial,
  createWeatheredCedarPbrTextures,
  createWildflowerMaterial,
  getMistyTrailCenterX
} from '../../shaders/mistyForestShader';
import {
  applyWorldMossAndDampness as applyWorldMossAndDampnessImpl,
  buildPhysicalSkyAndIBL as buildPhysicalSkyAndIBLImpl,
  buildMountainRanges as buildMountainRangesImpl,
  buildWaterfall as buildWaterfallImpl,
  buildRiverIsland as buildRiverIslandImpl
} from './builders/skyMountainsAndWaterfall';
import {
  buildRiverIslandShrineAndSkiff as buildRiverIslandShrineAndSkiffImpl,
  createSculptedPineTrunkAndLimbsGeometry as createSculptedPineTrunkAndLimbsGeometryImpl,
  buildPineForest as buildPineForestImpl,
  buildEntryFramingBoughsAndLanterns as buildEntryFramingBoughsAndLanternsImpl
} from './builders/islandShrineAndPineForest';
import {
  createSculptedFernGeometry as createSculptedFernGeometryImpl,
  buildFallenNurseLogs as buildFallenNurseLogsImpl,
  buildForestStumps as buildForestStumpsImpl,
  buildSeMeadowCampfireVignette as buildSeMeadowCampfireVignetteImpl,
  buildUnderstoryShrubs as buildUnderstoryShrubsImpl,
  buildForestFerns as buildForestFernsImpl,
  buildForestGrass as buildForestGrassImpl
} from './builders/nurseLogsCampfireAndFerns';
import {
  buildForestBlossoms as buildForestBlossomsImpl,
  createSculptedBoulderGeometry as createSculptedBoulderGeometryImpl,
  buildRiverBoulders as buildRiverBouldersImpl,
  buildRiverbedStones as buildRiverbedStonesImpl,
  buildFootbridge as buildFootbridgeImpl,
  buildDownstreamViewingBridge as buildDownstreamViewingBridgeImpl
} from './builders/blossomsBouldersAndBridges';
import {
  buildTrailSteppingStones as buildTrailSteppingStonesImpl,
  buildForestShrine as buildForestShrineImpl,
  buildRangerWatchtower as buildRangerWatchtowerImpl,
  buildForestMushrooms as buildForestMushroomsImpl,
  buildStreamTroutAndRipples as buildStreamTroutAndRipplesImpl,
  updateStreamTrout as updateStreamTroutImpl
} from './builders/shrineWatchtowerAndStream';
import {
  buildValleyMist as buildValleyMistImpl,
  setAtmosphereState as setAtmosphereStateImpl
} from './builders/mistAndAtmosphere';


export interface BirdOrbit {
  centerX: number;
  centerZ: number;
  radius: number;
  altitude: number;
  angularSpeed: number;
  phase: number;
  scale: number;
  bobAmp: number;
}

export interface TroutJumpSpec {
  x: number;
  z: number;
  waterY: number;
  period: number;
  phase: number;
  arcHeight: number;
  arcSpan: number;
  yaw: number;
  scale: number;
}

export interface MistyAtmosphereState {
  timeOfDay?: number;
  weather?: string;
  sunElevation?: number;
  sunAzimuth?: number;
  fogDensity?: number;
  mistDensity?: number;
  fogColor?: string;
  skyTopColor?: string;
  skyBottomColor?: string;
  skyHorizonColor?: string;
  windSpeed?: number;
  windIntensity?: number;
  godRayIntensity?: number;
}

export const RIVER_ISLAND_Z = -26.0;

export function getStreamCenterX(z: number): number {
  return Math.sin(z * 0.055) * 8.0;
}

export function getRiverIslandCenter(): { x: number; z: number; rx: number; rz: number } {
  return {
    x: getStreamCenterX(RIVER_ISLAND_Z),
    z: RIVER_ISLAND_Z,
    rx: 2.55,
    rz: 5.2
  };
}

/**
 * Analytical mountain valley elevation function h(x, z).
 * Forms a gentle mossy stream valley rising smoothly across 420m into surrounding forested foothills in O(1) time.
 */
export function getMistyForestHeight(x: number, z: number): number {
  const streamCenterX = Math.sin(z * 0.055) * 8.0;
  const distToStream = Math.abs(x - streamCenterX);
  // Widen river basin smoothly around the Rocky Island at z = -26
  const dzIsland = z - RIVER_ISLAND_Z;
  const islandReach = Math.exp(-(dzIsland * dzIsland) / 96.0);
  const streamHalfSigma = 22.0 + islandReach * 34.0;
  const streamCarve = -0.95 * Math.exp(-(distToStream * distToStream) / streamHalfSigma);

  // Rocky island mound emerging cleanly above the widened river surface
  const islX = getStreamCenterX(RIVER_ISLAND_Z);
  const islNorm = ((x - islX) / 2.65) ** 2 + (dzIsland / 5.4) ** 2;
  const islandLift = 1.65 * Math.exp(-islNorm * 1.45);

  const rSq = x * x + z * z;
  const valleySlope = (0.0032 * rSq) / (1.0 + rSq * 0.00014);
  const rollingHills =
    1.1 * Math.sin(0.05 * x + 0.4) * Math.cos(0.05 * z) +
    0.55 * Math.cos(0.08 * z - 0.3);

  return Math.min(22.0, valleySlope + rollingHills + streamCarve + islandLift);
}

export function pseudoRand(seed: number): number {
  const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

export function hash2D(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash2D(ix, iy, seed);
  const n10 = hash2D(ix + 1, iy, seed);
  const n01 = hash2D(ix, iy + 1, seed);
  const n11 = hash2D(ix + 1, iy + 1, seed);
  const a = n00 + (n10 - n00) * sx;
  const b = n01 + (n11 - n01) * sx;
  return a + (b - a) * sy;
}

export function fbm2D(x: number, y: number, octaves = 4, seed = 101): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valNoise2D(x * freq, y * freq, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return sum / norm;
}

export function ridgedFbm2D(x: number, y: number, octaves = 4, seed = 313): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = 1;
  for (let o = 0; o < octaves; o++) {
    const n = valNoise2D(x * freq, y * freq, seed + o * 131);
    const r = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += amp * r * r;
    norm += amp;
    amp *= 0.5;
    freq *= 2.07;
  }
  return sum / norm;
}

export function distToSegment2D(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-5 ? Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / lenSq)) : 0;
  return Math.hypot(x - (ax + t * vx), z - (az + t * vz));
}

export function prepareForMerge(
  geo: THREE.BufferGeometry,
  matrix?: THREE.Matrix4,
  preserveColor = false,
  preserveLimbFlex = false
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
  if (preserveLimbFlex && !g.attributes.aLimbFlex) {
    const count = g.attributes.position.count;
    g.setAttribute('aLimbFlex', new THREE.BufferAttribute(new Float32Array(count), 1));
  }
  for (const attrName of Object.keys(g.attributes)) {
    const keep =
      attrName === 'position' ||
      attrName === 'normal' ||
      attrName === 'uv' ||
      (preserveColor && attrName === 'color') ||
      (preserveLimbFlex && attrName === 'aLimbFlex');
    if (!keep) {
      g.deleteAttribute(attrName);
    }
  }
  return g;
}

export function scaleGeometryUvs(geo: THREE.BufferGeometry, uScale: number, vScale: number): THREE.BufferGeometry {
  const uv = geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

/**
 * Generates a tapered organic tube along a 3D spline for pine trunks & limbs.
 */
export function createPineTubeGeometry(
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
  const furrowAmp = options.furrowAmp ?? 0.06;
  const buttressFluting = options.buttressFluting ?? 0.0;
  const mossHeightRatio = options.mossHeightRatio ?? 0.25;
  const rootAoRatio = options.rootAoRatio ?? 0.16;
  const uvScaleU = options.uvScaleU ?? 2.0;
  const uvScaleV = options.uvScaleV ?? 2.2;
  const seed = options.seed ?? 1.0;

  const totalLen = Math.max(0.5, curve.getLength());
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const baseBark = new THREE.Color('#ffffff');
  const mossTint = new THREE.Color('#6f9642');
  const tmpCol = new THREE.Color();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const rootFlare = buttressFluting > 0 ? Math.pow(Math.max(0, 1 - t * 3.0), 2.0) * 0.48 : 0;
    const baseR = (rStart * (1 - t) + rEnd * t) * (1 + rootFlare);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const twist = theta + t * 1.8 + seed;
      const furrow =
        Math.sin(twist * 6.0) * 0.55 +
        Math.cos(twist * 11.0 - t * 3.0) * 0.30 +
        Math.sin(theta * 3.0 + seed) * 0.15;
      const buttress =
        buttressFluting > 0
          ? Math.pow(Math.max(0, 1 - t * 2.4), 1.9) * (0.5 + 0.5 * Math.cos(theta * 5.0 + seed)) * buttressFluting
          : 0;

      const rad = Math.max(0.025, baseR * (1 + furrow * furrowAmp + buttress));
      vertex.copy(pt).addScaledVector(N, cosT * rad).addScaledVector(B, sinT * rad);
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(u * uvScaleU, t * (totalLen / uvScaleV));

      const aoT = rootAoRatio > 0 ? Math.min(1, t / rootAoRatio) : 1.0;
      const ao = 0.56 + 0.44 * (aoT * aoT * (3 - 2 * aoT));
      const mossPatch =
        mossHeightRatio > 0
          ? Math.max(0, 1 - t / mossHeightRatio) * (0.35 + 0.65 * Math.max(0, Math.sin(theta * 5.0 + seed * 3.1 + t * 9.0)))
          : 0;
      tmpCol.copy(baseBark).lerp(mossTint, Math.min(0.45, mossPatch * 0.38)).multiplyScalar(ao);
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
 * MistyForestScene implements ISpace for Space 4:
 * "Không gian Núi rừng" (Misty Pine & Mountain Valley Sanctuary) - AAA Photorealistic Upgrade.
 */
export class MistyForestScene implements ISpace {
  readonly id = 'space-misty-forest';
  readonly name = 'Không gian Núi rừng';
  readonly slug = 'misty-forest';

  /** @internal */ scene: THREE.Scene;
  /** @internal */ currentConfig: SpaceConfig | null = null;
  /** @internal */ isInitialized = false;
  /** @internal */ hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  /** @internal */ pipeline: CinematicPipeline | null = null;
  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;
  /** @internal */ lastDeltaTime = 0.016;
  /** @internal */ lastElapsedTime = 0.0;

  /** @internal */ boundRenderer: THREE.WebGLRenderer | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ readonly worldRuntime = new WorldRuntime({ consolidateSolids: true });
  /** @internal */ prevShadowEnabled = false;
  /** @internal */ prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;

  /** @internal */ pbrSets: PbrTextureSet[] = [];
  /** @internal */ extraTextures: THREE.Texture[] = [];
  /** @internal */ extraMaterials: THREE.Material[] = [];

  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ terrainHandle: ValleyTerrainMaterialHandle | null = null;
  /** @internal */ waterMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ coniferBoughHandle: ConiferBoughMaterialHandle | null = null;
  /** @internal */ pineTrunkWindUniforms: PineTrunkWindUniforms | null = null;
  /** @internal */ fernHandle: FernMaterialHandle | null = null;
  /** @internal */ shrubHandle: FernMaterialHandle | null = null;
  /** @internal */ grassMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ wildflowerMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ alpineMaterials: THREE.ShaderMaterial[] = [];
  /** @internal */ waterfallMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterfallSprayMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterfallPlungeFoamMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterfallMistMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterfallMistParticlesMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterfallRainbowMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ sunbeamMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ birdMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ mistMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ streamFogMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ firefliesMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ troutMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ troutRippleMaterial: THREE.ShaderMaterial | null = null;

  /** @internal */ birdsMesh: THREE.InstancedMesh | null = null;
  /** @internal */ birdOrbits: BirdOrbit[] = [];
  /** @internal */ troutMesh: THREE.InstancedMesh | null = null;
  /** @internal */ troutRippleMesh: THREE.InstancedMesh | null = null;
  /** @internal */ troutRippleAgeAttr: THREE.InstancedBufferAttribute | null = null;
  /** @internal */ troutJumpSpecs: TroutJumpSpec[] = [];
  /** @internal */ lanternPointLights: THREE.PointLight[] = [];

  /** @internal */ godRayBaseIntensity = 1.0;
  /** @internal */ mistBaseIntensity = 1.0;
  /** @internal */ audioBass = 0.0;
  /** @internal */ audioMid = 0.0;
  /** @internal */ audioTreble = 0.0;

  /** @internal */ readonly tmpMatrix = new THREE.Matrix4();
  /** @internal */ readonly tmpPos = new THREE.Vector3();
  /** @internal */ readonly tmpQuat = new THREE.Quaternion();
  /** @internal */ readonly tmpScale = new THREE.Vector3();
  /** @internal */ readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  /** @internal */ readonly tmpSunDir = new THREE.Vector3();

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
    this.alpineMaterials = [];
    this.lanternPointLights = [];
    this.troutJumpSpecs = [];
    this.godRayBaseIntensity = 1.0;
    this.mistBaseIntensity = 1.0;
    this.audioBass = 0.0;
    this.audioMid = 0.0;
    this.audioTreble = 0.0;

    this.boundRenderer = renderer;
    if (renderer && (renderer as unknown as { shadowMap?: THREE.WebGLShadowMap }).shadowMap) {
      this.prevShadowEnabled = Boolean(renderer.shadowMap.enabled);
      this.prevShadowType = renderer.shadowMap.type;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    // Golden-hour dawn/morning sun position unless explicitly customized
    const rawPos = config?.lighting?.directional?.position;
    const isLegacySun =
      !rawPos ||
      (rawPos.length >= 3 && rawPos[0] === 45 && rawPos[1] === 55 && rawPos[2] === -60);
    const sunPosition: [number, number, number] = isLegacySun
      ? [52, 28, -38]
      : [rawPos[0], rawPos[1], rawPos[2]];

    const rawFogColor = config?.fog?.color;
    const isLegacyFog =
      !rawFogColor ||
      rawFogColor.toLowerCase() === '#cce5df' ||
      rawFogColor.toLowerCase() === '#dfd0b8';
    const rawTop = config?.sky?.topColor;
    const rawBottom = config?.sky?.bottomColor;
    const rawHorizon = config?.sky?.horizonColor;
    const isLegacySky =
      !rawHorizon ||
      (rawHorizon.toLowerCase() === '#e6f2ec' && rawTop?.toLowerCase() === '#3b82b6') ||
      (rawHorizon.toLowerCase() === '#ffe0ab' && rawTop?.toLowerCase() === '#2c68a3');

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: isLegacyFog ? '#6a92a0' : rawFogColor,
        density: 0.00215
      },
      sky: {
        type: config?.sky?.type ?? 'misty_mountain',
        topColor: isLegacySky ? '#1d507c' : (rawTop ?? '#1d507c'),
        bottomColor: isLegacySky ? '#72a7bc' : (rawBottom ?? '#72a7bc'),
        horizonColor: isLegacySky ? '#dfd0b4' : rawHorizon,
        swirlSpeed: config?.sky?.swirlSpeed ?? 0.4,
        starDensity: config?.sky?.starDensity ?? 0
      },
      wind: {
        speed: config?.wind?.speed ?? 1.8,
        direction: config?.wind?.direction ?? [0.8, 0.0, 0.5],
        gustiness: config?.wind?.gustiness ?? 0.45,
        swayIntensity: config?.wind?.swayIntensity ?? 0.55
      },
      lighting: {
        ambient: {
          color: isLegacyFog ? '#86b2bc' : (config?.lighting?.ambient?.color ?? '#86b2bc'),
          intensity: 0.16
        },
        directional: {
          color: '#ffd896',
          intensity: 3.55,
          position: sunPosition,
          castShadow: true
        },
        pointLights: config?.lighting?.pointLights ?? []
      },
      shaders: config?.shaders ?? {
        grassSway: { stiffness: 0.5, windInfluence: 0.75 }
      },
      audio: {
        trackId: config?.audio?.trackId ?? 'misty-forest-ambient',
        name: config?.audio?.name ?? 'Forest',
        sourceUrl: config?.audio?.sourceUrl ?? '/music/misty-forest/across_the_mossy_clearing.m4a',
          playlist: config?.audio?.playlist?.length
            ? config.audio.playlist
            : [
              '/music/misty-forest/across_the_mossy_clearing.m4a',
              '/music/misty-forest/ancient_fir_stillness.m4a',
              '/music/misty-forest/beneath_the_oldest_branch.m4a',
              '/music/misty-forest/cedar_hollow_dawn.m4a',
              '/music/misty-forest/cedar_mist_trail.m4a',
              '/music/misty-forest/dawn_within_the_hollow.m4a',
              '/music/misty-forest/deer_path_twilight.m4a',
              '/music/misty-forest/emerald_forest_finale.m4a',
              '/music/misty-forest/emerald_moss_at_dawn.m4a',
              '/music/misty-forest/fern_hollow_morning.m4a',
              '/music/misty-forest/first_light_through_the_boughs.m4a',
              '/music/misty-forest/fogbound_stream_murmur.m4a',
              '/music/misty-forest/green_sanctuary_at_dawn.m4a',
              '/music/misty-forest/hollow_log_rain.m4a',
              '/music/misty-forest/mist_along_the_trail.m4a',
              '/music/misty-forest/misty_canopy_lullaby.m4a',
              '/music/misty-forest/morning_in_the_emerald_glade.m4a',
              '/music/misty-forest/moss_and_silver_fog.m4a',
              '/music/misty-forest/moss_canopy_dawn.m4a',
              '/music/misty-forest/moss_under_cold_light.m4a',
              '/music/misty-forest/moss_under_morning_light.m4a',
              '/music/misty-forest/silver_fog_through_pine.m4a',
              '/music/misty-forest/silver_pine_whisper.m4a',
              '/music/misty-forest/slow_light_through_trees.m4a',
              '/music/misty-forest/soft_light_on_cedar.m4a',
              '/music/misty-forest/stillness_between_the_boughs.m4a',
              '/music/misty-forest/stillness_in_the_cedars.m4a',
              '/music/misty-forest/sunbeam_through_ferns.m4a',
              '/music/misty-forest/sunlight_and_cedar.m4a',
              '/music/misty-forest/twilight_in_the_vale.m4a',
              '/music/misty-forest/under_the_canopy.m4a',
              '/music/misty-forest/waking_beneath_the_canopy.m4a',
              '/music/misty-forest/where_light_settles.m4a',
              '/music/misty-forest/where_the_mist_settles.m4a',
              '/music/misty-forest/where_the_needle_falls.m4a',
              '/music/forest-1.mp3',
            ],
          shuffle: config?.audio?.shuffle ?? true,
        defaultVolume: config?.audio?.defaultVolume ?? 0.7,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 2.6, wet: 0.3 }
      },
      camera: {
        spawnPosition: config?.camera?.spawnPosition ?? [-4, 1.7, 14],
        lookAt: config?.camera?.lookAt ?? [-1.5, 5.5, -45],
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 4.0,
        wanderSpeed: config?.camera?.wanderSpeed ?? 1.15,
        wanderRadius: Math.max(config?.camera?.wanderRadius ?? 124, 124),
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [-4, 2.5, 14],
          [10, 4.0, -5],
          [-22, 4.5, -12],
          [24, 5.5, -18],
          [4, 5.5, 5],
          [-4, 6.8, 54],
          [-46, 9.2, 52],
          [44, 9.0, 48],
          [42, 9.5, -66],
          [-44, 10.0, -72]
        ],
        heightOffset: config?.camera?.heightOffset ?? 1.7
      }
    };

    this.scene.fog = new THREE.FogExp2(this.currentConfig.fog.color, this.currentConfig.fog.density);

    // 1. Golden Morning Directional Sun + Sky/Forest Hemisphere + Soft Shadows (2048x2048 PCFSoftShadowMap)
    this.ambientLight = new THREE.AmbientLight(
      this.currentConfig.lighting.ambient.color,
      this.currentConfig.lighting.ambient.intensity
    );
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#a6d4e6', '#10261e', 0.44);
    this.scene.add(this.hemiLight);

    this.directionalLight = new THREE.DirectionalLight(
      this.currentConfig.lighting.directional.color,
      this.currentConfig.lighting.directional.intensity
    );
    this.directionalLight.position.set(sunPosition[0], sunPosition[1], sunPosition[2]);
    this.directionalLight.castShadow = true;
    this.directionalLight.shadow.mapSize.set(2048, 2048);
    this.directionalLight.shadow.camera.near = 10;
    this.directionalLight.shadow.camera.far = 235;
    this.directionalLight.shadow.camera.left = -88;
    this.directionalLight.shadow.camera.right = 88;
    this.directionalLight.shadow.camera.top = 88;
    this.directionalLight.shadow.camera.bottom = -88;
    this.directionalLight.shadow.bias = -0.0003;
    this.directionalLight.shadow.normalBias = 0.02;
    this.directionalLight.target.position.set(-1, 1, -4);
    this.scene.add(this.directionalLight);
    this.scene.add(this.directionalLight.target);

    const sunDir = new THREE.Vector3(sunPosition[0], sunPosition[1], sunPosition[2]).normalize();

    // 2. Physical Sky IBL (PMREMGenerator + THREE.Sky) & Crisp Alpine Morning Sky Dome
    this.buildPhysicalSkyAndIBL(renderer, sunDir);

    // 3. 512x512 Procedural PBR Texture Sets (Plated Conifer Bark, Oak Bark, Weathered Cedar, Stone Masonry, River Granite, Granite Cliff)
    const pineBark = createPineBarkPbrTextures({ size: 512, seed: 6421, renderer, repeatX: 2, repeatY: 2 });
    const oakBark = createOakBarkPbrTextures({ size: 512, seed: 7411, renderer, repeatX: 2, repeatY: 3 });
    for (const tex of [oakBark.map, oakBark.normalMap, oakBark.roughnessMap, oakBark.aoMap]) {
      tex.repeat.set(2, 3);
    }
    const timberBeam = createWeatheredCedarPbrTextures({ size: 512, seed: 9143, renderer, repeatX: 2, repeatY: 2 });
    const stoneMasonry = createStoneMasonryPbrTextures({
      size: 512,
      seed: 4931,
      renderer,
      repeatX: 2,
      repeatY: 2
    });
    const riverGranite = createRiverGranitePbrTextures({
      size: 512,
      seed: 8123,
      renderer,
      repeatX: 4,
      repeatY: 4
    });
    const graniteCliff = createGraniteCliffPbrTextures({
      size: 512,
      seed: 7319,
      renderer,
      repeatX: 1,
      repeatY: 1,
      normalStrength: 1.45
    });
    this.pbrSets.push(pineBark, oakBark, timberBeam, stoneMasonry, riverGranite, graniteCliff);

    // 4. Towering Layered Misty Alpine Mountain Peaks (360° sculpted ridges)
    this.buildMountainRanges(sunDir);

    // 5. PBR Forest Floor Terrain (660x660) + Fractured Granite Boulders, Wet Pebbles, Rocky Island & Multi-Tiered Waterfall
    this.buildTerrain(renderer, sunDir);
    const streamBoulders = this.buildRiverBoulders(riverGranite);
    this.buildRiverbedStones(riverGranite);
    this.buildMountainStream(sunDir, streamBoulders);
    this.buildWaterfall(graniteCliff, sunDir);
    const islandFloraTargets = this.buildRiverIsland(riverGranite, oakBark);
    this.buildRiverIslandShrineAndSkiff(stoneMasonry, riverGranite, timberBeam);

    // 6. Multi-Age Organic Conifer Groves, Hero Cathedral Cedars, Nurse Logs, Stumps, Shrubs, Ferns & Fine Grass
    const treeRoots = this.buildPineForest(renderer, pineBark, sunDir, islandFloraTargets);
    const nurseLogs = this.buildFallenNurseLogs(pineBark);
    this.buildForestStumps(pineBark);
    this.buildSeMeadowCampfireVignette(riverGranite, timberBeam, pineBark);
    this.buildUnderstoryShrubs(renderer, treeRoots, nurseLogs, sunDir);
    this.buildForestFerns(renderer, treeRoots, nurseLogs, sunDir, islandFloraTargets);
    this.buildForestGrass(sunDir);
    this.buildForestBlossoms(sunDir, treeRoots, nurseLogs);
    this.buildForestMushrooms(treeRoots, nurseLogs);

    // 7. PBR Rustic Footbridge, Downstream Stone Viewing Bridge, Stepping-Stone & Lantern Trail, Forest Shrine & Watchtower
    this.buildFootbridge(timberBeam, stoneMasonry);
    this.buildDownstreamViewingBridge(stoneMasonry, timberBeam);
    this.buildTrailSteppingStones(riverGranite, riverGranite, timberBeam);
    this.buildForestShrine(stoneMasonry, riverGranite, timberBeam);
    this.buildRangerWatchtower(timberBeam, stoneMasonry, graniteCliff);

    // 8. Volumetric God Rays, Gliding Woodland Birds, Jumping Stream Trout & Ripples, Drifting Stream Fog & Fireflies/Pollen Motes
    this.buildSunbeams(sunDir);
    this.buildSoaringBirds(sunDir);
    this.buildStreamTroutAndRipples(sunDir);
    this.buildValleyMist(sunDir);
    this.buildForestMotes();

    // 9. HDR CinematicPipeline (defaultStyle: 'natural' -> AgX + NaturalPhotorealPass DepthTexture)
    this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
      defaultStyle: 'natural',
      kuwaharaEnabled: false,
      bloomStrength: 0.28,
      bloomRadius: 0.42,
      bloomThreshold: 0.92
    });

    this.worldRuntime.attach({
      scene: this.scene,
      renderer,
      camera,
      directionalLight: this.directionalLight,
      pipeline: this.pipeline,
      fallbackFocusPos: this.getSpawnPoint().position,
      extraMaterials: this.extraMaterials
    });

    this.isInitialized = true;
  }

  /**
   * Injects world-scaled moss accumulation on upward-facing surfaces, dampness darkening,
   * and glossy wet stone roughness (0.22) near the meandering stream or waterfall splash zone
   * onto a MeshStandardMaterial via chained onBeforeCompile.
   */
  /** @internal */ applyWorldMossAndDampness(
    mat: THREE.MeshStandardMaterial,
    options: {
      mossAmount: number;
      dampYScale?: number;
      wetStreamFactor?: number;
      wetSplashZone?: { x: number; z: number; radius: number };
      cacheKey: string;
    }
  ): void { return applyWorldMossAndDampnessImpl.call(this, mat, options); }

  /** @internal */ buildPhysicalSkyAndIBL(renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3): void { return buildPhysicalSkyAndIBLImpl.call(this, renderer, sunDir); }

  /** @internal */ buildMountainRanges(sunDir: THREE.Vector3): void { return buildMountainRangesImpl.call(this, sunDir); }

  /** @internal */ buildTerrain(renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3): void {
    const geo = new THREE.PlaneGeometry(660, 660, 240, 240);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getMistyForestHeight(x, z));
    }
    geo.computeVertexNormals();

    const detailTex = createForestFloorDetailTexture(renderer, 256);
    this.extraTextures.push(detailTex);

    this.terrainHandle = createValleyTerrainMaterial({
      windSpeed: this.currentConfig?.wind?.speed ?? 1.8,
      sunDirection: sunDir,
      detailTex
    });

    const mesh = new THREE.Mesh(geo, this.terrainHandle.material);
    mesh.name = 'ForestValleyTerrain';
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  /** @internal */ getStreamWaterY(z: number): number {
    const streamCenterX = getStreamCenterX(z);
    const rSq = streamCenterX * streamCenterX + z * z;
    const valleyBase =
      (0.0032 * rSq) / (1.0 + rSq * 0.00014) +
      1.1 * Math.sin(0.05 * streamCenterX + 0.4) * Math.cos(0.05 * z) +
      0.55 * Math.cos(0.08 * z - 0.3);
    return Math.min(22.0, valleyBase - 0.42);
  }

  /** @internal */ buildMountainStream(sunDir: THREE.Vector3, streamBoulders: THREE.Vector4[]): void {
    const waterGeo = new THREE.PlaneGeometry(14.8, 340, 30, 220);
    waterGeo.rotateX(-Math.PI / 2);
    waterGeo.translate(0, 0, 16);

    const isl = getRiverIslandCenter();
    const pos = waterGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const streamCenterX = getStreamCenterX(lz);
      const dzIsl = lz - isl.z;
      const widen = 1.0 + 0.42 * Math.exp(-(dzIsl * dzIsl) / 96.0);
      const wx = streamCenterX + lx * widen;
      pos.setX(i, wx);
      pos.setY(i, this.getStreamWaterY(lz));
    }
    waterGeo.computeVertexNormals();

    this.waterMaterial = createForestWaterMaterial({
      sunDirection: sunDir,
      horizonColor: this.currentConfig?.sky?.horizonColor ?? '#ffe0ab',
      skyTopColor: this.currentConfig?.sky?.topColor ?? '#2c68a3',
      streamBoulders,
      riverIsland: new THREE.Vector4(isl.x, isl.z, isl.rx, isl.rz)
    });
    const waterMesh = new THREE.Mesh(waterGeo, this.waterMaterial);
    waterMesh.name = 'MountainStream';
    this.scene.add(waterMesh);
  }

  /** @internal */ buildWaterfall(graniteCliff: PbrTextureSet, sunDir: THREE.Vector3): void { return buildWaterfallImpl.call(this, graniteCliff, sunDir); }

  /**
   * Builds a sculpted mossy granite Rocky Island in the widened mountain stream (z = -26),
   * complete with stratified granite shelf outcrops & flora anchor points for island pines/ferns.
   */
  /** @internal */ buildRiverIsland(
    graniteCliff: PbrTextureSet,
    _oakBark: PbrTextureSet
  ): Array<{ x: number; y: number; z: number }> { return buildRiverIslandImpl.call(this, graniteCliff, _oakBark); }

  /**
   * Builds a carved mossy stone River-Lantern Shrine & stacked spirit cairn on the Rocky Island (z = -26)
   * plus a weathered wooden river skiff moored along the foreground stream bank (z = 4.2)
   * to give immediate hero storytelling from the spawn camera and top-down views.
   */
  /** @internal */ buildRiverIslandShrineAndSkiff(
    stoneMasonry: PbrTextureSet,
    graniteCliff: PbrTextureSet,
    timberBeam: PbrTextureSet
  ): void { return buildRiverIslandShrineAndSkiffImpl.call(this, stoneMasonry, graniteCliff, timberBeam); }

  /**
   * Builds sculpted plated-bark conifer trunks with 5 physical flared gnarled buttress roots,
   * tapered organic S-sweep, tucked interior woody limbs, and `aLimbFlex` weights for synchronized Tier-2 bounce.
   */
  /** @internal */ createSculptedPineTrunkAndLimbsGeometry(): THREE.BufferGeometry { return createSculptedPineTrunkAndLimbsGeometryImpl.call(this); }

  /**
   * Builds a wispy, organic 4-layer conifer needle-spray card geometry anchored at (0, 0, 0)
   * extending outward along +Z (uv.y = 0 at trunk collar -> uv.y = 1 at outer needle tips)
   * with tapered tips and varied cross-rolled planes so crowns read as feathery 3D needle sprays against the sky.
   */
  /** @internal */ createConiferBoughCardGeometry(cardWidth: number, cardLength: number): THREE.BufferGeometry {
    const hw = cardWidth * 0.5;

    const makeFanPlane = (rollZ: number, pitchX: number, yOffset: number, tipNarrow = 0.22) => {
      const p = new THREE.PlaneGeometry(cardWidth, cardLength, 2, 3);
      p.translate(0, cardLength * 0.5, 0);
      p.rotateX(Math.PI * 0.5);
      const pos = p.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const t = Math.max(0, Math.min(1, vz / cardLength));
        const xNorm = Math.abs(vx) / (hw + 0.001);
        const taper = 1.0 - t * t * tipNarrow;
        const archDroop = Math.sin(t * Math.PI * 0.62) * (cardLength * 0.09) - Math.pow(t, 1.85) * (cardLength * 0.28);
        const cupLift = xNorm * xNorm * (cardLength * 0.05) * (0.35 + 0.65 * t);
        pos.setX(i, vx * taper);
        pos.setY(i, archDroop + cupLift);
      }
      if (rollZ !== 0) p.rotateZ(rollZ);
      if (pitchX !== 0) p.rotateX(pitchX);
      if (yOffset !== 0) p.translate(0, yOffset, 0);
      p.computeVertexNormals();
      return p;
    };

    const pMain = makeFanPlane(0.0, 0.0, 0.0, 0.18);
    const pTiltA = makeFanPlane(0.52, -0.06, 0.02, 0.26);
    const pTiltB = makeFanPlane(-0.48, -0.04, 0.02, 0.26);
    const pVert = makeFanPlane(Math.PI * 0.5, -0.16, 0.03, 0.30);

    const g1 = prepareForMerge(pMain);
    const g2 = prepareForMerge(pTiltA);
    const g3 = prepareForMerge(pTiltB);
    const g4 = prepareForMerge(pVert);
    pMain.dispose();
    pTiltA.dispose();
    pTiltB.dispose();
    pVert.dispose();

    const merged = mergeGeometries([g1, g2, g3, g4], false)!;
    g1.dispose();
    g2.dispose();
    g3.dispose();
    g4.dispose();
    return merged;
  }

  /** @internal */ buildPineForest(
    renderer: THREE.WebGLRenderer | undefined,
    pineBark: PbrTextureSet,
    sunDir: THREE.Vector3,
    islandFloraTargets: Array<{ x: number; y: number; z: number }> = []
  ): Array<{ x: number; y: number; z: number }> { return buildPineForestImpl.call(this, renderer, pineBark, sunDir, islandFloraTargets); }

  /**
   * Frames the upper-left and upper-right corners of `01-entry-spawn` with overhanging
   * moss-draped cedar boughs & hanging warm timber/stone lanterns on dark iron chains.
   */
  /** @internal */ buildEntryFramingBoughsAndLanterns(
    pineBark: PbrTextureSet,
    riverGranite: PbrTextureSet,
    timberBeam: PbrTextureSet
  ): void { return buildEntryFramingBoughsAndLanternsImpl.call(this, pineBark, riverGranite, timberBeam); }

  /** @internal */ createSculptedFernGeometry(): THREE.BufferGeometry { return createSculptedFernGeometryImpl.call(this); }

  /**
   * Builds sculpted fallen mossy nurse logs with exposed broken roots & branch stubs
   * resting naturally along stream banks & forest clearings.
   */
  /** @internal */ buildFallenNurseLogs(oakBark: PbrTextureSet): Array<{ x: number; y: number; z: number }> { return buildFallenNurseLogsImpl.call(this, oakBark); }

  /**
   * Builds 18 mossy old-growth conifer stumps with flared buttress root claws & hollow tops
   * scattered organically across clearings and groves.
   */
  /** @internal */ buildForestStumps(pineBark: PbrTextureSet): void { return buildForestStumpsImpl.call(this, pineBark); }

  /**
   * Builds a cozy SE Meadow Campfire & Mossy Stump Rest Vignette at (15.5, 4.5) on the east riverbank
   * south of the cabin trail: ring of fractured river stones, glowing embers, charred firewood,
   * 3 mossy seating stumps, split-log bench, stacked woodpile, and warm amber lantern post.
   */
  /** @internal */ buildSeMeadowCampfireVignette(
    riverGranite: PbrTextureSet,
    timberBeam: PbrTextureSet,
    pineBark: PbrTextureSet
  ): void { return buildSeMeadowCampfireVignetteImpl.call(this, riverGranite, timberBeam, pineBark); }

  /**
   * Builds 1,800 lush multi-card woodland understory rhododendron / huckleberry shrubs
   * clustering organically around conifer root bases, nurse logs, boulders, cabin & shrine.
   */
  /** @internal */ buildUnderstoryShrubs(
    renderer: THREE.WebGLRenderer | undefined,
    treeRoots: Array<{ x: number; y: number; z: number }>,
    nurseLogs: Array<{ x: number; y: number; z: number }>,
    sunDir: THREE.Vector3
  ): void { return buildUnderstoryShrubsImpl.call(this, renderer, treeRoots, nurseLogs, sunDir); }

  /** @internal */ buildForestFerns(
    renderer: THREE.WebGLRenderer | undefined,
    treeRoots: Array<{ x: number; y: number; z: number }>,
    nurseLogs: Array<{ x: number; y: number; z: number }>,
    sunDir: THREE.Vector3,
    islandFloraTargets: Array<{ x: number; y: number; z: number }> = []
  ): void { return buildForestFernsImpl.call(this, renderer, treeRoots, nurseLogs, sunDir, islandFloraTargets); }

  /**
   * Checks whether a world (x, z) point falls inside the Stone Forest Shrine platform or its 7-step staircase
   * (rotated by 1.02 rad around (-18, -15)) so grass blades and ferns never poke through stonework.
   */
  /** @internal */ isExcludedFromShrine(x: number, z: number): boolean {
    const dx = x + 18.0;
    const dz = z + 15.0;
    const cosR = Math.cos(1.02);
    const sinR = Math.sin(1.02);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    if (Math.abs(lx) < 4.15 && lz > -4.65 && lz < 3.05) return true;
    if (Math.abs(lx) < 2.55 && lz >= 2.30 && lz < 8.10) return true;
    return false;
  }

  /** @internal */ buildForestGrass(sunDir: THREE.Vector3): void { return buildForestGrassImpl.call(this, sunDir); }

  /**
   * Builds 2,600 sculpted multi-petal wild forest blossoms (woodland anemones, golden buttercups,
   * alpine harebells & blush clover) varied in height, stem curvature, and golden-hour colors.
   */
  /** @internal */ buildForestBlossoms(
    sunDir: THREE.Vector3,
    treeRoots: Array<{ x: number; y: number; z: number }>,
    nurseLogs: Array<{ x: number; y: number; z: number }>
  ): void { return buildForestBlossomsImpl.call(this, sunDir, treeRoots, nurseLogs); }

  /** @internal */ createSculptedBoulderGeometry(): THREE.BufferGeometry { return createSculptedBoulderGeometryImpl.call(this); }

  /** @internal */ buildRiverBoulders(riverGranite: PbrTextureSet): THREE.Vector4[] { return buildRiverBouldersImpl.call(this, riverGranite); }

  /**
   * Scatters 760 glossy wet rounded river pebbles & submerged stream-margin stones
   * along the shallow riverbed, damp mossy banks, and Rocky Island shoreline (roughness: 0.14 beside water).
   */
  /** @internal */ buildRiverbedStones(riverGranite: PbrTextureSet): void { return buildRiverbedStonesImpl.call(this, riverGranite); }

  /** @internal */ colorizeGeometry(geo: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }

  /** @internal */ buildFootbridge(timberBeam: PbrTextureSet, stoneMasonry: PbrTextureSet): void { return buildFootbridgeImpl.call(this, timberBeam, stoneMasonry); }

  /**
   * Builds a Downstream Rustic Mossy Stone Viewing Bridge spanning the widened stream at z = +54,
   * featuring arched stone voussoir deck slabs, carved stone parapet walls, stepped viewing alcove piers,
   * chiseled granite approach steps, and twin mossy stone tōrō lanterns.
   */
  /** @internal */ buildDownstreamViewingBridge(stoneMasonry: PbrTextureSet, timberBeam: PbrTextureSet): void { return buildDownstreamViewingBridgeImpl.call(this, stoneMasonry, timberBeam); }

  /**
   * Places split-granite flagstones embedded cleanly into sculpted earth/moss pockets along
   * the main trail, west Shrine Branch Trail, and east Cabin Branch Trail, plus outer Tōrō lanterns.
   */
  /** @internal */ buildTrailSteppingStones(
    _stoneMasonry: PbrTextureSet,
    graniteCliff: PbrTextureSet,
    timberBeam: PbrTextureSet
  ): void { return buildTrailSteppingStonesImpl.call(this, _stoneMasonry, graniteCliff, timberBeam); }

  /**
   * Builds an Ancient Multi-Material Forest Shrine on the western knoll (-26, -12):
   * - 7 chiseled stone steps with flanking cheek curbs ascending the mossy stone terrace
   * - Mossy carved granite Torii plinths (kamebara) & tapered pillars (hashira)
   * - Dark cedar / weathered cypress wood upper Torii lintels (nuki, shimaki, curved kasagi, gakuzuka) & shoji mullions
   * - Patinated dark bronze / slate Hokora shrine roof, kasagi weather-cap & tōrō lantern caps
   * - Pair of carved Stone Tōrō Lanterns & Hokora alcove with warm glowing shoji paper lantern cores + PointLight
   */
  /** @internal */ buildForestShrine(
    stoneMasonry: PbrTextureSet,
    graniteCliff: PbrTextureSet,
    timberBeam: PbrTextureSet
  ): void { return buildForestShrineImpl.call(this, stoneMasonry, graniteCliff, timberBeam); }

  /**
   * Builds a Timber Watchtower / Ranger Cabin with warm recessed paned windows on the eastern ridge (28, -18):
   * - Stone masonry foundation piers anchored into the ridge slope
   * - Heavy timber-framed ranger cabin + elevated observation lookout deck with wooden steps & railings
   * - Steep pitched timber-shingle gable roof, stone chimney & warm glowing windows with 3D muntin bars
   */
  /** @internal */ buildRangerWatchtower(
    timberBeam: PbrTextureSet,
    stoneMasonry: PbrTextureSet,
    graniteCliff: PbrTextureSet
  ): void { return buildRangerWatchtowerImpl.call(this, timberBeam, stoneMasonry, graniteCliff); }

  /** @internal */ buildSunbeams(sunDir: THREE.Vector3): void {
    const up = new THREE.Vector3(0, 1, 0);
    const beamQuat = new THREE.Quaternion().setFromUnitVectors(up, sunDir);

    this.sunbeamMaterial = createSunbeamMaterial();
    const group = new THREE.Group();
    group.name = 'MorningSunbeams';

    const beamSpecs = [
      { x: -3.5, z: 3.5, rTop: 1.8, rBot: 4.8, len: 36 },
      { x: -1.5, z: -6.0, rTop: 2.2, rBot: 5.4, len: 38 },
      { x: 4.5, z: -15.0, rTop: 2.4, rBot: 5.8, len: 40 },
      { x: -10.5, z: -18.0, rTop: 2.3, rBot: 5.6, len: 40 },
      { x: -17.5, z: -14.5, rTop: 2.5, rBot: 6.0, len: 42 },
      { x: 16.0, z: 3.0, rTop: 2.4, rBot: 5.8, len: 40 },
      { x: 24.0, z: -16.0, rTop: 2.6, rBot: 6.2, len: 42 },
      { x: getRiverIslandCenter().x, z: getRiverIslandCenter().z, rTop: 2.5, rBot: 6.0, len: 40 },
      { x: -3.5, z: -44.0, rTop: 2.8, rBot: 6.8, len: 44 },
      { x: -46.0, z: 52.0, rTop: 3.0, rBot: 7.0, len: 44 },
      { x: 44.0, z: 48.0, rTop: 3.0, rBot: 7.0, len: 44 },
      { x: 2.0, z: 54.0, rTop: 2.7, rBot: 6.4, len: 42 }
    ];

    beamSpecs.forEach((spec, idx) => {
      const outerGeo = new THREE.CylinderGeometry(spec.rTop, spec.rBot, spec.len, 16, 1, true);
      const outerMesh = new THREE.Mesh(outerGeo, this.sunbeamMaterial!);
      outerMesh.name = `MorningSunbeam_${idx + 1}`;
      const groundY = getMistyForestHeight(spec.x, spec.z);
      outerMesh.quaternion.copy(beamQuat);
      outerMesh.position
        .set(spec.x, groundY + 0.8, spec.z)
        .addScaledVector(sunDir, spec.len * 0.44);
      group.add(outerMesh);
    });

    this.scene.add(group);
  }

  /**
   * Instanced woodland toadstool & bracket-mushroom clusters (1 draw call) nestled along
   * fallen mossy nurse logs and foreground pine buttress roots for close-up botanical detail.
   */
  /** @internal */ buildForestMushrooms(
    treeRoots: Array<{ x: number; y: number; z: number }>,
    nurseLogs: Array<{ x: number; y: number; z: number }>
  ): void { return buildForestMushroomsImpl.call(this, treeRoots, nurseLogs); }

  /** @internal */ createSoaringBirdGeometry(): THREE.BufferGeometry {
    const positions = new Float32Array([
       0.0,  0.02,  0.36,
      -0.06, 0.0,   0.04,
       0.06, 0.0,   0.04,
       0.0,  0.0,  -0.38,
      -0.11, 0.01, -0.44,
       0.11, 0.01, -0.44,

      -0.05, 0.01,  0.10,
      -0.46, 0.05,  0.02,
      -0.44, 0.03, -0.12,
      -0.05, 0.0,  -0.08,

      -0.46, 0.05,  0.02,
      -0.94, 0.09, -0.16,
      -0.82, 0.05, -0.25,
      -0.44, 0.03, -0.12,

       0.05, 0.01,  0.10,
       0.46, 0.05,  0.02,
       0.44, 0.03, -0.12,
       0.05, 0.0,  -0.08,

       0.46, 0.05,  0.02,
       0.94, 0.09, -0.16,
       0.82, 0.05, -0.25,
       0.44, 0.03, -0.12
    ]);

    const indices = [
      0, 1, 2, 1, 3, 2,
      1, 4, 3, 2, 3, 5,
      6, 7, 8, 6, 8, 9,
      10, 11, 12, 10, 12, 13,
      14, 16, 15, 14, 17, 16,
      18, 20, 19, 18, 21, 20
    ];

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /** @internal */ buildSoaringBirds(sunDir: THREE.Vector3): void {
    const count = 42;
    const birdGeo = this.createSoaringBirdGeometry();
    this.birdMaterial = createBirdFlockMaterial({ sunDirection: sunDir });

    this.birdsMesh = new THREE.InstancedMesh(birdGeo, this.birdMaterial, count);
    this.birdsMesh.name = 'InstancedSoaringBirds';
    this.birdOrbits = [];

    for (let i = 0; i < count; i++) {
      const isStreamGlider = i < 10;
      const clusterAngle = (i / count) * Math.PI * 2;
      const dist = isStreamGlider ? 6.0 + pseudoRand(i * 2.17) * 16.0 : 18.0 + pseudoRand(i * 2.17) * 58.0;
      this.birdOrbits.push({
        centerX: isStreamGlider ? getStreamCenterX(-10 + i * 4) : Math.cos(clusterAngle) * dist,
        centerZ: isStreamGlider ? -18.0 + (i % 5) * 9.0 : Math.sin(clusterAngle) * dist - 10.0,
        radius: isStreamGlider ? 8.0 + pseudoRand(i * 4.31) * 9.0 : 16.0 + pseudoRand(i * 4.31) * 24.0,
        altitude: isStreamGlider ? 13.5 + pseudoRand(i * 6.59) * 5.5 : 46.0 + pseudoRand(i * 6.59) * 20.0,
        angularSpeed: (isStreamGlider ? 0.14 : 0.068 + pseudoRand(i * 8.13) * 0.055) * (i % 2 === 0 ? 1 : -1),
        phase: pseudoRand(i * 9.77) * Math.PI * 2,
        scale: isStreamGlider ? 0.58 + pseudoRand(i * 11.4) * 0.30 : 0.90 + pseudoRand(i * 11.4) * 0.55,
        bobAmp: isStreamGlider ? 0.45 + pseudoRand(i * 13.2) * 0.5 : 0.7 + pseudoRand(i * 13.2) * 0.9
      });
    }

    this.updateBirdPositions(0);
    this.scene.add(this.birdsMesh);
  }

  /** @internal */ updateBirdPositions(elapsedTime: number): void {
    if (!this.birdsMesh || this.birdOrbits.length === 0) return;

    for (let i = 0; i < this.birdOrbits.length; i++) {
      const b = this.birdOrbits[i];
      const angle = b.phase + elapsedTime * b.angularSpeed;
      const x = b.centerX + Math.cos(angle) * b.radius;
      const z = b.centerZ + Math.sin(angle) * b.radius;
      const y = b.altitude + Math.sin(elapsedTime * 0.45 + b.phase) * b.bobAmp;

      const dirSign = b.angularSpeed >= 0 ? 1 : -1;
      const tx = -Math.sin(angle) * dirSign;
      const tz = Math.cos(angle) * dirSign;
      const yaw = Math.atan2(tx, tz);
      const bank = -0.18 * dirSign;

      this.tmpPos.set(x, y, z);
      this.tmpEuler.set(0.03 * Math.cos(elapsedTime * 0.45 + b.phase), yaw, bank);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.setScalar(b.scale);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.birdsMesh.setMatrixAt(i, this.tmpMatrix);
    }

    this.birdsMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Builds sculpted leaping brook trout (`InstancedStreamTrout`) and synchronized expanding
   * concentric water ripple rings (`InstancedStreamTroutRipples`) along the mountain stream.
   */
  /** @internal */ buildStreamTroutAndRipples(sunDir: THREE.Vector3): void { return buildStreamTroutAndRipplesImpl.call(this, sunDir); }

  /** @internal */ updateStreamTrout(elapsedTime: number): void { return updateStreamTroutImpl.call(this, elapsedTime); }

  /** @internal */ buildValleyMist(sunDir: THREE.Vector3): void { return buildValleyMistImpl.call(this, sunDir); }

  /** @internal */ buildForestMotes(): void {
    const count = 900;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const kinds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      let x = 0;
      let z = 0;
      if (i < 420) {
        // Concentrated softly along the stream corridor, footbridge, shrine & clearings
        z = -82.0 + pseudoRand(i * 1.43) * 145.0;
        x = getStreamCenterX(z) + (pseudoRand(i * 2.87) - 0.5) * 26.0;
      } else {
        const r = 4.0 + Math.sqrt(pseudoRand(i * 3.19)) * 108.0;
        const theta = i * 2.39996;
        x = r * Math.cos(theta);
        z = r * Math.sin(theta);
      }
      const y = getMistyForestHeight(x, z) + 0.55 + pseudoRand(i * 5.13) * 5.2;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      phases[i] = i * 0.67;
      kinds[i] = i % 2 === 0 ? 0.0 : 1.0; // 50% golden pollen motes, 50% chartreuse-amber fireflies
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

    this.firefliesMaterial = createForestMotesMaterial();

    const pts = new THREE.Points(geo, this.firefliesMaterial);
    pts.name = 'ForestSunMotes';
    this.scene.add(pts);
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    const dt = Number.isFinite(deltaTime) ? deltaTime : 0.016;
    const et = Number.isFinite(elapsedTime) ? elapsedTime : 0.0;
    this.lastDeltaTime = dt;
    this.lastElapsedTime = et;

    if (this.skyMaterial) this.skyMaterial.uniforms.uTime.value = et;
    if (this.terrainHandle) this.terrainHandle.uniforms.uTime.value = et;
    if (this.waterMaterial) this.waterMaterial.uniforms.uTime.value = et;
    if (this.coniferBoughHandle) this.coniferBoughHandle.uniforms.uTime.value = et;
    if (this.pineTrunkWindUniforms) this.pineTrunkWindUniforms.uTime.value = et;
    if (this.fernHandle) this.fernHandle.uniforms.uTime.value = et;
    if (this.shrubHandle) this.shrubHandle.uniforms.uTime.value = et;
    if (this.grassMaterial) this.grassMaterial.uniforms.uTime.value = et;
    if (this.wildflowerMaterial) this.wildflowerMaterial.uniforms.uTime.value = et;
    if (this.waterfallMaterial) this.waterfallMaterial.uniforms.uTime.value = et;
    if (this.waterfallSprayMaterial) this.waterfallSprayMaterial.uniforms.uTime.value = et;
    if (this.waterfallPlungeFoamMaterial) this.waterfallPlungeFoamMaterial.uniforms.uTime.value = et;
    if (this.waterfallMistMaterial) this.waterfallMistMaterial.uniforms.uTime.value = et;
    if (this.waterfallMistParticlesMaterial) this.waterfallMistParticlesMaterial.uniforms.uTime.value = et;
    if (this.sunbeamMaterial) this.sunbeamMaterial.uniforms.uTime.value = et;
    if (this.birdMaterial) this.birdMaterial.uniforms.uTime.value = et;
    if (this.mistMaterial) this.mistMaterial.uniforms.uTime.value = et;
    if (this.streamFogMaterial) this.streamFogMaterial.uniforms.uTime.value = et;
    if (this.firefliesMaterial) this.firefliesMaterial.uniforms.uTime.value = et;
    if (this.troutMaterial) this.troutMaterial.uniforms.uTime.value = et;
    if (this.troutRippleMaterial) this.troutRippleMaterial.uniforms.uTime.value = et;

    this.updateBirdPositions(et);
    this.updateStreamTrout(et);
    this.worldRuntime.update(this.boundCamera, et);
  }

  public setAudioEnergy(bass: number, mid: number, treble: number): void {
    if (!this.isInitialized) return;
    const b = Number.isFinite(bass) ? Math.max(0, Math.min(2, bass)) : 0;
    const m = Number.isFinite(mid) ? Math.max(0, Math.min(2, mid)) : 0;
    const t = Number.isFinite(treble) ? Math.max(0, Math.min(2, treble)) : 0;
    this.audioBass = b;
    this.audioMid = m;
    this.audioTreble = t;

    if (this.skyMaterial?.uniforms?.uBassEnergy) {
      this.skyMaterial.uniforms.uBassEnergy.value = b;
    }
    if (this.sunbeamMaterial?.uniforms?.uBassEnergy) {
      this.sunbeamMaterial.uniforms.uBassEnergy.value = b;
    }
    if (this.pineTrunkWindUniforms) {
      this.pineTrunkWindUniforms.uAudioBass.value = b;
    }
    if (this.coniferBoughHandle) {
      this.coniferBoughHandle.uniforms.uAudioBass.value = b;
      this.coniferBoughHandle.uniforms.uAudioTreble.value = t;
    }
    if (this.waterfallMaterial?.uniforms?.uBassEnergy) {
      this.waterfallMaterial.uniforms.uBassEnergy.value = b;
    }
    if (this.waterfallSprayMaterial?.uniforms?.uBassEnergy) {
      this.waterfallSprayMaterial.uniforms.uBassEnergy.value = b;
    }
    if (this.waterfallPlungeFoamMaterial?.uniforms?.uBassEnergy) {
      this.waterfallPlungeFoamMaterial.uniforms.uBassEnergy.value = b;
    }
    if (this.waterfallMistParticlesMaterial?.uniforms?.uBassEnergy) {
      this.waterfallMistParticlesMaterial.uniforms.uBassEnergy.value = b;
    }
    if (this.firefliesMaterial?.uniforms?.uBassEnergy) {
      this.firefliesMaterial.uniforms.uBassEnergy.value = b;
      this.firefliesMaterial.uniforms.uTrebleEnergy.value = t;
    }
    if (this.streamFogMaterial?.uniforms?.uIntensity) {
      this.streamFogMaterial.uniforms.uIntensity.value = this.mistBaseIntensity * (1.0 + m * 0.22);
    }
  }

  public setAtmosphereState(state: MistyAtmosphereState): void { return setAtmosphereStateImpl.call(this, state); }

  /** @internal */ applySunDirectionUniforms(sunDir: THREE.Vector3): void {
    this.skyMaterial?.uniforms.uSunDirection.value.copy(sunDir);
    this.waterMaterial?.uniforms.uSunDirection.value.copy(sunDir);
    this.terrainHandle?.uniforms.uSunDirection.value.copy(sunDir);
    this.coniferBoughHandle?.uniforms.uSunDirection.value.copy(sunDir);
    this.fernHandle?.uniforms.uSunDirection.value.copy(sunDir);
    this.shrubHandle?.uniforms.uSunDirection.value.copy(sunDir);
    this.grassMaterial?.uniforms.uSunDirection.value.copy(sunDir);
    this.wildflowerMaterial?.uniforms.uSunDirection.value.copy(sunDir);
    this.waterfallMaterial?.uniforms.uSunDirection.value.copy(sunDir);
    this.waterfallSprayMaterial?.uniforms.uSunDirection.value.copy(sunDir);
    this.streamFogMaterial?.uniforms.uSunDirection.value.copy(sunDir);
    this.birdMaterial?.uniforms.uSunDirection.value.copy(sunDir);
    this.troutMaterial?.uniforms.uSunDirection.value.copy(sunDir);
    for (const mat of this.alpineMaterials) {
      mat.uniforms.uSunDirection.value.copy(sunDir);
    }
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (this.pipeline) {
      this.pipeline.renderFrame(renderer, camera, this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer.render(this.scene, camera);
  }

  public updateConfig(newConfig: Partial<SpaceConfig>, isInitialHydration = false): void {
    if (!this.isInitialized || !newConfig || typeof newConfig !== 'object') return;
    if (isInitialHydration && this.hasUserMutation) return;
    if (!isInitialHydration) this.hasUserMutation = true;

    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      const isLegacySeedFog =
        isInitialHydration && newConfig.fog.color?.toLowerCase() === '#cce5df';
      if (newConfig.fog.color && !isLegacySeedFog) {
        this.scene.fog.color.set(newConfig.fog.color);
        if (this.currentConfig?.fog) this.currentConfig.fog.color = newConfig.fog.color;
        if (this.mistMaterial) this.mistMaterial.uniforms.uMistColor.value.set(newConfig.fog.color);
        if (this.streamFogMaterial) this.streamFogMaterial.uniforms.uMistColor.value.set(newConfig.fog.color);
        for (const mat of this.alpineMaterials) {
          mat.uniforms.uMistColor.value.set(newConfig.fog.color);
        }
      }
      if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density)) {
        const applied = isInitialHydration ? Math.min(newConfig.fog.density, 0.0021) : newConfig.fog.density;
        this.scene.fog.density = applied;
        if (this.currentConfig?.fog) this.currentConfig.fog.density = applied;
      }
    }

    if (newConfig.wind) {
      if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
        if (this.grassMaterial) this.grassMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.coniferBoughHandle) this.coniferBoughHandle.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.pineTrunkWindUniforms) this.pineTrunkWindUniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.fernHandle) this.fernHandle.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.shrubHandle) this.shrubHandle.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.terrainHandle) this.terrainHandle.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.wildflowerMaterial) this.wildflowerMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.currentConfig?.wind) this.currentConfig.wind.speed = newConfig.wind.speed;
      }
      if (typeof newConfig.wind.swayIntensity === 'number' && Number.isFinite(newConfig.wind.swayIntensity)) {
        if (this.grassMaterial) this.grassMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.coniferBoughHandle) this.coniferBoughHandle.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.pineTrunkWindUniforms) this.pineTrunkWindUniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.fernHandle) this.fernHandle.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.shrubHandle) this.shrubHandle.uniforms.uWindStrength.value = newConfig.wind.swayIntensity * 0.65;
        if (this.wildflowerMaterial) this.wildflowerMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.currentConfig?.wind) this.currentConfig.wind.swayIntensity = newConfig.wind.swayIntensity;
      }
    }

    if (newConfig.sky) {
      const isLegacySeedSky =
        isInitialHydration &&
        newConfig.sky.horizonColor?.toLowerCase() === '#e6f2ec' &&
        newConfig.sky.topColor?.toLowerCase() === '#3b82b6';
      if (this.skyMaterial && !isLegacySeedSky) {
        if (newConfig.sky.topColor) {
          this.skyMaterial.uniforms.uTopColor.value.set(newConfig.sky.topColor);
          if (this.waterMaterial) this.waterMaterial.uniforms.uSkyTopColor.value.set(newConfig.sky.topColor);
          if (this.currentConfig?.sky) this.currentConfig.sky.topColor = newConfig.sky.topColor;
        }
        if (newConfig.sky.bottomColor) {
          this.skyMaterial.uniforms.uBottomColor.value.set(newConfig.sky.bottomColor);
          if (this.currentConfig?.sky) this.currentConfig.sky.bottomColor = newConfig.sky.bottomColor;
        }
        if (newConfig.sky.horizonColor) {
          this.skyMaterial.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
          if (this.waterMaterial) this.waterMaterial.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
          for (const mat of this.alpineMaterials) {
            mat.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
          }
          if (this.currentConfig?.sky) this.currentConfig.sky.horizonColor = newConfig.sky.horizonColor;
        }
      }
      if (this.skyMaterial && typeof newConfig.sky.swirlSpeed === 'number' && Number.isFinite(newConfig.sky.swirlSpeed)) {
        this.skyMaterial.uniforms.uSwirlSpeed.value = newConfig.sky.swirlSpeed;
        if (this.currentConfig?.sky) this.currentConfig.sky.swirlSpeed = newConfig.sky.swirlSpeed;
      }
    }

    if (newConfig.lighting && !isInitialHydration) {
      if (newConfig.lighting.directional && this.directionalLight) {
        if (newConfig.lighting.directional.color) {
          this.directionalLight.color.set(newConfig.lighting.directional.color);
        }
        if (typeof newConfig.lighting.directional.intensity === 'number' && Number.isFinite(newConfig.lighting.directional.intensity)) {
          this.directionalLight.intensity = newConfig.lighting.directional.intensity;
        }
        if (Array.isArray(newConfig.lighting.directional.position) && newConfig.lighting.directional.position.length >= 3) {
          const [lx, ly, lz] = newConfig.lighting.directional.position;
          if (Number.isFinite(lx) && Number.isFinite(ly) && Number.isFinite(lz)) {
            this.directionalLight.position.set(lx, ly, lz);
            this.applySunDirectionUniforms(this.tmpSunDir.copy(this.directionalLight.position).normalize());
          }
        }
      }
    }

    if (newConfig.audio && this.currentConfig?.audio) {
      if (typeof newConfig.audio.defaultVolume === 'number' && Number.isFinite(newConfig.audio.defaultVolume)) {
        this.currentConfig.audio.defaultVolume = newConfig.audio.defaultVolume;
      }
    }

    if (this.currentConfig && this.onConfigUpdate) {
      this.onConfigUpdate(this.currentConfig);
    }

    if (
      !isInitialHydration &&
      this.currentConfig &&
      typeof window !== 'undefined' &&
      window.__currentUserRole === 'creator' &&
      typeof fetch === 'function'
    ) {
      fetch(`/api/spaces/${encodeURIComponent(this.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ config: this.currentConfig })
      }).catch(() => {});
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getMistyForestHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? -4;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 14;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 1.7;
    const lookAt = this.currentConfig?.camera?.lookAt ?? [-1.5, 5.5, -45];
    return {
      position: new THREE.Vector3(x, groundY + heightOffset, z),
      lookAt: new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2])
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = Math.max(this.currentConfig?.camera?.wanderRadius ?? 124, 124);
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
    const isl = getRiverIslandCenter();
    return [
      {
        name: 'Rustic Footbridge',
        position: new THREE.Vector3(getStreamCenterX(-6), this.getGroundHeight(getStreamCenterX(-6), -6) + 2.6, -6),
        dwellTime: 10.0
      },
      {
        name: 'Whispering Stream',
        position: new THREE.Vector3(isl.x + 5.2, this.getGroundHeight(isl.x + 5.2, isl.z + 4.0) + 2.4, isl.z + 4.0),
        dwellTime: 10.0
      },
      {
        name: 'Forest Shrine',
        position: new THREE.Vector3(-13.8, this.getGroundHeight(-13.8, -12.0) + 2.5, -12.0),
        dwellTime: 10.0
      },
      {
        name: 'Ranger Lookout',
        position: new THREE.Vector3(21.5, this.getGroundHeight(21.5, -14.5) + 3.2, -14.5),
        dwellTime: 10.0
      },
      {
        name: 'Waterfall Overlook',
        position: new THREE.Vector3(getStreamCenterX(-104) + 6, this.getGroundHeight(getStreamCenterX(-104) + 6, -104) + 4.5, -104),
        dwellTime: 11.0
      },
      {
        name: 'Misty Ridge Overlook',
        position: new THREE.Vector3(-4, this.getGroundHeight(-4, 24) + 2.8, 24),
        dwellTime: 10.0
      },
      {
        name: 'Downstream Stone Viewing Bridge',
        position: new THREE.Vector3(getStreamCenterX(54), this.getGroundHeight(getStreamCenterX(54), 54) + 2.8, 54),
        dwellTime: 10.0
      },
      {
        name: 'Outer Fern Glade',
        position: new THREE.Vector3(-44, this.getGroundHeight(-44, 52) + 2.4, 52),
        dwellTime: 9.0
      },
      {
        name: 'Mossy Ridge Lantern Trail',
        position: new THREE.Vector3(32, this.getGroundHeight(32, 42) + 2.5, 42),
        dwellTime: 9.0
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

    this.worldRuntime.dispose();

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

    ThreeResourceDisposer.disposeHierarchy(this.scene);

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
    this.boundCamera = null;

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (this.scene) {
      this.scene.environment = null;
    }

    this.skyMaterial = null;
    this.terrainHandle = null;
    this.waterMaterial = null;
    this.coniferBoughHandle = null;
    this.pineTrunkWindUniforms = null;
    this.fernHandle = null;
    this.shrubHandle = null;
    this.grassMaterial = null;
    this.wildflowerMaterial = null;
    this.alpineMaterials = [];
    this.waterfallMaterial = null;
    this.waterfallSprayMaterial = null;
    this.waterfallPlungeFoamMaterial = null;
    this.waterfallMistMaterial = null;
    this.waterfallMistParticlesMaterial = null;
    this.waterfallRainbowMaterial = null;
    this.sunbeamMaterial = null;
    this.birdMaterial = null;
    this.mistMaterial = null;
    this.streamFogMaterial = null;
    this.firefliesMaterial = null;
    this.troutMaterial = null;
    this.troutRippleMaterial = null;
    this.birdsMesh = null;
    this.birdOrbits = [];
    this.troutMesh = null;
    this.troutRippleMesh = null;
    this.troutRippleAgeAttr = null;
    this.troutJumpSpecs = [];
    this.lanternPointLights = [];
    this.ambientLight = null;
    this.hemiLight = null;
    this.directionalLight = null;
    this.godRayBaseIntensity = 1.0;
    this.mistBaseIntensity = 1.0;
    this.audioBass = 0.0;
    this.audioMid = 0.0;
    this.audioTreble = 0.0;
    this.lastDeltaTime = 0.016;
    this.lastElapsedTime = 0.0;

    this.isInitialized = false;
  }
}
