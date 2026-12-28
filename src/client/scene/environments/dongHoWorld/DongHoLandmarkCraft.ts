import * as THREE from 'three';
import { DONG_HO_PALETTE } from './dongHoWorldBible';
import {
  attachInkOutline,
  createWoodblockMaterial,
  type SharedWoodblockUniforms,
} from './DongHoVisualEngine';
import { mulberry32 } from '../../framework/math';

const P = DONG_HO_PALETTE;

export type TrackFn = <T extends { dispose: () => void }>(res: T) => T;

/**
 * Beveled woodblock masonry/timber box geometry replacing raw sharp BoxGeometry
 * on architectural beams, lintels, and plinth slabs.
 */
export function createBeveledWoodblockBox(
  width: number,
  height: number,
  depth: number,
  bevel = 0.055,
): THREE.BufferGeometry {
  const b = Math.min(bevel, width * 0.18, height * 0.22, depth * 0.22);
  const hw = Math.max(0.01, width * 0.5 - b);
  const hh = Math.max(0.01, height * 0.5 - b);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 2,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Traditional Dong Ho village gate horizontal plaque ("LÀNG TRANH ĐÔNG HỒ")
 * painted on marigold lacquer with double charcoal-ink frame and corner seals.
 */
export function createVillageGatePlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Aged marigold-lacquer panel background
    const grad = ctx.createLinearGradient(0, 0, 0, 288);
    grad.addColorStop(0, '#E9B948');
    grad.addColorStop(0.5, '#D89E28');
    grad.addColorStop(1, '#BA801B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 288);

    // Subtle paper fiber grain
    const rng = mulberry32(10101);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,244,210,0.09)' : 'rgba(60,36,12,0.08)';
      ctx.fillRect(rng() * 1024, rng() * 288, 2 + rng() * 10, 1.5);
    }

    // Double vermilion & charcoal woodblock border
    ctx.strokeStyle = '#9E2B1E';
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, 988, 252);

    ctx.strokeStyle = '#1E1A17';
    ctx.lineWidth = 6;
    ctx.strokeRect(34, 34, 956, 220);

    // Corner square folk meander ornaments
    const corners: [number, number][] = [
      [34, 34],
      [962, 34],
      [34, 226],
      [962, 226],
    ];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = '#9E2B1E';
      ctx.fillRect(cx, cy, 28, 28);
      ctx.strokeStyle = '#F2E7CF';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx + 6, cy + 6, 16, 16);
    }

    // Title calligraphy
    ctx.fillStyle = '#1E1A17';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 74px Georgia, "Times New Roman", serif';
    ctx.fillText('LÀNG TRANH ĐÔNG HỒ', 512, 134);

    ctx.fillStyle = '#7D2016';
    ctx.font = 'bold 40px Georgia, "Times New Roman", serif';
    ctx.fillText('· HỒN MỘC BẢN DÂN GIAN ·', 512, 208);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Painted parchment drumhead texture for Zone 2 Trống Hội festival drum.
 */
export function createFestivalDrumheadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 256;
    const cy = 256;
    const rad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 250);
    rad.addColorStop(0, '#F8EDD2');
    rad.addColorStop(0.75, '#E4CFA2');
    rad.addColorStop(1, '#B8955A');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 512, 512);

    // Outer brass rivet ring
    ctx.strokeStyle = '#1E1A17';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#9E2B1E';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 204, 0, Math.PI * 2);
    ctx.stroke();

    // 12-petal Dong Ho Dong Son sunburst motif
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      ctx.fillStyle = i % 2 === 0 ? '#9E2B1E' : '#C98A1B';
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.quadraticCurveTo(18, -110, 0, -168);
      ctx.quadraticCurveTo(-18, -110, 0, -52);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1E1A17';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();

    // Central yin-yang / sun disk
    ctx.fillStyle = '#C43A27';
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E1A17';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#F2E7CF';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rim studs
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.fillStyle = '#C98A1B';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 218, cy + Math.sin(a) * 218, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 5-blade curved rice seedling tuft rooted below y=0 (replaces single ConeGeometry).
 */
