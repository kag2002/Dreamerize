import * as THREE from 'three';
import {
  getWindChimeCanalInfo,
  getWindChimeDiagonalStreamOffset,
  getWindChimeInnerRingRadius,
  getWindChimeOuterRingRadius,
  WIND_CHIME_WATER_LEVEL,
} from '../shaders/windChimeSanctuaryShader';
import { createNotchedLotusPadGeometry } from './vietnamGeometryHelpers';
import type { WindChimeBuilderContext } from './windChimeBuilderTypes';

export type BridgeStyle = 'vermilion' | 'granite';

export interface WindChimeBridgeSpec {
  x: number;
  z: number;
  yaw: number;
  span: number;
  width: number;
  archRise: number;
  style: BridgeStyle;
  label: string;
}

interface KaresansuiGardenSpec {
  x: number;
  z: number;
  yaw: number;
  width: number;
  depth: number;
}

type QuadrantKey = 'NE' | 'NW' | 'SE' | 'SW';

const QUADRANT_KEYS: readonly QuadrantKey[] = ['NE', 'NW', 'SE', 'SW'];

function getQuadrantKey(x: number, z: number): QuadrantKey {
  if (x >= 0 && z < 0) return 'NE';
  if (x < 0 && z < 0) return 'NW';
  if (x >= 0 && z >= 0) return 'SE';
  return 'SW';
}

function finalizeStaticTransform(obj: THREE.Object3D): void {
  obj.updateMatrix();
  obj.matrixAutoUpdate = false;
}

