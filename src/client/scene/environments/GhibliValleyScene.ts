import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../ISpace';
import { SpaceConfig } from '../../../shared/types/space';
import { ThreeResourceDisposer } from '../ThreeResourceDisposer';
import { CinematicPipeline } from '../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../framework/WorldRuntime';
import { SpatialHashGrid2D } from '../framework/SpatialHashGrid';
import type { ExclusionCircle, QualityTier, WorldPerfMetrics } from '../framework/types';
import { createWildflowerMaterial } from '../shaders/grassSwayShader';
import { createVolumetricCloudDome, VolumetricCloudDomeHandle } from '../shaders/volumetricCloudShader';
import {
  createGustWindGrassMaterial,
  createLivingBoidsSystem,
  LivingBoidsHandle,
  createWeatherParticlesSystem,
  WeatherParticlesHandle,
  WeatherMode
} from '../shaders/livingNatureSystem';
import {
  PbrTextureSet,
  createCobblestonePbrTextures,
  createStoneMasonryPbrTextures,
  createTerracottaRoofPbrTextures,
  createOakBarkPbrTextures,
  createTimberBeamPbrTextures,
  createPlasterWallPbrTextures,
  createGraniteCliffPbrTextures,
  createBotanicalLeafAtlasTexture,
  applyWorldSpaceWeathering,
  disposePbrTextureSet
} from '../textures/pbrTextures';
import {
  GHIBLI_SEA_LEVEL,
  getCoastlineZ,
  getGhibliRoadCenterX,
  getGhibliRillCenterX,
  getGhibliValleyHeight,
  getGhibliValleyNormal,
  getGhibliOceanWaveState,
  createGhibliSkyMaterial,
  createGhibliOceanWaterMaterial,
  createGhibliHillsideBrookMaterial,
  createGhibliValleyTerrainMaterial,
  createGhibliDistantHillMaterial,
  createGhibliClothMaterial,
  createGhibliChimneySmokeMaterial,
  createGhibliHotSpringSteamMaterial,
  createGhibliTrainSteamMaterial,
  createGhibliLighthouseBeamMaterial
} from '../shaders/ghibliValleyShader';

export { getGhibliValleyHeight, getGhibliValleyNormal, getCoastlineZ, getGhibliRoadCenterX, getGhibliRillCenterX };

interface PbrSceneAssets {
  cobblestone: PbrTextureSet;
  stoneMasonry: PbrTextureSet;
  terracottaRoof: PbrTextureSet;
  tealRoof: PbrTextureSet;
  oakBark: PbrTextureSet;
  timberWood: PbrTextureSet;
  creamPlaster: PbrTextureSet;
  graniteCliff: PbrTextureSet;
  leafAtlas: THREE.Texture;
  wovenCanvas: { map: THREE.Texture; normalMap: THREE.Texture };
}

interface CottageSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  roofStyle: 'terracotta' | 'teal';
  roofType: 'gable' | 'hip';
  chimney: boolean;
  dormer?: boolean;
  balcony?: boolean;
  flowerBox?: boolean;
  stories?: 1 | 2;
}

interface ContactAoSpot {
  x: number;
  z: number;
  rx: number;
  rz: number;
  rotY: number;
  strength: number;
}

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

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function cragNoise2d(x: number, z: number, seed: number): number {
  const s1 = Math.sin(x * 1.37 + z * 0.91 + seed) * Math.cos(z * 1.19 - x * 0.73 + seed * 1.7);
  const s2 = Math.sin(x * 2.83 - z * 2.11 + seed * 2.3) * 0.5;
  const s3 = Math.cos(x * 5.41 + z * 4.77 - seed * 0.9) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

/**
 * Generates a fractured, angular granite boulder/sea-stack geometry with planar cleavage facets
 * and multi-frequency FBM crag displacement (never smooth spheres).
 */
function createSculptedGraniteBoulderGeometry(
  seed: number,
  rx: number,
  ry: number,
  rz: number,
  detail = 3
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, detail);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const planes: Array<{ nx: number; ny: number; nz: number; d: number }> = [
    { nx: Math.sin(seed * 1.7), ny: 0.65, nz: Math.cos(seed * 2.3), d: 0.74 },
    { nx: Math.cos(seed * 3.1), ny: 0.35, nz: Math.sin(seed * 4.1), d: 0.78 },
    { nx: -Math.sin(seed * 2.9), ny: -0.25, nz: Math.cos(seed * 1.3), d: 0.80 }
  ];

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i);
    let vz = pos.getZ(i);

    const n1 = cragNoise2d(vx * 2.2 + vy * 1.4, vz * 2.2 - vy * 1.1, seed);
    const n2 = cragNoise2d(vx * 5.1 - vz * 3.3, vy * 4.7 + vx * 2.1, seed + 13.7);
    const ridged = 1.0 - Math.abs(n1);
    let rad = 0.82 + ridged * 0.24 + n2 * 0.11;

    // Flatten slightly along bottom for grounded contact + shear planar rock cleavage faces
    if (vy < -0.35) {
      vy = -0.35 + (vy + 0.35) * 0.35;
    }
    for (const pl of planes) {
      const len = Math.hypot(pl.nx, pl.ny, pl.nz) || 1;
      const dot = (vx * pl.nx + vy * pl.ny + vz * pl.nz) / len;
      if (dot > pl.d) {
        const push = (dot - pl.d) * 0.62;
        vx -= (pl.nx / len) * push;
        vy -= (pl.ny / len) * push;
        vz -= (pl.nz / len) * push;
      }
    }

    vx *= rx * rad;
    vy *= ry * rad;
    vz *= rz * rad;
    pos.setXYZ(i, vx, vy, vz);

    if (uv) {
      // Tri-planar style cylindrical-top UV mapping to avoid pole pinching
      uv.setXY(i, (vx * 0.45 + vz * 0.35) / Math.max(0.4, rx), (vy * 0.65 + vz * 0.25) / Math.max(0.4, ry));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a delicate 3D forked woody twig spray for instancing inside tree crowns.
 */
function createWoodyTwigSprayGeometry(seed = 1.0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const mainTwig = createBranchTubeGeometry(
    [
      new THREE.Vector3(0, -0.35, 0),
      new THREE.Vector3(0.06, 0.05, 0.04),
      new THREE.Vector3(-0.04, 0.48, -0.03),
      new THREE.Vector3(0.05, 0.88, 0.04)
    ],
    0.042,
    0.011,
    5,
    5,
    { furrowAmp: 0.05, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 1.0, uvScaleV: 1.2, seed }
  );
  parts.push(prepareForMerge(mainTwig, undefined, true));
  mainTwig.dispose();

  const forkTips: Array<[number, number, number, number]> = [
    [0.02, -0.38, 0.56, 0.28],
    [0.14, 0.40, 0.62, -0.22],
    [0.24, -0.26, 0.78, -0.30],
    [0.32, 0.28, 0.84, 0.26]
  ];
  forkTips.forEach(([y0, x1, y1, z1], idx) => {
    const sub = createBranchTubeGeometry(
      [
        new THREE.Vector3(0, y0, 0),
        new THREE.Vector3(x1 * 0.55, (y0 + y1) * 0.52, z1 * 0.55),
        new THREE.Vector3(x1, y1, z1)
      ],
      0.022,
      0.007,
      4,
      3,
      { furrowAmp: 0.04, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 1.0, uvScaleV: 1.0, seed: seed + idx * 2.1 }
    );
    parts.push(prepareForMerge(sub, undefined, true));
    sub.dispose();
  });

  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

function scaleGeometryUvs(geo: THREE.BufferGeometry, uScale: number, vScale: number): THREE.BufferGeometry {
  const uv = geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

function applyVerticalAoColor(
  geo: THREE.BufferGeometry,
  minY: number,
  maxY: number,
  bottomShade = 0.56,
  topShade = 0.98
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const span = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (vy - minY) / span));
    const baseRise = bottomShade + (topShade - bottomShade) * (t * t * (3 - 2 * t));
    const streak = 0.5 + 0.5 * Math.sin(vx * 6.4 + vz * 5.8) * Math.cos(vx * 13.2 - vz * 11.7);
    const dampSplash = t < 0.22 ? ((0.22 - t) / 0.22) * (0.14 + 0.08 * streak) : 0.0;
    const eaveShadow = t > 0.72 ? ((t - 0.72) / 0.28) * (0.28 + 0.12 * streak) : 0.0;
    const s = Math.max(0.42, baseRise - eaveShadow - dampSplash);
    colors[i * 3] = s;
    colors[i * 3 + 1] = s * 0.98;
    colors[i * 3 + 2] = s * 0.94;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function prepareForMerge(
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

/**
 * Generates a gnarled, tapered organic branch/trunk geometry along a 3D CatmullRom spline
 * with optional root-buttress fluting, bark furrow relief, and baked moss + root contact AO vertex colors.
 */
function createBranchTubeGeometry(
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
  const mossHeightRatio = options.mossHeightRatio ?? 0.32;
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
  const mossTint = new THREE.Color('#8cb850');
  const tmpCol = new THREE.Color();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Smooth organic taper with slight root swell near t=0
    const rootFlare = buttressFluting > 0 ? Math.pow(Math.max(0, 1 - t * 2.6), 2.0) * 0.42 : 0;
    const baseR = (rStart * (1 - t) + rEnd * t) * (1 + rootFlare);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Twisted bark ridge displacement + buttress root flutes
      const twist = theta + t * 2.2 + seed;
      const furrow =
        Math.sin(twist * 6.0) * 0.55 +
        Math.cos(twist * 11.0 - t * 4.0) * 0.30 +
        Math.sin(theta * 3.0 + seed) * 0.15;
      const buttress =
        buttressFluting > 0
          ? Math.pow(Math.max(0, 1 - t * 2.1), 1.8) * (0.5 + 0.5 * Math.cos(theta * 6.0 + seed)) * buttressFluting
          : 0;

      const rad = Math.max(0.03, baseR * (1 + furrow * furrowAmp + buttress));
      vertex.copy(pt).addScaledVector(N, cosT * rad).addScaledVector(B, sinT * rad);
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(u * uvScaleU, t * (totalLen / uvScaleV));

      // Bake root contact AO + lower-trunk moss tinting into vertex color
      const aoT = rootAoRatio > 0 ? Math.min(1, t / rootAoRatio) : 1.0;
      const ao = 0.60 + 0.40 * (aoT * aoT * (3 - 2 * aoT));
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

function createGableRoofGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const slopeLen = Math.hypot(hw, h);
  const uRepZ = d / 2.2;
  const vRepSlope = slopeLen / 2.0;
  const uRepX = w / 2.2;
  const vRepGable = h / 2.0;

  const positions = new Float32Array([
    // Left slope
    -hw, 0, hd, 0, h, hd, 0, h, -hd,
    -hw, 0, hd, 0, h, -hd, -hw, 0, -hd,
    // Right slope
    hw, 0, -hd, 0, h, -hd, 0, h, hd,
    hw, 0, -hd, 0, h, hd, hw, 0, hd,
    // Front gable triangle
    -hw, 0, hd, hw, 0, hd, 0, h, hd,
    // Back gable triangle
    hw, 0, -hd, -hw, 0, -hd, 0, h, -hd
  ]);
  // U runs horizontally along eaves/ridge; V runs up the slope so barrel tiles drain downward
  const uvs = new Float32Array([
    0, 0, 0, vRepSlope, uRepZ, vRepSlope, 0, 0, uRepZ, vRepSlope, uRepZ, 0,
    0, 0, 0, vRepSlope, uRepZ, vRepSlope, 0, 0, uRepZ, vRepSlope, uRepZ, 0,
    0, 0, uRepX, 0, uRepX * 0.5, vRepGable,
    0, 0, uRepX, 0, uRepX * 0.5, vRepGable
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createHipRoofGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const ridgeHalf = Math.max(0.2, (w - d * 0.55) * 0.5);
  const slopeF = Math.hypot(hd, h) / 2.0;
  const slopeS = Math.hypot(hw - ridgeHalf, h) / 2.0;
  const uW = w / 2.2;
  const uR = (ridgeHalf * 2) / 2.2;
  const uMargin = (uW - uR) * 0.5;
  const uD = d / 2.2;

  const positions = new Float32Array([
    // Front slope
    -hw, 0, hd, hw, 0, hd, ridgeHalf, h, 0,
    -hw, 0, hd, ridgeHalf, h, 0, -ridgeHalf, h, 0,
    // Back slope
    hw, 0, -hd, -hw, 0, -hd, -ridgeHalf, h, 0,
    hw, 0, -hd, -ridgeHalf, h, 0, ridgeHalf, h, 0,
    // Left hip
    -hw, 0, -hd, -hw, 0, hd, -ridgeHalf, h, 0,
    // Right hip
    hw, 0, hd, hw, 0, -hd, ridgeHalf, h, 0
  ]);
  const uvs = new Float32Array([
    0, 0, uW, 0, uW - uMargin, slopeF, 0, 0, uW - uMargin, slopeF, uMargin, slopeF,
    0, 0, uW, 0, uW - uMargin, slopeF, 0, 0, uW - uMargin, slopeF, uMargin, slopeF,
    0, 0, uD, 0, uD * 0.5, slopeS,
    0, 0, uD, 0, uD * 0.5, slopeS
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * GhibliValleyScene implements ISpace for Space 6 "Thế giới Ghibli".
 * A sunlit Miyazaki-inspired coastal hillside town overlooking a sparkling turquoise bay:
 * - Analytical coastal hillside & winding cobblestone road (`getGhibliValleyHeight`)
 * - Towering 360° Ghibli cumulus clouds & clear cerulean sky dome
 * - Sparkling turquoise bay with animated coastal sea-foam & sun-glitter diamonds
 * - Charming Ghibli Windmill Bakery (animated spinning sails), town & countryside cottages,
 *   fluttering laundry clotheslines, stone seawall & coastal stone viaduct
 * - Animated *Spirited Away*-inspired crimson-and-cream Coastal Sea Train gliding over the bay
 * - Giant Ancient Spirit Camphor Tree, mossy stone lantern, 18,000 swaying grass blades,
 *   wildflowers, fluttering butterflies & 360° soaring white seagulls
 * - Integrated `CinematicPipeline` HDR bloom + post-processing with zero-leak lifecycle
 */
const _gvMistFogTint = new THREE.Color('#cfe0ed');
const _gvRainFogTint = new THREE.Color('#70849c');
const _gvRainCloudTint = new THREE.Color('#b0bfd1');
const _gvRainCloudShadow = new THREE.Color('#3f5169');
const _gvScratchSunDir = new THREE.Vector3();

export class GhibliValleyScene implements ISpace {
  readonly id = 'space-ghibli-valley';
  readonly name = 'Thế giới Ghibli';
  readonly slug = 'ghibli-valley';

  private scene: THREE.Scene;
  private currentConfig: SpaceConfig | null = null;
  private isInitialized = false;
  private hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  private pipeline: CinematicPipeline | null = null;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0.0;
  private sceneElapsedTime = 0.0;

  // Materials & animated handles
  private skyMaterial: THREE.ShaderMaterial | null = null;
  private volumetricCloudDome: VolumetricCloudDomeHandle | null = null;
  private oceanMaterial: THREE.ShaderMaterial | null = null;
  private brookMaterial: THREE.ShaderMaterial | null = null;
  private terrainMaterial: THREE.ShaderMaterial | null = null;
  private grassMaterial: THREE.ShaderMaterial | null = null;
  private cloverMaterial: THREE.ShaderMaterial | null = null;
  private flowerMaterial: THREE.ShaderMaterial | null = null;
  private clothMaterial: THREE.ShaderMaterial | null = null;
  private pierFoamMaterial: THREE.ShaderMaterial | null = null;
  private smokeMaterial: THREE.ShaderMaterial | null = null;
  private hotSpringSteamMaterial: THREE.ShaderMaterial | null = null;
  private hillMaterials: THREE.ShaderMaterial[] = [];
  private foliageWindUniforms: Array<{ uTime: { value: number }; uWindSpeed: { value: number } }> = [];

  private pbrSets: PbrTextureSet[] = [];
  private extraTextures: THREE.Texture[] = [];
  private extraMaterials: THREE.Material[] = [];

  private windmillSails: THREE.Group | null = null;
  private windmillAngularVel = 0.85;
  private lighthouseBeaconRig: THREE.Group | null = null;
  private lighthouseBeamMat: THREE.ShaderMaterial | null = null;
  private seaTrainCurve: THREE.CatmullRomCurve3 | null = null;
  private seaTrainCars: THREE.Group[] = [];
  private trainWindowGlowMat: THREE.MeshStandardMaterial | null = null;
  private cottageWindowGlowMat: THREE.MeshStandardMaterial | null = null;
  private trainSmokeMesh: THREE.InstancedMesh | null = null;
  private trainSmokeMaterial: THREE.ShaderMaterial | null = null;
  private trainSmokeLifeAttr: THREE.InstancedBufferAttribute | null = null;
  private trainSmokePuffs: Array<{
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    maxAge: number;
    scale: number;
  }> = [];
  private trainSmokeSpawnAccum = 0;
  private trainSmokeHead = 0;
  private readonly trainChimneyLocalPos = new THREE.Vector3(0, 3.85, 1.55);

  private seagullBoids: LivingBoidsHandle | null = null;
  private butterflyBoids: LivingBoidsHandle | null = null;
  private weatherParticles: WeatherParticlesHandle | null = null;
  private readonly seagullFocusCenter = new THREE.Vector3(0, 22, -38);
  private readonly butterflyFocusCenter = new THREE.Vector3(0, 3.8, 12);
  private readonly weatherFocusCenter = new THREE.Vector3(0, 4.5, 8);

  private coastalKites: Array<{
    group: THREE.Group;
    tailSegments: THREE.Mesh[];
    stringLine: THREE.Line;
    anchorX: number;
    anchorY: number;
    anchorZ: number;
    flyRadius: number;
    flyHeight: number;
    phase: number;
  }> = [];
  private paperPlanes: Array<{
    mesh: THREE.Mesh;
    centerX: number;
    centerY: number;
    centerZ: number;
    radiusX: number;
    radiusZ: number;
    speed: number;
    phase: number;
    bobAmp: number;
  }> = [];

  private sailboats: Array<{
    group: THREE.Group;
    wakeRing: THREE.Mesh | null;
    baseX: number;
    baseZ: number;
    baseRotY: number;
    phase: number;
    speed: number;
    radius: number;
  }> = [];

  private atmosphereState: { timeOfDay: number; weather: WeatherMode } = {
    timeOfDay: 16.5,
    weather: 'clear'
  };
  private audioBass = 0;
  private audioMid = 0;
  private audioTreble = 0;
  private readonly baseSunDir = new THREE.Vector3(56, 28, -20).normalize();
  private readonly currentSunDir = new THREE.Vector3(56, 28, -20).normalize();
  private readonly baseSunColor = new THREE.Color('#ffcf82');
  private readonly baseAmbientColor = new THREE.Color('#8eaad8');
  private readonly baseHemiSkyColor = new THREE.Color('#4a86d6');
  private readonly baseHemiGroundColor = new THREE.Color('#192613');
  private readonly baseFogColor = new THREE.Color('#cde0f2');
  private baseFogDensity = 0.00040;

  // Reusable scratch math for per-frame updates (zero GC allocations)
  private readonly tmpTrainPos = new THREE.Vector3();
  private readonly tmpTrainTan = new THREE.Vector3();
  private readonly tmpChimneyWorld = new THREE.Vector3();
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly tmpShadowFocus = new THREE.Vector3();
  private readonly tmpShadowFwd = new THREE.Vector3();

  private ambientLight: THREE.AmbientLight | null = null;
  private directionalLight: THREE.DirectionalLight | null = null;
  private frontBounceLight: THREE.DirectionalLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;

  private boundRenderer: THREE.WebGLRenderer | null = null;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private readonly worldRuntime = new WorldRuntime({
    consolidateSolids: true,
    enableShadowTracking: false
  });
  private prevShadowEnabled = false;
  private prevShadowAutoUpdate = true;
  private prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;

  // Footprints excluded from grass/wildflower placement & Contact AO spots
  private exclusionCircles: ExclusionCircle[] = [];
  private cottageExclusions: Array<{
    x: number;
    z: number;
    hw: number;
    hd: number;
    cosR: number;
    sinR: number;
    porchDepth: number;
  }> = [];
  private readonly exclusionGrid = new SpatialHashGrid2D<ExclusionCircle>(32);
  private exclusionGridIndexedCount = 0;
  private contactAoSpots: ContactAoSpot[] = [];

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
    this.sceneElapsedTime = 0.0;
    this.windmillAngularVel = 0.85;
    this.lighthouseBeaconRig = null;
    this.exclusionCircles = [];
    this.cottageExclusions = [];
    this.exclusionGrid.clear();
    this.exclusionGridIndexedCount = 0;
    this.contactAoSpots = [];
    this.seaTrainCars = [];
    this.trainSmokePuffs = [];
    this.trainSmokeSpawnAccum = 0;
    this.trainSmokeHead = 0;
    this.sailboats = [];
    this.coastalKites = [];
    this.paperPlanes = [];
    this.hillMaterials = [];
    this.foliageWindUniforms = [];
    this.pbrSets = [];
    this.extraTextures = [];
    this.extraMaterials = [];
    this.atmosphereState = { timeOfDay: 16.5, weather: 'clear' };
    this.audioBass = 0;
    this.audioMid = 0;
    this.audioTreble = 0;

    this.boundRenderer = renderer;
    if (renderer && (renderer as unknown as { shadowMap?: THREE.WebGLShadowMap }).shadowMap) {
      this.prevShadowEnabled = Boolean(renderer.shadowMap.enabled);
      this.prevShadowAutoUpdate = Boolean(renderer.shadowMap.autoUpdate);
      this.prevShadowType = renderer.shadowMap.type;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.autoUpdate = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.shadowMap.needsUpdate = true;
    }

    const legacyPos = config?.lighting?.directional?.position;
    const isLegacyNoonPos =
      !legacyPos ||
      (legacyPos[0] === 48 && legacyPos[1] === 66 && legacyPos[2] === 36) ||
      (legacyPos[0] === 14 && legacyPos[1] === 42 && legacyPos[2] === 62) ||
      (legacyPos[0] === 54 && legacyPos[1] === 38 && legacyPos[2] === 30) ||
      (legacyPos[0] === -76 && legacyPos[1] === 28 && legacyPos[2] === -36) ||
      (legacyPos[0] === 66 && legacyPos[1] === 24 && legacyPos[2] === -14);
    const isLegacySkyTop = !config?.sky?.topColor || config.sky.topColor === '#1256cc' || config.sky.topColor === '#1559c4' || config.sky.topColor === '#0b3c91' || config.sky.topColor === '#09388c';
    const isLegacyFog = !config?.fog?.density || Math.abs(config.fog.density - 0.0019) < 0.0002 || Math.abs(config.fog.density - 0.00052) < 0.00005;
    const cfgSpawn = config?.camera?.spawnPosition;
    const cfgLook = config?.camera?.lookAt;
    const isLegacySpawn =
      !cfgSpawn ||
      (cfgSpawn[0] === 1.5 && cfgSpawn[1] === 1.7 && cfgSpawn[2] === 15.0) ||
      (cfgSpawn[0] === 3.7 && cfgSpawn[1] === 1.7 && cfgSpawn[2] === 16.5);
    const isLegacyLook =
      !cfgLook ||
      (cfgLook[0] === -1.5 && cfgLook[1] === 4.4 && cfgLook[2] === -24.0) ||
      (cfgLook[0] === 3.4 && cfgLook[1] === 3.8 && cfgLook[2] === -22.0);

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: isLegacyFog ? '#cde0f2' : (config?.fog?.color ?? '#cde0f2'),
        density: isLegacyFog ? 0.00040 : (config?.fog?.density ?? 0.00040)
      },
      sky: {
        type: config?.sky?.type ?? 'ghibli_coastal',
        topColor: isLegacySkyTop ? '#083b96' : (config?.sky?.topColor ?? '#083b96'),
        bottomColor: isLegacySkyTop ? '#1e6fd6' : (config?.sky?.bottomColor ?? '#1e6fd6'),
        horizonColor: isLegacySkyTop ? '#f4cfa0' : (config?.sky?.horizonColor ?? '#f4cfa0'),
        swirlSpeed: config?.sky?.swirlSpeed ?? 0.0,
        starDensity: config?.sky?.starDensity ?? 0,
        cloudCoverage: isLegacySkyTop ? 0.38 : Math.min(Math.max(config?.sky?.cloudCoverage ?? 0.38, 0.32), 0.48),
        cloudSpeed: config?.sky?.cloudSpeed ?? 0.65
      },
      wind: {
        speed: Math.min(config?.wind?.speed ?? 0.65, 0.85),
        direction: config?.wind?.direction ?? [0.85, 0.0, 0.45],
        gustiness: Math.min(config?.wind?.gustiness ?? 0.16, 0.22),
        swayIntensity: Math.min(config?.wind?.swayIntensity ?? 0.18, 0.24)
      },
      lighting: {
        ambient: {
          color: isLegacyNoonPos ? '#8eaad8' : (config?.lighting?.ambient?.color ?? '#8eaad8'),
          intensity: isLegacyNoonPos ? 0.06 : (config?.lighting?.ambient?.intensity ?? 0.06)
        },
        directional: {
          color: isLegacyNoonPos ? '#ffcf82' : (config?.lighting?.directional?.color ?? '#ffcf82'),
          intensity: isLegacyNoonPos ? 3.95 : (config?.lighting?.directional?.intensity ?? 3.95),
          position: isLegacyNoonPos ? [56, 28, -20] : legacyPos!,
          castShadow: true
        },
        pointLights: config?.lighting?.pointLights ?? []
      },
      shaders: config?.shaders ?? {
        grassSway: { stiffness: 0.48, windInfluence: 0.88, noiseScale: 0.25 },
        flowerFlutter: { frequency: 2.6, amplitude: 0.35 }
      },
      audio: {
        trackId: config?.audio?.trackId ?? 'ghibli-valley-ambient',
        name: config?.audio?.name ?? 'Ghibli Hill',
        sourceUrl: config?.audio?.sourceUrl ?? '/music/ghibli-hill.mp3',
        defaultVolume: config?.audio?.defaultVolume ?? 0.65,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 2.1, wet: 0.25 }
      },
      camera: {
        spawnPosition: isLegacySpawn ? [4.5, 4.2, 26.5] : cfgSpawn!,
        lookAt: isLegacyLook ? [2.0, 3.2, -18.0] : cfgLook!,
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 4.2,
        wanderSpeed: config?.camera?.wanderSpeed ?? 1.2,
        wanderRadius: Math.max(config?.camera?.wanderRadius ?? 128, 128),
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [1.5, 7.6, 15.8],
          [5.0, 5.2, -8.0],
          [-2.0, 3.6, -24.5],
          [-52.0, 6.0, -21.0],
          [64.0, 4.8, -22.0],
          [-84.0, 5.2, -16.0],
          [8.0, 8.2, 58.0],
          [-42.0, 8.5, 62.0],
          [48.0, 7.8, 52.0]
        ],
        heightOffset: config?.camera?.heightOffset ?? 1.7
      }
    };

    // 1. Coastal Mist Fog
    this.scene.fog = new THREE.FogExp2(
      this.currentConfig.fog.color,
      this.currentConfig.fog.density
    );
    this.baseFogColor.copy(this.scene.fog.color);
    this.baseFogDensity = this.scene.fog.density;

    // 2. Crisp Golden Late-Afternoon Sunlight & Deep Cool Azure Bounce Lighting + High-Res Shadows
    this.ambientLight = new THREE.AmbientLight(
      this.currentConfig.lighting.ambient.color,
      this.currentConfig.lighting.ambient.intensity
    );
    this.baseAmbientColor.copy(this.ambientLight.color);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#4a86d6', '#192613', 0.26);
    this.baseHemiSkyColor.copy(this.hemiLight.color);
    this.baseHemiGroundColor.copy(this.hemiLight.groundColor);
    this.scene.add(this.hemiLight);

    const dirPos = this.currentConfig.lighting.directional.position;
    const sunDir = new THREE.Vector3(dirPos[0], dirPos[1], dirPos[2]).normalize();
    this.directionalLight = new THREE.DirectionalLight(
      this.currentConfig.lighting.directional.color,
      this.currentConfig.lighting.directional.intensity
    );
    this.directionalLight.target.position.set(0, 2, -2);
    this.directionalLight.position.copy(this.directionalLight.target.position).addScaledVector(sunDir, 135);
    this.scene.add(this.directionalLight.target);
    this.baseSunColor.copy(this.directionalLight.color);
    this.directionalLight.castShadow = true;
    this.directionalLight.shadow.mapSize.set(2048, 2048);
    this.directionalLight.shadow.camera.near = 12;
    this.directionalLight.shadow.camera.far = 310;
    this.directionalLight.shadow.camera.left = -64;
    this.directionalLight.shadow.camera.right = 64;
    this.directionalLight.shadow.camera.top = 64;
    this.directionalLight.shadow.camera.bottom = -64;
    this.directionalLight.shadow.bias = -0.00032;
    this.directionalLight.shadow.normalBias = 0.012;
    this.directionalLight.shadow.radius = 1.6;
    this.scene.add(this.directionalLight);

    // Subtle cool azure sky-bounce fill light preserving dramatic golden-hour sunlit/shadow contrast
    this.frontBounceLight = new THREE.DirectionalLight('#6d9ee0', 0.08);
    this.frontBounceLight.position.set(-45, 24, 40);
    this.frontBounceLight.castShadow = false;
    this.scene.add(this.frontBounceLight);

    this.baseSunDir.copy(sunDir);
    this.currentSunDir.copy(sunDir);
    const windArr = this.currentConfig.wind.direction;
    const windDir2D = new THREE.Vector2(windArr[0], windArr[2] ?? windArr[1]).normalize();

    // 3. 512x512 Procedural PBR Texture Sets + Physical Sky & Volumetric Cumulonimbus Dome + IBL + Craggy Bay Islands / Hills
    const pbr = this.createPbrAssets(renderer);
    this.buildPhysicalSkyAndIBL(renderer, sunDir);
    this.buildVolumetricClouds(sunDir);
    this.buildDistantHorizons(sunDir, pbr);

    // 4. Sparkling Turquoise Bay Water & Expanded 440x440 Coastal Hillside Terrain
    this.buildOceanWater(sunDir);
    this.buildTerrain(renderer, sunDir, windDir2D);

    // 5. Sculpted Weathered Cobblestone Walkway, Stone Edging Curbs & Mossy Shoreline Granite Boulders
    this.buildCobblestoneWalkway(pbr);
    this.buildCoastalShorelineBoulders(pbr);

    // 6. Stone Seawall, Coastal Viaduct, Timber Pier & Upper Archway, Western Headland Lighthouse, Stone Arch Footbridge, Telegraph Poles, Sea Train & Sailboats
    this.buildSeawallAndViaduct(pbr);
    this.buildCoastalPierAndUpperMilestone(pbr);
    this.buildHeadlandLighthouseAndOverlook(pbr);
    this.buildHillsideRillAndStoneBridge(pbr, sunDir);
    this.buildTelegraphPolesAndWires(pbr);
    this.buildCoastalSeaTrain(pbr);
    this.buildCoastalSailboats(pbr);

    // 7. Ghibli Windmill Bakery, Expanded Hillside Cottages, Terrace Cafe/Carts/Barrels, Laundry Clotheslines & Smoke
    const chimneyPositions = this.buildVillageAndBakery(pbr, windDir2D);
    this.buildChimneySmoke(chimneyPositions, windDir2D);

    // 8. Gnarled Mossy Ancient Spirit Camphor Tree, Hillside Broadleaf Trees, Multi-Branching Conifers & Botanical Flowering Shrubs
    this.buildSpiritCamphorTree(pbr, sunDir, windDir2D);
    this.buildHillsideTrees(pbr, sunDir, windDir2D);
    this.buildBotanicalConifers(pbr, sunDir);
    this.buildFloweringShrubs(pbr, sunDir);
    this.buildSpawnOverlookAndPergola(pbr, sunDir);

    // 9. Soft Contact AO Grounding Skirts under Buildings, Trees, Cafe Props, Cart, Lanterns & Walls
    this.buildContactAoSkirts();

    // 10. Living Gust-Wind Hillside Grass, Clovers, Wildflowers, Boids Seagulls & Butterflies, Kites & Paper Planes, Weather Particles
    this.buildGrassAndWildflowers(sunDir, windDir2D);
    this.buildButterflies();
    this.buildSeagulls(sunDir);
    this.buildKitesAndPaperPlanes(windDir2D);
    this.buildWeatherSystem();

    // 11. HDR CinematicPipeline: pure 'natural' AgX photorealistic default
    this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
      defaultStyle: 'natural',
      bloomStrength: 0.27,
      bloomRadius: 0.48,
      bloomThreshold: 0.86,
      kuwaharaEnabled: false
    });

    const protectedMats: THREE.Material[] = [];
    if (this.trainWindowGlowMat) protectedMats.push(this.trainWindowGlowMat);
    if (this.cottageWindowGlowMat) protectedMats.push(this.cottageWindowGlowMat);

    this.worldRuntime.attach({
      scene: this.scene,
      renderer,
      camera,
      directionalLight: this.directionalLight,
      pipeline: this.pipeline,
      fallbackFocusPos: this.getSpawnPoint().position,
      protectedMaterials: protectedMats.length > 0 ? protectedMats : undefined,
      extraMaterials: this.extraMaterials
    });

    this.isInitialized = true;
  }

  private initTex(renderer: THREE.WebGLRenderer | undefined, tex: THREE.Texture): void {
    if (renderer && typeof (renderer as any).initTexture === 'function') {
      try {
        (renderer as any).initTexture(tex);
      } catch {
        // Ignore in headless mock test renderers
      }
    }
  }

  private createPbrAssets(renderer?: THREE.WebGLRenderer): PbrSceneAssets {
    const cobblestone = createCobblestonePbrTextures({ size: 512, seed: 4621, renderer });
    const stoneMasonry = createStoneMasonryPbrTextures({ size: 512, seed: 4811, renderer, repeatX: 2, repeatY: 2 });
    const terracottaRoof = createTerracottaRoofPbrTextures({ size: 512, seed: 2411, variant: 'terracotta', renderer });
    const tealRoof = createTerracottaRoofPbrTextures({ size: 512, seed: 3517, variant: 'teal', renderer });
    const oakBark = createOakBarkPbrTextures({ size: 512, seed: 7109, repeatX: 5, repeatY: 7, renderer });
    oakBark.map.repeat.set(5, 7);
    oakBark.normalMap.repeat.set(5, 7);
    oakBark.roughnessMap.repeat.set(5, 7);
    oakBark.aoMap.repeat.set(5, 7);
    const timberWood = createTimberBeamPbrTextures({ size: 512, seed: 5733, renderer });
    const creamPlaster = createPlasterWallPbrTextures({ size: 512, seed: 1207, renderer, repeatX: 2, repeatY: 2 });
    const graniteCliff = createGraniteCliffPbrTextures({ size: 512, seed: 6203, repeatX: 2, repeatY: 2, renderer });
    const leafAtlas = createBotanicalLeafAtlasTexture(renderer, 512);
    const wovenCanvas = this.createWovenCanvasTextures(renderer);

    this.pbrSets.push(
      cobblestone,
      stoneMasonry,
      terracottaRoof,
      tealRoof,
      oakBark,
      timberWood,
      creamPlaster,
      graniteCliff
    );
    this.extraTextures.push(leafAtlas);

    return {
      cobblestone,
      stoneMasonry,
      terracottaRoof,
      tealRoof,
      oakBark,
      timberWood,
      creamPlaster,
      graniteCliff,
      leafAtlas,
      wovenCanvas
    };
  }

  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private physicalSky: Sky | null = null;

  private buildPhysicalSkyAndIBL(renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3): void {
    // Rich azure SkyDome with volumetric FBM shader clouds (0 3D sphere cloud geometry, fog-exempt)
    const skyGeo = new THREE.SphereGeometry(460, 64, 32);
    this.skyMaterial = createGhibliSkyMaterial({
      topColor: this.currentConfig?.sky?.topColor,
      bottomColor: this.currentConfig?.sky?.bottomColor,
      horizonColor: this.currentConfig?.sky?.horizonColor,
      sunDirection: sunDir
    });
    this.skyMaterial.fog = false;
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.name = 'SkyDome';
    skyMesh.renderOrder = -2;
    this.scene.add(skyMesh);
    this.physicalSky = null;

    // Bake physical Rayleigh sky into PMREM IBL environment map for PBR stone/metal/wood reflections
    if (renderer && typeof renderer.getContext === 'function') {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const skyScene = new THREE.Scene();
        const envSky = new Sky();
        envSky.scale.setScalar(10000);
        const envU = envSky.material.uniforms;
        envU['turbidity'].value = 2.2;
        envU['rayleigh'].value = 1.35;
        envU['mieCoefficient'].value = 0.004;
        envU['mieDirectionalG'].value = 0.82;
        envU['sunPosition'].value.copy(sunDir).normalize();
        skyScene.add(envSky);

        this.envRenderTarget = pmrem.fromScene(skyScene, 0.04);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.12;

        envSky.geometry.dispose();
        envSky.material.dispose();
        pmrem.dispose();
      } catch {
        // Fallback cleanly in headless/mock renderers
      }
    }
  }

  private buildVolumetricClouds(sunDir: THREE.Vector3): void {
    const coverage = Math.min(Math.max(this.currentConfig?.sky?.cloudCoverage ?? 0.36, 0.30), 0.44);
    const speed = this.currentConfig?.sky?.cloudSpeed ?? 0.65;
    this.volumetricCloudDome = createVolumetricCloudDome({
      radius: 340,
      baseY: 64,
      topY: 152,
      coverage,
      tint: '#ffefd2',
      sunDirection: sunDir,
      ghibliToon: true,
      speed
    });
    // Cool cerulean-azure underbellies contrasted with warm golden-hour Ghibli cream crowns
    (this.volumetricCloudDome.uniforms.uShadowColor.value as THREE.Color).set('#2e549e');
    const fogColor = this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog.color : undefined;
    if (fogColor) {
      (this.volumetricCloudDome.uniforms.uFogColor.value as THREE.Color).copy(fogColor);
    }
    this.volumetricCloudDome.mesh.name = 'GhibliVolumetricCloudDome';
    this.volumetricCloudDome.mesh.renderOrder = -1;
    this.volumetricCloudDome.update(0, sunDir, fogColor, coverage);
    this.scene.add(this.volumetricCloudDome.mesh);
  }

  private createWovenCanvasTextures(renderer?: THREE.WebGLRenderer): {
    map: THREE.Texture;
    normalMap: THREE.Texture;
  } {
    const size = 256;
    const colorData = new Uint8Array(size * size * 4);
    const normData = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // Linen/hemp warp & weft weave + stitched sail panel seams
        const warp = Math.sin(u * Math.PI * 128.0) * 0.5 + 0.5;
        const weft = Math.sin(v * Math.PI * 128.0) * 0.5 + 0.5;
        const weave = warp * 0.5 + weft * 0.5;
        const threadNoise = Math.sin(u * 47.0 + v * 13.0) * Math.cos(v * 53.0 - u * 19.0) * 0.5 + 0.5;
        const seamY = Math.abs((v * 4.0) % 1.0 - 0.5) < 0.018 ? 1.0 : 0.0;
        const seamX = Math.abs((u * 3.0) % 1.0 - 0.5) < 0.014 ? 0.7 : 0.0;
        const seam = Math.max(seamY, seamX);
        const stain = (Math.sin(u * 6.28 + 0.8) * Math.cos(v * 6.28 - 0.4) + 1.0) * 0.5;

        const shade = 0.80 + weave * 0.18 + (threadNoise - 0.5) * 0.08 - seam * 0.22 - stain * 0.08;
        const idx = (y * size + x) * 4;
        colorData[idx] = clampByte(228 * shade);
        colorData[idx + 1] = clampByte(216 * shade);
        colorData[idx + 2] = clampByte(188 * shade);
        colorData[idx + 3] = 255;

        const dx = (Math.cos(u * Math.PI * 128.0) * 0.42 + (seamX > 0 ? 0.34 : 0)) * 0.95;
        const dy = (Math.cos(v * Math.PI * 128.0) * 0.42 + (seamY > 0 ? 0.40 : 0)) * 0.95;
        const inv = 1.0 / Math.hypot(dx, dy, 1.0);
        normData[idx] = clampByte(((-dx * inv) * 0.5 + 0.5) * 255);
        normData[idx + 1] = clampByte(((-dy * inv) * 0.5 + 0.5) * 255);
        normData[idx + 2] = clampByte(((1.0 * inv) * 0.5 + 0.5) * 255);
        normData[idx + 3] = 255;
      }
    }

    const map = new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 3);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;

    const normalMap = new THREE.DataTexture(normData, size, size, THREE.RGBAFormat);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(2, 3);
    normalMap.magFilter = THREE.LinearFilter;
    normalMap.minFilter = THREE.LinearMipmapLinearFilter;
    normalMap.generateMipmaps = true;
    normalMap.needsUpdate = true;

    this.initTex(renderer, map);
    this.initTex(renderer, normalMap);
    this.extraTextures.push(map, normalMap);
    return { map, normalMap };
  }

  private buildDistantHorizons(sunDir: THREE.Vector3, pbr: PbrSceneAssets): void {
    // 1. Sculpted Multi-Ridge Fractured Sea-Cliff Islands & Granite Sea Stacks across the turquoise bay
    const islandMat = createGhibliDistantHillMaterial('#285e38', '#5a9642', '#cde8f8', sunDir, 1.3, true);
    this.hillMaterials.push(islandMat);
    const islandSpecs = [
      { x: -295, z: -205, rx: 85, h: 62, rz: 46, seed: 1.4 },
      { x: -165, z: -225, rx: 78, h: 58, rz: 40, seed: 0.5 },
      { x: -24, z: -260, rx: 74, h: 52, rz: 36, seed: 2.1 },
      { x: 158, z: -232, rx: 86, h: 64, rz: 42, seed: 3.7 },
      { x: 290, z: -210, rx: 82, h: 56, rz: 44, seed: 4.9 }
    ];

    islandSpecs.forEach((isl, idx) => {
      const geo = new THREE.CylinderGeometry(isl.rx * 0.12, isl.rx, isl.h, 128, 28, true);
      const pos = geo.attributes.position;
      const yRatios = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const ratio = Math.max(0, Math.min(1, (vy + isl.h * 0.5) / isl.h));
        yRatios[i] = ratio;

        const ang = Math.atan2(vz, vx);
        // Ridged-multifractal headland spurs + sharp sea-cliff buttresses + terraced rock ledges
        const spurRidge = Math.pow(1.0 - Math.abs(Math.sin(ang * 3.0 + isl.seed)), 1.45) * 0.34;
        const headlands =
          0.92 +
          spurRidge +
          0.18 * Math.cos(ang * 5.0 - isl.seed * 0.7) +
          (1.0 - Math.abs(Math.sin(ang * 11.0 + ratio * 1.4))) * 0.11;
        const cliffTerrace = Math.sin(ratio * Math.PI * 5.0 + ang * 2.0 + isl.seed) * 0.065 * (1.0 - ratio * 0.4);
        const cragNoise = cragNoise2d(vx * 0.12, vz * 0.12, isl.seed * 7.1 + ratio * 3.1);
        const ridgedCrag = 1.0 - Math.abs(cragNoise);

        const xNorm = vx * headlands * (1.0 + cliffTerrace) + cragNoise * 2.8 * (0.3 + ratio * 0.7);
        const zNorm = vz * (isl.rz / isl.rx) * headlands * (1.0 + cliffTerrace) + cragNoise * 1.6;

        // Sharp twin/triple coastal crag peaks
        const peakAxis = Math.cos(ang + isl.seed * 0.5);
        const twinRidge = Math.pow(Math.abs(peakAxis), 1.35) * 6.4 + Math.abs(Math.sin(ang * 3.0 + isl.seed * 1.9)) * 3.2;
        const cragLift = Math.pow(ridgedCrag, 1.3) * 4.1;
        const ySculpt = vy + (twinRidge + cragLift) * Math.pow(ratio, 0.74);

        pos.setXYZ(i, xNorm, ySculpt, zNorm);
      }
      geo.setAttribute('aYRatio', new THREE.BufferAttribute(yRatios, 1));
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, islandMat);
      mesh.name = `GhibliBayIsland_${idx + 1}`;
      mesh.position.set(isl.x, GHIBLI_SEA_LEVEL + isl.h * 0.42, isl.z);
      this.scene.add(mesh);
    });

    // Rocky Granite Sea Stacks flanking the distant bay islands
    const seaStackGeo = createSculptedGraniteBoulderGeometry(91.3, 4.2, 6.8, 3.6, 3);
    const seaStackMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.8, 1.8),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.graniteCliff.aoMap,
        aoMapIntensity: 0.90
      }),
      {
        macroScale: 0.14,
        mossHeight: GHIBLI_SEA_LEVEL + 2.4,
        mossColor: '#37592c',
        dampRoughness: 0.22,
        dirtTint: '#2c2f33'
      }
    );
    const seaStackSpecs: Array<[number, number, number, number, number]> = [
      [-212, -206, 1.85, 2.05, 0.4],
      [-192, -198, 1.25, 1.45, 1.8],
      [-92, -214, 1.60, 1.70, 2.7],
      [-76, -242, 1.45, 1.85, 0.9],
      [26, -238, 1.65, 1.80, 3.4],
      [68, -214, 1.85, 2.10, 1.1],
      [88, -206, 1.25, 1.40, 4.2],
      [204, -210, 1.75, 1.95, 2.2],
      [220, -218, 1.35, 1.55, 5.1]
    ];
    const seaStacks = new THREE.InstancedMesh(seaStackGeo, seaStackMat, seaStackSpecs.length);
    seaStacks.name = 'GhibliBaySeaStacks';
    const stackDummy = new THREE.Matrix4();
    const stackQuat = new THREE.Quaternion();
    seaStackSpecs.forEach(([sx, sz, sXZ, sY, yaw], i) => {
      stackQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      stackDummy.compose(
        new THREE.Vector3(sx, GHIBLI_SEA_LEVEL + 1.8 * sY, sz),
        stackQuat,
        new THREE.Vector3(sXZ, sY, sXZ * 0.85)
      );
      seaStacks.setMatrixAt(i, stackDummy);
    });
    seaStacks.instanceMatrix.needsUpdate = true;
    this.scene.add(seaStacks);

    // 2. Dramatic ridged Alpine mountain ridge ring sealing the inland horizon (tapered smoothly into sea at both flanks)
    const rearHillMat = createGhibliDistantHillMaterial('#24451f', '#547b33', '#d4e4f2', sunDir, 4.4, false);
    this.hillMaterials.push(rearHillMat);
    const arcHalfSpan = Math.PI * 0.64;
    const arcGeo = new THREE.CylinderGeometry(235, 315, 92, 240, 32, true, -arcHalfSpan, arcHalfSpan * 2.0);
    const pos = arcGeo.attributes.position;
    const yRatios = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ratio = Math.max(0, Math.min(1, (vy + 46) / 92));

      // Signed angle around +Z (0 = south ridge, ±0.64*PI = coastal flanks dropping into the bay)
      const theta = Math.atan2(vx, vz);
      const edgeDist = Math.max(0, 1.0 - Math.abs(theta) / arcHalfSpan);
      const tEdge = Math.min(1.0, edgeDist / 0.24);
      const endTaper = tEdge * tEdge * (3.0 - 2.0 * tEdge);

      yRatios[i] = ratio * endTaper;

      // Sharp ridged-multifractal Alpine peaks + V-shaped couloirs & craggy coastal spurs (breaks up smooth cone flanks)
      const peakA = Math.pow(1.0 - Math.abs(Math.sin(theta * 5.0 + 0.6)), 1.35) * 19.5;
      const peakB = Math.pow(1.0 - Math.abs(Math.cos(theta * 11.0 - 0.5)), 1.45) * 10.2;
      const ridgeC = Math.pow(1.0 - Math.abs(Math.sin(theta * 21.0 + 1.1)), 1.45) * 6.4;
      const flankCrag = Math.pow(1.0 - Math.abs(Math.cos(theta * 31.0 - ratio * 2.4)), 1.4) * 3.8;
      const crag = cragNoise2d(vx * 0.042, vz * 0.042, 9.2 + ratio * 2.5) * 5.2;
      const crest = peakA + peakB + ridgeC + flankCrag + crag;

      const spurInward =
        (Math.sin(theta * 15.0 + ratio * 2.4) * 7.8 +
         (1.0 - Math.abs(Math.sin(theta * 27.0))) * 4.6 +
         cragNoise2d(vx * 0.055, vz * 0.055, 3.7) * 4.2) *
        Math.sin(ratio * Math.PI) *
        (0.35 + 0.65 * endTaper);
      const radialLen = Math.hypot(vx, vz) || 1;
      pos.setX(i, vx + (vx / radialLen) * spurInward);
      pos.setZ(i, vz + (vz / radialLen) * spurInward);

      // Taper both coastal ends smoothly down to world y = -4.0 (below GHIBLI_SEA_LEVEL) -> zero 90° cliff cutoff
      const yLocal = -32.0 + (vy + 32.0) * endTaper + crest * Math.pow(ratio, 0.78) * Math.max(0.25, endTaper);
      pos.setY(i, yLocal);
    }
    arcGeo.setAttribute('aYRatio', new THREE.BufferAttribute(yRatios, 1));
    arcGeo.computeVertexNormals();
    const rearMesh = new THREE.Mesh(arcGeo, rearHillMat);
    rearMesh.name = 'DistantGhibliHills';
    rearMesh.position.set(0, 25.0, 0);
    this.scene.add(rearMesh);

    // 2b. Secondary Outer Inland Alpine Ridge Tier with rugged ridged-multifractal crags & gullies
    const outerHillMat = createGhibliDistantHillMaterial('#2c4f2a', '#5b7f44', '#d4e4f2', sunDir, 6.2, false);
    this.hillMaterials.push(outerHillMat);
    const outerHalfSpan = Math.PI * 0.66;
    const outerGeo = new THREE.CylinderGeometry(364, 430, 114, 220, 28, true, -outerHalfSpan, outerHalfSpan * 2.0);
    const oPos = outerGeo.attributes.position;
    const oYRatios = new Float32Array(oPos.count);
    for (let i = 0; i < oPos.count; i++) {
      const vx = oPos.getX(i);
      const vy = oPos.getY(i);
      const vz = oPos.getZ(i);
      const ratio = Math.max(0, Math.min(1, (vy + 57) / 114));
      const theta = Math.atan2(vx, vz);
      const edgeDist = Math.max(0, 1.0 - Math.abs(theta) / outerHalfSpan);
      const tEdge = Math.min(1.0, edgeDist / 0.22);
      const endTaper = tEdge * tEdge * (3.0 - 2.0 * tEdge);
      oYRatios[i] = ratio * endTaper;
      const peakA = Math.pow(1.0 - Math.abs(Math.sin(theta * 4.0 + 1.4)), 1.3) * 24.0;
      const peakB = Math.pow(1.0 - Math.abs(Math.cos(theta * 9.0 - 0.8)), 1.45) * 11.5;
      const ridgeC = Math.pow(1.0 - Math.abs(Math.sin(theta * 19.0 + 0.7)), 1.4) * 7.2;
      const flankCrag = Math.pow(1.0 - Math.abs(Math.cos(theta * 29.0 - ratio * 2.2)), 1.4) * 4.6;
      const crag = cragNoise2d(vx * 0.036, vz * 0.036, 13.7 + ratio * 2.1) * 6.4;
      const spurInward =
        (Math.sin(theta * 14.0 + ratio * 2.2) * 8.5 +
         (1.0 - Math.abs(Math.sin(theta * 25.0))) * 5.2 +
         cragNoise2d(vx * 0.048, vz * 0.048, 5.1) * 4.8) *
        Math.sin(ratio * Math.PI) *
        (0.30 + 0.70 * endTaper);
      const radialLen = Math.hypot(vx, vz) || 1;
      oPos.setX(i, vx + (vx / radialLen) * spurInward);
      oPos.setZ(i, vz + (vz / radialLen) * spurInward);
      const yLocal = -36.0 + (vy + 36.0) * endTaper + (peakA + peakB + ridgeC + flankCrag + crag) * Math.pow(ratio, 0.80) * Math.max(0.22, endTaper);
      oPos.setY(i, yLocal);
    }
    outerGeo.setAttribute('aYRatio', new THREE.BufferAttribute(oYRatios, 1));
    outerGeo.computeVertexNormals();
    const outerMesh = new THREE.Mesh(outerGeo, outerHillMat);
    outerMesh.name = 'DistantGhibliOuterPeaks';
    outerMesh.position.set(0, 32.0, 0);
    this.scene.add(outerMesh);

    // 3. Coastal Viaduct Sea-Cliff Tunnel Portals & Low-Profile Craggy Headland Ledges at x = ±248 (no giant striped boulder)
    const tunnelCliffGeos: THREE.BufferGeometry[] = [];
    const tunnelPortalGeos: THREE.BufferGeometry[] = [];
    const tMat4 = new THREE.Matrix4();
    const tQuat = new THREE.Quaternion();
    for (const side of [-1, 1]) {
      const tx = side * 248.0;
      const tz = getCoastlineZ(tx) - 7.2;
      const cragConfigs = [
        { dx: side * 6.5, dy: 2.0, dz: 1.5, rx: 6.2, ry: 4.8, rz: 6.4, seed: side > 0 ? 11.2 : 21.4 },
        { dx: side * 11.5, dy: 3.4, dz: 5.2, rx: 7.5, ry: 5.8, rz: 7.0, seed: side > 0 ? 14.8 : 25.1 },
        { dx: side * 5.0, dy: 1.4, dz: -4.8, rx: 5.4, ry: 3.8, rz: 5.2, seed: side > 0 ? 17.6 : 28.9 }
      ];
      for (const cc of cragConfigs) {
        const cGeo = scaleGeometryUvs(createSculptedGraniteBoulderGeometry(cc.seed, cc.rx, cc.ry, cc.rz, 2), 3.4, 3.4);
        tQuat.setFromEuler(new THREE.Euler(0, cc.seed * 0.4, 0));
        tMat4.compose(new THREE.Vector3(tx + cc.dx, GHIBLI_SEA_LEVEL + cc.dy, tz + cc.dz), tQuat, new THREE.Vector3(1, 1, 1));
        tunnelCliffGeos.push(prepareForMerge(cGeo, tMat4));
        cGeo.dispose();
      }
      // Stone tunnel portal facade framing the viaduct mouth
      const portalParts: Array<[number, number, number, number, number, number]> = [
        [2.2, 5.4, 1.3, tx, 2.7, tz - 2.3],
        [2.2, 5.4, 1.3, tx, 2.7, tz + 2.3],
        [2.4, 1.5, 6.2, tx, 5.5, tz]
      ];
      for (const [w, h, d, px, py, pz] of portalParts) {
        const g = scaleGeometryUvs(new THREE.BoxGeometry(w, h, d), 1.4, 1.4);
        g.translate(px, py, pz);
        tunnelPortalGeos.push(prepareForMerge(g));
        g.dispose();
      }
    }
    const mergedTunnelCliffs = mergeGeometries(tunnelCliffGeos, false);
    tunnelCliffGeos.forEach((g) => g.dispose());
    if (mergedTunnelCliffs) {
      const m = new THREE.Mesh(mergedTunnelCliffs, seaStackMat);
      m.name = 'ViaductTunnelHeadlands';
      this.scene.add(m);
    }
    const mergedPortals = mergeGeometries(tunnelPortalGeos, false);
    tunnelPortalGeos.forEach((g) => g.dispose());
    if (mergedPortals) {
      const portalMat = applyWorldSpaceWeathering(
        new THREE.MeshStandardMaterial({
          map: pbr.stoneMasonry.map,
          normalMap: pbr.stoneMasonry.normalMap,
          normalScale: new THREE.Vector2(1.4, 1.4),
          roughnessMap: pbr.stoneMasonry.roughnessMap,
          roughness: 1.0,
          aoMap: pbr.stoneMasonry.aoMap
        }),
        { macroScale: 0.22, mossHeight: GHIBLI_SEA_LEVEL + 2.0, mossColor: '#365826', dampRoughness: 0.26, dirtTint: '#3d362c' }
      );
      const m = new THREE.Mesh(mergedPortals, portalMat);
      m.name = 'ViaductTunnelPortals';
      this.scene.add(m);
    }
  }

  private buildOceanWater(sunDir: THREE.Vector3): void {
    const geo = new THREE.PlaneGeometry(1100, 760, 200, 140);
    geo.rotateX(-Math.PI / 2);
    this.oceanMaterial = createGhibliOceanWaterMaterial({
      sunDirection: sunDir,
      cloudCoverage: this.currentConfig?.sky?.cloudCoverage ?? 0.64
    });
    const mesh = new THREE.Mesh(geo, this.oceanMaterial);
    mesh.name = 'GhibliOceanWater';
    mesh.position.set(0, GHIBLI_SEA_LEVEL, -240);
    this.scene.add(mesh);
  }

  private buildTerrain(
    renderer: THREE.WebGLRenderer | undefined,
    sunDir: THREE.Vector3,
    windDir2D: THREE.Vector2
  ): void {
    const geo = new THREE.PlaneGeometry(760, 760, 260, 260);
    geo.rotateX(-Math.PI / 2);

    const posAttr = geo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const sunlitGreen = new THREE.Color('#6ca82e');
    const hollowGreen = new THREE.Color('#2c5819');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = getGhibliValleyHeight(x, z);
      posAttr.setY(i, y);

      const patch = Math.sin(x * 0.08 + 0.4) * Math.cos(z * 0.08 - 0.3) * 0.5 + 0.5;
      const elev = Math.max(0, Math.min(1, (y - 0.5) / 6.2));
      tmpCol.copy(hollowGreen).lerp(sunlitGreen, elev * 0.7 + patch * 0.3);
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    // Procedural 256x256 directional turf blade-stroke & clover micro-variation DataTexture
    const texSize = 256;
    const texData = new Uint8Array(texSize * texSize * 4);
    for (let y = 0; y < texSize; y++) {
      for (let x = 0; x < texSize; x++) {
        const idx = (y * texSize + x) * 4;
        const macro = Math.sin(x * 0.075 + y * 0.045) * Math.cos(y * 0.082 - x * 0.052);
        const bladeStroke = Math.sin(x * 0.62 + Math.sin(y * 0.14) * 2.2) * Math.cos(y * 0.24 - x * 0.11);
        const speckle = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1.0;
        const clover = Math.sin(x * 0.18 + 1.2) * Math.sin(y * 0.19 - 0.7);
        const grain = 0.86 + 0.10 * macro + 0.08 * bladeStroke + 0.06 * (speckle - 0.5);
        const warmShift = clover > 0.35 ? 1.08 : 0.96;
        texData[idx] = clampByte(214 * grain * warmShift);
        texData[idx + 1] = clampByte(226 * grain);
        texData[idx + 2] = clampByte(168 * grain * (clover > 0.35 ? 0.88 : 1.0));
        texData[idx + 3] = 255;
      }
    }
    const detailTex = new THREE.DataTexture(texData, texSize, texSize, THREE.RGBAFormat);
    detailTex.wrapS = THREE.RepeatWrapping;
    detailTex.wrapT = THREE.RepeatWrapping;
    detailTex.magFilter = THREE.LinearFilter;
    detailTex.minFilter = THREE.LinearFilter;
    detailTex.needsUpdate = true;
    this.initTex(renderer, detailTex);
    this.extraTextures.push(detailTex);

    this.terrainMaterial = createGhibliValleyTerrainMaterial(
      sunDir,
      windDir2D,
      this.currentConfig?.wind?.speed ?? 2.2,
      this.currentConfig?.wind?.gustiness ?? 0.55,
      detailTex
    );
    this.terrainMaterial.uniforms.uCloudCoverage.value =
      this.currentConfig?.sky?.cloudCoverage ?? 0.68;

    const mesh = new THREE.Mesh(geo, this.terrainMaterial);
    mesh.name = 'GhibliCoastalTerrain';
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  /**
   * Builds a sculpted, terrain-hugging 3D PBR cobblestone pathway, bakery terrace plaza,
   * and seaside stone promenade with soft gravel/loam shoulder blending so edges never cut sharply.
   */
  private buildCobblestoneWalkway(pbr: PbrSceneAssets): void {
    const cobbleMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.cobblestone.map,
        normalMap: pbr.cobblestone.normalMap,
        normalScale: new THREE.Vector2(2.15, 2.15),
        roughnessMap: pbr.cobblestone.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.cobblestone.aoMap,
        aoMapIntensity: 0.92,
        vertexColors: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      }),
      {
        macroScale: 0.24,
        mossHeight: 2.85,
        mossColor: '#3a5726',
        dampRoughness: 0.34,
        dirtTint: '#524230'
      }
    );

    const parts: THREE.BufferGeometry[] = [];
    const tileWorldSize = 1.55;

    // 1. Winding cobblestone road from upper hillside (+Z) down to seaside promenade (-Z)
    {
      const zStart = 96.0;
      const zEnd = -29.8;
      const lenSegs = 220;
      const crossSegs = 14;
      const positions: number[] = [];
      const uvs: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];

      let arcDist = 0;
      let prevCx = getGhibliRoadCenterX(zStart);
      let prevZ = zStart;

      for (let i = 0; i <= lenSegs; i++) {
        const t = i / lenSegs;
        const z = zStart + (zEnd - zStart) * t;
        const cx = getGhibliRoadCenterX(z);
        if (i > 0) {
          arcDist += Math.hypot(cx - prevCx, z - prevZ);
        }
        prevCx = cx;
        prevZ = z;

        const fgWiden = 1.88 + 0.44 * Math.max(0, Math.min(1, (z + 8) / 28));
        const edgeJitter =
          Math.sin(z * 0.85 + 0.4) * 0.14 +
          Math.cos(z * 1.95 - 0.7) * 0.08 +
          Math.sin(z * 3.7) * 0.04;

        for (let j = 0; j <= crossSegs; j++) {
          const sNorm = (j / crossSegs) * 2 - 1; // -1..+1
          const x = cx + sNorm * (fgWiden + edgeJitter * Math.abs(sNorm));
          const groundY = getGhibliValleyHeight(x, z);
          const absS = Math.abs(sNorm);

          // Gentle crown in center; outer shoulder feathers smoothly into the terrain verge
          const shoulderT = Math.max(0, (absS - 0.62) / 0.38);
          const smoothShoulder = shoulderT * shoulderT * (3 - 2 * shoulderT);
          const lift = (1 - smoothShoulder) * (0.026 + (1 - absS * absS) * 0.014) - smoothShoulder * 0.012;
          positions.push(x, groundY + lift, z);
          uvs.push((sNorm * fgWiden) / tileWorldSize, arcDist / tileWorldSize);

          // Blend outer shoulder vertex color into warm earthy loam/moss verge so there is zero cutout seam
          const rCol = 1.0 - smoothShoulder * 0.56;
          const gCol = 0.99 - smoothShoulder * 0.50;
          const bCol = 0.96 - smoothShoulder * 0.66;
          colors.push(rCol, gCol, bCol);
        }
      }

      const stride = crossSegs + 1;
      for (let i = 0; i < lenSegs; i++) {
        for (let j = 0; j < crossSegs; j++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          const c = (i + 1) * stride + (j + 1);
          const d = i * stride + (j + 1);
          indices.push(a, d, b, b, d, c);
        }
      }

      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      roadGeo.setIndex(indices);
      roadGeo.computeVertexNormals();
      parts.push(prepareForMerge(roadGeo, undefined, true));
      roadGeo.dispose();
    }

    // Helper for terrain-hugging rectangular cobblestone plaza/promenade aprons
    const buildGridApron = (
      xMin: number,
      xMax: number,
      zMin: number,
      zMax: number,
      segX: number,
      segZ: number,
      followCoast = false
    ) => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];

      for (let iz = 0; iz <= segZ; iz++) {
        const vz = iz / segZ;
        for (let ix = 0; ix <= segX; ix++) {
          const ux = ix / segX;
          const x = xMin + (xMax - xMin) * ux;
          const z = followCoast
            ? getCoastlineZ(x) + 1.05 + vz * (zMax - zMin)
            : zMin + (zMax - zMin) * vz;
          const edgeX = Math.min(ux, 1 - ux) * 2;
          const edgeZ = Math.min(vz, 1 - vz) * 2;
          const border = Math.min(edgeX, edgeZ);
          const lift = border < 0.16 ? -0.015 + (border / 0.16) * 0.042 : 0.027;
          const y = getGhibliValleyHeight(x, z) + lift;

          positions.push(x, y, z);
          uvs.push(x / tileWorldSize, z / tileWorldSize);
          const edgeT = border < 0.22 ? 1.0 - border / 0.22 : 0.0;
          colors.push(1.0 - edgeT * 0.48, 0.99 - edgeT * 0.44, 0.96 - edgeT * 0.56);
        }
      }

      const stride = segX + 1;
      for (let iz = 0; iz < segZ; iz++) {
        for (let ix = 0; ix < segX; ix++) {
          const a = iz * stride + ix;
          const b = a + 1;
          const c = (iz + 1) * stride + ix;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      parts.push(prepareForMerge(g, undefined, true));
      g.dispose();
    };

    // 2. Bakery Terrace Plaza, Curved Organic Spawn Overlook Patio & Expanded Seaside Stone Promenade
    buildGridApron(-4.5, 9.4, -18.5, -8.2, 22, 18, false);
    buildGridApron(-108.0, 104.0, 0, 3.4, 128, 6, true);

    // Curved fan-shaped cobblestone overlook patio at (1.55, 13.85) merging seamlessly into the main road
    {
      const ovCx = 1.55;
      const ovCz = 13.85;
      const ovRx = 2.65;
      const ovRz = 2.35;
      const radialSegs = 28;
      const ringSegs = 6;
      const ovPos: number[] = [];
      const ovUv: number[] = [];
      const ovCol: number[] = [];
      const ovIdx: number[] = [];

      const centerY = getGhibliValleyHeight(ovCx, ovCz) + 0.028;
      ovPos.push(ovCx, centerY, ovCz);
      ovUv.push(ovCx / tileWorldSize, ovCz / tileWorldSize);
      ovCol.push(1.0, 0.99, 0.96);

      for (let r = 1; r <= ringSegs; r++) {
        const rf = r / ringSegs;
        for (let a = 0; a <= radialSegs; a++) {
          const ang = (a / radialSegs) * Math.PI * 2;
          const wobble = 1.0 + Math.sin(ang * 3.0 + 0.6) * 0.03 + Math.cos(ang * 5.0 - 0.4) * 0.02;
          const x = ovCx + Math.cos(ang) * ovRx * rf * wobble;
          const z = ovCz + Math.sin(ang) * ovRz * rf * wobble;
          const lift = rf > 0.85 ? 0.028 - ((rf - 0.85) / 0.15) * 0.038 : 0.028;
          const y = getGhibliValleyHeight(x, z) + lift;
          ovPos.push(x, y, z);
          ovUv.push(x / tileWorldSize, z / tileWorldSize);
          const edgeT = rf > 0.78 ? (rf - 0.78) / 0.22 : 0.0;
          ovCol.push(1.0 - edgeT * 0.44, 0.99 - edgeT * 0.40, 0.96 - edgeT * 0.50);
        }
      }

      const stride = radialSegs + 1;
      for (let a = 0; a < radialSegs; a++) {
        ovIdx.push(0, 1 + a + 1, 1 + a);
      }
      for (let r = 1; r < ringSegs; r++) {
        const row0 = 1 + (r - 1) * stride;
        const row1 = 1 + r * stride;
        for (let a = 0; a < radialSegs; a++) {
          ovIdx.push(row0 + a, row0 + a + 1, row1 + a + 1);
          ovIdx.push(row0 + a, row1 + a + 1, row1 + a);
        }
      }

      const ovGeo = new THREE.BufferGeometry();
      ovGeo.setAttribute('position', new THREE.Float32BufferAttribute(ovPos, 3));
      ovGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ovUv, 2));
      ovGeo.setAttribute('color', new THREE.Float32BufferAttribute(ovCol, 3));
      ovGeo.setIndex(ovIdx);
      ovGeo.computeVertexNormals();
      parts.push(prepareForMerge(ovGeo, undefined, true));
      ovGeo.dispose();
    }

    // Deepen cobblestone normal relief for crisp golden-hour raking highlights
    cobbleMat.normalScale.set(2.85, 2.85);

    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    if (merged) {
      const roadMesh = new THREE.Mesh(merged, cobbleMat);
      roadMesh.name = 'CobblestonePbrWalkway';
      roadMesh.receiveShadow = true;
      this.scene.add(roadMesh);
    }

    // 3. Sculpted 3D Stone Edging Curb Boulders along the winding cobblestone road shoulder
    const curbGeo = createSculptedGraniteBoulderGeometry(42.7, 0.28, 0.16, 0.22, 2);
    const curbMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.graniteCliff.aoMap,
        aoMapIntensity: 0.85
      }),
      {
        macroScale: 0.28,
        mossHeight: 2.55,
        mossColor: '#44682c',
        dampRoughness: 0.40,
        dirtTint: '#4f4333'
      }
    );
    const randCurb = mulberry32(5519);
    const curbTransforms: THREE.Matrix4[] = [];
    const curbColors: THREE.Color[] = [];
    const curbDummy = new THREE.Matrix4();
    const curbQuat = new THREE.Quaternion();
    const curbEuler = new THREE.Euler();
    const curbPos = new THREE.Vector3();
    const curbScale = new THREE.Vector3();

    for (let z = -27.2; z <= 94.0; z += 0.65) {
      const cx = getGhibliRoadCenterX(z);
      const fgWiden = 1.88 + 0.44 * Math.max(0, Math.min(1, (z + 8) / 28));
      for (const side of [-1, 1]) {
        // Leave clean apron opening where the road meets the Bakery terrace plaza or footbridge spur
        if (side === 1 && ((z >= -18.8 && z <= -8.0) || (z >= -3.2 && z <= 0.4))) continue;
        const jitterX = (randCurb() - 0.5) * 0.22;
        const jitterZ = (randCurb() - 0.5) * 0.22;
        const sx = cx + side * (fgWiden - 0.08) + jitterX;
        const sz = z + jitterZ;
        const sy = getGhibliValleyHeight(sx, sz) - 0.025;

        curbPos.set(sx, sy, sz);
        curbEuler.set((randCurb() - 0.5) * 0.22, randCurb() * Math.PI * 2, (randCurb() - 0.5) * 0.22);
        curbQuat.setFromEuler(curbEuler);
        curbScale.set(0.72 + randCurb() * 0.58, 0.68 + randCurb() * 0.44, 0.78 + randCurb() * 0.58);
        curbDummy.compose(curbPos, curbQuat, curbScale);
        curbTransforms.push(curbDummy.clone());

        const tone = 0.84 + randCurb() * 0.22;
        curbColors.push(new THREE.Color(tone, tone * 0.99, tone * 0.94));
      }
    }

    // Curved natural stone curb boulders around the organic Spawn Overlook patio boundary (west/north/south grass margin)
    for (let a = 0; a < 22; a++) {
      const ang = (a / 22) * Math.PI * 2;
      const sx = 1.55 + Math.cos(ang) * 2.58;
      const sz = 13.85 + Math.sin(ang) * 2.28;
      const roadX = getGhibliRoadCenterX(sz);
      const roadHalfW = 1.88 + 0.44 * Math.max(0, Math.min(1, (sz + 8) / 28));
      // Skip curb stones where the curved patio merges directly onto the main cobblestone road
      if (Math.abs(sx - roadX) < roadHalfW - 0.12) continue;
      const sy = getGhibliValleyHeight(sx, sz) - 0.015;
      curbPos.set(sx, sy, sz);
      curbEuler.set((randCurb() - 0.5) * 0.18, ang + Math.PI * 0.5 + (randCurb() - 0.5) * 0.2, (randCurb() - 0.5) * 0.18);
      curbQuat.setFromEuler(curbEuler);
      curbScale.set(0.85 + randCurb() * 0.42, 0.72 + randCurb() * 0.36, 0.92 + randCurb() * 0.42);
      curbDummy.compose(curbPos, curbQuat, curbScale);
      curbTransforms.push(curbDummy.clone());
      const tone = 0.85 + randCurb() * 0.20;
      curbColors.push(new THREE.Color(tone, tone * 0.99, tone * 0.94));
    }

    if (curbTransforms.length > 0) {
      const curbMesh = new THREE.InstancedMesh(curbGeo, curbMat, curbTransforms.length);
      curbMesh.name = 'CobbleRoadCurbStones';
      curbMesh.castShadow = true;
      curbMesh.receiveShadow = true;
      curbTransforms.forEach((m, i) => {
        curbMesh.setMatrixAt(i, m);
        curbMesh.setColorAt(i, curbColors[i]);
      });
      curbMesh.instanceMatrix.needsUpdate = true;
      if (curbMesh.instanceColor) curbMesh.instanceColor.needsUpdate = true;
      this.scene.add(curbMesh);
    }

    // 4. Fine Road-Verge Pebble Scatter & Fallen Oak Leaves along Cobblestone Curbs
    const pebbleGeo = createSculptedGraniteBoulderGeometry(71.3, 0.075, 0.032, 0.065, 1);
    const pebbleCount = 460;
    const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, curbMat, pebbleCount);
    pebbleMesh.name = 'CobbleVergePebbleScatter';
    pebbleMesh.receiveShadow = true;

    let pIdx = 0;
    for (let i = 0; i < pebbleCount; i++) {
      const pz = -26.5 + (i / pebbleCount) * 118.0 + (randCurb() - 0.5) * 0.4;
      const side = i % 2 === 0 ? 1 : -1;
      if (side === 1 && ((pz >= -18.8 && pz <= -8.0) || (pz >= -3.2 && pz <= 0.4))) continue;
      const cx = getGhibliRoadCenterX(pz);
      const fgWiden = 1.88 + 0.44 * Math.max(0, Math.min(1, (pz + 8) / 28));
      const px = cx + side * (fgWiden - 0.14 + (randCurb() - 0.3) * 0.52);
      const py = getGhibliValleyHeight(px, pz) + 0.008;

      curbPos.set(px, py, pz);
      curbEuler.set((randCurb() - 0.5) * 0.3, randCurb() * Math.PI * 2, (randCurb() - 0.5) * 0.3);
      curbQuat.setFromEuler(curbEuler);
      const ps = 0.55 + randCurb() * 0.95;
      curbScale.set(ps, ps * (0.65 + randCurb() * 0.5), ps * (0.8 + randCurb() * 0.4));
      curbDummy.compose(curbPos, curbQuat, curbScale);
      pebbleMesh.setMatrixAt(pIdx, curbDummy);

      const tone = 0.72 + randCurb() * 0.32;
      pebbleMesh.setColorAt(pIdx, new THREE.Color(tone * 1.02, tone * 0.99, tone * 0.92));
      pIdx++;
    }
    pebbleMesh.count = pIdx;
    pebbleMesh.instanceMatrix.needsUpdate = true;
    if (pebbleMesh.instanceColor) pebbleMesh.instanceColor.needsUpdate = true;
    this.scene.add(pebbleMesh);

    const leafGeo = new THREE.PlaneGeometry(0.11, 0.068, 2, 1);
    leafGeo.rotateX(-Math.PI * 0.5);
    const lPos = leafGeo.attributes.position;
    for (let vi = 0; vi < lPos.count; vi++) {
      const lx = lPos.getX(vi);
      lPos.setY(vi, Math.abs(lx) * 0.22);
    }
    leafGeo.computeVertexNormals();
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.72,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
    const leafCount = 540;
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    leafMesh.name = 'CobbleVergeFallenOakLeaves';
    leafMesh.receiveShadow = true;

    const leafPalette = ['#8f5524', '#a86a2b', '#75461e', '#b57b32', '#644a24'];
    let lIdx = 0;
    for (let i = 0; i < leafCount; i++) {
      let lx = 0;
      let lz = 0;
      if (i < 420) {
        lz = -25.0 + (i / 420) * 115.0 + (randCurb() - 0.5) * 0.45;
        const side = i % 2 === 0 ? 1 : -1;
        const cx = getGhibliRoadCenterX(lz);
        const fgWiden = 1.88 + 0.44 * Math.max(0, Math.min(1, (lz + 8) / 28));
        lx = cx + side * (fgWiden - 0.22 + randCurb() * 0.75);
      } else {
        // Scattered fallen oak leaves beneath the Spirit Camphor Tree (-16.5, -10.5)
        const ang = randCurb() * Math.PI * 2;
        const rad = 1.6 + randCurb() * 5.2;
        lx = -16.5 + Math.cos(ang) * rad;
        lz = -10.5 + Math.sin(ang) * rad;
      }
      const ly = getGhibliValleyHeight(lx, lz) + 0.022;
      curbPos.set(lx, ly, lz);
      curbEuler.set((randCurb() - 0.5) * 0.25, randCurb() * Math.PI * 2, (randCurb() - 0.5) * 0.25);
      curbQuat.setFromEuler(curbEuler);
      const ls = 0.75 + randCurb() * 0.75;
      curbScale.set(ls, 1.0, ls * (0.8 + randCurb() * 0.4));
      curbDummy.compose(curbPos, curbQuat, curbScale);
      leafMesh.setMatrixAt(lIdx, curbDummy);
      leafMesh.setColorAt(lIdx, new THREE.Color(leafPalette[i % leafPalette.length]));
      lIdx++;
    }
    leafMesh.count = lIdx;
    leafMesh.instanceMatrix.needsUpdate = true;
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
    this.scene.add(leafMesh);
  }

  /**
   * Places sculpted mossy coastal granite boulders along the rocky drop-off
   * below the seawall, around the coastal viaduct piers, and framing the Western Headland Cape.
   */
  private buildCoastalShorelineBoulders(pbr: PbrSceneAssets): void {
    const boulderMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.75, 1.75),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.graniteCliff.aoMap,
        aoMapIntensity: 0.90
      }),
      {
        macroScale: 0.28,
        mossHeight: GHIBLI_SEA_LEVEL + 1.25,
        mossColor: '#3a5e28',
        dampRoughness: 0.22,
        dirtTint: '#363228'
      }
    );

    const boulderGeos = [
      createSculptedGraniteBoulderGeometry(14.3, 1.35, 0.92, 1.15, 3),
      createSculptedGraniteBoulderGeometry(31.7, 1.65, 0.72, 1.35, 3),
      createSculptedGraniteBoulderGeometry(57.9, 1.05, 1.25, 0.95, 3)
    ];

    const rand = mulberry32(6841);
    const placementsByVariant: Array<Array<{ mat: THREE.Matrix4; col: THREE.Color }>> = [[], [], []];
    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();

    // Dense rocky granite shelf below the seawall, around viaduct piers & western/eastern coastal headlands
    for (let i = 0; i < 260; i++) {
      const x = -142 + (i / 259) * 284 + (rand() - 0.5) * 1.4;
      const coastZ = getCoastlineZ(x);
      const band = rand();
      const isHeadland = (x < -46 || x > 34) && band > 0.45;
      const zOff = isHeadland ? 1.5 - rand() * 5.2 : band < 0.68 ? -0.5 - rand() * 3.1 : -5.4 - rand() * 3.2;
      const z = coastZ + zOff;
      const terrainY = getGhibliValleyHeight(x, z);
      const y = isHeadland
        ? terrainY - 0.15 + rand() * 0.45
        : Math.max(GHIBLI_SEA_LEVEL - 0.45, terrainY - 0.12) + (band < 0.68 ? rand() * 0.42 : -0.05);

      pos.set(x, y, z);
      euler.set((rand() - 0.5) * 0.45, rand() * Math.PI * 2, (rand() - 0.5) * 0.45);
      quat.setFromEuler(euler);
      const s = isHeadland ? 1.15 + rand() * 1.55 : 0.72 + rand() * 1.20;
      scale.set(s * (0.85 + rand() * 0.35), s * (0.76 + rand() * 0.48), s * (0.85 + rand() * 0.35));
      dummy.compose(pos, quat, scale);

      const tone = 0.82 + rand() * 0.26;
      placementsByVariant[i % boulderGeos.length].push({
        mat: dummy.clone(),
        col: new THREE.Color(tone, tone * 0.99, tone * 0.96)
      });
    }

    boulderGeos.forEach((geo, vIdx) => {
      const list = placementsByVariant[vIdx];
      if (list.length === 0) {
        geo.dispose();
        return;
      }
      const mesh = new THREE.InstancedMesh(geo, boulderMat, list.length);
      mesh.name = `CoastalGraniteBoulders_${vIdx + 1}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      list.forEach((item, i) => {
        mesh.setMatrixAt(i, item.mat);
        mesh.setColorAt(i, item.col);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.scene.add(mesh);
    });
  }

  private buildSeawallAndViaduct(pbr: PbrSceneAssets): void {
    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.88
      }),
      {
        macroScale: 0.20,
        mossHeight: GHIBLI_SEA_LEVEL + 1.35,
        mossColor: '#365826',
        dampRoughness: 0.24,
        dirtTint: '#3d362c'
      }
    );
    const timberMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap
      }),
      {
        macroScale: 0.30,
        mossHeight: GHIBLI_SEA_LEVEL + 0.5,
        mossColor: '#3d5828',
        dampRoughness: 0.44,
        dirtTint: '#3b2b1d'
      }
    );
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe499') });
    const railIronMat = new THREE.MeshStandardMaterial({ color: '#3b4856', roughness: 0.48, metalness: 0.38 });

    const stoneParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];
    const ironParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    const addBox = (
      list: THREE.BufferGeometry[],
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      rotY = 0,
      rotZ = 0
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (list === stoneParts) {
        scaleGeometryUvs(g, Math.max(0.25, Math.max(w, d) * 0.36), Math.max(0.15, h * 0.36));
      }
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, rotZ, 'YXZ'));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
      list.push(prepareForMerge(g, m));
      g.dispose();
    };

    // 1. Stone Seawall + Coping + Smooth Slope-Aligned Seaside Railing hugging getCoastlineZ(x)
    const wallSegs = 72;
    const xStart = -112;
    const xEnd = 112;
    const stepX = (xEnd - xStart) / wallSegs;
    for (let i = 0; i < wallSegs; i++) {
      const x1 = xStart + i * stepX;
      const x2 = x1 + stepX;
      const xm = (x1 + x2) * 0.5;
      const z1 = getCoastlineZ(x1) + 0.8;
      const z2 = getCoastlineZ(x2) + 0.8;
      const zm = (z1 + z2) * 0.5;
      const horizLen = Math.hypot(x2 - x1, z2 - z1);
      const yaw = -Math.atan2(z2 - z1, x2 - x1);
      const topY1 = getGhibliValleyHeight(x1, z1 + 1.0) + 0.52;
      const topY2 = getGhibliValleyHeight(x2, z2 + 1.0) + 0.52;
      const topY = (topY1 + topY2) * 0.5;
      const slopeLen = Math.hypot(horizLen, topY2 - topY1) + 0.14;
      const slopePitch = Math.atan2(topY2 - topY1, horizLen);
      const baseBottom = GHIBLI_SEA_LEVEL - 1.6;
      const wallH = Math.max(0.6, topY - baseBottom);

      addBox(stoneParts, horizLen + 0.16, wallH, 1.1, xm, baseBottom + wallH * 0.5, zm, yaw);
      addBox(stoneParts, slopeLen, 0.24, 1.34, xm, topY + 0.12, zm, yaw, slopePitch);

      if (Math.abs(xm) <= 92) {
        addBox(ironParts, 0.11, 0.92, 0.11, xm, topY + 0.68, zm, yaw);
        addBox(woodParts, slopeLen, 0.09, 0.14, xm, topY + 1.12, zm, yaw, slopePitch);
        addBox(ironParts, slopeLen, 0.05, 0.05, xm, topY + 0.72, zm, yaw, slopePitch);
      }

      if (i % 6 === 3 && Math.abs(xm) <= 88) {
        addBox(stoneParts, 0.52, 1.1, 0.52, xm, topY + 0.65, zm + 0.15, yaw);
        addBox(glowParts, 0.28, 0.34, 0.28, xm, topY + 1.35, zm + 0.15, yaw);
        addBox(ironParts, 0.38, 0.10, 0.38, xm, topY + 1.56, zm + 0.15, yaw);
      }
    }

    // Cozy seaside wooden benches along the extended seawall promenade
    for (const bx of [-42.0, -7.5, 8.5, 42.0]) {
      const bz = getCoastlineZ(bx) + 2.3;
      const by = getGhibliValleyHeight(bx, bz);
      addBox(woodParts, 1.9, 0.10, 0.52, bx, by + 0.45, bz, 0.05);
      addBox(woodParts, 1.9, 0.42, 0.08, bx, by + 0.72, bz + 0.22, 0.05);
      addBox(ironParts, 0.08, 0.45, 0.46, bx - 0.78, by + 0.22, bz, 0.05);
      addBox(ironParts, 0.08, 0.45, 0.46, bx + 0.78, by + 0.22, bz, 0.05);
      this.contactAoSpots.push({ x: bx, z: bz, rx: 1.25, rz: 0.55, rotY: 0.05, strength: 0.42 });
    }

    // 2. Arched Coastal Stone Viaduct out over the sparkling bay (2x run length, z = getCoastlineZ(x) - 7.2)
    const viaductY = 0.55;
    const vSegs = 112;
    const vxStart = -248;
    const vxEnd = 248;
    const vStep = (vxEnd - vxStart) / vSegs;

    for (let i = 0; i < vSegs; i++) {
      const x1 = vxStart + i * vStep;
      const x2 = x1 + vStep;
      const xm = (x1 + x2) * 0.5;
      const z1 = getCoastlineZ(x1) - 7.2;
      const z2 = getCoastlineZ(x2) - 7.2;
      const zm = (z1 + z2) * 0.5;
      const len = Math.hypot(x2 - x1, z2 - z1) + 0.15;
      const yaw = -Math.atan2(z2 - z1, x2 - x1);

      addBox(stoneParts, len, 0.65, 3.2, xm, viaductY - 0.32, zm, yaw);
      addBox(stoneParts, len, 0.42, 0.28, xm, viaductY + 0.20, zm - 1.48, yaw);
      addBox(stoneParts, len, 0.42, 0.28, xm, viaductY + 0.20, zm + 1.48, yaw);
      addBox(ironParts, len, 0.10, 0.10, xm, viaductY + 0.14, zm - 0.62, yaw);
      addBox(ironParts, len, 0.10, 0.10, xm, viaductY + 0.14, zm + 0.62, yaw);

      for (let s = -0.3; s <= 0.31; s += 0.6) {
        const sx = xm + Math.cos(-yaw) * (s * vStep);
        const sz = zm + Math.sin(-yaw) * (s * vStep);
        addBox(woodParts, 0.24, 0.09, 1.75, sx, viaductY + 0.05, sz, yaw);
      }

      if (i % 2 === 0) {
        const pierBottom = GHIBLI_SEA_LEVEL - 2.0;
        const pierH = viaductY - 0.5 - pierBottom;
        addBox(stoneParts, 1.15, pierH, 2.75, xm, pierBottom + pierH * 0.5, zm, yaw);
      }
    }

    const group = new THREE.Group();
    group.name = 'SeawallAndCoastalViaduct';

    const attachMerged = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        group.add(m);
      }
    };

    attachMerged(stoneParts, stoneMat, 'SeawallViaductMasonry');
    attachMerged(woodParts, timberMat, 'SeawallWoodRails');
    attachMerged(ironParts, railIronMat, 'SeawallAndTrackIron');
    attachMerged(glowParts, lanternGlowMat, 'SeawallBollardLights', false);

    this.scene.add(group);
  }

  /**
   * Builds a weathered Coastal Timber Pier & Boathouse Jetty extending into the turquoise cove (x = 24)
   * plus a Hillside Stone Milestone Archway terminating the upper cobblestone road cleanly at z = 96.
   */
  private buildCoastalPierAndUpperMilestone(pbr: PbrSceneAssets): void {
    const group = new THREE.Group();
    group.name = 'CoastalPierAndUpperMilestone';

    const woodParts: THREE.BufferGeometry[] = [];
    const stoneParts: THREE.BufferGeometry[] = [];
    const ironParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    const pushBox = (
      arr: THREE.BufferGeometry[],
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      ry = 0,
      rx = 0,
      rz = 0
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      scaleGeometryUvs(g, Math.max(0.3, Math.max(w, d) * 0.4), Math.max(0.25, h * 0.4));
      if (rx !== 0) g.rotateX(rx);
      if (ry !== 0) g.rotateY(ry);
      if (rz !== 0) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(prepareForMerge(g));
      g.dispose();
    };

    const pushCyl = (
      arr: THREE.BufferGeometry[],
      rTop: number,
      rBot: number,
      h: number,
      segs: number,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
      if (rx !== 0) g.rotateX(rx);
      if (ry !== 0) g.rotateY(ry);
      if (rz !== 0) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(prepareForMerge(g));
      g.dispose();
    };

    // 1. Coastal Timber Pier extending north from the seawall at x = 24.0
    const pierX = 24.0;
    const pierStartZ = getCoastlineZ(pierX) + 0.6;
    const pierLen = 13.8;
    const pierW = 3.4;
    const pierDeckY = GHIBLI_SEA_LEVEL + 1.05;
    const pierEndZ = pierStartZ - pierLen;

    // Stone abutment steps connecting seawall promenade down to the timber pier
    const shoreY = getGhibliValleyHeight(pierX, pierStartZ + 1.2);
    pushBox(stoneParts, pierW + 0.7, Math.max(1.2, shoreY - (GHIBLI_SEA_LEVEL - 1.2)), 2.2, pierX, (shoreY + GHIBLI_SEA_LEVEL - 1.2) * 0.5, pierStartZ + 0.5);

    // Timber stringers, weathered deck planks & pilings
    pushBox(woodParts, 0.22, 0.24, pierLen, pierX - pierW * 0.42, pierDeckY - 0.16, (pierStartZ + pierEndZ) * 0.5);
    pushBox(woodParts, 0.22, 0.24, pierLen, pierX + pierW * 0.42, pierDeckY - 0.16, (pierStartZ + pierEndZ) * 0.5);
    const plankCount = 26;
    for (let p = 0; p < plankCount; p++) {
      const pz = pierStartZ - (p + 0.5) * (pierLen / plankCount);
      pushBox(woodParts, pierW, 0.09, 0.44, pierX, pierDeckY, pz);
    }
    for (let b = 0; b <= 4; b++) {
      const bz = pierStartZ - 1.2 - b * 3.0;
      for (const side of [-1, 1]) {
        const px = pierX + side * (pierW * 0.46);
        const isEndPost = b === 4;
        const postH = isEndPost ? 3.55 : 2.95;
        pushCyl(woodParts, 0.14, 0.16, postH, 8, px, pierDeckY - 0.55 + (isEndPost ? 0.35 : 0.0), bz);
        // Iron mooring ring / bollard cap
        pushCyl(ironParts, 0.16, 0.16, 0.08, 8, px, pierDeckY + (isEndPost ? 1.56 : 0.94), bz);
      }
    }

    // Hanging warm harbor lantern on the outer east pier post + wooden fish crates & barrel
    const lanX = pierX + pierW * 0.46;
    const lanZ = pierEndZ + 0.6;
    pushBox(ironParts, 0.07, 0.07, 0.68, lanX, pierDeckY + 2.38, lanZ - 0.25);
    pushCyl(woodParts, 0.13, 0.15, 2.55, 8, lanX, pierDeckY + 1.15, lanZ);
    pushBox(ironParts, 0.30, 0.08, 0.30, lanX, pierDeckY + 2.24, lanZ - 0.54);
    pushBox(glowParts, 0.20, 0.26, 0.20, lanX, pierDeckY + 2.06, lanZ - 0.54);
    pushBox(woodParts, 0.72, 0.52, 0.54, pierX - 0.95, pierDeckY + 0.30, pierEndZ + 2.4, 0.18);
    pushBox(woodParts, 0.56, 0.44, 0.48, pierX - 0.85, pierDeckY + 0.78, pierEndZ + 2.32, -0.24);
    pushCyl(woodParts, 0.30, 0.28, 0.74, 10, pierX - 1.12, pierDeckY + 0.41, pierEndZ + 1.55);

    // Moored wooden coastal skiff gently floating beside the west side of the pier
    const skX = pierX - pierW * 0.5 - 1.45;
    const skZ = pierEndZ + 3.4;
    const skY = GHIBLI_SEA_LEVEL + 0.10;
    pushBox(woodParts, 1.18, 0.08, 3.3, skX, skY, skZ, 0.12);
    pushBox(woodParts, 0.09, 0.44, 3.45, skX - 0.62, skY + 0.22, skZ, 0.12, 0, 0.22);
    pushBox(woodParts, 0.09, 0.44, 3.45, skX + 0.62, skY + 0.22, skZ, 0.12, 0, -0.22);
    pushBox(woodParts, 1.10, 0.42, 0.10, skX, skY + 0.22, skZ - 1.65, 0.12, 0.25, 0);
    pushBox(woodParts, 0.88, 0.44, 0.10, skX, skY + 0.22, skZ + 1.65, 0.12, -0.28, 0);
    pushBox(woodParts, 1.14, 0.07, 0.30, skX, skY + 0.32, skZ, 0.12);

    // 2. Upper Hillside Road Stone Milestone Archway cleanly terminating the cobblestone road at z = 96.0
    const archZ = 96.0;
    const archX = getGhibliRoadCenterX(archZ);
    const archY = getGhibliValleyHeight(archX, archZ);
    this.exclusionCircles.push({ x: archX, z: archZ, r: 4.5 });
    for (const side of [-1, 1]) {
      const px = archX + side * 2.45;
      pushBox(stoneParts, 0.92, 0.45, 0.92, px, archY + 0.16, archZ);
      pushBox(stoneParts, 0.68, 3.25, 0.68, px, archY + 1.95, archZ);
      pushBox(stoneParts, 0.84, 0.24, 0.84, px, archY + 3.68, archZ);
    }
    pushBox(woodParts, 6.2, 0.34, 0.42, archX, archY + 3.96, archZ);
    pushBox(woodParts, 5.4, 0.22, 0.26, archX, archY + 3.32, archZ);
    // Warm hanging trail lantern under the stone archway
    pushBox(ironParts, 0.05, 0.46, 0.05, archX, archY + 3.04, archZ);
    pushBox(glowParts, 0.24, 0.30, 0.24, archX, archY + 2.74, archZ);
    // Carved roadside stone milestone beside the archway
    const msX = archX + 3.55;
    const msY = getGhibliValleyHeight(msX, archZ - 1.6);
    pushBox(stoneParts, 0.46, 1.18, 0.32, msX, msY + 0.54, archZ - 1.6, -0.28);

    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap
      }),
      { macroScale: 0.24, mossHeight: GHIBLI_SEA_LEVEL + 1.4, mossColor: '#365826', dampRoughness: 0.28, dirtTint: '#3d362c' }
    );
    const woodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap
      }),
      { macroScale: 0.28, mossHeight: GHIBLI_SEA_LEVEL + 0.9, mossColor: '#3a5926', dampRoughness: 0.34, dirtTint: '#3a2a1d' }
    );
    const ironMat = new THREE.MeshStandardMaterial({ color: '#2b343e', roughness: 0.46, metalness: 0.58 });
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe6a0') });

    const attach = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        group.add(m);
      }
    };

    attach(stoneParts, stoneMat, 'PierAndMilestoneStone');
    attach(woodParts, woodMat, 'PierAndMilestoneTimber');
    attach(ironParts, ironMat, 'PierAndMilestoneIron');
    attach(glowParts, glowMat, 'PierAndMilestoneLanternGlow', false);

    // 3. Animated Harbor Pier & Moored Skiff Wave Foam Collar (1 draw call)
    this.pierFoamMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float d = length(p);
          float ring1 = sin(d * 18.0 - uTime * 2.6 + p.x * 3.0) * 0.5 + 0.5;
          float ring2 = cos(d * 11.0 - uTime * 1.9 - p.y * 4.0) * 0.5 + 0.5;
          float edgeMask = (1.0 - smoothstep(0.42, 1.0, d)) * smoothstep(0.14, 0.36, d);
          float foam = smoothstep(0.45, 0.88, ring1 * 0.62 + ring2 * 0.38) * edgeMask;
          gl_FragColor = vec4(0.95, 0.99, 1.0, foam * 0.52);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const foamGeo = new THREE.PlaneGeometry(9.2, pierLen + 4.0);
    foamGeo.rotateX(-Math.PI / 2);
    const foamMesh = new THREE.Mesh(foamGeo, this.pierFoamMaterial);
    foamMesh.name = 'CoastalPierWaveFoam';
    foamMesh.position.set(pierX - 0.7, GHIBLI_SEA_LEVEL + 0.06, (pierStartZ + pierEndZ) * 0.5);
    group.add(foamMesh);

    // 4. Sun-Bleached Coastal Linen Bunting Pennant Garlands on Sagging Hemp Ropes (1 draw call + rope)
    const pennantParts: THREE.BufferGeometry[] = [];
    const buntingRopeParts: THREE.BufferGeometry[] = [];
    const pennantColors = [
      new THREE.Color('#a85950'),
      new THREE.Color('#bfa162'),
      new THREE.Color('#537e86'),
      new THREE.Color('#d8cfbc'),
      new THREE.Color('#b0775a'),
    ];
    const addPennantRun = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number, flags: number) => {
      const ropePts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const st = s / 12;
        ropePts.push(new THREE.Vector3(
          ax + (bx - ax) * st,
          ay + (by - ay) * st - Math.sin(st * Math.PI) * sag,
          az + (bz - az) * st
        ));
      }
      const ropeCurve = new THREE.CatmullRomCurve3(ropePts);
      const ropeGeo = new THREE.TubeGeometry(ropeCurve, 14, 0.014, 4, false);
      buntingRopeParts.push(prepareForMerge(ropeGeo));
      ropeGeo.dispose();

      for (let i = 0; i < flags; i++) {
        const t = (i + 0.5) / flags;
        const fx = ax + (bx - ax) * t;
        const fz = az + (bz - az) * t;
        const fy = ay + (by - ay) * t - Math.sin(t * Math.PI) * sag;
        const yaw = -Math.atan2(bz - az, bx - ax);
        const tri = new THREE.BufferGeometry();
        const curl = (i % 2 === 0 ? 1 : -1) * 0.045;
        const verts = new Float32Array([
          -0.20, 0.0, 0.0,
           0.20, 0.0, 0.0,
           0.0, -0.40, curl,
        ]);
        const col = pennantColors[i % pennantColors.length];
        const cols = new Float32Array([
          col.r, col.g, col.b,
          col.r, col.g, col.b,
          col.r * 0.84, col.g * 0.84, col.b * 0.84,
        ]);
        tri.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        tri.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        tri.computeVertexNormals();
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(fx, fy, fz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
          new THREE.Vector3(1, 1, 1),
        );
        pennantParts.push(prepareForMerge(tri, m, true));
        tri.dispose();
      }
    };
    // Pier gateway bunting + seaside promenade café terrace bunting
    addPennantRun(pierX - pierW * 0.46, pierDeckY + 2.25, pierStartZ - 1.2, pierX + pierW * 0.46, pierDeckY + 2.25, pierStartZ - 1.2, 0.45, 7);
    addPennantRun(pierX - pierW * 0.46, pierDeckY + 2.25, pierEndZ + 0.6, pierX + pierW * 0.46, pierDeckY + 2.25, pierEndZ + 0.6, 0.42, 7);
    const bakY = getGhibliValleyHeight(9.0, -8.0);
    addPennantRun(3.2, bakY + 4.2, -5.5, 11.8, bakY + 4.6, -12.5, 0.85, 13);
    addPennantRun(-6.5, getGhibliValleyHeight(-6.5, -16.0) + 4.0, -16.0, 4.5, getGhibliValleyHeight(4.5, -18.0) + 4.1, -18.0, 0.92, 13);

    const mergedBuntingRopes = mergeGeometries(buntingRopeParts, false);
    buntingRopeParts.forEach((g) => g.dispose());
    if (mergedBuntingRopes) {
      const ropeMesh = new THREE.Mesh(mergedBuntingRopes, woodMat);
      ropeMesh.name = 'GhibliVillagePennantRopes';
      group.add(ropeMesh);
    }

    const mergedPennants = mergeGeometries(pennantParts, false);
    pennantParts.forEach((g) => g.dispose());
    if (mergedPennants) {
      const pennantMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        side: THREE.DoubleSide,
      });
      const pennantMesh = new THREE.Mesh(mergedPennants, pennantMat);
      pennantMesh.name = 'GhibliVillagePennantGarlands';
      group.add(pennantMesh);
    }

    this.scene.add(group);
  }

  /**
   * Builds the Western Headland Lighthouse & Cliff Overlook at (x = -62, z = -26)
   * with stone bastion terrace, tapered masonry tower, iron gallery rail, glazed lantern room,
   * crimson cupola dome, and warm rotating-style Fresnel beacon light.
   */
  private buildHeadlandLighthouseAndOverlook(pbr: PbrSceneAssets): void {
    const lx = -62.0;
    const lz = -26.0;
    const baseY = getGhibliValleyHeight(lx, lz) - 0.12;
    this.exclusionCircles.push({ x: lx, z: lz, r: 7.5 });
    this.contactAoSpots.push({ x: lx, z: lz, rx: 6.2, rz: 6.2, rotY: 0, strength: 0.58 });

    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.6, 1.6),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.90
      }),
      {
        macroScale: 0.22,
        mossHeight: baseY + 1.4,
        mossColor: '#3b5e2b',
        dampRoughness: 0.32,
        dirtTint: '#463d30'
      }
    );
    const cupolaRedMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        color: '#a62c28',
        roughness: 0.38,
        metalness: 0.24
      }),
      {
        macroScale: 0.35,
        mossHeight: -10.0,
        dampRoughness: 0.30,
        dirtTint: '#421a18'
      }
    );
    const ironMat = new THREE.MeshStandardMaterial({
      color: '#252c34',
      roughness: 0.42,
      metalness: 0.68
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#dfb04a',
      roughness: 0.24,
      metalness: 0.82
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#132635',
      roughness: 0.12,
      metalness: 0.85,
      envMapIntensity: 1.75,
      transparent: true,
      opacity: 0.62
    });
    const doorWoodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        color: '#6b3e24',
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.64
      }),
      {
        macroScale: 0.4,
        mossHeight: -10.0,
        dampRoughness: 0.48,
        dirtTint: '#362012'
      }
    );
    const beaconGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffec9e')
    });

    const stoneGeos: THREE.BufferGeometry[] = [];
    const redGeos: THREE.BufferGeometry[] = [];
    const ironGeos: THREE.BufferGeometry[] = [];
    const brassGeos: THREE.BufferGeometry[] = [];
    const woodGeos: THREE.BufferGeometry[] = [];
    const glassGeos: THREE.BufferGeometry[] = [];
    const glowGeos: THREE.BufferGeometry[] = [];

    const pushG = (
      list: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      if (rx !== 0) geo.rotateX(rx);
      if (ry !== 0) geo.rotateY(ry);
      if (rz !== 0) geo.rotateZ(rz);
      geo.translate(lx + x, baseY + y, lz + z);
      list.push(prepareForMerge(geo));
      geo.dispose();
    };

    // 1. Circular Cliff Overlook Bastion Foundation & Parapet Wall
    pushG(stoneGeos, scaleGeometryUvs(new THREE.CylinderGeometry(5.2, 5.8, 3.2, 24), 4.5, 1.2), 0, -1.25, 0);
    pushG(stoneGeos, scaleGeometryUvs(new THREE.CylinderGeometry(5.38, 5.38, 0.24, 24), 4.5, 0.3), 0, 0.42, 0);

    // Low stone parapet segments + wrought-iron cliff overlook railing around the western/northern arc
    const railCount = 18;
    for (let i = 0; i < railCount; i++) {
      const ang = -Math.PI * 0.15 + (i / (railCount - 1)) * Math.PI * 1.35;
      const rx = Math.cos(ang) * 4.95;
      const rz = -Math.sin(ang) * 4.95;
      pushG(ironGeos, new THREE.CylinderGeometry(0.045, 0.055, 1.05, 6), rx, 0.98, rz);
      if (i % 3 === 0) {
        pushG(stoneGeos, new THREE.BoxGeometry(0.48, 0.95, 0.48), rx, 0.92, rz, 0, ang, 0);
        pushG(stoneGeos, new THREE.BoxGeometry(0.56, 0.12, 0.56), rx, 1.44, rz, 0, ang, 0);
      }
      if (i < railCount - 1) {
        const nextAng = -Math.PI * 0.15 + ((i + 1) / (railCount - 1)) * Math.PI * 1.35;
        const nx = Math.cos(nextAng) * 4.95;
        const nz = -Math.sin(nextAng) * 4.95;
        const mx = (rx + nx) * 0.5;
        const mz = (rz + nz) * 0.5;
        const segLen = Math.hypot(nx - rx, nz - rz) + 0.04;
        const segYaw = -Math.atan2(nz - rz, nx - rx);
        pushG(ironGeos, new THREE.BoxGeometry(segLen, 0.055, 0.065), mx, 1.42, mz, 0, segYaw, 0);
        pushG(ironGeos, new THREE.BoxGeometry(segLen, 0.04, 0.045), mx, 1.04, mz, 0, segYaw, 0);
      }
    }

    // Brass maritime binocular stand on the sea-facing overlook edge
    pushG(ironGeos, new THREE.CylinderGeometry(0.06, 0.16, 1.18, 8), 0.0, 1.05, -4.25);
    pushG(brassGeos, new THREE.CylinderGeometry(0.09, 0.07, 0.46, 10), 0.0, 1.68, -4.32, Math.PI * 0.44, 0, 0);

    // Stepped stone trail descending from the lighthouse bastion toward the coastal promenade (+X/+Z)
    for (let st = 0; st < 8; st++) {
      const t = st / 7;
      const sx = 4.8 + st * 1.15;
      const sz = 1.4 + st * 0.45;
      const sy = getGhibliValleyHeight(lx + sx, lz + sz) - baseY + (1 - t) * 0.35;
      pushG(stoneGeos, new THREE.BoxGeometry(1.18, 0.28, 1.65), sx, sy, sz, 0, -0.35, 0);
    }

    // Lighthouse Keeper's Stone Garden Terrace Wall & Sheltered Timber Pergola Bench (0 extra draw calls)
    const gardenY = getGhibliValleyHeight(lx + 4.8, lz + 5.2) - baseY;
    pushG(stoneGeos, new THREE.BoxGeometry(4.4, 0.72, 0.42), 4.6, gardenY + 0.32, 6.8, 0, -0.22, 0);
    pushG(stoneGeos, new THREE.BoxGeometry(0.42, 0.72, 3.2), 2.5, gardenY + 0.32, 5.4, 0, -0.22, 0);
    // Keeper's timber pergola posts, crossbeams & garden bench overlooking the bay
    for (const px of [3.4, 5.8]) {
      for (const pz of [4.2, 6.1]) {
        pushG(woodGeos, new THREE.BoxGeometry(0.14, 2.45, 0.14), px, gardenY + 1.22, pz);
      }
    }
    pushG(woodGeos, new THREE.BoxGeometry(2.85, 0.14, 0.16), 4.6, gardenY + 2.45, 4.2);
    pushG(woodGeos, new THREE.BoxGeometry(2.85, 0.14, 0.16), 4.6, gardenY + 2.45, 6.1);
    for (let b = 0; b < 5; b++) {
      pushG(woodGeos, new THREE.BoxGeometry(0.10, 0.10, 2.35), 3.4 + b * 0.6, gardenY + 2.56, 5.15);
    }
    pushG(woodGeos, new THREE.BoxGeometry(1.85, 0.10, 0.48), 4.6, gardenY + 0.48, 5.3);
    pushG(woodGeos, new THREE.BoxGeometry(1.85, 0.38, 0.08), 4.6, gardenY + 0.74, 5.52);

    // 2. Tapered Stone Masonry Lighthouse Tower
    pushG(stoneGeos, scaleGeometryUvs(new THREE.CylinderGeometry(2.35, 2.55, 1.45, 20), 2.8, 0.8), 0, 1.10, 0);
    pushG(stoneGeos, scaleGeometryUvs(new THREE.CylinderGeometry(1.42, 2.22, 9.8, 20, 4), 2.6, 2.6), 0, 6.65, 0);
    // Projecting stone stringcourses (belt moldings)
    pushG(stoneGeos, new THREE.CylinderGeometry(2.05, 2.08, 0.22, 20), 0, 4.65, 0);
    pushG(stoneGeos, new THREE.CylinderGeometry(1.76, 1.79, 0.22, 20), 0, 8.15, 0);

    // Keeper's entrance stone arch, paneled timber door, brass handle & recessed transom glass over warm glow
    pushG(stoneGeos, new THREE.BoxGeometry(0.46, 2.25, 1.38), 2.22, 1.56, 0.0);
    pushG(stoneGeos, new THREE.BoxGeometry(0.54, 0.22, 1.52), 2.26, 2.68, 0.0);
    pushG(woodGeos, new THREE.BoxGeometry(0.18, 1.98, 1.02), 2.38, 1.48, 0.0);
    pushG(brassGeos, new THREE.SphereGeometry(0.055, 8, 6), 2.49, 1.38, 0.34);
    pushG(glowGeos, new THREE.BoxGeometry(0.08, 0.42, 0.56), 2.40, 1.96, 0.0);
    pushG(glassGeos, new THREE.BoxGeometry(0.06, 0.44, 0.58), 2.46, 1.96, 0.0);
    pushG(woodGeos, new THREE.BoxGeometry(0.08, 0.46, 0.045), 2.48, 1.96, 0.0);
    pushG(woodGeos, new THREE.BoxGeometry(0.08, 0.045, 0.60), 2.48, 1.96, 0.0);

    // 3 Recessed keeper windows spiraling up the shaft (stone sill/lintel + dark glass + warm interior curtain glow)
    const winSpecs: Array<[number, number, number]> = [
      [0.0, 3.45, 1.98],
      [-1.78, 6.35, 0.0],
      [0.0, 9.35, -1.52]
    ];
    for (const [wx, wy, wz] of winSpecs) {
      const wYaw = Math.atan2(wx, wz);
      const rDist = Math.hypot(wx, wz);
      const nx = Math.sin(wYaw);
      const nz = Math.cos(wYaw);
      pushG(stoneGeos, new THREE.BoxGeometry(0.76, 0.14, 0.26), nx * (rDist + 0.04), wy + 0.52, nz * (rDist + 0.04), 0, wYaw, 0);
      pushG(stoneGeos, new THREE.BoxGeometry(0.82, 0.14, 0.30), nx * (rDist + 0.06), wy - 0.52, nz * (rDist + 0.06), 0, wYaw, 0);
      pushG(glowGeos, new THREE.BoxGeometry(0.46, 0.80, 0.05), nx * (rDist - 0.04), wy, nz * (rDist - 0.04), 0, wYaw, 0);
      pushG(glassGeos, new THREE.BoxGeometry(0.54, 0.88, 0.06), nx * (rDist + 0.01), wy, nz * (rDist + 0.01), 0, wYaw, 0);
      pushG(ironGeos, new THREE.BoxGeometry(0.04, 0.88, 0.11), nx * (rDist + 0.03), wy, nz * (rDist + 0.03), 0, wYaw, 0);
      pushG(ironGeos, new THREE.BoxGeometry(0.54, 0.04, 0.11), nx * (rDist + 0.03), wy, nz * (rDist + 0.03), 0, wYaw, 0);
    }

    // 3. Corbelled Stone Gallery Deck & Wrought-Iron Gallery Balustrade
    const galY = 11.65;
    for (let cb = 0; cb < 16; cb++) {
      const cAng = (cb / 16) * Math.PI * 2;
      pushG(
        stoneGeos,
        new THREE.BoxGeometry(0.22, 0.36, 0.34),
        Math.cos(cAng) * 1.48,
        galY - 0.24,
        Math.sin(cAng) * 1.48,
        0,
        -cAng,
        0
      );
    }
    pushG(stoneGeos, new THREE.CylinderGeometry(2.05, 1.82, 0.32, 24), 0, galY, 0);

    // Circular gallery rail stanchions & twin handrail rings
    const gRailPosts = 16;
    for (let p = 0; p < gRailPosts; p++) {
      const pAng = (p / gRailPosts) * Math.PI * 2;
      const px = Math.cos(pAng) * 1.94;
      const pz = Math.sin(pAng) * 1.94;
      pushG(ironGeos, new THREE.CylinderGeometry(0.035, 0.04, 0.96, 6), px, galY + 0.58, pz);
      const nextAng = ((p + 1) / gRailPosts) * Math.PI * 2;
      const nx = Math.cos(nextAng) * 1.94;
      const nz = Math.sin(nextAng) * 1.94;
      const rLen = Math.hypot(nx - px, nz - pz) + 0.03;
      const rYaw = -Math.atan2(nz - pz, nx - px);
      pushG(ironGeos, new THREE.BoxGeometry(rLen, 0.045, 0.045), (px + nx) * 0.5, galY + 1.04, (pz + nz) * 0.5, 0, rYaw, 0);
      pushG(ironGeos, new THREE.BoxGeometry(rLen, 0.032, 0.032), (px + nx) * 0.5, galY + 0.68, (pz + nz) * 0.5, 0, rYaw, 0);
    }

    // 4. Glazed Lantern Room, Fresnel Warm Beacon Light & Crimson Cupola Dome
    pushG(ironGeos, new THREE.CylinderGeometry(1.36, 1.38, 0.52, 16), 0, galY + 0.38, 0);
    pushG(glassGeos, new THREE.CylinderGeometry(1.28, 1.28, 1.75, 16), 0, galY + 1.48, 0);
    for (let m = 0; m < 8; m++) {
      const mAng = (m / 8) * Math.PI * 2;
      pushG(brassGeos, new THREE.BoxGeometry(0.06, 1.78, 0.08), Math.cos(mAng) * 1.30, galY + 1.48, Math.sin(mAng) * 1.30, 0, -mAng, 0);
    }
    // Glowing warm Fresnel beacon core + brass lens rings
    pushG(glowGeos, new THREE.CylinderGeometry(0.68, 0.68, 1.18, 14), 0, galY + 1.48, 0);
    pushG(brassGeos, new THREE.CylinderGeometry(0.76, 0.76, 0.10, 14), 0, galY + 1.15, 0);
    pushG(brassGeos, new THREE.CylinderGeometry(0.76, 0.76, 0.10, 14), 0, galY + 1.82, 0);

    // Red cupola dome roof + cornice + ventilator ball & brass weathervane
    pushG(redGeos, new THREE.CylinderGeometry(1.48, 1.38, 0.22, 20), 0, galY + 2.42, 0);
    pushG(
      redGeos,
      new THREE.SphereGeometry(1.42, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      0,
      galY + 2.48,
      0
    );
    pushG(brassGeos, new THREE.SphereGeometry(0.24, 12, 10), 0, galY + 3.98, 0);
    pushG(brassGeos, new THREE.CylinderGeometry(0.025, 0.035, 0.95, 6), 0, galY + 4.45, 0);
    pushG(brassGeos, new THREE.BoxGeometry(0.68, 0.12, 0.03), 0.12, galY + 4.68, 0, 0, 0.35, 0);

    const lhGroup = new THREE.Group();
    lhGroup.name = 'HeadlandLighthouseOverlook';

    const attach = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        lhGroup.add(m);
      }
    };

    attach(stoneGeos, stoneMat, 'LighthouseTowerStone');
    attach(redGeos, cupolaRedMat, 'LighthouseRedCupola');
    attach(ironGeos, ironMat, 'LighthouseGalleryIron');
    attach(brassGeos, brassMat, 'LighthouseBrassTrim');
    attach(woodGeos, doorWoodMat, 'LighthouseKeeperDoor');
    attach(glowGeos, beaconGlowMat, 'LighthouseWarmBeacon', false);
    attach(glassGeos, glassMat, 'LighthouseLanternGlass', false);

    const beaconLight = new THREE.PointLight('#ffe494', 2.4, 28.0);
    beaconLight.position.set(lx, baseY + galY + 1.5, lz);
    lhGroup.add(beaconLight);

    // Volumetric Fresnel beacon sweep (hidden during daylight; gently active at twilight/night)
    const beaconRig = new THREE.Group();
    beaconRig.name = 'LighthouseBeaconSweepRig';
    beaconRig.position.set(lx, baseY + galY + 1.48, lz);
    beaconRig.visible = false;
    const coneMat = createGhibliLighthouseBeamMaterial();
    this.lighthouseBeamMat = coneMat;
    for (const dirSign of [-1, 1]) {
      const coneGeo = new THREE.ConeGeometry(4.2, 32.0, 20, 1, true);
      coneGeo.translate(0, -16.0, 0);
      coneGeo.rotateZ(dirSign * Math.PI * 0.5);
      const coneMesh = new THREE.Mesh(coneGeo, coneMat);
      coneMesh.name = dirSign > 0 ? 'LighthouseBeaconBeam_A' : 'LighthouseBeaconBeam_B';
      beaconRig.add(coneMesh);
    }
    this.lighthouseBeaconRig = beaconRig;
    lhGroup.add(beaconRig);

    this.scene.add(lhGroup);
  }

  /**
   * Builds a terraced hillside brook (rill) with stepped stone weirs and a weathered
   * Stone Arch Footbridge (voussoirs, keystone, cobblestone deck & parapet walls) at z = 2.5.
   */
  private buildHillsideRillAndStoneBridge(pbr: PbrSceneAssets, sunDir: THREE.Vector3): void {
    const getRillX = getGhibliRillCenterX;

    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.55, 1.55),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.90
      }),
      {
        macroScale: 0.25,
        mossHeight: 4.8,
        mossColor: '#3c6228',
        dampRoughness: 0.28,
        dirtTint: '#483e30'
      }
    );
    const cobbleMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.cobblestone.map,
        normalMap: pbr.cobblestone.normalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: pbr.cobblestone.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.cobblestone.aoMap
      }),
      {
        macroScale: 0.26,
        mossHeight: 4.5,
        mossColor: '#3f632a',
        dampRoughness: 0.34,
        dirtTint: '#524432'
      }
    );
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe296') });

    const group = new THREE.Group();
    group.name = 'HillsideRillAndStoneArchBridge';

    // 1. Shimmering Terraced Hillside Brook Ribbon & Natural Rocky Spring Pond (z = 29.0 down to seawall culvert at z = -29.8)
    const springCenterX = getRillX(27.5);
    const springCenterZ = 27.5;
    this.exclusionCircles.push({ x: springCenterX, z: springCenterZ, r: 4.4 });
    {
      const zStart = 28.6;
      const zEnd = -29.8;
      const segs = 84;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const z = zStart + (zEnd - zStart) * t;
        const cx = getRillX(z);
        const halfW = (1.06 + Math.sin(z * 0.45) * 0.09) * (z > 24.5 ? 1.0 + (z - 24.5) * 0.35 : 1.0);
        const centerY = getGhibliValleyHeight(cx, z) + 0.28;
        for (const side of [-1, 1]) {
          const wx = cx + side * halfW;
          positions.push(wx, centerY, z);
          uvs.push(side * 0.5 + 0.5, t * 16.0);
        }
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      const streamGeo = new THREE.BufferGeometry();
      streamGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      streamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      streamGeo.setIndex(indices);
      streamGeo.computeVertexNormals();
      this.brookMaterial = createGhibliHillsideBrookMaterial(sunDir);
      const streamMesh = new THREE.Mesh(streamGeo, this.brookMaterial);
      streamMesh.name = 'HillsideTerracedRillWater';
      group.add(streamMesh);

      // Circular Rocky Spring Pond feeding the hillside creek organically at z = 27.5
      const springPondGeo = new THREE.CircleGeometry(3.5, 24);
      springPondGeo.rotateX(-Math.PI / 2);
      const springPondMesh = new THREE.Mesh(springPondGeo, this.brookMaterial);
      springPondMesh.name = 'HillsideSpringPondWater';
      springPondMesh.position.set(springCenterX, getGhibliValleyHeight(springCenterX, springCenterZ) + 0.34, springCenterZ);
      group.add(springPondMesh);
    }

    const springY = getGhibliValleyHeight(getRillX(27.5), 27.5);
    const wetBoulderMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        color: '#8f9288',
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.85, 1.85),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 0.88,
        aoMap: pbr.graniteCliff.aoMap,
        aoMapIntensity: 0.95
      }),
      {
        macroScale: 0.30,
        mossHeight: springY + 1.05,
        mossColor: '#365822',
        dampRoughness: 0.14,
        dirtTint: '#2b2d26'
      }
    );

    const stoneParts: THREE.BufferGeometry[] = [];
    const wetBoulderParts: THREE.BufferGeometry[] = [];
    const cobbleParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    // Mossy brook-bank boulders hugging the recessed rill channel + submerged riverbed stones
    const rand = mulberry32(4177);
    for (let z = -29.0; z <= 25.0; z += 1.0) {
      if (Math.abs(z - 2.5) < 1.9) continue;
      const cx = getRillX(z);
      for (const side of [-1, 1]) {
        const bx = cx + side * (1.02 + rand() * 0.26);
        const bz = z + (rand() - 0.5) * 0.34;
        const by = getGhibliValleyHeight(bx, bz) + 0.04;
        const g = createSculptedGraniteBoulderGeometry(19.1 + side * 3 + z * 0.3, 0.36 + rand() * 0.18, 0.22 + rand() * 0.14, 0.34 + rand() * 0.18, 2);
        g.rotateY(rand() * Math.PI * 2);
        g.translate(bx, by, bz);
        wetBoulderParts.push(prepareForMerge(g));
        g.dispose();
      }
      // Submerged dark river cobbles visible through the clear Fresnel brook water
      if (Math.floor(z * 10) % 2 === 0) {
        const sx = cx + (rand() - 0.5) * 1.1;
        const sy = getGhibliValleyHeight(sx, z) + 0.04;
        const sg = createSculptedGraniteBoulderGeometry(51.3 + z, 0.24 + rand() * 0.16, 0.10 + rand() * 0.06, 0.22 + rand() * 0.14, 1);
        sg.rotateY(rand() * Math.PI * 2);
        sg.translate(sx, sy, z);
        wetBoulderParts.push(prepareForMerge(sg));
        sg.dispose();
      }
    }

    // Submerged stony basin pebbles & mossy river-cobbles on the floor of the hot-spring pond (z ≈ 27.5)
    for (let sp = 0; sp < 28; sp++) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 2.55;
      const px = springCenterX + Math.cos(ang) * rad;
      const pz = springCenterZ + Math.sin(ang) * rad * 0.90;
      const py = getGhibliValleyHeight(px, pz) + 0.05;
      const pg = createSculptedGraniteBoulderGeometry(
        73.1 + sp * 1.9,
        0.24 + rand() * 0.32,
        0.10 + rand() * 0.09,
        0.22 + rand() * 0.28,
        2
      );
      pg.rotateY(rand() * Math.PI * 2);
      pg.translate(px, py, pz);
      wetBoulderParts.push(prepareForMerge(pg));
      pg.dispose();
    }

    // Displaced dark wet mossy granite boulders organically rimming the uphill hot-spring pool (z ≈ 27.5)
    for (let sb = 0; sb < 22; sb++) {
      const ang = (sb / 22) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      if (Math.sin(ang) < -0.78 && Math.abs(Math.cos(ang)) < 0.42) continue;
      const rad = 2.75 + rand() * 1.35;
      const rx = springCenterX + Math.cos(ang) * rad;
      const rz = springCenterZ + Math.sin(ang) * (rad * 0.92);
      const ry = getGhibliValleyHeight(rx, rz) + 0.08;
      const isBackGrotto = Math.sin(ang) > 0.25;
      const g = createSculptedGraniteBoulderGeometry(
        11.3 + sb * 2.3,
        isBackGrotto ? 0.88 + rand() * 0.52 : 0.44 + rand() * 0.34,
        isBackGrotto ? 0.72 + rand() * 0.45 : 0.28 + rand() * 0.22,
        isBackGrotto ? 0.82 + rand() * 0.44 : 0.42 + rand() * 0.30,
        2
      );
      g.rotateY(rand() * Math.PI * 2);
      g.translate(rx, ry, rz);
      wetBoulderParts.push(prepareForMerge(g));
      g.dispose();
    }

    // Stone Culvert Arch & Spillway Apron where the east creek passes beneath the coastal promenade into the bay
    const outfallZ = getCoastlineZ(getRillX(-29.5)) + 1.3;
    const outfallX = getRillX(outfallZ);
    const outfallY = getGhibliValleyHeight(outfallX, outfallZ);
    for (const side of [-1, 1]) {
      const pier = scaleGeometryUvs(new THREE.BoxGeometry(0.65, 1.35, 1.8), 1.0, 1.0);
      pier.translate(outfallX + side * 1.15, outfallY + 0.25, outfallZ);
      stoneParts.push(prepareForMerge(pier));
      pier.dispose();
    }
    const lintel = scaleGeometryUvs(new THREE.BoxGeometry(3.1, 0.38, 1.9), 1.4, 0.6);
    lintel.translate(outfallX, outfallY + 0.95, outfallZ);
    cobbleParts.push(prepareForMerge(lintel));
    lintel.dispose();

    // Bankside Cattail Reeds along the spring pond & creek banks (1 instanced draw call)
    const reedGeoParts: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 5; r++) {
      const ang = (r / 5) * Math.PI * 2 + 0.3;
      const blade = new THREE.PlaneGeometry(0.06, 0.95 + (r % 2) * 0.25, 1, 3);
      blade.translate(0, 0.48, 0);
      blade.rotateZ(0.14 + (r % 3) * 0.08);
      blade.rotateY(ang);
      blade.translate(Math.cos(ang) * 0.08, 0, Math.sin(ang) * 0.08);
      reedGeoParts.push(prepareForMerge(blade));
      blade.dispose();
    }
    const reedGeo = mergeGeometries(reedGeoParts, false)!;
    reedGeoParts.forEach((g) => g.dispose());
    const reedMat = new THREE.MeshStandardMaterial({ color: '#4c6d2c', roughness: 0.78, side: THREE.DoubleSide });
    const reedSpots: Array<[number, number, number]> = [];
    for (let z = -26.0; z <= 25.0; z += 1.65) {
      if (Math.abs(z - 2.5) < 2.2) continue;
      const cx = getRillX(z);
      const side = Math.floor(z) % 2 === 0 ? 1 : -1;
      reedSpots.push([cx + side * (1.02 + rand() * 0.22), z + (rand() - 0.5) * 0.4, 0.85 + rand() * 0.55]);
    }
    for (let sr = 0; sr < 14; sr++) {
      const ang = (sr / 14) * Math.PI * 2;
      if (Math.sin(ang) < -0.7 && Math.abs(Math.cos(ang)) < 0.45) continue;
      const rx = springCenterX + Math.cos(ang) * (2.65 + rand() * 0.55);
      const rz = springCenterZ + Math.sin(ang) * (2.45 + rand() * 0.55);
      reedSpots.push([rx, rz, 0.95 + rand() * 0.5]);
    }
    const reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, reedSpots.length);
    reedMesh.name = 'HillsideRillReeds';
    const rDummy = new THREE.Matrix4();
    const rQuat = new THREE.Quaternion();
    reedSpots.forEach(([rx, rz, rs], idx) => {
      rQuat.setFromEuler(new THREE.Euler(0, idx * 1.1, 0));
      rDummy.compose(new THREE.Vector3(rx, getGhibliValleyHeight(rx, rz) - 0.04, rz), rQuat, new THREE.Vector3(rs, rs, rs));
      reedMesh.setMatrixAt(idx, rDummy);
    });
    reedMesh.instanceMatrix.needsUpdate = true;
    group.add(reedMesh);

    // 2. Weathered Stone Arch Footbridge spanning the rill at z = 2.5
    const bz = 2.5;
    const bx = getRillX(bz);
    const by = getGhibliValleyHeight(bx, bz) + 0.24;
    const bridgeRot = 0.22;
    this.exclusionCircles.push({ x: bx, z: bz, r: 3.6 });
    this.contactAoSpots.push({ x: bx, z: bz, rx: 3.4, rz: 2.2, rotY: bridgeRot, strength: 0.50 });

    const bMat = new THREE.Matrix4().compose(
      new THREE.Vector3(bx, by, bz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bridgeRot, 0)),
      new THREE.Vector3(1, 1, 1)
    );

    const addBridgePart = (
      list: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(lx, ly, lz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)
      );
      const worldM = new THREE.Matrix4().multiplyMatrices(bMat, m);
      list.push(prepareForMerge(geo, worldM));
      geo.dispose();
    };

    const spanW = 4.6;
    const deckD = 2.2;
    const archR = 1.45;

    // Abutment piers tucked cleanly beneath the cobblestone entrance ramps (top at +0.34 < ramp 0.36)
    addBridgePart(stoneParts, scaleGeometryUvs(new THREE.BoxGeometry(1.15, 1.15, deckD + 0.24), 1.2, 1.2), -spanW * 0.40, -0.22, 0);
    addBridgePart(stoneParts, scaleGeometryUvs(new THREE.BoxGeometry(1.15, 1.15, deckD + 0.24), 1.2, 1.2), spanW * 0.40, -0.22, 0);
    // Open stone approach steps leading onto both ends of the footbridge deck
    for (const endSign of [-1, 1]) {
      for (let st = 0; st < 3; st++) {
        addBridgePart(
          cobbleParts,
          scaleGeometryUvs(new THREE.BoxGeometry(0.42, 0.16, deckD - 0.30), 0.5, 1.0),
          endSign * (spanW * 0.5 + 0.18 + st * 0.34),
          0.26 - st * 0.11,
          0
        );
      }
    }

    // Radiating stone arch voussoirs & central keystone + arch barrel soffit
    const voussoirs = 13;
    for (let v = 0; v < voussoirs; v++) {
      const ang = -Math.PI * 0.44 + (v / (voussoirs - 1)) * Math.PI * 0.88;
      const vx = Math.sin(ang) * archR;
      const vy = Math.cos(ang) * archR * 0.68 + 0.05;
      const isKeystone = v === Math.floor(voussoirs / 2);
      const vh = isKeystone ? 0.40 : 0.30;
      const vw = isKeystone ? 0.30 : 0.26;
      addBridgePart(stoneParts, new THREE.BoxGeometry(vw, vh, deckD + (isKeystone ? 0.18 : 0.08)), vx, vy, 0, 0, 0, -ang);
    }

    // Humped cobblestone deck & approach ramps + low stone parapet walls with coping & end bollards
    const deckSegs = 12;
    for (let s = 0; s < deckSegs; s++) {
      const t0 = s / deckSegs - 0.5;
      const t1 = (s + 1) / deckSegs - 0.5;
      const tm = (t0 + t1) * 0.5;
      const segX = tm * spanW;
      const hump0 = Math.cos(t0 * Math.PI) * 0.62;
      const hump1 = Math.cos(t1 * Math.PI) * 0.62;
      const segY = (hump0 + hump1) * 0.5 + 0.36;
      const slopeZ = Math.atan2(hump1 - hump0, spanW / deckSegs);
      const segLen = Math.hypot(spanW / deckSegs, hump1 - hump0) + 0.04;

      addBridgePart(cobbleParts, scaleGeometryUvs(new THREE.BoxGeometry(segLen, 0.18, deckD - 0.28), 0.6, 1.2), segX, segY, 0, 0, 0, slopeZ);
      for (const sideZ of [-deckD * 0.5 + 0.14, deckD * 0.5 - 0.14]) {
        addBridgePart(stoneParts, scaleGeometryUvs(new THREE.BoxGeometry(segLen, 0.62, 0.26), 0.6, 0.6), segX, segY + 0.32, sideZ, 0, 0, slopeZ);
        addBridgePart(stoneParts, new THREE.BoxGeometry(segLen + 0.03, 0.10, 0.34), segX, segY + 0.66, sideZ, 0, 0, slopeZ);
      }
    }

    // 4 Corner stone piers with warm lantern caps
    for (const endX of [-spanW * 0.5, spanW * 0.5]) {
      for (const sideZ of [-deckD * 0.5 + 0.14, deckD * 0.5 - 0.14]) {
        addBridgePart(stoneParts, new THREE.BoxGeometry(0.44, 0.96, 0.44), endX, 0.48, sideZ);
        addBridgePart(stoneParts, new THREE.BoxGeometry(0.54, 0.12, 0.54), endX, 0.98, sideZ);
        addBridgePart(glowParts, new THREE.BoxGeometry(0.22, 0.24, 0.22), endX, 1.14, sideZ);
        addBridgePart(stoneParts, new THREE.ConeGeometry(0.28, 0.20, 4), endX, 1.34, sideZ, 0, Math.PI * 0.25, 0);
      }
    }

    const attachMerged = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        group.add(m);
      }
    };

    attachMerged(stoneParts, stoneMat, 'StoneArchBridgeMasonry');
    attachMerged(wetBoulderParts, wetBoulderMat, 'SpringPoolAndRillWetBoulders');
    attachMerged(cobbleParts, cobbleMat, 'StoneArchBridgeCobbleDeck');
    attachMerged(glowParts, lanternGlowMat, 'StoneArchBridgeLanterns', false);

    // Rising wispy mineral steam drifting over the hot-spring pool (z = 27.5)
    {
      const steamCount = 26;
      const steamGeo = new THREE.PlaneGeometry(1.0, 1.0);
      const steamOrigins = new Float32Array(steamCount * 4);
      const steamSeeds = new Float32Array(steamCount * 2);
      const springWaterY = getGhibliValleyHeight(springCenterX, springCenterZ) + 0.38;
      for (let i = 0; i < steamCount; i++) {
        const ang = (i / steamCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
        const rad = Math.sqrt(rand()) * 2.25;
        steamOrigins[i * 4] = springCenterX + Math.cos(ang) * rad;
        steamOrigins[i * 4 + 1] = springWaterY;
        steamOrigins[i * 4 + 2] = springCenterZ + Math.sin(ang) * rad * 0.88;
        steamOrigins[i * 4 + 3] = 0.82 + rand() * 0.46;
        steamSeeds[i * 2] = i / steamCount;
        steamSeeds[i * 2 + 1] = rand() * Math.PI * 2;
      }
      steamGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(steamOrigins, 4));
      steamGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(steamSeeds, 2));
      const windArr = this.currentConfig?.wind?.direction ?? [0.85, 0.0, 0.45];
      const wind2D = new THREE.Vector2(windArr[0], windArr[2] ?? windArr[1]).normalize();
      this.hotSpringSteamMaterial = createGhibliHotSpringSteamMaterial(wind2D);
      const steamMesh = new THREE.InstancedMesh(steamGeo, this.hotSpringSteamMaterial, steamCount);
      steamMesh.name = 'HotSpringMineralSteam';
      steamMesh.frustumCulled = false;
      steamMesh.renderOrder = 3;
      const idM = new THREE.Matrix4();
      for (let i = 0; i < steamCount; i++) steamMesh.setMatrixAt(i, idM);
      steamMesh.instanceMatrix.needsUpdate = true;
      group.add(steamMesh);
    }

    this.scene.add(group);
  }

  /**
   * Builds weathered wooden telegraph poles with double cross-arms, ceramic insulators,
   * gooseneck streetlamps, and sagging catenary overhead wires along the cobblestone hillside road.
   */
  private buildTelegraphPolesAndWires(pbr: PbrSceneAssets): void {
    const woodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap
      }),
      {
        macroScale: 0.30,
        mossHeight: 2.2,
        mossColor: '#3d5b28',
        dampRoughness: 0.42,
        dirtTint: '#3b2b1d'
      }
    );
    const wireIronMat = new THREE.MeshStandardMaterial({
      color: '#3b434d',
      roughness: 0.48,
      metalness: 0.58
    });
    const insulatorMat = new THREE.MeshStandardMaterial({
      color: '#dceef2',
      roughness: 0.22,
      metalness: 0.10
    });
    const lampGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe599')
    });

    const woodParts: THREE.BufferGeometry[] = [];
    const ironParts: THREE.BufferGeometry[] = [];
    const insulatorParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    // Routed along outer left upper hillside margin behind trees so central spawn & lighthouse vistas stay 100% unobstructed
    const poleCoords: Array<[number, number]> = [
      [-34.0, 92.0],
      [-38.0, 76.0],
      [-42.0, 60.0],
      [-45.0, 44.0],
      [-48.0, 28.0]
    ];
    const poleTops: Array<{ x: number; y: number; z: number; yaw: number }> = [];

    for (let i = 0; i < poleCoords.length; i++) {
      const [px, pz] = poleCoords[i];
      const next = poleCoords[Math.min(i + 1, poleCoords.length - 1)];
      const prev = poleCoords[Math.max(i - 1, 0)];
      const roadYaw = Math.atan2(next[0] - prev[0], next[1] - prev[1]);
      const shoulderSide = -1;
      const py = getGhibliValleyHeight(px, pz) - 0.15;
      const poleH = 4.65;

      this.exclusionCircles.push({ x: px, z: pz, r: 0.72 });
      this.contactAoSpots.push({ x: px, z: pz, rx: 0.48, rz: 0.48, rotY: 0, strength: 0.42 });
      poleTops.push({ x: px, y: py + poleH, z: pz, yaw: roadYaw });

      const pMat = new THREE.Matrix4().compose(
        new THREE.Vector3(px, py, pz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, roadYaw, 0)),
        new THREE.Vector3(1, 1, 1)
      );

      const addP = (
        list: THREE.BufferGeometry[],
        geo: THREE.BufferGeometry,
        lx: number,
        ly: number,
        lz: number,
        rx = 0,
        ry = 0,
        rz = 0
      ) => {
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(lx, ly, lz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
          new THREE.Vector3(1, 1, 1)
        );
        const wM = new THREE.Matrix4().multiplyMatrices(pMat, m);
        list.push(prepareForMerge(geo, wM));
        geo.dispose();
      };

      // Tapered timber mast + galvanized iron base collar
      addP(woodParts, new THREE.CylinderGeometry(0.085, 0.135, poleH, 8), 0, poleH * 0.5, 0);
      addP(ironParts, new THREE.CylinderGeometry(0.142, 0.148, 0.45, 8), 0, 0.28, 0);

      // Upper & lower wooden cross-arms + diagonal iron braces + porcelain insulators
      for (const armY of [poleH - 0.35, poleH - 0.92]) {
        const armW = armY > poleH - 0.5 ? 1.48 : 1.18;
        addP(woodParts, new THREE.BoxGeometry(armW, 0.09, 0.09), 0, armY, 0);
        addP(ironParts, new THREE.BoxGeometry(0.46, 0.03, 0.03), -0.22, armY - 0.18, 0.05, 0, 0, 0.68);
        addP(ironParts, new THREE.BoxGeometry(0.46, 0.03, 0.03), 0.22, armY - 0.18, 0.05, 0, 0, -0.68);

        for (const ix of [-armW * 0.42, 0, armW * 0.42]) {
          if (ix === 0 && armY < poleH - 0.5) continue;
          addP(insulatorParts, new THREE.CylinderGeometry(0.038, 0.048, 0.11, 8), ix, armY + 0.09, 0);
        }
      }

      // Vintage gooseneck road lamp on alternating poles overhanging the cobblestone path
      if (i % 2 === 0) {
        const lampDir = shoulderSide > 0 ? -1 : 1;
        addP(ironParts, new THREE.BoxGeometry(0.68, 0.035, 0.035), lampDir * 0.34, poleH - 1.55, 0, 0, 0, lampDir * 0.18);
        addP(ironParts, new THREE.CylinderGeometry(0.18, 0.06, 0.10, 8), lampDir * 0.66, poleH - 1.52, 0);
        addP(glowParts, new THREE.SphereGeometry(0.085, 8, 6), lampDir * 0.66, poleH - 1.60, 0);
      }
    }

    // Sagging catenary overhead wires spanning pole-to-pole
    const wireOffsets: Array<[number, number]> = [
      [-0.60, -0.26],
      [0.60, -0.26],
      [-0.48, -0.83]
    ];
    for (let i = 0; i < poleTops.length - 1; i++) {
      const pA = poleTops[i];
      const pB = poleTops[i + 1];
      for (const [ox, oy] of wireOffsets) {
        const start = new THREE.Vector3(
          pA.x + Math.cos(pA.yaw) * ox,
          pA.y + oy,
          pA.z - Math.sin(pA.yaw) * ox
        );
        const end = new THREE.Vector3(
          pB.x + Math.cos(pB.yaw) * ox,
          pB.y + oy,
          pB.z - Math.sin(pB.yaw) * ox
        );
        const mid = start.clone().lerp(end, 0.5);
        mid.y -= 0.44;
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const wireGeo = new THREE.TubeGeometry(curve, 12, 0.0065, 4, false);
        ironParts.push(prepareForMerge(wireGeo));
        wireGeo.dispose();
      }
    }

    const group = new THREE.Group();
    group.name = 'GhibliTelegraphPolesAndWires';

    const attach = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        group.add(m);
      }
    };

    attach(woodParts, woodMat, 'TelegraphPoleTimber');
    attach(ironParts, wireIronMat, 'TelegraphCatenaryWires');
    attach(insulatorParts, insulatorMat, 'TelegraphCeramicInsulators', false);
    attach(glowParts, lampGlowMat, 'TelegraphStreetlampBulbs', false);

    this.scene.add(group);
  }

  /**
   * Builds a photorealistic 3-car vintage Ghibli Coastal Sea Train with:
   * - Rounded clerestory monitor roof, slatted ventilation louvers, ventilator cowls & diamond pantograph
   * - Deeply recessed dark reflective glass windows (metalness: 0.85, roughness: 0.12)
   * - Warm interior passenger compartment glow, draped amber curtains & 3D wooden/brass mullions
   * - Riveted steel underframe, detailed 2-axle suspension bogies, flanged wheels & brass headlamps
   * - Weathered painted crimson-and-ivory livery (applyWorldSpaceWeathering)
   */
  private buildCoastalSeaTrain(pbr: PbrSceneAssets): void {
    const pts: THREE.Vector3[] = [];
    for (let x = -110; x <= 220; x += 10) {
      pts.push(new THREE.Vector3(x, 0.72, getCoastlineZ(x) - 7.2));
    }
    this.seaTrainCurve = new THREE.CatmullRomCurve3(pts);

    const crimsonMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        color: '#c92a2a',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: pbr.creamPlaster.roughnessMap,
        roughness: 0.42,
        metalness: 0.18
      }),
      {
        macroScale: 0.36,
        mossHeight: -10.0,
        dampRoughness: 0.28,
        dirtTint: '#3a1816'
      }
    );
    const creamMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        color: '#f8f4ec',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.48, 0.48),
        roughnessMap: pbr.creamPlaster.roughnessMap,
        roughness: 0.52,
        metalness: 0.06
      }),
      {
        macroScale: 0.36,
        mossHeight: -10.0,
        dampRoughness: 0.36,
        dirtTint: '#5e5040'
      }
    );
    const roofMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: '#5a656d',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughnessMap: pbr.creamPlaster.roughnessMap,
        roughness: 0.58,
        metalness: 0.34
      }),
      {
        macroScale: 0.34,
        mossHeight: -10.0,
        dampRoughness: 0.42,
        dirtTint: '#2b3136'
      }
    );
    const darkTrimMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: '#222830',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.44,
        metalness: 0.64
      }),
      {
        macroScale: 0.40,
        mossHeight: -10.0,
        dampRoughness: 0.30,
        dirtTint: '#181c22'
      }
    );
    const woodTrimMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        color: '#6e4226',
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.48,
        metalness: 0.08
      }),
      {
        macroScale: 0.38,
        mossHeight: -10.0,
        dampRoughness: 0.38,
        dirtTint: '#362012'
      }
    );
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#dfb04a',
      roughness: 0.24,
      metalness: 0.80
    });
    // Recessed dark reflective glass windows (crisp sky/bay reflections over warm glowing passenger cabin)
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#0b1824',
      roughness: 0.08,
      metalness: 0.86,
      envMapIntensity: 2.15,
      transparent: true,
      opacity: 0.54
    });
    // Dark interior passenger compartment backdrop + warm amber curtain/lamp glow
    const interiorDarkMat = new THREE.MeshStandardMaterial({
      color: '#1e1510',
      roughness: 0.90
    });
    const interiorGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffe0a3',
      emissive: new THREE.Color('#ff9d2e'),
      emissiveIntensity: 1.45,
      roughness: 0.40
    });
    this.trainWindowGlowMat = interiorGlowMat;
    const headlampLensMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff4c2')
    });

    const trainRoot = new THREE.Group();
    trainRoot.name = 'GhibliCoastalTrain';

    const buildMergedCarParts = (
      parts: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material; key: string }>,
      carGroup: THREE.Group,
      prefix: string
    ) => {
      const byKey = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
      for (const p of parts) {
        let entry = byKey.get(p.key);
        if (!entry) {
          entry = { mat: p.mat, geos: [] };
          byKey.set(p.key, entry);
        }
        entry.geos.push(prepareForMerge(p.geo));
        p.geo.dispose();
      }
      for (const [k, entry] of byKey.entries()) {
        const merged = mergeGeometries(entry.geos, false);
        entry.geos.forEach((g) => g.dispose());
        if (merged) {
          const mesh = new THREE.Mesh(merged, entry.mat);
          mesh.name = `${prefix}_${k}`;
          mesh.castShadow = k !== 'glow' && k !== 'lens';
          mesh.receiveShadow = k !== 'glow' && k !== 'lens';
          mesh.frustumCulled = false;
          carGroup.add(mesh);
        }
      }
    };

    const carCount = 4;
    for (let c = 0; c < carCount; c++) {
      const car = new THREE.Group();
      car.name = `SeaTrainCoach_${c + 1}`;
      const len = c === 0 ? 6.1 : 5.7;
      const parts: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material; key: string }> = [];

      const addP = (
        geo: THREE.BufferGeometry,
        mat: THREE.Material,
        key: string,
        x: number,
        y: number,
        z: number,
        rx = 0,
        ry = 0,
        rz = 0
      ) => {
        if (rx !== 0) geo.rotateX(rx);
        if (ry !== 0) geo.rotateY(ry);
        if (rz !== 0) geo.rotateZ(rz);
        geo.translate(x, y, z);
        parts.push({ geo, mat, key });
      };

      // 1. Riveted Steel Underframe, Buffer Beams, Battery/Brake Cylinders & Detailed 2-Axle Wheel Bogies
      addP(new THREE.BoxGeometry(1.86, 0.24, len), darkTrimMat, 'dark', 0, 0.42, 0);
      addP(new THREE.BoxGeometry(1.94, 0.08, len + 0.04), darkTrimMat, 'dark', 0, 0.54, 0);
      // End buffer beams & couplers
      for (const endSign of [-1, 1]) {
        const ez = endSign * (len * 0.5 + 0.03);
        addP(new THREE.BoxGeometry(1.92, 0.26, 0.10), darkTrimMat, 'dark', 0, 0.42, ez);
        for (const bx of [-0.64, 0.64]) {
          addP(new THREE.CylinderGeometry(0.08, 0.10, 0.16, 8), darkTrimMat, 'dark', bx, 0.42, ez + endSign * 0.08, Math.PI / 2);
          addP(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 10), brassMat, 'brass', bx, 0.42, ez + endSign * 0.16, Math.PI / 2);
        }
      }
      // Under-slung air-brake reservoir tank & battery box
      addP(new THREE.CylinderGeometry(0.16, 0.16, 1.05, 10), darkTrimMat, 'dark', -0.42, 0.26, -0.35, Math.PI / 2);
      addP(new THREE.BoxGeometry(0.58, 0.24, 0.88), darkTrimMat, 'dark', 0.38, 0.27, 0.35);

      // 2 Detailed 2-Axle Railway Bogies per coach
      for (const bogieZ of [-len * 0.30, len * 0.30]) {
        addP(new THREE.BoxGeometry(1.62, 0.14, 1.38), darkTrimMat, 'dark', 0, 0.30, bogieZ);
        for (const side of [-1, 1]) {
          const sx = side * 0.78;
          // Bogie side equalizer frame + central bolster coil springs
          addP(new THREE.BoxGeometry(0.08, 0.16, 1.46), darkTrimMat, 'dark', sx, 0.28, bogieZ);
          addP(new THREE.CylinderGeometry(0.065, 0.065, 0.20, 8), brassMat, 'brass', sx * 0.96, 0.28, bogieZ - 0.10);
          addP(new THREE.CylinderGeometry(0.065, 0.065, 0.20, 8), brassMat, 'brass', sx * 0.96, 0.28, bogieZ + 0.10);
          for (const axleOff of [-0.48, 0.48]) {
            const wz = bogieZ + axleOff;
            // Flanged steel wheel + inner flange + outer axle journal box
            addP(new THREE.CylinderGeometry(0.28, 0.28, 0.11, 14), darkTrimMat, 'dark', side * 0.68, 0.24, wz, 0, 0, Math.PI / 2);
            addP(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 14), darkTrimMat, 'dark', side * 0.62, 0.24, wz, 0, 0, Math.PI / 2);
            addP(new THREE.BoxGeometry(0.12, 0.18, 0.18), darkTrimMat, 'dark', side * 0.84, 0.25, wz);
          }
        }
      }

      // 2. Lower Crimson Waist Paneling with Vertical Rib Pilasters, Belt Rail & Brass Waist Stripe
      const bodyLen = len - 0.14;
      addP(new THREE.BoxGeometry(1.90, 0.78, bodyLen), crimsonMat, 'crimson', 0, 0.94, 0);
      addP(new THREE.BoxGeometry(1.95, 0.09, bodyLen + 0.04), crimsonMat, 'crimson', 0, 1.34, 0);
      addP(new THREE.BoxGeometry(1.96, 0.04, bodyLen + 0.05), brassMat, 'brass', 0, 1.28, 0);

      // Vertical riveted paneling pilasters along the crimson lower hull
      const winCount = 5;
      const winBaySpan = (bodyLen - 0.96) / winCount;
      for (let p = 0; p <= winCount; p++) {
        const pz = -winCount * 0.5 * winBaySpan + p * winBaySpan;
        addP(new THREE.BoxGeometry(1.93, 0.76, 0.06), crimsonMat, 'crimson', 0, 0.94, pz);
      }

      // 3. Upper Cream Window Tier with True Recessed Dark Reflective Glass, 3D Mullions & Warm Interior Glow
      // Continuous upper letterboard frieze above windows
      addP(new THREE.BoxGeometry(1.90, 0.20, bodyLen), creamMat, 'cream', 0, 2.02, 0);
      addP(new THREE.BoxGeometry(1.94, 0.05, bodyLen + 0.04), woodTrimMat, 'wood', 0, 1.92, 0);

      // End vestibule corner bulkheads & recessed vestibule doors with boarding steps
      for (const endSign of [-1, 1]) {
        const cornerZ = endSign * (bodyLen * 0.5 - 0.24);
        addP(new THREE.BoxGeometry(1.90, 0.58, 0.48), creamMat, 'cream', 0, 1.63, cornerZ);
        // Vestibule door recessed in corner bay + upper door glass + brass grab rails + steel step
        addP(new THREE.BoxGeometry(1.82, 1.24, 0.34), woodTrimMat, 'wood', 0, 1.22, cornerZ);
        addP(new THREE.BoxGeometry(1.85, 0.46, 0.22), glassMat, 'glass', 0, 1.62, cornerZ);
        addP(new THREE.BoxGeometry(1.98, 0.05, 0.36), darkTrimMat, 'dark', 0, 0.34, cornerZ);
      }

      // Recessed dark reflective glass sheet (x = ±0.86, recessed 4cm inside outer cream pillars at x = ±0.95)
      addP(new THREE.BoxGeometry(1.72, 0.56, bodyLen - 0.92), glassMat, 'glass', 0, 1.63, 0);
      // Dark interior compartment depth core + warm ceiling lamp strip behind the glass
      addP(new THREE.BoxGeometry(1.44, 0.48, bodyLen - 1.02), interiorDarkMat, 'interiorDark', 0, 1.62, 0);
      addP(new THREE.BoxGeometry(0.45, 0.12, bodyLen - 1.15), interiorGlowMat, 'glow', 0, 1.82, 0);

      // Outer cream window pillars, 3D mahogany casement frames, arched transom bar, center mullion & draped interior curtains
      for (let w = 0; w <= winCount; w++) {
        const pillarZ = -winCount * 0.5 * winBaySpan + w * winBaySpan;
        addP(new THREE.BoxGeometry(1.90, 0.58, 0.15), creamMat, 'cream', 0, 1.63, pillarZ);
        if (w < winCount) {
          const wz = pillarZ + winBaySpan * 0.5;
          const winOpenW = winBaySpan - 0.15;
          // Projecting mahogany window sill & top transom bar
          addP(new THREE.BoxGeometry(1.95, 0.05, winOpenW + 0.06), woodTrimMat, 'wood', 0, 1.37, wz);
          addP(new THREE.BoxGeometry(1.80, 0.035, winOpenW), woodTrimMat, 'wood', 0, 1.76, wz);
          // Center vertical mullion bar + brass sash latch
          addP(new THREE.BoxGeometry(1.78, 0.54, 0.035), woodTrimMat, 'wood', 0, 1.63, wz);
          // Warm interior draped side curtains & passenger seat back silhouettes just inside the glass (x = ±0.81)
          addP(new THREE.BoxGeometry(1.62, 0.50, 0.11), interiorGlowMat, 'glow', 0, 1.63, wz - winOpenW * 0.34);
          addP(new THREE.BoxGeometry(1.62, 0.50, 0.11), interiorGlowMat, 'glow', 0, 1.63, wz + winOpenW * 0.34);
          addP(new THREE.BoxGeometry(1.58, 0.24, 0.10), woodTrimMat, 'wood', 0, 1.46, wz);
        }
      }

      // 4. Rounded Clerestory Roof with Ventilation Louvers, Cowls & Diamond Rooftop Pantograph
      // Cambered lower roof deck with rain-gutter eaves
      addP(
        new THREE.CylinderGeometry(0.98, 0.98, bodyLen + 0.12, 16, 1, false, 0, Math.PI),
        roofMat,
        'roof',
        0,
        2.08,
        0,
        Math.PI / 2,
        0,
        Math.PI / 2
      );
      addP(new THREE.BoxGeometry(2.00, 0.06, bodyLen + 0.14), darkTrimMat, 'dark', 0, 2.11, 0);

      // Raised Clerestory Monitor Roof Deck + Clerestory Transom Glass + Slatted Brass/Steel Ventilation Louvers
      const clereLen = bodyLen * 0.78;
      addP(new THREE.BoxGeometry(1.04, 0.24, clereLen), darkTrimMat, 'dark', 0, 2.96, 0);
      addP(new THREE.BoxGeometry(0.98, 0.16, clereLen - 0.16), glassMat, 'glass', 0, 2.97, 0);
      addP(new THREE.BoxGeometry(0.84, 0.12, clereLen - 0.24), interiorGlowMat, 'glow', 0, 2.96, 0);
      addP(
        new THREE.CylinderGeometry(0.55, 0.55, clereLen + 0.14, 12, 1, false, 0, Math.PI),
        roofMat,
        'roof',
        0,
        3.04,
        0,
        Math.PI / 2,
        0,
        Math.PI / 2
      );
      for (let lz = -clereLen * 0.42; lz <= clereLen * 0.42 + 0.01; lz += 0.52) {
        addP(new THREE.BoxGeometry(1.08, 0.18, 0.06), brassMat, 'brass', 0, 2.97, lz);
        addP(new THREE.BoxGeometry(1.07, 0.03, 0.36), darkTrimMat, 'dark', 0, 3.01, lz);
        addP(new THREE.BoxGeometry(1.07, 0.03, 0.36), darkTrimMat, 'dark', 0, 2.94, lz);
      }
      // Rooftop torpedo ventilator cowls
      for (const vz of [-clereLen * 0.32, 0, clereLen * 0.32]) {
        addP(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 8), darkTrimMat, 'dark', 0, 3.62, vz);
        addP(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 8), darkTrimMat, 'dark', 0, 3.70, vz);
      }

      // Accordion gangway bellows connecting coaches
      if (c < carCount - 1) {
        addP(new THREE.BoxGeometry(1.24, 1.56, 0.26), darkTrimMat, 'dark', 0, 1.32, -len * 0.5 - 0.08);
      }

      // 5. Front & Rear Driver Cab Windshields, Cowcatcher Pilot, Brass Headlamps & Diamond Pantograph
      if (c === 0 || c === carCount - 1) {
        const dirSign = c === 0 ? 1 : -1;
        const fz = dirSign * (bodyLen * 0.5 + 0.01);
        // 3-Pane Recessed Driver Cab Windshield + Brass Frame & Wipers + Warm Cab Glow
        addP(new THREE.BoxGeometry(1.52, 0.54, 0.08), woodTrimMat, 'wood', 0, 1.64, fz - dirSign * 0.02);
        addP(new THREE.BoxGeometry(1.42, 0.46, 0.06), glassMat, 'glass', 0, 1.64, fz);
        addP(new THREE.BoxGeometry(1.28, 0.40, 0.06), interiorGlowMat, 'glow', 0, 1.64, fz - dirSign * 0.04);
        addP(new THREE.BoxGeometry(0.05, 0.50, 0.09), brassMat, 'brass', -0.44, 1.64, fz + dirSign * 0.01);
        addP(new THREE.BoxGeometry(0.05, 0.50, 0.09), brassMat, 'brass', 0.44, 1.64, fz + dirSign * 0.01);

        // Central Brass Headlamp with Flared Bezel & Glowing Emissive Lens + Twin Brass Marker Lamps
        addP(new THREE.CylinderGeometry(0.20, 0.24, 0.24, 14), brassMat, 'brass', 0, 1.02, fz + dirSign * 0.10, Math.PI / 2);
        addP(new THREE.SphereGeometry(0.16, 12, 10), headlampLensMat, 'lens', 0, 1.02, fz + dirSign * 0.18);
        for (const mx of [-0.66, 0.66]) {
          addP(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 10), brassMat, 'brass', mx, 0.78, fz + dirSign * 0.06, Math.PI / 2);
          addP(new THREE.SphereGeometry(0.065, 8, 8), headlampLensMat, 'lens', mx, 0.78, fz + dirSign * 0.11);
        }

        // Illuminated Destination Roll-Sign Box above the cab windshield
        addP(new THREE.BoxGeometry(0.92, 0.18, 0.12), darkTrimMat, 'dark', 0, 2.02, fz + dirSign * 0.03);
        addP(new THREE.BoxGeometry(0.82, 0.12, 0.14), headlampLensMat, 'lens', 0, 2.02, fz + dirSign * 0.03);

        // Slatted steel cowcatcher / pilot grille beneath the front buffer beam
        addP(new THREE.BoxGeometry(1.68, 0.22, 0.18), darkTrimMat, 'dark', 0, 0.22, fz + dirSign * 0.10, dirSign * 0.35, 0, 0);

        // Detailed Diamond-Frame Rooftop Pantograph
        const pantoZ = -dirSign * 0.65;
        addP(new THREE.BoxGeometry(1.12, 0.07, 0.92), darkTrimMat, 'dark', 0, 3.60, pantoZ);
        for (const ix of [-0.46, 0.46]) {
          for (const iz of [-0.36, 0.36]) {
            addP(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), creamMat, 'cream', ix, 3.68, pantoZ + iz);
          }
          // Lower & upper diamond scissor arms
          addP(new THREE.BoxGeometry(0.04, 0.56, 0.04), darkTrimMat, 'dark', ix, 3.92, pantoZ - 0.18, 0.52, 0, 0);
          addP(new THREE.BoxGeometry(0.04, 0.56, 0.04), darkTrimMat, 'dark', ix, 3.92, pantoZ + 0.18, -0.52, 0, 0);
          addP(new THREE.BoxGeometry(0.035, 0.54, 0.035), darkTrimMat, 'dark', ix, 4.34, pantoZ - 0.18, -0.52, 0, 0);
          addP(new THREE.BoxGeometry(0.035, 0.54, 0.035), darkTrimMat, 'dark', ix, 4.34, pantoZ + 0.18, 0.52, 0, 0);
        }
        // Pantograph knee crossbar & top brass contact collector bow
        addP(new THREE.BoxGeometry(0.98, 0.04, 0.04), darkTrimMat, 'dark', 0, 4.14, pantoZ - 0.36);
        addP(new THREE.BoxGeometry(0.98, 0.04, 0.04), darkTrimMat, 'dark', 0, 4.14, pantoZ + 0.36);
        addP(new THREE.BoxGeometry(1.36, 0.05, 0.14), brassMat, 'brass', 0, 4.58, pantoZ);

        // Lead Vintage Locomotive Brass-Trimmed Smokestack Chimney & Steam Dome (emits steam puffs)
        if (c === 0) {
          addP(new THREE.CylinderGeometry(0.16, 0.13, 0.66, 12), darkTrimMat, 'dark', 0, 3.48, 1.55);
          addP(new THREE.CylinderGeometry(0.22, 0.17, 0.12, 12), brassMat, 'brass', 0, 3.82, 1.55);
          addP(new THREE.SphereGeometry(0.26, 12, 8), brassMat, 'brass', 0, 3.24, 0.62);
          addP(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), brassMat, 'brass', 0.24, 3.45, 0.62);
        }
      }

      buildMergedCarParts(parts, car, `SeaTrainCar_${c + 1}`);
      this.seaTrainCars.push(car);
      trainRoot.add(car);
    }

    // Animated Volumetric Noise-Eroded Steam Plumes (InstancedMesh billboard ring buffer)
    const puffCount = 48;
    const puffGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const puffLives = new Float32Array(puffCount).fill(1.0);
    const puffSeeds = new Float32Array(puffCount);
    for (let i = 0; i < puffCount; i++) {
      puffSeeds[i] = ((i * 1.718) % 6.28318);
    }
    this.trainSmokeLifeAttr = new THREE.InstancedBufferAttribute(puffLives, 1);
    this.trainSmokeLifeAttr.setUsage(THREE.DynamicDrawUsage);
    puffGeo.setAttribute('aPuffLife', this.trainSmokeLifeAttr);
    puffGeo.setAttribute('aPuffSeed', new THREE.InstancedBufferAttribute(puffSeeds, 1));

    this.trainSmokeMaterial = createGhibliTrainSteamMaterial();
    this.trainSmokeMesh = new THREE.InstancedMesh(puffGeo, this.trainSmokeMaterial, puffCount);
    this.trainSmokeMesh.name = 'GhibliTrainSteamPuffs';
    this.trainSmokeMesh.frustumCulled = false;
    this.trainSmokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trainSmokeMesh.renderOrder = 3;

    this.trainSmokePuffs = [];
    for (let i = 0; i < puffCount; i++) {
      this.trainSmokePuffs.push({
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 99,
        maxAge: 3.8,
        scale: 0.001
      });
    }
    trainRoot.add(this.trainSmokeMesh);

    this.scene.add(trainRoot);
    this.updateSeaTrain(0, 0);
  }

  private updateSeaTrain(elapsedTime: number, deltaTime = 0): void {
    if (!this.seaTrainCurve || this.seaTrainCars.length === 0) return;

    const speed = 0.016;
    const headU = 0.05 + ((elapsedTime * speed + 0.285) % 0.90);
    const carSpacingU = 0.0195;

    for (let i = 0; i < this.seaTrainCars.length; i++) {
      const car = this.seaTrainCars[i];
      const u = Math.max(0.004, Math.min(0.996, headU - i * carSpacingU));
      this.seaTrainCurve.getPointAt(u, this.tmpTrainPos);
      this.seaTrainCurve.getTangentAt(u, this.tmpTrainTan);
      car.position.copy(this.tmpTrainPos);
      car.lookAt(
        this.tmpTrainPos.x + this.tmpTrainTan.x,
        this.tmpTrainPos.y + this.tmpTrainTan.y,
        this.tmpTrainPos.z + this.tmpTrainTan.z
      );
    }

    if (this.trainSmokeMaterial) {
      this.trainSmokeMaterial.uniforms.uTime.value = elapsedTime;
    }

    // Update volumetric steam puffs trailing behind locomotive car 0
    if (this.trainSmokeMesh && this.trainSmokePuffs.length > 0 && this.seaTrainCars[0]) {
      const leadCar = this.seaTrainCars[0];
      leadCar.updateMatrixWorld(true);
      this.tmpChimneyWorld.copy(this.trainChimneyLocalPos).applyMatrix4(leadCar.matrixWorld);

      const windArr = this.currentConfig?.wind?.direction ?? [0.85, 0.0, 0.45];
      const windSpeed = this.currentConfig?.wind?.speed ?? 2.2;
      const wLen = Math.hypot(windArr[0], windArr[2] ?? windArr[1]) || 1;
      const wx = (windArr[0] / wLen) * (0.48 + windSpeed * 0.36);
      const wz = ((windArr[2] ?? windArr[1]) / wLen) * (0.48 + windSpeed * 0.36);

      const puffCount = this.trainSmokePuffs.length;
      if (deltaTime <= 0) {
        // Pre-seed initial steam plume behind the chimney on frame 0
        for (let i = 0; i < 20; i++) {
          const p = this.trainSmokePuffs[i];
          const age = i * 0.16;
          p.age = age;
          p.maxAge = 3.6;
          p.vx = wx - this.tmpTrainTan.x * 1.4;
          p.vy = 1.35;
          p.vz = wz - this.tmpTrainTan.z * 1.4;
          p.x = this.tmpChimneyWorld.x + p.vx * age;
          p.y = this.tmpChimneyWorld.y + p.vy * age;
          p.z = this.tmpChimneyWorld.z + p.vz * age;
          p.scale = 0.72 + age * 0.85;
        }
      } else {
        const dt = Math.min(Math.max(deltaTime, 0.001), 0.1);
        this.trainSmokeSpawnAccum += dt;
        const spawnInterval = 0.09;
        while (this.trainSmokeSpawnAccum >= spawnInterval) {
          this.trainSmokeSpawnAccum -= spawnInterval;
          const p = this.trainSmokePuffs[this.trainSmokeHead];
          this.trainSmokeHead = (this.trainSmokeHead + 1) % puffCount;
          const jitter = Math.sin(elapsedTime * 11.7 + this.trainSmokeHead * 1.9);
          const jitter2 = Math.cos(elapsedTime * 9.3 + this.trainSmokeHead * 2.7);
          p.x = this.tmpChimneyWorld.x + jitter * 0.08;
          p.y = this.tmpChimneyWorld.y + 0.05;
          p.z = this.tmpChimneyWorld.z + jitter2 * 0.08;
          p.vx = wx - this.tmpTrainTan.x * 0.9 + jitter * 0.25;
          p.vy = 1.45 + Math.abs(jitter2) * 0.35;
          p.vz = wz - this.tmpTrainTan.z * 0.9 + jitter2 * 0.25;
          p.age = 0;
          p.maxAge = 3.4 + Math.abs(jitter) * 0.8;
          p.scale = 0.68;
        }

        for (let i = 0; i < puffCount; i++) {
          const p = this.trainSmokePuffs[i];
          if (p.age < p.maxAge) {
            p.age += dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            p.vx += (wx - p.vx) * dt * 0.65;
            p.vz += (wz - p.vz) * dt * 0.65;
            p.vy = Math.max(0.42, p.vy - dt * 0.18);
          }
        }
      }

      for (let i = 0; i < puffCount; i++) {
        const p = this.trainSmokePuffs[i];
        const t = p.age / Math.max(0.01, p.maxAge);
        if (t >= 1.0 || !Number.isFinite(p.x)) {
          this.tmpPos.set(0, -100, 0);
          this.tmpScale.setScalar(0.0001);
          if (this.trainSmokeLifeAttr) this.trainSmokeLifeAttr.setX(i, 1.0);
        } else {
          const s = 0.68 + t * 2.55;
          this.tmpPos.set(p.x, p.y, p.z);
          this.tmpScale.setScalar(s);
          if (this.trainSmokeLifeAttr) this.trainSmokeLifeAttr.setX(i, t);
        }
        this.tmpQuat.identity();
        this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.trainSmokeMesh.setMatrixAt(i, this.tmpMat);
      }
      this.trainSmokeMesh.instanceMatrix.needsUpdate = true;
      if (this.trainSmokeLifeAttr) this.trainSmokeLifeAttr.needsUpdate = true;
    }
  }

  /**
   * Builds 3 white-sailed wooden coastal boats gently bobbing and drifting across the turquoise bay.
   */
  private buildCoastalSailboats(pbr: PbrSceneAssets): void {
    const riggingMat = new THREE.MeshStandardMaterial({
      color: '#3a342c',
      roughness: 0.72,
      metalness: 0.25
    });

    const boatSpecs = [
      { x: -34.0, z: -60.0, rotY: 0.48, scale: 1.22, phase: 0.4, speed: 0.22, radius: 3.4, hullColor: '#7a4b2a', trimColor: '#efe5d0', sailColor: '#f5eedc', pennantColor: '#b83830' },
      { x: 6.0, z: -72.0, rotY: -0.32, scale: 1.32, phase: 2.1, speed: 0.18, radius: 4.2, hullColor: '#243c5a', trimColor: '#e6d8be', sailColor: '#c46a3b', pennantColor: '#e6b84d' },
      { x: 42.0, z: -58.0, rotY: -0.68, scale: 1.18, phase: 4.0, speed: 0.25, radius: 3.1, hullColor: '#2e5854', trimColor: '#f2ead8', sailColor: '#e9dec4', pennantColor: '#3a7a9e' },
      // Mid-distance western cove sloop & distant bay ketches for atmospheric maritime depth
      { x: -78.0, z: -80.0, rotY: 0.84, scale: 1.16, phase: 1.3, speed: 0.20, radius: 3.8, hullColor: '#6d3028', trimColor: '#eadcc6', sailColor: '#d99652', pennantColor: '#f2ead8' },
      { x: -18.0, z: -128.0, rotY: -0.52, scale: 1.48, phase: 3.2, speed: 0.15, radius: 4.8, hullColor: '#4e3524', trimColor: '#d8ceb8', sailColor: '#f2ead8', pennantColor: '#b83830' },
      { x: 68.0, z: -142.0, rotY: 0.62, scale: 1.54, phase: 5.1, speed: 0.14, radius: 5.0, hullColor: '#2c4866', trimColor: '#efe5d0', sailColor: '#cb7a48', pennantColor: '#e6b84d' }
    ];

    const fleetGroup = new THREE.Group();
    fleetGroup.name = 'CoastalSailboatFleet';

    boatSpecs.forEach((spec, idx) => {
      const hullWoodMat = applyWorldSpaceWeathering(
        new THREE.MeshStandardMaterial({
          map: pbr.timberWood.map,
          color: spec.hullColor,
          normalMap: pbr.timberWood.normalMap,
          normalScale: new THREE.Vector2(1.2, 1.2),
          roughnessMap: pbr.timberWood.roughnessMap,
          roughness: 0.66
        }),
        {
          macroScale: 0.35,
          mossHeight: GHIBLI_SEA_LEVEL + 0.15,
          mossColor: '#315226',
          dampRoughness: 0.26,
          dirtTint: '#362618'
        }
      );
      const trimCreamMat = new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        color: spec.trimColor,
        roughness: 0.62
      });
      const sailMat = new THREE.MeshStandardMaterial({
        map: pbr.wovenCanvas.map,
        color: spec.sailColor,
        normalMap: pbr.wovenCanvas.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.86,
        side: THREE.DoubleSide
      });
      const boat = new THREE.Group();
      boat.name = `CoastalSailboat_${idx + 1}`;
      boat.scale.setScalar(spec.scale);

      const woodGeos: THREE.BufferGeometry[] = [];
      const creamGeos: THREE.BufferGeometry[] = [];
      const sailGeos: THREE.BufferGeometry[] = [];
      const rigGeos: THREE.BufferGeometry[] = [];

      // Sculpted double-ended wooden boat hull
      const hullGeo = new THREE.CylinderGeometry(0.95, 0.58, 4.6, 12, 4);
      hullGeo.rotateX(Math.PI / 2);
      hullGeo.scale(1.0, 0.52, 1.0);
      const hPos = hullGeo.attributes.position;
      for (let i = 0; i < hPos.count; i++) {
        const vx = hPos.getX(i);
        const vy = hPos.getY(i);
        const vz = hPos.getZ(i);
        const zNorm = vz / 2.3;
        const taper = Math.max(0.12, 1.0 - Math.pow(Math.abs(zNorm), 1.65) * 0.85);
        const sheer = Math.pow(zNorm, 2.0) * 0.18;
        hPos.setXYZ(i, vx * taper, (vy > 0 ? 0.22 : vy) + sheer, vz);
      }
      hullGeo.computeVertexNormals();
      hullGeo.translate(0, 0.12, 0);
      woodGeos.push(prepareForMerge(hullGeo));
      hullGeo.dispose();

      // Painted cream gunwale trim & cozy cabin trunk
      const gunwale = new THREE.BoxGeometry(1.56, 0.12, 3.6);
      gunwale.translate(0, 0.34, -0.1);
      creamGeos.push(prepareForMerge(gunwale));
      gunwale.dispose();

      const cabin = new THREE.BoxGeometry(1.08, 0.42, 1.45);
      cabin.translate(0, 0.52, 0.15);
      creamGeos.push(prepareForMerge(cabin));
      cabin.dispose();

      const cabinRoof = new THREE.BoxGeometry(1.16, 0.08, 1.56);
      cabinRoof.translate(0, 0.75, 0.15);
      woodGeos.push(prepareForMerge(cabinRoof));
      cabinRoof.dispose();

      // Tapered wooden mast, main boom, gaff spar & bowsprit
      const mast = new THREE.CylinderGeometry(0.04, 0.075, 6.2, 8);
      mast.translate(0, 3.2, 0.65);
      woodGeos.push(prepareForMerge(mast));
      mast.dispose();

      const boom = new THREE.CylinderGeometry(0.035, 0.045, 2.95, 6);
      boom.rotateX(Math.PI / 2);
      boom.rotateY(0.18);
      boom.translate(-0.26, 1.15, -0.78);
      woodGeos.push(prepareForMerge(boom));
      boom.dispose();

      const bowsprit = new THREE.CylinderGeometry(0.03, 0.05, 1.45, 6);
      bowsprit.rotateX(Math.PI * 0.42);
      bowsprit.translate(0, 0.52, 2.45);
      woodGeos.push(prepareForMerge(bowsprit));
      bowsprit.dispose();

      // Billowing curved white mainsail + triangular foresail jib
      const mainSail = new THREE.PlaneGeometry(2.55, 4.35, 8, 10);
      const msPos = mainSail.attributes.position;
      for (let i = 0; i < msPos.count; i++) {
        const sx = msPos.getX(i);
        const sy = msPos.getY(i);
        const u = (sx + 1.275) / 2.55;
        const v = (sy + 2.175) / 4.35;
        // Taper top of sail and curve belly outward in the sea breeze
        const widthTaper = 1.0 - v * 0.36;
        const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.38;
        msPos.setXYZ(i, belly, sy, (u * widthTaper - 0.5) * 2.55);
      }
      mainSail.computeVertexNormals();
      mainSail.rotateY(0.18);
      mainSail.translate(-0.22, 3.38, -0.62);
      sailGeos.push(prepareForMerge(mainSail));
      mainSail.dispose();

      const jibSail = new THREE.PlaneGeometry(1.55, 3.6, 6, 8);
      const jbPos = jibSail.attributes.position;
      for (let i = 0; i < jbPos.count; i++) {
        const sx = jbPos.getX(i);
        const sy = jbPos.getY(i);
        const u = (sx + 0.775) / 1.55;
        const v = (sy + 1.8) / 3.6;
        const triSpan = Math.max(0.04, 1.0 - v);
        const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.24;
        jbPos.setXYZ(i, belly, sy, (u * triSpan) * 1.55 - v * 0.65);
      }
      jibSail.computeVertexNormals();
      jibSail.rotateY(0.14);
      jibSail.translate(-0.08, 2.75, 1.38);
      sailGeos.push(prepareForMerge(jibSail));
      jibSail.dispose();

      // Standing mast rigging stays (forestay to bowsprit, backstay to stern, port/starboard shrouds)
      const addBoatStay = (a: [number, number, number], b: [number, number, number]) => {
        const va = new THREE.Vector3(...a);
        const vb = new THREE.Vector3(...b);
        const stayCurve = new THREE.LineCurve3(va, vb);
        const stayGeo = new THREE.TubeGeometry(stayCurve, 4, 0.011, 4, false);
        rigGeos.push(prepareForMerge(stayGeo));
        stayGeo.dispose();
      };
      addBoatStay([0, 6.05, 0.65], [0, 0.72, 3.0]);
      addBoatStay([0, 6.05, 0.65], [0, 0.42, -2.15]);
      addBoatStay([0, 5.4, 0.65], [-0.74, 0.36, 0.45]);
      addBoatStay([0, 5.4, 0.65], [0.74, 0.36, 0.45]);

      const attachB = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string) => {
        const merged = mergeGeometries(list, false);
        list.forEach((g) => g.dispose());
        if (merged) {
          const m = new THREE.Mesh(merged, mat);
          m.name = name;
          m.castShadow = true;
          m.receiveShadow = true;
          boat.add(m);
        }
      };
      attachB(woodGeos, hullWoodMat, `SailboatHull_${idx + 1}`);
      attachB(creamGeos, trimCreamMat, `SailboatTrim_${idx + 1}`);
      attachB(sailGeos, sailMat, `SailboatSails_${idx + 1}`);
      attachB(rigGeos, riggingMat, `SailboatRigging_${idx + 1}`);

      const distinctPennantMat = new THREE.MeshStandardMaterial({
        color: spec.pennantColor,
        roughness: 0.65,
        side: THREE.DoubleSide
      });
      const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.68, 4), distinctPennantMat);
      pennant.rotation.z = Math.PI / 2;
      pennant.position.set(-0.34, 6.26, 0.65);
      boat.add(pennant);

      const wakeMat = new THREE.MeshBasicMaterial({
        color: '#eef9ff',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const wakeRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.85, 24), wakeMat);
      wakeRing.rotation.x = -Math.PI / 2;
      wakeRing.scale.set(0.75, 1.65, 1.0);
      wakeRing.position.set(0, 0.06, -0.35);
      boat.add(wakeRing);

      fleetGroup.add(boat);
      this.sailboats.push({
        group: boat,
        wakeRing,
        baseX: spec.x,
        baseZ: spec.z,
        baseRotY: spec.rotY,
        phase: spec.phase,
        speed: spec.speed,
        radius: spec.radius
      });
    });

    this.scene.add(fleetGroup);
    this.updateSailboats(0);
  }

  private updateSailboats(elapsedTime: number): void {
    for (let i = 0; i < this.sailboats.length; i++) {
      const b = this.sailboats[i];
      const t = elapsedTime * b.speed + b.phase;
      const dx = Math.cos(t) * b.radius;
      const dz = Math.sin(t * 2.0) * (b.radius * 0.45);
      const bx = b.baseX + dx;
      const bz = b.baseZ + dz;

      const wave = getGhibliOceanWaveState(bx, bz, elapsedTime);
      const waveY = Number.isFinite(wave.y) ? wave.y : 0;
      const pitchX = (Number.isFinite(wave.slopeZ) ? wave.slopeZ * 0.35 : 0) + Math.cos(elapsedTime * 1.55 + b.phase * 0.8) * 0.032;
      const rollZ = (Number.isFinite(wave.slopeX) ? -wave.slopeX * 0.38 : 0) + Math.sin(elapsedTime * 1.35 + b.phase) * 0.055;
      const yawDrift = Math.sin(t) * 0.18;

      b.group.position.set(bx, GHIBLI_SEA_LEVEL + 0.04 + waveY, bz);
      b.group.rotation.set(pitchX, b.baseRotY + yawDrift, rollZ);

      if (b.wakeRing) {
        const pulse = 0.92 + 0.14 * Math.sin(elapsedTime * 2.2 + b.phase);
        b.wakeRing.scale.set(0.72 * pulse, 1.65 * pulse, 1.0);
        const wMat = b.wakeRing.material as THREE.MeshBasicMaterial;
        wMat.opacity = 0.24 + 0.14 * (0.5 + 0.5 * Math.sin(elapsedTime * 2.4 + b.phase));
      }
    }
  }

  private buildVillageAndBakery(
    pbr: PbrSceneAssets,
    _windDir2D: THREE.Vector2
  ): Array<{ x: number; y: number; z: number }> {
    const wallMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        color: '#e6d9c3',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(1.88, 1.88),
        roughnessMap: pbr.creamPlaster.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.creamPlaster.aoMap,
        aoMapIntensity: 0.96,
        vertexColors: true
      }),
      {
        macroScale: 0.28,
        mossHeight: 2.35,
        mossColor: '#48602c',
        dampRoughness: 0.56,
        dirtTint: '#4f3e2c'
      }
    );
    const terracottaMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.terracottaRoof.map,
        color: '#c98e76',
        normalMap: pbr.terracottaRoof.normalMap,
        normalScale: new THREE.Vector2(2.40, 2.40),
        roughnessMap: pbr.terracottaRoof.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.terracottaRoof.aoMap,
        aoMapIntensity: 1.0
      }),
      {
        macroScale: 0.30,
        mossHeight: -4.0,
        mossColor: '#4c682e',
        dampRoughness: 0.50,
        dirtTint: '#523a29'
      }
    );
    const tealRoofMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.tealRoof.map,
        color: '#7aa0a2',
        normalMap: pbr.tealRoof.normalMap,
        normalScale: new THREE.Vector2(2.35, 2.35),
        roughnessMap: pbr.tealRoof.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.tealRoof.aoMap,
        aoMapIntensity: 1.0
      }),
      {
        macroScale: 0.30,
        mossHeight: -4.0,
        mossColor: '#466634',
        dampRoughness: 0.50,
        dirtTint: '#3e4238'
      }
    );
    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.68, 1.68),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.94
      }),
      {
        macroScale: 0.24,
        mossHeight: 2.85,
        mossColor: '#42642c',
        dampRoughness: 0.38,
        dirtTint: '#4d4132'
      }
    );
    const woodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        color: '#c4a88a',
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.85, 1.85),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap,
        aoMapIntensity: 0.92
      }),
      {
        macroScale: 0.32,
        mossHeight: -4.0,
        mossColor: '#3f5a28',
        dampRoughness: 0.45,
        dirtTint: '#3d2c1e'
      }
    );
    // Deep dark reflective architectural glass panes over warm golden interior glow
    const windowGlassMat = new THREE.MeshStandardMaterial({
      color: '#081420',
      roughness: 0.06,
      metalness: 0.88,
      envMapIntensity: 2.6,
      transparent: true,
      opacity: 0.56
    });
    // Warm golden interior curtains & hearth light glowing softly through cottage panes
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffe0a3',
      emissive: new THREE.Color('#ff9d3b'),
      emissiveIntensity: 0.92,
      roughness: 0.72
    });
    this.cottageWindowGlowMat = windowGlowMat;
    const interiorRoomMat = new THREE.MeshStandardMaterial({
      color: '#1b110b',
      roughness: 0.94
    });
    const ironHingeMat = new THREE.MeshStandardMaterial({
      color: '#232830',
      roughness: 0.42,
      metalness: 0.68
    });
    const shutterMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        color: '#4e787e',
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 0.80,
        aoMap: pbr.timberWood.aoMap,
        aoMapIntensity: 0.92
      }),
      {
        macroScale: 0.35,
        mossHeight: -4.0,
        mossColor: '#3a5b32',
        dampRoughness: 0.52,
        dirtTint: '#2b4046'
      }
    );
    const sailCanvasMat = new THREE.MeshStandardMaterial({
      map: pbr.wovenCanvas.map,
      color: '#e8dec8',
      normalMap: pbr.wovenCanvas.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.92,
      side: THREE.DoubleSide
    });
    const strawMat = new THREE.MeshStandardMaterial({
      map: pbr.wovenCanvas.map,
      color: '#b8964e',
      normalMap: pbr.wovenCanvas.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.94
    });
    const flowerClusterMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.76
    });

    const buckets: Record<string, THREE.BufferGeometry[]> = {
      wall: [],
      terracotta: [],
      teal: [],
      stone: [],
      wood: [],
      glass: [],
      glow: [],
      interior: [],
      shutter: [],
      iron: [],
      canvas: [],
      straw: [],
      flowers: []
    };

    const addPart = (
      bucket: keyof typeof buckets,
      geo: THREE.BufferGeometry,
      localPos: [number, number, number],
      parentMat: THREE.Matrix4,
      localRot?: [number, number, number],
      vertexHexColor?: string
    ) => {
      const m = new THREE.Matrix4();
      if (localRot) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(localRot[0], localRot[1], localRot[2]));
        m.compose(new THREE.Vector3(localPos[0], localPos[1], localPos[2]), q, new THREE.Vector3(1, 1, 1));
      } else {
        m.makeTranslation(localPos[0], localPos[1], localPos[2]);
      }
      if (geo.type === 'BoxGeometry') {
        const params = (geo as THREE.BoxGeometry).parameters;
        if (bucket === 'stone') {
          scaleGeometryUvs(
            geo,
            Math.max(0.28, Math.max(params.width, params.depth) * 0.36),
            Math.max(0.18, params.height * 0.36)
          );
        } else if (bucket === 'wood') {
          scaleGeometryUvs(
            geo,
            Math.max(0.45, Math.max(params.width, params.depth) * 0.65),
            Math.max(0.45, params.height * 0.65)
          );
        } else if (bucket === 'wall') {
          scaleGeometryUvs(
            geo,
            Math.max(0.8, Math.max(params.width, params.depth) * 0.45),
            Math.max(0.6, params.height * 0.45)
          );
        }
      }
      const worldMat = new THREE.Matrix4().multiplyMatrices(parentMat, m);
      const prepared = prepareForMerge(geo, worldMat, bucket === 'wall' || bucket === 'flowers');
      if (bucket === 'flowers' && vertexHexColor) {
        const cAttr = prepared.attributes.color;
        const col = new THREE.Color(vertexHexColor);
        for (let vi = 0; vi < cAttr.count; vi++) {
          cAttr.setXYZ(vi, col.r, col.g, col.b);
        }
        cAttr.needsUpdate = true;
      }
      buckets[bucket].push(prepared);
      geo.dispose();
    };

    /**
     * Photorealistic architectural casement window with:
     * - Chiseled stone lintel & projecting stone sill with corbel brackets
     * - Deep timber casement reveal
     * - Recessed dark reflective glass pane (metalness: 0.8, roughness: 0.15)
     * - Warm interior lit draped curtains & valance peeking behind the glass
     * - 3D wooden muntin bars & central mullion
     * - Open louvered shutters with angled slats & black wrought-iron strap hinges
     */
    const addFramedWindow = (
      localPos: [number, number, number],
      winW: number,
      winH: number,
      face: 'front' | 'back' | 'left' | 'right',
      parentMat: THREE.Matrix4,
      withShutters = false
    ) => {
      const rotY =
        face === 'front' ? 0 :
          face === 'back' ? Math.PI :
            face === 'left' ? Math.PI * 0.5 : -Math.PI * 0.5;
      const wMat = new THREE.Matrix4().multiplyMatrices(
        parentMat,
        new THREE.Matrix4().compose(
          new THREE.Vector3(localPos[0], localPos[1], localPos[2]),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
          new THREE.Vector3(1, 1, 1)
        )
      );

      const ft = 0.085;
      const revealD = 0.22;

      // 1. Chiseled stone lintel block above window + projecting stone sill & corbel brackets below
      addPart('stone', new THREE.BoxGeometry(winW + ft * 3.0, 0.15, 0.21), [0, winH * 0.5 + ft * 1.15, -0.05], wMat);
      addPart('stone', new THREE.BoxGeometry(winW + ft * 3.4, 0.12, 0.26), [0, -winH * 0.5 - ft * 0.55, -0.075], wMat);
      addPart('stone', new THREE.BoxGeometry(0.10, 0.13, 0.16), [-winW * 0.36, -winH * 0.5 - ft * 1.55, -0.045], wMat);
      addPart('stone', new THREE.BoxGeometry(0.10, 0.13, 0.16), [winW * 0.36, -winH * 0.5 - ft * 1.55, -0.045], wMat);

      // 2. Deep timber casement frame reveal
      addPart('wood', new THREE.BoxGeometry(winW + ft * 2.2, ft, revealD), [0, winH * 0.5 + ft * 0.35, -0.035], wMat);
      addPart('wood', new THREE.BoxGeometry(ft, winH + ft * 0.5, revealD), [-winW * 0.5 - ft * 0.35, 0, -0.035], wMat);
      addPart('wood', new THREE.BoxGeometry(ft, winH + ft * 0.5, revealD), [winW * 0.5 + ft * 0.35, 0, -0.035], wMat);

      // 3. Deep dark interior room backing + subtle side curtains BEHIND crisp reflective glass (-Z is outward)
      addPart('interior', new THREE.BoxGeometry(winW * 0.92, winH * 0.92, 0.02), [0, 0, 0.085], wMat);
      const curtW = winW * 0.19;
      addPart('glow', new THREE.BoxGeometry(curtW, winH * 0.84, 0.02), [-winW * 0.35, 0, 0.058], wMat);
      addPart('glow', new THREE.BoxGeometry(curtW, winH * 0.84, 0.02), [winW * 0.35, 0, 0.058], wMat);
      addPart('glow', new THREE.BoxGeometry(winW * 0.86, winH * 0.11, 0.02), [0, winH * 0.38, 0.058], wMat);
      addPart('glass', new THREE.BoxGeometry(winW * 0.94, winH * 0.94, 0.018), [0, 0, 0.020], wMat);

      // 4. Projecting 3D wooden muntin bars & central casement mullion in front of the glass
      addPart('wood', new THREE.BoxGeometry(0.048, winH, 0.085), [0, 0, -0.012], wMat);
      addPart('wood', new THREE.BoxGeometry(winW, 0.042, 0.08), [0, winH * 0.14, -0.010], wMat);
      addPart('wood', new THREE.BoxGeometry(winW, 0.038, 0.075), [0, -winH * 0.20, -0.010], wMat);
      if (winW > 1.05) {
        addPart('wood', new THREE.BoxGeometry(0.038, winH, 0.075), [-winW * 0.26, 0, -0.010], wMat);
        addPart('wood', new THREE.BoxGeometry(0.038, winH, 0.075), [winW * 0.26, 0, -0.010], wMat);
      }

      // 5. Open louvered shutters with angled 3D louver slats & black wrought-iron strap hinges
      if (withShutters) {
        const shW = winW * 0.40;
        for (const side of [-1, 1]) {
          const sx = side * (winW * 0.5 + ft + shW * 0.5);
          // Outer shutter frame panel
          addPart('shutter', new THREE.BoxGeometry(shW, winH + 0.04, 0.048), [sx, 0, -0.032], wMat);
          // 5 angled horizontal louver slats
          for (let sl = -2; sl <= 2; sl++) {
            addPart(
              'shutter',
              new THREE.BoxGeometry(shW * 0.84, 0.042, 0.068),
              [sx, sl * (winH * 0.17), -0.038],
              wMat,
              [0.38, 0, 0]
            );
          }
          // Wrought-iron strap hinges & S-hook shutter dog
          const hingeX = side * (winW * 0.5 + ft + shW * 0.24);
          addPart('iron', new THREE.BoxGeometry(shW * 0.56, 0.038, 0.068), [hingeX, winH * 0.34, -0.038], wMat);
          addPart('iron', new THREE.BoxGeometry(shW * 0.56, 0.038, 0.068), [hingeX, -winH * 0.34, -0.038], wMat);
          addPart('iron', new THREE.BoxGeometry(0.04, 0.09, 0.072), [sx + side * shW * 0.35, -winH * 0.42, -0.038], wMat);
        }
      }
    };

    const addRoofBargeboardsAndRafters = (
      rw: number,
      rh: number,
      rd: number,
      roofY: number,
      roofType: 'gable' | 'hip',
      parentMat: THREE.Matrix4,
      isDormer = false,
      roofBucket: 'terracotta' | 'teal' = 'terracotta'
    ) => {
      if (roofType === 'gable') {
        const slopeAng = Math.atan2(rh, rw * 0.5);
        const slopeLen = Math.hypot(rw * 0.5, rh) + 0.18;
        const boardH = isDormer ? 0.12 : 0.19;
        const boardD = isDormer ? 0.09 : 0.14;
        // Front & back gable bargeboards + soffit fascia + timber ridge beam + 3D overlapping barrel ridge cap tiles
        for (const gz of [-rd * 0.5 + 0.03, rd * 0.5 - 0.03]) {
          addPart('wood', new THREE.BoxGeometry(slopeLen, boardH, boardD), [-rw * 0.25, roofY + rh * 0.5 - 0.04, gz], parentMat, [0, 0, slopeAng]);
          addPart('wood', new THREE.BoxGeometry(slopeLen, boardH, boardD), [rw * 0.25, roofY + rh * 0.5 - 0.04, gz], parentMat, [0, 0, -slopeAng]);
        }
        addPart('wood', new THREE.BoxGeometry(0.16, 0.18, rd + 0.22), [0, roofY + rh + 0.02, 0], parentMat);
        const ridgeStep = isDormer ? 0.26 : 0.32;
        const capR = isDormer ? 0.09 : 0.125;
        for (let rz = -rd * 0.5 + 0.14; rz <= rd * 0.5 - 0.10; rz += ridgeStep) {
          addPart(
            roofBucket,
            new THREE.CylinderGeometry(capR * 0.88, capR, ridgeStep + 0.08, 8, 1, false, -Math.PI * 0.5, Math.PI),
            [0, roofY + rh + 0.07, rz],
            parentMat,
            [Math.PI * 0.5, 0, 0]
          );
        }
        if (!isDormer) {
          addPart('wood', new THREE.BoxGeometry(0.11, 0.42, 0.11), [0, roofY + rh + 0.20, -rd * 0.5 + 0.04], parentMat);
          // Deep modeled timber under-eave fascia & thicker exposed rafter tails beneath both eaves + 3D eave tile caps
          addPart('wood', new THREE.BoxGeometry(0.14, 0.16, rd + 0.06), [-rw * 0.5 + 0.10, roofY - 0.04, 0], parentMat);
          addPart('wood', new THREE.BoxGeometry(0.14, 0.16, rd + 0.06), [rw * 0.5 - 0.10, roofY - 0.04, 0], parentMat);
          for (let rz = -rd * 0.45; rz <= rd * 0.45 + 0.01; rz += 0.56) {
            addPart('wood', new THREE.BoxGeometry(0.52, 0.11, 0.095), [-rw * 0.5 + 0.16, roofY - 0.05, rz], parentMat, [0, 0, slopeAng]);
            addPart('wood', new THREE.BoxGeometry(0.52, 0.11, 0.095), [rw * 0.5 - 0.16, roofY - 0.05, rz], parentMat, [0, 0, -slopeAng]);
          }
          for (let rz = -rd * 0.46; rz <= rd * 0.46 + 0.01; rz += 0.34) {
            addPart(roofBucket, new THREE.CylinderGeometry(0.08, 0.095, 0.24, 6), [-rw * 0.5 + 0.06, roofY + 0.03, rz], parentMat, [0, 0, Math.PI * 0.5 - slopeAng]);
            addPart(roofBucket, new THREE.CylinderGeometry(0.08, 0.095, 0.24, 6), [rw * 0.5 - 0.06, roofY + 0.03, rz], parentMat, [0, 0, -Math.PI * 0.5 + slopeAng]);
          }
        }
      } else {
        // Hip roof 3D modeled ridge cap tiles + 4 diagonal hip seam cap tiles + deep eave fascia & exposed rafter tails
        const ridgeHalf = Math.max(0.2, (rw - rd * 0.55) * 0.5);
        for (let rx = -ridgeHalf + 0.12; rx <= ridgeHalf - 0.10; rx += 0.30) {
          addPart(
            roofBucket,
            new THREE.CylinderGeometry(0.105, 0.12, 0.36, 8, 1, false, -Math.PI * 0.5, Math.PI),
            [rx, roofY + rh + 0.06, 0],
            parentMat,
            [0, 0, Math.PI * 0.5]
          );
        }
        // 4 Hip seam cap tile runs from each roof corner up to ridge ends
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const p0 = new THREE.Vector3(sx * rw * 0.5, roofY, sz * rd * 0.5);
            const p1 = new THREE.Vector3(sx * ridgeHalf, roofY + rh, 0);
            const hipSteps = 6;
            for (let hs = 0; hs < hipSteps; hs++) {
              const t = (hs + 0.5) / hipSteps;
              const hp = p0.clone().lerp(p1, t);
              const dir = p1.clone().sub(p0).normalize();
              const yaw = Math.atan2(dir.x, dir.z);
              const pitch = Math.asin(dir.y);
              addPart(roofBucket, new THREE.CylinderGeometry(0.085, 0.105, 0.36, 7), [hp.x, hp.y + 0.04, hp.z], parentMat, [Math.PI * 0.5 - pitch, yaw, 0]);
            }
          }
        }
        addPart('wood', new THREE.BoxGeometry(0.14, 0.14, rd + 0.04), [-rw * 0.5 + 0.10, roofY - 0.04, 0], parentMat);
        addPart('wood', new THREE.BoxGeometry(0.14, 0.14, rd + 0.04), [rw * 0.5 - 0.10, roofY - 0.04, 0], parentMat);
        addPart('wood', new THREE.BoxGeometry(rw + 0.04, 0.14, 0.14), [0, roofY - 0.04, -rd * 0.5 + 0.10], parentMat);
        addPart('wood', new THREE.BoxGeometry(rw + 0.04, 0.14, 0.14), [0, roofY - 0.04, rd * 0.5 - 0.10], parentMat);
        for (let rz = -rd * 0.43; rz <= rd * 0.43 + 0.01; rz += 0.58) {
          addPart('wood', new THREE.BoxGeometry(0.46, 0.10, 0.09), [-rw * 0.5 + 0.14, roofY - 0.04, rz], parentMat, [0, 0, 0.52]);
          addPart('wood', new THREE.BoxGeometry(0.46, 0.10, 0.09), [rw * 0.5 - 0.14, roofY - 0.04, rz], parentMat, [0, 0, -0.52]);
        }
        for (let rx = -rw * 0.43; rx <= rw * 0.43 + 0.01; rx += 0.58) {
          addPart('wood', new THREE.BoxGeometry(0.09, 0.10, 0.46), [rx, roofY - 0.04, -rd * 0.5 + 0.14], parentMat, [-0.52, 0, 0]);
          addPart('wood', new THREE.BoxGeometry(0.09, 0.10, 0.46), [rx, roofY - 0.04, rd * 0.5 - 0.14], parentMat, [0.52, 0, 0]);
        }
      }
    };

    const addChimneyPot = (cx: number, topY: number, cz: number, parentMat: THREE.Matrix4) => {
      addPart('terracotta', new THREE.CylinderGeometry(0.13, 0.16, 0.44, 10), [cx, topY + 0.22, cz], parentMat);
      addPart('terracotta', new THREE.CylinderGeometry(0.17, 0.15, 0.08, 10), [cx, topY + 0.42, cz], parentMat);
    };

    const chimneyPositions: Array<{ x: number; y: number; z: number }> = [];

    // -------------------------------------------------------------------------
    // 1. Hero Ghibli Windmill Bakery at (12.5, -10.5)
    // -------------------------------------------------------------------------
    {
      const bx = 12.5;
      const bz = -10.5;
      const by = getGhibliValleyHeight(bx, bz) - 0.15;
      const bakeryRot = 2.24;
      const bakeryMat = new THREE.Matrix4().compose(
        new THREE.Vector3(bx, by, bz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bakeryRot, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      this.exclusionCircles.push({ x: bx, z: bz, r: 6.4 });
      this.exclusionCircles.push({ x: bx - 4.1, z: bz - 1.8, r: 2.8 });

      const w = 5.6;
      const h = 4.6;
      const d = 4.6;
      this.contactAoSpots.push({ x: bx, z: bz, rx: 4.3, rz: 3.8, rotY: bakeryRot, strength: 0.52 });

      // Carved stone plinth + beveled water-table cap molding + corner quoin blocks
      addPart('stone', new THREE.BoxGeometry(6.2, 1.5, 5.2), [0, -0.35, 0], bakeryMat);
      addPart('stone', new THREE.BoxGeometry(6.38, 0.16, 5.38), [0, 0.41, 0], bakeryMat);
      for (const qx of [-w * 0.5, w * 0.5]) {
        for (const qz of [-d * 0.5, d * 0.5]) {
          for (let qy = 0.72; qy <= 2.32; qy += 0.52) {
            addPart('stone', new THREE.BoxGeometry(0.32, 0.24, 0.32), [qx, qy, qz], bakeryMat);
          }
        }
      }

      // Main 2-story bakery cream stucco body with baked bottom/eave Contact AO
      const bodyGeo = applyVerticalAoColor(new THREE.BoxGeometry(w, h, d, 1, 4, 1), -h * 0.5, h * 0.5, 0.72, 1.0);
      addPart('wall', bodyGeo, [0, h * 0.5 + 0.4, 0], bakeryMat);

      // Half-timber framing beams + diagonal gable braces matching reference
      for (const cx of [-w * 0.5, 0, w * 0.5]) {
        for (const cz of [-d * 0.5, d * 0.5]) {
          addPart('wood', new THREE.BoxGeometry(0.22, h, 0.22), [cx, h * 0.5 + 0.4, cz], bakeryMat);
        }
      }
      addPart('wood', new THREE.BoxGeometry(w + 0.2, 0.22, d + 0.2), [0, 2.7, 0], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.20, 0.20, d + 0.2), [-w * 0.5, 4.95, 0], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.20, 0.20, d + 0.2), [w * 0.5, 4.95, 0], bakeryMat);

      // Steep terracotta barrel-tile gable roof with deep modeled overhang, bargeboards & exposed rafter tails
      addPart('terracotta', createGableRoofGeometry(w + 1.08, 2.55, d + 1.08), [0, h + 0.34, 0], bakeryMat);
      addRoofBargeboardsAndRafters(w + 1.08, 2.55, d + 1.08, h + 0.34, 'gable', bakeryMat, false);

      // Cozy dormer window facing front (-Z local)
      const dormerWall = applyVerticalAoColor(new THREE.BoxGeometry(1.3, 1.05, 1.1), -0.52, 0.52, 0.78, 1.0);
      addPart('wall', dormerWall, [-1.1, h + 1.1, -1.2], bakeryMat);
      addPart('terracotta', createGableRoofGeometry(1.55, 0.65, 1.3), [-1.1, h + 1.62, -1.2], bakeryMat);
      addRoofBargeboardsAndRafters(1.55, 0.65, 1.3, h + 1.62, 'gable', new THREE.Matrix4().multiplyMatrices(bakeryMat, new THREE.Matrix4().makeTranslation(-1.1, 0, -1.2)), true);
      addFramedWindow([-1.1, h + 1.08, -1.76], 0.64, 0.54, 'front', bakeryMat);

      // Shopfront timber awning + framed wooden door + 4-step stone garden stairs + framed multi-pane windows
      addPart('wood', new THREE.BoxGeometry(3.5, 0.14, 1.35), [0.3, 2.45, -d * 0.5 - 0.65], bakeryMat, [0.22, 0, 0]);
      addPart('wood', new THREE.BoxGeometry(0.14, 2.1, 0.14), [-1.25, 1.4, -d * 0.5 - 1.15], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.14, 2.1, 0.14), [1.85, 1.4, -d * 0.5 - 1.15], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(1.02, 1.95, 0.12), [-0.85, 1.38, -d * 0.5 - 0.04], bakeryMat);
      for (let st = 0; st < 4; st++) {
        addPart('stone', new THREE.BoxGeometry(1.65 - st * 0.06, 0.16, 0.34), [-0.85, 0.40 - st * 0.13, -d * 0.5 - 0.25 - st * 0.30], bakeryMat);
      }
      addPart('stone', new THREE.BoxGeometry(0.22, 0.58, 1.15), [-1.72, 0.26, -d * 0.5 - 0.68], bakeryMat);
      addPart('stone', new THREE.BoxGeometry(0.22, 0.58, 1.15), [0.02, 0.26, -d * 0.5 - 0.68], bakeryMat);
      addPart('glow', new THREE.BoxGeometry(0.40, 0.46, 0.03), [-0.85, 1.75, -d * 0.5 - 0.075], bakeryMat);
      addPart('glass', new THREE.BoxGeometry(0.46, 0.52, 0.025), [-0.85, 1.75, -d * 0.5 - 0.10], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.035, 0.52, 0.04), [-0.85, 1.75, -d * 0.5 - 0.11], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.46, 0.035, 0.04), [-0.85, 1.75, -d * 0.5 - 0.11], bakeryMat);

      addFramedWindow([1.05, 1.58, -d * 0.5 - 0.04], 1.35, 1.05, 'front', bakeryMat, false);
      addFramedWindow([-1.15, 3.68, -d * 0.5 - 0.04], 0.92, 0.82, 'front', bakeryMat, true);
      addFramedWindow([1.15, 3.68, -d * 0.5 - 0.04], 0.92, 0.82, 'front', bakeryMat, true);
      addFramedWindow([-w * 0.5 - 0.04, 1.65, 0.0], 1.1, 0.92, 'left', bakeryMat, true);
      addFramedWindow([-w * 0.5 - 0.04, 3.65, 0.0], 0.92, 0.82, 'left', bakeryMat, true);
      addFramedWindow([0.0, 1.65, d * 0.5 + 0.04], 1.05, 0.86, 'back', bakeryMat, true);
      addFramedWindow([0.0, 3.65, d * 0.5 + 0.04], 0.92, 0.80, 'back', bakeryMat, false);

      // Lush botanical flower boxes under bakery windows (irregular leafy tufts + small wildflower clusters)
      const floralPalette = ['#d85a7f', '#f4c852', '#f7f1e3', '#e07254', '#c95c8c'];
      for (const fbx of [-1.15, 1.15]) {
        addPart('wood', new THREE.BoxGeometry(1.25, 0.22, 0.32), [fbx, 3.06, -d * 0.5 - 0.18], bakeryMat);
        for (let b = -4; b <= 4; b++) {
          const bx = fbx + b * 0.12;
          const bzOff = (b % 2) * 0.04;
          addPart('flowers', new THREE.DodecahedronGeometry(0.08, 0), [bx, 3.19, -d * 0.5 - 0.18 + bzOff], bakeryMat, [b * 0.5, b * 0.7, 0], '#3b6e28');
          addPart('flowers', new THREE.DodecahedronGeometry(0.055, 0), [bx + (b % 2) * 0.03, 3.25 + (b % 2) * 0.03, -d * 0.5 - 0.19 - bzOff], bakeryMat, [b * 0.4, b * 0.9, 0], floralPalette[Math.abs(b) % floralPalette.length]);
        }
      }

      // Stone bakery chimney + twin terracotta chimney pots
      addPart('stone', new THREE.BoxGeometry(0.85, 3.4, 0.85), [1.9, h + 1.8, 1.3], bakeryMat);
      addPart('stone', new THREE.BoxGeometry(1.05, 0.22, 1.05), [1.9, h + 3.55, 1.3], bakeryMat);
      addChimneyPot(1.74, h + 3.66, 1.3, bakeryMat);
      addChimneyPot(2.06, h + 3.66, 1.3, bakeryMat);
      const chimLocal = new THREE.Vector3(1.9, h + 4.05, 1.3).applyMatrix4(bakeryMat);
      chimneyPositions.push({ x: chimLocal.x, y: chimLocal.y, z: chimLocal.z });

      // Full Tapered Weathered Stone Masonry Windmill Tower + Corbel Ring + Conical Terracotta Barrel-Tile Roof
      const towerLocalX = 3.95;
      const towerLocalZ = -2.1;
      const towerWorld = new THREE.Vector3(towerLocalX, 0, towerLocalZ).applyMatrix4(bakeryMat);
      this.contactAoSpots.push({ x: towerWorld.x, z: towerWorld.z, rx: 2.8, rz: 2.8, rotY: 0, strength: 0.58 });

      const towerCyl = scaleGeometryUvs(new THREE.CylinderGeometry(1.26, 1.92, 9.6, 18, 4), 2.4, 2.2);
      addPart('stone', towerCyl, [towerLocalX, 4.3, towerLocalZ], bakeryMat);
      addPart('stone', new THREE.CylinderGeometry(2.05, 2.15, 0.65, 18), [towerLocalX, 0.10, towerLocalZ], bakeryMat);
      for (let cb = 0; cb < 12; cb++) {
        const cAng = (cb / 12) * Math.PI * 2;
        addPart('stone', new THREE.BoxGeometry(0.18, 0.28, 0.24), [towerLocalX + Math.cos(cAng) * 1.30, 8.74, towerLocalZ + Math.sin(cAng) * 1.30], bakeryMat, [0, -cAng, 0]);
      }
      addFramedWindow([towerLocalX, 5.2, towerLocalZ - 1.56], 0.50, 0.68, 'front', bakeryMat, false);
      addPart('wood', new THREE.CylinderGeometry(1.36, 1.36, 0.28, 16), [towerLocalX, 8.95, towerLocalZ], bakeryMat);
      const coneGeo = scaleGeometryUvs(new THREE.ConeGeometry(1.68, 2.45, 18), 4.2, 1.5);
      addPart('terracotta', coneGeo, [towerLocalX, 10.25, towerLocalZ], bakeryMat);

      // Rotating 4-Sail Windmill Hub mounted to tower facing forward (-Z local) with bowsprit spindle & tension stays
      const hubWorld = new THREE.Vector3(towerLocalX, 8.45, towerLocalZ - 1.48).applyMatrix4(bakeryMat);
      this.windmillSails = new THREE.Group();
      this.windmillSails.name = 'WindmillSails';
      this.windmillSails.position.copy(hubWorld);
      this.windmillSails.rotation.y = bakeryRot;

      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.72, 10), woodMat);
      hubCap.rotation.x = Math.PI / 2;
      hubCap.castShadow = true;
      this.windmillSails.add(hubCap);

      // Protruding central windshaft spindle nose supporting diagonal sail rigging cables
      const spindlePole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.10, 1.35, 8), woodMat);
      spindlePole.rotation.x = Math.PI / 2;
      spindlePole.position.z = -0.68;
      spindlePole.castShadow = true;
      this.windmillSails.add(spindlePole);

      const sailTimberGeos: THREE.BufferGeometry[] = [];
      const sailClothGeos: THREE.BufferGeometry[] = [];
      const sailRigGeos: THREE.BufferGeometry[] = [];
      for (let arm = 0; arm < 4; arm++) {
        const armAngle = (arm * Math.PI) / 2 + 0.35;
        const armMat = new THREE.Matrix4().makeRotationZ(armAngle);

        const spar = new THREE.BoxGeometry(0.16, 4.4, 0.14);
        spar.translate(0, 2.2, 0);
        sailTimberGeos.push(prepareForMerge(spar, armMat));
        spar.dispose();

        const outerRail = new THREE.BoxGeometry(0.08, 3.3, 0.08);
        outerRail.translate(0.95, 2.65, 0.05);
        sailTimberGeos.push(prepareForMerge(outerRail, armMat));
        outerRail.dispose();

        for (let r = 1.1; r <= 4.25; r += 0.78) {
          const rung = new THREE.BoxGeometry(1.02, 0.075, 0.09);
          rung.translate(0.48, r, 0.02);
          sailTimberGeos.push(prepareForMerge(rung, armMat));
          rung.dispose();
        }

        // Visibly cambered woven linen sailcloth stretched across the wooden lattice ribs
        const cloth = new THREE.PlaneGeometry(0.94, 3.25, 6, 10);
        const cPos = cloth.attributes.position;
        for (let vi = 0; vi < cPos.count; vi++) {
          const cx = cPos.getX(vi);
          const cy = cPos.getY(vi);
          const u = (cx + 0.47) / 0.94;
          const v = (cy + 1.625) / 3.25;
          const billow = Math.sin(u * Math.PI) * 0.13 + Math.sin(v * Math.PI * 5.0) * 0.022;
          cPos.setZ(vi, -billow);
        }
        cloth.computeVertexNormals();
        cloth.rotateY(0.18);
        cloth.translate(0.52, 2.65, -0.025);
        sailClothGeos.push(prepareForMerge(cloth, armMat));
        cloth.dispose();

        // Diagonal iron rigging stays from protruding windshaft nose to sail spar tip & cross-stay to next arm
        const tipLocal = new THREE.Vector3(0.0, 4.15, 0.0).applyMatrix4(armMat);
        const stayCurve = new THREE.LineCurve3(new THREE.Vector3(0, 0, -1.28), tipLocal);
        const stayGeo = new THREE.TubeGeometry(stayCurve, 4, 0.014, 4, false);
        sailRigGeos.push(prepareForMerge(stayGeo));
        stayGeo.dispose();

        const nextArmMat = new THREE.Matrix4().makeRotationZ(armAngle + Math.PI / 2);
        const nextTipLocal = new THREE.Vector3(0.0, 3.65, 0.0).applyMatrix4(nextArmMat);
        const rimTipLocal = new THREE.Vector3(0.0, 3.65, 0.0).applyMatrix4(armMat);
        const crossGeo = new THREE.TubeGeometry(new THREE.LineCurve3(rimTipLocal, nextTipLocal), 4, 0.011, 4, false);
        sailRigGeos.push(prepareForMerge(crossGeo));
        crossGeo.dispose();
      }
      const mergedTimber = mergeGeometries(sailTimberGeos, false);
      sailTimberGeos.forEach((g) => g.dispose());
      if (mergedTimber) {
        const m = new THREE.Mesh(mergedTimber, woodMat);
        m.castShadow = true;
        this.windmillSails.add(m);
      }

      const mergedCloth = mergeGeometries(sailClothGeos, false);
      sailClothGeos.forEach((g) => g.dispose());
      if (mergedCloth) {
        const m = new THREE.Mesh(mergedCloth, sailCanvasMat);
        m.castShadow = true;
        m.receiveShadow = true;
        this.windmillSails.add(m);
      }

      const mergedSailRig = mergeGeometries(sailRigGeos, false);
      sailRigGeos.forEach((g) => g.dispose());
      if (mergedSailRig) {
        const m = new THREE.Mesh(mergedSailRig, ironHingeMat);
        m.castShadow = true;
        this.windmillSails.add(m);
      }

      this.scene.add(this.windmillSails);
    }

    // -------------------------------------------------------------------------
    // 1B. Bakery Terrace Cafe Tables with Parasols, Warm Lanterns, Flower Cart & Wooden Barrels
    // -------------------------------------------------------------------------
    {
      const cafeSpots: Array<[number, number, number]> = [
        [3.4, -14.8, 0.25],
        [6.1, -11.6, -0.35],
        [-1.3, -13.6, 0.55]
      ];
      // Warm hanging café terrace lanterns & iron bracket posts framing the bakery terrace
      for (const [lx, lz] of [
        [1.2, -10.4],
        [4.9, -15.9]
      ]) {
        const ly = getGhibliValleyHeight(lx, lz) + 0.03;
        const lMat = new THREE.Matrix4().makeTranslation(lx, ly, lz);
        this.contactAoSpots.push({ x: lx, z: lz, rx: 0.42, rz: 0.42, rotY: 0, strength: 0.55 });
        addPart('iron', new THREE.CylinderGeometry(0.055, 0.085, 2.65, 8), [0, 1.32, 0], lMat);
        addPart('iron', new THREE.BoxGeometry(0.52, 0.05, 0.05), [0.22, 2.58, 0], lMat);
        addPart('iron', new THREE.CylinderGeometry(0.16, 0.06, 0.10, 8), [0.46, 2.48, 0], lMat);
        addPart('glow', new THREE.SphereGeometry(0.11, 8, 6), [0.46, 2.34, 0], lMat);
      }
      for (const [tx, tz, rot] of cafeSpots) {
        const ty = getGhibliValleyHeight(tx, tz) + 0.03;
        const tMat = new THREE.Matrix4().compose(
          new THREE.Vector3(tx, ty, tz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)),
          new THREE.Vector3(1, 1, 1)
        );
        this.contactAoSpots.push({ x: tx, z: tz, rx: 1.55, rz: 1.35, rotY: rot, strength: 0.64 });

        // Cast-iron pedestal & round wooden tabletop
        addPart('iron', new THREE.CylinderGeometry(0.28, 0.34, 0.06, 10), [0, 0.03, 0], tMat);
        addPart('iron', new THREE.CylinderGeometry(0.05, 0.07, 0.72, 8), [0, 0.38, 0], tMat);
        addPart('wood', new THREE.CylinderGeometry(0.62, 0.62, 0.06, 14), [0, 0.75, 0], tMat);
        // Teacup & warm brioche plate on table
        addPart('wall', new THREE.CylinderGeometry(0.11, 0.08, 0.04, 8), [-0.18, 0.80, 0.12], tMat);
        addPart('terracotta', new THREE.SphereGeometry(0.075, 8, 6), [-0.18, 0.84, 0.12], tMat);

        // Two timber-and-iron bistro chairs flanking each table (with individual chair leg Contact AO)
        for (const cSide of [-1, 1]) {
          const cx = cSide * 0.78;
          const chWorld = new THREE.Vector3(cx, 0, 0).applyMatrix4(tMat);
          this.contactAoSpots.push({ x: chWorld.x, z: chWorld.z, rx: 0.44, rz: 0.44, rotY: rot, strength: 0.62 });
          addPart('wood', new THREE.BoxGeometry(0.42, 0.05, 0.42), [cx, 0.46, 0], tMat);
          addPart('wood', new THREE.BoxGeometry(0.05, 0.46, 0.42), [cx + cSide * 0.19, 0.70, 0], tMat);
          for (const lx of [-0.17, 0.17]) {
            for (const lz of [-0.17, 0.17]) {
              addPart('iron', new THREE.CylinderGeometry(0.02, 0.02, 0.46, 6), [cx + lx, 0.23, lz], tMat);
            }
          }
        }

        // Octagonal canvas parasol with wooden mast & terracotta valance trim
        addPart('wood', new THREE.CylinderGeometry(0.035, 0.042, 2.25, 8), [0, 1.12, 0], tMat);
        addPart('canvas', new THREE.ConeGeometry(1.22, 0.48, 8), [0, 2.15, 0], tMat);
        addPart('terracotta', new THREE.CylinderGeometry(1.23, 1.25, 0.11, 8, 1, true), [0, 1.88, 0], tMat);
        addPart('wood', new THREE.SphereGeometry(0.06, 8, 6), [0, 2.42, 0], tMat);
      }

      // Vintage Two-Wheeled Wooden Flower Cart on the open cobblestone plaza at (5.3, -10.2)
      {
        const fx = 5.3;
        const fz = -10.2;
        const fy = getGhibliValleyHeight(fx, fz) + 0.04;
        const fMat = new THREE.Matrix4().compose(
          new THREE.Vector3(fx, fy, fz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.58, 0)),
          new THREE.Vector3(1, 1, 1)
        );
        this.contactAoSpots.push({ x: fx, z: fz, rx: 1.55, rz: 1.10, rotY: 0.58, strength: 0.68 });
        for (const wz of [-0.52, 0.52]) {
          const wPos = new THREE.Vector3(0.22, 0, wz).applyMatrix4(fMat);
          this.contactAoSpots.push({ x: wPos.x, z: wPos.z, rx: 0.36, rz: 0.24, rotY: 0.58, strength: 0.66 });
        }

        // Cart bed, side rails, handles & front prop legs (raised cleanly so wheels sit on top of cobbles)
        addPart('wood', new THREE.BoxGeometry(1.48, 0.10, 0.92), [0, 0.58, 0], fMat);
        addPart('wood', new THREE.BoxGeometry(1.52, 0.22, 0.05), [0, 0.72, -0.44], fMat);
        addPart('wood', new THREE.BoxGeometry(1.52, 0.22, 0.05), [0, 0.72, 0.44], fMat);
        addPart('wood', new THREE.BoxGeometry(0.65, 0.06, 0.06), [-0.98, 0.62, -0.34], fMat, [0, 0, 0.12]);
        addPart('wood', new THREE.BoxGeometry(0.65, 0.06, 0.06), [-0.98, 0.62, 0.34], fMat, [0, 0, 0.12]);
        addPart('wood', new THREE.BoxGeometry(0.06, 0.56, 0.06), [-0.54, 0.28, -0.36], fMat);
        addPart('wood', new THREE.BoxGeometry(0.06, 0.56, 0.06), [-0.54, 0.28, 0.36], fMat);

        // Two true spoked wooden carriage wheels (iron tire hoop + wooden felloe rim + hub + 8 radial spokes)
        for (const wz of [-0.52, 0.52]) {
          addPart('iron', new THREE.TorusGeometry(0.37, 0.022, 8, 22), [0.22, 0.38, wz], fMat);
          addPart('wood', new THREE.TorusGeometry(0.34, 0.026, 8, 22), [0.22, 0.38, wz], fMat);
          addPart('wood', new THREE.CylinderGeometry(0.072, 0.072, 0.13, 10), [0.22, 0.38, wz], fMat, [Math.PI / 2, 0, 0]);
          addPart('iron', new THREE.CylinderGeometry(0.042, 0.042, 0.16, 8), [0.22, 0.38, wz], fMat, [Math.PI / 2, 0, 0]);
          for (let sp = 0; sp < 4; sp++) {
            addPart('wood', new THREE.CylinderGeometry(0.017, 0.017, 0.66, 6), [0.22, 0.38, wz], fMat, [0, 0, (sp * Math.PI) / 4]);
          }
        }

        // Tiered wooden crates with leafy green foliage tufts and small organic wildflower bouquets
        const cartPalette = ['#d85a7f', '#f4c852', '#f7f1e3', '#e07254', '#94b8f0', '#c95c8c'];
        addPart('wood', new THREE.BoxGeometry(1.26, 0.22, 0.34), [0.10, 0.72, -0.18], fMat);
        addPart('wood', new THREE.BoxGeometry(1.26, 0.28, 0.34), [0.10, 0.80, 0.18], fMat);
        for (let i = 0; i < 11; i++) {
          const cx = -0.42 + i * 0.105;
          const jz = Math.sin(i * 2.3) * 0.06;
          addPart('flowers', new THREE.DodecahedronGeometry(0.082, 0), [cx, 0.85, -0.18 + jz], fMat, [i * 0.5, i * 0.8, 0], '#3b6e28');
          addPart('flowers', new THREE.DodecahedronGeometry(0.055, 0), [cx + 0.02, 0.92 + (i % 3) * 0.025, -0.19 - jz], fMat, [i * 0.4, i * 1.1, 0], cartPalette[i % cartPalette.length]);
          addPart('flowers', new THREE.DodecahedronGeometry(0.085, 0), [cx, 0.96, 0.18 - jz], fMat, [i * 0.7, i * 0.3, 0], '#356624');
          addPart('flowers', new THREE.DodecahedronGeometry(0.058, 0), [cx - 0.02, 1.04 + ((i + 1) % 3) * 0.025, 0.17 + jz], fMat, [i * 0.9, i * 0.6, 0], cartPalette[(i + 2) % cartPalette.length]);
        }
        addPart('terracotta', new THREE.CylinderGeometry(0.16, 0.12, 0.24, 8), [-0.46, 0.74, 0.0], fMat);
        addPart('flowers', new THREE.DodecahedronGeometry(0.09, 0), [-0.46, 0.87, 0.0], fMat, [0.4, 0.8, 0], '#3b6e28');
        addPart('flowers', new THREE.DodecahedronGeometry(0.065, 0), [-0.46, 0.94, 0.02], fMat, [0.8, 0.3, 0], '#f4c852');
      }

      // Weathered Wooden Stave Barrels & Provisions Crates beside the Bakery & Windmill
      const barrelSpots: Array<[number, number, number]> = [
        [8.2, -12.4, 1.0],
        [8.7, -11.8, 0.88],
        [7.6, -12.8, 0.82]
      ];
      for (const [brx, brz, s] of barrelSpots) {
        const bry = getGhibliValleyHeight(brx, brz) + 0.02;
        const brMat = new THREE.Matrix4().compose(
          new THREE.Vector3(brx, bry, brz),
          new THREE.Quaternion(),
          new THREE.Vector3(s, s, s)
        );
        addPart('wood', new THREE.CylinderGeometry(0.30, 0.30, 0.78, 12), [0, 0.39, 0], brMat);
        addPart('iron', new THREE.CylinderGeometry(0.312, 0.312, 0.045, 12), [0, 0.22, 0], brMat);
        addPart('iron', new THREE.CylinderGeometry(0.312, 0.312, 0.045, 12), [0, 0.56, 0], brMat);
      }
    }

    // -------------------------------------------------------------------------
    // 2. Town Hillside Cottages & Expanded Upper/Eastern Slope Cottages (10 Cottages!)
    // -------------------------------------------------------------------------
    const cottages: CottageSpec[] = [
      { x: -10.5, z: -16.5, w: 4.4, h: 3.4, d: 3.8, rotY: -2.36, roofStyle: 'terracotta', roofType: 'gable', chimney: true, dormer: true, flowerBox: true, stories: 2 },
      { x: -14.2, z: -22.5, w: 4.2, h: 2.9, d: 3.5, rotY: -2.55, roofStyle: 'teal', roofType: 'hip', chimney: true, balcony: true, flowerBox: true },
      { x: 18.2, z: -21.2, w: 4.6, h: 3.2, d: 3.8, rotY: 2.52, roofStyle: 'teal', roofType: 'gable', chimney: true, dormer: true, flowerBox: true },
      { x: 24.5, z: -2.2, w: 4.0, h: 2.8, d: 3.4, rotY: 2.35, roofStyle: 'terracotta', roofType: 'hip', chimney: false, flowerBox: true },
      { x: -12.5, z: 27.0, w: 4.8, h: 3.1, d: 3.9, rotY: -0.45, roofStyle: 'terracotta', roofType: 'gable', chimney: true, dormer: true, flowerBox: true },
      { x: 23.6, z: 29.8, w: 4.1, h: 2.7, d: 3.4, rotY: 0.72, roofStyle: 'teal', roofType: 'hip', chimney: false, flowerBox: true },
      // 4 Expanded Hillside Cottages along the Eastern & Upper Slopes
      { x: 31.5, z: -12.5, w: 4.6, h: 3.4, d: 3.8, rotY: 2.38, roofStyle: 'terracotta', roofType: 'gable', chimney: true, dormer: true, balcony: true, flowerBox: true, stories: 2 },
      { x: 34.0, z: 8.5, w: 4.3, h: 3.0, d: 3.6, rotY: 2.12, roofStyle: 'teal', roofType: 'hip', chimney: true, flowerBox: true },
      { x: 26.5, z: 36.0, w: 4.7, h: 3.4, d: 3.9, rotY: 0.62, roofStyle: 'terracotta', roofType: 'gable', chimney: true, dormer: true, flowerBox: true, stories: 2 },
      { x: -24.5, z: 38.0, w: 4.4, h: 3.1, d: 3.7, rotY: -0.56, roofStyle: 'teal', roofType: 'gable', chimney: true, balcony: true, flowerBox: true },
      // Extended Upper Road Cottages (z = 54..84)
      { x: 16.5, z: 58.0, w: 4.6, h: 3.2, d: 3.8, rotY: 0.72, roofStyle: 'terracotta', roofType: 'gable', chimney: true, dormer: true, flowerBox: true },
      { x: -18.5, z: 72.0, w: 4.8, h: 3.4, d: 4.0, rotY: -0.68, roofStyle: 'teal', roofType: 'hip', chimney: true, balcony: true, flowerBox: true, stories: 2 },
      // 2 Scenic Distant Coastal Hillside Cottages along the Extended Bay Curve (East & West Bay Clusters)
      { x: 76.0, z: -15.5, w: 4.8, h: 3.4, d: 4.0, rotY: 2.58, roofStyle: 'terracotta', roofType: 'gable', chimney: true, dormer: true, balcony: true, flowerBox: true, stories: 2 },
      { x: -91.0, z: -13.5, w: 4.6, h: 3.2, d: 3.8, rotY: -2.52, roofStyle: 'teal', roofType: 'gable', chimney: true, dormer: true, flowerBox: true, stories: 2 }
    ];

    for (const c of cottages) {
      const cy = getGhibliValleyHeight(c.x, c.z) - 0.15;
      const cMat = new THREE.Matrix4().compose(
        new THREE.Vector3(c.x, cy, c.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.rotY, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      this.cottageExclusions.push({
        x: c.x,
        z: c.z,
        hw: c.w * 0.5 + 0.42,
        hd: c.d * 0.5 + 0.42,
        cosR: Math.cos(c.rotY),
        sinR: Math.sin(c.rotY),
        porchDepth: 1.05
      });
      this.contactAoSpots.push({
        x: c.x,
        z: c.z,
        rx: c.w * 0.68 + 0.50,
        rz: c.d * 0.68 + 0.50,
        rotY: c.rotY,
        strength: 0.68
      });

      // Carved stone plinth + beveled stone water-table cap + corner stone quoins
      addPart('stone', new THREE.BoxGeometry(c.w + 0.36, 1.45, c.d + 0.36), [0, -0.32, 0], cMat);
      addPart('stone', new THREE.BoxGeometry(c.w + 0.50, 0.14, c.d + 0.50), [0, 0.36, 0], cMat);
      for (const qx of [-c.w * 0.5, c.w * 0.5]) {
        for (const qz of [-c.d * 0.5, c.d * 0.5]) {
          for (let qy = 0.65; qy <= 2.15; qy += 0.48) {
            addPart('stone', new THREE.BoxGeometry(0.26, 0.20, 0.26), [qx, qy, qz], cMat);
          }
        }
      }
      // Natural stone entry apron & foundation flowerbed strip hugging front wall
      addPart('stone', new THREE.BoxGeometry(2.15, 0.14, 1.45), [-0.75, 0.04, -c.d * 0.5 - 0.68], cMat);
      const bedFlorals = ['#c95c8c', '#e6b84d', '#ede5d2', '#d97654'];
      for (let fb = -2; fb <= 2; fb++) {
        const fx = 0.72 + fb * 0.28;
        addPart('flowers', new THREE.DodecahedronGeometry(0.16, 0), [fx, 0.22, -c.d * 0.5 - 0.34], cMat, [fb * 0.4, fb * 0.9, 0], '#2f5e22');
        if (Math.abs(fb) % 2 === 0) {
          addPart('flowers', new THREE.DodecahedronGeometry(0.085, 0), [fx + 0.04, 0.36, -c.d * 0.5 - 0.36], cMat, [fb * 0.6, fb * 0.5, 0], bedFlorals[Math.abs(fb) % bedFlorals.length]);
        }
      }

      const wallGeo = applyVerticalAoColor(new THREE.BoxGeometry(c.w, c.h, c.d, 1, 4, 1), -c.h * 0.5, c.h * 0.5, 0.56, 1.0);
      addPart('wall', wallGeo, [0, c.h * 0.5 + 0.35, 0], cMat);

      for (const sx of [-c.w * 0.5, c.w * 0.5]) {
        for (const sz of [-c.d * 0.5, c.d * 0.5]) {
          addPart('wood', new THREE.BoxGeometry(0.18, c.h, 0.18), [sx, c.h * 0.5 + 0.35, sz], cMat);
        }
      }
      // Horizontal timber belt & top wall plate
      addPart('wood', new THREE.BoxGeometry(c.w + 0.16, 0.16, c.d + 0.16), [0, 2.25, 0], cMat);

      const roofBucket = c.roofStyle === 'terracotta' ? 'terracotta' : 'teal';
      const roofH = c.roofType === 'gable' ? 1.92 : 1.82;
      const roofGeo =
        c.roofType === 'gable'
          ? createGableRoofGeometry(c.w + 0.98, roofH, c.d + 0.98)
          : createHipRoofGeometry(c.w + 0.98, roofH, c.d + 0.98);
      addPart(roofBucket, roofGeo, [0, c.h + 0.30, 0], cMat);
      addRoofBargeboardsAndRafters(c.w + 0.98, roofH, c.d + 0.98, c.h + 0.30, c.roofType, cMat, false, roofBucket);

      addPart('wood', new THREE.BoxGeometry(0.86, 1.65, 0.10), [-0.75, 1.18, -c.d * 0.5 - 0.03], cMat);
      addPart('wood', new THREE.BoxGeometry(1.04, 0.14, 0.16), [-0.75, 2.04, -c.d * 0.5 - 0.04], cMat);
      // 3-step stone entrance garden stairs
      for (let st = 0; st < 3; st++) {
        addPart('stone', new THREE.BoxGeometry(1.22, 0.15, 0.32), [-0.75, 0.32 - st * 0.13, -c.d * 0.5 - 0.24 - st * 0.28], cMat);
      }
      addPart('glow', new THREE.BoxGeometry(0.32, 0.38, 0.03), [-0.75, 1.52, -c.d * 0.5 - 0.065], cMat);
      addPart('glass', new THREE.BoxGeometry(0.38, 0.42, 0.025), [-0.75, 1.52, -c.d * 0.5 - 0.088], cMat);
      addPart('wood', new THREE.BoxGeometry(0.032, 0.42, 0.035), [-0.75, 1.52, -c.d * 0.5 - 0.095], cMat);
      addPart('wood', new THREE.BoxGeometry(0.38, 0.032, 0.035), [-0.75, 1.52, -c.d * 0.5 - 0.095], cMat);
      addFramedWindow([0.85, 1.55, -c.d * 0.5 - 0.03], 0.90, 0.80, 'front', cMat, true);
      addFramedWindow([0.85, 1.55, c.d * 0.5 + 0.03], 0.88, 0.78, 'back', cMat, true);
      addFramedWindow([-c.w * 0.5 - 0.03, 1.55, 0], 0.82, 0.78, 'left', cMat, true);
      addFramedWindow([c.w * 0.5 + 0.03, 1.55, 0], 0.82, 0.78, 'right', cMat, true);

      if (c.stories === 2) {
        addFramedWindow([-0.85, 2.95, -c.d * 0.5 - 0.03], 0.80, 0.72, 'front', cMat, true);
        addFramedWindow([0.85, 2.95, -c.d * 0.5 - 0.03], 0.80, 0.72, 'front', cMat, true);
        addFramedWindow([0.0, 2.95, c.d * 0.5 + 0.03], 0.80, 0.72, 'back', cMat, false);
      }

      if (c.dormer) {
        const dWall = applyVerticalAoColor(new THREE.BoxGeometry(1.05, 0.85, 0.9), -0.42, 0.42, 0.80, 1.0);
        addPart('wall', dWall, [0, c.h + 0.85, -0.75], cMat);
        addPart(roofBucket, createGableRoofGeometry(1.28, 0.55, 1.08), [0, c.h + 1.28, -0.75], cMat);
        addRoofBargeboardsAndRafters(1.28, 0.55, 1.08, c.h + 1.28, 'gable', new THREE.Matrix4().multiplyMatrices(cMat, new THREE.Matrix4().makeTranslation(0, 0, -0.75)), true, roofBucket);
        addFramedWindow([0, c.h + 0.82, -1.21], 0.52, 0.46, 'front', cMat, false);
      }

      if (c.balcony) {
        addPart('wood', new THREE.BoxGeometry(2.4, 0.14, 1.05), [0, 1.95, -c.d * 0.5 - 0.52], cMat);
        addPart('wood', new THREE.BoxGeometry(2.4, 0.10, 0.10), [0, 2.55, -c.d * 0.5 - 1.0], cMat);
        for (let bxOff = -1.05; bxOff <= 1.06; bxOff += 0.42) {
          addPart('wood', new THREE.BoxGeometry(0.08, 0.62, 0.08), [bxOff, 2.26, -c.d * 0.5 - 1.0], cMat);
        }
      }

      if (c.flowerBox) {
        const cottageFlorals = ['#d85a7f', '#f4c852', '#f7f1e3', '#e07254', '#c95c8c'];
        addPart('wood', new THREE.BoxGeometry(1.05, 0.20, 0.28), [0.85, 0.96, -c.d * 0.5 - 0.16], cMat);
        for (let fb = -3; fb <= 3; fb++) {
          const fx = 0.85 + fb * 0.125;
          addPart('flowers', new THREE.DodecahedronGeometry(0.072, 0), [fx, 1.07, -c.d * 0.5 - 0.16], cMat, [fb * 0.4, fb * 0.8, 0], '#3b6e28');
          addPart('flowers', new THREE.DodecahedronGeometry(0.052, 0), [fx, 1.13 + (fb % 2) * 0.025, -c.d * 0.5 - 0.17], cMat, [fb * 0.7, fb * 0.3, 0], cottageFlorals[Math.abs(fb) % cottageFlorals.length]);
        }
      }

      if (c.chimney) {
        addPart('stone', new THREE.BoxGeometry(0.68, 2.3, 0.68), [-c.w * 0.28, c.h + 1.25, c.d * 0.22], cMat);
        addPart('stone', new THREE.BoxGeometry(0.84, 0.18, 0.84), [-c.w * 0.28, c.h + 2.42, c.d * 0.22], cMat);
        addChimneyPot(-c.w * 0.28, c.h + 2.51, c.d * 0.22, cMat);
        const chimPos = new THREE.Vector3(-c.w * 0.28, c.h + 2.95, c.d * 0.22).applyMatrix4(cMat);
        chimneyPositions.push({ x: chimPos.x, y: chimPos.y, z: chimPos.z });
      }
    }

    // -------------------------------------------------------------------------
    // 2b. Two Scenic Distant Coastal Bell-Tower Clusters along the Extended Bay Curve
    // -------------------------------------------------------------------------
    const bellTowers: Array<{ x: number; z: number; rotY: number; roofStyle: 'terracotta' | 'teal' }> = [
      { x: 82.5, z: -17.5, rotY: 2.65, roofStyle: 'terracotta' },
      { x: -97.5, z: -15.5, rotY: -2.62, roofStyle: 'teal' }
    ];
    for (const bt of bellTowers) {
      const bty = getGhibliValleyHeight(bt.x, bt.z) - 0.15;
      const btMat = new THREE.Matrix4().compose(
        new THREE.Vector3(bt.x, bty, bt.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bt.rotY, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      this.cottageExclusions.push({
        x: bt.x,
        z: bt.z,
        hw: 2.35,
        hd: 2.35,
        cosR: Math.cos(bt.rotY),
        sinR: Math.sin(bt.rotY),
        porchDepth: 0.75
      });
      this.contactAoSpots.push({ x: bt.x, z: bt.z, rx: 3.1, rz: 3.1, rotY: bt.rotY, strength: 0.54 });

      // Stone courtyard terrace apron + masonry base terrace & battered lower tower plinth
      addPart('stone', new THREE.BoxGeometry(5.2, 0.24, 5.2), [0, 0.02, 0], btMat);
      addPart('stone', new THREE.BoxGeometry(3.8, 1.5, 3.8), [0, 0.25, 0], btMat);
      addPart('stone', new THREE.BoxGeometry(3.2, 2.2, 3.2), [0, 1.85, 0], btMat);
      addPart('stone', new THREE.BoxGeometry(3.45, 0.18, 3.45), [0, 2.98, 0], btMat);

      // Plaster middle tower shaft with timber corner pilasters & narrow arched windows
      const shaftGeo = applyVerticalAoColor(new THREE.BoxGeometry(2.75, 4.2, 2.75, 1, 4, 1), -2.1, 2.1, 0.78, 1.0);
      addPart('wall', shaftGeo, [0, 5.15, 0], btMat);
      for (const sx of [-1.36, 1.36]) {
        for (const sz of [-1.36, 1.36]) {
          addPart('wood', new THREE.BoxGeometry(0.18, 4.25, 0.18), [sx, 5.15, sz], btMat);
        }
      }
      addFramedWindow([0, 5.2, -1.40], 0.62, 0.96, 'front', btMat, false);
      addFramedWindow([0, 5.2, 1.40], 0.62, 0.96, 'back', btMat, false);

      // Open belfry gallery deck (y = 7.25..9.35) with 4 stone corner piers, warm belfry glow & hanging bell
      addPart('stone', new THREE.BoxGeometry(3.05, 0.22, 3.05), [0, 7.35, 0], btMat);
      for (const px of [-1.15, 1.15]) {
        for (const pz of [-1.15, 1.15]) {
          addPart('stone', new THREE.BoxGeometry(0.36, 2.0, 0.36), [px, 8.45, pz], btMat);
        }
      }
      addPart('wood', new THREE.BoxGeometry(2.6, 0.16, 0.18), [0, 8.95, 0], btMat);
      addPart('iron', new THREE.CylinderGeometry(0.24, 0.42, 0.62, 12), [0, 8.42, 0], btMat);
      addPart('glow', new THREE.SphereGeometry(0.22, 8, 8), [0, 8.15, 0], btMat);

      // Steep pyramidal coastal bell-tower roof with eaves & wrought-iron weathervane finial
      const roofBucket = bt.roofStyle === 'terracotta' ? 'terracotta' : 'teal';
      addPart(roofBucket, new THREE.ConeGeometry(2.45, 2.55, 4), [0, 10.68, 0], btMat, [0, Math.PI * 0.25, 0]);
      addPart('wood', new THREE.BoxGeometry(3.25, 0.14, 3.25), [0, 9.46, 0], btMat);
      addPart('iron', new THREE.CylinderGeometry(0.035, 0.045, 0.95, 6), [0, 12.25, 0], btMat);
      addPart('iron', new THREE.BoxGeometry(0.55, 0.05, 0.04), [0, 12.48, 0], btMat);
    }

    // -------------------------------------------------------------------------
    // 3. Connect Every Cottage with Garden Paths, Split-Rail Fences, Vegetable Plots, Village Well & Waterfront Props
    // -------------------------------------------------------------------------
    const pathRand = mulberry32(9021);
    const addSplitRailFence = (x1: number, z1: number, x2: number, z2: number) => {
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const panels = Math.max(1, Math.round(dist / 2.2));
      for (let p = 0; p < panels; p++) {
        const t0 = p / panels;
        const t1 = (p + 1) / panels;
        const px0 = x1 + (x2 - x1) * t0;
        const pz0 = z1 + (z2 - z1) * t0;
        const px1 = x1 + (x2 - x1) * t1;
        const pz1 = z1 + (z2 - z1) * t1;
        const py0 = getGhibliValleyHeight(px0, pz0);
        const py1 = getGhibliValleyHeight(px1, pz1);
        const segLen = Math.hypot(px1 - px0, pz1 - pz0);
        const yaw = -Math.atan2(pz1 - pz0, px1 - px0);
        const pitch = Math.atan2(py1 - py0, segLen);
        const postM = new THREE.Matrix4().makeTranslation(px0, py0, pz0);
        addPart('wood', new THREE.CylinderGeometry(0.065, 0.08, 1.05, 6), [0, 0.45, 0], postM);
        this.contactAoSpots.push({ x: px0, z: pz0, rx: 0.28, rz: 0.28, rotY: 0, strength: 0.42 });
        const midM = new THREE.Matrix4().compose(
          new THREE.Vector3((px0 + px1) * 0.5, (py0 + py1) * 0.5, (pz0 + pz1) * 0.5),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, pitch, 'YXZ')),
          new THREE.Vector3(1, 1, 1)
        );
        addPart('wood', new THREE.BoxGeometry(segLen + 0.08, 0.075, 0.065), [0, 0.80, 0], midM);
        addPart('wood', new THREE.BoxGeometry(segLen + 0.08, 0.075, 0.065), [0, 0.44, 0], midM);
        if (p === panels - 1) {
          const endM = new THREE.Matrix4().makeTranslation(px1, py1, pz1);
          addPart('wood', new THREE.CylinderGeometry(0.065, 0.08, 1.05, 6), [0, 0.45, 0], endM);
          this.contactAoSpots.push({ x: px1, z: pz1, rx: 0.28, rz: 0.28, rotY: 0, strength: 0.42 });
        }
      }
    };

    const addGardenPath = (sx: number, sz: number, ex: number, ez: number) => {
      const dist = Math.hypot(ex - sx, ez - sz);
      const steps = Math.max(6, Math.round(dist / 0.62));
      const perpX = -(ez - sz) / Math.max(0.01, dist);
      const perpZ = (ex - sx) / Math.max(0.01, dist);
      const curveDir = (pathRand() > 0.5 ? 1 : -1) * Math.min(2.1, 0.85 + dist * 0.14);
      const sCurve = (pathRand() - 0.5) * 1.1;
      const borderFlorals = ['#e8d482', '#d87892', '#f4efe2', '#7da8d8'];
      for (let i = 0; i <= steps; i++) {
        const baseT = i / steps;
        const t = Math.max(0, Math.min(1, baseT + (pathRand() - 0.5) * 0.03));
        const curve = Math.sin(t * Math.PI) * curveDir + Math.sin(t * Math.PI * 2.0) * sCurve;
        const px = sx + (ex - sx) * t + perpX * curve + (pathRand() - 0.5) * 0.16;
        const pz = sz + (ez - sz) * t + perpZ * curve + (pathRand() - 0.5) * 0.16;
        // Sunk softly into dirt pocket so grass & wildflowers weave naturally around irregular flagstones
        const py = getGhibliValleyHeight(px, pz) - 0.012;
        this.exclusionCircles.push({ x: px, z: pz, r: 0.30 });
        const stoneM = new THREE.Matrix4().compose(
          new THREE.Vector3(px, py, pz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler((pathRand() - 0.5) * 0.07, pathRand() * Math.PI * 2, (pathRand() - 0.5) * 0.07)),
          new THREE.Vector3(1, 1, 1)
        );
        const sw = 0.32 + pathRand() * 0.26;
        const sd = 0.26 + pathRand() * 0.22;
        const slabGeo = createSculptedGraniteBoulderGeometry(17.3 + i * 2.9, sw, 0.075, sd, 1);
        addPart('stone', slabGeo, [0, 0, 0], stoneM);
        // Companion flanking cobbles & low border bushes/flower tufts so paths never look like dashed dots
        if (pathRand() > 0.28) {
          const sideSign = i % 2 === 0 ? 1 : -1;
          const ox = px + perpX * sideSign * (0.28 + pathRand() * 0.18);
          const oz = pz + perpZ * sideSign * (0.28 + pathRand() * 0.18);
          const oy = getGhibliValleyHeight(ox, oz) - 0.016;
          const satM = new THREE.Matrix4().compose(
            new THREE.Vector3(ox, oy, oz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, pathRand() * Math.PI * 2, 0)),
            new THREE.Vector3(1, 1, 1)
          );
          addPart('stone', createSculptedGraniteBoulderGeometry(43.1 + i * 1.7, 0.14 + pathRand() * 0.12, 0.055, 0.13 + pathRand() * 0.10, 1), [0, 0, 0], satM);
        }
        if (i > 1 && i < steps - 1 && i % 3 === 0) {
          const bSide = i % 2 === 0 ? -1 : 1;
          const bx = px + perpX * bSide * (0.58 + pathRand() * 0.26);
          const bz = pz + perpZ * bSide * (0.58 + pathRand() * 0.26);
          const by = getGhibliValleyHeight(bx, bz);
          const bushM = new THREE.Matrix4().makeTranslation(bx, by, bz);
          addPart('flowers', new THREE.DodecahedronGeometry(0.18 + pathRand() * 0.08, 0), [0, 0.12, 0], bushM, [i * 0.5, i * 0.9, 0], '#346324');
          addPart('flowers', new THREE.DodecahedronGeometry(0.085, 0), [0.06, 0.22, -0.04], bushM, [i * 0.3, i * 0.7, 0], borderFlorals[i % borderFlorals.length]);
        }
      }
    };

    // Connect both NE & NW Coastal Bell-Tower Chapels directly to the seaside promenade & adjacent coastal cottage
    for (const bt of bellTowers) {
      const promTargetZ = getCoastlineZ(bt.x) + 2.8;
      addGardenPath(bt.x, bt.z - 2.4, bt.x - (bt.x > 0 ? 1.8 : -1.8), promTargetZ);
      const mateX = bt.x > 0 ? 76.0 : -91.0;
      const mateZ = bt.x > 0 ? -15.5 : -13.5;
      addGardenPath(bt.x, bt.z, mateX, mateZ);
    }

    cottages.forEach((c, idx) => {
      const cy = getGhibliValleyHeight(c.x, c.z) - 0.15;
      const cMat = new THREE.Matrix4().compose(
        new THREE.Vector3(c.x, cy, c.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.rotY, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      const doorWorld = new THREE.Vector3(-0.75, 0, -c.d * 0.5 - 1.15).applyMatrix4(cMat);
      const rillX = getGhibliRillCenterX(c.z);
      const isEastOfRill = c.x > rillX + 1.5 && c.z > -22 && c.z < 33;

      let targetX: number;
      let targetZ: number;
      if (Math.abs(c.x) > 55) {
        // Distant east/west bay cottages connect directly to the coastal promenade
        targetX = c.x;
        targetZ = getCoastlineZ(c.x) + 3.2;
      } else if (Math.abs(c.x - 23.6) < 1.0 && Math.abs(c.z - 29.8) < 1.0) {
        // Hot-spring cottage links directly to the hot-spring stone terrace (avoiding crossing the spring pond)
        const springX = getGhibliRillCenterX(27.5);
        targetX = springX + 4.4;
        targetZ = 27.6;
      } else if (isEastOfRill) {
        // East-bank cottages connect cleanly either to Stone Arch Footbridge east ramp or seaside promenade
        if (c.z < -8.0) {
          targetX = c.x - 3.5;
          targetZ = getCoastlineZ(c.x - 3.5) + 3.4;
        } else {
          const bx = getGhibliRillCenterX(2.5) + 3.2;
          targetX = bx;
          targetZ = 2.5;
        }
      } else if (c.z < -20.0 && Math.abs(c.x) < 30.0) {
        // Bayfront cottages connect to seaside stone promenade
        targetX = c.x;
        targetZ = getCoastlineZ(c.x) + 3.2;
      } else {
        // Inland cottages connect directly to the main winding cobblestone road
        targetZ = Math.max(-24, Math.min(92, c.z));
        targetX = getGhibliRoadCenterX(targetZ) + (c.x < getGhibliRoadCenterX(targetZ) ? -1.85 : 1.85);
      }
      addGardenPath(doorWorld.x, doorWorld.z, targetX, targetZ);

      // Hot-spring cottage stone terrace & direct curved stepping-stone path to the spring pond overlook
      if (Math.abs(c.x - 23.6) < 1.0 && Math.abs(c.z - 29.8) < 1.0) {
        const springX = getGhibliRillCenterX(27.5);
        addGardenPath(doorWorld.x, doorWorld.z, springX + 4.2, 27.8);
        const terrX = springX + 4.4;
        const terrZ = 27.6;
        const terrY = getGhibliValleyHeight(terrX, terrZ);
        const terrM = new THREE.Matrix4().compose(
          new THREE.Vector3(terrX, terrY, terrZ),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.35, 0)),
          new THREE.Vector3(1, 1, 1)
        );
        this.exclusionCircles.push({ x: terrX, z: terrZ, r: 1.4 });
        this.contactAoSpots.push({ x: terrX, z: terrZ, rx: 1.4, rz: 1.1, rotY: 0.35, strength: 0.52 });
        addPart('stone', new THREE.BoxGeometry(2.4, 0.14, 1.8), [0, 0.04, 0], terrM);
        addPart('wood', new THREE.BoxGeometry(1.45, 0.08, 0.46), [0, 0.46, 0.25], terrM);
        addPart('wood', new THREE.BoxGeometry(1.45, 0.32, 0.07), [0, 0.68, 0.46], terrM);
        addPart('wood', new THREE.BoxGeometry(0.10, 0.42, 0.42), [-0.58, 0.24, 0.25], terrM);
        addPart('wood', new THREE.BoxGeometry(0.10, 0.42, 0.42), [0.58, 0.24, 0.25], terrM);
      }

      // Split-rail garden fence along one yard flank + barrel/firewood/vegetable plot props
      const sideSign = c.x < 0 ? 1 : -1;
      const fx1 = c.x + sideSign * (c.w * 0.5 + 1.1);
      const fz1 = c.z - c.d * 0.55;
      const fx2 = fx1 + sideSign * 0.8;
      const fz2 = c.z + c.d * 0.85;
      addSplitRailFence(fx1, fz1, fx2, fz2);

      // Raised timber vegetable plot beside alternating cottages
      if (idx % 2 === 0) {
        const vx = c.x - sideSign * (c.w * 0.5 + 2.1);
        const vz = c.z + 0.4;
        if (!this.isExcludedFromFlora(vx, vz)) {
          const vy = getGhibliValleyHeight(vx, vz);
          const vMat = new THREE.Matrix4().compose(
            new THREE.Vector3(vx, vy, vz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.rotY, 0)),
            new THREE.Vector3(1, 1, 1)
          );
          this.exclusionCircles.push({ x: vx, z: vz, r: 1.75 });
          this.contactAoSpots.push({ x: vx, z: vz, rx: 1.5, rz: 1.0, rotY: c.rotY, strength: 0.45 });
          addPart('wood', new THREE.BoxGeometry(2.2, 0.24, 0.10), [0, 0.12, -0.58], vMat);
          addPart('wood', new THREE.BoxGeometry(2.2, 0.24, 0.10), [0, 0.12, 0.58], vMat);
          addPart('wood', new THREE.BoxGeometry(0.10, 0.24, 1.24), [-1.05, 0.12, 0], vMat);
          addPart('wood', new THREE.BoxGeometry(0.10, 0.24, 1.24), [1.05, 0.12, 0], vMat);
          addPart('stone', new THREE.BoxGeometry(2.0, 0.16, 1.06), [0, 0.09, 0], vMat);
          for (let gx = -0.72; gx <= 0.73; gx += 0.36) {
            for (let gz = -0.28; gz <= 0.29; gz += 0.56) {
              addPart('flowers', new THREE.DodecahedronGeometry(0.14, 0), [gx, 0.24, gz], vMat, [gx, gz, 0], '#3c6f28');
              addPart('flowers', new THREE.DodecahedronGeometry(0.08, 0), [gx + 0.05, 0.30, gz - 0.04], vMat, [0.4, gx, 0], '#6ea33d');
            }
          }
        }
      }

      // Wooden barrel beside cottage corner
      const brPos = new THREE.Vector3(c.w * 0.5 + 0.45, 0, -c.d * 0.35).applyMatrix4(cMat);
      const brY = getGhibliValleyHeight(brPos.x, brPos.z);
      const brM = new THREE.Matrix4().makeTranslation(brPos.x, brY, brPos.z);
      addPart('wood', new THREE.CylinderGeometry(0.24, 0.24, 0.64, 10), [0, 0.32, 0], brM);
      addPart('iron', new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), [0, 0.18, 0], brM);
      addPart('iron', new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), [0, 0.48, 0], brM);
      this.contactAoSpots.push({ x: brPos.x, z: brPos.z, rx: 0.38, rz: 0.38, rotY: 0, strength: 0.48 });
    });

    // Golden-Straw Meadow Haystacks & Pasture Split-Rail Fencing breaking up W/SW & E/SE/NE grass flanks
    const haystackSpots: Array<[number, number, number]> = [
      [-48.0, 18.0, 1.05],
      [-51.5, 20.5, 0.88],
      [-64.0, 38.0, 1.15],
      [-67.5, 41.0, 0.92],
      [-42.0, 56.0, 1.10],
      [46.0, 22.0, 1.08],
      [49.5, 25.0, 0.90],
      [62.0, 44.0, 1.12],
      [50.0, 58.0, 1.02],
      [96.0, -6.0, 1.12],
      [99.8, -3.5, 0.94],
      [110.0, 6.0, 1.06]
    ];
    for (const [hx, hz, hs] of haystackSpots) {
      const hy = getGhibliValleyHeight(hx, hz) - 0.06;
      const hMat = new THREE.Matrix4().compose(
        new THREE.Vector3(hx, hy, hz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hx * 0.3, 0)),
        new THREE.Vector3(hs, hs, hs)
      );
      // Keep exclusion strictly inside the straw core so grass & wildflowers hug the base with zero bare pad
      this.exclusionCircles.push({ x: hx, z: hz, r: 0.88 * hs });
      this.contactAoSpots.push({ x: hx, z: hz, rx: 1.55 * hs, rz: 1.55 * hs, rotY: 0, strength: 0.52 });
      // Sculpted dome + waist skirt + protruding timber center pole + organic straw/clover collar
      addPart('straw', new THREE.CylinderGeometry(1.12, 1.38, 0.72, 12), [0, 0.36, 0], hMat);
      addPart('straw', new THREE.ConeGeometry(1.18, 1.35, 12), [0, 1.35, 0], hMat);
      addPart('wood', new THREE.CylinderGeometry(0.055, 0.07, 2.35, 6), [0, 1.18, 0], hMat);
      for (let sw = 0; sw < 8; sw++) {
        const ang = (sw / 8) * Math.PI * 2 + hx;
        addPart('flowers', new THREE.DodecahedronGeometry(0.16, 0), [Math.cos(ang) * 1.32, 0.08, Math.sin(ang) * 1.32], hMat, [sw, ang, 0], sw % 2 === 0 ? '#4d6f2a' : '#8a7a3a');
      }
    }
    addSplitRailFence(-44.0, 14.0, -56.0, 26.0);
    addSplitRailFence(-58.0, 32.0, -74.0, 48.0);
    addSplitRailFence(-22.0, 12.0, -38.0, 22.0);
    addSplitRailFence(-38.0, 22.0, -48.0, 38.0);
    addSplitRailFence(-66.0, 16.0, -86.0, 28.0);
    addSplitRailFence(42.0, 16.0, 56.0, 28.0);
    addSplitRailFence(54.0, 36.0, 72.0, 52.0);
    addSplitRailFence(90.0, -10.0, 108.0, 2.0);

    // W/SW & NE Meadow Pastoral Vignettes: Stone Flowerbeds, Farm Carts/Barrels, Orchard Crates & Picnic Overlook
    const meadowBeds: Array<[number, number, number]> = [
      [-31.0, 21.5, 1.0],
      [-47.0, 33.0, 1.15],
      [-60.5, 14.0, 1.05],
      [-35.0, 49.0, 1.10],
      [94.0, -14.0, 1.05]
    ];
    const bedPetalPalette = ['#e87492', '#f4c852', '#7da8e8', '#f7f1e3', '#d97854'];
    for (const [bx, bz, bs] of meadowBeds) {
      const by = getGhibliValleyHeight(bx, bz);
      const bm = new THREE.Matrix4().compose(
        new THREE.Vector3(bx, by, bz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bx * 0.2, 0)),
        new THREE.Vector3(bs, bs, bs)
      );
      this.exclusionCircles.push({ x: bx, z: bz, r: 0.98 * bs });
      this.contactAoSpots.push({ x: bx, z: bz, rx: 1.45 * bs, rz: 1.18 * bs, rotY: 0, strength: 0.50 });
      for (let st = 0; st < 12; st++) {
        const ang = (st / 12) * Math.PI * 2;
        addPart(
          'stone',
          createSculptedGraniteBoulderGeometry(31.2 + st, 0.34, 0.20, 0.28, 1),
          [Math.cos(ang) * 1.25, 0.08, Math.sin(ang) * 1.02],
          bm,
          [0, ang, 0]
        );
      }
      for (let fl = 0; fl < 14; fl++) {
        const ang = fl * 2.3999;
        const rad = Math.sqrt((fl + 0.5) / 14) * 0.92;
        addPart('flowers', new THREE.DodecahedronGeometry(0.16, 0), [Math.cos(ang) * rad, 0.16, Math.sin(ang) * rad * 0.82], bm, [fl, ang, 0], '#346324');
        addPart('flowers', new THREE.DodecahedronGeometry(0.085, 0), [Math.cos(ang) * rad, 0.27, Math.sin(ang) * rad * 0.82], bm, [ang, fl, 0], bedPetalPalette[fl % bedPetalPalette.length]);
      }
    }

    // Two-wheeled Wooden Farm Carts & Cider Barrels across the W/SW & NE pastures
    for (const [cx, cz, crot] of [
      [-45.0, 22.0, 0.72],
      [-61.0, 35.5, -0.48],
      [-29.0, 10.5, 1.15],
      [104.0, -4.0, -0.65]
    ]) {
      const cy = getGhibliValleyHeight(cx, cz);
      const cm = new THREE.Matrix4().compose(
        new THREE.Vector3(cx, cy, cz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, crot, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      this.exclusionCircles.push({ x: cx, z: cz, r: 0.82 });
      this.contactAoSpots.push({ x: cx, z: cz, rx: 1.5, rz: 1.1, rotY: crot, strength: 0.60 });
      addPart('wood', new THREE.BoxGeometry(1.55, 0.10, 0.96), [0, 0.56, 0], cm);
      addPart('wood', new THREE.BoxGeometry(1.58, 0.24, 0.06), [0, 0.72, -0.45], cm);
      addPart('wood', new THREE.BoxGeometry(1.58, 0.24, 0.06), [0, 0.72, 0.45], cm);
      addPart('wood', new THREE.BoxGeometry(0.75, 0.06, 0.06), [-1.05, 0.58, -0.34], cm, [0, 0, 0.14]);
      addPart('wood', new THREE.BoxGeometry(0.75, 0.06, 0.06), [-1.05, 0.58, 0.34], cm, [0, 0, 0.14]);
      for (const wz of [-0.54, 0.54]) {
        addPart('iron', new THREE.TorusGeometry(0.36, 0.022, 8, 18), [0.22, 0.37, wz], cm);
        addPart('wood', new THREE.TorusGeometry(0.33, 0.026, 8, 18), [0.22, 0.37, wz], cm);
        for (let sp = 0; sp < 4; sp++) {
          addPart('wood', new THREE.CylinderGeometry(0.017, 0.017, 0.64, 6), [0.22, 0.37, wz], cm, [0, 0, (sp * Math.PI) / 4]);
        }
      }
      addPart('wood', new THREE.CylinderGeometry(0.26, 0.26, 0.68, 10), [0.20, 0.94, 0.08], cm);
      addPart('iron', new THREE.CylinderGeometry(0.27, 0.27, 0.04, 10), [0.20, 0.78, 0.08], cm);
      addPart('iron', new THREE.CylinderGeometry(0.27, 0.27, 0.04, 10), [0.20, 1.08, 0.08], cm);
      addPart('wood', new THREE.BoxGeometry(0.56, 0.38, 0.46), [-0.36, 0.80, -0.05], cm);
      addPart('straw', new THREE.BoxGeometry(0.66, 0.24, 0.68), [0.85, 0.12, 0.65], cm, [0, 0.3, 0]);
    }

    // Cozy W/SW Orchard & Hillside Picnic Vignettes (exact oriented deck exclusion so zero bare circular halo!)
    for (const [px, pz, prot] of [
      [-34.5, 29.0, 0.38],
      [-59.0, 28.0, -0.25]
    ]) {
      const py = getGhibliValleyHeight(px, pz);
      const pm = new THREE.Matrix4().compose(
        new THREE.Vector3(px, py, pz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, prot, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      this.cottageExclusions.push({
        x: px,
        z: pz,
        hw: 1.32,
        hd: 1.12,
        cosR: Math.cos(prot),
        sinR: Math.sin(prot),
        porchDepth: 0.0
      });
      this.contactAoSpots.push({ x: px, z: pz, rx: 1.65, rz: 1.45, rotY: prot, strength: 0.56 });
      // Low timber deck + rustic picnic table & twin benches + checkered canvas parasol
      addPart('wood', new THREE.BoxGeometry(2.6, 0.12, 2.2), [0, 0.06, 0], pm);
      addPart('wood', new THREE.BoxGeometry(1.45, 0.07, 0.78), [0, 0.76, 0], pm);
      addPart('wood', new THREE.BoxGeometry(0.10, 0.68, 0.64), [-0.52, 0.40, 0], pm);
      addPart('wood', new THREE.BoxGeometry(0.10, 0.68, 0.64), [0.52, 0.40, 0], pm);
      for (const bz of [-0.66, 0.66]) {
        addPart('wood', new THREE.BoxGeometry(1.42, 0.06, 0.32), [0, 0.44, bz], pm);
        addPart('wood', new THREE.BoxGeometry(0.08, 0.36, 0.26), [-0.52, 0.24, bz], pm);
        addPart('wood', new THREE.BoxGeometry(0.08, 0.36, 0.26), [0.52, 0.24, bz], pm);
      }
      addPart('wood', new THREE.CylinderGeometry(0.035, 0.04, 2.25, 8), [0, 1.15, 0], pm);
      addPart('canvas', new THREE.ConeGeometry(1.28, 0.48, 8), [0, 2.18, 0], pm);
      addPart('terracotta', new THREE.CylinderGeometry(1.29, 1.31, 0.11, 8, 1, true), [0, 1.92, 0], pm);
      addPart('wood', new THREE.BoxGeometry(0.46, 0.24, 0.36), [0.95, 0.22, 0.68], pm, [0, 0.4, 0]);
      addPart('flowers', new THREE.DodecahedronGeometry(0.12, 0), [0.95, 0.38, 0.68], pm, [0.4, 0.8, 0], '#d85a4a');
    }

    // Central Stone Village Well with Timber Roof & Bucket at (-6.2, -2.5)
    {
      const wx = -6.2;
      const wz = -2.5;
      const wy = getGhibliValleyHeight(wx, wz);
      const wMat = new THREE.Matrix4().makeTranslation(wx, wy, wz);
      this.exclusionCircles.push({ x: wx, z: wz, r: 1.9 });
      this.contactAoSpots.push({ x: wx, z: wz, rx: 1.45, rz: 1.45, rotY: 0, strength: 0.56 });
      addPart('stone', new THREE.CylinderGeometry(0.88, 0.94, 0.85, 14), [0, 0.42, 0], wMat);
      addPart('stone', new THREE.CylinderGeometry(0.98, 0.98, 0.12, 14), [0, 0.88, 0], wMat);
      addPart('wood', new THREE.BoxGeometry(0.12, 1.55, 0.12), [-0.76, 1.58, 0], wMat);
      addPart('wood', new THREE.BoxGeometry(0.12, 1.55, 0.12), [0.76, 1.58, 0], wMat);
      addPart('wood', new THREE.CylinderGeometry(0.07, 0.07, 1.42, 8), [0, 1.52, 0], wMat, [0, 0, Math.PI * 0.5]);
      addPart('terracotta', createGableRoofGeometry(2.15, 0.72, 1.45), [0, 2.28, 0], wMat);
      addPart('wood', new THREE.CylinderGeometry(0.18, 0.15, 0.28, 10), [0, 1.15, 0], wMat);
    }

    // Waterfront Terrace Props along the seaside stone promenade (crates, barrels, planters)
    for (const [px, pz] of [
      [-18.0, getCoastlineZ(-18.0) + 2.5],
      [14.5, getCoastlineZ(14.5) + 2.4],
      [29.5, getCoastlineZ(29.5) + 2.6],
      [-34.0, getCoastlineZ(-34.0) + 2.5]
    ]) {
      const py = getGhibliValleyHeight(px, pz) + 0.02;
      const pm = new THREE.Matrix4().makeTranslation(px, py, pz);
      this.contactAoSpots.push({ x: px, z: pz, rx: 0.85, rz: 0.75, rotY: 0, strength: 0.52 });
      addPart('wood', new THREE.BoxGeometry(0.68, 0.48, 0.52), [-0.28, 0.24, 0], pm, [0, 0.25, 0]);
      addPart('wood', new THREE.CylinderGeometry(0.24, 0.24, 0.68, 10), [0.35, 0.34, 0.12], pm);
      addPart('iron', new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), [0.35, 0.20, 0.12], pm);
      addPart('iron', new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), [0.35, 0.48, 0.12], pm);
    }

    // -------------------------------------------------------------------------
    // 4. Low Stone Garden Walls & Terraced Garden Stone Stairs
    // -------------------------------------------------------------------------
    const wallRuns = [
      { x1: -6.8, z1: -11.5, x2: -10.2, z2: -12.6 },
      { x1: 8.5, z1: -14.8, x2: 14.5, z2: -18.5 },
      { x1: -9.5, z1: 23.0, x2: -4.0, z2: 24.5 },
      { x1: 23.5, z1: -5.5, x2: 29.0, z2: -9.5 },
      { x1: 72.0, z1: -20.5, x2: 86.0, z2: -22.0 },
      { x1: -86.0, z1: -18.5, x2: -101.0, z2: -20.0 }
    ];
    for (const wr of wallRuns) {
      const xm = (wr.x1 + wr.x2) * 0.5;
      const zm = (wr.z1 + wr.z2) * 0.5;
      const len = Math.hypot(wr.x2 - wr.x1, wr.z2 - wr.z1);
      const yaw = -Math.atan2(wr.z2 - wr.z1, wr.x2 - wr.x1);
      const ym = getGhibliValleyHeight(xm, zm);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(xm, ym, zm),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      addPart('stone', new THREE.BoxGeometry(len, 0.78, 0.42), [0, 0.14, 0], m);
      addPart('stone', new THREE.BoxGeometry(len + 0.1, 0.12, 0.54), [0, 0.56, 0], m);
      // Stone corner gate piers
      addPart('stone', new THREE.BoxGeometry(0.56, 1.05, 0.56), [-len * 0.5, 0.28, 0], m);
      addPart('stone', new THREE.BoxGeometry(0.56, 1.05, 0.56), [len * 0.5, 0.28, 0], m);
      this.contactAoSpots.push({ x: xm, z: zm, rx: len * 0.56, rz: 0.65, rotY: yaw, strength: 0.42 });
    }

    // Sloped stone garden stair path linking the village walkway toward the Spirit Camphor hillock
    for (let st = 0; st < 7; st++) {
      const sx = -5.6 - st * 0.78;
      const sz = -10.8 + st * 0.14;
      const sy = getGhibliValleyHeight(sx, sz) - 0.08;
      const sMat = new THREE.Matrix4().compose(
        new THREE.Vector3(sx, sy, sz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.18, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      addPart('stone', new THREE.BoxGeometry(0.76, 0.34, 1.28), [0, 0, 0], sMat);
    }

    const villageGroup = new THREE.Group();
    villageGroup.name = 'GhibliHillsideVillage';

    const finishBucket = (key: keyof typeof buckets, mat: THREE.Material, name: string, shadow = true) => {
      const list = buckets[key];
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const mesh = new THREE.Mesh(merged, mat);
        mesh.name = name;
        mesh.castShadow = shadow;
        mesh.receiveShadow = shadow;
        villageGroup.add(mesh);
      }
    };

    finishBucket('wall', wallMat, 'VillageCreamWalls');
    finishBucket('terracotta', terracottaMat, 'VillageTerracottaRoofs');
    finishBucket('teal', tealRoofMat, 'VillageTealRoofs');
    finishBucket('stone', stoneMat, 'VillageStonePlinths');
    finishBucket('wood', woodMat, 'VillageTimberTrim');
    finishBucket('interior', interiorRoomMat, 'VillageWindowInteriorRooms', false);
    finishBucket('glow', windowGlowMat, 'VillageWarmWindows', false);
    finishBucket('glass', windowGlassMat, 'VillageReflectiveWindowGlass', false);
    finishBucket('shutter', shutterMat, 'VillageWindowShutters');
    finishBucket('iron', ironHingeMat, 'VillageWroughtIronHardware');
    finishBucket('canvas', sailCanvasMat, 'VillageCafeParasols');
    finishBucket('straw', strawMat, 'VillageMeadowHaystacks');
    finishBucket('flowers', flowerClusterMat, 'VillageFlowerBoxes');

    // -------------------------------------------------------------------------
    // 4. Fluttering Colorful Laundry Clotheslines
    // -------------------------------------------------------------------------
    this.clothMaterial = createGhibliClothMaterial();
    this.buildClothesline(villageGroup, woodMat, [-12.2, -18.8], [-16.2, -20.8]);
    this.buildClothesline(villageGroup, woodMat, [10.8, 25.0], [16.2, 24.0]);

    // Warm golden café terrace & bakery shopfront PointLights (within LightBudgetManager pool)
    const cafeLightA = new THREE.PointLight('#ffb75e', 2.2, 14.0, 1.5);
    cafeLightA.position.set(1.66, getGhibliValleyHeight(1.2, -10.4) + 2.35, -10.4);
    villageGroup.add(cafeLightA);

    const cafeLightB = new THREE.PointLight('#ffb75e', 2.0, 14.0, 1.5);
    cafeLightB.position.set(5.36, getGhibliValleyHeight(4.9, -15.9) + 2.35, -15.9);
    villageGroup.add(cafeLightB);

    this.scene.add(villageGroup);
    return chimneyPositions;
  }

  private buildClothesline(
    parent: THREE.Group,
    woodMat: THREE.Material,
    p1: [number, number],
    p2: [number, number]
  ): void {
    const y1 = getGhibliValleyHeight(p1[0], p1[1]);
    const y2 = getGhibliValleyHeight(p2[0], p2[1]);
    const postH = 2.45;

    const postGeos: THREE.BufferGeometry[] = [];
    for (const [px, py, pz] of [
      [p1[0], y1, p1[1]],
      [p2[0], y2, p2[1]]
    ]) {
      const pole = new THREE.CylinderGeometry(0.06, 0.08, postH + 0.5, 6);
      pole.translate(px, py + postH * 0.5 - 0.25, pz);
      postGeos.push(prepareForMerge(pole));
      pole.dispose();
    }

    const start = new THREE.Vector3(p1[0], y1 + postH - 0.15, p1[1]);
    const end = new THREE.Vector3(p2[0], y2 + postH - 0.15, p2[1]);
    const mid = start.clone().lerp(end, 0.5);
    mid.y -= 0.32;
    const ropeCurve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const ropeGeo = new THREE.TubeGeometry(ropeCurve, 16, 0.02, 4, false);
    postGeos.push(prepareForMerge(ropeGeo));
    ropeGeo.dispose();

    const mergedPosts = mergeGeometries(postGeos, false);
    postGeos.forEach((g) => g.dispose());
    if (mergedPosts) {
      const postMesh = new THREE.Mesh(mergedPosts, woodMat);
      postMesh.name = 'ClotheslinePostsAndRope';
      postMesh.castShadow = true;
      postMesh.frustumCulled = false;
      parent.add(postMesh);
    }

    const clothColors = ['#fef7e4', '#86c5f4', '#f79892', '#f7df79', '#a6d99a', '#e8b6dc'];
    const clothGeos: THREE.BufferGeometry[] = [];
    const tangent = new THREE.Vector3();
    const tmpColor = new THREE.Color();

    for (let i = 0; i < 6; i++) {
      const t = 0.14 + (i / 5) * 0.72;
      const pt = ropeCurve.getPointAt(t);
      ropeCurve.getTangentAt(t, tangent);
      const yaw = Math.atan2(tangent.x, tangent.z) - Math.PI * 0.5;

      const w = i % 2 === 0 ? 0.56 : 0.72;
      const h = i % 3 === 0 ? 0.92 : 0.68;
      const g = new THREE.PlaneGeometry(w, h, 4, 6);
      g.translate(0, -h * 0.5, 0);
      g.rotateY(yaw);
      g.translate(pt.x, pt.y, pt.z);

      const nonIdx = g.index ? g.toNonIndexed() : g.clone();
      g.dispose();
      tmpColor.set(clothColors[i % clothColors.length]);
      const count = nonIdx.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let v = 0; v < count; v++) {
        colors[v * 3] = tmpColor.r;
        colors[v * 3 + 1] = tmpColor.g;
        colors[v * 3 + 2] = tmpColor.b;
      }
      nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      clothGeos.push(nonIdx);
    }

    const mergedClothes = mergeGeometries(clothGeos, false);
    clothGeos.forEach((g) => g.dispose());
    if (mergedClothes && this.clothMaterial) {
      const clothesMesh = new THREE.Mesh(mergedClothes, this.clothMaterial);
      clothesMesh.name = 'FlutteringLaundryClothes';
      clothesMesh.frustumCulled = false;
      parent.add(clothesMesh);
    }
  }

  private buildChimneySmoke(
    chimneyPositions: Array<{ x: number; y: number; z: number }>,
    windDir2D: THREE.Vector2
  ): void {
    if (chimneyPositions.length === 0) return;

    const puffsPerChimney = 18;
    const count = chimneyPositions.length * puffsPerChimney;
    const geo = new THREE.PlaneGeometry(1.0, 1.0);
    const origins = new Float32Array(count * 4);
    const seeds = new Float32Array(count * 2);

    let idx = 0;
    for (let c = 0; c < chimneyPositions.length; c++) {
      const origin = chimneyPositions[c];
      for (let p = 0; p < puffsPerChimney; p++) {
        origins[idx * 4] = origin.x;
        origins[idx * 4 + 1] = origin.y;
        origins[idx * 4 + 2] = origin.z;
        origins[idx * 4 + 3] = c === 0 ? 1.15 : 0.85;
        seeds[idx * 2] = p / puffsPerChimney;
        seeds[idx * 2 + 1] = ((c * 1.37 + p * 0.43) % 1.0) * 6.28318;
        idx++;
      }
    }

    geo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origins, 4));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 2));

    this.smokeMaterial = createGhibliChimneySmokeMaterial(windDir2D);
    const mesh = new THREE.InstancedMesh(geo, this.smokeMaterial, count);
    mesh.name = 'BakeryChimneySmoke';
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, identity);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.scene.add(mesh);
  }

  private createCrossedLeafCardGeometry(cardSize: number): THREE.BufferGeometry {
    const hs = cardSize * 0.5;
    const arch = cardSize * 0.14;
    // Two gently arched intersecting botanical cards so foliage clusters stay voluminous from every 360° angle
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

  private createFoliageCardMaterial(
    leafAtlas: THREE.Texture,
    sunDir: THREE.Vector3,
    windSpeed: number
  ): { material: THREE.MeshStandardMaterial; depthMaterial: THREE.MeshDepthMaterial } {
    const windUniform = {
      uTime: { value: 0.0 },
      uWindSpeed: { value: windSpeed }
    };
    this.foliageWindUniforms.push(windUniform);

    const material = new THREE.MeshStandardMaterial({
      map: leafAtlas,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.0
    });

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniform.uTime;
      shader.uniforms.uWindSpeed = windUniform.uWindSpeed;
      shader.uniforms.uSunDirection = { value: sunDir.clone().normalize() };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uWindSpeed;
          varying vec3 vLeafWorldPos;
          varying vec3 vLeafWorldNormal;`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          #ifdef USE_INSTANCING
            vLeafWorldNormal = normalize((modelMatrix * instanceMatrix * vec4(objectNormal, 0.0)).xyz);
          #else
            vLeafWorldNormal = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);
          #endif`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float leafSwayMask = clamp(uv.y, 0.0, 1.0);
          #ifdef USE_INSTANCING
            vec3 instOrigin = vec3(instanceMatrix[3].xyz);
          #else
            vec3 instOrigin = vec3(0.0);
          #endif
          float leafPhase = instOrigin.x * 0.65 + instOrigin.z * 0.55 + instOrigin.y * 0.42;
          float leafGust = sin(uTime * (0.75 + uWindSpeed * 0.35) + leafPhase) * 0.032
                         + cos(uTime * (1.3 + uWindSpeed * 0.45) + leafPhase * 1.6) * 0.014;
          transformed.x += leafGust * leafSwayMask;
          transformed.y += leafGust * 0.32 * leafSwayMask;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          #ifdef USE_INSTANCING
            vLeafWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
            vLeafWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uSunDirection;
          varying vec3 vLeafWorldPos;
          varying vec3 vLeafWorldNormal;`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 leafViewDir = normalize(cameraPosition - vLeafWorldPos);
          vec3 leafSunDir = normalize(uSunDirection);
          float leafBacklit = pow(clamp(dot(leafViewDir, -leafSunDir), 0.0, 1.0), 2.1);
          float leafTopSun = clamp(dot(normalize(vLeafWorldNormal), leafSunDir) * 0.5 + 0.5, 0.0, 1.0);
          outgoingLight += diffuseColor.rgb * (leafBacklit * 0.56 + leafTopSun * 0.24) * vec3(1.12, 1.22, 0.68);
          #include <opaque_fragment>`
        );
    };
    material.customProgramCacheKey = () => 'ghibli-botanical-foliage-v1';

    const depthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: leafAtlas,
      alphaTest: 0.45,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(depthMaterial);

    return { material, depthMaterial };
  }

  private buildSpiritCamphorTree(
    pbr: PbrSceneAssets,
    sunDir: THREE.Vector3,
    _windDir2D: THREE.Vector2
  ): void {
    const tx = -16.5;
    const tz = -10.5;
    const ty = getGhibliValleyHeight(tx, tz) - 0.35;
    // Only exclude the solid inner trunk core so grass, moss, and wildflowers weave naturally between buttress roots
    this.exclusionCircles.push({ x: tx, z: tz, r: 1.85 });
    this.contactAoSpots.push({ x: tx, z: tz, rx: 4.2, rz: 4.2, rotY: 0, strength: 0.68 });

    const treeGroup = new THREE.Group();
    treeGroup.name = 'SpiritCamphorTree';

    const barkMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.oakBark.map,
        normalMap: pbr.oakBark.normalMap,
        normalScale: new THREE.Vector2(1.9, 1.9),
        roughnessMap: pbr.oakBark.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.oakBark.aoMap,
        aoMapIntensity: 0.92,
        vertexColors: true
      }),
      {
        macroScale: 0.38,
        mossHeight: ty + 1.85,
        mossColor: '#3a5926',
        dampRoughness: 0.48,
        dirtTint: '#3e2d1e'
      }
    );

    // 1. Gnarled Crooked Trunk, Mossy Buttress Roots & Multi-Tier Spreading Oak/Camphor Limbs
    const trunkGeos: THREE.BufferGeometry[] = [];
    const pushBranch = (
      pts: Array<[number, number, number]>,
      rStart: number,
      rEnd: number,
      rSegs: number,
      tSegs: number,
      opts: Parameters<typeof createBranchTubeGeometry>[5]
    ) => {
      const vecPts = pts.map(([x, y, z]) => new THREE.Vector3(tx + x, ty + y, tz + z));
      const g = createBranchTubeGeometry(vecPts, rStart, rEnd, rSegs, tSegs, opts);
      trunkGeos.push(prepareForMerge(g, undefined, true));
      g.dispose();
    };

    // Core ancient crooked trunk (uvScale tuned for oakBark repeat 5x7)
    pushBranch(
      [
        [0, -0.5, 0],
        [-0.18, 1.4, 0.12],
        [0.14, 3.2, -0.10],
        [0.05, 5.2, 0.06],
        [-0.12, 6.9, 0.0]
      ],
      1.95,
      0.92,
      14,
      14,
      { furrowAmp: 0.11, buttressFluting: 0.36, mossHeightRatio: 0.52, rootAoRatio: 0.22, uvScaleU: 0.85, uvScaleV: 7.2, seed: 1.7 }
    );

    // 9 twisted sinuous buttress root extensions & forked tendrils gripping the hillside knoll
    for (let r = 0; r < 9; r++) {
      const ang = (r / 9) * Math.PI * 2 + 0.24;
      const twistAng1 = ang + ((r % 2 === 0 ? 1 : -1) * 0.14);
      const twistAng2 = ang + ((r % 2 === 0 ? -1 : 1) * 0.18);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const reach = 4.2 + (r % 3) * 0.45;
      const midX = tx + Math.cos(twistAng1) * (reach * 0.55);
      const midZ = tz + Math.sin(twistAng1) * (reach * 0.55);
      const endX = tx + Math.cos(twistAng2) * reach;
      const endZ = tz + Math.sin(twistAng2) * reach;
      const groundAtMid = getGhibliValleyHeight(midX, midZ) - ty + 0.06;
      const groundAtTip = getGhibliValleyHeight(endX, endZ) - ty - 0.28;
      pushBranch(
        [
          [ca * 0.72, 2.15, sa * 0.72],
          [Math.cos(twistAng1) * 1.65, 0.96, Math.sin(twistAng1) * 1.65],
          [midX - tx, groundAtMid, midZ - tz],
          [endX - tx, groundAtTip, endZ - tz]
        ],
        0.78,
        0.16,
        8,
        10,
        { furrowAmp: 0.10, mossHeightRatio: 0.88, rootAoRatio: 0.12, uvScaleU: 0.75, uvScaleV: 3.4, seed: r * 2.3 }
      );

      // Secondary root tendril branching laterally across the mossy turf
      const forkAng = twistAng2 + (r % 2 === 0 ? 0.48 : -0.48);
      const forkReach = reach * 0.95;
      const fx = tx + Math.cos(forkAng) * forkReach;
      const fz = tz + Math.sin(forkAng) * forkReach;
      const groundAtFork = getGhibliValleyHeight(fx, fz) - ty - 0.25;
      pushBranch(
        [
          [midX - tx, groundAtMid + 0.05, midZ - tz],
          [(midX - tx + fx - tx) * 0.5, (groundAtMid + groundAtFork) * 0.5 + 0.08, (midZ - tz + fz - tz) * 0.5],
          [fx - tx, groundAtFork, fz - tz]
        ],
        0.28,
        0.08,
        6,
        6,
        { furrowAmp: 0.08, mossHeightRatio: 0.92, rootAoRatio: 0.10, uvScaleU: 0.6, uvScaleV: 2.8, seed: r * 4.1 + 1.2 }
      );
    }

    // Crooked primary limbs + wide-spreading forked boughs creating airy sub-crowns with visible sky gaps
    const primaryLimbs: Array<{ pts: Array<[number, number, number]>; r0: number; r1: number; seed: number }> = [
      { pts: [[0.0, 4.8, 0.0], [-1.5, 6.2, 0.4], [-3.4, 7.8, 0.9], [-5.2, 9.2, 1.3]], r0: 0.86, r1: 0.30, seed: 3.1 },
      { pts: [[0.0, 5.0, 0.0], [1.6, 6.3, -0.4], [3.5, 7.9, -0.9], [5.3, 9.3, -1.2]], r0: 0.84, r1: 0.28, seed: 5.4 },
      { pts: [[0.0, 5.2, 0.0], [0.4, 6.6, 1.5], [1.0, 8.2, 3.2], [1.4, 9.6, 4.8]], r0: 0.80, r1: 0.26, seed: 7.2 },
      { pts: [[0.0, 5.0, 0.0], [-0.4, 6.4, -1.6], [-1.0, 8.0, -3.3], [-1.5, 9.5, -4.9]], r0: 0.80, r1: 0.26, seed: 9.8 },
      { pts: [[-0.1, 6.1, 0.0], [-1.3, 8.0, -1.4], [-2.7, 10.1, -2.4], [-3.8, 11.9, -3.1]], r0: 0.68, r1: 0.22, seed: 11.4 },
      { pts: [[0.1, 6.2, 0.0], [1.2, 8.2, 1.4], [2.6, 10.2, 2.3], [3.7, 12.1, 2.9]], r0: 0.68, r1: 0.22, seed: 13.9 },
      { pts: [[-0.08, 6.5, 0.05], [0.22, 8.8, -0.18], [-0.18, 11.2, 0.14], [0.06, 13.4, -0.08]], r0: 0.72, r1: 0.20, seed: 15.2 }
    ];

    const boughLeafAnchors: Array<{ x: number; y: number; z: number; radius: number }> = [];
    const rand = mulberry32(8421);

    for (const limb of primaryLimbs) {
      pushBranch(limb.pts, limb.r0, limb.r1, 9, 10, {
        furrowAmp: 0.08,
        mossHeightRatio: 0.22,
        rootAoRatio: 0.0,
        uvScaleU: 0.68,
        uvScaleV: 4.2,
        seed: limb.seed
      });

      // Secondary & tertiary forked sub-boughs radiating outward so interior branches and sky gaps remain visible
      const mid = limb.pts[2];
      const tip = limb.pts[3];
      boughLeafAnchors.push({ x: tip[0], y: tip[1] + 0.55, z: tip[2], radius: 1.82 });

      for (let s = 0; s < 3; s++) {
        const basePt = s === 0 ? mid : tip;
        const spreadAng = (s - 1) * 1.12 + (rand() - 0.5) * 0.42 + limb.seed;
        const dx = Math.cos(spreadAng) * (1.75 + rand() * 0.85);
        const dz = Math.sin(spreadAng) * (1.75 + rand() * 0.85);
        const dy = 0.75 + rand() * 1.15;
        const subTip: [number, number, number] = [basePt[0] + dx, basePt[1] + dy, basePt[2] + dz];
        pushBranch(
          [basePt, [(basePt[0] + subTip[0]) * 0.5, (basePt[1] + subTip[1]) * 0.5 + 0.28, (basePt[2] + subTip[2]) * 0.5], subTip],
          limb.r1 * 0.85,
          0.085,
          6,
          6,
          { furrowAmp: 0.06, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 0.58, uvScaleV: 3.4, seed: limb.seed + s * 3.1 }
        );
        boughLeafAnchors.push({ x: subTip[0], y: subTip[1] + 0.35, z: subTip[2], radius: 1.48 });
      }
    }

    // Distinct upper crown sub-canopies
    boughLeafAnchors.push({ x: 0.0, y: 13.8, z: 0.0, radius: 1.95 });
    boughLeafAnchors.push({ x: -2.1, y: 12.9, z: 1.8, radius: 1.65 });
    boughLeafAnchors.push({ x: 2.2, y: 12.8, z: -1.7, radius: 1.65 });

    const mergedTrunk = mergeGeometries(trunkGeos, false);
    trunkGeos.forEach((g) => g.dispose());
    if (mergedTrunk) {
      const trunkMesh = new THREE.Mesh(mergedTrunk, barkMat);
      trunkMesh.name = 'SpiritCamphorTrunk';
      trunkMesh.castShadow = true;
      trunkMesh.receiveShadow = true;
      treeGroup.add(trunkMesh);
    }

    // Fine interior woody twigs (InstancedMesh) peeking inside the Spirit Camphor crown gaps
    const camphorTwigCount = 340;
    const camphorTwigGeo = createWoodyTwigSprayGeometry(2.7);
    const camphorTwigs = new THREE.InstancedMesh(camphorTwigGeo, barkMat, camphorTwigCount);
    camphorTwigs.name = 'SpiritCamphorTwigs';
    camphorTwigs.castShadow = true;
    camphorTwigs.receiveShadow = true;
    const twigDummy = new THREE.Matrix4();
    const twigPos = new THREE.Vector3();
    const twigQuat = new THREE.Quaternion();
    const twigEuler = new THREE.Euler();
    const twigScale = new THREE.Vector3();
    for (let t = 0; t < camphorTwigCount; t++) {
      const anchor = boughLeafAnchors[t % boughLeafAnchors.length];
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const rad = anchor.radius * (0.20 + 0.65 * Math.cbrt(rand()));
      const lx = anchor.x + rad * Math.sin(phi) * Math.cos(theta);
      const ly = anchor.y + rad * Math.cos(phi) * 0.72;
      const lz = anchor.z + rad * Math.sin(phi) * Math.sin(theta);
      twigPos.set(tx + lx, ty + ly, tz + lz);
      twigEuler.set((rand() - 0.5) * 1.4, rand() * Math.PI * 2, (rand() - 0.5) * 1.4);
      twigQuat.setFromEuler(twigEuler);
      const ts = 0.85 + rand() * 0.65;
      twigScale.set(ts, ts, ts);
      twigDummy.compose(twigPos, twigQuat, twigScale);
      camphorTwigs.setMatrixAt(t, twigDummy);
    }
    camphorTwigs.instanceMatrix.needsUpdate = true;
    treeGroup.add(camphorTwigs);

    // 2. Thousands of Airy Alpha-Tested Botanical Leaf-Card Sub-Crowns (deep core AO -> sunlit top shell)
    const leafCount = 2200;
    const leafCardGeo = this.createCrossedLeafCardGeometry(1.18);
    const { material: leafMat, depthMaterial: leafDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );

    const foliageMesh = new THREE.InstancedMesh(leafCardGeo, leafMat, leafCount);
    foliageMesh.name = 'SpiritCamphorFoliage';
    foliageMesh.castShadow = true;
    foliageMesh.receiveShadow = true;
    foliageMesh.customDepthMaterial = leafDepthMat;

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();

    const innerShadowCol = new THREE.Color('#143010');
    const midEmeraldCol = new THREE.Color('#346624');
    const sunlitGoldCol = new THREE.Color('#729e3a');

    const crownCenterY = 10.6;
    for (let i = 0; i < leafCount; i++) {
      const anchor = boughLeafAnchors[i % boughLeafAnchors.length];
      // Outer bough-shell clustering leaves open sky gaps and visible forked limbs in the interior
      const u1 = rand();
      const u2 = rand();
      const u3 = rand();
      const theta = u1 * Math.PI * 2;
      const phi = Math.acos(2 * u2 - 1);
      const r = anchor.radius * (0.42 + 0.58 * Math.cbrt(u3));

      const lx = anchor.x + r * Math.sin(phi) * Math.cos(theta);
      const ly = anchor.y + r * Math.cos(phi) * 0.72;
      const lz = anchor.z + r * Math.sin(phi) * Math.sin(theta);

      pos.set(tx + lx, ty + ly, tz + lz);
      euler.set((rand() - 0.5) * 1.3, rand() * Math.PI * 2, (rand() - 0.5) * 1.3);
      quat.setFromEuler(euler);
      const s = 0.72 + rand() * 0.52;
      scale.set(s, s * (0.9 + rand() * 0.25), s);
      dummy.compose(pos, quat, scale);
      foliageMesh.setMatrixAt(i, dummy);

      // Deep interior crown core AO + sunlit top-shell highlight
      const distFromCore = Math.hypot(lx, (ly - crownCenterY) * 1.15, lz) / 6.8;
      const subShellRatio = r / Math.max(0.1, anchor.radius);
      const heightRatio = Math.max(0, Math.min(1, (ly - 7.4) / 7.4));
      const sunDot = Math.max(0, (lx * sunDir.x + (ly - crownCenterY) * sunDir.y + lz * sunDir.z) / 5.5);
      const lightFactor = Math.max(0, Math.min(1, distFromCore * 0.34 + subShellRatio * 0.24 + heightRatio * 0.38 + sunDot * 0.24 + (rand() - 0.5) * 0.12));

      if (lightFactor < 0.44) {
        col.copy(innerShadowCol).lerp(midEmeraldCol, lightFactor / 0.44);
      } else {
        col.copy(midEmeraldCol).lerp(sunlitGoldCol, (lightFactor - 0.44) / 0.56);
      }
      foliageMesh.setColorAt(i, col);
    }
    foliageMesh.instanceMatrix.needsUpdate = true;
    if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
    treeGroup.add(foliageMesh);

    // 3. Mossy Stone Shrine Lantern & Wooden Shrine Gate beside the Camphor Tree
    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap
      }),
      {
        macroScale: 0.45,
        mossHeight: getGhibliValleyHeight(-12.5, -10.0) + 0.65,
        mossColor: '#3f6428',
        dampRoughness: 0.42,
        dirtTint: '#483f30'
      }
    );
    const lanternCoreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdf8a') });

    const lx = -12.5;
    const lz = -10.0;
    const ly = getGhibliValleyHeight(lx, lz);
    this.contactAoSpots.push({ x: lx, z: lz, rx: 0.78, rz: 0.78, rotY: 0, strength: 0.52 });
    const lanternGeos: THREE.BufferGeometry[] = [];
    const addLanternPart = (g: THREE.BufferGeometry, yOff: number) => {
      g.translate(lx, ly + yOff, lz);
      lanternGeos.push(prepareForMerge(g));
      g.dispose();
    };
    addLanternPart(new THREE.BoxGeometry(0.7, 0.25, 0.7), 0.12);
    addLanternPart(new THREE.CylinderGeometry(0.18, 0.22, 0.95, 6), 0.72);
    addLanternPart(new THREE.BoxGeometry(0.55, 0.12, 0.55), 1.24);
    addLanternPart(new THREE.ConeGeometry(0.56, 0.36, 4), 1.88);

    const mergedLantern = mergeGeometries(lanternGeos, false);
    lanternGeos.forEach((g) => g.dispose());
    if (mergedLantern) {
      const lanternMesh = new THREE.Mesh(mergedLantern, stoneMat);
      lanternMesh.name = 'MossyStoneLantern';
      lanternMesh.castShadow = true;
      lanternMesh.receiveShadow = true;
      treeGroup.add(lanternMesh);
    }
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.28), lanternCoreMat);
    core.position.set(lx, ly + 1.48, lz);
    treeGroup.add(core);

    // Stepped Stone Approach Path from the cobblestone road/plaza up to the Spirit Camphor Knoll
    const gateYaw = 0.68;
    const gateBaseGeos: THREE.BufferGeometry[] = [];
    const addGateStone = (g: THREE.BufferGeometry, wx: number, wy: number, wz: number, yaw = 0) => {
      g.rotateY(yaw);
      g.translate(wx, wy, wz);
      gateBaseGeos.push(prepareForMerge(g));
      g.dispose();
    };
    const approachStart = new THREE.Vector2(-5.2, -3.2);
    const approachEnd = new THREE.Vector2(-13.2, -8.2);
    const approachSteps = 14;
    for (let st = 0; st <= approachSteps; st++) {
      const t = st / approachSteps;
      const sx = approachStart.x + (approachEnd.x - approachStart.x) * t;
      const sz = approachStart.y + (approachEnd.y - approachStart.y) * t;
      const sy = getGhibliValleyHeight(sx, sz) + 0.02;
      this.exclusionCircles.push({ x: sx, z: sz, r: 0.95 });
      const stepW = st === approachSteps ? 2.6 : 1.75;
      const stepD = st === approachSteps ? 2.2 : 0.72;
      addGateStone(
        scaleGeometryUvs(new THREE.BoxGeometry(stepW, 0.20, stepD), 1.0, 0.5),
        sx,
        sy,
        sz,
        gateYaw
      );
    }
    const mergedApproach = mergeGeometries(gateBaseGeos, false);
    gateBaseGeos.forEach((g) => g.dispose());
    if (mergedApproach) {
      const approachMesh = new THREE.Mesh(mergedApproach, stoneMat);
      approachMesh.name = 'SpiritShrineSteppedApproach';
      approachMesh.castShadow = true;
      approachMesh.receiveShadow = true;
      treeGroup.add(approachMesh);
    }

    this.scene.add(treeGroup);
  }

  /**
   * Builds organic multi-branching coastal conifers & cypresses with gnarled bark trunks,
   * ascending lateral limbs, interior woody twigs, and layered botanical needle alpha-cards
   * (completely replacing the old stacked-cone pine trees).
   */
  private buildBotanicalConifers(pbr: PbrSceneAssets, sunDir: THREE.Vector3): void {
    // Organic clustered groves with varied scales & natural gaps (never a rigid picket-fence row!)
    const spots: Array<[number, number, number]> = [
      // Clustered Headland Lighthouse & Keeper's Garden pines
      [-55.5, -17.0, 1.24], [-53.2, -14.8, 0.82], [-50.2, -15.6, 1.08],
      [-70.5, -23.0, 1.30], [-67.8, -20.5, 0.78], [-65.2, -17.2, 1.04],
      [-45.8, -19.5, 0.92], [-42.6, -16.8, 1.18],
      // Framing Windmill Bakery & Coastal Cove Clusters
      [19.4, -14.4, 1.22], [22.2, -11.8, 0.84], [-19.8, -19.8, 1.18], [-22.6, -16.8, 0.76],
      [34.2, -18.8, 1.32], [37.4, -15.6, 0.88], [39.8, -17.8, 1.05],
      // Upper Cobblestone Road & Milestone Archway flanking clusters
      [getGhibliRoadCenterX(62) - 5.8, 61.5, 1.18], [getGhibliRoadCenterX(62) + 6.0, 63.2, 0.92],
      [getGhibliRoadCenterX(74) - 6.4, 73.0, 0.84], [getGhibliRoadCenterX(74) + 5.6, 75.5, 1.26],
      [getGhibliRoadCenterX(86) - 5.8, 86.8, 1.30], [getGhibliRoadCenterX(86) + 6.2, 85.0, 0.86],
      [getGhibliRoadCenterX(96) - 5.9, 97.5, 1.36], [getGhibliRoadCenterX(96) + 6.0, 98.2, 1.14],
      // East & West Bell-Tower focal silhouettes (varied pairs/trios)
      [66.2, -18.8, 1.28], [69.0, -17.2, 0.78], [74.2, -19.2, 1.10],
      [-80.4, -16.2, 1.24], [-83.0, -18.4, 0.80], [-88.2, -17.0, 1.12],
      // Natural clustered mountain-foothill & ridge groves (breaking up silhouettes organically)
      [-76, 15, 1.28], [-79, 18, 0.84], [-89, 27, 1.36], [-92, 31, 0.90],
      [-99, 43, 1.18], [-112, 34, 1.38], [-115, 37, 0.82],
      [-120, 56, 1.35], [-104, 72, 1.24], [-132, 74, 1.40], [-86, 88, 1.22],
      [-64, 52, 1.16], [-136, 18, 1.32], [84, 16, 1.26], [87, 19, 0.82],
      [96, 36, 1.32], [114, 58, 1.30], [102, 78, 1.22], [126, 74, 1.38],
      // NW & W Foothill Clustered Conifers (irregular heights & clusters, no straight fence line)
      [-122, -14, 1.34], [-125, -17, 0.86], [-137, -10, 1.42], [-141, -13, 0.94],
      [-149, -4, 1.28], [-156, 7, 1.44], [-143, 5, 1.12], [-152, 22, 1.34],
      [-164, 14, 1.38], [-167, 0, 1.06],
      // Clustered coastal pines across W/SW, NW, E/SE & NE flanks
      [-75, -21, 1.22], [-72, -18, 0.74], [-83, -7, 1.30], [-95, 6, 1.18],
      [-108, -5, 1.26], [-111, -2, 0.82], [-58, 32, 1.15], [-66, 46, 1.28], [-48, 66, 1.24],
      [52, -15, 1.24], [55, -18, 0.78], [61, -7, 1.18], [72, 5, 1.26],
      [91, -11, 1.30], [94, -14, 0.82], [106, -9, 1.18], [109, -6, 0.76],
      [104, 14, 1.26], [58, 36, 1.18], [76, 52, 1.28]
    ];

    const trunkParts: THREE.BufferGeometry[] = [];
    const mainTrunk = createBranchTubeGeometry(
      [
        new THREE.Vector3(0, -0.30, 0),
        new THREE.Vector3(-0.06, 2.2, 0.04),
        new THREE.Vector3(0.05, 5.1, -0.04),
        new THREE.Vector3(-0.03, 7.6, 0.02),
        new THREE.Vector3(0.0, 9.4, 0.0)
      ],
      0.34,
      0.06,
      8,
      10,
      { furrowAmp: 0.09, buttressFluting: 0.26, mossHeightRatio: 0.42, rootAoRatio: 0.22, uvScaleU: 0.45, uvScaleV: 6.5, seed: 3.4 }
    );
    trunkParts.push(prepareForMerge(mainTrunk, undefined, true));
    mainTrunk.dispose();

    // Flared root buttresses
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + 0.35;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rootGeo = createBranchTubeGeometry(
        [
          new THREE.Vector3(ca * 0.14, 0.48, sa * 0.14),
          new THREE.Vector3(ca * 0.46, 0.10, sa * 0.46),
          new THREE.Vector3(ca * 0.78, -0.24, sa * 0.78)
        ],
        0.13,
        0.04,
        5,
        4,
        { furrowAmp: 0.06, mossHeightRatio: 0.85, rootAoRatio: 0.12, uvScaleU: 0.4, uvScaleV: 3.2, seed: 6.1 + r }
      );
      trunkParts.push(prepareForMerge(rootGeo, undefined, true));
      rootGeo.dispose();
    }

    // Organic ascending conifer bough whorls tapering naturally toward an irregular spire
    const boughAnchors: Array<{ x: number; y: number; z: number; r: number }> = [];
    const whorls = 7;
    for (let w = 0; w < whorls; w++) {
      const t = w / (whorls - 1);
      const yBase = 1.9 + t * 6.7;
      const limbLen = 2.05 - t * 1.52;
      const limbsInWhorl = w < 4 ? 4 : 3;
      for (let l = 0; l < limbsInWhorl; l++) {
        const ang = (l / limbsInWhorl) * Math.PI * 2 + w * 0.85;
        const tipX = Math.cos(ang) * limbLen;
        const tipZ = Math.sin(ang) * limbLen;
        const tipY = yBase + 0.55 + t * 0.45;
        const bough = createBranchTubeGeometry(
          [
            new THREE.Vector3(0, yBase, 0),
            new THREE.Vector3(tipX * 0.52, yBase + 0.22, tipZ * 0.52),
            new THREE.Vector3(tipX, tipY, tipZ)
          ],
          0.085 * (1 - t * 0.55),
          0.024,
          5,
          4,
          { furrowAmp: 0.05, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 0.4, uvScaleV: 3.0, seed: w * 3.1 + l }
        );
        trunkParts.push(prepareForMerge(bough, undefined, true));
        bough.dispose();
        boughAnchors.push({ x: tipX * 0.52, y: yBase + 0.24, z: tipZ * 0.52, r: 0.86 - t * 0.38 });
        boughAnchors.push({ x: tipX * 0.86, y: tipY + 0.14, z: tipZ * 0.86, r: 0.94 - t * 0.42 });
      }
    }
    boughAnchors.push({ x: 0, y: 9.75, z: 0, r: 0.44 });
    boughAnchors.push({ x: 0, y: 8.95, z: 0, r: 0.56 });
    boughAnchors.push({ x: 0, y: 7.55, z: 0, r: 0.72 });

    const trunkGeo = mergeGeometries(trunkParts, false)!;
    trunkParts.forEach((g) => g.dispose());

    const barkMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.oakBark.map,
        normalMap: pbr.oakBark.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.oakBark.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.oakBark.aoMap,
        vertexColors: true
      }),
      { macroScale: 0.40, mossHeight: 1.4, mossColor: '#355424', dampRoughness: 0.48, dirtTint: '#3a2a1c' }
    );

    const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, spots.length);
    trunks.name = 'BotanicalConiferTrunks';
    trunks.castShadow = true;
    trunks.receiveShadow = true;

    const twigsPerTree = 14;
    const twigGeo = createWoodyTwigSprayGeometry(7.3);
    const twigs = new THREE.InstancedMesh(twigGeo, barkMat, spots.length * twigsPerTree);
    twigs.name = 'BotanicalConiferTwigs';
    twigs.castShadow = true;

    const cardsPerTree = 220;
    const leafGeo = this.createCrossedLeafCardGeometry(1.52);
    const { material: needleMat, depthMaterial: needleDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );
    const foliage = new THREE.InstancedMesh(leafGeo, needleMat, spots.length * cardsPerTree);
    foliage.name = 'BotanicalConiferFoliage';
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    foliage.customDepthMaterial = needleDepthMat;

    const rand = mulberry32(6143);
    const treeMat = new THREE.Matrix4();
    const cardMat = new THREE.Matrix4();
    const combinedMat = new THREE.Matrix4();
    const pVec = new THREE.Vector3();
    const qQuat = new THREE.Quaternion();
    const eEuler = new THREE.Euler();
    const sVec = new THREE.Vector3();
    const col = new THREE.Color();

    const innerConifer = new THREE.Color('#102812');
    const midConifer = new THREE.Color('#285426');
    const tipConifer = new THREE.Color('#4d7d34');

    let cardIdx = 0;
    let twigIdx = 0;
    spots.forEach(([x, z, s], i) => {
      const y = getGhibliValleyHeight(x, z) - 0.14;
      // Trunk core only so grass, clover, and woodland wildflowers hug conifer roots with zero circular halo
      this.exclusionCircles.push({ x, z, r: 0.34 * s });
      this.contactAoSpots.push({ x, z, rx: 1.35 * s, rz: 1.35 * s, rotY: 0, strength: 0.56 });

      const leanX = (rand() - 0.5) * 0.14;
      const leanZ = (rand() - 0.5) * 0.14;
      const hStretch = 0.82 + rand() * 0.44;
      eEuler.set(leanX, rand() * Math.PI * 2, leanZ);
      qQuat.setFromEuler(eEuler);
      treeMat.compose(
        new THREE.Vector3(x, y, z),
        qQuat,
        new THREE.Vector3(s * (0.90 + rand() * 0.24), s * hStretch, s * (0.90 + rand() * 0.24))
      );
      trunks.setMatrixAt(i, treeMat);

      for (let t = 0; t < twigsPerTree; t++) {
        const anchor = boughAnchors[t % boughAnchors.length];
        const ang = rand() * Math.PI * 2;
        const rad = anchor.r * (0.25 + 0.55 * rand());
        pVec.set(anchor.x + Math.cos(ang) * rad, anchor.y + (rand() - 0.5) * 0.4, anchor.z + Math.sin(ang) * rad);
        eEuler.set((rand() - 0.5) * 0.9, rand() * Math.PI * 2, (rand() - 0.5) * 0.9);
        qQuat.setFromEuler(eEuler);
        const ts = 0.52 + rand() * 0.38;
        sVec.set(ts, ts, ts);
        cardMat.compose(pVec, qQuat, sVec);
        combinedMat.multiplyMatrices(treeMat, cardMat);
        twigs.setMatrixAt(twigIdx++, combinedMat);
      }

      for (let k = 0; k < cardsPerTree; k++) {
        const anchor = boughAnchors[k % boughAnchors.length];
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        const shell = 0.35 + 0.65 * Math.cbrt(rand());
        const rad = anchor.r * shell;
        const lx = anchor.x + rad * Math.sin(phi) * Math.cos(theta);
        const ly = anchor.y + rad * Math.cos(phi) * 0.62;
        const lz = anchor.z + rad * Math.sin(phi) * Math.sin(theta);

        pVec.set(lx, ly, lz);
        eEuler.set((rand() - 0.5) * 1.1, rand() * Math.PI * 2, (rand() - 0.5) * 1.1);
        qQuat.setFromEuler(eEuler);
        const cs = 0.92 + rand() * 0.52;
        sVec.set(cs, cs * 0.88, cs);
        cardMat.compose(pVec, qQuat, sVec);
        combinedMat.multiplyMatrices(treeMat, cardMat);
        foliage.setMatrixAt(cardIdx, combinedMat);

        const hNorm = Math.max(0, Math.min(1, (ly - 1.8) / 8.2));
        const lf = Math.max(0, Math.min(1, shell * 0.45 + hNorm * 0.42 + (rand() - 0.5) * 0.14));
        if (lf < 0.45) {
          col.copy(innerConifer).lerp(midConifer, lf / 0.45);
        } else {
          col.copy(midConifer).lerp(tipConifer, (lf - 0.45) / 0.55);
        }
        foliage.setColorAt(cardIdx, col);
        cardIdx++;
      }
    });

    trunks.instanceMatrix.needsUpdate = true;
    twigs.instanceMatrix.needsUpdate = true;
    foliage.instanceMatrix.needsUpdate = true;
    if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;

    this.scene.add(trunks);
    this.scene.add(twigs);
    this.scene.add(foliage);
  }

  /**
   * Builds airy multi-card botanical flowering shrubs & outer hillside hedgerows with
   * branching woody twigs, dark leaf-card occlusion, and delicate blossom clusters
   * (replacing smooth pastel clay-blob spheres).
   */
  private buildFloweringShrubs(pbr: PbrSceneAssets, sunDir: THREE.Vector3): void {
    const shrubSpecs: Array<{ x: number; z: number; s: number; hasFlowers: boolean }> = [];
    const rand = mulberry32(5521);

    const pushIfClear = (x: number, z: number, s: number, hasFlowers: boolean) => {
      if (this.isExcludedFromFlora(x, z)) return;
      const roadDist = Math.abs(x - getGhibliRoadCenterX(z));
      if (roadDist < 2.65 && z < 97.0) return;
      if (x > -5.5 && x < 10.5 && z > -19.5 && z < -7.5) return;
      const y = getGhibliValleyHeight(x, z);
      if (y < GHIBLI_SEA_LEVEL + 0.75) return;
      shrubSpecs.push({ x, z, s, hasFlowers });
    };

    // 1. Flowering garden shrubs around Headland Lighthouse, Bakery terrace edge, Archway, Pier & Spring Pond
    const gardenClusters: Array<{ cx: number; cz: number; rMin: number; rMax: number; count: number }> = [
      { cx: -62.0, cz: -26.0, rMin: 6.2, rMax: 11.5, count: 22 },
      { cx: 12.8, cz: -10.5, rMin: 6.8, rMax: 11.8, count: 16 },
      { cx: getGhibliRoadCenterX(96), cz: 96.0, rMin: 3.8, rMax: 10.5, count: 18 },
      { cx: 24.5, cz: getCoastlineZ(24.5) + 4.8, rMin: 2.2, rMax: 7.5, count: 12 },
      { cx: getGhibliRillCenterX(27.5), cz: 27.5, rMin: 3.6, rMax: 6.5, count: 14 },
      { cx: -10.2, cz: -5.6, rMin: 2.8, rMax: 5.5, count: 10 },
      { cx: 1.5, cz: 13.8, rMin: 2.9, rMax: 6.2, count: 16 } // Spawn Hillcrest Overlook floral border
    ];
    for (const cl of gardenClusters) {
      for (let i = 0; i < cl.count; i++) {
        const ang = (i / cl.count) * Math.PI * 2 + (rand() - 0.5) * 0.45;
        const rad = cl.rMin + rand() * (cl.rMax - cl.rMin);
        pushIfClear(cl.cx + Math.cos(ang) * rad, cl.cz + Math.sin(ang) * rad, 0.75 + rand() * 0.52, true);
      }
    }

    // 2. Natural Pasture Hedgerows & Outer Hillside Scrub (especially enriching W/SW, E/SE & NW/NE flanks!)
    const hedgerowRuns: Array<[number, number, number, number, number]> = [
      [-54, 18, -88, 36, 14],
      [-76, 48, -118, 64, 15],
      [-95, 12, -134, 24, 14],
      [-42, 68, -78, 86, 14],
      [-40, 26, -66, 52, 12],
      [-62, -6, -92, 8, 12],
      [48, 22, 84, 38, 14],
      [68, 52, 112, 66, 14],
      [40, 32, 68, 56, 12],
      [60, -8, 94, 10, 12],
      [-32, -8, -46, 4, 9],
      [34, 18, 48, 28, 9],
      // Extra W/SW & NE Meadow Shrub Islands + Conifer Understory Shrub Skirts
      [-28, 18, -50, 34, 11],
      [-46, 42, -72, 58, 12],
      [-62, 6, -84, 22, 11],
      [-44, -18, -88, -16, 14],
      [-92, -16, -138, -8, 14],
      [78, -18, 124, -6, 16],
      [88, 2, 128, 22, 14],
      [52, -16, 76, -12, 10]
    ];
    for (const [x1, z1, x2, z2, n] of hedgerowRuns) {
      for (let i = 0; i < n; i++) {
        const t = i / Math.max(1, n - 1);
        const hx = x1 + (x2 - x1) * t + (rand() - 0.5) * 2.2;
        const hz = z1 + (z2 - z1) * t + (rand() - 0.5) * 2.2;
        pushIfClear(hx, hz, 0.85 + rand() * 0.55, i % 3 === 0);
      }
    }

    // 3. Foundation Garden Hedges & Flower Shrubs hugging cottage corners & yard borders
    const cottageHedgeAnchors: Array<[number, number]> = [
      [-10.5, -16.5], [-14.2, -22.5], [18.2, -21.2], [24.5, -2.2],
      [-12.5, 27.0], [18.5, 28.5], [31.5, -12.5], [34.0, 8.5],
      [26.5, 36.0], [-24.5, 38.0], [16.5, 58.0], [-18.5, 72.0],
      [76.0, -15.5], [-91.0, -13.5]
    ];
    for (const [cx, cz] of cottageHedgeAnchors) {
      for (let h = 0; h < 5; h++) {
        const ang = (h / 5) * Math.PI * 2 + 0.5;
        const rad = 2.85 + rand() * 0.85;
        pushIfClear(cx + Math.cos(ang) * rad, cz + Math.sin(ang) * rad, 0.62 + rand() * 0.34, h % 2 === 0);
      }
    }

    if (shrubSpecs.length === 0) return;

    const twigGeo = createWoodyTwigSprayGeometry(4.2);
    const twigMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.oakBark.map,
        normalMap: pbr.oakBark.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: pbr.oakBark.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.oakBark.aoMap
      }),
      { macroScale: 0.45, mossHeight: 1.5, mossColor: '#3a5926', dampRoughness: 0.5, dirtTint: '#3e2d1e' }
    );
    const twigsPerShrub = 4;
    const twigInst = new THREE.InstancedMesh(twigGeo, twigMat, shrubSpecs.length * twigsPerShrub);
    twigInst.name = 'BotanicalShrubTwigs';
    twigInst.castShadow = true;

    const leafGeo = this.createCrossedLeafCardGeometry(0.46);
    const { material: leafMat, depthMaterial: leafDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );
    const leavesPerShrub = 22;
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, shrubSpecs.length * leavesPerShrub);
    leafInst.name = 'BotanicalShrubLeaves';
    leafInst.castShadow = true;
    leafInst.receiveShadow = true;
    leafInst.customDepthMaterial = leafDepthMat;

    // Delicate 4-petal crossed botanical blossom clusters (NO smooth clay spheres!)
    const blossomGeoParts: THREE.BufferGeometry[] = [];
    for (let p = 0; p < 4; p++) {
      const pAng = (p / 4) * Math.PI * 2;
      const petal = new THREE.PlaneGeometry(0.11, 0.14);
      petal.translate(0, 0.06, 0);
      petal.rotateX(0.75);
      petal.rotateY(pAng);
      blossomGeoParts.push(prepareForMerge(petal));
      petal.dispose();
    }
    const blossomGeo = mergeGeometries(blossomGeoParts, false)!;
    blossomGeoParts.forEach((g) => g.dispose());
    const blossomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.72,
      side: THREE.DoubleSide
    });
    const floweringShrubs = shrubSpecs.filter((sh) => sh.hasFlowers);
    const blossomsPerShrub = 18;
    const blossomInst = new THREE.InstancedMesh(
      blossomGeo,
      blossomMat,
      Math.max(1, floweringShrubs.length * blossomsPerShrub)
    );
    blossomInst.name = 'BotanicalShrubBlossoms';
    blossomInst.receiveShadow = true;

    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();
    const innerLeaf = new THREE.Color('#142e12');
    const outerLeaf = new THREE.Color('#42742c');
    const blossomPalette = ['#6e8ac4', '#8695c6', '#c96f88', '#ede4d2', '#d9967a'];

    let tIdx = 0;
    let lIdx = 0;
    let bIdx = 0;

    shrubSpecs.forEach((sh, i) => {
      const sy = getGhibliValleyHeight(sh.x, sh.z) - 0.06;
      // Keep shrub exclusion minimal so grass weaves organically into the bush skirt
      this.exclusionCircles.push({ x: sh.x, z: sh.z, r: 0.24 * sh.s });
      this.contactAoSpots.push({ x: sh.x, z: sh.z, rx: 0.85 * sh.s, rz: 0.85 * sh.s, rotY: 0, strength: 0.50 });

      for (let t = 0; t < twigsPerShrub; t++) {
        const ang = (t / twigsPerShrub) * Math.PI * 2 + rand() * 0.8;
        const r = (0.12 + rand() * 0.24) * sh.s;
        pos.set(sh.x + Math.cos(ang) * r, sy + 0.18 * sh.s, sh.z + Math.sin(ang) * r);
        eul.set((rand() - 0.5) * 0.65, ang, (rand() - 0.5) * 0.65);
        quat.setFromEuler(eul);
        const ts = (0.55 + rand() * 0.35) * sh.s;
        scl.set(ts, ts * 0.8, ts);
        m4.compose(pos, quat, scl);
        twigInst.setMatrixAt(tIdx++, m4);
      }

      for (let k = 0; k < leavesPerShrub; k++) {
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(rand()); // upper hemisphere
        const r = (0.18 + 0.58 * Math.cbrt(rand())) * sh.s;
        const lx = Math.sin(phi) * Math.cos(theta) * r;
        const ly = Math.cos(phi) * r * 0.72 + 0.22 * sh.s;
        const lz = Math.sin(phi) * Math.sin(theta) * r;
        pos.set(sh.x + lx, sy + ly, sh.z + lz);
        eul.set((rand() - 0.5) * 1.2, rand() * Math.PI * 2, (rand() - 0.5) * 1.2);
        quat.setFromEuler(eul);
        const ls = (0.68 + rand() * 0.45) * sh.s;
        scl.set(ls, ls, ls);
        m4.compose(pos, quat, scl);
        leafInst.setMatrixAt(lIdx, m4);

        const aoRatio = Math.min(1, (r / Math.max(0.1, sh.s)) * 0.65 + (ly / Math.max(0.1, sh.s)) * 0.45);
        col.copy(innerLeaf).lerp(outerLeaf, aoRatio);
        leafInst.setColorAt(lIdx, col);
        lIdx++;
      }

      if (sh.hasFlowers) {
        const baseColor = blossomPalette[i % blossomPalette.length];
        for (let b = 0; b < blossomsPerShrub; b++) {
          const theta = rand() * Math.PI * 2;
          const phi = Math.acos(0.15 + 0.85 * rand());
          const r = (0.38 + 0.38 * rand()) * sh.s;
          pos.set(
            sh.x + Math.sin(phi) * Math.cos(theta) * r,
            sy + Math.cos(phi) * r * 0.72 + 0.26 * sh.s,
            sh.z + Math.sin(phi) * Math.sin(theta) * r
          );
          eul.set((rand() - 0.5) * 0.9, rand() * Math.PI * 2, (rand() - 0.5) * 0.9);
          quat.setFromEuler(eul);
          const bs = (0.78 + rand() * 0.52) * sh.s;
          scl.set(bs, bs, bs);
          m4.compose(pos, quat, scl);
          blossomInst.setMatrixAt(bIdx, m4);
          const shade = 0.82 + rand() * 0.24;
          col.set(baseColor).multiplyScalar(shade);
          blossomInst.setColorAt(bIdx, col);
          bIdx++;
        }
      }
    });

    twigInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    blossomInst.count = bIdx;
    blossomInst.instanceMatrix.needsUpdate = true;
    if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;

    this.scene.add(twigInst);
    this.scene.add(leafInst);
    if (bIdx > 0) this.scene.add(blossomInst);
  }

  /**
   * Generates a 256x256 RGBA botanical wisteria & climbing-rose petal cluster atlas
   * with layered soft-edged petals, veined center shading, and smooth alpha mask.
   */
  private createWisteriaBlossomAtlasTexture(renderer?: THREE.WebGLRenderer): THREE.Texture {
    const size = 256;
    const data = new Uint8Array(size * size * 4);

    // 14 overlapping soft organic flowerets forming a natural tapered botanical raceme cluster
    const florets: Array<{ cx: number; cy: number; rx: number; ry: number; rot: number; shade: number }> = [
      { cx: 0.50, cy: 0.14, rx: 0.18, ry: 0.14, rot: 0.0, shade: 0.90 },
      { cx: 0.36, cy: 0.22, rx: 0.17, ry: 0.13, rot: -0.35, shade: 0.86 },
      { cx: 0.64, cy: 0.22, rx: 0.17, ry: 0.13, rot: 0.35, shade: 0.94 },
      { cx: 0.50, cy: 0.31, rx: 0.19, ry: 0.14, rot: 0.1, shade: 1.00 },
      { cx: 0.33, cy: 0.38, rx: 0.16, ry: 0.13, rot: -0.42, shade: 0.88 },
      { cx: 0.67, cy: 0.38, rx: 0.16, ry: 0.13, rot: 0.42, shade: 0.96 },
      { cx: 0.48, cy: 0.48, rx: 0.17, ry: 0.14, rot: -0.15, shade: 0.98 },
      { cx: 0.38, cy: 0.56, rx: 0.14, ry: 0.12, rot: -0.28, shade: 0.92 },
      { cx: 0.62, cy: 0.56, rx: 0.14, ry: 0.12, rot: 0.28, shade: 0.98 },
      { cx: 0.50, cy: 0.65, rx: 0.15, ry: 0.13, rot: 0.08, shade: 1.02 },
      { cx: 0.42, cy: 0.74, rx: 0.12, ry: 0.11, rot: -0.22, shade: 0.96 },
      { cx: 0.58, cy: 0.74, rx: 0.12, ry: 0.11, rot: 0.22, shade: 1.04 },
      { cx: 0.50, cy: 0.83, rx: 0.11, ry: 0.11, rot: 0.0, shade: 1.05 },
      { cx: 0.50, cy: 0.91, rx: 0.08, ry: 0.08, rot: 0.0, shade: 1.08 }
    ];

    for (let y = 0; y < size; y++) {
      const v = 1.0 - y / (size - 1); // v=1 at top stem, v=0 at hanging tip
      for (let x = 0; x < size; x++) {
        const u = x / (size - 1);
        let bestAlpha = 0.0;
        let bestShade = 0.95;
        let petalCore = 0.0;

        for (let f = 0; f < florets.length; f++) {
          const fl = florets[f];
          const dx = u - fl.cx;
          const dy = (1.0 - v) - fl.cy;
          const cr = Math.cos(fl.rot);
          const sr = Math.sin(fl.rot);
          const lx = (dx * cr + dy * sr) / fl.rx;
          const ly = (-dx * sr + dy * cr) / fl.ry;
          const ang = Math.atan2(ly, lx);
          // 5-lobed organic petal ruffle around each floret
          const lobe = 1.0 + 0.16 * Math.cos(ang * 5.0 + f * 1.1) + 0.06 * Math.sin(ang * 3.0);
          const dist = Math.hypot(lx, ly) / lobe;
          if (dist < 1.0) {
            const a = 1.0 - Math.pow(Math.max(0, (dist - 0.62) / 0.38), 1.6);
            if (a > bestAlpha) {
              bestAlpha = a;
              bestShade = fl.shade * (0.86 + 0.18 * (1.0 - dist));
              petalCore = Math.max(0, 1.0 - dist * 1.45);
            }
          }
        }

        const idx = (y * size + x) * 4;
        const vein = 0.94 + 0.06 * Math.sin((u * 42.0 + v * 28.0));
        const val = Math.min(255, Math.round((234 + petalCore * 21) * bestShade * vein));
        data[idx] = val;
        data[idx + 1] = Math.min(255, Math.round((224 + petalCore * 26) * bestShade * vein));
        data[idx + 2] = Math.min(255, Math.round((242 + petalCore * 13) * bestShade * vein));
        data[idx + 3] = clampByte(bestAlpha * 255);
      }
    }

    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    this.initTex(renderer, tex);
    this.extraTextures.push(tex);
    return tex;
  }

  private createBlossomCardMaterial(
    blossomAtlas: THREE.Texture,
    sunDir: THREE.Vector3,
    windSpeed: number
  ): { material: THREE.MeshStandardMaterial; depthMaterial: THREE.MeshDepthMaterial } {
    const windUniform = {
      uTime: { value: 0.0 },
      uWindSpeed: { value: windSpeed }
    };
    this.foliageWindUniforms.push(windUniform);

    const material = new THREE.MeshStandardMaterial({
      map: blossomAtlas,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.0
    });

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniform.uTime;
      shader.uniforms.uWindSpeed = windUniform.uWindSpeed;
      shader.uniforms.uSunDirection = { value: sunDir.clone().normalize() };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uWindSpeed;
          varying vec3 vBlossomWorldPos;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float drapeMask = clamp(1.0 - uv.y, 0.0, 1.0);
          #ifdef USE_INSTANCING
            vec3 bOrigin = vec3(instanceMatrix[3].xyz);
          #else
            vec3 bOrigin = vec3(0.0);
          #endif
          float bPhase = bOrigin.x * 1.15 + bOrigin.z * 0.95 + bOrigin.y * 0.6;
          float bSway = sin(uTime * (0.8 + uWindSpeed * 0.35) + bPhase) * 0.022
                      + cos(uTime * (1.4 + uWindSpeed * 0.4) + bPhase * 1.7) * 0.010;
          transformed.x += bSway * drapeMask;
          transformed.z += bSway * 0.55 * drapeMask;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          #ifdef USE_INSTANCING
            vBlossomWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
            vBlossomWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uSunDirection;
          varying vec3 vBlossomWorldPos;`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 bViewDir = normalize(cameraPosition - vBlossomWorldPos);
          vec3 bSunDir = normalize(uSunDirection);
          float bBacklit = pow(clamp(dot(bViewDir, -bSunDir), 0.0, 1.0), 1.9);
          float bDiffuse = clamp(dot(normal, bSunDir) * 0.5 + 0.5, 0.0, 1.0);
          outgoingLight += diffuseColor.rgb * (bBacklit * 0.68 + bDiffuse * 0.24) * vec3(1.18, 1.04, 0.94);
          #include <opaque_fragment>`
        );
    };
    material.customProgramCacheKey = () => 'ghibli-wisteria-blossom-sss-v1';

    const depthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: blossomAtlas,
      alphaTest: 0.36,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(depthMaterial);

    return { material, depthMaterial };
  }

  /**
   * Frames the spawn vista with a tall, unobstructed rose & wisteria-covered wooden archway
   * spanning the hilltop cobblestone approach, plus a cleanly seated stone-pad overlook bench.
   */
  private buildSpawnOverlookAndPergola(pbr: PbrSceneAssets, sunDir: THREE.Vector3): void {
    const archZ = 11.4;
    const archCx = getGhibliRoadCenterX(archZ); // ~4.0
    const baseY = getGhibliValleyHeight(archCx, archZ);
    const halfSpan = 3.05; // Wide open vista so Windmill Tower & Hero Tree frame heroically inside/beside the arch
    const leftPostX = archCx - halfSpan;
    const rightPostX = archCx + halfSpan;

    // Overlook bench tucked cleanly to the west outside the bottom-left edge of spawn framing (no clipped corner block)
    const benchX = -1.85;
    const benchZ = 12.6;
    const benchRot = 0.36;
    this.exclusionCircles.push({ x: benchX, z: benchZ, r: 1.55 });
    this.exclusionCircles.push({ x: leftPostX, z: archZ, r: 0.52 });
    this.exclusionCircles.push({ x: rightPostX, z: archZ, r: 0.52 });

    const woodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap,
        aoMapIntensity: 0.92
      }),
      { macroScale: 0.35, mossHeight: baseY + 0.6, mossColor: '#3d5b28', dampRoughness: 0.44, dirtTint: '#3d2c1e' }
    );
    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.92
      }),
      { macroScale: 0.3, mossHeight: baseY + 0.75, mossColor: '#3e6228', dampRoughness: 0.36, dirtTint: '#483e30' }
    );
    const lanternIronMat = new THREE.MeshStandardMaterial({ color: '#242b33', roughness: 0.44, metalness: 0.62 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe59e') });
    this.extraMaterials.push(lanternIronMat, lanternGlowMat);

    const woodParts: THREE.BufferGeometry[] = [];
    const stoneParts: THREE.BufferGeometry[] = [];
    const ironParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];
    const pushBox = (
      arr: THREE.BufferGeometry[],
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (arr === stoneParts) scaleGeometryUvs(g, Math.max(0.35, Math.max(w, d) * 0.4), Math.max(0.25, h * 0.4));
      if (arr === woodParts) scaleGeometryUvs(g, Math.max(0.45, Math.max(w, d) * 0.65), Math.max(0.45, h * 0.65));
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(prepareForMerge(g));
      g.dispose();
    };

    // 1. Tall Double-Post Cedar Archway Pillars at z = 10.68 & 12.12 (high crown keeps windmill unobstructed!)
    const beamY = baseY + 3.85;
    const archRise = 0.68;
    const archDepthZs = [archZ - 0.72, archZ + 0.72];
    for (const px of [leftPostX, rightPostX]) {
      for (const pz of archDepthZs) {
        const py = getGhibliValleyHeight(px, pz);
        const h = beamY - py + 0.16;
        pushBox(stoneParts, 0.48, 0.40, 0.48, px, py + 0.12, pz);
        pushBox(woodParts, 0.20, h, 0.20, px, py + h * 0.5, pz);
        this.contactAoSpots.push({ x: px, z: pz, rx: 0.48, rz: 0.48, rotY: 0, strength: 0.58 });
      }
      // Side longitudinal lintels, lattice trellis slats & diagonal corner knee braces
      pushBox(woodParts, 0.16, 0.20, 2.35, px, beamY, archZ);
      pushBox(woodParts, 0.08, 0.08, 1.44, px, beamY - 0.85, archZ);
      pushBox(woodParts, 0.08, 0.08, 1.44, px, beamY - 1.65, archZ);
      const sideSign = px < archCx ? 1 : -1;
      for (const pz of archDepthZs) {
        pushBox(woodParts, 0.13, 1.08, 0.13, px + sideSign * 0.42, beamY - 0.24, pz, 0, 0, sideSign * -0.78);
      }
      // Warm hanging timber-bracket lantern on the inner shoulder of each archway pillar
      const lanX = px + sideSign * 0.34;
      const lanY = beamY - 0.62;
      pushBox(ironParts, 0.42, 0.04, 0.04, px + sideSign * 0.21, lanY + 0.28, archZ);
      pushBox(ironParts, 0.03, 0.16, 0.03, lanX, lanY + 0.18, archZ);
      pushBox(ironParts, 0.22, 0.05, 0.22, lanX, lanY + 0.09, archZ);
      pushBox(glowParts, 0.16, 0.20, 0.16, lanX, lanY - 0.03, archZ);
      pushBox(ironParts, 0.20, 0.04, 0.20, lanX, lanY - 0.14, archZ);
    }

    // Sculpted Curved Laminated Wooden Arch Rib + Overhead Pergola Purlins (zero horizontal tie-bar obstructing vista!)
    const archSegs = 14;
    for (let s = 0; s < archSegs; s++) {
      const t0 = s / archSegs;
      const t1 = (s + 1) / archSegs;
      const tm = (t0 + t1) * 0.5;
      const x0 = leftPostX + t0 * halfSpan * 2;
      const x1 = leftPostX + t1 * halfSpan * 2;
      const y0 = beamY + Math.sin(t0 * Math.PI) * archRise;
      const y1 = beamY + Math.sin(t1 * Math.PI) * archRise;
      const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.05;
      const slope = Math.atan2(y1 - y0, x1 - x0);
      for (const pz of archDepthZs) {
        pushBox(woodParts, segLen, 0.18, 0.16, (x0 + x1) * 0.5, (y0 + y1) * 0.5, pz, 0, 0, slope);
      }
      // Curved lattice purlin cross-slats spanning front-to-back across the arch crown
      const xm = (x0 + x1) * 0.5;
      const ym = beamY + Math.sin(tm * Math.PI) * archRise + 0.14;
      pushBox(woodParts, 0.10, 0.11, 2.35, xm, ym, archZ);
    }

    // 2. Properly Aligned Rustic Cedar Bench seated on a Flat Flagstone Pad (zero crooked block, zero grass clipping!)
    const by = getGhibliValleyHeight(benchX, benchZ);
    const benchMat = new THREE.Matrix4().compose(
      new THREE.Vector3(benchX, by, benchZ),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, benchRot, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    const pushBenchBox = (
      arr: THREE.BufferGeometry[],
      w: number,
      h: number,
      d: number,
      lx: number,
      ly: number,
      lz: number
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (arr === stoneParts) scaleGeometryUvs(g, Math.max(0.35, Math.max(w, d) * 0.4), Math.max(0.25, h * 0.4));
      if (arr === woodParts) scaleGeometryUvs(g, Math.max(0.45, Math.max(w, d) * 0.65), Math.max(0.45, h * 0.65));
      g.translate(lx, ly, lz);
      arr.push(prepareForMerge(g, benchMat));
      g.dispose();
    };
    pushBenchBox(stoneParts, 1.15, 0.14, 2.15, 0.04, 0.02, 0);
    // 3 slatted seat planks + 2 backrest planks + 2 symmetrical A-frame leg trestles + rear uprights
    pushBenchBox(woodParts, 0.15, 0.06, 1.62, -0.14, 0.46, 0);
    pushBenchBox(woodParts, 0.15, 0.06, 1.62, 0.03, 0.46, 0);
    pushBenchBox(woodParts, 0.15, 0.06, 1.62, 0.20, 0.46, 0);
    pushBenchBox(woodParts, 0.06, 0.16, 1.62, -0.22, 0.68, 0);
    pushBenchBox(woodParts, 0.06, 0.16, 1.62, -0.22, 0.88, 0);
    for (const lz of [-0.62, 0.62]) {
      pushBenchBox(woodParts, 0.46, 0.40, 0.09, 0.02, 0.24, lz);
      pushBenchBox(woodParts, 0.08, 0.56, 0.09, -0.22, 0.72, lz);
    }
    this.contactAoSpots.push({ x: benchX, z: benchZ, rx: 0.75, rz: 1.25, rotY: benchRot, strength: 0.56 });

    const group = new THREE.Group();
    group.name = 'SpawnHillcrestOverlookPergola';

    const mWood = mergeGeometries(woodParts, false);
    woodParts.forEach((g) => g.dispose());
    if (mWood) {
      const mesh = new THREE.Mesh(mWood, woodMat);
      mesh.name = 'SpawnPergolaTimber';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    const mStone = mergeGeometries(stoneParts, false);
    stoneParts.forEach((g) => g.dispose());
    if (mStone) {
      const mesh = new THREE.Mesh(mStone, stoneMat);
      mesh.name = 'SpawnOverlookStoneWalls';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    const mIron = mergeGeometries(ironParts, false);
    ironParts.forEach((g) => g.dispose());
    if (mIron) {
      const mesh = new THREE.Mesh(mIron, lanternIronMat);
      mesh.name = 'SpawnPergolaLanternIron';
      mesh.castShadow = true;
      group.add(mesh);
    }

    const mGlow = mergeGeometries(glowParts, false);
    glowParts.forEach((g) => g.dispose());
    if (mGlow) {
      const mesh = new THREE.Mesh(mGlow, lanternGlowMat);
      mesh.name = 'SpawnPergolaLanternGlow';
      group.add(mesh);
    }

    const archPointLight = new THREE.PointLight('#ffb85c', 1.85, 11.0, 1.6);
    archPointLight.position.set(archCx, beamY - 0.5, archZ);
    group.add(archPointLight);

    // 3. Climbing Botanical Vines + Soft Alpha-Textured Layered Wisteria Drapes & Rose Clusters with SSS
    const vineGeo = this.createCrossedLeafCardGeometry(0.42);
    const { material: vineMat, depthMaterial: vineDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );
    const vineCount = 156;
    const vineInst = new THREE.InstancedMesh(vineGeo, vineMat, vineCount);
    vineInst.name = 'SpawnPergolaClimbingVines';
    vineInst.castShadow = true;
    vineInst.customDepthMaterial = vineDepthMat;

    const vRand = mulberry32(7319);
    const vm = new THREE.Matrix4();
    const vp = new THREE.Vector3();
    const vq = new THREE.Quaternion();
    const ve = new THREE.Euler();
    const vs = new THREE.Vector3();
    const vCol = new THREE.Color();

    // Soft alpha-textured intersecting botanical raceme cards (replaces blocky faceted cones!)
    const racemeGeo = this.createCrossedLeafCardGeometry(0.42);
    const blossomAtlas = this.createWisteriaBlossomAtlasTexture(this.boundRenderer ?? undefined);
    const { material: blossomMat, depthMaterial: blossomDepthMat } = this.createBlossomCardMaterial(
      blossomAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );
    const blossomCount = 240;
    const blossomInst = new THREE.InstancedMesh(racemeGeo, blossomMat, blossomCount);
    blossomInst.name = 'SpawnArchwayRosesAndWisteria';
    blossomInst.castShadow = true;
    blossomInst.receiveShadow = true;
    blossomInst.customDepthMaterial = blossomDepthMat;

    for (let i = 0; i < vineCount; i++) {
      if (i < 88) {
        // Lush foliage weaving across the curved overhead arch crown
        const t = i / 87;
        const px = leftPostX - 0.3 + t * (halfSpan * 2 + 0.6);
        const archLift = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * archRise;
        const pz = archZ + (vRand() - 0.5) * 1.75;
        vp.set(px + (vRand() - 0.5) * 0.25, beamY + archLift + 0.06 + (vRand() - 0.5) * 0.28, pz);
      } else {
        // Climbing vines spiraling up both left & right archway pillars
        const sidePostX = i % 2 === 0 ? leftPostX : rightPostX;
        const pz = archZ + (i % 4 < 2 ? -0.72 : 0.72);
        const py = getGhibliValleyHeight(sidePostX, pz);
        vp.set(
          sidePostX + (vRand() - 0.5) * 0.34,
          py + 0.45 + vRand() * (beamY - py - 0.2),
          pz + (vRand() - 0.5) * 0.34
        );
      }
      ve.set((vRand() - 0.5) * 1.1, vRand() * Math.PI * 2, (vRand() - 0.5) * 1.1);
      vq.setFromEuler(ve);
      const s = 0.68 + vRand() * 0.52;
      vs.set(s, s, s);
      vm.compose(vp, vq, vs);
      vineInst.setMatrixAt(i, vm);
      vCol.set(i % 3 === 0 ? '#2b5820' : i % 3 === 1 ? '#3e722a' : '#5e8f38');
      vineInst.setColorAt(i, vCol);
    }
    vineInst.instanceMatrix.needsUpdate = true;
    if (vineInst.instanceColor) vineInst.instanceColor.needsUpdate = true;
    group.add(vineInst);

    const rosePalette = ['#e87492', '#f2a4b8', '#d64e6e', '#f7d0dc'];
    const wisteriaPalette = ['#9a7cd6', '#b69ce6', '#8567c7', '#ccb9f2'];
    let bIdx = 0;
    for (let i = 0; i < 116 && bIdx < blossomCount; i++) {
      // Soft climbing rose clusters along posts & upper arch shoulders
      const onArch = i < 62;
      if (onArch) {
        const t = i / 61;
        const px = leftPostX + t * halfSpan * 2;
        const archLift = Math.sin(t * Math.PI) * archRise;
        vp.set(
          px + (vRand() - 0.5) * 0.28,
          beamY + archLift + (vRand() - 0.5) * 0.34,
          archZ + (vRand() - 0.5) * 1.55
        );
      } else {
        const sidePostX = i % 2 === 0 ? leftPostX : rightPostX;
        const pz = archZ + (i % 4 < 2 ? -0.72 : 0.72);
        const py = getGhibliValleyHeight(sidePostX, pz);
        vp.set(
          sidePostX + (vRand() - 0.5) * 0.36,
          py + 0.55 + vRand() * (beamY - py - 0.15),
          pz + (vRand() - 0.5) * 0.36
        );
      }
      ve.set((vRand() - 0.5) * 0.9, vRand() * Math.PI * 2, (vRand() - 0.5) * 0.9);
      vq.setFromEuler(ve);
      const bs = 0.72 + vRand() * 0.45;
      vs.set(bs, bs * 0.85, bs);
      vm.compose(vp, vq, vs);
      blossomInst.setMatrixAt(bIdx, vm);
      blossomInst.setColorAt(bIdx, vCol.set(rosePalette[i % rosePalette.length]));
      bIdx++;
    }
    // Soft alpha-textured pendulous wisteria petal-cluster racemes draping gracefully along the raised arch
    for (let r = 0; r < 34 && bIdx < blossomCount; r++) {
      const t = 0.05 + (r / 33) * 0.90;
      const rx = leftPostX + t * halfSpan * 2 + (vRand() - 0.5) * 0.22;
      const archLift = Math.sin(t * Math.PI) * archRise;
      const rz = archZ + (r % 2 === 0 ? 0.66 : -0.66) + (vRand() - 0.5) * 0.32;
      const layers = 2 + (r % 2);
      for (let c = 0; c < layers && bIdx < blossomCount; c++) {
        vp.set(
          rx + (vRand() - 0.5) * 0.08,
          beamY + archLift - 0.18 - c * 0.24,
          rz + (vRand() - 0.5) * 0.08
        );
        ve.set((vRand() - 0.5) * 0.24, vRand() * Math.PI * 2, (vRand() - 0.5) * 0.24);
        vq.setFromEuler(ve);
        const ws = (0.95 - c * 0.18) * (0.85 + vRand() * 0.30);
        vs.set(ws * 0.85, ws * 1.45, ws * 0.85);
        vm.compose(vp, vq, vs);
        blossomInst.setMatrixAt(bIdx, vm);
        blossomInst.setColorAt(bIdx, vCol.set(wisteriaPalette[(r + c) % wisteriaPalette.length]));
        bIdx++;
      }
    }
    blossomInst.count = bIdx;
    blossomInst.instanceMatrix.needsUpdate = true;
    if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
    group.add(blossomInst);

    this.scene.add(group);
  }

  private buildHillsideTrees(
    pbr: PbrSceneAssets,
    sunDir: THREE.Vector3,
    _windDir2D: THREE.Vector2
  ): void {
    const rawSpots: Array<[number, number, number]> = [
      [-26, -18, 1.15],
      [-28, -4, 1.05],
      [-25, 10, 1.2],
      [-28, 24, 1.1],
      [-22, 34, 1.0],
      [-6, 36, 0.95],
      [22, 32, 1.15],
      [27, 16, 1.2],
      [25, -4, 1.05],
      [26, -16, 1.15],
      [31, -24, 0.95],
      [-24, -25, 0.95],
      [34, 4, 1.25],
      [-34, 2, 1.2],
      [36, -12, 1.1],
      [-36, 18, 1.15],
      [20, 18, 0.95],
      [-18, 18, 1.0],
      [8, 42, 1.25],
      [-16, 44, 1.15],
      [24, 52, 1.3],
      [-28, 54, 1.25],
      [2, 58, 1.35],
      [-10, 62, 1.2],
      [36, 46, 1.2],
      // Additional grove framing the Western Headland Lighthouse & Eastern/Upper Village
      [-48, -14, 1.15],
      [-52, 6, 1.22],
      [-44, 26, 1.15],
      [44, -20, 1.18],
      [46, 14, 1.25],
      [42, 32, 1.20],
      // Extended Doubled Hillside & Coastal Bay Trees (R = 55..122m)
      [-74, -8, 1.20],
      [-80, 14, 1.26],
      [-72, 38, 1.22],
      [-58, 58, 1.30],
      [-34, 76, 1.24],
      [-8, 86, 1.28],
      [22, 82, 1.25],
      [48, 68, 1.32],
      [66, 44, 1.24],
      [76, 18, 1.20],
      [66, -10, 1.18],
      [94, -4, 1.22],
      [98, 22, 1.28],
      [88, 48, 1.25],
      [64, 76, 1.32],
      [34, 96, 1.30],
      [0, 104, 1.35],
      [-36, 98, 1.26],
      [-68, 82, 1.28],
      [-92, 54, 1.24],
      [-104, 26, 1.22],
      [-108, -2, 1.16],
      [112, 10, 1.20],
      [106, 40, 1.26],
      [-114, 40, 1.20],
      // Upper hillside woodland groves (z = 66..126m) & coastal headland flanks for rich top-down canopy hierarchy
      [-86, 72, 1.28],
      [-52, 92, 1.32],
      [-22, 108, 1.30],
      [14, 114, 1.34],
      [48, 104, 1.28],
      [78, 86, 1.30],
      [104, 66, 1.26],
      [-108, 64, 1.24],
      [-74, 106, 1.32],
      [-40, 118, 1.35],
      [-6, 124, 1.38],
      [32, 120, 1.34],
      [66, 110, 1.32],
      [94, 92, 1.28],
      [122, 30, 1.24],
      [126, 54, 1.26],
      [-124, 22, 1.22],
      [-126, 48, 1.26],
      [-94, -14, 1.18],
      [-118, -12, 1.16],
      [84, -12, 1.18],
      [118, -10, 1.20],
      [-14, 96, 1.25],
      [14, 98, 1.26],
      [-64, 44, 1.22],
      [62, 28, 1.20],
      [-48, 72, 1.26],
      [42, 82, 1.28],
      [-24, 86, 1.24],
      [26, 66, 1.22],
      [-82, 26, 1.20],
      [86, 32, 1.22],
      // Orchard & Woodland Groves across the barren W/SW, E/SE & NW/NE hillside flanks
      [-68, 12, 1.05], [-74, 20, 1.02], [-66, 26, 1.08], [-92, 18, 1.15],
      [-104, 12, 1.18], [-116, 36, 1.24], [-132, 32, 1.28], [-142, 54, 1.30],
      [-128, 78, 1.32], [-108, 88, 1.26], [-94, 68, 1.24], [-78, 58, 1.18],
      [-146, 14, 1.22], [-152, 42, 1.26], [-138, 96, 1.30], [-112, 112, 1.32],
      // W/SW & E/SE Orchard rows
      [-56, 24, 0.96], [-62, 24, 0.94], [-56, 32, 0.98], [-62, 32, 0.95], [-56, 40, 1.00],
      [-46, 46, 0.96], [-52, 48, 0.98], [-44, 72, 1.10], [-60, 70, 1.12],
      [54, 14, 0.98], [60, 14, 0.95], [54, 24, 1.00], [60, 24, 0.96], [54, 34, 1.02],
      [68, 28, 1.04], [74, 34, 1.06], [82, 56, 1.16], [52, 74, 1.15],
      // NW & NE coastal edge groves
      [-76, -18, 1.08], [-86, -10, 1.12], [-96, -2, 1.14],
      [72, 8, 1.04], [78, 20, 1.06], [96, 14, 1.14], [116, 28, 1.22],
      [134, 42, 1.26], [142, 68, 1.30], [118, 86, 1.28], [132, 98, 1.32],
      [88, -6, 1.10], [102, -14, 1.12], [110, 4, 1.14],
      // Dense outer woodland framing groves (W/SW & E/SE) replacing mid-meadow scatter
      [-64, 14, 1.24], [-68, 19, 0.92], [-73, 15, 1.18], [-84, 34, 1.32], [-88, 39, 0.95],
      [-78, 48, 1.26], [-83, 52, 0.88], [-66, 62, 1.30], [-71, 66, 0.96],
      [62, 18, 1.24], [67, 23, 0.92], [72, 17, 1.18], [76, 38, 1.30], [81, 42, 0.94],
      [68, 56, 1.26], [73, 60, 0.90], [58, 72, 1.32], [63, 76, 0.96]
    ];
    // Keep open sunlit wildflower meadows clear in mid-slope while framing with dense groves
    const spots = rawSpots.filter(([sx, sz]) => {
      const inWestMeadow = sx > -54 && sx < -14 && sz > 14 && sz < 66;
      const inEastMeadow = sx > 14 && sx < 54 && sz > 14 && sz < 66;
      return !inWestMeadow && !inEastMeadow;
    });

    // Sculpted gnarled multi-limb skeletal trunk with root buttresses & interior forked branches (shared geometry)
    const trunkParts: THREE.BufferGeometry[] = [];
    const mainTrunk = createBranchTubeGeometry(
      [
        new THREE.Vector3(0, -0.25, 0),
        new THREE.Vector3(-0.08, 0.95, 0.05),
        new THREE.Vector3(0.06, 2.05, -0.04),
        new THREE.Vector3(0.0, 2.95, 0.0)
      ],
      0.38,
      0.16,
      8,
      7,
      { furrowAmp: 0.09, buttressFluting: 0.28, mossHeightRatio: 0.55, rootAoRatio: 0.25, uvScaleU: 0.45, uvScaleV: 5.5, seed: 2.1 }
    );
    trunkParts.push(prepareForMerge(mainTrunk, undefined, true));
    mainTrunk.dispose();

    // 4 flared root buttresses gripping the hillside
    for (let r = 0; r < 4; r++) {
      const rAng = (r / 4) * Math.PI * 2 + 0.4;
      const rca = Math.cos(rAng);
      const rsa = Math.sin(rAng);
      const rootGeo = createBranchTubeGeometry(
        [
          new THREE.Vector3(rca * 0.16, 0.55, rsa * 0.16),
          new THREE.Vector3(rca * 0.48, 0.14, rsa * 0.48),
          new THREE.Vector3(rca * 0.85, -0.22, rsa * 0.85)
        ],
        0.16,
        0.05,
        6,
        4,
        { furrowAmp: 0.07, mossHeightRatio: 0.85, rootAoRatio: 0.12, uvScaleU: 0.42, uvScaleV: 3.8, seed: 7.5 + r }
      );
      trunkParts.push(prepareForMerge(rootGeo, undefined, true));
      rootGeo.dispose();
    }

    const boughTips: Array<[number, number, number]> = [
      [-1.32, 3.92, 0.52],
      [1.36, 3.88, -0.48],
      [0.38, 4.05, 1.32],
      [-0.44, 3.98, -1.28],
      [0.06, 4.78, 0.06]
    ];
    boughTips.forEach(([bx, by, bz], idx) => {
      const branch = createBranchTubeGeometry(
        [
          new THREE.Vector3(0, 2.1, 0),
          new THREE.Vector3(bx * 0.52, 3.05, bz * 0.52),
          new THREE.Vector3(bx, by, bz)
        ],
        0.15,
        0.05,
        6,
        5,
        { furrowAmp: 0.07, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 0.48, uvScaleV: 4.0, seed: 4.5 + idx }
      );
      trunkParts.push(prepareForMerge(branch, undefined, true));
      branch.dispose();

      // Secondary interior forked branchlet off each bough tip
      const forkX = bx * 1.24 + (idx % 2 === 0 ? 0.36 : -0.36);
      const forkZ = bz * 1.24 + (idx % 2 === 0 ? -0.32 : 0.32);
      const forkY = by + 0.42;
      const fork = createBranchTubeGeometry(
        [
          new THREE.Vector3(bx * 0.72, (by + 2.9) * 0.52, bz * 0.72),
          new THREE.Vector3(forkX, forkY, forkZ)
        ],
        0.075,
        0.025,
        5,
        3,
        { furrowAmp: 0.05, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 0.45, uvScaleV: 3.5, seed: 9.1 + idx }
      );
      trunkParts.push(prepareForMerge(fork, undefined, true));
      fork.dispose();
    });

    const trunkGeo = mergeGeometries(trunkParts, false)!;
    trunkParts.forEach((g) => g.dispose());

    const trunkMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.oakBark.map,
        normalMap: pbr.oakBark.normalMap,
        normalScale: new THREE.Vector2(1.5, 1.5),
        roughnessMap: pbr.oakBark.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.oakBark.aoMap,
        vertexColors: true
      }),
      {
        macroScale: 0.38,
        mossHeight: 1.5,
        mossColor: '#3a5926',
        dampRoughness: 0.48,
        dirtTint: '#3e2d1e'
      }
    );

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
    trunks.name = 'HillsideTreeTrunks';
    trunks.castShadow = true;
    trunks.receiveShadow = true;

    // Fine interior woody twigs (InstancedMesh) peeking inside the airy broadleaf sub-crowns
    const twigsPerTree = 16;
    const twigGeo = createWoodyTwigSprayGeometry(5.1);
    const twigs = new THREE.InstancedMesh(twigGeo, trunkMat, spots.length * twigsPerTree);
    twigs.name = 'HillsideTreeTwigs';
    twigs.castShadow = true;
    twigs.receiveShadow = true;

    // Airy alpha-tested leaf-card sub-crowns (135 cards * 31 trees = 4,185)
    const cardsPerTree = 135;
    const totalLeafCards = spots.length * cardsPerTree;
    const leafGeo = this.createCrossedLeafCardGeometry(0.98);
    const { material: leafMat, depthMaterial: leafDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );

    const foliage = new THREE.InstancedMesh(leafGeo, leafMat, totalLeafCards);
    foliage.name = 'HillsideTreeFoliage';
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    foliage.customDepthMaterial = leafDepthMat;

    const treeMat = new THREE.Matrix4();
    const cardMat = new THREE.Matrix4();
    const combinedMat = new THREE.Matrix4();
    const cardPos = new THREE.Vector3();
    const cardQuat = new THREE.Quaternion();
    const cardEuler = new THREE.Euler();
    const cardScale = new THREE.Vector3();
    const col = new THREE.Color();

    const innerCol = new THREE.Color('#143010');
    const midCol = new THREE.Color('#346624');
    const tipCol = new THREE.Color('#729e3a');
    const rand = mulberry32(3197);

    let cardIdx = 0;
    let twigIdx = 0;
    spots.forEach(([x, z, s], i) => {
      const y = getGhibliValleyHeight(x, z) - 0.15;
      const yaw = i * 1.3;
      // Trunk core only so grass, clover, and moss/wildflowers hug roots with zero circular halo
      this.exclusionCircles.push({ x, z, r: 0.36 * s });
      this.contactAoSpots.push({ x, z, rx: 1.55 * s, rz: 1.55 * s, rotY: 0, strength: 0.52 });

      treeMat.compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
        new THREE.Vector3(s, s, s)
      );
      trunks.setMatrixAt(i, treeMat);

      for (let t = 0; t < twigsPerTree; t++) {
        const anchor = boughTips[t % boughTips.length];
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        const rad = (0.20 + 0.65 * Math.cbrt(rand())) * 0.95;
        cardPos.set(
          anchor[0] + rad * Math.sin(phi) * Math.cos(theta),
          anchor[1] + rad * Math.cos(phi) * 0.72,
          anchor[2] + rad * Math.sin(phi) * Math.sin(theta)
        );
        cardEuler.set((rand() - 0.5) * 1.2, rand() * Math.PI * 2, (rand() - 0.5) * 1.2);
        cardQuat.setFromEuler(cardEuler);
        const ts = 0.58 + rand() * 0.42;
        cardScale.set(ts, ts, ts);
        cardMat.compose(cardPos, cardQuat, cardScale);
        combinedMat.multiplyMatrices(treeMat, cardMat);
        twigs.setMatrixAt(twigIdx++, combinedMat);
      }

      const treeHueJitter = (rand() - 0.5) * 0.08;
      for (let k = 0; k < cardsPerTree; k++) {
        const anchor = boughTips[k % boughTips.length];
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        // Tight bough sub-crown shell preserves airy sky gaps between the 5 distinct bough lobes
        const subShell = 0.40 + 0.60 * Math.cbrt(rand());
        const rad = subShell * 0.98;

        const lx = anchor[0] + rad * Math.sin(phi) * Math.cos(theta);
        const ly = anchor[1] + rad * Math.cos(phi) * 0.74;
        const lz = anchor[2] + rad * Math.sin(phi) * Math.sin(theta);

        cardPos.set(lx, ly, lz);
        cardEuler.set((rand() - 0.5) * 1.2, rand() * Math.PI * 2, (rand() - 0.5) * 1.2);
        cardQuat.setFromEuler(cardEuler);
        const cs = 0.70 + rand() * 0.48;
        cardScale.set(cs, cs, cs);
        cardMat.compose(cardPos, cardQuat, cardScale);
        combinedMat.multiplyMatrices(treeMat, cardMat);
        foliage.setMatrixAt(cardIdx, combinedMat);

        const distCore = Math.hypot(lx, ly - 3.9, lz) / 2.45;
        const hRatio = Math.max(0, Math.min(1, (ly - 2.8) / 2.9));
        const lf = Math.max(0, Math.min(1, distCore * 0.38 + subShell * 0.22 + hRatio * 0.40 + treeHueJitter + (rand() - 0.5) * 0.12));
        if (lf < 0.44) {
          col.copy(innerCol).lerp(midCol, lf / 0.44);
        } else {
          col.copy(midCol).lerp(tipCol, (lf - 0.44) / 0.56);
        }
        foliage.setColorAt(cardIdx, col);
        cardIdx++;
      }
    });

    trunks.instanceMatrix.needsUpdate = true;
    twigs.instanceMatrix.needsUpdate = true;
    foliage.instanceMatrix.needsUpdate = true;
    if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;

    this.scene.add(trunks);
    this.scene.add(twigs);
    this.scene.add(foliage);

    // Mossy granite boulder outcrops across the western mound, NW foothills & outer hillside flanks
    const outcropGeo = createSculptedGraniteBoulderGeometry(83.7, 1.45, 0.92, 1.25, 2);
    const outcropMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.6, 1.6),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.graniteCliff.aoMap
      }),
      { macroScale: 0.28, mossHeight: 4.5, mossColor: '#3e5e26', dampRoughness: 0.42, dirtTint: '#3e3528' }
    );
    const outcropSpots: Array<[number, number, number]> = [
      [-64, 14, 1.3], [-78, 22, 1.6], [-96, 36, 1.8], [-114, 48, 2.0],
      [-86, 56, 1.5], [-108, 24, 1.7], [-128, 66, 2.1], [-140, 34, 1.9],
      [-148, 12, 1.8], [-158, -8, 1.7], [-134, -14, 1.5],
      [-52, 42, 1.3], [-72, 74, 1.6], [-44, 62, 1.4],
      [-42, 18, 1.2], [-56, 26, 1.4], [-68, 36, 1.5],
      [62, 18, 1.4], [84, 34, 1.6], [104, 46, 1.8], [124, 62, 1.9],
      [74, 64, 1.5], [94, 78, 1.7], [56, 48, 1.3],
      [92, -10, 1.5], [106, -4, 1.7], [116, 10, 1.8], [122, -14, 1.4]
    ];
    const outcropMesh = new THREE.InstancedMesh(outcropGeo, outcropMat, outcropSpots.length);
    outcropMesh.name = 'HillsideGraniteOutcrops';
    outcropMesh.castShadow = true;
    outcropMesh.receiveShadow = true;
    const oMat = new THREE.Matrix4();
    const oQuat = new THREE.Quaternion();
    outcropSpots.forEach(([ox, oz, os], idx) => {
      const oy = getGhibliValleyHeight(ox, oz) - 0.12;
      this.exclusionCircles.push({ x: ox, z: oz, r: 0.78 * os });
      this.contactAoSpots.push({ x: ox, z: oz, rx: 1.65 * os, rz: 1.45 * os, rotY: idx * 0.7, strength: 0.56 });
      oQuat.setFromEuler(new THREE.Euler(0.08, idx * 1.15, -0.06));
      oMat.compose(new THREE.Vector3(ox, oy, oz), oQuat, new THREE.Vector3(os, os * 0.85, os * 1.1));
      outcropMesh.setMatrixAt(idx, oMat);
    });
    outcropMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(outcropMesh);
  }

  /**
   * Builds soft ground-hugging Contact AO grounding discs/skirts beneath every cottage,
   * windmill tower, tree base, garden wall, and shrine fixture so nothing ever floats.
   */
  private buildContactAoSkirts(): void {
    if (this.contactAoSpots.length === 0) return;

    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const ringSegs = 16;
    let vOff = 0;

    for (const spot of this.contactAoSpots) {
      const cosR = Math.cos(spot.rotY);
      const sinR = Math.sin(spot.rotY);
      const centerIdx = vOff;

      const cy = getGhibliValleyHeight(spot.x, spot.z) + 0.025;
      positions.push(spot.x, cy, spot.z);
      colors.push(0.05, 0.08, 0.03, spot.strength);
      vOff++;

      // Inner dark ring (45% radius) + outer feathered fade ring (100% radius, alpha=0)
      for (const [ringFrac, alphaFrac] of [
        [0.48, spot.strength * 0.72],
        [1.0, 0.0]
      ]) {
        for (let s = 0; s < ringSegs; s++) {
          const ang = (s / ringSegs) * Math.PI * 2;
          const lx = Math.cos(ang) * spot.rx * ringFrac;
          const lz = Math.sin(ang) * spot.rz * ringFrac;
          const wx = spot.x + lx * cosR + lz * sinR;
          const wz = spot.z - lx * sinR + lz * cosR;
          const wy = getGhibliValleyHeight(wx, wz) + 0.025;
          positions.push(wx, wy, wz);
          colors.push(0.05, 0.08, 0.03, alphaFrac);
          vOff++;
        }
      }

      const innerStart = centerIdx + 1;
      const outerStart = centerIdx + 1 + ringSegs;
      for (let s = 0; s < ringSegs; s++) {
        const sNext = (s + 1) % ringSegs;
        indices.push(centerIdx, innerStart + sNext, innerStart + s);
        indices.push(innerStart + s, innerStart + sNext, outerStart + sNext);
        indices.push(innerStart + s, outerStart + sNext, outerStart + s);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    geo.setIndex(indices);

    const aoMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });

    const mesh = new THREE.Mesh(geo, aoMat);
    mesh.name = 'ContactAoGrounding';
    mesh.renderOrder = 1;
    this.scene.add(mesh);
  }

  private isExcludedFromFlora(x: number, z: number): boolean {
    const coastZ = getCoastlineZ(x);
    if (z < coastZ + 1.8) return true;
    // Mask grass & wildflowers strictly outside cobblestone road & stone-curb bounds (>= 0.55m curb margin)
    const roadHalf = 1.88 + 0.44 * Math.max(0, Math.min(1, (z + 8) / 28)) + 0.55;
    if (Math.abs(x - getGhibliRoadCenterX(z)) < roadHalf && z < 97.0) return true;
    if (x >= -5.05 && x <= 9.95 && z >= -19.1 && z <= -7.65) return true;
    // Exclude curved Spawn Overlook stone-curbed patio + >= 0.55m curb margin so zero blades clip cobbles
    const ovDx = (x - 1.55) / 3.20;
    const ovDz = (z - 13.85) / 2.90;
    if (ovDx * ovDx + ovDz * ovDz <= 1.0) return true;
    if (z <= coastZ + 4.95 && Math.abs(x) < 109.0) return true;
    // Exclude terraced hillside rill water ribbon & uphill spring pond
    const rillCenterX = getGhibliRillCenterX(z);
    if (z >= -30.0 && z <= 31.0 && Math.abs(x - rillCenterX) < 1.38) return true;
    const springX = getGhibliRillCenterX(27.5);
    if ((x - springX) * (x - springX) + (z - 27.5) * (z - 27.5) < 14.5) return true;

    // Oriented rectangular cottage/chapel footprint exclusions (eliminates bare circular halos!)
    for (let i = 0; i < this.cottageExclusions.length; i++) {
      const ce = this.cottageExclusions[i];
      const dx = x - ce.x;
      const dz = z - ce.z;
      const lx = dx * ce.cosR - dz * ce.sinR;
      const lz = dx * ce.sinR + dz * ce.cosR;
      const wobble = Math.sin(x * 2.1 + z * 1.7) * 0.16;
      if (
        Math.abs(lx) < ce.hw + wobble &&
        lz > -(ce.hd + ce.porchDepth + wobble) &&
        lz < ce.hd + wobble
      ) {
        return true;
      }
    }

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

  private buildGrassAndWildflowers(sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void {
    // 1. 135,000 Natural Olive-Sage Grass Tufts extending across the full coastal landmass (zero circular cutoff)
    const grassCount = 135000;
    const tPos: number[] = [];
    const tNorm: number[] = [];
    const tUv: number[] = [];
    const tIdx: number[] = [];
    let vOffset = 0;

    // Stratum A: 6 lush 0.10m..0.16m splayed meadow turf blades (2 segs each)
    const lowCount = 6;
    for (let b = 0; b < lowCount; b++) {
      const ang = (b / lowCount) * Math.PI * 2 + 0.18;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const radOff = 0.045 + (b % 2) * 0.022;
      const H = 0.10 + ((b * 0.31) % 1.0) * 0.06;
      const lean = 0.08 + ((b * 0.47) % 1.0) * 0.04;
      const W0 = 0.052;
      const W1 = 0.032;

      const pushV = (lx: number, ly: number, lz: number, u: number, v: number) => {
        const wx = lx * ca - (lz + radOff) * sa + ca * 0.014;
        const wz = lx * sa + (lz + radOff) * ca + sa * 0.014;
        tPos.push(wx, ly, wz);
        const ny = 0.45 + v * 0.45;
        const nLen = Math.hypot(sa, ny, ca) || 1;
        tNorm.push(-sa / nLen, ny / nLen, ca / nLen);
        tUv.push(u, v * 0.65);
      };

      const baseV = vOffset;
      pushV(-W0 * 0.5, 0.0, 0.0, 0.0, 0.0);
      pushV(W0 * 0.5, 0.0, 0.0, 1.0, 0.0);
      pushV(-W1 * 0.5, 0.52 * H, lean * 0.42, 0.12, 0.52);
      pushV(W1 * 0.5, 0.52 * H, lean * 0.42, 0.88, 0.52);
      pushV(0.0, H, lean, 0.5, 1.0);
      vOffset += 5;

      tIdx.push(
        baseV, baseV + 1, baseV + 3,
        baseV, baseV + 3, baseV + 2,
        baseV + 2, baseV + 3, baseV + 4
      );
    }

    // Stratum B: 6 graceful curving 0.18m..0.28m meadow blades (3 segs each)
    const tallCount = 6;
    for (let b = 0; b < tallCount; b++) {
      const ang = (b / tallCount) * Math.PI * 2 + 0.52;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const radOff = 0.028 + (b % 2) * 0.018;
      const H = 0.18 + ((b * 0.39) % 1.0) * 0.10;
      const lean = 0.09 + ((b * 0.53) % 1.0) * 0.05;
      const W0 = 0.042;
      const W1 = 0.028;
      const W2 = 0.011;

      const pushV = (lx: number, ly: number, lz: number, u: number, v: number) => {
        const wx = lx * ca - (lz + radOff) * sa + ca * 0.01;
        const wz = lx * sa + (lz + radOff) * ca + sa * 0.01;
        tPos.push(wx, ly, wz);
        const ny = 0.35 + v * 0.45;
        const nLen = Math.hypot(sa, ny, ca) || 1;
        tNorm.push(-sa / nLen, ny / nLen, ca / nLen);
        tUv.push(u, v);
      };

      const baseV = vOffset;
      pushV(-W0 * 0.5, 0.0, 0.0, 0.0, 0.0);
      pushV(W0 * 0.5, 0.0, 0.0, 1.0, 0.0);
      pushV(-W1 * 0.5, 0.36 * H, lean * 0.22, 0.08, 0.36);
      pushV(W1 * 0.5, 0.36 * H, lean * 0.22, 0.92, 0.36);
      pushV(-W2 * 0.5, 0.72 * H, lean * 0.62, 0.2, 0.72);
      pushV(W2 * 0.5, 0.72 * H, lean * 0.62, 0.8, 0.72);
      pushV(0.0, H, lean, 0.5, 1.0);
      vOffset += 7;

      tIdx.push(
        baseV, baseV + 1, baseV + 3,
        baseV, baseV + 3, baseV + 2,
        baseV + 2, baseV + 3, baseV + 5,
        baseV + 2, baseV + 5, baseV + 4,
        baseV + 4, baseV + 5, baseV + 6
      );
    }

    const bladeGeo = new THREE.BufferGeometry();
    bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    bladeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tNorm, 3));
    bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
    bladeGeo.setIndex(tIdx);

    const windSpeed = this.currentConfig?.wind?.speed ?? 1.0;
    this.grassMaterial = createGustWindGrassMaterial({
      bladeHeight: 0.28,
      swayStrength: this.currentConfig?.wind?.swayIntensity ?? 0.38,
      warmTip: '#a8d444',
      coolRoot: '#3c6b1c',
      sunDir
    });
    // Smooth sunlit emerald-lime contrast with gentle warm rim light (no harsh dark-blue band)
    this.grassMaterial.fragmentShader = this.grassMaterial.fragmentShader.replace(
      'float diffuse = mix(0.42, 1.08, NdotL) * cloudSun;',
      `float diffuse = mix(0.62, 1.24, NdotL) * cloudSun;`
    );
    this.grassMaterial.fragmentShader = this.grassMaterial.fragmentShader.replace(
      'vec3 color = baseAlbedo * diffuse * rootAO + sssGlow * rootAO;',
      `float goldenWaveRim = vGustWave * grazing * sssMask * cloudSun;
       vec3 goldenRimGlow = vec3(1.04, 0.82, 0.28) * goldenWaveRim * 0.28;
       vec3 meadowBounce = vec3(0.036, 0.075, 0.022) * (1.0 - NdotL) * rootAO;
       vec3 color = baseAlbedo * diffuse * rootAO + (sssGlow + goldenRimGlow) * rootAO + meadowBounce;`
    );
    this.grassMaterial.uniforms.uWindDir.value.copy(windDir2D).normalize();
    this.grassMaterial.uniforms.uGustSpeed.value = Math.max(0.25, windSpeed * 0.45);
    this.grassMaterial.uniforms.uCloudCoverage.value = this.currentConfig?.sky?.cloudCoverage ?? 0.42;
    this.grassMaterial.uniforms.uCloudShadowStrength.value = 0.18;

    const grassMesh = new THREE.InstancedMesh(bladeGeo, this.grassMaterial, grassCount);
    grassMesh.name = 'InstancedGhibliGrass';

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const norm = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const alignQ = new THREE.Quaternion();
    const yawQ = new THREE.Quaternion();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();
    const goldenAngle = 2.399963229728653;

    let placed = 0;
    // 5,000 lush low road-verge tufts hugging the outside of cobblestone curbs (>= 0.55m curb margin)
    const vergeTuftTarget = 5000;
    for (let v = 0; placed < vergeTuftTarget && v < vergeTuftTarget * 3; v++) {
      const j1 = Math.abs(Math.sin(v * 31.713 + 2.1) * 28411.31) % 1.0;
      const j2 = Math.abs(Math.sin(v * 57.193 + 0.7) * 17913.67) % 1.0;
      const z = -26.0 + ((v + j1) / vergeTuftTarget) * 122.0;
      const side = v % 2 === 0 ? 1 : -1;
      const roadX = getGhibliRoadCenterX(z);
      const roadEdge = 1.88 + 0.44 * Math.max(0, Math.min(1, (z + 8) / 28)) + 0.56;
      const x = roadX + side * (roadEdge + j2 * 1.45);

      if (this.isExcludedFromFlora(x, z)) continue;
      const y = getGhibliValleyHeight(x, z);
      if (y < 0.2) continue;

      getGhibliValleyNormal(x, z, norm);
      if (norm.y < 0.72) continue;
      pos.set(x, y - 0.02, z);
      alignQ.setFromUnitVectors(up, norm);
      yawQ.setFromAxisAngle(norm, j1 * Math.PI * 2);
      quat.multiplyQuaternions(yawQ, alignQ);
      scale.set(0.95 + j1 * 0.35, 0.56 + j2 * 0.42, 0.95 + j1 * 0.35);
      dummy.compose(pos, quat, scale);
      grassMesh.setMatrixAt(placed, dummy);
      col.set(v % 3 === 0 ? '#55782e' : v % 3 === 1 ? '#688c38' : '#456426');
      grassMesh.setColorAt(placed, col);
      placed++;
    }

    // Helper for subtle dappled shadow darkening under the Spirit Camphor Tree & Bakery along -sunDir
    const sunShX = -sunDir.x / Math.max(0.28, sunDir.y);
    const sunShZ = -sunDir.z / Math.max(0.28, sunDir.y);
    const camphorShX = -16.5 + sunShX * 8.5;
    const camphorShZ = -10.5 + sunShZ * 8.5;
    const bakeryShX = 10.5 + sunShX * 5.0;
    const bakeryShZ = -11.5 + sunShZ * 5.0;

    // 55,000 ultra-dense foreground & village tufts + 75,000 full-valley meadow tufts (covering W-SW & NE cleanly)
    const coreGrassTarget = 60000;
    for (let i = 0; placed < grassCount && i < grassCount * 4.0; i++) {
      const j1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1.0;
      const j2 = Math.abs(Math.sin(i * 78.233) * 19341.123) % 1.0;
      const j3 = Math.abs(Math.sin(i * 45.164 + 1.9) * 27183.41) % 1.0;
      const isCore = placed < coreGrassTarget;

      let x: number;
      let z: number;
      if (isCore) {
        const r = 0.6 + Math.pow((i % (coreGrassTarget * 1.35)) / (coreGrassTarget * 1.35), 0.58) * 62.0;
        const theta = i * goldenAngle + (j2 - 0.5) * 0.45;
        x = r * Math.cos(theta) + (j1 - 0.5) * 0.9;
        z = 6.0 + r * Math.sin(theta) + (j2 - 0.5) * 0.9;
      } else {
        // Dense full-valley stratified scatter closing W-SW & NE coastal headland turf blotches
        const spanX = 360.0;
        const spanZ = 188.0;
        x = (j1 - 0.5) * spanX + (j3 - 0.5) * 1.8;
        z = -28.0 + j2 * spanZ + (j3 - 0.5) * 1.8;
        const feather = 0.5 + 0.5 * Math.sin(x * 0.042 + z * 0.031) * Math.cos(x * 0.029 - z * 0.048);
        const edgeFade = Math.max(0, 1.0 - Math.max(Math.abs(x) - 156, 0) / 28) * Math.max(0, 1.0 - Math.max(z - 134, 0) / 26);
        if (j3 > (0.58 + feather * 0.42) * edgeFade) continue;
      }

      if (this.isExcludedFromFlora(x, z)) continue;

      const y = getGhibliValleyHeight(x, z);
      if (y < 0.2) continue;

      pos.set(x, y, z);
      getGhibliValleyNormal(x, z, norm);
      alignQ.setFromUnitVectors(up, norm);
      yawQ.setFromAxisAngle(norm, j1 * Math.PI * 2);
      quat.multiplyQuaternions(yawQ, alignQ);
      const wScale = isCore ? 1.05 + j1 * 0.40 : 1.25 + j1 * 0.48;
      const hScale = isCore ? 0.68 + j2 * 0.34 : 0.76 + j2 * 0.38;
      scale.set(wScale, hScale, wScale);
      dummy.compose(pos, quat, scale);
      grassMesh.setMatrixAt(placed, dummy);

      const mod = placed % 7;
      if (mod === 0 || mod === 3) {
        col.set('#638736');
      } else if (mod === 1) {
        col.set('#4f732c');
      } else if (mod === 2) {
        col.set('#3f5d24');
      } else if (mod === 4) {
        col.set('#7a943e');
      } else if (mod === 5) {
        col.set('#8f9442');
      } else {
        col.set('#5a7d31');
      }
      const dCamphor = Math.hypot(x - camphorShX, z - camphorShZ);
      const dBakery = Math.hypot(x - bakeryShX, z - bakeryShZ);
      if (dCamphor < 7.2) {
        col.multiplyScalar(0.62 + 0.38 * (dCamphor / 7.2));
      } else if (dBakery < 5.6) {
        col.multiplyScalar(0.66 + 0.34 * (dBakery / 5.6));
      }
      grassMesh.setColorAt(placed, col);
      placed++;
    }
    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.scene.add(grassMesh);

    // 1B. 22,000 Lush Trifoliate Coastal Clover Clusters blanketing foreground & rolling hills
    const cloverCount = 22000;
    const cPos: number[] = [];
    const cNorm: number[] = [];
    const cUv: number[] = [];
    const cIdx: number[] = [];
    let cVOff = 0;
    for (let leaf = 0; leaf < 6; leaf++) {
      const ang = (leaf / 6) * Math.PI * 2 + (leaf % 2) * 0.25;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const dist = 0.045 + (leaf % 2) * 0.035;
      const h = 0.09 + (leaf % 3) * 0.035;
      const r = 0.068;
      const bx = ca * dist;
      const bz = sa * dist;
      const baseV = cVOff;
      cPos.push(bx, 0.01, bz);
      cPos.push(bx + ca * r - sa * r * 0.72, h, bz + sa * r + ca * r * 0.72);
      cPos.push(bx + ca * r * 1.25, h * 1.06, bz + sa * r * 1.25);
      cPos.push(bx + ca * r + sa * r * 0.72, h, bz + sa * r - ca * r * 0.72);
      for (let k = 0; k < 4; k++) {
        cNorm.push(0, 1, 0);
        cUv.push(k === 0 ? 0.5 : 0.8, k === 0 ? 0.15 : 0.85);
      }
      cIdx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
      cVOff += 4;
    }
    const cloverGeo = new THREE.BufferGeometry();
    cloverGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    cloverGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cNorm, 3));
    cloverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
    cloverGeo.setIndex(cIdx);

    this.cloverMaterial = createGustWindGrassMaterial({
      bladeHeight: 0.22,
      swayStrength: (this.currentConfig?.wind?.swayIntensity ?? 0.92) * 0.45,
      warmTip: '#5b8a34',
      coolRoot: '#153418',
      sunDir
    });
    this.cloverMaterial.uniforms.uWindDir.value.copy(windDir2D).normalize();
    this.cloverMaterial.uniforms.uGustSpeed.value = Math.max(0.4, windSpeed * 0.7);
    this.cloverMaterial.uniforms.uCloudCoverage.value = this.currentConfig?.sky?.cloudCoverage ?? 0.68;
    this.cloverMaterial.uniforms.uCloudShadowStrength.value = 0.42;

    const cloverMesh = new THREE.InstancedMesh(cloverGeo, this.cloverMaterial, cloverCount);
    cloverMesh.name = 'InstancedGhibliClovers';
    let cPlaced = 0;
    for (let i = 0; cPlaced < cloverCount && i < cloverCount * 3.5; i++) {
      const j1 = Math.abs(Math.sin(i * 23.141 + 0.9) * 37191.23) % 1.0;
      const j2 = Math.abs(Math.sin(i * 53.719 + 1.7) * 21319.87) % 1.0;
      let x: number;
      let z: number;
      if (cPlaced < 12000) {
        const r = 1.0 + Math.pow((i % 14000) / 14000, 0.62) * 66.0;
        const theta = i * goldenAngle + (j2 - 0.5) * 0.55;
        x = r * Math.cos(theta);
        z = 8.0 + r * Math.sin(theta);
      } else {
        x = (j1 - 0.5) * 265.0;
        z = -24.0 + j2 * 130.0;
      }

      if (this.isExcludedFromFlora(x, z)) continue;
      const y = getGhibliValleyHeight(x, z);
      if (y < 0.2) continue;

      getGhibliValleyNormal(x, z, norm);
      if (norm.y < 0.72) continue;
      pos.set(x, y - 0.02, z);
      alignQ.setFromUnitVectors(up, norm);
      yawQ.setFromAxisAngle(norm, j1 * Math.PI * 2);
      quat.multiplyQuaternions(yawQ, alignQ);
      const cs = 1.05 + j2 * 0.65;
      scale.set(cs, 0.85 + j1 * 0.45, cs);
      dummy.compose(pos, quat, scale);
      cloverMesh.setMatrixAt(cPlaced, dummy);
      col.set(cPlaced % 3 === 0 ? '#4d7c2e' : cPlaced % 3 === 1 ? '#3d6624' : '#648f38');
      cloverMesh.setColorAt(cPlaced, col);
      cPlaced++;
    }
    cloverMesh.count = cPlaced;
    cloverMesh.instanceMatrix.needsUpdate = true;
    if (cloverMesh.instanceColor) cloverMesh.instanceColor.needsUpdate = true;
    this.scene.add(cloverMesh);

    // 2. Multi-Species 3D Flower Meadow (10,000 Layered Daisies + 8,000 3D Tulips + 6,000 3D Lavender Spires)
    this.flowerMaterial = createWildflowerMaterial({
      windSpeed: this.currentConfig?.wind?.speed ?? 1.0,
      windDirection: windDir2D,
      windStrength: this.currentConfig?.wind?.swayIntensity ?? 0.38,
      gustiness: this.currentConfig?.wind?.gustiness ?? 0.25,
      sunDirection: sunDir
    });

    const daisyCount = 10000;
    const tulipCount = 8000;
    const lavenderCount = 6000;

    const daisyGeo = this.createWildflowerGeometry();
    const tulipGeo = this.createTulipGeometry();
    const lavenderGeo = this.createLavenderSpikeGeometry();

    const flowerMesh = new THREE.InstancedMesh(daisyGeo, this.flowerMaterial, daisyCount);
    flowerMesh.name = 'InstancedGhibliWildflowers';
    const tulipMesh = new THREE.InstancedMesh(tulipGeo, this.flowerMaterial, tulipCount);
    tulipMesh.name = 'InstancedGhibliTulips';
    const lavenderMesh = new THREE.InstancedMesh(lavenderGeo, this.flowerMaterial, lavenderCount);
    lavenderMesh.name = 'InstancedGhibliLavender';

    const daisyPalette = ['#ffffff', '#ff7eb6', '#ffd43b', '#ff6b6b', '#ffa94d', '#fff3bf'];
    const tulipPalette = ['#e63946', '#ffb703', '#ff6b8b', '#fff8f0', '#fb8500', '#d62828'];
    const lavenderPalette = ['#845ef7', '#b197fc', '#4dabf7', '#9775fa', '#f06595'];

    // species: 0 = daisy, 1 = tulip, 2 = lavender
    const wildflowerDrifts: Array<{ cx: number; cz: number; r: number; pal: number; species: number }> = [
      { cx: -38, cz: 16, r: 12, pal: 1, species: 1 },
      { cx: -56, cz: 42, r: 16, pal: 0, species: 0 },
      { cx: -78, cz: 26, r: 15, pal: 0, species: 2 },
      { cx: -48, cz: 66, r: 14, pal: 2, species: 1 },
      { cx: 38, cz: 18, r: 12, pal: 1, species: 1 },
      { cx: 56, cz: 42, r: 14, pal: 1, species: 2 },
      { cx: 74, cz: 14, r: 14, pal: 0, species: 0 },
      { cx: 44, cz: 62, r: 13, pal: 0, species: 1 },
      { cx: -14, cz: 6, r: 9, pal: 2, species: 2 },
      { cx: 10, cz: 20, r: 10, pal: 1, species: 1 },
      { cx: -18, cz: 24, r: 11, pal: 0, species: 1 },
      { cx: 22, cz: 34, r: 12, pal: 4, species: 0 },
      { cx: -4, cz: 38, r: 13, pal: 2, species: 2 },
      // Curbside wildflower drifts outside the Spawn Overlook stone curb + W/SW & NE coastal headland
      { cx: -1.4, cz: 10.6, r: 2.5, pal: 0, species: 2 },
      { cx: -2.6, cz: 14.8, r: 3.0, pal: 2, species: 1 },
      { cx: 8.2, cz: 12.4, r: 3.0, pal: 1, species: 1 },
      { cx: -28, cz: 32, r: 13, pal: 0, species: 0 },
      { cx: -66, cz: 18, r: 14, pal: 3, species: 1 },
      { cx: 92, cz: -10, r: 16, pal: 1, species: 1 },
      { cx: 110, cz: 4, r: 16, pal: 0, species: 0 },
      { cx: 120, cz: -12, r: 14, pal: 0, species: 2 }
    ];

    let dPlaced = 0;
    let tPlaced = 0;
    let lPlaced = 0;
    const totalTarget = daisyCount + tulipCount + lavenderCount;
    for (let i = 0; dPlaced + tPlaced + lPlaced < totalTarget && i < totalTarget * 4.5; i++) {
      const j1 = Math.abs(Math.sin(i * 19.313 + 0.5) * 32411.17) % 1.0;
      const j2 = Math.abs(Math.sin(i * 61.717 + 1.2) * 21893.41) % 1.0;
      const totalPlaced = dPlaced + tPlaced + lPlaced;
      const isDrift = totalPlaced < 11000;
      const isCore = !isDrift && totalPlaced < 17500;
      let x: number;
      let z: number;
      let forcedPal = -1;
      let species = i % 3;
      if (isDrift) {
        const d = wildflowerDrifts[i % wildflowerDrifts.length];
        const ang = j1 * Math.PI * 2;
        const rad = Math.sqrt(j2) * d.r;
        x = d.cx + Math.cos(ang) * rad;
        z = d.cz + Math.sin(ang) * rad;
        forcedPal = d.pal;
        species = d.species;
      } else if (isCore) {
        const r = 1.2 + Math.pow((i % 5200) / 5200, 0.72) * 58.0;
        const theta = i * goldenAngle + (j2 - 0.5) * 0.6;
        x = r * Math.cos(theta);
        z = 6.0 + r * Math.sin(theta);
      } else {
        x = (j1 - 0.5) * 270.0;
        z = -24.0 + j2 * 132.0;
      }

      if (species === 0 && dPlaced >= daisyCount) species = tPlaced < tulipCount ? 1 : 2;
      if (species === 1 && tPlaced >= tulipCount) species = lPlaced < lavenderCount ? 2 : 0;
      if (species === 2 && lPlaced >= lavenderCount) species = dPlaced < daisyCount ? 0 : 1;

      if (this.isExcludedFromFlora(x, z)) continue;
      const y = getGhibliValleyHeight(x, z);
      if (y < 0.25) continue;

      pos.set(x, y, z);
      getGhibliValleyNormal(x, z, norm);
      alignQ.setFromUnitVectors(up, norm);
      yawQ.setFromAxisAngle(norm, j1 * Math.PI * 2);
      quat.multiplyQuaternions(yawQ, alignQ);
      const fs = isDrift ? 1.15 + j2 * 0.65 : 0.90 + j2 * 0.45;
      scale.set(fs, fs, fs);
      dummy.compose(pos, quat, scale);

      if (species === 0 && dPlaced < daisyCount) {
        const pal = forcedPal >= 0 && i % 4 !== 0 ? forcedPal % daisyPalette.length : dPlaced % daisyPalette.length;
        flowerMesh.setMatrixAt(dPlaced, dummy);
        col.set(daisyPalette[pal]);
        flowerMesh.setColorAt(dPlaced, col);
        dPlaced++;
      } else if (species === 1 && tPlaced < tulipCount) {
        const pal = forcedPal >= 0 && i % 4 !== 0 ? forcedPal % tulipPalette.length : tPlaced % tulipPalette.length;
        tulipMesh.setMatrixAt(tPlaced, dummy);
        col.set(tulipPalette[pal]);
        tulipMesh.setColorAt(tPlaced, col);
        tPlaced++;
      } else if (species === 2 && lPlaced < lavenderCount) {
        const pal = forcedPal >= 0 && i % 4 !== 0 ? forcedPal % lavenderPalette.length : lPlaced % lavenderPalette.length;
        lavenderMesh.setMatrixAt(lPlaced, dummy);
        col.set(lavenderPalette[pal]);
        lavenderMesh.setColorAt(lPlaced, col);
        lPlaced++;
      }
    }
    flowerMesh.count = dPlaced;
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    this.scene.add(flowerMesh);

    tulipMesh.count = tPlaced;
    tulipMesh.instanceMatrix.needsUpdate = true;
    if (tulipMesh.instanceColor) tulipMesh.instanceColor.needsUpdate = true;
    this.scene.add(tulipMesh);

    lavenderMesh.count = lPlaced;
    lavenderMesh.instanceMatrix.needsUpdate = true;
    if (lavenderMesh.instanceColor) lavenderMesh.instanceColor.needsUpdate = true;
    this.scene.add(lavenderMesh);
  }

  private createWildflowerGeometry(): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const stemCol = new THREE.Color('#3d8b35');
    const centerCol = new THREE.Color('#ffca3a');
    const petalCol = new THREE.Color('#ffffff');
    const stemH = 0.42;
    const stemR = 0.008;
    let vOff = 0;

    // Crossed stems
    positions.push(-stemR, 0, 0, stemR, 0, 0, -stemR, stemH, 0, stemR, stemH, 0);
    normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
    uvs.push(0, 0, 1, 0, 0, 0.96, 1, 0.96);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    positions.push(0, 0, -stemR, 0, 0, stemR, 0, stemH, -stemR, 0, stemH, stemR);
    normals.push(1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0);
    uvs.push(0, 0, 1, 0, 0, 0.96, 1, 0.96);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    // 3D Domed golden pistil cushion
    const cIdx = vOff;
    positions.push(0, stemH + 0.022, 0);
    normals.push(0, 1, 0);
    uvs.push(0.5, 0.98);
    colors.push(centerCol.r, centerCol.g, centerCol.b);
    vOff += 1;

    const pSegs = 8;
    const pStart = vOff;
    for (let i = 0; i < pSegs; i++) {
      const a = (i / pSegs) * Math.PI * 2;
      positions.push(Math.cos(a) * 0.028, stemH + 0.006, Math.sin(a) * 0.028);
      normals.push(Math.cos(a) * 0.4, 0.91, Math.sin(a) * 0.4);
      uvs.push(0.5, 0.98);
      colors.push(centerCol.r, centerCol.g, centerCol.b);
      vOff += 1;
    }
    for (let i = 0; i < pSegs; i++) {
      indices.push(cIdx, pStart + i, pStart + ((i + 1) % pSegs));
    }

    // 2 broad basal leaves hugging the stem
    const leafCol = new THREE.Color('#347a2c');
    for (let l = 0; l < 2; l++) {
      const la = l * Math.PI + 0.6;
      const ca = Math.cos(la);
      const sa = Math.sin(la);
      const lb = vOff;
      positions.push(ca * 0.008, 0.04, sa * 0.008);
      positions.push(ca * 0.06 - sa * 0.024, 0.14, sa * 0.06 + ca * 0.024);
      positions.push(ca * 0.11, 0.17, sa * 0.11);
      positions.push(ca * 0.06 + sa * 0.024, 0.14, sa * 0.06 - ca * 0.024);
      for (let k = 0; k < 4; k++) {
        normals.push(-ca * 0.2, 0.95, -sa * 0.2);
        uvs.push(0.3, 0.35);
        colors.push(leafCol.r, leafCol.g, leafCol.b);
      }
      vOff += 4;
      indices.push(lb, lb + 1, lb + 2, lb, lb + 2, lb + 3);
    }

    // Green calyx sepals cradling the underside of the blossom
    const sepalCol = new THREE.Color('#2f6e28');
    for (let s = 0; s < 5; s++) {
      const sa0 = (s / 5) * Math.PI * 2 + 0.21;
      const ca = Math.cos(sa0);
      const sa = Math.sin(sa0);
      const sb = vOff;
      positions.push(ca * 0.008, stemH - 0.015, sa * 0.008);
      positions.push(ca * 0.036 - sa * 0.011, stemH - 0.004, sa * 0.036 + ca * 0.011);
      positions.push(ca * 0.036 + sa * 0.011, stemH - 0.004, sa * 0.036 - ca * 0.011);
      positions.push(ca * 0.048, stemH - 0.010, sa * 0.048);
      for (let k = 0; k < 4; k++) {
        normals.push(ca * 0.4, -0.85, sa * 0.4);
        uvs.push(0.5, 0.72);
        colors.push(sepalCol.r, sepalCol.g, sepalCol.b);
      }
      vOff += 4;
      indices.push(sb, sb + 1, sb + 2, sb + 1, sb + 3, sb + 2);
    }

    // 2 staggered asymmetric rings of curved 3D petals (12 petals total, varied lengths/tilts, vein UVs)
    for (let ring = 0; ring < 2; ring++) {
      const ringCount = 6;
      const baseLen = ring === 0 ? 0.115 : 0.095;
      const baseLift = ring === 0 ? 0.032 : 0.050;
      const wMidBase = ring === 0 ? 0.026 : 0.022;
      const angOffset = ring * (Math.PI / ringCount);
      for (let i = 0; i < ringCount; i++) {
        const j1 = Math.sin(i * 12.7 + ring * 7.3);
        const j2 = Math.cos(i * 23.1 + ring * 5.9);
        const a = (i / ringCount) * Math.PI * 2 + angOffset + j1 * 0.09;
        const petalLen = baseLen * (0.90 + (j2 * 0.5 + 0.5) * 0.22);
        const cupLift = baseLift * (0.85 + (j1 * 0.5 + 0.5) * 0.35);
        const wMid = wMidBase * (0.90 + (j2 * 0.5 + 0.5) * 0.18);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pBase = vOff;
        // Base -> mid-left -> mid-right -> tip-left -> tip-right -> rounded apex (U across width for veins)
        positions.push(ca * 0.016, stemH, sa * 0.016);
        positions.push(ca * (0.016 + petalLen * 0.45) - sa * wMid, stemH + cupLift * 0.38, sa * (0.016 + petalLen * 0.45) + ca * wMid);
        positions.push(ca * (0.016 + petalLen * 0.45) + sa * wMid, stemH + cupLift * 0.38, sa * (0.016 + petalLen * 0.45) - ca * wMid);
        positions.push(ca * (0.016 + petalLen * 0.85) - sa * (wMid * 0.65), stemH + cupLift * 0.86, sa * (0.016 + petalLen * 0.85) + ca * (wMid * 0.65));
        positions.push(ca * (0.016 + petalLen * 0.85) + sa * (wMid * 0.65), stemH + cupLift * 0.86, sa * (0.016 + petalLen * 0.85) - ca * (wMid * 0.65));
        positions.push(ca * (0.016 + petalLen), stemH + cupLift, sa * (0.016 + petalLen));
        const pUvs: Array<[number, number]> = [[0.5, 1.0], [0.15, 1.0], [0.85, 1.0], [0.22, 1.0], [0.78, 1.0], [0.5, 1.0]];
        for (let k = 0; k < 6; k++) {
          normals.push(-ca * 0.3, 0.94, -sa * 0.3);
          uvs.push(pUvs[k][0], pUvs[k][1]);
          colors.push(petalCol.r, petalCol.g, petalCol.b);
        }
        vOff += 6;
        indices.push(
          pBase, pBase + 1, pBase + 2,
          pBase + 1, pBase + 3, pBase + 4,
          pBase + 1, pBase + 4, pBase + 2,
          pBase + 3, pBase + 5, pBase + 4
        );
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  /**
   * True 3D cupped Tulip goblet with 6 overlapping curved petals & 2 broad arching basal leaves.
   */
  private createTulipGeometry(): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const stemCol = new THREE.Color('#347f30');
    const leafCol = new THREE.Color('#2c6e29');
    const petalCol = new THREE.Color('#ffffff');
    const stemH = 0.34;
    const stemR = 0.011;
    let vOff = 0;

    // Crossed stems
    positions.push(-stemR, 0, 0, stemR, 0, 0, -stemR, stemH, 0, stemR, stemH, 0);
    normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
    uvs.push(0, 0, 1, 0, 0, 0.9, 1, 0.9);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    positions.push(0, 0, -stemR, 0, 0, stemR, 0, stemH, -stemR, 0, stemH, stemR);
    normals.push(1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0);
    uvs.push(0, 0, 1, 0, 0, 0.9, 1, 0.9);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    // 2 broad arching tulip leaves
    for (let l = 0; l < 2; l++) {
      const a = l * Math.PI + 0.35;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const lb = vOff;
      positions.push(ca * 0.012, 0.02, sa * 0.012);
      positions.push(ca * 0.055 - sa * 0.032, 0.16, sa * 0.055 + ca * 0.032);
      positions.push(ca * 0.055 + sa * 0.032, 0.16, sa * 0.055 - ca * 0.032);
      positions.push(ca * 0.095, 0.27, sa * 0.095);
      for (let k = 0; k < 4; k++) {
        normals.push(ca * 0.5, 0.85, sa * 0.5);
        uvs.push(0.4, 0.4);
        colors.push(leafCol.r, leafCol.g, leafCol.b);
      }
      vOff += 4;
      indices.push(lb, lb + 1, lb + 2, lb + 1, lb + 3, lb + 2);
    }

    // 6 asymmetric overlapping 3D cupped tulip petals (3 outer + 3 inner) + green calyx base & vein UVs
    for (let ring = 0; ring < 2; ring++) {
      const count = 3;
      const angOffset = ring * (Math.PI / 3);
      const rMidBase = ring === 0 ? 0.070 : 0.055;
      const rTopBase = ring === 0 ? 0.044 : 0.029;
      const cupHBase = ring === 0 ? 0.125 : 0.138;
      const halfWBase = ring === 0 ? 0.043 : 0.036;
      for (let i = 0; i < count; i++) {
        const j1 = Math.sin(i * 17.3 + ring * 9.1);
        const j2 = Math.cos(i * 29.7 + ring * 4.3);
        const a = (i / count) * Math.PI * 2 + angOffset + j1 * 0.11;
        const rMid = rMidBase * (0.92 + (j2 * 0.5 + 0.5) * 0.16);
        const rTop = rTopBase * (0.88 + (j1 * 0.5 + 0.5) * 0.24);
        const cupH = cupHBase * (0.92 + (j2 * 0.5 + 0.5) * 0.16);
        const halfW = halfWBase * (0.92 + (j1 * 0.5 + 0.5) * 0.15);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pb = vOff;
        // Base at stem top -> bulging mid-cup -> inward-curving upper rim -> rounded tip
        positions.push(ca * 0.010, stemH, sa * 0.010);
        positions.push(ca * rMid - sa * halfW, stemH + cupH * 0.45, sa * rMid + ca * halfW);
        positions.push(ca * rMid + sa * halfW, stemH + cupH * 0.45, sa * rMid - ca * halfW);
        positions.push(ca * rTop - sa * (halfW * 0.72), stemH + cupH * 0.88, sa * rTop + ca * (halfW * 0.72));
        positions.push(ca * rTop + sa * (halfW * 0.72), stemH + cupH * 0.88, sa * rTop - ca * (halfW * 0.72));
        positions.push(ca * (rTop * 0.78), stemH + cupH, sa * (rTop * 0.78));
        const tUvs: Array<[number, number]> = [[0.5, 1.0], [0.12, 1.0], [0.88, 1.0], [0.20, 1.0], [0.80, 1.0], [0.5, 1.0]];
        for (let k = 0; k < 6; k++) {
          normals.push(ca * 0.85, 0.52, sa * 0.85);
          uvs.push(tUvs[k][0], tUvs[k][1]);
          colors.push(petalCol.r, petalCol.g, petalCol.b);
        }
        vOff += 6;
        indices.push(
          pb, pb + 1, pb + 2,
          pb + 1, pb + 3, pb + 4,
          pb + 1, pb + 4, pb + 2,
          pb + 3, pb + 5, pb + 4
        );
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  /**
   * True 3D Lavender / Lupine floral spire with stacked whorls of volumetric florets.
   */
  private createLavenderSpikeGeometry(): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const stemCol = new THREE.Color('#3b7a38');
    const floretCol = new THREE.Color('#ffffff');
    const stemH = 0.46;
    const stemR = 0.008;
    let vOff = 0;

    // Crossed stems
    positions.push(-stemR, 0, 0, stemR, 0, 0, -stemR, stemH, 0, stemR, stemH, 0);
    normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
    uvs.push(0, 0, 1, 0, 0, 0.9, 1, 0.9);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    positions.push(0, 0, -stemR, 0, 0, stemR, 0, stemH, -stemR, 0, stemH, stemR);
    normals.push(1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0);
    uvs.push(0, 0, 1, 0, 0, 0.9, 1, 0.9);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    // 6 stacked whorls of 4 3D florets tapering into a lush floral spire
    const tiers = 6;
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1);
      const yBase = 0.24 + frac * 0.21;
      const rad = 0.042 * (1.0 - frac * 0.55);
      const fH = 0.045 * (1.0 - frac * 0.3);
      const florets = 4;
      for (let f = 0; f < florets; f++) {
        const a = (f / florets) * Math.PI * 2 + t * 0.78;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const fb = vOff;
        // 3D diamond-pod floret protruding outward & upward
        positions.push(ca * 0.008, yBase, sa * 0.008);
        positions.push(ca * rad - sa * 0.018, yBase + fH * 0.45, sa * rad + ca * 0.018);
        positions.push(ca * rad + sa * 0.018, yBase + fH * 0.45, sa * rad - ca * 0.018);
        positions.push(ca * (rad * 0.45), yBase + fH, sa * (rad * 0.45));
        for (let k = 0; k < 4; k++) {
          normals.push(ca * 0.85, 0.52, sa * 0.85);
          uvs.push(0.5, 1.0);
          colors.push(floretCol.r, floretCol.g, floretCol.b);
        }
        vOff += 4;
        indices.push(fb, fb + 1, fb + 2, fb + 1, fb + 3, fb + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  private buildButterflies(): void {
    this.butterflyBoids = createLivingBoidsSystem({
      count: 84,
      boundsRadius: 68,
      minY: 1.8,
      maxY: 6.8,
      kind: 'butterfly',
      colorA: 0xffe478,
      colorB: 0x7dd8ff
    });
    this.butterflyBoids.mesh.name = 'InstancedGhibliButterflies';
    this.scene.add(this.butterflyBoids.mesh);
    this.butterflyBoids.update(0.016, 0, this.butterflyFocusCenter);
  }

  private buildSeagulls(_sunDir: THREE.Vector3): void {
    this.seagullBoids = createLivingBoidsSystem({
      count: 38,
      boundsRadius: 94,
      minY: 14.0,
      maxY: 36.0,
      kind: 'bird',
      colorA: 0xf9f7f0,
      colorB: 0x52647d
    });
    this.seagullBoids.mesh.name = 'SoaringGhibliSeagulls';
    this.scene.add(this.seagullBoids.mesh);
    this.seagullBoids.update(0.016, 0, this.seagullFocusCenter);
  }

  private buildKitesAndPaperPlanes(_windDir2D: THREE.Vector2): void {
    // 1. Three Colorful Ghibli Diamond Kites anchored to wooden spool posts away from central sightlines
    const kiteSpecs = [
      { ax: -26.5, az: -15.5, height: 11.8, radius: 2.8, color: '#eb5e4f', tailColor: '#ffe066', phase: 0.2 },
      { ax: 24.5, az: 16.5, height: 13.6, radius: 3.2, color: '#f2b838', tailColor: '#ffffff', phase: 2.1 },
      { ax: -44.0, az: -19.5, height: 12.8, radius: 3.0, color: '#45a8e6', tailColor: '#ff96a8', phase: 4.0 }
    ];

    const kiteRoot = new THREE.Group();
    kiteRoot.name = 'GhibliCoastalKites';

    const sparMat = new THREE.MeshStandardMaterial({ color: '#6e4726', roughness: 0.80 });
    const stringMat = new THREE.LineBasicMaterial({ color: '#5c4b37', transparent: true, opacity: 0.22 });
    this.extraMaterials.push(sparMat, stringMat);

    const sailGeo = new THREE.BufferGeometry();
    sailGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          0, 0.75, 0.0,
          0.52, 0.12, 0.06,
          0, -0.82, 0.0,
          -0.52, 0.12, 0.06
        ],
        3
      )
    );
    sailGeo.setIndex([0, 1, 2, 0, 2, 3]);
    sailGeo.computeVertexNormals();

    kiteSpecs.forEach((spec, idx) => {
      const anchorY = getGhibliValleyHeight(spec.ax, spec.az) + 0.85;
      // Grounded wooden kite-spool post so the tether never floats in mid-air
      const postMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.05, 6), sparMat);
      postMesh.position.set(spec.ax, anchorY - 0.35, spec.az);
      postMesh.castShadow = true;
      kiteRoot.add(postMesh);
      const kiteGroup = new THREE.Group();
      kiteGroup.name = `CoastalKite_${idx + 1}`;

      const sailMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.62,
        side: THREE.DoubleSide
      });
      this.extraMaterials.push(sailMat);
      const sailMesh = new THREE.Mesh(sailGeo.clone(), sailMat);
      kiteGroup.add(sailMesh);

      const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.56, 6), sparMat);
      kiteGroup.add(spine);
      const crossSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.04, 6), sparMat);
      crossSpar.rotation.z = Math.PI / 2;
      crossSpar.position.y = 0.12;
      kiteGroup.add(crossSpar);

      const tailMat = new THREE.MeshStandardMaterial({
        color: spec.tailColor,
        roughness: 0.7,
        side: THREE.DoubleSide
      });
      this.extraMaterials.push(tailMat);

      const tailSegments: THREE.Mesh[] = [];
      for (let s = 0; s < 6; s++) {
        const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.14 - s * 0.014, 0.34), tailMat);
        seg.position.set(0, -0.96 - s * 0.32, 0);
        kiteGroup.add(seg);
        tailSegments.push(seg);
      }

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(spec.ax, anchorY, spec.az),
        new THREE.Vector3(spec.ax, anchorY + spec.height, spec.az)
      ]);
      const stringLine = new THREE.Line(lineGeo, stringMat);
      kiteRoot.add(stringLine);
      kiteRoot.add(kiteGroup);

      this.coastalKites.push({
        group: kiteGroup,
        tailSegments,
        stringLine,
        anchorX: spec.ax,
        anchorY,
        anchorZ: spec.az,
        flyRadius: spec.radius,
        flyHeight: spec.height,
        phase: spec.phase
      });
    });

    sailGeo.dispose();
    this.scene.add(kiteRoot);

    // 2. 10 Folded Paper Airplanes gliding gracefully on sea-breeze thermals
    const planeGeo = new THREE.BufferGeometry();
    planeGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          // Left wing
          0, 0.02, 0.36, -0.26, 0.04, -0.24, -0.02, 0.02, -0.22,
          // Right wing
          0, 0.02, 0.36, 0.02, 0.02, -0.22, 0.26, 0.04, -0.24,
          // Center fuselage keel
          0, 0.02, 0.36, 0, -0.10, -0.22, -0.02, 0.02, -0.22,
          0, 0.02, 0.36, 0.02, 0.02, -0.22, 0, -0.10, -0.22
        ],
        3
      )
    );
    planeGeo.computeVertexNormals();

    const planeColors = ['#f3ebd8', '#efe4cc', '#f6efe0', '#ebe0c8', '#f2e8d2'];
    const planeGroup = new THREE.Group();
    planeGroup.name = 'GhibliPaperAirplanes';

    const planeSpecs = [
      { cx: -4, cy: 10.5, cz: -6, rx: 14, rz: 10, spd: 0.38, ph: 0.0 },
      { cx: 6, cy: 12.2, cz: -12, rx: 18, rz: 12, spd: 0.32, ph: 1.1 },
      { cx: -14, cy: 11.4, cz: 4, rx: 12, rz: 14, spd: 0.42, ph: 2.3 },
      { cx: 12, cy: 9.8, cz: 6, rx: 15, rz: 11, spd: 0.36, ph: 3.4 },
      { cx: -2, cy: 13.8, cz: -22, rx: 22, rz: 13, spd: 0.28, ph: 4.5 },
      { cx: 18, cy: 11.6, cz: -18, rx: 16, rz: 12, spd: 0.35, ph: 5.2 },
      { cx: -22, cy: 12.8, cz: -16, rx: 18, rz: 14, spd: 0.31, ph: 0.8 },
      { cx: 2, cy: 8.6, cz: 14, rx: 11, rz: 9, spd: 0.44, ph: 1.9 },
      { cx: -8, cy: 14.5, cz: -28, rx: 20, rz: 14, spd: 0.29, ph: 3.1 },
      { cx: 24, cy: 10.8, cz: -6, rx: 14, rz: 11, spd: 0.39, ph: 4.8 }
    ];

    planeSpecs.forEach((ps, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: planeColors[idx % planeColors.length],
        roughness: 0.78,
        side: THREE.DoubleSide
      });
      this.extraMaterials.push(mat);
      const mesh = new THREE.Mesh(idx === 0 ? planeGeo : planeGeo.clone(), mat);
      mesh.scale.setScalar(0.40);
      mesh.castShadow = true;
      planeGroup.add(mesh);
      this.paperPlanes.push({
        mesh,
        centerX: ps.cx,
        centerY: ps.cy,
        centerZ: ps.cz,
        radiusX: ps.rx,
        radiusZ: ps.rz,
        speed: ps.spd,
        phase: ps.ph,
        bobAmp: 0.75 + (idx % 3) * 0.35
      });
    });

    this.scene.add(planeGroup);
    this.updateKitesAndPaperPlanes(0, this.currentConfig?.wind?.speed ?? 2.2, 0.5);
  }

  private buildWeatherSystem(): void {
    this.weatherParticles = createWeatherParticlesSystem({
      count: 900,
      radius: 58
    });
    this.weatherParticles.mesh.name = 'GhibliWeatherParticles';
    this.scene.add(this.weatherParticles.mesh);
  }

  private evalSceneGustFactor(x: number, z: number, elapsedTime: number): number {
    const windSpeed = this.currentConfig?.wind?.speed ?? 2.2;
    const windArr = this.currentConfig?.wind?.direction ?? [0.85, 0.0, 0.45];
    const len = Math.hypot(windArr[0], windArr[2] ?? windArr[1]) || 1;
    const wx = windArr[0] / len;
    const wz = (windArr[2] ?? windArr[1]) / len;
    const gustSpeed = Math.max(0.4, windSpeed * 0.7);
    const frontNoise = 0.5 + 0.5 * Math.sin(x * 0.045 - wx * elapsedTime * gustSpeed * 0.18 + z * 0.032);
    const phase = (x * wx + z * wz) * 0.075 - elapsedTime * gustSpeed + frontNoise * 2.4;
    const raw = Math.sin(phase) * 0.5 + 0.5;
    const t = Math.max(0, Math.min(1, (raw - 0.12) / 0.76));
    return t * t * (3 - 2 * t);
  }

  private updateKitesAndPaperPlanes(elapsedTime: number, windSpeed: number, gustFactor: number): void {
    const windArr = this.currentConfig?.wind?.direction ?? [0.85, 0.0, 0.45];
    const wLen = Math.hypot(windArr[0], windArr[2] ?? windArr[1]) || 1;
    const wx = windArr[0] / wLen;
    const wz = (windArr[2] ?? windArr[1]) / wLen;

    for (let i = 0; i < this.coastalKites.length; i++) {
      const k = this.coastalKites[i];
      const t = elapsedTime * (0.42 + windSpeed * 0.12) + k.phase;
      const swayX = Math.sin(t) * k.flyRadius;
      const swayZ = Math.sin(t * 2.0) * (k.flyRadius * 0.42);
      const lift = gustFactor * 1.45 + Math.cos(t * 1.5) * 0.55;

      const kx = k.anchorX + wx * 4.8 + swayX;
      const ky = k.anchorY + k.flyHeight + lift;
      const kz = k.anchorZ + wz * 4.8 + swayZ;

      k.group.position.set(kx, ky, kz);
      const windYaw = Math.atan2(wx, wz);
      k.group.rotation.set(
        -0.46 + gustFactor * 0.14 + Math.sin(t * 2.2) * 0.06,
        windYaw + Math.sin(t) * 0.18,
        Math.cos(t) * 0.18
      );

      for (let s = 0; s < k.tailSegments.length; s++) {
        const seg = k.tailSegments[s];
        const wave = Math.sin(elapsedTime * (4.5 + windSpeed) - s * 0.7 + k.phase);
        seg.position.x = wave * (0.04 + s * 0.025);
        seg.rotation.z = wave * 0.22;
        seg.rotation.x = 0.25 + gustFactor * 0.25;
      }

      const linePos = k.stringLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      if (linePos) {
        linePos.setXYZ(0, k.anchorX, k.anchorY, k.anchorZ);
        linePos.setXYZ(1, kx, ky, kz);
        linePos.needsUpdate = true;
      }
    }

    for (let i = 0; i < this.paperPlanes.length; i++) {
      const p = this.paperPlanes[i];
      const t = elapsedTime * (p.speed + windSpeed * 0.04) + p.phase;
      const px = p.centerX + Math.cos(t) * p.radiusX;
      const pz = p.centerZ + Math.sin(t * 1.0) * p.radiusZ;
      const py = p.centerY + Math.sin(t * 2.0 + p.phase) * p.bobAmp;

      const vx = -Math.sin(t) * p.radiusX * p.speed;
      const vz = Math.cos(t) * p.radiusZ * p.speed;
      const vy = Math.cos(t * 2.0 + p.phase) * p.bobAmp * 2.0 * p.speed;
      const yaw = Math.atan2(vx, vz);
      const pitch = -Math.atan2(vy, Math.hypot(vx, vz) || 1) * 0.7;
      const bank = -0.32 + Math.sin(t * 2.0) * 0.08;

      p.mesh.position.set(px, py, pz);
      p.mesh.rotation.set(pitch, yaw, bank);
    }
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    const safeDelta = Number.isFinite(deltaTime) ? Math.min(Math.max(deltaTime, 0.0001), 0.1) : 0.016;
    const safeElapsed = Number.isFinite(elapsedTime) ? elapsedTime : 0;
    this.lastDeltaTime = safeDelta;
    this.lastElapsedTime = safeElapsed;
    this.sceneElapsedTime += safeDelta;

    if (this.skyMaterial) this.skyMaterial.uniforms.uTime.value = safeElapsed;
    if (this.volumetricCloudDome) {
      const fogCol = this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog.color : undefined;
      this.volumetricCloudDome.update(safeElapsed, this.currentSunDir, fogCol);
    }
    if (this.oceanMaterial) this.oceanMaterial.uniforms.uTime.value = safeElapsed;
    if (this.brookMaterial) this.brookMaterial.uniforms.uTime.value = safeElapsed;
    if (this.terrainMaterial) this.terrainMaterial.uniforms.uTime.value = safeElapsed;
    if (this.grassMaterial) this.grassMaterial.uniforms.uTime.value = safeElapsed;
    if (this.cloverMaterial) this.cloverMaterial.uniforms.uTime.value = safeElapsed;
    if (this.flowerMaterial) this.flowerMaterial.uniforms.uTime.value = safeElapsed;
    if (this.clothMaterial) this.clothMaterial.uniforms.uTime.value = safeElapsed;
    if (this.pierFoamMaterial) this.pierFoamMaterial.uniforms.uTime.value = safeElapsed;
    if (this.smokeMaterial) this.smokeMaterial.uniforms.uTime.value = safeElapsed;
    if (this.hotSpringSteamMaterial) this.hotSpringSteamMaterial.uniforms.uTime.value = safeElapsed;
    for (const hMat of this.hillMaterials) {
      hMat.uniforms.uTime.value = safeElapsed;
    }
    for (const u of this.foliageWindUniforms) {
      u.uTime.value = safeElapsed;
    }

    const windSpeed = this.currentConfig?.wind?.speed ?? 2.2;
    const gustiness = this.currentConfig?.wind?.gustiness ?? 0.55;
    const windmillGust = this.evalSceneGustFactor(12.5, -10.5, safeElapsed);

    if (this.windmillSails) {
      const targetVel =
        (0.42 + windSpeed * 0.22) * (0.64 + windmillGust * (0.48 + gustiness * 0.65)) +
        this.audioMid * 0.25;
      this.windmillAngularVel += (targetVel - this.windmillAngularVel) * Math.min(1, safeDelta * 3.5);
      this.windmillSails.rotation.z -= safeDelta * this.windmillAngularVel;
    }
    if (this.lighthouseBeaconRig) {
      this.lighthouseBeaconRig.rotation.y += safeDelta * 0.42;
    }

    this.updateSeaTrain(this.sceneElapsedTime, safeDelta);
    this.updateSailboats(this.sceneElapsedTime);
    this.updateKitesAndPaperPlanes(this.sceneElapsedTime, windSpeed, windmillGust);
    this.seagullBoids?.update(safeDelta, safeElapsed, this.seagullFocusCenter);
    this.butterflyBoids?.update(safeDelta, safeElapsed, this.butterflyFocusCenter);
    this.weatherParticles?.update(safeDelta, safeElapsed, this.weatherFocusCenter);
    this.worldRuntime.update(this.boundCamera, safeElapsed);

    // Keep tight 2048x2048 golden-hour shadow frustum centered ahead of the active camera
    if (this.directionalLight && this.boundCamera) {
      this.tmpShadowFocus.copy(this.boundCamera.position);
      if (typeof this.boundCamera.getWorldDirection === 'function') {
        this.boundCamera.getWorldDirection(this.tmpShadowFwd);
        this.tmpShadowFwd.y = 0;
        if (this.tmpShadowFwd.lengthSq() > 1e-6) {
          this.tmpShadowFwd.normalize();
          this.tmpShadowFocus.addScaledVector(this.tmpShadowFwd, 22);
        }
      }
      this.tmpShadowFocus.y = 2.0;
      // Texel-snap to 0.25m to prevent shadow edge shimmer while tracking camera
      this.tmpShadowFocus.x = Math.round(this.tmpShadowFocus.x * 4) / 4;
      this.tmpShadowFocus.z = Math.round(this.tmpShadowFocus.z * 4) / 4;
      this.directionalLight.target.position.copy(this.tmpShadowFocus);
      this.directionalLight.target.updateMatrixWorld();
      this.directionalLight.position
        .copy(this.tmpShadowFocus)
        .addScaledVector(this.currentSunDir, 135);
    }
  }

  public setAtmosphereState(state: { timeOfDay?: number; weather?: WeatherMode }): void {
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

    // Smoothly map timeOfDay to sun direction, sky palette, fog & window glow
    let topHex = '#083b96';
    let bottomHex = '#1e6fd6';
    let horizonHex = '#f4cfa0';
    let sunTint = new THREE.Color('#ffcf82');
    let sunIntensity = this.currentConfig?.lighting?.directional?.intensity ?? 3.95;
    let ambientIntensity = this.currentConfig?.lighting?.ambient?.intensity ?? 0.06;
    let hemiIntensity = 0.26;
    let fogTint = this.baseFogColor.clone();
    let fogDensity = this.baseFogDensity;
    let cloudTint = new THREE.Color('#ffefd2');
    let cloudShadow = new THREE.Color('#2e549e');
    let cloudCoverage = this.currentConfig?.sky?.cloudCoverage ?? 0.36;
    let windowGlow = 1.65;
    let cottageWindowGlow = 0.92;
    let godRayStrength: number | null = null;

    if (nextHour >= 4.5 && nextHour < 8.5) {
      // Dawn
      this.currentSunDir.set(68, 22, 30).normalize();
      topHex = '#2a569e';
      bottomHex = '#82a7d9';
      horizonHex = '#f7cba4';
      sunTint.set('#ffbe8a');
      sunIntensity *= 0.84;
      fogTint.set('#f4d8c0');
      cloudTint.set('#ffead6');
      cloudShadow.set('#6d7ba8');
      windowGlow = 1.8;
      cottageWindowGlow = 0.85;
      godRayStrength = 0.24;
    } else if (nextHour >= 8.5 && nextHour < 15.5) {
      // Bright sunlit Ghibli summer day
      this.currentSunDir.set(42, 62, 30).normalize();
      topHex = '#1250b8';
      bottomHex = '#489ce8';
      horizonHex = '#c8e8fc';
      sunTint.set('#fff5de');
      windowGlow = 1.25;
      cottageWindowGlow = 0.10;
    } else if (nextHour >= 15.5 && nextHour < 17.5) {
      // Golden late-afternoon Ghibli sunlight (default hero mood)
      this.currentSunDir.copy(this.baseSunDir);
      topHex = this.currentConfig?.sky?.topColor ?? '#083b96';
      bottomHex = this.currentConfig?.sky?.bottomColor ?? '#1e6fd6';
      horizonHex = this.currentConfig?.sky?.horizonColor ?? '#f4cfa0';
      sunTint.copy(this.baseSunColor);
      windowGlow = 1.75;
      cottageWindowGlow = 0.92;
      godRayStrength = 0.22;
    } else if (nextHour >= 17.5 && nextHour < 19.5) {
      // Golden Sunset
      this.currentSunDir.set(-64, 18, 24).normalize();
      topHex = '#1f3b78';
      bottomHex = '#a86b82';
      horizonHex = '#ffab6e';
      sunTint.set('#ff884d');
      sunIntensity *= 0.82;
      ambientIntensity *= 0.92;
      fogTint.set('#eba075');
      cloudTint.set('#ffd0a6');
      cloudShadow.set('#6b5a82');
      windowGlow = 2.3;
      cottageWindowGlow = 1.35;
      godRayStrength = 0.28;
    } else {
      // Starlit Coastal Night
      this.currentSunDir.set(-28, 52, -32).normalize();
      topHex = '#071026';
      bottomHex = '#13254a';
      horizonHex = '#28406b';
      sunTint.set('#82a8ff');
      sunIntensity *= 0.42;
      ambientIntensity *= 0.70;
      hemiIntensity = 0.48;
      fogTint.set('#14203b');
      cloudTint.set('#96afd9');
      cloudShadow.set('#283654');
      windowGlow = 2.8;
      cottageWindowGlow = 1.85;
      godRayStrength = 0.04;
    }

    if (nextWeather === 'mist') {
      fogDensity *= 1.9;
      fogTint.lerp(_gvMistFogTint, 0.45);
      cloudCoverage = Math.min(0.88, cloudCoverage + 0.14);
    } else if (nextWeather === 'rain') {
      fogDensity *= 1.65;
      sunIntensity *= 0.72;
      fogTint.lerp(_gvRainFogTint, 0.55);
      cloudCoverage = Math.min(0.92, cloudCoverage + 0.22);
      cloudTint.lerp(_gvRainCloudTint, 0.45);
      cloudShadow.lerp(_gvRainCloudShadow, 0.45);
      godRayStrength = 0.04;
    } else if (nextWeather === 'fireflies') {
      fogDensity *= 1.15;
    }

    this.weatherParticles?.setMode(nextWeather);
    const isTwilightOrNight = nextHour < 5.8 || nextHour >= 18.2;
    if (this.lighthouseBeaconRig) {
      this.lighthouseBeaconRig.visible = isTwilightOrNight;
    }
    if (this.lighthouseBeamMat) {
      const isNight = nextHour < 4.5 || nextHour >= 19.5;
      const baseOp = isNight ? 0.24 : isTwilightOrNight ? 0.12 : 0.0;
      this.lighthouseBeamMat.uniforms.uOpacity.value = nextWeather === 'rain' ? baseOp * 0.72 : baseOp;
    }
    if (this.frontBounceLight) {
      this.frontBounceLight.intensity = nextHour < 4.5 || nextHour >= 19.5 ? 0.06 : 0.09;
    }

    if (this.directionalLight) {
      this.directionalLight.position
        .copy(this.directionalLight.target.position)
        .addScaledVector(this.currentSunDir, 135);
      this.directionalLight.color.copy(sunTint);
      this.directionalLight.intensity = sunIntensity;
    }
    if (this.ambientLight) {
      this.ambientLight.color.copy(this.baseAmbientColor).lerp(fogTint, 0.28);
      this.ambientLight.intensity = ambientIntensity;
    }
    if (this.hemiLight) {
      this.hemiLight.color.copy(this.baseHemiSkyColor).lerp(fogTint, 0.35);
      this.hemiLight.groundColor.copy(this.baseHemiGroundColor).lerp(fogTint, 0.25);
      this.hemiLight.intensity = hemiIntensity;
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogTint);
      this.scene.fog.density = fogDensity;
    }
    if (this.trainWindowGlowMat) {
      this.trainWindowGlowMat.emissiveIntensity = windowGlow;
    }
    if (this.cottageWindowGlowMat) {
      this.cottageWindowGlowMat.emissiveIntensity = cottageWindowGlow;
    }

    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uTopColor.value.set(topHex);
      this.skyMaterial.uniforms.uBottomColor.value.set(bottomHex);
      this.skyMaterial.uniforms.uHorizonColor.value.set(horizonHex);
      this.skyMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
    }
    if (this.volumetricCloudDome) {
      (this.volumetricCloudDome.uniforms.uTint.value as THREE.Color).copy(cloudTint);
      (this.volumetricCloudDome.uniforms.uShadowColor.value as THREE.Color).copy(cloudShadow);
      this.volumetricCloudDome.update(this.sceneElapsedTime, this.currentSunDir, fogTint, cloudCoverage);
    }
    if (this.oceanMaterial) {
      this.oceanMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
      this.oceanMaterial.uniforms.uCloudCoverage.value = cloudCoverage;
    }
    if (this.terrainMaterial) {
      this.terrainMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
      this.terrainMaterial.uniforms.uCloudCoverage.value = cloudCoverage;
    }
    if (this.grassMaterial) {
      this.grassMaterial.uniforms.uSunDir.value.copy(this.currentSunDir);
      this.grassMaterial.uniforms.uCloudCoverage.value = cloudCoverage;
    }
    if (this.cloverMaterial) {
      this.cloverMaterial.uniforms.uSunDir.value.copy(this.currentSunDir);
      this.cloverMaterial.uniforms.uCloudCoverage.value = cloudCoverage;
    }
    if (this.flowerMaterial) this.flowerMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
    if (this.clothMaterial) this.clothMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
    for (const hMat of this.hillMaterials) {
      hMat.uniforms.uSunDirection.value.copy(this.currentSunDir);
    }

    this.pipeline?.setAtmosphereOverrides({ godRayStrength });
  }

  public setAudioEnergy(bass: number, mid: number, treble: number): void {
    if (!this.isInitialized) return;
    const safeBass = Number.isFinite(bass) ? Math.max(0, Math.min(1.5, bass)) : 0;
    const safeMid = Number.isFinite(mid) ? Math.max(0, Math.min(1.5, mid)) : 0;
    const safeTreble = Number.isFinite(treble) ? Math.max(0, Math.min(1.5, treble)) : 0;

    this.audioBass += (safeBass - this.audioBass) * 0.22;
    this.audioMid += (safeMid - this.audioMid) * 0.22;
    this.audioTreble += (safeTreble - this.audioTreble) * 0.22;

    if (this.oceanMaterial?.uniforms.uAudioTreble) {
      this.oceanMaterial.uniforms.uAudioTreble.value = this.audioTreble;
    }
    if (this.grassMaterial?.uniforms.uSwayStrength) {
      const baseSway = this.currentConfig?.wind?.swayIntensity ?? 0.18;
      this.grassMaterial.uniforms.uSwayStrength.value = baseSway * (1.0 + this.audioBass * 0.08);
    }
    if (this.trainWindowGlowMat) {
      const baseGlow =
        this.atmosphereState.timeOfDay >= 15.5 || this.atmosphereState.timeOfDay < 8.5 ? 2.2 : 1.45;
      this.trainWindowGlowMat.emissiveIntensity = baseGlow + this.audioMid * 0.35;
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
    if (!isInitialHydration) {
      this.hasUserMutation = true;
    }

    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (newConfig.fog.color && typeof newConfig.fog.color === 'string') {
        this.scene.fog.color.set(newConfig.fog.color);
        this.baseFogColor.copy(this.scene.fog.color);
        if (this.currentConfig?.fog) this.currentConfig.fog.color = newConfig.fog.color;
        if (this.volumetricCloudDome) {
          (this.volumetricCloudDome.uniforms.uFogColor.value as THREE.Color).copy(this.scene.fog.color);
        }
      }
      if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density) && newConfig.fog.density >= 0) {
        const appliedDensity = isInitialHydration ? Math.min(newConfig.fog.density, 0.00065) : newConfig.fog.density;
        this.scene.fog.density = appliedDensity;
        this.baseFogDensity = appliedDensity;
        if (this.currentConfig?.fog) this.currentConfig.fog.density = appliedDensity;
      }
    }

    if (newConfig.sky) {
      if (this.skyMaterial) {
        if (newConfig.sky.topColor) {
          this.skyMaterial.uniforms.uTopColor.value.set(newConfig.sky.topColor);
          if (this.currentConfig?.sky) this.currentConfig.sky.topColor = newConfig.sky.topColor;
        }
        if (newConfig.sky.bottomColor) {
          this.skyMaterial.uniforms.uBottomColor.value.set(newConfig.sky.bottomColor);
          if (this.currentConfig?.sky) this.currentConfig.sky.bottomColor = newConfig.sky.bottomColor;
        }
        if (newConfig.sky.horizonColor) {
          this.skyMaterial.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
          if (this.currentConfig?.sky) this.currentConfig.sky.horizonColor = newConfig.sky.horizonColor;
        }
      }
      if (typeof newConfig.sky.cloudSpeed === 'number' && Number.isFinite(newConfig.sky.cloudSpeed)) {
        if (this.currentConfig?.sky) this.currentConfig.sky.cloudSpeed = newConfig.sky.cloudSpeed;
        if (this.volumetricCloudDome) {
          this.volumetricCloudDome.uniforms.uSpeed.value = newConfig.sky.cloudSpeed;
        }
      }
      if (typeof newConfig.sky.cloudCoverage === 'number' && Number.isFinite(newConfig.sky.cloudCoverage)) {
        const cov = Math.max(0, Math.min(1, newConfig.sky.cloudCoverage));
        if (this.currentConfig?.sky) this.currentConfig.sky.cloudCoverage = cov;
        if (this.volumetricCloudDome) this.volumetricCloudDome.uniforms.uCoverage.value = cov;
        if (this.grassMaterial) this.grassMaterial.uniforms.uCloudCoverage.value = cov;
        if (this.cloverMaterial) this.cloverMaterial.uniforms.uCloudCoverage.value = cov;
        if (this.terrainMaterial) this.terrainMaterial.uniforms.uCloudCoverage.value = cov;
        if (this.oceanMaterial) this.oceanMaterial.uniforms.uCloudCoverage.value = cov;
      }
    }

    if (newConfig.wind) {
      const ws = newConfig.wind.speed;
      const sway = newConfig.wind.swayIntensity;
      const gust = newConfig.wind.gustiness;
      const dir = newConfig.wind.direction;

      if (typeof ws === 'number' && Number.isFinite(ws)) {
        if (this.currentConfig?.wind) this.currentConfig.wind.speed = ws;
        const gustSpeed = Math.max(0.4, ws * 0.7);
        if (this.grassMaterial) this.grassMaterial.uniforms.uGustSpeed.value = gustSpeed;
        if (this.cloverMaterial) this.cloverMaterial.uniforms.uGustSpeed.value = gustSpeed;
        if (this.flowerMaterial) this.flowerMaterial.uniforms.uWindSpeed.value = ws;
        if (this.terrainMaterial) this.terrainMaterial.uniforms.uWindSpeed.value = ws;
        if (this.clothMaterial) this.clothMaterial.uniforms.uWindSpeed.value = ws;
        for (const u of this.foliageWindUniforms) {
          u.uWindSpeed.value = ws;
        }
      }
      if (typeof sway === 'number' && Number.isFinite(sway)) {
        if (this.currentConfig?.wind) this.currentConfig.wind.swayIntensity = sway;
        if (this.grassMaterial) this.grassMaterial.uniforms.uSwayStrength.value = sway;
        if (this.cloverMaterial) this.cloverMaterial.uniforms.uSwayStrength.value = sway * 0.45;
        if (this.flowerMaterial) this.flowerMaterial.uniforms.uWindStrength.value = sway;
      }
      if (typeof gust === 'number' && Number.isFinite(gust)) {
        if (this.currentConfig?.wind) this.currentConfig.wind.gustiness = gust;
        if (this.flowerMaterial) this.flowerMaterial.uniforms.uGustiness.value = gust;
        if (this.terrainMaterial) this.terrainMaterial.uniforms.uGustiness.value = gust;
      }
      if (dir && Array.isArray(dir)) {
        if (this.currentConfig?.wind) this.currentConfig.wind.direction = dir as [number, number, number];
        const dx = dir[0];
        const dz = dir[2] ?? dir[1];
        this.grassMaterial?.uniforms.uWindDir.value.set(dx, dz).normalize();
        this.cloverMaterial?.uniforms.uWindDir.value.set(dx, dz).normalize();
        this.flowerMaterial?.uniforms.uWindDirection.value.set(dx, dz).normalize();
        this.terrainMaterial?.uniforms.uWindDirection.value.set(dx, dz).normalize();
        this.smokeMaterial?.uniforms.uWindDirection.value.set(dx, dz).normalize();
        this.hotSpringSteamMaterial?.uniforms.uWindDirection.value.set(dx, dz).normalize();
      }
    }

    if (newConfig.lighting) {
      if (newConfig.lighting.ambient && this.ambientLight) {
        if (newConfig.lighting.ambient.color) {
          this.ambientLight.color.set(newConfig.lighting.ambient.color);
          this.baseAmbientColor.copy(this.ambientLight.color);
        }
        if (typeof newConfig.lighting.ambient.intensity === 'number' && Number.isFinite(newConfig.lighting.ambient.intensity)) {
          this.ambientLight.intensity = newConfig.lighting.ambient.intensity;
        }
      }
      if (newConfig.lighting.directional && this.directionalLight) {
        if (newConfig.lighting.directional.color) {
          this.directionalLight.color.set(newConfig.lighting.directional.color);
          this.baseSunColor.copy(this.directionalLight.color);
        }
        if (typeof newConfig.lighting.directional.intensity === 'number' && Number.isFinite(newConfig.lighting.directional.intensity)) {
          this.directionalLight.intensity = newConfig.lighting.directional.intensity;
        }
        if (Array.isArray(newConfig.lighting.directional.position) && newConfig.lighting.directional.position.length >= 3) {
          const [lx, ly, lz] = newConfig.lighting.directional.position;
          const sunDir = _gvScratchSunDir.set(lx, ly, lz).normalize();
          this.directionalLight.position
            .copy(this.directionalLight.target.position)
            .addScaledVector(sunDir, 135);
          this.baseSunDir.copy(sunDir);
          this.currentSunDir.copy(sunDir);
          this.skyMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.volumetricCloudDome?.update(this.sceneElapsedTime, sunDir);
          this.oceanMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.terrainMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.grassMaterial?.uniforms.uSunDir.value.copy(sunDir);
          this.cloverMaterial?.uniforms.uSunDir.value.copy(sunDir);
          this.flowerMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.clothMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          for (const hMat of this.hillMaterials) {
            hMat.uniforms.uSunDirection.value.copy(sunDir);
          }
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
    return getGhibliValleyHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? 3.2;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 17.8;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 1.7;

    const lookAtX = this.currentConfig?.camera?.lookAt?.[0] ?? 0.2;
    const lookAtY = this.currentConfig?.camera?.lookAt?.[1] ?? 4.4;
    const lookAtZ = this.currentConfig?.camera?.lookAt?.[2] ?? -22.0;

    return {
      position: new THREE.Vector3(x, groundY + heightOffset, z),
      lookAt: new THREE.Vector3(lookAtX, lookAtY, lookAtZ)
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = Math.max(this.currentConfig?.camera?.wanderRadius ?? 128.0, 128.0);
    return {
      radius,
      center: new THREE.Vector3(0, 0, 16),
      minX: -Math.max(130, radius),
      maxX: Math.max(130, radius),
      minZ: -32,
      maxZ: 120
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    return [
      {
        name: 'Windmill Terrace',
        position: new THREE.Vector3(5.0, this.getGroundHeight(5.0, -8.0) + 2.2, -8.0),
        dwellTime: 9.0
      },
      {
        name: 'Coastal Sea Train',
        position: new THREE.Vector3(-2.0, this.getGroundHeight(-2.0, -25.0) + 2.3, -25.0),
        dwellTime: 10.0
      },
      {
        name: 'Spirit Camphor Hill',
        position: new THREE.Vector3(-10.5, this.getGroundHeight(-10.5, -9.5) + 2.3, -9.5),
        dwellTime: 9.0
      },
      {
        name: 'Headland Lighthouse Overlook',
        position: new THREE.Vector3(-52.0, this.getGroundHeight(-52.0, -22.0) + 2.4, -22.0),
        dwellTime: 9.0
      },
      {
        name: 'Stone Arch Footbridge',
        position: new THREE.Vector3(11.5, this.getGroundHeight(11.5, 5.5) + 2.2, 5.5),
        dwellTime: 8.0
      },
      {
        name: 'Turquoise Bay Overlook',
        position: new THREE.Vector3(2.0, this.getGroundHeight(2.0, 12.0) + 2.5, 12.0),
        dwellTime: 8.0
      },
      {
        name: 'East Bay Bell-Tower',
        position: new THREE.Vector3(70.0, this.getGroundHeight(70.0, -16.0) + 2.6, -16.0),
        dwellTime: 9.0
      },
      {
        name: 'West Cliff Bell-Tower',
        position: new THREE.Vector3(-84.0, this.getGroundHeight(-84.0, -14.0) + 2.6, -14.0),
        dwellTime: 9.0
      },
      {
        name: 'Upper Hillside Road',
        position: new THREE.Vector3(6.0, this.getGroundHeight(6.0, 72.0) + 2.5, 72.0),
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

    this.volumetricCloudDome?.dispose();
    this.volumetricCloudDome = null;
    this.seagullBoids?.dispose();
    this.seagullBoids = null;
    this.butterflyBoids?.dispose();
    this.butterflyBoids = null;
    this.weatherParticles?.dispose();
    this.weatherParticles = null;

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
      this.boundRenderer.shadowMap.autoUpdate = this.prevShadowAutoUpdate;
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
    this.physicalSky = null;

    this.skyMaterial = null;
    this.oceanMaterial = null;
    this.brookMaterial = null;
    this.terrainMaterial = null;
    this.grassMaterial = null;
    this.cloverMaterial = null;
    this.flowerMaterial = null;
    this.clothMaterial = null;
    this.pierFoamMaterial = null;
    this.smokeMaterial = null;
    this.hotSpringSteamMaterial = null;
    this.trainWindowGlowMat = null;
    this.cottageWindowGlowMat = null;
    this.trainSmokeMesh = null;
    this.trainSmokeMaterial = null;
    this.trainSmokeLifeAttr = null;
    this.trainSmokePuffs = [];
    this.hillMaterials = [];
    this.foliageWindUniforms = [];

    this.windmillSails = null;
    this.lighthouseBeaconRig = null;
    this.lighthouseBeamMat = null;
    this.seaTrainCurve = null;
    this.seaTrainCars = [];
    this.sailboats = [];
    this.coastalKites = [];
    this.paperPlanes = [];
    this.exclusionCircles = [];
    this.cottageExclusions = [];
    this.exclusionGrid.clear();
    this.exclusionGridIndexedCount = 0;
    this.contactAoSpots = [];

    this.ambientLight = null;
    this.directionalLight = null;
    this.frontBounceLight = null;
    this.hemiLight = null;
    this.lastDeltaTime = 0.016;
    this.lastElapsedTime = 0.0;
    this.sceneElapsedTime = 0.0;

    this.isInitialized = false;
  }
}
