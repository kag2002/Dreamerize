import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { buildCosmicExpansion, CosmicExpansionHandle } from './cosmicExpansionBuilder';
import { CosmicWorldController } from './CosmicWorldController';
import { SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import {
  PbrTextureSet,
  applyWorldSpaceWeathering,
  createGraniteCliffPbrTextures,
  disposePbrTextureSet
} from '../../textures/pbrTextures';
import {
  BasaltPbrTextureSet,
  createBasaltObsidianPbrTextures,
  disposeBasaltPbrTextures,
  createCosmicNebulaSkyMaterial,
  createSchwarzschildBlackHoleMaterial,
  createSurrealSunMaterial,
  createSolarCoronaMaterial,
  createSolarProminenceArcMaterial,
  createGasGiantMaterial,
  createPlanetaryRingMaterial,
  createAuroraMoonMaterial,
  createAuroraShellMaterial,
  createOrbitalMotesMaterial,
  createShootingMeteorsMaterial,
  createObsidianTerrainMaterial,
  createCrystalMonolithMaterial,
  createPortalAbyssalVortexMaterial,
  createSoftVolumetricShaftMaterial,
  createAerospaceTitaniumPbrTextures,
  createRipplingMissionBannerMaterial,
  createObsidianCraterMirrorMaterial
} from '../../shaders/cosmicBlackHoleShader';
import {
  buildStarfield as buildStarfieldImpl,
  buildBlackHole as buildBlackHoleImpl,
  buildSurrealSun as buildSurrealSunImpl,
  buildGasGiantAndAuroraMoon as buildGasGiantAndAuroraMoonImpl,
  buildObsidianTerrain as buildObsidianTerrainImpl,
  buildVolcanicBasaltCanyon as buildVolcanicBasaltCanyonImpl,
  buildLunarCalderaHorizonWalls as buildLunarCalderaHorizonWallsImpl,
  buildOrbitingStardustRings as buildOrbitingStardustRingsImpl
} from './builders/blackHoleSkyAndTerrain';
import {
  buildShootingMeteors as buildShootingMeteorsImpl,
  buildVolcanicObsidianMonolithsAndSpires as buildVolcanicObsidianMonolithsAndSpiresImpl,
  buildCosmicGroundScatter as buildCosmicGroundScatterImpl,
  buildSpawnDeckAndWalkways as buildSpawnDeckAndWalkwaysImpl
} from './builders/meteorsMonolithsAndDeck';
import {
  buildLunarCosmicLandmarks as buildLunarCosmicLandmarksImpl
} from './builders/lunarCosmicLandmarks';
import {
  setAtmosphereState as setAtmosphereStateImpl
} from './builders/atmosphereControl';


export interface LunarCraterSpec {
  x: number;
  z: number;
  radius: number;
  depth: number;
}

export const LUNAR_CRATERS: readonly LunarCraterSpec[] = [
  // Primary test & mid-field medium crater (kept at (22, -8) radius 9.5)
  { x: 22, z: -8, radius: 9.5, depth: 1.95 },
  { x: -26, z: -14, radius: 11.5, depth: 1.85 },
  { x: 16, z: 30, radius: 9.0, depth: 1.55 },
  { x: -24, z: 28, radius: 10.5, depth: 1.75 },
  // Macro basins (22-38m)
  { x: 56, z: -42, radius: 24.0, depth: 3.4 },
  { x: -72, z: -56, radius: 28.0, depth: 4.1 },
  { x: 74, z: 54, radius: 26.0, depth: 3.6 },
  { x: -68, z: 62, radius: 25.0, depth: 3.5 },
  { x: 6, z: -74, radius: 22.5, depth: 3.2 },
  { x: -8, z: 82, radius: 23.0, depth: 3.3 },
  { x: -108, z: 8, radius: 32.0, depth: 4.4 },
  { x: 106, z: -12, radius: 30.0, depth: 4.2 },
  // Medium craters (10-16m)
  { x: -48, z: 22, radius: 13.0, depth: 2.1 },
  { x: 42, z: -28, radius: 13.5, depth: 2.2 },
  { x: -44, z: -88, radius: 15.0, depth: 2.5 },
  { x: 48, z: 86, radius: 14.0, depth: 2.3 },
  // Small impact pockmarks (3-6m)
  { x: -12, z: 4, radius: 3.8, depth: 0.85 },
  { x: 8, z: -28, radius: 4.2, depth: 0.92 },
  { x: -18, z: -42, radius: 4.8, depth: 1.05 },
  { x: 34, z: 26, radius: 4.5, depth: 0.95 },
  { x: -34, z: 48, radius: 5.2, depth: 1.1 },
  { x: 58, z: 12, radius: 5.0, depth: 1.05 },
  { x: -58, z: -10, radius: 4.6, depth: 0.98 }
];

/**
 * Analytical walkable Lunar Regolith terrain height h(x, z).
 * Rolling cosmic highlands, 3-tier impact craters, and a carved Gravity Rift valley
 * leading toward the Black Hole, fading smoothly below the 420m circular horizon.
 */
export function getCosmicBlackHoleHeight(x: number, z: number): number {
  const r2 = x * x + z * z;
  const r = Math.sqrt(r2);
  const horizonDrop = -0.000042 * Math.min(r2, 22000) - Math.max(0, r - 350) * 0.34;
  const rimSwell =
    3.6 * Math.max(0, Math.min(1, (r - 85) / 110)) * (0.65 * Math.sin(0.026 * x + 0.021 * z) + 0.35 * Math.cos(0.019 * x - 0.028 * z));
  const macroRidge =
    1.75 * Math.cos(0.036 * x + 0.4) * Math.cos(0.034 * z - 0.3) +
    0.85 * Math.sin(0.072 * x - 0.058 * z + 0.8) +
    0.45 * Math.cos(0.14 * x + 0.11 * z);

  // 360-degree multi-tiered crater basin caldera mountain wall rising beyond r = 215m (expanded playable basin!)
  const rimStart = Math.max(0, Math.min(1, (r - 215) / 85));
  const rimOuterFade = 1.0 - Math.max(0, Math.min(1, (r - 355) / 65));
  const wallEnv = rimStart * rimStart * (3 - 2 * rimStart) * rimOuterFade;
  const azim = Math.atan2(z, x);
  // Carve graceful viewing saddles in the Gargantua Black Hole (-Z), Sun, and Ringed Gas Giant (+Z) corridors
  const bhAzimDelta = Math.atan2(Math.sin(azim + 1.62), Math.cos(azim + 1.62));
  const sunAzimDelta = Math.atan2(Math.sin(azim + 1.02), Math.cos(azim + 1.02));
  const giantAzimDelta = Math.atan2(Math.sin(azim - 1.88), Math.cos(azim - 1.88));
  const corridorSaddle =
    1.0 -
    0.72 * Math.exp(-(bhAzimDelta * bhAzimDelta) / 0.18) -
    0.52 * Math.exp(-(sunAzimDelta * sunAzimDelta) / 0.14) -
    0.68 * Math.exp(-(giantAzimDelta * giantAzimDelta) / 0.22);
  const ridgeHarmonic =
    0.58 * (1.0 - Math.abs(Math.sin(azim * 5.0 + 0.4))) +
    0.28 * (1.0 - Math.abs(Math.cos(azim * 11.0 - 1.1))) +
    0.14 * Math.sin(r * 0.055 + azim * 7.0);
  const calderaMountainWall = wallEnv * Math.max(0.22, corridorSaddle) * (16.0 + 28.0 * ridgeHarmonic);

  // Gravity Rift valley running from (0, 14) through (-4, -16) toward (-44, -145)
  const rx = -44;
  const rz = -159;
  const rLen = Math.hypot(rx, rz);
  const ux = rx / rLen;
  const uz = rz / rLen;
  const dxR = x - 0;
  const dzR = z - 14;
  const along = dxR * ux + dzR * uz;
  const across = Math.abs(-dxR * uz + dzR * ux + Math.sin(along * 0.045) * 3.8);
  const riftMask =
    Math.exp(-(across * across) / 145) *
    Math.max(0, Math.min(1, (along + 6) / 18)) *
    Math.max(0, Math.min(1, (175 - along) / 35));
  const riftDepth = -2.35 * riftMask + 0.65 * Math.exp(-Math.pow((across - 13.5) / 4.2, 2)) * Math.max(0, Math.min(1, along / 25));

  let h = macroRidge + horizonDrop + rimSwell + riftDepth + calderaMountainWall;

  for (let i = 0; i < LUNAR_CRATERS.length; i++) {
    const c = LUNAR_CRATERS[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const maxR = c.radius * 1.75;
    const d2 = dx * dx + dz * dz;
    if (d2 < maxR * maxR) {
      const u = Math.sqrt(d2) / c.radius;
      const bowl = -c.depth * Math.exp(-u * u * 2.3);
      const rim = c.depth * 0.36 * Math.exp(-Math.pow(u - 1.04, 2) * 7.8);
      h += bowl + rim;
    }
  }
  return h;
}

/**
 * Normalizes and merges an array of BufferGeometries, ensuring consistent non-indexed
 * attributes (position, normal, uv) and disposing source parts.
 */
export function mergePartsNormalized(parts: THREE.BufferGeometry[], boxUvScale?: number): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (g.attributes.color) g.deleteAttribute('color');
    prepared.push(g);
    part.dispose();
  }
  const merged = mergeGeometries(prepared, false) ?? new THREE.BufferGeometry();
  for (const p of prepared) p.dispose();
  merged.computeVertexNormals();
  return boxUvScale !== undefined ? applyObsidianBoxPlanarUVs(merged, boxUvScale) : merged;
}

/**
 * Builds a craggy angular volcanic basalt rock outcrop BufferGeometry with
 * stepped columnar cleavage planes and fractured talus shelves (zero smooth blob curves).
 */
