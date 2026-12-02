import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../ISpace';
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
  createCrystalMonolithMaterial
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
  const horizonDrop = -0.000085 * Math.min(r2, 160000) - Math.max(0, r - 185) * 0.095;
  const rimSwell =
    3.6 * Math.max(0, Math.min(1, (r - 85) / 110)) * (0.65 * Math.sin(0.026 * x + 0.021 * z) + 0.35 * Math.cos(0.019 * x - 0.028 * z));
  const macroRidge =
    1.75 * Math.cos(0.036 * x + 0.4) * Math.cos(0.034 * z - 0.3) +
    0.85 * Math.sin(0.072 * x - 0.058 * z + 0.8) +
    0.45 * Math.cos(0.14 * x + 0.11 * z);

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

  let h = macroRidge + horizonDrop + rimSwell + riftDepth;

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
 * Builds a craggy natural volcanic rock outcrop BufferGeometry (64x16 displaced radial strata)
 * with irregular horizontal lava-cooling shelves and zero hexagonal cylinder facets.
 */
function createCraggyVolcanicOutcropGeometry(seed = 1.0): THREE.BufferGeometry {
  const radialSegs = 64;
  const heightSegs = 20;
  const geo = new THREE.CylinderGeometry(0.84, 1.38, 1.0, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i);
    let vz = pos.getZ(i);

    const hNorm = Math.max(0, Math.min(1, vy + 0.5));
    const rHoriz = Math.hypot(vx, vz);
    const ang = Math.atan2(vz, vx);

    if (rHoriz > 1e-4) {
      const strata = Math.sin(hNorm * Math.PI * 6.0) * 0.045 + Math.cos(hNorm * Math.PI * 12.0) * 0.018;
      const shelfWave = Math.sin(hNorm * Math.PI * 7.0 + ang * 2.0 + seed) * 0.065;
      const crag =
        1.0 +
        0.20 * Math.sin(ang * 3.0 + seed * 1.3) +
        0.13 * Math.cos(ang * 5.0 - hNorm * 4.5 + seed * 2.1) +
        0.07 * Math.sin(ang * 8.0 + hNorm * 6.5) -
        strata +
        shelfWave;
      vx *= crag;
      vz *= crag * (0.86 + 0.14 * Math.cos(seed * 3.1));
    }

    // Natural uneven volcanic rock shelf top instead of flat cylinder cap
    if (hNorm > 0.88) {
      const topRelief =
        0.07 * Math.sin(vx * 2.8 + seed) * Math.cos(vz * 2.6 - seed) +
        0.04 * Math.sin(ang * 4.0 + seed);
      vy += topRelief;
    }
    pos.setXYZ(i, vx, vy, vz);
  }
  geo.computeVertexNormals();
  return applyObsidianBoxPlanarUVs(geo, 0.24);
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
 * Builds a grounded, jagged fractured volcanic basalt canyon spire BufferGeometry
 * with stepped cleavage shelves, angular rock facets, and crisp planar UVs.
 */
function createJaggedBasaltSpireGeometry(seed = 1.0): THREE.BufferGeometry {
  const radialSegs = 16;
  const heightSegs = 18;
  const totalH = 6.2; // y from -1.4 (rooted underground) to +4.8 (craggy peak)
  const geo = new THREE.CylinderGeometry(0.22, 1.48, totalH, radialSegs, heightSegs, false);
  geo.translate(0, 1.7, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i);
    let vz = pos.getZ(i);
    const hNorm = Math.max(0, Math.min(1, (vy + 1.4) / totalH));
    const ang = Math.atan2(vz, vx);

    // Smooth stratified volcanic cleavage shelves + fluted basalt ridges
    const shelf = Math.sin(hNorm * Math.PI * 8.0) * 0.045;
    const ridge = 1.0 + 0.24 * Math.sin(ang * 3.0 + hNorm * 3.8 + seed) + 0.13 * Math.cos(ang * 5.0 - hNorm * 6.0);
    const shearX = Math.sin(hNorm * 3.1 + seed) * 0.22 * hNorm;
    const shearZ = Math.cos(hNorm * 2.7 + seed * 1.4) * 0.16 * hNorm;

    if (hNorm > 0.94) {
      vy += Math.sin(ang * 2.0 + seed) * 0.28;
    }
    vx = vx * (ridge - shelf) + shearX;
    vz = vz * (ridge - shelf) + shearZ;
    pos.setXYZ(i, vx, vy, vz);
  }
  geo.computeVertexNormals();
  return applyObsidianBoxPlanarUVs(geo, 0.26);
}

/**
 * Builds a grounded fractured volcanic obsidian monolith obelisk with chiseled bevels,
 * stepped basal rock buttress, and sheared oblique fracture planes.
 */
function createFracturedObsidianMonolithGeometry(seed = 2.0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Main chiseled fractured obsidian blade shaft (rooted -1.5m into basalt ground)
  const shaft = new THREE.CylinderGeometry(0.46, 0.92, 5.4, 12, 12, false);
  shaft.translate(0, 1.2, 0);
  const sPos = shaft.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    let vx = sPos.getX(i);
    let vy = sPos.getY(i);
    let vz = sPos.getZ(i);
    const hNorm = Math.max(0, Math.min(1, (vy + 1.5) / 5.4));
    const ang = Math.atan2(vz, vx);
    // Elongate into dramatic volcanic obsidian blade + smooth stratified rock flutes
    const notch = 0.94 + 0.06 * Math.sin(hNorm * 10.0 + ang * 2.0 + seed);
    vx *= 1.18 * notch;
    vz *= 0.72 * notch;
    // Oblique sheared top cleavage plane (authentic fractured volcanic glass)
    if (hNorm > 0.86) {
      vy += vx * 0.42 + vz * 0.22;
    }
    sPos.setXYZ(i, vx, vy, vz);
  }
  shaft.computeVertexNormals();
  parts.push(shaft.index ? shaft.toNonIndexed() : shaft);

  // Grounded secondary rock shard buttress wedged at base
  const buttress = new THREE.CylinderGeometry(0.20, 0.74, 2.8, 10, 6, false);
  buttress.rotateZ(0.22);
  buttress.rotateY(0.8);
  buttress.translate(0.56, 0.05, 0.22);
  buttress.computeVertexNormals();
  parts.push(buttress.index ? buttress.toNonIndexed() : buttress);

  const merged = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  parts.forEach((p) => p.dispose());
  shaft.dispose();
  buttress.dispose();
  merged.computeVertexNormals();
  return applyObsidianBoxPlanarUVs(merged, 0.28);
}

/**
 * Builds a grounded cluster of shattered volcanic obsidian crystal shards
 * with asymmetric oblique cleavage planes and jagged basal rock roots.
 */