function finalizeInstancedMesh(
  mesh: THREE.InstancedMesh,
  usedCount: number,
  hasColor = false,
): THREE.InstancedMesh {
  mesh.count = usedCount;
  mesh.instanceMatrix.needsUpdate = true;
  if (hasColor && mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) {
    mesh.boundingSphere.radius += 8.0;
  }
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * Solves exact ring-canal intersection along z = -40 (East/West cardinal avenue).
 */
function solveEastWestCanalX(
  centerZ: number,
  signX: 1 | -1,
  initialX: number,
  radiusFn: (theta: number) => number,
): number {
  let x = signX * Math.abs(initialX);
  const dz = -40 - centerZ;
  for (let i = 0; i < 6; i++) {
    const theta = Math.atan2(dz, x);
    const r = radiusFn(theta);
    const dx = Math.sqrt(Math.max(100, r * r - dz * dz));
    x = signX * dx;
  }
  return x;
}

/**
 * Solves exact intersection of a meandering diagonal koi stream (k = 0..3)
 * with a circular ring promenade of radius `targetR` around (0, 0).
 */
function solveDiagonalStreamCircleCrossing(
  k: number,
  targetR: number,
): { x: number; z: number; yaw: number } {
  const phi = Math.PI * 0.25 + k * Math.PI * 0.5;
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  let along = targetR;
  for (let i = 0; i < 6; i++) {
    const perp = getWindChimeDiagonalStreamOffset(along, k);
    along = Math.sqrt(Math.max(100, targetR * targetR - perp * perp));
  }
  const perp = getWindChimeDiagonalStreamOffset(along, k);
  const x = along * cosP - perp * sinP;
  const z = along * sinP + perp * cosP;

  // Perpendicular to the local stream tangent so the bridge crosses cleanly square to the banks
  const dPerp = 28 * 0.014 * Math.cos(along * 0.014 + k * 1.57);
  const tx = cosP - dPerp * sinP;
  const tz = sinP + dPerp * cosP;
  const crossX = -tz;
  const crossZ = tx;
  const yaw = Math.atan2(crossX, crossZ);
  return { x, z, yaw };
}

/**
 * Returns the exact 18 arched Vermilion & Weathered Granite Taiko-bashi bridge coordinates
 * spanning the Inner Ring Canal, Outer Ring Canal, Diagonal Koi Streams, Bamboo Stream,
 * and Grand Park South Reflection Pond.
 */
export function getWindChimeBridgeSpecs(): WindChimeBridgeSpec[] {
  const bridges: WindChimeBridgeSpec[] = [];

  // 1-4. Inner Ring Canal × 4 Cardinal Furin Avenues (Vermilion Sumiyoshi-style Taiko-bashi)
  const rInnerN = getWindChimeInnerRingRadius(-Math.PI * 0.5);
  const rInnerS = getWindChimeInnerRingRadius(Math.PI * 0.5);
  bridges.push({
    x: 0,
    z: -20 - rInnerN,
    yaw: 0,
    span: 36,
    width: 6.6,
    archRise: 2.55,
    style: 'vermilion',
    label: 'InnerNorthTaikoBashi',
  });
  bridges.push({
    x: 0,
    z: -20 + rInnerS,
    yaw: 0,
    span: 36,
    width: 6.6,
    archRise: 2.55,
    style: 'vermilion',
    label: 'InnerSouthTaikoBashi',
  });
  bridges.push({
    x: solveEastWestCanalX(-20, 1, 225, getWindChimeInnerRingRadius),
    z: -40,
    yaw: Math.PI * 0.5,
    span: 36,
    width: 6.6,
    archRise: 2.55,
    style: 'vermilion',
    label: 'InnerEastTaikoBashi',
  });
  bridges.push({
    x: solveEastWestCanalX(-20, -1, 225, getWindChimeInnerRingRadius),
    z: -40,
    yaw: -Math.PI * 0.5,
    span: 36,
    width: 6.6,
    archRise: 2.55,
    style: 'vermilion',
    label: 'InnerWestTaikoBashi',
  });

  // 5-8. Outer Ring Canal × 4 Cardinal Furin Avenues (Weathered Mikage-ishi Granite Taiko-bashi)
  bridges.push({
    x: 0,
    z: -getWindChimeOuterRingRadius(-Math.PI * 0.5),
    yaw: 0,
    span: 44,
    width: 7.2,
    archRise: 2.75,
    style: 'granite',
    label: 'OuterNorthGraniteBridge',
  });
  bridges.push({
    x: 0,
    z: getWindChimeOuterRingRadius(Math.PI * 0.5),
    yaw: 0,
    span: 44,
    width: 7.2,
    archRise: 2.75,
    style: 'granite',
    label: 'OuterSouthGraniteBridge',
  });
  bridges.push({
    x: solveEastWestCanalX(0, 1, 745, getWindChimeOuterRingRadius),
    z: -40,
    yaw: Math.PI * 0.5,
    span: 44,
    width: 7.2,
    archRise: 2.75,
    style: 'granite',
    label: 'OuterEastGraniteBridge',
  });
  bridges.push({
    x: solveEastWestCanalX(0, -1, 745, getWindChimeOuterRingRadius),
    z: -40,
    yaw: -Math.PI * 0.5,
    span: 44,
    width: 7.2,
    archRise: 2.75,
    style: 'granite',
    label: 'OuterWestGraniteBridge',
  });

  // 9-12. Mid-Outer Ring Promenade (r = 635m) × 4 Diagonal Koi Streams (alternating styles)
  const diagNames = ['SE', 'SW', 'NW', 'NE'];
  for (let k = 0; k < 4; k++) {
    const cross = solveDiagonalStreamCircleCrossing(k, 635);
    bridges.push({
      x: cross.x,
      z: cross.z,
      yaw: cross.yaw,
      span: 34,
      width: 6.4,
      archRise: 2.35,
      style: k % 2 === 0 ? 'vermilion' : 'granite',
      label: `MidRing${diagNames[k]}Bridge`,
    });
  }

  // 13-16. Outer Grand Ring Promenade (r = 855m) × 4 Diagonal Koi Streams (alternating styles)
  for (let k = 0; k < 4; k++) {
    const cross = solveDiagonalStreamCircleCrossing(k, 855);
    bridges.push({
      x: cross.x,
      z: cross.z,
      yaw: cross.yaw,
      span: 36,
      width: 6.8,
      archRise: 2.45,
      style: k % 2 === 0 ? 'granite' : 'vermilion',
      label: `OuterRing${diagNames[k]}Bridge`,
    });
  }

  // 17. Bamboo Forest South Stream Taiko-bashi (south of boardwalk & terraced waterfalls)
  const bambooBridgeZ = 115;
  const bambooStreamX = -460 + Math.sin(bambooBridgeZ * 0.015) * 28;
  const bambooSlope = 28 * 0.015 * Math.cos(bambooBridgeZ * 0.015);
  bridges.push({
    x: bambooStreamX,
    z: bambooBridgeZ,
    yaw: Math.atan2(1, -bambooSlope),
    span: 36,
    width: 5.8,
    archRise: 2.2,
    style: 'vermilion',
    label: 'BambooSouthTaikoBashi',
  });

  // 18. Grand Park South Reflection Pond Bridge (0, +535)
  bridges.push({
    x: 0,
    z: 535,
    yaw: 0,
    span: 48,
    width: 6.8,
    archRise: 2.65,
    style: 'granite',
    label: 'GrandParkSouthPondBridge',
  });

  return bridges;
}

function isInsideExistingDistrictCore(x: number, z: number): boolean {
  if (Math.hypot(x, z) < 76) return true; // Central Plaza flagstones & Octagonal Pavilion
  if (Math.abs(x) < 16 && z > 20 && z < 78) return true; // Hero Sakura approach & spawn vista
  if (Math.hypot(x, z + 420) < 112) return true; // Zen Temple Pagoda & Shoro Bell Tower
  if (Math.hypot(x - 460, z + 40) < 138) return true; // Cherry Blossom Garden core
  if (Math.hypot(x + 460, z + 40) < 148) return true; // Bamboo Forest & Terraced Stream core
  if (Math.hypot(x, z - 460) < 152) return true; // Grand Serenity Park amphitheater
  // Hero Ukimido floating tea pavilions + radial piers out to outer bank (>=38m clearance)
  if (Math.hypot(x - 84, z - 166) < 38) return true;
  if (Math.hypot(x + 97, z - 191) < 38) return true;
  // Hero Ema Wish Arbors & Bamboo Tea House clearance
  if (Math.hypot(x - 21.5, z - 27.5) < 12) return true;
  if (Math.hypot(x - 24.5, z + 402) < 12) return true;
  if (Math.hypot(x - 437.5, z + 16.5) < 12) return true;
  if (Math.hypot(x + 32, z - 434) < 12) return true;
  if (Math.hypot(x + 446, z + 50) < 16) return true;
  return false;
}

function isOnRoadOrPromenade(x: number, z: number, margin: number): boolean {
  if (Math.abs(x) < 9.5 + margin && Math.abs(z) < 975) return true;
  if (Math.abs(z + 40) < 9.5 + margin && Math.abs(x) < 975) return true;
  const rInner = Math.hypot(x, z + 20);
  if (Math.abs(rInner - 280) < 6.8 + margin) return true;
  const rMid = Math.hypot(x, z);
  if (Math.abs(rMid - 635) < 7.4 + margin) return true;
  if (Math.abs(rMid - 855) < 7.8 + margin) return true;
  return false;
}

function isInBambooStreamOrSouthPond(x: number, z: number): boolean {
  if (Math.hypot(x, z - 535) < 38) return true;
  if (Math.abs(z + 40) < 265) {
    const streamX = -460 + Math.sin(z * 0.015) * 28;
    if (Math.abs(x - streamX) < 28) return true;
  }
  return false;
}

/**
 * Builds a single arched Taiko-bashi bridge prototype (span = 36m along Z, width = 6.6m along X)
 * split into structural beams/railings, plank/stone deck, and brass giboshi finials.
 */
function buildTaikoBashiBridgeParts(
  ctx: WindChimeBuilderContext,
  style: BridgeStyle,
): {
  structureGeo: THREE.BufferGeometry;
  deckGeo: THREE.BufferGeometry;
  finialGeo: THREE.BufferGeometry;
} {
  const span = 36;
  const halfSpan = span * 0.5;
  const width = 6.6;
  const halfW = width * 0.5;
  const archRise = 2.55;
  const segs = 18;

  const structParts: THREE.BufferGeometry[] = [];
  const deckParts: THREE.BufferGeometry[] = [];
  const finialParts: THREE.BufferGeometry[] = [];

  const getArchY = (z: number): number => {
    const u = z / halfSpan;
    return archRise * (1 - u * u);
  };

  // Curved planked deck & twin main arch girders + stone abutment skirts
  const segLen = span / segs;
  for (let i = 0; i < segs; i++) {
    const z0 = -halfSpan + i * segLen;
    const z1 = z0 + segLen;
    const zMid = (z0 + z1) * 0.5;
    const y0 = getArchY(z0);
    const y1 = getArchY(z1);
    const yMid = (y0 + y1) * 0.5;
    const pitch = Math.atan2(y1 - y0, segLen);
    const chord = Math.hypot(segLen, y1 - y0) + 0.08;

    const deckSeg = new THREE.BoxGeometry(width - 0.35, 0.24, chord);
    deckSeg.rotateX(-pitch);
    deckSeg.translate(0, yMid, zMid);
    deckParts.push(deckSeg);

    // Anti-slip cross cleats on steep vermilion wood decks, or coping blocks on granite
    if (style === 'vermilion' && i % 1 === 0) {
      const cleat = new THREE.BoxGeometry(width - 0.8, 0.06, 0.14);
      cleat.rotateX(-pitch);
      cleat.translate(0, yMid + 0.13, zMid);
      deckParts.push(cleat);
    }

    // Twin side arch girders / stone parapet curbs
    for (const sx of [-1, 1]) {
      const girder = new THREE.BoxGeometry(0.42, style === 'granite' ? 0.85 : 0.62, chord + 0.04);
      girder.rotateX(-pitch);
      girder.translate(sx * (halfW - 0.22), yMid - 0.18, zMid);
      structParts.push(girder);

      // Curved top & mid railing bars
      const topRail = new THREE.BoxGeometry(0.22, 0.16, chord + 0.05);
      topRail.rotateX(-pitch);
      topRail.translate(sx * (halfW - 0.22), yMid + 1.08, zMid);
      structParts.push(topRail);

      const midRail = new THREE.BoxGeometry(0.14, 0.12, chord + 0.04);
      midRail.rotateX(-pitch);
      midRail.translate(sx * (halfW - 0.22), yMid + 0.56, zMid);
      structParts.push(midRail);
    }
  }

  // Deep underwater support pilings & vertical railing balusters
  for (let p = 0; p <= 8; p++) {
    const u = -1 + (p / 8) * 2;
    const pz = u * halfSpan;
    const py = getArchY(pz);
    const isEndPost = p === 0 || p === 8;

    for (const sx of [-1, 1]) {
      const postH = isEndPost ? 1.48 : 1.18;
      const postW = isEndPost ? 0.34 : 0.2;
      const post = new THREE.BoxGeometry(postW, postH, postW);
      post.translate(sx * (halfW - 0.22), py + postH * 0.5, pz);
      structParts.push(post);

      if (isEndPost || p === 4) {
        // Brass Giboshi onion finial atop main newel posts
        const collar = new THREE.CylinderGeometry(0.16, 0.18, 0.1, 8);
        collar.translate(sx * (halfW - 0.22), py + postH + 0.05, pz);
        const bulb = new THREE.SphereGeometry(0.15, 10, 8);
        bulb.translate(sx * (halfW - 0.22), py + postH + 0.18, pz);
        const tip = new THREE.ConeGeometry(0.11, 0.2, 8);
        tip.translate(sx * (halfW - 0.22), py + postH + 0.36, pz);
        finialParts.push(collar, bulb, tip);
      }
    }

    // Underwater stone/timber piers for interior spans
    if (p >= 2 && p <= 6 && p % 2 === 0) {
      const pierH = py + 3.4;
      for (const px of [-halfW * 0.65, 0, halfW * 0.65]) {
        const pier = new THREE.CylinderGeometry(0.28, 0.36, pierH, 8);
        pier.translate(px, py - pierH * 0.5 - 0.1, pz);
        structParts.push(pier);
      }
      const transom = new THREE.BoxGeometry(width - 0.4, 0.35, 0.38);
      transom.translate(0, py - 0.35, pz);
      structParts.push(transom);
    }
  }

  // Grounded stone approach ramps at both ends (-halfSpan & +halfSpan) embedded deep into terrain
  for (const sz of [-1, 1]) {
    const abutment = new THREE.BoxGeometry(width + 0.6, 3.6, 3.2);
    abutment.translate(0, -1.75, sz * (halfSpan + 0.9));
    structParts.push(abutment);

    const rampDeck = new THREE.BoxGeometry(width - 0.2, 0.26, 4.4);
    rampDeck.rotateX(sz * 0.22);
    rampDeck.translate(0, -0.42, sz * (halfSpan + 1.8));
    deckParts.push(rampDeck);
  }

  return {
    structureGeo: ctx.mergeNormalizedParts(structParts, true),
    deckGeo: ctx.mergeNormalizedParts(deckParts, true),
    finialGeo: ctx.mergeNormalizedParts(finialParts, true),
  };
}

/**
 * Builds a soaring traditional curved-Kasagi Japanese Torii Gate (~6.2m clear portal height,
 * 11.2m clear span) with heavy Mikage-ishi stone Kamebara plinths so Furin Komichi tunnels
 * (4.35m height, 7.4m width) pass cleanly underneath with zero beam or post collisions.
 */
function buildToriiGateParts(ctx: WindChimeBuilderContext): {
  frameGeo: THREE.BufferGeometry;
  plinthGeo: THREE.BufferGeometry;
} {
  const frameParts: THREE.BufferGeometry[] = [];
  const plinthParts: THREE.BufferGeometry[] = [];
  const halfSpan = 5.65;

  for (const sx of [-1, 1]) {
    // Stepped dark Mikage-ishi stone Kamebara column plinth grounded deep into flagstones
    const basePlinth = new THREE.CylinderGeometry(0.62, 0.76, 1.05, 10);
    basePlinth.translate(sx * halfSpan, 0.16, 0);
    const collarPlinth = new THREE.CylinderGeometry(0.46, 0.6, 0.36, 10);
    collarPlinth.translate(sx * halfSpan, 0.84, 0);
    plinthParts.push(basePlinth, collarPlinth);

    const pillar = new THREE.CylinderGeometry(0.3, 0.38, 6.75, 10);
    pillar.rotateZ(sx * 0.028);
    pillar.translate(sx * (halfSpan - 0.1), 3.72, 0);
    frameParts.push(pillar);

    // Kusabi wedge collars at elevated Nuki height
    const wedge = new THREE.BoxGeometry(1.05, 0.24, 0.4);
    wedge.translate(sx * (halfSpan - 0.16), 5.8, 0);
    frameParts.push(wedge);
  }

  // Nuki lower tie beam (y = 5.75m, clearing 4.35m Furin tunnels by +1.4m!)
  const nuki = new THREE.BoxGeometry(13.8, 0.32, 0.28);
  nuki.translate(0, 5.75, 0);
  frameParts.push(nuki);

  // Shimaki upper beam & curved upturned Kasagi lintel
  const shimaki = new THREE.BoxGeometry(14.4, 0.36, 0.36);
  shimaki.translate(0, 6.68, 0);
  frameParts.push(shimaki);

  const kasagi = ctx.createSolidPagodaRoofGeometry(15.8, 0.96, 14.8, 0.56, 0.4, 0.28, 0.22, 6, 2);
  kasagi.translate(0, 6.88, 0);
  plinthParts.push(kasagi);

  // Gakuzuka center plaque
  const strut = new THREE.BoxGeometry(0.62, 0.94, 0.32);
  strut.translate(0, 6.22, 0);
  frameParts.push(strut);

  return {
    frameGeo: ctx.mergeNormalizedParts(frameParts, true),
    plinthGeo: ctx.mergeNormalizedParts(plinthParts, true),
  };
}

/**
 * Builds a single Cedar Wind-Chime Pergola Tunnel Bay (width ~11.0m, depth ~4.8m, height ~4.3m)
 * with grounded Mikage-ishi stone column plinths under every post.
 */
function buildPergolaBayParts(ctx: WindChimeBuilderContext): {
  woodGeo: THREE.BufferGeometry;
  plinthGeo: THREE.BufferGeometry;
} {
  const parts: THREE.BufferGeometry[] = [];
  const plinthParts: THREE.BufferGeometry[] = [];
  const halfSpan = 5.4;
  const halfDepth = 2.2;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const plinth = new THREE.BoxGeometry(0.68, 0.68, 0.68);
      plinth.translate(sx * halfSpan, 0.08, sz * halfDepth);
      plinthParts.push(plinth);

      const post = new THREE.CylinderGeometry(0.18, 0.22, 4.15, 8);
      post.translate(sx * halfSpan, 2.32, sz * halfDepth);
      parts.push(post);

      const brace = new THREE.BoxGeometry(0.14, 1.25, 0.14);
      brace.rotateZ(sx * 0.72);
      brace.translate(sx * (halfSpan - 0.52), 3.72, sz * halfDepth);
      parts.push(brace);
    }

    // Longitudinal side plate
    const sidePlate = new THREE.BoxGeometry(0.28, 0.24, halfDepth * 2 + 0.9);
    sidePlate.translate(sx * halfSpan, 4.14, 0);
    parts.push(sidePlate);
  }

  // Twin main crossbeams + 5 overhead slatted Furin-hanging rafters at y ~ 4.25..4.42m
  for (const sz of [-halfDepth, halfDepth]) {
    const beam = new THREE.BoxGeometry(halfSpan * 2 + 1.8, 0.28, 0.26);
    beam.translate(0, 4.22, sz);
    parts.push(beam);
  }
  for (let r = -2; r <= 2; r++) {
    const rafter = new THREE.BoxGeometry(halfSpan * 2 + 1.4, 0.15, 0.15);
    rafter.translate(0, 4.44, r * 0.95);
    parts.push(rafter);
  }

  return {
    woodGeo: ctx.mergeNormalizedParts(parts, true),
    plinthGeo: ctx.mergeNormalizedParts(plinthParts, true),
  };
}