export function createMultiBladeRiceTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const bladeCount = 5;
  const segs = 3;
  let vOffset = 0;

  for (let b = 0; b < bladeCount; b++) {
    const yaw = (b / bladeCount) * Math.PI * 2 + (b % 2) * 0.25;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const lean = 0.14 + (b % 3) * 0.05;
    const height = 0.36 + (b % 2) * 0.1;
    const baseW = 0.045;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const w = baseW * (1 - t * 0.85);
      const y = -0.06 + t * height;
      const r = t * t * lean;
      const cx = cosY * r;
      const cz = sinY * r;
      const px = -sinY * w;
      const pz = cosY * w;

      positions.push(cx - px, y, cz - pz, cx + px, y, cz + pz);
      normals.push(cosY * 0.4, 0.9, sinY * 0.4, cosY * 0.4, 0.9, sinY * 0.4);
      uvs.push(0, t, 1, t);
    }

    for (let s = 0; s < segs; s++) {
      const a = vOffset + s * 2;
      const bIdx = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, bIdx, c, bIdx, d, c);
    }
    vOffset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Multi-ridged undulating Vietnamese Son Thuy karst mountain peak replacing
 * raw 6-sided ConeGeometry pyramids in Zone 6.
 */
export function buildSculptedSonThuyPeak(
  radius: number,
  height: number,
  seed: number,
  mat: THREE.Material,
  outlineMat: THREE.ShaderMaterial,
  track: TrackFn,
  depthScale = 0.62,
): THREE.Group {
  const grp = new THREE.Group();
  const radialSegs = 28;
  const heightSegs = 16;
  const geo = track(
    new THREE.CylinderGeometry(radius * 0.14, radius * 1.15, height, radialSegs, heightSegs, false),
  );
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const t = THREE.MathUtils.clamp((vy + height * 0.5) / height, 0, 1);
    const ang = Math.atan2(vz, vx);
    const rOrig = Math.hypot(vx, vz);

    if (rOrig > 0.01) {
      // Smooth rounded karst shoulder curve instead of sharp linear cone
      const profile = Math.pow(1 - t, 0.78) * (0.94 + 0.12 * Math.sin(t * Math.PI * 2.2 + seed));
      // Organic rock ridges & subtle horizontal strata terraces
      const ridge =
        Math.sin(ang * 3 + seed) * 0.16 +
        Math.cos(ang * 5 - seed * 1.7 + t * 2.1) * 0.11 +
        Math.sin(ang * 8 + t * 6.0 + seed * 0.5) * 0.05;
      const strata = Math.sin(t * Math.PI * 9.0 + seed) * 0.035 * (1 - t);
      const rScale = Math.max(0.18, (profile + ridge * (1 - t * 0.55) + strata) / Math.max(0.18, 1 - t * 0.86));
      const newX = Math.cos(ang) * rOrig * rScale * 1.24;
      const newZ = Math.sin(ang) * rOrig * rScale * depthScale;
      const capWave = t > 0.92 ? Math.sin(ang * 2 + seed) * height * 0.025 : 0;
      pos.setXYZ(i, newX, vy + height * 0.5 - 2.0 + capWave, newZ);
    } else {
      pos.setXYZ(i, 0, t > 0.5 ? height - 2.0 : -2.0, 0);
    }
  }
  geo.computeVertexNormals();

  const mainMesh = new THREE.Mesh(geo, mat);
  attachInkOutline(mainMesh, outlineMat);
  grp.add(mainMesh);

  // Add twin organic shoulder buttresses for unmistakable asymmetrical mountain silhouette
  const rng = mulberry32(Math.floor(seed * 9973) + 17);
  for (const side of [-1, 1]) {
    const subR = radius * (0.48 + rng() * 0.16);
    const subH = height * (0.46 + rng() * 0.18);
    const subGeo = track(new THREE.DodecahedronGeometry(subR, 2));
    subGeo.scale(1.25, subH / subR * 0.62, depthScale * 1.08);
    const subPos = subGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < subPos.count; i++) {
      const sx = subPos.getX(i);
      const sy = subPos.getY(i);
      const sz = subPos.getZ(i);
      const bump = 1 + Math.sin(sx * 0.45 + seed) * 0.08 + Math.cos(sz * 0.5 + sy * 0.3) * 0.07;
      subPos.setXYZ(i, sx * bump, Math.max(-1.6, sy), sz * bump);
    }
    subGeo.computeVertexNormals();
    const shoulder = new THREE.Mesh(subGeo, mat);
    shoulder.position.set(side * radius * 0.68, subH * 0.24 - 0.8, (rng() - 0.5) * radius * 0.18);
    attachInkOutline(shoulder, outlineMat);
    grp.add(shoulder);
  }

  return grp;
}