function createShatteredObsidianCrystalClusterGeometry(seed = 3.7): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const shards: Array<{ dx: number; dz: number; rTop: number; rBot: number; h: number; tiltX: number; tiltZ: number; yaw: number }> = [
    { dx: 0.0, dz: 0.0, rTop: 0.16, rBot: 0.62, h: 3.4, tiltX: 0.08, tiltZ: -0.06, yaw: 0.2 },
    { dx: 0.58, dz: 0.22, rTop: 0.11, rBot: 0.44, h: 2.5, tiltX: -0.22, tiltZ: 0.28, yaw: 1.4 },
    { dx: -0.48, dz: 0.34, rTop: 0.10, rBot: 0.42, h: 2.2, tiltX: 0.26, tiltZ: 0.22, yaw: 2.6 },
    { dx: -0.18, dz: -0.52, rTop: 0.09, rBot: 0.38, h: 1.9, tiltX: -0.24, tiltZ: -0.18, yaw: 4.1 }
  ];

  shards.forEach((sh, idx) => {
    const g = new THREE.CylinderGeometry(sh.rTop, sh.rBot, sh.h, 7, 6, false);
    g.translate(0, sh.h * 0.5 - 0.95, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      const hNorm = Math.max(0, Math.min(1, (vy + 0.95) / sh.h));
      const ang = Math.atan2(vz, vx);
      const notch = 0.92 + 0.08 * Math.sin(ang * 3.0 + hNorm * 5.0 + seed + idx);
      vx *= 1.15 * notch;
      vz *= 0.80 * notch;
      if (hNorm > 0.82) {
        vy += vx * 0.55 - vz * 0.28;
      }
      pos.setXYZ(i, vx, vy, vz);
    }
    g.rotateX(sh.tiltX);
    g.rotateZ(sh.tiltZ);
    g.rotateY(sh.yaw);
    g.translate(sh.dx, 0, sh.dz);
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
  private coronaMesh: THREE.Mesh | null = null;
  private gasGiantMesh: THREE.Mesh | null = null;
  private auroraMoonMesh: THREE.Mesh | null = null;
  private radarDishGroup: THREE.Group | null = null;
  private asteroidBeltGroup: THREE.Group | null = null;
  private spaceStationGroup: THREE.Group | null = null;
  private stationCentrifugeRing: THREE.Mesh | null = null;
  private hoverProbeGroup: THREE.Group | null = null;
  private hoverProbeBaseY = 0;

  private readonly bhScale = 8.2;
  private readonly bhBoundRadiusUnits = 12.2;
  private readonly bhCenter = new THREE.Vector3(-24, 58, -155);

  private ambientLight: THREE.AmbientLight | null = null;
  private directionalLight: THREE.DirectionalLight | null = null;
  private pipeline: CinematicPipeline | null = null;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private readonly worldRuntime = new WorldRuntime({ enableDistanceCulling: false });
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private basaltPbrSet: BasaltPbrTextureSet | null = null;
  private pbrSets: PbrTextureSet[] = [];
  private boundRenderer: THREE.WebGLRenderer | null = null;
  private prevShadowEnabled = false;
  private prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0.0;

  // Local normal of the accretion disk inside bhGroup
  private readonly diskNormalLocal = new THREE.Vector3(-0.22, 0.92, 0.32).normalize();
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
    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: config?.fog?.color ?? '#070916',
        density: config?.fog?.density ?? 0.0028
      },
      sky: {
        type: config?.sky?.type ?? 'cosmic_nebula',
        topColor: config?.sky?.topColor ?? '#03020b',
        bottomColor: config?.sky?.bottomColor ?? '#1a0c38',
        horizonColor: config?.sky?.horizonColor ?? '#0c2342',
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
          color: config?.lighting?.ambient?.color ?? '#5b6f9a',
          intensity: config?.lighting?.ambient?.intensity ?? 0.38
        },
        directional: {
          color: config?.lighting?.directional?.color ?? '#ffebd0',
          intensity: config?.lighting?.directional?.intensity ?? 1.35,
          position: config?.lighting?.directional?.position ?? [132, 42, -210],
          castShadow: false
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
        spawnPosition: config?.camera?.spawnPosition ?? [0, 2.2, 22],
        lookAt: config?.camera?.lookAt ?? [-14, 24, -120],
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 4.5,
        wanderSpeed: config?.camera?.wanderSpeed ?? 1.2,
        wanderRadius: Math.max(config?.camera?.wanderRadius ?? 124, 124),
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [0, 3.0, 22],
          [-14, 4.5, -6],
          [18, 4.5, -12],
          [-46, 4.5, -24],
          [-86, 5.2, -52],
          [76, 4.8, -42],
          [84, 5.0, 56],
          [-78, 5.0, 58],
          [0, 6.0, 92]
        ],
        heightOffset: config?.camera?.heightOffset ?? 1.7
      }
    };

    this.scene.fog = new THREE.FogExp2(this.currentConfig.fog.color, this.currentConfig.fog.density);

    this.ambientLight = new THREE.AmbientLight(
      this.currentConfig.lighting.ambient.color,
      this.currentConfig.lighting.ambient.intensity
    );
    this.scene.add(this.ambientLight);

    // Cool indigo-violet lunar sky hemisphere fill preserving deep crater shadows & warm/cool contrast
    const lunarHemiLight = new THREE.HemisphereLight('#6b82b8', '#161a2e', 0.42);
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
    this.directionalLight.shadow.camera.far = 360;
    this.directionalLight.shadow.camera.left = -115;
    this.directionalLight.shadow.camera.right = 115;
    this.directionalLight.shadow.camera.top = 115;
    this.directionalLight.shadow.camera.bottom = -115;
    this.directionalLight.shadow.bias = -0.0003;
    this.directionalLight.shadow.normalBias = 0.025;
    this.scene.add(this.directionalLight);

    // Warm incandescent amber rim light from Gargantua Black Hole vs cool cyan Gas Giant fill
    const bhRimLight = new THREE.PointLight('#ff8c3a', 4.2, 320, 1.1);
    bhRimLight.position.copy(this.bhCenter);
    bhRimLight.name = 'BlackHoleRimLight';
    this.scene.add(bhRimLight);

    const giantRimLight = new THREE.PointLight('#38bdf8', 2.2, 280, 1.15);
    giantRimLight.position.set(-58, 56, 194);
    giantRimLight.name = 'GasGiantRimLight';
    this.scene.add(giantRimLight);

    // 1. Full 360° Deep Cosmic Nebula Sky Dome, Starfield & PMREM Space-Nebula IBL
    this.buildSkyDome(config);
    this.bakeCosmicEnvironment(_renderer, config);
    this.buildStarfield();

    // 2. Relativistic Gargantua-Style Black Hole (-Z left focal point)
    this.buildBlackHole();

    // 3. Boiling Surreal Corona Sun & Magnetic Prominences (-Z right focal point)
    this.buildSurrealSun();

    // 4. 360° Opposite-Hemisphere Ringed Iridescent Gas Giant & Aurora Moon (+Z sky)
    this.buildGasGiantAndAuroraMoon();

    // 5. AAA 512x512 Basalt/Obsidian & Granite Cliff PBR Textures, Canyon Cliffs, Mirror Salt-Flat, Stardust Rings & Monoliths
    this.basaltPbrSet = createBasaltObsidianPbrTextures(_renderer, 512, 1, 1);
    const graniteCliffPbr = createGraniteCliffPbrTextures({
      size: 512,
      seed: 809,
      renderer: _renderer,
      normalStrength: 4.0
    });
    this.pbrSets = [graniteCliffPbr];
    this.buildObsidianTerrain();
    this.buildCraterAetherIcePools();
    this.buildVolcanicBasaltCanyon();
    this.buildOrbitingStardustRings();
    this.buildShootingMeteors();
    this.buildVolcanicObsidianMonolithsAndSpires(graniteCliffPbr);
    this.buildLunarCosmicLandmarks();

    // Sync initial swirlSpeed across all animated shaders
    const swirl = this.currentConfig.sky.swirlSpeed;
    this.applySwirlSpeed(swirl);

    // 6. HDR Natural Post-Processing Pipeline (AgXToneMapping + DepthTexture Micro-Contrast + Crisp Bloom)
    this.pipeline = new CinematicPipeline(_renderer, this.scene, _camera, {
      defaultStyle: 'natural',
      bloomStrength: 0.30,
      bloomRadius: 0.40,
      bloomThreshold: 0.90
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

      // Luminous HDR proxy orbs so PBR basalt cliffs & obsidian columns reflect Gargantua, Sun, and Gas Giant
      const proxyGeo = new THREE.SphereGeometry(10, 16, 12);
      const bhProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.95, 0.92, 0.36) });
      const bhProxy = new THREE.Mesh(proxyGeo, bhProxyMat);
      bhProxy.position.copy(this.bhCenter);
      envScene.add(bhProxy);

      const sunProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 0.92, 0.44) });
      const sunProxy = new THREE.Mesh(proxyGeo, sunProxyMat);
      sunProxy.position.set(132, 42, -210);
      envScene.add(sunProxy);

      const giantProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.15, 1.35) });
      const giantProxy = new THREE.Mesh(proxyGeo, giantProxyMat);
      giantProxy.position.set(-58, 56, 194);
      envScene.add(giantProxy);

      this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.92;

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
    const count = 3000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    const palette = [
      new THREE.Color('#fff9e6'),
      new THREE.Color('#93c5fd'),
      new THREE.Color('#f9a8d4'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#6ee7b7')
    ];

    for (let i = 0; i < count; i++) {
      // Independent quasi-random seeds covering the entire 360° celestial sphere
      const u = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1.0;
      const v = Math.abs(Math.sin(i * 78.233 + 4.56) * 19341.123) % 1.0;
      const theta = u * Math.PI * 2.0;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 395.0 + ((i * 0.137) % 1.0) * 70.0;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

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
          gl_PointSize = clamp(1.1 + 1.9 * vTwinkle, 1.0, 3.2);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uStarBrightness;
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float core = pow(smoothstep(0.5, 0.0, d), 2.1);
          gl_FragColor = vec4(vColor * uStarBrightness, core * vTwinkle);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geo, this.starPointsMaterial);
    points.name = 'CosmicStarfield';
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

    // Relativistic Bipolar Polar Jets erupting along ±diskNormal from the Schwarzschild poles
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
        void main() {
          float axial = vUv.y;
          float baseFade = smoothstep(0.0, 0.14, axial);
          float tipFade = pow(max(1.0 - smoothstep(0.18, 1.0, axial), 0.0001), 1.65);
          float edgeSoft = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 1.35);

          float flow = uTime * (0.95 + 0.35 * uSwirlSpeed);
          float helixA = 0.5 + 0.5 * sin(vUv.x * 18.8495 - axial * 18.0 + flow * 2.2);
          float helixB = 0.5 + 0.5 * sin(vUv.x * 31.4159 + axial * 28.0 - flow * 3.1);
          float filaments = 0.38 + 0.62 * (helixA * 0.6 + helixB * 0.4);
          float coreSpine = pow(max(edgeSoft, 0.0001), 2.6) * (0.55 + 0.45 * helixA);

          vec3 outerCol = vec3(0.42, 0.24, 0.96);
          vec3 midCol = vec3(0.24, 0.78, 1.18);
          vec3 spineCol = vec3(0.88, 0.96, 1.25);
          vec3 col = mix(outerCol, midCol, smoothstep(0.08, 0.65, edgeSoft));
          col = mix(col, spineCol, clamp(coreSpine * 0.85, 0.0, 1.0));

          float alpha = baseFade * tipFade * edgeSoft * filaments * (0.34 + uBassEnergy * 0.14);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col * (1.15 + uBassEnergy * 0.28), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    const jetGroup = new THREE.Group();
    jetGroup.name = 'BlackHoleRelativisticJets';
    const jetQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), diskNorm);
    jetGroup.quaternion.copy(jetQuat);

    const jetLen = 158;
    const jetOffset = this.bhScale * 2.55;
    const northJetGeo = new THREE.CylinderGeometry(13.5, 1.85, jetLen, 24, 1, true);
    northJetGeo.translate(0, jetOffset + jetLen * 0.5, 0);
    const northJet = new THREE.Mesh(northJetGeo, this.bhJetMaterial);
    northJet.name = 'PolarJetNorth';
    northJet.renderOrder = 3;
    jetGroup.add(northJet);

    const southJetGeo = new THREE.CylinderGeometry(13.5, 1.85, jetLen, 24, 1, true);
    southJetGeo.translate(0, jetOffset + jetLen * 0.5, 0);
    southJetGeo.rotateX(Math.PI);
    const southJet = new THREE.Mesh(southJetGeo, this.bhJetMaterial);
    southJet.name = 'PolarJetSouth';
    southJet.renderOrder = 3;
    jetGroup.add(southJet);
    bhGroup.add(jetGroup);

    // Periodic Star-Devouring Signature Event: infalling glowing star orb
    const starOrbGeo = new THREE.SphereGeometry(2.6, 20, 14);
    this.devouredStarMat = new THREE.MeshBasicMaterial({ color: 0xffd599 });
    this.devouredStarMesh = new THREE.Mesh(starOrbGeo, this.devouredStarMat);
    this.devouredStarMesh.name = 'DevouredStarOrb';
    this.devouredStarMesh.visible = false;
    bhGroup.add(this.devouredStarMesh);

    this.scene.add(bhGroup);

    // Roche-Lobe Tidal Plasma Stream siphoning ionized solar gas from the secondary Sun into Gargantua
    const tidalCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(118, 44, -204),
      new THREE.Vector3(76, 56, -186),
      new THREE.Vector3(36, 66, -170),
      new THREE.Vector3(2, 65, -158),
      new THREE.Vector3(-18, 59, -155)
    ]);
    const tidalGeo = new THREE.TubeGeometry(tidalCurve, 56, 4.0, 10, false);
    const tPos = tidalGeo.attributes.position;
    const tUv = tidalGeo.attributes.uv;
    for (let i = 0; i < tPos.count; i++) {
      const u = tUv.getX(i);
      const pt = tidalCurve.getPointAt(Math.max(0, Math.min(1, u)));
      const widthScale = 0.28 + 0.92 * Math.sin(u * Math.PI) * (1.15 - 0.35 * u);
      tPos.setXYZ(
        i,
        pt.x + (tPos.getX(i) - pt.x) * widthScale,
        pt.y + (tPos.getY(i) - pt.y) * widthScale * 0.55,
        pt.z + (tPos.getZ(i) - pt.z) * widthScale
      );
    }
    tidalGeo.computeVertexNormals();

    this.tidalStreamMaterial = new THREE.ShaderMaterial({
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
        void main() {
          float u = vUv.x;
          float endFade = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.84, u);
          float softEdge = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 1.25);

          float flow = uTime * (0.42 + 0.25 * uSwirlSpeed);
          float ribbonA = 0.5 + 0.5 * sin(u * 26.0 - flow * 3.4 + vUv.y * 12.566);
          float ribbonB = 0.5 + 0.5 * sin(u * 48.0 - flow * 5.2 - vUv.y * 18.849);
          float plasma = 0.32 + 0.68 * (ribbonA * 0.62 + ribbonB * 0.38);

          vec3 solarCol = vec3(1.22, 0.72, 0.22);
          vec3 midCol = vec3(0.95, 0.34, 0.72);
          vec3 captureCol = vec3(0.45, 0.88, 1.32);
          vec3 col = mix(solarCol, midCol, smoothstep(0.18, 0.65, u));
          col = mix(col, captureCol, smoothstep(0.58, 0.96, u));

          float alpha = endFade * softEdge * plasma * (0.36 + uBassEnergy * 0.15);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col * (1.1 + uBassEnergy * 0.25), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    const tidalMesh = new THREE.Mesh(tidalGeo, this.tidalStreamMaterial);
    tidalMesh.name = 'SolarToBlackHoleTidalStream';
    tidalMesh.renderOrder = 2;
    this.scene.add(tidalMesh);

    // Tidal Debris Stream: obsidian & glowing magma shards torn from the Gravity Rift toward Gargantua
    const debrisCount = 90;
    this.tidalDebrisBaseCount = debrisCount;
    const debrisGeo = createCosmicScatterGeo(7.7);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0x262938,
      emissive: new THREE.Color('#ff6b1a'),
      emissiveIntensity: 0.75,
      roughness: 0.55,
      metalness: 0.25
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
        r0: 14 + h2 * 38,
        speed: 0.08 + h3 * 0.14,
        phase: i / debrisCount,
        sx: 0.42 + h1 * 1.15,
        sy: 0.65 + h2 * 1.95,
        sz: 0.42 + h3 * 1.10
      });
    }
    this.updateTidalDebris(0);
    this.scene.add(this.tidalDebrisMesh);
  }

  private updateTidalDebris(elapsedTime: number): void {
    if (!this.tidalDebrisMesh) return;
    const count = this.tidalDebrisMesh.count;
    const startX = -10;
    const startZ = -34;
    for (let i = 0; i < count; i++) {
      const s = this.tidalDebrisSeeds[i];
      const u = (s.phase + elapsedTime * s.speed) % 1.0;
      const spiral = s.angle + u * Math.PI * 4.5;
      const spread = (1.0 - u) * s.r0 * 0.55 + u * 18.0;
      const gx = startX + (this.bhCenter.x - startX) * u + Math.cos(spiral) * spread;
      const gz = startZ + (this.bhCenter.z - startZ) * u + Math.sin(spiral) * spread;
      const baseY = getCosmicBlackHoleHeight(startX, startZ) + 1.5;
      const gy = baseY + (this.bhCenter.y - baseY) * Math.pow(u, 1.35) + Math.sin(spiral * 0.5) * 3.5;

      this.scratchPos.set(gx, gy, gz);
      this.scratchEuler.set(elapsedTime * 1.4 + s.angle, spiral, elapsedTime * 0.9);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      const scaleEnv = Math.sin(u * Math.PI) * 0.85 + 0.25;
      this.scratchScale.set(s.sx * scaleEnv, s.sy * scaleEnv, s.sz * scaleEnv);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.tidalDebrisMesh.setMatrixAt(i, this.scratchMat4);
    }
    this.tidalDebrisMesh.instanceMatrix.needsUpdate = true;
  }

  private buildSurrealSun(): void {
    const sunGroup = new THREE.Group();
    sunGroup.name = 'SurrealSolarSystem';
    sunGroup.position.set(132, 42, -210);

    const sunRadius = 13.5;
    const sunGeo = new THREE.SphereGeometry(sunRadius, 48, 36);
    this.sunMaterial = createSurrealSunMaterial();
    const sunMesh = new THREE.Mesh(sunGeo, this.sunMaterial);
    sunMesh.name = 'SurrealSun';
    sunMesh.renderOrder = 1;
    sunGroup.add(sunMesh);

    const coronaSize = 88;
    const coronaGeo = new THREE.PlaneGeometry(coronaSize, coronaSize);
    this.coronaMaterial = createSolarCoronaMaterial();
    this.coronaMaterial.uniforms.uSunLimbUv.value = sunRadius / (coronaSize * 0.5);
    this.coronaMesh = new THREE.Mesh(coronaGeo, this.coronaMaterial);
    this.coronaMesh.name = 'SolarCorona';
    this.coronaMesh.renderOrder = 2;
    sunGroup.add(this.coronaMesh);

    // 3D Magnetic Coronal Loops & CME Prominence Arcs erupting from the solar photosphere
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
      { theta: 0.45, phi: 0.35, span: 0.42, apex: 8.8, tilt: 0.25, tube: 0.72, phase: 0.0 },
      { theta: 1.95, phi: -0.28, span: 0.38, apex: 7.6, tilt: -0.32, tube: 0.62, phase: 0.27 },
      { theta: -0.82, phi: 0.18, span: 0.48, apex: 10.4, tilt: 0.18, tube: 0.80, phase: 0.51 },
      { theta: -2.25, phi: -0.42, span: 0.36, apex: 7.2, tilt: -0.22, tube: 0.58, phase: 0.74 },
      { theta: 2.85, phi: 0.48, span: 0.34, apex: 6.8, tilt: 0.30, tube: 0.54, phase: 0.89 }
    ];

    arcSpecs.forEach((spec, idx) => {
      const pts: THREE.Vector3[] = [];
      const steps = 20;
      const baseDir = new THREE.Vector3(
        Math.cos(spec.phi) * Math.cos(spec.theta),
        Math.sin(spec.phi),
        Math.cos(spec.phi) * Math.sin(spec.theta)
      ).normalize();
      const tangent = new THREE.Vector3(-Math.sin(spec.theta), spec.tilt, Math.cos(spec.theta)).normalize();
      const binormal = new THREE.Vector3().crossVectors(baseDir, tangent).normalize();

      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const angleOff = (u - 0.5) * spec.span * 2.0;
        const archLift = Math.sin(u * Math.PI) * spec.apex;
        const twist = Math.sin(u * Math.PI * 2.0) * 1.4;
        const p = baseDir
          .clone()
          .multiplyScalar(Math.cos(angleOff))
          .addScaledVector(tangent, Math.sin(angleOff))
          .normalize()
          .multiplyScalar(sunRadius - 0.6 + archLift)
          .addScaledVector(binormal, twist);
        pts.push(p);
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const arcGeo = new THREE.TubeGeometry(curve, 28, spec.tube, 8, false);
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

    // 1. Ringed Iridescent Gas Giant in the +Z hemisphere (discovered on 180°/360° pan)
    const giantCenter = new THREE.Vector3(-58, 56, 194);
    const giantGroup = new THREE.Group();
    giantGroup.name = 'IridescentGasGiantSystem';
    giantGroup.position.copy(giantCenter);

    const axialGroup = new THREE.Group();
    axialGroup.name = 'GasGiantAxialTilt';
    axialGroup.rotation.set(-0.56, 0.14, 0.24);

    const planetRadius = 23.5;
    const planetGeo = new THREE.SphereGeometry(planetRadius, 64, 48);
    this.gasGiantMaterial = createGasGiantMaterial();
    this.gasGiantMaterial.uniforms.uLightDir.value.copy(lightDir);
    this.gasGiantMesh = new THREE.Mesh(planetGeo, this.gasGiantMaterial);
    this.gasGiantMesh.name = 'IridescentGasGiant';
    this.gasGiantMesh.renderOrder = 1;
    axialGroup.add(this.gasGiantMesh);

    const innerRing = 30.5;
    const outerRing = 59.5;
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
    moonGroup.position.set(62, 62, 184);

    const moonGeo = new THREE.SphereGeometry(8.2, 48, 32);
    this.auroraMoonMaterial = createAuroraMoonMaterial();
    this.auroraMoonMaterial.uniforms.uLightDir.value.copy(lightDir);
    this.auroraMoonMesh = new THREE.Mesh(moonGeo, this.auroraMoonMaterial);
    this.auroraMoonMesh.name = 'AuroraMoon';
    this.auroraMoonMesh.renderOrder = 1;
    moonGroup.add(this.auroraMoonMesh);

    const auroraShellGeo = new THREE.SphereGeometry(9.7, 48, 32);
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
    const terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMaterial);
    terrainMesh.name = 'ObsidianStarTerrain';
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);
  }

  private buildCraterAetherIcePools(): void {
    this.craterIceMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uBassEnergy: { value: 0.0 }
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
          float ang = atan(p.y, p.x);
          float crack = pow(max(abs(sin(r * 14.0 + sin(ang * 5.0) * 1.4)), 0.0001), 6.0);
          float shimmer = 0.5 + 0.5 * sin(uTime * 1.4 + r * 8.0 - ang * 2.0);
          float edgeFade = 1.0 - smoothstep(0.55, 1.0, r);
          vec3 deepIce = vec3(0.10, 0.26, 0.48);
          vec3 aetherVein = vec3(0.32, 0.82, 1.15);
          vec3 col = mix(deepIce, aetherVein, clamp(crack * 0.72 + shimmer * 0.22, 0.0, 1.0));
          float alpha = edgeFade * (0.48 + 0.32 * crack) * (0.85 + uBassEnergy * 0.25);
          gl_FragColor = vec4(col * (1.05 + uBassEnergy * 0.2), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const icePoolsGroup = new THREE.Group();
    icePoolsGroup.name = 'CraterAetherIcePools';
    const heroCraterIndices = [0, 1, 2, 3];
    for (const idx of heroCraterIndices) {
      const c = LUNAR_CRATERS[idx];
      const poolR = c.radius * 0.48;
      const poolGeo = new THREE.CircleGeometry(poolR, 32);
      poolGeo.rotateX(-Math.PI / 2);
      const poolMesh = new THREE.Mesh(poolGeo, this.craterIceMaterial);
      const centerY = getCosmicBlackHoleHeight(c.x, c.z);
      poolMesh.position.set(c.x, centerY + 0.16, c.z);
      poolMesh.renderOrder = 2;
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

    const basaltPbrMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: 0x626a7e,
        map: this.basaltPbrSet.map,
        normalMap: this.basaltPbrSet.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: this.basaltPbrSet.roughnessMap,
        aoMap: this.basaltPbrSet.aoMap,
        aoMapIntensity: 0.85,
        roughness: 0.84,
        metalness: 0.08,
        envMapIntensity: 0.90
      }),
      {
        macroScale: 0.14,
        mossHeight: -0.5,
        mossColor: '#3f4759',
        dampRoughness: 0.65,
        dirtTint: '#2b303f'
      }
    );

    const obsidianShatterMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: 0x4b5366,
        map: this.basaltPbrSet.map,
        normalMap: this.basaltPbrSet.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: this.basaltPbrSet.roughnessMap,
        aoMap: this.basaltPbrSet.aoMap,
        aoMapIntensity: 0.80,
        roughness: 0.76,
        metalness: 0.12,
        envMapIntensity: 1.0
      }),
      {
        macroScale: 0.18,
        mossHeight: -0.4,
        mossColor: '#353c4d',
        dampRoughness: 0.58,
        dirtTint: '#232836'
      }
    );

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
        const edgeFactor = Math.max(0.25, 1.0 - dist / (spread * 1.15));
        const h = minH + (maxH - minH) * edgeFactor * (0.45 + 0.55 * h3);
        const r = 0.88 + h1 * 1.35;
        const gy = getCosmicBlackHoleHeight(x, z);

        outcropSpecs.push({
          x,
          y: gy - 1.8 + h * 0.5,
          z,
          sx: r * (0.85 + h2 * 0.35),
          sy: h + 1.8,
          sz: r * (0.82 + h3 * 0.36),
          rx: (h2 - 0.5) * 0.22,
          ry: h1 * Math.PI * 2,
          rz: (h3 - 0.5) * 0.22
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

    const rimSectors = 24;
    for (let s = 0; s < rimSectors; s++) {
      const hAng = Math.abs(Math.sin(s * 29.1 + 1.7) * 43758.54) % 1.0;
      const ang = (s / rimSectors) * Math.PI * 2.0 + (hAng - 0.5) * 0.16;
      const radius = 152 + ((s * 37) % 5) * 18.0;
      const cx = Math.cos(ang) * radius;
      const cz = Math.sin(ang) * radius;
      const inBlackHoleCorridor = Math.abs(cx + 24) < 34 && cz < -80;
      const maxH = inBlackHoleCorridor ? 4.5 : 18.0 + (s % 5) * 7.5;
      addBasaltCluster(cx, cz, 12, 14.0, 4.0, maxH, 500 + s * 40);
    }

    const { group: outcropsGroup } = buildMultiVariantInstancedGroup(
      'VolcanicBasaltOutcrops',
      outcropVariants,
      basaltPbrMat,
      outcropSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scene.add(outcropsGroup);

    // 2. Merged High-Res Craggy Obsidian Rock Outcrop Platforms
    const shelfGeos: THREE.BufferGeometry[] = [];
    const baseOutcrop = createCraggyVolcanicOutcropGeometry(5.1);
    const slabSpecs: Array<[number, number, number, number, number]> = [
      [-18.5, 12.0, 4.0, 0.9, 0.3],
      [19.2, 9.5, 4.4, 0.95, -0.4],
      [-23.0, -7.0, 5.2, 1.4, 0.8],
      [23.5, -5.0, 5.0, 1.35, -0.7],
      [-16.5, 24.0, 3.6, 0.85, 1.1],
      [16.0, 21.5, 3.9, 0.85, -1.2],
      [-36.0, 26.0, 6.4, 2.2, 0.5],
      [37.0, 24.0, 6.0, 2.0, -0.5],
      [-60.0, 54.0, 7.2, 2.4, 0.7],
      [64.0, 46.0, 6.8, 2.2, -0.6],
      [-66.0, -52.0, 7.6, 2.6, 1.2],
      [68.0, -46.0, 7.2, 2.4, -1.1]
    ];

    for (const [sx, sz, rad, h, rotY] of slabSpecs) {
      const g = baseOutcrop.clone();
      g.scale(rad, h + 1.6, rad * 0.86);
      g.rotateY(rotY);
      const gy = getCosmicBlackHoleHeight(sx, sz);
      g.translate(sx, gy - 0.85 + h * 0.5, sz);
      const nonIdx = g.index ? g.toNonIndexed() : g;
      if (nonIdx !== g) g.dispose();
      shelfGeos.push(nonIdx);
    }
    baseOutcrop.dispose();

    // 3. Asymmetric Stratified Volcanic Basalt Canyon Arches + 1 Colossal Shattered Hero Arch
    const archSpecs: Array<{
      x: number;
      z: number;
      span: number;
      height: number;
      yaw: number;
      shattered?: boolean;
    }> = [
      { x: -48, z: -68, span: 56, height: 50, yaw: 0.42, shattered: true },
      { x: 94, z: -52, span: 28, height: 26, yaw: -0.78 },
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
        buttress.scale(bScale, arch.height * (side > 0 ? 0.96 : 0.84), bScale * 0.82);
        buttress.rotateY(arch.yaw + side * 0.25);
        buttress.translate(bx, gy + arch.height * 0.36 - 2.2, bz);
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

        for (let k = 0; k < 5; k++) {
          const pull = (k + 1) / 6;
          const kx = arch.x + (this.bhCenter.x - arch.x) * (pull * 0.24) + Math.sin(k * 2.1) * 4.5;
          const ky = gy + arch.height * 0.92 + pull * 14.0;
          const kz = arch.z + (this.bhCenter.z - arch.z) * (pull * 0.24) + Math.cos(k * 1.7) * 3.5;
          const shard = createCraggyVolcanicOutcropGeometry(21.4 + k * 3.1);
          shard.scale(3.4 - k * 0.35, 4.6 - k * 0.45, 2.9 - k * 0.25);
          shard.rotateX(0.35 * k);
          shard.rotateZ(-0.28 * k);
          shard.translate(kx, ky, kz);
          archParts.push(shard.index ? shard.toNonIndexed() : shard);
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

  private buildOrbitingStardustRings(): void {
    const ringsGroup = new THREE.Group();
    ringsGroup.name = 'OrbitingStardustRings';

    // Orbital stardust particle belts revolving gracefully without solid wire-tube scratches across the sky
    const beltSpecs = [
      { radius: 28, y: 12.0, tiltX: 0.12, tiltZ: -0.08 },
      { radius: 40, y: 17.5, tiltX: -0.15, tiltZ: 0.11 },
      { radius: 56, y: 22.5, tiltX: 0.09, tiltZ: 0.14 },
      { radius: 82, y: 28.0, tiltX: -0.10, tiltZ: 0.08 }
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
      color: new THREE.Color('#5a6378'),
      map: granitePbr.map,
      normalMap: granitePbr.normalMap,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: granitePbr.roughnessMap,
      aoMap: granitePbr.aoMap,
      aoMapIntensity: 0.85,
      roughness: 0.72,
      metalness: 0.16,
      envMapIntensity: 1.1
    });

    // Inject directional magma veins (molten amber facing Gargantua vs cool cyan/violet on shadowed side, ~25% coverage)
    obsidianMat.customProgramCacheKey = () => 'cosmic-lunar-aether-rock-v3';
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
          `
        )
        .replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `
          #include <emissivemap_fragment>
          vec3 mCoord = vMagmaWorldPos * vec3( 0.85, 0.55, 0.85 );
          vec3 flowShift = vec3( uMagmaTime * 0.14, -uMagmaTime * 0.42, uMagmaTime * 0.11 );
          float mWarp = magmaNoise3( mCoord * 0.65 + flowShift * 0.18 ) * 1.45;
          float f1 = 1.0 - abs( magmaNoise3( mCoord + vec3( mWarp, -mWarp * 0.5, mWarp * 0.8 ) ) * 2.0 - 1.0 );
          float f2 = 1.0 - abs( magmaNoise3( mCoord * 2.2 - vec3( mWarp * 0.7 ) ) * 2.0 - 1.0 );
          float veinPrimary = pow( clamp( f1, 0.0, 1.0 ), 30.0 );
          float veinBranch = pow( clamp( f2, 0.0, 1.0 ), 36.0 ) * 0.52;
          float lavaStream = magmaNoise3( mCoord * 2.6 + flowShift );
          float lavaSurge = 0.55 + 0.75 * smoothstep( 0.30, 0.88, lavaStream );
          float heightFade = smoothstep( 10.5, -0.8, vMagmaWorldPos.y );

          vec3 toBh = normalize( vec3( -24.0, 58.0, -155.0 ) - vMagmaWorldPos );
          float bhFacing = smoothstep( -0.15, 0.65, dot( normalize( vMagmaWorldNormal ), toBh ) );
          float patchGate = smoothstep( 0.42, 0.72, magmaNoise3( vMagmaWorldPos * 0.16 ) + bhFacing * 0.28 );
          float veinIntensity = ( veinPrimary + veinBranch ) * ( 0.22 + 0.78 * heightFade ) * lavaSurge * patchGate;
          float pulse = 0.82 + 0.18 * sin( uMagmaTime * 1.8 - vMagmaWorldPos.y * 0.65 + vMagmaWorldPos.x * 0.22 );

          vec3 moltenAmber = vec3( 1.55, 0.54, 0.10 );
          vec3 hotCoreGold = vec3( 1.85, 1.12, 0.32 );
          vec3 coolCyan = vec3( 0.16, 0.72, 1.05 );
          vec3 coolViolet = vec3( 0.64, 0.48, 1.38 );
          vec3 warmCol = mix( moltenAmber, hotCoreGold, smoothstep( 0.60, 0.95, lavaStream ) );
          vec3 coldCol = mix( coolCyan, coolViolet, smoothstep( 0.52, 0.94, f1 ) );
          vec3 magmaCol = mix( coldCol, warmCol, bhFacing );
          totalEmissiveRadiance += magmaCol * veinIntensity * pulse * ( 0.65 + uMagmaBass * 0.55 );
          `
        );
    };

    this.magmaticObsidianMaterial = applyWorldSpaceWeathering(obsidianMat, {
      macroScale: 0.15,
      mossHeight: -0.5,
      mossColor: '#3a4152',
      dampRoughness: 0.55,
      dirtTint: '#252a38'
    });

    // 1. Grounded Fractured Volcanic Obsidian Monoliths (4 geometry variants)
    const monolithVariants = [1.4, 2.7, 5.1, 8.6].map((s) => createFracturedObsidianMonolithGeometry(s));
    const monolithSpecs: InstanceTransformSpec[] = [];
    const monolithAnchors: Array<[number, number, number, number]> = [
      [-26, -12, 8, 9.5],
      [28, -14, 7, 9.0],
      [-32, -44, 8, 11.0],
      [34, -46, 7, 11.5],
      [-64, 22, 6, 12.0],
      [66, 28, 6, 12.0],
      [-58, -76, 6, 13.0],
      [62, -74, 6, 13.0]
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
        const sy = 0.72 + h3 * 1.35;
        const sxz = 0.78 + h1 * 0.75;
        const groundY = getCosmicBlackHoleHeight(x, z);
        monolithSpecs.push({
          x,
          y: groundY - 0.25,
          z,
          sx: sxz,
          sy,
          sz: sxz * (0.84 + h2 * 0.32),
          rx: (h1 - 0.5) * 0.16,
          ry: h2 * Math.PI * 2.0,
          rz: (h3 - 0.5) * 0.16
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

    // 2. Grounded Jagged Basalt Canyon Spires (4 geometry variants)
    const spireVariants = [1.9, 4.3, 7.5, 11.2].map((s) => createJaggedBasaltSpireGeometry(s));
    const spireSpecs: InstanceTransformSpec[] = [];
    const spireClusters: Array<[number, number, number, number, number]> = [
      [-46, 36, 9, 10.5, 1.0],
      [48, 34, 9, 10.5, 1.0],
      [-58, -32, 9, 11.0, 1.2],
      [56, -34, 9, 11.0, 1.2],
      [-104, -22, 10, 14.0, 1.65],
      [108, -18, 10, 14.0, 1.65],
      [-102, 76, 9, 14.0, 1.75],
      [98, 78, 9, 14.0, 1.75],
      [18, -112, 8, 15.0, 1.85],
      [-92, -102, 8, 15.0, 1.95]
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
        const sy = (0.78 + h3 * 1.15) * heightBoost;
        const sxz = (0.85 + h1 * 0.85) * Math.sqrt(heightBoost);
        const groundY = getCosmicBlackHoleHeight(x, z);
        spireSpecs.push({
          x,
          y: groundY - 0.35,
          z,
          sx: sxz,
          sy,
          sz: sxz * (0.86 + h2 * 0.28),
          rx: (h1 - 0.5) * 0.14,
          ry: h2 * Math.PI * 2.0,
          rz: (h3 - 0.5) * 0.14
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
      const x = crater.x + Math.cos(angle) * dist;
      const z = crater.z + Math.sin(angle) * dist;
      const gy = getCosmicBlackHoleHeight(x, z);
      const sy = 0.72 + h3 * 1.25;
      const sxz = 0.78 + h1 * 0.82;
      crystalSpecs.push({
        x,
        y: gy - 0.15,
        z,
        sx: sxz,
        sy,
        sz: sxz * (0.85 + h2 * 0.30),
        rx: (h1 - 0.5) * 0.20,
        ry: h2 * Math.PI * 2.0,
        rz: (h3 - 0.5) * 0.20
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

    // 4. Ground Scatter & Grounding Debris (`CosmicGroundScatter`)
    this.buildCosmicGroundScatter(granitePbr);
  }

  private buildCosmicGroundScatter(granitePbr: PbrTextureSet): void {
    const scatterMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: 0x525a6e,
        map: granitePbr.map,
        normalMap: granitePbr.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: granitePbr.roughnessMap,
        aoMap: granitePbr.aoMap,
        aoMapIntensity: 0.8,
        roughness: 0.88,
        metalness: 0.08
      }),
      {
        macroScale: 0.25,
        mossHeight: -0.4,
        mossColor: '#363d4d',
        dampRoughness: 0.68,
        dirtTint: '#242834'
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
        const rad = minR + Math.pow(h2, 1.25) * (maxR - minR);
        const x = cx + Math.cos(ang) * rad;
        const z = cz + Math.sin(ang) * rad;
        const gy = getCosmicBlackHoleHeight(x, z);
        const sc = minScale + h3 * (maxScale - minScale);
        scatterSpecs.push({
          x,
          y: gy + sc * 0.08,
          z,
          sx: sc * (0.85 + h1 * 0.55),
          sy: sc * (0.55 + h2 * 0.65),
          sz: sc * (0.82 + h3 * 0.52),
          rx: (h1 - 0.5) * 0.45,
          ry: h2 * Math.PI * 2.0,
          rz: (h3 - 0.5) * 0.45
        });
      }
    };

    const groundingAnchors: Array<[number, number, number, number, number]> = [
      [-4, -16, 26, 6.5, 13.5],
      [24, 14, 24, 6.5, 11.5],
      [34, 24, 20, 6.0, 11.5],
      [14, 10, 14, 1.8, 4.2],
      [-10, 11, 12, 0.8, 3.0],
      [-46, -24, 24, 7.5, 14.0],
      [-48 - Math.cos(0.42) * 26.8, -68 + Math.sin(0.42) * 26.8, 22, 4.0, 12.0],
      [-48 + Math.cos(0.42) * 26.8, -68 - Math.sin(0.42) * 26.8, 22, 4.0, 12.0],
      [94 - Math.cos(-0.78) * 13.4, -52 + Math.sin(-0.78) * 13.4, 16, 3.0, 9.0],
      [94 + Math.cos(-0.78) * 13.4, -52 - Math.sin(-0.78) * 13.4, 16, 3.0, 9.0],
      [-96 - Math.cos(-0.35) * 17.2, 54 + Math.sin(-0.35) * 17.2, 16, 3.0, 9.5],
      [-96 + Math.cos(-0.35) * 17.2, 54 - Math.sin(-0.35) * 17.2, 16, 3.0, 9.5],
      [102 - Math.cos(0.68) * 12.4, 58 + Math.sin(0.68) * 12.4, 16, 3.0, 9.0],
      [102 + Math.cos(0.68) * 12.4, 58 - Math.sin(0.68) * 12.4, 16, 3.0, 9.0],
      [-148 - Math.cos(1.32) * 20.1, 14 + Math.sin(1.32) * 20.1, 16, 3.5, 10.5],
      [-148 + Math.cos(1.32) * 20.1, 14 - Math.sin(1.32) * 20.1, 16, 3.5, 10.5]
    ];
    groundingAnchors.forEach(([gx, gz, cnt, rMin, rMax], idx) => {
      addScatterCluster(gx, gz, cnt, rMin, rMax, 0.35, 1.35, 1000 + idx * 50);
    });

    const riftClusters: Array<[number, number]> = [
      [-9, 3],
      [7, -1],
      [-13, -12],
      [9, -24],
      [-19, -36],
      [-28, -56],
      [22, -8],
      [-26, -14],
      [16, 30],
      [-24, 28],
      [-30, 8],
      [36, -6]
    ];
    riftClusters.forEach(([rx, rz], idx) => {
      addScatterCluster(rx, rz, 38, 0.5, 6.2, 0.24, 0.92, 2200 + idx * 70);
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
   * Builds rich lunar & deep-space exploration landmarks across the Moon surface & sky:
   * - Quantum Stargate Portal framing the Black Hole & Boiling Sun (-2, -16)
   * - Lunar Research Outpost Dome + Solar Arrays + Rotating Radar Dish (24, 14)
   * - 6-Wheel Lunar Exploration Rover (14, 10) & No-Wind Explorer Flag (-10, 11)
   * - 24 Iridescent Glowing Lunar Aether Crystal Clusters along crater rims
   * - 65-Rock Floating Space Asteroid Belt overhead (single InstancedMesh)
   * - Orbiting Space Station (with spinning centrifuge ring) & Hovering Survey Probe
   * - Luminous Ice Comet with glowing ion & dust tail across the nebula vault
   */
  private buildLunarCosmicLandmarks(): void {
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0xdce3ef,
      roughness: 0.34,
      metalness: 0.72
    });
    const darkAlloyMat = new THREE.MeshStandardMaterial({
      color: 0x3b4559,
      roughness: 0.45,
      metalness: 0.68
    });
    const goldFoilMat = new THREE.MeshStandardMaterial({
      color: 0xf5b942,
      roughness: 0.28,
      metalness: 0.88
    });
    const solarPanelMat = new THREE.MeshStandardMaterial({
      color: 0x102c66,
      emissive: new THREE.Color('#0a1e4a'),
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.76
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 2.0,
      roughness: 0.2,
      metalness: 0.1
    });
    const warmHabitatGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe8b6,
      emissive: new THREE.Color('#ffb84d'),
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.05
    });
    this.beaconLightMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 2.2,
      roughness: 0.15
    });

    // ------------------------------------------------------------------
    // 1. HERO QUANTUM STARGATE PORTAL (-4, -16) aligned with Black Hole
    // ------------------------------------------------------------------
    const gateGroup = new THREE.Group();
    gateGroup.name = 'QuantumStargatePortal';
    const gateX = -4;
    const gateZ = -16;
    const gateGroundY = getCosmicBlackHoleHeight(gateX, gateZ);
    gateGroup.position.set(gateX, gateGroundY, gateZ);
    gateGroup.rotation.y = 0.14;

    const gateRadius = 9.5;
    const gateCenterY = gateRadius + 1.4;

    // Multi-tier stepped obsidian-titanium base plinth (wide XZ footprint > 10m)
    const plinthLower = new THREE.Mesh(new THREE.BoxGeometry(18.0, 1.1, 10.6), darkAlloyMat);
    plinthLower.position.set(0, 0.2, 0);
    plinthLower.castShadow = true;
    plinthLower.receiveShadow = true;
    gateGroup.add(plinthLower);

    const plinthUpper = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.85, 6.2), titaniumMat);
    plinthUpper.position.set(0, 0.95, 0);
    plinthUpper.castShadow = true;
    plinthUpper.receiveShadow = true;
    gateGroup.add(plinthUpper);

    // 4 angled structural buttress pylons with glowing energy conduits
    const buttressCoords: Array<[number, number, number]> = [
      [-6.8, -3.2, 0.35],
      [6.8, -3.2, -0.35],
      [-6.8, 3.2, 0.35],
      [6.8, 3.2, -0.35]
    ];
    for (const [bx, bz, tilt] of buttressCoords) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.92, 6.2, 12), darkAlloyMat);
      pylon.position.set(bx, 3.3, bz);
      pylon.rotation.z = tilt;
      pylon.rotation.x = bz > 0 ? -0.22 : 0.22;
      pylon.castShadow = true;
      gateGroup.add(pylon);

      const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 5.4, 10), cyanGlowMat);
      conduit.position.set(bx * 0.94, 3.2, bz * 0.88);
      conduit.rotation.copy(pylon.rotation);
      gateGroup.add(conduit);
    }

    // Outer metallic ring, recessed dark collar, & fine inner filigree ring
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(gateRadius, 0.56, 20, 128), titaniumMat);
    outerRing.position.set(0, gateCenterY, 0);
    outerRing.castShadow = true;
    gateGroup.add(outerRing);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(gateRadius - 0.52, 0.20, 16, 128), darkAlloyMat);
    innerRing.position.set(0, gateCenterY, 0);
    gateGroup.add(innerRing);

    const filigreeRing = new THREE.Mesh(new THREE.TorusGeometry(gateRadius - 0.88, 0.11, 14, 128), goldFoilMat);
    filigreeRing.position.set(0, gateCenterY, 0);
    gateGroup.add(filigreeRing);

    // 12 detailed chevron assemblies (housing + glowing rune core + twin side fins)
    const chevronHousingGeo = new THREE.BoxGeometry(0.86, 1.35, 0.92);
    const chevronCoreGeo = new THREE.BoxGeometry(0.36, 0.88, 1.04);
    const chevronFinGeo = new THREE.BoxGeometry(0.14, 1.05, 0.56);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI * 0.5;
      const cx = Math.cos(a) * (gateRadius + 0.34);
      const cy = gateCenterY + Math.sin(a) * (gateRadius + 0.34);

      const chevGroup = new THREE.Group();
      chevGroup.position.set(cx, cy, 0);
      chevGroup.rotation.z = a - Math.PI * 0.5;

      const housing = new THREE.Mesh(chevronHousingGeo, darkAlloyMat);
      chevGroup.add(housing);

      const core = new THREE.Mesh(chevronCoreGeo, i % 2 === 0 ? cyanGlowMat : warmHabitatGlowMat);
      chevGroup.add(core);

      for (const fSide of [-1, 1]) {
        const fin = new THREE.Mesh(chevronFinGeo, titaniumMat);
        fin.position.set(fSide * 0.52, 0, 0);
        chevGroup.add(fin);
      }
      gateGroup.add(chevGroup);
    }

    // 8 levitating orbital stone fragments circling the Stargate crown
    const gateShardGeo = createCosmicScatterGeo(4.4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.25;
      const rOrbit = gateRadius + 1.9 + (i % 2) * 0.8;
      const shard = new THREE.Mesh(gateShardGeo, darkAlloyMat);
      shard.position.set(
        Math.cos(a) * rOrbit,
        gateCenterY + Math.sin(a) * rOrbit,
        ((i % 3) - 1) * 1.4
      );
      shard.scale.set(0.75 + (i % 3) * 0.22, 1.1 + (i % 2) * 0.35, 0.65);
      shard.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      gateGroup.add(shard);
    }

    // Swirling translucent Quantum Portal energy membrane
    this.portalVortexMaterial = new THREE.ShaderMaterial({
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
          float ang = atan(p.y, p.x);
          float swirl = sin(r * 16.0 - uTime * 2.6 + ang * 3.0) * 0.5 + 0.5;
          float ripples = sin(r * 28.0 - uTime * 4.0 - ang * 2.0) * 0.5 + 0.5;
          float rim = smoothstep(0.62, 0.98, r);
          float centerGlow = exp(-r * r * 3.2);
          vec3 col = mix(vec3(0.08, 0.42, 0.95), vec3(0.56, 0.30, 0.98), swirl * 0.65);
          col = mix(col, vec3(0.45, 0.95, 1.0), rim * 0.72 + ripples * 0.28);
          col += vec3(0.85, 0.96, 1.0) * centerGlow * (0.45 + uBassEnergy * 0.35);
          float alpha = (0.20 + 0.28 * swirl + 0.42 * rim) * (1.0 - smoothstep(0.92, 1.0, r));
          gl_FragColor = vec4(col * (1.1 + uBassEnergy * 0.3), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
    const vortexMesh = new THREE.Mesh(new THREE.CircleGeometry(gateRadius - 0.55, 64), this.portalVortexMaterial);
    vortexMesh.position.set(0, gateCenterY, 0);
    vortexMesh.renderOrder = 3;
    gateGroup.add(vortexMesh);

    // Floor-anchored glowing Quantum Stargate ground halo for crisp top-down composition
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
          float dRing = fract(r * 3.0 - uTime * 0.45) - 0.5;
          float ringWave = exp(-(dRing * dRing) * 42.0);
          float outerFade = (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.12, 0.32, r);
          vec3 col = mix(vec3(0.22, 0.78, 1.15), vec3(0.68, 0.36, 1.18), r);
          float alpha = outerFade * (0.18 + 0.58 * ringWave) * (0.85 + uBassEnergy * 0.25);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col * 1.15, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const groundHaloGeo = new THREE.RingGeometry(1.2, 13.2, 40, 6);
    groundHaloGeo.rotateX(-Math.PI / 2);
    const ghPos = groundHaloGeo.attributes.position;
    const ghUv = groundHaloGeo.attributes.uv;
    const cosGate = Math.cos(gateGroup.rotation.y);
    const sinGate = Math.sin(gateGroup.rotation.y);
    for (let i = 0; i < ghPos.count; i++) {
      const lx = ghPos.getX(i);
      const lz = ghPos.getZ(i) + 0.6;
      const wx = gateX + lx * cosGate + lz * sinGate;
      const wz = gateZ - lx * sinGate + lz * cosGate;
      const localY = getCosmicBlackHoleHeight(wx, wz) - gateGroundY + 0.14;
      ghPos.setXYZ(i, lx, localY, lz);
      ghUv.setXY(i, lx / 26.4 + 0.5, (lz - 0.6) / 26.4 + 0.5);
    }
    groundHaloGeo.computeVertexNormals();
    const groundHaloMesh = new THREE.Mesh(groundHaloGeo, this.portalGroundHaloMaterial);
    groundHaloMesh.name = 'QuantumStargateGroundHalo';
    groundHaloMesh.renderOrder = 2;
    gateGroup.add(groundHaloMesh);

    // Counter-rotating outer holographic energy halo ring & stepped approach ramp
    this.portalOuterRing = new THREE.Mesh(
      new THREE.TorusGeometry(gateRadius + 1.05, 0.09, 8, 64),
      cyanGlowMat
    );
    this.portalOuterRing.position.set(0, gateCenterY, 0);
    gateGroup.add(this.portalOuterRing);

    const approachRamp = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.45, 5.4), darkAlloyMat);
    approachRamp.position.set(0, 0.08, 4.8);
    approachRamp.rotation.x = 0.09;
    approachRamp.receiveShadow = true;
    gateGroup.add(approachRamp);

    const portalLight = new THREE.PointLight('#38bdf8', 3.4, 38, 1.45);
    portalLight.position.set(0, gateCenterY * 0.55, 2.2);
    gateGroup.add(portalLight);

    this.scene.add(gateGroup);

    // ------------------------------------------------------------------
    // 2. LUNAR RESEARCH OUTPOST DOME + SOLAR ARRAYS + RADAR DISH (24, 14)
    // ------------------------------------------------------------------
    const outpostGroup = new THREE.Group();
    outpostGroup.name = 'LunarResearchOutpost';
    const outX = 24;
    const outZ = 14;
    const outY = getCosmicBlackHoleHeight(outX, outZ);
    outpostGroup.position.set(outX, outY, outZ);
    outpostGroup.rotation.y = -0.55;

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(7.0, 7.8, 0.85, 32), darkAlloyMat);
    deck.position.set(0, 0.15, 0);
    deck.receiveShadow = true;
    outpostGroup.add(deck);

    const boltGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.42, 8);
    for (let b = 0; b < 12; b++) {
      const ba = (b / 12) * Math.PI * 2;
      const bolt = new THREE.Mesh(boltGeo, titaniumMat);
      bolt.position.set(Math.cos(ba) * 7.1, 0.48, Math.sin(ba) * 7.1);
      outpostGroup.add(bolt);
    }

    const habitatCore = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        emissive: new THREE.Color('#2d4a7c'),
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.22,
        transparent: true,
        opacity: 0.62
      })
    );
    habitatCore.position.set(0, 0.55, 0);
    outpostGroup.add(habitatCore);

    const innerLab = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 1.85, 12), warmHabitatGlowMat);
    innerLab.position.set(0, 1.45, 0);
    outpostGroup.add(innerLab);

    for (let r = 0; r < 6; r++) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(4.26, 0.09, 10, 48, Math.PI), titaniumMat);
      arch.position.set(0, 0.55, 0);
      arch.rotation.y = (r / 6) * Math.PI;
      outpostGroup.add(arch);
    }
    const equatorRing = new THREE.Mesh(new THREE.TorusGeometry(4.26, 0.14, 12, 64), titaniumMat);
    equatorRing.position.set(0, 0.6, 0);
    equatorRing.rotation.x = Math.PI / 2;
    outpostGroup.add(equatorRing);

    const airlock = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.2, 3.2), titaniumMat);
    airlock.position.set(0, 1.55, 4.4);
    airlock.castShadow = true;
    outpostGroup.add(airlock);

    const airlockVisor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.12), warmHabitatGlowMat);
    airlockVisor.position.set(0, 1.85, 6.02);
    outpostGroup.add(airlockVisor);

    const airlockConsole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, 0.35), darkAlloyMat);
    airlockConsole.position.set(1.25, 0.95, 5.7);
    outpostGroup.add(airlockConsole);

    const consoleScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.06), cyanGlowMat);
    consoleScreen.position.set(1.25, 1.28, 5.89);
    outpostGroup.add(consoleScreen);

    const crateCoords: Array<[number, number, number]> = [
      [-3.2, 4.2, 0.25],
      [-4.1, 3.6, -0.4],
      [3.6, 3.8, 0.6]
    ];
    for (const [cx, cz, ry] of crateCoords) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.78), goldFoilMat);
      crate.position.set(cx, 0.92, cz);
      crate.rotation.y = ry;
      crate.castShadow = true;
      outpostGroup.add(crate);
    }

    for (const side of [-1, 1]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.6, 10), darkAlloyMat);
      mast.position.set(side * 6.4, 1.3, -1.6);
      outpostGroup.add(mast);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 2.2), solarPanelMat);
      panel.position.set(side * 6.4, 2.65, -1.6);
      panel.rotation.x = 0.42;
      panel.castShadow = true;
      outpostGroup.add(panel);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.06, 2.34), titaniumMat);
      frame.position.copy(panel.position);
      frame.position.y -= 0.04;
      frame.rotation.copy(panel.rotation);
      outpostGroup.add(frame);

      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 3.8, 0.65, -0.6),
        new THREE.Vector3(side * 5.0, 0.62, -1.1),
        new THREE.Vector3(side * 6.4, 0.72, -1.6)
      ]);
      const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 24, 0.09, 10, false), darkAlloyMat);
      outpostGroup.add(cableMesh);

      const floodPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8), titaniumMat);
      floodPole.position.set(side * 4.8, 2.1, 3.6);
      outpostGroup.add(floodPole);

      const floodHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.24), warmHabitatGlowMat);
      floodHead.position.set(side * 4.8, 3.7, 3.72);
      outpostGroup.add(floodHead);
    }

    const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 6.4, 12), titaniumMat);
    towerBase.position.set(-4.2, 3.4, -3.6);
    outpostGroup.add(towerBase);

    for (let st = 0; st < 3; st++) {
      const sa = (st / 3) * Math.PI * 2;
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.4, 8), darkAlloyMat);
      strut.position.set(-4.2 + Math.cos(sa) * 0.55, 2.9, -3.6 + Math.sin(sa) * 0.55);
      strut.rotation.z = Math.cos(sa) * 0.14;
      strut.rotation.x = -Math.sin(sa) * 0.14;
      outpostGroup.add(strut);
    }

    this.radarDishGroup = new THREE.Group();
    this.radarDishGroup.position.set(-4.2, 6.9, -3.6);
    const dishBowl = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42),
      titaniumMat
    );
    dishBowl.rotation.x = Math.PI * 0.62;
    dishBowl.scale.set(1, 0.55, 1);
    this.radarDishGroup.add(dishBowl);

    const dishFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.45, 8), darkAlloyMat);
    dishFeed.position.set(0, 0.48, -0.82);
    dishFeed.rotation.x = -Math.PI * 0.38;
    this.radarDishGroup.add(dishFeed);

    const beaconTip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), this.beaconLightMat);
    beaconTip.position.set(0, 0.98, -1.30);
    this.radarDishGroup.add(beaconTip);
    outpostGroup.add(this.radarDishGroup);

    const outpostLight = new THREE.PointLight('#ffd27d', 2.4, 26, 1.4);
    outpostLight.position.set(0, 2.4, 2.2);
    outpostGroup.add(outpostLight);

    // Pressurized corridor tube + Secondary Hydroponic Bio-Dome expanding the Moon Base silhouette
    const corridorTube = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 5.2, 12), titaniumMat);
    corridorTube.rotation.z = Math.PI / 2;
    corridorTube.position.set(-5.6, 1.45, 1.8);
    corridorTube.castShadow = true;
    outpostGroup.add(corridorTube);

    const bioDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.6, 2.0, 18), darkAlloyMat);
    bioDeck.position.set(-8.6, -0.52, 1.8);
    bioDeck.receiveShadow = true;
    outpostGroup.add(bioDeck);

    const bioDomeGlass = new THREE.Mesh(
      new THREE.SphereGeometry(2.85, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({
        color: 0xa7f3d0,
        emissive: new THREE.Color('#10b981'),
        emissiveIntensity: 0.42,
        roughness: 0.20,
        metalness: 0.18,
        transparent: true,
        opacity: 0.58
      })
    );
    bioDomeGlass.position.set(-8.6, 0.48, 1.8);
    outpostGroup.add(bioDomeGlass);

    const bioPlanterGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(1.65, 1.85, 0.95, 12),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: new THREE.Color('#10b981'),
        emissiveIntensity: 1.25,
        roughness: 0.35
      })
    );
    bioPlanterGlow.position.set(-8.6, 0.95, 1.8);
    outpostGroup.add(bioPlanterGlow);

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

    const padGuideRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.09, 8, 32), warmHabitatGlowMat);
    padGuideRing.rotation.x = Math.PI / 2;
    padGuideRing.position.set(0, 0.48, 0);
    padGroup.add(padGuideRing);

    this.landingPadStrobeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 2.1,
      roughness: 0.15
    });
    const strobeGeo = new THREE.SphereGeometry(0.18, 10, 8);
    const padStrobes = new THREE.InstancedMesh(strobeGeo, this.landingPadStrobeMat, 8);
    padStrobes.name = 'LandingPadPerimeterStrobes';
    for (let si = 0; si < 8; si++) {
      const sa = (si / 8) * Math.PI * 2 + Math.PI * 0.125;
      this.scratchPos.set(Math.cos(sa) * 5.25, 0.56, Math.sin(sa) * 5.25);
      this.scratchQuat.identity();
      this.scratchScale.set(1, 0.65, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      padStrobes.setMatrixAt(si, this.scratchMat4);
    }
    padStrobes.instanceMatrix.needsUpdate = true;
    padGroup.add(padStrobes);

    const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 3.2), cyanGlowMat);
    hLeft.position.set(-1.35, 0.47, 0);
    const hRight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 3.2), cyanGlowMat);
    hRight.position.set(1.35, 0.47, 0);
    const hCross = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.04, 0.32), cyanGlowMat);
    hCross.position.set(0, 0.47, 0);
    padGroup.add(hLeft, hRight, hCross);

    const padFloodLight = new THREE.PointLight('#ffd27d', 2.6, 22, 1.45);
    padFloodLight.position.set(-2.5, 4.2, 2.5);
    padGroup.add(padFloodLight);

    for (let bi = 0; bi < 4; bi++) {
      const ba = (bi / 4) * Math.PI * 2 + Math.PI * 0.25;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.9, 8), titaniumMat);
      post.position.set(Math.cos(ba) * 5.0, 0.65, Math.sin(ba) * 5.0);
      padGroup.add(post);

      const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), this.beaconLightMat);
      strobe.position.set(Math.cos(ba) * 5.0, 1.16, Math.sin(ba) * 5.0);
      padGroup.add(strobe);
    }

    const landerGroup = new THREE.Group();
    landerGroup.name = 'LunarDescentLander';
    landerGroup.position.set(0, 0.46, 0);
    landerGroup.rotation.y = -0.65;

    const descentStage = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 1.25, 8), goldFoilMat);
    descentStage.position.set(0, 1.45, 0);
    descentStage.castShadow = true;
    landerGroup.add(descentStage);

    const ascentCabin = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.38, 1.55, 8), titaniumMat);
    ascentCabin.position.set(0, 2.75, 0);
    ascentCabin.castShadow = true;
    landerGroup.add(ascentCabin);

    const cockpitWindow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.14), warmHabitatGlowMat);
    cockpitWindow.position.set(0, 2.95, 1.22);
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

      const footPad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.10, 10), goldFoilMat);
      footPad.position.set(Math.cos(la) * 2.85, 0.05, Math.sin(la) * 2.85);
      landerGroup.add(footPad);
    }

    padGroup.add(landerGroup);
    this.scene.add(padGroup);

    // Rising Moon Base Holographic Comms Beacon above Outpost + Illuminated Base Conduit Walkway
    this.moonBaseHoloBeaconMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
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
        uniform float uBassEnergy;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float h = vUv.y;
          float baseFade = smoothstep(0.0, 0.14, h);
          float topFade = pow(max(1.0 - smoothstep(0.18, 1.0, h), 0.0001), 1.6);
          float fresnel = pow(max(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 1.4);
          float dPulse = fract(h * 3.0 - uTime * 0.42) - 0.5;
          float pulse = exp(-(dPulse * dPulse) * 34.0);
          float scanlines = 0.72 + 0.28 * sin(h * 72.0 - uTime * 3.2);
          vec3 cyanCol = vec3(0.24, 0.86, 1.15);
          vec3 goldCol = vec3(1.15, 0.88, 0.42);
          vec3 col = mix(cyanCol, goldCol, clamp(pulse * 0.72, 0.0, 1.0));
          float alpha = baseFade * topFade * (0.14 + 0.36 * fresnel + 0.48 * pulse) * scanlines * (0.82 + uBassEnergy * 0.24);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col * (1.1 + uBassEnergy * 0.22), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    const holoConeGeo = new THREE.CylinderGeometry(3.8, 0.65, 20.0, 24, 1, true);
    holoConeGeo.translate(0, 10.0, 0);
    const holoBeaconMesh = new THREE.Mesh(holoConeGeo, this.moonBaseHoloBeaconMaterial);
    holoBeaconMesh.name = 'MoonBaseHolographicBeacon';
    holoBeaconMesh.position.set(outX, outY + 4.4, outZ);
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
    // 2E. CRATER-RIM SCIENTIFIC SURVEY MARKERS (18 markers, 2 InstancedMesh draw calls)
    // ------------------------------------------------------------------
    this.surveyMarkerLightMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 1.9,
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
    const markerCount = Math.min(18, surveyCoords.length);
    const markerMastGeo = new THREE.CylinderGeometry(0.06, 0.28, 2.6, 6);
    const markerTopGeo = new THREE.OctahedronGeometry(0.24, 0);
    const markerMasts = new THREE.InstancedMesh(markerMastGeo, titaniumMat, markerCount);
    markerMasts.name = 'CraterRimSurveyMarkers';
    markerMasts.castShadow = true;
    const markerTops = new THREE.InstancedMesh(markerTopGeo, this.surveyMarkerLightMat, markerCount);
    markerTops.name = 'CraterRimSurveyBeacons';

    for (let i = 0; i < markerCount; i++) {
      const [mx, mz] = surveyCoords[i];
      const my = getCosmicBlackHoleHeight(mx, mz);
      this.scratchPos.set(mx, my + 1.25, mz);
      this.scratchQuat.identity();
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      markerMasts.setMatrixAt(i, this.scratchMat4);

      this.scratchPos.set(mx, my + 2.75, mz);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      markerTops.setMatrixAt(i, this.scratchMat4);
    }
    markerMasts.instanceMatrix.needsUpdate = true;
    markerTops.instanceMatrix.needsUpdate = true;
    this.scene.add(markerMasts);
    this.scene.add(markerTops);

    // ------------------------------------------------------------------
    // 2C. ILLUMINATED APPROACH RUNWAY BEACONS (Spawn -> Stargate & Outpost)
    // ------------------------------------------------------------------
    this.runwayLightMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 1.85,
      roughness: 0.2
    });

    const beaconCoords: Array<[number, number]> = [];
    for (let s = 0; s < 6; s++) {
      const t = s / 5;
      const cx = -4.0 * t;
      const cz = 18.0 - 25.5 * t;
      beaconCoords.push([cx - 3.2, cz], [cx + 3.2, cz]);
    }
    for (let s = 1; s <= 4; s++) {
      const t = s / 4;
      const cx = 3.2 + 13.5 * t;
      const cz = 13.2 + 0.8 * t;
      beaconCoords.push([cx, cz - 1.9], [cx, cz + 1.9]);
    }

    const pylonBodyGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.95, 8);
    const pylonCapGeo = new THREE.SphereGeometry(0.13, 10, 8);
    const pylonBodies = new THREE.InstancedMesh(pylonBodyGeo, darkAlloyMat, beaconCoords.length);
    pylonBodies.name = 'LunarApproachBeacons';
    const pylonCaps = new THREE.InstancedMesh(pylonCapGeo, this.runwayLightMat, beaconCoords.length);
    pylonCaps.name = 'LunarApproachBeaconLights';

    beaconCoords.forEach(([bx, bz], idx) => {
      const by = getCosmicBlackHoleHeight(bx, bz);
      this.scratchPos.set(bx, by + 0.42, bz);
      this.scratchQuat.identity();
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      pylonBodies.setMatrixAt(idx, this.scratchMat4);

      this.scratchPos.set(bx, by + 0.95, bz);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      pylonCaps.setMatrixAt(idx, this.scratchMat4);
    });
    pylonBodies.instanceMatrix.needsUpdate = true;
    pylonCaps.instanceMatrix.needsUpdate = true;
    this.scene.add(pylonBodies);
    this.scene.add(pylonCaps);

    // ------------------------------------------------------------------
    // 2D. ASTRONOMICAL RING OBSERVATORY GLOWING ORRERY CORE (-46, -24)
    // ------------------------------------------------------------------
    const obsX = -46;
    const obsZ = -24;
    const obsY = getCosmicBlackHoleHeight(obsX, obsZ);
    this.orreryCoreGroup = new THREE.Group();
    this.orreryCoreGroup.name = 'AstronomicalOrreryCore';
    this.orreryCoreGroup.position.set(obsX, obsY + 7.2, obsZ);

    const orreryStar = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 2), warmHabitatGlowMat);
    this.orreryCoreGroup.add(orreryStar);

    const orreryRingA = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.06, 8, 40), cyanGlowMat);
    orreryRingA.rotation.x = Math.PI * 0.35;
    this.orreryCoreGroup.add(orreryRingA);

    const orreryRingB = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.05, 8, 44), goldFoilMat);
    orreryRingB.rotation.set(-Math.PI * 0.28, 0.4, 0.3);
    this.orreryCoreGroup.add(orreryRingB);

    const orreryMoonA = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), cyanGlowMat);
    orreryMoonA.position.set(2.35, 0, 0);
    orreryRingA.add(orreryMoonA);

    const orreryMoonB = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), warmHabitatGlowMat);
    orreryMoonB.position.set(-3.25, 0, 0);
    orreryRingB.add(orreryMoonB);

    const orreryBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.72, 26.0, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      })
    );
    orreryBeam.position.set(0, 13.0, 0);
    this.orreryCoreGroup.add(orreryBeam);

    const orreryLight = new THREE.PointLight('#a78bfa', 3.0, 34, 1.4);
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
    const wheelZOffsets = [-1.05, 0.0, 1.05];
    for (const side of [-1, 1]) {
      for (const wz of wheelZOffsets) {
        const wheel = new THREE.Mesh(wheelGeo, darkAlloyMat);
        wheel.position.set(side * 1.04, 0.42, wz);
        wheel.castShadow = true;
        roverGroup.add(wheel);

        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.1), titaniumMat);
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

    const roverDish = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.4),
      titaniumMat
    );
    roverDish.position.set(-0.45, 1.65, -0.78);
    roverDish.rotation.x = Math.PI * 0.7;
    roverGroup.add(roverDish);

    const rtgCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.92, 10), darkAlloyMat);
    rtgCore.position.set(0, 1.15, -1.55);
    rtgCore.rotation.x = -0.55;
    roverGroup.add(rtgCore);

    const sampleArm1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.05), titaniumMat);
    sampleArm1.position.set(-0.35, 0.95, 1.65);
    sampleArm1.rotation.x = 0.35;
    roverGroup.add(sampleArm1);

    this.roverHeadlampMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 }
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
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float along = vUv.y;
          float axialFade = smoothstep(0.0, 0.85, along) * (1.0 - smoothstep(0.92, 1.0, along));
          float edgeSoft = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 1.45);
          float shimmer = 0.92 + 0.08 * sin(uTime * 3.1 + along * 8.0);
          vec3 col = mix(vec3(0.95, 0.82, 0.56), vec3(1.18, 1.08, 0.88), along);
          float alpha = axialFade * edgeSoft * shimmer * 0.28;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    const beamGeo = new THREE.ConeGeometry(1.45, 7.6, 16, 1, true);
    beamGeo.translate(0, -3.8, 0);
    beamGeo.rotateX(-Math.PI * 0.5);

    for (const side of [-0.52, 0.52]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), warmHabitatGlowMat);
      lamp.position.set(side, 0.92, 1.4);
      roverGroup.add(lamp);

      const beam = new THREE.Mesh(beamGeo, this.roverHeadlampMaterial);
      beam.name = side < 0 ? 'RoverHeadlampConeL' : 'RoverHeadlampConeR';
      beam.position.set(side, 0.90, 1.44);
      beam.rotation.x = 0.14;
      beam.renderOrder = 3;
      roverGroup.add(beam);
    }

    const roverHeadlight = new THREE.PointLight('#ffe4a8', 2.4, 16, 1.5);
    roverHeadlight.position.set(0, 1.15, 3.6);
    roverGroup.add(roverHeadlight);

    const dustPlumeMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    });
    const dustPlumeGroup = new THREE.Group();
    dustPlumeGroup.name = 'RoverDustPlume';
    for (let di = 0; di < 4; di++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + di * 0.18, 1), dustPlumeMat);
      puff.position.set((di % 2 === 0 ? -0.78 : 0.78) * (1.0 + di * 0.12), 0.34 + di * 0.14, -1.65 - di * 0.85);
      puff.scale.set(1.2, 0.65, 1.4);
      dustPlumeGroup.add(puff);
    }
    roverGroup.add(dustPlumeGroup);

    this.scene.add(roverGroup);

    // Explorer Flag near spawn (-10, 11) with authentic Apollo horizontal support rod
    const flagGroup = new THREE.Group();
    flagGroup.name = 'LunarExplorerFlag';
    const fx = -10.0;
    const fz = 11.0;
    const fy = getCosmicBlackHoleHeight(fx, fz);
    flagGroup.position.set(fx, fy, fz);
    flagGroup.rotation.y = 0.45;

    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.4, 8), titaniumMat);
    flagPole.position.set(0, 1.6, 0);
    flagGroup.add(flagPole);

    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.75, 8), titaniumMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0.88, 3.22, 0);
    flagGroup.add(crossBar);

    const flagCloth = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.05, 8, 4),
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: new THREE.Color('#1e3a8a'),
        emissiveIntensity: 0.45,
        roughness: 0.55,
        side: THREE.DoubleSide
      })
    );
    // Gentle permanent lunar wave crinkle
    const fcPos = flagCloth.geometry.attributes.position;
    for (let i = 0; i < fcPos.count; i++) {
      const x = fcPos.getX(i);
      const y = fcPos.getY(i);
      fcPos.setZ(i, Math.sin(x * 3.8 + y * 1.5) * 0.06);
    }
    flagCloth.geometry.computeVertexNormals();
    flagCloth.position.set(0.88, 2.66, 0);
    flagGroup.add(flagCloth);

    const flagStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldFoilMat);
    flagStar.scale.set(1, 1, 0.25);
    flagStar.position.set(0.75, 2.72, 0.08);
    flagGroup.add(flagStar);

    this.scene.add(flagGroup);

    // ------------------------------------------------------------------
    // 4. 24 IRIDESCENT GLOWING LUNAR AETHER CRYSTAL CLUSTERS
    // ------------------------------------------------------------------
    const aetherCrystalGeo = createShatteredObsidianCrystalClusterGeometry(7.3);
    this.crystalClusterMaterial = createCrystalMonolithMaterial();
    const crystalCount = 24;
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
      const cx = crater.x + Math.cos(angle) * dist;
      const cz = crater.z + Math.sin(angle) * dist;
      const cy = getCosmicBlackHoleHeight(cx, cz);
      const s = 0.65 + (i % 4) * 0.24;

      this.scratchPos.set(cx, cy - 0.12, cz);
      this.scratchEuler.set(((i % 5) - 2) * 0.07, angle, (((i * 3) % 5) - 2) * 0.07);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(s * 0.82, s * 1.15, s * 0.82);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      aetherCrystals.setMatrixAt(i, this.scratchMat4);
      aetherCrystals.setColorAt(i, crystalPalette[i % crystalPalette.length]);
    }
    aetherCrystals.instanceMatrix.needsUpdate = true;
    if (aetherCrystals.instanceColor) aetherCrystals.instanceColor.needsUpdate = true;
    this.scene.add(aetherCrystals);

    // ------------------------------------------------------------------
    // 5. FLOATING SPACE ASTEROID BELT OVERHEAD (4 geometry variants, power-law sizes)
    // ------------------------------------------------------------------
    this.asteroidBeltGroup = new THREE.Group();
    this.asteroidBeltGroup.name = 'FloatingAsteroidBelt';
    this.asteroidBeltGroup.rotation.z = 0.16;
    this.asteroidBeltGroup.rotation.x = -0.09;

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
      color: 0x6f788c,
      roughness: 0.88,
      metalness: 0.12
    });
    const asteroidCount = 80;
    const asteroidSpecs: InstanceTransformSpec[] = [];
    for (let i = 0; i < asteroidCount; i++) {
      const h1 = Math.abs(Math.sin(i * 17.31 + 1.4) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 53.17 + 2.9) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 89.43 + 0.7) * 28471.63) % 1.0;
      const ang = (i / asteroidCount) * Math.PI * 2 + h1 * 0.25;
      const rad = 76 + h2 * 112;
      const ay = 34 + h3 * 62;
      const baseScale = 0.8 + Math.pow(h1, 2.4) * 4.8;
      asteroidSpecs.push({
        x: Math.cos(ang) * rad,
        y: ay,
        z: Math.sin(ang) * rad,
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

    // Accretion-lit orbital micro-meteor & ice-debris shimmer streaks (140 streaks, 1 InstancedMesh draw call)
    const streakGeo = new THREE.OctahedronGeometry(1.0, 0);
    streakGeo.scale(0.14, 0.14, 2.4);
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
          float glint = pow(max(0.5 + 0.5 * sin(phase), 0.0001), 3.2);
          float core = smoothstep(2.4, 0.0, abs(vLocalZ));
          float sunSide = smoothstep(-60.0, 60.0, vWorldPos.x);
          vec3 bhCol = vec3(0.45, 0.85, 1.35);
          vec3 sunCol = vec3(1.30, 0.92, 0.48);
          vec3 col = mix(bhCol, sunCol, sunSide);
          float alpha = core * (0.24 + 0.72 * glint) * (0.72 + uBassEnergy * 0.28);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col * (1.1 + glint * 0.65 + uBassEnergy * 0.2), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const streakCount = 140;
    const streaksMesh = new THREE.InstancedMesh(streakGeo, this.orbitalDebrisShimmerMaterial, streakCount);
    streaksMesh.name = 'OrbitalDebrisShimmerStreaks';
    for (let i = 0; i < streakCount; i++) {
      const h1 = Math.abs(Math.sin(i * 29.73 + 0.9) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 61.19 + 2.3) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 97.41 + 1.5) * 28471.63) % 1.0;
      const ang = (i / streakCount) * Math.PI * 2.0 + h1 * 0.18;
      const rad = 64 + h2 * 126;
      const sy = 28 + h3 * 68;
      const lenScale = 0.75 + h1 * 1.95;

      this.scratchPos.set(Math.cos(ang) * rad, sy, Math.sin(ang) * rad);
      this.scratchEuler.set((h3 - 0.5) * 0.18, -ang, (h2 - 0.5) * 0.15);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1.0 + h2 * 0.6, 1.0 + h2 * 0.6, lenScale);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      streaksMesh.setMatrixAt(i, this.scratchMat4);
    }
    streaksMesh.instanceMatrix.needsUpdate = true;
    this.asteroidBeltGroup.add(streaksMesh);

    this.scene.add(this.asteroidBeltGroup);

    // ------------------------------------------------------------------
    // 6. ORBITING SPACE STATION & HOVERING LUNAR SURVEY PROBE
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

    // Hovering Research Probe near the Outpost & Rover
    this.hoverProbeGroup = new THREE.Group();
    this.hoverProbeGroup.name = 'LunarSurveyProbe';
    const px = 17.5;
    const pz = 6.2;
    this.hoverProbeBaseY = getCosmicBlackHoleHeight(px, pz) + 3.8;
    this.hoverProbeGroup.position.set(px, this.hoverProbeBaseY, pz);

    const probeBody = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), titaniumMat);
    this.hoverProbeGroup.add(probeBody);

    const probeRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 24), cyanGlowMat);
    probeRing.rotation.x = Math.PI / 2;
    this.hoverProbeGroup.add(probeRing);

    const probeEye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), warmHabitatGlowMat);
    probeEye.position.set(0, 0, 0.54);
    this.hoverProbeGroup.add(probeEye);

    const scanBeamGeo = new THREE.ConeGeometry(1.65, 3.8, 16, 1, true);
    scanBeamGeo.translate(0, -2.0, 0);
    const scanBeamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
    const scanBeam = new THREE.Mesh(scanBeamGeo, scanBeamMat);
    scanBeam.name = 'ProbeScanBeam';
    this.hoverProbeGroup.add(scanBeam);

    this.scene.add(this.hoverProbeGroup);

    // ------------------------------------------------------------------
    // 7. LUMINOUS ICE COMET STREAKING ACROSS THE COSMIC SKY
    // ------------------------------------------------------------------
    const cometGroup = new THREE.Group();
    cometGroup.name = 'LuminousIceComet';
    cometGroup.position.set(126, 94, -124);
    cometGroup.rotation.set(0.18, -0.52, -0.58);

    const cometCore = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xe0f7ff })
    );
    cometGroup.add(cometCore);

    const cometComa = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    cometGroup.add(cometComa);

    const cometTailGeo = new THREE.ConeGeometry(5.8, 52.0, 20, 1, true);
    cometTailGeo.translate(0, 26.0, 0);
    const cometTailMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          float along = vUv.y;
          float fade = pow(clamp(along, 0.0, 1.0), 1.6) * (1.0 - smoothstep(0.88, 1.0, along));
          vec3 col = mix(vec3(0.18, 0.52, 0.98), vec3(0.75, 0.96, 1.0), along);
          gl_FragColor = vec4(col, fade * 0.42);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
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
    if (this.portalVortexMaterial) this.portalVortexMaterial.uniforms.uTime.value = elapsedTime;
    if (this.crystalClusterMaterial) this.crystalClusterMaterial.uniforms.uTime.value = elapsedTime;
    if (this.bhJetMaterial) this.bhJetMaterial.uniforms.uTime.value = elapsedTime;
    if (this.tidalStreamMaterial) this.tidalStreamMaterial.uniforms.uTime.value = elapsedTime;
    if (this.craterIceMaterial) this.craterIceMaterial.uniforms.uTime.value = elapsedTime;
    if (this.orbitalDebrisShimmerMaterial) this.orbitalDebrisShimmerMaterial.uniforms.uTime.value = elapsedTime;
    if (this.moonBaseHoloBeaconMaterial) this.moonBaseHoloBeaconMaterial.uniforms.uTime.value = elapsedTime;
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
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? 0;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 22;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 1.7;
    const lookAt = this.currentConfig?.camera?.lookAt ?? [-14, 24, -120];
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
    return [
      {
        name: 'Quantum Stargate Portal',
        position: new THREE.Vector3(-2, this.getGroundHeight(-2, -6) + 2.4, -6),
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

    if (this.basaltPbrSet) {
      disposeBasaltPbrTextures(this.basaltPbrSet);
      this.basaltPbrSet = null;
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