/**
 * Builds a traditional Mikage-ishi stone Tōrō lantern split into granite body and warm glowing core.
 */
function buildStoneToroLanternParts(ctx: WindChimeBuilderContext): {
  stoneGeo: THREE.BufferGeometry;
  glowGeo: THREE.BufferGeometry;
} {
  const stoneParts: THREE.BufferGeometry[] = [];

  const plinth = new THREE.CylinderGeometry(0.42, 0.52, 0.48, 6);
  plinth.translate(0, 0.04, 0);
  const shaft = new THREE.CylinderGeometry(0.17, 0.23, 1.25, 6);
  shaft.translate(0, 0.9, 0);
  const chudai = new THREE.CylinderGeometry(0.42, 0.28, 0.2, 6);
  chudai.translate(0, 1.58, 0);

  for (const mx of [-0.2, 0.2]) {
    for (const mz of [-0.2, 0.2]) {
      const mullion = new THREE.BoxGeometry(0.08, 0.48, 0.08);
      mullion.translate(mx, 1.9, mz);
      stoneParts.push(mullion);
    }
  }

  const kasa = ctx.createSolidPagodaRoofGeometry(1.18, 1.18, 0.22, 0.22, 0.48, 0.15, 0.11, 4, 4);
  kasa.translate(0, 2.15, 0);
  const hoju = new THREE.SphereGeometry(0.11, 8, 6);
  hoju.translate(0, 2.72, 0);
  stoneParts.push(plinth, shaft, chudai, kasa, hoju);

  const glowGeo = new THREE.BoxGeometry(0.32, 0.38, 0.32);
  glowGeo.translate(0, 1.9, 0);

  return {
    stoneGeo: ctx.mergeNormalizedParts(stoneParts, true),
    glowGeo,
  };
}

/**
 * Builds a multi-tiered Japanese Cedar (Sugi) geometry pair (fluted trunk + layered evergreen crown).
 */
function buildSugiCedarParts(ctx: WindChimeBuilderContext): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const rootFlare = new THREE.CylinderGeometry(0.42, 0.72, 1.4, 7);
  rootFlare.translate(0, 0.3, 0);
  const shaft = new THREE.CylinderGeometry(0.13, 0.44, 12.6, 7);
  shaft.translate(0, 6.4, 0);
  const trunkGeo = ctx.mergeNormalizedParts([rootFlare, shaft], true);

  const tiers: Array<[number, number, number]> = [
    [6.8, 3.8, 5.2],
    [6.0, 3.4, 7.6],
    [4.9, 3.0, 9.9],
    [3.7, 2.6, 11.9],
    [2.4, 2.2, 13.6],
  ];
  const crownParts = tiers.map(([w, h, cy]) =>
    ctx.createBotanicalCanopyCardClusterGeometry(w, h, cy),
  );
  return {
    trunkGeo,
    crownGeo: ctx.mergeNormalizedParts(crownParts, true),
  };
}

/**
 * Builds a spreading multi-limbed Japanese Maple (Momiji) geometry pair.
 */
function buildMomijiMapleParts(ctx: WindChimeBuilderContext): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const base = new THREE.CylinderGeometry(0.24, 0.44, 3.4, 7);
  base.translate(0, 1.5, 0);
  const limbA = new THREE.CylinderGeometry(0.11, 0.21, 3.2, 6);
  limbA.rotateZ(0.55);
  limbA.translate(-1.0, 3.7, 0.15);
  const limbB = new THREE.CylinderGeometry(0.11, 0.21, 3.2, 6);
  limbB.rotateZ(-0.52);
  limbB.rotateY(1.2);
  limbB.translate(0.95, 3.8, -0.2);
  const limbC = new THREE.CylinderGeometry(0.09, 0.17, 2.6, 6);
  limbC.rotateX(0.48);
  limbC.translate(0.1, 4.0, 0.85);
  const trunkGeo = ctx.mergeNormalizedParts([base, limbA, limbB, limbC], true);

  const lowPad = ctx.createBotanicalCanopyCardClusterGeometry(7.6, 3.1, 4.9);
  const midPad = ctx.createBotanicalCanopyCardClusterGeometry(6.2, 2.8, 6.3);
  const sidePad = ctx.createBotanicalCanopyCardClusterGeometry(4.4, 2.3, 4.5);
  sidePad.translate(1.4, 0, -0.8);
  const crownGeo = ctx.mergeNormalizedParts([lowPad, midPad, sidePad], true);

  return { trunkGeo, crownGeo };
}

/**
 * Builds a graceful leaning Weeping Lakeside Willow (Yanagi) geometry pair.
 */
function buildWeepingWillowParts(ctx: WindChimeBuilderContext): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.4, 0),
    new THREE.Vector3(0.45, 2.2, 0.15),
    new THREE.Vector3(1.35, 4.6, 0.3),
    new THREE.Vector3(2.35, 6.2, 0.25),
  ]);
  const trunkTube = new THREE.TubeGeometry(curve, 12, 0.28, 7, false);
  const bough = new THREE.CylinderGeometry(0.12, 0.2, 3.1, 6);
  bough.rotateZ(0.65);
  bough.translate(0.6, 4.8, -0.5);
  const trunkGeo = ctx.mergeNormalizedParts([trunkTube, bough], true);

  const frondParts: THREE.BufferGeometry[] = [];
  const offsets: Array<[number, number, number, number, number]> = [
    [2.1, 4.5, 0.2, 5.4, 5.6],
    [1.1, 4.2, -0.8, 4.6, 5.0],
    [2.8, 3.8, 0.9, 4.4, 4.8],
    [0.5, 5.2, 0.5, 4.2, 4.4],
  ];
  for (const [ox, oy, oz, w, h] of offsets) {
    const card = ctx.createBotanicalCanopyCardClusterGeometry(w, h, oy);
    card.translate(ox, 0, oz);
    frondParts.push(card);
  }
  return {
    trunkGeo,
    crownGeo: ctx.mergeNormalizedParts(frondParts, true),
  };
}

/**
 * Builds a sculptural cloud-pruned Niwaki Japanese Black Pine for Karesansui rock gardens.
 */
function buildNiwakiPineParts(ctx: WindChimeBuilderContext): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(-0.35, 1.3, 0.2),
    new THREE.Vector3(0.55, 2.7, -0.15),
    new THREE.Vector3(-0.15, 3.9, 0.1),
  ]);
  const stem = new THREE.TubeGeometry(curve, 10, 0.17, 7, false);
  const armL = new THREE.CylinderGeometry(0.07, 0.12, 2.1, 6);
  armL.rotateZ(1.05);
  armL.translate(-1.1, 2.5, 0.15);
  const armR = new THREE.CylinderGeometry(0.07, 0.12, 1.9, 6);
  armR.rotateZ(-1.0);
  armR.translate(1.1, 3.1, -0.15);
  const trunkGeo = ctx.mergeNormalizedParts([stem, armL, armR], true);

  const pad1 = ctx.createBotanicalCanopyCardClusterGeometry(2.6, 1.0, 2.8);
  pad1.translate(-1.6, 0, 0.2);
  const pad2 = ctx.createBotanicalCanopyCardClusterGeometry(2.4, 0.95, 3.4);
  pad2.translate(1.5, 0, -0.2);
  const pad3 = ctx.createBotanicalCanopyCardClusterGeometry(2.9, 1.15, 4.3);
  const crownGeo = ctx.mergeNormalizedParts([pad1, pad2, pad3], true);

  return { trunkGeo, crownGeo };
}

/**
 * Builds a multi-culm emerald Japanese Bamboo cluster for inner & mid-quadrant bamboo groves.
 */
function buildGroveBambooClusterParts(ctx: WindChimeBuilderContext): {
  culmGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const culmParts: THREE.BufferGeometry[] = [];
  const offsets: Array<[number, number, number, number]> = [
    [0, 0, 11.5, 0.04],
    [0.55, 0.35, 10.2, -0.06],
    [-0.48, 0.42, 9.6, 0.05],
    [0.2, -0.52, 10.8, 0.03],
  ];
  for (const [ox, oz, h, tilt] of offsets) {
    const stalk = new THREE.CylinderGeometry(0.08, 0.14, h, 6);
    stalk.rotateZ(tilt);
    stalk.translate(ox, h * 0.5 - 0.3, oz);
    culmParts.push(stalk);
  }
  const topSpray = ctx.createBotanicalCanopyCardClusterGeometry(4.6, 3.2, 9.8);
  const midSpray = ctx.createBotanicalCanopyCardClusterGeometry(3.4, 2.4, 6.8);
  return {
    culmGeo: ctx.mergeNormalizedParts(culmParts, true),
    crownGeo: ctx.mergeNormalizedParts([topSpray, midSpray], true),
  };
}

/**
 * Builds a displaced watertight mossy granite boulder geometry.
 */
