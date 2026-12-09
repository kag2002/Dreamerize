import * as THREE from 'three';
import { createSmoothTaperedTubeGeometry } from '../environments/vietnam/vietnamMotifHelpers';

export type BotanicalTreeArchetype = 'banyan' | 'flame' | 'banglang' | 'pine' | 'palm' | 'xacu';

export interface BranchLeafAnchor {
  x: number;
  y: number;
  z: number;
  /** Outward branch growth direction (unit vector) so leaf sprays orient along the wood */
  dirX: number;
  dirY: number;
  dirZ: number;
  scale: number;
  species: BotanicalTreeArchetype;
  castShadow: boolean;
}

export interface OrganicTreeBuildOptions {
  x: number;
  groundY: number;
  z: number;
  scale: number;
  species: BotanicalTreeArchetype;
  isHero?: boolean;
  castShadow?: boolean;
  rand: () => number;
  getHeight?: (x: number, z: number) => number;
  outTrunkParts: THREE.BufferGeometry[];
  outLeafAnchors: BranchLeafAnchor[];
}

/**
 * Shared Botanical Tree Framework (`BotanicalTreeBuilder`):
 * Builds organic multi-tier 3D trees where foliage visibly GROWS OUT OF real tapered
 * primary boughs and forked secondary twigs (instead of pasting giant leaf balls on straight V-sticks).
 *
 * Hierarchy:
 *   1. Curved tapered trunk with flared root base (no flat cut-off top; tapers into central leader).
 *   2. Staggered primary boughs emerging at varied heights [0.58..0.92] along the upper trunk.
 *   3. Forked secondary sub-branches (2-3 per bough) tapering cleanly into fine twig tips.
 *   4. Direction-aligned leaf spray anchors attached directly to secondary twigs & leader tips.
 */