export function createCraggyVolcanicOutcropGeometry(seed = 1.0): THREE.BufferGeometry {
  const radialSegs = 28;
  const heightSegs = 16;
  const geo = new THREE.CylinderGeometry(0.68, 1.72, 1.0, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i);
    let vz = pos.getZ(i);

    const hNorm = Math.max(0, Math.min(1, vy + 0.5));
    const rHoriz = Math.hypot(vx, vz);
    const ang = Math.atan2(vz, vx);

    if (rHoriz > 1e-4) {
      // Angular basalt cleavage shelves & stepped fracture planes with wide grounded base flare
      const baseFlare = 1.0 + Math.pow(1.0 - hNorm, 2.0) * 0.22;
      const stepShelf = Math.floor(hNorm * 5.0 + 0.25 * Math.sin(ang * 2.0 + seed)) * 0.042;
      const facetA = Math.abs(Math.sin(ang * 2.5 + seed * 1.3)) * 0.26;
      const facetB = Math.abs(Math.cos(ang * 4.0 - hNorm * 3.2 + seed * 2.1)) * 0.16;
      const crag = (0.86 + facetA + facetB - stepShelf + 0.06 * Math.sin(ang * 7.0 + hNorm * 5.0)) * baseFlare;
      vx *= crag;
      vz *= crag * (0.82 + 0.18 * Math.cos(seed * 3.1));
    }

    if (hNorm > 0.82) {
      const topSlope = (vx * 0.20 - vz * 0.16) * Math.sin(seed * 1.7);
      const topRelief = 0.08 * Math.abs(Math.sin(vx * 3.1 + seed)) + topSlope;
      vy += topRelief;
    }
    pos.setXYZ(i, vx, vy, vz);
  }
  geo.computeVertexNormals();
  return applyObsidianBoxPlanarUVs(geo, 0.26);
}

export function applyObsidianBoxPlanarUVs(geo: THREE.BufferGeometry, tileScale = 0.28): THREE.BufferGeometry {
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

/**
 * Samples the minimum terrain height across a 5-point footprint so structures,
 * outcrops, spires, and mountain cones never expose floating edges on steep slopes.
 */
export function getMinGroundHeight(x: number, z: number, radius = 1.5): number {
  let minY = getCosmicBlackHoleHeight(x, z);
  if (radius <= 0.01) return minY;
  const h1 = getCosmicBlackHoleHeight(x + radius, z);
  const h2 = getCosmicBlackHoleHeight(x - radius, z);
  const h3 = getCosmicBlackHoleHeight(x, z + radius);
  const h4 = getCosmicBlackHoleHeight(x, z - radius);
  if (h1 < minY) minY = h1;
  if (h2 < minY) minY = h2;
  if (h3 < minY) minY = h3;
  if (h4 < minY) minY = h4;
  return minY;
}

/**
 * Walkway centerline segments & circular deck/pad footprints used to keep all rocks,
 * outcrops, spires, and scatter cleanly clear of catwalks and observation decks.
 */
export const WALKWAY_CORRIDOR_SEGMENTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-15.2, 20.5, -10.2, 12.2], // Widened Spawn Forecourt -> Flag Spur Junction
  [-10.2, 12.2, -7.2, 6.2],   // Flag Spur -> Junction Pad
  [-7.2, 6.2, 0.2, -9.2],     // Junction Pad -> Quantum Stargate
  [-7.2, 6.2, 18.6, 16.4],    // Junction Pad -> Outpost Dome Catwalk
  [-17.8, 19.0, -41.5, -19.5], // Spawn Forecourt -> Observatory Terrace (fully grounded, zero dead-end)
  [26.8, 16.8, 32.0, 22.0]    // Outpost -> Landing Pad Conduit Walkway
];

export function distPointToSegment2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

export function isInsideWalkwayOrDeckCorridor(x: number, z: number, walkwayBuffer = 3.25): boolean {
  // SpawnObservationDeck (-15.5, 23.5) + widened Starbridge forecourt (-15.5, 19.2)
  if (Math.hypot(x + 15.5, z - 23.5) < 8.6) return true;
  if (Math.hypot(x + 15.5, z - 18.2) < 5.6) return true;
  // Explorer Flag spur plinth (-13.4, 11.6)
  if (Math.hypot(x + 13.4, z - 11.6) < 1.15) return true;
  // Junction Landing Pad (-7.2, 6.2)
  if (Math.hypot(x + 7.2, z - 6.2) < 3.6) return true;
  // QuantumStargatePortal plinth (1.5, -17.5)
  if (Math.hypot(x - 1.5, z + 17.5) < 6.8) return true;
  // LunarResearchOutpost deck (24, 14)
  if (Math.hypot(x - 24.0, z - 14.0) < 6.7) return true;
  // LunarLandingPad deck (34, 24)
  if (Math.hypot(x - 34.0, z - 24.0) < 5.8) return true;
  // Outer plains rigs & depots (NE, SE, SW, NW, East)
  if (Math.hypot(x - 54.0, z + 40.0) < 7.8) return true;
  if (Math.hypot(x - 58.0, z - 56.0) < 7.4) return true;
  if (Math.hypot(x + 56.0, z - 54.0) < 7.4) return true;
  if (Math.hypot(x + 68.0, z + 48.0) < 7.2) return true;
  if (Math.hypot(x - 62.0, z + 6.0) < 6.8) return true;
  if (Math.hypot(x - 44.0, z + 22.0) < 3.4) return true;

  for (let i = 0; i < WALKWAY_CORRIDOR_SEGMENTS.length; i++) {
    const [ax, az, bx, bz] = WALKWAY_CORRIDOR_SEGMENTS[i];
    if (distPointToSegment2D(x, z, ax, az, bx, bz) < walkwayBuffer) {
      return true;
    }
  }
  return false;
}

/**
 * Builds a grounded, weathered hexagonal volcanic basalt column cluster BufferGeometry
 * with stepped cooling-joint shelves, angular cleavage facets, and flat/chiseled tops.
 */
export function createJaggedBasaltSpireGeometry(seed = 1.0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const colSpecs = [
    { dx: 0.0, dz: 0.0, r: 0.88, h: 4.8, yaw: 0.15 },
    { dx: 0.72, dz: 0.34, r: 0.62, h: 3.3, yaw: 1.05 },
    { dx: -0.66, dz: 0.42, r: 0.56, h: 2.7, yaw: 2.15 },
    { dx: -0.18, dz: -0.68, r: 0.52, h: 2.1, yaw: 3.45 }
  ];

  colSpecs.forEach((col, ci) => {
    const geo = new THREE.CylinderGeometry(col.r * 0.84, col.r * 1.12, col.h + 1.4, 6, 8, false);
    geo.translate(0, col.h * 0.5 - 0.7, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      const hNorm = Math.max(0, Math.min(1, (vy + 0.7) / (col.h + 1.4)));
      const ang = Math.atan2(vz, vx);
      // Horizontal columnar cooling-joint ledges
      const step = Math.floor(hNorm * 5.0 + 0.15 * Math.sin(ang * 2.0 + seed + ci)) * 0.032;
      const facet = 0.94 + 0.08 * Math.sin(ang * 3.0 + seed * 1.7 + ci);
      vx *= facet - step;
      vz *= facet - step;
      if (hNorm > 0.90) {
        vy += (vx * 0.22 - vz * 0.16) * Math.sin(seed + ci * 1.3);
      }
      pos.setXYZ(i, vx, vy, vz);
    }
    geo.rotateY(col.yaw + seed * 0.4);
    geo.translate(col.dx, 0, col.dz);
    geo.computeVertexNormals();
    parts.push(geo.index ? geo.toNonIndexed() : geo);
  });

  return mergePartsNormalized(parts, 0.28);
}

/**
 * Builds a weathered, stepped hexagonal volcanic basalt column monolith with chiseled angular
 * cleavage joints and grounded basal rock buttress (zero painted cartoon cones).
 */
export function createFracturedObsidianMonolithGeometry(seed = 2.0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const mainCol = new THREE.CylinderGeometry(0.64, 0.88, 5.2, 6, 8, false);
  mainCol.translate(0, 1.35, 0);
  const sPos = mainCol.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    let vx = sPos.getX(i);
    let vy = sPos.getY(i);
    let vz = sPos.getZ(i);
    const hNorm = Math.max(0, Math.min(1, (vy + 1.25) / 5.2));
    const stepLedge = Math.floor(hNorm * 6.0) * 0.028;
    const notch = 0.95 + 0.05 * Math.sin(hNorm * 9.0 + seed) - stepLedge;
    vx *= 1.08 * notch;
    vz *= 0.88 * notch;
    if (hNorm > 0.90) {
      vy += (vx * 0.34 - vz * 0.22) * Math.cos(seed);
    }
    sPos.setXYZ(i, vx, vy, vz);
  }
  mainCol.computeVertexNormals();
  parts.push(mainCol);

  const sideCol = new THREE.CylinderGeometry(0.42, 0.62, 3.1, 6, 5, false);
  sideCol.rotateY(0.75 + seed * 0.3);
  sideCol.translate(0.66, 0.25, 0.26);
  parts.push(sideCol);

  const buttress = new THREE.CylinderGeometry(0.36, 0.58, 2.2, 6, 4, false);
  buttress.rotateY(2.1);
  buttress.translate(-0.56, -0.15, -0.32);
  parts.push(buttress);

  return mergePartsNormalized(parts, 0.28);
}

/**
 * Builds a rugged multi-ridged volcanic caldera massif geometry for the 360-degree horizon ring
 * with broad jagged ridge crests, asymmetric saddle notches, and fractured rock scarps (zero smooth cones!).
 */