function buildSculptedGraniteBoulderGeometry(seedOffset: number): THREE.BufferGeometry {
  const rock = new THREE.SphereGeometry(1.0, 12, 8);
  const pos = rock.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;
    const disp =
      1.0 +
      0.22 * Math.sin(nx * 4.8 + seedOffset) * Math.cos(nz * 4.3 - seedOffset * 0.7) +
      0.13 * Math.cos((ny + nx) * 7.2 + seedOffset);
    pos.setXYZ(i, vx * disp * 1.28, vy * disp * 0.68, vz * disp * 1.08);
  }
  rock.computeVertexNormals();
  return rock;
}

/**
 * Builds the 8 Karesansui Zen rock garden locations safely tucked in dry quadrant pockets.
 */
function getKaresansuiGardenSpecs(ctx: WindChimeBuilderContext): KaresansuiGardenSpec[] {
  const candidates: Array<[number, number, number]> = [
    [225, -245, 0.4],
    [-225, -265, -0.5],
    [245, 225, -0.45],
    [-245, 215, 0.55],
    [480, -490, 0.72],
    [-480, -490, -0.68],
    [495, 475, -0.75],
    [-495, 465, 0.65],
  ];
  const specs: KaresansuiGardenSpec[] = [];
  for (const [cx, cz, yaw] of candidates) {
    // Shift slightly radially if touching a diagonal koi stream
    let gx = cx;
    let gz = cz;
    for (let step = 0; step < 4; step++) {
      const info = getWindChimeCanalInfo(gx, gz);
      const h = ctx.getHeight(gx, gz);
      if (info.bankMask < 0.15 && h > ctx.waterLevel + 0.45) break;
      const ang = Math.atan2(gz, gx) + 0.18;
      const rad = Math.hypot(gx, gz);
      gx = Math.cos(ang) * rad;
      gz = Math.sin(ang) * rad;
    }
    specs.push({ x: gx, z: gz, yaw, width: 22, depth: 15 });
  }
  return specs;
}

/**
 * Builds the complete interlocking 3000m × 3000m WindChimeSanctuary full-map environment:
 * - 18 arched Vermilion & Weathered Granite Taiko-bashi bridges + 4 stone causeways
 * - 4 grand Furin Komichi avenues + 3 circular ring promenades (r=280, 635, 855) with Torii & Pergola tunnels
 * - Dense quadrant-culled Japanese Cedar (Sugi), Maple (Momiji), Weeping Willow, Azalea/Hydrangea,
 *   8 Karesansui rock gardens, Tōrō lantern corridors, canal boulders, and lotus pads up to r=1120m.
 */