export function buildOrganicBotanicalTree(opts: OrganicTreeBuildOptions): void {
  const {
    x,
    groundY: gy,
    z,
    scale,
    species,
    isHero = false,
    castShadow = false,
    rand,
    getHeight,
    outTrunkParts,
    outLeafAnchors
  } = opts;

  const trunkH = (species === 'palm' ? 5.2 : species === 'pine' ? 5.6 : 3.9) * scale;
  const segT = isHero ? 5 : 4;
  const segR = isHero ? 5 : 4;
  const brSegT = isHero ? 3 : 2;
  const brSegR = isHero ? 4 : 3;

  // 1. Curved organic trunk (sunk -0.35m into soil, leaning naturally, no flat stump top)
  const leanX = (rand() - 0.5) * 0.42 * scale;
  const leanZ = (rand() - 0.5) * 0.42 * scale;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, gy - 0.35, z),
    new THREE.Vector3(x + leanX * 0.45, gy + trunkH * 0.48, z + leanZ * 0.45),
    new THREE.Vector3(x + leanX, gy + trunkH, z + leanZ)
  ]);

  const flutePhase = rand() * Math.PI * 2;
  const baseRadius = species === 'banyan' ? 0.30 : species === 'palm' ? 0.16 : 0.22;
  const flareRadius = species === 'banyan' ? 0.42 : species === 'palm' ? 0.14 : 0.24;

  outTrunkParts.push(
    createSmoothTaperedTubeGeometry(
      trunkCurve,
      segT,
      segR,
      (t) => (baseRadius * (1.0 - t * 0.52) + Math.pow(1.0 - t, 2.6) * flareRadius) * scale,
      species === 'banyan'
        ? (t, th) => 1.0 + (1.0 - t * 0.65) * 0.22 * Math.sin((th + t * 0.7 + flutePhase) * 5.0)
        : undefined
    )
  );

  // Palm special case: arched crown of frond ribs radiating from top of curved trunk
  if (species === 'palm') {
    const crownTop = trunkCurve.getPoint(0.98);
    const frondCount = 7;
    for (let f = 0; f < frondCount; f++) {
      const ang = (f / frondCount) * Math.PI * 2 + rand() * 0.28;
      const reach = (2.1 + rand() * 0.55) * scale;
      const mid = new THREE.Vector3(
        crownTop.x + Math.cos(ang) * reach * 0.55,
        crownTop.y + (0.65 + rand() * 0.25) * scale,
        crownTop.z + Math.sin(ang) * reach * 0.55
      );
      const tip = new THREE.Vector3(
        crownTop.x + Math.cos(ang) * reach,
        crownTop.y - (0.35 + rand() * 0.30) * scale,
        crownTop.z + Math.sin(ang) * reach
      );
      const fCurve = new THREE.CatmullRomCurve3([crownTop.clone(), mid, tip]);
      outTrunkParts.push(
        createSmoothTaperedTubeGeometry(fCurve, 3, 3, (t) => 0.055 * (1.0 - t * 0.80) * scale)
      );
      for (const u of [0.55, 0.92]) {
        const pt = fCurve.getPoint(u);
        const tan = fCurve.getTangent(u).normalize();
        outLeafAnchors.push({
          x: pt.x,
          y: pt.y,
          z: pt.z,
          dirX: tan.x,
          dirY: tan.y,
          dirZ: tan.z,
          scale: (1.25 + (1.0 - u) * 0.35) * scale,
          species,
          castShadow: castShadow && u > 0.8
        });
      }
    }
    return;
  }

  // 2. Central tapering leader continuing smoothly out of the trunk top (eliminates cut-off cylinder look!)
  const trunkTop = trunkCurve.getPoint(0.96);
  const leaderH = (species === 'pine' ? 2.4 : 1.55) * scale;
  const leaderTip = new THREE.Vector3(
    trunkTop.x + (rand() - 0.5) * 0.45 * scale,
    trunkTop.y + leaderH,
    trunkTop.z + (rand() - 0.5) * 0.45 * scale
  );
  const leaderCurve = new THREE.CatmullRomCurve3([
    trunkTop.clone(),
    new THREE.Vector3(
      (trunkTop.x + leaderTip.x) * 0.5 + (rand() - 0.5) * 0.18 * scale,
      trunkTop.y + leaderH * 0.55,
      (trunkTop.z + leaderTip.z) * 0.5 + (rand() - 0.5) * 0.18 * scale
    ),
    leaderTip
  ]);
  outTrunkParts.push(
    createSmoothTaperedTubeGeometry(leaderCurve, brSegT, brSegR, (t) => 0.12 * (1.0 - t * 0.82) * scale)
  );
  const leaderTan = leaderCurve.getTangent(0.95).normalize();
  outLeafAnchors.push({
    x: leaderTip.x,
    y: leaderTip.y,
    z: leaderTip.z,
    dirX: leaderTan.x,
    dirY: leaderTan.y,
    dirZ: leaderTan.z,
    scale: (1.55 + rand() * 0.25) * scale,
    species,
    castShadow
  });

  // 3. Staggered Primary Boughs + Forked Secondary Sub-Branches
  const boughCount = species === 'pine' ? 5 : isHero ? 5 : 4;
  const baseAzimuth = rand() * Math.PI * 2;

  for (let b = 0; b < boughCount; b++) {
    // Stagger attachment height along upper trunk [0.58 .. 0.94] so boughs never form an artificial V-star!
    const attachT = species === 'pine' ? 0.46 + (b / boughCount) * 0.48 : 0.62 + (b / boughCount) * 0.32;
    const origin = trunkCurve.getPoint(attachT);
    const ang = baseAzimuth + b * 2.39996 + (rand() - 0.5) * 0.35; // golden-angle phyllotaxis
    const reachFactor = species === 'pine' ? 1.15 - (b / boughCount) * 0.48 : 1.0 + (rand() - 0.3) * 0.25;
    const reach = (species === 'banyan' ? 2.45 : species === 'pine' ? 2.0 : 2.15) * reachFactor * scale;
    const lift = (species === 'pine' ? 0.35 : 0.95 + rand() * 0.55) * scale;

    const bMid = new THREE.Vector3(
      origin.x + Math.cos(ang + 0.10) * reach * 0.52,
      origin.y + lift * 0.58,
      origin.z + Math.sin(ang + 0.10) * reach * 0.52
    );
    const bTip = new THREE.Vector3(
      origin.x + Math.cos(ang) * reach,
      origin.y + lift,
      origin.z + Math.sin(ang) * reach
    );
    const bCurve = new THREE.CatmullRomCurve3([origin.clone(), bMid, bTip]);
    const bStartR = (species === 'banyan' ? 0.17 : 0.13) * (1.0 - (attachT - 0.5) * 0.4) * scale;
    outTrunkParts.push(
      createSmoothTaperedTubeGeometry(bCurve, brSegT, brSegR, (t) => bStartR * (1.0 - t * 0.72))
    );

    // Optional hanging aerial root on hero/periodic banyans
    if (species === 'banyan' && getHeight && (isHero ? b % 2 === 0 : b === 0 && rand() < 0.35)) {
      const rStart = bCurve.getPoint(0.55);
      const rEndX = x + Math.cos(ang + 0.20) * 1.15 * scale;
      const rEndZ = z + Math.sin(ang + 0.20) * 1.15 * scale;
      const rEndY = getHeight(rEndX, rEndZ) - 0.35;
      const rMid = new THREE.Vector3(
        rStart.x * 0.65 + x * 0.35 + Math.cos(ang + 0.28) * 0.32 * scale,
        (rStart.y + rEndY) * 0.5,
        rStart.z * 0.65 + z * 0.35 + Math.sin(ang + 0.28) * 0.32 * scale
      );
      outTrunkParts.push(
        createSmoothTaperedTubeGeometry(
          new THREE.CatmullRomCurve3([rStart, rMid, new THREE.Vector3(rEndX, rEndY, rEndZ)]),
          3,
          3,
          (t) => (0.036 + t * 0.020) * scale
        )
      );
    }

    // Primary bough tip leaf spray aligned with branch tangent
    const bTipTan = bCurve.getTangent(0.95).normalize();
    outLeafAnchors.push({
      x: bTip.x,
      y: bTip.y,
      z: bTip.z,
      dirX: bTipTan.x,
      dirY: bTipTan.y,
      dirZ: bTipTan.z,
      scale: (1.45 + rand() * 0.35) * scale,
      species,
      castShadow
    });

    // 4. Forked Secondary Sub-Branches (2 per primary bough — real woody twigs holding outer foliage!)
    const subCount = 2;
    for (let s = 0; s < subCount; s++) {
      const subT = 0.45 + s * 0.28;
      const sOrigin = bCurve.getPoint(subT);
      const sideSign = s % 2 === 0 ? 1 : -1;
      const sAng = ang + sideSign * (0.48 + rand() * 0.32);
      const sReach = reach * (0.46 + rand() * 0.16);
      const sLift = (0.38 + rand() * 0.42) * scale;
      const sTip = new THREE.Vector3(
        sOrigin.x + Math.cos(sAng) * sReach,
        sOrigin.y + sLift,
        sOrigin.z + Math.sin(sAng) * sReach
      );
      const sMid = new THREE.Vector3(
        (sOrigin.x + sTip.x) * 0.5,
        sOrigin.y + sLift * 0.58,
        (sOrigin.z + sTip.z) * 0.5
      );
      const sCurve = new THREE.CatmullRomCurve3([sOrigin.clone(), sMid, sTip]);
      outTrunkParts.push(
        createSmoothTaperedTubeGeometry(sCurve, 2, 3, (t) => bStartR * 0.48 * (1.0 - t * 0.78))
      );

      // Anchor leaf spray right at the secondary twig tip, oriented outward along the twig
      const sTan = sCurve.getTangent(0.95).normalize();
      outLeafAnchors.push({
        x: sTip.x,
        y: sTip.y,
        z: sTip.z,
        dirX: sTan.x,
        dirY: sTan.y,
        dirZ: sTan.z,
        scale: (1.28 + rand() * 0.32) * scale,
        species,
        castShadow: false
      });
    }
  }
}