/**
 * Sculpted traditional Vietnamese tripod bronze censer (Dinh Dong) with stepped
 * stone pad, curved legs, ribbed belly, twin ear handles, and layered ember flame.
 */
export function buildBronzeIncenseBrazier(
  matBronze: THREE.Material,
  matStone: THREE.Material,
  matGold: THREE.Material,
  matEmber: THREE.Material,
  outlineThin: THREE.ShaderMaterial,
  track: TrackFn,
): { group: THREE.Group; flames: THREE.Mesh[] } {
  const grp = new THREE.Group();

  // Stepped carved stone pad grounded cleanly
  const padGeo = track(new THREE.CylinderGeometry(1.15, 1.32, 0.28, 8));
  const pad = new THREE.Mesh(padGeo, matStone);
  pad.position.y = 0.14;
  attachInkOutline(pad, outlineThin);
  grp.add(pad);

  // Three curved bronze tripod legs
  const legGeo = track(new THREE.CylinderGeometry(0.11, 0.15, 0.92, 8));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const leg = new THREE.Mesh(legGeo, matBronze);
    leg.position.set(Math.cos(a) * 0.56, 0.62, Math.sin(a) * 0.56);
    leg.rotation.z = Math.cos(a) * 0.22;
    leg.rotation.x = -Math.sin(a) * 0.22;
    attachInkOutline(leg, outlineThin);
    grp.add(leg);
  }

  // Ribbed cauldron belly (LatheGeometry silhouette)
  const pts = [
    new THREE.Vector2(0.0, 0.72),
    new THREE.Vector2(0.58, 0.78),
    new THREE.Vector2(0.84, 1.05),
    new THREE.Vector2(0.86, 1.36),
    new THREE.Vector2(0.72, 1.54),
    new THREE.Vector2(0.92, 1.66),
    new THREE.Vector2(0.84, 1.72),
    new THREE.Vector2(0.62, 1.58),
  ];
  const bowlGeo = track(new THREE.LatheGeometry(pts, 16));
  const bowl = new THREE.Mesh(bowlGeo, matBronze);
  attachInkOutline(bowl, outlineThin);
  grp.add(bowl);

  // Gold decorative collar ring
  const collarGeo = track(new THREE.TorusGeometry(0.82, 0.055, 8, 20));
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, matGold);
  collar.position.y = 1.32;
  grp.add(collar);

  // Twin vertical dragon-ear handles
  const earGeo = track(new THREE.TorusGeometry(0.24, 0.055, 6, 12, Math.PI * 1.15));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, matGold);
    ear.position.set(side * 0.88, 1.62, 0);
    ear.rotation.z = side > 0 ? -0.32 : 0.32;
    grp.add(ear);
  }

  // Glowing ember bed + layered sculpted woodblock flame tongues
  const emberGeo = track(new THREE.CylinderGeometry(0.62, 0.56, 0.14, 12));
  const ember = new THREE.Mesh(emberGeo, matEmber);
  ember.position.y = 1.62;
  grp.add(ember);

  const flameShape = new THREE.Shape();
  flameShape.moveTo(0, 0);
  flameShape.quadraticCurveTo(0.28, 0.34, 0.06, 0.88);
  flameShape.quadraticCurveTo(0.18, 0.55, 0.0, 1.12);
  flameShape.quadraticCurveTo(-0.18, 0.58, -0.06, 0.82);
  flameShape.quadraticCurveTo(-0.28, 0.32, 0, 0);
  const flameGeo = track(new THREE.ShapeGeometry(flameShape, 6));

  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(flameGeo, i === 1 ? matGold : matEmber);
    f.position.set((i - 1) * 0.14, 1.66, (i === 1 ? 0 : 0.08));
    f.rotation.y = (i * Math.PI) / 3;
    f.scale.setScalar(i === 1 ? 1.0 : 0.78);
    grp.add(f);
    flames.push(f);
  }

  return { group: grp, flames };
}