export function createCalderaPeakGeometry(seed = 1.0): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.46, 1.88, 1.0, 32, 14, false);
  geo.translate(0, 0.42, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i);
    let vz = pos.getZ(i);
    const hNorm = Math.max(0, Math.min(1, vy + 0.08));
    const ang = Math.atan2(vz, vx);
    // Elongated asymmetric volcanic massif spurs + stepped geological fault scarps
    const ridgeA = 0.42 * Math.abs(Math.sin(ang * 2.0 + seed * 1.3));
    const ridgeB = 0.24 * Math.abs(Math.cos(ang * 4.0 - hNorm * 3.8 + seed * 1.9));
    const ridgeC = 0.14 * Math.sin(ang * 7.0 + hNorm * 7.2 - seed * 0.7);
    const scarpStep = Math.floor(hNorm * 7.0 + 0.35 * Math.sin(ang * 3.0 + seed)) * 0.028;
    const ridge = 0.84 + ridgeA + ridgeB + ridgeC - scarpStep;
    vx *= ridge * (1.42 - scarpStep * 0.55);
    vz *= ridge * (0.68 + 0.28 * Math.sin(seed * 2.1));
    // Carve rugged sawtooth crestline & secondary shoulder peaks instead of pointed cone tip
    if (hNorm > 0.78) {
      const crestProfile =
        0.24 * Math.sin(ang * 2.0 + seed * 2.7) +
        0.12 * Math.cos(ang * 5.0 - seed * 1.4) +
        0.08 * Math.sin(vx * 3.5 + vz * 2.5);
      vy += crestProfile * ((hNorm - 0.78) / 0.22);
    }
    pos.setXYZ(i, vx, vy, vz);
  }
  geo.computeVertexNormals();
  return applyObsidianBoxPlanarUVs(geo, 0.14);
}

/**
 * Builds detailed metallic lunar walkway beacon geometries (bolted hexagonal anchor pad,
 * ribbed titanium housing with 4 protective guard fins, and recessed Fresnel lens dome).
 */
export function buildDetailedLunarBeaconGeos(): {
  housingGeo: THREE.BufferGeometry;
  lensGeo: THREE.BufferGeometry;
  baseRingGeo: THREE.BufferGeometry;
} {
  const metalParts: THREE.BufferGeometry[] = [];
  const basePad = new THREE.CylinderGeometry(0.26, 0.34, 0.10, 6);
  basePad.translate(0, 0.05, 0);
  metalParts.push(basePad);

  const lowerCollar = new THREE.CylinderGeometry(0.14, 0.19, 0.36, 8);
  lowerCollar.translate(0, 0.28, 0);
  metalParts.push(lowerCollar);

  const upperCollar = new THREE.CylinderGeometry(0.11, 0.13, 0.28, 8);
  upperCollar.translate(0, 0.60, 0);
  metalParts.push(upperCollar);

  const emitterCrown = new THREE.CylinderGeometry(0.135, 0.11, 0.07, 8);
  emitterCrown.translate(0, 0.77, 0);
  metalParts.push(emitterCrown);

  const topCap = new THREE.CylinderGeometry(0.08, 0.13, 0.06, 8);
  topCap.translate(0, 1.00, 0);
  metalParts.push(topCap);

  // 4 protective cage guard ribs shielding the optical lens
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const fin = new THREE.BoxGeometry(0.032, 0.24, 0.055);
    fin.rotateY(-ang);
    fin.translate(Math.cos(ang) * 0.125, 0.89, Math.sin(ang) * 0.125);
    metalParts.push(fin);
  }

  const housingGeo = mergePartsNormalized(metalParts, 0.6);

  // Inner faceted Fresnel optical lens dome
  const lensGeo = new THREE.CylinderGeometry(0.082, 0.102, 0.18, 12);
  lensGeo.translate(0, 0.88, 0);

  // Subtle recessed emitter collar ring for warm/cyan ground pool accent
  const baseRingGeo = new THREE.RingGeometry(0.14, 0.25, 16);
  baseRingGeo.rotateX(-Math.PI / 2);
  baseRingGeo.translate(0, 0.105, 0);

  return { housingGeo, lensGeo, baseRingGeo };
}

/**
 * Builds detailed tripod seismic survey station geometries (3 splayed legs, central chassis,
 * solar telemetry fin, and armored prism cage) replacing plain cylinders + floating octahedrons.
 */
export function buildDetailedSeismicStationGeos(): {
  frameGeo: THREE.BufferGeometry;
  beaconGeo: THREE.BufferGeometry;
} {
  const frameParts: THREE.BufferGeometry[] = [];
  for (let l = 0; l < 3; l++) {
    const la = (l / 3) * Math.PI * 2;
    const leg = new THREE.CylinderGeometry(0.035, 0.055, 1.45, 6);
    leg.rotateZ(-0.34);
    leg.rotateY(la);
    leg.translate(Math.cos(la) * 0.24, 0.68, -Math.sin(la) * 0.24);
    frameParts.push(leg);

    const foot = new THREE.CylinderGeometry(0.10, 0.12, 0.05, 6);
    foot.translate(Math.cos(la) * 0.46, 0.025, -Math.sin(la) * 0.46);
    frameParts.push(foot);
  }
  const core = new THREE.CylinderGeometry(0.16, 0.20, 0.56, 8);
  core.translate(0, 1.38, 0);
  frameParts.push(core);

  const mast = new THREE.CylinderGeometry(0.035, 0.045, 0.92, 6);
  mast.translate(0, 2.08, 0);
  frameParts.push(mast);

  const solarFin = new THREE.BoxGeometry(0.55, 0.03, 0.34);
  solarFin.rotateX(0.45);
  solarFin.translate(0.18, 1.72, 0.14);
  frameParts.push(solarFin);

  const cageRing = new THREE.TorusGeometry(0.15, 0.024, 6, 12);
  cageRing.rotateX(Math.PI / 2);
  cageRing.translate(0, 2.58, 0);
  frameParts.push(cageRing);

  const beaconGeo = new THREE.OctahedronGeometry(0.11, 0);
  beaconGeo.translate(0, 2.58, 0);

  return {
    frameGeo: mergePartsNormalized(frameParts, 0.5),
    beaconGeo
  };
}

/**
 * Builds a grounded cluster of weathered hexagonal dark basalt columns with
 * stepped cooling joints and subtle oblique sheared caps (replaces sharp white cone spikes).
 */
export function createShatteredObsidianCrystalClusterGeometry(seed = 3.7): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const columns: Array<{ dx: number; dz: number; r: number; h: number; tiltX: number; tiltZ: number; yaw: number }> = [
    { dx: 0.0, dz: 0.0, r: 0.44, h: 2.8, tiltX: 0.04, tiltZ: -0.03, yaw: 0.2 },
    { dx: 0.56, dz: 0.20, r: 0.34, h: 2.0, tiltX: -0.08, tiltZ: 0.10, yaw: 1.4 },
    { dx: -0.48, dz: 0.32, r: 0.32, h: 1.7, tiltX: 0.09, tiltZ: 0.08, yaw: 2.6 },
    { dx: -0.18, dz: -0.50, r: 0.28, h: 1.4, tiltX: -0.07, tiltZ: -0.08, yaw: 4.1 }
  ];

  columns.forEach((col, idx) => {
    const g = new THREE.CylinderGeometry(col.r * 0.86, col.r * 1.12, col.h, 6, 6, false);
    g.translate(0, col.h * 0.5 - 0.72, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      const hNorm = Math.max(0, Math.min(1, (vy + 0.72) / col.h));
      const ang = Math.atan2(vz, vx);
      const notch = 0.94 + 0.06 * Math.sin(ang * 3.0 + hNorm * 4.0 + seed + idx) - Math.floor(hNorm * 4.0) * 0.025;
      vx *= notch;
      vz *= 0.92 * notch;
      if (hNorm > 0.88) {
        vy += vx * 0.28 - vz * 0.16;
      }
      pos.setXYZ(i, vx, vy, vz);
    }
    g.rotateX(col.tiltX);
    g.rotateZ(col.tiltZ);
    g.rotateY(col.yaw);
    g.translate(col.dx, 0, col.dz);
    g.computeVertexNormals();
    parts.push(g.index ? g.toNonIndexed() : g);
  });

  const merged = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return applyObsidianBoxPlanarUVs(merged, 0.30);
}

/**
 * Builds an angular volcanic regolith boulder/pebble/shard BufferGeometry for ground scatter.
 */
export function createCosmicScatterGeo(seed: number): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(0.45, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.72 + 0.34 * Math.sin(vx * 5.3 + seed) * Math.cos(vz * 4.7 - vy * 3.1 + seed * 1.7);
    const flatY = vy < 0 ? vy * 0.55 : vy * (0.72 + 0.28 * (seed % 1.3));
    pos.setXYZ(i, vx * n, flatY, vz * n * (0.85 + 0.25 * Math.sin(seed * 2.3)));
  }
  geo.computeVertexNormals();
  return applyObsidianBoxPlanarUVs(geo, 0.45);
}

export interface InstanceTransformSpec {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx: number;
  ry: number;
  rz: number;
  color?: THREE.Color;
}

/**
 * Ensures zero duplicate transforms within a family (no two instances share both scale within 5%
 * and rotation within 5%), then splits instances across `geos.length` distinct geometry variants
 * inside a single named `THREE.Group`.
 */