/**
 * Builds a compact, outward-growing 3D botanical leaf spray cluster geometry
 * (4 arched crossed quads radiating from the branch attachment point at local origin).
 */
export function createBranchLeafSprayGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.PlaneGeometry(0.92, 0.84);
    // Shift card slightly forward along +Y so the base attaches to the twig tip and leaves radiate outward
    p.translate(0, 0.20, 0);
    p.rotateX(0.32 + (i % 2) * 0.24);
    p.rotateY((i / 4) * Math.PI * 2 + 0.35);
    parts.push(p);
  }
  // Simple merge without external dependency
  const posArr: number[] = [];
  const normArr: number[] = [];
  const uvArr: number[] = [];
  const idxArr: number[] = [];
  let vertOffset = 0;

  for (const g of parts) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    for (let v = 0; v < pos.count; v++) {
      posArr.push(pos.getX(v), pos.getY(v), pos.getZ(v));
      normArr.push(norm.getX(v), norm.getY(v), norm.getZ(v));
      uvArr.push(uv.getX(v), uv.getY(v));
    }
    const idx = g.index;
    if (idx) {
      for (let k = 0; k < idx.count; k++) idxArr.push(idx.getX(k) + vertOffset);
    }
    vertOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  merged.setIndex(idxArr);
  return merged;
}