export function buildWindChimeFullMapLandscape(ctx: WindChimeBuilderContext): THREE.Group {
  const root = new THREE.Group();
  root.name = 'WindChimeFullMapLandscape';
  const rand = ctx.createRng(ctx.seed + 77101);
  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();

  // Shared PBR Materials (minimal unique materials for optimal batching & WorldRuntime dedupe)
  const vermilionMat = new THREE.MeshStandardMaterial({
    color: '#b83224',
    normalMap: ctx.timberPbr.normalMap,
    roughnessMap: ctx.timberPbr.roughnessMap,
    roughness: 0.48,
  });
  const graniteMat = new THREE.MeshStandardMaterial({
    color: '#888a84',
    map: ctx.stonePbr.map,
    normalMap: ctx.stonePbr.normalMap,
    roughnessMap: ctx.stonePbr.roughnessMap,
    roughness: 0.86,
  });
  const darkSlateMat = new THREE.MeshStandardMaterial({
    color: '#2e3640',
    map: ctx.roofPbr.map,
    normalMap: ctx.roofPbr.normalMap,
    roughness: 0.72,
  });
  const cedarTimberMat = new THREE.MeshStandardMaterial({
    color: '#764e32',
    map: ctx.timberPbr.map,
    normalMap: ctx.timberPbr.normalMap,
    roughnessMap: ctx.timberPbr.roughnessMap,
    roughness: 0.7,
  });
  const weatheredDeckMat = new THREE.MeshStandardMaterial({
    color: '#9c724c',
    map: ctx.timberPbr.map,
    normalMap: ctx.timberPbr.normalMap,
    roughness: 0.76,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d8b454',
    map: ctx.texPack.bronzePagoda.map,
    bumpMap: ctx.texPack.bronzePagoda.bumpMap,
    metalness: 0.84,
    roughness: 0.22,
  });
  const toroGlowMat = new THREE.MeshStandardMaterial({
    color: '#fff3d4',
    emissive: '#ffaa40',
    emissiveIntensity: 1.05,
    roughness: 0.45,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: '#5c3d2c',
    map: ctx.barkPbr.map,
    normalMap: ctx.barkPbr.normalMap,
    roughnessMap: ctx.barkPbr.roughnessMap,
    roughness: 0.9,
  });
  const sugiLeafMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.botanicalLeafTex,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  const momijiLeafMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.botanicalLeafTex,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.74,
  });
  const willowFrondMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.bambooLeafSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.75,
  });
  const shrubLeafMat = new THREE.MeshStandardMaterial({
    color: '#3c6b36',
    map: ctx.botanicalLeafTex,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });
  const shrubFlowerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.sakuraBlossomSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  const fernGroundMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.bambooLeafSpray,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });
  const mossyBoulderMat = new THREE.MeshStandardMaterial({
    color: '#5e6b56',
    map: ctx.stonePbr.map,
    normalMap: ctx.stonePbr.normalMap,
    roughness: 0.92,
  });
  const bambooCulmMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.bambooCulm.map,
    bumpMap: ctx.texPack.bambooCulm.bumpMap,
    bumpScale: 0.025,
    roughnessMap: ctx.texPack.bambooCulm.roughnessMap,
    roughness: 0.36,
  });
  const gravelBedMat = new THREE.MeshStandardMaterial({
    color: '#dcdad2',
    bumpMap: ctx.texPack.furinIron.bumpMap,
    bumpScale: 0.025,
    roughness: 0.95,
  });
  const lotusPadMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.lotusPad.map,
    bumpMap: ctx.texPack.lotusPad.bumpMap,
    bumpScale: 0.02,
    roughness: 0.52,
  });

  // -------------------------------------------------------------------------
  // 1. 18 Arched Vermilion & Weathered Granite Taiko-bashi Bridges + 4 Causeways
  // -------------------------------------------------------------------------
  const bridgesGroup = new THREE.Group();
  bridgesGroup.name = 'FullMapTaikoBashiBridges';
  const bridgeSpecs = getWindChimeBridgeSpecs();

  const vermBridgeParts = buildTaikoBashiBridgeParts(ctx, 'vermilion');
  const granBridgeParts = buildTaikoBashiBridgeParts(ctx, 'granite');

  const vermBridges = bridgeSpecs.filter((b) => b.style === 'vermilion');
  const granBridges = bridgeSpecs.filter((b) => b.style === 'granite');

  const vermStructInst = new THREE.InstancedMesh(
    vermBridgeParts.structureGeo,
    vermilionMat,
    vermBridges.length,
  );
  vermStructInst.name = 'VermilionTaikoBashiFrames';
  const vermDeckInst = new THREE.InstancedMesh(
    vermBridgeParts.deckGeo,
    weatheredDeckMat,
    vermBridges.length,
  );
  vermDeckInst.name = 'VermilionTaikoBashiDecks';
  const vermFinialInst = new THREE.InstancedMesh(
    vermBridgeParts.finialGeo,
    brassMat,
    vermBridges.length,
  );
  vermFinialInst.name = 'VermilionTaikoBashiFinials';

  const computeBridgeBankY = (b: WindChimeBridgeSpec): number => {
    const fwdX = Math.sin(b.yaw);
    const fwdZ = Math.cos(b.yaw);
    const halfS = b.span * 0.5;
    const y1 = ctx.getHeight(b.x + fwdX * halfS, b.z + fwdZ * halfS);
    const y2 = ctx.getHeight(b.x - fwdX * halfS, b.z - fwdZ * halfS);
    return Math.max(ctx.waterLevel + 0.72, Math.max(y1, y2) + 0.04);
  };

  vermBridges.forEach((b, idx) => {
    const bankY = computeBridgeBankY(b);
    dummy.position.set(b.x, bankY, b.z);
    dummy.rotation.set(0, b.yaw, 0);
    dummy.scale.set(b.width / 6.6, b.archRise / 2.55, b.span / 36);
    dummy.updateMatrix();
    vermStructInst.setMatrixAt(idx, dummy.matrix);
    vermDeckInst.setMatrixAt(idx, dummy.matrix);
    vermFinialInst.setMatrixAt(idx, dummy.matrix);
  });
  bridgesGroup.add(
    finalizeInstancedMesh(vermStructInst, vermBridges.length),
    finalizeInstancedMesh(vermDeckInst, vermBridges.length),
    finalizeInstancedMesh(vermFinialInst, vermBridges.length),
  );

  const granStructInst = new THREE.InstancedMesh(
    granBridgeParts.structureGeo,
    graniteMat,
    granBridges.length,
  );
  granStructInst.name = 'GraniteTaikoBashiFrames';
  const granDeckInst = new THREE.InstancedMesh(
    granBridgeParts.deckGeo,
    graniteMat,
    granBridges.length,
  );
  granDeckInst.name = 'GraniteTaikoBashiDecks';
  const granFinialInst = new THREE.InstancedMesh(
    granBridgeParts.finialGeo,
    brassMat,
    granBridges.length,
  );
  granFinialInst.name = 'GraniteTaikoBashiFinials';

  granBridges.forEach((b, idx) => {
    const bankY = computeBridgeBankY(b);
    dummy.position.set(b.x, bankY, b.z);
    dummy.rotation.set(0, b.yaw, 0);
    dummy.scale.set(b.width / 6.6, b.archRise / 2.55, b.span / 36);
    dummy.updateMatrix();
    granStructInst.setMatrixAt(idx, dummy.matrix);
    granDeckInst.setMatrixAt(idx, dummy.matrix);
    granFinialInst.setMatrixAt(idx, dummy.matrix);
  });
  bridgesGroup.add(
    finalizeInstancedMesh(granStructInst, granBridges.length),
    finalizeInstancedMesh(granDeckInst, granBridges.length),
    finalizeInstancedMesh(granFinialInst, granBridges.length),
  );

  // 4 Granite Stone-Slab Footbridges where the r=280m Inner Ring Promenade crosses the 4 diagonal streams
  const causewayParts: THREE.BufferGeometry[] = [];
  for (let s = -4; s <= 4; s++) {
    const slab = new THREE.BoxGeometry(4.4, 0.36, 3.2);
    slab.translate(0, 0.45 + (1 - (s / 4) * (s / 4)) * 0.55, s * 3.5);
    causewayParts.push(slab);
    if (s % 2 === 0) {
      const pier = new THREE.CylinderGeometry(0.45, 0.55, 2.2, 8);
      pier.translate(0, -0.65, s * 3.5);
      causewayParts.push(pier);
    }
  }
  const causewayGeo = ctx.mergeNormalizedParts(causewayParts, true);
  const causewayInst = new THREE.InstancedMesh(causewayGeo, graniteMat, 4);
  causewayInst.name = 'InnerRingGraniteCauseways';
  for (let k = 0; k < 4; k++) {
    const cross = solveDiagonalStreamCircleCrossing(k, 280);
    dummy.position.set(cross.x, 0.38, cross.z);
    dummy.rotation.set(0, cross.yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    causewayInst.setMatrixAt(k, dummy.matrix);
  }
  bridgesGroup.add(finalizeInstancedMesh(causewayInst, 4));
  finalizeStaticTransform(bridgesGroup);
  root.add(bridgesGroup);

  // -------------------------------------------------------------------------
  // 2. 4 Grand Wind-Chime Avenues + 3 Ring Promenades (Torii, Pergola Tunnels & Tōrō Corridors)
  // -------------------------------------------------------------------------
  const avenuesGroup = new THREE.Group();
  avenuesGroup.name = 'FullMapFurinAvenuesAndPromenades';

  const toriiParts = buildToriiGateParts(ctx);
  const pergolaParts = buildPergolaBayParts(ctx);
  const lanternParts = buildStoneToroLanternParts(ctx);
  const curbGeo = new THREE.BoxGeometry(0.55, 0.24, 5.4);
  curbGeo.translate(0, 0.06, 0);

  const toriiMats: THREE.Matrix4[] = [];
  const pergolaMats: THREE.Matrix4[] = [];
  const lanternMats: THREE.Matrix4[] = [];
  const curbMats: THREE.Matrix4[] = [];

  const isNearBridge = (x: number, z: number, pad: number): boolean => {
    for (let i = 0; i < bridgeSpecs.length; i++) {
      const b = bridgeSpecs[i];
      if (Math.hypot(x - b.x, z - b.z) < b.span * 0.55 + pad) return true;
    }
    return false;
  };

  const tryPlaceArchOrPergola = (
    x: number,
    z: number,
    yaw: number,
    preferTorii: boolean,
    withLanterns: boolean,
  ): void => {
    if (isInsideExistingDistrictCore(x, z)) return;
    if (isInBambooStreamOrSouthPond(x, z)) return;
    const canalInfo = getWindChimeCanalInfo(x, z);
    if (canalInfo.canalMask > 0.05 || canalInfo.bankMask > 0.35) return;
    const y = ctx.getHeight(x, z);
    if (y < ctx.waterLevel + 0.35) return;
    if (isNearBridge(x, z, 5.5)) return;

    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();

    if (preferTorii) {
      toriiMats.push(dummy.matrix.clone());
    } else {
      pergolaMats.push(dummy.matrix.clone());
    }

    const perpX = Math.cos(yaw);
    const perpZ = -Math.sin(yaw);
    for (const side of [-1, 1]) {
      const cx = x + perpX * side * 6.4;
      const cz = z + perpZ * side * 6.4;
      const cy = ctx.getHeight(cx, cz);
      if (cy > ctx.waterLevel + 0.2) {
        dummy.position.set(cx, cy - 0.05, cz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        curbMats.push(dummy.matrix.clone());

        if (withLanterns) {
          const lx = x + perpX * side * 7.6;
          const lz = z + perpZ * side * 7.6;
          const ly = ctx.getHeight(lx, lz);
          if (ly > ctx.waterLevel + 0.25) {
            dummy.position.set(lx, ly - 0.04, lz);
            dummy.rotation.set(0, yaw, 0);
            dummy.scale.setScalar(1.05);
            dummy.updateMatrix();
            lanternMats.push(dummy.matrix.clone());
          }
        }
      }
    }
  };

  // (b1) 4 Cardinal Wind-Chime Avenues (N/S along x=0, E/W along z=-40, out to r=955m)
  // Inner segments (<360m) use soaring Vermilion Torii portals (~6.2m clear) framing @sky-chime-fx's 4.35m tunnels;
  // Outer segments (>560m) alternate Vermilion Torii & Cedar Pergola Tunnel bays with stone plinths out to r=955m.
  let stepCounter = 0;
  for (let d = 122; d <= 955; d += 12.5) {
    stepCounter++;
    const isInner = d < 360;
    const isOuter = d > 550;
    if (!isInner && !isOuter) continue;
    // North Avenue (Temple approach)
    if (!isInner || stepCounter % 2 === 0) {
      tryPlaceArchOrPergola(0, -d, 0, isInner ? true : stepCounter % 3 !== 0, stepCounter % 2 === 0);
    }
    // South Avenue (Grand Park approach)
    if (!isInner || stepCounter % 2 === 0) {
      tryPlaceArchOrPergola(0, d, 0, isInner ? true : stepCounter % 4 === 0, stepCounter % 2 === 1);
    }
    // East Avenue (Sakura approach)
    if (!isInner || stepCounter % 2 === 0) {
      tryPlaceArchOrPergola(d, -40, Math.PI * 0.5, isInner ? true : stepCounter % 3 === 0, stepCounter % 2 === 0);
    }
    // West Avenue (Bamboo approach)
    if (!isInner || stepCounter % 2 === 0) {
      tryPlaceArchOrPergola(-d, -40, Math.PI * 0.5, isInner ? true : stepCounter % 5 === 0, stepCounter % 2 === 1);
    }
  }

  // (b2) Inner Ring Promenade (r = 280m around (0, -20)): high-clear Vermilion Torii portals staggered between tunnel bays
  const innerPromCount = 24;
  for (let i = 0; i < innerPromCount; i++) {
    const a = (i / innerPromCount) * Math.PI * 2 + 0.26;
    const px = Math.cos(a) * 280;
    const pz = -20 + Math.sin(a) * 280;
    tryPlaceArchOrPergola(px, pz, -a, true, true);
  }

  // (b3) Mid-Outer Ring Promenade (r = 635m around (0, 0)): high-clear Vermilion Torii portals staggered cleanly
  const midPromCount = 32;
  for (let i = 0; i < midPromCount; i++) {
    const a = (i / midPromCount) * Math.PI * 2 + 0.19;
    const px = Math.cos(a) * 635;
    const pz = Math.sin(a) * 635;
    tryPlaceArchOrPergola(px, pz, -a, true, true);
  }

  // (b4) Outer Grand Circular Ring Promenade (r = 855m around (0, 0)): alternating Torii & Cedar Pergola Tunnel bays
  const outerPromCount = Math.round((2 * Math.PI * 855) / 17.5);
  for (let i = 0; i < outerPromCount; i++) {
    const a = (i / outerPromCount) * Math.PI * 2;
    const px = Math.cos(a) * 855;
    const pz = Math.sin(a) * 855;
    tryPlaceArchOrPergola(px, pz, -a, i % 2 === 0, i % 2 === 0);
  }

  // Bridge approach Stone Tōrō Lantern pairs on all 18 bridges
  for (const b of bridgeSpecs) {
    const fwdX = Math.sin(b.yaw);
    const fwdZ = Math.cos(b.yaw);
    const rightX = Math.cos(b.yaw);
    const rightZ = -Math.sin(b.yaw);
    for (const endSign of [-1, 1]) {
      for (const sideSign of [-1, 1]) {
        const lx = b.x + fwdX * endSign * (b.span * 0.5 + 3.2) + rightX * sideSign * (b.width * 0.5 + 1.4);
        const lz = b.z + fwdZ * endSign * (b.span * 0.5 + 3.2) + rightZ * sideSign * (b.width * 0.5 + 1.4);
        const ly = ctx.getHeight(lx, lz);
        if (ly > ctx.waterLevel + 0.15) {
          dummy.position.set(lx, ly - 0.04, lz);
          dummy.rotation.set(0, b.yaw, 0);
          dummy.scale.setScalar(1.15);
          dummy.updateMatrix();
          lanternMats.push(dummy.matrix.clone());
        }
      }
    }
  }

  if (toriiMats.length > 0) {
    const toriiFrameInst = new THREE.InstancedMesh(toriiParts.frameGeo, vermilionMat, toriiMats.length);
    toriiFrameInst.name = 'FullMapToriiFrames';
    const toriiPlinthInst = new THREE.InstancedMesh(toriiParts.plinthGeo, darkSlateMat, toriiMats.length);
    toriiPlinthInst.name = 'FullMapToriiPlinths';
    for (let i = 0; i < toriiMats.length; i++) {
      toriiFrameInst.setMatrixAt(i, toriiMats[i]);
      toriiPlinthInst.setMatrixAt(i, toriiMats[i]);
    }
    avenuesGroup.add(
      finalizeInstancedMesh(toriiFrameInst, toriiMats.length),
      finalizeInstancedMesh(toriiPlinthInst, toriiMats.length),
    );
  }

  if (pergolaMats.length > 0) {
    const pergolaInst = new THREE.InstancedMesh(pergolaParts.woodGeo, cedarTimberMat, pergolaMats.length);
    pergolaInst.name = 'FullMapCedarPergolaTunnels';
    const pergolaPlinthInst = new THREE.InstancedMesh(pergolaParts.plinthGeo, graniteMat, pergolaMats.length);
    pergolaPlinthInst.name = 'FullMapPergolaPlinths';
    for (let i = 0; i < pergolaMats.length; i++) {
      pergolaInst.setMatrixAt(i, pergolaMats[i]);
      pergolaPlinthInst.setMatrixAt(i, pergolaMats[i]);
    }
    avenuesGroup.add(
      finalizeInstancedMesh(pergolaInst, pergolaMats.length),
      finalizeInstancedMesh(pergolaPlinthInst, pergolaMats.length),
    );
  }

  if (curbMats.length > 0) {
    const curbInst = new THREE.InstancedMesh(curbGeo, graniteMat, curbMats.length);
    curbInst.name = 'FullMapPromenadeCurbs';
    for (let i = 0; i < curbMats.length; i++) {
      curbInst.setMatrixAt(i, curbMats[i]);
    }
    avenuesGroup.add(finalizeInstancedMesh(curbInst, curbMats.length));
  }

  if (lanternMats.length > 0) {
    const lanternStoneInst = new THREE.InstancedMesh(lanternParts.stoneGeo, graniteMat, lanternMats.length);
    lanternStoneInst.name = 'FullMapToroLanterns';
    const lanternGlowInst = new THREE.InstancedMesh(lanternParts.glowGeo, toroGlowMat, lanternMats.length);
    lanternGlowInst.name = 'FullMapToroGlowCores';
    for (let i = 0; i < lanternMats.length; i++) {
      lanternStoneInst.setMatrixAt(i, lanternMats[i]);
      lanternGlowInst.setMatrixAt(i, lanternMats[i]);
    }
    avenuesGroup.add(
      finalizeInstancedMesh(lanternStoneInst, lanternMats.length),
      finalizeInstancedMesh(lanternGlowInst, lanternMats.length),
    );
  }

  finalizeStaticTransform(avenuesGroup);
  root.add(avenuesGroup);

  // -------------------------------------------------------------------------
  // 3. 8 Mossy Karesansui Zen Rock Gardens
  // -------------------------------------------------------------------------
  const karesansuiSpecs = getKaresansuiGardenSpecs(ctx);
  const karesansuiGroup = new THREE.Group();
  karesansuiGroup.name = 'FullMapKaresansuiRockGardens';

  const niwakiParts = buildNiwakiPineParts(ctx);
  const karesansuiBouldersGeo = buildSculptedGraniteBoulderGeometry(4.2);

  const gravelParts: THREE.BufferGeometry[] = [];
  const frameCurbParts: THREE.BufferGeometry[] = [];
  const karesansuiBoulderMats: THREE.Matrix4[] = [];
  const niwakiMats: THREE.Matrix4[] = [];

  for (let g = 0; g < karesansuiSpecs.length; g++) {
    const spec = karesansuiSpecs[g];
    const gy = ctx.getHeight(spec.x, spec.z);

    // Raked gravel slab with subtle concentric sinusoidal wave ripples
    const bed = new THREE.PlaneGeometry(spec.width, spec.depth, 24, 16);
    bed.rotateX(-Math.PI / 2);
    const bPos = bed.attributes.position;
    for (let v = 0; v < bPos.count; v++) {
      const lx = bPos.getX(v);
      const lz = bPos.getZ(v);
      const ripple = 0.04 * Math.sin(lx * 2.4) + 0.025 * Math.cos(Math.hypot(lx, lz) * 3.1);
      bPos.setY(v, 0.16 + ripple);
    }
    bed.computeVertexNormals();
    bed.rotateY(spec.yaw);
    bed.translate(spec.x, gy, spec.z);
    gravelParts.push(bed);

    // Deep granite retaining skirt around gravel bed so hillside slopes never expose edges
    const skirtN = new THREE.BoxGeometry(spec.width + 1.2, 1.8, 0.75);
    skirtN.translate(0, -0.52, -spec.depth * 0.5 - 0.3);
    const skirtS = new THREE.BoxGeometry(spec.width + 1.2, 1.8, 0.75);
    skirtS.translate(0, -0.52, spec.depth * 0.5 + 0.3);
    const skirtW = new THREE.BoxGeometry(0.75, 1.8, spec.depth + 0.6);
    skirtW.translate(-spec.width * 0.5 - 0.3, -0.52, 0);
    const skirtE = new THREE.BoxGeometry(0.75, 1.8, spec.depth + 0.6);
    skirtE.translate(spec.width * 0.5 + 0.3, -0.52, 0);
    const baseSub = new THREE.BoxGeometry(spec.width, 1.5, spec.depth);
    baseSub.translate(0, -0.68, 0);
    const frameMerged = ctx.mergeNormalizedParts([skirtN, skirtS, skirtW, skirtE, baseSub], true);
    frameMerged.rotateY(spec.yaw);
    frameMerged.translate(spec.x, gy, spec.z);
    frameCurbParts.push(frameMerged);

    const cosY = Math.cos(spec.yaw);
    const sinY = Math.sin(spec.yaw);

    // 7 Sculpted Mossy Triad Boulders per Karesansui garden
    for (let r = 0; r < 7; r++) {
      const localX = (rand() - 0.5) * (spec.width - 5.5);
      const localZ = (rand() - 0.5) * (spec.depth - 4.5);
      const wx = spec.x + localX * cosY + localZ * sinY;
      const wz = spec.z - localX * sinY + localZ * cosY;
      const rockScale = r < 2 ? 1.55 + rand() * 0.65 : 0.75 + rand() * 0.55;
      dummy.position.set(wx, gy + 0.14, wz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(rockScale, rockScale * (0.8 + rand() * 0.45), rockScale * 0.9);
      dummy.updateMatrix();
      karesansuiBoulderMats.push(dummy.matrix.clone());
    }

    // 3 Cloud-Pruned Niwaki Black Pines framing the garden border
    const pineOffsets: Array<[number, number]> = [
      [-spec.width * 0.5 - 2.6, -spec.depth * 0.4],
      [spec.width * 0.5 + 2.6, spec.depth * 0.35],
      [0, -spec.depth * 0.5 - 2.8],
    ];
    for (const [px, pz] of pineOffsets) {
      const wx = spec.x + px * cosY + pz * sinY;
      const wz = spec.z - px * sinY + pz * cosY;
      const wy = ctx.getHeight(wx, wz);
      dummy.position.set(wx, wy - 0.08, wz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.95 + rand() * 0.35);
      dummy.updateMatrix();
      niwakiMats.push(dummy.matrix.clone());
    }
  }

  const gravelMesh = new THREE.Mesh(ctx.mergeNormalizedParts(gravelParts, true), gravelBedMat);
  gravelMesh.name = 'KaresansuiRakedGravelBeds';
  finalizeStaticTransform(gravelMesh);
  karesansuiGroup.add(gravelMesh);

  const frameMesh = new THREE.Mesh(ctx.mergeNormalizedParts(frameCurbParts, true), graniteMat);
  frameMesh.name = 'KaresansuiStoneFrames';
  finalizeStaticTransform(frameMesh);
  karesansuiGroup.add(frameMesh);

  const boulderInst = new THREE.InstancedMesh(
    karesansuiBouldersGeo,
    mossyBoulderMat,
    karesansuiBoulderMats.length,
  );
  boulderInst.name = 'KaresansuiMossyBoulders';
  for (let i = 0; i < karesansuiBoulderMats.length; i++) {
    boulderInst.setMatrixAt(i, karesansuiBoulderMats[i]);
  }
  karesansuiGroup.add(finalizeInstancedMesh(boulderInst, karesansuiBoulderMats.length));

  const niwakiTrunkInst = new THREE.InstancedMesh(niwakiParts.trunkGeo, barkMat, niwakiMats.length);
  niwakiTrunkInst.name = 'KaresansuiNiwakiTrunks';
  const niwakiCrownInst = new THREE.InstancedMesh(niwakiParts.crownGeo, sugiLeafMat, niwakiMats.length);
  niwakiCrownInst.name = 'KaresansuiNiwakiCrowns';
  const pineGreen = new THREE.Color('#234c29');
  for (let i = 0; i < niwakiMats.length; i++) {
    niwakiTrunkInst.setMatrixAt(i, niwakiMats[i]);
    niwakiCrownInst.setMatrixAt(i, niwakiMats[i]);
    niwakiCrownInst.setColorAt(i, pineGreen);
  }
  karesansuiGroup.add(
    finalizeInstancedMesh(niwakiTrunkInst, niwakiMats.length),
    finalizeInstancedMesh(niwakiCrownInst, niwakiMats.length, true),
  );

  finalizeStaticTransform(karesansuiGroup);
  root.add(karesansuiGroup);

  // -------------------------------------------------------------------------
  // 4. Canal Shoreline Boulders, Weeping Lakeside Willows & Floating Lotus Pads
  // -------------------------------------------------------------------------
  const waterwaysGroup = new THREE.Group();
  waterwaysGroup.name = 'FullMapCanalEdgesAndWillows';

  const willowParts = buildWeepingWillowParts(ctx);
  const canalBoulderMats: THREE.Matrix4[] = [];
  const lotusPadMats: THREE.Matrix4[] = [];
  const willowMats: THREE.Matrix4[] = [];
  const willowColors: THREE.Color[] = [];
  const willowPalette = [
    new THREE.Color('#6fa358'),
    new THREE.Color('#80b266'),
    new THREE.Color('#5d8e4a'),
  ];

  // Sample banks along Inner Ring Canal, Outer Ring Canal, and Diagonal Koi Streams
  for (let i = 0; i < 2400; i++) {
    const pick = rand();
    let cx = 0;
    let cz = 0;
    let faceAngle = rand() * Math.PI * 2;

    if (pick < 0.36) {
      const th = rand() * Math.PI * 2;
      const side = rand() < 0.5 ? -1 : 1;
      const r = getWindChimeInnerRingRadius(th) + side * (16.5 + rand() * 8.5);
      cx = Math.cos(th) * r;
      cz = -20 + Math.sin(th) * r;
      faceAngle = th + (side < 0 ? 0 : Math.PI);
    } else if (pick < 0.72) {
      const th = rand() * Math.PI * 2;
      const side = rand() < 0.5 ? -1 : 1;
      const r = getWindChimeOuterRingRadius(th) + side * (20.5 + rand() * 9.5);
      cx = Math.cos(th) * r;
      cz = Math.sin(th) * r;
      faceAngle = th + (side < 0 ? 0 : Math.PI);
    } else {
      const k = Math.floor(rand() * 4);
      const phi = Math.PI * 0.25 + k * Math.PI * 0.5;
      const along = 228 + rand() * 655;
      const side = rand() < 0.5 ? -1 : 1;
      const perp = getWindChimeDiagonalStreamOffset(along, k) + side * (15.5 + rand() * 8.5);
      cx = along * Math.cos(phi) - perp * Math.sin(phi);
      cz = along * Math.sin(phi) + perp * Math.cos(phi);
      faceAngle = phi + (side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    }

    if (isInsideExistingDistrictCore(cx, cz)) continue;
    if (isOnRoadOrPromenade(cx, cz, 4.2)) continue;
    if (isNearBridge(cx, cz, 9.0)) continue;

    const cInfo = getWindChimeCanalInfo(cx, cz);
    const cy = ctx.getHeight(cx, cz);

    // Strictly dry-bank placement (>= waterLevel + 0.45m and canalMask < 0.01) so zero trunks ever stand in water
    if (cInfo.canalMask < 0.01 && cInfo.bankMask < 0.44 && cy >= ctx.waterLevel + 0.45 && cy < 2.4) {
      if (willowMats.length < 360 && rand() < 0.36) {
        const s = 0.88 + rand() * 0.52;
        dummy.position.set(cx, cy - 0.14, cz);
        dummy.rotation.set(0, -faceAngle + (rand() - 0.5) * 0.38, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        willowMats.push(dummy.matrix.clone());
        willowColors.push(willowPalette[willowMats.length % willowPalette.length]);
      } else if (canalBoulderMats.length < 1200) {
        const rs = 0.65 + rand() * 1.15;
        dummy.position.set(cx, cy - 0.14, cz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.set(rs * 1.18, rs * 0.72, rs);
        dummy.updateMatrix();
        canalBoulderMats.push(dummy.matrix.clone());
      }
    } else if (cInfo.canalMask < 0.04 && cy >= ctx.waterLevel + 0.16 && cy < 1.2 && canalBoulderMats.length < 1200) {
      // Shoreline mossy stone coping along immediate water-edge slopes
      const rs = 0.6 + rand() * 0.95;
      dummy.position.set(cx, cy - 0.1, cz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(rs * 1.25, rs * 0.65, rs);
      dummy.updateMatrix();
      canalBoulderMats.push(dummy.matrix.clone());
    }
  }

  // Floating Lotus & Lily Pads inside calm canal pockets
  for (let i = 0; i < 900 && lotusPadMats.length < 520; i++) {
    const pick = rand();
    let lx = 0;
    let lz = 0;
    if (pick < 0.45) {
      const th = rand() * Math.PI * 2;
      const r = getWindChimeInnerRingRadius(th) + (rand() - 0.5) * 16;
      lx = Math.cos(th) * r;
      lz = -20 + Math.sin(th) * r;
    } else if (pick < 0.8) {
      const th = rand() * Math.PI * 2;
      const r = getWindChimeOuterRingRadius(th) + (rand() - 0.5) * 20;
      lx = Math.cos(th) * r;
      lz = Math.sin(th) * r;
    } else {
      const k = Math.floor(rand() * 4);
      const phi = Math.PI * 0.25 + k * Math.PI * 0.5;
      const along = 230 + rand() * 640;
      const perp = getWindChimeDiagonalStreamOffset(along, k) + (rand() - 0.5) * 14;
      lx = along * Math.cos(phi) - perp * Math.sin(phi);
      lz = along * Math.sin(phi) + perp * Math.cos(phi);
    }
    if (isInsideExistingDistrictCore(lx, lz)) continue;
    if (isNearBridge(lx, lz, 4.0)) continue;
    const info = getWindChimeCanalInfo(lx, lz);
    if (info.canalMask < 0.65) continue;

    dummy.position.set(lx, WIND_CHIME_WATER_LEVEL + 0.025, lz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rand() * 0.75);
    dummy.updateMatrix();
    lotusPadMats.push(dummy.matrix.clone());
  }

  if (willowMats.length > 0) {
    const willowTrunkInst = new THREE.InstancedMesh(willowParts.trunkGeo, barkMat, willowMats.length);
    willowTrunkInst.name = 'LakesideWillowTrunks';
    const willowCrownInst = new THREE.InstancedMesh(willowParts.crownGeo, willowFrondMat, willowMats.length);
    willowCrownInst.name = 'LakesideWillowCrowns';
    for (let i = 0; i < willowMats.length; i++) {
      willowTrunkInst.setMatrixAt(i, willowMats[i]);
      willowCrownInst.setMatrixAt(i, willowMats[i]);
      willowCrownInst.setColorAt(i, willowColors[i]);
    }
    waterwaysGroup.add(
      finalizeInstancedMesh(willowTrunkInst, willowMats.length),
      finalizeInstancedMesh(willowCrownInst, willowMats.length, true),
    );
  }

  if (canalBoulderMats.length > 0) {
    const cbInst = new THREE.InstancedMesh(
      karesansuiBouldersGeo,
      mossyBoulderMat,
      canalBoulderMats.length,
    );
    cbInst.name = 'CanalBankMossyBoulders';
    for (let i = 0; i < canalBoulderMats.length; i++) cbInst.setMatrixAt(i, canalBoulderMats[i]);
    waterwaysGroup.add(finalizeInstancedMesh(cbInst, canalBoulderMats.length));
  }

  if (lotusPadMats.length > 0) {
    const padGeo = createNotchedLotusPadGeometry(0.95, 14);
    const padInst = new THREE.InstancedMesh(padGeo, lotusPadMat, lotusPadMats.length);
    padInst.name = 'CanalLotusPads';
    for (let i = 0; i < lotusPadMats.length; i++) padInst.setMatrixAt(i, lotusPadMats[i]);
    waterwaysGroup.add(finalizeInstancedMesh(padInst, lotusPadMats.length));
  }

  finalizeStaticTransform(waterwaysGroup);
  root.add(waterwaysGroup);

  // -------------------------------------------------------------------------
  // 5. Dense Interlocking Botanical Quadrants (r = 76m .. 1130m)
  //    Multi-band stratified sampling so inner (76..200m), mid (235..520m), and
  //    outer (520..1130m) quadrants are 100% lush with zero empty mint-green gaps!
  // -------------------------------------------------------------------------
  const sugiParts = buildSugiCedarParts(ctx);
  const momijiParts = buildMomijiMapleParts(ctx);
  const bambooGroveParts = buildGroveBambooClusterParts(ctx);
  const shrubLeafGeo = ctx.createBotanicalCanopyCardClusterGeometry(2.7, 1.45, 0.6);
  const shrubFlowerGeo = ctx.createBotanicalCanopyCardClusterGeometry(2.4, 1.28, 0.74);
  const fernGeo = ctx.createBotanicalCanopyCardClusterGeometry(2.7, 1.25, 0.44);

  const sugiPalette = [
    new THREE.Color('#224d29'),
    new THREE.Color('#2b5c30'),
    new THREE.Color('#1c4223'),
    new THREE.Color('#346835'),
    new THREE.Color('#2d542d'),
  ];
  const momijiPalette = [
    new THREE.Color('#a63a2b'), // Deep Momiji crimson
    new THREE.Color('#bd4b31'), // Warm coral-scarlet
    new THREE.Color('#d68838'), // Golden amber maple
    new THREE.Color('#8e2c32'), // Wine-plum maple
    new THREE.Color('#c8682e'), // Burnt autumn russet
  ];
  const shrubFlowerPalette = [
    new THREE.Color('#f4b4ca'), // Soft Azalea blush
    new THREE.Color('#fff5f8'), // Ivory white Azalea
    new THREE.Color('#e47c98'), // Tranquil coral-rose
    new THREE.Color('#8fa8dc'), // Hydrangea periwinkle blue
    new THREE.Color('#b6a2de'), // Hydrangea lavender
    new THREE.Color('#9cc4e6'), // Misty sky hydrangea
  ];
  const fernPalette = [
    new THREE.Color('#2e562e'),
    new THREE.Color('#3c6838'),
    new THREE.Color('#244825'),
    new THREE.Color('#4a7242'),
  ];
  const bambooPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#e3f4da'),
    new THREE.Color('#cde9c8'),
  ];

  interface QuadrantBuckets {
    sugiM: THREE.Matrix4[];
    sugiC: THREE.Color[];
    momijiM: THREE.Matrix4[];
    momijiC: THREE.Color[];
    bambooM: THREE.Matrix4[];
    bambooC: THREE.Color[];
    shrubM: THREE.Matrix4[];
    shrubC: THREE.Color[];
    fernM: THREE.Matrix4[];
    fernC: THREE.Color[];
    boulderM: THREE.Matrix4[];
  }
  const buckets: Record<QuadrantKey, QuadrantBuckets> = {
    NE: { sugiM: [], sugiC: [], momijiM: [], momijiC: [], bambooM: [], bambooC: [], shrubM: [], shrubC: [], fernM: [], fernC: [], boulderM: [] },
    NW: { sugiM: [], sugiC: [], momijiM: [], momijiC: [], bambooM: [], bambooC: [], shrubM: [], shrubC: [], fernM: [], fernC: [], boulderM: [] },
    SE: { sugiM: [], sugiC: [], momijiM: [], momijiC: [], bambooM: [], bambooC: [], shrubM: [], shrubC: [], fernM: [], fernC: [], boulderM: [] },
    SW: { sugiM: [], sugiC: [], momijiM: [], momijiC: [], bambooM: [], bambooC: [], shrubM: [], shrubC: [], fernM: [], fernC: [], boulderM: [] },
  };

  const isNearKaresansui = (x: number, z: number): boolean => {
    for (let g = 0; g < karesansuiSpecs.length; g++) {
      const k = karesansuiSpecs[g];
      if (Math.hypot(x - k.x, z - k.z) < 16.5) return true;
    }
    return false;
  };

  const canPlaceBotanical = (
    x: number,
    z: number,
    roadMargin: number,
    isTree: boolean,
  ): { ok: boolean; y: number } => {
    if (isInsideExistingDistrictCore(x, z)) return { ok: false, y: 0 };
    if (isOnRoadOrPromenade(x, z, roadMargin)) return { ok: false, y: 0 };
    if (isInBambooStreamOrSouthPond(x, z)) return { ok: false, y: 0 };
    if (isNearBridge(x, z, 7.0)) return { ok: false, y: 0 };
    if (isNearKaresansui(x, z)) return { ok: false, y: 0 };
    const canalInfo = getWindChimeCanalInfo(x, z);
    if (isTree) {
      if (canalInfo.canalMask > 0.01 || canalInfo.bankMask > 0.42) return { ok: false, y: 0 };
    } else {
      if (canalInfo.canalMask > 0.02) return { ok: false, y: 0 };
    }
    const y = ctx.getHeight(x, z);
    if (y < ctx.waterLevel + (isTree ? 0.38 : 0.24)) return { ok: false, y: 0 };
    return { ok: true, y };
  };

  const populateBand = (count: number, minR: number, maxR: number, sizeBias: number) => {
    for (let i = 0; i < count; i++) {
      const frac = (i + rand() * 0.85) / count;
      const rad = Math.sqrt(minR * minR + frac * (maxR * maxR - minR * minR));
      const ang = (i + minR) * 2.39996323 + (rand() - 0.5) * 0.24;
      const px = Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;

      const q = getQuadrantKey(px, pz);
      const b = buckets[q];

      const biomeWave =
        Math.sin(px * 0.011 + 0.6) * Math.cos(pz * 0.011 - 0.4) +
        0.5 * Math.sin((px - pz) * 0.016);
      const check = canPlaceBotanical(px, pz, 2.6, true);
      if (!check.ok) continue;

      const py = check.y;
      const cInfo = getWindChimeCanalInfo(px, pz);

      const preferBamboo =
        (q === 'NW' || q === 'SW' || biomeWave < -0.35) && rand() < 0.24;
      const preferMomiji =
        !preferBamboo &&
        ((cInfo.bankMask > 0.12 && rand() < 0.52) ||
          (biomeWave > 0.32 && rand() < 0.42) ||
          rand() < 0.24);

      if (preferBamboo && b.bambooM.length < 480) {
        const s = (0.85 + rand() * 0.45) * sizeBias;
        dummy.position.set(px, py - 0.12, pz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        b.bambooM.push(dummy.matrix.clone());
        b.bambooC.push(bambooPalette[Math.floor(rand() * bambooPalette.length)]);
      } else if (preferMomiji && b.momijiM.length < 950) {
        const s = (0.92 + rand() * 0.65) * sizeBias;
        dummy.position.set(px, py - 0.12, pz);
        dummy.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
        dummy.scale.set(s * (1.0 + rand() * 0.24), s, s * (1.0 + rand() * 0.24));
        dummy.updateMatrix();
        b.momijiM.push(dummy.matrix.clone());
        tempColor.copy(momijiPalette[Math.floor(rand() * momijiPalette.length)]);
        b.momijiC.push(tempColor.clone());
      } else if (b.sugiM.length < 2400) {
        const rimBoost = (rad > 650 ? 1.2 + rand() * 0.48 : 0.96 + rand() * 0.58) * sizeBias;
        dummy.position.set(px, py - 0.18, pz);
        dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.05);
        dummy.scale.set(rimBoost * (0.95 + rand() * 0.22), rimBoost, rimBoost * (0.95 + rand() * 0.22));
        dummy.updateMatrix();
        b.sugiM.push(dummy.matrix.clone());
        b.sugiC.push(sugiPalette[Math.floor(rand() * sugiPalette.length)]);
      }

      // Companion Azalea/Hydrangea shrubs, woodland ferns, and occasional mossy boulders
      if (rand() < 0.55 && b.shrubM.length < 1800) {
        const ox = px + (rand() - 0.5) * 8.5;
        const oz = pz + (rand() - 0.5) * 8.5;
        const sub = canPlaceBotanical(ox, oz, 1.4, false);
        if (sub.ok) {
          dummy.position.set(ox, sub.y - 0.06, oz);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.setScalar((0.88 + rand() * 0.78) * sizeBias);
          dummy.updateMatrix();
          b.shrubM.push(dummy.matrix.clone());
          b.shrubC.push(shrubFlowerPalette[Math.floor(rand() * shrubFlowerPalette.length)]);
        }
      }

      if (rand() < 0.62 && b.fernM.length < 1900) {
        const fx = px + (rand() - 0.5) * 10.5;
        const fz = pz + (rand() - 0.5) * 10.5;
        const sub = canPlaceBotanical(fx, fz, 1.0, false);
        if (sub.ok) {
          dummy.position.set(fx, sub.y - 0.08, fz);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.setScalar((0.92 + rand() * 0.88) * sizeBias);
          dummy.updateMatrix();
          b.fernM.push(dummy.matrix.clone());
          b.fernC.push(fernPalette[Math.floor(rand() * fernPalette.length)]);
        }
      }

      if (rad < 560 && rand() < 0.14 && b.boulderM.length < 220) {
        const rx = px + (rand() - 0.5) * 7.0;
        const rz = pz + (rand() - 0.5) * 7.0;
        const sub = canPlaceBotanical(rx, rz, 2.0, false);
        if (sub.ok) {
          const rs = 0.7 + rand() * 1.1;
          dummy.position.set(rx, sub.y - 0.1, rz);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.set(rs * 1.2, rs * 0.7, rs);
          dummy.updateMatrix();
          b.boulderM.push(dummy.matrix.clone());
        }
      }
    }
  };

  // Band 1: High-density Inner Quadrants (r = 76..202m, right inside Shot 0 +220m aerial focal zone!)
  populateBand(2200, 76, 202, 0.96);
  // Band 2: High-density Mid Quadrants (r = 232..540m, filling all inter-district gaps in Shot 0!)
  populateBand(4600, 232, 540, 1.08);
  // Band 3: Outer Sanctuary Forest & Mountain Foothills (r = 540..1130m)
  populateBand(7800, 540, 1130, 1.15);

  // Emit 4 Quadrant Botanical Subgroups (fast frustum culling + matched trunk/crown counts)
  for (const q of QUADRANT_KEYS) {
    const b = buckets[q];
    const qGroup = new THREE.Group();
    qGroup.name = `FullMapBotanicalQuadrant_${q}`;

    if (b.sugiM.length > 0) {
      const trunkInst = new THREE.InstancedMesh(sugiParts.trunkGeo, barkMat, b.sugiM.length);
      trunkInst.name = `SugiCedarTrunks_${q}`;
      const crownInst = new THREE.InstancedMesh(sugiParts.crownGeo, sugiLeafMat, b.sugiM.length);
      crownInst.name = `SugiCedarCrowns_${q}`;
      for (let i = 0; i < b.sugiM.length; i++) {
        trunkInst.setMatrixAt(i, b.sugiM[i]);
        crownInst.setMatrixAt(i, b.sugiM[i]);
        crownInst.setColorAt(i, b.sugiC[i]);
      }
      qGroup.add(
        finalizeInstancedMesh(trunkInst, b.sugiM.length),
        finalizeInstancedMesh(crownInst, b.sugiM.length, true),
      );
    }

    if (b.momijiM.length > 0) {
      const trunkInst = new THREE.InstancedMesh(momijiParts.trunkGeo, barkMat, b.momijiM.length);
      trunkInst.name = `MomijiMapleTrunks_${q}`;
      const crownInst = new THREE.InstancedMesh(momijiParts.crownGeo, momijiLeafMat, b.momijiM.length);
      crownInst.name = `MomijiMapleCrowns_${q}`;
      for (let i = 0; i < b.momijiM.length; i++) {
        trunkInst.setMatrixAt(i, b.momijiM[i]);
        crownInst.setMatrixAt(i, b.momijiM[i]);
        crownInst.setColorAt(i, b.momijiC[i]);
      }
      qGroup.add(
        finalizeInstancedMesh(trunkInst, b.momijiM.length),
        finalizeInstancedMesh(crownInst, b.momijiM.length, true),
      );
    }

    if (b.bambooM.length > 0) {
      const culmInst = new THREE.InstancedMesh(bambooGroveParts.culmGeo, bambooCulmMat, b.bambooM.length);
      culmInst.name = `QuadrantBambooCulms_${q}`;
      const bCrownInst = new THREE.InstancedMesh(bambooGroveParts.crownGeo, willowFrondMat, b.bambooM.length);
      bCrownInst.name = `QuadrantBambooCrowns_${q}`;
      for (let i = 0; i < b.bambooM.length; i++) {
        culmInst.setMatrixAt(i, b.bambooM[i]);
        bCrownInst.setMatrixAt(i, b.bambooM[i]);
        bCrownInst.setColorAt(i, b.bambooC[i]);
      }
      qGroup.add(
        finalizeInstancedMesh(culmInst, b.bambooM.length),
        finalizeInstancedMesh(bCrownInst, b.bambooM.length, true),
      );
    }

    if (b.shrubM.length > 0) {
      const shrubLeafInst = new THREE.InstancedMesh(shrubLeafGeo, shrubLeafMat, b.shrubM.length);
      shrubLeafInst.name = `AzaleaHydrangeaMounds_${q}`;
      const shrubBloomInst = new THREE.InstancedMesh(shrubFlowerGeo, shrubFlowerMat, b.shrubM.length);
      shrubBloomInst.name = `AzaleaHydrangeaClusters_${q}`;
      for (let i = 0; i < b.shrubM.length; i++) {
        shrubLeafInst.setMatrixAt(i, b.shrubM[i]);
        shrubBloomInst.setMatrixAt(i, b.shrubM[i]);
        shrubBloomInst.setColorAt(i, b.shrubC[i]);
      }
      qGroup.add(
        finalizeInstancedMesh(shrubLeafInst, b.shrubM.length),
        finalizeInstancedMesh(shrubBloomInst, b.shrubM.length, true),
      );
    }

    if (b.fernM.length > 0) {
      const fernInst = new THREE.InstancedMesh(fernGeo, fernGroundMat, b.fernM.length);
      fernInst.name = `WoodlandGroundFerns_${q}`;
      for (let i = 0; i < b.fernM.length; i++) {
        fernInst.setMatrixAt(i, b.fernM[i]);
        fernInst.setColorAt(i, b.fernC[i]);
      }
      qGroup.add(finalizeInstancedMesh(fernInst, b.fernM.length, true));
    }

    if (b.boulderM.length > 0) {
      const boulderQInst = new THREE.InstancedMesh(
        karesansuiBouldersGeo,
        mossyBoulderMat,
        b.boulderM.length,
      );
      boulderQInst.name = `QuadrantMossyBoulders_${q}`;
      for (let i = 0; i < b.boulderM.length; i++) {
        boulderQInst.setMatrixAt(i, b.boulderM[i]);
      }
      qGroup.add(finalizeInstancedMesh(boulderQInst, b.boulderM.length));
    }

    finalizeStaticTransform(qGroup);
    root.add(qGroup);
  }

  finalizeStaticTransform(root);
  return root;
}
