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
import { createWildflowerMaterial } from '../../shaders/grassSwayShader';
import { createVolumetricCloudDome, VolumetricCloudDomeHandle } from '../../shaders/volumetricCloudShader';
import {
  createGustWindGrassMaterial,
  createLivingBoidsSystem,
  LivingBoidsHandle,
  createWeatherParticlesSystem,
  WeatherParticlesHandle,
  WeatherMode
} from '../../shaders/livingNatureSystem';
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
} from '../../textures/pbrTextures';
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
} from '../../shaders/ghibliValleyShader';
import {
  createWovenCanvasTextures as createWovenCanvasTexturesImpl,
  buildDistantHorizons as buildDistantHorizonsImpl,
  buildTerrain as buildTerrainImpl,
  buildCobblestoneWalkway as buildCobblestoneWalkwayImpl,
  buildCoastalShorelineBoulders as buildCoastalShorelineBouldersImpl,
  buildSeawallAndViaduct as buildSeawallAndViaductImpl
} from './builders/terrainCoastAndViaduct';
import {
  buildCoastalPierAndUpperMilestone as buildCoastalPierAndUpperMilestoneImpl,
  buildHeadlandLighthouseAndOverlook as buildHeadlandLighthouseAndOverlookImpl,
  buildHillsideRillAndStoneBridge as buildHillsideRillAndStoneBridgeImpl
} from './builders/pierLighthouseAndBridge';
import {
  buildTelegraphPolesAndWires as buildTelegraphPolesAndWiresImpl,
  buildCoastalSeaTrain as buildCoastalSeaTrainImpl,
  updateSeaTrain as updateSeaTrainImpl,
  buildCoastalSailboats as buildCoastalSailboatsImpl
} from './builders/seaTrainAndSailboats';
import {
  buildVillageAndBakery as buildVillageAndBakeryImpl
} from './builders/villageAndBakery';
import {
  buildClothesline as buildClotheslineImpl,
  createFoliageCardMaterial as createFoliageCardMaterialImpl,
  buildSpiritCamphorTree as buildSpiritCamphorTreeImpl,
  buildBotanicalConifers as buildBotanicalConifersImpl,
  buildFloweringShrubs as buildFloweringShrubsImpl,
  createWisteriaBlossomAtlasTexture as createWisteriaBlossomAtlasTextureImpl
} from './builders/camphorTreeAndConifers';
import {
  createBlossomCardMaterial as createBlossomCardMaterialImpl,
  buildSpawnOverlookAndPergola as buildSpawnOverlookAndPergolaImpl,
  buildHillsideTrees as buildHillsideTreesImpl,
  buildContactAoSkirts as buildContactAoSkirtsImpl
} from './builders/pergolaAndHillsideTrees';
import {
  buildGrassAndWildflowers as buildGrassAndWildflowersImpl,
  createWildflowerGeometry as createWildflowerGeometryImpl,
  createTulipGeometry as createTulipGeometryImpl,
  createLavenderSpikeGeometry as createLavenderSpikeGeometryImpl,
  buildKitesAndPaperPlanes as buildKitesAndPaperPlanesImpl,
  updateKitesAndPaperPlanes as updateKitesAndPaperPlanesImpl
} from './builders/meadowFlowersAndKites';
import {
  setAtmosphereState as setAtmosphereStateImpl
} from './builders/atmosphereControl';
import { buildSkyWondersAndCumulus } from './builders/skyWondersAndCumulus';
import { buildSubmergedSeaStation } from './builders/submergedSeaStation';
import { buildVillageLifeAndForestShrine } from './builders/villageLifeAndForestShrine';
import { buildLayeredFlowerGroves } from './builders/layeredFlowerGroves';


export { getGhibliValleyHeight, getGhibliValleyNormal, getCoastlineZ, getGhibliRoadCenterX, getGhibliRillCenterX };

export interface PbrSceneAssets {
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

export interface CottageSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  archStyle?:
    | 'whisper-hilltop'
    | 'howl-meadow-stone'
    | 'totoro-hybrid'
    | 'koriko-timbered'
    | 'ponyo-coastal';
  roofStyle: 'terracotta' | 'teal' | 'slate' | 'emerald';
  roofType: 'gable' | 'hip' | 'gambrel';
  wallTint?: string;
  chimney: boolean;
  dormer?: boolean;
  balcony?: boolean;
  flowerBox?: boolean;
  stories?: 1 | 2;
}

