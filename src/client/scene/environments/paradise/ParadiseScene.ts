import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { SkyConfig, SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { createGrassSwayMaterial, createWildflowerMaterial } from '../../shaders/grassSwayShader';
import {
  createVolumetricCloudDome,
  VolumetricCloudDomeHandle
} from '../../shaders/volumetricCloudShader';
import {
  createLivingBoidsSystem,
  createWeatherParticlesSystem,
  LivingBoidsHandle,
  WeatherMode,
  WeatherParticlesHandle
} from '../../shaders/livingNatureSystem';
import {
  PbrTextureSet,
  applyWorldSpaceWeathering,
  createGraniteCliffPbrTextures,
  createOakBarkPbrTextures,
  disposePbrTextureSet
} from '../../textures/pbrTextures';
import {
  createBrazierBouncePoolMaterial,
  createBrazierEmberSparksMaterial,
  applyLimestoneCanyonStrata,
  createBlossomPetalsMaterial,
  createCarraraMarblePbrTextures,
  createCelestialMedallionMaterial,
  createCelestialTurfPbrTextures,
  createCloudBillowMaterial,
  createCloudSeaMaterial,
  createCrystalWaterMaterial,
  createDistantHorizonSilhouetteMaterial,
  createFloatingWaterPetalsMaterial,
  createGildedBronzePbrTextures,
  createGoldenBrazierFlameMaterial,
  createGoldenLightMotesMaterial,
  createHangingVineMaterial,
  createHeavenlyGodRayMaterial,
  createMediterraneanFoliageAtlasTexture,
  createParadiseGroundPbrMaterial,
  createParadiseSkyMaterial,
  createParadiseWaterfallMaterial,
  createRainbowAuroraMaterial,
  createSakuraBarkMaterial,
  createSakuraBlossomAtlasTexture,
  createSakuraFoliageCardMaterial,
  createWaterfallMistPoolMaterial,
  createWaterfallSprayMaterial
} from '../../shaders/paradiseShader';
import {
  buildParadiseCelestialUpgrades,
  ParadiseCelestialHandles
} from './paradiseCelestialBuilder';
import { OUTER_ANGEL_ISLAND_CENTERS } from './paradiseAngelBuilder';
import {
  buildSkyDomeAndIBL as buildSkyDomeAndIBLImpl,
  buildRainbowAuroraArches as buildRainbowAuroraArchesImpl,
  buildCloudSea as buildCloudSeaImpl,
  buildDistantAlpineHorizon as buildDistantAlpineHorizonImpl,
  buildFloatingSanctuaryTerrain as buildFloatingSanctuaryTerrainImpl,
  buildCliffUndersideAndIslets as buildCliffUndersideAndIsletsImpl
} from './builders/skyAuroraAndFloatingTerrain';
import {
  addCorinthianColumnParts as addCorinthianColumnPartsImpl,
  addCofferedStoneDomeParts as addCofferedStoneDomePartsImpl,
  addCurvedMarbleBench as addCurvedMarbleBenchImpl,
  buildMarbleSanctuaryTemple as buildMarbleSanctuaryTempleImpl
} from './builders/marbleSanctuaryTemple';
import {
  buildMarbleBalustradesAndArches as buildMarbleBalustradesAndArchesImpl
} from './builders/balustradesAndArches';
import {
  buildCrystalReflectingPool as buildCrystalReflectingPoolImpl,
  buildHeavenlyWaterfalls as buildHeavenlyWaterfallsImpl,
  buildAngelIslandSkyBridges as buildAngelIslandSkyBridgesImpl,
  buildTreePits as buildTreePitsImpl,
  buildSacredBlossomTrees as buildSacredBlossomTreesImpl
} from './builders/poolsWaterfallsAndBlossoms';
import {
  buildOliveCypressTrees as buildOliveCypressTreesImpl,
  buildFloweringGardenShrubs as buildFloweringGardenShrubsImpl,
  buildGardenGrass as buildGardenGrassImpl,
  buildGardenFlowers as buildGardenFlowersImpl,
  buildBlossomPetalsAndMotes as buildBlossomPetalsAndMotesImpl
} from './builders/cypressGardensAndPetals';
import {
  updateWaterReflection as updateWaterReflectionImpl,
  setAtmosphereState as setAtmosphereStateImpl
} from './builders/waterReflectionAndAtmosphere';


export interface LanternTransform {
  x: number;
  y: number;
  z: number;
  phase: number;
}

export interface IsletConfig {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
}

export function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function pseudoRand(seed: number): number {
  const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

export function distToSegment2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const pax = px - ax;
  const paz = pz - az;
  const bax = bx - ax;
  const baz = bz - az;
  const denom = bax * bax + baz * baz;
  const h = denom > 1e-6 ? Math.max(0, Math.min(1, (pax * bax + paz * baz) / denom)) : 0;
  return Math.hypot(pax - bax * h, paz - baz * h);
}

/**
 * Analytical walkable floating sanctuary elevation h(x, z) in O(1) time.
 * Forms a grand marble courtyard, level elevated temple dais at (0, -14),
 * shallow crystal reflecting pool at (0, 2), gently curved celestial garden terraces across [-42, 42],
 * arched golden-marble footbridges at (|x| in [34, 41], z ~ -10), and walkable outer garden terraces at (±48, -10).
 */
export function getParadiseHeight(x: number, z: number, includeBridges = true): number {
  const r = Math.hypot(x, z);
  const dTemple = Math.hypot(x, z + 14.0);
  const dPool = Math.hypot(x, z - 2.0);

  const daisRise = 1.0 - smoothstepJS(6.4, 10.8, dTemple);
  const dais = 1.15 * daisRise;

  const poolCarve = 1.0 - smoothstepJS(7.6, 8.6, dPool);
  const poolBasin = -0.18 * poolCarve;

  // Central mirror-water reflecting canal (|x| < 3.05, z in [10.0..34.4]) + raised travertine curbs
  const absX = Math.abs(x);
  const canalZ = smoothstepJS(9.6, 10.3, z) * (1.0 - smoothstepJS(34.1, 34.8, z));
  const canalCarve = (1.0 - smoothstepJS(2.75, 3.15, absX)) * canalZ;
  const canalCurb =
    smoothstepJS(3.05, 3.35, absX) * (1.0 - smoothstepJS(4.55, 5.05, absX)) * canalZ;

  // Gentle sunken garden beds in SW, SE, NW, NE quadrants
  const dSwPav = Math.hypot(x + 20.5, z - 18.0);
  const dSePav = Math.hypot(x - 20.5, z - 18.0);
  const southPavDais = 0.22 * (1.0 - smoothstepJS(4.8, 6.4, Math.min(dSwPav, dSePav)));
  const southGardenBasin =
    smoothstepJS(6.2, 8.2, absX) *
    (1.0 - smoothstepJS(28.5, 32.5, absX)) *
    smoothstepJS(6.5, 9.0, z) *
    (1.0 - smoothstepJS(29.0, 32.5, z)) *
    (1.0 - smoothstepJS(5.0, 6.8, Math.min(dSwPav, dSePav)));

  const cos2Theta = r > 1e-4 ? (x * x - z * z) / (r * r) : 0.0;
  const flatFactor = (1.0 - daisRise) * (1.0 - canalZ * 0.88);
  const terrace = 0.62 * smoothstepJS(13.5, 23.0, r) * (0.55 + 0.45 * cos2Theta) * flatFactor;
  const undulation =
    0.16 *
    Math.sin(0.11 * x + 0.4) *
    Math.cos(0.11 * z - 0.2) *
    smoothstepJS(12.0, 20.0, r) *
    flatFactor;

  const cliffTaper = -0.55 * smoothstepJS(37.5, 42.5, r);
  const mainH =
    dais +
    poolBasin +
    terrace +
    undulation +
    cliffTaper -
    0.24 * canalCarve +
    0.14 * canalCurb -
    0.14 * southGardenBasin +
    southPavDais;

  // Walkable East & West Outer Celestial Terraces centered at (±48, -10), radius 11.4m
  const dEastOuter = Math.hypot(x - 48.0, z + 10.0);
  const dWestOuter = Math.hypot(x + 48.0, z + 10.0);
  const dOuter = Math.min(dEastOuter, dWestOuter);
  const outerMask = 1.0 - smoothstepJS(9.8, 12.0, dOuter);
  const outerPavDais = 0.42 * (1.0 - smoothstepJS(3.6, 5.6, dOuter));
  const outerH = 0.85 + outerPavDais - 0.25 * smoothstepJS(9.0, 11.4, dOuter);

  // Arched Golden-Marble Footbridges linking main island (|x|=34) to outer terraces (|x|=39.5) along z = -10
  const bridgeSpanMask =
    smoothstepJS(33.2, 34.4, absX) *
    (1.0 - smoothstepJS(39.2, 40.4, absX)) *
    (1.0 - smoothstepJS(1.8, 2.8, Math.abs(z + 10.0)));
  const bridgeU = Math.max(0.0, Math.min(1.0, (absX - 33.8) / 5.8));
  const bridgeArchH = 0.75 + 1.05 * Math.sin(bridgeU * Math.PI);

  // Blended main island + East/West inner terraces + 4 outer sanctuary islands & arched sky-walkways
  const blendedInner = mainH * (1.0 - outerMask) + outerH * outerMask;
  let result = includeBridges
    ? blendedInner * (1.0 - bridgeSpanMask) + bridgeArchH * bridgeSpanMask
    : blendedInner;

  // Far East & Far West Cherry-Blossom Sanctuaries at (±84, -10), radius 16.5m
  const dFarEW = Math.min(Math.hypot(x - 84.0, z + 10.0), Math.hypot(x + 84.0, z + 10.0));
  const farEWMask = 1.0 - smoothstepJS(14.8, 17.2, dFarEW);
  const farEWDais = 0.48 * (1.0 - smoothstepJS(5.0, 7.2, dFarEW));
  const farEWH = 1.65 + farEWDais - 0.30 * smoothstepJS(13.8, 16.5, dFarEW);
  result = result * (1.0 - farEWMask) + farEWH * farEWMask;

  // Outer East & West Arched Carrara Marble Sky-Walkways (|x| in [57.2..69.2], z = -10)
  const outerEWBridgeMask =
    smoothstepJS(56.6, 57.8, absX) *
    (1.0 - smoothstepJS(68.6, 69.8, absX)) *
    (1.0 - smoothstepJS(1.8, 2.8, Math.abs(z + 10.0)));
  const outerEWU = Math.max(0.0, Math.min(1.0, (absX - 57.2) / 12.0));
  const outerEWArchH = 0.85 + 0.80 * outerEWU + 1.15 * Math.sin(outerEWU * Math.PI);
  if (includeBridges) {
    result = result * (1.0 - outerEWBridgeMask) + outerEWArchH * outerEWBridgeMask;
  }

  // South Grand Sky-Harbor & Lotus Sanctuary at (0, 74), radius 17.5m
  const dSouth = Math.hypot(x, z - 74.0);
  const southMask = 1.0 - smoothstepJS(15.6, 18.2, dSouth);
  const southPoolCarve = -0.22 * (1.0 - smoothstepJS(4.8, 6.0, dSouth));
  const southH = 0.95 + southPoolCarve - 0.28 * smoothstepJS(14.8, 17.5, dSouth);
  result = result * (1.0 - southMask) + southH * southMask;

  // South Grand Viaduct Bridge (x = 0, z in [38.0..58.6])
  const southBridgeMask =
    smoothstepJS(37.4, 38.6, z) *
    (1.0 - smoothstepJS(58.0, 59.2, z)) *
    (1.0 - smoothstepJS(1.9, 2.9, absX));
  const southU = Math.max(0.0, Math.min(1.0, (z - 38.0) / 20.6));
  const southArchH = 0.15 + 0.80 * southU + 1.45 * Math.sin(southU * Math.PI);
  if (includeBridges) {
    result = result * (1.0 - southBridgeMask) + southArchH * southBridgeMask;
  }

  // North Celestial Lotus Sanctuary at (0, -76), radius 16.5m
  const dNorth = Math.hypot(x, z + 76.0);
  const northMask = 1.0 - smoothstepJS(14.8, 17.2, dNorth);
  const northPoolCarve = -0.22 * (1.0 - smoothstepJS(4.4, 5.6, dNorth));
  const northH = 1.55 + northPoolCarve - 0.28 * smoothstepJS(13.8, 16.5, dNorth);
  result = result * (1.0 - northMask) + northH * northMask;

  // North Celestial Sky-Bridge (x = 0, z in [-61.8..-38.4])
  const northBridgeMask =
    smoothstepJS(-62.4, -61.2, z) *
    (1.0 - smoothstepJS(-39.0, -37.8, z)) *
    (1.0 - smoothstepJS(1.8, 2.8, absX));
  const northU = Math.max(0.0, Math.min(1.0, (-38.4 - z) / 23.4));
  const northArchH = 0.20 + 1.35 * northU + 1.50 * Math.sin(northU * Math.PI);
  return includeBridges
    ? result * (1.0 - northBridgeMask) + northArchH * northBridgeMask
    : result;
}

/**
 * Evaluates smooth surface normal of the floating sanctuary terrain in O(1) time.
 */
export function getParadiseNormal(x: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
  const eps = 0.08;
  const hL = getParadiseHeight(x - eps, z);
  const hR = getParadiseHeight(x + eps, z);
  const hD = getParadiseHeight(x, z - eps);
  const hU = getParadiseHeight(x, z + eps);
  return target.set(hL - hR, 2.0 * eps, hD - hU).normalize();
}

export function applyBoxPlanarUVs(geo: THREE.BufferGeometry, tileScale = 0.36): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  if (!pos || !norm) return geo;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = px * tileScale;
      uvs[i * 2 + 1] = pz * tileScale;
    } else if (nx >= nz) {
      uvs[i * 2] = pz * tileScale;
      uvs[i * 2 + 1] = py * tileScale;
    } else {
      uvs[i * 2] = px * tileScale;
      uvs[i * 2 + 1] = py * tileScale;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

export function scaleUVs(geo: THREE.BufferGeometry, uScale: number, vScale: number): THREE.BufferGeometry {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
  }
  return geo;
}