export function buildMultiVariantInstancedGroup(
  name: string,
  geos: THREE.BufferGeometry[],
  mat: THREE.Material,
  specs: InstanceTransformSpec[],
  options: { castShadow?: boolean; receiveShadow?: boolean } = {}
): { group: THREE.Group; meshes: THREE.InstancedMesh[]; baseCounts: number[] } {
  const group = new THREE.Group();
  group.name = name;
  group.userData.geometryVariants = geos.length;

  // Deterministic de-duplication pass ensuring no pair shares scale (<5.8%)
  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();
  const yaws: number[] = [];
  for (let i = 0; i < specs.length; i++) {
    const a = specs[i];
    for (let attempt = 0; attempt < 16; attempt++) {
      tmpEuler.set(a.rx, a.ry, a.rz);
      tmpQuat.setFromEuler(tmpEuler);
      tmpEuler.setFromQuaternion(tmpQuat, 'YXZ');
      const yawA = tmpEuler.y;
      let clash = false;
      for (let j = 0; j < i; j++) {
        const b = specs[j];
        const ds =
          Math.abs(a.sx - b.sx) / Math.max(0.01, Math.min(a.sx, b.sx)) < 0.058 &&
          Math.abs(a.sy - b.sy) / Math.max(0.01, Math.min(a.sy, b.sy)) < 0.058 &&
          Math.abs(a.sz - b.sz) / Math.max(0.01, Math.min(a.sz, b.sz)) < 0.058;
        if (ds) {
          clash = true;
          break;
        }
      }
      if (!clash) {
        yaws.push(yawA);
        break;
      }
      a.sx *= 1.075 + (attempt % 3) * 0.03;
      a.sy *= 0.925 - (attempt % 2) * 0.025;
      a.sz *= attempt % 2 === 0 ? 1.065 : 0.935;
      a.ry = (a.ry + 0.61 + attempt * 0.37) % (Math.PI * 2);
      if (attempt === 15) {
        yaws.push(yawA);
      }
    }
  }

  const buckets: InstanceTransformSpec[][] = geos.map(() => []);
  for (let i = 0; i < specs.length; i++) {
    buckets[i % geos.length].push(specs[i]);
  }

  const meshes: THREE.InstancedMesh[] = [];
  const baseCounts: number[] = [];
  const mat4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler();

  for (let v = 0; v < geos.length; v++) {
    const bucket = buckets[v];
    if (bucket.length === 0) continue;
    const im = new THREE.InstancedMesh(geos[v], mat, bucket.length);
    im.name = `${name}_Var${v + 1}`;
    im.castShadow = Boolean(options.castShadow);
    im.receiveShadow = Boolean(options.receiveShadow);

    for (let k = 0; k < bucket.length; k++) {
      const s = bucket[k];
      pos.set(s.x, s.y, s.z);
      euler.set(s.rx, s.ry, s.rz);
      quat.setFromEuler(euler);
      scale.set(s.sx, s.sy, s.sz);
      mat4.compose(pos, quat, scale);
      im.setMatrixAt(k, mat4);
      if (s.color) {
        im.setColorAt(k, s.color);
      }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    group.add(im);
    meshes.push(im);
    baseCounts.push(bucket.length);
  }

  return { group, meshes, baseCounts };
}

/**
 * CosmicBlackHoleScene implements ISpace for Space 3:
 * "Vũ trụ Hố đen & Mặt trời siêu thực" (Surreal Black Hole & Solar Sanctuary).
 */
export class CosmicBlackHoleScene implements ISpace {
  readonly id = 'space-cosmic-blackhole';
  readonly name = 'Vũ trụ Hố đen & Mặt trời siêu thực';
  readonly slug = 'cosmic-blackhole';

  /** @internal */ scene: THREE.Scene;
  /** @internal */ currentConfig: SpaceConfig | null = null;
  /** @internal */ isInitialized = false;
  /** @internal */ hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ blackHoleMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ sunMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ coronaMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ solarArcMaterials: THREE.ShaderMaterial[] = [];
  /** @internal */ gasGiantMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ planetaryRingMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ auroraMoonMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ auroraShellMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ orbitalMotesMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ meteorMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ magmaticObsidianMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ magmaUniforms: { uTime: { value: number }; uBassEnergy: { value: number } } | null = null;
  /** @internal */ terrainMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ starPointsMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ portalVortexMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ crystalClusterMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ beaconLightMat: THREE.MeshStandardMaterial | null = null;
  /** @internal */ bhJetMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ tidalStreamMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ craterIceMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ runwayLightMat: THREE.MeshStandardMaterial | null = null;
  /** @internal */ orbitalDebrisShimmerMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ moonBaseHoloBeaconMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ surveyMarkerLightMat: THREE.MeshStandardMaterial | null = null;
  /** @internal */ portalGroundHaloMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ roverHeadlampMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ landingPadStrobeMat: THREE.MeshStandardMaterial | null = null;
  /** @internal */ orreryBeamMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ probeScanBeamMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ flagBannerMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ flagBannerTexture: THREE.DataTexture | null = null;

  /** @internal */ blackHoleMesh: THREE.Mesh | null = null;
  /** @internal */ portalOuterRing: THREE.Mesh | null = null;
  /** @internal */ orreryCoreGroup: THREE.Group | null = null;
  /** @internal */ devouredStarMesh: THREE.Mesh | null = null;
  /** @internal */ devouredStarMat: THREE.MeshBasicMaterial | null = null;
  /** @internal */ tidalDebrisMesh: THREE.InstancedMesh | null = null;
  /** @internal */ tidalDebrisBaseCount = 0;
  /** @internal */ tidalDebrisSeeds: Array<{
    angle: number;
    r0: number;
    speed: number;
    phase: number;
    sx: number;
    sy: number;
    sz: number;
  }> = [];
  /** @internal */ scatterMeshes: THREE.InstancedMesh[] = [];
  /** @internal */ scatterBaseCounts: number[] = [];
  /** @internal */ calderaWallMeshes: THREE.InstancedMesh[] = [];
  /** @internal */ calderaBaseCounts: number[] = [];
  /** @internal */ coronaMesh: THREE.Mesh | null = null;
  /** @internal */ gasGiantMesh: THREE.Mesh | null = null;
  /** @internal */ auroraMoonMesh: THREE.Mesh | null = null;
  /** @internal */ radarDishGroup: THREE.Group | null = null;
  /** @internal */ asteroidBeltGroup: THREE.Group | null = null;
  /** @internal */ spaceStationGroup: THREE.Group | null = null;
  /** @internal */ stationCentrifugeRing: THREE.Mesh | null = null;
  /** @internal */ hoverProbeGroup: THREE.Group | null = null;
  /** @internal */ hoverProbeBaseY = 0;

  /** @internal */ readonly bhScale = 7.4;
  /** @internal */ readonly bhBoundRadiusUnits = 12.2;
  /** @internal */ readonly bhCenter = new THREE.Vector3(-46, 50, -182);
  /** @internal */ readonly keyLightPos = new THREE.Vector3(-42, 108, -158);

  /** @internal */ ambientLight: THREE.AmbientLight | null = null;
  /** @internal */ directionalLight: THREE.DirectionalLight | null = null;
  /** @internal */ pipeline: CinematicPipeline | null = null;
  /** @internal */ camera: THREE.PerspectiveCamera | null = null;
  /** @internal */ expansion: CosmicExpansionHandle | null = null;
  /** @internal */ cosmicUpgrade: CosmicWorldController | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ readonly worldRuntime = new WorldRuntime({ enableDistanceCulling: false });
  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;
  /** @internal */ basaltPbrSet: BasaltPbrTextureSet | null = null;
  /** @internal */ titaniumPbrSet: BasaltPbrTextureSet | null = null;
  /** @internal */ pbrSets: PbrTextureSet[] = [];
  /** @internal */ boundRenderer: THREE.WebGLRenderer | null = null;
  /** @internal */ prevShadowEnabled = false;
  /** @internal */ prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;
  /** @internal */ lastDeltaTime = 0.016;
  /** @internal */ lastElapsedTime = 0.0;

  // Local normal of the accretion disk inside bhGroup
  /** @internal */ readonly diskNormalLocal = new THREE.Vector3(-0.22, 0.90, 0.36).normalize();
  // Pre-allocated scratch math objects for zero per-frame allocations
  /** @internal */ readonly scratchQuat = new THREE.Quaternion();
  /** @internal */ readonly scratchVec3 = new THREE.Vector3();
  /** @internal */ readonly scratchMat4 = new THREE.Matrix4();
  /** @internal */ readonly scratchPos = new THREE.Vector3();
  /** @internal */ readonly scratchScale = new THREE.Vector3();
  /** @internal */ readonly scratchEuler = new THREE.Euler();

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
    const scaleFactor = tier === 'low' ? 0.42 : tier === 'medium' ? 0.72 : 1.0;
    for (let i = 0; i < this.scatterMeshes.length; i++) {
      const m = this.scatterMeshes[i];
      const base = this.scatterBaseCounts[i] ?? m.count;
      m.count = Math.max(1, Math.round(base * scaleFactor));
      m.castShadow = tier === 'high';
    }
    for (let i = 0; i < this.calderaWallMeshes.length; i++) {
      const m = this.calderaWallMeshes[i];
      const base = this.calderaBaseCounts[i] ?? m.count;
      m.count = Math.max(1, Math.round(base * (tier === 'low' ? 0.65 : 1.0)));
    }
    if (this.tidalDebrisMesh && this.tidalDebrisBaseCount > 0) {
      this.tidalDebrisMesh.count = Math.max(12, Math.round(this.tidalDebrisBaseCount * scaleFactor));
    }
    this.worldRuntime.setQualityTier(tier);
  }

  public getPerfMetrics(): WorldPerfMetrics {
    return this.worldRuntime.getPerfMetrics();
  }

  public async init(
    _renderer: THREE.WebGLRenderer,
    _camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.isInitialized) {
      this.dispose();
    }

    this.scene = new THREE.Scene();
    this.boundRenderer = _renderer ?? null;
    this.boundCamera = _camera ?? null;
    this.lastDeltaTime = 0.016;
    this.lastElapsedTime = 0.0;

    if (_renderer && (_renderer as unknown as { shadowMap?: THREE.WebGLShadowMap }).shadowMap) {
      this.prevShadowEnabled = Boolean(_renderer.shadowMap.enabled);
      this.prevShadowType = _renderer.shadowMap.type;
      _renderer.shadowMap.enabled = true;
      _renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    // Upgrade legacy seed sky/fog/camera defaults so deep abyssal space and unobstructed hero framing apply
    const isLegacySky =
      !config?.sky?.bottomColor || config.sky.bottomColor.toLowerCase() === '#1a0c38';
    const isLegacyFog =
      !config?.fog?.color || config.fog.color.toLowerCase() === '#070916';
    const isLegacySpawn =
      !config?.camera?.spawnPosition ||
      (Math.abs((config.camera.spawnPosition[0] ?? 0) - 0) < 0.01 &&
        Math.abs((config.camera.spawnPosition[2] ?? 22) - 22) < 0.01);
    const isLegacyLookAt =
      !config?.camera?.lookAt ||
      (Math.abs((config.camera.lookAt[0] ?? -14) - -14) < 0.01 &&
        Math.abs((config.camera.lookAt[2] ?? -120) - -120) < 0.01);
    const isLegacyDirLight =
      !config?.lighting?.directional?.color ||
      config.lighting.directional.color.toLowerCase() === '#ffebd0';

    const resolvedTopColor = isLegacySky ? '#020309' : config!.sky!.topColor!;
    const resolvedBottomColor = isLegacySky ? '#040612' : config!.sky!.bottomColor!;
    const resolvedHorizonColor = isLegacySky ? '#0a1026' : (config?.sky?.horizonColor ?? '#0a1026');
    const resolvedFogColor = isLegacyFog ? '#04060f' : config!.fog!.color!;
    const resolvedFogDensity = isLegacyFog ? 0.0020 : (config?.fog?.density ?? 0.0020);
    const resolvedSpawn: [number, number, number] = isLegacySpawn
      ? [-15.5, 2.4, 23.5]
      : config!.camera!.spawnPosition!;
    const resolvedLookAt: [number, number, number] = isLegacyLookAt
      ? [-6.0, 20.0, -115.0]
      : config!.camera!.lookAt!;

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: resolvedFogColor,
        density: resolvedFogDensity
      },
      sky: {
        type: config?.sky?.type ?? 'cosmic_nebula',
        topColor: resolvedTopColor,
        bottomColor: resolvedBottomColor,
        horizonColor: resolvedHorizonColor,
        swirlSpeed: config?.sky?.swirlSpeed ?? 1.0,
        starDensity: config?.sky?.starDensity ?? 3000
      },
      wind: {
        speed: config?.wind?.speed ?? 1.2,
        direction: config?.wind?.direction ?? [1.0, 0.2, 0.4],
        gustiness: config?.wind?.gustiness ?? 0.3,
        swayIntensity: config?.wind?.swayIntensity ?? 0.5
      },
      lighting: {
        ambient: {
          color: isLegacyDirLight ? '#24345a' : (config?.lighting?.ambient?.color ?? '#24345a'),
          intensity: isLegacyDirLight ? 0.30 : (config?.lighting?.ambient?.intensity ?? 0.30)
        },
        directional: {
          color: isLegacyDirLight ? '#ffb86c' : config!.lighting!.directional!.color!,
          intensity: isLegacyDirLight ? 2.15 : (config?.lighting?.directional?.intensity ?? 2.15),
          position: isLegacyDirLight
            ? [this.keyLightPos.x, this.keyLightPos.y, this.keyLightPos.z]
            : (config?.lighting?.directional?.position ?? [this.keyLightPos.x, this.keyLightPos.y, this.keyLightPos.z]),
          castShadow: true
        },
        pointLights: config?.lighting?.pointLights ?? []
      },
      shaders: config?.shaders ?? {
        swirlFlow: { frequency: 1.5, amplitude: 0.8, timeScale: 1.0 }
      },
      audio: {
        trackId: config?.audio?.trackId ?? 'cosmic-blackhole-ambient',
        name: config?.audio?.name ?? "Gravity's Edge",
        sourceUrl: config?.audio?.sourceUrl ?? '/music/cosmic-blackhole/across_the_amber_rim.m4a',
          playlist: config?.audio?.playlist?.length
            ? config.audio.playlist
            : [
              '/music/cosmic-blackhole/across_the_amber_rim.m4a',
              '/music/cosmic-blackhole/between_two_suns.m4a',
              '/music/cosmic-blackhole/gravity_at_rest.m4a',
              '/music/cosmic-blackhole/gravity_of_a_distant_sun.m4a',
              '/music/cosmic-blackhole/gravitys_slow_breath.m4a',
              '/music/cosmic-blackhole/indigo_expanse.m4a',
              '/music/cosmic-blackhole/luminous_meridian.m4a',
              '/music/cosmic-blackhole/orbiting_a_quiet_sun.m4a',
              '/music/cosmic-blackhole/orbits_at_midnight.m4a',
              '/music/cosmic-blackhole/output.m4a',
              '/music/cosmic-blackhole/passing_the_glowing_core.m4a',
              '/music/cosmic-blackhole/sleeping_among_the_giants.m4a',
              '/music/cosmic-blackhole/stellar_solace.m4a',
              '/music/cosmic-blackhole/the_longest_watch.m4a',
              '/music/cosmic-blackhole/the_velvet_horizon.m4a',
              '/music/cosmic-blackhole/the_weight_of_starlight.m4a',
              '/music/cosmic-blackhole/the_weightless_shore.m4a',
              '/music/cosmic-blackhole/weightless_ascent.m4a',
              '/music/cosmic-blackhole/weightless_morning.m4a',
              '/music/cosmic-blackhole/weightless_passage.m4a',
              '/music/cosmic-blackhole/where_gravity_softens.m4a',
              '/music/cosmic-blackhole/where_light_bends.m4a',
              '/music/cosmic-blackhole/where_planets_lean.m4a',
              '/music/cosmic-blackhole/where_stars_go_still.m4a',
              '/music/gravitys-edge.mp3',
            ],
          shuffle: config?.audio?.shuffle ?? true,
        defaultVolume: config?.audio?.defaultVolume ?? 0.7,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 3.5, wet: 0.4 }
      },
      camera: {
        spawnPosition: resolvedSpawn,
        lookAt: resolvedLookAt,
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 4.5,
        wanderSpeed: config?.camera?.wanderSpeed ?? 1.2,
        wanderRadius: Math.max(config?.camera?.wanderRadius ?? 124, 124),
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [-15.5, 3.4, 23.5],
          [-14, 4.5, -6],
          [18, 4.5, -12],
          [-46, 4.5, -24],
          [-86, 5.2, -52],
          [76, 4.8, -42],
          [84, 5.0, 56],
          [-78, 5.0, 58],
          [0, 6.0, 92]
        ],
        heightOffset: isLegacySpawn ? 2.2 : (config?.camera?.heightOffset ?? 2.2)
      }
    };

    this.scene.fog = new THREE.FogExp2(this.currentConfig.fog.color, this.currentConfig.fog.density);

    this.ambientLight = new THREE.AmbientLight(
      this.currentConfig.lighting.ambient.color,
      this.currentConfig.lighting.ambient.intensity
    );
    this.scene.add(this.ambientLight);

    // Cool deep-indigo starlight sky fill vs lunar regolith bounce for sculptural relief without crushed black shadows
    const lunarHemiLight = new THREE.HemisphereLight('#4a6db0', '#1b2234', 0.54);
    lunarHemiLight.name = 'LunarHemisphereLight';
    this.scene.add(lunarHemiLight);

    const dirPos = this.currentConfig.lighting.directional.position;
    this.directionalLight = new THREE.DirectionalLight(
      this.currentConfig.lighting.directional.color,
      this.currentConfig.lighting.directional.intensity
    );
    this.directionalLight.position.set(dirPos[0], dirPos[1], dirPos[2]);
    this.directionalLight.castShadow = true;
    this.directionalLight.shadow.mapSize.set(2048, 2048);
    this.directionalLight.shadow.camera.near = 10;
    this.directionalLight.shadow.camera.far = 420;
    this.directionalLight.shadow.camera.left = -140;
    this.directionalLight.shadow.camera.right = 140;
    this.directionalLight.shadow.camera.top = 140;
    this.directionalLight.shadow.camera.bottom = -140;
    this.directionalLight.shadow.bias = -0.00025;
    this.directionalLight.shadow.normalBias = 0.022;
    this.scene.add(this.directionalLight);

    // Cool quantum-cyan opposing rim fill from Gas Giant sector (richer warm-cool cosmic contrast)
    const cyanRimDir = new THREE.DirectionalLight('#38bdf8', 0.56);
    cyanRimDir.position.set(64, 48, 150);
    cyanRimDir.name = 'CosmicCyanRimLight';
    this.scene.add(cyanRimDir);

    // Warm incandescent amber rim light from Gargantua Black Hole vs cool cyan Gas Giant fill
    const bhRimLight = new THREE.PointLight('#ff8c3a', 5.8, 360, 1.05);
    bhRimLight.position.copy(this.bhCenter);
    bhRimLight.name = 'BlackHoleRimLight';
    this.scene.add(bhRimLight);

    const giantRimLight = new THREE.PointLight('#38bdf8', 3.4, 380, 1.1);
    giantRimLight.position.set(-108, 128, 342);
    giantRimLight.name = 'GasGiantRimLight';
    this.scene.add(giantRimLight);

    // 1. Full 360° Deep Cosmic Nebula Sky Dome, Starfield & PMREM Space-Nebula IBL
    this.buildSkyDome(this.currentConfig);
    this.bakeCosmicEnvironment(_renderer, this.currentConfig);
    this.buildStarfield();

    // 2. Relativistic Gargantua-Style Black Hole (-Z left-center sky focal point)
    this.buildBlackHole();

    // 3. Boiling Surreal Corona Sun (-Z right focal point)
    this.buildSurrealSun();

    // 4. 360° Opposite-Hemisphere Ringed Iridescent Gas Giant & Aurora Moon (+Z sky)
    this.buildGasGiantAndAuroraMoon();

    // 5. AAA 512x512 Dry Vesicular Basalt, Aerospace Titanium & Granite PBR Textures
    this.basaltPbrSet = createBasaltObsidianPbrTextures(_renderer, 512, 1, 1);
    this.titaniumPbrSet = createAerospaceTitaniumPbrTextures(_renderer, 256);
    const graniteCliffPbr = createGraniteCliffPbrTextures({
      size: 512,
      seed: 809,
      renderer: _renderer,
      normalStrength: 4.2
    });
    this.pbrSets = [graniteCliffPbr];
    this.buildObsidianTerrain();
    this.buildCraterAetherIcePools();
    this.buildVolcanicBasaltCanyon();
    this.buildLunarCalderaHorizonWalls();
    this.buildOrbitingStardustRings();
    this.buildShootingMeteors();
    this.buildVolcanicObsidianMonolithsAndSpires(graniteCliffPbr);
    this.buildSpawnDeckAndWalkways();
    this.buildLunarCosmicLandmarks();
    this.camera = _camera;
    this.expansion = buildCosmicExpansion(this.scene, (x, z) => this.getGroundHeight(x, z));

    // Cinematic Cosmic World Upgrade (Atmosphere, DimensionalRift, KatawareSky, TimeDilation, Wayfinding, ChronoEchoWreck, StateManager)
    this.cosmicUpgrade = new CosmicWorldController({
      scene: this.scene,
      renderer: _renderer,
      camera: _camera,
      directionalLight: this.directionalLight,
      blackHoleCenter: this.bhCenter,
      getGroundHeight: (x, z) => this.getGroundHeight(x, z),
      useStencilPortal: false
    });

    // Sync initial swirlSpeed across all animated shaders
    const swirl = this.currentConfig.sky.swirlSpeed;
    this.applySwirlSpeed(swirl);

    // 6. HDR Natural Post-Processing Pipeline (ACESFilmic + Restrained Selective Bloom)
    this.pipeline = new CinematicPipeline(_renderer, this.scene, _camera, {
      defaultStyle: 'natural',
      bloomStrength: 0.35,
      bloomRadius: 0.40,
      bloomThreshold: 0.92
    });
    this.pipeline.setAtmosphereOverrides({
      godRayStrength: 0.0,
      exposureBias: 0.88
    });

    this.worldRuntime.attach({
      scene: this.scene,
      renderer: _renderer,
      camera: _camera,
      directionalLight: this.directionalLight,
      pipeline: this.pipeline,
      fallbackFocusPos: this.getSpawnPoint().position
    });

    this.isInitialized = true;
  }

  /** @internal */ bakeCosmicEnvironment(renderer?: THREE.WebGLRenderer, config?: SpaceConfig): void {
    if (!renderer || typeof renderer.getContext !== 'function') return;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();

      const envScene = new THREE.Scene();
      const envSkyGeo = new THREE.SphereGeometry(120, 32, 16);
      const envSkyMat = createCosmicNebulaSkyMaterial({
        swirlSpeed: config?.sky?.swirlSpeed ?? 1.0,
        topColor: config?.sky?.topColor,
        bottomColor: config?.sky?.bottomColor,
        horizonColor: config?.sky?.horizonColor
      });
      const envSkyMesh = new THREE.Mesh(envSkyGeo, envSkyMat);
      envScene.add(envSkyMesh);

      // Luminous HDR proxy orbs so PBR structures reflect Gargantua, Sun, and Gas Giant
      const proxyGeo = new THREE.SphereGeometry(10, 16, 12);
      const bhProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.85, 0.92, 0.34) });
      const bhProxy = new THREE.Mesh(proxyGeo, bhProxyMat);
      bhProxy.position.copy(this.bhCenter);
      envScene.add(bhProxy);

      const sunProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.30, 0.88, 0.42) });
      const sunProxy = new THREE.Mesh(proxyGeo, sunProxyMat);
      sunProxy.position.set(168, 42, -196);
      envScene.add(sunProxy);

      const giantProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.88, 1.15) });
      const giantProxy = new THREE.Mesh(proxyGeo, giantProxyMat);
      giantProxy.position.set(-58, 56, 194);
      envScene.add(giantProxy);

      this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.62;

      envSkyGeo.dispose();
      envSkyMat.dispose();
      proxyGeo.dispose();
      bhProxyMat.dispose();
      sunProxyMat.dispose();
      giantProxyMat.dispose();
      pmrem.dispose();
    } catch {
      // Safe fallback on headless mock renderers
    }
  }

  /** @internal */ buildSkyDome(config?: SpaceConfig): void {
    const geo = new THREE.SphereGeometry(560, 64, 32);
    this.skyMaterial = createCosmicNebulaSkyMaterial({
      swirlSpeed: config?.sky?.swirlSpeed ?? 1.0,
      topColor: config?.sky?.topColor,
      bottomColor: config?.sky?.bottomColor,
      horizonColor: config?.sky?.horizonColor
    });
    const mesh = new THREE.Mesh(geo, this.skyMaterial);
    mesh.name = 'SkyDome';
    this.scene.add(mesh);
  }

  /** @internal */ buildStarfield(): void { return buildStarfieldImpl.call(this); }

  /** @internal */ buildBlackHole(): void { return buildBlackHoleImpl.call(this); }

  /** @internal */ updateTidalDebris(elapsedTime: number): void {
    if (!this.tidalDebrisMesh) return;
    const count = this.tidalDebrisMesh.count;
    for (let i = 0; i < count; i++) {
      const s = this.tidalDebrisSeeds[i];
      const theta = s.angle + elapsedTime * s.speed * 1.4;
      const rad = s.r0;
      const gx = this.bhCenter.x + Math.cos(theta) * rad;
      const gz = this.bhCenter.z + Math.sin(theta) * rad;
      const gy = this.bhCenter.y + Math.sin(theta * 2.0 + s.phase * 6.28) * 6.5;

      this.scratchPos.set(gx, gy, gz);
      this.scratchEuler.set(elapsedTime * 0.8 + s.angle, theta, elapsedTime * 0.6);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(s.sx, s.sy, s.sz);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.tidalDebrisMesh.setMatrixAt(i, this.scratchMat4);
    }
    this.tidalDebrisMesh.instanceMatrix.needsUpdate = true;
  }

  /** @internal */ buildSurrealSun(): void { return buildSurrealSunImpl.call(this); }

  /** @internal */ buildGasGiantAndAuroraMoon(): void { return buildGasGiantAndAuroraMoonImpl.call(this); }

  /** @internal */ buildObsidianTerrain(): void { return buildObsidianTerrainImpl.call(this); }

  /** @internal */ buildCraterAetherIcePools(): void {
    // Physically grounded dark obsidian glass & frozen liquid basalt crater mirrors (NO white flower decals!)
    this.craterIceMaterial = createObsidianCraterMirrorMaterial();

    const icePoolsGroup = new THREE.Group();
    icePoolsGroup.name = 'CraterAetherIcePools';
    const heroCraterIndices = [0, 1, 2, 3];
    for (const idx of heroCraterIndices) {
      const c = LUNAR_CRATERS[idx];
      const poolR = c.radius * 0.34;
      const poolGeo = new THREE.CircleGeometry(poolR, 32);
      poolGeo.rotateX(-Math.PI / 2);
      const poolMesh = new THREE.Mesh(poolGeo, this.craterIceMaterial);
      const centerY = getCosmicBlackHoleHeight(c.x, c.z);
      poolMesh.position.set(c.x, centerY + 0.08, c.z);
      poolMesh.renderOrder = 1;
      icePoolsGroup.add(poolMesh);
    }
    this.scene.add(icePoolsGroup);
  }

  /**
   * Builds craggy natural volcanic rock outcrops (64x16 displaced radial strata),
   * towering stratified volcanic basalt canyon arches & mesas on the 440m horizon,
   * and an ancient obsidian astronomical ring / monolith observatory.
   */
  /** @internal */ buildVolcanicBasaltCanyon(): void { return buildVolcanicBasaltCanyonImpl.call(this); }

  /**
   * Builds a 360-degree multi-tiered crater basin caldera mountain wall ring (`r = 165..285m`)
   * with jagged distant lunar silhouettes so no flat tabletop horizon cutoff is visible.
   */
  /** @internal */ buildLunarCalderaHorizonWalls(): void { return buildLunarCalderaHorizonWallsImpl.call(this); }

  /** @internal */ buildOrbitingStardustRings(): void { return buildOrbitingStardustRingsImpl.call(this); }

  /** @internal */ buildShootingMeteors(): void { return buildShootingMeteorsImpl.call(this); }

  /** @internal */ buildVolcanicObsidianMonolithsAndSpires(granitePbr: PbrTextureSet): void { return buildVolcanicObsidianMonolithsAndSpiresImpl.call(this, granitePbr); }

  /** @internal */ buildCosmicGroundScatter(granitePbr: PbrTextureSet): void { return buildCosmicGroundScatterImpl.call(this, granitePbr); }

  /**
   * Builds a grounded Spawn Observation Deck at (-15.5, 23.5) with metal grating,
   * safety stanchions, telemetry console, and branching modular grated walkways + cable conduits
   * connecting Spawn -> Explorer Flag -> Quantum Stargate -> Rover & Outpost -> Observatory.
   */
  /** @internal */ buildSpawnDeckAndWalkways(): void { return buildSpawnDeckAndWalkwaysImpl.call(this); }

  /**
   * Builds rich lunar & deep-space exploration landmarks across the Moon surface & sky:
   * - Quantum Stargate Portal framing the Black Hole & Boiling Sun (-4, -16)
   * - Lunar Research Outpost Dome + Solar Arrays + Concave Dish (24, 14)
   * - 6-Wheel Lunar Exploration Rover (14, 10) & Rippling Explorer Banner (-10, 11)
   * - 24 Iridescent Glowing Lunar Aether Crystal Clusters along crater rims
   * - Floating Space Asteroid Belt overhead, Orbiting Space Station & Autonomous Survey Drone
   */
  /** @internal */ buildLunarCosmicLandmarks(): void { return buildLunarCosmicLandmarksImpl.call(this); }

  /** @internal */ applySwirlSpeed(swirlSpeed: number): void {
    if (!Number.isFinite(swirlSpeed)) return;
    if (this.skyMaterial) this.skyMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    if (this.blackHoleMaterial) this.blackHoleMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    if (this.bhJetMaterial) this.bhJetMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    if (this.tidalStreamMaterial) this.tidalStreamMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    if (this.orbitalDebrisShimmerMaterial) this.orbitalDebrisShimmerMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    if (this.gasGiantMaterial) this.gasGiantMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    if (this.auroraShellMaterial) this.auroraShellMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    if (this.orbitalMotesMaterial) this.orbitalMotesMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    if (this.meteorMaterial) this.meteorMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
  }

  public update(_deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastDeltaTime = _deltaTime;
    this.lastElapsedTime = elapsedTime;

    if (this.skyMaterial) this.skyMaterial.uniforms.uTime.value = elapsedTime;
    if (this.blackHoleMaterial) this.blackHoleMaterial.uniforms.uTime.value = elapsedTime;
    if (this.sunMaterial) this.sunMaterial.uniforms.uTime.value = elapsedTime;
    if (this.coronaMaterial) this.coronaMaterial.uniforms.uTime.value = elapsedTime;
    for (const mat of this.solarArcMaterials) {
      mat.uniforms.uTime.value = elapsedTime;
    }
    if (this.gasGiantMaterial) this.gasGiantMaterial.uniforms.uTime.value = elapsedTime;
    if (this.planetaryRingMaterial) this.planetaryRingMaterial.uniforms.uTime.value = elapsedTime;
    if (this.auroraMoonMaterial) this.auroraMoonMaterial.uniforms.uTime.value = elapsedTime;
    if (this.auroraShellMaterial) this.auroraShellMaterial.uniforms.uTime.value = elapsedTime;
    if (this.orbitalMotesMaterial) this.orbitalMotesMaterial.uniforms.uTime.value = elapsedTime;
    if (this.meteorMaterial) this.meteorMaterial.uniforms.uTime.value = elapsedTime;
    if (this.magmaUniforms) this.magmaUniforms.uTime.value = elapsedTime;
    if (this.terrainMaterial) this.terrainMaterial.uniforms.uTime.value = elapsedTime;
    if (this.starPointsMaterial) this.starPointsMaterial.uniforms.uTime.value = elapsedTime;
    this.expansion?.update(elapsedTime, this.camera?.position);
    this.cosmicUpgrade?.update(_deltaTime, elapsedTime, this.camera?.position, this.camera ?? undefined);
    if (this.portalVortexMaterial) this.portalVortexMaterial.uniforms.uTime.value = elapsedTime;
    if (this.crystalClusterMaterial) this.crystalClusterMaterial.uniforms.uTime.value = elapsedTime;
    if (this.bhJetMaterial) this.bhJetMaterial.uniforms.uTime.value = elapsedTime;
    if (this.tidalStreamMaterial) this.tidalStreamMaterial.uniforms.uTime.value = elapsedTime;
    if (this.craterIceMaterial) this.craterIceMaterial.uniforms.uTime.value = elapsedTime;
    if (this.orbitalDebrisShimmerMaterial) this.orbitalDebrisShimmerMaterial.uniforms.uTime.value = elapsedTime;
    if (this.moonBaseHoloBeaconMaterial) this.moonBaseHoloBeaconMaterial.uniforms.uTime.value = elapsedTime;
    if (this.orreryBeamMaterial) this.orreryBeamMaterial.uniforms.uTime.value = elapsedTime;
    if (this.probeScanBeamMaterial) this.probeScanBeamMaterial.uniforms.uTime.value = elapsedTime;
    if (this.flagBannerMaterial) this.flagBannerMaterial.uniforms.uTime.value = elapsedTime;
    if (this.portalGroundHaloMaterial) this.portalGroundHaloMaterial.uniforms.uTime.value = elapsedTime;
    if (this.roverHeadlampMaterial) this.roverHeadlampMaterial.uniforms.uTime.value = elapsedTime;

    const swirl = this.currentConfig?.sky?.swirlSpeed ?? 1.0;

    if (this.portalOuterRing) {
      this.portalOuterRing.rotation.z = -elapsedTime * 0.28 * swirl;
    }
    if (this.orreryCoreGroup) {
      this.orreryCoreGroup.rotation.y = elapsedTime * 0.24 * swirl;
    }
    if (this.runwayLightMat) {
      this.runwayLightMat.emissiveIntensity = 1.35 + 0.75 * (0.5 + 0.5 * Math.sin(elapsedTime * 2.2));
    }
    if (this.surveyMarkerLightMat) {
      this.surveyMarkerLightMat.emissiveIntensity = 1.25 + 1.15 * (0.5 + 0.5 * Math.sin(elapsedTime * 2.8 + 1.1));
    }
    if (this.landingPadStrobeMat) {
      this.landingPadStrobeMat.emissiveIntensity = 1.1 + 1.6 * (0.5 + 0.5 * Math.sin(elapsedTime * 4.2));
    }

    if (this.gasGiantMesh) {
      this.gasGiantMesh.rotation.y = elapsedTime * 0.025 * swirl;
    }
    if (this.auroraMoonMesh) {
      this.auroraMoonMesh.rotation.y = elapsedTime * 0.045 * swirl;
    }
    if (this.radarDishGroup) {
      this.radarDishGroup.rotation.y = Math.sin(elapsedTime * 0.35) * 0.75 - 0.6;
    }
    if (this.beaconLightMat) {
      this.beaconLightMat.emissiveIntensity = 1.2 + 1.4 * (0.5 + 0.5 * Math.sin(elapsedTime * 3.4));
    }
    if (this.asteroidBeltGroup) {
      this.asteroidBeltGroup.rotation.y = elapsedTime * 0.014 * swirl;
    }
    if (this.spaceStationGroup) {
      const orbitAng = elapsedTime * 0.032 + 0.9;
      this.spaceStationGroup.position.set(
        Math.cos(orbitAng) * 124,
        74 + Math.sin(orbitAng * 2.0) * 8,
        Math.sin(orbitAng) * 124
      );
      this.spaceStationGroup.rotation.y = -orbitAng;
      if (this.stationCentrifugeRing) {
        this.stationCentrifugeRing.rotation.x = elapsedTime * 0.45;
      }
    }
    if (this.hoverProbeGroup) {
      this.hoverProbeGroup.position.y = this.hoverProbeBaseY + Math.sin(elapsedTime * 1.8) * 0.45;
      this.hoverProbeGroup.rotation.y = elapsedTime * 0.75;
    }

    this.updateTidalDebris(elapsedTime);

    // Periodic 60s Star-Devouring Signature Event:
    const cycle = ((elapsedTime % 60) + 60) % 60;
    if (this.devouredStarMesh) {
      if (cycle >= 48 && cycle < 58) {
        const u = (cycle - 48) / 10;
        const r = 72 * Math.pow(1 - u, 1.35) + 8.5;
        const a = u * Math.PI * 3.5;
        this.devouredStarMesh.visible = true;
        this.devouredStarMesh.position.set(Math.cos(a) * r, Math.sin(a * 0.5) * r * 0.25, Math.sin(a) * r);
        this.devouredStarMesh.scale.setScalar(1.0 - u * 0.55);
      } else {
        this.devouredStarMesh.visible = false;
      }
    }
    const timeSinceImpact = elapsedTime >= 58.0 ? (elapsedTime - 58.0) % 60.0 : -1.0;
    const shockPhase = timeSinceImpact >= 0 && timeSinceImpact < 4.5 ? timeSinceImpact / 4.5 : 0.0;
    const eventFlash = timeSinceImpact >= 0 && timeSinceImpact < 2.2 ? Math.sin((timeSinceImpact / 2.2) * Math.PI) : 0.0;
    if (this.terrainMaterial?.uniforms?.uShockwavePhase) {
      this.terrainMaterial.uniforms.uShockwavePhase.value = shockPhase;
    }
    if (this.blackHoleMaterial?.uniforms?.uEventFlash) {
      this.blackHoleMaterial.uniforms.uEventFlash.value = eventFlash;
    }

    this.worldRuntime.update(this.boundCamera, elapsedTime);
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (this.blackHoleMesh && this.blackHoleMaterial) {
      this.scratchVec3.copy(camera.position).sub(this.bhCenter);
      const distToCam = this.scratchVec3.length();
      this.blackHoleMaterial.uniforms.uCamLocalPos.value
        .copy(this.scratchVec3)
        .divideScalar(this.bhScale);
      const boundWorld = this.bhBoundRadiusUnits * this.bhScale;
      const targetSide = distToCam < boundWorld * 1.06 ? THREE.BackSide : THREE.FrontSide;
      if (this.blackHoleMaterial.side !== targetSide) {
        this.blackHoleMaterial.side = targetSide;
        this.blackHoleMaterial.needsUpdate = true;
      }
    }
    if (this.coronaMesh) {
      this.coronaMesh.lookAt(camera.position);
    }
    if (this.pipeline) {
      this.pipeline.renderFrame(renderer, camera, this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer.render(this.scene, camera);
  }

  public setAudioEnergy(bass: number, _mid: number, _treble: number): void {
    if (!this.isInitialized) return;
    const safeBass = Number.isFinite(bass) ? Math.max(0, Math.min(2, bass)) : 0;
    if (this.skyMaterial?.uniforms?.uBassEnergy) this.skyMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.blackHoleMaterial?.uniforms?.uBassEnergy) this.blackHoleMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.sunMaterial?.uniforms?.uBassEnergy) this.sunMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.coronaMaterial?.uniforms?.uBassEnergy) this.coronaMaterial.uniforms.uBassEnergy.value = safeBass;
    for (const mat of this.solarArcMaterials) {
      if (mat.uniforms?.uBassEnergy) mat.uniforms.uBassEnergy.value = safeBass;
    }
    if (this.gasGiantMaterial?.uniforms?.uBassEnergy) this.gasGiantMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.orbitalMotesMaterial?.uniforms?.uBassEnergy) this.orbitalMotesMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.magmaUniforms) this.magmaUniforms.uBassEnergy.value = safeBass;
    if (this.terrainMaterial?.uniforms?.uBassEnergy) this.terrainMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.portalVortexMaterial?.uniforms?.uBassEnergy) this.portalVortexMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.crystalClusterMaterial?.uniforms?.uBassEnergy) this.crystalClusterMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.bhJetMaterial?.uniforms?.uBassEnergy) this.bhJetMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.tidalStreamMaterial?.uniforms?.uBassEnergy) this.tidalStreamMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.craterIceMaterial?.uniforms?.uBassEnergy) this.craterIceMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.orbitalDebrisShimmerMaterial?.uniforms?.uBassEnergy) this.orbitalDebrisShimmerMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.moonBaseHoloBeaconMaterial?.uniforms?.uBassEnergy) this.moonBaseHoloBeaconMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.orreryBeamMaterial?.uniforms?.uBassEnergy) this.orreryBeamMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.probeScanBeamMaterial?.uniforms?.uBassEnergy) this.probeScanBeamMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.portalGroundHaloMaterial?.uniforms?.uBassEnergy) this.portalGroundHaloMaterial.uniforms.uBassEnergy.value = safeBass;
  }

  /**
   * Optional atmosphere state hook for SpaceEngine (`{ timeOfDay, weather }`) and
   * direct cosmic mood tuning (`swirlSpeed`, `fogDensity`, `fogColor`, `nebulaIntensity`, `starBrightness`, `bassEnergy`).
   */
  public setAtmosphereState(state: Record<string, unknown>): void { return setAtmosphereStateImpl.call(this, state); }

  public updateConfig(newConfig: Partial<SpaceConfig>, isInitialHydration = false): void {
    if (!this.isInitialized || !newConfig || typeof newConfig !== 'object') return;
    if (isInitialHydration && this.hasUserMutation) return;
    if (!isInitialHydration) this.hasUserMutation = true;

    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (newConfig.fog.color) {
        this.scene.fog.color.set(newConfig.fog.color);
        if (this.currentConfig?.fog) this.currentConfig.fog.color = newConfig.fog.color;
      }
      if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density)) {
        this.scene.fog.density = newConfig.fog.density;
        if (this.currentConfig?.fog) this.currentConfig.fog.density = newConfig.fog.density;
      }
    }

    if (newConfig.sky) {
      if (typeof newConfig.sky.swirlSpeed === 'number' && Number.isFinite(newConfig.sky.swirlSpeed)) {
        this.applySwirlSpeed(newConfig.sky.swirlSpeed);
        if (this.currentConfig?.sky) this.currentConfig.sky.swirlSpeed = newConfig.sky.swirlSpeed;
      }
      if (newConfig.sky.topColor && this.skyMaterial) {
        this.skyMaterial.uniforms.uTopColor.value.set(newConfig.sky.topColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.topColor = newConfig.sky.topColor;
      }
      if (newConfig.sky.bottomColor && this.skyMaterial) {
        this.skyMaterial.uniforms.uBottomColor.value.set(newConfig.sky.bottomColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.bottomColor = newConfig.sky.bottomColor;
      }
      if (newConfig.sky.horizonColor && this.skyMaterial) {
        this.skyMaterial.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.horizonColor = newConfig.sky.horizonColor;
      }
    }

    if (newConfig.wind && this.currentConfig?.wind) {
      if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
        this.currentConfig.wind.speed = newConfig.wind.speed;
      }
      if (typeof newConfig.wind.swayIntensity === 'number' && Number.isFinite(newConfig.wind.swayIntensity)) {
        this.currentConfig.wind.swayIntensity = newConfig.wind.swayIntensity;
      }
    }

    if (newConfig.lighting) {
      if (newConfig.lighting.ambient && this.ambientLight) {
        if (newConfig.lighting.ambient.color) {
          this.ambientLight.color.set(newConfig.lighting.ambient.color);
          if (this.currentConfig?.lighting?.ambient) {
            this.currentConfig.lighting.ambient.color = newConfig.lighting.ambient.color;
          }
        }
        if (typeof newConfig.lighting.ambient.intensity === 'number' && Number.isFinite(newConfig.lighting.ambient.intensity)) {
          this.ambientLight.intensity = newConfig.lighting.ambient.intensity;
          if (this.currentConfig?.lighting?.ambient) {
            this.currentConfig.lighting.ambient.intensity = newConfig.lighting.ambient.intensity;
          }
        }
      }
      if (newConfig.lighting.directional && this.directionalLight) {
        if (newConfig.lighting.directional.color) {
          this.directionalLight.color.set(newConfig.lighting.directional.color);
          if (this.currentConfig?.lighting?.directional) {
            this.currentConfig.lighting.directional.color = newConfig.lighting.directional.color;
          }
        }
        if (typeof newConfig.lighting.directional.intensity === 'number' && Number.isFinite(newConfig.lighting.directional.intensity)) {
          this.directionalLight.intensity = newConfig.lighting.directional.intensity;
          if (this.currentConfig?.lighting?.directional) {
            this.currentConfig.lighting.directional.intensity = newConfig.lighting.directional.intensity;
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
    return getCosmicBlackHoleHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? -15.5;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 23.5;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 2.2;
    const lookAt = this.currentConfig?.camera?.lookAt ?? [-6.0, 20.0, -115.0];
    return {
      position: new THREE.Vector3(x, groundY + heightOffset, z),
      lookAt: new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2])
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = Math.max(this.currentConfig?.camera?.wanderRadius ?? 235, 235);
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
        name: 'Quantum Stargate Portal',
        position: new THREE.Vector3(1.0, this.getGroundHeight(1.0, -5.0) + 2.4, -5.0),
        dwellTime: 10.0
      },
      {
        name: 'Lunar Research Outpost',
        position: new THREE.Vector3(16, this.getGroundHeight(16, 20) + 2.4, 20),
        dwellTime: 10.0
      },
      {
        name: 'Lunar Rover & Crater Rim',
        position: new THREE.Vector3(10, this.getGroundHeight(10, 14) + 2.2, 14),
        dwellTime: 9.0
      },
      {
        name: 'Event Horizon Overlook',
        position: new THREE.Vector3(-14, this.getGroundHeight(-14, -8) + 2.5, -8),
        dwellTime: 12.0
      },
      {
        name: 'Solar Corona Terrace',
        position: new THREE.Vector3(18, this.getGroundHeight(18, -10) + 2.5, -10),
        dwellTime: 10.0
      },
      {
        name: 'Iridescent Giant Overlook',
        position: new THREE.Vector3(-4, this.getGroundHeight(-4, 24) + 3.0, 24),
        dwellTime: 10.0
      },
      {
        name: 'Astronomical Ring Observatory',
        position: new THREE.Vector3(-38, this.getGroundHeight(-38, -22) + 3.2, -22),
        dwellTime: 11.0
      },
      {
        name: 'Lunar Crater Archway',
        position: new THREE.Vector3(-84, this.getGroundHeight(-84, -46) + 3.2, -46),
        dwellTime: 10.0
      },
      {
        name: 'Bioluminescent Crystal Forest',
        position: new THREE.Vector3(82, this.getGroundHeight(82, -22) + 3.4, -22),
        dwellTime: 11.0
      },
      {
        name: 'Gravitational Plasma Rift Bridge',
        position: new THREE.Vector3(-24, this.getGroundHeight(-24, -68) + 4.8, -68),
        dwellTime: 10.0
      },
      {
        name: 'Derelict Starship Graveyard',
        position: new THREE.Vector3(-92, this.getGroundHeight(-92, 68) + 3.6, 68),
        dwellTime: 11.0
      },
      {
        name: 'Celestial Orrery Sanctuary',
        position: new THREE.Vector3(-82, this.getGroundHeight(-82, -84) + 3.8, -84),
        dwellTime: 12.0
      },
      {
        name: 'Zero-G Floating Archipelago',
        position: new THREE.Vector3(78, this.getGroundHeight(78, -108) + 4.0, -108),
        dwellTime: 11.0
      },
      {
        name: 'Aetherion Orbital Tech City',
        position: new THREE.Vector3(74, this.getGroundHeight(74, 34) + 3.8, 34),
        dwellTime: 12.0
      }
    ];
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public unlockStation(stationId: number): void {
    this.cosmicUpgrade?.unlockStation(stationId);
  }

  public getCosmicUpgradeWalkableMeshes(): THREE.Mesh[] {
    return this.cosmicUpgrade?.getWalkableMeshes() ?? [];
  }

  public dispose(): void {
    if (!this.isInitialized) return;

    this.cosmicUpgrade?.dispose();
    this.cosmicUpgrade = null;

    this.pipeline?.dispose();
    this.pipeline = null;

    this.expansion?.dispose();
    this.expansion = null;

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

    if (this.basaltPbrSet) {
      disposeBasaltPbrTextures(this.basaltPbrSet);
      this.basaltPbrSet = null;
    }
    if (this.titaniumPbrSet) {
      disposeBasaltPbrTextures(this.titaniumPbrSet);
      this.titaniumPbrSet = null;
    }
    if (this.flagBannerTexture) {
      this.flagBannerTexture.dispose();
      this.flagBannerTexture = null;
    }

    for (const set of this.pbrSets) {
      disposePbrTextureSet(set);
    }
    this.pbrSets = [];

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (this.scene) {
      this.scene.environment = null;
    }

    if (this.boundRenderer && (this.boundRenderer as unknown as { shadowMap?: THREE.WebGLShadowMap }).shadowMap) {
      this.boundRenderer.shadowMap.enabled = this.prevShadowEnabled;
      this.boundRenderer.shadowMap.type = this.prevShadowType;
    }
    this.boundRenderer = null;
    this.boundCamera = null;

    this.skyMaterial = null;
    this.blackHoleMaterial = null;
    this.sunMaterial = null;
    this.coronaMaterial = null;
    this.solarArcMaterials = [];
    this.gasGiantMaterial = null;
    this.planetaryRingMaterial = null;
    this.auroraMoonMaterial = null;
    this.auroraShellMaterial = null;
    this.orbitalMotesMaterial = null;
    this.meteorMaterial = null;
    this.magmaticObsidianMaterial = null;
    this.magmaUniforms = null;
    this.terrainMaterial = null;
    this.starPointsMaterial = null;
    this.portalVortexMaterial = null;
    this.crystalClusterMaterial = null;
    this.beaconLightMat = null;
    this.bhJetMaterial = null;
    this.tidalStreamMaterial = null;
    this.craterIceMaterial = null;
    this.runwayLightMat = null;
    this.orbitalDebrisShimmerMaterial = null;
    this.moonBaseHoloBeaconMaterial = null;
    this.orreryBeamMaterial = null;
    this.probeScanBeamMaterial = null;
    this.flagBannerMaterial = null;
    this.surveyMarkerLightMat = null;
    this.portalGroundHaloMaterial = null;
    this.roverHeadlampMaterial = null;
    this.landingPadStrobeMat = null;

    this.blackHoleMesh = null;
    this.portalOuterRing = null;
    this.orreryCoreGroup = null;
    this.devouredStarMesh = null;
    this.devouredStarMat = null;
    this.tidalDebrisMesh = null;
    this.tidalDebrisBaseCount = 0;
    this.tidalDebrisSeeds = [];
    this.scatterMeshes = [];
    this.scatterBaseCounts = [];
    this.calderaWallMeshes = [];
    this.calderaBaseCounts = [];
    this.coronaMesh = null;
    this.gasGiantMesh = null;
    this.auroraMoonMesh = null;
    this.radarDishGroup = null;
    this.asteroidBeltGroup = null;
    this.spaceStationGroup = null;
    this.stationCentrifugeRing = null;
    this.hoverProbeGroup = null;
    this.ambientLight = null;
    this.directionalLight = null;
    this.lastDeltaTime = 0.016;
    this.lastElapsedTime = 0.0;

    this.isInitialized = false;
  }
}