export interface ContactAoSpot {
  x: number;
  z: number;
  rx: number;
  rz: number;
  rotY: number;
  strength: number;
}

export { mulberry32 };

export function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function cragNoise2d(x: number, z: number, seed: number): number {
  const s1 = Math.sin(x * 1.37 + z * 0.91 + seed) * Math.cos(z * 1.19 - x * 0.73 + seed * 1.7);
  const s2 = Math.sin(x * 2.83 - z * 2.11 + seed * 2.3) * 0.5;
  const s3 = Math.cos(x * 5.41 + z * 4.77 - seed * 0.9) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

/**
 * Generates a fractured, angular granite boulder/sea-stack geometry with planar cleavage facets
 * and multi-frequency FBM crag displacement (never smooth spheres).
 */
export function createSculptedGraniteBoulderGeometry(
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
export function createWoodyTwigSprayGeometry(seed = 1.0): THREE.BufferGeometry {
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

export function applyVerticalAoColor(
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

/**
 * Generates a gnarled, tapered organic branch/trunk geometry along a 3D CatmullRom spline
 * with optional root-buttress fluting, bark furrow relief, and baked moss + root contact AO vertex colors.
 */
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

export function createGableRoofGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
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

export function createHipRoofGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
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
export const _gvMistFogTint = new THREE.Color('#cfe0ed');
export const _gvRainFogTint = new THREE.Color('#70849c');
export const _gvRainCloudTint = new THREE.Color('#b0bfd1');
export const _gvRainCloudShadow = new THREE.Color('#3f5169');
export const _gvScratchSunDir = new THREE.Vector3();

export class GhibliValleyScene implements ISpace {
  readonly id = 'space-ghibli-valley';
  readonly name = 'Thế giới Ghibli';
  readonly slug = 'ghibli-valley';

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
  /** @internal */ sceneElapsedTime = 0.0;

  // Materials & animated handles
  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ volumetricCloudDome: VolumetricCloudDomeHandle | null = null;
  /** @internal */ oceanMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ brookMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ terrainMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ grassMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ cloverMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ flowerMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ clothMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ pierFoamMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ smokeMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ hotSpringSteamMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ hillMaterials: THREE.ShaderMaterial[] = [];
  /** @internal */ foliageWindUniforms: Array<{ uTime: { value: number }; uWindSpeed: { value: number } }> = [];
  /** @internal */ wonderUpdaters: Array<(dt: number, elapsed: number) => void> = [];

  /** @internal */ pbrSets: PbrTextureSet[] = [];
  /** @internal */ extraTextures: THREE.Texture[] = [];
  /** @internal */ extraMaterials: THREE.Material[] = [];

  /** @internal */ windmillSails: THREE.Group | null = null;
  /** @internal */ windmillAngularVel = 0.85;
  /** @internal */ lighthouseBeaconRig: THREE.Group | null = null;
  /** @internal */ lighthouseBeamMat: THREE.ShaderMaterial | null = null;
  /** @internal */ seaTrainCurve: THREE.CatmullRomCurve3 | null = null;
  /** @internal */ seaTrainCars: THREE.Group[] = [];
  /** @internal */ trainWindowGlowMat: THREE.MeshStandardMaterial | null = null;
  /** @internal */ cottageWindowGlowMat: THREE.MeshStandardMaterial | null = null;
  /** @internal */ trainSmokeMesh: THREE.InstancedMesh | null = null;
  /** @internal */ trainSmokeMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ trainSmokeLifeAttr: THREE.InstancedBufferAttribute | null = null;
  /** @internal */ trainSmokePuffs: Array<{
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
  /** @internal */ trainSmokeSpawnAccum = 0;
  /** @internal */ trainSmokeHead = 0;
  /** @internal */ readonly trainChimneyLocalPos = new THREE.Vector3(0, 3.85, 1.55);

  /** @internal */ seagullBoids: LivingBoidsHandle | null = null;
  /** @internal */ butterflyBoids: LivingBoidsHandle | null = null;
  /** @internal */ weatherParticles: WeatherParticlesHandle | null = null;
  /** @internal */ readonly seagullFocusCenter = new THREE.Vector3(0, 22, -38);
  /** @internal */ readonly butterflyFocusCenter = new THREE.Vector3(0, 3.8, 12);
  /** @internal */ readonly weatherFocusCenter = new THREE.Vector3(0, 4.5, 8);

  /** @internal */ coastalKites: Array<{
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
  /** @internal */ paperPlanes: Array<{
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

  /** @internal */ sailboats: Array<{
    group: THREE.Group;
    wakeRing: THREE.Mesh | null;
    baseX: number;
    baseZ: number;
    baseRotY: number;
    phase: number;
    speed: number;
    radius: number;
  }> = [];

  /** @internal */ atmosphereState: { timeOfDay: number; weather: WeatherMode } = {
    timeOfDay: 16.5,
    weather: 'clear'
  };
  /** @internal */ audioBass = 0;
  /** @internal */ audioMid = 0;
  /** @internal */ audioTreble = 0;
  /** @internal */ readonly baseSunDir = new THREE.Vector3(56, 28, -20).normalize();
  /** @internal */ readonly currentSunDir = new THREE.Vector3(56, 28, -20).normalize();
  /** @internal */ readonly baseSunColor = new THREE.Color('#ffebc0');
  /** @internal */ readonly baseAmbientColor = new THREE.Color('#9ec4ec');
  /** @internal */ readonly baseHemiSkyColor = new THREE.Color('#78c8f5');
  /** @internal */ readonly baseHemiGroundColor = new THREE.Color('#4b8f42');
  /** @internal */ readonly baseFogColor = new THREE.Color('#c8eaf8');
  /** @internal */ baseFogDensity = 0.00040;

  // Reusable scratch math for per-frame updates (zero GC allocations)
  /** @internal */ readonly tmpTrainPos = new THREE.Vector3();
  /** @internal */ readonly tmpTrainTan = new THREE.Vector3();
  /** @internal */ readonly tmpChimneyWorld = new THREE.Vector3();
  /** @internal */ readonly tmpMat = new THREE.Matrix4();
  /** @internal */ readonly tmpPos = new THREE.Vector3();
  /** @internal */ readonly tmpQuat = new THREE.Quaternion();
  /** @internal */ readonly tmpScale = new THREE.Vector3();
  /** @internal */ readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  /** @internal */ readonly tmpShadowFocus = new THREE.Vector3();
  /** @internal */ readonly tmpShadowFwd = new THREE.Vector3();

  /** @internal */ ambientLight: THREE.AmbientLight | null = null;
  /** @internal */ directionalLight: THREE.DirectionalLight | null = null;
  /** @internal */ frontBounceLight: THREE.DirectionalLight | null = null;
  /** @internal */ hemiLight: THREE.HemisphereLight | null = null;

  /** @internal */ boundRenderer: THREE.WebGLRenderer | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ readonly worldRuntime = new WorldRuntime({
    consolidateSolids: true,
    enableShadowTracking: false
  });
  /** @internal */ prevShadowEnabled = false;
  /** @internal */ prevShadowAutoUpdate = true;
  /** @internal */ prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;

  // Footprints excluded from grass/wildflower placement & Contact AO spots
  /** @internal */ exclusionCircles: ExclusionCircle[] = [];
  /** @internal */ cottageExclusions: Array<{
    x: number;
    z: number;
    hw: number;
    hd: number;
    cosR: number;
    sinR: number;
    porchDepth: number;
  }> = [];
  /** @internal */ readonly exclusionGrid = new SpatialHashGrid2D<ExclusionCircle>(32);
  /** @internal */ exclusionGridIndexedCount = 0;
  /** @internal */ contactAoSpots: ContactAoSpot[] = [];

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
    this.wonderUpdaters = [];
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
        color: isLegacyFog ? '#c8eaf8' : (config?.fog?.color ?? '#c8eaf8'),
        density: isLegacyFog ? 0.00040 : (config?.fog?.density ?? 0.00040)
      },
      sky: {
        type: config?.sky?.type ?? 'ghibli_coastal',
        topColor: isLegacySkyTop ? '#197ec4' : (config?.sky?.topColor ?? '#197ec4'),
        bottomColor: isLegacySkyTop ? '#4ebae6' : (config?.sky?.bottomColor ?? '#4ebae6'),
        horizonColor: isLegacySkyTop ? '#d2f1fc' : (config?.sky?.horizonColor ?? '#d2f1fc'),
        swirlSpeed: config?.sky?.swirlSpeed ?? 0.0,
        starDensity: config?.sky?.starDensity ?? 0,
        cloudCoverage: isLegacySkyTop ? 0.44 : Math.min(Math.max(config?.sky?.cloudCoverage ?? 0.44, 0.34), 0.50),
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
        sourceUrl: config?.audio?.sourceUrl ?? '/music/ghibli-valley/golden_hour_meadow.m4a',
        playlist: config?.audio?.playlist?.length
          ? config.audio.playlist
          : [
            '/music/ghibli-valley/bakery_lane_breeze.m4a',
            '/music/ghibli-valley/camphor_tree_afternoon.m4a',
            '/music/ghibli-valley/flour_and_sunbeams.m4a',
            '/music/ghibli-valley/garden_gate_waltz.m4a',
            '/music/ghibli-valley/golden_hour_meadow.m4a',
            '/music/ghibli-valley/green_valleys_passing.m4a',
            '/music/ghibli-valley/hilltop_windmill_turn.m4a',
            '/music/ghibli-valley/morning_on_the_quiet_hill.m4a',
            '/music/ghibli-valley/painted_valley_finale.m4a',
            '/music/ghibli-valley/rain_on_the_hillside_pane.m4a',
            '/music/ghibli-valley/red_roof_cottage_noon.m4a',
            '/music/ghibli-valley/salt_air_on_the_hillside.m4a',
            '/music/ghibli-valley/summer_cloud_train.m4a',
            '/music/ghibli-valley/summer_hilltop_path.m4a',
            '/music/ghibli-valley/summer_in_the_hollow.m4a',
            '/music/ghibli-valley/sunbeam_stream_bridge.m4a',
            '/music/ghibli-valley/sunday_in_the_orchard.m4a',
            '/music/ghibli-valley/sunlight_on_the_sill.m4a',
            '/music/ghibli-valley/sunlight_on_the_valley_floor.m4a',
            '/music/ghibli-valley/sunlight_through_the_leaves.m4a',
            '/music/ghibli-valley/sunlit_valley_breeze.m4a',
            '/music/ghibli-valley/terracotta_roofs_at_noon.m4a',
            '/music/ghibli-valley/the_golden_hour_waltz.m4a',
            '/music/ghibli-valley/the_hillside_path.m4a',
            '/music/ghibli-valley/valley_dusk_bicycle.m4a',
            '/music/ghibli-valley/where_the_clouds_rest.m4a',
            '/music/ghibli-valley/where_the_grass_bends.m4a',
            '/music/ghibli-valley/where_the_light_rests.m4a',
            '/music/ghibli-valley/where_the_light_settles.m4a',
            '/music/ghibli-valley/where_the_valley_bends.m4a',
            '/music/ghibli-valley/wildflowers_by_the_rails.m4a',
            '/music/ghibli-valley/wildflowers_on_the_bridge.m4a',
            '/music/ghibli-valley/wind_over_the_valley.m4a',
            '/music/ghibli-valley/windmill_dawn_meadow.m4a',
            '/music/ghibli-valley/windmill_meadow_afternoon.m4a',
            '/music/ghibli-hill.mp3',
          ],
        shuffle: config?.audio?.shuffle ?? true,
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

    this.hemiLight = new THREE.HemisphereLight('#78c8f5', '#4b8f42', 0.54);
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

    // Subtle cool azure sky-bounce fill light preserving luminous Ghibli sunlit/shadow contrast
    this.frontBounceLight = new THREE.DirectionalLight('#8ac4f4', 0.24);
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

    // 10b. Iconic Studio Ghibli Wonder Clusters (Laputa, Seaplane, Cumulus Towers, Sixth Station, Conservatory, Waterwheel, Spirit Shrine, 3-Layer Flower Groves)
    this.wonderUpdaters = [
      buildSkyWondersAndCumulus.call(this, sunDir, pbr),
      buildSubmergedSeaStation.call(this, pbr),
      buildVillageLifeAndForestShrine.call(this, pbr),
      buildLayeredFlowerGroves.call(this, sunDir),
    ];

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

  /** @internal */ initTex(renderer: THREE.WebGLRenderer | undefined, tex: THREE.Texture): void {
    if (renderer && typeof renderer.initTexture === 'function') {
      try {
        renderer.initTexture(tex);
      } catch {
        // Ignore in headless mock test renderers
      }
    }
  }

  /** @internal */ createPbrAssets(renderer?: THREE.WebGLRenderer): PbrSceneAssets {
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

  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;
  /** @internal */ physicalSky: Sky | null = null;

  /** @internal */ buildPhysicalSkyAndIBL(renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3): void {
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
        this.scene.environmentIntensity = 0.36;

        envSky.geometry.dispose();
        envSky.material.dispose();
        pmrem.dispose();
      } catch {
        // Fallback cleanly in headless/mock renderers
      }
    }
  }

  /** @internal */ buildVolumetricClouds(sunDir: THREE.Vector3): void {
    const coverage = Math.min(Math.max(this.currentConfig?.sky?.cloudCoverage ?? 0.36, 0.30), 0.44);
    const speed = this.currentConfig?.sky?.cloudSpeed ?? 0.65;
    this.volumetricCloudDome = createVolumetricCloudDome({
      radius: 340,
      baseY: 64,
      topY: 152,
      coverage,
      tint: '#fffef9',
      sunDirection: sunDir,
      ghibliToon: true,
      speed
    });
    // Crisp cool cerulean-gray underbellies contrasted with luminous cream-white Ghibli cumulus crowns
    (this.volumetricCloudDome.uniforms.uShadowColor.value as THREE.Color).set('#92b4d4');
    const fogColor = this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog.color : undefined;
    if (fogColor) {
      (this.volumetricCloudDome.uniforms.uFogColor.value as THREE.Color).copy(fogColor);
    }
    this.volumetricCloudDome.mesh.name = 'GhibliVolumetricCloudDome';
    this.volumetricCloudDome.mesh.renderOrder = -1;
    this.volumetricCloudDome.update(0, sunDir, fogColor, coverage);
    this.scene.add(this.volumetricCloudDome.mesh);
  }

  /** @internal */ createWovenCanvasTextures(renderer?: THREE.WebGLRenderer): {
    map: THREE.Texture;
    normalMap: THREE.Texture;
  } { return createWovenCanvasTexturesImpl.call(this, renderer); }

  /** @internal */ buildDistantHorizons(sunDir: THREE.Vector3, pbr: PbrSceneAssets): void { return buildDistantHorizonsImpl.call(this, sunDir, pbr); }

  /** @internal */ buildOceanWater(sunDir: THREE.Vector3): void {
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

  /** @internal */ buildTerrain(
    renderer: THREE.WebGLRenderer | undefined,
    sunDir: THREE.Vector3,
    windDir2D: THREE.Vector2
  ): void { return buildTerrainImpl.call(this, renderer, sunDir, windDir2D); }

  /**
   * Builds a sculpted, terrain-hugging 3D PBR cobblestone pathway, bakery terrace plaza,
   * and seaside stone promenade with soft gravel/loam shoulder blending so edges never cut sharply.
   */
  /** @internal */ buildCobblestoneWalkway(pbr: PbrSceneAssets): void { return buildCobblestoneWalkwayImpl.call(this, pbr); }

  /**
   * Places sculpted mossy coastal granite boulders along the rocky drop-off
   * below the seawall, around the coastal viaduct piers, and framing the Western Headland Cape.
   */
  /** @internal */ buildCoastalShorelineBoulders(pbr: PbrSceneAssets): void { return buildCoastalShorelineBouldersImpl.call(this, pbr); }

  /** @internal */ buildSeawallAndViaduct(pbr: PbrSceneAssets): void { return buildSeawallAndViaductImpl.call(this, pbr); }

  /**
   * Builds a weathered Coastal Timber Pier & Boathouse Jetty extending into the turquoise cove (x = 24)
   * plus a Hillside Stone Milestone Archway terminating the upper cobblestone road cleanly at z = 96.
   */
  /** @internal */ buildCoastalPierAndUpperMilestone(pbr: PbrSceneAssets): void { return buildCoastalPierAndUpperMilestoneImpl.call(this, pbr); }

  /**
   * Builds the Western Headland Lighthouse & Cliff Overlook at (x = -62, z = -26)
   * with stone bastion terrace, tapered masonry tower, iron gallery rail, glazed lantern room,
   * crimson cupola dome, and warm rotating-style Fresnel beacon light.
   */
  /** @internal */ buildHeadlandLighthouseAndOverlook(pbr: PbrSceneAssets): void { return buildHeadlandLighthouseAndOverlookImpl.call(this, pbr); }

  /**
   * Builds a terraced hillside brook (rill) with stepped stone weirs and a weathered
   * Stone Arch Footbridge (voussoirs, keystone, cobblestone deck & parapet walls) at z = 2.5.
   */
  /** @internal */ buildHillsideRillAndStoneBridge(pbr: PbrSceneAssets, sunDir: THREE.Vector3): void { return buildHillsideRillAndStoneBridgeImpl.call(this, pbr, sunDir); }

  /**
   * Builds weathered wooden telegraph poles with double cross-arms, ceramic insulators,
   * gooseneck streetlamps, and sagging catenary overhead wires along the cobblestone hillside road.
   */
  /** @internal */ buildTelegraphPolesAndWires(pbr: PbrSceneAssets): void { return buildTelegraphPolesAndWiresImpl.call(this, pbr); }

  /**
   * Builds a photorealistic 3-car vintage Ghibli Coastal Sea Train with:
   * - Rounded clerestory monitor roof, slatted ventilation louvers, ventilator cowls & diamond pantograph
   * - Deeply recessed dark reflective glass windows (metalness: 0.85, roughness: 0.12)
   * - Warm interior passenger compartment glow, draped amber curtains & 3D wooden/brass mullions
   * - Riveted steel underframe, detailed 2-axle suspension bogies, flanged wheels & brass headlamps
   * - Weathered painted crimson-and-ivory livery (applyWorldSpaceWeathering)
   */
  /** @internal */ buildCoastalSeaTrain(pbr: PbrSceneAssets): void { return buildCoastalSeaTrainImpl.call(this, pbr); }

  /** @internal */ updateSeaTrain(elapsedTime: number, deltaTime = 0): void { return updateSeaTrainImpl.call(this, elapsedTime, deltaTime); }

  /**
   * Builds 3 white-sailed wooden coastal boats gently bobbing and drifting across the turquoise bay.
   */
  /** @internal */ buildCoastalSailboats(pbr: PbrSceneAssets): void { return buildCoastalSailboatsImpl.call(this, pbr); }

  /** @internal */ updateSailboats(elapsedTime: number): void {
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

  /** @internal */ buildVillageAndBakery(
    pbr: PbrSceneAssets,
    _windDir2D: THREE.Vector2
  ): Array<{ x: number; y: number; z: number }> { return buildVillageAndBakeryImpl.call(this, pbr, _windDir2D); }

  /** @internal */ buildClothesline(
    parent: THREE.Group,
    woodMat: THREE.Material,
    p1: [number, number],
    p2: [number, number]
  ): void { return buildClotheslineImpl.call(this, parent, woodMat, p1, p2); }

  /** @internal */ buildChimneySmoke(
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

  /** @internal */ createCrossedLeafCardGeometry(cardSize: number): THREE.BufferGeometry {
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

  /** @internal */ createFoliageCardMaterial(
    leafAtlas: THREE.Texture,
    sunDir: THREE.Vector3,
    windSpeed: number
  ): { material: THREE.MeshStandardMaterial; depthMaterial: THREE.MeshDepthMaterial } { return createFoliageCardMaterialImpl.call(this, leafAtlas, sunDir, windSpeed); }

  /** @internal */ buildSpiritCamphorTree(
    pbr: PbrSceneAssets,
    sunDir: THREE.Vector3,
    _windDir2D: THREE.Vector2
  ): void { return buildSpiritCamphorTreeImpl.call(this, pbr, sunDir, _windDir2D); }

  /**
   * Builds organic multi-branching coastal conifers & cypresses with gnarled bark trunks,
   * ascending lateral limbs, interior woody twigs, and layered botanical needle alpha-cards
   * (completely replacing the old stacked-cone pine trees).
   */
  /** @internal */ buildBotanicalConifers(pbr: PbrSceneAssets, sunDir: THREE.Vector3): void { return buildBotanicalConifersImpl.call(this, pbr, sunDir); }

  /**
   * Builds airy multi-card botanical flowering shrubs & outer hillside hedgerows with
   * branching woody twigs, dark leaf-card occlusion, and delicate blossom clusters
   * (replacing smooth pastel clay-blob spheres).
   */
  /** @internal */ buildFloweringShrubs(pbr: PbrSceneAssets, sunDir: THREE.Vector3): void { return buildFloweringShrubsImpl.call(this, pbr, sunDir); }

  /**
   * Generates a 256x256 RGBA botanical wisteria & climbing-rose petal cluster atlas
   * with layered soft-edged petals, veined center shading, and smooth alpha mask.
   */
  /** @internal */ createWisteriaBlossomAtlasTexture(renderer?: THREE.WebGLRenderer): THREE.Texture { return createWisteriaBlossomAtlasTextureImpl.call(this, renderer); }

  /** @internal */ createBlossomCardMaterial(
    blossomAtlas: THREE.Texture,
    sunDir: THREE.Vector3,
    windSpeed: number
  ): { material: THREE.MeshStandardMaterial; depthMaterial: THREE.MeshDepthMaterial } { return createBlossomCardMaterialImpl.call(this, blossomAtlas, sunDir, windSpeed); }

  /**
   * Frames the spawn vista with a tall, unobstructed rose & wisteria-covered wooden archway
   * spanning the hilltop cobblestone approach, plus a cleanly seated stone-pad overlook bench.
   */
  /** @internal */ buildSpawnOverlookAndPergola(pbr: PbrSceneAssets, sunDir: THREE.Vector3): void { return buildSpawnOverlookAndPergolaImpl.call(this, pbr, sunDir); }

  /** @internal */ buildHillsideTrees(
    pbr: PbrSceneAssets,
    sunDir: THREE.Vector3,
    _windDir2D: THREE.Vector2
  ): void { return buildHillsideTreesImpl.call(this, pbr, sunDir, _windDir2D); }

  /**
   * Builds soft ground-hugging Contact AO grounding discs/skirts beneath every cottage,
   * windmill tower, tree base, garden wall, and shrine fixture so nothing ever floats.
   */
  /** @internal */ buildContactAoSkirts(): void { return buildContactAoSkirtsImpl.call(this); }

  /** @internal */ isExcludedFromFlora(x: number, z: number): boolean {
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

  /** @internal */ buildGrassAndWildflowers(sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void { return buildGrassAndWildflowersImpl.call(this, sunDir, windDir2D); }

  /** @internal */ createWildflowerGeometry(): THREE.BufferGeometry { return createWildflowerGeometryImpl.call(this); }

  /**
   * True 3D cupped Tulip goblet with 6 overlapping curved petals & 2 broad arching basal leaves.
   */
  /** @internal */ createTulipGeometry(): THREE.BufferGeometry { return createTulipGeometryImpl.call(this); }

  /**
   * True 3D Lavender / Lupine floral spire with stacked whorls of volumetric florets.
   */
  /** @internal */ createLavenderSpikeGeometry(): THREE.BufferGeometry { return createLavenderSpikeGeometryImpl.call(this); }

  /** @internal */ buildButterflies(): void {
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

  /** @internal */ buildSeagulls(_sunDir: THREE.Vector3): void {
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

  /** @internal */ buildKitesAndPaperPlanes(_windDir2D: THREE.Vector2): void { return buildKitesAndPaperPlanesImpl.call(this, _windDir2D); }

  /** @internal */ buildWeatherSystem(): void {
    this.weatherParticles = createWeatherParticlesSystem({
      count: 900,
      radius: 58
    });
    this.weatherParticles.mesh.name = 'GhibliWeatherParticles';
    this.scene.add(this.weatherParticles.mesh);
  }

  /** @internal */ evalSceneGustFactor(x: number, z: number, elapsedTime: number): number {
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

  /** @internal */ updateKitesAndPaperPlanes(elapsedTime: number, windSpeed: number, gustFactor: number): void { return updateKitesAndPaperPlanesImpl.call(this, elapsedTime, windSpeed, gustFactor); }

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
    for (let i = 0; i < this.wonderUpdaters.length; i++) {
      this.wonderUpdaters[i](safeDelta, this.sceneElapsedTime);
    }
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

  public setAtmosphereState(state: { timeOfDay?: number; weather?: WeatherMode }): void { return setAtmosphereStateImpl.call(this, state); }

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
      window.__currentUserRole === 'creator' &&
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
      },
      {
        name: 'Sixth Station Sea Tracks',
        position: new THREE.Vector3(-4.5, GHIBLI_SEA_LEVEL + 4.8, -42.0),
        dwellTime: 9.0
      },
      {
        name: 'Spirit Forest Shrine',
        position: new THREE.Vector3(-9.5, this.getGroundHeight(-9.5, -1.5) + 2.2, -1.5),
        dwellTime: 8.5
      },
      {
        name: 'Glass Conservatory Garden',
        position: new THREE.Vector3(-16.5, this.getGroundHeight(-16.5, 16.5) + 2.4, 16.5),
        dwellTime: 8.5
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
    this.wonderUpdaters = [];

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