/**
 * Organic arching segmented bamboo grove with node rings & radiating leaf sprays.
 */
export function buildOrganicBambooCluster(
  seed: number,
  matCulm: THREE.Material,
  matNode: THREE.Material,
  matLeaf: THREE.Material,
  outlineThin: THREE.ShaderMaterial,
  track: TrackFn,
): THREE.Group {
  const grove = new THREE.Group();
  const rng = mulberry32(seed);
  const nodeGeo = track(new THREE.TorusGeometry(0.13, 0.025, 5, 8));
  nodeGeo.rotateX(Math.PI / 2);

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.32, 0.24, 1.15, -0.05);
  leafShape.quadraticCurveTo(0.36, -0.18, 0, 0);
  const leafGeo = track(new THREE.ShapeGeometry(leafShape, 4));

  const stalkCount = 7;
  const nodeMatrices: THREE.Matrix4[] = [];
  const leafMatrices: THREE.Matrix4[] = [];
  const tmpDummy = new THREE.Object3D();

  for (let s = 0; s < stalkCount; s++) {
    const ang = (s / stalkCount) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const dist = 0.28 + rng() * 1.15;
    const h = 4.6 + rng() * 3.1;
    const lean = 0.45 + rng() * 0.75;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * dist, -0.25, Math.sin(ang) * dist),
      new THREE.Vector3(Math.cos(ang) * (dist + lean * 0.25), h * 0.42, Math.sin(ang) * (dist + lean * 0.25)),
      new THREE.Vector3(Math.cos(ang) * (dist + lean * 0.72), h * 0.78, Math.sin(ang) * (dist + lean * 0.72)),
      new THREE.Vector3(Math.cos(ang) * (dist + lean * 1.35), h, Math.sin(ang) * (dist + lean * 1.35)),
    ]);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 10, 0.095 + rng() * 0.035, 6, false));
    const stalk = new THREE.Mesh(tubeGeo, matCulm);
    attachInkOutline(stalk, outlineThin);
    grove.add(stalk);

    // Collect instanced node ring transforms
    for (const nt of [0.22, 0.44, 0.66, 0.84]) {
      const np = curve.getPoint(nt);
      tmpDummy.position.copy(np);
      tmpDummy.rotation.set(0, 0, 0);
      tmpDummy.scale.setScalar(1.0);
      tmpDummy.updateMatrix();
      nodeMatrices.push(tmpDummy.matrix.clone());
    }

    // Collect instanced bamboo leaf spray transforms
    for (const lt of [0.68, 0.84, 0.98]) {
      const lp = curve.getPoint(lt);
      for (let l = 0; l < 4; l++) {
        tmpDummy.position.copy(lp);
        tmpDummy.rotation.set(0, ang + l * 1.55 + rng() * 0.4, -0.35 + rng() * 0.55);
        tmpDummy.scale.setScalar(0.78 + rng() * 0.52);
        tmpDummy.updateMatrix();
        leafMatrices.push(tmpDummy.matrix.clone());
      }
    }
  }

  if (nodeMatrices.length > 0) {
    const nodeInst = new THREE.InstancedMesh(nodeGeo, matNode, nodeMatrices.length);
    for (let i = 0; i < nodeMatrices.length; i++) nodeInst.setMatrixAt(i, nodeMatrices[i]);
    nodeInst.instanceMatrix.needsUpdate = true;
    grove.add(nodeInst);
  }
  if (leafMatrices.length > 0) {
    const leafInst = new THREE.InstancedMesh(leafGeo, matLeaf, leafMatrices.length);
    for (let i = 0; i < leafMatrices.length; i++) leafInst.setMatrixAt(i, leafMatrices[i]);
    leafInst.instanceMatrix.needsUpdate = true;
    grove.add(leafInst);
  }
  return grove;
}

