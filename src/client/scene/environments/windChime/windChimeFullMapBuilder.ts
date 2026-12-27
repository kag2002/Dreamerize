import * as THREE from 'three';
import {
  getWindChimeCanalInfo,
  getWindChimeDiagonalStreamOffset,
  getWindChimeInnerRingRadius,
  getWindChimeOuterRingRadius,
  WIND_CHIME_WATER_LEVEL,
} from '../../shaders/windChimeSanctuaryShader';
import { createNotchedLotusPadGeometry } from '../vietnam/vietnamGeometryHelpers';
import type { WindChimeBuilderContext } from './windChimeBuilderTypes';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';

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

type HalfKey = 'North' | 'South';
const HALF_KEYS: readonly HalfKey[] = ['North', 'South'];

function getHalfKey(z: number): HalfKey {
  return z < 0 ? 'North' : 'South';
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
  if (Math.hypot(x, z) < 76) return true; // Central Plaza, Lotus Pond & 30m Hero Sakura at (0,0,-24)
  if (Math.abs(x) < 16 && z > 18 && z < 84) return true; // Spawn Furin Komichi entrance vista
  if (Math.hypot(x, z + 420) < 112) return true; // Zen Temple 5-Story Pagoda & Shoro Bell Tower
  if (Math.hypot(x - 460, z + 40) < 138) return true; // Cherry Blossom Garden core
  if (Math.hypot(x + 460, z + 40) < 148) return true; // Bamboo Forest & Terraced Stream core
  if (Math.hypot(x, z - 460) < 152) return true; // Grand Serenity Park amphitheater
  // Hero Ukimido floating tea pavilions + radial piers out to outer bank (>=38m clearance)
  if (Math.hypot(x - 84, z - 166) < 38) return true;
  if (Math.hypot(x + 97, z - 191) < 38) return true;
  // Hero Ema Wish Arbors & Bamboo Tea House clearance
  if (Math.hypot(x + 25.5, z - 15.5) < 12) return true;
  if (Math.hypot(x - 56, z - 16) < 13) return true;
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

// ============================================================================
// ARCHITECTURAL GEOMETRY BUILDERS
// ============================================================================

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

    if (style === 'vermilion') {
      const cleat = new THREE.BoxGeometry(width - 0.8, 0.06, 0.14);
      cleat.rotateX(-pitch);
      cleat.translate(0, yMid + 0.13, zMid);
      deckParts.push(cleat);
    }

    for (const sx of [-1, 1]) {
      const girder = new THREE.BoxGeometry(0.42, style === 'granite' ? 0.85 : 0.62, chord + 0.04);
      girder.rotateX(-pitch);
      girder.translate(sx * (halfW - 0.22), yMid - 0.18, zMid);
      structParts.push(girder);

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
        const collar = new THREE.CylinderGeometry(0.16, 0.18, 0.1, 8);
        collar.translate(sx * (halfW - 0.22), py + postH + 0.05, pz);
        const bulb = new THREE.SphereGeometry(0.15, 10, 8);
        bulb.translate(sx * (halfW - 0.22), py + postH + 0.18, pz);
        const tip = new THREE.ConeGeometry(0.11, 0.2, 8);
        tip.translate(sx * (halfW - 0.22), py + postH + 0.36, pz);
        finialParts.push(collar, bulb, tip);
      }
    }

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

function buildToriiGateParts(ctx: WindChimeBuilderContext): {
  frameGeo: THREE.BufferGeometry;
  plinthGeo: THREE.BufferGeometry;
} {
  const frameParts: THREE.BufferGeometry[] = [];
  const plinthParts: THREE.BufferGeometry[] = [];
  const halfSpan = 5.65;

  for (const sx of [-1, 1]) {
    const basePlinth = new THREE.CylinderGeometry(0.62, 0.76, 1.05, 10);
    basePlinth.translate(sx * halfSpan, 0.16, 0);
    const collarPlinth = new THREE.CylinderGeometry(0.46, 0.6, 0.36, 10);
    collarPlinth.translate(sx * halfSpan, 0.84, 0);
    plinthParts.push(basePlinth, collarPlinth);

    const pillar = new THREE.CylinderGeometry(0.3, 0.38, 6.75, 10);
    pillar.rotateZ(sx * 0.028);
    pillar.translate(sx * (halfSpan - 0.1), 3.72, 0);
    frameParts.push(pillar);

    const wedge = new THREE.BoxGeometry(1.05, 0.24, 0.4);
    wedge.translate(sx * (halfSpan - 0.16), 5.8, 0);
    frameParts.push(wedge);
  }

  const nuki = new THREE.BoxGeometry(13.8, 0.32, 0.28);
  nuki.translate(0, 5.75, 0);
  frameParts.push(nuki);

  const shimaki = new THREE.BoxGeometry(14.4, 0.36, 0.36);
  shimaki.translate(0, 6.68, 0);
  frameParts.push(shimaki);

  const kasagi = ctx.createSolidPagodaRoofGeometry(15.8, 0.96, 14.8, 0.56, 0.4, 0.28, 0.22, 6, 2);
  kasagi.translate(0, 6.88, 0);
  plinthParts.push(kasagi);

  const strut = new THREE.BoxGeometry(0.62, 0.94, 0.32);
  strut.translate(0, 6.22, 0);
  frameParts.push(strut);

  return {
    frameGeo: ctx.mergeNormalizedParts(frameParts, true),
    plinthGeo: ctx.mergeNormalizedParts(plinthParts, true),
  };
}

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

    const sidePlate = new THREE.BoxGeometry(0.28, 0.24, halfDepth * 2 + 0.9);
    sidePlate.translate(sx * halfSpan, 4.14, 0);
    parts.push(sidePlate);
  }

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

function buildStoneToroLanternParts(ctx: WindChimeBuilderContext): {
  stoneGeo: THREE.BufferGeometry;
  glowGeo: THREE.BufferGeometry;
} {
  const stoneParts: THREE.BufferGeometry[] = [];
  const plinth = new THREE.CylinderGeometry(0.42, 0.54, 0.48, 6);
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
 * Builds an Arashiyama Kenninji-gaki woven split-bamboo fence bay (5.0m along Z, 1.55m tall)
 * with split staves, horizontal bamboo cross-rails, dark hemp lashings, and grounded posts.
 */
function buildArashiyamaBambooFenceParts(ctx: WindChimeBuilderContext): {
  bambooGeo: THREE.BufferGeometry;
  tieGeo: THREE.BufferGeometry;
} {
  const bambooParts: THREE.BufferGeometry[] = [];
  const tieParts: THREE.BufferGeometry[] = [];
  const bayLen = 5.0;
  const h = 1.55;

  // Vertical split-bamboo staves
  const staveCount = 16;
  for (let i = 0; i < staveCount; i++) {
    const z = -bayLen * 0.5 + (i + 0.5) * (bayLen / staveCount);
    const stave = new THREE.CylinderGeometry(0.055, 0.06, h + 0.25, 5);
    stave.scale(0.55, 1, 1.1);
    stave.translate(0, h * 0.5 - 0.12, z);
    bambooParts.push(stave);
  }

  // Grounded corner/mid bamboo posts & 3 horizontal cross-rails + top coping bamboo
  for (const pz of [-bayLen * 0.5, 0, bayLen * 0.5]) {
    const post = new THREE.CylinderGeometry(0.08, 0.09, h + 0.5, 6);
    post.translate(0, h * 0.5 - 0.2, pz);
    bambooParts.push(post);
  }
  for (const ry of [0.35, 0.92, 1.48]) {
    const rail = new THREE.CylinderGeometry(0.055, 0.055, bayLen + 0.12, 6);
    rail.rotateX(Math.PI * 0.5);
    rail.translate(0.05, ry, 0);
    bambooParts.push(rail);

    // Dark hemp rope lashing knots at each post junction
    for (const pz of [-bayLen * 0.45, 0, bayLen * 0.45]) {
      const knot = new THREE.TorusGeometry(0.085, 0.018, 5, 8);
      knot.rotateY(Math.PI * 0.5);
      knot.translate(0.03, ry, pz);
      tieParts.push(knot);
    }
  }

  return {
    bambooGeo: ctx.mergeNormalizedParts(bambooParts, true),
    tieGeo: ctx.mergeNormalizedParts(tieParts, true),
  };
}

// ============================================================================
// BOTANICAL GEOMETRY BUILDERS (4 SAKURA VARIANTS, BAMBOO CLUMPS, MAPLE, WILLOW,
// NIWAKI, IRIS, TOP-MOSS BOULDERS & 10M-RULE PROPS)
// ============================================================================

/**
 * Builds 4 genuinely distinct Sakura variants (0=Upright, 1=Leaning, 2=Weeping, 3=Sapling)
 * with visible flared roots, multi-level dark cherry boughs, and airy asymmetric blossom clusters.
 */
function buildSakuraVariantParts(
  ctx: WindChimeBuilderContext,
  variant: 0 | 1 | 2 | 3,
): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const trunkParts: THREE.BufferGeometry[] = [];
  const crownParts: THREE.BufferGeometry[] = [];

  if (variant === 0) {
    // Variant 0: Stately Upright Yoshino Sakura (flared roots, 4 spreading limbs, airy layered umbrella)
    const rootFlare = new THREE.CylinderGeometry(0.32, 0.58, 1.2, 7);
    rootFlare.translate(0, 0.25, 0);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.35, 0),
      new THREE.Vector3(0.15, 1.8, -0.1),
      new THREE.Vector3(-0.1, 3.6, 0.15),
      new THREE.Vector3(0.05, 5.2, 0),
    ]);
    trunkParts.push(rootFlare, new THREE.TubeGeometry(trunkCurve, 10, 0.25, 7, false));

    const limbs: Array<[number, number, number, number, number, number]> = [
      [0.0, 3.7, 0.0, -2.6, 5.8, 1.2],
      [0.0, 3.9, 0.0, 2.5, 6.0, -1.0],
      [0.0, 4.2, 0.0, 1.1, 6.6, 2.4],
      [0.0, 4.4, 0.0, -1.3, 6.4, -2.3],
    ];
    for (const [x0, y0, z0, x1, y1, z1] of limbs) {
      const mid = new THREE.Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.55, (z0 + z1) * 0.5);
      const lCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, y0, z0),
        mid,
        new THREE.Vector3(x1, y1, z1),
      ]);
      trunkParts.push(new THREE.TubeGeometry(lCurve, 7, 0.12, 6, false));

      const cluster = ctx.createBotanicalCanopyCardClusterGeometry(4.2, 2.5, y1 + 0.5);
      cluster.translate(x1 * 1.05, 0, z1 * 1.05);
      crownParts.push(cluster);
    }
    const topCluster = ctx.createBotanicalCanopyCardClusterGeometry(5.0, 2.8, 7.2);
    crownParts.push(topCluster);
  } else if (variant === 1) {
    // Variant 1: Romantic Leaning Lakeside Sakura (graceful S-curve overhang)
    const rootFlare = new THREE.CylinderGeometry(0.3, 0.54, 1.1, 7);
    rootFlare.translate(0, 0.2, 0);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.35, 0),
      new THREE.Vector3(0.55, 1.7, 0.1),
      new THREE.Vector3(1.5, 3.6, 0.25),
      new THREE.Vector3(2.45, 5.1, 0.15),
    ]);
    trunkParts.push(rootFlare, new THREE.TubeGeometry(trunkCurve, 10, 0.22, 7, false));

    const boughs: Array<[THREE.Vector3, THREE.Vector3, number]> = [
      [new THREE.Vector3(1.1, 3.0, 0.2), new THREE.Vector3(-1.4, 4.9, 1.4), 3.8],
      [new THREE.Vector3(1.7, 4.0, 0.2), new THREE.Vector3(4.0, 5.3, -0.8), 4.4],
      [new THREE.Vector3(2.2, 4.8, 0.15), new THREE.Vector3(2.9, 6.6, 1.9), 4.1],
      [new THREE.Vector3(2.4, 5.0, 0.15), new THREE.Vector3(1.5, 6.7, -1.8), 3.9],
    ];
    for (const [p0, p1, cw] of boughs) {
      const c = new THREE.CatmullRomCurve3([p0, p0.clone().lerp(p1, 0.5).add(new THREE.Vector3(0, 0.4, 0)), p1]);
      trunkParts.push(new THREE.TubeGeometry(c, 7, 0.11, 6, false));
      const cl = ctx.createBotanicalCanopyCardClusterGeometry(cw, 2.3, p1.y + 0.35);
      cl.translate(p1.x, 0, p1.z);
      crownParts.push(cl);
    }
  } else if (variant === 2) {
    // Variant 2: Shidare-zakura (Weeping Sakura with cascading vertical blossom curtains)
    const rootFlare = new THREE.CylinderGeometry(0.32, 0.56, 1.15, 7);
    rootFlare.translate(0, 0.22, 0);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.35, 0),
      new THREE.Vector3(-0.2, 2.1, 0.12),
      new THREE.Vector3(0.15, 4.4, -0.1),
      new THREE.Vector3(0.0, 6.0, 0),
    ]);
    trunkParts.push(rootFlare, new THREE.TubeGeometry(trunkCurve, 10, 0.23, 7, false));

    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + 0.3;
      const rx = Math.cos(ang) * 2.7;
      const rz = Math.sin(ang) * 2.7;
      const arch = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 4.8, 0),
        new THREE.Vector3(rx * 0.65, 6.1, rz * 0.65),
        new THREE.Vector3(rx * 1.1, 4.7, rz * 1.1),
      ]);
      trunkParts.push(new THREE.TubeGeometry(arch, 8, 0.095, 5, false));

      // Long vertical weeping blossom drapes hanging gracefully down
      const drape = ctx.createBotanicalCanopyCardClusterGeometry(2.8, 4.2, 3.8);
      drape.translate(rx * 1.05, 0, rz * 1.05);
      crownParts.push(drape);
    }
    const domeCap = ctx.createBotanicalCanopyCardClusterGeometry(4.4, 2.4, 6.5);
    crownParts.push(domeCap);
  } else {
    // Variant 3: Young Slender Sakura Sapling (delicate forked branches, airy upper blossom tufts)
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.3, 0),
      new THREE.Vector3(0.1, 1.4, -0.08),
      new THREE.Vector3(-0.12, 2.8, 0.12),
    ]);
    trunkParts.push(new THREE.TubeGeometry(trunkCurve, 8, 0.12, 6, false));

    const twigs: Array<[number, number, number]> = [
      [-1.35, 4.3, 0.75],
      [1.3, 4.5, -0.65],
      [0.25, 4.9, 1.15],
    ];
    for (const [tx, ty, tz] of twigs) {
      const tc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 2.5, 0.08),
        new THREE.Vector3(tx * 0.55, (2.5 + ty) * 0.52, tz * 0.55),
        new THREE.Vector3(tx, ty, tz),
      ]);
      trunkParts.push(new THREE.TubeGeometry(tc, 6, 0.065, 5, false));
      const tuft = ctx.createBotanicalCanopyCardClusterGeometry(2.8, 1.8, ty + 0.25);
      tuft.translate(tx, 0, tz);
      crownParts.push(tuft);
    }
  }

  return {
    trunkGeo: ctx.mergeNormalizedParts(trunkParts, true),
    crownGeo: ctx.mergeNormalizedParts(crownParts, true),
  };
}