export function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!nonIndexed.attributes.normal) {
    nonIndexed.computeVertexNormals();
  }
  const posAttr = nonIndexed.attributes.position;
  if (!nonIndexed.attributes.uv && posAttr) {
    const uvArray = new Float32Array(posAttr.count * 2);
    nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  }
  for (const attrName of Object.keys(nonIndexed.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      nonIndexed.deleteAttribute(attrName);
    }
  }
  geo.dispose();
  return nonIndexed;
}

export function mergeNormalizedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) {
    part.dispose();
  }
  if (!merged) {
    return new THREE.BufferGeometry();
  }
  return merged;
}

/**
 * Generates a smoothly tapered cylindrical branch geometry along a CatmullRomCurve3
 * with organic bark UV wrapping for silver-cherry trunks and forked boughs.
 */
export function createTaperedBranchGeometry(
  curve: THREE.CatmullRomCurve3,
  rStart: number,
  rEnd: number,
  tubularSegs: number,
  radialSegs: number,
  uvScaleU = 1.5,
  uvScaleV = 2.0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = rStart + (rEnd - rStart) * Math.pow(Math.max(0, Math.min(1, t)), 0.82);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const nx = cosT * N.x + sinT * B.x;
      const ny = cosT * N.y + sinT * B.y;
      const nz = cosT * N.z + sinT * B.z;

      positions.push(center.x + nx * radius, center.y + ny * radius, center.z + nz * radius);
      normals.push(nx, ny, nz);
      uvs.push(u * uvScaleU, t * uvScaleV);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function isGardenTurfZone(x: number, z: number): boolean {
  const dEastOuter = Math.hypot(x - 48.0, z + 10.0);
  const dWestOuter = Math.hypot(x + 48.0, z + 10.0);
  if (dEastOuter < 10.2 || dWestOuter < 10.2) {
    const dOuter = Math.min(dEastOuter, dWestOuter);
    if (dOuter < 5.4) return false;
    if (distToSegment2D(Math.abs(x), z, 36.0, -10.0, 58.0, -10.0) < 2.5) return false;
    return true;
  }

  // Far East & Far West Cherry-Blossom Sanctuaries at (±84, -10)
  const dFarOuter = Math.min(Math.hypot(x - 84.0, z + 10.0), Math.hypot(x + 84.0, z + 10.0));
  if (dFarOuter < 15.2) {
    if (dFarOuter < 6.4) return false;
    if (distToSegment2D(Math.abs(x), z, 67.0, -10.0, 84.0, -10.0) < 2.6) return false;
    return true;
  }

  // South Grand Sky-Harbor & Lotus Sanctuary at (0, 74)
  const dSouth = Math.hypot(x, z - 74.0);
  if (dSouth < 16.0) {
    if (dSouth < 7.4) return false;
    if (distToSegment2D(x, z, 0, 56.0, 0, 74.0) < 2.8) return false;
    return true;
  }

  // North Celestial Lotus Sanctuary at (0, -76)
  const dNorth = Math.hypot(x, z + 76.0);
  if (dNorth < 15.2) {
    if (dNorth < 7.0) return false;
    if (distToSegment2D(x, z, 0, -58.0, 0, -76.0) < 2.8) return false;
    return true;
  }

  const r = Math.hypot(x, z);
  if (r > 34.8) return false;
  const dTemple = Math.hypot(x, z + 14.0);
  if (dTemple < 9.3) return false;
  const dPool = Math.hypot(x, z - 2.0);
  if (dPool < 14.8) return false;

  // Keep South Forecourt Mosaic, Mirror-Water Reflecting Canal & Canal Promenades clear of grass
  if (Math.hypot(x, z - 28.5) < 7.2) return false;
  if (Math.abs(x) < 5.6 && z >= 9.0 && z <= 36.5) return false;
  if (distToSegment2D(x, z, 0, -38.5, 0, -14.0) < 3.0) return false;

  // Keep SW & SE Garden Pavilion plazas & diagonal paths clear of grass
  if (Math.hypot(x + 20.5, z - 18.0) < 6.2) return false;
  if (Math.hypot(x - 20.5, z - 18.0) < 6.2) return false;
  if (distToSegment2D(x, z, -5.2, 14.0, -20.5, 18.0) < 2.2) return false;
  if (distToSegment2D(x, z, 5.2, 14.0, 20.5, 18.0) < 2.2) return false;
  if (distToSegment2D(x, z, -20.5, 18.0, -32.5, 22.0) < 2.0) return false;
  if (distToSegment2D(x, z, 20.5, 18.0, 32.5, 22.0) < 2.0) return false;
  if (distToSegment2D(x, z, -5.5, 26.5, -20.5, 18.0) < 2.2) return false;
  if (distToSegment2D(x, z, 5.5, 26.5, 20.5, 18.0) < 2.2) return false;

  if (distToSegment2D(x, z, 6, 1.5, 31.5, -14.5) < 2.4) return false;
  if (distToSegment2D(x, z, -5.5, 2, -23, 6) < 2.4) return false;
  if (distToSegment2D(x, z, 8.0, -14.0, 35.0, -10.0) < 3.0) return false;
  if (distToSegment2D(x, z, -8.0, -14.0, -35.0, -10.0) < 3.0) return false;

  if (r > 31.5) {
    const wfAngles = [-0.44, -2.65, 0.85];
    for (const a of wfAngles) {
      if (distToSegment2D(x, z, Math.cos(a) * 33.0, Math.sin(a) * 33.0, Math.cos(a) * 42.0, Math.sin(a) * 42.0) < 3.4) {
        return false;
      }
    }
  }

  // Keep crystal outcrop beds & statue pedestals subtly clear of tall grass
  if (Math.hypot(x - 31.5, z + 14.5) < 2.6) return false;
  if (Math.hypot(x + 22.0, z - 6.0) < 2.4) return false;

  return true;
}

/**
 * ParadiseScene implements ISpace for Space 5:
 * "Thiên đường" (Luminous Celestial Floating Sanctuary).
 */
export class ParadiseScene implements ISpace {
  readonly id = 'space-paradise-sanctuary';
  readonly name = 'Thiên đường';
  readonly slug = 'paradise-sanctuary';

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

  // Renderer Shadow State & IBL Target
  /** @internal */ boundRenderer: THREE.WebGLRenderer | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ readonly worldRuntime = new WorldRuntime({ consolidateSolids: true });
  /** @internal */ prevShadowEnabled = false;
  /** @internal */ prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;
  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;

  // Materials
  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ rainbowMaterials: THREE.ShaderMaterial[] = [];
  /** @internal */ godRayMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ cloudSeaMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ cloudBillowMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ groundMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ groundUniforms: { uTime: { value: number } } | null = null;
  /** @internal */ graniteCliffMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ isletTurfCapMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ carraraMarbleMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ polishedGoldMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ gildedBronzeMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ medallionMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ lanternOrbMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ canalWaterMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ brazierFlameMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ brazierEmberMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ brazierBounceMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterReflectRenderTarget: THREE.WebGLRenderTarget | null = null;
  /** @internal */ waterReflectCamera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera();
  /** @internal */ readonly waterTextureMatrix = new THREE.Matrix4();
  /** @internal */ readonly reflEye = new THREE.Vector3();
  /** @internal */ readonly reflTarget = new THREE.Vector3();
  /** @internal */ readonly reflUp = new THREE.Vector3();
  /** @internal */ readonly reflNormal = new THREE.Vector3(0, 1, 0);
  /** @internal */ readonly reflPlanePos = new THREE.Vector3(0, 0.06, 0);
  /** @internal */ readonly reflRotMatrix = new THREE.Matrix4();
  /** @internal */ reflectionWaterMeshes: THREE.Object3D[] = [];
  /** @internal */ reflectionHideMeshes: THREE.Object3D[] = [];
  /** @internal */ treePitLocations: Array<[number, number, number]> = [];
  /** @internal */ horizonSilhouetteMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ armillaryPivot: THREE.Object3D | null = null;
  /** @internal */ waterfallMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ sprayMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ mistPoolMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ hangingVineMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ floatingWaterPetalsMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ sakuraBarkMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ sakuraBarkUniforms: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uWindStrength: { value: number };
  } | null = null;
  /** @internal */ sakuraFoliageMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ sakuraFoliageUniforms: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uWindStrength: { value: number };
    uSunDirection: { value: THREE.Vector3 };
  } | null = null;
  /** @internal */ oliveFoliageMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ oliveFoliageUniforms: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uWindStrength: { value: number };
    uSunDirection: { value: THREE.Vector3 };
  } | null = null;
  /** @internal */ oliveFoliageDepthMaterial: THREE.Material | null = null;
  /** @internal */ grassMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ cloverMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ flowerMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ petalsMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ motesMaterial: THREE.ShaderMaterial | null = null;

  /** @internal */ pbrSets: PbrTextureSet[] = [];
  /** @internal */ createdTextures: THREE.Texture[] = [];
  /** @internal */ extraMaterials: THREE.Material[] = [];

  // Shared Volumetric & Living Nature Systems
  /** @internal */ volumetricCloudDome: VolumetricCloudDomeHandle | null = null;
  /** @internal */ dovesSystem: LivingBoidsHandle | null = null;
  /** @internal */ swirlingPetalsSystem: LivingBoidsHandle | null = null;
  /** @internal */ weatherSystem: WeatherParticlesHandle | null = null;
  /** @internal */ celestialHandles: ParadiseCelestialHandles | null = null;
  /** @internal */ atmosphereState: { timeOfDay: number; weather: WeatherMode } = {
    timeOfDay: 16.5,
    weather: 'clear'
  };
  /** @internal */ readonly doveFocusCenter = new THREE.Vector3(0, 12.5, 2.0);
  /** @internal */ readonly petalFocusCenter = new THREE.Vector3(0, 3.0, 0);
  /** @internal */ readonly weatherFocusCenter = new THREE.Vector3(0, 2.0, 0);
  /** @internal */ readonly tmpSunColor = new THREE.Color();
  /** @internal */ readonly tmpSkyTop = new THREE.Color();
  /** @internal */ readonly tmpSkyBot = new THREE.Color();
  /** @internal */ readonly tmpSkyHor = new THREE.Color();
  /** @internal */ readonly tmpFogColor = new THREE.Color();
  /** @internal */ readonly tmpCloudTop = new THREE.Color();
  /** @internal */ readonly tmpCloudShadow = new THREE.Color();

  // Animated Instanced / Dynamic Objects
  /** @internal */ lanternOrbsMesh: THREE.InstancedMesh | null = null;
  /** @internal */ lanternTransforms: LanternTransform[] = [];
  /** @internal */ isletConfigs: IsletConfig[] = [];

  /** @internal */ readonly tmpMatrix = new THREE.Matrix4();
  /** @internal */ readonly tmpPos = new THREE.Vector3();
  /** @internal */ readonly tmpQuat = new THREE.Quaternion();
  /** @internal */ readonly tmpScale = new THREE.Vector3();
  /** @internal */ readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  // Lights
  /** @internal */ ambientLight: THREE.AmbientLight | null = null;
  /** @internal */ directionalLight: THREE.DirectionalLight | null = null;
  /** @internal */ hemiLight: THREE.HemisphereLight | null = null;
  /** @internal */ sanctuaryPointLight: THREE.PointLight | null = null;
  /** @internal */ brazierPointLights: THREE.PointLight[] = [];
  /** @internal */ flowerUrnLocations: Array<[number, number, number]> = [];

  constructor() {
    this.scene = new THREE.Scene();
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
    this.boundRenderer = renderer ?? null;
    this.boundCamera = camera ?? null;
    const isHeadless = !renderer || typeof renderer.getContext !== 'function';
    const texSize = isHeadless ? 128 : 1024;
    const auxTexSize = isHeadless ? 128 : 512;

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: '#c8d8f0',
        density: 0.00050
      },
      sky: {
        type: 'paradise_sky' as unknown as SkyConfig['type'],
        topColor: '#1a4da8',
        bottomColor: '#b78fc2',
        horizonColor: '#b8cbe8',
        swirlSpeed: config?.sky?.swirlSpeed ?? 0.5,
        starDensity: config?.sky?.starDensity ?? 0.75,
        cloudCoverage: config?.sky?.cloudCoverage ?? 0.65,
        cloudSpeed: config?.sky?.cloudSpeed ?? 0.45,
        moonGlow: config?.sky?.moonGlow ?? 0.85
      },
      wind: {
        speed: config?.wind?.speed ?? 1.6,
        direction: config?.wind?.direction ?? [0.85, 0.0, 0.45],
        gustiness: config?.wind?.gustiness ?? 0.38,
        swayIntensity: config?.wind?.swayIntensity ?? 0.55
      },
      lighting: {
        ambient: {
          color: '#6e82ba',
          intensity: 0.11
        },
        directional: {
          color: '#ffe4a8',
          intensity: 2.60,
          position: [52, 33, -78],
          castShadow: true
        },
        pointLights: config?.lighting?.pointLights ?? [
          { color: '#ffd470', intensity: 2.4, distance: 20, position: [0, 4.8, -14] }
        ]
      },
      shaders: config?.shaders ?? {
        grassSway: { stiffness: 0.5, windInfluence: 0.72 },
        flowerFlutter: { frequency: 2.2, amplitude: 0.35 }
      },
      audio: {
        trackId: config?.audio?.trackId ?? 'paradise-sanctuary-ambient',
        name: config?.audio?.name ?? 'Heaven Horizon',
        sourceUrl: config?.audio?.sourceUrl ?? '/music/paradise-sanctuary/above_the_horizon.m4a',
        playlist: config?.audio?.playlist?.length
          ? config.audio.playlist
          : [
              '/music/paradise-sanctuary/above_the_cloud_sea.m4a',
              '/music/paradise-sanctuary/above_the_golden_sea.m4a',
              '/music/paradise-sanctuary/above_the_golden_terrace.m4a',
              '/music/paradise-sanctuary/above_the_horizon.m4a',
              '/music/paradise-sanctuary/above_the_white_clouds.m4a',
              '/music/paradise-sanctuary/above_the_white_stone.m4a',
              '/music/paradise-sanctuary/alabaster_pool_stillness.m4a',
              '/music/paradise-sanctuary/arches_of_ivory_light.m4a',
              '/music/paradise-sanctuary/cascading_light.m4a',
              '/music/paradise-sanctuary/cloud_arch_afternoon.m4a',
              '/music/paradise-sanctuary/cloudbound_solitude.m4a',
              '/music/paradise-sanctuary/floating_temple_dawn.m4a',
              '/music/paradise-sanctuary/gold_on_ivory.m4a',
              '/music/paradise-sanctuary/golden_fountain_ripple.m4a',
              '/music/paradise-sanctuary/ivory_arches.m4a',
              '/music/paradise-sanctuary/ivory_at_daybreak.m4a',
              '/music/paradise-sanctuary/ivory_garden_dawn.m4a',
              '/music/paradise-sanctuary/ivory_terrace_horizon.m4a',
              '/music/paradise-sanctuary/marble_colonnade_breeze.m4a',
              '/music/paradise-sanctuary/marble_sanctuary.m4a',
              '/music/paradise-sanctuary/meridian_drift.m4a',
              '/music/paradise-sanctuary/olive_terrace_sunbeams.m4a',
              '/music/paradise-sanctuary/paradise_sanctuary_finale.m4a',
              '/music/paradise-sanctuary/pearl_balustrade_dusk.m4a',
              '/music/paradise-sanctuary/saltwater_dawn.m4a',
              '/music/paradise-sanctuary/seraph_horizon_drift.m4a',
              '/music/paradise-sanctuary/spires_at_dawn.m4a',
              '/music/paradise-sanctuary/sunlight_on_the_lagoon.m4a',
              '/music/paradise-sanctuary/sunlight_through_palms.m4a',
              '/music/paradise-sanctuary/sunlit_courtyard_hymn.m4a',
              '/music/paradise-sanctuary/sunlit_marble_garden.m4a',
              '/music/paradise-sanctuary/terrace_of_luminous_dawn.m4a',
              '/music/paradise-sanctuary/the_marble_sanctuary.m4a',
              '/music/paradise-sanctuary/through_the_sunlit_canopy.m4a',
              '/music/paradise-sanctuary/where_light_remains.m4a',
              '/music/heaven-horizon.mp3',
            ],
        shuffle: config?.audio?.shuffle ?? true,
        defaultVolume: config?.audio?.defaultVolume ?? 0.7,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 3.4, wet: 0.38 }
      },
      camera: {
        spawnPosition: [0, 2.55, 28.5],
        lookAt: [0, 4.3, 2.0],
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 4.0,
        wanderSpeed: config?.camera?.wanderSpeed ?? 1.1,
        wanderRadius: Math.max(config?.camera?.wanderRadius ?? 120, 120),
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [0, 2.5, 21],
          [0, 3.2, -8],
          [48, 3.4, -10],
          [84, 3.8, -10],
          [-48, 3.4, -10],
          [-84, 3.8, -10],
          [0, 3.2, 74],
          [0, 3.8, -76]
        ],
        heightOffset: 2.45
      }
    };

    // Configure PCFSoftShadowMap on renderer cleanly (restored on dispose)
    this.boundRenderer = renderer;
    if (renderer && (renderer as unknown as { shadowMap?: THREE.WebGLShadowMap }).shadowMap) {
      this.prevShadowEnabled = Boolean(renderer.shadowMap.enabled);
      this.prevShadowType = renderer.shadowMap.type;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    // 1. Atmospheric Golden-Hour Cerulean-Pearl Horizon Fog
    this.scene.background = new THREE.Color(this.currentConfig.fog.color);
    this.scene.fog = new THREE.FogExp2(this.currentConfig.fog.color, this.currentConfig.fog.density);

    // 2. Crisp Golden-Hour Celestial Sunlight vs Cool Cerulean Marble Shadows (2048x2048 PCFSoftShadowMap)
    this.ambientLight = new THREE.AmbientLight(
      this.currentConfig.lighting.ambient.color,
      this.currentConfig.lighting.ambient.intensity
    );
    this.ambientLight.name = 'ParadiseAmbientLight';
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#78a2f0', '#6c5e52', 0.30);
    this.hemiLight.name = 'ParadiseHemiLight';
    this.scene.add(this.hemiLight);

    const dirPos = this.currentConfig.lighting.directional.position;
    this.directionalLight = new THREE.DirectionalLight(
      this.currentConfig.lighting.directional.color,
      this.currentConfig.lighting.directional.intensity
    );
    this.directionalLight.name = 'ParadiseSunLight';
    this.directionalLight.position.set(dirPos[0], dirPos[1], dirPos[2]);
    this.directionalLight.target.position.set(0, 0, 2);
    this.scene.add(this.directionalLight.target);
    this.directionalLight.castShadow = !isHeadless;
    this.directionalLight.shadow.mapSize.set(2048, 2048);
    this.directionalLight.shadow.camera.near = 10;
    this.directionalLight.shadow.camera.far = 260;
    this.directionalLight.shadow.camera.left = -70;
    this.directionalLight.shadow.camera.right = 70;
    this.directionalLight.shadow.camera.top = 70;
    this.directionalLight.shadow.camera.bottom = -70;
    this.directionalLight.shadow.bias = -0.0002;
    this.directionalLight.shadow.normalBias = 0.018;
    this.scene.add(this.directionalLight);

    this.sanctuaryPointLight = new THREE.PointLight('#ffd47a', 2.4, 22, 1.4);
    this.sanctuaryPointLight.name = 'SanctuaryLanternLight';
    this.sanctuaryPointLight.position.set(0, 4.8, -14);
    this.sanctuaryPointLight.castShadow = false;
    this.scene.add(this.sanctuaryPointLight);

    this.brazierPointLights = [];
    const brazierLightCoords: Array<[number, number]> = [
      [-3.65, 28.0],
      [3.65, 28.0],
      [-3.65, 20.0],
      [3.65, 20.0],
      [-3.65, 12.0],
      [3.65, 12.0]
    ];
    for (let bi = 0; bi < brazierLightCoords.length; bi++) {
      const [bx, bz] = brazierLightCoords[bi];
      const by = getParadiseHeight(bx, bz) + 1.65;
      const bLight = new THREE.PointLight('#ff8f2c', 2.55, 14.5, 1.55);
      bLight.name = `CanalBrazierFireLight_${bi + 1}`;
      bLight.position.set(bx, by, bz);
      bLight.castShadow = false;
      this.scene.add(bLight);
      this.brazierPointLights.push(bLight);
    }

    // 3. Sharpened 1024x1024 Carrara Marble, Tarnished Gilded-Bronze, Cliff Strata, Turf & Botanical Atlases
    const carraraPbr = createCarraraMarblePbrTextures(renderer, { size: texSize, seed: 7721, mortarGrid: 4 });
    const bronzePbr = createGildedBronzePbrTextures(renderer, { size: auxTexSize, seed: 9143, repeatX: 2, repeatY: 2 });
    const graniteCliffPbr = createGraniteCliffPbrTextures({
      size: auxTexSize,
      seed: 707,
      renderer,
      repeatX: 28,
      repeatY: 12,
      normalStrength: 3.8
    });
    graniteCliffPbr.map.repeat.set(28, 12);
    graniteCliffPbr.normalMap.repeat.set(28, 12);
    graniteCliffPbr.roughnessMap.repeat.set(28, 12);
    graniteCliffPbr.aoMap.repeat.set(28, 12);

    const turfPbr = createCelestialTurfPbrTextures(renderer, { size: auxTexSize, seed: 3319 });
    const sakuraBarkPbr = createOakBarkPbrTextures({ size: auxTexSize, seed: 5507, renderer, repeatX: 2, repeatY: 3 });
    const sakuraAtlas = createSakuraBlossomAtlasTexture(renderer, auxTexSize);
    const medAtlas = createMediterraneanFoliageAtlasTexture(renderer, auxTexSize);

    this.pbrSets = [carraraPbr, bronzePbr, graniteCliffPbr, turfPbr, sakuraBarkPbr];
    this.createdTextures = [sakuraAtlas, medAtlas];

    const applyMicroRoughnessFinish = (
      mat: THREE.MeshStandardMaterial,
      keySuffix: string,
      freq: number,
      amp: number,
      minRough: number,
      maxRough: number
    ): THREE.MeshStandardMaterial => {
      const prevCompile = Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile')
        ? mat.onBeforeCompile.bind(mat)
        : null;
      const prevKey = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey')
        ? mat.customProgramCacheKey.bind(mat)
        : null;

      mat.customProgramCacheKey = () =>
        prevKey ? `${prevKey()}|${keySuffix}` : keySuffix;

      mat.onBeforeCompile = (shader, r) => {
        if (prevCompile) prevCompile(shader, r);
        if (!shader.vertexShader.includes('vMicroPos')) {
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>\nvarying vec3 vMicroPos;`
            )
            .replace(
              '#include <project_vertex>',
              `#include <project_vertex>\nvMicroPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
            );
        }
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>\nvarying vec3 vMicroPos;`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            float mGrain = sin(vMicroPos.x * ${freq.toFixed(1)} + cos(vMicroPos.z * ${(freq * 0.87).toFixed(1)}) * 2.1)
                         * cos(vMicroPos.y * ${(freq * 1.13).toFixed(1)} + sin(vMicroPos.x * ${(freq * 0.72).toFixed(1)}) * 1.8);
            roughnessFactor = clamp(roughnessFactor + mGrain * ${amp.toFixed(3)}, ${minRough.toFixed(3)}, ${maxRough.toFixed(3)});`
          );
      };
      mat.needsUpdate = true;
      return mat;
    };

    this.carraraMarbleMaterial = applyMicroRoughnessFinish(
      applyWorldSpaceWeathering(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#e2dbd0'),
          map: carraraPbr.map,
          normalMap: carraraPbr.normalMap,
          normalScale: new THREE.Vector2(1.42, 1.42),
          roughnessMap: carraraPbr.roughnessMap,
          roughness: 0.94,
          aoMap: carraraPbr.aoMap,
          aoMapIntensity: 1.0,
          metalness: 0.03,
          envMapIntensity: 0.56
        }),
        {
          macroScale: 0.18,
          mossHeight: 0.36,
          mossColor: '#4c7540',
          dampRoughness: 0.42,
          dirtTint: '#847868'
        }
      ),
      'carrara-micro-v3',
      16.0,
      0.06,
      0.38,
      0.88
    );

    this.graniteCliffMaterial = applyLimestoneCanyonStrata(
      applyWorldSpaceWeathering(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#e0d3be'),
          map: graniteCliffPbr.map,
          normalMap: graniteCliffPbr.normalMap,
          normalScale: new THREE.Vector2(1.75, 1.75),
          roughnessMap: graniteCliffPbr.roughnessMap,
          roughness: 0.92,
          aoMap: graniteCliffPbr.aoMap,
          aoMapIntensity: 0.85,
          metalness: 0.03,
          envMapIntensity: 0.82,
          side: THREE.DoubleSide
        }),
        {
          macroScale: 0.22,
          mossHeight: -28.0,
          mossColor: '#4c7844',
          dampRoughness: 0.56,
          dirtTint: '#786852'
        }
      )
    );

    this.isletTurfCapMaterial = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ffffff'),
        map: turfPbr.map,
        normalMap: turfPbr.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: turfPbr.roughnessMap,
        roughness: 0.92,
        aoMap: turfPbr.aoMap,
        aoMapIntensity: 0.75,
        metalness: 0.02,
        envMapIntensity: 0.65
      }),
      {
        macroScale: 0.22,
        mossHeight: 4.5,
        mossColor: '#488846',
        dampRoughness: 0.55,
        dirtTint: '#5c523e'
      }
    );

    this.polishedGoldMaterial = applyMicroRoughnessFinish(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#e8be66'),
        map: bronzePbr.map,
        normalMap: bronzePbr.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: bronzePbr.roughnessMap,
        aoMap: bronzePbr.aoMap,
        aoMapIntensity: 0.78,
        metalness: 0.92,
        roughness: 0.95,
        envMapIntensity: 1.65
      }),
      'gold-aniso-v2',
      28.0,
      0.04,
      0.16,
      0.34
    );

    this.gildedBronzeMaterial = applyMicroRoughnessFinish(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#d29a44'),
        map: bronzePbr.map,
        normalMap: bronzePbr.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: bronzePbr.roughnessMap,
        aoMap: bronzePbr.aoMap,
        aoMapIntensity: 0.86,
        metalness: 0.90,
        roughness: 1.0,
        envMapIntensity: 1.55
      }),
      'bronze-aniso-v2',
      30.0,
      0.05,
      0.18,
      0.38
    );

    this.reflectionWaterMeshes = [];
    this.reflectionHideMeshes = [];
    this.treePitLocations = [];
    if (!isHeadless && renderer && typeof renderer.render === 'function') {
      this.waterReflectRenderTarget = new THREE.WebGLRenderTarget(768, 512, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        type: THREE.HalfFloatType
      });
    }

    // 4. Sky Dome, PMREMGenerator Celestial Sky IBL, Aurora Rainbow Arches & Volumetric God-Rays
    this.buildSkyDomeAndIBL(renderer);
    this.buildRainbowAuroraArches();
    this.buildHeavenlyGodRays();

    // 5. Infinite 360° Sea of Sunlit Clouds & Distant Aerial-Perspective Alpine/Temple Silhouettes
    this.buildCloudSea();
    this.buildDistantAlpineHorizon();

    // 6. Floating Sanctuary Walkable PBR Terrain, Cliff Underside & Lush Satellite Islets
    this.buildFloatingSanctuaryTerrain(carraraPbr, turfPbr);
    this.buildCliffUndersideAndIslets();

    // 7. Classical Carrara Marble Rotunda Temple, Reflecting Canal/Pools, Balustrades, Pergola Entry, Braziers & Waterfalls
    this.buildMarbleSanctuaryTemple();
    this.buildCrystalReflectingPool();
    this.buildMarbleBalustradesAndArches();
    this.buildHeavenlyWaterfalls();

    // 7b. Grand European Fountain, Classical Angel Statues, Grounded Crystal Outcrops, Halos & Shooting Stars
    this.celestialHandles = buildParadiseCelestialUpgrades(
      this.scene,
      this.carraraMarbleMaterial!,
      this.polishedGoldMaterial!,
      this.waterMaterial!,
      this.cloudBillowMaterial!,
      getParadiseHeight,
      this.extraMaterials,
      this.gildedBronzeMaterial!,
      this.graniteCliffMaterial!
    );

    // 7c. Luminous Crystal/Marble Stepping-Stone Sky-Bridges Connecting Outer Floating Angel Islands
    this.buildAngelIslandSkyBridges();

    // 8. Lush Botanical Sakura & Cypress/Olive Trees, Tree-Pits, Flowering Shrubs, Pergola Vines, Grass & Wildflowers
    this.buildSacredBlossomTrees(sakuraBarkPbr, sakuraAtlas);
    this.buildOliveCypressTrees(sakuraBarkPbr, medAtlas);
    this.buildTreePits(turfPbr);
    this.buildFloweringGardenShrubs(sakuraAtlas, medAtlas);
    this.buildGardenGrass();
    this.buildGardenFlowers();
    this.buildBlossomPetalsAndMotes();
    this.buildSoaringWhiteDoves();

    for (const objName of [
      'CrystalReflectingPool',
      'MirrorReflectingCanal',
      'SouthLotusReflectingPool',
      'NorthLotusReflectingPool'
    ]) {
      const m = this.scene.getObjectByName(objName);
      if (m) this.reflectionWaterMeshes.push(m);
    }
    for (const objName of [
      'IslandCliffBody',
      'WaterfallSpillwayCliffs',
      'CloudSea',
      'CloudSeaDeep',
      'FloatingSatelliteIslets'
    ]) {
      const m = this.scene.getObjectByName(objName);
      if (m) this.reflectionHideMeshes.push(m);
    }

    // 8b. Seamless Single-Draw-Call Weather Particle System (for clear / mist / rain / fireflies)
    this.weatherSystem = createWeatherParticlesSystem({ count: 800, radius: 64 });
    this.weatherSystem.mesh.name = 'ParadiseWeatherParticles';
    this.scene.add(this.weatherSystem.mesh);

    // 9. Cinematic HDR Natural AgX Post-Processing Pipeline (Crisp High-Contrast HDR Bloom)
    this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
      defaultStyle: 'natural',
      kuwaharaEnabled: false,
      bloomStrength: 0.24,
      bloomRadius: 0.36,
      bloomThreshold: 0.94,
      impastoRelief: 0.0,
      canvasGrain: 0.0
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

  /** @internal */ buildSkyDomeAndIBL(renderer?: THREE.WebGLRenderer): void { return buildSkyDomeAndIBLImpl.call(this, renderer); }

  /** @internal */ buildRainbowAuroraArches(): void { return buildRainbowAuroraArchesImpl.call(this); }

  /** @internal */ buildHeavenlyGodRays(): void {
    const sunDir = new THREE.Vector3(...this.currentConfig!.lighting.directional.position).normalize();
    const rayParts: THREE.BufferGeometry[] = [];

    // Volumetric golden-hour sun shafts streaming diagonally through the central Rainbow Halo, Pergola & Rotunda Oculus
    const shafts = [
      { target: new THREE.Vector3(0, 4, 2), length: 92, topW: 2.8, botW: 8.4, rot: 0.25 },
      { target: new THREE.Vector3(2, 6, -14), length: 90, topW: 2.6, botW: 7.4, rot: 0.85 },
      { target: new THREE.Vector3(-10, 5, -4), length: 86, topW: 2.2, botW: 6.4, rot: 1.4 },
      { target: new THREE.Vector3(12, 5, -6), length: 86, topW: 2.2, botW: 6.4, rot: 2.1 },
      { target: new THREE.Vector3(0, 3, 18), length: 84, topW: 2.4, botW: 7.2, rot: 0.65 },
      { target: new THREE.Vector3(-8, 4, 15), length: 84, topW: 2.2, botW: 6.6, rot: 1.15 },
      { target: new THREE.Vector3(8, 4, 15), length: 84, topW: 2.2, botW: 6.6, rot: 2.05 },
      { target: new THREE.Vector3(-22, 7, 8), length: 82, topW: 2.2, botW: 6.2, rot: 1.8 },
      { target: new THREE.Vector3(22, 7, 8), length: 82, topW: 2.2, botW: 6.2, rot: 1.0 }
    ];

    const upVec = new THREE.Vector3(0, 1, 0);
    const alignQuat = new THREE.Quaternion().setFromUnitVectors(upVec, sunDir);
    const spinQuat = new THREE.Quaternion();
    const finalQuat = new THREE.Quaternion();
    const mat4 = new THREE.Matrix4();

    for (const s of shafts) {
      for (let k = 0; k < 2; k++) {
        const cyl = new THREE.CylinderGeometry(s.topW, s.botW, s.length, 12, 1, true);
        spinQuat.setFromAxisAngle(upVec, s.rot + k * Math.PI * 0.5);
        finalQuat.multiplyQuaternions(alignQuat, spinQuat);

        const center = s.target.clone().addScaledVector(sunDir, s.length * 0.44);
        mat4.compose(center, finalQuat, new THREE.Vector3(1, 1, 1));
        cyl.applyMatrix4(mat4);
        rayParts.push(normalizeForMerge(cyl));
      }
    }

    const merged = mergeNormalizedParts(rayParts);
    this.godRayMaterial = createHeavenlyGodRayMaterial({
      radiance: this.currentConfig!.sky.moonGlow ?? 0.85
    });
    const raysMesh = new THREE.Mesh(merged, this.godRayMaterial);
    raysMesh.name = 'HeavenlyGodRays';
    this.scene.add(raysMesh);
  }

  /** @internal */ buildCloudSea(): void { return buildCloudSeaImpl.call(this); }

  /** @internal */ buildDistantAlpineHorizon(): void { return buildDistantAlpineHorizonImpl.call(this); }

  /** @internal */ buildFloatingSanctuaryTerrain(marbleSet: PbrTextureSet, turfSet: PbrTextureSet): void { return buildFloatingSanctuaryTerrainImpl.call(this, marbleSet, turfSet); }

  /** @internal */ createCraggyRockGeometry(
    rx: number,
    ry: number,
    rz: number,
    detail: number,
    seed: number,
    flatTopFactor = 0.0
  ): THREE.BufferGeometry {
    const segsU = Math.max(24, detail * 7);
    const segsV = Math.max(18, detail * 5);
    const geo = new THREE.SphereGeometry(1.0, segsU, segsV);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);

      const ang = Math.atan2(vz, vx);
      // Fractured horizontal sedimentary limestone shelves + angular vertical cleavage facets (smooth-indexed normals!)
      const strataStep = Math.sin(vy * 8.5 + seed * 0.7) * 0.085 + Math.cos(vy * 17.0 - seed * 1.1) * 0.04;
      const shelfLedge = Math.sin(vy * 12.0 + Math.cos(ang * 2.0 + seed) * 0.4) * 0.065;
      const cleavageA = 1.0 - Math.abs(Math.sin(ang * 3.0 + vy * 1.1 + seed));
      const cleavageB = 1.0 - Math.abs(Math.cos(ang * 5.0 - vy * 1.7 + seed * 1.6));
      const ridge1 = Math.pow(cleavageA, 1.3);
      const ridge2 = cleavageB * 2.0 - 1.0;
      const crag = 0.80 + 0.19 * ridge1 + 0.075 * ridge2 + strataStep + shelfLedge;

      vx *= rx * crag;
      vz *= rz * crag;
      if (flatTopFactor > 0.0 && vy > 0.12) {
        vy = (0.12 + (vy - 0.12) * (1.0 - flatTopFactor)) * ry;
      } else {
        vy *= ry * (0.93 + 0.07 * Math.sin(vy * 7.5 + seed));
      }
      pos.setXYZ(i, vx, vy, vz);
    }
    geo.computeVertexNormals();
    applyBoxPlanarUVs(geo, 0.014);
    return geo;
  }

  /** @internal */ buildCliffUndersideAndIslets(): void { return buildCliffUndersideAndIsletsImpl.call(this); }

  /** @internal */ addCorinthianColumnParts(
    marbleParts: THREE.BufferGeometry[],
    bronzeParts: THREE.BufferGeometry[],
    colX: number,
    baseY: number,
    colZ: number,
    shaftH: number,
    shaftRadius: number,
    yaw = 0
  ): number { return addCorinthianColumnPartsImpl.call(this, marbleParts, bronzeParts, colX, baseY, colZ, shaftH, shaftRadius, yaw); }

  /** @internal */ addCofferedStoneDomeParts(
    marbleParts: THREE.BufferGeometry[],
    bronzeParts: THREE.BufferGeometry[],
    cx: number,
    domeBaseY: number,
    cz: number,
    domeRadius: number,
    ribCount: number,
    oculusRadius: number,
    finialHeight = 1.4
  ): void { return addCofferedStoneDomePartsImpl.call(this, marbleParts, bronzeParts, cx, domeBaseY, cz, domeRadius, ribCount, oculusRadius, finialHeight); }

  /** @internal */ addCurvedMarbleBench(
    marbleParts: THREE.BufferGeometry[],
    bronzeParts: THREE.BufferGeometry[],
    cx: number,
    baseY: number,
    cz: number,
    yaw: number
  ): void { return addCurvedMarbleBenchImpl.call(this, marbleParts, bronzeParts, cx, baseY, cz, yaw); }

  /** @internal */ buildMarbleSanctuaryTemple(): void { return buildMarbleSanctuaryTempleImpl.call(this); }

  /** @internal */ buildMarbleBalustradesAndArches(): void { return buildMarbleBalustradesAndArchesImpl.call(this); }

  /** @internal */ buildCrystalReflectingPool(): void { return buildCrystalReflectingPoolImpl.call(this); }

  /** @internal */ buildHeavenlyWaterfalls(): void { return buildHeavenlyWaterfallsImpl.call(this); }

  /** @internal */ buildAngelIslandSkyBridges(): void { return buildAngelIslandSkyBridgesImpl.call(this); }

  /** @internal */ buildTreePits(turfPbr: PbrTextureSet): void { return buildTreePitsImpl.call(this, turfPbr); }

  /** @internal */ createCrossedBlossomCardGeometry(size = 1.15): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const rotations = [0, Math.PI / 3, (2 * Math.PI) / 3];
    for (let k = 0; k < rotations.length; k++) {
      const plane = new THREE.PlaneGeometry(size, size, 2, 2);
      // Slight botanical cup curvature so blossom sprays catch sunlight from all angles
      const pos = plane.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const bow = (px * px + py * py) * 0.14;
        pos.setZ(i, -bow + (k === 1 ? 0.04 : 0));
      }
      plane.computeVertexNormals();
      plane.rotateX((k - 1) * 0.24);
      plane.rotateY(rotations[k]);
      parts.push(normalizeForMerge(plane));
    }
    return mergeNormalizedParts(parts);
  }

  /** @internal */ buildSacredBlossomTrees(sakuraBarkPbr: PbrTextureSet, sakuraAtlas: THREE.Texture): void { return buildSacredBlossomTreesImpl.call(this, sakuraBarkPbr, sakuraAtlas); }

  /** @internal */ buildOliveCypressTrees(sakuraBarkPbr: PbrTextureSet, medAtlas: THREE.Texture): void { return buildOliveCypressTreesImpl.call(this, sakuraBarkPbr, medAtlas); }

  /** @internal */ buildFloweringGardenShrubs(sakuraAtlas: THREE.Texture, medAtlas: THREE.Texture): void { return buildFloweringGardenShrubsImpl.call(this, sakuraAtlas, medAtlas); }

  /** @internal */ buildGardenGrass(): void { return buildGardenGrassImpl.call(this); }

  /** @internal */ buildGardenFlowers(): void { return buildGardenFlowersImpl.call(this); }

  /** @internal */ buildBlossomPetalsAndMotes(): void { return buildBlossomPetalsAndMotesImpl.call(this); }

  /** @internal */ buildSoaringWhiteDoves(): void {
    this.dovesSystem = createLivingBoidsSystem({
      count: 34,
      boundsRadius: 82,
      minY: 19.0,
      maxY: 42.0,
      kind: 'bird',
      colorA: 0xffffff,
      colorB: 0xe6eeff
    });
    this.dovesSystem.mesh.geometry.scale(0.55, 0.55, 0.55);
    this.dovesSystem.mesh.name = 'SoaringWhiteDoves';
    this.dovesSystem.update(0.016, 0.0, this.doveFocusCenter);
    this.scene.add(this.dovesSystem.mesh);
  }

  /** @internal */ updateLanterns(elapsedTime: number): void {
    if (!this.lanternOrbsMesh || this.lanternTransforms.length === 0) return;
    const swayAmt = (this.currentConfig?.wind?.swayIntensity ?? 0.55) * 0.12;

    for (let i = 0; i < this.lanternTransforms.length; i++) {
      const lt = this.lanternTransforms[i];
      const isSuspended = i < 4;
      const dx = isSuspended ? Math.sin(elapsedTime * 1.4 + lt.phase) * swayAmt : 0;
      const dz = isSuspended ? Math.cos(elapsedTime * 1.1 + lt.phase) * swayAmt * 0.7 : 0;
      this.tmpPos.set(lt.x + dx, lt.y, lt.z + dz);
      this.tmpQuat.identity();
      this.tmpScale.set(1, 1, 1);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.lanternOrbsMesh.setMatrixAt(i, this.tmpMatrix);
    }
    this.lanternOrbsMesh.instanceMatrix.needsUpdate = true;
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastDeltaTime = deltaTime;
    this.lastElapsedTime = elapsedTime;

    if (this.skyMaterial) this.skyMaterial.uniforms.uTime.value = elapsedTime;
    for (const mat of this.rainbowMaterials) mat.uniforms.uTime.value = elapsedTime;
    if (this.godRayMaterial) this.godRayMaterial.uniforms.uTime.value = elapsedTime;
    if (this.cloudSeaMaterial) this.cloudSeaMaterial.uniforms.uTime.value = elapsedTime;
    if (this.cloudBillowMaterial) this.cloudBillowMaterial.uniforms.uTime.value = elapsedTime;
    if (this.groundUniforms) this.groundUniforms.uTime.value = elapsedTime;
    if (this.medallionMaterial) this.medallionMaterial.uniforms.uTime.value = elapsedTime;
    if (this.lanternOrbMaterial) this.lanternOrbMaterial.uniforms.uTime.value = elapsedTime;
    if (this.waterMaterial) this.waterMaterial.uniforms.uTime.value = elapsedTime;
    if (this.canalWaterMaterial) this.canalWaterMaterial.uniforms.uTime.value = elapsedTime;
    if (this.brazierFlameMaterial) this.brazierFlameMaterial.uniforms.uTime.value = elapsedTime;
    if (this.brazierEmberMaterial) this.brazierEmberMaterial.uniforms.uTime.value = elapsedTime;
    if (this.brazierBounceMaterial) this.brazierBounceMaterial.uniforms.uTime.value = elapsedTime;
    if (this.waterfallMaterial) this.waterfallMaterial.uniforms.uTime.value = elapsedTime;
    if (this.sprayMaterial) this.sprayMaterial.uniforms.uTime.value = elapsedTime;
    if (this.mistPoolMaterial) this.mistPoolMaterial.uniforms.uTime.value = elapsedTime;
    if (this.hangingVineMaterial) this.hangingVineMaterial.uniforms.uTime.value = elapsedTime;
    if (this.floatingWaterPetalsMaterial) this.floatingWaterPetalsMaterial.uniforms.uTime.value = elapsedTime;
    if (this.sakuraBarkUniforms) this.sakuraBarkUniforms.uTime.value = elapsedTime;
    if (this.sakuraFoliageUniforms) this.sakuraFoliageUniforms.uTime.value = elapsedTime;
    if (this.oliveFoliageUniforms) this.oliveFoliageUniforms.uTime.value = elapsedTime;
    if (this.grassMaterial) this.grassMaterial.uniforms.uTime.value = elapsedTime;
    if (this.cloverMaterial) this.cloverMaterial.uniforms.uTime.value = elapsedTime;
    if (this.flowerMaterial) this.flowerMaterial.uniforms.uTime.value = elapsedTime;
    if (this.petalsMaterial) this.petalsMaterial.uniforms.uTime.value = elapsedTime;
    if (this.motesMaterial) this.motesMaterial.uniforms.uTime.value = elapsedTime;

    if (this.armillaryPivot) {
      this.armillaryPivot.rotation.y = elapsedTime * 0.28;
      this.armillaryPivot.rotation.x = Math.sin(elapsedTime * 0.2) * 0.12;
    }

    if (this.volumetricCloudDome) {
      const sunDir = this.directionalLight
        ? this.tmpPos.copy(this.directionalLight.position).normalize()
        : undefined;
      const fogCol =
        this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog.color : undefined;
      this.volumetricCloudDome.update(elapsedTime, sunDir, fogCol);
    }
    this.dovesSystem?.update(deltaTime, elapsedTime, this.doveFocusCenter);
    this.swirlingPetalsSystem?.update(deltaTime, elapsedTime, this.petalFocusCenter);
    this.weatherSystem?.update(deltaTime, elapsedTime, this.weatherFocusCenter);
    this.celestialHandles?.update(elapsedTime);

    this.updateLanterns(elapsedTime);
    for (let i = 0; i < this.brazierPointLights.length; i++) {
      const flicker = 0.86 + 0.14 * Math.sin(elapsedTime * 7.8 + i * 2.1) * Math.cos(elapsedTime * 5.1 + i * 1.4);
      this.brazierPointLights[i].intensity = 2.55 * flicker;
    }
    this.worldRuntime.update(this.boundCamera, elapsedTime);
  }

  /** @internal */ updateWaterReflection(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void { return updateWaterReflectionImpl.call(this, renderer, camera); }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    this.updateWaterReflection(renderer, camera);
    if (this.pipeline) {
      this.pipeline.renderFrame(renderer, camera, this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    const r = renderer as unknown as { render?: (s: THREE.Scene, c: THREE.Camera) => void };
    if (r && typeof r.render === 'function') {
      r.render(this.scene, camera);
    }
  }

  public setAudioEnergy(bass: number, _mid: number, treble: number): void {
    if (!this.isInitialized) return;
    if (this.skyMaterial?.uniforms?.uBassEnergy) {
      this.skyMaterial.uniforms.uBassEnergy.value = bass;
    }
    if (this.medallionMaterial?.uniforms?.uRadiance) {
      this.medallionMaterial.uniforms.uRadiance.value = 1.0 + bass * 0.35;
    }
    if (this.motesMaterial?.uniforms?.uRadiance) {
      this.motesMaterial.uniforms.uRadiance.value = 1.0 + treble * 0.45;
    }
  }

  public updateConfig(newConfig: Partial<SpaceConfig>, isInitialHydration = false): void {
    if (!this.isInitialized || !newConfig || typeof newConfig !== 'object') return;
    if (isInitialHydration && this.hasUserMutation) return;
    if (!isInitialHydration) {
      this.hasUserMutation = true;
    }

    if (!isInitialHydration) {
      if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
        if (newConfig.fog.color && typeof newConfig.fog.color === 'string') {
          this.scene.fog.color.set(newConfig.fog.color);
          if (this.scene.background instanceof THREE.Color) {
            this.scene.background.set(newConfig.fog.color);
          }
          this.horizonSilhouetteMaterial?.uniforms.uFogColor?.value.set(newConfig.fog.color);
          if (this.currentConfig?.fog) this.currentConfig.fog.color = newConfig.fog.color;
        }
        if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density) && newConfig.fog.density >= 0) {
          this.scene.fog.density = newConfig.fog.density;
          if (this.currentConfig?.fog) this.currentConfig.fog.density = newConfig.fog.density;
        }
      }

      if (newConfig.sky) {
        if (newConfig.sky.topColor && typeof newConfig.sky.topColor === 'string') {
          this.skyMaterial?.uniforms.uTopColor.value.set(newConfig.sky.topColor);
          this.waterMaterial?.uniforms.uSkyTopColor.value.set(newConfig.sky.topColor);
          this.canalWaterMaterial?.uniforms.uSkyTopColor.value.set(newConfig.sky.topColor);
          if (this.currentConfig?.sky) this.currentConfig.sky.topColor = newConfig.sky.topColor;
        }
        if (newConfig.sky.bottomColor && typeof newConfig.sky.bottomColor === 'string') {
          this.skyMaterial?.uniforms.uBottomColor.value.set(newConfig.sky.bottomColor);
          if (this.currentConfig?.sky) this.currentConfig.sky.bottomColor = newConfig.sky.bottomColor;
        }
        if (newConfig.sky.horizonColor && typeof newConfig.sky.horizonColor === 'string') {
          this.skyMaterial?.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
          this.cloudSeaMaterial?.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
          this.cloudBillowMaterial?.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
          this.waterMaterial?.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
          this.canalWaterMaterial?.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
          if (this.currentConfig?.sky) this.currentConfig.sky.horizonColor = newConfig.sky.horizonColor;
        }
        if (typeof newConfig.sky.swirlSpeed === 'number' && Number.isFinite(newConfig.sky.swirlSpeed)) {
          if (this.skyMaterial) this.skyMaterial.uniforms.uSwirlSpeed.value = newConfig.sky.swirlSpeed;
          for (const mat of this.rainbowMaterials) mat.uniforms.uSwirlSpeed.value = newConfig.sky.swirlSpeed;
          if (this.currentConfig?.sky) this.currentConfig.sky.swirlSpeed = newConfig.sky.swirlSpeed;
        }
        if (typeof newConfig.sky.cloudSpeed === 'number' && Number.isFinite(newConfig.sky.cloudSpeed)) {
          if (this.skyMaterial) this.skyMaterial.uniforms.uCloudSpeed.value = newConfig.sky.cloudSpeed;
          if (this.cloudSeaMaterial) this.cloudSeaMaterial.uniforms.uCloudSpeed.value = newConfig.sky.cloudSpeed;
          if (this.cloudBillowMaterial) this.cloudBillowMaterial.uniforms.uCloudSpeed.value = newConfig.sky.cloudSpeed;
          if (this.currentConfig?.sky) this.currentConfig.sky.cloudSpeed = newConfig.sky.cloudSpeed;
        }
        if (typeof newConfig.sky.moonGlow === 'number' && Number.isFinite(newConfig.sky.moonGlow)) {
          if (this.skyMaterial) this.skyMaterial.uniforms.uSunGlow.value = newConfig.sky.moonGlow;
          if (this.godRayMaterial) this.godRayMaterial.uniforms.uRadiance.value = newConfig.sky.moonGlow;
          if (this.lanternOrbMaterial) this.lanternOrbMaterial.uniforms.uRadiance.value = newConfig.sky.moonGlow;
          for (const mat of this.rainbowMaterials) mat.uniforms.uRadiance.value = newConfig.sky.moonGlow;
          if (this.currentConfig?.sky) this.currentConfig.sky.moonGlow = newConfig.sky.moonGlow;
        }
      }
    }

    if (newConfig.wind) {
      if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
        if (this.grassMaterial) this.grassMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.cloverMaterial) this.cloverMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.flowerMaterial) this.flowerMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.sakuraBarkUniforms) this.sakuraBarkUniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.sakuraFoliageUniforms) this.sakuraFoliageUniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.oliveFoliageUniforms) this.oliveFoliageUniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.hangingVineMaterial) this.hangingVineMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.petalsMaterial) this.petalsMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.currentConfig?.wind) this.currentConfig.wind.speed = newConfig.wind.speed;
      }
      if (typeof newConfig.wind.swayIntensity === 'number' && Number.isFinite(newConfig.wind.swayIntensity)) {
        if (this.grassMaterial) this.grassMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.cloverMaterial) this.cloverMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity * 0.55;
        if (this.flowerMaterial) this.flowerMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.sakuraBarkUniforms) this.sakuraBarkUniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.sakuraFoliageUniforms) this.sakuraFoliageUniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.oliveFoliageUniforms) this.oliveFoliageUniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.hangingVineMaterial) this.hangingVineMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.currentConfig?.wind) this.currentConfig.wind.swayIntensity = newConfig.wind.swayIntensity;
      }
      if (typeof newConfig.wind.gustiness === 'number' && Number.isFinite(newConfig.wind.gustiness)) {
        if (this.grassMaterial) this.grassMaterial.uniforms.uGustiness.value = newConfig.wind.gustiness;
        if (this.cloverMaterial) this.cloverMaterial.uniforms.uGustiness.value = newConfig.wind.gustiness;
        if (this.flowerMaterial) this.flowerMaterial.uniforms.uGustiness.value = newConfig.wind.gustiness;
        if (this.currentConfig?.wind) this.currentConfig.wind.gustiness = newConfig.wind.gustiness;
      }
      if (newConfig.wind.direction && Array.isArray(newConfig.wind.direction)) {
        const dx = newConfig.wind.direction[0];
        const dz = newConfig.wind.direction[2] ?? newConfig.wind.direction[1] ?? 0.45;
        this.grassMaterial?.uniforms.uWindDirection.value.set(dx, dz).normalize();
        this.cloverMaterial?.uniforms.uWindDirection.value.set(dx, dz).normalize();
        this.flowerMaterial?.uniforms.uWindDirection.value.set(dx, dz).normalize();
        if (this.currentConfig?.wind) {
          this.currentConfig.wind.direction = newConfig.wind.direction as [number, number, number];
        }
      }
    }

    if (!isInitialHydration && newConfig.lighting) {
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
        if (Array.isArray(newConfig.lighting.directional.position)) {
          const [sx, sy, sz] = newConfig.lighting.directional.position;
          this.directionalLight.position.set(sx, sy, sz);
          const sunDir = new THREE.Vector3(sx, sy, sz).normalize();
          if (this.sakuraFoliageUniforms) {
            this.sakuraFoliageUniforms.uSunDirection.value.copy(sunDir);
          }
          if (this.oliveFoliageUniforms) {
            this.oliveFoliageUniforms.uSunDirection.value.copy(sunDir);
          }
          const mats = [
            this.skyMaterial,
            this.cloudSeaMaterial,
            this.cloudBillowMaterial,
            this.horizonSilhouetteMaterial,
            this.waterMaterial,
            this.canalWaterMaterial,
            this.waterfallMaterial,
            this.grassMaterial,
            this.cloverMaterial,
            this.flowerMaterial,
            this.hangingVineMaterial,
            this.celestialHandles?.photorealCloudMat,
            this.celestialHandles?.fountainJetMat
          ];
          for (const mat of mats) {
            if (mat?.uniforms?.uSunDirection) {
              mat.uniforms.uSunDirection.value.copy(sunDir);
            }
          }
          if (this.volumetricCloudDome) {
            this.volumetricCloudDome.update(this.lastElapsedTime, sunDir);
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
      (window as unknown as { __currentUserRole?: string }).__currentUserRole === 'creator' &&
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

  public setAtmosphereState(state: Partial<{ timeOfDay: number; weather: WeatherMode }>): void { return setAtmosphereStateImpl.call(this, state); }

  public getGroundHeight(x: number, z: number): number {
    return getParadiseHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? 0;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 28.5;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 2.45;
    const lookAt = this.currentConfig?.camera?.lookAt ?? [0, 4.3, 2.0];

    return {
      position: new THREE.Vector3(x, groundY + heightOffset, z),
      lookAt: new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2])
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = Math.max(this.currentConfig?.camera?.wanderRadius ?? 120, 120);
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
        name: 'Marble Sanctuary',
        position: new THREE.Vector3(0.0, this.getGroundHeight(0.0, -2.5) + 2.1, -2.5),
        dwellTime: 10.0
      },
      {
        name: 'Cloud Sea Cliff',
        position: new THREE.Vector3(31.5, this.getGroundHeight(31.5, -14.5) + 2.3, -14.5),
        dwellTime: 10.0
      },
      {
        name: 'Blossom Garden',
        position: new THREE.Vector3(-22.0, this.getGroundHeight(-22.0, 6.0) + 2.1, 6.0),
        dwellTime: 9.0
      },
      {
        name: 'Rainbow Vista',
        position: new THREE.Vector3(-14.0, this.getGroundHeight(-14.0, 24.0) + 2.4, 24.0),
        dwellTime: 11.0
      },
      {
        name: 'East Colonnade Pavilion',
        position: new THREE.Vector3(44.0, this.getGroundHeight(44.0, -10.0) + 2.4, -10.0),
        dwellTime: 10.0
      },
      {
        name: 'West Celestial Bridge',
        position: new THREE.Vector3(-37.0, this.getGroundHeight(-37.0, -10.0) + 2.5, -10.0),
        dwellTime: 10.0
      },
      {
        name: 'Far East Sakura Sanctuary',
        position: new THREE.Vector3(78.0, this.getGroundHeight(78.0, -10.0) + 2.4, -10.0),
        dwellTime: 10.0
      },
      {
        name: 'Far West Blossom Pavilion',
        position: new THREE.Vector3(-78.0, this.getGroundHeight(-78.0, -10.0) + 2.4, -10.0),
        dwellTime: 10.0
      },
      {
        name: 'South Sky-Harbor Lotus Pool',
        position: new THREE.Vector3(0.0, this.getGroundHeight(0.0, 66.0) + 2.4, 66.0),
        dwellTime: 10.0
      },
      {
        name: 'North Celestial Lotus Sanctuary',
        position: new THREE.Vector3(0.0, this.getGroundHeight(0.0, -68.5) + 2.4, -68.5),
        dwellTime: 10.0
      }
    ];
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
    if (this.waterReflectRenderTarget) {
      this.waterReflectRenderTarget.dispose();
      this.waterReflectRenderTarget = null;
    }
    this.reflectionWaterMeshes = [];
    this.reflectionHideMeshes = [];
    this.treePitLocations = [];
    if (this.scene) {
      this.scene.environment = null;
      this.scene.background = null;
    }

    this.volumetricCloudDome?.dispose();
    this.volumetricCloudDome = null;
    this.dovesSystem?.dispose();
    this.dovesSystem = null;
    this.swirlingPetalsSystem?.dispose();
    this.swirlingPetalsSystem = null;
    this.weatherSystem?.dispose();
    this.weatherSystem = null;
    this.celestialHandles = null;

    ThreeResourceDisposer.disposeHierarchy(this.scene);

    for (const set of this.pbrSets) {
      disposePbrTextureSet(set);
    }
    this.pbrSets = [];

    for (const tex of this.createdTextures) {
      tex.dispose();
    }
    this.createdTextures = [];

    for (const mat of this.extraMaterials) {
      mat.dispose();
    }
    this.extraMaterials = [];

    this.skyMaterial = null;
    this.rainbowMaterials = [];
    this.godRayMaterial = null;
    this.cloudSeaMaterial = null;
    this.cloudBillowMaterial = null;
    this.groundMaterial = null;
    this.groundUniforms = null;
    this.graniteCliffMaterial = null;
    this.isletTurfCapMaterial = null;
    this.carraraMarbleMaterial = null;
    this.polishedGoldMaterial = null;
    this.gildedBronzeMaterial = null;
    this.medallionMaterial = null;
    this.lanternOrbMaterial = null;
    this.waterMaterial = null;
    this.canalWaterMaterial = null;
    this.brazierFlameMaterial = null;
    this.brazierEmberMaterial = null;
    this.brazierBounceMaterial = null;
    this.horizonSilhouetteMaterial = null;
    this.armillaryPivot = null;
    this.waterfallMaterial = null;
    this.sprayMaterial = null;
    this.mistPoolMaterial = null;
    this.hangingVineMaterial = null;
    this.floatingWaterPetalsMaterial = null;
    this.sakuraBarkMaterial = null;
    this.sakuraBarkUniforms = null;
    this.sakuraFoliageMaterial = null;
    this.sakuraFoliageUniforms = null;
    this.oliveFoliageMaterial = null;
    this.oliveFoliageUniforms = null;
    this.oliveFoliageDepthMaterial = null;
    this.grassMaterial = null;
    this.cloverMaterial = null;
    this.flowerMaterial = null;
    this.petalsMaterial = null;
    this.motesMaterial = null;

    this.lanternOrbsMesh = null;
    this.lanternTransforms = [];
    this.isletConfigs = [];
    this.ambientLight = null;
    this.directionalLight = null;
    this.hemiLight = null;
    this.sanctuaryPointLight = null;
    this.brazierPointLights = [];
    this.flowerUrnLocations = [];
    this.lastDeltaTime = 0.016;
    this.lastElapsedTime = 0.0;

    this.isInitialized = false;
  }
}