/**
 * Domed layered Vietnamese village haystack (Cay Rom) with central timber pole
 * replacing primitive CylinderGeometry + ConeGeometry.
 */
export function buildOrganicHaystack(
  matStraw: THREE.Material,
  matStrawTop: THREE.Material,
  matWood: THREE.Material,
  outlineThin: THREE.ShaderMaterial,
  track: TrackFn,
): THREE.Group {
  const hay = new THREE.Group();
  const profile = [
    new THREE.Vector2(0.0, -0.15),
    new THREE.Vector2(1.52, -0.15),
    new THREE.Vector2(1.38, 0.48),
    new THREE.Vector2(1.22, 1.05),
    new THREE.Vector2(1.42, 1.38),
    new THREE.Vector2(1.06, 1.98),
    new THREE.Vector2(0.54, 2.48),
    new THREE.Vector2(0.14, 2.74),
    new THREE.Vector2(0.0, 2.78),
  ];
  const bodyGeo = track(new THREE.LatheGeometry(profile, 14));
  const pos = bodyGeo.attributes.position as THREE.BufferAttribute;
  const rng = mulberry32(8871);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.2) {
      const ruff = 1 + Math.sin(Math.atan2(z, x) * 7 + y * 4.5) * 0.05 + (rng() - 0.5) * 0.03;
      pos.setXYZ(i, x * ruff, y, z * ruff);
    }
  }
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, matStraw);
  attachInkOutline(body, outlineThin);
  hay.add(body);

  // Thatched cap crown & center bamboo anchor pole
  const capGeo = track(new THREE.SphereGeometry(0.95, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52));
  capGeo.scale(1.25, 0.85, 1.25);
  const cap = new THREE.Mesh(capGeo, matStrawTop);
  cap.position.y = 2.02;
  attachInkOutline(cap, outlineThin);
  hay.add(cap);

  const poleGeo = track(new THREE.CylinderGeometry(0.06, 0.08, 3.25, 6));
  const pole = new THREE.Mesh(poleGeo, matWood);
  pole.position.y = 1.55;
  hay.add(pole);

  return hay;
}

/**
 * Deterministic instanced ground-cover dressing connecting all 6 Dong Ho realms:
 * multi-blade indigo-moss grass tufts, weathered shoreline boulders, and stepping stones.
 */