/**
 * Builds a natural multi-culm Bamboo Clump (6 or 9 culms, NOT straight rows) with explicit
 * protruding node rings (~35cm spacing) and curved feathery top leaf sprays.
 */
function buildBambooClumpParts(
  ctx: WindChimeBuilderContext,
  culmCount: number,
  seed: number,
): {
  culmGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const rand = ctx.createRng(seed);
  const culmParts: THREE.BufferGeometry[] = [];
  const crownParts: THREE.BufferGeometry[] = [];

  for (let c = 0; c < culmCount; c++) {
    const ang = (c / culmCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    const rad = c === 0 ? 0.15 : 0.35 + rand() * 1.15;
    const ox = Math.cos(ang) * rad;
    const oz = Math.sin(ang) * rad;
    const totalH = 7.2 + rand() * 8.0;
    const mobile = isMobileOrTabletDevice();
    const segs = mobile ? 3 : 8; // crisp node texture on mobile, raised 3D rings on desktop
    const radialSegs = mobile ? 5 : 6;
    const baseR = 0.08 + rand() * 0.045;

    const profile: THREE.Vector2[] = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const y = t * totalH;
      const r = baseR * (1.0 - t * 0.48);
      profile.push(new THREE.Vector2(r, y));
      if (!mobile && s < segs) {
        // Explicit raised bamboo node ring
        profile.push(new THREE.Vector2(r * 1.18, y + 0.05));
        profile.push(new THREE.Vector2(r * 0.98, y + 0.11));
      }
    }
    const stalk = new THREE.LatheGeometry(profile, radialSegs);
    const lean = 0.04 + rand() * 0.10;
    stalk.rotateZ(Math.cos(ang) * lean);
    stalk.rotateX(Math.sin(ang) * lean);
    stalk.translate(ox, -0.25, oz);
    culmParts.push(stalk);

    if (c % 3 === 0) {
      const tipX = ox - Math.cos(ang) * lean * totalH * 0.7;
      const tipZ = oz + Math.sin(ang) * lean * totalH * 0.7;
      const topSpray = ctx.createBotanicalCanopyCardClusterGeometry(3.4, 2.3, totalH * 0.85);
      topSpray.translate(tipX, 0, tipZ);
      crownParts.push(topSpray);
    }
  }

  const midSpray = ctx.createBotanicalCanopyCardClusterGeometry(3.2, 2.0, 5.2 + rand() * 2.6);
  crownParts.push(midSpray);

  return {
    culmGeo: ctx.mergeNormalizedParts(culmParts, true),
    crownGeo: ctx.mergeNormalizedParts(crownParts, true),
  };
}

/**
 * Builds clustered conical bamboo shoots (Takenoko) + cut bamboo stub for bamboo grove floors.
 */
function buildBambooShootClusterGeometry(ctx: WindChimeBuilderContext): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const specs: Array<[number, number, number, number]> = [
    [0, 0, 0.12, 0.65],
    [0.32, 0.22, 0.09, 0.44],
    [-0.28, 0.18, 0.1, 0.52],
    [0.14, -0.34, 0.08, 0.36],
  ];
  for (const [x, z, r, h] of specs) {
    const cone = new THREE.ConeGeometry(r, h, 6);
    cone.translate(x, h * 0.5 - 0.05, z);
    parts.push(cone);
  }
  return ctx.mergeNormalizedParts(parts, true);
}

/**
 * Builds outer horizon-hill Japanese Sugi Cedar (ONLY placed at r > 650m perimeter hills!).
 */
function buildOuterSugiCedarParts(ctx: WindChimeBuilderContext): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const rootFlare = new THREE.CylinderGeometry(0.42, 0.72, 1.4, 7);
  rootFlare.translate(0, 0.3, 0);
  const shaft = new THREE.CylinderGeometry(0.13, 0.44, 12.6, 7);
  shaft.translate(0, 6.4, 0);
  const trunkGeo = ctx.mergeNormalizedParts([rootFlare, shaft], true);

  const tiers: Array<[number, number, number]> = isMobileOrTabletDevice()
    ? [
        [6.8, 4.4, 5.8],
        [5.2, 3.8, 9.4],
        [3.1, 2.8, 12.6],
      ]
    : [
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
 * Builds a spreading multi-limbed Japanese Maple (Momiji) with layered horizontal foliage tiers.
 */
function buildMomijiMapleParts(ctx: WindChimeBuilderContext): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const base = new THREE.CylinderGeometry(0.24, 0.46, 3.3, 7);
  base.translate(0, 1.45, 0);
  const limbA = new THREE.CylinderGeometry(0.11, 0.21, 3.2, 6);
  limbA.rotateZ(0.58);
  limbA.translate(-1.05, 3.6, 0.15);
  const limbB = new THREE.CylinderGeometry(0.11, 0.21, 3.2, 6);
  limbB.rotateZ(-0.54);
  limbB.rotateY(1.25);
  limbB.translate(0.95, 3.7, -0.2);
  const limbC = new THREE.CylinderGeometry(0.09, 0.17, 2.6, 6);
  limbC.rotateX(0.48);
  limbC.translate(0.1, 3.9, 0.85);
  const trunkGeo = ctx.mergeNormalizedParts([base, limbA, limbB, limbC], true);

  const lowPad = ctx.createBotanicalCanopyCardClusterGeometry(7.8, 2.8, 4.7);
  const midPad = ctx.createBotanicalCanopyCardClusterGeometry(6.4, 2.5, 6.1);
  const sidePad = ctx.createBotanicalCanopyCardClusterGeometry(4.6, 2.1, 4.3);
  sidePad.translate(1.5, 0, -0.8);
  const crownGeo = ctx.mergeNormalizedParts([lowPad, midPad, sidePad], true);

  return { trunkGeo, crownGeo };
}

/**
 * Builds a graceful leaning Weeping Lakeside Willow (Yanagi) with fronds draping down to water level.
 */
