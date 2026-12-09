import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../ISpace';
import { buildCosmicExpansion, CosmicExpansionHandle } from './cosmicExpansionBuilder';
import { CosmicWorldController } from './cosmic-upgrade/CosmicWorldController';
import { SpaceConfig } from '../../../shared/types/space';
import { ThreeResourceDisposer } from '../ThreeResourceDisposer';
import { CinematicPipeline } from '../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../framework/types';
import {
  PbrTextureSet,
  applyWorldSpaceWeathering,
  createGraniteCliffPbrTextures,
  disposePbrTextureSet
} from '../textures/pbrTextures';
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
} from '../shaders/cosmicBlackHoleShader';

interface LunarCraterSpec {
  x: number;
  z: number;
  radius: number;
  depth: number;
}

const LUNAR_CRATERS: readonly LunarCraterSpec[] = [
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
function mergePartsNormalized(parts: THREE.BufferGeometry[], boxUvScale?: number): THREE.BufferGeometry {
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
function createCraggyVolcanicOutcropGeometry(seed = 1.0): THREE.BufferGeometry {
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

function applyObsidianBoxPlanarUVs(geo: THREE.BufferGeometry, tileScale = 0.28): THREE.BufferGeometry {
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
function getMinGroundHeight(x: number, z: number, radius = 1.5): number {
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
const WALKWAY_CORRIDOR_SEGMENTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-15.2, 20.5, -10.2, 12.2], // Widened Spawn Forecourt -> Flag Spur Junction
  [-10.2, 12.2, -7.2, 6.2],   // Flag Spur -> Junction Pad
  [-7.2, 6.2, 0.2, -9.2],     // Junction Pad -> Quantum Stargate
  [-7.2, 6.2, 18.6, 16.4],    // Junction Pad -> Outpost Dome Catwalk
  [-17.8, 19.0, -41.5, -19.5], // Spawn Forecourt -> Observatory Terrace (fully grounded, zero dead-end)
  [26.8, 16.8, 32.0, 22.0]    // Outpost -> Landing Pad Conduit Walkway
];

function distPointToSegment2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

function isInsideWalkwayOrDeckCorridor(x: number, z: number, walkwayBuffer = 3.25): boolean {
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
function createJaggedBasaltSpireGeometry(seed = 1.0): THREE.BufferGeometry {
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
function createFracturedObsidianMonolithGeometry(seed = 2.0): THREE.BufferGeometry {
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
function createCalderaPeakGeometry(seed = 1.0): THREE.BufferGeometry {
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
function buildDetailedLunarBeaconGeos(): {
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
function buildDetailedSeismicStationGeos(): {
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
function createShatteredObsidianCrystalClusterGeometry(seed = 3.7): THREE.BufferGeometry {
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
function createCosmicScatterGeo(seed: number): THREE.BufferGeometry {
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

interface InstanceTransformSpec {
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
function buildMultiVariantInstancedGroup(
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

  private scene: THREE.Scene;
  private currentConfig: SpaceConfig | null = null;
  private isInitialized = false;
  private hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  private skyMaterial: THREE.ShaderMaterial | null = null;
  private blackHoleMaterial: THREE.ShaderMaterial | null = null;
  private sunMaterial: THREE.ShaderMaterial | null = null;
  private coronaMaterial: THREE.ShaderMaterial | null = null;
  private solarArcMaterials: THREE.ShaderMaterial[] = [];
  private gasGiantMaterial: THREE.ShaderMaterial | null = null;
  private planetaryRingMaterial: THREE.ShaderMaterial | null = null;
  private auroraMoonMaterial: THREE.ShaderMaterial | null = null;
  private auroraShellMaterial: THREE.ShaderMaterial | null = null;
  private orbitalMotesMaterial: THREE.ShaderMaterial | null = null;
  private meteorMaterial: THREE.ShaderMaterial | null = null;
  private magmaticObsidianMaterial: THREE.MeshStandardMaterial | null = null;
  private magmaUniforms: { uTime: { value: number }; uBassEnergy: { value: number } } | null = null;
  private terrainMaterial: THREE.ShaderMaterial | null = null;
  private starPointsMaterial: THREE.ShaderMaterial | null = null;
  private portalVortexMaterial: THREE.ShaderMaterial | null = null;
  private crystalClusterMaterial: THREE.ShaderMaterial | null = null;
  private beaconLightMat: THREE.MeshStandardMaterial | null = null;
  private bhJetMaterial: THREE.ShaderMaterial | null = null;
  private tidalStreamMaterial: THREE.ShaderMaterial | null = null;
  private craterIceMaterial: THREE.ShaderMaterial | null = null;
  private runwayLightMat: THREE.MeshStandardMaterial | null = null;
  private orbitalDebrisShimmerMaterial: THREE.ShaderMaterial | null = null;
  private moonBaseHoloBeaconMaterial: THREE.ShaderMaterial | null = null;
  private surveyMarkerLightMat: THREE.MeshStandardMaterial | null = null;
  private portalGroundHaloMaterial: THREE.ShaderMaterial | null = null;
  private roverHeadlampMaterial: THREE.ShaderMaterial | null = null;
  private landingPadStrobeMat: THREE.MeshStandardMaterial | null = null;
  private orreryBeamMaterial: THREE.ShaderMaterial | null = null;
  private probeScanBeamMaterial: THREE.ShaderMaterial | null = null;
  private flagBannerMaterial: THREE.ShaderMaterial | null = null;
  private flagBannerTexture: THREE.DataTexture | null = null;

  private blackHoleMesh: THREE.Mesh | null = null;
  private portalOuterRing: THREE.Mesh | null = null;
  private orreryCoreGroup: THREE.Group | null = null;
  private devouredStarMesh: THREE.Mesh | null = null;
  private devouredStarMat: THREE.MeshBasicMaterial | null = null;
  private tidalDebrisMesh: THREE.InstancedMesh | null = null;
  private tidalDebrisBaseCount = 0;
  private tidalDebrisSeeds: Array<{
    angle: number;
    r0: number;
    speed: number;
    phase: number;
    sx: number;
    sy: number;
    sz: number;
  }> = [];
  private scatterMeshes: THREE.InstancedMesh[] = [];
  private scatterBaseCounts: number[] = [];
  private calderaWallMeshes: THREE.InstancedMesh[] = [];
  private calderaBaseCounts: number[] = [];
  private coronaMesh: THREE.Mesh | null = null;
  private gasGiantMesh: THREE.Mesh | null = null;
  private auroraMoonMesh: THREE.Mesh | null = null;
  private radarDishGroup: THREE.Group | null = null;
  private asteroidBeltGroup: THREE.Group | null = null;
  private spaceStationGroup: THREE.Group | null = null;
  private stationCentrifugeRing: THREE.Mesh | null = null;
  private hoverProbeGroup: THREE.Group | null = null;
  private hoverProbeBaseY = 0;

  private readonly bhScale = 7.4;
  private readonly bhBoundRadiusUnits = 12.2;
  private readonly bhCenter = new THREE.Vector3(-46, 50, -182);
  private readonly keyLightPos = new THREE.Vector3(-42, 108, -158);

  private ambientLight: THREE.AmbientLight | null = null;
  private directionalLight: THREE.DirectionalLight | null = null;
  private pipeline: CinematicPipeline | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private expansion: CosmicExpansionHandle | null = null;
  private cosmicUpgrade: CosmicWorldController | null = null;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private readonly worldRuntime = new WorldRuntime({ enableDistanceCulling: false });
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private basaltPbrSet: BasaltPbrTextureSet | null = null;
  private titaniumPbrSet: BasaltPbrTextureSet | null = null;
  private pbrSets: PbrTextureSet[] = [];
  private boundRenderer: THREE.WebGLRenderer | null = null;
  private prevShadowEnabled = false;
  private prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0.0;

  // Local normal of the accretion disk inside bhGroup
  private readonly diskNormalLocal = new THREE.Vector3(-0.22, 0.90, 0.36).normalize();
  // Pre-allocated scratch math objects for zero per-frame allocations
  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchVec3 = new THREE.Vector3();
  private readonly scratchMat4 = new THREE.Matrix4();
  private readonly scratchPos = new THREE.Vector3();
  private readonly scratchScale = new THREE.Vector3();
  private readonly scratchEuler = new THREE.Euler();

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
        sourceUrl: config?.audio?.sourceUrl ?? '/music/gravitys-edge.mp3',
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

  private bakeCosmicEnvironment(renderer?: THREE.WebGLRenderer, config?: SpaceConfig): void {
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

  private buildSkyDome(config?: SpaceConfig): void {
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

  private buildStarfield(): void {
    const count = 5200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    const palette = [
      new THREE.Color('#fff9e6'),
      new THREE.Color('#93c5fd'),
      new THREE.Color('#f9a8d4'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#6ee7b7'),
      new THREE.Color('#c4b5fd')
    ];

    for (let i = 0; i < count; i++) {
      // Independent quasi-random seeds strictly on the upper celestial dome (outside 420m terrain & caldera walls)
      const u = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1.0;
      const v = Math.abs(Math.sin(i * 78.233 + 4.56) * 19341.123) % 1.0;
      const theta = u * Math.PI * 2.0;
      const cosPhi = 0.03 + 0.97 * v;
      const sinPhi = Math.sqrt(Math.max(0.0, 1.0 - cosPhi * cosPhi));
      const r = 505.0 + ((i * 0.137) % 1.0) * 42.0;

      positions[i * 3] = r * sinPhi * Math.cos(theta);
      positions[i * 3 + 1] = r * cosPhi;
      positions[i * 3 + 2] = r * sinPhi * Math.sin(theta);

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      phases[i] = i * 0.91;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.starPointsMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uStarBrightness: { value: 1.0 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute vec3 aColor;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vColor = aColor;
          vTwinkle = 0.54 + 0.46 * sin(uTime * 1.7 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp(1.3 + 2.6 * vTwinkle, 1.2, 4.2);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uStarBrightness;
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float core = pow(1.0 - smoothstep(0.0, 0.5, d), 2.1);
          gl_FragColor = vec4(vColor * uStarBrightness, core * vTwinkle);
        }
      `,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geo, this.starPointsMaterial);
    points.name = 'CosmicStarfield';
    points.renderOrder = -1;
    this.scene.add(points);
  }

  private buildBlackHole(): void {
    const bhGroup = new THREE.Group();
    bhGroup.name = 'BlackHoleSingularity';
    bhGroup.position.copy(this.bhCenter);

    // Unified 3D Schwarzschild geodesic raymarching volume (pure #000000 event horizon core +
    // razor-bright thin Photon Ring + warped upper/lower lensed arches + Doppler accretion disk)
    const boundRadius = this.bhBoundRadiusUnits * this.bhScale;
    const bhGeo = new THREE.SphereGeometry(boundRadius, 48, 32);
    this.blackHoleMaterial = createSchwarzschildBlackHoleMaterial(this.bhScale);

    const diskNorm = this.diskNormalLocal.clone().normalize();
    const diskTan = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), diskNorm).normalize();
    const diskBitan = new THREE.Vector3().crossVectors(diskNorm, diskTan).normalize();
    this.blackHoleMaterial.uniforms.uDiskNormal.value.copy(diskNorm);
    this.blackHoleMaterial.uniforms.uDiskTangent.value.copy(diskTan);
    this.blackHoleMaterial.uniforms.uDiskBitangent.value.copy(diskBitan);

    this.blackHoleMesh = new THREE.Mesh(bhGeo, this.blackHoleMaterial);
    this.blackHoleMesh.name = 'SchwarzschildBlackHoleVolume';
    this.blackHoleMesh.renderOrder = 2;
    bhGroup.add(this.blackHoleMesh);

    // Subtle high-altitude upper relativistic ion wisp only (south jet removed so no light-beam strip cuts ocean/rock!)
    this.bhJetMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uSwirlSpeed: { value: 1.0 },
        uBassEnergy: { value: 0.0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSwirlSpeed;
        uniform float uBassEnergy;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;

        float jetHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 23.41);
          return fract(p.x * p.y);
        }
        float jetNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(jetHash(i), jetHash(i + vec2(1.0, 0.0)), u.x),
            mix(jetHash(i + vec2(0.0, 1.0)), jetHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          float axial = vUv.y;
          float baseFade = smoothstep(0.0, 0.36, axial);
          float tipFade = pow(max(1.0 - smoothstep(0.10, 1.0, axial), 0.0001), 3.2);
          float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
          float edgeSoft = pow(smoothstep(0.28, 0.96, ndv), 4.0);

          float flow = uTime * (0.75 + 0.30 * uSwirlSpeed);
          float nTurb = jetNoise(vec2(vUv.x * 6.0, axial * 5.0 - flow * 1.2)) * 0.65
                      + jetNoise(vec2(vUv.x * 12.0 + 1.3, axial * 10.0 - flow * 1.8)) * 0.35;
          float alpha = baseFade * tipFade * edgeSoft * nTurb * (0.045 + uBassEnergy * 0.03);
          if (alpha < 0.003) discard;
          vec3 col = mix(vec3(0.32, 0.24, 0.78), vec3(0.28, 0.68, 1.04), edgeSoft);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide
    });

    const jetGroup = new THREE.Group();
    jetGroup.name = 'BlackHoleRelativisticJets';
    const jetQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), diskNorm);
    jetGroup.quaternion.copy(jetQuat);

    const jetLen = 96;
    const jetOffset = this.bhScale * 3.1;
    const northJetGeo = new THREE.CylinderGeometry(18.0, 3.6, jetLen, 24, 1, true);
    northJetGeo.translate(0, jetOffset + jetLen * 0.5, 0);
    const northJet = new THREE.Mesh(northJetGeo, this.bhJetMaterial);
    northJet.name = 'PolarJetNorth';
    northJet.renderOrder = 3;
    jetGroup.add(northJet);
    bhGroup.add(jetGroup);

    // Periodic Star-Devouring Signature Event: infalling glowing star orb
    const starOrbGeo = new THREE.SphereGeometry(2.6, 20, 14);
    this.devouredStarMat = new THREE.MeshBasicMaterial({ color: 0xffd599 });
    this.devouredStarMesh = new THREE.Mesh(starOrbGeo, this.devouredStarMat);
    this.devouredStarMesh.name = 'DevouredStarOrb';
    this.devouredStarMesh.visible = false;
    bhGroup.add(this.devouredStarMesh);

    this.scene.add(bhGroup);

    // Subtle incandescent orbital embers circling safely outside Gargantua's accretion disk (zero disk clipping)
    const debrisCount = 56;
    this.tidalDebrisBaseCount = debrisCount;
    const debrisGeo = createCosmicScatterGeo(7.7);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0x6b7280,
      emissive: new THREE.Color('#b45309'),
      emissiveIntensity: 0.45,
      roughness: 0.72,
      metalness: 0.16
    });
    this.tidalDebrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
    this.tidalDebrisMesh.name = 'BlackHoleTidalDebris';
    this.tidalDebrisMesh.frustumCulled = false;

    this.tidalDebrisSeeds = [];
    for (let i = 0; i < debrisCount; i++) {
      const h1 = Math.abs(Math.sin(i * 19.3 + 0.5) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 47.7 + 1.9) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 83.1 + 3.7) * 28471.63) % 1.0;
      this.tidalDebrisSeeds.push({
        angle: h1 * Math.PI * 2,
        r0: 92 + h2 * 26,
        speed: 0.03 + h3 * 0.04,
        phase: i / debrisCount,
        sx: 0.14 + h1 * 0.18,
        sy: 0.12 + h2 * 0.15,
        sz: 0.14 + h3 * 0.18
      });
    }
    this.updateTidalDebris(0);
    this.scene.add(this.tidalDebrisMesh);
  }

  private updateTidalDebris(elapsedTime: number): void {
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

  private buildSurrealSun(): void {
    const sunGroup = new THREE.Group();
    sunGroup.name = 'SurrealSolarSystem';
    sunGroup.position.set(168, 50, -196);

    // Phase 1 cleanup: subdue competing white Sun into a distant star so Black Hole is the primary light source
    sunGroup.scale.setScalar(0.28);
    const sunRadius = 13.0;
    const sunGeo = new THREE.SphereGeometry(sunRadius, 48, 36);
    this.sunMaterial = createSurrealSunMaterial();
    const sunMesh = new THREE.Mesh(sunGeo, this.sunMaterial);
    sunMesh.name = 'SurrealSun';
    sunMesh.renderOrder = 1;
    sunGroup.add(sunMesh);

    const coronaSize = 108;
    const coronaGeo = new THREE.PlaneGeometry(coronaSize, coronaSize);
    this.coronaMaterial = createSolarCoronaMaterial();
    this.coronaMaterial.uniforms.uSunLimbUv.value = sunRadius / (coronaSize * 0.5);
    this.coronaMesh = new THREE.Mesh(coronaGeo, this.coronaMaterial);
    this.coronaMesh.name = 'SolarCorona';
    this.coronaMesh.renderOrder = 2;
    sunGroup.add(this.coronaMesh);

    // Subtle low-profile chromospheric filament wisps hugging close to the solar limb
    this.solarArcMaterials = [];
    const arcSpecs: Array<{
      theta: number;
      phi: number;
      span: number;
      apex: number;
      tilt: number;
      tube: number;
      phase: number;
    }> = [
      { theta: 0.58, phi: 0.32, span: 0.22, apex: 1.65, tilt: 0.35, tube: 0.14, phase: 0.0 },
      { theta: -1.14, phi: 0.22, span: 0.24, apex: 1.85, tilt: -0.28, tube: 0.16, phase: 0.42 }
    ];

    arcSpecs.forEach((spec, idx) => {
      const pts: THREE.Vector3[] = [];
      const steps = 22;
      const baseDir = new THREE.Vector3(
        Math.cos(spec.phi) * Math.cos(spec.theta),
        Math.sin(spec.phi),
        Math.cos(spec.phi) * Math.sin(spec.theta)
      ).normalize();
      const tangent = new THREE.Vector3(-Math.sin(spec.theta), spec.tilt, Math.cos(spec.theta)).normalize();
      const binormal = new THREE.Vector3().crossVectors(baseDir, tangent).normalize();

      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const angleOff = (u - 0.5) * spec.span * 2.0 + Math.sin(u * 6.28 + spec.phase * 5.0) * 0.06;
        const archLift = Math.pow(Math.sin(u * Math.PI), 1.35) * spec.apex * (0.82 + 0.28 * Math.sin(u * 9.0 + idx));
        const twist = Math.sin(u * Math.PI * 2.4 + idx) * 1.1;
        const p = baseDir
          .clone()
          .multiplyScalar(Math.cos(angleOff))
          .addScaledVector(tangent, Math.sin(angleOff))
          .normalize()
          .multiplyScalar(sunRadius - 0.7 + archLift)
          .addScaledVector(binormal, twist);
        pts.push(p);
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const arcGeo = new THREE.TubeGeometry(curve, 24, spec.tube, 7, false);
      const aPos = arcGeo.attributes.position;
      const aUv = arcGeo.attributes.uv;
      for (let vi = 0; vi < aPos.count; vi++) {
        const u = aUv.getX(vi);
        const centerPt = curve.getPointAt(Math.max(0, Math.min(1, u)));
        const taper = 0.22 + 0.78 * Math.sin(u * Math.PI);
        aPos.setXYZ(
          vi,
          centerPt.x + (aPos.getX(vi) - centerPt.x) * taper,
          centerPt.y + (aPos.getY(vi) - centerPt.y) * taper,
          centerPt.z + (aPos.getZ(vi) - centerPt.z) * taper
        );
      }
      arcGeo.computeVertexNormals();
      const arcMat = createSolarProminenceArcMaterial(spec.phase);
      const arcMesh = new THREE.Mesh(arcGeo, arcMat);
      arcMesh.name = `SolarProminenceArc_${idx + 1}`;
      arcMesh.renderOrder = 3;
      sunGroup.add(arcMesh);
      this.solarArcMaterials.push(arcMat);
    });

    this.scene.add(sunGroup);
  }

  private buildGasGiantAndAuroraMoon(): void {
    const lightDir = new THREE.Vector3(0.65, 0.30, -0.69).normalize();

    // 1. Ringed Iridescent Gas Giant in the +Z hemisphere (pushed beyond caldera wall & elevated so mountains never clip it!)
    const giantCenter = new THREE.Vector3(-108, 128, 342);
    const giantGroup = new THREE.Group();
    giantGroup.name = 'IridescentGasGiantSystem';
    giantGroup.position.copy(giantCenter);

    const axialGroup = new THREE.Group();
    axialGroup.name = 'GasGiantAxialTilt';
    axialGroup.rotation.set(-0.52, 0.14, 0.24);

    const planetRadius = 38.0;
    const planetGeo = new THREE.SphereGeometry(planetRadius, 64, 48);
    this.gasGiantMaterial = createGasGiantMaterial();
    this.gasGiantMaterial.uniforms.uLightDir.value.copy(lightDir);
    this.gasGiantMesh = new THREE.Mesh(planetGeo, this.gasGiantMaterial);
    this.gasGiantMesh.name = 'IridescentGasGiant';
    this.gasGiantMesh.renderOrder = 1;
    axialGroup.add(this.gasGiantMesh);

    const innerRing = 49.0;
    const outerRing = 98.0;
    const ringGeo = new THREE.RingGeometry(innerRing, outerRing, 128, 2);
    this.planetaryRingMaterial = createPlanetaryRingMaterial(
      innerRing,
      outerRing,
      planetRadius,
      giantCenter
    );
    this.planetaryRingMaterial.uniforms.uLightDir.value.copy(lightDir);
    const ringMesh = new THREE.Mesh(ringGeo, this.planetaryRingMaterial);
    ringMesh.name = 'GasGiantRings';
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.renderOrder = 2;
    axialGroup.add(ringMesh);

    giantGroup.add(axialGroup);
    this.scene.add(giantGroup);

    // 2. Aurora Moon accompanying the Gas Giant in the +Z hemisphere
    const moonGroup = new THREE.Group();
    moonGroup.name = 'AuroraMoonSystem';
    moonGroup.position.set(116, 118, 326);

    const moonGeo = new THREE.SphereGeometry(13.5, 48, 32);
    this.auroraMoonMaterial = createAuroraMoonMaterial();
    this.auroraMoonMaterial.uniforms.uLightDir.value.copy(lightDir);
    this.auroraMoonMesh = new THREE.Mesh(moonGeo, this.auroraMoonMaterial);
    this.auroraMoonMesh.name = 'AuroraMoon';
    this.auroraMoonMesh.renderOrder = 1;
    moonGroup.add(this.auroraMoonMesh);

    const auroraShellGeo = new THREE.SphereGeometry(15.8, 48, 32);
    this.auroraShellMaterial = createAuroraShellMaterial();
    const auroraShellMesh = new THREE.Mesh(auroraShellGeo, this.auroraShellMaterial);
    auroraShellMesh.name = 'MoonAuroraCorona';
    auroraShellMesh.renderOrder = 2;
    moonGroup.add(auroraShellMesh);

    this.scene.add(moonGroup);
  }

  private buildObsidianTerrain(): void {
    // Circular 420m polar-disk geometry: high mesh resolution in inner playable area,
    // zero straight map edges or corners from any camera angle
    const rings = 72;
    const radialSegs = 128;
    const maxRadius = 420;
    const vertCount = 1 + rings * radialSegs;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    positions[0] = 0;
    positions[1] = getCosmicBlackHoleHeight(0, 0);
    positions[2] = 0;
    uvs[0] = 0.5;
    uvs[1] = 0.5;

    for (let rIdx = 1; rIdx <= rings; rIdx++) {
      const t = rIdx / rings;
      const rad = maxRadius * Math.pow(t, 1.45);
      for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
        const theta = (aIdx / radialSegs) * Math.PI * 2.0;
        const x = Math.cos(theta) * rad;
        const z = Math.sin(theta) * rad;
        const vi = 1 + (rIdx - 1) * radialSegs + aIdx;
        positions[vi * 3] = x;
        positions[vi * 3 + 1] = getCosmicBlackHoleHeight(x, z);
        positions[vi * 3 + 2] = z;
        uvs[vi * 2] = 0.5 + (x / (maxRadius * 2));
        uvs[vi * 2 + 1] = 0.5 + (z / (maxRadius * 2));
      }
    }

    for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
      const nextA = (aIdx + 1) % radialSegs;
      indices.push(0, 1 + nextA, 1 + aIdx);
    }

    for (let rIdx = 1; rIdx < rings; rIdx++) {
      const base0 = 1 + (rIdx - 1) * radialSegs;
      const base1 = 1 + rIdx * radialSegs;
      for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
        const nextA = (aIdx + 1) % radialSegs;
        const i00 = base0 + aIdx;
        const i01 = base0 + nextA;
        const i10 = base1 + aIdx;
        const i11 = base1 + nextA;
        indices.push(i00, i01, i11);
        indices.push(i00, i11, i10);
      }
    }

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    terrainGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    terrainGeo.setIndex(indices);
    terrainGeo.computeVertexNormals();

    this.terrainMaterial = createObsidianTerrainMaterial(this.basaltPbrSet ?? undefined);
    this.terrainMaterial.uniforms.uBlackHoleDirection.value.copy(this.keyLightPos).normalize();
    this.terrainMaterial.uniforms.uSunDirection.value.set(168, 50, -196).normalize();
    const terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMaterial);
    terrainMesh.name = 'ObsidianStarTerrain';
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);
  }

  private buildCraterAetherIcePools(): void {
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
  private buildVolcanicBasaltCanyon(): void {
    if (!this.basaltPbrSet) return;

    const injectBasaltRimLighting = (mat: THREE.MeshStandardMaterial, keySuffix: string) => {
      mat.customProgramCacheKey = () => `cosmic-basalt-triplanar-${keySuffix}-v2`;
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vBasaltWPos;
            varying vec3 vBasaltWNorm;`
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
            vec4 bWPos = vec4( transformed, 1.0 );
            vec3 bWNorm = objectNormal;
            #ifdef USE_INSTANCING
              bWPos = instanceMatrix * bWPos;
              bWNorm = mat3( instanceMatrix ) * bWNorm;
            #endif
            bWPos = modelMatrix * bWPos;
            vBasaltWPos = bWPos.xyz;
            vBasaltWNorm = normalize( mat3( modelMatrix ) * bWNorm );`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vBasaltWPos;
            varying vec3 vBasaltWNorm;
            float basaltHash( vec3 p ) {
              p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
              p += dot( p, p.yxz + 33.33 );
              return fract( ( p.x + p.y ) * p.z );
            }
            float basaltNoise( vec3 p ) {
              vec3 i = floor( p );
              vec3 f = fract( p );
              vec3 u = f * f * ( 3.0 - 2.0 * f );
              return mix(
                mix(mix(basaltHash(i), basaltHash(i+vec3(1,0,0)), u.x),
                    mix(basaltHash(i+vec3(0,1,0)), basaltHash(i+vec3(1,1,0)), u.x), u.y),
                mix(mix(basaltHash(i+vec3(0,0,1)), basaltHash(i+vec3(1,0,1)), u.x),
                    mix(basaltHash(i+vec3(0,1,1)), basaltHash(i+vec3(1,1,1)), u.x), u.y), u.z);
            }
            float basaltTriplanarStrata( vec3 wp, vec3 wn ) {
              vec3 w = pow( abs( wn ), vec3( 4.0 ) );
              w /= max( w.x + w.y + w.z, 1e-4 );
              float sx = basaltNoise( vec3( wp.z * 0.48, wp.y * 1.55, wp.x * 0.25 ) );
              float sy = basaltNoise( vec3( wp.x * 0.62, wp.z * 0.62, wp.y * 0.22 ) );
              float sz = basaltNoise( vec3( wp.x * 0.48, wp.y * 1.55, wp.z * 0.25 ) );
              return sx * w.x + sy * w.y + sz * w.z;
            }`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float strata = basaltTriplanarStrata( vBasaltWPos, vBasaltWNorm );
            float microFracture = basaltNoise( vBasaltWPos * 2.8 );
            float fineGrain = basaltNoise( vBasaltWPos * 7.4 );
            float cleavageCracks = pow( 1.0 - abs( basaltNoise( vBasaltWPos * 1.65 ) * 2.0 - 1.0 ), 4.0 );
            diffuseColor.rgb *= ( 0.74 + 0.44 * strata ) * ( 0.86 + 0.28 * microFracture ) * ( 0.92 + 0.16 * fineGrain );
            diffuseColor.rgb *= 1.0 - 0.36 * cleavageCracks;
            float topDust = smoothstep( 0.34, 0.86, vBasaltWNorm.y ) * ( 0.45 + 0.55 * strata );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.24, 0.27, 0.33 ), topDust * 0.42 );`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            float triRough = basaltNoise( vBasaltWPos * 1.85 );
            roughnessFactor = clamp( roughnessFactor * ( 0.86 + 0.22 * triRough ), 0.72, 0.98 );`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            vec3 bN = normalize( vBasaltWNorm );
            vec3 bV = normalize( cameraPosition - vBasaltWPos );
            float bRim = pow( max( 1.0 - max( dot( bN, bV ), 0.0 ), 0.0001 ), 2.5 );
            vec3 toBh = normalize( vec3( -46.0, 50.0, -182.0 ) - vBasaltWPos );
            float bhFace = smoothstep( -0.15, 0.80, dot( bN, toBh ) );
            // Warm Gargantua accretion amber rim + cool cyan portal/nebula sky bounce (zero crushed #000000!)
            totalEmissiveRadiance += vec3( 0.38, 0.16, 0.052 ) * bRim * bhFace * 0.65;
            totalEmissiveRadiance += vec3( 0.044, 0.072, 0.132 ) * ( 0.38 + 0.62 * bRim ) * ( 1.0 - bhFace * 0.45 ) * 0.48;`
          );
      };
    };

    const basaltPbrMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b6,
      map: this.basaltPbrSet.map,
      normalMap: this.basaltPbrSet.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: this.basaltPbrSet.roughnessMap,
      aoMap: this.basaltPbrSet.aoMap,
      aoMapIntensity: 0.78,
      roughness: 0.90,
      metalness: 0.04,
      envMapIntensity: 0.44
    });
    injectBasaltRimLighting(basaltPbrMat, 'outcrop');
    applyWorldSpaceWeathering(basaltPbrMat, {
      macroScale: 0.14,
      mossHeight: 0.0,
      mossColor: '#667084',
      dampRoughness: 0.92,
      dirtTint: '#464d5e'
    });

    const obsidianShatterMat = new THREE.MeshStandardMaterial({
      color: 0x8e98ab,
      map: this.basaltPbrSet.map,
      normalMap: this.basaltPbrSet.normalMap,
      normalScale: new THREE.Vector2(1.40, 1.40),
      roughnessMap: this.basaltPbrSet.roughnessMap,
      aoMap: this.basaltPbrSet.aoMap,
      aoMapIntensity: 0.78,
      roughness: 0.87,
      metalness: 0.06,
      envMapIntensity: 0.46
    });
    injectBasaltRimLighting(obsidianShatterMat, 'shelf');
    applyWorldSpaceWeathering(obsidianShatterMat, {
      macroScale: 0.18,
      mossHeight: 0.0,
      mossColor: '#5c6578',
      dampRoughness: 0.89,
      dirtTint: '#404656'
    });

    // 1. Craggy Natural Volcanic Rock Outcrops (4 geometry variants, tight asymmetric clusters + breathing space)
    const outcropVariants = [1.3, 4.7, 9.2, 14.8].map((s) => createCraggyVolcanicOutcropGeometry(s));
    const outcropSpecs: InstanceTransformSpec[] = [];

    const addBasaltCluster = (cx: number, cz: number, count: number, spread: number, minH: number, maxH: number, seedBase: number) => {
      for (let i = 0; i < count; i++) {
        const h1 = Math.abs(Math.sin((seedBase + i) * 19.31 + 0.7) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin((seedBase + i) * 73.17 + 1.9) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin((seedBase + i) * 41.89 + 3.1) * 28471.63) % 1.0;

        const a = h1 * Math.PI * 2.0;
        const dist = Math.pow(h2, 1.35) * spread;
        const x = cx + Math.cos(a) * dist;
        const z = cz + Math.sin(a) * dist;
        if (isInsideWalkwayOrDeckCorridor(x, z, 3.6)) continue;
        const edgeFactor = Math.max(0.25, 1.0 - dist / (spread * 1.15));
        const h = minH + (maxH - minH) * edgeFactor * (0.45 + 0.55 * h3);
        const r = 0.88 + h1 * 1.35;
        const sinkDepth = Math.max(3.6, h * 0.55);
        const gy = getMinGroundHeight(x, z, r * 1.45);

        outcropSpecs.push({
          x,
          y: gy - sinkDepth * 0.5 + h * 0.5,
          z,
          sx: r * (0.85 + h2 * 0.35),
          sy: h + sinkDepth,
          sz: r * (0.82 + h3 * 0.36),
          rx: (h2 - 0.5) * 0.14,
          ry: h1 * Math.PI * 2,
          rz: (h3 - 0.5) * 0.14
        });
      }
    };

    addBasaltCluster(-30, 8, 12, 6.2, 1.4, 5.2, 100);
    addBasaltCluster(36, -6, 11, 5.8, 1.3, 4.8, 200);
    addBasaltCluster(-42, -32, 16, 8.2, 2.0, 7.6, 300);
    addBasaltCluster(44, -26, 15, 8.0, 1.8, 6.9, 400);
    addBasaltCluster(-74, 38, 16, 8.5, 2.0, 7.4, 420);
    addBasaltCluster(78, -38, 15, 8.4, 2.1, 7.8, 440);
    addBasaltCluster(-82, -64, 18, 9.2, 2.5, 9.4, 460);
    addBasaltCluster(68, 72, 16, 8.8, 2.0, 7.9, 480);
    // Additional outer NE/NW/W/SW crater-rim basalt outcrop clusters
    addBasaltCluster(58, -62, 12, 7.5, 1.6, 5.8, 490);
    addBasaltCluster(-68, -28, 12, 7.2, 1.5, 5.5, 495);
    addBasaltCluster(-94, -4, 14, 8.0, 1.8, 6.4, 498);
    addBasaltCluster(-52, 62, 13, 7.8, 1.6, 6.0, 499);

    // Keep crater-rim outcrops grounded in the basin foothills (114..142m), never perched high up on the distant mountain walls
    const rimSectors = 24;
    for (let s = 0; s < rimSectors; s++) {
      const hAng = Math.abs(Math.sin(s * 29.1 + 1.7) * 43758.54) % 1.0;
      const ang = (s / rimSectors) * Math.PI * 2.0 + (hAng - 0.5) * 0.16;
      const radius = 114 + ((s * 37) % 5) * 7.0;
      const cx = Math.cos(ang) * radius;
      const cz = Math.sin(ang) * radius;
      const inBlackHoleCorridor = Math.abs(cx + 46) < 42 && cz < -75;
      const maxH = inBlackHoleCorridor ? 4.2 : 8.5 + (s % 5) * 2.4;
      addBasaltCluster(cx, cz, 10, 12.0, 2.4, maxH, 500 + s * 40);
    }

    const { group: outcropsGroup } = buildMultiVariantInstancedGroup(
      'VolcanicBasaltOutcrops',
      outcropVariants,
      basaltPbrMat,
      outcropSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scene.add(outcropsGroup);

    // 2. Merged High-Res Craggy Obsidian Rock Outcrop Platforms & Stepped Asteroid Terraces across NE/NW/SE/SW bays
    // Deeply anchored into getMinGroundHeight so ZERO flat-bottom slabs or overhanging cliff gaps ever appear!
    const shelfGeos: THREE.BufferGeometry[] = [];
    const baseOutcrop = createCraggyVolcanicOutcropGeometry(5.1);
    const slabSpecs: Array<[number, number, number, number, number]> = [
      [19.2, 9.5, 4.2, 0.95, -0.4],
      [25.5, -5.0, 4.8, 1.25, -0.7],
      [-28.5, 29.0, 3.8, 0.90, 1.1],
      [16.0, 21.5, 3.9, 0.85, -1.2],
      [-40.0, 32.0, 6.0, 1.9, 0.5],
      [37.0, 24.0, 6.0, 2.0, -0.5],
      // Stepped basalt asteroid terraces filling NE/NW/SE/SW void bays
      [-60.0, 54.0, 7.6, 2.4, 0.7],
      [-66.0, 46.0, 5.2, 3.6, 1.9],
      [64.0, 46.0, 7.2, 2.2, -0.6],
      [72.0, 38.0, 5.0, 3.4, 0.9],
      [-68.0, -48.0, 8.0, 2.5, 1.2],
      [-76.0, -42.0, 5.4, 3.8, -0.4],
      [68.0, -46.0, 7.6, 2.4, -1.1],
      [60.0, -56.0, 5.2, 3.6, 0.5],
      [48.0, -24.0, 6.4, 1.8, 0.8],
      [-76.0, 8.0, 6.8, 2.1, -0.9]
    ];

    for (const [sx, sz, rad, h, rotY] of slabSpecs) {
      if (isInsideWalkwayOrDeckCorridor(sx, sz, rad * 0.90 + 2.4)) continue;
      const g = baseOutcrop.clone();
      const sinkDepth = Math.max(3.6, h * 0.95);
      const totalH = h + sinkDepth;
      g.scale(rad, totalH, rad * 0.86);
      g.rotateY(rotY);
      const gy = getMinGroundHeight(sx, sz, rad * 1.45);
      g.translate(sx, gy - sinkDepth * 0.5 + h * 0.5, sz);
      const nonIdx = g.index ? g.toNonIndexed() : g;
      if (nonIdx !== g) g.dispose();
      shelfGeos.push(nonIdx);
    }

    // Grounded stepped basalt causeway bridges connecting Observatory -> NW Terrace -> SW Relay & Outpost -> NE Terrace
    const rockBridgeAnchors: Array<[[number, number], [number, number]]> = [
      [[-46, -24], [-68, -48]],
      [[-56, 54], [-76, 8]],
      [[54, -40], [68, -46]],
      [[34, 24], [58, 56]]
    ];
    for (let bi = 0; bi < rockBridgeAnchors.length; bi++) {
      const [[ax, az], [bx, bz]] = rockBridgeAnchors[bi];
      const steps = 6;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const px = ax + (bx - ax) * t;
        const pz = az + (bz - az) * t;
        if (isInsideWalkwayOrDeckCorridor(px, pz, 3.2)) continue;
        const stepRock = baseOutcrop.clone();
        const rad = 2.6 + (s % 2) * 0.7;
        const py = getMinGroundHeight(px, pz, rad * 1.2);
        stepRock.scale(rad, 3.2, rad * 0.82);
        stepRock.rotateY(Math.atan2(bx - ax, bz - az) + s * 0.35);
        stepRock.translate(px, py - 1.15, pz);
        const nonIdx = stepRock.index ? stepRock.toNonIndexed() : stepRock;
        if (nonIdx !== stepRock) stepRock.dispose();
        shelfGeos.push(nonIdx);
      }
    }
    baseOutcrop.dispose();

    // 3. Asymmetric Stratified Volcanic Basalt Canyon Arches framing wide LEFT & RIGHT (100% clear of Black Hole!)
    const archSpecs: Array<{
      x: number;
      z: number;
      span: number;
      height: number;
      yaw: number;
      shattered?: boolean;
    }> = [
      { x: -98, z: -58, span: 44, height: 34, yaw: 0.56, shattered: true },
      { x: 64, z: -76, span: 36, height: 28, yaw: -0.52 },
      { x: 96, z: -50, span: 28, height: 26, yaw: -0.78 },
      { x: -96, z: 54, span: 36, height: 34, yaw: -0.35 },
      { x: 102, z: 58, span: 26, height: 22, yaw: 0.68 },
      { x: -148, z: 14, span: 42, height: 38, yaw: 1.32 }
    ];

    const archParts: THREE.BufferGeometry[] = [];
    for (let ai = 0; ai < archSpecs.length; ai++) {
      const arch = archSpecs[ai];
      const gy = getCosmicBlackHoleHeight(arch.x, arch.z);

      for (const side of [-1, 1]) {
        const bx = arch.x + Math.cos(arch.yaw) * side * (arch.span * 0.48);
        const bz = arch.z - Math.sin(arch.yaw) * side * (arch.span * 0.48);
        const buttress = createCraggyVolcanicOutcropGeometry(ai * 4.7 + side * 2.1);
        const bScale = arch.shattered ? 9.2 : 6.4;
        const buttressMinY = getMinGroundHeight(bx, bz, bScale * 1.1);
        const buttressH = arch.height * (side > 0 ? 0.96 : 0.84) + 5.0;
        buttress.scale(bScale, buttressH, bScale * 0.82);
        buttress.rotateY(arch.yaw + side * 0.25);
        buttress.translate(bx, buttressMinY + buttressH * 0.5 - 4.5, bz);
        archParts.push(buttress.index ? buttress.toNonIndexed() : buttress);
      }

      if (arch.shattered) {
        for (const side of [-1, 1]) {
          const segs = 10;
          const armPts: THREE.Vector3[] = [];
          const maxTheta = side < 0 ? Math.PI * 0.38 : Math.PI * 0.34;
          for (let s = 0; s <= segs; s++) {
            const u = s / segs;
            const theta = side < 0 ? u * maxTheta : Math.PI - u * maxTheta;
            const lx = -Math.cos(theta) * (arch.span * 0.5);
            const ly = Math.sin(theta) * (arch.height * 0.58) + arch.height * 0.40;
            armPts.push(
              new THREE.Vector3(
                arch.x + Math.cos(arch.yaw) * lx,
                gy + ly - 1.5,
                arch.z - Math.sin(arch.yaw) * lx
              )
            );
          }
          const armTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 16, 4.1, 10, false);
          const aPos = armTube.attributes.position;
          for (let vi = 0; vi < aPos.count; vi++) {
            const vx = aPos.getX(vi);
            const vy = aPos.getY(vi);
            const vz = aPos.getZ(vi);
            const crag = Math.sin(vx * 0.32 + vy * 0.65) * 1.15 + Math.cos(vz * 0.38 - vy * 0.5) * 0.85;
            aPos.setXYZ(vi, vx + crag * 0.55, vy + Math.sin(vy * 2.1) * 0.45, vz + crag * 0.55);
          }
          armTube.computeVertexNormals();
          applyObsidianBoxPlanarUVs(armTube, 0.12);
          archParts.push(armTube.index ? armTube.toNonIndexed() : armTube);
        }
      } else {
        const segs = 20;
        const archPts: THREE.Vector3[] = [];
        for (let s = 0; s <= segs; s++) {
          const theta = (s / segs) * Math.PI;
          const lx = -Math.cos(theta) * (arch.span * 0.5);
          const ly = Math.sin(theta) * (arch.height * 0.56) + arch.height * 0.42;
          archPts.push(
            new THREE.Vector3(
              arch.x + Math.cos(arch.yaw) * lx,
              gy + ly - 1.5,
              arch.z - Math.sin(arch.yaw) * lx
            )
          );
        }
        const archTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 24, 3.0 + (ai % 2) * 0.6, 12, false);
        const aPos = archTube.attributes.position;
        for (let vi = 0; vi < aPos.count; vi++) {
          const vx = aPos.getX(vi);
          const vy = aPos.getY(vi);
          const vz = aPos.getZ(vi);
          const crag = Math.sin(vx * 0.38 + vy * 0.72) * 0.85 + Math.cos(vz * 0.42 - vy * 0.55) * 0.65;
          aPos.setXYZ(vi, vx + crag * 0.45, vy + Math.sin(vy * 2.4) * 0.35, vz + crag * 0.45);
        }
        archTube.computeVertexNormals();
        applyObsidianBoxPlanarUVs(archTube, 0.14);
        archParts.push(archTube.index ? archTube.toNonIndexed() : archTube);
      }
    }

    // 4. Ancient Obsidian Astronomical Ring & Monolith Observatory at (-46, -24)
    const obsX = -46;
    const obsZ = -24;
    const obsY = getCosmicBlackHoleHeight(obsX, obsZ);
    const obsPlinth = createCraggyVolcanicOutcropGeometry(9.3);
    obsPlinth.scale(9.8, 2.8, 9.8);
    obsPlinth.translate(obsX, obsY - 0.5, obsZ);
    shelfGeos.push(obsPlinth.index ? obsPlinth.toNonIndexed() : obsPlinth);

    // Central carved obsidian astrolabe pedestal & gnomon spine anchoring the rings
    const centralPedestal = createCraggyVolcanicOutcropGeometry(10.7);
    centralPedestal.scale(2.1, 3.6, 2.1);
    centralPedestal.translate(obsX, obsY + 1.8, obsZ);
    shelfGeos.push(centralPedestal.index ? centralPedestal.toNonIndexed() : centralPedestal);

    // Twin heavy basalt gimbal pylons rising from the plinth to cradle the outer astronomical ring
    for (const side of [-1, 1]) {
      const cradleX = obsX + Math.cos(0.45) * side * 6.5;
      const cradleZ = obsZ - Math.sin(0.45) * side * 6.5;
      const cradlePylon = createCraggyVolcanicOutcropGeometry(15.2 + side);
      cradlePylon.scale(1.15, 7.6, 1.35);
      cradlePylon.rotateY(0.45);
      cradlePylon.translate(cradleX, obsY + 3.6, cradleZ);
      shelfGeos.push(cradlePylon.index ? cradlePylon.toNonIndexed() : cradlePylon);
    }

    const ringOuter = new THREE.TorusGeometry(6.4, 0.48, 16, 72);
    ringOuter.rotateX(Math.PI * 0.28);
    ringOuter.rotateY(0.45);
    ringOuter.translate(obsX, obsY + 7.2, obsZ);
    applyObsidianBoxPlanarUVs(ringOuter, 0.28);
    shelfGeos.push(ringOuter.index ? ringOuter.toNonIndexed() : ringOuter);

    const ringInner = new THREE.TorusGeometry(4.6, 0.34, 14, 56);
    ringInner.rotateX(-Math.PI * 0.32);
    ringInner.rotateZ(0.38);
    ringInner.translate(obsX, obsY + 7.2, obsZ);
    applyObsidianBoxPlanarUVs(ringInner, 0.28);
    shelfGeos.push(ringInner.index ? ringInner.toNonIndexed() : ringInner);

    for (let pi = 0; pi < 6; pi++) {
      const pa = (pi / 6) * Math.PI * 2 + 0.2;
      const px = obsX + Math.cos(pa) * 8.1;
      const pz = obsZ + Math.sin(pa) * 8.1;
      const pillar = createCraggyVolcanicOutcropGeometry(12.0 + pi);
      pillar.scale(1.05, 5.2, 0.85);
      pillar.rotateY(-pa);
      pillar.translate(px, obsY + 2.2, pz);
      shelfGeos.push(pillar.index ? pillar.toNonIndexed() : pillar);
    }

    const mergedShelves = mergeGeometries(shelfGeos, false);
    shelfGeos.forEach((g) => g.dispose());
    if (mergedShelves) {
      const shelvesMesh = new THREE.Mesh(mergedShelves, obsidianShatterMat);
      shelvesMesh.name = 'ObsidianCanyonShelves';
      shelvesMesh.castShadow = true;
      shelvesMesh.receiveShadow = true;
      this.scene.add(shelvesMesh);
    }

    const mergedArches = mergeGeometries(archParts, false);
    archParts.forEach((g) => g.dispose());
    if (mergedArches) {
      const archesMesh = new THREE.Mesh(mergedArches, basaltPbrMat);
      archesMesh.name = 'VolcanicBasaltCanyonArches';
      archesMesh.castShadow = true;
      archesMesh.receiveShadow = true;
      this.scene.add(archesMesh);
    }
  }

  /**
   * Builds a 360-degree multi-tiered crater basin caldera mountain wall ring (`r = 165..285m`)
   * with jagged distant lunar silhouettes so no flat tabletop horizon cutoff is visible.
   */
  private buildLunarCalderaHorizonWalls(): void {
    if (!this.basaltPbrSet) return;

    const calderaMat = new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      map: this.basaltPbrSet.map,
      normalMap: this.basaltPbrSet.normalMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughnessMap: this.basaltPbrSet.roughnessMap,
      roughness: 0.94,
      metalness: 0.03,
      envMapIntensity: 0.22
    });

    // Tri-planar dark volcanic cliff strata + warm accretion rim-light so perimeter ridges look rugged & atmospheric (never smooth pale cones!)
    calderaMat.customProgramCacheKey = () => 'cosmic-caldera-horizon-rim-v3';
    calderaMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vCalderaWPos;
          varying vec3 vCalderaWNorm;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vec4 calWPos = vec4( transformed, 1.0 );
          vec3 calWNorm = objectNormal;
          #ifdef USE_INSTANCING
            calWPos = instanceMatrix * calWPos;
            calWNorm = mat3( instanceMatrix ) * calWNorm;
          #endif
          calWPos = modelMatrix * calWPos;
          vCalderaWPos = calWPos.xyz;
          vCalderaWNorm = normalize( mat3( modelMatrix ) * calWNorm );`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vCalderaWPos;
          varying vec3 vCalderaWNorm;
          float calHash3( vec3 p ) {
            p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
            p += dot( p, p.yxz + 33.33 );
            return fract( ( p.x + p.y ) * p.z );
          }
          float calNoise3( vec3 p ) {
            vec3 i = floor( p );
            vec3 f = fract( p );
            vec3 u = f * f * ( 3.0 - 2.0 * f );
            return mix(
              mix(mix(calHash3(i), calHash3(i+vec3(1,0,0)), u.x),
                  mix(calHash3(i+vec3(0,1,0)), calHash3(i+vec3(1,1,0)), u.x), u.y),
              mix(mix(calHash3(i+vec3(0,0,1)), calHash3(i+vec3(1,0,1)), u.x),
                  mix(calHash3(i+vec3(0,1,1)), calHash3(i+vec3(1,1,1)), u.x), u.y), u.z);
          }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float cliffStrata = calNoise3( vec3( vCalderaWPos.x * 0.065, vCalderaWPos.y * 0.28, vCalderaWPos.z * 0.065 ) );
          float cliffRidge = calNoise3( vCalderaWPos * 0.18 );
          float valleyCrevice = smoothstep( 4.0, 38.0, vCalderaWPos.y );
          diffuseColor.rgb *= ( 0.48 + 0.52 * cliffStrata ) * ( 0.72 + 0.42 * cliffRidge ) * ( 0.62 + 0.38 * valleyCrevice );`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec3 cN = normalize( vCalderaWNorm );
          vec3 cV = normalize( cameraPosition - vCalderaWPos );
          float cRim = pow( max( 1.0 - max( dot( cN, cV ), 0.0 ), 0.0001 ), 2.4 );
          float ridgeCrest = smoothstep( 16.0, 58.0, vCalderaWPos.y );
          float foothillHaze = 1.0 - smoothstep( 0.0, 24.0, vCalderaWPos.y );
          float distFactor = smoothstep( 175.0, 280.0, length( vCalderaWPos.xz ) );
          vec3 toBhC = normalize( vec3( -46.0, 50.0, -182.0 ) - vCalderaWPos );
          float bhGrazing = smoothstep( -0.15, 0.78, dot( cN, toBhC ) );
          // Dramatic warm Gargantua accretion rim on dark basalt crests + subtle cool cosmic indigo depth haze
          vec3 coolNebulaRim = vec3( 0.028, 0.062, 0.145 ) * ( 0.28 + 0.72 * cRim ) * ( 0.35 + 0.65 * ridgeCrest );
          vec3 warmBhRim = vec3( 0.34, 0.135, 0.042 ) * cRim * bhGrazing * ( 0.45 + 0.55 * ridgeCrest );
          vec3 cosmicDustMist = vec3( 0.014, 0.024, 0.052 ) * ( 0.45 * foothillHaze + 0.55 * distFactor );
          totalEmissiveRadiance += coolNebulaRim + warmBhRim + cosmicDustMist;`
        );
    };

    const peakVariants = [1.4, 4.8, 8.9, 13.5].map((s) => createCalderaPeakGeometry(s));
    const specs: InstanceTransformSpec[] = [];

    // Inner + outer staggered mountain tiers pushed outward to r = 248..355m for a vast, unclaustrophobic basin
    const ringConfigs: Array<{ count: number; rMin: number; rMax: number; hMin: number; hMax: number; wBase: number; seed: number }> = [
      { count: 32, rMin: 248, rMax: 288, hMin: 22, hMax: 44, wBase: 32, seed: 700 },
      { count: 38, rMin: 302, rMax: 356, hMin: 34, hMax: 68, wBase: 44, seed: 900 }
    ];

    for (const ring of ringConfigs) {
      for (let i = 0; i < ring.count; i++) {
        const idx = ring.seed + i;
        const h1 = Math.abs(Math.sin(idx * 23.71 + 0.4) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin(idx * 61.13 + 1.8) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin(idx * 97.43 + 3.2) * 28471.63) % 1.0;

        const ang = (i / ring.count) * Math.PI * 2.0 + (h1 - 0.5) * 0.14;
        const rad = ring.rMin + h2 * (ring.rMax - ring.rMin);
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad;

        // Dip height politely along the Black Hole, Surreal Sun, AND Ringed Gas Giant viewing corridors
        const bhDelta = Math.atan2(Math.sin(ang + 1.82), Math.cos(ang + 1.82));
        const sunDelta = Math.atan2(Math.sin(ang + 0.86), Math.cos(ang + 0.86));
        const giantDelta = Math.atan2(Math.sin(ang - 1.88), Math.cos(ang - 1.88));
        const corridorScale =
          1.0 -
          0.76 * Math.exp(-(bhDelta * bhDelta) / 0.14) -
          0.56 * Math.exp(-(sunDelta * sunDelta) / 0.10) -
          0.72 * Math.exp(-(giantDelta * giantDelta) / 0.18);
        const h = (ring.hMin + h3 * (ring.hMax - ring.hMin)) * Math.max(0.20, corridorScale);
        const gy = getMinGroundHeight(x, z, 8.0);

        specs.push({
          x,
          y: gy - 6.0,
          z,
          sx: ring.wBase * (0.78 + h1 * 0.58),
          sy: h + 4.0,
          sz: ring.wBase * (0.62 + h2 * 0.44),
          rx: (h1 - 0.5) * 0.08,
          ry: -ang + Math.PI * 0.5 + (h2 - 0.5) * 0.45,
          rz: (h3 - 0.5) * 0.08
        });
      }
    }

    const { group: calderaGroup, meshes, baseCounts } = buildMultiVariantInstancedGroup(
      'LunarCalderaHorizonWalls',
      peakVariants,
      calderaMat,
      specs,
      { castShadow: false, receiveShadow: true }
    );
    this.calderaWallMeshes = meshes;
    this.calderaBaseCounts = baseCounts;
    this.scene.add(calderaGroup);
  }

  private buildOrbitingStardustRings(): void {
    const ringsGroup = new THREE.Group();
    ringsGroup.name = 'OrbitingStardustRings';

    // High-altitude orbital stardust particle belts strictly above mountain ridges (zero foreground bleed)
    const beltSpecs = [
      { radius: 118, y: 64.0, tiltX: 0.08, tiltZ: -0.06 },
      { radius: 142, y: 76.0, tiltX: -0.10, tiltZ: 0.08 },
      { radius: 172, y: 88.0, tiltX: 0.07, tiltZ: 0.10 },
      { radius: 204, y: 102.0, tiltX: -0.08, tiltZ: 0.06 }
    ];

    const moteCount = 3200;
    const positions = new Float32Array(moteCount * 3);
    const orbitSpeeds = new Float32Array(moteCount);
    const phases = new Float32Array(moteCount);
    const colors = new Float32Array(moteCount * 3);

    const motePalette = [
      new THREE.Color('#67e8f9'),
      new THREE.Color('#c084fc'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#6ee7b7')
    ];

    for (let i = 0; i < moteCount; i++) {
      const spec = beltSpecs[i % beltSpecs.length];
      const h1 = Math.abs(Math.sin(i * 19.31 + 0.7) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 73.17 + 1.9) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 41.89 + 3.1) * 28471.63) % 1.0;

      const angle = h1 * Math.PI * 2.0;
      const radialSpread = spec.radius + (h2 - 0.5) * 8.5;
      const lx = Math.cos(angle) * radialSpread;
      const lz = Math.sin(angle) * radialSpread;
      const ly = spec.y + (h3 - 0.5) * 4.2 - lz * Math.sin(spec.tiltX) + lx * Math.sin(spec.tiltZ);

      positions[i * 3] = lx;
      positions[i * 3 + 1] = ly;
      positions[i * 3 + 2] = lz;

      orbitSpeeds[i] = (i % 2 === 0 ? 1 : -0.75) * (0.045 + h2 * 0.065);
      phases[i] = h3 * Math.PI * 2.0;

      const c = motePalette[i % motePalette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    moteGeo.setAttribute('aOrbitSpeed', new THREE.BufferAttribute(orbitSpeeds, 1));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    moteGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.orbitalMotesMaterial = createOrbitalMotesMaterial();
    const motes = new THREE.Points(moteGeo, this.orbitalMotesMaterial);
    motes.name = 'OrbitingStardustMotes';
    ringsGroup.add(motes);

    this.scene.add(ringsGroup);
  }

  private buildShootingMeteors(): void {
    const meteorCount = 28;
    const vertCount = meteorCount * 4;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const origins = new Float32Array(vertCount * 3);
    const velocities = new Float32Array(vertCount * 3);
    const timings = new Float32Array(vertCount * 4);
    const colors = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    const meteorPalette = [
      new THREE.Color('#93c5fd'),
      new THREE.Color('#67e8f9'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#e879f9')
    ];

    for (let m = 0; m < meteorCount; m++) {
      const h1 = Math.abs(Math.sin(m * 31.7 + 1.1) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(m * 79.3 + 2.7) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(m * 53.9 + 4.3) * 28471.63) % 1.0;
      const h4 = Math.abs(Math.sin(m * 97.1 + 0.9) * 31947.29) % 1.0;

      const azim = h1 * Math.PI * 2.0;
      const dist = 165.0 + h2 * 155.0;
      const ox = Math.cos(azim) * dist;
      const oz = Math.sin(azim) * dist;
      const oy = 75.0 + h3 * 95.0;

      // Tangent-inward downward streak across the upper celestial vault
      const dirAngle = azim + 1.15 + (h4 - 0.5) * 1.1;
      const speed = 58.0 + h2 * 44.0;
      const vx = Math.cos(dirAngle) * speed;
      const vz = Math.sin(dirAngle) * speed;
      const vy = -(18.0 + h3 * 20.0);

      const period = 7.5 + h4 * 9.5;
      const phase = h1 * period;
      const activeFrac = 0.22 + h2 * 0.14;
      const lenScale = 0.65 + h3 * 0.85;

      const c = meteorPalette[m % meteorPalette.length];
      const baseV = m * 4;
      const cornerUvs: Array<[number, number]> = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1]
      ];

      for (let v = 0; v < 4; v++) {
        const vi = baseV + v;
        positions[vi * 3] = ox;
        positions[vi * 3 + 1] = oy;
        positions[vi * 3 + 2] = oz;

        uvs[vi * 2] = cornerUvs[v][0];
        uvs[vi * 2 + 1] = cornerUvs[v][1];

        origins[vi * 3] = ox;
        origins[vi * 3 + 1] = oy;
        origins[vi * 3 + 2] = oz;

        velocities[vi * 3] = vx;
        velocities[vi * 3 + 1] = vy;
        velocities[vi * 3 + 2] = vz;

        timings[vi * 4] = phase;
        timings[vi * 4 + 1] = period;
        timings[vi * 4 + 2] = activeFrac;
        timings[vi * 4 + 3] = lenScale;

        colors[vi * 3] = c.r;
        colors[vi * 3 + 1] = c.g;
        colors[vi * 3 + 2] = c.b;
      }

      indices.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
    }

    const meteorGeo = new THREE.BufferGeometry();
    meteorGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    meteorGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    meteorGeo.setAttribute('aOrigin', new THREE.BufferAttribute(origins, 3));
    meteorGeo.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3));
    meteorGeo.setAttribute('aTiming', new THREE.BufferAttribute(timings, 4));
    meteorGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    meteorGeo.setIndex(indices);

    this.meteorMaterial = createShootingMeteorsMaterial();
    const meteorMesh = new THREE.Mesh(meteorGeo, this.meteorMaterial);
    meteorMesh.name = 'ShootingMeteors';
    meteorMesh.frustumCulled = false;
    meteorMesh.renderOrder = 1;
    this.scene.add(meteorMesh);
  }

  private buildVolcanicObsidianMonolithsAndSpires(granitePbr: PbrTextureSet): void {
    const magmaUniforms = {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 }
    };
    this.magmaUniforms = magmaUniforms;

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9aa4b8'),
      map: this.basaltPbrSet ? this.basaltPbrSet.map : granitePbr.map,
      normalMap: this.basaltPbrSet ? this.basaltPbrSet.normalMap : granitePbr.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: this.basaltPbrSet ? this.basaltPbrSet.roughnessMap : granitePbr.roughnessMap,
      aoMap: this.basaltPbrSet ? this.basaltPbrSet.aoMap : granitePbr.aoMap,
      aoMapIntensity: 0.78,
      roughness: 0.88,
      metalness: 0.05,
      envMapIntensity: 0.44
    });

    // Inject settled pale lunar dust, tri-planar mineral strata, roughness variation & warm Gargantua rim-lighting
    obsidianMat.customProgramCacheKey = () => 'cosmic-lunar-aether-rock-v6';
    obsidianMat.onBeforeCompile = (shader) => {
      shader.uniforms.uMagmaTime = magmaUniforms.uTime;
      shader.uniforms.uMagmaBass = magmaUniforms.uBassEnergy;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying vec3 vMagmaWorldPos;
          varying vec3 vMagmaWorldNormal;
          `
        )
        .replace(
          '#include <worldpos_vertex>',
          /* glsl */ `
          #include <worldpos_vertex>
          vec4 magmaWPos = vec4( transformed, 1.0 );
          vec3 magmaWNorm = objectNormal;
          #ifdef USE_BATCHING
            magmaWPos = batchingMatrix * magmaWPos;
          #endif
          #ifdef USE_INSTANCING
            magmaWPos = instanceMatrix * magmaWPos;
            magmaWNorm = mat3( instanceMatrix ) * magmaWNorm;
          #endif
          magmaWPos = modelMatrix * magmaWPos;
          magmaWNorm = normalize( mat3( modelMatrix ) * magmaWNorm );
          vMagmaWorldPos = magmaWPos.xyz;
          vMagmaWorldNormal = magmaWNorm;
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          uniform float uMagmaTime;
          uniform float uMagmaBass;
          varying vec3 vMagmaWorldPos;
          varying vec3 vMagmaWorldNormal;

          float magmaHash3( vec3 p ) {
            p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
            p += dot( p, p.yxz + 33.33 );
            return fract( ( p.x + p.y ) * p.z );
          }

          float magmaNoise3( vec3 p ) {
            vec3 i = floor( p );
            vec3 f = fract( p );
            vec3 u = f * f * ( 3.0 - 2.0 * f );
            return mix(
              mix(
                mix( magmaHash3( i + vec3( 0.0, 0.0, 0.0 ) ), magmaHash3( i + vec3( 1.0, 0.0, 0.0 ) ), u.x ),
                mix( magmaHash3( i + vec3( 0.0, 1.0, 0.0 ) ), magmaHash3( i + vec3( 1.0, 1.0, 0.0 ) ), u.x ),
                u.y
              ),
              mix(
                mix( magmaHash3( i + vec3( 0.0, 0.0, 1.0 ) ), magmaHash3( i + vec3( 1.0, 0.0, 1.0 ) ), u.x ),
                mix( magmaHash3( i + vec3( 0.0, 1.0, 1.0 ) ), magmaHash3( i + vec3( 1.0, 1.0, 1.0 ) ), u.x ),
                u.y
              ),
              u.z
            );
          }

          float magmaTriplanarStrata( vec3 wp, vec3 wn ) {
            vec3 w = pow( abs( wn ), vec3( 4.0 ) );
            w /= max( w.x + w.y + w.z, 1e-4 );
            float sx = magmaNoise3( vec3( wp.z * 0.50, wp.y * 1.65, wp.x * 0.25 ) );
            float sy = magmaNoise3( vec3( wp.x * 0.65, wp.z * 0.65, wp.y * 0.25 ) );
            float sz = magmaNoise3( vec3( wp.x * 0.50, wp.y * 1.65, wp.z * 0.25 ) );
            return sx * w.x + sy * w.y + sz * w.z;
          }
          `
        )
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          #include <color_fragment>
          // World-space tri-planar mineral strata + micro cleavage cracks + settled lunar dust
          float strataVar = magmaTriplanarStrata( vMagmaWorldPos, vMagmaWorldNormal );
          float dustNoise = magmaNoise3( vMagmaWorldPos * 0.65 );
          float fineGrain = magmaNoise3( vMagmaWorldPos * 6.8 );
          float cleavage = pow( 1.0 - abs( magmaNoise3( vMagmaWorldPos * 1.75 ) * 2.0 - 1.0 ), 4.0 );
          diffuseColor.rgb *= ( 0.74 + 0.44 * strataVar ) * ( 0.90 + 0.20 * fineGrain ) * ( 1.0 - 0.34 * cleavage );
          float ledgeDust = smoothstep( 0.30, 0.86, vMagmaWorldNormal.y ) * ( 0.45 + 0.55 * dustNoise );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.26, 0.29, 0.35 ), clamp( ledgeDust * 0.46, 0.0, 0.48 ) );
          `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          /* glsl */ `
          #include <roughnessmap_fragment>
          float mRoughNoise = magmaNoise3( vMagmaWorldPos * 2.1 );
          roughnessFactor = clamp( roughnessFactor * ( 0.86 + 0.22 * mRoughNoise ), 0.72, 0.98 );
          `
        )
        .replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `
          #include <emissivemap_fragment>
          vec3 mCoord = vMagmaWorldPos * vec3( 0.92, 0.58, 0.92 );
          vec3 flowShift = vec3( uMagmaTime * 0.12, -uMagmaTime * 0.38, uMagmaTime * 0.09 );
          float mWarp = magmaNoise3( mCoord * 0.65 + flowShift * 0.16 ) * 1.45;
          float crack = 1.0 - abs( magmaNoise3( mCoord * 1.15 + vec3( mWarp * 0.4 ) ) * 2.0 - 1.0 );
          float jointLine = 1.0 - abs( sin( vMagmaWorldPos.y * 2.6 + magmaNoise3( mCoord ) * 1.4 ) );
          float veinPrimary = pow( clamp( crack, 0.0, 1.0 ), 44.0 ) * 0.45 + pow( clamp( jointLine, 0.0, 1.0 ), 34.0 ) * 0.35;
          float heightFade = 1.0 - smoothstep( -0.6, 2.8, vMagmaWorldPos.y );

          vec3 mNorm = normalize( vMagmaWorldNormal );
          vec3 mView = normalize( cameraPosition - vMagmaWorldPos );
          float mRim = pow( max( 1.0 - max( dot( mNorm, mView ), 0.0 ), 0.0001 ), 2.5 );
          vec3 toBh = normalize( vec3( -46.0, 50.0, -182.0 ) - vMagmaWorldPos );
          float bhFacing = smoothstep( -0.15, 0.72, dot( mNorm, toBh ) );
          float patchGate = smoothstep( 0.56, 0.84, magmaNoise3( vMagmaWorldPos * 0.18 ) );
          float veinIntensity = veinPrimary * heightFade * patchGate;
          float pulse = 0.85 + 0.15 * sin( uMagmaTime * 1.5 - vMagmaWorldPos.y * 0.5 );

          vec3 emberSeam = vec3( 0.88, 0.36, 0.09 );
          vec3 slateSeam = vec3( 0.14, 0.44, 0.70 );
          vec3 magmaCol = mix( slateSeam, emberSeam, bhFacing );
          totalEmissiveRadiance += magmaCol * veinIntensity * pulse * ( 0.22 + uMagmaBass * 0.16 );
          // Warm Gargantua accretion rim + cool cosmic sky bounce so monolith/spire facets never crush to #000000
          totalEmissiveRadiance += vec3( 0.38, 0.16, 0.052 ) * mRim * bhFacing * 0.65;
          totalEmissiveRadiance += vec3( 0.044, 0.072, 0.132 ) * ( 0.38 + 0.62 * mRim ) * ( 1.0 - bhFacing * 0.45 ) * 0.48;
          `
        );
    };

    this.magmaticObsidianMaterial = applyWorldSpaceWeathering(obsidianMat, {
      macroScale: 0.16,
      mossHeight: 0.0,
      mossColor: '#60687c',
      dampRoughness: 0.89,
      dirtTint: '#42495a'
    });

    // 1. Grounded Fractured Volcanic Obsidian Monoliths (4 geometry variants, cleared out of Black Hole corridor!)
    const monolithVariants = [1.4, 2.7, 5.1, 8.6].map((s) => createFracturedObsidianMonolithGeometry(s));
    const monolithSpecs: InstanceTransformSpec[] = [];
    const monolithAnchors: Array<[number, number, number, number]> = [
      [-28, -12, 6, 8.5],
      [28, -14, 7, 9.0],
      [-74, -44, 8, 11.0],
      [44, -46, 7, 11.5],
      [-64, 22, 6, 12.0],
      [66, 28, 6, 12.0],
      [-82, -72, 6, 13.0],
      [68, -74, 6, 13.0]
    ];
    let mSeed = 0;
    for (const [ax, az, count, spread] of monolithAnchors) {
      for (let i = 0; i < count; i++) {
        mSeed++;
        const h1 = Math.abs(Math.sin(mSeed * 23.14 + 0.5) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin(mSeed * 91.7 + 2.1) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin(mSeed * 57.3 + 4.3) * 31947.29) % 1.0;
        const a = h1 * Math.PI * 2.0;
        const dist = Math.pow(h2, 1.35) * spread;
        const x = ax + Math.cos(a) * dist;
        const z = az + Math.sin(a) * dist;
        if (isInsideWalkwayOrDeckCorridor(x, z, 3.6)) continue;
        // Keep central Black Hole sightline low & unobstructed
        const inBhSightline = x > -64 && x < 24 && z < -28;
        const sy = inBhSightline ? 0.52 + h3 * 0.42 : 0.72 + h3 * 1.35;
        const sxz = 0.82 + h1 * 0.78;
        const groundY = getMinGroundHeight(x, z, sxz * 1.5);
        monolithSpecs.push({
          x,
          y: groundY - 1.85,
          z,
          sx: sxz,
          sy,
          sz: sxz * (0.84 + h2 * 0.32),
          rx: (h1 - 0.5) * 0.12,
          ry: h2 * Math.PI * 2.0,
          rz: (h3 - 0.5) * 0.12
        });
      }
    }
    const { group: monolithsGroup } = buildMultiVariantInstancedGroup(
      'VolcanicObsidianMonoliths',
      monolithVariants,
      this.magmaticObsidianMaterial,
      monolithSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scene.add(monolithsGroup);

    // 2. Grounded Jagged Basalt Canyon Spires (4 geometry variants, framing wide left/right without blocking BH or Stargate)
    const spireVariants = [1.9, 4.3, 7.5, 11.2].map((s) => createJaggedBasaltSpireGeometry(s));
    const spireSpecs: InstanceTransformSpec[] = [];
    const spireClusters: Array<[number, number, number, number, number]> = [
      [-46, 36, 9, 10.5, 1.0],
      [48, 34, 9, 10.5, 1.0],
      [-68, -32, 9, 11.0, 1.2],
      [58, -34, 9, 11.0, 1.2],
      [-98, -22, 10, 12.0, 1.45],
      [104, -18, 10, 12.0, 1.45],
      [-94, 72, 9, 12.0, 1.50],
      [94, 72, 9, 12.0, 1.50],
      [56, -94, 8, 13.0, 1.45],
      [-92, -84, 8, 12.0, 1.45]
    ];
    let sSeed = 0;
    for (const [cx, cz, count, spread, heightBoost] of spireClusters) {
      for (let i = 0; i < count; i++) {
        sSeed++;
        const h1 = Math.abs(Math.sin(sSeed * 37.9 + 1.3) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin(sSeed * 61.3 + 2.7) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin(sSeed * 83.7 + 0.9) * 31947.29) % 1.0;
        const a = h1 * Math.PI * 2.0;
        const dist = Math.pow(h2, 1.35) * spread;
        const x = cx + Math.cos(a) * dist;
        const z = cz + Math.sin(a) * dist;
        if (isInsideWalkwayOrDeckCorridor(x, z, 3.8)) continue;
        const sy = (0.78 + h3 * 1.15) * heightBoost;
        const sxz = (0.85 + h1 * 0.85) * Math.sqrt(heightBoost);
        const groundY = getMinGroundHeight(x, z, sxz * 1.5);
        spireSpecs.push({
          x,
          y: groundY - 2.15,
          z,
          sx: sxz,
          sy,
          sz: sxz * (0.86 + h2 * 0.28),
          rx: (h1 - 0.5) * 0.10,
          ry: h2 * Math.PI * 2.0,
          rz: (h3 - 0.5) * 0.10
        });
      }
    }
    const { group: spiresGroup } = buildMultiVariantInstancedGroup(
      'JaggedBasaltCanyonSpires',
      spireVariants,
      this.magmaticObsidianMaterial,
      spireSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scene.add(spiresGroup);

    // 3. Shattered Obsidian Crystal Clusters (4 geometry variants)
    const crystalVariants = [1.7, 3.7, 6.9, 10.4].map((s) => createShatteredObsidianCrystalClusterGeometry(s));
    const crystalSpecs: InstanceTransformSpec[] = [];
    for (let i = 0; i < 48; i++) {
      const crater = LUNAR_CRATERS[(i * 3) % LUNAR_CRATERS.length];
      const h1 = Math.abs(Math.sin(i * 41.7 + 2.1) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 67.3 + 5.3) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 29.9 + 1.7) * 31947.29) % 1.0;
      const angle = (Math.floor(i / 3) * 2.1 + h1 * 0.55) % (Math.PI * 2);
      const dist = crater.radius * (0.94 + h2 * 0.24);
      let x = crater.x + Math.cos(angle) * dist;
      let z = crater.z + Math.sin(angle) * dist;
      // Keep the Spawn-to-Stargate sightline & all walkways/decks free of obstructing shards
      if (x > -13 && x < 8 && z > -20 && z < 16) {
        x -= 15;
      }
      if (isInsideWalkwayOrDeckCorridor(x, z, 3.5)) continue;
      const sy = 0.72 + h3 * 1.25;
      const sxz = 0.78 + h1 * 0.82;
      const gy = getMinGroundHeight(x, z, sxz * 1.2);
      crystalSpecs.push({
        x,
        y: gy - 1.15,
        z,
        sx: sxz,
        sy,
        sz: sxz * (0.85 + h2 * 0.30),
        rx: (h1 - 0.5) * 0.14,
        ry: h2 * Math.PI * 2.0,
        rz: (h3 - 0.5) * 0.14
      });
    }
    const { group: crystalsGroup } = buildMultiVariantInstancedGroup(
      'ShatteredObsidianCrystals',
      crystalVariants,
      this.magmaticObsidianMaterial,
      crystalSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scene.add(crystalsGroup);

    // Subtle localized bounce lights from glowing fissures onto surrounding talus gravel
    const fissureLightCoords: Array<[number, number, string]> = [
      [-26, -12, '#38bdf8'],
      [28, -14, '#ff8c3a'],
      [-32, -44, '#ff8c3a']
    ];
    for (const [fx, fz, fCol] of fissureLightCoords) {
      const fLight = new THREE.PointLight(fCol, 1.6, 18, 1.6);
      fLight.position.set(fx, getCosmicBlackHoleHeight(fx, fz) + 1.8, fz);
      this.scene.add(fLight);
    }

    // 4. Ground Scatter & Grounding Debris (`CosmicGroundScatter`)
    this.buildCosmicGroundScatter(granitePbr);
  }

  private buildCosmicGroundScatter(granitePbr: PbrTextureSet): void {
    const scatterMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: 0xa8b2c4,
        map: this.basaltPbrSet ? this.basaltPbrSet.map : granitePbr.map,
        normalMap: this.basaltPbrSet ? this.basaltPbrSet.normalMap : granitePbr.normalMap,
        normalScale: new THREE.Vector2(1.3, 1.3),
        roughnessMap: this.basaltPbrSet ? this.basaltPbrSet.roughnessMap : granitePbr.roughnessMap,
        aoMap: this.basaltPbrSet ? this.basaltPbrSet.aoMap : granitePbr.aoMap,
        aoMapIntensity: 0.72,
        roughness: 0.92,
        metalness: 0.04,
        envMapIntensity: 0.36
      }),
      {
        macroScale: 0.24,
        mossHeight: 0.0,
        mossColor: '#60687c',
        dampRoughness: 0.92,
        dirtTint: '#42495a'
      }
    );

    const scatterGeos = [1.1, 3.3, 6.5, 9.8].map((s) => createCosmicScatterGeo(s));
    const scatterSpecs: InstanceTransformSpec[] = [];

    const addScatterCluster = (cx: number, cz: number, count: number, minR: number, maxR: number, minScale: number, maxScale: number, seedOffset: number) => {
      for (let i = 0; i < count; i++) {
        const idx = seedOffset + i;
        const h1 = Math.abs(Math.sin(idx * 17.31 + 0.9) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin(idx * 53.17 + 2.3) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin(idx * 89.43 + 4.1) * 28471.63) % 1.0;
        const ang = (i / count) * Math.PI * 2 + (h1 - 0.5) * 0.45;
        const rad = minR + Math.pow(h2, 1.35) * (maxR - minR);
        const x = cx + Math.cos(ang) * rad;
        const z = cz + Math.sin(ang) * rad;
        if (isInsideWalkwayOrDeckCorridor(x, z, 3.05)) continue;
        const sc = minScale + h3 * (maxScale - minScale);
        const gy = getMinGroundHeight(x, z, sc * 0.55);
        scatterSpecs.push({
          x,
          y: gy - sc * 0.14,
          z,
          sx: sc * (0.85 + h1 * 0.55),
          sy: sc * (0.50 + h2 * 0.60),
          sz: sc * (0.82 + h3 * 0.52),
          rx: (h1 - 0.5) * 0.36,
          ry: h2 * Math.PI * 2.0,
          rz: (h3 - 0.5) * 0.36
        });
      }
    };

    // Dense talus & gravel skirts grounding every hero landmark, test anchor, outer rig, terrace, and arch buttress
    const groundingAnchors: Array<[number, number, number, number, number]> = [
      [-4, -16, 22, 6.2, 12.2],   // Legacy Stargate test anchor coverage
      [1.5, -17.5, 28, 7.6, 13.8], // QuantumStargatePortal plinth skirt
      [24, 14, 28, 7.2, 12.2],
      [34, 24, 22, 6.2, 11.5],
      [14.2, 6.6, 12, 0.12, 1.25], // Rover safe flank outside catwalk buffer
      [-13.0, 9.8, 16, 0.15, 0.85], // ExplorerFlag talus skirt outside walkway & spur buffer, within 3.75m of (-10, 11)
      [-15.5, 23.5, 22, 8.8, 12.6], // Outside SpawnObservationDeck exclusion
      [-46, -24, 28, 7.2, 14.2],
      // Outer plains rigs & stepped bay terraces (NE, SE, SW, NW, East)
      [54, -40, 26, 8.2, 14.5],
      [58, 56, 26, 8.0, 14.2],
      [-56, 54, 26, 8.0, 14.2],
      [-68, -48, 24, 8.2, 14.2],
      [62, -6, 24, 7.2, 13.0],
      [-48 - Math.cos(0.42) * 26.8, -68 + Math.sin(0.42) * 26.8, 28, 3.8, 12.2],
      [-48 + Math.cos(0.42) * 26.8, -68 - Math.sin(0.42) * 26.8, 28, 3.8, 12.2],
      [-98 - Math.cos(0.56) * 21.0, -58 + Math.sin(0.56) * 21.0, 22, 3.8, 11.2],
      [-98 + Math.cos(0.56) * 21.0, -58 - Math.sin(0.56) * 21.0, 22, 3.8, 11.2],
      [64 - Math.cos(-0.52) * 17.5, -76 + Math.sin(-0.52) * 17.5, 20, 3.4, 10.0],
      [64 + Math.cos(-0.52) * 17.5, -76 - Math.sin(-0.52) * 17.5, 20, 3.4, 10.0],
      [96 - Math.cos(-0.78) * 13.4, -50 + Math.sin(-0.78) * 13.4, 18, 3.0, 9.0],
      [96 + Math.cos(-0.78) * 13.4, -50 - Math.sin(-0.78) * 13.4, 18, 3.0, 9.0],
      [-96 - Math.cos(-0.35) * 17.2, 54 + Math.sin(-0.35) * 17.2, 18, 3.0, 9.5],
      [-96 + Math.cos(-0.35) * 17.2, 54 - Math.sin(-0.35) * 17.2, 18, 3.0, 9.5],
      [102 - Math.cos(0.68) * 12.4, 58 + Math.sin(0.68) * 12.4, 18, 3.0, 9.0],
      [102 + Math.cos(0.68) * 12.4, 58 - Math.sin(0.68) * 12.4, 18, 3.0, 9.0],
      [-148 - Math.cos(1.32) * 20.1, 14 + Math.sin(1.32) * 20.1, 18, 3.5, 10.5],
      [-148 + Math.cos(1.32) * 20.1, 14 - Math.sin(1.32) * 20.1, 18, 3.5, 10.5]
    ];
    groundingAnchors.forEach(([gx, gz, cnt, rMin, rMax], idx) => {
      addScatterCluster(gx, gz, cnt, rMin, rMax, 0.28, 1.25, 1000 + idx * 50);
    });

    // Talus aprons & East/NE/SE/NW/W/SW crater-rim boulder clusters (preserving NNI < 0.85 clustering)
    const riftClusters: Array<[number, number]> = [
      [-13, -12],
      [9, -24],
      [-19, -36],
      [-28, -56],
      [22, -8],
      [-26, -14],
      [16, 30],
      [-24, 28],
      [-30, 8],
      [36, -6],
      [-26, -12],
      [28, -14],
      [-32, -44],
      [34, -46],
      [-58, -32],
      [56, -34],
      [-46, 36],
      [48, 34],
      // East & SE cratered plains boulder clusters
      [58, 12],
      [74, 54],
      [48, 86],
      [72, 24],
      // NE cratered plains boulder clusters
      [42, -40],
      [66, -24],
      [78, -54],
      // NW cratered plains boulder clusters
      [-56, -42],
      [-76, -30],
      [-86, -68],
      // W cratered plains boulder clusters
      [-62, -6],
      [-82, 8],
      [-94, -18],
      // SW cratered plains boulder clusters
      [-42, 48],
      [-64, 38],
      [-76, 72]
    ];
    riftClusters.forEach(([rx, rz], idx) => {
      addScatterCluster(rx, rz, 24, 0.55, 6.2, 0.24, 1.08, 2200 + idx * 70);
    });

    const { group: scatterGroup, meshes, baseCounts } = buildMultiVariantInstancedGroup(
      'CosmicGroundScatter',
      scatterGeos,
      scatterMat,
      scatterSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scatterMeshes = meshes;
    this.scatterBaseCounts = baseCounts;
    this.scene.add(scatterGroup);
  }

  /**
   * Builds a grounded Spawn Observation Deck at (-15.5, 23.5) with metal grating,
   * safety stanchions, telemetry console, and branching modular grated walkways + cable conduits
   * connecting Spawn -> Explorer Flag -> Quantum Stargate -> Rover & Outpost -> Observatory.
   */
  private buildSpawnDeckAndWalkways(): void {
    const titaniumTexProps = this.titaniumPbrSet
      ? {
          map: this.titaniumPbrSet.map,
          normalMap: this.titaniumPbrSet.normalMap,
          normalScale: new THREE.Vector2(1.15, 1.15),
          roughnessMap: this.titaniumPbrSet.roughnessMap,
          aoMap: this.titaniumPbrSet.aoMap,
          aoMapIntensity: 0.75
        }
      : {};

    const deckAlloyMat = new THREE.MeshStandardMaterial({
      color: 0x3a4353,
      roughness: 0.44,
      metalness: 0.78,
      envMapIntensity: 0.95,
      ...titaniumTexProps
    });
    const gratingMat = new THREE.MeshStandardMaterial({
      color: 0x2d3442,
      roughness: 0.52,
      metalness: 0.68,
      envMapIntensity: 0.80,
      ...titaniumTexProps
    });
    // Lift crushed shadows on foreground Starbridge & Gantry steel with warm accretion rim + cool portal specular fill
    const injectBrushedMetalRim = (mat: THREE.MeshStandardMaterial, suffix: string) => {
      mat.customProgramCacheKey = () => `cosmic-titanium-rim-${suffix}-v1`;
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vMetalWPos;
            varying vec3 vMetalWNorm;`
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
            vec4 mWPos = vec4( transformed, 1.0 );
            vec3 mWNorm = objectNormal;
            #ifdef USE_INSTANCING
              mWPos = instanceMatrix * mWPos;
              mWNorm = mat3( instanceMatrix ) * mWNorm;
            #endif
            mWPos = modelMatrix * mWPos;
            vMetalWPos = mWPos.xyz;
            vMetalWNorm = normalize( mat3( modelMatrix ) * mWNorm );`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vMetalWPos;
            varying vec3 vMetalWNorm;`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            vec3 mN = normalize( vMetalWNorm );
            vec3 mV = normalize( cameraPosition - vMetalWPos );
            float mFres = pow( max( 1.0 - max( dot( mN, mV ), 0.0 ), 0.0001 ), 3.0 );
            float upBevel = smoothstep( 0.1, 0.9, mN.y );
            vec3 warmRim = vec3( 0.22, 0.095, 0.032 ) * ( 0.08 + 0.92 * mFres ) * ( 0.25 + 0.75 * upBevel );
            vec3 coolFill = vec3( 0.030, 0.068, 0.125 ) * ( 0.12 + 0.88 * mFres );
            totalEmissiveRadiance += warmRim + coolFill;`
          );
      };
    };
    injectBrushedMetalRim(deckAlloyMat, 'alloy');
    injectBrushedMetalRim(gratingMat, 'grating');
    const conduitArmorMat = new THREE.MeshStandardMaterial({
      color: 0x454f63,
      roughness: 0.56,
      metalness: 0.58,
      envMapIntensity: 0.65
    });
    const deckTrimGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 0.95,
      roughness: 0.24
    });
    const gantryAmberMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 1.05,
      roughness: 0.24
    });

    const deckGroup = new THREE.Group();
    deckGroup.name = 'SpawnObservationDeck';
    const sx = -15.5;
    const sz = 23.5;
    const sy = getCosmicBlackHoleHeight(sx, sz);
    deckGroup.position.set(sx, sy, sz);
    deckGroup.rotation.y = 0.08;

    // Stepped octagonal foundation skirt + widened Starbridge forecourt apron embedded deep into lunar regolith
    const baseSkirt = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.2, 2.6, 8), deckAlloyMat);
    baseSkirt.position.set(0, -0.82, 0);
    baseSkirt.castShadow = true;
    baseSkirt.receiveShadow = true;
    deckGroup.add(baseSkirt);

    const upperDeck = new THREE.Mesh(new THREE.CylinderGeometry(4.25, 4.55, 0.24, 8), gratingMat);
    upperDeck.position.set(0, 0.46, 0);
    upperDeck.castShadow = true;
    upperDeck.receiveShadow = true;
    deckGroup.add(upperDeck);

    // Widened Starbridge Forecourt Apron bridging Spawn Deck smoothly into both walkways (no split gap!)
    const forecourtParts: THREE.BufferGeometry[] = [];
    const forecourtTrimCyan: THREE.BufferGeometry[] = [];
    const forecourtTrimAmber: THREE.BufferGeometry[] = [];

    const forePlinth = new THREE.BoxGeometry(6.8, 2.2, 5.4);
    forePlinth.translate(0, -0.62, -4.6);
    forecourtParts.push(forePlinth);

    const foreDeck = new THREE.BoxGeometry(6.4, 0.22, 5.2);
    foreDeck.translate(0, 0.46, -4.6);
    forecourtParts.push(foreDeck);

    for (const side of [-1, 1]) {
      // Chamfered side armor curbs + recessed cyan emissive guide channels
      const sideCurb = new THREE.BoxGeometry(0.32, 0.24, 5.3);
      sideCurb.translate(side * 3.15, 0.58, -4.6);
      forecourtParts.push(sideCurb);

      const curbGlow = new THREE.BoxGeometry(0.08, 0.06, 4.8);
      curbGlow.translate(side * 2.98, 0.62, -4.6);
      forecourtTrimCyan.push(curbGlow);

      // Armored power conduits + cryo crates flanking the forecourt
      const conduitPipe = new THREE.CylinderGeometry(0.11, 0.11, 5.2, 8);
      conduitPipe.rotateX(Math.PI / 2);
      conduitPipe.translate(side * 2.55, 0.62, -4.5);
      forecourtParts.push(conduitPipe);

      const crate = new THREE.BoxGeometry(0.96, 0.64, 0.72);
      crate.rotateY(side * 0.22);
      crate.translate(side * 2.35, 0.88, -2.55);
      forecourtParts.push(crate);

      const crateBeacon = new THREE.BoxGeometry(0.42, 0.06, 0.08);
      crateBeacon.rotateY(side * 0.22);
      crateBeacon.translate(side * 2.35, 1.12, -2.18);
      forecourtTrimAmber.push(crateBeacon);
    }

    const forecourtMesh = new THREE.Mesh(mergePartsNormalized(forecourtParts, 0.45), deckAlloyMat);
    forecourtMesh.name = 'SpawnStarbridgeForecourt';
    forecourtMesh.castShadow = true;
    forecourtMesh.receiveShadow = true;
    deckGroup.add(forecourtMesh);

    const forecourtCyanMesh = new THREE.Mesh(mergePartsNormalized(forecourtTrimCyan), deckTrimGlowMat);
    deckGroup.add(forecourtCyanMesh);

    const forecourtAmberMesh = new THREE.Mesh(mergePartsNormalized(forecourtTrimAmber), gantryAmberMat);
    deckGroup.add(forecourtAmberMesh);

    // Rear-only safety perimeter stanchions (forward -Z vista completely open — zero bottom-edge horizontal railing!)
    const railParts: THREE.BufferGeometry[] = [];
    const postAngles = [0.28, 0.72, 1.16, 1.60, 2.04, 2.48, 2.86];
    for (let i = 0; i < postAngles.length; i++) {
      const a = postAngles[i];
      const px = Math.cos(a) * 3.85;
      const pz = Math.sin(a) * 3.85;
      const post = new THREE.CylinderGeometry(0.038, 0.048, 0.92, 6);
      post.translate(px, 1.02, pz);
      railParts.push(post);
    }
    const barArcs: Array<[number, number]> = [
      [0.28, 2.86]
    ];
    for (const [aStart, aEnd] of barArcs) {
      const steps = 10;
      for (let s = 0; s < steps; s++) {
        const a0 = aStart + (aEnd - aStart) * (s / steps);
        const a1 = aStart + (aEnd - aStart) * ((s + 1) / steps);
        const p0 = new THREE.Vector3(Math.cos(a0) * 3.85, 1.44, Math.sin(a0) * 3.85);
        const p1 = new THREE.Vector3(Math.cos(a1) * 3.85, 1.44, Math.sin(a1) * 3.85);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);
        const segLen = p0.distanceTo(p1);
        const bar = new THREE.CylinderGeometry(0.030, 0.030, segLen + 0.03, 6);
        bar.rotateX(Math.PI / 2);
        bar.rotateY(Math.atan2(p1.x - p0.x, p1.z - p0.z));
        bar.translate(mid.x, mid.y, mid.z);
        railParts.push(bar);
      }
    }
    const mergedRails = mergePartsNormalized(railParts, 0.4);
    const railsMesh = new THREE.Mesh(mergedRails, gratingMat);
    railsMesh.castShadow = true;
    deckGroup.add(railsMesh);

    // Overhead Sci-Fi Observatory Gantry Arch with recessed armored light housings & crisp brushed steel speculars
    const gantryFrameParts: THREE.BufferGeometry[] = [];
    const gantryCyanParts: THREE.BufferGeometry[] = [];
    const gantryAmberParts: THREE.BufferGeometry[] = [];
    const gz = -4.65;

    for (const side of [-1, 1]) {
      const footing = new THREE.CylinderGeometry(0.62, 0.86, 2.2, 6);
      footing.translate(side * 4.05, -0.45, gz);
      gantryFrameParts.push(footing);

      const pylon = new THREE.BoxGeometry(0.46, 5.05, 0.60);
      pylon.rotateZ(side * 0.14);
      pylon.translate(side * 3.72, 2.65, gz);
      gantryFrameParts.push(pylon);

      // Ribbed structural flanges on pylon faces
      for (let ri = 0; ri < 4; ri++) {
        const rib = new THREE.BoxGeometry(0.56, 0.14, 0.72);
        rib.rotateZ(side * 0.14);
        rib.translate(side * (3.72 - (ri - 1.5) * 0.12 * 0.14), 1.1 + ri * 1.05, gz);
        gantryFrameParts.push(rib);
      }

      const brace = new THREE.BoxGeometry(0.24, 2.65, 0.26);
      brace.rotateX(-0.56);
      brace.translate(side * 3.72, 1.45, gz + 0.95);
      gantryFrameParts.push(brace);

      const haunch = new THREE.BoxGeometry(1.65, 0.36, 0.52);
      haunch.rotateZ(side * 0.42);
      haunch.translate(side * 2.88, 4.78, gz);
      gantryFrameParts.push(haunch);

      // Recessed armored light channel housing (dark frame collar + louver bars + recessed cyan optic lens)
      const lightCowl = new THREE.BoxGeometry(0.24, 2.20, 0.26);
      lightCowl.rotateZ(side * 0.14);
      lightCowl.translate(side * 3.44, 2.45, gz + 0.14);
      gantryFrameParts.push(lightCowl);

      for (let li = -2; li <= 2; li++) {
        const louver = new THREE.BoxGeometry(0.26, 0.06, 0.28);
        louver.rotateZ(side * 0.14);
        louver.translate(side * (3.44 - li * 0.055), 2.45 + li * 0.40, gz + 0.16);
        gantryFrameParts.push(louver);
      }

      const pylonLens = new THREE.BoxGeometry(0.06, 1.98, 0.12);
      pylonLens.rotateZ(side * 0.14);
      pylonLens.translate(side * 3.40, 2.45, gz + 0.18);
      gantryCyanParts.push(pylonLens);

      // Recessed shoulder flood housing + amber beacon lens
      const shoulderCowl = new THREE.BoxGeometry(0.36, 0.22, 0.34);
      shoulderCowl.translate(side * 3.38, 5.02, gz + 0.22);
      gantryFrameParts.push(shoulderCowl);

      const shoulderAmber = new THREE.BoxGeometry(0.20, 0.10, 0.14);
      shoulderAmber.translate(side * 3.38, 5.02, gz + 0.30);
      gantryAmberParts.push(shoulderAmber);
    }

    const topBeam = new THREE.BoxGeometry(6.8, 0.36, 0.66);
    topBeam.translate(0, 5.18, gz);
    gantryFrameParts.push(topBeam);

    const subCanopy = new THREE.BoxGeometry(5.6, 0.18, 0.88);
    subCanopy.translate(0, 4.92, gz + 0.10);
    gantryFrameParts.push(subCanopy);

    // Recessed underside floodlight pods with protective cowls
    for (let bi = -2; bi <= 2; bi++) {
      const bx = bi * 1.15;
      const pod = new THREE.BoxGeometry(0.46, 0.20, 0.42);
      pod.translate(bx, 4.76, gz + 0.18);
      gantryFrameParts.push(pod);

      const beacon = new THREE.BoxGeometry(0.26, 0.05, 0.14);
      beacon.translate(bx, 4.65, gz + 0.20);
      if (Math.abs(bi) === 1) gantryAmberParts.push(beacon);
      else gantryCyanParts.push(beacon);
    }

    const gantryMesh = new THREE.Mesh(mergePartsNormalized(gantryFrameParts, 0.45), deckAlloyMat);
    gantryMesh.name = 'SpawnObservatoryGantry';
    gantryMesh.castShadow = true;
    gantryMesh.receiveShadow = true;
    deckGroup.add(gantryMesh);

    const gantryCyanMesh = new THREE.Mesh(mergePartsNormalized(gantryCyanParts), deckTrimGlowMat);
    deckGroup.add(gantryCyanMesh);

    const gantryAmberMesh = new THREE.Mesh(mergePartsNormalized(gantryAmberParts), gantryAmberMat);
    deckGroup.add(gantryAmberMesh);

    // Warm accretion bounce + cool portal fill lights lifting gantry steel & forecourt bevels cleanly
    const gantryWarmBounce = new THREE.PointLight('#ff9e44', 2.2, 24, 1.4);
    gantryWarmBounce.position.set(-2.6, 3.6, -1.2);
    deckGroup.add(gantryWarmBounce);

    const gantryCyanFill = new THREE.PointLight('#38bdf8', 1.8, 22, 1.45);
    gantryCyanFill.position.set(2.8, 3.4, -2.0);
    deckGroup.add(gantryCyanFill);

    // Telemetry console pod positioned cleanly off the center path

    const consolePod = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.96, 0.42), deckAlloyMat);
    consolePod.position.set(-2.75, 0.96, 1.35);
    consolePod.rotation.y = 2.15;
    consolePod.castShadow = true;
    deckGroup.add(consolePod);

    const consoleFaceMat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      emissive: new THREE.Color('#075985'),
      emissiveIntensity: 0.45,
      roughness: 0.25
    });
    const consoleFace = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.24, 0.05), consoleFaceMat);
    consoleFace.position.set(-2.62, 1.34, 1.24);
    consoleFace.rotation.set(-0.45, 2.15, 0);
    deckGroup.add(consoleFace);

    const deckPoolLight = new THREE.PointLight('#38bdf8', 1.4, 14, 1.6);
    deckPoolLight.position.set(0, 2.2, -3.2);
    deckGroup.add(deckPoolLight);

    this.scene.add(deckGroup);

    // Grounded Hexagonal Walkway Junction Pad at (-7.2, 6.2) where the Outpost bridge branches cleanly forward of Spawn
    const jx = -7.2;
    const jz = 6.2;
    const jy = getMinGroundHeight(jx, jz, 2.2);
    const juncBase = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.95, 1.6, 6), deckAlloyMat);
    juncBase.name = 'WalkwayJunctionPlinth';
    juncBase.position.set(jx, jy - 0.35, jz);
    juncBase.castShadow = true;
    juncBase.receiveShadow = true;
    this.scene.add(juncBase);

    // Modular grated walkway segments with grounded foundation sleeper plinths + regolith drift curbs
    const plateSpecs: Array<{ x: number; y: number; z: number; yaw: number; sx: number; sz: number }> = [];
    const pierSpecs: Array<{ x: number; topY: number; groundY: number; z: number; yaw: number }> = [];
    const plinthParts: THREE.BufferGeometry[] = [];
    const addWalkwayRun = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      count: number,
      width: number,
      length: number,
      elevated = false
    ) => {
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const startBridgeY = getCosmicBlackHoleHeight(x0, z0) + 0.46;
      const endBridgeY = getCosmicBlackHoleHeight(x1, z1) + 0.56;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const px = x0 + (x1 - x0) * t;
        const pz = z0 + (z1 - z0) * t;
        const groundY = getCosmicBlackHoleHeight(px, pz);
        const minG = getMinGroundHeight(px, pz, width * 0.55);
        const deckY = elevated
          ? Math.max(groundY + 0.62, startBridgeY + (endBridgeY - startBridgeY) * t + 0.28)
          : Math.max(groundY + 0.22, startBridgeY + (endBridgeY - startBridgeY) * t - 0.22);
        plateSpecs.push({
          x: px,
          y: deckY,
          z: pz,
          yaw,
          sx: width,
          sz: length
        });

        if (!elevated) {
          // Grounded concrete/alloy sleeper plinth extending well below terrain so dunes never clip or hover
          const skirtBottom = minG - 0.55;
          const skirtH = Math.max(0.70, deckY - 0.08 - skirtBottom);
          const sleeper = new THREE.BoxGeometry(width + 0.34, skirtH, length + 0.06);
          sleeper.translate(0, skirtBottom + skirtH * 0.5, 0);
          sleeper.rotateY(yaw);
          sleeper.translate(px, 0, pz);
          plinthParts.push(sleeper);

          for (const side of [-1, 1]) {
            const curb = new THREE.BoxGeometry(0.14, 0.16, length + 0.08);
            curb.translate(side * (width * 0.5 + 0.05), deckY + 0.08, 0);
            curb.rotateY(yaw);
            curb.translate(px, 0, pz);
            plinthParts.push(curb);
          }
        } else if (i % 2 === 0 || i === 0 || i === count - 1) {
          pierSpecs.push({ x: px, topY: deckY - 0.12, groundY: minG, z: pz, yaw });
        }
      }
    };

    // Widened main entry starbridge: Spawn Forecourt (-15.2, 20.5) -> Flag Spur (-10.2, 12.2) -> Junction (-7.2, 6.2) -> Stargate (0.2, -9.2)
    addWalkwayRun(-15.2, 20.5, -10.2, 12.2, 5, 3.05, 1.88, false);
    addWalkwayRun(-10.2, 12.2, -7.2, 6.2, 4, 2.95, 1.84, false);
    addWalkwayRun(-7.2, 6.2, 0.2, -9.2, 10, 2.85, 1.86, false);
    // Outpost Dome Catwalk Bridge starting from Junction Pad (-7.2, 6.2) -> Outpost airlock deck (18.6, 16.4)
    addWalkwayRun(-7.2, 6.2, 18.6, 16.4, 14, 1.85, 2.12, true);
    // Observatory Causeway: connected ALL THE WAY into AstronomicalObservatory terrace (-41.5, -19.5) on grounded piers (no dead-end!)
    addWalkwayRun(-17.8, 19.0, -41.5, -19.5, 17, 2.05, 2.35, true);

    const plateGeo = new THREE.BoxGeometry(1.0, 0.22, 1.0);
    const walkwayInst = new THREE.InstancedMesh(plateGeo, gratingMat, plateSpecs.length);
    walkwayInst.name = 'LunarModularWalkways';
    walkwayInst.castShadow = true;
    walkwayInst.receiveShadow = true;
    plateSpecs.forEach((p, idx) => {
      this.scratchPos.set(p.x, p.y, p.z);
      this.scratchEuler.set(0, p.yaw, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(p.sx, 1.0, p.sz);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      walkwayInst.setMatrixAt(idx, this.scratchMat4);
    });
    walkwayInst.instanceMatrix.needsUpdate = true;
    this.scene.add(walkwayInst);

    if (plinthParts.length > 0) {
      const mergedPlinths = mergePartsNormalized(plinthParts, 0.45);
      const plinthsMesh = new THREE.Mesh(mergedPlinths, deckAlloyMat);
      plinthsMesh.name = 'LunarWalkwayFoundationSkirts';
      plinthsMesh.castShadow = true;
      plinthsMesh.receiveShadow = true;
      this.scene.add(plinthsMesh);
    }

    // Structural titanium support piers & crossbeam brackets elevating the right-hand dome catwalk above dunes
    if (pierSpecs.length > 0) {
      const pierParts: THREE.BufferGeometry[] = [];
      for (const pier of pierSpecs) {
        const pierBottom = pier.groundY - 1.2;
        const pierHeight = Math.max(1.4, pier.topY - pierBottom);
        const centerY = pierBottom + pierHeight * 0.5;
        for (const side of [-0.62, 0.62]) {
          const leg = new THREE.CylinderGeometry(0.11, 0.16, pierHeight, 8);
          leg.translate(side, centerY, 0);
          leg.rotateY(pier.yaw);
          leg.translate(pier.x, 0, pier.z);
          pierParts.push(leg);

          const foot = new THREE.CylinderGeometry(0.28, 0.42, 0.36, 8);
          foot.translate(side, pier.groundY - 0.04, 0);
          foot.rotateY(pier.yaw);
          foot.translate(pier.x, 0, pier.z);
          pierParts.push(foot);
        }
        const crossbeam = new THREE.BoxGeometry(1.66, 0.18, 0.24);
        crossbeam.translate(0, pier.topY - 0.06, 0);
        crossbeam.rotateY(pier.yaw);
        crossbeam.translate(pier.x, 0, pier.z);
        pierParts.push(crossbeam);

        for (const side of [-0.76, 0.76]) {
          const curb = new THREE.BoxGeometry(0.08, 0.22, 3.6);
          curb.translate(side, pier.topY + 0.22, 0);
          curb.rotateY(pier.yaw);
          curb.translate(pier.x, 0, pier.z);
          pierParts.push(curb);
        }
      }
      const mergedPiers = mergePartsNormalized(pierParts, 0.45);
      const piersMesh = new THREE.Mesh(mergedPiers, deckAlloyMat);
      piersMesh.name = 'ElevatedCatwalkPiers';
      piersMesh.castShadow = true;
      piersMesh.receiveShadow = true;
      this.scene.add(piersMesh);
    }

    // Terrain-hugging armored power-conduit runs + illuminated energy spines connecting all 4 outer plains rigs
    const sampleTerrainPath = (anchors: Array<[number, number]>, stepSize = 4.0, yOffset = 0.16): THREE.Vector3[] => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < anchors.length - 1; i++) {
        const [ax, az] = anchors[i];
        const [bx, bz] = anchors[i + 1];
        const dist = Math.hypot(bx - ax, bz - az);
        const steps = Math.max(2, Math.ceil(dist / stepSize));
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          pts.push(new THREE.Vector3(x, getCosmicBlackHoleHeight(x, z) + yOffset, z));
        }
      }
      const [lx, lz] = anchors[anchors.length - 1];
      pts.push(new THREE.Vector3(lx, getCosmicBlackHoleHeight(lx, lz) + yOffset, lz));
      return pts;
    };

    const conduitPathAnchors: Array<Array<[number, number]>> = [
      [[-13.2, 20.5], [-9.2, 11.5], [-7.2, 6.2], [-1.0, -5.5], [1.0, -11.5]],
      [[-7.2, 6.2], [4.0, 10.5], [14.5, 14.5], [19.8, 16.2]],
      // East & NE cratered plains conduit network (Outpost -> East Depot -> NE Extractor Rig)
      [[29.0, 12.0], [44.0, 2.0], [62.0, -6.0]],
      [[62.0, -6.0], [58.0, -24.0], [54.0, -40.0], [74.0, -54.0]],
      [[26.0, 8.0], [40.0, -14.0], [54.0, -40.0]],
      // SE cratered plains conduit network (Landing Pad -> SE Cargo & Seismic Staging Pad)
      [[34.0, 24.0], [46.0, 40.0], [58.0, 56.0]],
      // NW cratered plains conduit network (including Observatory -> NW Ruin Dock)
      [[-4.0, -22.0], [-28.0, -38.0], [-48.0, -52.0], [-68.0, -48.0], [-82.0, -24.0]],
      [[-46.0, -24.0], [-58.0, -36.0], [-68.0, -48.0]],
      // W cratered plains conduit network
      [[-48.0, -22.0], [-66.0, -10.0], [-86.0, 4.0], [-104.0, 12.0]],
      // SW cratered plains conduit network (Spawn -> SW Relay Sub-Station -> West)
      [[-19.0, 26.0], [-38.0, 40.0], [-56.0, 54.0], [-72.0, 60.0]],
      [[-86.0, 4.0], [-74.0, 34.0], [-56.0, 54.0]]
    ];
    const conduitRuns = conduitPathAnchors.map((a) => sampleTerrainPath(a, 3.8, 0.16));
    const conduitGeos = conduitRuns.map((pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(16, pts.length * 2), 0.18, 7, false));
    const mergedConduits = mergePartsNormalized(conduitGeos, 0.5);
    const conduitMesh = new THREE.Mesh(mergedConduits, conduitArmorMat);
    conduitMesh.name = 'LunarPowerConduits';
    conduitMesh.castShadow = true;
    conduitMesh.receiveShadow = true;
    this.scene.add(conduitMesh);

    // Illuminated cyan energy spine along the top of power conduits so network reads crisply in topdown & mid-vista
    const glowRuns = conduitPathAnchors.map((a) => sampleTerrainPath(a, 3.8, 0.30));
    const glowGeos = glowRuns.map((pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(16, pts.length * 2), 0.055, 5, false));
    const mergedGlowSpines = mergePartsNormalized(glowGeos, 0.5);
    const glowSpineMesh = new THREE.Mesh(mergedGlowSpines, deckTrimGlowMat);
    glowSpineMesh.name = 'LunarConduitGlowSpines';
    this.scene.add(glowSpineMesh);
  }

  /**
   * Builds rich lunar & deep-space exploration landmarks across the Moon surface & sky:
   * - Quantum Stargate Portal framing the Black Hole & Boiling Sun (-4, -16)
   * - Lunar Research Outpost Dome + Solar Arrays + Concave Dish (24, 14)
   * - 6-Wheel Lunar Exploration Rover (14, 10) & Rippling Explorer Banner (-10, 11)
   * - 24 Iridescent Glowing Lunar Aether Crystal Clusters along crater rims
   * - Floating Space Asteroid Belt overhead, Orbiting Space Station & Autonomous Survey Drone
   */
  private buildLunarCosmicLandmarks(): void {
    const titaniumTexProps = this.titaniumPbrSet
      ? {
          map: this.titaniumPbrSet.map,
          normalMap: this.titaniumPbrSet.normalMap,
          normalScale: new THREE.Vector2(1.1, 1.1),
          roughnessMap: this.titaniumPbrSet.roughnessMap,
          aoMap: this.titaniumPbrSet.aoMap,
          aoMapIntensity: 0.72
        }
      : {};

    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.40,
      metalness: 0.72,
      envMapIntensity: 0.52,
      ...titaniumTexProps
    });
    const darkAlloyMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: 0x525d72,
        roughness: 0.50,
        metalness: 0.62,
        envMapIntensity: 0.46,
        ...titaniumTexProps
      }),
      {
        macroScale: 0.22,
        mossHeight: 0.0,
        mossColor: '#667084',
        dampRoughness: 0.72,
        dirtTint: '#464e5f'
      }
    );
    const outpostFloorMat = new THREE.MeshStandardMaterial({
      color: 0x3b4456,
      roughness: 0.82,
      metalness: 0.26,
      envMapIntensity: 0.16,
      ...titaniumTexProps
    });
    const goldFoilMat = new THREE.MeshStandardMaterial({
      color: 0xc27d28,
      roughness: 0.40,
      metalness: 0.80,
      envMapIntensity: 0.72
    });
    const solarPanelMat = new THREE.MeshStandardMaterial({
      color: 0x0f2554,
      emissive: new THREE.Color('#071330'),
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.78
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color('#22d3ee'),
      emissiveIntensity: 1.75,
      roughness: 0.22,
      metalness: 0.1
    });
    const warmHabitatGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfcd38d,
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 0.90,
      roughness: 0.30,
      metalness: 0.08
    });
    this.beaconLightMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 1.85,
      roughness: 0.18
    });

    // ------------------------------------------------------------------
    // 1. HERO QUANTUM STARGATE PORTAL (1.5, -17.5) — Separated right of Gargantua's accretion disk
    // ------------------------------------------------------------------
    const gateGroup = new THREE.Group();
    gateGroup.name = 'QuantumStargatePortal';
    const gateX = 1.5;
    const gateZ = -17.5;
    const gateGroundY = getMinGroundHeight(gateX, gateZ, 8.5);
    gateGroup.position.set(gateX, gateGroundY, gateZ);
    gateGroup.rotation.y = 0.24;

    const gateRadius = 7.2;
    const gateCenterY = gateRadius + 1.45;

    const gateDarkParts: THREE.BufferGeometry[] = [];
    const gateTitaniumParts: THREE.BufferGeometry[] = [];
    const gateGoldParts: THREE.BufferGeometry[] = [];
    const gateCyanParts: THREE.BufferGeometry[] = [];
    const gateWarmParts: THREE.BufferGeometry[] = [];

    // Multi-tiered octagonal basalt-and-titanium plinth (no exposed square box corners in top-down!)
    const plinthLower = new THREE.CylinderGeometry(8.8, 10.4, 1.9, 8);
    plinthLower.rotateY(Math.PI / 8);
    plinthLower.translate(0, -0.42, 0);
    gateDarkParts.push(plinthLower);

    const plinthMid = new THREE.CylinderGeometry(6.8, 7.6, 0.72, 8);
    plinthMid.rotateY(Math.PI / 8);
    plinthMid.translate(0, 0.62, 0);
    gateTitaniumParts.push(plinthMid);

    const plinthDeckTrim = new THREE.TorusGeometry(6.9, 0.16, 8, 8);
    plinthDeckTrim.rotateX(Math.PI / 2);
    plinthDeckTrim.rotateY(Math.PI / 8);
    plinthDeckTrim.translate(0, 0.96, 0);
    gateDarkParts.push(plinthDeckTrim);

    // 8 radial anchor buttress pads around plinth perimeter
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const pad = new THREE.BoxGeometry(1.55, 0.55, 1.85);
      pad.rotateY(-a);
      pad.translate(Math.cos(a) * 8.1, 0.25, Math.sin(a) * 8.1);
      gateDarkParts.push(pad);

      const bolt = new THREE.CylinderGeometry(0.14, 0.18, 0.24, 6);
      bolt.translate(Math.cos(a) * 8.2, 0.58, Math.sin(a) * 8.2);
      gateTitaniumParts.push(bolt);
    }

    // 4 heavy braced A-frame lattice buttresses supporting the Stargate ring + recessed conduits
    const buttressCoords: Array<[number, number, number]> = [
      [-6.0, -2.6, 0.34],
      [6.0, -2.6, -0.34],
      [-6.0, 2.6, 0.34],
      [6.0, 2.6, -0.34]
    ];
    for (const [bx, bz, tilt] of buttressCoords) {
      const pylon = new THREE.CylinderGeometry(0.42, 0.86, 5.6, 8);
      pylon.rotateZ(tilt);
      pylon.rotateX(bz > 0 ? -0.22 : 0.22);
      pylon.translate(bx, 3.0, bz);
      gateDarkParts.push(pylon);

      const collar = new THREE.CylinderGeometry(0.62, 0.68, 0.34, 8);
      collar.rotateZ(tilt);
      collar.rotateX(bz > 0 ? -0.22 : 0.22);
      collar.translate(bx * 0.96, 2.2, bz * 0.92);
      gateTitaniumParts.push(collar);

      const conduit = new THREE.CylinderGeometry(0.09, 0.09, 4.9, 8);
      conduit.rotateZ(tilt);
      conduit.rotateX(bz > 0 ? -0.22 : 0.22);
      conduit.translate(bx * 0.94, 3.0, bz * 0.88);
      gateCyanParts.push(conduit);
    }

    // Stepped grated approach ramp + handrail stanchions facing Spawn (-Z/+Z)
    const rampBase = new THREE.BoxGeometry(6.4, 0.55, 4.4);
    rampBase.rotateX(0.12);
    rampBase.translate(0, 0.28, 7.6);
    gateDarkParts.push(rampBase);

    for (let step = 0; step < 3; step++) {
      const tread = new THREE.BoxGeometry(5.6, 0.14, 0.92);
      tread.translate(0, 0.22 + step * 0.24, 9.2 - step * 1.1);
      gateTitaniumParts.push(tread);
    }

    // Primary chamfered Stargate rings + recessed glyph collar + 36 hull armor plates
    const outerRing = new THREE.TorusGeometry(gateRadius, 0.52, 16, 96);
    outerRing.translate(0, gateCenterY, 0);
    gateTitaniumParts.push(outerRing);

    const innerRing = new THREE.TorusGeometry(gateRadius - 0.48, 0.22, 14, 96);
    innerRing.translate(0, gateCenterY, 0);
    gateDarkParts.push(innerRing);

    const filigreeRing = new THREE.TorusGeometry(gateRadius - 0.82, 0.10, 12, 96);
    filigreeRing.translate(0, gateCenterY, 0);
    gateGoldParts.push(filigreeRing);

    // 36 segmented metallic hull armor ribs & engraved geometric glyph bars around the ring
    for (let s = 0; s < 36; s++) {
      const a = (s / 36) * Math.PI * 2;
      const rx = Math.cos(a) * (gateRadius + 0.04);
      const ry = gateCenterY + Math.sin(a) * (gateRadius + 0.04);
      const armorPlate = new THREE.BoxGeometry(0.46, 0.94, 1.18);
      armorPlate.rotateZ(a);
      armorPlate.translate(rx, ry, 0);
      gateDarkParts.push(armorPlate);

      const glyphBar = new THREE.BoxGeometry(0.10, 0.42, 1.24);
      glyphBar.rotateZ(a);
      glyphBar.translate(Math.cos(a) * (gateRadius - 0.44), gateCenterY + Math.sin(a) * (gateRadius - 0.44), 0);
      if (s % 3 === 0) gateCyanParts.push(glyphBar);
      else gateGoldParts.push(glyphBar);
    }

    // 12 detailed chevron assemblies (housing + recessed glowing rune core + twin side fins)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI * 0.5;
      const cx = Math.cos(a) * (gateRadius + 0.34);
      const cy = gateCenterY + Math.sin(a) * (gateRadius + 0.34);
      const rotZ = a - Math.PI * 0.5;

      const housing = new THREE.BoxGeometry(0.84, 1.26, 0.96);
      housing.rotateZ(rotZ);
      housing.translate(cx, cy, 0);
      gateDarkParts.push(housing);

      const core = new THREE.BoxGeometry(0.30, 0.78, 1.06);
      core.rotateZ(rotZ);
      core.translate(cx, cy, 0);
      if (i % 2 === 0) gateCyanParts.push(core);
      else gateWarmParts.push(core);

      for (const fSide of [-1, 1]) {
        const fin = new THREE.BoxGeometry(0.14, 0.98, 0.58);
        fin.translate(fSide * 0.50, 0, 0);
        fin.rotateZ(rotZ);
        fin.translate(cx, cy, 0);
        gateTitaniumParts.push(fin);
      }
    }

    // Fine micro-motif flange bolts around ring face (ensuring rich close-up ultra-fine detail < 0.26m)
    for (let b = 0; b < 24; b++) {
      const a = (b / 24) * Math.PI * 2;
      for (const zSide of [-0.52, 0.52]) {
        const bolt = new THREE.CylinderGeometry(0.08, 0.08, 0.12, 6);
        bolt.rotateX(Math.PI / 2);
        bolt.translate(Math.cos(a) * gateRadius, gateCenterY + Math.sin(a) * gateRadius, zSide);
        gateTitaniumParts.push(bolt);
      }
    }

    const addMergedGateMesh = (parts: THREE.BufferGeometry[], mat: THREE.Material, castShadow: boolean, uvScale?: number) => {
      if (parts.length === 0) return;
      const geo = mergePartsNormalized(parts, uvScale);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      gateGroup.add(mesh);
    };
    addMergedGateMesh(gateDarkParts, darkAlloyMat, true, 0.32);
    addMergedGateMesh(gateTitaniumParts, titaniumMat, true, 0.35);
    addMergedGateMesh(gateGoldParts, goldFoilMat, false);
    addMergedGateMesh(gateCyanParts, cyanGlowMat, false);
    addMergedGateMesh(gateWarmParts, warmHabitatGlowMat, false);

    // Translucent gravitational-warped dark abyssal vortex inside the Stargate (zero milky white fog!)
    this.portalVortexMaterial = createPortalAbyssalVortexMaterial();
    const vortexMesh = new THREE.Mesh(new THREE.CircleGeometry(gateRadius - 0.52, 64), this.portalVortexMaterial);
    vortexMesh.position.set(0, gateCenterY, 0);
    vortexMesh.renderOrder = 3;
    gateGroup.add(vortexMesh);

    // Subtle ground contact halo under the Stargate plinth
    this.portalGroundHaloMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBassEnergy: { value: 0 }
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
        uniform float uBassEnergy;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float dRing = fract(r * 2.0 - uTime * 0.28) - 0.5;
          float ringWave = exp(-(dRing * dRing) * 28.0);
          float outerFade = (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.24, 0.44, r);
          vec3 col = mix(vec3(0.10, 0.42, 0.72), vec3(0.32, 0.22, 0.64), r);
          float alpha = outerFade * (0.015 + 0.045 * ringWave) * (0.85 + uBassEnergy * 0.20);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const groundHaloGeo = new THREE.RingGeometry(4.5, 12.2, 40, 4);
    groundHaloGeo.rotateX(-Math.PI / 2);
    const ghPos = groundHaloGeo.attributes.position;
    const ghUv = groundHaloGeo.attributes.uv;
    const cosGate = Math.cos(gateGroup.rotation.y);
    const sinGate = Math.sin(gateGroup.rotation.y);
    for (let i = 0; i < ghPos.count; i++) {
      const lx = ghPos.getX(i);
      const lz = ghPos.getZ(i) + 0.5;
      const wx = gateX + lx * cosGate + lz * sinGate;
      const wz = gateZ - lx * sinGate + lz * cosGate;
      const localY = getCosmicBlackHoleHeight(wx, wz) - gateGroundY + 0.14;
      ghPos.setXYZ(i, lx, localY, lz);
      ghUv.setXY(i, lx / 24.4 + 0.5, (lz - 0.5) / 24.4 + 0.5);
    }
    groundHaloGeo.computeVertexNormals();
    const groundHaloMesh = new THREE.Mesh(groundHaloGeo, this.portalGroundHaloMaterial);
    groundHaloMesh.name = 'QuantumStargateGroundHalo';
    groundHaloMesh.renderOrder = 2;
    gateGroup.add(groundHaloMesh);

    this.portalOuterRing = new THREE.Mesh(
      new THREE.TorusGeometry(gateRadius + 0.96, 0.06, 8, 64),
      cyanGlowMat
    );
    this.portalOuterRing.position.set(0, gateCenterY, 0);
    gateGroup.add(this.portalOuterRing);

    const portalLight = new THREE.PointLight('#38bdf8', 2.6, 34, 1.5);
    portalLight.position.set(0, gateCenterY * 0.55, 2.2);
    gateGroup.add(portalLight);

    // Soft front-facing fill light so weathered titanium armor plates, bolts & chevrons read crisply in closeup
    const portalFrontFill = new THREE.PointLight('#ffd6a5', 2.2, 26, 1.4);
    portalFrontFill.position.set(-4.5, gateCenterY * 0.72, 9.5);
    gateGroup.add(portalFrontFill);

    this.scene.add(gateGroup);

    // ------------------------------------------------------------------
    // 2. LUNAR RESEARCH OUTPOST (24, 14) — Chamfered Titanium Habitat, Reflective Geodesic Glass, Concave Parabolic Dish & Solar Wings
    // ------------------------------------------------------------------
    const outpostGroup = new THREE.Group();
    outpostGroup.name = 'LunarResearchOutpost';
    const outX = 24;
    const outZ = 14;
    const outY = getCosmicBlackHoleHeight(outX, outZ);
    outpostGroup.position.set(outX, outY, outZ);
    outpostGroup.rotation.y = -0.55;

    const outDarkParts: THREE.BufferGeometry[] = [];
    const outTitaniumParts: THREE.BufferGeometry[] = [];
    const outGoldParts: THREE.BufferGeometry[] = [];
    const outSolarParts: THREE.BufferGeometry[] = [];
    const outCyanParts: THREE.BufferGeometry[] = [];
    const outWarmParts: THREE.BufferGeometry[] = [];

    // Stepped chamfered octagonal foundation deck + 12 perimeter anchor piers
    const deckBase = new THREE.CylinderGeometry(7.2, 8.2, 1.45, 8);
    deckBase.translate(0, -0.15, 0);
    outDarkParts.push(deckBase);

    const deckPlat = new THREE.CylinderGeometry(6.6, 7.0, 0.24, 16);
    deckPlat.translate(0, 0.62, 0);
    // Built as separate matte deck floor mesh below so it never reflects blown-out white glare
    const deckFloorMesh = new THREE.Mesh(deckPlat, outpostFloorMat);
    deckFloorMesh.castShadow = true;
    deckFloorMesh.receiveShadow = true;
    outpostGroup.add(deckFloorMesh);

    for (let b = 0; b < 12; b++) {
      const ba = (b / 12) * Math.PI * 2;
      const bolt = new THREE.CylinderGeometry(0.14, 0.20, 0.48, 8);
      bolt.translate(Math.cos(ba) * 7.1, 0.48, Math.sin(ba) * 7.1);
      outTitaniumParts.push(bolt);

      // Perimeter safety handrail stanchions around outpost terrace
      const post = new THREE.CylinderGeometry(0.035, 0.045, 0.85, 6);
      post.translate(Math.cos(ba) * 6.45, 1.14, Math.sin(ba) * 6.45);
      outTitaniumParts.push(post);
    }

    // Crisp external radiator louver fins & rooftop telemetry antenna mast on main dome crown
    for (let lf = 0; lf < 4; lf++) {
      const la = (lf / 4) * Math.PI * 2 + 0.4;
      const louver = new THREE.BoxGeometry(0.92, 0.48, 0.16);
      louver.rotateY(-la);
      louver.translate(Math.cos(la) * 4.48, 1.28, Math.sin(la) * 4.48);
      outDarkParts.push(louver);
    }
    const crownHub = new THREE.CylinderGeometry(0.62, 0.92, 0.36, 12);
    crownHub.translate(0, 4.98, 0);
    outTitaniumParts.push(crownHub);
    const crownMast = new THREE.CylinderGeometry(0.035, 0.06, 2.1, 8);
    crownMast.translate(0, 6.05, 0);
    outDarkParts.push(crownMast);
    const crownBeacon = new THREE.CylinderGeometry(0.07, 0.08, 0.14, 8);
    crownBeacon.translate(0, 7.15, 0);
    outCyanParts.push(crownBeacon);

    // Geodesic structural dome frame + external radiator fins
    for (let r = 0; r < 6; r++) {
      const arch = new THREE.TorusGeometry(4.24, 0.10, 8, 48, Math.PI);
      arch.rotateY((r / 6) * Math.PI);
      arch.translate(0, 0.72, 0);
      outTitaniumParts.push(arch);
    }
    const equatorRing = new THREE.TorusGeometry(4.26, 0.16, 10, 48);
    equatorRing.rotateX(Math.PI / 2);
    equatorRing.translate(0, 0.76, 0);
    outDarkParts.push(equatorRing);

    const midDomeRing = new THREE.TorusGeometry(3.04, 0.08, 8, 40);
    midDomeRing.rotateX(Math.PI / 2);
    midDomeRing.translate(0, 3.68, 0);
    outTitaniumParts.push(midDomeRing);

    // Realistic low-glare dark-tinted glass dome revealing detailed interior lab silhouettes
    const habitatGlass = new THREE.Mesh(
      new THREE.SphereGeometry(4.18, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({
        color: 0x0f1b2e,
        emissive: new THREE.Color('#091324'),
        emissiveIntensity: 0.22,
        roughness: 0.26,
        metalness: 0.16,
        envMapIntensity: 0.36,
        transparent: true,
        opacity: 0.28,
        depthWrite: false
      })
    );
    habitatGlass.position.set(0, 0.72, 0);
    outpostGroup.add(habitatGlass);

    // Interior lab furniture silhouettes visible inside the glass dome (consoles, holo-table, columns)
    const centralPillar = new THREE.CylinderGeometry(0.55, 0.72, 2.8, 8);
    centralPillar.translate(0, 2.1, 0);
    outDarkParts.push(centralPillar);

    const holoTable = new THREE.CylinderGeometry(1.45, 1.15, 0.65, 10);
    holoTable.translate(0, 1.05, 0);
    outTitaniumParts.push(holoTable);

    const holoRing = new THREE.TorusGeometry(1.15, 0.06, 8, 24);
    holoRing.rotateX(Math.PI / 2);
    holoRing.translate(0, 1.55, 0);
    outCyanParts.push(holoRing);

    for (let d = 0; d < 5; d++) {
      const da = (d / 5) * Math.PI * 2 + 0.3;
      const desk = new THREE.BoxGeometry(0.95, 0.85, 0.52);
      desk.rotateY(-da);
      desk.translate(Math.cos(da) * 2.55, 1.15, Math.sin(da) * 2.55);
      outDarkParts.push(desk);

      const screen = new THREE.BoxGeometry(0.68, 0.34, 0.06);
      screen.rotateY(-da);
      screen.translate(Math.cos(da) * 2.42, 1.65, Math.sin(da) * 2.42);
      outWarmParts.push(screen);
    }

    // Forward pressurized airlock bay + mullioned visor + thermal blanket panels + telemetry kiosk + cargo crates
    const airlock = new THREE.BoxGeometry(2.2, 2.25, 3.2);
    airlock.translate(0, 1.75, 4.4);
    outTitaniumParts.push(airlock);

    const airlockCollar = new THREE.BoxGeometry(2.45, 0.35, 2.8);
    airlockCollar.translate(0, 2.95, 4.3);
    outDarkParts.push(airlockCollar);

    const airlockVisorFrame = new THREE.BoxGeometry(1.26, 0.80, 0.14);
    airlockVisorFrame.translate(0, 2.02, 5.98);
    outDarkParts.push(airlockVisorFrame);

    const airlockVisor = new THREE.BoxGeometry(1.06, 0.60, 0.10);
    airlockVisor.translate(0, 2.02, 6.03);
    outWarmParts.push(airlockVisor);

    const airlockMullion = new THREE.BoxGeometry(0.07, 0.66, 0.18);
    airlockMullion.translate(0, 2.02, 6.04);
    outDarkParts.push(airlockMullion);

    const consoleStand = new THREE.BoxGeometry(0.45, 1.05, 0.35);
    consoleStand.translate(1.35, 1.15, 5.7);
    outDarkParts.push(consoleStand);

    const consoleScr = new THREE.BoxGeometry(0.32, 0.24, 0.06);
    consoleScr.translate(1.35, 1.48, 5.89);
    outCyanParts.push(consoleScr);

    for (const [cx, cz, ry] of [
      [-3.2, 4.2, 0.25],
      [-4.1, 3.6, -0.4],
      [3.6, 3.8, 0.6]
    ] as Array<[number, number, number]>) {
      const crate = new THREE.BoxGeometry(0.95, 0.72, 0.78);
      crate.rotateY(ry);
      crate.translate(cx, 1.08, cz);
      outGoldParts.push(crate);
    }

    // Articulated Twin Solar Wing Arrays + Floodlights
    for (const side of [-1, 1]) {
      const mast = new THREE.CylinderGeometry(0.14, 0.22, 2.8, 8);
      mast.translate(side * 6.6, 1.45, -1.6);
      outDarkParts.push(mast);

      const panel = new THREE.BoxGeometry(3.9, 0.08, 2.25);
      panel.rotateX(0.42);
      panel.translate(side * 6.6, 2.85, -1.6);
      outSolarParts.push(panel);

      const frame = new THREE.BoxGeometry(4.06, 0.06, 2.38);
      frame.rotateX(0.42);
      frame.translate(side * 6.6, 2.80, -1.6);
      outTitaniumParts.push(frame);

      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 3.8, 0.78, -0.6),
        new THREE.Vector3(side * 5.2, 0.72, -1.1),
        new THREE.Vector3(side * 6.6, 0.82, -1.6)
      ]);
      outDarkParts.push(new THREE.TubeGeometry(cableCurve, 20, 0.09, 8, false));

      const floodPole = new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8);
      floodPole.translate(side * 4.8, 2.25, 3.6);
      outTitaniumParts.push(floodPole);

      const floodHead = new THREE.BoxGeometry(0.42, 0.22, 0.24);
      floodHead.translate(side * 4.8, 3.85, 3.72);
      outWarmParts.push(floodHead);
    }

    // Secondary Pressurized Lunar Lab / Thermal Bay (replaces cartoon toy mint gumdrop!)
    const corridorTube = new THREE.CylinderGeometry(0.92, 0.92, 5.0, 10);
    corridorTube.rotateZ(Math.PI / 2);
    corridorTube.translate(-5.5, 1.62, 1.8);
    outTitaniumParts.push(corridorTube);

    const secDeck = new THREE.CylinderGeometry(3.4, 4.3, 1.8, 8);
    secDeck.translate(-8.6, -0.22, 1.8);
    outDarkParts.push(secDeck);

    const secHull = new THREE.CylinderGeometry(2.65, 2.95, 2.25, 8);
    secHull.translate(-8.6, 1.65, 1.8);
    outTitaniumParts.push(secHull);

    const secRoof = new THREE.CylinderGeometry(1.65, 2.65, 0.85, 8);
    secRoof.translate(-8.6, 3.20, 1.8);
    outDarkParts.push(secRoof);

    // Gold Kapton MLI blanket bands & recessed warm observation slit windows on secondary bay
    const secFoil = new THREE.CylinderGeometry(2.78, 2.86, 0.46, 8);
    secFoil.translate(-8.6, 1.05, 1.8);
    outGoldParts.push(secFoil);

    for (let wi = 0; wi < 4; wi++) {
      const wa = (wi / 4) * Math.PI * 2 + Math.PI * 0.25;
      const outerFrame = new THREE.BoxGeometry(1.28, 0.68, 0.14);
      outerFrame.rotateY(-wa);
      outerFrame.translate(-8.6 + Math.cos(wa) * 2.71, 2.02, 1.8 + Math.sin(wa) * 2.71);
      outDarkParts.push(outerFrame);

      const winFrame = new THREE.BoxGeometry(1.06, 0.46, 0.10);
      winFrame.rotateY(-wa);
      winFrame.translate(-8.6 + Math.cos(wa) * 2.76, 2.02, 1.8 + Math.sin(wa) * 2.76);
      outWarmParts.push(winFrame);

      // Center vertical window mullion so observation slits look architectural rather than flat stickers
      const mullion = new THREE.BoxGeometry(0.08, 0.54, 0.18);
      mullion.rotateY(-wa);
      mullion.translate(-8.6 + Math.cos(wa) * 2.77, 2.02, 1.8 + Math.sin(wa) * 2.77);
      outDarkParts.push(mullion);

      const rib = new THREE.BoxGeometry(0.18, 2.25, 0.24);
      rib.rotateY(-wa - Math.PI * 0.25);
      rib.translate(-8.6 + Math.cos(wa + Math.PI * 0.25) * 2.82, 1.68, 1.8 + Math.sin(wa + Math.PI * 0.25) * 2.82);
      outDarkParts.push(rib);
    }

    // Lattice Radar Tower + True Concave Parabolic Dish (LatheGeometry, NOT a weird grey ball!)
    const towerBase = new THREE.CylinderGeometry(0.28, 0.56, 6.2, 10);
    towerBase.translate(-4.2, 3.4, -3.6);
    outTitaniumParts.push(towerBase);

    for (let st = 0; st < 3; st++) {
      const sa = (st / 3) * Math.PI * 2;
      const strut = new THREE.CylinderGeometry(0.06, 0.08, 5.4, 6);
      strut.rotateZ(Math.cos(sa) * 0.14);
      strut.rotateX(-Math.sin(sa) * 0.14);
      strut.translate(-4.2 + Math.cos(sa) * 0.55, 2.9, -3.6 + Math.sin(sa) * 0.55);
      outDarkParts.push(strut);
    }

    const addMergedOutpostMesh = (parts: THREE.BufferGeometry[], mat: THREE.Material, castShadow: boolean, uvScale?: number) => {
      if (parts.length === 0) return;
      const geo = mergePartsNormalized(parts, uvScale);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      outpostGroup.add(mesh);
    };
    addMergedOutpostMesh(outDarkParts, darkAlloyMat, true, 0.35);
    addMergedOutpostMesh(outTitaniumParts, titaniumMat, true, 0.40);
    addMergedOutpostMesh(outGoldParts, goldFoilMat, true);
    addMergedOutpostMesh(outSolarParts, solarPanelMat, true);
    addMergedOutpostMesh(outCyanParts, cyanGlowMat, false);
    addMergedOutpostMesh(outWarmParts, warmHabitatGlowMat, false);

    this.radarDishGroup = new THREE.Group();
    this.radarDishGroup.position.set(-4.2, 6.75, -3.6);
    const dishProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.55, 0.09),
      new THREE.Vector2(1.10, 0.32),
      new THREE.Vector2(1.65, 0.72),
      new THREE.Vector2(1.75, 0.78),
      new THREE.Vector2(1.68, 0.64),
      new THREE.Vector2(1.05, 0.22),
      new THREE.Vector2(0.0, -0.06)
    ];
    const dishBowlGeo = new THREE.LatheGeometry(dishProfile, 24);
    dishBowlGeo.rotateX(Math.PI * 0.62);
    const dishBowl = new THREE.Mesh(dishBowlGeo, titaniumMat);
    dishBowl.castShadow = true;
    this.radarDishGroup.add(dishBowl);

    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const feedStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.55, 6), darkAlloyMat);
      feedStrut.position.set(Math.cos(a) * 0.46, 0.42, -0.78 + Math.sin(a) * 0.25);
      feedStrut.rotation.x = -Math.PI * 0.36;
      this.radarDishGroup.add(feedStrut);
    }

    const beaconTip = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.22, 8), this.beaconLightMat);
    beaconTip.position.set(0, 0.88, -1.24);
    this.radarDishGroup.add(beaconTip);
    outpostGroup.add(this.radarDishGroup);

    const outpostLight = new THREE.PointLight('#ffd27d', 1.35, 22, 1.5);
    outpostLight.position.set(0, 2.4, 2.2);
    outpostGroup.add(outpostLight);

    // Subtle warm Gargantua accretion rim-light grazing the dome frame & solar wings
    const outpostAccretionRimLight = new THREE.PointLight('#ff9a3c', 1.55, 26, 1.4);
    outpostAccretionRimLight.position.set(-7.5, 6.8, -6.5);
    outpostGroup.add(outpostAccretionRimLight);

    this.scene.add(outpostGroup);

    // ------------------------------------------------------------------
    // 2B. LUNAR LANDING PAD & PARKED DESCENT LANDER (34, 24)
    // ------------------------------------------------------------------
    const padGroup = new THREE.Group();
    padGroup.name = 'LunarLandingPad';
    const padX = 34.0;
    const padZ = 24.0;
    const padY = getCosmicBlackHoleHeight(padX, padZ);
    padGroup.position.set(padX, padY, padZ);

    const padDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 7.2, 1.8, 8), darkAlloyMat);
    padDeck.position.set(0, -0.445, 0);
    padDeck.receiveShadow = true;
    padGroup.add(padDeck);

    // Recessed blast-deflector ring & dark titanium apron rim (replaces flat glowing orange ring)
    const padGuideRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.11, 8, 32), titaniumMat);
    padGuideRing.rotation.x = Math.PI / 2;
    padGuideRing.position.set(0, 0.46, 0);
    padGroup.add(padGuideRing);

    const blastGrille = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.3, 0.06, 16), darkAlloyMat);
    blastGrille.position.set(0, 0.46, 0);
    blastGrille.receiveShadow = true;
    padGroup.add(blastGrille);

    this.landingPadStrobeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 1.45,
      roughness: 0.20
    });
    const strobeGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.14, 8);
    const padStrobes = new THREE.InstancedMesh(strobeGeo, this.landingPadStrobeMat, 8);
    padStrobes.name = 'LandingPadPerimeterStrobes';
    for (let si = 0; si < 8; si++) {
      const sa = (si / 8) * Math.PI * 2 + Math.PI * 0.125;
      this.scratchPos.set(Math.cos(sa) * 5.25, 0.54, Math.sin(sa) * 5.25);
      this.scratchQuat.identity();
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      padStrobes.setMatrixAt(si, this.scratchMat4);
    }
    padStrobes.instanceMatrix.needsUpdate = true;
    padGroup.add(padStrobes);

    const padFloodLight = new THREE.PointLight('#ffd27d', 2.2, 22, 1.45);
    padFloodLight.position.set(-2.5, 4.2, 2.5);
    padGroup.add(padFloodLight);

    const landerFoilMat = new THREE.MeshStandardMaterial({
      color: 0x9b6424,
      roughness: 0.46,
      metalness: 0.76,
      envMapIntensity: 0.68,
      ...titaniumTexProps
    });

    const landerGroup = new THREE.Group();
    landerGroup.name = 'LunarDescentLander';
    landerGroup.position.set(0, 0.48, 0);
    landerGroup.rotation.y = -0.65;

    const descentStage = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 1.25, 8), landerFoilMat);
    descentStage.position.set(0, 1.45, 0);
    descentStage.castShadow = true;
    descentStage.receiveShadow = true;
    landerGroup.add(descentStage);

    const stageCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.82, 0.24, 8), darkAlloyMat);
    stageCollar.position.set(0, 2.02, 0);
    landerGroup.add(stageCollar);

    const ascentCabin = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.38, 1.55, 8), titaniumMat);
    ascentCabin.position.set(0, 2.75, 0);
    ascentCabin.castShadow = true;
    landerGroup.add(ascentCabin);

    const cockpitFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.58, 0.20), darkAlloyMat);
    cockpitFrame.position.set(0, 2.95, 1.18);
    landerGroup.add(cockpitFrame);

    const cockpitWindow = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.36, 0.14), warmHabitatGlowMat);
    cockpitWindow.position.set(0, 2.95, 1.24);
    landerGroup.add(cockpitWindow);

    const landerNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 0.68, 12, 1, true), darkAlloyMat);
    landerNozzle.position.set(0, 0.56, 0);
    landerGroup.add(landerNozzle);

    for (let li = 0; li < 4; li++) {
      const la = (li / 4) * Math.PI * 2 + Math.PI * 0.25;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.25, 6), titaniumMat);
      leg.position.set(Math.cos(la) * 2.15, 0.95, Math.sin(la) * 2.15);
      leg.rotation.z = -Math.cos(la) * 0.55;
      leg.rotation.x = Math.sin(la) * 0.55;
      landerGroup.add(leg);

      const footPad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.10, 10), darkAlloyMat);
      footPad.position.set(Math.cos(la) * 2.85, 0.05, Math.sin(la) * 2.85);
      landerGroup.add(footPad);

      const rcsPod = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.26), darkAlloyMat);
      rcsPod.position.set(Math.cos(la) * 1.38, 2.85, Math.sin(la) * 1.38);
      rcsPod.rotation.y = -la;
      landerGroup.add(rcsPod);
    }

    padGroup.add(landerGroup);
    this.scene.add(padGroup);

    // Subtle atmospheric telemetry glow above Outpost (ultra-soft, zero solid blue cone)
    this.moonBaseHoloBeaconMaterial = createSoftVolumetricShaftMaterial('#38bdf8', '#fde68a', 0.055);
    const holoConeGeo = new THREE.CylinderGeometry(1.4, 0.35, 11.0, 24, 1, true);
    holoConeGeo.translate(0, 5.5, 0);
    const holoBeaconMesh = new THREE.Mesh(holoConeGeo, this.moonBaseHoloBeaconMaterial);
    holoBeaconMesh.name = 'MoonBaseHolographicBeacon';
    holoBeaconMesh.position.set(outX, outY + 5.1, outZ);
    holoBeaconMesh.renderOrder = 3;
    this.scene.add(holoBeaconMesh);

    const walkwayPts: Array<[number, number]> = [];
    for (let wi = 0; wi <= 6; wi++) {
      const t = wi / 6;
      walkwayPts.push([26.8 + t * 4.6, 16.8 + t * 4.6]);
    }
    const conduitTileGeo = new THREE.BoxGeometry(1.15, 0.12, 1.35);
    const conduitMesh = new THREE.InstancedMesh(conduitTileGeo, darkAlloyMat, walkwayPts.length);
    conduitMesh.name = 'MoonBaseConduitWalkway';
    walkwayPts.forEach(([wx, wz], idx) => {
      const wy = getCosmicBlackHoleHeight(wx, wz);
      this.scratchPos.set(wx, wy + 0.06, wz);
      this.scratchEuler.set(0, Math.PI * 0.25, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      conduitMesh.setMatrixAt(idx, this.scratchMat4);
    });
    conduitMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(conduitMesh);

    // ------------------------------------------------------------------
    // 2E. CRATER-RIM TRIPOD SEISMIC SURVEY STATIONS (18 stations, 2 InstancedMesh draw calls)
    // ------------------------------------------------------------------
    this.surveyMarkerLightMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 1.75,
      roughness: 0.2
    });
    const surveyCoords: Array<[number, number]> = [];
    for (let ci = 0; ci < LUNAR_CRATERS.length; ci++) {
      const c = LUNAR_CRATERS[ci];
      const angA = ci * 1.47 + 0.4;
      surveyCoords.push([c.x + Math.cos(angA) * c.radius * 1.04, c.z + Math.sin(angA) * c.radius * 1.04]);
      if (ci >= 4 && surveyCoords.length < 18) {
        const angB = angA + Math.PI * 0.85;
        surveyCoords.push([c.x + Math.cos(angB) * c.radius * 1.05, c.z + Math.sin(angB) * c.radius * 1.05]);
      }
    }
    // Add connected outer-plains relay/sensor beacons along NE, NW, W, SW conduit junctions
    const outerRelayCoords: Array<[number, number]> = [
      [52.0, -38.0],
      [74.0, -54.0],
      [68.0, -20.0],
      [-48.0, -52.0],
      [-74.0, -58.0],
      [-82.0, -24.0],
      [-86.0, 4.0],
      [-104.0, 12.0],
      [-52.0, 52.0],
      [-72.0, 60.0]
    ];
    for (const coord of outerRelayCoords) {
      surveyCoords.push(coord);
    }
    const markerCount = surveyCoords.length;
    const { frameGeo: seismicFrameGeo, beaconGeo: seismicBeaconGeo } = buildDetailedSeismicStationGeos();
    const markerMasts = new THREE.InstancedMesh(seismicFrameGeo, titaniumMat, markerCount);
    markerMasts.name = 'CraterRimSurveyMarkers';
    markerMasts.castShadow = true;
    const markerTops = new THREE.InstancedMesh(seismicBeaconGeo, this.surveyMarkerLightMat, markerCount);
    markerTops.name = 'CraterRimSurveyBeacons';

    for (let i = 0; i < markerCount; i++) {
      const [mx, mz] = surveyCoords[i];
      const my = getCosmicBlackHoleHeight(mx, mz);
      this.scratchPos.set(mx, my - 0.04, mz);
      this.scratchEuler.set(0, i * 1.1, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      markerMasts.setMatrixAt(i, this.scratchMat4);
      markerTops.setMatrixAt(i, this.scratchMat4);
    }
    markerMasts.instanceMatrix.needsUpdate = true;
    markerTops.instanceMatrix.needsUpdate = true;
    this.scene.add(markerMasts);
    this.scene.add(markerTops);

    // ------------------------------------------------------------------
    // 2C. DETAILED METALLIC LUNAR WALKWAY BEACONS (Ribbed Titanium Housings + Fresnel Lenses, zero lollipop balls!)
    // ------------------------------------------------------------------
    this.runwayLightMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.15
    });

    const beaconCoords: Array<[number, number]> = [];
    // Walkway 1: Spawn Forecourt (-15.2, 20.5) -> Junction (-7.2, 6.2) -> Stargate (0.2, -9.2)
    for (let s = 0; s < 6; s++) {
      const t = s / 5;
      const cx = -14.8 + 15.0 * t;
      const cz = 18.5 - 27.5 * t;
      beaconCoords.push([cx - 2.35, cz], [cx + 2.35, cz]);
    }
    // Walkway 2: Junction (-7.2, 6.2) -> Outpost (18.6, 16.4)
    for (let s = 1; s <= 3; s++) {
      const t = s / 3;
      const cx = -5.5 + 22.0 * t;
      const cz = 7.2 + 8.5 * t;
      beaconCoords.push([cx - 0.6, cz - 1.7], [cx + 0.6, cz + 1.7]);
    }

    const { housingGeo: beaconHousingGeo, lensGeo: beaconLensGeo, baseRingGeo: beaconRingGeo } =
      buildDetailedLunarBeaconGeos();
    const pylonBodies = new THREE.InstancedMesh(beaconHousingGeo, darkAlloyMat, beaconCoords.length);
    pylonBodies.name = 'LunarApproachBeacons';
    pylonBodies.castShadow = true;
    const pylonCaps = new THREE.InstancedMesh(beaconLensGeo, this.runwayLightMat, beaconCoords.length);
    pylonCaps.name = 'LunarApproachBeaconLights';
    const pylonRings = new THREE.InstancedMesh(beaconRingGeo, cyanGlowMat, beaconCoords.length);
    pylonRings.name = 'LunarApproachBeaconPools';

    beaconCoords.forEach(([bx, bz], idx) => {
      const by = getCosmicBlackHoleHeight(bx, bz);
      this.scratchPos.set(bx, by - 0.02, bz);
      this.scratchEuler.set(0, idx * 0.78, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      pylonBodies.setMatrixAt(idx, this.scratchMat4);
      pylonCaps.setMatrixAt(idx, this.scratchMat4);
      pylonRings.setMatrixAt(idx, this.scratchMat4);
    });
    pylonBodies.instanceMatrix.needsUpdate = true;
    pylonCaps.instanceMatrix.needsUpdate = true;
    pylonRings.instanceMatrix.needsUpdate = true;
    this.scene.add(pylonBodies);
    this.scene.add(pylonCaps);
    this.scene.add(pylonRings);

    // ------------------------------------------------------------------
    // 2D. GROUNDED DEEP-SPACE INTERFEROMETER & SENSOR ARRAY AT OBSERVATORY (-46, -24)
    // ------------------------------------------------------------------
    const obsX = -46;
    const obsZ = -24;
    const obsY = getCosmicBlackHoleHeight(obsX, obsZ);
    this.orreryCoreGroup = new THREE.Group();
    this.orreryCoreGroup.name = 'AstronomicalOrreryCore';
    this.orreryCoreGroup.position.set(obsX, obsY + 3.4, obsZ);

    // Grounded titanium telemetry tower & gimbal collar anchored directly onto central basalt pedestal
    const sensorBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 1.2, 8), darkAlloyMat);
    sensorBase.position.set(0, 0.2, 0);
    sensorBase.castShadow = true;
    this.orreryCoreGroup.add(sensorBase);

    const sensorMast = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.54, 3.2, 8), titaniumMat);
    sensorMast.position.set(0, 2.2, 0);
    sensorMast.castShadow = true;
    this.orreryCoreGroup.add(sensorMast);

    const sensorTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.55, 8), darkAlloyMat);
    sensorTurret.position.set(0, 3.9, 0);
    this.orreryCoreGroup.add(sensorTurret);

    // Three articulated phased-array sensor paddles & parabolic receiver dishes
    const arrayDishProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.45, 0.08),
      new THREE.Vector2(0.92, 0.28),
      new THREE.Vector2(1.22, 0.52)
    ];
    const arrayDishGeo = new THREE.LatheGeometry(arrayDishProfile, 18);
    arrayDishGeo.rotateX(Math.PI * 0.42);
    for (let si = 0; si < 3; si++) {
      const sa = (si / 3) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.8), titaniumMat);
      arm.position.set(Math.cos(sa) * 1.15, 3.95, Math.sin(sa) * 1.15);
      arm.rotation.y = -sa + Math.PI * 0.5;
      this.orreryCoreGroup.add(arm);

      const pod = new THREE.Mesh(arrayDishGeo, titaniumMat);
      pod.position.set(Math.cos(sa) * 2.05, 4.15, Math.sin(sa) * 2.05);
      pod.rotation.y = -sa + Math.PI * 0.5;
      this.orreryCoreGroup.add(pod);

      const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), cyanGlowMat);
      statusLed.position.set(Math.cos(sa) * 1.55, 4.05, Math.sin(sa) * 1.55);
      statusLed.rotation.y = -sa;
      this.orreryCoreGroup.add(statusLed);
    }

    const receiverCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 1.45, 8), darkAlloyMat);
    receiverCrown.position.set(0, 4.85, 0);
    this.orreryCoreGroup.add(receiverCrown);

    const receiverOptic = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.22, 8), cyanGlowMat);
    receiverOptic.position.set(0, 5.62, 0);
    this.orreryCoreGroup.add(receiverOptic);

    this.orreryBeamMaterial = createSoftVolumetricShaftMaterial('#38bdf8', '#a78bfa', 0.045);
    const orreryBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 16.0, 20, 1, true),
      this.orreryBeamMaterial
    );
    orreryBeam.position.set(0, 13.5, 0);
    this.orreryCoreGroup.add(orreryBeam);

    const orreryLight = new THREE.PointLight('#38bdf8', 1.8, 28, 1.5);
    orreryLight.position.set(0, 5.8, 0);
    this.orreryCoreGroup.add(orreryLight);

    this.scene.add(this.orreryCoreGroup);

    // ------------------------------------------------------------------
    // 3. 6-WHEEL LUNAR EXPLORATION ROVER (14, 10) & EXPLORER FLAG (-10, 11)
    // ------------------------------------------------------------------
    const roverGroup = new THREE.Group();
    roverGroup.name = 'LunarExplorationRover';
    const rovX = 14.0;
    const rovZ = 10.0;
    const rovY = getCosmicBlackHoleHeight(rovX, rovZ);
    roverGroup.position.set(rovX, rovY, rovZ);
    roverGroup.rotation.y = -2.35;

    const roverBody = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.62, 2.75), goldFoilMat);
    roverBody.position.set(0, 0.88, 0);
    roverBody.castShadow = true;
    roverGroup.add(roverBody);

    const roverDeck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 2.3), titaniumMat);
    roverDeck.position.set(0, 1.26, -0.1);
    roverGroup.add(roverDeck);

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const treadRingGeo = new THREE.TorusGeometry(0.42, 0.04, 6, 16);
    treadRingGeo.rotateY(Math.PI / 2);
    const wheelZOffsets = [-1.05, 0.0, 1.05];
    for (const side of [-1, 1]) {
      for (const wz of wheelZOffsets) {
        const wheel = new THREE.Mesh(wheelGeo, darkAlloyMat);
        wheel.position.set(side * 1.04, 0.42, wz);
        wheel.castShadow = true;
        roverGroup.add(wheel);

        const tread = new THREE.Mesh(treadRingGeo, titaniumMat);
        tread.position.set(side * 1.04, 0.42, wz);
        roverGroup.add(tread);

        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.12), titaniumMat);
        strut.position.set(side * 0.84, 0.65, wz);
        roverGroup.add(strut);
      }
    }

    const camMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.35, 8), titaniumMat);
    camMast.position.set(0.32, 1.95, 0.72);
    roverGroup.add(camMast);

    const camHead = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.26), titaniumMat);
    camHead.position.set(0.32, 2.65, 0.72);
    roverGroup.add(camHead);

    const camLens = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.06), cyanGlowMat);
    camLens.position.set(0.32, 2.65, 0.86);
    roverGroup.add(camLens);

    const roverDishProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.05),
      new THREE.Vector2(0.48, 0.22)
    ];
    const roverDish = new THREE.Mesh(new THREE.LatheGeometry(roverDishProfile, 16), titaniumMat);
    roverDish.position.set(-0.45, 1.65, -0.78);
    roverDish.rotation.x = Math.PI * 0.65;
    roverGroup.add(roverDish);

    const rtgCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.92, 10), darkAlloyMat);
    rtgCore.position.set(0, 1.15, -1.55);
    rtgCore.rotation.x = -0.55;
    roverGroup.add(rtgCore);

    const sampleArm1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.05), titaniumMat);
    sampleArm1.position.set(-0.35, 0.95, 1.65);
    sampleArm1.rotation.x = 0.35;
    roverGroup.add(sampleArm1);

    // Edge-dissolved volumetric headlamp beams (zero hard cone edges)
    this.roverHeadlampMaterial = createSoftVolumetricShaftMaterial('#ffe8b6', '#ffffff', 0.18);

    const beamGeo = new THREE.CylinderGeometry(1.15, 0.10, 6.8, 20, 1, true);
    beamGeo.translate(0, 3.4, 0);
    beamGeo.rotateX(Math.PI * 0.5);

    for (const side of [-0.52, 0.52]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.08, 10), warmHabitatGlowMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(side, 0.92, 1.4);
      roverGroup.add(lamp);

      const beam = new THREE.Mesh(beamGeo, this.roverHeadlampMaterial);
      beam.name = side < 0 ? 'RoverHeadlampConeL' : 'RoverHeadlampConeR';
      beam.position.set(side, 0.90, 1.44);
      beam.rotation.x = 0.12;
      beam.renderOrder = 3;
      roverGroup.add(beam);
    }

    const roverHeadlight = new THREE.PointLight('#ffe4a8', 2.2, 16, 1.5);
    roverHeadlight.position.set(0, 1.15, 3.6);
    roverGroup.add(roverHeadlight);

    const dustPlumeMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.10,
      depthWrite: false
    });
    const dustPlumeGroup = new THREE.Group();
    dustPlumeGroup.name = 'RoverDustPlume';
    for (let di = 0; di < 4; di++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.40 + di * 0.15, 1), dustPlumeMat);
      puff.position.set((di % 2 === 0 ? -0.78 : 0.78) * (1.0 + di * 0.12), 0.28 + di * 0.10, -1.65 - di * 0.85);
      puff.scale.set(1.2, 0.55, 1.4);
      dustPlumeGroup.add(puff);
    }
    roverGroup.add(dustPlumeGroup);

    this.scene.add(roverGroup);

    // ------------------------------------------------------------------
    // 3B. DETAILED RESEARCH MAST & RIPPLING WOVEN MISSION BANNER (-13.4, 11.6) — Cleanly clear of walkway & portal steps
    // ------------------------------------------------------------------
    const flagGroup = new THREE.Group();
    flagGroup.name = 'LunarExplorerFlag';
    const fx = -13.4;
    const fz = 11.6;
    const fy = getMinGroundHeight(fx, fz, 0.9);
    flagGroup.position.set(fx, fy, fz);
    flagGroup.rotation.y = 0.36;

    // Grounded stepped hexagonal basalt-and-titanium flag pedestal spur (zero clipping or hovering!)
    const flagSpurPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 1.4, 6), darkAlloyMat);
    flagSpurPlinth.position.set(0, -0.46, 0);
    flagSpurPlinth.castShadow = true;
    flagSpurPlinth.receiveShadow = true;
    flagGroup.add(flagSpurPlinth);

    const flagBasePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.24, 8), titaniumMat);
    flagBasePlate.position.set(0, 0.26, 0);
    flagBasePlate.castShadow = true;
    flagBasePlate.receiveShadow = true;
    flagGroup.add(flagBasePlate);

    const mastLower = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.082, 1.85, 10), darkAlloyMat);
    mastLower.position.set(0, 1.02, 0);
    mastLower.castShadow = true;
    flagGroup.add(mastLower);

    const mastUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 1.85, 10), titaniumMat);
    mastUpper.position.set(0, 2.75, 0);
    mastUpper.castShadow = true;
    flagGroup.add(mastUpper);

    const mastCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.16, 10), goldFoilMat);
    mastCollar.position.set(0, 1.92, 0);
    flagGroup.add(mastCollar);

    const mastAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.72, 6), titaniumMat);
    mastAntenna.position.set(0, 3.98, 0);
    flagGroup.add(mastAntenna);

    const mastBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 8), this.beaconLightMat);
    mastBeacon.position.set(0, 3.68, 0);
    flagGroup.add(mastBeacon);

    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.92, 8), titaniumMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0.96, 3.46, 0);
    flagGroup.add(crossBar);

    const braceStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 6), darkAlloyMat);
    braceStrut.rotation.z = -0.85;
    braceStrut.position.set(0.35, 3.18, 0);
    flagGroup.add(braceStrut);

    const bannerSetup = createRipplingMissionBannerMaterial(this.boundRenderer ?? undefined);
    this.flagBannerMaterial = bannerSetup.material;
    this.flagBannerTexture = bannerSetup.texture;
    this.flagBannerMaterial.uniforms.uLightDir.value.copy(this.keyLightPos).normalize();

    const bannerGeo = new THREE.PlaneGeometry(1.86, 1.12, 24, 14);
    const flagCloth = new THREE.Mesh(bannerGeo, this.flagBannerMaterial);
    flagCloth.name = 'RipplingMissionBannerCloth';
    flagCloth.position.set(0.96, 2.86, 0);
    flagCloth.castShadow = true;
    flagGroup.add(flagCloth);

    this.scene.add(flagGroup);

    // ------------------------------------------------------------------
    // 4. 36 IRIDESCENT GLOWING LUNAR AETHER CRYSTAL CLUSTERS (Inner & Outer Craters)
    // ------------------------------------------------------------------
    const aetherCrystalGeo = createShatteredObsidianCrystalClusterGeometry(7.3);
    this.crystalClusterMaterial = createCrystalMonolithMaterial();
    const crystalCount = 36;
    const aetherCrystals = new THREE.InstancedMesh(aetherCrystalGeo, this.crystalClusterMaterial, crystalCount);
    aetherCrystals.name = 'LunarAetherCrystals';

    const crystalPalette = [
      new THREE.Color('#38bdf8'),
      new THREE.Color('#a78bfa'),
      new THREE.Color('#2dd4bf'),
      new THREE.Color('#818cf8')
    ];

    for (let i = 0; i < crystalCount; i++) {
      const crater = LUNAR_CRATERS[i % LUNAR_CRATERS.length];
      const angle = (i * 2.39996) + (i >= LUNAR_CRATERS.length ? 1.85 : 0.35);
      const dist = crater.radius * (0.92 + (i % 3) * 0.14);
      let cx = crater.x + Math.cos(angle) * dist;
      let cz = crater.z + Math.sin(angle) * dist;
      if (cx > -13 && cx < 8 && cz > -20 && cz < 16) {
        cx -= 15;
      }
      if (isInsideWalkwayOrDeckCorridor(cx, cz, 3.6)) {
        cx += cx >= 0 ? 5.5 : -5.5;
      }
      const cy = getMinGroundHeight(cx, cz, 1.0);
      const s = 0.68 + (i % 4) * 0.24;

      this.scratchPos.set(cx, cy - 0.28, cz);
      this.scratchEuler.set(((i % 5) - 2) * 0.06, angle, (((i * 3) % 5) - 2) * 0.06);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(s * 0.88, s * 1.05, s * 0.88);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      aetherCrystals.setMatrixAt(i, this.scratchMat4);
      aetherCrystals.setColorAt(i, crystalPalette[i % crystalPalette.length]);
    }
    aetherCrystals.instanceMatrix.needsUpdate = true;
    if (aetherCrystals.instanceColor) aetherCrystals.instanceColor.needsUpdate = true;
    this.scene.add(aetherCrystals);

    // ------------------------------------------------------------------
    // 4B. OUTER CRATER PLAINS INFRASTRUCTURE (NE Extractor, SE Staging, SW Relay, East Depot, Utility Rover, Cargo Pods & Fissure Pools)
    // ------------------------------------------------------------------
    const rigDarkParts: THREE.BufferGeometry[] = [];
    const rigTitaniumParts: THREE.BufferGeometry[] = [];
    const rigGoldParts: THREE.BufferGeometry[] = [];
    const rigSolarParts: THREE.BufferGeometry[] = [];
    const rigCyanParts: THREE.BufferGeometry[] = [];
    const rigWarmParts: THREE.BufferGeometry[] = [];

    const addBox = (arr: THREE.BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(g);
    };
    const addCyl = (arr: THREE.BufferGeometry[], rt: number, rb: number, h: number, segs: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const g = new THREE.CylinderGeometry(rt, rb, h, segs);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(g);
    };

    // Rig 1: NE Helium-3 Extractor & Relay Rig at (54, -40)
    {
      const rx = 54.0;
      const rz = -40.0;
      const ry = getMinGroundHeight(rx, rz, 6.5);
      addCyl(rigDarkParts, 6.2, 7.6, 2.2, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 5.5, 5.9, 0.26, 8, rx, ry + 0.85, rz);
      // Derrick tower & drill core
      addCyl(rigDarkParts, 0.75, 1.35, 7.8, 6, rx, ry + 4.8, rz);
      addCyl(rigCyanParts, 0.92, 0.92, 0.32, 12, rx, ry + 4.2, rz);
      addCyl(rigCyanParts, 0.78, 0.78, 0.28, 12, rx, ry + 6.4, rz);
      addCyl(rigWarmParts, 0.24, 0.32, 0.45, 8, rx, ry + 9.0, rz);
      // Twin gold-foiled Helium-3 cryo silos
      for (const side of [-1, 1]) {
        addCyl(rigGoldParts, 1.15, 1.20, 3.1, 10, rx + side * 3.1, ry + 2.4, rz - 1.2);
        addCyl(rigTitaniumParts, 0.85, 1.15, 0.6, 10, rx + side * 3.1, ry + 4.25, rz - 1.2);
      }
      // Tilted solar collector wing
      addCyl(rigDarkParts, 0.16, 0.22, 2.8, 8, rx - 4.4, ry + 2.1, rz + 2.2);
      addBox(rigSolarParts, 3.6, 0.08, 2.0, rx - 4.4, ry + 3.4, rz + 2.2, 0.42, 0.35, 0);
      const neLight = new THREE.PointLight('#38bdf8', 2.0, 26, 1.45);
      neLight.position.set(rx, ry + 5.8, rz);
      this.scene.add(neLight);
    }

    // Rig 2: SE Cargo & Seismic Staging Platform at (58, 56)
    {
      const rx = 58.0;
      const rz = 56.0;
      const ry = getMinGroundHeight(rx, rz, 6.5);
      addCyl(rigDarkParts, 6.0, 7.4, 2.2, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 5.4, 5.8, 0.26, 8, rx, ry + 0.85, rz);
      // Pressurized cargo hab + crane gantry mast
      addBox(rigTitaniumParts, 3.4, 2.1, 2.6, rx - 1.2, ry + 2.0, rz - 1.0, 0, 0.4, 0);
      addBox(rigWarmParts, 1.4, 0.42, 0.14, rx - 0.4, ry + 2.2, rz + 0.32, 0, 0.4, 0);
      addCyl(rigDarkParts, 0.28, 0.42, 6.8, 8, rx + 2.6, ry + 4.2, rz + 1.4);
      addBox(rigTitaniumParts, 0.26, 0.28, 4.2, rx + 1.2, ry + 7.4, rz + 0.2, 0, -0.75, 0);
      addCyl(rigWarmParts, 0.22, 0.26, 0.38, 8, rx + 2.6, ry + 7.8, rz + 1.4);
      const seLight = new THREE.PointLight('#fbbf24', 1.9, 24, 1.45);
      seLight.position.set(rx + 1.5, ry + 5.4, rz + 1.0);
      this.scene.add(seLight);
    }

    // Rig 3: SW Deep-Space Relay & Cryo Sub-Station at (-56, 54)
    {
      const rx = -56.0;
      const rz = 54.0;
      const ry = getMinGroundHeight(rx, rz, 6.5);
      addCyl(rigDarkParts, 5.8, 7.2, 2.2, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 5.2, 5.6, 0.26, 8, rx, ry + 0.85, rz);
      // Dual relay comms masts + cyan cryo core
      for (const side of [-1, 1]) {
        addCyl(rigTitaniumParts, 0.18, 0.34, 6.2, 8, rx + side * 2.4, ry + 4.0, rz - 1.4);
        addCyl(rigCyanParts, 0.26, 0.26, 0.32, 8, rx + side * 2.4, ry + 7.2, rz - 1.4);
      }
      addCyl(rigDarkParts, 1.25, 1.45, 2.6, 10, rx, ry + 2.2, rz + 1.4);
      addCyl(rigCyanParts, 1.32, 1.32, 0.22, 12, rx, ry + 2.4, rz + 1.4);
      addBox(rigSolarParts, 3.4, 0.08, 1.8, rx - 3.6, ry + 2.8, rz + 2.0, -0.38, -0.45, 0);
      const swLight = new THREE.PointLight('#38bdf8', 1.9, 24, 1.45);
      swLight.position.set(rx, ry + 4.8, rz);
      this.scene.add(swLight);
    }

    // Rig 4: East Field Sensor & Cargo Depot at (62, -6) + Secondary Autonomous Cargo Rover at (44, -22)
    {
      const rx = 62.0;
      const rz = -6.0;
      const ry = getMinGroundHeight(rx, rz, 5.5);
      addCyl(rigDarkParts, 5.0, 6.4, 2.0, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 4.5, 4.8, 0.22, 8, rx, ry + 0.72, rz);
      addCyl(rigTitaniumParts, 0.65, 0.95, 4.2, 8, rx, ry + 2.9, rz);
      addCyl(rigCyanParts, 1.4, 1.4, 0.14, 16, rx, ry + 0.86, rz);
      addBox(rigSolarParts, 3.2, 0.08, 1.6, rx + 3.2, ry + 2.4, rz, 0.4, 0.5, 0);
      addCyl(rigWarmParts, 0.20, 0.24, 0.32, 8, rx, ry + 5.2, rz);
      const eLight = new THREE.PointLight('#38bdf8', 1.7, 22, 1.45);
      eLight.position.set(rx, ry + 4.2, rz);
      this.scene.add(eLight);

      // Secondary Autonomous Utility Cargo Rover at (44, -22)
      const urx = 44.0;
      const urz = -22.0;
      const ury = getCosmicBlackHoleHeight(urx, urz);
      const uyaw = 0.65;
      addBox(rigGoldParts, 1.6, 0.58, 2.5, urx, ury + 0.84, urz, 0, uyaw, 0);
      addBox(rigTitaniumParts, 1.4, 0.22, 2.0, urx, ury + 1.22, urz, 0, uyaw, 0);
      addCyl(rigWarmParts, 0.12, 0.14, 0.24, 8, urx, ury + 1.65, urz);
      for (const s of [-0.95, 0.95]) {
        for (const wz of [-0.95, 0.0, 0.95]) {
          const wx = urx + s * Math.cos(uyaw) + wz * Math.sin(uyaw);
          const wzz = urz - s * Math.sin(uyaw) + wz * Math.cos(uyaw);
          addCyl(rigDarkParts, 0.38, 0.38, 0.32, 12, wx, ury + 0.38, wzz, 0, uyaw, Math.PI / 2);
        }
      }
    }

    // Rig 5: NW Ruined Observatory Telemetry Dock & Stepped Terrace at (-68, -48)
    {
      const rx = -68.0;
      const rz = -48.0;
      const ry = getMinGroundHeight(rx, rz, 6.5);
      addCyl(rigDarkParts, 5.8, 7.2, 2.2, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 5.2, 5.6, 0.26, 8, rx, ry + 0.85, rz);
      // Weathered twin observatory buttress pylons + broken telemetry ring arc
      for (const side of [-1, 1]) {
        addCyl(rigDarkParts, 0.36, 0.62, 5.2, 6, rx + side * 2.6, ry + 3.4, rz - 0.8, 0, 0, side * 0.12);
        addCyl(rigCyanParts, 0.22, 0.22, 0.28, 8, rx + side * 2.6, ry + 6.1, rz - 0.8);
      }
      addBox(rigTitaniumParts, 3.2, 1.8, 2.4, rx, ry + 1.8, rz + 1.2, 0, -0.35, 0);
      addBox(rigWarmParts, 1.1, 0.36, 0.12, rx + 0.4, ry + 2.0, rz + 2.35, 0, -0.35, 0);
      addBox(rigSolarParts, 3.6, 0.08, 1.8, rx - 3.8, ry + 2.6, rz + 1.8, 0.38, 0.42, 0);
      const nwLight = new THREE.PointLight('#38bdf8', 1.8, 24, 1.45);
      nwLight.position.set(rx, ry + 4.8, rz);
      this.scene.add(nwLight);
    }

    const addRigMerged = (parts: THREE.BufferGeometry[], mat: THREE.Material, name: string, castShadow: boolean, uvScale?: number) => {
      if (parts.length === 0) return;
      const mesh = new THREE.Mesh(mergePartsNormalized(parts, uvScale), mat);
      mesh.name = name;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };
    addRigMerged(rigDarkParts, darkAlloyMat, 'OuterPlainsRigsDark', true, 0.35);
    addRigMerged(rigTitaniumParts, titaniumMat, 'OuterPlainsRigsTitanium', true, 0.40);
    addRigMerged(rigGoldParts, goldFoilMat, 'OuterPlainsRigsGold', true);
    addRigMerged(rigSolarParts, solarPanelMat, 'OuterPlainsRigsSolar', true);
    addRigMerged(rigCyanParts, cyanGlowMat, 'OuterPlainsRigsCyanGlow', false);
    addRigMerged(rigWarmParts, warmHabitatGlowMat, 'OuterPlainsRigsWarmGlow', false);

    // Instanced Lunar Cargo Pods clustered at Outpost, Landing Pad, NE Rig, SE Staging, SW Relay & East Depot
    const podLocations: Array<[number, number, number]> = [
      [28.5, 19.2, 0.3], [30.2, 20.5, -0.5], [19.4, 21.2, 0.8],
      [51.5, -36.5, 0.4], [52.8, -35.2, 1.1], [57.2, -37.8, -0.3],
      [55.4, 53.0, 0.2], [56.8, 52.2, -0.7], [60.6, 58.2, 0.9], [61.8, 57.1, 0.1],
      [-53.2, 51.4, -0.4], [-51.8, 52.8, 0.5], [-58.8, 56.6, 1.2],
      [59.8, -3.4, 0.6], [60.9, -2.2, -0.4], [64.4, -8.2, 0.2]
    ];
    const podBodyGeo = new THREE.BoxGeometry(1.15, 0.82, 0.86);
    podBodyGeo.translate(0, 0.41, 0);
    const podStripGeo = new THREE.BoxGeometry(0.95, 0.10, 0.90);
    podStripGeo.translate(0, 0.64, 0);
    const podBodies = new THREE.InstancedMesh(podBodyGeo, goldFoilMat, podLocations.length);
    podBodies.name = 'LunarCargoPods';
    podBodies.castShadow = true;
    podBodies.receiveShadow = true;
    const podStrips = new THREE.InstancedMesh(podStripGeo, cyanGlowMat, podLocations.length);
    podStrips.name = 'LunarCargoPodBeacons';
    podLocations.forEach(([px, pz, yaw], idx) => {
      const py = getMinGroundHeight(px, pz, 0.6);
      this.scratchPos.set(px, py - 0.04, pz);
      this.scratchEuler.set(0, yaw, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      podBodies.setMatrixAt(idx, this.scratchMat4);
      podStrips.setMatrixAt(idx, this.scratchMat4);
    });
    podBodies.instanceMatrix.needsUpdate = true;
    podStrips.instanceMatrix.needsUpdate = true;
    this.scene.add(podBodies);
    this.scene.add(podStrips);

    // Dark obsidian volcanic glass pools in outer East/NE/SE/SW crater basins (properly instanced, zero white flowers!)
    const outerPoolCraterIndices = [4, 5, 6, 7, 12, 13];
    const outerPoolGeo = new THREE.CircleGeometry(4.4, 24);
    outerPoolGeo.rotateX(-Math.PI / 2);
    const outerPools = new THREE.InstancedMesh(outerPoolGeo, this.craterIceMaterial!, outerPoolCraterIndices.length);
    outerPools.name = 'OuterCraterFissurePools';
    outerPoolCraterIndices.forEach((ci, idx) => {
      const c = LUNAR_CRATERS[ci];
      const cy = getCosmicBlackHoleHeight(c.x, c.z);
      this.scratchPos.set(c.x, cy + 0.08, c.z);
      this.scratchQuat.identity();
      const sc = Math.min(1.25, c.radius * 0.055);
      this.scratchScale.set(sc, 1, sc);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      outerPools.setMatrixAt(idx, this.scratchMat4);
    });
    outerPools.instanceMatrix.needsUpdate = true;
    this.scene.add(outerPools);

    // ------------------------------------------------------------------
    // 5. FLOATING SPACE ASTEROID BELT OVERHEAD (High altitude, zero foreground/Gargantua/arch clipping)
    // ------------------------------------------------------------------
    this.asteroidBeltGroup = new THREE.Group();
    this.asteroidBeltGroup.name = 'FloatingAsteroidBelt';
    this.asteroidBeltGroup.rotation.z = 0.06;
    this.asteroidBeltGroup.rotation.x = -0.04;

    const asteroidVariants = [1.2, 3.8, 6.4, 9.7].map((seed) => {
      const g = new THREE.DodecahedronGeometry(1.0, 1);
      const aPos = g.attributes.position;
      for (let i = 0; i < aPos.count; i++) {
        const vx = aPos.getX(i);
        const vy = aPos.getY(i);
        const vz = aPos.getZ(i);
        const crater = Math.max(0, 1.0 - Math.hypot(vx - 0.4, vz - 0.3) * 1.4) * 0.22;
        const n = 0.78 + 0.28 * Math.sin(vx * 3.1 + vy * 2.7 + seed) * Math.cos(vz * 3.4 - vx * 1.9) - crater;
        aPos.setXYZ(i, vx * n, vy * n * (0.68 + (seed % 0.35)), vz * n);
      }
      g.computeVertexNormals();
      return g;
    });

    const asteroidMat = new THREE.MeshStandardMaterial({
      color: 0x7b859c,
      roughness: 0.86,
      metalness: 0.10
    });
    const asteroidCount = 80;
    const asteroidSpecs: InstanceTransformSpec[] = [];
    for (let i = 0; i < asteroidCount; i++) {
      const h1 = Math.abs(Math.sin(i * 17.31 + 1.4) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 53.17 + 2.9) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 89.43 + 0.7) * 28471.63) % 1.0;
      const ang = (i / asteroidCount) * Math.PI * 2 + h1 * 0.25;
      const rad = 84 + h2 * 108;
      let ax = Math.cos(ang) * rad;
      let az = Math.sin(ang) * rad;
      let ay = 94 + h3 * 52;
      // Push any asteroid away from Gargantua's accretion sphere & foreground sightline corridor
      const distToBh = Math.hypot(ax - this.bhCenter.x, ay - this.bhCenter.y, az - this.bhCenter.z);
      if (distToBh < 108 || (az < -20 && ax > -110 && ax < 40 && ay < 104)) {
        ay += 34;
        ax += ax < 0 ? -28 : 28;
      }
      const baseScale = 0.8 + Math.pow(h1, 2.4) * 4.4;
      asteroidSpecs.push({
        x: ax,
        y: ay,
        z: az,
        sx: baseScale * (0.85 + h2 * 0.45),
        sy: baseScale * (0.62 + h3 * 0.42),
        sz: baseScale * (0.82 + h1 * 0.48),
        rx: h1 * 6.28,
        ry: h2 * 6.28,
        rz: h3 * 6.28
      });
    }
    const { group: asteroidGroup } = buildMultiVariantInstancedGroup(
      'SpaceAsteroids',
      asteroidVariants,
      asteroidMat,
      asteroidSpecs
    );
    this.asteroidBeltGroup.add(asteroidGroup);

    // Subtle high-altitude orbital micro-ice glints (tiny pinpoint dust sparkles, zero floating dash polygons)
    const streakGeo = new THREE.OctahedronGeometry(1.0, 0);
    streakGeo.scale(0.04, 0.04, 0.22);
    this.orbitalDebrisShimmerMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uSwirlSpeed: { value: 1.0 },
        uBassEnergy: { value: 0.0 }
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying float vLocalZ;
        void main() {
          vLocalZ = position.z;
          vec4 localPos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
          vec4 worldPos = modelMatrix * instanceMatrix * localPos;
          #else
          vec4 worldPos = modelMatrix * localPos;
          #endif
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSwirlSpeed;
        uniform float uBassEnergy;
        varying vec3 vWorldPos;
        varying float vLocalZ;
        void main() {
          float phase = dot(vWorldPos.xz, vec2(0.07, 0.09)) + uTime * (1.8 + 0.6 * uSwirlSpeed);
          float glint = pow(max(0.5 + 0.5 * sin(phase), 0.0001), 4.0);
          float core = 1.0 - smoothstep(0.0, 0.22, abs(vLocalZ));
          float sunSide = smoothstep(-60.0, 60.0, vWorldPos.x);
          vec3 bhCol = vec3(0.45, 0.85, 1.35);
          vec3 sunCol = vec3(1.30, 0.92, 0.48);
          vec3 col = mix(bhCol, sunCol, sunSide);
          float alpha = core * (0.12 + 0.48 * glint) * (0.65 + uBassEnergy * 0.22);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col * (1.05 + glint * 0.5 + uBassEnergy * 0.2), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const streakCount = 120;
    const streaksMesh = new THREE.InstancedMesh(streakGeo, this.orbitalDebrisShimmerMaterial, streakCount);
    streaksMesh.name = 'OrbitalDebrisShimmerStreaks';
    for (let i = 0; i < streakCount; i++) {
      const h1 = Math.abs(Math.sin(i * 29.73 + 0.9) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 61.19 + 2.3) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 97.41 + 1.5) * 28471.63) % 1.0;
      const ang = (i / streakCount) * Math.PI * 2.0 + h1 * 0.18;
      const rad = 76 + h2 * 126;
      const sy = 36 + h3 * 68;
      const lenScale = 0.65 + h1 * 1.15;

      this.scratchPos.set(Math.cos(ang) * rad, sy, Math.sin(ang) * rad);
      this.scratchEuler.set((h3 - 0.5) * 0.18, -ang, (h2 - 0.5) * 0.15);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1.0 + h2 * 0.4, 1.0 + h2 * 0.4, lenScale);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      streaksMesh.setMatrixAt(i, this.scratchMat4);
    }
    streaksMesh.instanceMatrix.needsUpdate = true;
    this.asteroidBeltGroup.add(streaksMesh);

    this.scene.add(this.asteroidBeltGroup);

    // ------------------------------------------------------------------
    // 6. ORBITING SPACE STATION & AUTONOMOUS HEX-THRUSTER SURVEY DRONE
    // ------------------------------------------------------------------
    this.spaceStationGroup = new THREE.Group();
    this.spaceStationGroup.name = 'OrbitingSpaceStation';

    const stationSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 16.0, 12), titaniumMat);
    stationSpine.rotation.z = Math.PI / 2;
    this.spaceStationGroup.add(stationSpine);

    const stationHub = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), titaniumMat);
    this.spaceStationGroup.add(stationHub);

    this.stationCentrifugeRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.52, 12, 36), titaniumMat);
    this.stationCentrifugeRing.rotation.y = Math.PI / 2;
    this.spaceStationGroup.add(this.stationCentrifugeRing);

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.08, 2.8), solarPanelMat);
      wing.position.set(side * 5.8, 0, 0);
      this.spaceStationGroup.add(wing);

      const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), cyanGlowMat);
      navLight.position.set(side * 8.2, 0.4, 0);
      this.spaceStationGroup.add(navLight);
    }
    this.spaceStationGroup.position.set(55, 76, -98);
    this.spaceStationGroup.scale.setScalar(1.35);
    this.scene.add(this.spaceStationGroup);

    // Autonomous Multi-Axis Lunar Survey Drone (replaces cartoon flying saucer!)
    this.hoverProbeGroup = new THREE.Group();
    this.hoverProbeGroup.name = 'LunarSurveyProbe';
    const px = 17.5;
    const pz = 6.2;
    this.hoverProbeBaseY = getCosmicBlackHoleHeight(px, pz) + 3.6;
    this.hoverProbeGroup.position.set(px, this.hoverProbeBaseY, pz);

    const droneChassis = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.44, 8), goldFoilMat);
    this.hoverProbeGroup.add(droneChassis);

    const droneCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 0.20, 8), titaniumMat);
    droneCap.position.set(0, 0.30, 0);
    this.hoverProbeGroup.add(droneCap);

    const sensorPod = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.34), darkAlloyMat);
    sensorPod.position.set(0, -0.32, 0.14);
    this.hoverProbeGroup.add(sensorPod);

    const droneOptic = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.12, 10), cyanGlowMat);
    droneOptic.rotation.x = Math.PI / 2;
    droneOptic.position.set(0, -0.32, 0.34);
    this.hoverProbeGroup.add(droneOptic);

    for (const side of [-1, 1]) {
      const wingArm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.08), titaniumMat);
      wingArm.position.set(side * 0.72, 0.05, 0);
      this.hoverProbeGroup.add(wingArm);

      const microSolar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.42), solarPanelMat);
      microSolar.position.set(side * 1.15, 0.05, 0);
      microSolar.rotation.x = 0.28;
      this.hoverProbeGroup.add(microSolar);
    }

    const scanBeamGeo = new THREE.CylinderGeometry(0.95, 0.18, 3.4, 18, 1, true);
    scanBeamGeo.translate(0, -1.8, 0);
    this.probeScanBeamMaterial = createSoftVolumetricShaftMaterial('#38bdf8', '#a78bfa', 0.12);
    const scanBeam = new THREE.Mesh(scanBeamGeo, this.probeScanBeamMaterial);
    scanBeam.name = 'ProbeScanBeam';
    this.hoverProbeGroup.add(scanBeam);

    this.scene.add(this.hoverProbeGroup);

    // ------------------------------------------------------------------
    // 7. LUMINOUS ICE COMET WITH SOFT FRESNEL-DISSOLVED COMA & ION TAIL
    // ------------------------------------------------------------------
    const cometGroup = new THREE.Group();
    cometGroup.name = 'LuminousIceComet';
    cometGroup.position.set(126, 94, -124);
    cometGroup.rotation.set(0.18, -0.52, -0.58);

    const cometCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xf0faff })
    );
    cometGroup.add(cometCore);

    const cometComaMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float ndv = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
          float glow = pow(ndv, 4.6);
          vec3 col = mix(vec3(0.16, 0.58, 1.02), vec3(0.92, 0.96, 1.12), pow(ndv, 7.0));
          gl_FragColor = vec4(col, glow * 0.44);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const cometComa = new THREE.Mesh(new THREE.SphereGeometry(3.4, 20, 16), cometComaMat);
    cometGroup.add(cometComa);

    const cometTailGeo = new THREE.CylinderGeometry(2.5, 0.16, 44.0, 24, 1, true);
    cometTailGeo.translate(0, 22.0, 0);
    const cometTailMat = createSoftVolumetricShaftMaterial('#38bdf8', '#e0f7ff', 0.16);
    const cometTail = new THREE.Mesh(cometTailGeo, cometTailMat);
    cometTail.rotation.z = Math.PI;
    cometGroup.add(cometTail);

    this.scene.add(cometGroup);
  }

  private applySwirlSpeed(swirlSpeed: number): void {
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
  public setAtmosphereState(state: Record<string, unknown>): void {
    if (!this.isInitialized || !state || typeof state !== 'object') return;

    const baseFogDensity = this.currentConfig?.fog?.density ?? 0.0032;
    const baseFogColor = this.currentConfig?.fog?.color ?? '#08051a';
    const baseSwirl = this.currentConfig?.sky?.swirlSpeed ?? 1.0;

    if (typeof state.timeOfDay === 'number' && Number.isFinite(state.timeOfDay)) {
      const hour = ((state.timeOfDay % 24) + 24) % 24;
      // 0..24 cosmic cycle: midnight (0/24) = crisp deep-space stars; noon (12) = luminous solar/nebula bloom
      const dayCycle = 0.5 - 0.5 * Math.cos((hour / 24) * Math.PI * 2);
      const starBoost = 1.25 - 0.30 * dayCycle;
      const nebBoost = 0.92 + 0.32 * dayCycle;
      if (this.skyMaterial?.uniforms?.uStarBrightness) {
        this.skyMaterial.uniforms.uStarBrightness.value = starBoost;
      }
      if (this.starPointsMaterial?.uniforms?.uStarBrightness) {
        this.starPointsMaterial.uniforms.uStarBrightness.value = starBoost;
      }
      if (this.skyMaterial?.uniforms?.uNebulaIntensity) {
        this.skyMaterial.uniforms.uNebulaIntensity.value = nebBoost;
      }
      if (this.directionalLight) {
        const baseDirInt = this.currentConfig?.lighting?.directional?.intensity ?? 1.55;
        this.directionalLight.intensity = baseDirInt * (0.85 + 0.30 * dayCycle);
      }
    }

    if (typeof state.weather === 'string') {
      const weather = state.weather;
      if (this.scene.fog instanceof THREE.FogExp2) {
        if (weather === 'mist') {
          this.scene.fog.density = Math.max(baseFogDensity, 0.0046);
          this.scene.fog.color.set('#0e0b28');
        } else if (weather === 'rain') {
          this.scene.fog.density = Math.max(baseFogDensity, 0.0040);
          this.scene.fog.color.set('#071226');
          this.applySwirlSpeed(baseSwirl * 1.25);
        } else if (weather === 'fireflies') {
          this.scene.fog.density = baseFogDensity * 0.92;
          this.scene.fog.color.set(baseFogColor);
          if (this.skyMaterial?.uniforms?.uStarBrightness) {
            this.skyMaterial.uniforms.uStarBrightness.value = 1.32;
          }
          if (this.starPointsMaterial?.uniforms?.uStarBrightness) {
            this.starPointsMaterial.uniforms.uStarBrightness.value = 1.32;
          }
        } else {
          this.scene.fog.density = baseFogDensity;
          this.scene.fog.color.set(baseFogColor);
          this.applySwirlSpeed(baseSwirl);
        }
      }
    }

    const swirlSpeed = state.swirlSpeed;
    if (typeof swirlSpeed === 'number' && Number.isFinite(swirlSpeed)) {
      this.applySwirlSpeed(swirlSpeed);
    }

    const fogDensity = state.fogDensity;
    if (typeof fogDensity === 'number' && Number.isFinite(fogDensity) && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = Math.max(0, Math.min(0.05, fogDensity));
    }

    const fogColor = state.fogColor;
    if (typeof fogColor === 'string' && this.scene.fog instanceof THREE.FogExp2) {
      try {
        this.scene.fog.color.set(fogColor);
      } catch {
        // Ignore malformed color string
      }
    }

    const nebulaIntensity = state.nebulaIntensity;
    if (typeof nebulaIntensity === 'number' && Number.isFinite(nebulaIntensity) && this.skyMaterial?.uniforms?.uNebulaIntensity) {
      this.skyMaterial.uniforms.uNebulaIntensity.value = Math.max(0, Math.min(3, nebulaIntensity));
    }

    const starBrightness = state.starBrightness;
    if (typeof starBrightness === 'number' && Number.isFinite(starBrightness)) {
      const clamped = Math.max(0, Math.min(3, starBrightness));
      if (this.skyMaterial?.uniforms?.uStarBrightness) {
        this.skyMaterial.uniforms.uStarBrightness.value = clamped;
      }
      if (this.starPointsMaterial?.uniforms?.uStarBrightness) {
        this.starPointsMaterial.uniforms.uStarBrightness.value = clamped;
      }
    }

    const bassEnergy = state.bassEnergy;
    if (typeof bassEnergy === 'number' && Number.isFinite(bassEnergy)) {
      this.setAudioEnergy(bassEnergy, 0, 0);
    }
  }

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
      (window as any).__currentUserRole === 'creator' &&
      typeof fetch === 'function'
    ) {
      fetch(`/api/spaces/${this.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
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