export function buildVillageGroundCover(
  shared: SharedWoodblockUniforms,
  groundHeightAt: (x: number, z: number) => number,
  waterLevel: number,
  track: TrackFn,
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'DongHoGroundCoverDressing';
  const rng = mulberry32(20261228);

  const avoidCenters: [number, number, number][] = [
    [0, 108, 12],
    [0, 92, 16],
    [0, 0, 18],
    [-104, -26, 15],
    [-86, -14, 11],
    [-66, -116, 11],
    [62, -136, 22],
    [44.5, -130, 14],
    [79.5, -129, 14],
    [104, -12, 34], // pond interior handled separately
  ];

  const isClearLand = (x: number, z: number, gy: number): boolean => {
    if (gy < waterLevel + 0.14) return false;
    for (const [ax, az, ar] of avoidCenters) {
      if (Math.hypot(x - ax, z - az) < ar) return false;
    }
    return true;
  };

  // 1. 720 Instanced multi-blade woodblock grass tufts (cool sage & indigo-moss tones)
  const tuftGeo = track(createMultiBladeRiceTuftGeometry());
  const tuftMat = track(
    createWoodblockMaterial(shared, {
      color: '#FFFFFF',
      shadowTint: '#26423D',
      hatchStrength: 0.14,
      shimmerStrength: 0.18,
      windStrength: 0.12,
      windHeightScale: 1.4,
      side: THREE.DoubleSide,
    }),
  );
  const tuftMax = 720;
  const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftMax);
  tuftInst.name = 'DongHoGrassTuftsInstanced';

  const grassPalette = [
    new THREE.Color('#3F6E56'),
    new THREE.Color('#2E5A4C'),
    new THREE.Color('#5A825C'),
    new THREE.Color('#476F64'),
  ];
  const dummy = new THREE.Object3D();
  let placedTufts = 0;

  for (let tries = 0; tries < 3600 && placedTufts < tuftMax; tries++) {
    const rad = 16 + Math.sqrt(rng()) * 155;
    const ang = rng() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const gy = groundHeightAt(x, z);
    if (!isClearLand(x, z, gy)) continue;

    dummy.position.set(x, gy - 0.08, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const sc = 1.65 + rng() * 1.95;
    dummy.scale.set(sc * 1.25, sc, sc * 1.25);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(placedTufts, dummy.matrix);
    tuftInst.setColorAt(placedTufts, grassPalette[placedTufts % grassPalette.length]);
    placedTufts++;
  }
  tuftInst.count = placedTufts;
  tuftInst.instanceMatrix.needsUpdate = true;
  if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
  grp.add(tuftInst);

  // 2. 84 Sculpted mossy slate boulders framing pond banks & inter-zone trails
  const rockGeo = track(new THREE.DodecahedronGeometry(1.0, 2));
  const rPos = rockGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i);
    const vy = rPos.getY(i);
    const vz = rPos.getZ(i);
    const f = 0.86 + Math.sin(vx * 3.1 + vy * 2.7) * 0.12 + Math.cos(vz * 2.9 - vy * 2.2) * 0.08;
    rPos.setXYZ(i, vx * f * 1.22, vy * f * 0.68, vz * f);
  }
  rockGeo.computeVertexNormals();

  const rockMat = track(
    createWoodblockMaterial(shared, {
      color: '#FFFFFF',
      shadowTint: '#243542',
      hatchStrength: 0.34,
      shimmerStrength: 0.25,
    }),
  );
  const rockMax = 84;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockMax);
  rockInst.name = 'DongHoShorelineRocksInstanced';
  const rockPalette = [
    new THREE.Color('#5A6E75'),
    new THREE.Color('#4B6366'),
    new THREE.Color('#6C7A78'),
    new THREE.Color('#3F5957'),
  ];
  let placedRocks = 0;

  // Ring of boulders hugging the Zone 4 lotus pond shoreline
  for (let i = 0; i < 28 && placedRocks < rockMax; i++) {
    const a = (i / 28) * Math.PI * 2 + (rng() - 0.5) * 0.18;
    const rx = 104 + Math.cos(a) * (36 + rng() * 6.5);
    const rz = -12 + Math.sin(a) * (32 + rng() * 6.0);
    // Keep bridge approach on west side clear
    if (rx < 78 && Math.abs(rz + 12) < 5.5) continue;
    const gy = groundHeightAt(rx, rz);
    dummy.position.set(rx, Math.max(waterLevel - 0.15, gy) - 0.18, rz);
    dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    const sc = 0.75 + rng() * 1.35;
    dummy.scale.set(sc * 1.25, sc * 0.72, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);
    rockInst.setColorAt(placedRocks, rockPalette[placedRocks % rockPalette.length]);
    placedRocks++;
  }

  // Scattered meadow stones along avenues between Zones 1-6
  for (let tries = 0; tries < 500 && placedRocks < rockMax; tries++) {
    const rad = 22 + rng() * 135;
    const a = rng() * Math.PI * 2;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    const gy = groundHeightAt(x, z);
    if (!isClearLand(x, z, gy)) continue;
    dummy.position.set(x, gy - 0.22, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const sc = 0.55 + rng() * 0.95;
    dummy.scale.set(sc * 1.3, sc * 0.65, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);
    rockInst.setColorAt(placedRocks, rockPalette[placedRocks % rockPalette.length]);
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  grp.add(rockInst);

  return grp;
}