function buildWeepingWillowParts(ctx: WindChimeBuilderContext): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.4, 0),
    new THREE.Vector3(0.55, 2.2, 0.15),
    new THREE.Vector3(1.55, 4.7, 0.28),
    new THREE.Vector3(2.65, 6.3, 0.22),
  ]);
  const trunkTube = new THREE.TubeGeometry(curve, 12, 0.28, 7, false);
  const bough = new THREE.CylinderGeometry(0.12, 0.2, 3.2, 6);
  bough.rotateZ(0.68);
  bough.translate(0.7, 4.9, -0.5);
  const trunkGeo = ctx.mergeNormalizedParts([trunkTube, bough], true);

  const frondParts: THREE.BufferGeometry[] = [];
  const offsets: Array<[number, number, number, number, number]> = [
    [2.5, 3.6, 0.2, 5.4, 6.2],
    [1.3, 3.5, -0.9, 4.8, 5.8],
    [3.1, 3.1, 0.9, 4.4, 5.6],
    [0.6, 4.8, 0.5, 4.4, 4.6],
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
 * Builds a sculptural cloud-pruned Niwaki Japanese Black Pine for Temple grounds & Karesansui gardens.
 */
function buildNiwakiPineParts(ctx: WindChimeBuilderContext): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
} {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(-0.42, 1.35, 0.22),
    new THREE.Vector3(0.62, 2.75, -0.18),
    new THREE.Vector3(-0.18, 4.05, 0.12),
  ]);
  const stem = new THREE.TubeGeometry(curve, 10, 0.18, 7, false);
  const armL = new THREE.CylinderGeometry(0.07, 0.13, 2.2, 6);
  armL.rotateZ(1.08);
  armL.translate(-1.15, 2.55, 0.18);
  const armR = new THREE.CylinderGeometry(0.07, 0.13, 2.0, 6);
  armR.rotateZ(-1.02);
  armR.translate(1.18, 3.15, -0.18);
  const trunkGeo = ctx.mergeNormalizedParts([stem, armL, armR], true);

  const pad1 = ctx.createBotanicalCanopyCardClusterGeometry(2.8, 0.95, 2.85);
  pad1.translate(-1.7, 0, 0.2);
  const pad2 = ctx.createBotanicalCanopyCardClusterGeometry(2.6, 0.9, 3.45);
  pad2.translate(1.6, 0, -0.2);
  const pad3 = ctx.createBotanicalCanopyCardClusterGeometry(3.1, 1.05, 4.4);
  const crownGeo = ctx.mergeNormalizedParts([pad1, pad2, pad3], true);

  return { trunkGeo, crownGeo };
}

/**
 * Builds an irregular faceted granite boulder with a dedicated upward-facing top moss cap
 * (Detail Spec 2.6: irregular chiseled rock facets + moss ONLY on top upward-facing surfaces).
 */
function buildTopMossBoulderParts(seedOffset: number): {
  rockGeo: THREE.BufferGeometry;
  mossGeo: THREE.BufferGeometry;
} {
  const displace = (geo: THREE.BufferGeometry, yBias = 0) => {
    const pos = geo.attributes.position;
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
        0.24 * Math.sin(nx * 4.5 + seedOffset) * Math.cos(nz * 4.1 - seedOffset * 0.7) +
        0.15 * Math.cos((ny + nx) * 6.8 + seedOffset);
      pos.setXYZ(i, vx * disp * 1.28, vy * disp * 0.68 + yBias, vz * disp * 1.08);
    }
    geo.computeVertexNormals();
  };

  const rockGeo = new THREE.IcosahedronGeometry(1.0, 2);
  displace(rockGeo, 0);

  // Upward-facing moss cap hugging the top 36% of the boulder crown
  const mossGeo = new THREE.SphereGeometry(1.025, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.36);
  displace(mossGeo, 0.03);

  return { rockGeo, mossGeo };
}

/**
 * Builds waterfront Iris (Hanashōbu) clump: sword-shaped vertical emerald leaves + purple/white blooms.
 */
function buildWaterfrontIrisParts(ctx: WindChimeBuilderContext): {
  bladeGeo: THREE.BufferGeometry;
  bloomGeo: THREE.BufferGeometry;
} {
  const bladeParts: THREE.BufferGeometry[] = [];
  const bloomParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const h = 0.72 + (i % 3) * 0.16;
    const blade = new THREE.PlaneGeometry(0.11, h);
    blade.rotateX(0.14 + (i % 2) * 0.08);
    blade.rotateY(ang);
    blade.translate(Math.cos(ang) * 0.18, h * 0.45, Math.sin(ang) * 0.18);
    bladeParts.push(blade);

    if (i % 2 === 0) {
      const bloom = new THREE.ConeGeometry(0.14, 0.18, 5);
      bloom.rotateX(Math.PI);
      bloom.translate(Math.cos(ang) * 0.24, h * 0.94, Math.sin(ang) * 0.24);
      bloomParts.push(bloom);
    }
  }
  return {
    bladeGeo: ctx.mergeNormalizedParts(bladeParts, true),
    bloomGeo: ctx.mergeNormalizedParts(bloomParts, true),
  };
}

/**
 * Builds a staggered 3-stone irregular `tobi-ishi` stepping stone cluster (zero square grids!).
 */
function buildTobiIshiClusterGeometry(ctx: WindChimeBuilderContext): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stones: Array<[number, number, number, number]> = [
    [0, 0, 0.56, 0.1],
    [0.85, 1.05, 0.46, 0.7],
    [-0.55, 2.05, 0.52, 1.3],
  ];
  for (const [sx, sz, rad, rot] of stones) {
    const slab = new THREE.CylinderGeometry(rad * 0.92, rad * 1.04, 0.16, 7);
    const pos = slab.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const a = Math.atan2(vz, vx);
      const wobble = 1.0 + 0.16 * Math.sin(a * 3.0 + rot * 4.0) + 0.08 * Math.cos(a * 5.0);
      pos.setX(i, vx * wobble * 1.15);
      pos.setZ(i, vz * wobble * 0.88);
    }
    slab.computeVertexNormals();
    slab.rotateY(rot);
    slab.translate(sx, 0.03, sz);
    parts.push(slab);
  }
  return ctx.mergeNormalizedParts(parts, true);
}

/**
 * Builds a lush 3D multi-blade grass tuft cluster for organic path borders & ground detail.
 */
function build3DGrassTuftGeometry(ctx: WindChimeBuilderContext): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + (i % 2) * 0.2;
    const h = 0.34 + (i % 3) * 0.11;
    const blade = new THREE.PlaneGeometry(0.28, h);
    blade.rotateX(0.22);
    blade.rotateY(ang);
    blade.translate(Math.cos(ang) * 0.18, h * 0.42, Math.sin(ang) * 0.18);
    parts.push(blade);
  }
  return ctx.mergeNormalizedParts(parts, true);
}

/**
 * Builds a ground-hugging cluster of 14 delicate fallen sakura petals / maple leaves.
 */
function buildFallenPetalDriftGeometry(ctx: WindChimeBuilderContext): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const ang = i * 2.39996;
    const r = 0.3 + Math.sqrt(i / 14) * 2.5;
    const petal = new THREE.PlaneGeometry(0.16, 0.12);
    petal.rotateX(-Math.PI * 0.5 + ((i % 3) - 1) * 0.08);
    petal.rotateY(ang);
    petal.translate(Math.cos(ang) * r, 0.045, Math.sin(ang) * r);
    parts.push(petal);
  }
  return ctx.mergeNormalizedParts(parts, true);
}

/**
 * Builds a rustic Japanese slatted cedar garden bench with stone foot pads.
 */
function buildRusticBenchParts(ctx: WindChimeBuilderContext): {
  woodGeo: THREE.BufferGeometry;
  stoneGeo: THREE.BufferGeometry;
} {
  const woodParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];

  for (const sz of [-0.18, 0, 0.18]) {
    const slat = new THREE.BoxGeometry(2.35, 0.08, 0.14);
    slat.translate(0, 0.52, sz);
    woodParts.push(slat);
  }
  for (const sx of [-0.88, 0.88]) {
    const leg = new THREE.BoxGeometry(0.14, 0.48, 0.48);
    leg.translate(sx, 0.26, 0);
    woodParts.push(leg);

    const footPad = new THREE.BoxGeometry(0.28, 0.14, 0.6);
    footPad.translate(sx, 0.02, 0);
    stoneParts.push(footPad);
  }
  const stretcher = new THREE.BoxGeometry(1.75, 0.09, 0.09);
  stretcher.translate(0, 0.24, 0);
  woodParts.push(stretcher);

  return {
    woodGeo: ctx.mergeNormalizedParts(woodParts, true),
    stoneGeo: ctx.mergeNormalizedParts(stoneParts, true),
  };
}

/**
 * Builds a carved granite Japanese Michishirube path guidepost / stone marker.
 */
function buildStoneMarkerGeometry(ctx: WindChimeBuilderContext): THREE.BufferGeometry {
  const plinth = new THREE.BoxGeometry(0.56, 0.34, 0.56);
  plinth.translate(0, 0.06, 0);
  const shaft = new THREE.BoxGeometry(0.32, 1.25, 0.32);
  shaft.translate(0, 0.82, 0);
  const cap = new THREE.ConeGeometry(0.26, 0.22, 4);
  cap.rotateY(Math.PI * 0.25);
  cap.translate(0, 1.54, 0);
  return ctx.mergeNormalizedParts([plinth, shaft, cap], true);
}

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

// ============================================================================
// MAIN FULL-MAP BUILDER
// ============================================================================

/**
 * Builds the Wave 1 Golden Hour interlocking 3000m × 3000m WindChimeSanctuary landscape:
 * - Authentic Japanese garden palette (35% Sakura pink, 30% bright moss & vibrant emerald bamboo,
 *   10% crimson Momiji maple & vermilion, 10% warm gold/brass, 15% pale stone & mist;
 *   dark Sugi pines pushed strictly to outer horizon hills r > 650m).
 * - 4 distinct Sakura variants (upright, leaning, weeping, sapling), multi-culm Bamboo clumps
 *   with node rings + shoots + Arashiyama woven fences, Maple/Willow/Niwaki pines, sweeping
 *   Hydrangea/Azalea/Iris beds, 18 arched Taiko-bashi bridges, and 10m-rule pathside details.
 */
export function buildWindChimeFullMapLandscape(ctx: WindChimeBuilderContext): THREE.Group {
  const root = new THREE.Group();
  root.name = 'WindChimeFullMapLandscape';
  const rand = ctx.createRng(ctx.seed + 77101);
  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();

  // Shared PBR Materials
  const vermilionMat = new THREE.MeshStandardMaterial({
    color: '#c23526',
    normalMap: ctx.timberPbr.normalMap,
    roughnessMap: ctx.timberPbr.roughnessMap,
    roughness: 0.46,
  });
  const graniteMat = new THREE.MeshStandardMaterial({
    color: '#9b9c95',
    map: ctx.stonePbr.map,
    normalMap: ctx.stonePbr.normalMap,
    roughnessMap: ctx.stonePbr.roughnessMap,
    roughness: 0.85,
  });
  const darkSlateMat = new THREE.MeshStandardMaterial({
    color: '#2e3640',
    map: ctx.roofPbr.map,
    normalMap: ctx.roofPbr.normalMap,
    roughness: 0.72,
  });
  const cedarTimberMat = new THREE.MeshStandardMaterial({
    color: '#825739',
    map: ctx.timberPbr.map,
    normalMap: ctx.timberPbr.normalMap,
    roughnessMap: ctx.timberPbr.roughnessMap,
    roughness: 0.68,
  });
  const weatheredDeckMat = new THREE.MeshStandardMaterial({
    color: '#a67b52',
    map: ctx.timberPbr.map,
    normalMap: ctx.timberPbr.normalMap,
    roughness: 0.74,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#e5c15c',
    map: ctx.texPack.bronzePagoda.map,
    bumpMap: ctx.texPack.bronzePagoda.bumpMap,
    metalness: 0.86,
    roughness: 0.2,
  });
  const toroGlowMat = new THREE.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: '#ffaa3c',
    emissiveIntensity: 1.15,
    roughness: 0.42,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: '#5a3b2c',
    map: ctx.barkPbr.map,
    normalMap: ctx.barkPbr.normalMap,
    roughnessMap: ctx.barkPbr.roughnessMap,
    roughness: 0.88,
  });
  const sakuraBarkMat = new THREE.MeshStandardMaterial({
    color: '#735b52',
    map: ctx.texPack.sakuraBark.map,
    normalMap: ctx.texPack.sakuraBark.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: ctx.texPack.sakuraBark.roughnessMap,
    roughness: 0.9,
  });
  const sakuraBlossomMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.sakuraBlossomSpray,
    alphaTest: 0.33,
    side: THREE.DoubleSide,
    emissive: '#4d1f2b',
    emissiveIntensity: 0.16,
    roughness: 0.64,
  });
  sakuraBlossomMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      float sssMask = smoothstep(0.18, 0.82, gl_FragColor.r);
      gl_FragColor.rgb += vec3(0.28, 0.12, 0.14) * sssMask;
      #include <dithering_fragment>
      `,
    );
  };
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
    emissive: '#38120a',
    emissiveIntensity: 0.12,
    roughness: 0.72,
  });
  const willowFrondMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.bambooLeafSpray,
    alphaTest: 0.26,
    side: THREE.DoubleSide,
    roughness: 0.72,
  });
  const shrubLeafMat = new THREE.MeshStandardMaterial({
    color: '#467d3d',
    map: ctx.botanicalLeafTex,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  const shrubFlowerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.sakuraBlossomSpray,
    alphaTest: 0.26,
    side: THREE.DoubleSide,
    roughness: 0.68,
  });
  const fernGroundMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.bambooLeafSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });
  const mossCapMat = new THREE.MeshStandardMaterial({
    color: '#427b3a',
    roughness: 0.92,
  });
  const gravelBedMat = new THREE.MeshStandardMaterial({
    color: '#e2dfd7',
    bumpMap: ctx.texPack.furinIron.bumpMap,
    bumpScale: 0.025,
    roughness: 0.95,
  });
  const lotusPadMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.lotusPad.map,
    bumpMap: ctx.texPack.lotusPad.bumpMap,
    bumpScale: 0.02,
    roughness: 0.5,
  });
  const bambooCulmMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.bambooCulm.map,
    bumpMap: ctx.texPack.bambooCulm.bumpMap,
    bumpScale: 0.03,
    roughnessMap: ctx.texPack.bambooCulm.roughnessMap,
    roughness: 0.36,
  });
  const bambooFenceMat = new THREE.MeshStandardMaterial({
    color: '#c9b47a',
    map: ctx.texPack.bambooCulm.map,
    bumpMap: ctx.texPack.bambooCulm.bumpMap,
    roughness: 0.56,
  });
  const hempTieMat = new THREE.MeshStandardMaterial({
    color: '#231e18',
    roughness: 0.9,
  });
  const irisBladeMat = new THREE.MeshStandardMaterial({
    color: '#3f843a',
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  const irisBloomMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    side: THREE.DoubleSide,
    roughness: 0.55,
  });
  const grassTuftMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.bambooLeafSpray,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });
  const fallenPetalMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    side: THREE.DoubleSide,
    roughness: 0.72,
  });

  // Shared top-moss faceted boulder geometry pair
  const boulderParts = buildTopMossBoulderParts(4.2);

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

  const computeBridgeBankY = (b: WindChimeBridgeSpec): number => {
    const fwdX = Math.sin(b.yaw);
    const fwdZ = Math.cos(b.yaw);
    const halfS = b.span * 0.5;
    const y1 = ctx.getHeight(b.x + fwdX * halfS, b.z + fwdZ * halfS);
    const y2 = ctx.getHeight(b.x - fwdX * halfS, b.z - fwdZ * halfS);
    return Math.max(ctx.waterLevel + 0.72, Math.max(y1, y2) + 0.04);
  };

  const vermStructInst = new THREE.InstancedMesh(vermBridgeParts.structureGeo, vermilionMat, vermBridges.length);
  vermStructInst.name = 'VermilionTaikoBashiFrames';
  const vermDeckInst = new THREE.InstancedMesh(vermBridgeParts.deckGeo, weatheredDeckMat, vermBridges.length);
  vermDeckInst.name = 'VermilionTaikoBashiDecks';
  const vermFinialInst = new THREE.InstancedMesh(vermBridgeParts.finialGeo, brassMat, vermBridges.length);
  vermFinialInst.name = 'VermilionTaikoBashiFinials';

  vermBridges.forEach((b, idx) => {
    dummy.position.set(b.x, computeBridgeBankY(b), b.z);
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

  const granStructInst = new THREE.InstancedMesh(granBridgeParts.structureGeo, graniteMat, granBridges.length);
  granStructInst.name = 'GraniteTaikoBashiFrames';
  const granDeckInst = new THREE.InstancedMesh(granBridgeParts.deckGeo, graniteMat, granBridges.length);
  granDeckInst.name = 'GraniteTaikoBashiDecks';
  const granFinialInst = new THREE.InstancedMesh(granBridgeParts.finialGeo, brassMat, granBridges.length);
  granFinialInst.name = 'GraniteTaikoBashiFinials';

  granBridges.forEach((b, idx) => {
    dummy.position.set(b.x, computeBridgeBankY(b), b.z);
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

  // 4 Granite Stone-Slab Causeways where r=280m Inner Ring crosses 4 diagonal streams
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
  // 2. 4 Grand Wind-Chime Avenues + 3 Ring Promenades + Woven Arashiyama Fences
  // -------------------------------------------------------------------------
  const avenuesGroup = new THREE.Group();
  avenuesGroup.name = 'FullMapFurinAvenuesAndPromenades';

  const toriiParts = buildToriiGateParts(ctx);
  const pergolaParts = buildPergolaBayParts(ctx);
  const lanternParts = buildStoneToroLanternParts(ctx);
  const arashiyamaFenceParts = buildArashiyamaBambooFenceParts(ctx);
  const curbGeo = new THREE.BoxGeometry(0.55, 0.24, 5.4);
  curbGeo.translate(0, 0.06, 0);

  const toriiMats: THREE.Matrix4[] = [];
  const pergolaMats: THREE.Matrix4[] = [];
  const lanternMats: THREE.Matrix4[] = [];
  const curbMats: THREE.Matrix4[] = [];
  const fenceMats: THREE.Matrix4[] = [];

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

  let stepCounter = 0;
  for (let d = 122; d <= 955; d += 12.5) {
    stepCounter++;
    const isInner = d < 360;
    const isOuter = d > 550;
    if (!isInner && !isOuter) continue;

    // North Avenue: leave z = -268..-395 clear for @hero-craft's Fushimi Inari Torii Tunnel
    if ((!isInner || stepCounter % 2 === 0) && (d < 268 || d > 395)) {
      tryPlaceArchOrPergola(0, -d, 0, isInner ? true : stepCounter % 3 !== 0, stepCounter % 2 === 0);
    }
    // South Avenue
    if (!isInner || stepCounter % 2 === 0) {
      tryPlaceArchOrPergola(0, d, 0, isInner ? true : stepCounter % 4 === 0, stepCounter % 2 === 1);
    }
    // East Avenue
    if (!isInner || stepCounter % 2 === 0) {
      tryPlaceArchOrPergola(d, -40, Math.PI * 0.5, isInner ? true : stepCounter % 3 === 0, stepCounter % 2 === 0);
    }
    // West Avenue (Bamboo path)
    if (!isInner || stepCounter % 2 === 0) {
      tryPlaceArchOrPergola(-d, -40, Math.PI * 0.5, isInner ? true : stepCounter % 5 === 0, stepCounter % 2 === 1);
    }
  }

  // Woven Arashiyama Bamboo Fences lining both sides of the West Bamboo Avenue
  for (let bx = -115; bx >= -720; bx -= 5.2) {
    if (bx < -348 && bx > -575) continue;
    if (isNearBridge(bx, -40, 8.0)) continue;
    const cInfo = getWindChimeCanalInfo(bx, -40);
    if (cInfo.canalMask > 0.02 || cInfo.bankMask > 0.4) continue;
    for (const side of [-1, 1]) {
      const fz = -40 + side * 7.6;
      const fy = ctx.getHeight(bx, fz);
      if (fy < ctx.waterLevel + 0.3) continue;
      dummy.position.set(bx, fy - 0.04, fz);
      dummy.rotation.set(0, Math.PI * 0.5, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      fenceMats.push(dummy.matrix.clone());
    }
  }

  // Inner Ring Promenade (r = 280m around (0, -20))
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.26;
    tryPlaceArchOrPergola(Math.cos(a) * 280, -20 + Math.sin(a) * 280, -a, true, true);
  }
  // Mid-Outer Ring Promenade (r = 635m around (0, 0))
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2 + 0.19;
    tryPlaceArchOrPergola(Math.cos(a) * 635, Math.sin(a) * 635, -a, true, true);
  }
  // Outer Grand Circular Ring Promenade (r = 855m around (0, 0))
  const outerPromCount = Math.round((2 * Math.PI * 855) / 17.5);
  for (let i = 0; i < outerPromCount; i++) {
    const a = (i / outerPromCount) * Math.PI * 2;
    tryPlaceArchOrPergola(Math.cos(a) * 855, Math.sin(a) * 855, -a, i % 2 === 0, i % 2 === 0);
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
        if (ly > ctx.waterLevel + 0.2) {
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
    for (let i = 0; i < curbMats.length; i++) curbInst.setMatrixAt(i, curbMats[i]);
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

  if (fenceMats.length > 0) {
    const fenceBambooInst = new THREE.InstancedMesh(arashiyamaFenceParts.bambooGeo, bambooFenceMat, fenceMats.length);
    fenceBambooInst.name = 'ArashiyamaBambooFences';
    const fenceTieInst = new THREE.InstancedMesh(arashiyamaFenceParts.tieGeo, hempTieMat, fenceMats.length);
    fenceTieInst.name = 'ArashiyamaFenceHempTies';
    for (let i = 0; i < fenceMats.length; i++) {
      fenceBambooInst.setMatrixAt(i, fenceMats[i]);
      fenceTieInst.setMatrixAt(i, fenceMats[i]);
    }
    avenuesGroup.add(
      finalizeInstancedMesh(fenceBambooInst, fenceMats.length),
      finalizeInstancedMesh(fenceTieInst, fenceMats.length),
    );
  }

  finalizeStaticTransform(avenuesGroup);
  root.add(avenuesGroup);

  // -------------------------------------------------------------------------
  // 3. 8 Mossy Karesansui Zen Rock Gardens + Temple Perimeter Cloud-Pruned Niwaki Pines
  // -------------------------------------------------------------------------
  const karesansuiSpecs = getKaresansuiGardenSpecs(ctx);
  const karesansuiGroup = new THREE.Group();
  karesansuiGroup.name = 'FullMapKaresansuiRockGardens';

  const niwakiParts = buildNiwakiPineParts(ctx);
  const gravelParts: THREE.BufferGeometry[] = [];
  const frameCurbParts: THREE.BufferGeometry[] = [];
  const karesansuiBoulderMats: THREE.Matrix4[] = [];
  const niwakiMats: THREE.Matrix4[] = [];

  for (let g = 0; g < karesansuiSpecs.length; g++) {
    const spec = karesansuiSpecs[g];
    const gy = ctx.getHeight(spec.x, spec.z);

    const bed = new THREE.PlaneGeometry(spec.width, spec.depth, 24, 16);
    bed.rotateX(-Math.PI / 2);
    const bPos = bed.attributes.position;
    for (let v = 0; v < bPos.count; v++) {
      const lx = bPos.getX(v);
      const lz = bPos.getZ(v);
      const ripple = 0.04 * Math.sin(lx * 2.4) + 0.028 * Math.cos(Math.hypot(lx, lz) * 3.1);
      bPos.setY(v, 0.16 + ripple);
    }
    bed.computeVertexNormals();
    bed.rotateY(spec.yaw);
    bed.translate(spec.x, gy, spec.z);
    gravelParts.push(bed);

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

  // Sculpted Cloud-Pruned Niwaki Bonsai Pines framing the Zen Temple Grounds (0, -420)
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2 + 0.12;
    const rad = 114 + (i % 3) * 12;
    const tx = Math.cos(ang) * rad;
    const tz = -420 + Math.sin(ang) * rad;
    if (Math.abs(tx) < 15) continue;
    const cInfo = getWindChimeCanalInfo(tx, tz);
    if (cInfo.canalMask > 0.01) continue;
    const ty = ctx.getHeight(tx, tz);
    if (ty < ctx.waterLevel + 0.5) continue;
    dummy.position.set(tx, ty - 0.08, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(1.0 + rand() * 0.45);
    dummy.updateMatrix();
    niwakiMats.push(dummy.matrix.clone());
  }

  const gravelMesh = new THREE.Mesh(ctx.mergeNormalizedParts(gravelParts, true), gravelBedMat);
  gravelMesh.name = 'KaresansuiRakedGravelBeds';
  finalizeStaticTransform(gravelMesh);
  karesansuiGroup.add(gravelMesh);

  const frameMesh = new THREE.Mesh(ctx.mergeNormalizedParts(frameCurbParts, true), graniteMat);
  frameMesh.name = 'KaresansuiStoneFrames';
  finalizeStaticTransform(frameMesh);
  karesansuiGroup.add(frameMesh);

  const boulderRockInst = new THREE.InstancedMesh(boulderParts.rockGeo, graniteMat, karesansuiBoulderMats.length);
  boulderRockInst.name = 'KaresansuiGraniteBoulders';
  const boulderMossInst = new THREE.InstancedMesh(boulderParts.mossGeo, mossCapMat, karesansuiBoulderMats.length);
  boulderMossInst.name = 'KaresansuiBoulderMossCaps';
  for (let i = 0; i < karesansuiBoulderMats.length; i++) {
    boulderRockInst.setMatrixAt(i, karesansuiBoulderMats[i]);
    boulderMossInst.setMatrixAt(i, karesansuiBoulderMats[i]);
  }
  karesansuiGroup.add(
    finalizeInstancedMesh(boulderRockInst, karesansuiBoulderMats.length),
    finalizeInstancedMesh(boulderMossInst, karesansuiBoulderMats.length),
  );

  const niwakiTrunkInst = new THREE.InstancedMesh(niwakiParts.trunkGeo, barkMat, niwakiMats.length);
  niwakiTrunkInst.name = 'TempleAndKaresansuiNiwakiTrunks';
  const niwakiCrownInst = new THREE.InstancedMesh(niwakiParts.crownGeo, sugiLeafMat, niwakiMats.length);
  niwakiCrownInst.name = 'TempleAndKaresansuiNiwakiCrowns';
  const niwakiGreen = new THREE.Color('#346836');
  for (let i = 0; i < niwakiMats.length; i++) {
    niwakiTrunkInst.setMatrixAt(i, niwakiMats[i]);
    niwakiCrownInst.setMatrixAt(i, niwakiMats[i]);
    niwakiCrownInst.setColorAt(i, niwakiGreen);
  }
  karesansuiGroup.add(
    finalizeInstancedMesh(niwakiTrunkInst, niwakiMats.length),
    finalizeInstancedMesh(niwakiCrownInst, niwakiMats.length, true),
  );

  finalizeStaticTransform(karesansuiGroup);
  root.add(karesansuiGroup);

  // -------------------------------------------------------------------------
  // 4. Canal Shoreline Top-Moss Boulders, Weeping Willows, Waterfront Iris & Lotus Pads
  // -------------------------------------------------------------------------
  const waterwaysGroup = new THREE.Group();
  waterwaysGroup.name = 'FullMapCanalEdgesAndWillows';

  const willowParts = buildWeepingWillowParts(ctx);
  const irisParts = buildWaterfrontIrisParts(ctx);

  const canalBoulderMats: THREE.Matrix4[] = [];
  const lotusPadMats: THREE.Matrix4[] = [];
  const willowMats: THREE.Matrix4[] = [];
  const willowColors: THREE.Color[] = [];
  const irisMats: THREE.Matrix4[] = [];
  const irisColors: THREE.Color[] = [];

  const willowPalette = [
    new THREE.Color('#78b85e'),
    new THREE.Color('#8ac46e'),
    new THREE.Color('#64a24e'),
  ];
  const irisPalette = [
    new THREE.Color('#6f52bc'), // Royal Japanese Iris purple
    new THREE.Color('#977ce4'), // Soft violet-lavender
    new THREE.Color('#f4f2fc'), // Pure white Hanashōbu
    new THREE.Color('#5a68cc'), // Deep indigo iris
  ];

  for (let i = 0; i < 2800; i++) {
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

    // Strict Spec: canalMask === 0 (here < 0.005) and ty >= waterLevel + 0.5 for willows!
    if (cInfo.canalMask < 0.005 && cInfo.bankMask < 0.42 && cy >= ctx.waterLevel + 0.5 && cy < 2.5) {
      if (willowMats.length < 340 && rand() < 0.34) {
        const s = 0.9 + rand() * 0.52;
        dummy.position.set(cx, cy - 0.14, cz);
        dummy.rotation.set(0, -faceAngle + (rand() - 0.5) * 0.35, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        willowMats.push(dummy.matrix.clone());
        willowColors.push(willowPalette[willowMats.length % willowPalette.length]);
      } else if (canalBoulderMats.length < 1100 && rand() < 0.55) {
        const rs = 0.65 + rand() * 1.15;
        dummy.position.set(cx, cy - 0.14, cz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.set(rs * 1.18, rs * 0.72, rs);
        dummy.updateMatrix();
        canalBoulderMats.push(dummy.matrix.clone());
      } else if (irisMats.length < 950) {
        // Broad sweeping waterfront Iris beds along moist banks
        const s = 0.95 + rand() * 0.65;
        dummy.position.set(cx, cy - 0.04, cz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        irisMats.push(dummy.matrix.clone());
        irisColors.push(irisPalette[Math.floor(rand() * irisPalette.length)]);
      }
    } else if (cInfo.canalMask < 0.04 && cy >= ctx.waterLevel + 0.16 && cy < 1.2) {
      if (irisMats.length < 950 && rand() < 0.52) {
        dummy.position.set(cx, cy - 0.04, cz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(0.95 + rand() * 0.55);
        dummy.updateMatrix();
        irisMats.push(dummy.matrix.clone());
        irisColors.push(irisPalette[Math.floor(rand() * irisPalette.length)]);
      } else if (canalBoulderMats.length < 1100) {
        const rs = 0.6 + rand() * 0.95;
        dummy.position.set(cx, cy - 0.1, cz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.set(rs * 1.25, rs * 0.65, rs);
        dummy.updateMatrix();
        canalBoulderMats.push(dummy.matrix.clone());
      }
    }
  }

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
    const cbRockInst = new THREE.InstancedMesh(boulderParts.rockGeo, graniteMat, canalBoulderMats.length);
    cbRockInst.name = 'CanalBankGraniteBoulders';
    const cbMossInst = new THREE.InstancedMesh(boulderParts.mossGeo, mossCapMat, canalBoulderMats.length);
    cbMossInst.name = 'CanalBankBoulderMossCaps';
    for (let i = 0; i < canalBoulderMats.length; i++) {
      cbRockInst.setMatrixAt(i, canalBoulderMats[i]);
      cbMossInst.setMatrixAt(i, canalBoulderMats[i]);
    }
    waterwaysGroup.add(
      finalizeInstancedMesh(cbRockInst, canalBoulderMats.length),
      finalizeInstancedMesh(cbMossInst, canalBoulderMats.length),
    );
  }

  if (irisMats.length > 0) {
    const irisBladeInst = new THREE.InstancedMesh(irisParts.bladeGeo, irisBladeMat, irisMats.length);
    irisBladeInst.name = 'WaterfrontIrisBlades';
    const irisBloomInst = new THREE.InstancedMesh(irisParts.bloomGeo, irisBloomMat, irisMats.length);
    irisBloomInst.name = 'WaterfrontIrisBlooms';
    for (let i = 0; i < irisMats.length; i++) {
      irisBladeInst.setMatrixAt(i, irisMats[i]);
      irisBloomInst.setMatrixAt(i, irisMats[i]);
      irisBloomInst.setColorAt(i, irisColors[i]);
    }
    waterwaysGroup.add(
      finalizeInstancedMesh(irisBladeInst, irisMats.length),
      finalizeInstancedMesh(irisBloomInst, irisMats.length, true),
    );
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
  // 5. 10-Meter Detail Rule Layer Along ALL Main Paths & Plaza Edges
  //    (Tobi-ishi stepping stones, 3D grass tufts, fallen petal/leaf drifts,
  //     rustic cedar benches, and carved granite stone markers)
  // -------------------------------------------------------------------------
  const pathDetailsGroup = new THREE.Group();
  pathDetailsGroup.name = 'FullMapPathsideDetails10m';

  const tobiIshiGeo = buildTobiIshiClusterGeometry(ctx);
  const grassTuftGeo = build3DGrassTuftGeometry(ctx);
  const fallenPetalGeo = buildFallenPetalDriftGeometry(ctx);
  const benchParts = buildRusticBenchParts(ctx);
  const stoneMarkerGeo = buildStoneMarkerGeometry(ctx);

  const tobiMats: THREE.Matrix4[] = [];
  const grassMats: THREE.Matrix4[] = [];
  const grassCols: THREE.Color[] = [];
  const petalDriftMats: THREE.Matrix4[] = [];
  const petalDriftCols: THREE.Color[] = [];
  const benchMats: THREE.Matrix4[] = [];
  const markerMats: THREE.Matrix4[] = [];

  const grassPalette = [
    new THREE.Color('#4f8f3e'),
    new THREE.Color('#66a64c'),
    new THREE.Color('#3e7c36'),
  ];
  const sakuraDriftColor = new THREE.Color('#ffd4e4');
  const mapleDriftColor = new THREE.Color('#cf4c2e');

  const addPathsideAnchor = (x: number, z: number, yaw: number, idx: number, isSakuraBias: boolean) => {
    if (isInsideExistingDistrictCore(x, z)) return;
    if (isInBambooStreamOrSouthPond(x, z)) return;
    if (isNearBridge(x, z, 7.0)) return;
    const cInfo = getWindChimeCanalInfo(x, z);
    if (cInfo.canalMask > 0.01 || cInfo.bankMask > 0.45) return;

    const perpX = Math.cos(yaw);
    const perpZ = -Math.sin(yaw);

    for (const side of [-1, 1]) {
      // 3D grass tufts hugging path edge organically (soft turf encroachment)
      const gx = x + perpX * side * (6.2 + rand() * 1.4);
      const gz = z + perpZ * side * (6.2 + rand() * 1.4);
      const gy = ctx.getHeight(gx, gz);
      if (gy >= ctx.waterLevel + 0.3 && grassMats.length < 2400) {
        dummy.position.set(gx, gy - 0.04, gz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(0.9 + rand() * 0.7);
        dummy.updateMatrix();
        grassMats.push(dummy.matrix.clone());
        grassCols.push(grassPalette[grassMats.length % grassPalette.length]);
      }

      // Fallen sakura petal / maple leaf drift along verge
      if ((idx + side) % 2 === 0 && petalDriftMats.length < 1800) {
        const px = x + perpX * side * (5.4 + rand() * 3.2);
        const pz = z + perpZ * side * (5.4 + rand() * 3.2);
        const py = ctx.getHeight(px, pz);
        if (py >= ctx.waterLevel + 0.3) {
          dummy.position.set(px, py + 0.01, pz);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.setScalar(0.85 + rand() * 0.55);
          dummy.updateMatrix();
          petalDriftMats.push(dummy.matrix.clone());
          petalDriftCols.push(isSakuraBias || rand() < 0.72 ? sakuraDriftColor : mapleDriftColor);
        }
      }
    }

    // Alternating staggered tobi-ishi garden turnouts, rustic cedar benches & carved stone markers
    const side = idx % 2 === 0 ? 1 : -1;
    const ox = x + perpX * side * 8.4;
    const oz = z + perpZ * side * 8.4;
    const oy = ctx.getHeight(ox, oz);
    if (oy < ctx.waterLevel + 0.45) return;

    if (idx % 3 === 0 && tobiMats.length < 620) {
      dummy.position.set(ox, oy, oz);
      dummy.rotation.set(0, yaw + (rand() - 0.5) * 0.4, 0);
      dummy.scale.setScalar(0.9 + rand() * 0.28);
      dummy.updateMatrix();
      tobiMats.push(dummy.matrix.clone());
    } else if (idx % 5 === 1 && benchMats.length < 220) {
      dummy.position.set(ox, oy, oz);
      dummy.rotation.set(0, yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5), 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      benchMats.push(dummy.matrix.clone());
    } else if (idx % 7 === 2 && markerMats.length < 180) {
      dummy.position.set(ox, oy - 0.04, oz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(0.95 + rand() * 0.25);
      dummy.updateMatrix();
      markerMats.push(dummy.matrix.clone());
    }
  };

  // Sample every ~9m along all 4 Cardinal Avenues + 3 Ring Promenades + Plaza perimeter
  let pIdx = 0;
  for (let d = 82; d <= 940; d += 9.5) {
    pIdx++;
    addPathsideAnchor(0, -d, 0, pIdx, false);
    addPathsideAnchor(0, d, 0, pIdx + 1, true);
    addPathsideAnchor(d, -40, Math.PI * 0.5, pIdx + 2, true);
    addPathsideAnchor(-d, -40, Math.PI * 0.5, pIdx + 3, false);
  }
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * Math.PI * 2;
    addPathsideAnchor(Math.cos(a) * 280, -20 + Math.sin(a) * 280, -a, i, true);
  }
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    addPathsideAnchor(Math.cos(a) * 635, Math.sin(a) * 635, -a, i, i % 3 !== 0);
  }
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    addPathsideAnchor(Math.cos(a) * 855, Math.sin(a) * 855, -a, i, false);
  }

  // Central Plaza outer mossy border (r = 66..75m) to soften transition from plaza flagstones to gardens
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const px = Math.cos(a) * (67 + (i % 3) * 2.5);
    const pz = Math.sin(a) * (67 + (i % 3) * 2.5);
    if (Math.abs(px) < 12 || Math.abs(pz + 40) < 12) continue;
    const py = ctx.getHeight(px, pz);
    if (py < ctx.waterLevel + 0.3) continue;
    dummy.position.set(px, py - 0.03, pz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(1.0 + rand() * 0.5);
    dummy.updateMatrix();
    if (grassMats.length < 2400) {
      grassMats.push(dummy.matrix.clone());
      grassCols.push(grassPalette[i % grassPalette.length]);
    }
    if (i % 2 === 0 && petalDriftMats.length < 1800) {
      petalDriftMats.push(dummy.matrix.clone());
      petalDriftCols.push(sakuraDriftColor);
    }
  }

  if (tobiMats.length > 0) {
    const inst = new THREE.InstancedMesh(tobiIshiGeo, graniteMat, tobiMats.length);
    inst.name = 'PathsideTobiIshiStones';
    for (let i = 0; i < tobiMats.length; i++) inst.setMatrixAt(i, tobiMats[i]);
    pathDetailsGroup.add(finalizeInstancedMesh(inst, tobiMats.length));
  }
  if (grassMats.length > 0) {
    const inst = new THREE.InstancedMesh(grassTuftGeo, grassTuftMat, grassMats.length);
    inst.name = 'PathsideGrassTufts3D';
    for (let i = 0; i < grassMats.length; i++) {
      inst.setMatrixAt(i, grassMats[i]);
      inst.setColorAt(i, grassCols[i]);
    }
    pathDetailsGroup.add(finalizeInstancedMesh(inst, grassMats.length, true));
  }
  if (petalDriftMats.length > 0) {
    const inst = new THREE.InstancedMesh(fallenPetalGeo, fallenPetalMat, petalDriftMats.length);
    inst.name = 'PathsideFallenPetalDrifts';
    for (let i = 0; i < petalDriftMats.length; i++) {
      inst.setMatrixAt(i, petalDriftMats[i]);
      inst.setColorAt(i, petalDriftCols[i]);
    }
    pathDetailsGroup.add(finalizeInstancedMesh(inst, petalDriftMats.length, true));
  }
  if (benchMats.length > 0) {
    const wInst = new THREE.InstancedMesh(benchParts.woodGeo, cedarTimberMat, benchMats.length);
    wInst.name = 'PathsideRusticBenches';
    const sInst = new THREE.InstancedMesh(benchParts.stoneGeo, graniteMat, benchMats.length);
    sInst.name = 'PathsideBenchStonePads';
    for (let i = 0; i < benchMats.length; i++) {
      wInst.setMatrixAt(i, benchMats[i]);
      sInst.setMatrixAt(i, benchMats[i]);
    }
    pathDetailsGroup.add(
      finalizeInstancedMesh(wInst, benchMats.length),
      finalizeInstancedMesh(sInst, benchMats.length),
    );
  }
  if (markerMats.length > 0) {
    const inst = new THREE.InstancedMesh(stoneMarkerGeo, graniteMat, markerMats.length);
    inst.name = 'PathsideStoneMarkers';
    for (let i = 0; i < markerMats.length; i++) inst.setMatrixAt(i, markerMats[i]);
    pathDetailsGroup.add(finalizeInstancedMesh(inst, markerMats.length));
  }

  finalizeStaticTransform(pathDetailsGroup);
  root.add(pathDetailsGroup);

  // -------------------------------------------------------------------------
  // 6. Rebalanced Japanese Garden Botanical Biomes (r = 76m .. 1130m)
  //    - Foreground & Mid-Map (r <= 650m): ZERO dark Sugi pines!
  //      35% Sakura (4 distinct variants), 30% bright moss & multi-culm Bamboo clumps,
  //      10% Crimson-Amber Momiji Maples, plus sweeping Hydrangea/Azalea beds & top-moss boulders.
  //    - Outer Perimeter Horizon Hills (r > 650m): Dark Sugi Cedars framing misty mountains.
  // -------------------------------------------------------------------------
  const sakuraVariants = [
    buildSakuraVariantParts(ctx, 0),
    buildSakuraVariantParts(ctx, 1),
    buildSakuraVariantParts(ctx, 2),
    buildSakuraVariantParts(ctx, 3),
  ];
  const bambooClumpVariants = [
    buildBambooClumpParts(ctx, 6, ctx.seed + 3101),
    buildBambooClumpParts(ctx, 9, ctx.seed + 3209),
  ];
  const bambooShootGeo = buildBambooShootClusterGeometry(ctx);
  const momijiParts = buildMomijiMapleParts(ctx);
  const outerSugiParts = buildOuterSugiCedarParts(ctx);
  const shrubLeafGeo = ctx.createBotanicalCanopyCardClusterGeometry(2.9, 1.45, 0.58);
  const shrubFlowerGeo = ctx.createBotanicalCanopyCardClusterGeometry(2.6, 1.32, 0.72);
  const fernGeo = ctx.createBotanicalCanopyCardClusterGeometry(2.7, 1.25, 0.44);

  const sakuraPalette = [
    new THREE.Color('#fff6f9'), // Soft snow-blush
    new THREE.Color('#ffd8e6'), // Classic sakura pink
    new THREE.Color('#f7b4cd'), // Rich rose-blush
    new THREE.Color('#ffe8f1'), // Warm sunlit petal
  ];
  const bambooCulmPalette = [
    new THREE.Color('#58b44c'), // Fresh spring bamboo
    new THREE.Color('#74bc54'), // Vibrant emerald culm
    new THREE.Color('#b6b858'), // Sunlit golden-green culm
    new THREE.Color('#c8a856'), // Mature golden bamboo
  ];
  const bambooLeafPalette = [
    new THREE.Color('#346a36'),
    new THREE.Color('#4f8b42'),
    new THREE.Color('#77aa4c'),
    new THREE.Color('#a4ba56'),
  ];
  const momijiPalette = [
    new THREE.Color('#b82e24'), // Crimson Momiji
    new THREE.Color('#d4462c'), // Scarlet maple
    new THREE.Color('#e27828'), // Fiery burnt amber
    new THREE.Color('#e8a838'), // Golden autumn maple
  ];
  const hydrangeaPalette = [
    new THREE.Color('#8a78d8'), // Purple hydrangea
    new THREE.Color('#7a9ce2'), // Periwinkle blue hydrangea
    new THREE.Color('#a88ee8'), // Lavender hydrangea
    new THREE.Color('#94bee8'), // Sky mist hydrangea
  ];
  const azaleaPalette = [
    new THREE.Color('#e0588c'), // Vibrant magenta azalea
    new THREE.Color('#f28cb4'), // Rose pink azalea
    new THREE.Color('#ffd4e4'), // Soft blush azalea
    new THREE.Color('#fff6f8'), // White azalea
  ];
  const sugiPalette = [
    new THREE.Color('#25522c'),
    new THREE.Color('#2e6032'),
    new THREE.Color('#1f4826'),
    new THREE.Color('#366b38'),
  ];
  const fernPalette = [
    new THREE.Color('#48843e'), // Bright Kyoto moss green
    new THREE.Color('#5ca04c'), // Sunlit spring fern
    new THREE.Color('#3a7236'), // Deep velvet moss
    new THREE.Color('#6ab054'), // Vibrant moss-olive
  ];

  interface HalfBuckets {
    sakuraM: [THREE.Matrix4[], THREE.Matrix4[], THREE.Matrix4[], THREE.Matrix4[]];
    sakuraC: [THREE.Color[], THREE.Color[], THREE.Color[], THREE.Color[]];
    bambooM: [THREE.Matrix4[], THREE.Matrix4[]];
    bambooCulmC: [THREE.Color[], THREE.Color[]];
    bambooLeafC: [THREE.Color[], THREE.Color[]];
    shootM: THREE.Matrix4[];
    momijiM: THREE.Matrix4[];
    momijiC: THREE.Color[];
    sugiM: THREE.Matrix4[];
    sugiC: THREE.Color[];
    shrubM: THREE.Matrix4[];
    shrubC: THREE.Color[];
    fernM: THREE.Matrix4[];
    fernC: THREE.Color[];
    boulderM: THREE.Matrix4[];
  }

  const makeEmptyHalf = (): HalfBuckets => ({
    sakuraM: [[], [], [], []],
    sakuraC: [[], [], [], []],
    bambooM: [[], []],
    bambooCulmC: [[], []],
    bambooLeafC: [[], []],
    shootM: [],
    momijiM: [],
    momijiC: [],
    sugiM: [],
    sugiC: [],
    shrubM: [],
    shrubC: [],
    fernM: [],
    fernC: [],
    boulderM: [],
  });

  const halves: Record<HalfKey, HalfBuckets> = {
    North: makeEmptyHalf(),
    South: makeEmptyHalf(),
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
      if (canalInfo.canalMask > 0.005 || canalInfo.bankMask > 0.42) return { ok: false, y: 0 };
    } else {
      if (canalInfo.canalMask > 0.02) return { ok: false, y: 0 };
    }
    const y = ctx.getHeight(x, z);
    if (y < ctx.waterLevel + (isTree ? 0.5 : 0.25)) return { ok: false, y: 0 };
    return { ok: true, y };
  };

  const populateBand = (count: number, minR: number, maxR: number, sizeBias: number) => {
    for (let i = 0; i < count; i++) {
      const frac = (i + rand() * 0.85) / count;
      const rad = Math.sqrt(minR * minR + frac * (maxR * maxR - minR * minR));
      const ang = (i + minR) * 2.39996323 + (rand() - 0.5) * 0.24;
      const px = Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;

      const check = canPlaceBotanical(px, pz, 2.6, true);
      if (!check.ok) continue;

      const py = check.y;
      const h = halves[getHalfKey(pz)];
      const cInfo = getWindChimeCanalInfo(px, pz);

      // Sweeping macro biome zones (gives big coherent flower/sakura/bamboo/maple drifts!)
      const biomeWave =
        Math.sin(px * 0.01 + 0.5) * Math.cos(pz * 0.01 - 0.35) +
        0.45 * Math.sin((px - pz) * 0.014);
      const flowerDriftWave = Math.sin(px * 0.015 - 0.7) * Math.cos(pz * 0.015 + 0.9);

      if (rad > 650) {
        // OUTER PERIMETER HORIZON HILLS (r > 650m): Tall Sugi Cedars + outer Sakura & Maple glints sealing horizon
        const roll = rand();
        if (roll < 0.72 && h.sugiM.length < 4200) {
          const s = (1.28 + rand() * 0.62) * sizeBias;
          dummy.position.set(px, py - 0.20, pz);
          dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.05);
          dummy.scale.set(s * (0.95 + rand() * 0.2), s * (1.0 + rand() * 0.25), s * (0.95 + rand() * 0.2));
          dummy.updateMatrix();
          h.sugiM.push(dummy.matrix.clone());
          h.sugiC.push(sugiPalette[Math.floor(rand() * sugiPalette.length)]);
        } else if (roll < 0.88) {
          const v = (i + Math.floor(rand() * 4)) % 4;
          if (h.sakuraM[v].length < 1100) {
            const s = (0.85 + rand() * 0.45) * sizeBias;
            dummy.position.set(px, py - 0.12, pz);
            dummy.rotation.set(0, rand() * Math.PI * 2, 0);
            dummy.scale.setScalar(s);
            dummy.updateMatrix();
            h.sakuraM[v].push(dummy.matrix.clone());
            h.sakuraC[v].push(sakuraPalette[Math.floor(rand() * sakuraPalette.length)]);
          }
        } else if (h.momijiM.length < 1600) {
          const s = (0.95 + rand() * 0.55) * sizeBias;
          dummy.position.set(px, py - 0.12, pz);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          h.momijiM.push(dummy.matrix.clone());
          h.momijiC.push(momijiPalette[Math.floor(rand() * momijiPalette.length)]);
        }
      } else {
        // FOREGROUND & MID-MAP (r <= 650m): Layered Sakura, Bamboo, & Momiji (organic transition, no solid wall!)
        const preferBamboo =
          (px < -195 && rand() < 0.36) ||
          (px < -120 && biomeWave < -0.25 && rand() < 0.42) ||
          (biomeWave < -0.35 && rand() < 0.42) ||
          rand() < 0.16;
        const preferMomiji =
          !preferBamboo &&
          ((cInfo.bankMask > 0.12 && rand() < 0.45) ||
            (biomeWave > 0.36 && rand() < 0.48) ||
            (px < -110 && rand() < 0.26) ||
            rand() < 0.2);

        if (preferBamboo) {
          const bv = i % 2;
          if (h.bambooM[bv].length < 1100) {
            const s = (0.82 + rand() * 0.46) * sizeBias;
            dummy.position.set(px, py - 0.12, pz);
            dummy.rotation.set(0, rand() * Math.PI * 2, 0);
            dummy.scale.setScalar(s);
            dummy.updateMatrix();
            h.bambooM[bv].push(dummy.matrix.clone());
            h.bambooCulmC[bv].push(bambooCulmPalette[Math.floor(rand() * bambooCulmPalette.length)]);
            h.bambooLeafC[bv].push(bambooLeafPalette[Math.floor(rand() * bambooLeafPalette.length)]);

            // Bamboo shoots around clump base
            if (rand() < 0.45 && h.shootM.length < 750) {
              const sx = px + (rand() - 0.5) * 3.2;
              const sz = pz + (rand() - 0.5) * 3.2;
              const sy = ctx.getHeight(sx, sz);
              if (sy >= ctx.waterLevel + 0.35) {
                dummy.position.set(sx, sy - 0.04, sz);
                dummy.rotation.set(0, rand() * Math.PI * 2, 0);
                dummy.scale.setScalar(0.8 + rand() * 0.6);
                dummy.updateMatrix();
                h.shootM.push(dummy.matrix.clone());
              }
            }
          }
        } else if (preferMomiji && h.momijiM.length < 1600) {
          const s = (0.85 + rand() * 0.52) * sizeBias;
          dummy.position.set(px, py - 0.12, pz);
          dummy.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
          dummy.scale.set(s * (0.95 + rand() * 0.25), s, s * (0.95 + rand() * 0.25));
          dummy.updateMatrix();
          h.momijiM.push(dummy.matrix.clone());
          tempColor.copy(momijiPalette[Math.floor(rand() * momijiPalette.length)]);
          h.momijiC.push(tempColor.clone());
        } else {
          // 4 Distinct Sakura Variants (anti-repetition cycling + random yaw/scale 0.72..1.28)
          const v = (i + (px > 0 ? 1 : 0) + (pz > 0 ? 2 : 0)) % 4;
          if (h.sakuraM[v].length < 1100) {
            const s = (0.72 + rand() * 0.56) * sizeBias;
            dummy.position.set(px, py - 0.12, pz);
            dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
            dummy.scale.set(s * (0.92 + rand() * 0.2), s, s * (0.92 + rand() * 0.2));
            dummy.updateMatrix();
            h.sakuraM[v].push(dummy.matrix.clone());
            h.sakuraC[v].push(sakuraPalette[Math.floor(rand() * sakuraPalette.length)]);
          }
        }
      }

      // Broad sweeping Flowering Beds (Purple Hydrangea vs Magenta Azalea drifts - NOT isolated dots!)
      if (Math.abs(flowerDriftWave) > 0.22 && h.shrubM.length < 3400) {
        const isHydrangeaBed = flowerDriftWave > 0;
        const bedPalette = isHydrangeaBed ? hydrangeaPalette : azaleaPalette;
        const clusterCount = rad < 520 ? 2 : 1;
        for (let sc = 0; sc < clusterCount && h.shrubM.length < 3400; sc++) {
          const ox = px + (rand() - 0.5) * 7.5;
          const oz = pz + (rand() - 0.5) * 7.5;
          const sub = canPlaceBotanical(ox, oz, 1.4, false);
          if (sub.ok) {
            dummy.position.set(ox, sub.y - 0.06, oz);
            dummy.rotation.set(0, rand() * Math.PI * 2, 0);
            dummy.scale.setScalar((0.92 + rand() * 0.78) * sizeBias);
            dummy.updateMatrix();
            h.shrubM.push(dummy.matrix.clone());
            h.shrubC.push(bedPalette[Math.floor(rand() * bedPalette.length)]);
          }
        }
      }

      // Lush bright Kyoto moss ferns carpeting forest floors
      if (rand() < 0.6 && h.fernM.length < 3600) {
        const fx = px + (rand() - 0.5) * 10.0;
        const fz = pz + (rand() - 0.5) * 10.0;
        const sub = canPlaceBotanical(fx, fz, 1.0, false);
        if (sub.ok) {
          dummy.position.set(fx, sub.y - 0.08, fz);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.setScalar((0.9 + rand() * 0.85) * sizeBias);
          dummy.updateMatrix();
          h.fernM.push(dummy.matrix.clone());
          h.fernC.push(fernPalette[Math.floor(rand() * fernPalette.length)]);
        }
      }

      // Top-moss irregular granite boulders scattered through inner & mid gardens
      if (rad < 600 && rand() < 0.14 && h.boulderM.length < 480) {
        const rx = px + (rand() - 0.5) * 7.5;
        const rz = pz + (rand() - 0.5) * 7.5;
        const sub = canPlaceBotanical(rx, rz, 2.0, false);
        if (sub.ok) {
          const rs = 0.72 + rand() * 1.15;
          dummy.position.set(rx, sub.y - 0.1, rz);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.set(rs * 1.2, rs * 0.7, rs);
          dummy.updateMatrix();
          h.boulderM.push(dummy.matrix.clone());
        }
      }
    }
  };

  // Band 1: High-density Inner Sanctuary Gardens (r = 76..202m)
  populateBand(2200, 76, 202, 0.96);
  // Band 2: High-density Mid-Map Sakura, Bamboo & Maple Groves (r = 232..648m)
  populateBand(5400, 232, 648, 1.05);
  // Band 3: Outer Horizon Foothill Pines & Framing Groves (r = 655..1130m)
  populateBand(7400, 655, 1130, 1.22);

  // North Vista Framing & Valley Foothill Groves (closes center-back horizon gap in 04 & 05)
  {
    const northHalf = halves.North;
    for (let i = 0; i < 420; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const inInnerCorridor = i < 160;
      const px = inInnerCorridor
        ? side * (16 + rand() * 58)
        : (rand() - 0.5) * 620;
      const pz = inInnerCorridor
        ? -(78 + rand() * 145)
        : -(485 + rand() * 440);
      if (inInnerCorridor && Math.abs(px) < 13.5) continue;
      const check = canPlaceBotanical(px, pz, 2.4, true);
      if (!check.ok) continue;

      const py = check.y;
      const roll = rand();
      if (!inInnerCorridor && roll < 0.62 && northHalf.sugiM.length < 3600) {
        const s = 1.25 + rand() * 0.72;
        dummy.position.set(px, py - 0.2, pz);
        dummy.rotation.set((rand() - 0.5) * 0.04, rand() * Math.PI * 2, (rand() - 0.5) * 0.04);
        dummy.scale.set(s, s * (1.0 + rand() * 0.18), s);
        dummy.updateMatrix();
        northHalf.sugiM.push(dummy.matrix.clone());
        northHalf.sugiC.push(sugiPalette[Math.floor(rand() * sugiPalette.length)]);
      } else if (roll < 0.84) {
        const v = i % 4;
        if (northHalf.sakuraM[v].length < 1100) {
          const s = (inInnerCorridor ? 0.84 : 1.12) + rand() * 0.45;
          dummy.position.set(px, py - 0.12, pz);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          northHalf.sakuraM[v].push(dummy.matrix.clone());
          northHalf.sakuraC[v].push(sakuraPalette[Math.floor(rand() * sakuraPalette.length)]);
        }
      } else if (northHalf.momijiM.length < 1600) {
        const s = (inInnerCorridor ? 0.88 : 1.1) + rand() * 0.42;
        dummy.position.set(px, py - 0.12, pz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        northHalf.momijiM.push(dummy.matrix.clone());
        tempColor.copy(momijiPalette[Math.floor(rand() * momijiPalette.length)]);
        northHalf.momijiC.push(tempColor.clone());
      }
    }
  }

  // Emit North & South Frustum-Culled Botanical Subgroups
  for (const half of HALF_KEYS) {
    const h = halves[half];
    const hGroup = new THREE.Group();
    hGroup.name = `FullMapBotanical_${half}`;

    // 4 Distinct Sakura Variants
    const variantNames = ['Upright', 'Leaning', 'Weeping', 'Sapling'];
    for (let v = 0; v < 4; v++) {
      const mats = h.sakuraM[v];
      if (mats.length === 0) continue;
      const trunkInst = new THREE.InstancedMesh(sakuraVariants[v].trunkGeo, sakuraBarkMat, mats.length);
      trunkInst.name = `Sakura${variantNames[v]}Trunks_${half}`;
      const crownInst = new THREE.InstancedMesh(sakuraVariants[v].crownGeo, sakuraBlossomMat, mats.length);
      crownInst.name = `Sakura${variantNames[v]}Crowns_${half}`;
      for (let i = 0; i < mats.length; i++) {
        trunkInst.setMatrixAt(i, mats[i]);
        crownInst.setMatrixAt(i, mats[i]);
        crownInst.setColorAt(i, h.sakuraC[v][i]);
      }
      hGroup.add(
        finalizeInstancedMesh(trunkInst, mats.length),
        finalizeInstancedMesh(crownInst, mats.length, true),
      );
    }

    // 2 Multi-Culm Bamboo Clump Variants + Bamboo Shoots
    for (let bv = 0; bv < 2; bv++) {
      const mats = h.bambooM[bv];
      if (mats.length === 0) continue;
      const culmInst = new THREE.InstancedMesh(bambooClumpVariants[bv].culmGeo, bambooCulmMat, mats.length);
      culmInst.name = `BambooClump${bv + 1}Culms_${half}`;
      const crownInst = new THREE.InstancedMesh(bambooClumpVariants[bv].crownGeo, willowFrondMat, mats.length);
      crownInst.name = `BambooClump${bv + 1}Crowns_${half}`;
      for (let i = 0; i < mats.length; i++) {
        culmInst.setMatrixAt(i, mats[i]);
        culmInst.setColorAt(i, h.bambooCulmC[bv][i]);
        crownInst.setMatrixAt(i, mats[i]);
        crownInst.setColorAt(i, h.bambooLeafC[bv][i]);
      }
      hGroup.add(
        finalizeInstancedMesh(culmInst, mats.length, true),
        finalizeInstancedMesh(crownInst, mats.length, true),
      );
    }
    if (h.shootM.length > 0) {
      const shootInst = new THREE.InstancedMesh(bambooShootGeo, bambooFenceMat, h.shootM.length);
      shootInst.name = `BambooGroveShoots_${half}`;
      for (let i = 0; i < h.shootM.length; i++) shootInst.setMatrixAt(i, h.shootM[i]);
      hGroup.add(finalizeInstancedMesh(shootInst, h.shootM.length));
    }

    // Crimson & Amber Momiji Japanese Maples
    if (h.momijiM.length > 0) {
      const trunkInst = new THREE.InstancedMesh(momijiParts.trunkGeo, barkMat, h.momijiM.length);
      trunkInst.name = `MomijiMapleTrunks_${half}`;
      const crownInst = new THREE.InstancedMesh(momijiParts.crownGeo, momijiLeafMat, h.momijiM.length);
      crownInst.name = `MomijiMapleCrowns_${half}`;
      for (let i = 0; i < h.momijiM.length; i++) {
        trunkInst.setMatrixAt(i, h.momijiM[i]);
        crownInst.setMatrixAt(i, h.momijiM[i]);
        crownInst.setColorAt(i, h.momijiC[i]);
      }
      hGroup.add(
        finalizeInstancedMesh(trunkInst, h.momijiM.length),
        finalizeInstancedMesh(crownInst, h.momijiM.length, true),
      );
    }

    // Outer Horizon Sugi Cedars (STRICTLY r > 650m)
    if (h.sugiM.length > 0) {
      const trunkInst = new THREE.InstancedMesh(outerSugiParts.trunkGeo, barkMat, h.sugiM.length);
      trunkInst.name = `OuterHorizonSugiTrunks_${half}`;
      const crownInst = new THREE.InstancedMesh(outerSugiParts.crownGeo, sugiLeafMat, h.sugiM.length);
      crownInst.name = `OuterHorizonSugiCrowns_${half}`;
      for (let i = 0; i < h.sugiM.length; i++) {
        trunkInst.setMatrixAt(i, h.sugiM[i]);
        crownInst.setMatrixAt(i, h.sugiM[i]);
        crownInst.setColorAt(i, h.sugiC[i]);
      }
      hGroup.add(
        finalizeInstancedMesh(trunkInst, h.sugiM.length),
        finalizeInstancedMesh(crownInst, h.sugiM.length, true),
      );
    }

    // Sweeping Hydrangea & Azalea Flowering Beds
    if (h.shrubM.length > 0) {
      const leafInst = new THREE.InstancedMesh(shrubLeafGeo, shrubLeafMat, h.shrubM.length);
      leafInst.name = `AzaleaHydrangeaMounds_${half}`;
      const bloomInst = new THREE.InstancedMesh(shrubFlowerGeo, shrubFlowerMat, h.shrubM.length);
      bloomInst.name = `AzaleaHydrangeaClusters_${half}`;
      for (let i = 0; i < h.shrubM.length; i++) {
        leafInst.setMatrixAt(i, h.shrubM[i]);
        bloomInst.setMatrixAt(i, h.shrubM[i]);
        bloomInst.setColorAt(i, h.shrubC[i]);
      }
      hGroup.add(
        finalizeInstancedMesh(leafInst, h.shrubM.length),
        finalizeInstancedMesh(bloomInst, h.shrubM.length, true),
      );
    }

    // Bright Kyoto Moss Woodland Ferns
    if (h.fernM.length > 0) {
      const fernInst = new THREE.InstancedMesh(fernGeo, fernGroundMat, h.fernM.length);
      fernInst.name = `WoodlandGroundFerns_${half}`;
      for (let i = 0; i < h.fernM.length; i++) {
        fernInst.setMatrixAt(i, h.fernM[i]);
        fernInst.setColorAt(i, h.fernC[i]);
      }
      hGroup.add(finalizeInstancedMesh(fernInst, h.fernM.length, true));
    }

    // Top-Moss Faceted Granite Boulders
    if (h.boulderM.length > 0) {
      const rockInst = new THREE.InstancedMesh(boulderParts.rockGeo, graniteMat, h.boulderM.length);
      rockInst.name = `GardenGraniteBoulders_${half}`;
      const mossInst = new THREE.InstancedMesh(boulderParts.mossGeo, mossCapMat, h.boulderM.length);
      mossInst.name = `GardenBoulderMossCaps_${half}`;
      for (let i = 0; i < h.boulderM.length; i++) {
        rockInst.setMatrixAt(i, h.boulderM[i]);
        mossInst.setMatrixAt(i, h.boulderM[i]);
      }
      hGroup.add(
        finalizeInstancedMesh(rockInst, h.boulderM.length),
        finalizeInstancedMesh(mossInst, h.boulderM.length),
      );
    }

    finalizeStaticTransform(hGroup);
    root.add(hGroup);
  }

  // Distant Hillside Shrine & Multi-Tier Pavilion Silhouettes framing the north horizon
  {
    const horizonShrines = new THREE.Group();
    horizonShrines.name = 'HorizonHillsideShrines';
    const shrineSpecs: Array<[number, number, number, number, number]> = [
      [-148, -595, 0.28, 1.25, 2],
      [165, -640, -0.32, 1.35, 3],
      [-28, -790, 0.08, 1.48, 3],
    ];
    for (const [sx, sz, sYaw, sScale, tiers] of shrineSpecs) {
      const sy = Math.max(ctx.getHeight(sx, sz), ctx.waterLevel + 4.0);
      const shrine = new THREE.Group();
      shrine.position.set(sx, sy - 0.5, sz);
      shrine.rotation.y = sYaw;
      shrine.scale.setScalar(sScale);

      const podium = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 14), graniteMat);
      podium.position.y = 2.1;
      shrine.add(podium);

      let curY = 4.2;
      for (let t = 0; t < tiers; t++) {
        const w = 11.8 - t * 2.2;
        const h = 4.4 - t * 0.45;
        const core = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, w),
          t % 2 === 0 ? vermilionMat : cedarTimberMat,
        );
        core.position.y = curY + h * 0.5;
        shrine.add(core);

        const eave = new THREE.Mesh(
          new THREE.ConeGeometry((w + 4.4) * 0.78, 2.5, 4),
          darkSlateMat,
        );
        eave.rotation.y = Math.PI * 0.25;
        eave.position.y = curY + h + 1.05;
        shrine.add(eave);

        if (t === 0) {
          const glow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, 1.2, w + 0.2), toroGlowMat);
          glow.position.y = curY + h * 0.48;
          shrine.add(glow);
        }
        curY += h + 0.8;
      }

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 4.2, 8), brassMat);
      spire.position.y = curY + 2.4;
      shrine.add(spire);
      horizonShrines.add(shrine);
    }
    finalizeStaticTransform(horizonShrines);
    root.add(horizonShrines);
  }

  finalizeStaticTransform(root);
  return root;
}
