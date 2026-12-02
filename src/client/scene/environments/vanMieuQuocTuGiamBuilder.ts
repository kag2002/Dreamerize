import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  createDongSonBronzeTextures,
  getVietnamHeritageHeight
} from '../shaders/vietnamHeritageShader';
import {
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBronzeIncenseTripodParts,
  createForegroundLotusFlowerParts,
  createHueImperialHipRoofGeometry,
  createLanternCapGeometry,
  createLanternCoreGeometry,
  createLotusFinialParts,
  createRibbedLanternShellGeometry,
  createVietnameseCurvedRoofGeometry,
  createWavingSilkFlagMaterial,
  mergeNormalized,
  mulberry32,
  VietnamSharedMaterials,
  VietnamSharedShaders
} from './vietnamGeometryHelpers';
import {
  createAncientStoneLanternParts,
  createBasReliefPanelParts,
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createCuaVongParts,
  createGuardianBeastParts,
  createPhoenixFinialParts,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createSignagePlaqueMesh,
  createSmoothTaperedTubeGeometry,
  SignageAtlas,
  tagMotifIds
} from './vietnamMotifHelpers';
import {
  createVanMieuMaterialPack,
  VAN_MIEU_ATLAS_UV,
  VAN_MIEU_RELIEF_UV,
  VanMieuAtlasKey,
  VanMieuReliefKey
} from '../textures/vanMieuPbrTextures';

export interface VanMieuBuilderInput {
  scene: THREE.Scene;
  renderer?: THREE.WebGLRenderer;
  sharedMaterials: VietnamSharedMaterials;
  leafAtlas: THREE.Texture;
  cachedDongSon?: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  lanternSilkMaterial: THREE.MeshStandardMaterial;
  lanternCoreMaterial: THREE.MeshStandardMaterial;
  sharedShaders?: VietnamSharedShaders | null;
  signageAtlas?: SignageAtlas | null;
  exclusionCircles: Array<{ x: number; z: number; r: number }>;
  incenseSources: Array<{ x: number; y: number; z: number; scale?: number }>;
  extraMaterials: THREE.Material[];
  extraTextures: THREE.Texture[];
  extraAnimatedUniforms: Array<{ uTime: { value: number } }>;
}

function colorizeGeo(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const count = g.attributes.position.count;
  const col = new THREE.Color(hex);
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function addBox(
  parts: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0
): void {
  const b = new THREE.BoxGeometry(w, h, d);
  if (rotX) b.rotateX(rotX);
  if (rotZ) b.rotateZ(rotZ);
  if (rotY) b.rotateY(rotY);
  b.translate(x, y, z);
  parts.push(b);
}

function addCyl(
  parts: THREE.BufferGeometry[],
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotY = 0,
  rotZ = 0
): void {
  const c = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  if (rotX) c.rotateX(rotX);
  if (rotZ) c.rotateZ(rotZ);
  if (rotY) c.rotateY(rotY);
  c.translate(x, y, z);
  parts.push(c);
}

function remapUvRect(
  geo: THREE.BufferGeometry,
  rect: readonly [number, number, number, number],
  pad = 0.002
): THREE.BufferGeometry {
  const [u0, v0, u1, v1] = rect;
  const pu0 = u0 + pad;
  const pv0 = v0 + pad;
  const du = Math.max(0.001, u1 - u0 - pad * 2);
  const dv = Math.max(0.001, v1 - v0 - pad * 2);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = Math.max(0, Math.min(1, uv.getX(i)));
    const v = Math.max(0, Math.min(1, uv.getY(i)));
    uv.setXY(i, pu0 + u * du, pv0 + v * dv);
  }
  return geo;
}

function remapReliefUv(geo: THREE.BufferGeometry, key: VanMieuReliefKey): THREE.BufferGeometry {
  return remapUvRect(geo, VAN_MIEU_RELIEF_UV[key], 0.002);
}

function makeAtlasPlane(
  w: number,
  h: number,
  atlasKey: VanMieuAtlasKey,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0
): THREE.BufferGeometry {
  const geo = remapUvRect(new THREE.PlaneGeometry(w, h), VAN_MIEU_ATLAS_UV[atlasKey], 0.002);
  if (rotX) geo.rotateX(rotX);
  if (rotY) geo.rotateY(rotY);
  geo.translate(x, y, z);
  return geo;
}

/**
 * Helper: Sculpted 3-Tier Stepped Corner Wooden Bracket (`Bẩy Góc / Con Sơn Chồng Rường` — KVC-09)
 */
function addKvcSteppedCornerBracket(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  rotY: number,
  scale = 1.0
): void {
  const tiers: Array<[number, number, number]> = [
    [0.36, 0.14, 0.0],
    [0.62, 0.14, 0.17],
    [0.92, 0.15, 0.34]
  ];
  for (const [reach, th, dy] of tiers) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(reach * scale, 0);
    sh.quadraticCurveTo(reach * scale * 0.92, -th * scale * 0.85, reach * scale * 0.45, -th * scale);
    sh.lineTo(0, -th * scale * 1.15);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.10 * scale, bevelEnabled: false });
    g.translate(0, 0, -0.05 * scale);
    g.rotateY(rotY);
    g.translate(x, y + dy * scale, z);
    parts.push(g);
  }
}

/**
 * Helper: Authentic Khuê Văn Các Dense *Con Tiện* Spindle Balcony Side (`KVC-11`)
 * 4 stepped-cap newel posts, plump LatheGeometry vase spindles spaced every 0.13m,
 * and lowered central window sill bay directly under the circular sunburst window!
 */
function addKvcBalconySide(
  parts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  baseY: number,
  rotY: number,
  lowerCenterBay: boolean
): void {
  const halfLen = 2.78;
  const fullH = 0.76;
  const centerH = lowerCenterBay ? 0.36 : 0.62;
  const spindleProf = [
    new THREE.Vector2(0.024, 0.0),
    new THREE.Vector2(0.036, 0.16),
    new THREE.Vector2(0.022, 0.34),
    new THREE.Vector2(0.040, 0.56),
    new THREE.Vector2(0.024, 1.0)
  ];

  const place = (g: THREE.BufferGeometry) => {
    if (rotY) g.rotateY(rotY);
    g.translate(cx, baseY, cz);
    parts.push(g);
  };

  // 4 chamfered square newel posts with stepped caps dividing side into Left, Center, Right bays
  const postXs = [-halfLen, -0.96, 0.96, halfLen];
  for (const px of postXs) {
    const post = new THREE.BoxGeometry(0.13, fullH + 0.10, 0.13);
    post.translate(px, (fullH + 0.10) * 0.5, 0);
    place(post);
    const cap1 = new THREE.BoxGeometry(0.17, 0.05, 0.17);
    cap1.translate(px, fullH + 0.125, 0);
    place(cap1);
    const cap2 = new THREE.CylinderGeometry(0.03, 0.095, 0.09, 4);
    cap2.rotateY(Math.PI * 0.25);
    cap2.translate(px, fullH + 0.19, 0);
    place(cap2);
  }

  // Build Left, Center, Right bays
  const bays: Array<[number, number, number]> = [
    [-halfLen + 0.07, -0.96 - 0.07, fullH],
    [-0.96 + 0.07, 0.96 - 0.07, centerH],
    [0.96 + 0.07, halfLen - 0.07, fullH]
  ];
  for (const [x0, x1, bh] of bays) {
    const len = x1 - x0;
    const midX = (x0 + x1) * 0.5;
    // Top grooved handrail + bottom sill rail
    const topRail = new THREE.BoxGeometry(len + 0.04, 0.08, 0.11);
    topRail.translate(midX, bh - 0.04, 0);
    place(topRail);
    const botRail = new THREE.BoxGeometry(len + 0.04, 0.07, 0.10);
    botRail.translate(midX, 0.06, 0);
    place(botRail);

    // Dense plump vase-turned spindles (`spacing ≈ 0.14m`)
    const count = Math.max(4, Math.floor(len / 0.165));
    const spH = Math.max(0.16, bh - 0.14);
    for (let i = 0; i < count; i++) {
      const sx = x0 + ((i + 0.5) / count) * len;
      const sp = new THREE.LatheGeometry(spindleProf, 4);
      sp.scale(1, spH, 1);
      sp.translate(sx, 0.09, 0);
      place(sp);
    }
  }
}

/**
 * Helper: Sculpted `ExtrudeGeometry` `Kìm Nóc` Dragon-Head Cloud-Scroll Ridge Finial (`KVC-24`)
 */
function createSculptedKimNocGeo(sx: number, scale = 1.0): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(-0.18, 0.0);
  sh.lineTo(0.28, 0.0);
  sh.quadraticCurveTo(0.42, 0.24, 0.34, 0.52);
  sh.quadraticCurveTo(0.26, 0.76, 0.02, 0.78);
  sh.quadraticCurveTo(-0.14, 0.76, -0.10, 0.60);
  sh.quadraticCurveTo(-0.04, 0.52, 0.08, 0.56);
  sh.quadraticCurveTo(0.16, 0.44, 0.06, 0.28);
  sh.quadraticCurveTo(-0.14, 0.24, -0.18, 0.0);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2
  });
  g.translate(0, 0, -0.07);
  if (sx < 0) g.scale(-scale, scale, scale);
  else g.scale(scale, scale, scale);
  return g;
}

/**
 * Helper: Sculpted `Đầu Đao` Dragon-Tail Corner Crest anchored flush to Hip Ridge (`KVC-26`)
 */
function createSculptedDauDaoGeo(scale = 1.0): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(0.0, 0.0);
  sh.lineTo(0.46, 0.04);
  sh.quadraticCurveTo(0.68, 0.14, 0.64, 0.42);
  sh.quadraticCurveTo(0.56, 0.58, 0.36, 0.52);
  sh.quadraticCurveTo(0.30, 0.44, 0.42, 0.36);
  sh.quadraticCurveTo(0.44, 0.24, 0.20, 0.22);
  sh.lineTo(0.0, 0.16);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: 0.10,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1
  });
  g.translate(0, 0, -0.05);
  g.scale(scale, scale, scale);
  return g;
}

/**
 * Helper: Authentic Giếng Thiên Quang Balustrade Side (`GTQ-07..12`)
 * Zero clipping: 3-tier chamfered stepped-cap posts, recessed plaster `ô hộc` frames,
 * and genuine see-through pierced 4-petal emerald ceramic `gạch thông gió` tiles!
 */
function addGiengThienQuangBalustradeSide(
  plasterParts: THREE.BufferGeometry[],
  ceramicParts: THREE.BufferGeometry[],
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  baseY: number,
  numBays: number,
  skipCenterGate = false
): void {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const totalLen = Math.hypot(dx, dz);
  const rotY = Math.atan2(dx, dz); // local +Z runs along balustrade
  const bayLen = totalLen / numBays;

  const placeOnLine = (g: THREE.BufferGeometry, localX: number, localY: number, alongZ: number) => {
    g.translate(localX, localY, alongZ);
    g.rotateY(rotY);
    g.translate(x0, baseY, z0);
    return g;
  };

  // Posts with Ref 71 3-tier chamfered stepped pyramidal caps
  for (let i = 0; i <= numBays; i++) {
    const along = i * bayLen;
    const isCorner = i === 0 || i === numBays;
    const pw = isCorner ? 0.48 : 0.42;
    const postH = 0.90;
    plasterParts.push(placeOnLine(new THREE.BoxGeometry(pw, postH, pw), 0, postH * 0.5, along));
    // Neck collar
    plasterParts.push(placeOnLine(new THREE.BoxGeometry(pw - 0.04, 0.05, pw - 0.04), 0, postH + 0.025, along));
    // 3-tier chamfered stepped cap (4-sided frustums rotated 45 deg for true beveled slopes!)
    const capTiers: Array<[number, number, number, number]> = [
      [pw + 0.14, pw + 0.18, 0.10, postH + 0.10],
      [pw + 0.02, pw + 0.08, 0.085, postH + 0.19],
      [pw - 0.12, pw - 0.04, 0.065, postH + 0.265]
    ];
    for (const [rT, rB, ch, cy] of capTiers) {
      const fr = new THREE.CylinderGeometry(rT * 0.707, rB * 0.707, ch, 4);
      fr.rotateY(Math.PI * 0.25);
      plasterParts.push(placeOnLine(fr, 0, cy, along));
    }
  }

  // Solid recessed plaster dado bays alternating `ô hộc chìm` frames & pierced emerald ceramic tile windows
  for (let b = 0; b < numBays; b++) {
    if (skipCenterGate && b === Math.floor(numBays / 2)) continue;
    const zStart = b * bayLen + 0.21;
    const zEnd = (b + 1) * bayLen - 0.21;
    const clearLen = zEnd - zStart;
    const zMid = (zStart + zEnd) * 0.5;

    // Continuous stepped base curb & overhanging beveled top rail
    plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.28, 0.14, clearLen + 0.04), 0, 0.07, zMid));
    plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.26, 0.12, clearLen + 0.04), 0, 0.78, zMid));
    plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.20, 0.05, clearLen + 0.02), 0, 0.695, zMid));

    // Subdivide bay into: [Solid Recessed Panel (34%)] — [Pierced Emerald Tile Aperture (32%)] — [Solid Recessed Panel (34%)]
    const winW = Math.min(0.96, clearLen * 0.34);
    const sideW = (clearLen - winW) * 0.5;

    // Left & Right solid recessed plaster panels (`ô hộc chìm`)
    for (const side of [-1, 1]) {
      const pMid = zMid + side * (winW * 0.5 + sideW * 0.5);
      // Recessed core wall (`0.14m` thick)
      plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.14, 0.54, sideW), 0, 0.41, pMid));
      // Raised outer picture-frame rails on both sides (creating crisp recessed shadow!)
      plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.21, 0.07, sideW), 0, 0.64, pMid));
      plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.21, 0.07, sideW), 0, 0.18, pMid));
      plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.21, 0.54, 0.07), 0, 0.41, pMid - sideW * 0.5 + 0.035));
      plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.21, 0.54, 0.07), 0, 0.41, pMid + sideW * 0.5 - 0.035));
    }

    // Center open aperture: top/bottom thin stone sills + 3 see-through pierced 4-petal emerald ceramic `gạch thông gió` tiles!
    plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.20, 0.10, winW + 0.02), 0, 0.19, zMid));
    plasterParts.push(placeOnLine(new THREE.BoxGeometry(0.20, 0.10, winW + 0.02), 0, 0.63, zMid));
    const tileCount = 3;
    const tileSize = Math.min(0.29, (winW - 0.04) / tileCount);
    for (let ti = 0; ti < tileCount; ti++) {
      const tz = zMid - winW * 0.5 + 0.02 + (ti + 0.5) * ((winW - 0.04) / tileCount);
      const tY = 0.41;
      // Outer ceramic frame (open center!)
      for (const s of [-1, 1]) {
        ceramicParts.push(placeOnLine(new THREE.BoxGeometry(0.08, 0.03, tileSize), 0, tY + s * (tileSize * 0.5 - 0.015), tz));
        ceramicParts.push(placeOnLine(new THREE.BoxGeometry(0.08, tileSize, 0.03), 0, tY, tz + s * (tileSize * 0.5 - 0.015)));
      }
      // Pierced 4-petal emerald floral lattice (`hoa chanh`) leaving real see-through daylight voids!
      const ring = new THREE.TorusGeometry(tileSize * 0.26, 0.022, 3, 6);
      ring.rotateY(Math.PI * 0.5);
      ceramicParts.push(placeOnLine(ring, 0, tY, tz));
      for (const ang of [Math.PI * 0.25, -Math.PI * 0.25]) {
        const rib = new THREE.BoxGeometry(0.06, tileSize * 0.88, 0.024);
        rib.rotateX(ang);
        ceramicParts.push(placeOnLine(rib, 0, tY, tz));
      }
    }
  }
}

/**
 * Helper: Sculpted Vietnamese `Cây Si` Bonsai Tree in Stoneware Planter (`KVC-07`, `GTQ-21`, `GTQ-22`)
 */
function addVietnameseBonsai(
  plasterParts: THREE.BufferGeometry[],
  woodParts: THREE.BufferGeometry[],
  foliageParts: THREE.BufferGeometry[],
  bx: number,
  by: number,
  bz: number,
  scale = 1.0,
  seed = 101
): void {
  const rand = mulberry32(seed);
  // Shallow weathered stoneware bowl (`LatheGeometry`)
  const bowlProf = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.42, 0.14),
    new THREE.Vector2(0.46, 0.24),
    new THREE.Vector2(0.41, 0.26),
    new THREE.Vector2(0.36, 0.18)
  ];
  const bowl = new THREE.LatheGeometry(bowlProf, 7);
  bowl.scale(scale, scale, scale);
  bowl.translate(bx, by, bz);
  plasterParts.push(bowl);

  // Twisted S-curved gnarled trunk & 3 spreading boughs
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bx, by + 0.16 * scale, bz),
    new THREE.Vector3(bx + 0.12 * scale, by + 0.44 * scale, bz + 0.06 * scale),
    new THREE.Vector3(bx - 0.10 * scale, by + 0.78 * scale, bz - 0.05 * scale),
    new THREE.Vector3(bx + 0.05 * scale, by + 1.12 * scale, bz + 0.02 * scale)
  ]);
  woodParts.push(createSmoothTaperedTubeGeometry(trunkCurve, 7, 5, (t) => (0.095 - t * 0.055) * scale));

  // 5 flattened horizontal manicured bonsai cloud-pads built from dense crossed leaf cards!
  const pads: Array<[number, number, number, number]> = [
    [-0.42, 0.72, 0.14, 0.44],
    [0.44, 0.84, -0.12, 0.42],
    [-0.26, 1.04, -0.22, 0.38],
    [0.28, 1.12, 0.18, 0.36],
    [0.02, 1.28, 0.0, 0.46]
  ];
  const greens = ['#1f4618', '#2d5f22', '#3f762b', '#4e8a34'];
  for (const [px, py, pz, pr] of pads) {
    // Connecting branch
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, by + (py - 0.14) * scale, bz),
      new THREE.Vector3(bx + px * scale * 0.85, by + (py - 0.04) * scale, bz + pz * scale * 0.85)
    ]);
    woodParts.push(createSmoothTaperedTubeGeometry(bCurve, 3, 4, () => 0.025 * scale));
    // 7 lush 3D tilted foliage cards per manicured bonsai cloud pad (visible from both eye-level & oblique views!)
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + rand() * 0.4;
      const dist = rand() * pr * 0.45 * scale;
      const card = new THREE.PlaneGeometry(pr * 1.28 * scale, pr * 0.96 * scale);
      card.rotateX((rand() - 0.5) * 1.25);
      card.rotateY(a);
      card.rotateZ((rand() - 0.5) * 0.65);
      card.translate(
        bx + px * scale + Math.cos(a) * dist,
        by + (py + (rand() - 0.3) * 0.14) * scale,
        bz + pz * scale + Math.sin(a) * dist
      );
      foliageParts.push(colorizeGeo(card, greens[Math.floor(rand() * greens.length)]));
    }
  }
}

/**
 * Helper: Towering Ancient Hanoi `Muỗm / Sấu / Banyan` Courtyard Tree (`GTQ-16..18`, `BTS-27`, `KVC-32`)
 * Deep billowy multi-tiered emerald canopy screening background skyline while leaving clear walkways below!
 */
function addAncientHanoiTree(
  woodParts: THREE.BufferGeometry[],
  foliageParts: THREE.BufferGeometry[],
  tx: number,
  ty: number,
  tz: number,
  height: number,
  crownR: number,
  seed: number
): void {
  const rand = mulberry32(seed);
  const trunkH = height * 0.48;
  // Flared buttressed banyan trunk
  addCyl(woodParts, crownR * 0.075, crownR * 0.135, trunkH, 6, tx, ty + trunkH * 0.5, tz);

  // 4 spreading primary boughs
  const boughTips: Array<[number, number, number]> = [[tx, ty + height * 0.82, tz]];
  for (let b = 0; b < 4; b++) {
    const ang = (b / 4) * Math.PI * 2 + rand() * 0.5;
    const bx = tx + Math.cos(ang) * crownR * 0.58;
    const bz = tz + Math.sin(ang) * crownR * 0.58;
    const by = ty + trunkH + height * (0.20 + rand() * 0.14);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, ty + trunkH * 0.78, tz),
      new THREE.Vector3((tx + bx) * 0.5, ty + trunkH + height * 0.10, (tz + bz) * 0.5),
      new THREE.Vector3(bx, by, bz)
    ]);
    woodParts.push(createSmoothTaperedTubeGeometry(curve, 3, 4, (t) => crownR * (0.065 - t * 0.035)));
    boughTips.push([bx, by, bz]);
  }

  // Dense lush multi-tone emerald foliage cluster cards across all boughs
  const cDark = new THREE.Color('#183613');
  const cMid = new THREE.Color('#27551f');
  const cLit = new THREE.Color('#427a2d');
  const tmp = new THREE.Color();
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let bi = 0; bi < boughTips.length; bi++) {
    const [cx, cy, cz] = boughTips[bi];
    const subR = bi === 0 ? crownR * 0.76 : crownR * 0.60;
    const cards = bi === 0 ? 14 : 9;
    for (let k = 0; k < cards; k++) {
      const f = (k + 0.5) / cards;
      const ny = (f - 0.15) * 1.15;
      const rRing = Math.sqrt(Math.max(0.04, 1 - Math.min(0.96, ny * ny)));
      const th = k * golden + rand() * 0.4;
      const nx = Math.cos(th) * rRing;
      const nz = Math.sin(th) * rRing;
      const dist = subR * (0.52 + rand() * 0.52);
      const cw = subR * (0.82 + rand() * 0.40);
      const card = new THREE.PlaneGeometry(cw, cw * 0.84);
      card.rotateX((rand() - 0.5) * 1.1);
      card.rotateY(th + (rand() - 0.5) * 1.2);
      card.rotateZ((rand() - 0.5) * 0.7);
      card.translate(cx + nx * dist, cy + ny * subR * 0.58, cz + nz * dist);
      const shade = clamp01((ny + 0.5) * 0.65 + (nx * 0.3 + nz * 0.2));
      if (shade < 0.5) tmp.copy(cDark).lerp(cMid, shade * 2);
      else tmp.copy(cMid).lerp(cLit, (shade - 0.5) * 2);
      foliageParts.push(colorizeGeo(card, `#${tmp.getHexString()}`));
    }
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Helper: Museum-Grade Carved Thanh Hóa Limestone Tortoise & Doctors' Stele (`BTS-01..17`)
 *   - Seamless arched beveled stele monolith seated 6cm INSIDE an integrated mortise saddle (ZERO floating gap!)
 *   - Dedicated planar front/back UV face mapped to `1024×1536` `doctorsSteleFaceMat`
 *   - Lofted high-res monolithic tortoise carapace with top-down radial UVs for `1024×1024` `tortoiseCarapaceMat`
 *   - Anatomically sculpted broad smiling head with iconic dark glossy rubbed crown (`polishedHeadParts`)
 *   - Muscular splayed stone limbs with clawed paws on organic beveled boulder plinth!
 */
function addMuseumTurtleStele(
  limestoneParts: THREE.BufferGeometry[],
  steleFaceParts: THREE.BufferGeometry[],
  carapaceParts: THREE.BufferGeometry[],
  polishedHeadParts: THREE.BufferGeometry[],
  cx: number,
  y: number,
  cz: number,
  rotY: number,
  scale: number,
  eraIdx: number
): void {
  const wScale = 0.94 + (eraIdx % 3) * 0.05;
  const hScale = 0.94 + ((eraIdx + 1) % 3) * 0.06;
  const s = scale;

  const transformLocal = (g: THREE.BufferGeometry) => {
    if (rotY) g.rotateY(rotY);
    g.translate(cx, y, cz);
    return g;
  };

  // 1. Organic chamfered monolithic limestone boulder plinth (`Đế rùa`, BTS-16)
  const plinth = new THREE.CylinderGeometry(0.68 * s, 0.74 * s, 0.11 * s, 8);
  plinth.scale(0.96, 1.0, 1.24);
  plinth.translate(0, 0.055 * s, 0.04 * s);
  limestoneParts.push(transformLocal(plinth));

  // 2. Lofted High-Res Monolithic Tortoise Carapace (`Mai Rùa Lục Giác`, BTS-11 & BTS-12)
  const radSegs = 8;
  const elevSegs = 3;
  const posArr: number[] = [];
  const uvArr: number[] = [];
  const idxArr: number[] = [];
  for (let ei = 0; ei <= elevSegs; ei++) {
    const f = ei / elevSegs; // 0 = rim, 1 = apex
    const ringR = Math.cos(f * Math.PI * 0.48);
    // Flattened stately dorsal dome + subtly flared rim skirt
    const ry = (0.14 + Math.sin(f * Math.PI * 0.5) * 0.34 + (f < 0.15 ? (0.15 - f) * 0.06 : 0)) * s;
    for (let ri = 0; ri <= radSegs; ri++) {
      const a = (ri / radSegs) * Math.PI * 2;
      const px = Math.cos(a) * ringR * 0.64 * s;
      const pz = Math.sin(a) * ringR * 0.80 * s;
      posArr.push(px, ry, pz);
      uvArr.push(0.5 + (px / (1.32 * s)), 0.5 + (pz / (1.64 * s)));
    }
  }
  const stride = radSegs + 1;
  for (let ei = 0; ei < elevSegs; ei++) {
    for (let ri = 0; ri < radSegs; ri++) {
      const a = ei * stride + ri;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idxArr.push(a, c, b, b, c, d);
    }
  }
  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  shellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  shellGeo.setIndex(idxArr);
  shellGeo.computeVertexNormals();
  carapaceParts.push(transformLocal(shellGeo));

  // 3. Sculpted Broad Smiling Tortoise Head & Neck (`Đầu Rùa`, BTS-13) + Glossy Dark Rubbed Crown (`BTS-14`!)
  const neck = new THREE.CylinderGeometry(0.16 * s, 0.21 * s, 0.34 * s, 6);
  neck.rotateX(Math.PI * 0.5);
  neck.translate(0, 0.21 * s, 0.66 * s);
  limestoneParts.push(transformLocal(neck));

  const head = new THREE.SphereGeometry(0.20 * s, 7, 5);
  head.scale(1.06, 0.86, 1.18);
  head.translate(0, 0.22 * s, 0.84 * s);
  limestoneParts.push(transformLocal(head));

  // Iconic dark glossy rubbed forehead crown cap (`Đầu rùa xoa bóng` — exact Ref 47 signature!)
  const crownCap = new THREE.SphereGeometry(0.185 * s, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.44);
  crownCap.scale(1.04, 0.88, 1.12);
  crownCap.translate(0, 0.232 * s, 0.84 * s);
  polishedHeadParts.push(transformLocal(crownCap));

  // 4. Four Muscular Splayed Stone Limbs with Webbed Clawed Paws (`BTS-15`) + Tucked Tail (`BTS-16`)
  const legSpecs: Array<[number, number, number]> = [
    [-0.46, 0.54, 0.48],
    [0.46, 0.54, -0.48],
    [-0.48, -0.48, -0.35],
    [0.48, -0.48, 0.35]
  ];
  for (const [lx, lz, yaw] of legSpecs) {
    const leg = new THREE.CylinderGeometry(0.12 * s, 0.16 * s, 0.24 * s, 6);
    leg.scale(1.1, 1.0, 1.35);
    leg.rotateY(yaw);
    leg.translate(lx * s, 0.16 * s, lz * s);
    limestoneParts.push(transformLocal(leg));
    // 3 prominent carved rounded stone claws on each front paw
    if (lz > 0) {
      for (const co of [-0.075, 0, 0.075]) {
        const claw = new THREE.ConeGeometry(0.036 * s, 0.095 * s, 4);
        claw.rotateX(Math.PI * 0.5);
        claw.translate((lx + co) * s, 0.10 * s, (lz + 0.17) * s);
        limestoneParts.push(transformLocal(claw));
      }
    }
  }
  const tail = new THREE.ConeGeometry(0.09 * s, 0.24 * s, 4);
  tail.rotateX(-Math.PI * 0.42);
  tail.translate(0, 0.14 * s, -0.84 * s);
  limestoneParts.push(transformLocal(tail));

  // 5. Integrated Monolithic Mortise Saddle (`Ổ mộng`, rooted deep inside dome y = 0.34..0.56 -> ZERO air gap! BTS-02)
  const steleW = 0.98 * s * wScale;
  const steleD = 0.19 * s;
  const shaftH = 1.18 * s * hScale;
  const archR = steleW * 0.5;
  const totalSteleH = shaftH + archR;

  const saddle = new THREE.BoxGeometry(steleW + 0.14 * s, 0.24 * s, steleD + 0.18 * s);
  saddle.translate(0, 0.45 * s, -0.02 * s);
  limestoneParts.push(transformLocal(saddle));

  // 6. Seamless Arched Limestone Stele Monolith (`ExtrudeGeometry`, 6-seg smooth arch — BTS-03)
  const stShape = new THREE.Shape();
  stShape.moveTo(-archR, 0);
  stShape.lineTo(archR, 0);
  stShape.lineTo(archR * 0.97, shaftH);
  stShape.absarc(0, shaftH, archR * 0.97, 0, Math.PI, false);
  stShape.closePath();

  const steleBody = new THREE.ExtrudeGeometry(stShape, {
    depth: steleD,
    bevelEnabled: false,
    curveSegments: 6
  });
  steleBody.translate(0, 0.50 * s, -steleD * 0.5 - 0.02 * s);
  limestoneParts.push(transformLocal(steleBody));

  // 7. High-Resolution Carved Front & Back Stele Face Planes mapped cleanly 0..1 to `1024×1536` `doctorsSteleFaceMat` (`BTS-05..10`)
  const faceShape = new THREE.Shape();
  faceShape.moveTo(-archR * 0.96, 0);
  faceShape.lineTo(archR * 0.96, 0);
  faceShape.lineTo(archR * 0.94, shaftH);
  faceShape.absarc(0, shaftH, archR * 0.94, 0, Math.PI, false);
  faceShape.closePath();
  for (const faceSign of [1, -1]) {
    const faceGeo = new THREE.ShapeGeometry(faceShape, 6);
    const fPos = faceGeo.attributes.position;
    const fUv = faceGeo.attributes.uv;
    for (let vi = 0; vi < fPos.count; vi++) {
      const fx = fPos.getX(vi);
      const fy = fPos.getY(vi);
      fUv.setXY(vi, (fx + archR) / (archR * 2), fy / totalSteleH);
    }
    if (faceSign < 0) faceGeo.rotateY(Math.PI);
    faceGeo.translate(0, 0.51 * s, faceSign * (steleD * 0.5 + 0.008 * s) - 0.02 * s);
    steleFaceParts.push(transformLocal(faceGeo));
  }
}

/**
 * Helper: Sculpted Bát Tràng Cobalt Blue-and-White Porcelain Vase + Botanical Bouquet (`DDT-21`, `DDT-22`)
 */
function addPorcelainVaseWithFlowers(
  atlasParts: THREE.BufferGeometry[],
  solidColorParts: THREE.BufferGeometry[],
  vx: number,
  vy: number,
  vz: number,
  scale: number,
  flowerStyle: 'pink_lily' | 'yellow_chrysanthemum' | 'white_lily',
  seed: number
): void {
  const rand = mulberry32(seed);
  // Classic baluster `LatheGeometry` Bát Tràng porcelain vase mapped to `VAN_MIEU_ATLAS_UV.porcelain`!
  const prof = [
    new THREE.Vector2(0.08, 0.0),
    new THREE.Vector2(0.095, 0.04),
    new THREE.Vector2(0.075, 0.08),
    new THREE.Vector2(0.145, 0.20),
    new THREE.Vector2(0.15, 0.29),
    new THREE.Vector2(0.078, 0.37),
    new THREE.Vector2(0.085, 0.43),
    new THREE.Vector2(0.115, 0.46)
  ];
  const vase = new THREE.LatheGeometry(prof, 8);
  const [u0, v0, u1, v1] = VAN_MIEU_ATLAS_UV.porcelain;
  const uv = vase.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  }
  vase.scale(scale, scale, scale);
  vase.translate(vx, vy, vz);
  atlasParts.push(vase);

  // Sculpted stems, lanceolate leaves & multi-petal botanical blooms (ZERO sphere blobs!)
  const stemCount = flowerStyle === 'yellow_chrysanthemum' ? 10 : 6;
  for (let k = 0; k < stemCount; k++) {
    const a = (k / stemCount) * Math.PI * 2 + rand() * 0.4;
    const spread = (0.12 + rand() * 0.16) * scale;
    const h = (0.28 + rand() * 0.24) * scale;
    const tipX = vx + Math.cos(a) * spread;
    const tipZ = vz + Math.sin(a) * spread;
    const tipY = vy + 0.42 * scale + h;

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vx, vy + 0.38 * scale, vz),
      new THREE.Vector3(vx + Math.cos(a) * spread * 0.45, vy + 0.42 * scale + h * 0.55, vz + Math.sin(a) * spread * 0.45),
      new THREE.Vector3(tipX, tipY, tipZ)
    ]);
    solidColorParts.push(
      colorizeGeo(new THREE.TubeGeometry(stemCurve, 4, 0.008 * scale, 3, false), '#2a5620')
    );

    // Pointed green leaf along stem
    const leaf = new THREE.ConeGeometry(0.028 * scale, 0.14 * scale, 4);
    leaf.rotateZ(0.85);
    leaf.rotateY(a);
    leaf.translate(
      vx + Math.cos(a) * spread * 0.55,
      vy + 0.44 * scale + h * 0.42,
      vz + Math.sin(a) * spread * 0.55
    );
    solidColorParts.push(colorizeGeo(leaf, '#326626'));

    if (flowerStyle === 'yellow_chrysanthemum') {
      // Layered golden chrysanthemum petals
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2;
        const pet = new THREE.ConeGeometry(0.022 * scale, 0.055 * scale, 4);
        pet.rotateZ(Math.PI * 0.38);
        pet.rotateY(pa);
        pet.translate(tipX + Math.cos(pa) * 0.018 * scale, tipY, tipZ + Math.sin(pa) * 0.018 * scale);
        solidColorParts.push(colorizeGeo(pet, p % 2 === 0 ? '#f6cc1c' : '#e4ad10'));
      }
    } else {
      // 6-petal curved Asiatic lily trumpet (pink-crimson or creamy-white!)
      const pCol = flowerStyle === 'pink_lily' ? '#c82654' : '#fffdf0';
      const pCol2 = flowerStyle === 'pink_lily' ? '#e87898' : '#f7f1d4';
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2;
        const pet = new THREE.ConeGeometry(0.030 * scale, 0.115 * scale, 4);
        pet.rotateZ(0.95);
        pet.rotateY(pa);
        pet.translate(tipX + Math.cos(pa) * 0.036 * scale, tipY + 0.01 * scale, tipZ + Math.sin(pa) * 0.036 * scale);
        solidColorParts.push(colorizeGeo(pet, p % 2 === 0 ? pCol : pCol2));
      }
      const stamen = new THREE.SphereGeometry(0.016 * scale, 5, 4);
      stamen.translate(tipX, tipY + 0.012 * scale, tipZ);
      solidColorParts.push(colorizeGeo(stamen, '#f2b824'));
    }
  }
}

/**
 * Helper: Sculpted Bronze Crane Standing on Tortoise (`Hạc Chầu Quy`, DDT-26)
 */
function addSculptedBronzeCraneOnTortoise(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  rotY: number,
  scale = 1.0
): void {
  const s = scale;
  const place = (g: THREE.BufferGeometry) => {
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    parts.push(g);
  };
  // Tortoise base (`Quy`)
  const shell = new THREE.SphereGeometry(0.24 * s, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  shell.scale(0.92, 0.72, 1.28);
  shell.translate(0, 0.08 * s, 0);
  place(shell);
  const tHead = new THREE.SphereGeometry(0.065 * s, 8, 6);
  tHead.translate(0, 0.11 * s, 0.32 * s);
  place(tHead);
  for (const [lx, lz] of [[-0.16, 0.18], [0.16, 0.18], [-0.16, -0.18], [0.16, -0.18]]) {
    const leg = new THREE.CylinderGeometry(0.035 * s, 0.042 * s, 0.11 * s, 6);
    leg.translate(lx * s, 0.055 * s, lz * s);
    place(leg);
  }
  // Slender articulated crane legs
  for (const sx of [-0.065, 0.065]) {
    const leg = new THREE.CylinderGeometry(0.018 * s, 0.020 * s, 0.68 * s, 6);
    leg.translate(sx * s, 0.52 * s, 0);
    place(leg);
  }
  // Sculpted feathered teardrop body + folded wing plates + tail plume
  const body = new THREE.SphereGeometry(0.19 * s, 8, 6);
  body.scale(0.84, 0.96, 1.38);
  body.rotateX(-0.22);
  body.translate(0, 0.96 * s, -0.02 * s);
  place(body);
  const tail = new THREE.ConeGeometry(0.11 * s, 0.34 * s, 7);
  tail.rotateX(-Math.PI * 0.68);
  tail.translate(0, 0.86 * s, -0.32 * s);
  place(tail);
  // Graceful S-curved neck + head + tapered beak holding lotus stem
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.06 * s, 0.12 * s),
    new THREE.Vector3(0, 1.34 * s, 0.22 * s),
    new THREE.Vector3(0, 1.56 * s, 0.10 * s),
    new THREE.Vector3(0, 1.72 * s, 0.18 * s)
  ]);
  place(createSmoothTaperedTubeGeometry(neckCurve, 7, 6, (t) => (0.045 - t * 0.016) * s));
  const cHead = new THREE.SphereGeometry(0.055 * s, 8, 6);
  cHead.translate(0, 1.74 * s, 0.20 * s);
  place(cHead);
  const beak = new THREE.ConeGeometry(0.020 * s, 0.16 * s, 5);
  beak.rotateX(Math.PI * 0.56);
  beak.translate(0, 1.72 * s, 0.30 * s);
  place(beak);
}

/**
 * Builds the complete Museum-Grade Văn Miếu — Quốc Tử Giám Complex (`KhueVanCacComplex`),
 * implementing all 125 QC audit items (`KVC-01..32`, `GTQ-01..31`, `BTS-01..30`, `DDT-01..32`).
 */
export function buildVanMieuQuocTuGiamComplex(input: VanMieuBuilderInput): THREE.Group {
  const {
    scene,
    renderer,
    sharedMaterials: shared,
    leafAtlas,
    cachedDongSon,
    lanternSilkMaterial,
    lanternCoreMaterial,
    sharedShaders,
    signageAtlas,
    exclusionCircles,
    incenseSources,
    extraMaterials,
    extraTextures,
    extraAnimatedUniforms
  } = input;

  const group = new THREE.Group();
  group.name = 'KhueVanCacComplex';

  const courtY = getVietnamHeritageHeight(0, 0); // 1.45m
  exclusionCircles.push(
    { x: 0, z: 0, r: 18.0 },
    { x: 0, z: 16, r: 12.0 },
    { x: 0, z: 36, r: 11.0 },
    { x: 0, z: 54, r: 14.0 }
  );

  // Build our lean 14-material museum PBR & Hanzi Calligraphy Pack
  const vm = createVanMieuMaterialPack(renderer);
  extraMaterials.push(...vm.allMaterials);
  extraTextures.push(...vm.allTextures);

  // Shared canonical materials (ZERO redundant extra materials!)
  const stoneMat = shared.stone;
  const wellPlasterMat = shared.agedPlaster ?? shared.whitePlaster;
  const steleLimestoneMat = shared.mossyPlaster ?? shared.agedPlaster ?? shared.stone;
  const ancientBrickMat = shared.weatheredImperialBrick ?? shared.stone;
  const batTrangMat = shared.batTrangFloor ?? shared.stone;
  const ironwoodMat = shared.darkIronwood ?? shared.darkWood;
  const bronzeMat = shared.bronzePatina ?? shared.bronze;
  const goldMat = shared.gold;
  const jadeCeramicMat = shared.jadeRoof ?? wellPlasterMat;

  // Geometry merge buckets
  const stoneParts: THREE.BufferGeometry[] = [];
  const wellPlasterParts: THREE.BufferGeometry[] = [];
  const kvcPierReliefParts: THREE.BufferGeometry[] = [];
  const kvcCrimsonParts: THREE.BufferGeometry[] = [];
  const kvcFriezeParts: THREE.BufferGeometry[] = [];
  const kvcRoofParts: THREE.BufferGeometry[] = [];
  const ancientBrickParts: THREE.BufferGeometry[] = [];
  const ironwoodParts: THREE.BufferGeometry[] = [];
  const ngoiChieuParts: THREE.BufferGeometry[] = [];
  const batTrangParts: THREE.BufferGeometry[] = [];
  const greenCeramicParts: THREE.BufferGeometry[] = [];
  const steleLimestoneParts: THREE.BufferGeometry[] = [];
  const steleFaceParts: THREE.BufferGeometry[] = [];
  const carapaceParts: THREE.BufferGeometry[] = [];
  const polishedHeadParts: THREE.BufferGeometry[] = [];
  const sanctuaryCrimsonParts: THREE.BufferGeometry[] = [];
  const sanctuaryGoldParts: THREE.BufferGeometry[] = [];
  const confuciusHeroParts: THREE.BufferGeometry[] = [];
  const calligraphyAtlasParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const solidColorParts: THREE.BufferGeometry[] = []; // vertex-colored botanicals, dark beard, tray, lotus, moss!
  const foliageCardParts: THREE.BufferGeometry[] = []; // leafAtlas alpha-tested Hanoi trees, bonsai & hedges!

  const signageCtx = {
    extraTextures,
    extraMaterials,
    signageAtlas: signageAtlas ?? undefined
  };

  // =================================================================================================
  // SECTION 1: SPAWN PROMENADE, ANTI-GLARE TRỐNG ĐỒNG ĐÔNG SƠN MEDALLION, NON-BLOOMING TRIPODS & LOTUS BASINS
  // (GTQ-25..GTQ-29)
  // =================================================================================================
  const dongSon =
    cachedDongSon ??
    (() => {
      const t = createDongSonBronzeTextures(512, renderer);
      extraTextures.push(t.map, t.normalMap, t.roughnessMap);
      return t;
    })();
  // Anti-glare museum antique patinated bronze (GTQ-25: deeper color #a48a62, roughness 0.74, metalness 0.24!)
  const drumPlazaMat = new THREE.MeshStandardMaterial({
    color: '#a48a62',
    map: dongSon.map,
    normalMap: dongSon.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: dongSon.roughnessMap,
    roughness: 0.74,
    metalness: 0.24
  });
  extraMaterials.push(drumPlazaMat);

  const drumGeo = new THREE.CylinderGeometry(6.45, 6.55, 0.05, 32);
  const drumMesh = new THREE.Mesh(drumGeo, [bronzeMat, drumPlazaMat, bronzeMat]);
  const drumCenterY = getVietnamHeritageHeight(0, 16) + 0.025;
  drumMesh.position.set(0, drumCenterY, 16);
  drumMesh.receiveShadow = true;
  drumMesh.name = 'DongSonPlazaMedallion';
  group.add(drumMesh);

  // Flush carved dark Thanh Hóa stone ring curb embedding the medallion (GTQ-26!)
  const curbRingShape = new THREE.Shape();
  curbRingShape.absarc(0, 0, 7.05, 0, Math.PI * 2, false);
  const curbHole = new THREE.Path();
  curbHole.absarc(0, 0, 6.48, 0, Math.PI * 2, true);
  curbRingShape.holes.push(curbHole);
  const curbRingGeo = new THREE.ExtrudeGeometry(curbRingShape, {
    depth: 0.065,
    bevelEnabled: false,
    curveSegments: 24
  });
  curbRingGeo.rotateX(-Math.PI * 0.5);
  curbRingGeo.translate(0, drumCenterY - 0.015, 16);
  stoneParts.push(curbRingGeo);

  // Stepped promenade tiers & weathered grey granite step curbs (GTQ-29 — zero stark white glare bar!)
  for (const tz of [48.0, 36.0, 24.5]) {
    const ty = getVietnamHeritageHeight(0, tz);
    const tierW = tz === 48.0 ? 9.6 : 16.6;
    addBox(stoneParts, tierW, 0.24, 1.35, 0, ty + 0.06, tz);
    addBox(wellPlasterParts, tierW + 0.16, 0.12, 0.26, 0, ty + 0.17, tz + 0.56);
  }
  for (const side of [-1, 1]) {
    const midY = getVietnamHeritageHeight(side * 4.5, 52.4);
    addBox(wellPlasterParts, 0.36, 0.11, 8.2, side * 4.5, midY + 0.04, 52.4);
  }
  for (const pz of [50.4, 52.8, 55.2]) {
    const py = getVietnamHeritageHeight(0, pz);
    addBox(stoneParts, 8.6, 0.05, 0.68, 0, py + 0.025, pz);
  }

  // Four Monumental *Trụ biểu* Ceremonial Pillars along south promenade (z = 41, 28)
  for (const tz of [41.0, 28.0]) {
    for (const side of [-1, 1]) {
      const px = side * 8.5;
      const py = getVietnamHeritageHeight(px, tz);
      addBox(stoneParts, 0.68, 3.6, 0.68, px, py + 1.8, tz);
      addBox(wellPlasterParts, 0.92, 0.34, 0.92, px, py + 3.72, tz);
      addCyl(goldParts, 0.28, 0.38, 0.32, 8, px, py + 4.02, tz);
      const flameBud = new THREE.ConeGeometry(0.22, 0.56, 8);
      flameBud.translate(px, py + 4.44, tz);
      goldParts.push(flameBud);
    }
  }

  // Four Bronze Incense Tripods on weathered grey stone pedestals (GTQ-27: zero glowing white blobs, slender incense wisps!)
  for (const [ux, uz, uScale] of [
    [-5.8, 22.5, 1.05],
    [5.8, 22.5, 1.05],
    [-3.35, 51.4, 0.92],
    [3.35, 51.4, 0.92]
  ] as const) {
    const uy = getVietnamHeritageHeight(ux, uz);
    const tripod = createBronzeIncenseTripodParts(ux, uy, uz, uScale);
    wellPlasterParts.push(...tripod.limestoneParts);
    bronzeParts.push(...tripod.bronzeParts, ...tripod.goldParts);
    incenseSources.push({ x: ux, y: tripod.smokeY, z: uz, scale: uScale * 0.44 });
  }

  // Twin Foreground Lotus Basins at (±9.4, 48.5) — vertex-colored foliage/flowers (0 extra materials!)
  const fgRand = mulberry32(771122);
  const lanternPositions: THREE.Vector3[] = [];
  for (const side of [-1, 1]) {
    const bx = side * 9.4;
    const bz = 48.5;
    const by = getVietnamHeritageHeight(bx, bz);
    const waterY = by + 0.28;
    exclusionCircles.push({ x: bx, z: bz, r: 6.2 });
    for (const sz of [-5.3, 5.3]) {
      addBox(stoneParts, 7.8, 0.26, 0.44, bx, by + 0.03, bz + sz);
      addBox(wellPlasterParts, 7.9, 0.16, 0.52, bx, by + 0.24, bz + sz);
    }
    for (const sx of [-3.65, 3.65]) {
      addBox(stoneParts, 0.44, 0.26, 11.0, bx + sx, by + 0.03, bz);
      addBox(wellPlasterParts, 0.52, 0.16, 11.1, bx + sx, by + 0.24, bz);
    }
    for (const sz of [-5.3, 5.3]) {
      for (const sx of [-3.65, 3.65]) {
        const cx = bx + sx;
        const cz = bz + sz;
        addBox(wellPlasterParts, 0.58, 0.54, 0.58, cx, by + 0.27, cz);
        wellPlasterParts.push(...createLotusFinialParts(cx, by + 0.54, cz, 0.72));
      }
    }
    const wPlane = new THREE.PlaneGeometry(7.0, 10.4);
    wPlane.rotateX(-Math.PI * 0.5);
    wPlane.translate(bx, waterY, bz);
    solidColorParts.push(colorizeGeo(wPlane, '#4b5b2a'));

    for (let k = 0; k < 28; k++) {
      const px = bx + (fgRand() - 0.5) * 5.8;
      const pz = bz + (fgRand() - 0.5) * 9.0;
      const padR = 0.24 + fgRand() * 0.20;
      const pad = new THREE.CircleGeometry(padR, 8, 0.2, Math.PI * 1.82);
      pad.rotateX(-Math.PI * 0.5);
      pad.rotateY(fgRand() * Math.PI * 2);
      pad.translate(px, waterY + 0.02 + fgRand() * 0.06, pz);
      solidColorParts.push(colorizeGeo(pad, k % 2 === 0 ? '#2c6c34' : '#3a7c3a'));
    }
    for (let f = 0; f < 8; f++) {
      const fx = bx + (fgRand() - 0.5) * 5.4;
      const fz = bz + (fgRand() - 0.5) * 8.6;
      const flower = createForegroundLotusFlowerParts(fx, waterY, fz, 0.16 + fgRand() * 0.24, 0.95 + fgRand() * 0.35, 0.4 + fgRand() * 0.55, fgRand() * Math.PI * 2);
      for (const g of flower.stemParts) solidColorParts.push(colorizeGeo(g, '#28602c'));
      for (const g of flower.petalParts) solidColorParts.push(colorizeGeo(g, '#e87ca4'));
      for (const g of flower.coreParts) solidColorParts.push(colorizeGeo(g, '#ecc038'));
    }
  }

  // Ceremonial Stone Balustrades STRICTLY SOUTH of Khuê Văn Các (`z = 8..14` & `28..40`, GTQ-13: ZERO stray rails/lanterns blocking Khuê Văn Các wing walls!)
  for (const [zStart, zEnd] of [
    [8, 14],
    [28, 40]
  ] as const) {
    for (let z = zStart; z <= zEnd + 0.01; z += 6.0) {
      for (const side of [-1, 1]) {
        const px = side * 8.5;
        const py = getVietnamHeritageHeight(px, z);
        addBox(stoneParts, 0.46, 1.15, 0.46, px, py + 0.56, z);
        addBox(wellPlasterParts, 0.58, 0.15, 0.58, px, py + 1.18, z);
        if (z + 6.0 <= zEnd + 0.01) {
          const nextY = getVietnamHeritageHeight(px, z + 6.0);
          const len = Math.hypot(6.0, nextY - py);
          addBox(stoneParts, 0.20, 0.16, len, px, (py + nextY) * 0.5 + 0.86, z + 3.0, 0, Math.atan2(py - nextY, 6.0));
        }
        if (z >= 28) lanternPositions.push(new THREE.Vector3(px, py + 1.26, z));
      }
    }
  }

  // =================================================================================================
  // SECTION 2: KHUÊ VĂN CÁC — AUTHENTIC *LẦU VUÔNG 8 MÁI* (KVC-01..KVC-32)
  // =================================================================================================
  // Low authentic 2-step square stone platform (`0.48m` total rise — KVC-01, zero giant pyramid/wave rails!)
  const plinthTop = courtY + 0.48;
  addBox(stoneParts, 7.4, 0.34, 7.4, 0, courtY + 0.07, 0);
  addBox(stoneParts, 6.8, 0.26, 6.8, 0, courtY + 0.35, 0);
  addBox(wellPlasterParts, 6.92, 0.07, 6.92, 0, plinthTop - 0.02, 0);
  // Compact 2-riser South & North steps
  for (const dirZ of [-1, 1]) {
    addBox(stoneParts, 3.4, 0.24, 0.62, 0, courtY + 0.12, dirZ * 3.92);
    addBox(stoneParts, 3.4, 0.24, 0.52, 0, courtY + 0.34, dirZ * 3.55);
  }

  // 4 Open Corner Square Lime-Plaster Piers (1.02m × 3.55m) with 16 Sculpted *Tứ Quý / Sóng Nước* Relief Faces (`KVC-02..05`)
  const pierH = 3.55;
  const pierOffsets: Array<[number, number]> = [
    [-2.44, -2.44],
    [2.44, -2.44],
    [-2.44, 2.44],
    [2.44, 2.44]
  ];
  for (const [ox, oz] of pierOffsets) {
    // 2-step subtle damp weathered socle (NO oversized capital! KVC-04)
    addBox(stoneParts, 1.14, 0.10, 1.14, ox, plinthTop + 0.05, oz);
    addBox(wellPlasterParts, 1.07, 0.08, 1.07, ox, plinthTop + 0.14, oz);
    // Main pier core flush into perimeter lintel
    addBox(wellPlasterParts, 1.02, pierH, 1.02, ox, plinthTop + pierH * 0.5, oz);
    // All 4 vertical faces mapped cleanly 0..1 to `512×1024` `kvcPierReliefMat`!
    for (const faceRy of [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5]) {
      const rp = new THREE.PlaneGeometry(0.98, pierH - 0.14);
      rp.translate(0, 0, 0.516);
      rp.rotateY(faceRy);
      rp.translate(ox, plinthTop + pierH * 0.5 + 0.04, oz);
      kvcPierReliefParts.push(rp);
    }
  }

  // Flush perimeter ring lintels + recessed weathered cinnabar wooden tie-beams + dark-crimson plank soffit (`KVC-06`)
  const beamY = plinthTop + pierH + 0.12;
  for (const side of [-1, 1]) {
    addBox(wellPlasterParts, 5.90, 0.24, 1.02, 0, beamY, side * 2.44);
    addBox(wellPlasterParts, 1.02, 0.24, 5.90, side * 2.44, beamY, 0);
    // Inset weathered cinnabar wooden lintel strip visible right under the frieze on all 4 sides!
    addBox(kvcCrimsonParts, 3.92, 0.16, 0.94, 0, plinthTop + pierH - 0.04, side * 2.44);
    addBox(kvcCrimsonParts, 0.94, 0.16, 3.92, side * 2.44, plinthTop + pierH - 0.04, 0);
  }
  // Dark-crimson timber underside ceiling + 5 cross-joists spanning the open walk-through
  addBox(kvcCrimsonParts, 4.95, 0.08, 4.95, 0, plinthTop + pierH + 0.04, 0);
  for (let j = -2; j <= 2; j++) {
    addBox(ironwoodParts, 4.85, 0.12, 0.11, 0, plinthTop + pierH - 0.04, j * 0.98);
  }

  // Carved 6-Bay Under-Balcony Frieze (`Yếm chạm rồng mây`, height 0.34m — KVC-10) + Slim Recessed Deck (`KVC-12`)
  const friezeY = beamY + 0.29;
  const upperFloorY = friezeY + 0.22;
  addBox(kvcCrimsonParts, 5.88, 0.34, 5.88, 0, friezeY, 0);
  // Projecting stepped weathered molding shelves top & bottom of frieze
  addBox(wellPlasterParts, 6.04, 0.06, 6.04, 0, friezeY - 0.18, 0);
  addBox(wellPlasterParts, 6.04, 0.06, 6.04, 0, friezeY + 0.18, 0);
  for (const faceRy of [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5]) {
    const fp = new THREE.PlaneGeometry(5.92, 0.32);
    fp.translate(0, 0, 2.96);
    fp.rotateY(faceRy);
    fp.translate(0, friezeY, 0);
    kvcFriezeParts.push(fp);
  }
  addBox(kvcCrimsonParts, 5.56, 0.10, 5.56, 0, upperFloorY + 0.05, 0);

  // Authentic Dense *Con Tiện* Spindle Balcony (`KVC-11` — 4 capped posts, ~10 spindles/bay, lowered center window sill!)
  const balY = upperFloorY + 0.10;
  addKvcBalconySide(kvcCrimsonParts, 0, 2.78, balY, 0, true);
  addKvcBalconySide(kvcCrimsonParts, 0, -2.78, balY, Math.PI, true);
  addKvcBalconySide(kvcCrimsonParts, 2.78, 0, balY, Math.PI * 0.5, false);
  addKvcBalconySide(kvcCrimsonParts, -2.78, 0, balY, -Math.PI * 0.5, false);

  // Upper Pavilion Walls & Aligned 12 Flush Timber Columns (`±2.12m` — KVC-16!)
  const wallHalf = 2.12;
  const wallH = 2.48;
  const winCenterY = upperFloorY + 1.24;
  for (const [cx, cz, r] of [
    [-2.12, -2.12, 0.135],
    [2.12, -2.12, 0.135],
    [-2.12, 2.12, 0.135],
    [2.12, 2.12, 0.135],
    [-0.90, 2.12, 0.105],
    [0.90, 2.12, 0.105],
    [-0.90, -2.12, 0.105],
    [0.90, -2.12, 0.105],
    [2.12, -0.90, 0.105],
    [2.12, 0.90, 0.105],
    [-2.12, -0.90, 0.105],
    [-2.12, 0.90, 0.105]
  ]) {
    addCyl(kvcCrimsonParts, r * 0.94, r, wallH + 0.12, 8, cx, upperFloorY + wallH * 0.5 + 0.06, cz);
  }
  for (const side of [-1, 1]) {
    addBox(kvcCrimsonParts, 4.44, 0.16, 0.18, 0, upperFloorY + wallH + 0.04, side * wallHalf);
    addBox(kvcCrimsonParts, 0.18, 0.16, 4.44, side * wallHalf, upperFloorY + wallH + 0.04, 0);
  }

  // Upper Wall Spandrels, Bold Chamfered `Cửa Sổ Mặt Trời` + 8 Turned Corner Sun-Rays + 8 Flush Hanzi `Câu Đối` (`KVC-13..18`)
  // (ZERO duplicate floating sun-windows! ZERO North Latin plaque!)
  const sunRingShape = new THREE.Shape();
  sunRingShape.absarc(0, 0, 0.80, 0, Math.PI * 2, false);
  const sunHole = new THREE.Path();
  sunHole.absarc(0, 0, 0.65, 0, Math.PI * 2, true);
  sunRingShape.holes.push(sunHole);
  const rayProf = [
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.048, 0.18),
    new THREE.Vector2(0.036, 0.30),
    new THREE.Vector2(0.038, 0.70),
    new THREE.Vector2(0.048, 0.82),
    new THREE.Vector2(0.036, 1.0)
  ];

  const kvcFaces: Array<[number, number, number]> = [
    [0, wallHalf, 0],
    [0, -wallHalf, Math.PI],
    [wallHalf, 0, Math.PI * 0.5],
    [-wallHalf, 0, -Math.PI * 0.5]
  ];
  for (let fi = 0; fi < kvcFaces.length; fi++) {
    const [fx, fz, ry] = kvcFaces[fi];
    const placeFace = (g: THREE.BufferGeometry) => {
      g.rotateY(ry);
      g.translate(fx, winCenterY, fz);
      kvcCrimsonParts.push(g);
    };
    // Flanking vertical plank pilasters (`±1.48m`) & top/bottom spandrels framing `1.62m × 1.62m` square opening
    for (const sx of [-1.48, 1.48]) {
      const pil = new THREE.BoxGeometry(1.16, wallH, 0.18);
      pil.translate(sx, 0, -0.04);
      placeFace(pil);
    }
    for (const sy of [-1.02, 1.02]) {
      const sp = new THREE.BoxGeometry(1.76, 0.42, 0.18);
      sp.translate(0, sy, -0.04);
      placeFace(sp);
    }
    // Mitered `1.62m × 1.62m` timber window casing
    for (const s of [-1, 1]) {
      const fh = new THREE.BoxGeometry(1.72, 0.09, 0.16);
      fh.translate(0, s * 0.81, 0);
      placeFace(fh);
      const fv = new THREE.BoxGeometry(0.09, 1.70, 0.16);
      fv.translate(s * 0.81, 0, 0);
      placeFace(fv);
    }
    // Bold beveled circular sun ring kissing all 4 square frame edges (`KVC-14`)
    const ringGeo = new THREE.ExtrudeGeometry(sunRingShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 1,
      curveSegments: 16
    });
    ringGeo.translate(0, 0, -0.07);
    placeFace(ringGeo);

    // 8 straight turned sun-rays radiating 2 per corner quadrant (`±23°, ±67°`)
    const rayAnglesDeg = [23, 67, 113, 157, 203, 247, 293, 337];
    for (const deg of rayAnglesDeg) {
      const ang = (deg * Math.PI) / 180;
      const ca = Math.abs(Math.cos(ang));
      const sa = Math.abs(Math.sin(ang));
      const maxD = Math.min(ca > 0.01 ? 0.83 / ca : 2, sa > 0.01 ? 0.83 / sa : 2);
      const rLen = Math.max(0.14, maxD - 0.78);
      const ray = new THREE.LatheGeometry(rayProf, 7);
      ray.scale(1, rLen, 1);
      ray.translate(0, 0.78, 0);
      ray.rotateZ(ang - Math.PI * 0.5);
      placeFace(ray);
    }

    // Authentic weathered Hanzi vertical `Câu Đối` couplets on ALL 4 faces (`KVC-18`, 8 boards total!)
    for (const [side, key] of [
      [-1, 'cauDoiKvc1'],
      [1, 'cauDoiKvc2']
    ] as Array<[-1 | 1, VanMieuAtlasKey]>) {
      const board = makeAtlasPlane(0.36, 1.56, key, 0, 0, 0);
      board.translate(side * 1.38, 0, 0.075);
      board.rotateY(ry);
      board.translate(fx, winCenterY, fz);
      calligraphyAtlasParts.push(board);
    }
  }

  // South-only weathered antique gold-on-dark-lacquer `"閣 文 奎"` Hoành Phi tucked above South window (`KVC-17`)
  addBox(kvcCrimsonParts, 1.76, 0.56, 0.08, 0, upperFloorY + 2.26, wallHalf + 0.08);
  calligraphyAtlasParts.push(makeAtlasPlane(1.70, 0.50, 'khueVan', 0, upperFloorY + 2.26, wallHalf + 0.125, 0));

  // Authentic Stepped 3-Tier Carved Wooden Corner Brackets (`Bẩy Góc / Con Sơn`) UNDER Lower Roof Eaves (`KVC-09`!)
  for (const [ox, oz] of [
    [-2.06, -2.06],
    [2.06, -2.06],
    [-2.06, 2.06],
    [2.06, 2.06]
  ]) {
    const diagRot = Math.atan2(ox, oz) - Math.PI * 0.5;
    addKvcSteppedCornerBracket(kvcCrimsonParts, ox, upperFloorY + 2.02, oz, diagRot, 1.0);
  }
  for (const [ix, iz, rY] of [
    [-0.90, 2.12, -Math.PI * 0.5],
    [0.90, 2.12, -Math.PI * 0.5],
    [-0.90, -2.12, Math.PI * 0.5],
    [0.90, -2.12, Math.PI * 0.5],
    [2.12, -0.90, 0],
    [2.12, 0.90, 0],
    [-2.12, -0.90, Math.PI],
    [-2.12, 0.90, Math.PI]
  ]) {
    addKvcSteppedCornerBracket(kvcCrimsonParts, ix, upperFloorY + 2.12, iz, rY, 0.65);
  }

  // Clean Open Atmospheric Interior: Dark Timber Ceiling Cross-Beams & Raised Verdigris Bronze Bell (`KVC-19`, zero glowing orange orb!)
  for (const off of [-1.05, 0, 1.05]) {
    addBox(ironwoodParts, 3.9, 0.14, 0.13, 0, upperFloorY + 2.40, off);
    addBox(ironwoodParts, 0.13, 0.14, 3.9, off, upperFloorY + 2.40, 0);
  }
  bronzeParts.push(...createBronzeBellParts(0, upperFloorY + 2.02, 0, 0.42));

  // Authentic Compact Thickened Double-Tiered 8-Roof Crown (`Lầu Vuông 8 Mái` — KVC-20..27!)
  const roof1Y = upperFloorY + 2.46;
  const r1W = 6.95;
  const r1Top = 4.60;
  const r1H = 1.04;
  const roof1Geo = createHueImperialHipRoofGeometry(r1W, r1W, r1Top, r1Top, r1H, 0.22, 10, 6, false);
  roof1Geo.translate(0, roof1Y, 0);
  kvcRoofParts.push(roof1Geo);
  // Dark-timber underside soffit shell + exposed eave rafter tails sealing roof thickness (`KVC-21`!)
  const roof1Soffit = createHueImperialHipRoofGeometry(r1W - 0.10, r1W - 0.10, r1Top, r1Top, r1H, 0.20, 6, 4, false);
  roof1Soffit.scale(1, 0.96, 1);
  roof1Soffit.translate(0, roof1Y - 0.08, 0);
  ironwoodParts.push(roof1Soffit);
  for (let ri = -12; ri <= 12; ri++) {
    const rOff = ri * 0.26;
    for (const s of [-1, 1]) {
      addBox(ironwoodParts, 0.055, 0.07, 1.05, rOff, roof1Y + 0.16, s * 2.86, 0, s * 0.34, 0);
      addBox(ironwoodParts, 1.05, 0.07, 0.055, s * 2.86, roof1Y + 0.16, rOff, 0, 0, -s * 0.34);
    }
  }

  // Recessed `Cổ Diêm` Clerestory Collar + Grey Lime Flashing Ledge (`KVC-27`)
  addBox(wellPlasterParts, r1Top + 0.18, 0.12, r1Top + 0.18, 0, roof1Y + r1H + 0.04, 0);
  addBox(kvcCrimsonParts, 4.38, 0.36, 4.38, 0, roof1Y + r1H + 0.24, 0);

  // Upper 4-Roof Crown (`Mái Trên`, compact `5.45m × 5.25m` -> `2.45m × 0.28m` knife ridge! KVC-20)
  const roof2Y = roof1Y + r1H + 0.38;
  const r2W = 5.45;
  const r2D = 5.25;
  const r2TopW = 2.45;
  const r2H = 1.54;
  const roof2Geo = createHueImperialHipRoofGeometry(r2W, r2D, r2TopW, 0.28, r2H, 0.24, 10, 6, false);
  roof2Geo.translate(0, roof2Y, 0);
  kvcRoofParts.push(roof2Geo);
  const roof2Soffit = createHueImperialHipRoofGeometry(r2W - 0.10, r2D - 0.10, r2TopW, 0.28, r2H, 0.22, 6, 4, false);
  roof2Soffit.scale(1, 0.96, 1);
  roof2Soffit.translate(0, roof2Y - 0.08, 0);
  ironwoodParts.push(roof2Soffit);

  // East & West Recessed Crimson Triangular Gable Pediments + Stepped Mossy Mortar Bargeboards (`KVC-27`)
  const gableSh = new THREE.Shape();
  gableSh.moveTo(-1.05, 0);
  gableSh.lineTo(1.05, 0);
  gableSh.lineTo(0, 0.82);
  gableSh.closePath();
  for (const sx of [-1, 1]) {
    const gf = new THREE.ExtrudeGeometry(gableSh, { depth: 0.12, bevelEnabled: false });
    gf.rotateY(Math.PI * 0.5);
    gf.translate(sx * (r2TopW * 0.5 - 0.02) - 0.06, roof2Y + r2H - 0.84, 0);
    kvcCrimsonParts.push(gf);
  }

  // All 8 Flush Curved Mossy Lime-Mortar Hip Ridges (`Bờ Chảy`) + Sculpted `Đầu Đao` Corner Crests (ZERO hanging bells! KVC-23, KVC-26)
  const addKvcHipRidgesAndDauDao = (
    baseW: number,
    baseD: number,
    topW: number,
    topD: number,
    baseY: number,
    h: number,
    flare: number,
    daoScale: number
  ) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const x = sx * (THREE.MathUtils.lerp(baseW, topW, t) * 0.5);
          const z = sz * (THREE.MathUtils.lerp(baseD, topD, t) * 0.5);
          const concave = Math.pow(t, 1.38);
          const cornerUp = (1 - t) * (1 - t) * flare * 0.92;
          const py = baseY + concave * h + cornerUp + 0.06;
          pts.push(new THREE.Vector3(x, py, z));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        wellPlasterParts.push(createSmoothTaperedTubeGeometry(curve, 7, 6, () => 0.088));
        // Anchor sculpted `Đầu Đao` flush to outer hip ridge endpoint (`pts[0]`)!
        const dd = createSculptedDauDaoGeo(daoScale);
        dd.rotateY(Math.atan2(-sz, sx));
        dd.translate(pts[0].x, pts[0].y - 0.04, pts[0].z);
        wellPlasterParts.push(dd);
      }
    }
  };
  addKvcHipRidgesAndDauDao(r1W, r1W, r1Top, r1Top, roof1Y, r1H, 0.22, 0.88);
  addKvcHipRidgesAndDauDao(r2W, r2D, r2TopW, 0.28, roof2Y, r2H, 0.24, 0.78);

  // Carved 3-Tier Main Ridge (`Bờ Nóc`, KVC-23) + Sculpted `Kìm Nóc` Dragon Finials (`KVC-24`) + Hollow Flaming `Mặt Nguyệt` (`KVC-25`)
  const ridgeY = roof2Y + r2H;
  addBox(wellPlasterParts, r2TopW + 0.16, 0.16, 0.26, 0, ridgeY + 0.08, 0);
  addBox(wellPlasterParts, r2TopW + 0.06, 0.14, 0.20, 0, ridgeY + 0.22, 0);
  addBox(wellPlasterParts, r2TopW + 0.22, 0.06, 0.28, 0, ridgeY + 0.30, 0);
  for (const sx of [-1, 1]) {
    const kn = createSculptedKimNocGeo(sx, 0.96);
    kn.translate(sx * (r2TopW * 0.5 - 0.04), ridgeY + 0.24, 0);
    wellPlasterParts.push(kn);
  }
  // Hollow Flaming `Mặt Nguyệt` on spreading cloud-scroll pedestal
  addBox(wellPlasterParts, 0.74, 0.18, 0.22, 0, ridgeY + 0.38, 0);
  const moonRing = new THREE.TorusGeometry(0.22, 0.052, 6, 8);
  moonRing.translate(0, ridgeY + 0.68, 0);
  wellPlasterParts.push(moonRing);
  const centerFlame = new THREE.ConeGeometry(0.075, 0.36, 5);
  centerFlame.translate(0, ridgeY + 1.06, 0);
  wellPlasterParts.push(centerFlame);
  for (const fa of [-0.72, -0.36, 0.36, 0.72]) {
    const fl = new THREE.ConeGeometry(0.045, 0.20, 4);
    fl.rotateZ(-fa);
    fl.translate(Math.sin(fa) * 0.31, ridgeY + 0.68 + Math.cos(fa) * 0.31, 0);
    wellPlasterParts.push(fl);
  }

  // Flanking Mottled Ancient Exposed Brick Walls (`KVC-28`) + Rounded Mossy Coping (`KVC-29`) + Barrel-Capped `Bí Văn / Súc Văn` Gates (`KVC-31`, `GTQ-20`)
  const copingProf = new THREE.Shape();
  copingProf.moveTo(-0.34, 0);
  copingProf.lineTo(0.34, 0);
  copingProf.lineTo(0.32, 0.10);
  copingProf.quadraticCurveTo(0, 0.26, -0.32, 0.10);
  copingProf.closePath();

  for (const side of [-1, 1]) {
    const wallLen = 8.8;
    const wallCx = side * (2.94 + wallLen * 0.5);
    addBox(ancientBrickParts, wallLen, 2.20, 0.56, wallCx, courtY + 1.02, 0);
    // Rounded saddle-backed velvety mossy mortar coping
    const copGeo = new THREE.ExtrudeGeometry(copingProf, { depth: wallLen + 0.12, bevelEnabled: false });
    copGeo.rotateY(Math.PI * 0.5);
    copGeo.translate(wallCx - (wallLen + 0.12) * 0.5, courtY + 2.12, 0);
    solidColorParts.push(colorizeGeo(copGeo, '#536234'));

    // Flanking `Bí Văn Môn` (East) & `Súc Văn Môn` (West) Arched Side Gates with Barrel Plaster Cap & Small Tiled Roof + Hanzi Plaque!
    const gateX = side * 12.6;
    const sideArch = createArchedWallGeometry(2.5, 3.0, 0.74, 1.30, 2.28);
    sideArch.translate(gateX, courtY - 0.10, 0);
    wellPlasterParts.push(sideArch);
    // Curved semicircular barrel cap (Ref 71!) + small terracotta eave trim
    const barrelCap = new THREE.CylinderGeometry(0.46, 0.46, 2.68, 8, 1, false, 0, Math.PI);
    barrelCap.rotateZ(Math.PI * 0.5);
    barrelCap.translate(gateX, courtY + 2.90, 0);
    wellPlasterParts.push(barrelCap);
    // Hanzi `"秘 文"` / `"畜 文"` gate plaques on both North & South faces
    const gKey: VanMieuAtlasKey = side > 0 ? 'biVan' : 'sucVan';
    calligraphyAtlasParts.push(makeAtlasPlane(0.86, 0.42, gKey, gateX, courtY + 2.52, 0.39, 0));
    calligraphyAtlasParts.push(makeAtlasPlane(0.86, 0.42, gKey, gateX, courtY + 2.52, -0.39, Math.PI));

    // Twin symmetrical manicured bonsai trees directly in front of North brick wing walls (Ref 01 — `KVC-07`, `GTQ-22`!)
    // + South plinth stoneware bonsai planters (Ref 49!)
    addVietnameseBonsai(wellPlasterParts, ironwoodParts, foliageCardParts, side * 5.2, courtY + 0.04, -1.05, 1.05, 101 + (side > 0 ? 1 : 0));
    addVietnameseBonsai(wellPlasterParts, ironwoodParts, foliageCardParts, side * 2.55, courtY + 0.04, 4.25, 0.92, 105 + (side > 0 ? 1 : 0));
  }

  // =================================================================================================
  // SECTION 3: GIẾNG THIÊN QUANG — SUNKEN LIVE-MIRROR POND, STEPPED-CAP BALUSTRADE & EMERALD CERAMIC TILES
  // (GTQ-01..GTQ-24)
  // =================================================================================================
  const wellCx = 0.0;
  const wellCz = -24.0;
  const wellY = courtY; // 1.45m surrounding promenade level (center basin carved down to 0.18m!)
  const wellHalf = 11.0;
  exclusionCircles.push({ x: wellCx, z: wellCz, r: 15.0 });

  // Paved stone perimeter promenade (`3.95m` wide around the 22m×22m well, bridging cleanly over the 14.8m sunken terrain basin!)
  const walkW = 3.95;
  for (const sz of [-1, 1]) {
    addBox(stoneParts, wellHalf * 2 + walkW * 2, 0.96, walkW, wellCx, wellY - 0.42, wellCz + sz * (wellHalf + walkW * 0.5));
  }
  for (const sx of [-1, 1]) {
    addBox(stoneParts, walkW, 0.96, wellHalf * 2, wellCx + sx * (wellHalf + walkW * 0.5), wellY - 0.42, wellCz);
  }

  // Opaque sunken dark-silt pond liner (`y = wellY - 1.05m`, GTQ-02) + Exposed Weathered Mossy Brick Sub-Waterline Embankment (`GTQ-05`!)
  const liner = new THREE.PlaneGeometry(wellHalf * 2 - 0.2, wellHalf * 2 - 0.2);
  liner.rotateX(-Math.PI * 0.5);
  liner.translate(wellCx, wellY - 1.05, wellCz);
  solidColorParts.push(colorizeGeo(liner, '#1b2810'));

  for (const sz of [-1, 1]) {
    // Lower exposed weathered brick embankment rising from pond bed up to plaster plinth (`wellY - 1.08 .. wellY + 0.16`)
    addBox(ancientBrickParts, wellHalf * 2 + 0.55, 1.24, 0.58, wellCx, wellY - 0.46, wellCz + sz * wellHalf);
    // Upper weathered grey lime-plaster coping plinth (`wellY + 0.16 .. wellY + 0.42`)
    addBox(wellPlasterParts, wellHalf * 2 + 0.64, 0.26, 0.66, wellCx, wellY + 0.29, wellCz + sz * wellHalf);
  }
  for (const sx of [-1, 1]) {
    addBox(ancientBrickParts, 0.58, 1.24, wellHalf * 2 + 0.55, wellCx + sx * wellHalf, wellY - 0.46, wellCz);
    addBox(wellPlasterParts, 0.66, 0.26, wellHalf * 2 + 0.64, wellCx + sx * wellHalf, wellY + 0.29, wellCz);
  }

  // Live Planar Mirror `Reflector` inside Giếng Thiên Quang (`y = wellY - 0.28 = 1.17m`, color `0x4c5f2b` olive-jade — GTQ-03!)
  const wellWaterY = wellY - 0.28;
  const wellWaterGeo = new THREE.PlaneGeometry(wellHalf * 2 - 0.50, wellHalf * 2 - 0.50);
  const useLiveMirror =
    typeof window !== 'undefined' &&
    Boolean(renderer && renderer.domElement && renderer.domElement.width > 0);
  if (useLiveMirror) {
    const wellReflector = new Reflector(wellWaterGeo, {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x4c5f2b
    });
    wellReflector.rotation.x = -Math.PI * 0.5;
    wellReflector.position.set(wellCx, wellWaterY, wellCz);
    wellReflector.name = 'GiengThienQuangMirrorWater';
    group.add(wellReflector);
  } else {
    wellWaterGeo.rotateX(-Math.PI * 0.5);
    wellWaterGeo.translate(wellCx, wellWaterY, wellCz);
    solidColorParts.push(colorizeGeo(wellWaterGeo, '#53662c'));
  }

  // Authentic Non-Clipping Giếng Thiên Quang Balustrade (`GTQ-07..12` — 6 bays/side, 3-tier chamfered stepped-cap posts, recessed plaster frames, pierced emerald ceramic tiles!)
  const wellBalY = wellY + 0.42;
  addGiengThienQuangBalustradeSide(wellPlasterParts, greenCeramicParts, wellCx - wellHalf, wellCz + wellHalf, wellCx + wellHalf, wellCz + wellHalf, wellBalY, 6, false);
  addGiengThienQuangBalustradeSide(wellPlasterParts, greenCeramicParts, wellCx - wellHalf, wellCz - wellHalf, wellCx + wellHalf, wellCz - wellHalf, wellBalY, 6, false);
  addGiengThienQuangBalustradeSide(wellPlasterParts, greenCeramicParts, wellCx - wellHalf, wellCz - wellHalf, wellCx - wellHalf, wellCz + wellHalf, wellBalY, 6, false);
  addGiengThienQuangBalustradeSide(wellPlasterParts, greenCeramicParts, wellCx + wellHalf, wellCz - wellHalf, wellCx + wellHalf, wellCz + wellHalf, wellBalY, 6, true);

  // Ref 71 East Wrought-Iron Water-Access Gate & Submerged Stone Steps (`GTQ-06`)
  for (let gi = -3; gi <= 3; gi++) {
    addCyl(bronzeParts, 0.018, 0.018, 0.84, 5, wellCx + wellHalf, wellBalY + 0.42, wellCz + gi * 0.22);
  }
  addBox(bronzeParts, 0.04, 0.04, 1.48, wellCx + wellHalf, wellBalY + 0.78, wellCz);
  addBox(bronzeParts, 0.04, 0.04, 1.48, wellCx + wellHalf, wellBalY + 0.14, wellCz);
  for (let st = 0; st < 3; st++) {
    addBox(stoneParts, 0.42, 0.18, 1.44, wellCx + wellHalf - 0.35 - st * 0.32, wellY - 0.08 - st * 0.18, wellCz);
  }

  // 4 Sculpted Corner Bonsai Pots (`GTQ-21`) & Lush `Cỏ Mạch Môn` Border Hedges around Giếng Thiên Quang (`GTQ-23`!)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addVietnameseBonsai(
        wellPlasterParts,
        ironwoodParts,
        foliageCardParts,
        wellCx + sx * (wellHalf + 1.55),
        wellY + 0.06,
        wellCz + sz * (wellHalf + 1.55),
        0.95,
        201 + (sx > 0 ? 1 : 0) + (sz > 0 ? 2 : 0)
      );
    }
  }
  // Lush dark-emerald `Cỏ Mạch Môn` garden hedge strips lining the outer courtyard perimeter (Ref 71 bottom-left!)
  const hedgeRand = mulberry32(712345);
  const hedgeGreens = ['#193e14', '#26581e', '#356f27', '#448230'];
  const addHedgeStrip = (x0: number, z0: number, x1: number, z1: number, width: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(4, Math.floor(len / 0.85));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const hx = THREE.MathUtils.lerp(x0, x1, t);
      const hz = THREE.MathUtils.lerp(z0, z1, t);
      const hy = getVietnamHeritageHeight(hx, hz);
      for (let k = 0; k < 3; k++) {
        const card = new THREE.PlaneGeometry(0.72 + hedgeRand() * 0.26, 0.56 + hedgeRand() * 0.20);
        card.rotateX((hedgeRand() - 0.5) * 0.6);
        card.rotateY(hedgeRand() * Math.PI);
        card.translate(
          hx + (hedgeRand() - 0.5) * width * 0.65,
          hy + 0.28 + hedgeRand() * 0.16,
          hz + (hedgeRand() - 0.5) * width * 0.65
        );
        foliageCardParts.push(colorizeGeo(card, hedgeGreens[Math.floor(hedgeRand() * hedgeGreens.length)]));
      }
    }
  };
  for (const s of [-1, 1]) {
    addHedgeStrip(s * 14.5, -13.5, s * 14.5, -34.5, 1.3);
    addHedgeStrip(s * 25.4, -12.5, s * 25.4, -36.5, 1.5);
    addHedgeStrip(s * 4.5, 5.2, s * 12.2, 5.2, 1.2);
  }

  // =================================================================================================
  // SECTION 4: HAI NHÀ BIA TIẾN SĨ, 32 MUSEUM TURTLE STELAE, `VÌ KÈO` RAFTERS, `NGÓI CHIẾU` CEILING & BRICK ENCLOSURE WALLS
  // (BTS-01..BTS-30)
  // =================================================================================================
  for (const side of [-1, 1]) {
    const sx = side * 21.5;
    const sz = -24.0;
    const sy = getVietnamHeritageHeight(sx, sz);
    exclusionCircles.push({ x: sx, z: sz - 5.5, r: 8.5 }, { x: sx, z: sz + 5.5, r: 8.5 });

    // Grounded 22m platform + cut Thanh Hóa limestone curb + pale sun-bleached 33cm Bát Tràng floor (`BTS-24`, `BTS-25`)
    addBox(stoneParts, 6.2, 1.12, 22.2, sx, sy - 0.24, sz);
    addBox(wellPlasterParts, 6.45, 0.14, 22.45, sx, sy + 0.36, sz);
    addBox(batTrangParts, 6.08, 0.08, 22.08, sx, sy + 0.44, sz);

    // 2 wide cut-limestone entry steps facing Giếng Thiên Quang (Ref 71!)
    const stepDir = -side;
    addBox(stoneParts, 0.65, 0.22, 6.4, sx + stepDir * 3.35, sy + 0.12, sz);
    addBox(stoneParts, 0.55, 0.22, 6.4, sx + stepDir * 3.05, sy + 0.28, sz);

    // Low protective dark-ironwood heritage guard railing along outer pavilion perimeter (`BTS-25`)
    for (let r = -9; r <= 9; r += 3) {
      addBox(ironwoodParts, 0.09, 0.58, 0.09, sx + side * 2.88, sy + 0.74, sz + r);
    }
    addBox(ironwoodParts, 0.07, 0.06, 18.6, sx + side * 2.88, sy + 1.00, sz);

    // Thickened warm aged *gỗ lim* columns (`r = 0.19m`, lowered intimate eaves `h = 2.95m`) on 3-part carved *chân tảng* plinths (`BTS-18`, `BTS-22`)
    const colH = 3.05;
    const eaveY = sy + 0.48 + colH;
    for (const ox of [-2.42, 2.42]) {
      for (let rz = 0; rz < 6; rz++) {
        const czCol = sz - 9.6 + rz * 3.84;
        addCyl(ironwoodParts, 0.175, 0.195, colH, 8, sx + ox, sy + 0.48 + colH * 0.5, czCol);
        // 3-part carved stone *chân tảng đá* cushion plinth
        addBox(wellPlasterParts, 0.54, 0.12, 0.54, sx + ox, sy + 0.54, czCol);
        addCyl(wellPlasterParts, 0.22, 0.25, 0.14, 8, sx + ox, sy + 0.66, czCol);
      }
      // Longitudinal eave plate beam (`xà dọc`)
      addBox(ironwoodParts, 0.24, 0.26, 20.6, sx + ox, eaveY - 0.08, sz);
    }

    // Full Northern Vietnamese `Vì Kèo Kẻ Chuyền` Double Tie-Beam & Diagonal Strut Trusses (`BTS-19`, matching Ref 47 top!)
    const ridgePeakY = eaveY + 1.92;
    for (let rz = 0; rz < 6; rz++) {
      const czCol = sz - 9.6 + rz * 3.84;
      // Lower main tie-beam (`quá giang`) + stepped upper collar beam (`câu đầu`) + king/queen struts
      addBox(ironwoodParts, 5.25, 0.24, 0.22, sx, eaveY - 0.14, czCol);
      addBox(ironwoodParts, 3.15, 0.20, 0.18, sx, eaveY + 0.58, czCol);
      addBox(ironwoodParts, 0.18, 0.72, 0.18, sx, eaveY + 1.04, czCol);
      for (const s of [-1, 1]) {
        addBox(ironwoodParts, 0.16, 0.58, 0.16, sx + s * 1.15, eaveY + 0.22, czCol);
        // Sloped diagonal `kẻ chuyền` rafters supporting overhanging eaves
        const diagLen = Math.hypot(3.4, 1.85);
        const diagAng = Math.atan2(1.85, 3.4);
        addBox(ironwoodParts, diagLen, 0.17, 0.16, sx + s * 1.75, eaveY + 0.76, czCol, 0, 0, -s * diagAng);
      }
    }
    // 5 Longitudinal Roof Purlins (`Hoành`) + Closely Spaced Diagonal Wooden Rafters (`Rui`, ~76 per slope! BTS-20)
    for (const [pxOff, pyOff] of [
      [0, 1.82],
      [-1.35, 1.12],
      [1.35, 1.12],
      [-2.65, 0.42],
      [2.65, 0.42]
    ]) {
      addBox(ironwoodParts, 0.16, 0.16, 21.8, sx + pxOff, eaveY + pyOff, sz);
    }
    const ruiSlopeLen = Math.hypot(3.85, 1.98);
    const ruiAng = Math.atan2(1.98, 3.85);
    for (let ri = 0; ri < 34; ri++) {
      const rz = sz - 10.6 + (ri / 33) * 21.2;
      for (const s of [-1, 1]) {
        addBox(ironwoodParts, ruiSlopeLen, 0.075, 0.055, sx + s * 1.92, eaveY + 0.88, rz, 0, 0, -s * ruiAng);
      }
    }

    // Dedicated Inward-Facing Warm Burnt-Terracotta *Ngói Chiếu* Ceiling Soffit (`BTS-21` — ZERO exterior brick grid bleed!)
    for (const s of [-1, 1]) {
      const soff = new THREE.PlaneGeometry(22.2, ruiSlopeLen + 0.15);
      soff.rotateX(Math.PI * 0.5);
      soff.rotateY(Math.PI * 0.5);
      soff.rotateZ(-s * ruiAng);
      soff.translate(sx + s * 1.92, eaveY + 0.94, sz);
      ngoiChieuParts.push(soff);
    }

    // Authentic Knife-Edge Hipped Curved Mossy Terracotta Roof (`topWidth = 0.28m`, deep `8.2m` eaves — BTS-28!)
    const biaRoof = createHueImperialHipRoofGeometry(8.2, 24.0, 0.28, 18.6, 2.04, 0.24, 8, 5, false);
    biaRoof.translate(sx, eaveY - 0.12, sz);
    kvcRoofParts.push(biaRoof);
    // Molded aged-lime ridge beam & dignified subtle end finials (Ref 71)
    addBox(wellPlasterParts, 0.26, 0.22, 18.8, sx, eaveY + 1.94, sz);
    const biaFinials = createRoofFinialSetParts(sx, eaveY + 2.02, sz, 18.2, Math.PI * 0.5, 0.58, false);
    wellPlasterParts.push(...biaFinials.mainParts, ...biaFinials.goldParts);

    // 16 Museum-Grade Carved Stone Turtles & Doctors' Stelae per pavilion (32 total!) seated on raised stone dais (`BTS-01..17`, `BTS-23`)
    const turtleRotY = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    for (const colIdx of [0, 1]) {
      const daisX = sx + (colIdx === 0 ? -1.20 : 1.20);
      addBox(wellPlasterParts, 1.75, 0.10, 18.4, daisX, sy + 0.53, sz);
      for (let rowIdx = 0; rowIdx < 8; rowIdx++) {
        const tz = sz - 8.05 + rowIdx * 2.30;
        addMuseumTurtleStele(
          steleLimestoneParts,
          steleFaceParts,
          carapaceParts,
          polishedHeadParts,
          daisX,
          sy + 0.58,
          tz,
          turtleRotY,
          0.92,
          rowIdx + colIdx * 3
        );
      }
    }

    // Continuous Weathered Antique-Brick Courtyard Enclosure Wall Behind Nhà Bia (`x = ±25.2m`, `BTS-26`, Ref 71!)
    const encX = side * 25.2;
    const encY = getVietnamHeritageHeight(encX, sz);
    addBox(ancientBrickParts, 0.44, 2.45, 36.0, encX, encY + 1.15, -24.0);
    // Brick buttress pilasters every 4.5m + sloped terracotta wall coping
    for (let bz = -40; bz <= -8; bz += 4.5) {
      addBox(ancientBrickParts, 0.62, 2.50, 0.44, encX, encY + 1.18, bz);
    }
    const wallTileCap = createHueImperialHipRoofGeometry(0.95, 36.4, 0.14, 35.8, 0.36, 0.04, 4, 2, false);
    wallTileCap.translate(encX, encY + 2.36, -24.0);
    kvcRoofParts.push(wallTileCap);
  }

  // =================================================================================================
  // SECTION 5: ĐẠI THÀNH MÔN & WALK-IN ĐIỆN ĐẠI THÀNH CONFUCIAN SANCTUARY (DDT-01..DDT-32)
  // =================================================================================================
  const dtmZ = -37.2;
  const dtmY = getVietnamHeritageHeight(0, dtmZ);
  exclusionCircles.push({ x: 0, z: dtmZ, r: 10.5 });

  addBox(stoneParts, 14.8, 1.0, 5.4, 0, dtmY - 0.14, dtmZ);
  addBox(wellPlasterParts, 15.2, 0.14, 5.7, 0, dtmY + 0.38, dtmZ);
  for (const cxCol of [-6.0, -2.15, 2.15, 6.0]) {
    for (const oz of [-1.75, 1.75]) {
      addCyl(kvcCrimsonParts, 0.17, 0.20, 3.65, 8, cxCol, dtmY + 2.25, dtmZ + oz);
      addCyl(wellPlasterParts, 0.28, 0.34, 0.26, 8, cxCol, dtmY + 0.54, dtmZ + oz);
    }
    addBox(kvcCrimsonParts, 0.20, 0.24, 3.9, cxCol, dtmY + 3.96, dtmZ);
  }
  for (const oz of [-1.75, 1.75]) {
    addBox(kvcCrimsonParts, 12.6, 0.28, 0.26, 0, dtmY + 3.98, dtmZ + oz);
  }
  // Dark-crimson timber soffit under Đại Thành Môn roof (`DDT-32`)
  addBox(ironwoodParts, 12.8, 0.12, 4.2, 0, dtmY + 4.06, dtmZ);
  for (const side of [-1, 1]) {
    addBox(wellPlasterParts, 0.42, 3.65, 3.8, side * 6.35, dtmY + 2.26, dtmZ);
    // Articulated open `cửa bức bàn` door leaves (`DDT-32`)
    addBox(kvcCrimsonParts, 1.15, 2.60, 0.10, side * 3.15, dtmY + 1.72, dtmZ + 0.72, side * 0.55);
    addBox(goldParts, 0.85, 0.06, 0.13, side * 3.15, dtmY + 1.65, dtmZ + 0.72, side * 0.55);
    stoneParts.push(...createGuardianBeastParts(side * 3.85, dtmY, dtmZ + 3.55, 0, 0.96, 'nghe'));
  }
  const dtmRoof = createHueImperialHipRoofGeometry(16.4, 7.6, 9.6, 0.32, 2.20, 0.26, 10, 6, false);
  dtmRoof.translate(0, dtmY + 4.02, dtmZ);
  kvcRoofParts.push(dtmRoof);
  addBox(wellPlasterParts, 9.8, 0.24, 0.32, 0, dtmY + 6.26, dtmZ);
  const dtmFinials = createRoofFinialSetParts(0, dtmY + 6.33, dtmZ, 9.0, 0, 0.78, false);
  wellPlasterParts.push(...dtmFinials.mainParts, ...dtmFinials.goldParts);
  const dtmPlaque = createSignagePlaqueMesh(
    { text: 'ĐẠI THÀNH MÔN', subText: '大 成 門', width: 2.85, height: 0.78, depth: 0.12, style: 'royal', motifSeed: 121 },
    signageCtx
  );
  dtmPlaque.position.set(0, dtmY + 3.72, dtmZ + 1.92);
  group.add(dtmPlaque);

  // ---- ĐIỆN ĐẠI THÀNH WALK-IN CONFUCIAN SANCTUARY (`(0, -45.8)`, Ref 110 — DDT-01..DDT-32!) ----
  const dtdZ = -45.8;
  const dtdY = getVietnamHeritageHeight(0, dtdZ);
  exclusionCircles.push({ x: 0, z: dtdZ, r: 15.0 });

  addBox(batTrangParts, 19.6, 0.24, 6.4, 0, dtdY - 0.04, -40.8);
  addBox(stoneParts, 21.4, 1.15, 10.6, 0, dtdY - 0.12, dtdZ);
  addBox(wellPlasterParts, 21.8, 0.14, 11.0, 0, dtdY + 0.42, dtdZ);
  addBox(batTrangParts, 20.8, 0.08, 10.0, 0, dtdY + 0.50, dtdZ);

  const dtdFloorY = dtdY + 0.54;
  const dtdColH = 4.18;

  // 12 Deep Glossy Ruby-Lacquer Sanctuary Columns + Carved Stone Lotus Drum Bases (`DDT-29`)
  for (const cxCol of [-8.8, -5.2, -1.95, 1.95, 5.2, 8.8]) {
    for (const oz of [-3.8, 3.8]) {
      addCyl(sanctuaryCrimsonParts, 0.20, 0.23, dtdColH, 8, cxCol, dtdFloorY + dtdColH * 0.5, dtdZ + oz);
      addCyl(wellPlasterParts, 0.30, 0.36, 0.26, 8, cxCol, dtdFloorY + 0.13, dtdZ + oz);
    }
    addBox(sanctuaryCrimsonParts, 0.24, 0.28, 8.2, cxCol, dtdFloorY + dtdColH - 0.18, dtdZ);
  }
  // Longitudinal tie-beams
  for (const oz of [-3.8, 3.8]) {
    addBox(sanctuaryCrimsonParts, 18.2, 0.28, 0.26, 0, dtdFloorY + dtdColH - 0.14, dtdZ + oz);
  }

  // 100% SEALED Rear, Side & Triangular Gable Enclosure Walls (`height = 4.65m` — ZERO sky leaks! DDT-27)
  // Deep shadowed aged *gỗ lim* interior paneling matching Ref 110's dramatic temple chiaroscuro!
  const sealH = dtdColH + 0.48;
  addBox(ironwoodParts, 18.4, sealH, 0.34, 0, dtdFloorY + sealH * 0.5, dtdZ - 4.12);
  addBox(sanctuaryCrimsonParts, 18.0, 0.24, 0.12, 0, dtdFloorY + sealH - 0.28, dtdZ - 3.94);
  for (const side of [-1, 1]) {
    addBox(ironwoodParts, 0.34, sealH, 8.4, side * 9.05, dtdFloorY + sealH * 0.5, dtdZ);
    // Triangular gable seal above side walls
    const gSh = new THREE.Shape();
    gSh.moveTo(-4.3, 0);
    gSh.lineTo(4.3, 0);
    gSh.lineTo(0, 2.85);
    gSh.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gSh, { depth: 0.26, bevelEnabled: false });
    gGeo.rotateY(Math.PI * 0.5);
    gGeo.translate(side * 9.05 - 0.13, dtdFloorY + dtdColH - 0.05, dtdZ);
    ironwoodParts.push(gGeo);

    // Articulated front `cửa bức bàn` wings (leaving central 3.9m bay wide open! DDT-32)
    addBox(sanctuaryCrimsonParts, 5.1, 1.45, 0.16, side * 6.1, dtdFloorY + 0.725, dtdZ + 3.8);
    addBox(sanctuaryCrimsonParts, 5.1, 0.65, 0.20, side * 6.1, dtdFloorY + dtdColH - 0.32, dtdZ + 3.8);
    for (let m = 0; m < 8; m++) {
      addBox(sanctuaryCrimsonParts, 0.08, 2.1, 0.10, side * (3.85 + m * 0.64), dtdFloorY + 2.45, dtdZ + 3.8);
    }
    addBox(sanctuaryCrimsonParts, 1.15, 3.25, 0.12, side * 2.42, dtdFloorY + 1.62, dtdZ + 3.35, side * -0.55);
  }
  // Upper front lintel wall closing central bay above `y = 3.85m`
  addBox(sanctuaryCrimsonParts, 4.1, 0.65, 0.24, 0, dtdFloorY + dtdColH - 0.12, dtdZ + 3.8);

  // Authentic Sealed Interior Ceiling: Stepped Dark-Crimson Coffered Central Bay + Exposed Rafters & *Ngói Chiếu* Side Aisles (`DDT-28`!)
  // Central coffered ceiling (`x ∈ [-2.05, +2.05]`, `y = dtdFloorY + 3.90..4.18`, matching Ref 110 top!)
  addBox(sanctuaryCrimsonParts, 4.30, 0.12, 8.30, 0, dtdFloorY + 4.12, dtdZ);
  for (let czIdx = -2; czIdx <= 2; czIdx++) {
    addBox(sanctuaryCrimsonParts, 4.10, 0.24, 0.20, 0, dtdFloorY + 3.96, dtdZ + czIdx * 1.65);
    addBox(sanctuaryGoldParts, 4.00, 0.04, 0.22, 0, dtdFloorY + 3.83, dtdZ + czIdx * 1.65);
  }
  for (const cxCof of [-1.85, -0.92, 0.92, 1.85]) {
    addBox(sanctuaryCrimsonParts, 0.18, 0.24, 8.10, cxCof, dtdFloorY + 3.96, dtdZ);
  }
  // Side aisle sealed *ngói chiếu* slats + exposed dark-crimson parallel rafters & purlins (0% exterior roof grid bleed!)
  for (const side of [-1, 1]) {
    const ceilPlane = new THREE.PlaneGeometry(7.2, 8.3);
    ceilPlane.rotateX(Math.PI * 0.5);
    ceilPlane.translate(side * 5.55, dtdFloorY + 4.06, dtdZ);
    ngoiChieuParts.push(ceilPlane);
    for (let r = 0; r < 18; r++) {
      const rx = side * (2.25 + (r / 17) * 6.6);
      addBox(sanctuaryCrimsonParts, 0.08, 0.12, 8.1, rx, dtdFloorY + 3.96, dtdZ);
    }
    for (const pz of [-2.4, 0.0, 2.4]) {
      addCyl(sanctuaryCrimsonParts, 0.12, 0.12, 7.2, 8, side * 5.55, dtdFloorY + 3.82, dtdZ + pz, 0, 0, Math.PI * 0.5);
    }
  }

  // ---- HERO CENTERPIECE: OPEN 3-SIDED CARVED `KHÁM THỜ`, BACKLIT GLOW & BESPOKE SCULPTED ĐỨC THÁNH KHỔNG TỬ (DDT-01..DDT-12!) ----
  const khamZ = dtdZ - 2.30;
  // Open 3-sided recessed crimson shrine housing (ZERO solid blocking box! DDT-01)
  addBox(sanctuaryCrimsonParts, 2.56, 2.68, 0.12, 0, dtdFloorY + 2.42, khamZ - 0.90); // rear backboard
  for (const sx of [-1.22, 1.22]) {
    addBox(sanctuaryCrimsonParts, 0.12, 2.68, 1.06, sx, dtdFloorY + 2.42, khamZ - 0.42); // left/right walls
    // Carved gilded front relief pilasters (`DDT-04`)
    addBox(sanctuaryCrimsonParts, 0.18, 2.48, 0.14, sx, dtdFloorY + 2.36, khamZ + 0.14);
    addBox(sanctuaryGoldParts, 0.10, 2.32, 0.17, sx, dtdFloorY + 2.36, khamZ + 0.15);
    // Flared pierced golden scroll cheek-wings (`Tai khám`)
    addBox(sanctuaryGoldParts, 0.22, 0.84, 0.08, sx + Math.sign(sx) * 0.18, dtdFloorY + 3.22, khamZ + 0.12, 0, 0, -Math.sign(sx) * 0.14);
  }
  // Nested inner crimson-gold sub-frame (`Khung khám trong`, DDT-05)
  for (const sx of [-0.78, 0.78]) {
    addBox(sanctuaryCrimsonParts, 0.10, 2.18, 0.10, sx, dtdFloorY + 2.46, khamZ - 0.62);
    addBox(sanctuaryGoldParts, 0.05, 2.12, 0.12, sx, dtdFloorY + 2.46, khamZ - 0.61);
  }
  addBox(sanctuaryGoldParts, 1.72, 0.08, 0.12, 0, dtdFloorY + 3.52, khamZ - 0.61);

  // Warm backlit glowing ivory-gold inner sanctum halo panel directly behind Confucius's shoulders (`DDT-02`, packed in calligraphy atlas!)
  calligraphyAtlasParts.push(makeAtlasPlane(1.42, 1.82, 'sanctumHalo', 0, dtdFloorY + 2.54, khamZ - 0.81, 0));

  // Scalloped Ogee-Arched 24K Golden Dragon Crown (`Diềm khám chạm rồng`, DDT-03!)
  const crownSh = new THREE.Shape();
  crownSh.moveTo(-1.46, 0.0);
  crownSh.lineTo(1.46, 0.0);
  crownSh.lineTo(1.42, 0.36);
  crownSh.quadraticCurveTo(0.88, 0.44, 0.48, 0.48);
  crownSh.quadraticCurveTo(0.0, 0.82, -0.48, 0.48);
  crownSh.quadraticCurveTo(-0.88, 0.44, -1.42, 0.36);
  crownSh.closePath();
  const crownGeo = new THREE.ExtrudeGeometry(crownSh, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2
  });
  crownGeo.translate(0, dtdFloorY + 3.44, khamZ + 0.08);
  sanctuaryGoldParts.push(crownGeo);
  addBox(sanctuaryCrimsonParts, 2.86, 0.14, 0.24, 0, dtdFloorY + 3.46, khamZ + 0.12);
  addBox(sanctuaryGoldParts, 2.94, 0.06, 0.28, 0, dtdFloorY + 3.38, khamZ + 0.14);
  const crownPearl = new THREE.SphereGeometry(0.11, 7, 5);
  crownPearl.translate(0, dtdFloorY + 3.94, khamZ + 0.20);
  sanctuaryGoldParts.push(crownPearl);

  // Pierced golden corner brackets (`Nách chạm lộng`) under central beam above Khám Thờ (`DDT-05`)
  for (const sx of [-1.72, 1.72]) {
    addBox(sanctuaryGoldParts, 0.44, 0.44, 0.12, sx, dtdFloorY + 3.60, khamZ + 0.22);
  }

  // Elevated 2-step crimson-and-gold throne dais inside alcove (`Bệ ngai`, DDT-06)
  addBox(sanctuaryCrimsonParts, 1.50, 0.34, 0.82, 0, dtdFloorY + 1.32, khamZ - 0.36);
  addBox(sanctuaryGoldParts, 1.56, 0.07, 0.88, 0, dtdFloorY + 1.49, khamZ - 0.36);

  // BESPOKE SCULPTED & TEXTURED ĐỨC THÁNH KHỔNG TỬ STATUE (`DDT-07..DDT-12`, Ref 110!)
  const sageY = dtdFloorY + 1.44;
  const sageZ = khamZ - 0.34;
  // Helper to remap geometry UVs into Confucius face or vermilion dragon robe inside `vanMieuCalligraphyMat`!
  const mapConfuciusUv = (g: THREE.BufferGeometry, region: 'face' | 'robe') =>
    remapUvRect(g, VAN_MIEU_ATLAS_UV[region === 'face' ? 'confuciusFace' : 'confuciusRobe'], 0.002);
  // Draped seated lap & broad ceremonial vermilion-and-gold torso (`DDT-11`)
  const lapGeo = new THREE.CylinderGeometry(0.40, 0.48, 0.52, 8);
  lapGeo.scale(1.18, 1.0, 0.86);
  lapGeo.translate(0, sageY + 0.26, sageZ + 0.08);
  confuciusHeroParts.push(mapConfuciusUv(lapGeo, 'robe'));

  const torsoGeo = new THREE.CylinderGeometry(0.32, 0.41, 0.78, 8);
  torsoGeo.scale(1.15, 1.0, 0.78);
  torsoGeo.translate(0, sageY + 0.86, sageZ);
  confuciusHeroParts.push(mapConfuciusUv(torsoGeo, 'robe'));
  // Front flat/curved chest medallion showcase plate so `Bổ Tử` 24K golden dragon shines clearly straight toward camera!
  const chestPlate = new THREE.PlaneGeometry(0.56, 0.62);
  chestPlate.translate(0, sageY + 0.84, sageZ + 0.295);
  confuciusHeroParts.push(mapConfuciusUv(chestPlate, 'robe'));

  // Broad sloping draped shoulders & clasped sleeves (`ống tay rộng`, DDT-12)
  for (const sx of [-1, 1]) {
    const shd = new THREE.SphereGeometry(0.19, 8, 6);
    shd.scale(1.0, 0.95, 0.85);
    shd.translate(sx * 0.38, sageY + 1.12, sageZ + 0.02);
    confuciusHeroParts.push(mapConfuciusUv(shd, 'robe'));
    const arm = new THREE.CylinderGeometry(0.11, 0.14, 0.44, 7);
    arm.rotateZ(sx * 1.08);
    arm.translate(sx * 0.26, sageY + 0.86, sageZ + 0.24);
    confuciusHeroParts.push(mapConfuciusUv(arm, 'robe'));
  }
  // Clasped ivory-gilt scholar hands & golden ceremonial `Hốt` tablet (`DDT-12`)
  const hands = new THREE.SphereGeometry(0.11, 7, 5);
  hands.scale(1.55, 0.80, 0.85);
  hands.translate(0, sageY + 0.84, sageZ + 0.34);
  solidColorParts.push(colorizeGeo(hands, '#edd09e'));
  addBox(sanctuaryGoldParts, 0.08, 0.30, 0.025, 0, sageY + 0.94, sageZ + 0.40, 0, -0.22);

  // Serene painted ivory-gilt head (`Diện tượng`, DDT-08) + elongated scholar ears
  const headGeo = new THREE.SphereGeometry(0.20, 10, 7);
  headGeo.scale(0.92, 1.14, 0.94);
  headGeo.rotateY(-Math.PI * 0.5); // aligns u=0.5 (painted eyes/brows/mouth) straight toward +Z camera!
  headGeo.translate(0, sageY + 1.44, sageZ + 0.05);
  confuciusHeroParts.push(mapConfuciusUv(headGeo, 'face'));
  for (const sx of [-1, 1]) {
    const ear = new THREE.SphereGeometry(0.045, 6, 5);
    ear.scale(0.55, 1.65, 0.8);
    ear.translate(sx * 0.19, sageY + 1.43, sageZ + 0.04);
    solidColorParts.push(colorizeGeo(ear, '#e6be82'));
  }
  // Long dark scholarly beard & drooping mustache (`Râu dài`, DDT-09)
  const beard = new THREE.ConeGeometry(0.055, 0.28, 8);
  beard.rotateX(Math.PI + 0.12);
  beard.scale(1.0, 1.0, 0.55);
  beard.translate(0, sageY + 1.16, sageZ + 0.21);
  solidColorParts.push(colorizeGeo(beard, '#241e1b'));
  for (const sx of [-1, 1]) {
    const must = new THREE.BoxGeometry(0.09, 0.022, 0.025);
    must.rotateZ(-sx * 0.28);
    must.translate(sx * 0.055, sageY + 1.32, sageZ + 0.23);
    solidColorParts.push(colorizeGeo(must, '#241e1b'));
  }
  // Ornate square imperial ceremonial crown (`Miện / Mũ Bình Thiên`, DDT-10)
  addBox(sanctuaryCrimsonParts, 0.34, 0.24, 0.30, 0, sageY + 1.70, sageZ + 0.04);
  addBox(sanctuaryGoldParts, 0.36, 0.14, 0.32, 0, sageY + 1.68, sageZ + 0.05);
  addBox(sanctuaryGoldParts, 0.42, 0.05, 0.36, 0, sageY + 1.83, sageZ + 0.04);
  for (const sx of [-1, 1]) {
    addBox(sanctuaryGoldParts, 0.14, 0.04, 0.04, sx * 0.24, sageY + 1.68, sageZ + 0.04);
  }

  // ---- 2-TIER CARVED `HƯƠNG ÁN` ALTAR, UNDER-ALTAR `CHỮ THỌ` CAULDRON & FOREGROUND `BÀN LỄ` (DDT-13..DDT-18!) ----
  const haZ = khamZ + 0.78;
  // Glossy vermilion tabletop + rear raised `Bàn cấp` tier (`DDT-13`)
  addBox(sanctuaryCrimsonParts, 3.16, 0.12, 1.24, 0, dtdFloorY + 1.02, haZ);
  addBox(sanctuaryGoldParts, 3.22, 0.04, 1.28, 0, dtdFloorY + 0.96, haZ);
  addBox(sanctuaryCrimsonParts, 2.94, 0.22, 0.56, 0, dtdFloorY + 1.18, khamZ + 0.36);
  addBox(sanctuaryGoldParts, 3.00, 0.05, 0.60, 0, dtdFloorY + 1.29, khamZ + 0.36);
  // Multi-band carved `Cổ án` + `Ô huỳnh` + carved gilded `Dạ án` apron leaving an OPEN ARCHWAY underneath (`DDT-14`!)
  addBox(sanctuaryGoldParts, 3.02, 0.13, 0.08, 0, dtdFloorY + 0.88, haZ + 0.56);
  addBox(sanctuaryCrimsonParts, 3.04, 0.22, 0.10, 0, dtdFloorY + 0.72, haZ + 0.55);
  for (const sx of [-0.82, 0.82]) {
    addBox(sanctuaryGoldParts, 0.96, 0.12, 0.12, sx, dtdFloorY + 0.72, haZ + 0.56);
  }
  addBox(sanctuaryGoldParts, 2.92, 0.22, 0.10, 0, dtdFloorY + 0.52, haZ + 0.54);
  // 4 stout carved crimson-and-gold corner legs (`Chân quỳ`)
  for (const sx of [-1.42, 1.42]) {
    for (const sz of [-0.50, 0.50]) {
      addBox(sanctuaryCrimsonParts, 0.16, 0.98, 0.16, sx, dtdFloorY + 0.49, haZ + sz);
      addBox(sanctuaryGoldParts, 0.18, 0.10, 0.18, sx, dtdFloorY + 0.12, haZ + sz);
    }
  }

  // Patinated dark-bronze globular incense cauldron (`Lư đồng nắp chạm chữ Thọ`) nestled UNDER the open `Hương Án` arch (`DDT-15`!)
  const underCaul = new THREE.SphereGeometry(0.36, 8, 6);
  underCaul.scale(1.12, 0.76, 1.05);
  underCaul.translate(0, dtdFloorY + 0.32, haZ + 0.25);
  bronzeParts.push(underCaul);
  const underLid = new THREE.SphereGeometry(0.28, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
  underLid.translate(0, dtdFloorY + 0.44, haZ + 0.25);
  bronzeParts.push(underLid);
  for (const sx of [-1, 1]) {
    const ear = new THREE.TorusGeometry(0.12, 0.032, 5, 8);
    ear.translate(sx * 0.44, dtdFloorY + 0.36, haZ + 0.25);
    bronzeParts.push(ear);
  }

  // Foreground Dark-Crimson Lacquered Offering Table (`Bàn Lễ`, Ref 110 bottom third — `DDT-16`!)
  const blZ = khamZ + 2.20;
  addBox(sanctuaryCrimsonParts, 2.68, 0.10, 1.06, 0, dtdFloorY + 0.84, blZ);
  addBox(sanctuaryGoldParts, 2.64, 0.08, 0.08, 0, dtdFloorY + 0.74, blZ + 0.48);
  for (const sx of [-1.31, 1.31]) {
    addBox(sanctuaryCrimsonParts, 0.06, 0.065, 1.06, sx, dtdFloorY + 0.91, blZ);
  }
  for (const sx of [-1.22, 1.22]) {
    for (const sz of [-0.44, 0.44]) {
      addBox(sanctuaryCrimsonParts, 0.12, 0.80, 0.12, sx, dtdFloorY + 0.40, blZ + sz);
    }
  }
  // Black lacquered donation tray (`Khay công đức`) with ceremonial notes (`DDT-17`)
  addBox(solidColorParts.length >= 0 ? [] : [], 0, 0, 0, 0, 0, 0); // noop helper check
  const trayBase = new THREE.BoxGeometry(0.76, 0.035, 0.48);
  trayBase.translate(0, dtdFloorY + 0.905, blZ + 0.14);
  solidColorParts.push(colorizeGeo(trayBase, '#181615'));
  for (const sx of [-0.37, 0.37]) {
    const tRail = new THREE.CylinderGeometry(0.022, 0.022, 0.48, 6);
    tRail.rotateX(Math.PI * 0.5);
    tRail.translate(sx, dtdFloorY + 0.935, blZ + 0.14);
    solidColorParts.push(colorizeGeo(tRail, '#22201e'));
  }
  const noteColors = ['#9c7c62', '#8f7282', '#6f828e', '#9a8c66'];
  for (let ni = 0; ni < 10; ni++) {
    const note = new THREE.BoxGeometry(0.10, 0.004, 0.05);
    note.rotateY((ni - 4.5) * 0.38);
    note.translate((ni % 3 - 1) * 0.15, dtdFloorY + 0.926 + ni * 0.002, blZ + 0.14 + (Math.floor(ni / 3) - 1.2) * 0.08);
    solidColorParts.push(colorizeGeo(note, noteColors[ni % noteColors.length]));
  }
  // Pastel-lavender porcelain plate + sculpted yellow-lime Buddha's Hand fruit (`Quả Phật thủ`, DDT-18)
  const plate = new THREE.CylinderGeometry(0.21, 0.15, 0.028, 8);
  plate.translate(0.86, dtdFloorY + 0.904, blZ + 0.16);
  solidColorParts.push(colorizeGeo(plate, '#b8b4e0'));
  const phatThu = new THREE.SphereGeometry(0.09, 7, 5);
  phatThu.scale(1.45, 0.72, 0.85);
  phatThu.translate(0.86, dtdFloorY + 0.96, blZ + 0.16);
  solidColorParts.push(colorizeGeo(phatThu, '#b8c424'));
  for (let fi = -2; fi <= 2; fi++) {
    const finger = new THREE.ConeGeometry(0.022, 0.11, 5);
    finger.rotateZ(-Math.PI * 0.48 + fi * 0.10);
    finger.translate(0.98, dtdFloorY + 0.955, blZ + 0.16 + fi * 0.024);
    solidColorParts.push(colorizeGeo(finger, '#ccd42a'));
  }

  // ---- AUTHENTIC ALTAR RITUAL ARTIFACTS: SQUARE `ĐỈNH ĐỒNG`, CANDLESTICKS, 4 BÁT TRÀNG VASES + FLOWERS, `避/肅`, `CÂU ĐỐI` (DDT-19..26!) ----
  const censerY = dtdFloorY + 1.08;
  const censerZ = haZ + 0.14;
  // Square archaic bronze `Đỉnh Đồng Phương Đỉnh` (`DDT-19`)
  addBox(bronzeParts, 0.44, 0.12, 0.34, 0, censerY + 0.06, censerZ);
  addBox(bronzeParts, 0.38, 0.36, 0.28, 0, censerY + 0.34, censerZ);
  addBox(bronzeParts, 0.44, 0.06, 0.34, 0, censerY + 0.54, censerZ);
  // Twin soaring upturned dragon-ear handles (`tai rồng vươn cao`!)
  for (const sx of [-1, 1]) {
    const earCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.20, censerY + 0.32, censerZ),
      new THREE.Vector3(sx * 0.30, censerY + 0.58, censerZ),
      new THREE.Vector3(sx * 0.34, censerY + 0.82, censerZ),
      new THREE.Vector3(sx * 0.26, censerY + 0.92, censerZ)
    ]);
    bronzeParts.push(createSmoothTaperedTubeGeometry(earCurve, 7, 6, () => 0.032));
  }
  // Sculpted golden-bronze Nghê finial + `"VĂN TUYÊN VƯƠNG KHỔNG TỬ"` front nameplate + glowing incense sticks!
  const ngheOrb = new THREE.SphereGeometry(0.085, 8, 6);
  ngheOrb.scale(1.25, 0.95, 0.9);
  ngheOrb.translate(0, censerY + 0.65, censerZ);
  sanctuaryGoldParts.push(ngheOrb);
  calligraphyAtlasParts.push(makeAtlasPlane(0.32, 0.12, 'censerTag', 0, censerY + 0.14, censerZ + 0.18, 0));
  for (const ix of [-0.04, 0, 0.04]) {
    const stick = new THREE.CylinderGeometry(0.004, 0.004, 0.34, 4);
    stick.translate(ix, censerY + 0.72, censerZ + 0.04);
    solidColorParts.push(colorizeGeo(stick, '#a62618'));
  }
  incenseSources.push({ x: 0, y: censerY + 0.92, z: censerZ, scale: 0.36 });

  // Twin Tall Crimson-and-Gold Lacquered Candlesticks (`Chân nến`, DDT-20)
  const candProf = [
    new THREE.Vector2(0.14, 0.0),
    new THREE.Vector2(0.12, 0.08),
    new THREE.Vector2(0.045, 0.16),
    new THREE.Vector2(0.068, 0.34),
    new THREE.Vector2(0.040, 0.50),
    new THREE.Vector2(0.155, 0.56),
    new THREE.Vector2(0.160, 0.60),
    new THREE.Vector2(0.052, 0.60)
  ];
  for (const sx of [-0.90, 0.90]) {
    const cs = new THREE.LatheGeometry(candProf, 8);
    cs.translate(sx, censerY, haZ + 0.18);
    sanctuaryCrimsonParts.push(cs);
    addCyl(sanctuaryCrimsonParts, 0.042, 0.046, 0.32, 6, sx, censerY + 0.76, haZ + 0.18);
    addCyl(sanctuaryGoldParts, 0.048, 0.048, 0.04, 6, sx, censerY + 0.76, haZ + 0.18);
    const fl = new THREE.ConeGeometry(0.018, 0.065, 5);
    fl.translate(sx, censerY + 0.95, haZ + 0.18);
    solidColorParts.push(colorizeGeo(fl, '#ffd858'));
  }

  // 4 Bát Tràng Cobalt Blue-and-White Porcelain Vases + Sculpted Pink Lilies, Yellow Chrysanthemums & White Lilies (`DDT-21`, `DDT-22`!)
  addPorcelainVaseWithFlowers(calligraphyAtlasParts, solidColorParts, -0.96, dtdFloorY + 0.89, blZ - 0.18, 1.0, 'pink_lily', 801);
  addPorcelainVaseWithFlowers(calligraphyAtlasParts, solidColorParts, 0.96, dtdFloorY + 0.89, blZ - 0.18, 1.0, 'yellow_chrysanthemum', 802);
  addPorcelainVaseWithFlowers(calligraphyAtlasParts, solidColorParts, -0.66, censerY, haZ - 0.08, 0.88, 'white_lily', 803);
  addPorcelainVaseWithFlowers(calligraphyAtlasParts, solidColorParts, 0.66, censerY, haZ - 0.08, 0.88, 'white_lily', 804);

  // Twin Glowing Amber-Gold Lotus Altar Lamps behind rear vases (`Đèn thờ`, DDT-23) + Twin Miniature Oil Lamps
  for (const sx of [-0.46, 0.46]) {
    const lamp = new THREE.SphereGeometry(0.11, 7, 5);
    lamp.scale(0.85, 1.25, 0.85);
    lamp.translate(sx, censerY + 0.24, haZ - 0.10);
    solidColorParts.push(colorizeGeo(lamp, '#ffbc42'));
    addCyl(sanctuaryGoldParts, 0.07, 0.09, 0.10, 8, sx, censerY + 0.05, haZ - 0.10);
    // Miniature porcelain oil lamp flanking front corners of square censer
    addCyl(wellPlasterParts, 0.045, 0.055, 0.16, 8, sx * 0.72, censerY + 0.08, haZ + 0.34);
  }

  // Flanking Gilded `避` (`Hồi Tỵ`) & `肅` (`Túc Tĩnh`) Ceremonial Halberd/Placard Racks (`DDT-24`)
  // + Hanging Vermilion-Gold `Câu Đối` Boards (`DDT-25`) + Resculpted `Hạc Chầu Quy` (`DDT-26`)
  for (const [side, placardKey, cdKey] of [
    [-1, 'hoiTy', 'cauDoiDdt1'],
    [1, 'tucTinh', 'cauDoiDdt2']
  ] as Array<[-1 | 1, VanMieuAtlasKey, VanMieuAtlasKey]>) {
    const rx = side * 1.66;
    const rz = haZ + 0.14;
    addBox(sanctuaryCrimsonParts, 0.24, 0.92, 0.72, rx, dtdFloorY + 0.46, rz);
    for (const pz of [-0.22, -0.07, 0.08, 0.22]) {
      addCyl(sanctuaryCrimsonParts, 0.022, 0.026, 2.28, 6, rx, dtdFloorY + 1.24, rz + pz);
      addCyl(sanctuaryGoldParts, 0.036, 0.026, 0.22, 6, rx, dtdFloorY + 2.45, rz + pz);
    }
    // Prominent eye-level carved crimson-gold `"避"` / `"肅"` placard framing the altar!
    addBox(sanctuaryGoldParts, 0.46, 0.50, 0.08, rx, dtdFloorY + 2.24, rz + 0.30);
    calligraphyAtlasParts.push(makeAtlasPlane(0.38, 0.42, placardKey, rx, dtdFloorY + 2.24, rz + 0.35, 0));

    // Hanging vertical `Câu Đối` couplets directly flanking `Khám Thờ` (`x = ±1.56`, `DDT-25`!)
    addBox(sanctuaryGoldParts, 0.32, 2.28, 0.07, side * 1.56, dtdFloorY + 2.24, khamZ + 0.22);
    calligraphyAtlasParts.push(makeAtlasPlane(0.28, 2.22, cdKey, side * 1.56, dtdFloorY + 2.24, khamZ + 0.265, 0));

    // Resculpted Bronze Cranes on Tortoises (`Hạc Chầu Quy`, DDT-26)
    addSculptedBronzeCraneOnTortoise(bronzeParts, side * 2.42, dtdFloorY, haZ + 0.45, side > 0 ? -0.32 : 0.32, 1.04);

    // Flanking `Tứ Phối` Side Sage Altars (`x = ±5.6`, DDT-26)
    addBox(sanctuaryCrimsonParts, 2.45, 0.98, 1.05, side * 5.6, dtdFloorY + 0.49, khamZ + 0.22);
    addBox(sanctuaryGoldParts, 2.54, 0.10, 1.12, side * 5.6, dtdFloorY + 1.00, khamZ + 0.22);
    addBox(sanctuaryCrimsonParts, 0.62, 0.96, 0.14, side * 5.6, dtdFloorY + 1.54, khamZ + 0.04);
    addBox(sanctuaryGoldParts, 0.68, 1.02, 0.10, side * 5.6, dtdFloorY + 1.54, khamZ + 0.02);
  }

  // Single Carved Gilded `Cửa Võng` (deleting duplicate flat box! DDT-31) + Interior Tilted `"表 師 世 萬"` Hoành Phi!
  sanctuaryGoldParts.push(
    ...createCuaVongParts(0, dtdFloorY + 3.55, dtdZ + 1.65, 3.7, 0.86, 0, 'long_phung'),
    ...createBasReliefPanelParts(-5.6, dtdFloorY + 2.15, dtdZ + 3.65, 2.2, 0.95, 0, 'tu_quy'),
    ...createBasReliefPanelParts(5.6, dtdFloorY + 2.15, dtdZ + 3.65, 2.2, 0.95, 0, 'tu_quy')
  );
  // Interior tilted royal `"表 師 世 萬"` Hoành Phi hanging high before the altar (`DDT-31`)
  addBox(sanctuaryGoldParts, 2.56, 0.78, 0.10, 0, dtdFloorY + 3.48, dtdZ + 0.72, 0, 0.22);
  calligraphyAtlasParts.push(makeAtlasPlane(2.44, 0.68, 'vanThe', 0, dtdFloorY + 3.46, dtdZ + 0.79, 0, 0.22));

  // Sweeping Curved Mossy Terracotta Roof over Điện Đại Thành + Exterior `"萬 世 師 表"` Plaque
  const dtdRoof = createHueImperialHipRoofGeometry(23.2, 12.6, 15.6, 0.34, 2.85, 0.28, 10, 5, false);
  dtdRoof.translate(0, dtdFloorY + dtdColH, dtdZ);
  kvcRoofParts.push(dtdRoof);
  addBox(wellPlasterParts, 15.8, 0.28, 0.30, 0, dtdFloorY + dtdColH + 2.90, dtdZ);
  const dtdFinials = createRoofFinialSetParts(0, dtdFloorY + dtdColH + 2.99, dtdZ, 14.8, 0, 0.92, true);
  wellPlasterParts.push(...dtdFinials.mainParts, ...dtdFinials.goldParts);
  addBox(sanctuaryGoldParts, 3.15, 0.84, 0.12, 0, dtdFloorY + 3.68, dtdZ + 3.92);
  calligraphyAtlasParts.push(makeAtlasPlane(3.02, 0.74, 'vanThe', 0, dtdFloorY + 3.68, dtdZ + 3.99, 0));

  // Dedicated Warm Intimate Sanctuary Lighting Rig inside Điện Đại Thành (`DDT-30` — zero bloom washout!)
  const confuciusLight = new THREE.PointLight('#ffd27c', 5.6, 11.0, 1.65);
  confuciusLight.position.set(0, dtdFloorY + 3.25, khamZ + 1.55);
  const leftAltarLampLight = new THREE.PointLight('#ffaa38', 3.4, 6.0, 1.75);
  leftAltarLampLight.position.set(-0.62, censerY + 0.55, haZ + 0.15);
  const rightAltarLampLight = new THREE.PointLight('#ffaa38', 3.4, 6.0, 1.75);
  rightAltarLampLight.position.set(0.62, censerY + 0.55, haZ + 0.15);
  group.add(confuciusLight, leftAltarLampLight, rightAltarLampLight);

  // =================================================================================================
  // SECTION 6: ANCIENT HANOI `MUỖM / SẤU / BANYAN` CANOPY SCREENING RING (26 TREES — GTQ-16..18, BTS-27, KVC-32!)
  // Completely screens modern distant landmarks behind Khuê Văn Các (Ref 01 & Ref 71) & empty grass behind Nhà Bia!
  // =================================================================================================
  const treeSpecs: Array<[number, number, number, number, number]> = [
    // South screening curtain right behind Khuê Văn Các brick wing walls (clear of oblique Ref 49 camera!)
    [-11.4, 8.6, 13.5, 5.0, 901],
    [11.4, 8.6, 13.8, 5.0, 902],
    [-16.2, 6.5, 15.2, 5.2, 903],
    [16.2, 6.5, 15.0, 5.2, 904],
    [-21.0, 8.5, 14.8, 4.8, 905],
    [21.0, 8.5, 14.5, 4.8, 906],
    [-11.5, 16.5, 16.0, 5.0, 907],
    [11.5, 16.5, 15.8, 5.0, 908],
    [-21.5, 18.0, 16.5, 5.0, 909],
    [21.5, 18.0, 16.5, 5.0, 910],
    // Relocated outside Courtyard 2 waiting pavilions (±16.5, 33.5) with >= 4.5m clearance!
    [-23.8, 28.5, 15.0, 4.6, 911],
    [23.8, 28.5, 15.2, 4.6, 912],
    [-24.5, 38.0, 16.0, 4.6, 913],
    [24.5, 38.0, 16.0, 4.6, 914],
    // East & West lush canopy wall strictly OUTSIDE ±25.2 brick enclosure & Nhà Bia Tiến Sĩ roofs!
    [-30.2, -12.0, 13.8, 3.8, 915],
    [30.2, -12.0, 14.0, 3.8, 916],
    [-30.5, -22.0, 14.5, 4.0, 917],
    [30.5, -22.0, 14.4, 4.0, 918],
    [-30.2, -32.0, 14.0, 3.8, 919],
    [30.2, -32.0, 13.8, 3.8, 920],
    [-31.2, -40.0, 13.5, 3.8, 921],
    [31.2, -40.0, 13.6, 3.8, 922],
    // North framing trees cleanly behind Courtyard 4 Tả/Hữu Vu & Thái Học pavilions (zero roof piercing!)
    [-16.5, -53.5, 13.5, 3.8, 923],
    [16.5, -53.5, 13.5, 3.8, 924],
    [-26.5, -53.5, 13.8, 3.8, 925],
    [26.5, -53.5, 13.8, 3.8, 926]
  ];
  for (const [tx, tz, th, tr, sd] of treeSpecs) {
    const ty = getVietnamHeritageHeight(tx, tz);
    addAncientHanoiTree(ironwoodParts, foliageCardParts, tx, ty - 0.15, tz, th, tr, sd);
  }

  // =================================================================================================
  // SECTION 7: VĂN MIẾU MÔN CEREMONIAL GATE PILLARS (*Tứ Trụ* at z = 62.5) & FESTIVAL BANNERS
  // =================================================================================================
  const vmmZ = 62.5;
  const vmmY = getVietnamHeritageHeight(0, vmmZ);
  exclusionCircles.push({ x: 0, z: vmmZ, r: 10.5 });

  for (const side of [-1, 1]) {
    const inX = side * 4.6;
    addBox(stoneParts, 1.55, 0.72, 1.55, inX, vmmY + 0.24, vmmZ);
    addBox(wellPlasterParts, 1.06, 5.4, 1.06, inX, vmmY + 3.25, vmmZ);
    addBox(wellPlasterParts, 1.38, 0.36, 1.38, inX, vmmY + 6.08, vmmZ);
    wellPlasterParts.push(...createPhoenixFinialParts(inX, vmmY + 6.26, vmmZ, 0, 0.76, 'quad_pillar'));
    wellPlasterParts.push(
      ...createAncientStoneLanternParts(side * 6.8, vmmY, vmmZ - 2.4, 0.92),
      ...createAncientStoneLanternParts(side * 6.8, dtdY, dtdZ + 5.8, 0.92)
    );
    const outX = side * 9.2;
    addBox(stoneParts, 1.32, 0.62, 1.32, outX, vmmY + 0.20, vmmZ);
    addBox(wellPlasterParts, 0.88, 4.1, 0.88, outX, vmmY + 2.50, vmmZ);
    addBox(wellPlasterParts, 1.18, 0.30, 1.18, outX, vmmY + 4.66, vmmZ);
    stoneParts.push(...createGuardianBeastParts(outX, vmmY + 4.82, vmmZ, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0.64, 'nghe'));

    const wallMidX = side * 6.9;
    addBox(wellPlasterParts, 3.8, 2.35, 0.44, wallMidX, vmmY + 1.18, vmmZ);
    stoneParts.push(
      ...createPiercedBalustradeParts(
        side < 0 ? outX + 0.48 : inX + 0.56,
        vmmZ,
        side < 0 ? inX - 0.56 : outX - 0.48,
        vmmZ,
        vmmY + 2.36,
        0.68,
        'chu_van'
      )
    );
    const wingRoof = createVietnameseCurvedRoofGeometry(4.4, 1.45, 3.2, 0.25, 0.75, 0.22);
    wingRoof.translate(wallMidX, vmmY + 3.04, vmmZ);
    kvcRoofParts.push(wingRoof);

    const pillarPlaque = createSignagePlaqueMesh(
      {
        text: side < 0 ? 'VĂN MIẾU' : 'QUỐC TỬ',
        subText: side < 0 ? 'MÔN' : 'GIÁM',
        width: 0.52,
        height: 2.35,
        depth: 0.09,
        style: 'royal',
        motifSeed: 130 + (side > 0 ? 1 : 0)
      },
      signageCtx
    );
    pillarPlaque.position.set(inX, vmmY + 3.35, vmmZ - 0.58);
    pillarPlaque.rotation.y = Math.PI;
    group.add(pillarPlaque);
  }

  // Courtyard Silk Lanterns strictly along south spawn promenade (`z >= 28` — zero blocking of Khuê Văn Các brick walls!)
  const lanternSilkParts: THREE.BufferGeometry[] = [];
  const lanternCoreParts: THREE.BufferGeometry[] = [];
  for (const lp of lanternPositions) {
    addCyl(kvcCrimsonParts, 0.045, 0.055, 1.72, 8, lp.x, lp.y + 0.85, lp.z);
    const armDir = lp.x < 0 ? 1 : -1;
    addBox(kvcCrimsonParts, 0.68, 0.06, 0.06, lp.x + armDir * 0.28, lp.y + 1.68, lp.z);
    const lx = lp.x + armDir * 0.58;
    const ly = lp.y + 1.32;
    const silk = createRibbedLanternShellGeometry(0.24, 0.58, 8, 6);
    silk.translate(lx, ly, lp.z);
    lanternSilkParts.push(silk);
    const cap = createLanternCapGeometry(0.24, 0.58);
    cap.translate(lx, ly, lp.z);
    goldParts.push(cap);
    const core = createLanternCoreGeometry(0.24, 0.58);
    core.translate(lx, ly, lp.z);
    lanternCoreParts.push(core);
  }

  // Waving Silk Ceremonial Festival Banners wider at `x = ±11.8m` (`GTQ-29` — graceful framing of spawn vista!)
  const plazaFlagHandle = sharedShaders
    ? sharedShaders.getWavingFlag({ waveScale: 0.72, color: '#d41b1e', showStar: true })
    : createWavingSilkFlagMaterial({ waveScale: 0.72, color: '#d41b1e', showStar: true });
  if (!sharedShaders) {
    extraMaterials.push(plazaFlagHandle.material);
    extraAnimatedUniforms.push(plazaFlagHandle.uniforms);
  }
  for (const [bannerX, bz] of [
    [11.8, 41.6],
    [11.2, 30.0]
  ] as const) {
    for (const side of [-1, 1]) {
      const bx = side * bannerX;
      const by = getVietnamHeritageHeight(bx, bz);
      addCyl(kvcCrimsonParts, 0.05, 0.065, 5.2, 8, bx, by + 2.6, bz);
      const spear = new THREE.ConeGeometry(0.10, 0.34, 6);
      spear.translate(bx, by + 5.34, bz);
      goldParts.push(spear);
      const bannerGeo = new THREE.PlaneGeometry(1.65, 1.08, 10, 6);
      bannerGeo.translate(0.88, 0, 0);
      const bannerMesh = new THREE.Mesh(bannerGeo, plazaFlagHandle.material);
      bannerMesh.position.set(bx, by + 4.55, bz);
      bannerMesh.rotation.y = side < 0 ? 0.15 : Math.PI - 0.15;
      group.add(bannerMesh);
    }
  }

  // =================================================================================================
  // SECTION 7B: VĂN MIẾU – QUỐC TỬ GIÁM QC & AREA EXPANSION (Items 051..100)
  // =================================================================================================
  // 051-054. South Approach Avenue (z = 64..78), twin Hạ Mã stelae (±11.2, 68.5), Hồ Văn terrace (0, 77.5), Tứ Trụ lotus collars
  for (let pz = 64.5; pz <= 76.5; pz += 3.0) {
    const py = getVietnamHeritageHeight(0, pz);
    addBox(stoneParts, 11.4, 0.14, 2.85, 0, py + 0.04, pz);
    addBox(batTrangParts, 7.6, 0.06, 2.75, 0, py + 0.12, pz);
  }
  for (const side of [-1, 1]) {
    const hmX = side * 11.2;
    const hmZ = 68.5;
    const hmY = getVietnamHeritageHeight(hmX, hmZ);
    addBox(stoneParts, 1.35, 0.42, 0.92, hmX, hmY + 0.21, hmZ);
    addBox(steleLimestoneParts, 0.72, 1.65, 0.24, hmX, hmY + 1.24, hmZ);
    addBox(stoneParts, 0.88, 0.18, 0.34, hmX, hmY + 2.15, hmZ);
    // 054. Tứ Trụ lotus-petal plinth collars
    addBox(stoneParts, 1.72, 0.18, 1.72, side * 4.6, vmmY + 0.64, vmmZ);
  }
  const hvY = getVietnamHeritageHeight(0, 77.5);
  addBox(stoneParts, 18.0, 0.36, 3.2, 0, hvY + 0.18, 77.5);
  stoneParts.push(...createPiercedBalustradeParts(-8.8, 78.9, 8.8, 78.9, hvY + 0.36, 0.78, 'chu_van'));

  // 055-059. Đại Trung Môn (Great Middle Gate at z = 44.5) + Thành Đức & Đạt Tài side gates (±12.5, 44.5) + dividing brick wall
  const dtmExpZ = 44.5;
  const dtmExpY = getVietnamHeritageHeight(0, dtmExpZ);
  addBox(stoneParts, 11.2, 0.38, 6.2, 0, dtmExpY + 0.19, dtmExpZ);
  for (const px of [-4.6, -1.8, 1.8, 4.6]) {
    for (const pz of [-2.1, 2.1]) {
      addCyl(kvcCrimsonParts, 0.14, 0.16, 3.4, 8, px, dtmExpY + 2.08, dtmExpZ + pz);
    }
  }
  const dtmExpRoof1 = createHueImperialHipRoofGeometry(12.6, 7.6, 8.4, 3.8, 1.45, 0.28, 8, 5, false);
  dtmExpRoof1.translate(0, dtmExpY + 3.78, dtmExpZ);
  kvcRoofParts.push(dtmExpRoof1);
  const dtmExpRoof2 = createHueImperialHipRoofGeometry(8.8, 4.2, 5.2, 0.28, 1.25, 0.24, 8, 5, false);
  dtmExpRoof2.translate(0, dtmExpY + 5.12, dtmExpZ);
  kvcRoofParts.push(dtmExpRoof2);
  addBox(wellPlasterParts, 5.36, 0.20, 0.28, 0, dtmExpY + 6.42, dtmExpZ);
  const dtmExpFinials = createRoofFinialSetParts(0, dtmExpY + 6.47, dtmExpZ, 4.9, 0, 0.54, false);
  wellPlasterParts.push(...dtmExpFinials.mainParts, ...dtmExpFinials.goldParts);
  const dtmSign = createSignagePlaqueMesh(
    { text: 'ĐẠI TRUNG MÔN', subText: '大 中 門', width: 2.35, height: 0.62, depth: 0.10, style: 'royal', motifSeed: 141 },
    signageCtx
  );
  dtmSign.position.set(0, dtmExpY + 3.42, dtmExpZ + 2.35);
  group.add(dtmSign);
  for (const side of [-1, 1]) {
    const sgX = side * 12.5;
    const sgRoof = createVietnameseCurvedRoofGeometry(4.6, 3.8, 1.8, 1.0, 1.05, 0.24);
    sgRoof.translate(sgX, dtmExpY + 2.78, dtmExpZ);
    kvcRoofParts.push(sgRoof);
    addBox(ancientBrickParts, 4.2, 2.8, 0.62, sgX, dtmExpY + 1.4, dtmExpZ);
    addBox(kvcCrimsonParts, 1.45, 2.1, 0.14, sgX, dtmExpY + 1.05, dtmExpZ + 0.34);
    addBox(ancientBrickParts, 6.2, 2.2, 0.48, side * 18.2, dtmExpY + 1.1, dtmExpZ);
    const sgSign = createSignagePlaqueMesh(
      { text: side > 0 ? 'THÀNH ĐỨC' : 'ĐẠT TÀI', subText: side > 0 ? '成 德' : '達 才', width: 1.45, height: 0.42, depth: 0.08, style: 'royal', motifSeed: 142 + side },
      signageCtx
    );
    sgSign.position.set(sgX, dtmExpY + 2.68, dtmExpZ + 0.42);
    group.add(sgSign);
  }

  // 060-068. Bi Văn / Súc Văn side gates (±10.5, 22), KVC rain spouts, Bình Phong (0, 52.5), Thần Đạo curb, lotus planters, lanterns, info plaque, C2 waiting pavilions & benches
  for (const side of [-1, 1]) {
    const bvX = side * 10.5;
    const bvY = getVietnamHeritageHeight(bvX, 22.0);
    const bvArch = createArchedWallGeometry(3.4, 3.3, 0.72, 1.5, 2.3);
    bvArch.translate(bvX, bvY, 22.0);
    ancientBrickParts.push(bvArch);
    const bvRoof = createVietnameseCurvedRoofGeometry(4.1, 1.8, 1.6, 0.4, 0.85, 0.22);
    bvRoof.translate(bvX, bvY + 3.3, 22.0);
    kvcRoofParts.push(bvRoof);
    // 064. Courtyard 1 terracotta lotus-pond planters
    addCyl(ancientBrickParts, 1.35, 1.25, 0.56, 8, side * 8.5, getVietnamHeritageHeight(side * 8.5, 52.0) + 0.28, 52.0);
    // 065. Courtyard 2 stone lanterns
    wellPlasterParts.push(...createAncientStoneLanternParts(side * 7.5, getVietnamHeritageHeight(side * 7.5, 34.0), 34.0, 0.88));
    // 067. Courtyard 2 waiting pavilions (Tả Vu / Hữu Vu) at ±16.5, 33.5
    const wvX = side * 16.5;
    const wvY = getVietnamHeritageHeight(wvX, 33.5);
    addBox(stoneParts, 4.4, 0.32, 7.6, wvX, wvY + 0.16, 33.5);
    for (const dx of [-1.6, 1.6]) {
      for (const dz of [-3.1, 0, 3.1]) {
        addCyl(kvcCrimsonParts, 0.11, 0.12, 2.75, 8, wvX + dx, wvY + 1.70, 33.5 + dz);
      }
    }
    const wvRoof = createVietnameseCurvedRoofGeometry(5.4, 8.6, 1.4, 4.8, 1.25, 0.25);
    wvRoof.translate(wvX, wvY + 3.08, 33.5);
    kvcRoofParts.push(wvRoof);
    // 068. Stone scholars' benches in Courtyard 2
    addBox(stoneParts, 0.52, 0.44, 1.85, side * 14.0, wvY + 0.22, 28.0);
  }
  // 062-063. Stone Bình Phong spirit screen (0, 52.5) & Thần Đạo Bát Tràng curb (z = 26..62)
  const bpY = getVietnamHeritageHeight(0, 52.5);
  addBox(stoneParts, 3.4, 0.32, 0.95, 0, bpY + 0.16, 52.5);
  addBox(wellPlasterParts, 2.85, 1.95, 0.34, 0, bpY + 1.28, 52.5);
  for (const side of [-1, 1]) {
    addBox(stoneParts, 0.22, 0.12, 34.0, side * 3.85, getVietnamHeritageHeight(0, 44.0) + 0.08, 44.0);
  }
  // 066. Wooden heritage explanation plaque inside Văn Miếu Môn (-7.5, 59.5)
  const vmInfo = createSignagePlaqueMesh(
    { text: 'DI TÍCH QUỐC GIA ĐẶC BIỆT', subText: 'VĂN MIẾU - QUỐC TỬ GIÁM', width: 1.55, height: 0.72, depth: 0.10, style: 'royal', motifSeed: 149 },
    signageCtx
  );
  vmInfo.position.set(-7.5, getVietnamHeritageHeight(-7.5, 59.5) + 1.25, 59.5);
  vmInfo.rotation.y = Math.PI * 0.22;
  group.add(vmInfo);

  // 069-084. Giếng Thiên Quang (z = -24.0, half = 11.0) & Bia Tiến Sĩ (x = ±21.5, z = -24.0) Courtyard Enhancements
  const wellCenterY = wellY;
  // 071-075, 081-083. Nhà Bia Tiến Sĩ plaques, stone offering tables, bronze censers, moon gates & drainage curbs (aligned to actual x = ±21.5, z = -24.0!)
  for (const side of [-1, 1]) {
    const nbX = side * 21.5;
    const nbY = getVietnamHeritageHeight(nbX, wellCz);
    const nbSign = createSignagePlaqueMesh(
      { text: 'BIA TIẾN SĨ', subText: '進 士 碑', width: 1.65, height: 0.48, depth: 0.09, style: 'royal', motifSeed: 155 + side },
      signageCtx
    );
    nbSign.position.set(nbX - side * 2.55, nbY + 3.32, wellCz);
    nbSign.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    group.add(nbSign);
    // 072-073. Stone offering table & bronze incense tripod on Stele House porch facing Giếng Thiên Quang
    addBox(stoneParts, 0.85, 0.72, 1.65, nbX - side * 4.2, nbY + 0.36, wellCz);
    const nbTripod = createBronzeIncenseTripodParts(nbX - side * 5.2, nbY + 0.04, wellCz, 0.55);
    stoneParts.push(...nbTripod.limestoneParts);
    bronzeParts.push(...nbTripod.bronzeParts);
    goldParts.push(...nbTripod.goldParts);
    // 080. Frangipani & podocarpus potted bonsai flanking Courtyard 3 corners
    addCyl(greenCeramicParts, 0.45, 0.32, 0.46, 8, side * 11.5, getVietnamHeritageHeight(side * 11.5, 2.5) + 0.23, 2.5);
    addAncientHanoiTree(ironwoodParts, foliageCardParts, side * 11.5, getVietnamHeritageHeight(side * 11.5, 2.5) + 0.45, 2.5, 2.8, 1.1, 950 + side);
    // 082. Moon-gate portals piercing Courtyard 3 perimeter walls (x = ±25.2, z = -10.0)
    const mg = createArchedWallGeometry(3.2, 2.8, 0.52, 1.6, 2.0);
    mg.rotateY(Math.PI * 0.5);
    mg.translate(side * 25.2, getVietnamHeritageHeight(side * 25.2, -10.0), -10.0);
    ancientBrickParts.push(mg);
    // 083. Stone drainage channels lining Courtyard 3 outer walkways
    addBox(stoneParts, 0.36, 0.08, 22.0, side * 15.2, wellY + 0.04, wellCz);
  }
  // 076-079, 084. Bronze cranes on tortoises (±3.8, -6.5), Kim Thanh & Ngọc Chấn pavilions flanking Đại Thành Môn (±11.2, -37.2), UNESCO stele
  for (const side of [-1, 1]) {
    const crY = getVietnamHeritageHeight(side * 3.8, -6.5);
    const crane = createBronzeCraneOnTortoiseParts(side * 3.8, crY + 0.04, -6.5, side < 0 ? 0.3 : -0.3, 1.05);
    bronzeParts.push(...crane);
    // 077-079. Kim Thanh & Ngọc Chấn pavilions flanking Đại Thành Môn (z = -37.2, outside pond!)
    const kpX = side * 11.2;
    const kpZ = dtmZ;
    const kpY = getVietnamHeritageHeight(kpX, kpZ);
    addBox(stoneParts, 3.2, 0.52, 3.2, kpX, kpY + 0.06, kpZ);
    for (const dx of [-1.2, 1.2]) {
      for (const dz of [-1.2, 1.2]) {
        addCyl(kvcCrimsonParts, 0.10, 0.11, 2.85, 8, kpX + dx, kpY + 1.72, kpZ + dz);
      }
    }
    const kpRoof = createVietnameseCurvedRoofGeometry(3.9, 3.9, 0.6, 0.6, 1.15, 0.25);
    kpRoof.translate(kpX, kpY + 3.12, kpZ);
    kvcRoofParts.push(kpRoof);
    if (side > 0) {
      bronzeParts.push(...createBronzeBellParts(kpX, kpY + 2.25, kpZ, 0.85));
    } else {
      stoneParts.push(new THREE.BoxGeometry(1.15, 0.56, 0.12).translate(kpX, kpY + 2.05, kpZ));
    }
  }
  // 084. UNESCO Memory of the World commemorative stele (10.2, 9.5)
  const unescoY = getVietnamHeritageHeight(10.2, 9.5);
  addBox(stoneParts, 1.35, 0.32, 0.85, 10.2, unescoY + 0.16, 9.5);
  addBox(steleLimestoneParts, 0.85, 1.45, 0.22, 10.2, unescoY + 1.04, 9.5);

  // 085-100. Courtyard 4 Tả Vu / Hữu Vu (±15.6, -42.5, clear of Nhà Bia & Điện Đại Thành!), Thái Học Lầu Trống Sấm & Lầu Chuông Bích Ung (±22.5, -46)
  for (const side of [-1, 1]) {
    const tvX = side * 15.6;
    const tvZ = -42.5;
    const tvY = getVietnamHeritageHeight(tvX, tvZ);
    addBox(stoneParts, 4.4, 0.56, 8.0, tvX, tvY + 0.08, tvZ);
    for (const dx of [-1.8, 1.8]) {
      for (const dz of [-3.4, -1.1, 1.1, 3.4]) {
        addCyl(kvcCrimsonParts, 0.12, 0.14, 3.05, 8, tvX + dx, tvY + 1.86, tvZ + dz);
      }
    }
    addBox(wellPlasterParts, 0.32, 3.04, 7.6, tvX + side * 1.8, tvY + 1.88, tvZ);
    const tvRoof = createVietnameseCurvedRoofGeometry(5.4, 9.2, 1.4, 5.2, 1.40, 0.26);
    tvRoof.translate(tvX, tvY + 3.36, tvZ);
    kvcRoofParts.push(tvRoof);
    sanctuaryGoldParts.push(...createCuaVongParts(tvX - side * 1.75, tvY + 2.65, tvZ, 2.2, 0.65, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 'long_phung'));
    addCyl(ancientBrickParts, 0.34, 0.26, 0.62, 8, tvX - side * 2.1, tvY + 0.45, tvZ + 3.6);
    // 087-089. Tứ Phối niches, 72 Disciples tablet racks & Bát Bửu halberd racks inside Điện Đại Thành
    addBox(sanctuaryGoldParts, 0.95, 1.85, 0.65, side * 4.2, dtdFloorY + 1.35, dtdZ - 1.6);
    addBox(sanctuaryCrimsonParts, 0.24, 1.95, 4.2, side * 8.8, dtdFloorY + 1.25, dtdZ);
    bronzeParts.push(new THREE.CylinderGeometry(0.03, 0.04, 2.2, 6).translate(side * 2.4, dtdFloorY + 1.15, dtdZ - 0.8));

    // 091-094. Thái Học Lầu Trống Sấm (East +22.5, -46) & Lầu Chuông Bích Ung (West -22.5, -46)
    const thX = side * 22.5;
    const thZ = -46.0;
    const thY = getVietnamHeritageHeight(thX, thZ);
    addBox(stoneParts, 5.2, 0.55, 5.2, thX, thY + 0.28, thZ);
    for (const dx of [-1.95, 1.95]) {
      for (const dz of [-1.95, 1.95]) {
        addCyl(kvcCrimsonParts, 0.14, 0.16, 4.2, 8, thX + dx, thY + 2.65, thZ + dz);
      }
    }
    const thRoof1 = createVietnameseCurvedRoofGeometry(6.2, 6.2, 3.2, 3.2, 1.45, 0.32);
    thRoof1.translate(thX, thY + 4.75, thZ);
    kvcRoofParts.push(thRoof1);
    const thRoof2 = createVietnameseCurvedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.35, 0.28);
    thRoof2.translate(thX, thY + 6.12, thZ);
    kvcRoofParts.push(thRoof2);
    if (side > 0) {
      // 092. Giant red Trống Sấm thunder drum
      addCyl(sanctuaryCrimsonParts, 0.82, 0.82, 1.25, 8, thX, thY + 2.55, thZ, 0, 0, Math.PI * 0.5);
    } else {
      // 093. Bronze Bích Ung bell
      bronzeParts.push(...createBronzeBellParts(thX, thY + 3.25, thZ, 1.15));
    }
    // 099. Courtyard 4/5 shade trees (cleanly outside Thái Học pavilions!)
    addAncientHanoiTree(ironwoodParts, foliageCardParts, side * 32.0, getVietnamHeritageHeight(side * 32.0, -46.5) - 0.1, -46.5, 13.5, 4.0, 970 + side);
  }
  // 090, 095, 100. Bệ Rồng dragon threshold ramp at Điện Đại Thành, Giếng Cổ Thái Học (-18.5, -41), Courtyard 4 lanterns on grounded posts!
  addBox(stoneParts, 2.8, 0.48, 2.2, 0, dtdFloorY - 0.22, dtdZ + 5.2);
  addCyl(stoneParts, 0.88, 0.96, 0.62, 8, -18.5, getVietnamHeritageHeight(-18.5, -41.0) + 0.31, -41.0);
  for (const lz of [-39.5, -43.5]) {
    for (const side of [-1, 1]) {
      const lx = side * 12.2;
      const ly = getVietnamHeritageHeight(lx, lz);
      // Grounded crimson post & bracket arm holding the lantern (ZERO floating lanterns!)
      addCyl(kvcCrimsonParts, 0.045, 0.055, 2.75, 6, lx, ly + 1.38, lz);
      addBox(kvcCrimsonParts, 0.48, 0.06, 0.06, lx - side * 0.22, ly + 2.72, lz);
      const lSilk = createRibbedLanternShellGeometry(0.22, 0.52, 8, 6);
      lSilk.translate(lx - side * 0.42, ly + 2.42, lz);
      lanternSilkParts.push(lSilk);
      const lCore = createLanternCoreGeometry(0.22, 0.52);
      lCore.translate(lx - side * 0.42, ly + 2.42, lz);
      lanternCoreParts.push(lCore);
    }
  }

  // =================================================================================================
  // SECTION 7C: VĂN MIẾU – QUỐC TỬ GIÁM WAVE 2 REAL-WORLD DETAILS (Items 251..300)
  // Low-poly batched meshes (castShadow = false, 0 new materials)
  // =================================================================================================
  const vmW2Stone: THREE.BufferGeometry[] = [];
  const vmW2Crimson: THREE.BufferGeometry[] = [];
  const vmW2Wood: THREE.BufferGeometry[] = [];
  const vmW2Roof: THREE.BufferGeometry[] = [];
  const vmW2Gold: THREE.BufferGeometry[] = [];
  const vmW2Bronze: THREE.BufferGeometry[] = [];
  const vmW2Brick: THREE.BufferGeometry[] = [];

  // 251-259. Phố Ông Đồ (6 calligraphy stalls lining South Avenue ±10.5, z = 66..75), writing tables, red liễn scrolls, scholar mats, Hội Chữ Xuân arch, Tet planters, seal desk, giấy dó rack & lanterns
  for (const side of [-1, 1]) {
    for (const sz of [66.5, 70.5, 74.5]) {
      const sx = side * 10.2;
      const sy = getVietnamHeritageHeight(sx, sz);
      // 251. Timber booth frame + tiled awning
      for (const dx of [-1.15, 1.15]) {
        for (const dz of [-1.15, 1.15]) {
          addBox(vmW2Wood, 0.10, 2.35, 0.10, sx + dx, sy + 1.18, sz + dz);
        }
      }
      addBox(vmW2Roof, 2.75, 0.22, 2.75, sx, sy + 2.42, sz);
      // 252. Low dark-wood writing table + inkstone
      addBox(vmW2Wood, 1.35, 0.56, 0.65, sx - side * 0.25, sy + 0.28, sz);
      addBox(vmW2Stone, 0.22, 0.06, 0.16, sx - side * 0.25, sy + 0.59, sz);
      // 253. Hanging crimson-gold liễn đỏ scrolls
      addBox(vmW2Crimson, 0.06, 1.15, 0.28, sx - side * 1.08, sy + 1.55, sz - 0.65);
      addBox(vmW2Crimson, 0.06, 1.15, 0.28, sx - side * 1.08, sy + 1.55, sz + 0.65);
      // 254. Raised wooden scholar mat
      addBox(vmW2Wood, 1.15, 0.14, 1.55, sx + side * 0.45, sy + 0.07, sz);
      // 259. Crimson festival lantern hanging at booth corner
      addCyl(vmW2Crimson, 0.13, 0.13, 0.28, 6, sx - side * 1.15, sy + 2.15, sz);
    }
    // 256. Potted Tet kumquat/peach planters flanking Ông Đồ stalls
    const py = getVietnamHeritageHeight(side * 7.8, 72.5);
    addCyl(vmW2Brick, 0.34, 0.24, 0.42, 6, side * 7.8, py + 0.21, 72.5);
    addCyl(vmW2Gold, 0.28, 0.16, 0.68, 5, side * 7.8, py + 0.72, 72.5);
  }
  // 255. Cổng Chào Hội Chữ Xuân festival arch spanning South Avenue (0, 74.0)
  const hcY = getVietnamHeritageHeight(0, 74.0);
  for (const side of [-1, 1]) {
    addBox(vmW2Crimson, 0.32, 3.85, 0.32, side * 4.8, hcY + 1.92, 74.0);
  }
  addBox(vmW2Crimson, 10.4, 0.52, 0.36, 0, hcY + 3.92, 74.0);
  addBox(vmW2Gold, 3.6, 0.38, 0.42, 0, hcY + 3.92, 74.0);
  // 257-258. Red-seal carving desk (West) & rolled giấy dó paper display rack (East)
  addBox(vmW2Wood, 0.95, 0.72, 0.55, -8.2, getVietnamHeritageHeight(-8.2, 68.5) + 0.36, 68.5);
  addBox(vmW2Crimson, 0.24, 0.12, 0.24, -8.2, getVietnamHeritageHeight(-8.2, 68.5) + 0.78, 68.5);
  addBox(vmW2Wood, 0.95, 0.82, 0.55, 8.2, getVietnamHeritageHeight(8.2, 68.5) + 0.41, 68.5);
  addCyl(vmW2Gold, 0.08, 0.08, 0.75, 5, 8.2, getVietnamHeritageHeight(8.2, 68.5) + 0.90, 68.5, Math.PI * 0.5);

  // 260-262. Hồ Văn commemorative stele, Văn Miếu Môn seated stone guardian lions & flanking brick wing screens
  addBox(vmW2Stone, 1.05, 0.28, 0.58, 4.5, hvY + 0.50, 77.5);
  addBox(vmW2Stone, 0.76, 1.38, 0.20, 4.5, hvY + 1.32, 77.5);
  for (const side of [-1, 1]) {
    const ly = getVietnamHeritageHeight(side * 3.2, 63.8);
    addBox(vmW2Stone, 0.62, 0.48, 0.78, side * 3.2, ly + 0.24, 63.8);
    addBox(vmW2Stone, 0.42, 0.62, 0.54, side * 3.2, ly + 0.78, 63.8);
    addBox(vmW2Brick, 2.8, 1.98, 0.36, side * 12.2, vmmY + 0.99, vmmZ);
    addBox(vmW2Roof, 3.0, 0.24, 0.58, side * 12.2, vmmY + 2.08, vmmZ);
  }

  // 263-270. Side-gate incense tables, 4 Courtyard 1 stone lanterns, Courtyard 2 exhibition boards, benches, Hòn Non Bộ basins, drainage footbridges & bonsai plinths
  for (const side of [-1, 1]) {
    addBox(vmW2Wood, 0.95, 0.76, 0.55, side * 12.5, dtmExpY + 0.38, dtmExpZ - 1.1);
    for (const lz of [49.0, 56.5]) {
      const ly = getVietnamHeritageHeight(side * 7.2, lz);
      addCyl(vmW2Stone, 0.16, 0.22, 1.25, 6, side * 7.2, ly + 0.62, lz);
      addBox(vmW2Stone, 0.44, 0.16, 0.44, side * 7.2, ly + 1.32, lz);
    }
    // 266-267. Courtyard 2 heritage exhibition boards & scholar benches
    const c2y = getVietnamHeritageHeight(side * 9.5, 31.0);
    addBox(vmW2Wood, 0.12, 1.95, 1.85, side * 9.5, c2y + 0.85, 31.0);
    addBox(vmW2Wood, 0.48, 0.44, 2.2, side * 15.8, getVietnamHeritageHeight(side * 15.8, 33.5) + 0.54, 33.5);
    // 268-270. Miniature Hòn Non Bộ basins flanking KVC, drainage footbridges & Courtyard 3 bonsai plinths
    const kvcSy = getVietnamHeritageHeight(side * 5.8, 25.5);
    addCyl(vmW2Stone, 0.68, 0.56, 0.38, 6, side * 5.8, kvcSy + 0.19, 25.5);
    vmW2Stone.push(new THREE.ConeGeometry(0.32, 0.58, 5).translate(side * 5.8, kvcSy + 0.62, 25.5));
    addBox(vmW2Stone, 1.45, 0.14, 0.85, side * 6.5, getVietnamHeritageHeight(side * 6.5, 36.5) + 0.10, 36.5);
    addBox(vmW2Stone, 1.15, 0.38, 1.15, side * 11.5, getVietnamHeritageHeight(side * 11.5, 2.5) + 0.19, 2.5);
  }

  // 271-280. Bia Tiến Sĩ dynasty bollards, ceramic incense bowls on offering tables, UNESCO archival case, Đại Thành Môn banners, Ngọc Chấn & Kim Thanh strikers (aligned to actual z = -24.0 / -37.2!)
  for (const side of [-1, 1]) {
    const nbX = side * 21.5;
    const nbY = getVietnamHeritageHeight(nbX, wellCz);
    for (const bz of [wellCz - 6.0, wellCz, wellCz + 6.0]) {
      addCyl(vmW2Stone, 0.12, 0.14, 0.68, 5, nbX - side * 4.9, nbY + 0.34, bz);
    }
    // Ceramic incense bowl seated directly on Stele House stone offering table (top at nbY + 0.72)
    addCyl(vmW2Brick, 0.24, 0.18, 0.26, 6, nbX - side * 4.2, nbY + 0.85, wellCz);
    // 277. Đại Thành Môn ceremonial banner poles flanking actual Đại Thành Môn (z = -37.2, outside pond!)
    const dtm2Y = getVietnamHeritageHeight(side * 8.2, dtmZ);
    addCyl(vmW2Crimson, 0.05, 0.06, 4.4, 5, side * 8.2, dtm2Y + 2.2, dtmZ + 1.2);
    addBox(vmW2Gold, 0.06, 1.45, 0.65, side * 8.2, dtm2Y + 3.6, dtmZ + 1.6);
  }
  // 274-276. UNESCO archival display case & Giếng Thiên Quang South offering altar (outside pond rim at z = -11.6!)
  addBox(vmW2Wood, 1.25, 1.05, 0.68, 11.6, unescoY + 0.52, 9.5);
  addBox(vmW2Stone, 1.65, 0.72, 0.85, 0, wellCenterY + 0.36, wellCz + wellHalf + 1.2);
  // 279-280. Ngọc Chấn mallet stand & Kim Thanh suspended bell-striking beam (at actual ±11.2, dtmZ!)
  const kcY = getVietnamHeritageHeight(11.2, dtmZ);
  addBox(vmW2Wood, 0.18, 0.95, 0.18, -10.3, kcY + 0.48, dtmZ);
  addCyl(vmW2Wood, 0.07, 0.07, 1.25, 5, 11.2, kcY + 2.15, dtmZ + 0.8, 0, 0, Math.PI * 0.5);

  // 281-288. Điện Đại Thành front Hương Án Tiền, 5-piece Đỉnh Ngũ Sự bronze set, gilded parasols, East Tả Vu palanquin & bookshelves, West Hữu Vu Nhã Nhạc rack, scholar desks & Chu Văn An bust
  addBox(vmW2Crimson, 3.2, 0.92, 1.05, 0, dtdFloorY + 0.46, dtdZ + 2.55);
  addBox(vmW2Gold, 3.3, 0.10, 1.14, 0, dtdFloorY + 0.96, dtdZ + 2.55);
  addCyl(vmW2Bronze, 0.18, 0.14, 0.38, 6, 0, dtdFloorY + 1.18, dtdZ + 2.55);
  for (const side of [-1, 1]) {
    addCyl(vmW2Bronze, 0.05, 0.09, 0.46, 5, side * 0.68, dtdFloorY + 1.22, dtdZ + 2.55);
    addCyl(vmW2Bronze, 0.04, 0.08, 0.54, 5, side * 1.12, dtdFloorY + 1.26, dtdZ + 2.55);
    // 283. Gilded imperial ceremonial parasols (Lọng Vàng)
    addCyl(vmW2Crimson, 0.04, 0.04, 2.65, 5, side * 3.1, dtdFloorY + 1.32, dtdZ - 0.6);
    vmW2Gold.push(new THREE.ConeGeometry(0.58, 0.42, 6).translate(side * 3.1, dtdFloorY + 2.75, dtdZ - 0.6));
    // 286. Low Confucian scholar desks inside Tả Vu / Hữu Vu (aligned to ±15.6, -42.5!)
    const tvY2 = getVietnamHeritageHeight(side * 15.6, -42.5);
    for (const dz of [-44.3, -40.7]) {
      addBox(vmW2Wood, 1.15, 0.48, 0.62, side * 15.3, tvY2 + 0.60, dz);
    }
    // 296-297. Porch chrysanthemum planters & standing crimson-gold sanctuary lamps
    addCyl(vmW2Brick, 0.28, 0.20, 0.36, 6, side * 4.8, dtdFloorY + 0.18, dtdZ + 4.4);
    addCyl(vmW2Gold, 0.24, 0.16, 0.34, 5, side * 4.8, dtdFloorY + 0.50, dtdZ + 4.4);
    addCyl(vmW2Crimson, 0.06, 0.10, 1.95, 5, side * 3.8, dtdFloorY + 0.98, dtdZ + 1.8);
    addBox(vmW2Gold, 0.26, 0.34, 0.26, side * 3.8, dtdFloorY + 2.08, dtdZ + 1.8);
  }
  // 284-285, 287. East Tả Vu Kiệu Bát Cống palanquin & Hán Nôm bookshelves; West Hữu Vu Nhã Nhạc drum/gong rack
  const tvEY = getVietnamHeritageHeight(15.6, -42.5);
  addBox(vmW2Crimson, 1.15, 1.15, 1.45, 15.6, tvEY + 1.15, -42.5);
  addBox(vmW2Gold, 1.35, 0.28, 1.65, 15.6, tvEY + 1.85, -42.5);
  addBox(vmW2Wood, 0.32, 0.08, 3.6, 14.9, tvEY + 0.85, -42.5);
  addBox(vmW2Wood, 0.32, 0.08, 3.6, 16.3, tvEY + 0.85, -42.5);
  addBox(vmW2Wood, 0.45, 1.95, 3.2, 17.0, tvEY + 1.32, -42.5);
  const tvWY = getVietnamHeritageHeight(-15.6, -42.5);
  addBox(vmW2Wood, 0.14, 1.65, 2.2, -16.8, tvWY + 1.18, -42.5);
  addCyl(vmW2Bronze, 0.32, 0.32, 0.08, 6, -16.6, tvWY + 1.42, -42.5, 0, 0, Math.PI * 0.5);
  // 288-295, 298-300. Chu Văn An bust altar (clear of Khám Thờ!), Thái Học dragon stair cheeks, Trống Sấm cradle & mallet, Bích Ung striker, Giếng Cổ canopy & windlass, rubbing table, kneeling mats, wayfinding & wood lawn fence
  const thEY = getVietnamHeritageHeight(22.5, -46.0);
  const thWY = getVietnamHeritageHeight(-22.5, -46.0);
  addBox(vmW2Crimson, 1.45, 0.92, 0.82, 3.2, dtdFloorY + 0.46, dtdZ - 3.2);
  addCyl(vmW2Bronze, 0.20, 0.26, 0.65, 6, 3.2, dtdFloorY + 1.25, dtdZ - 3.2);
  for (const side of [-1, 1]) {
    addBox(vmW2Stone, 0.36, 0.62, 1.45, side * 22.5, thEY + 0.32, -42.8);
    addBox(vmW2Wood, 0.12, 0.58, 6.2, side * 12.2, getVietnamHeritageHeight(side * 12.2, -42.0) + 0.29, -42.0);
  }
  addBox(vmW2Wood, 1.35, 1.25, 1.05, 22.5, thEY + 1.15, -46.0);
  addCyl(vmW2Crimson, 0.06, 0.05, 1.15, 5, 21.1, thEY + 1.35, -45.2, 0.35);
  addCyl(vmW2Wood, 0.08, 0.08, 1.65, 5, -22.5, thWY + 3.05, -44.8, 0, 0, Math.PI * 0.5);
  const gcThY = getVietnamHeritageHeight(-18.5, -41.0);
  for (const dx of [-1.05, 1.05]) {
    for (const dz of [-1.05, 1.05]) {
      addBox(vmW2Wood, 0.12, 2.35, 0.12, -18.5 + dx, gcThY + 1.18, -41.0 + dz);
    }
  }
  addBox(vmW2Roof, 2.75, 0.32, 2.75, -18.5, gcThY + 2.48, -41.0);
  addCyl(vmW2Wood, 0.06, 0.06, 1.95, 5, -18.5, gcThY + 1.55, -41.0, 0, 0, Math.PI * 0.5);
  addCyl(vmW2Wood, 0.16, 0.13, 0.26, 6, -18.5, gcThY + 0.92, -41.0);
  addBox(vmW2Wood, 1.65, 0.72, 0.95, -11.5, getVietnamHeritageHeight(-11.5, -35.0) + 0.36, -35.0);
  addBox(vmW2Crimson, 2.2, 0.06, 1.15, 0, dtdFloorY + 0.04, dtdZ + 3.6);
  addBox(vmW2Wood, 0.12, 1.65, 0.12, 11.2, getVietnamHeritageHeight(11.2, -39.5) + 0.82, -39.5);
  addBox(vmW2Crimson, 0.88, 0.36, 0.08, 11.2, getVietnamHeritageHeight(11.2, -39.5) + 1.55, -39.5);

  // =================================================================================================
  // SECTION 7D: VĂN MIẾU – QUỐC TỬ GIÁM WAVE 3 REAL-WORLD DETAILS (Items 501..600)
  // Low-poly batched meshes (castShadow = false, 0 new materials, columns embedded -0.15m)
  // =================================================================================================
  const vmW3Stone: THREE.BufferGeometry[] = [];
  const vmW3Crimson: THREE.BufferGeometry[] = [];
  const vmW3Wood: THREE.BufferGeometry[] = [];
  const vmW3Roof: THREE.BufferGeometry[] = [];
  const vmW3Gold: THREE.BufferGeometry[] = [];
  const vmW3Bronze: THREE.BufferGeometry[] = [];
  const vmW3Brick: THREE.BufferGeometry[] = [];

  // 501-509. Hồ Văn pavilion, altar, lanterns, benches, calligraphy drying racks, ink/fan booths, Tet planters & South Ave banners
  const hvpY = hvY + 0.36;
  for (const dx of [-1.2, 1.2]) {
    for (const dz of [-1.0, 1.0]) {
      addCyl(vmW3Crimson, 0.09, 0.11, 2.55, 6, -6.2 + dx, hvpY + 1.15, 77.5 + dz);
    }
  }
  addBox(vmW3Roof, 3.2, 0.32, 2.8, -6.2, hvpY + 2.52, 77.5);
  addBox(vmW3Roof, 1.8, 0.34, 1.5, -6.2, hvpY + 2.82, 77.5);
  addBox(vmW3Stone, 1.15, 0.72, 0.62, -6.2, hvpY + 0.36, 77.5);
  addCyl(vmW3Bronze, 0.16, 0.12, 0.30, 6, -6.2, hvpY + 0.86, 77.5);
  for (const side of [-1, 1]) {
    addBox(vmW3Stone, 0.42, 1.05, 0.42, side * 7.8, hvpY + 0.52, 78.2);
    addBox(vmW3Roof, 0.58, 0.18, 0.58, side * 7.8, hvpY + 1.14, 78.2);
    addBox(vmW3Stone, 1.65, 0.42, 0.48, side * 3.5, hvpY + 0.21, 76.8);
    // 505. Calligraphy scroll-drying racks behind Phố Ông Đồ
    for (const rz of [68.0, 73.0]) {
      const ry = getVietnamHeritageHeight(side * 12.4, rz);
      addBox(vmW3Wood, 0.08, 1.85, 0.08, side * 12.4, ry + 0.85, rz - 0.85);
      addBox(vmW3Wood, 0.08, 1.85, 0.08, side * 12.4, ry + 0.85, rz + 0.85);
      addBox(vmW3Wood, 0.08, 0.08, 1.85, side * 12.4, ry + 1.72, rz);
      addBox(vmW3Crimson, 0.04, 0.95, 1.45, side * 12.4, ry + 1.22, rz);
    }
    // 506-507. Ink-and-brush booth (West) & folk-art fan booth (East)
    const mbY = getVietnamHeritageHeight(side * 10.2, 62.8);
    for (const dx of [-1.0, 1.0]) {
      for (const dz of [-0.9, 0.9]) {
        addBox(vmW3Wood, 0.10, 2.35, 0.10, side * 10.2 + dx, mbY + 1.05, 62.8 + dz);
      }
    }
    addBox(vmW3Roof, 2.45, 0.24, 2.25, side * 10.2, mbY + 2.30, 62.8);
    addBox(vmW3Wood, 1.45, 0.68, 0.65, side * 10.2, mbY + 0.34, 62.8);
    // 508-509. Tet blossom planters & South Avenue festival banners
    addCyl(vmW3Brick, 0.32, 0.22, 0.38, 6, side * 6.4, hcY + 0.19, 74.0);
    addCyl(vmW3Gold, 0.26, 0.16, 0.62, 5, side * 6.4, hcY + 0.68, 74.0);
    for (const bz of [66.5, 72.5]) {
      const by = getVietnamHeritageHeight(side * 6.4, bz);
      addCyl(vmW3Crimson, 0.04, 0.05, 3.8, 5, side * 6.4, by + 1.82, bz);
      addBox(vmW3Gold, 0.05, 1.25, 0.55, side * 6.4, by + 3.15, bz + 0.32);
    }
  }

  // 510-525. Văn Miếu Môn brackets, open doors, pivot curbs, Tứ Trụ lanterns, ticket kiosk, turnstiles, map lectern & Courtyard 1 details
  for (const side of [-1, 1]) {
    addBox(vmW3Crimson, 0.28, 0.28, 0.52, side * 2.6, vmmY + 3.45, vmmZ + 1.45);
    addBox(vmW3Wood, 0.14, 2.65, 1.15, side * 1.45, vmmY + 1.32, vmmZ - 0.65);
    addBox(vmW3Stone, 0.34, 0.32, 0.42, side * 1.55, vmmY + 0.16, vmmZ + 0.65);
    addBox(vmW3Crimson, 0.48, 0.08, 0.08, side * 4.6, vmmY + 4.15, vmmZ + 0.45);
    addCyl(vmW3Gold, 0.16, 0.16, 0.36, 6, side * 4.6, vmmY + 3.85, vmmZ + 0.68);
    // 517, 519-522. Courtyard 1 lawn edging, Bình Phong bonsai, drainage curbs, benches & corner stone lanterns
    addBox(vmW3Brick, 0.22, 0.42, 9.2, side * 5.8, bpY + 0.21, 53.5);
    addCyl(vmW3Stone, 0.42, 0.32, 0.42, 6, side * 2.8, bpY + 0.21, 52.5);
    addBox(vmW3Stone, 0.26, 0.08, 12.5, side * 4.2, bpY + 0.04, 53.5);
    for (const cz1 of [50.0, 56.0]) {
      const c1y = getVietnamHeritageHeight(side * 12.8, cz1);
      addBox(vmW3Stone, 0.48, 0.42, 1.75, side * 12.8, c1y + 0.21, cz1);
      addBox(vmW3Stone, 0.38, 0.92, 0.38, side * 11.5, c1y + 0.46, cz1 + 1.8);
      addBox(vmW3Roof, 0.52, 0.16, 0.52, side * 11.5, c1y + 1.00, cz1 + 1.8);
    }
    // 525. Bát Tràng rainwater jars tucked at Văn Miếu Môn corners
    addCyl(vmW3Brick, 0.24, 0.28, 0.54, 6, side * 6.2, vmmY + 0.27, vmmZ - 1.6);
  }
  const tkVmY = getVietnamHeritageHeight(-16.2, 62.5);
  addBox(vmW3Brick, 3.2, 2.45, 2.6, -16.2, tkVmY + 1.22, 62.5);
  addBox(vmW3Roof, 3.8, 0.36, 3.2, -16.2, tkVmY + 2.60, 62.5);
  for (let t = 0; t < 3; t++) {
    addCyl(vmW3Bronze, 0.08, 0.10, 0.92, 5, -14.6 + t * 1.1, tkVmY + 0.46, 60.5);
  }
  addBox(vmW3Wood, 1.35, 0.95, 0.58, 6.8, getVietnamHeritageHeight(6.8, 59.5) + 0.48, 59.5);
  addBox(vmW3Stone, 3.65, 0.18, 1.12, 0, bpY + 0.36, 52.5);
  addBox(vmW3Wood, 1.45, 1.65, 0.95, 13.8, getVietnamHeritageHeight(13.8, 58.2) + 0.82, 58.2);
  addBox(vmW3Stone, 0.92, 1.45, 0.24, 9.2, getVietnamHeritageHeight(9.2, 54.5) + 0.72, 54.5);

  // 526-550. Đại Trung Môn, Khuê Văn Các (at z = 0!) & Courtyard 2 details (đấu củng, wooden shutters, ladder, poetry desk, lanterns, vitrines, chess/poetry tables)
  for (const px of [-4.6, -1.8, 1.8, 4.6]) {
    for (const pz of [-2.1, 2.1]) {
      addBox(vmW3Crimson, 0.28, 0.24, 0.48, px, dtmExpY + 3.62, dtmExpZ + pz);
      addCyl(vmW3Stone, 0.22, 0.26, 0.20, 6, px, dtmExpY + 0.44, dtmExpZ + pz);
    }
  }
  addBox(vmW3Stone, 4.2, 0.24, 1.25, 0, dtmExpY + 0.12, dtmExpZ + 3.4);
  addBox(vmW3Stone, 4.2, 0.24, 1.25, 0, dtmExpY + 0.12, dtmExpZ - 3.4);
  const kvcBaseY = courtY; // Khuê Văn Các sits at z = 0, courtY!
  for (const side of [-1, 1]) {
    addBox(vmW3Wood, 0.95, 1.45, 0.12, side * 12.5, dtmExpY + 1.45, dtmExpZ + 0.38);
    addBox(vmW3Crimson, 0.12, 0.42, 0.12, side * 3.2, dtmExpY + 3.68, dtmExpZ + 2.35);
    addCyl(vmW3Gold, 0.16, 0.16, 0.34, 6, side * 3.2, dtmExpY + 3.35, dtmExpZ + 2.35);
    addCyl(vmW3Bronze, 0.24, 0.18, 0.46, 6, side * 3.6, dtmExpY + 0.23, 40.5);
    // 532-533. Khuê Văn Các interior wooden louvered shutters tucked cleanly inside upper pavilion (z = ±1.96, zero overlap with exterior Câu Đối at ±2.195!) & corner bracket clusters
    addBox(vmW3Wood, 0.44, 1.22, 0.06, side * 1.10, upperFloorY + 1.24, 1.96);
    addBox(vmW3Wood, 0.44, 1.22, 0.06, side * 1.10, upperFloorY + 1.24, -1.96);
    addBox(vmW3Crimson, 0.34, 0.28, 0.34, side * 2.12, upperFloorY + 2.28, 2.12);
    addBox(vmW3Crimson, 0.34, 0.28, 0.34, side * 2.12, upperFloorY + 2.28, -2.12);
    // 536-546, 550. Bi Văn/Súc Văn steps, KVC lanterns, Courtyard 2 vitrines, balustrades, lantern posts, lotus bowls, poetry/chess tables, flowerbeds & bollards
    const bvStepY = getVietnamHeritageHeight(side * 10.5, 22.8);
    addBox(vmW3Stone, 2.2, 0.22, 1.15, side * 10.5, bvStepY + 0.11, 22.8);
    for (const lz2 of [28.5, 38.5]) {
      const l2y = getVietnamHeritageHeight(side * 6.8, lz2);
      addBox(vmW3Stone, 0.42, 1.18, 0.42, side * 6.8, l2y + 0.59, lz2);
      addBox(vmW3Roof, 0.56, 0.18, 0.56, side * 6.8, l2y + 1.25, lz2);
    }
    const c2pY = getVietnamHeritageHeight(side * 16.5, 33.5);
    addBox(vmW3Wood, 1.15, 0.92, 1.65, side * 16.5, c2pY + 0.78, 33.5);
    addBox(vmW3Wood, 0.12, 0.78, 6.2, side * 14.9, c2pY + 0.72, 33.5);
    for (const lpz of [27.0, 36.0]) {
      const lpy = getVietnamHeritageHeight(side * 12.2, lpz);
      addCyl(vmW3Crimson, 0.05, 0.06, 2.65, 5, side * 12.2, lpy + 1.25, lpz);
      addCyl(vmW3Gold, 0.14, 0.14, 0.32, 6, side * 12.2, lpy + 2.45, lpz);
    }
    for (const b2z of [30.0, 37.0]) {
      addCyl(vmW3Stone, 0.32, 0.24, 0.38, 6, side * 4.8, getVietnamHeritageHeight(side * 4.8, b2z) + 0.19, b2z);
    }
    const tbY = getVietnamHeritageHeight(side * 11.2, 37.5);
    addCyl(vmW3Stone, 0.55, 0.34, 0.66, 6, side * 11.2, tbY + 0.33, 37.5);
    addCyl(vmW3Stone, 0.22, 0.22, 0.38, 5, side * 11.2 - 0.95, tbY + 0.19, 37.5);
    addCyl(vmW3Stone, 0.22, 0.22, 0.38, 5, side * 11.2 + 0.95, tbY + 0.19, 37.5);
    const fbY = getVietnamHeritageHeight(side * 8.2, 23.8);
    addBox(vmW3Brick, 2.2, 0.34, 1.25, side * 8.2, fbY + 0.17, 23.8);
    addCyl(vmW3Stone, 0.14, 0.18, 0.72, 5, side * 4.6, getVietnamHeritageHeight(side * 4.6, 20.5) + 0.36, 20.5);
    addBox(vmW3Wood, 0.10, 0.42, 12.0, side * 9.8, getVietnamHeritageHeight(side * 9.8, 33.5) + 0.21, 33.5);
  }
  // 534-535, 545, 547-549. KVC wooden ladder (at z = -1.85), upper poetry desk (at upperFloorY inside KVC!), drainage curb, West cabinet, East signal bell (on grounded frame!) & KVC info plaque
  addBox(vmW3Wood, 0.52, 3.65, 0.12, -1.95, plinthTop + 1.82, -1.85, 0, -0.22);
  addBox(vmW3Wood, 1.25, 0.65, 0.68, 0, upperFloorY + 0.42, 0);
  addBox(vmW3Stone, 7.6, 0.08, 0.28, 0, kvcBaseY + 0.04, 3.85);
  addBox(vmW3Wood, 0.52, 1.85, 1.85, -17.6, getVietnamHeritageHeight(-17.6, 33.5) + 1.24, 33.5);
  const eBellY = getVietnamHeritageHeight(14.2, 33.5);
  addBox(vmW3Wood, 0.12, 1.95, 0.12, 14.2, eBellY + 0.92, 32.85);
  addBox(vmW3Wood, 0.12, 1.95, 0.12, 14.2, eBellY + 0.92, 34.15);
  addBox(vmW3Wood, 0.14, 0.14, 1.48, 14.2, eBellY + 1.86, 33.5);
  addCyl(vmW3Bronze, 0.20, 0.28, 0.52, 6, 14.2, eBellY + 1.38, 33.5);
  addBox(vmW3Stone, 1.05, 0.85, 0.48, 4.2, getVietnamHeritageHeight(4.2, 5.2) + 0.42, 5.2);

  // 551-575. Giếng Thiên Quang (strictly OUTSIDE ±11, -24 ± 11!), Bia Tiến Sĩ & Đại Thành Môn details
  for (const side of [-1, 1]) {
    const nbX = side * 21.5;
    const nbY = getVietnamHeritageHeight(nbX, wellCz);
    // 551, 553-555. Stele House eave brackets, stanchion rails, 4 uplight bollards & translation lectern
    addBox(vmW3Wood, 0.36, 0.26, 16.0, nbX - side * 2.5, nbY + 3.18, wellCz);
    addBox(vmW3Wood, 0.08, 0.68, 16.5, side * 17.5, nbY + 0.34, wellCz);
    for (const uz of [-30.0, -26.0, -22.0, -18.0]) {
      addCyl(vmW3Bronze, 0.08, 0.10, 0.42, 5, side * 18.2, nbY + 0.21, uz);
    }
    addBox(vmW3Wood, 0.55, 0.92, 1.15, side * 16.2, nbY + 0.46, wellCz);
    // 552, 556-561, 569, 573-575. Era markers, 4 Giếng Thiên Quang corner lanterns, viewing ledges, bonsai, moon-gate benches & roofs, lantern posts, drainage curbs & signposts
    for (const cz3 of [-11.5, -36.5]) {
      const c3y = getVietnamHeritageHeight(side * 12.8, cz3);
      addBox(vmW3Stone, 0.44, 1.18, 0.44, side * 12.8, c3y + 0.59, cz3);
      addBox(vmW3Roof, 0.58, 0.18, 0.58, side * 12.8, c3y + 1.26, cz3);
      addBox(vmW3Stone, 0.48, 0.92, 0.48, side * 16.8, nbY + 0.46, cz3 > -24 ? -14.5 : -33.5);
      addCyl(vmW3Stone, 0.42, 0.32, 0.42, 6, side * 13.8, c3y + 0.21, cz3 > -24 ? -13.5 : -34.5);
    }
    addBox(vmW3Stone, 0.68, 0.36, 2.4, side * 12.6, wellCenterY + 0.18, wellCz);
    addBox(vmW3Stone, 0.52, 0.42, 1.75, side * 22.8, getVietnamHeritageHeight(side * 22.8, -10.0) + 0.21, -10.0);
    addBox(vmW3Roof, 1.25, 0.34, 3.6, side * 25.2, getVietnamHeritageHeight(side * 25.2, -10.0) + 2.95, -10.0);
    for (const lz3 of [-16.0, -32.0]) {
      const l3y = getVietnamHeritageHeight(side * 14.8, lz3);
      addCyl(vmW3Wood, 0.06, 0.08, 2.65, 5, side * 14.8, l3y + 1.25, lz3);
      addCyl(vmW3Gold, 0.14, 0.14, 0.32, 6, side * 14.8, l3y + 2.55, lz3);
    }
    // 562-568, 570-572. Đại Thành Môn brackets, lanterns (with suspension rods!), bronze tripods, stone cranes, flowerbeds, flagpole sockets & exhibition boards
    addBox(vmW3Crimson, 0.32, 0.28, 0.52, side * 3.8, getVietnamHeritageHeight(0, dtmZ) + 3.45, dtmZ + 1.85);
    addBox(vmW3Crimson, 0.10, 0.68, 0.10, side * 3.2, getVietnamHeritageHeight(0, dtmZ) + 3.62, dtmZ + 1.95);
    addCyl(vmW3Gold, 0.16, 0.16, 0.34, 6, side * 3.2, getVietnamHeritageHeight(0, dtmZ) + 3.15, dtmZ + 1.95);
    addCyl(vmW3Bronze, 0.26, 0.18, 0.52, 6, side * 4.8, getVietnamHeritageHeight(side * 4.8, -35.8) + 0.26, -35.8);
    addCyl(vmW3Stone, 0.22, 0.28, 0.85, 6, side * 2.8, getVietnamHeritageHeight(side * 2.8, -35.6) + 0.42, -35.6);
    addBox(vmW3Brick, 2.2, 0.32, 1.15, side * 8.2, getVietnamHeritageHeight(side * 8.2, -10.5) + 0.16, -10.5);
    addBox(vmW3Wood, 0.12, 1.55, 1.65, side * 10.2, getVietnamHeritageHeight(side * 10.2, 6.2) + 0.78, 6.2);
    addBox(vmW3Brick, 0.28, 0.10, 18.0, side * 24.0, nbY + 0.05, wellCz);
    addBox(vmW3Wood, 0.10, 1.65, 0.10, side * 14.5, wellCenterY + 0.82, -12.0);
  }
  addBox(vmW3Stone, 4.6, 0.24, 1.35, 0, getVietnamHeritageHeight(0, dtmZ) + 0.12, dtmZ + 2.4);
  addBox(vmW3Wood, 0.72, 0.52, 0.52, 11.2, kcY + 0.68, dtmZ - 0.55);
  addCyl(vmW3Crimson, 0.36, 0.36, 0.62, 6, 11.2, kcY + 1.25, dtmZ - 0.55, 0, 0, Math.PI * 0.5);
  addBox(vmW3Wood, 1.05, 0.68, 0.55, -11.2, kcY + 0.34, dtmZ + 0.65);

  // 576-600. Điện Đại Thành, Tả Vu / Hữu Vu & Khu Thái Học details (front altar offset to x = -3.8 to keep Thần Đạo entrance clear!)
  addBox(vmW3Crimson, 0.82, 0.98, 0.52, -3.8, dtdFloorY + 0.49, dtdZ + 4.2);
  addBox(vmW3Stone, 2.2, 0.78, 0.95, 0, dtdFloorY - 0.05, dtdZ + 6.4);
  addBox(vmW3Wood, 0.55, 0.58, 0.42, 4.6, dtdFloorY + 0.29, dtdZ + 3.2);
  addBox(vmW3Crimson, 0.55, 0.48, 0.42, 4.6, dtdFloorY + 0.80, dtdZ + 3.2);
  addBox(vmW3Crimson, 1.45, 0.92, 0.82, -3.2, dtdFloorY + 0.46, dtdZ - 3.2);
  addCyl(vmW3Gold, 0.22, 0.28, 0.65, 6, -3.2, dtdFloorY + 1.24, dtdZ - 3.2);
  addCyl(vmW3Gold, 0.14, 0.11, 0.28, 6, 3.2, dtdFloorY + 1.06, dtdZ - 2.9);
  for (const side of [-1, 1]) {
    // 576-579, 581-583. Điện Đại Thành brackets, open doors, halberds, tall cranes, ritual drum/gong, bonsai & stone lanterns
    addBox(vmW3Crimson, 0.34, 0.28, 0.56, side * 4.5, dtdFloorY + 3.65, dtdZ + 3.6);
    addBox(vmW3Wood, 0.14, 2.65, 1.15, side * 2.8, dtdFloorY + 1.32, dtdZ + 3.2);
    for (const hx of [3.4, 5.0]) {
      addCyl(vmW3Bronze, 0.03, 0.04, 2.25, 5, side * hx, dtdFloorY + 1.12, dtdZ + 0.6);
    }
    addCyl(vmW3Bronze, 0.12, 0.18, 1.35, 6, side * 1.95, dtdFloorY + 0.68, dtdZ + 1.8);
    addBox(vmW3Wood, 0.95, 1.45, 0.52, side * 5.8, dtdFloorY + 0.72, dtdZ + 3.8);
    addCyl(vmW3Stone, 0.42, 0.32, 0.42, 6, side * 7.8, getVietnamHeritageHeight(side * 7.8, -39.5) + 0.21, -39.5);
    addBox(vmW3Stone, 0.48, 1.25, 0.48, side * 3.6, dtdFloorY - 0.05 + 0.62, dtdZ + 5.8);
    addBox(vmW3Roof, 0.64, 0.20, 0.64, side * 3.6, dtdFloorY - 0.05 + 1.35, dtdZ + 5.8);
    // 585-587. Tả Vu / Hữu Vu shuttered windows & museum showcases
    const tvY3 = getVietnamHeritageHeight(side * 15.6, -42.5);
    addBox(vmW3Wood, 0.12, 1.25, 2.4, side * 17.45, tvY3 + 1.85, -42.5);
    addBox(vmW3Wood, 1.15, 1.15, 0.85, side * 15.6, tvY3 + 0.92, -44.8);
    // 590-594, 597-599. Thái Học twin tower brackets, balustrades, stairs, stone lanterns, garden tables, banners, rose beds & rear bronze lamps
    const thY3 = getVietnamHeritageHeight(side * 22.5, -46.0);
    addBox(vmW3Crimson, 4.4, 0.26, 4.4, side * 22.5, thY3 + 4.62, -46.0);
    addBox(vmW3Wood, 4.1, 0.72, 0.12, side * 22.5, thY3 + 0.92, -44.0);
    addBox(vmW3Stone, 2.6, 0.32, 1.25, side * 22.5, thY3 + 0.16, -43.0);
    addBox(vmW3Stone, 0.42, 1.08, 0.42, side * 19.5, thY3 + 0.54, -43.5);
    addBox(vmW3Roof, 0.56, 0.18, 0.56, side * 19.5, thY3 + 1.18, -43.5);
    const gtY = getVietnamHeritageHeight(side * 19.0, -37.0);
    addCyl(vmW3Stone, 0.55, 0.34, 0.65, 6, side * 19.0, gtY + 0.32, -37.0);
    addCyl(vmW3Stone, 0.22, 0.22, 0.38, 5, side * 18.0, gtY + 0.19, -37.0);
    for (const fz4 of [-38.5, -46.5]) {
      const f4y = getVietnamHeritageHeight(side * 13.8, fz4);
      addCyl(vmW3Crimson, 0.04, 0.05, 3.8, 5, side * 13.8, f4y + 1.82, fz4);
      addBox(vmW3Gold, 0.05, 1.35, 0.55, side * 13.8, f4y + 3.15, fz4 + 0.32);
    }
    addBox(vmW3Brick, 3.2, 0.36, 1.45, side * 18.5, getVietnamHeritageHeight(side * 18.5, -49.5) + 0.18, -49.5);
    addCyl(vmW3Bronze, 0.06, 0.10, 2.85, 5, side * 10.5, getVietnamHeritageHeight(side * 10.5, -50.2) + 1.42, -50.2);
    addCyl(vmW3Bronze, 0.06, 0.10, 2.85, 5, side * 21.0, getVietnamHeritageHeight(side * 21.0, -50.2) + 1.42, -50.2);
  }
  // 595, 600. East Thái Học calligraphy kiosk & Rear North Exit Gate (0, -53.5)
  const thKioskY = getVietnamHeritageHeight(25.8, -40.5);
  addBox(vmW3Wood, 2.8, 2.35, 2.4, 25.8, thKioskY + 1.18, -40.5);
  addBox(vmW3Roof, 3.4, 0.36, 3.0, 25.8, thKioskY + 2.52, -40.5);
  const ngY = getVietnamHeritageHeight(0, -53.5);
  addBox(vmW3Brick, 0.72, 3.25, 0.72, -2.4, ngY + 1.48, -53.5);
  addBox(vmW3Brick, 0.72, 3.25, 0.72, 2.4, ngY + 1.48, -53.5);
  addBox(vmW3Brick, 5.8, 0.52, 0.78, 0, ngY + 3.22, -53.5);
  addBox(vmW3Roof, 6.4, 0.42, 1.55, 0, ngY + 3.66, -53.5);

  // =================================================================================================
  // SECTION 7E: VĂN MIẾU – QUỐC TỬ GIÁM WAVE 4 OUTER EXPANSIONS & DIORAMAS (Items 901..1000)
  // Low-poly batched meshes (castShadow = false, 0 new materials, columns embedded -0.15m)
  // =================================================================================================
  const vmW4Stone: THREE.BufferGeometry[] = [];
  const vmW4Crimson: THREE.BufferGeometry[] = [];
  const vmW4Wood: THREE.BufferGeometry[] = [];
  const vmW4Roof: THREE.BufferGeometry[] = [];
  const vmW4Gold: THREE.BufferGeometry[] = [];
  const vmW4Bronze: THREE.BufferGeometry[] = [];
  const vmW4Brick: THREE.BufferGeometry[] = [];

  // 901-909, 915, 918-920, 922, 929-934. Phương Đình Hồ Văn (0, 84.5), bridge, altar, cranes, lanterns, balustrade, benches, stele, chess, inkslab monument & flags
  const pdZ = 84.5;
  const pdY = getVietnamHeritageHeight(0, pdZ);
  addBox(vmW4Stone, 15.0, 0.42, 8.2, 0, pdY + 0.21, pdZ);
  addBox(vmW4Stone, 3.6, 0.34, 3.8, 0, pdY + 0.28, 80.6);
  addBox(vmW4Stone, 4.2, 0.24, 1.35, 0, pdY + 0.12, 88.6);
  for (const dx of [-1.45, 1.45]) {
    for (const dz of [-1.45, 1.45]) {
      addCyl(vmW4Crimson, 0.11, 0.13, 2.85, 6, dx, pdY + 1.72, pdZ + dz);
    }
  }
  addBox(vmW4Roof, 4.4, 0.36, 4.4, 0, pdY + 3.22, pdZ);
  addBox(vmW4Roof, 2.4, 0.42, 2.4, 0, pdY + 3.62, pdZ);
  addBox(vmW4Crimson, 1.35, 0.82, 0.68, 0, pdY + 0.82, pdZ - 0.35);
  addCyl(vmW4Bronze, 0.16, 0.12, 0.28, 6, 0, pdY + 1.36, pdZ - 0.35);
  addCyl(vmW4Bronze, 0.18, 0.14, 0.38, 6, 0, pdY + 0.62, 79.4);
  // 915. Monumental stone inkslab & calligraphy brush sculpture (0, 89.6)
  addBox(vmW4Stone, 1.85, 0.42, 1.25, 0, pdY + 0.21, 89.6);
  addCyl(vmW4Wood, 0.08, 0.10, 1.45, 6, 0, pdY + 0.62, 89.6, 0, 0, Math.PI * 0.45);
  // 908-909, 918, 922, 934. Kim Châu stele, chess table, ink-grinding table, exam lectern & Hồ Văn plaque
  addBox(vmW4Stone, 0.92, 1.45, 0.24, 5.8, pdY + 1.14, pdZ);
  addBox(vmW4Roof, 1.25, 0.22, 0.65, 5.8, pdY + 1.96, pdZ);
  addCyl(vmW4Stone, 0.55, 0.34, 0.66, 6, -5.8, pdY + 0.74, pdZ);
  addCyl(vmW4Stone, 0.22, 0.22, 0.38, 5, -6.7, pdY + 0.60, pdZ);
  addCyl(vmW4Stone, 0.22, 0.22, 0.38, 5, -4.9, pdY + 0.60, pdZ);
  addBox(vmW4Wood, 1.25, 0.72, 0.62, -5.5, getVietnamHeritageHeight(-5.5, 76.0) + 0.36, 76.0);
  addBox(vmW4Wood, 1.15, 0.88, 0.58, 5.5, getVietnamHeritageHeight(5.5, 76.0) + 0.44, 76.0);
  addBox(vmW4Stone, 0.95, 1.25, 0.20, -4.2, hvY + 0.82, 78.2);
  for (const side of [-1, 1]) {
    addCyl(vmW4Bronze, 0.04, 0.08, 0.78, 5, side * 0.85, pdY + 0.82, pdZ - 0.35);
    addBox(vmW4Stone, 0.22, 0.65, 8.0, side * 7.4, pdY + 0.72, pdZ);
    addBox(vmW4Stone, 0.22, 0.58, 3.6, side * 1.75, pdY + 0.65, 80.6);
    addBox(vmW4Wood, 0.08, 1.75, 0.95, side * 2.8, hvY + 0.88, 79.2);
    addBox(vmW4Brick, 2.0, 0.36, 1.15, side * 5.2, hvY + 0.52, 79.5);
    addCyl(vmW4Brick, 0.24, 0.28, 0.52, 6, side * 2.1, pdY + 0.62, 82.2);
    addCyl(vmW4Crimson, 0.04, 0.05, 3.8, 5, side * 7.2, pdY + 2.25, 88.0);
    addBox(vmW4Gold, 0.05, 1.25, 0.55, side * 7.2, pdY + 3.45, 88.35);
    for (const lz of [82.0, 87.0]) {
      addBox(vmW4Stone, 0.42, 1.05, 0.42, side * 4.2, pdY + 0.92, lz);
      addBox(vmW4Roof, 0.56, 0.16, 0.56, side * 4.2, pdY + 1.52, lz);
      addBox(vmW4Stone, 0.48, 0.42, 1.65, side * 6.2, pdY + 0.62, lz);
    }
    // 910-914, 916-917, 921, 923-928, 933, 935. Outer artisan booths (±14.8, 67.5/72.5), walls, side arches, lamps, bollards & benches
    for (const az of [67.5, 72.5]) {
      const ay = getVietnamHeritageHeight(side * 14.8, az);
      for (const dx of [-1.05, 1.05]) {
        for (const dz of [-1.05, 1.05]) {
          addBox(vmW4Wood, 0.10, 2.35, 0.10, side * 14.8 + dx, ay + 1.05, az + dz);
        }
      }
      addBox(vmW4Roof, 2.55, 0.24, 2.55, side * 14.8, ay + 2.30, az);
      addBox(vmW4Wood, 1.35, 0.68, 0.62, side * 14.8, ay + 0.34, az);
      addCyl(vmW4Crimson, 0.12, 0.12, 0.26, 6, side * 14.8 - side * 1.05, ay + 2.02, az);
    }
    addBox(vmW4Brick, 0.36, 1.55, 12.0, side * 17.2, getVietnamHeritageHeight(side * 17.2, 70.0) + 0.78, 70.0);
    addBox(vmW4Roof, 0.56, 0.22, 12.2, side * 17.2, getVietnamHeritageHeight(side * 17.2, 70.0) + 1.66, 70.0);
    const saY = getVietnamHeritageHeight(side * 17.2, 64.0);
    addBox(vmW4Brick, 0.48, 2.65, 0.48, side * 17.2, saY + 1.25, 63.0);
    addBox(vmW4Brick, 0.48, 2.65, 0.48, side * 17.2, saY + 1.25, 65.0);
    addBox(vmW4Roof, 0.95, 0.32, 2.8, side * 17.2, saY + 2.72, 64.0);
    addBox(vmW4Wood, 1.05, 0.62, 0.65, side * 13.2, getVietnamHeritageHeight(side * 13.2, 75.5) + 0.31, 75.5);
    addBox(vmW4Stone, 0.26, 0.08, 12.0, side * 5.8, getVietnamHeritageHeight(side * 5.8, 70.5) + 0.04, 70.5);
    addBox(vmW4Stone, 0.48, 0.42, 1.65, side * 12.8, getVietnamHeritageHeight(side * 12.8, 68.5) + 0.21, 68.5);
    for (const bz of [65.5, 70.5, 75.5]) {
      addCyl(vmW4Stone, 0.14, 0.18, 0.72, 5, side * 13.5, getVietnamHeritageHeight(side * 13.5, bz) + 0.36, bz);
    }
    for (const uz of [66.5, 74.5]) {
      const uy = getVietnamHeritageHeight(side * 9.0, uz);
      addCyl(vmW4Bronze, 0.05, 0.09, 2.95, 5, side * 9.0, uy + 1.48, uz);
      addCyl(vmW4Brick, 0.30, 0.22, 0.38, 6, side * 12.8, uy + 0.19, uz);
      addCyl(vmW4Gold, 0.24, 0.16, 0.56, 5, side * 12.8, uy + 0.62, uz);
    }
  }

  // 936-968. Courtyards 1–3 Outer Cloister Gardens (±28.5, 48.0), Six Arts plinths, literary stelae, Nhà Bia troughs & inner courtyard refinements
  for (const side of [-1, 1]) {
    const ogX = side * 28.5;
    const ogY = getVietnamHeritageHeight(ogX, 48.0);
    addBox(vmW4Stone, 4.2, 0.36, 4.2, ogX, ogY + 0.18, 48.0);
    for (const dx of [-1.6, 1.6]) {
      for (const dz of [-1.6, 1.6]) {
        addCyl(vmW4Crimson, 0.10, 0.12, 2.75, 6, ogX + dx, ogY + 1.58, 48.0 + dz);
      }
    }
    addBox(vmW4Roof, 4.9, 0.34, 4.9, ogX, ogY + 3.06, 48.0);
    addCyl(vmW4Stone, 0.55, 0.34, 0.65, 6, ogX, ogY + 0.68, 48.0);
    // 939, 952-954, 958-960. Outer poetry stelae, brick screens, stepping slabs, garden tables & lanterns
    for (const pz of [42.0, 54.0]) {
      const py = getVietnamHeritageHeight(ogX, pz);
      addBox(vmW4Stone, 0.85, 1.38, 0.22, ogX, py + 0.69, pz);
      addBox(vmW4Stone, 0.42, 0.98, 0.42, side * 27.5, py + 0.49, pz + (pz < 48 ? 2.0 : -2.0));
    }
    addBox(vmW4Brick, 2.6, 1.55, 0.32, ogX, ogY + 0.78, 52.5);
    addBox(vmW4Stone, 1.85, 0.18, 1.15, side * 25.2, ogY + 0.10, 48.0);
    addCyl(vmW4Stone, 0.52, 0.32, 0.62, 6, ogX, getVietnamHeritageHeight(ogX, 38.0) + 0.31, 38.0);
    // 940. Confucian Six Arts (Lục Nghệ) stone display plinths
    for (const sz of [48.5, 52.0, 55.5]) {
      addBox(vmW4Stone, 0.72, 0.95, 0.72, side * 18.5, getVietnamHeritageHeight(side * 18.5, sz) + 0.48, sz);
    }
    // 941-951, 955-957, 961-966. Courtyard 1–3 rainwater troughs, Nhà Bia brackets/runnels, incense tables, cranes, urns, rubbing table, benches, lanterns & rose beds
    addBox(vmW4Stone, 1.15, 0.48, 0.65, side * 6.5, getVietnamHeritageHeight(side * 6.5, 10.5) + 0.24, 10.5);
    addBox(vmW4Wood, 0.28, 0.24, 14.0, side * 18.8, getVietnamHeritageHeight(side * 21.5, wellCz) + 3.12, wellCz);
    addBox(vmW4Stone, 0.28, 0.08, 22.0, side * 24.4, getVietnamHeritageHeight(side * 24.4, wellCz) + 0.04, wellCz);
    addBox(vmW4Wood, 1.15, 0.74, 0.58, side * 5.5, dtmExpY + 0.37, 47.5);
    addCyl(vmW4Bronze, 0.08, 0.14, 1.35, 6, side * 5.2, getVietnamHeritageHeight(side * 5.2, -35.0) + 0.68, -35.0);
    addCyl(vmW4Stone, 0.32, 0.24, 0.38, 6, side * 5.2, dtmExpY + 0.19, 41.5);
    addCyl(vmW4Stone, 0.32, 0.24, 0.38, 6, side * 5.2, dtmExpY + 0.19, 47.5);
    addBox(vmW4Wood, 1.35, 0.85, 0.75, side * 16.2, getVietnamHeritageHeight(side * 16.2, -16.5) + 0.42, -16.5);
    addBox(vmW4Stone, 0.48, 0.42, 1.75, side * 18.8, getVietnamHeritageHeight(side * 18.8, 15.0) + 0.21, 15.0);
    addCyl(vmW4Crimson, 0.14, 0.14, 0.30, 6, side * 15.0, getVietnamHeritageHeight(side * 16.5, 33.5) + 2.85, 33.5);
    addCyl(vmW4Brick, 0.28, 0.22, 0.42, 6, side * 10.5, getVietnamHeritageHeight(side * 10.5, 24.2) + 0.21, 24.2);
    addCyl(vmW4Crimson, 0.04, 0.05, 3.8, 5, side * 15.5, bpY + 1.82, 52.5);
    addCyl(vmW4Bronze, 0.22, 0.16, 0.42, 6, side * 12.5, dtmExpY + 0.21, 46.8);
    addCyl(vmW4Brick, 0.24, 0.28, 0.52, 6, side * 18.5, getVietnamHeritageHeight(side * 18.5, 30.0) + 0.26, 30.0);
    addBox(vmW4Wood, 0.12, 1.55, 1.65, side * 9.5, getVietnamHeritageHeight(side * 9.5, 16.5) + 0.78, 16.5);
    addCyl(vmW4Stone, 0.14, 0.18, 0.68, 5, side * 13.5, wellCenterY + 0.34, -12.5);
    addCyl(vmW4Stone, 0.14, 0.18, 0.68, 5, side * 13.5, wellCenterY + 0.34, -35.5);
    addBox(vmW4Stone, 1.65, 0.42, 0.48, side * 6.8, getVietnamHeritageHeight(side * 6.8, -34.8) + 0.21, -34.8);
    addBox(vmW4Stone, 0.42, 1.05, 0.42, side * 23.2, getVietnamHeritageHeight(side * 23.2, -10.0) + 0.52, -10.0);
    addBox(vmW4Brick, 2.4, 0.34, 1.25, side * 14.8, bpY + 0.17, 55.5);
  }
  addCyl(vmW4Stone, 0.38, 0.30, 0.72, 6, 0, getVietnamHeritageHeight(0, -7.8) + 0.36, -7.8);
  addBox(vmW4Wood, 0.10, 1.65, 0.10, -6.2, wellCenterY + 0.82, -10.5);
  const gbY = getVietnamHeritageHeight(15.8, 57.5);
  addBox(vmW4Wood, 2.4, 2.15, 2.0, 15.8, gbY + 1.08, 57.5);
  addBox(vmW4Roof, 2.9, 0.30, 2.5, 15.8, gbY + 2.30, 57.5);

  // 969-1000. North Imperial Academy Expansion (z = -55..-65): Tiền Đường Hall, 4 Imperial Exam Tents (Lều Chõng), Proctor Tower, Chu Văn An Pavilion & North Wall
  const naY = getVietnamHeritageHeight(0, -61.5);
  addBox(vmW4Stone, 24.0, 0.32, 11.5, 0, naY + 0.16, -59.5);
  // 970-972, 987, 991, 994-995, 997-998. Nhà Tiền Đường Thái Học Mini (0, -61.5)
  addBox(vmW4Stone, 10.4, 0.42, 5.6, 0, naY + 0.36, -61.5);
  addBox(vmW4Stone, 3.8, 0.24, 1.25, 0, naY + 0.24, -58.2);
  for (const dx of [-4.2, -1.5, 1.5, 4.2]) {
    for (const dz of [-2.1, 2.1]) {
      addCyl(vmW4Crimson, 0.13, 0.15, 3.20, 6, dx, naY + 2.02, -61.5 + dz);
    }
  }
  addBox(vmW4Roof, 11.4, 0.42, 6.6, 0, naY + 3.72, -61.5);
  addBox(vmW4Roof, 7.2, 0.48, 3.6, 0, naY + 4.18, -61.5);
  addBox(vmW4Crimson, 2.6, 0.92, 0.88, 0, naY + 1.02, -62.5);
  addCyl(vmW4Bronze, 0.18, 0.14, 0.34, 6, 0, naY + 1.64, -62.5);
  addBox(vmW4Wood, 1.15, 0.78, 0.58, 3.4, naY + 0.96, -59.8);
  // 973-976. 4 Imperial Examination Tents (Lều Chõng Khoa Cử) at ±9.5 & ±13.5, z = -57.5
  for (const ex of [-13.5, -9.5, 9.5, 13.5]) {
    const ey = getVietnamHeritageHeight(ex, -57.5);
    for (const dx of [-0.95, 0.95]) {
      for (const dz of [-0.95, 0.95]) {
        addBox(vmW4Wood, 0.08, 1.95, 0.08, ex + dx, ey + 0.92, -57.5 + dz);
      }
    }
    addBox(vmW4Roof, 2.25, 0.22, 2.25, ex, ey + 1.96, -57.5);
    addBox(vmW4Wood, 1.15, 0.36, 1.45, ex, ey + 0.18, -57.5);
    addBox(vmW4Wood, 0.58, 0.48, 0.42, ex, ey + 0.54, -57.1);
    addBox(vmW4Crimson, 0.42, 0.28, 0.32, ex + 0.65, ey + 0.14, -57.8);
  }
  // 977-981. Proctor watchtower (16.8, -58.5), Chu Văn An stele pavilion (-18.5, -57.5), exam drum & Golden Roll board
  const ptY = getVietnamHeritageHeight(16.8, -58.5);
  for (const dx of [-1.05, 1.05]) {
    for (const dz of [-1.05, 1.05]) {
      addBox(vmW4Wood, 0.12, 3.85, 0.12, 16.8 + dx, ptY + 1.85, -58.5 + dz);
    }
  }
  addBox(vmW4Wood, 2.4, 0.18, 2.4, 16.8, ptY + 1.85, -58.5);
  addBox(vmW4Roof, 2.9, 0.32, 2.9, 16.8, ptY + 3.88, -58.5);
  const cvaY = getVietnamHeritageHeight(-18.5, -57.5);
  addBox(vmW4Stone, 3.6, 0.38, 3.6, -18.5, cvaY + 0.19, -57.5);
  for (const dx of [-1.35, 1.35]) {
    for (const dz of [-1.35, 1.35]) {
      addCyl(vmW4Crimson, 0.10, 0.12, 2.75, 6, -18.5 + dx, cvaY + 1.62, -57.5 + dz);
    }
  }
  addBox(vmW4Roof, 4.3, 0.34, 4.3, -18.5, cvaY + 3.10, -57.5);
  addBox(vmW4Stone, 0.92, 1.48, 0.24, -18.5, cvaY + 1.12, -57.5);
  addBox(vmW4Wood, 0.95, 0.65, 0.68, -5.2, naY + 0.64, -59.5);
  addCyl(vmW4Crimson, 0.42, 0.42, 0.72, 6, -5.2, naY + 1.28, -59.5, 0, 0, Math.PI * 0.5);
  addBox(vmW4Crimson, 1.65, 2.05, 0.16, 5.2, naY + 1.34, -59.5);
  addBox(vmW4Gold, 1.35, 1.55, 0.20, 5.2, naY + 1.34, -59.5);
  // 982-986, 988-990, 992-993, 996, 999-1000. North Academy wall, lanterns, benches, planters, banners, chess, woodblock case, Nghê, runnels & bollards
  addBox(vmW4Brick, 42.0, 2.15, 0.45, 0, naY + 1.08, -65.5);
  addBox(vmW4Roof, 42.4, 0.28, 0.72, 0, naY + 2.26, -65.5);
  addBox(vmW4Wood, 1.15, 0.88, 0.52, -6.5, naY + 0.72, -55.5);
  addCyl(vmW4Stone, 0.52, 0.32, 0.64, 6, -18.5, getVietnamHeritageHeight(-18.5, -52.5) + 0.32, -52.5);
  addBox(vmW4Wood, 1.35, 1.05, 0.78, 18.5, getVietnamHeritageHeight(18.5, -52.5) + 0.52, -52.5);
  for (const side of [-1, 1]) {
    addCyl(vmW4Bronze, 0.05, 0.09, 0.88, 5, side * 1.45, naY + 1.02, -62.5);
    addCyl(vmW4Crimson, 0.04, 0.04, 2.45, 5, side * 2.6, naY + 1.75, -62.5);
    vmW4Gold.push(new THREE.ConeGeometry(0.48, 0.36, 6).translate(side * 2.6, naY + 3.05, -62.5));
    addCyl(vmW4Bronze, 0.03, 0.04, 2.15, 5, side * 3.4, naY + 1.62, -61.5);
    addCyl(vmW4Crimson, 0.14, 0.14, 0.30, 6, side * 2.8, naY + 3.35, -59.4);
    addCyl(vmW4Brick, 0.24, 0.28, 0.54, 6, side * 5.2, naY + 0.58, -63.8);
    addBox(vmW4Brick, 2.2, 0.34, 1.15, side * 4.8, naY + 0.48, -58.5);
    addCyl(vmW4Crimson, 0.04, 0.05, 4.0, 5, side * 8.2, naY + 2.25, -62.5);
    addBox(vmW4Gold, 0.05, 1.35, 0.55, side * 8.2, naY + 3.55, -62.15);
    addBox(vmW4Stone, 0.56, 0.68, 0.65, side * 3.2, naY + 0.65, -58.8);
    addBox(vmW4Stone, 0.26, 0.08, 10.5, side * 12.0, naY + 0.36, -59.5);
    addCyl(vmW4Brick, 0.28, 0.22, 0.42, 6, side * 4.2, ngY + 0.21, -54.8);
    addBox(vmW4Stone, 0.42, 1.05, 0.42, side * 3.8, ngY + 0.52, -55.0);
    for (const lz of [-56.0, -61.0]) {
      addBox(vmW4Stone, 0.42, 1.08, 0.42, side * 7.5, naY + 0.85, lz);
      addBox(vmW4Roof, 0.56, 0.16, 0.56, side * 7.5, naY + 1.46, lz);
      addBox(vmW4Stone, 0.48, 0.42, 1.65, side * 15.5, naY + 0.52, lz);
      addCyl(vmW4Stone, 0.14, 0.18, 0.72, 5, side * 20.0, naY + 0.36, lz - 1.5);
    }
  }

  // =================================================================================================
  // SECTION 7F: VĂN MIẾU – QUỐC TỬ GIÁM WAVE 5 CEREMONIAL & GARDEN EXPANSIONS (Items 1301..1400)
  // Low-poly batched meshes (castShadow = false, 0 new materials, columns embedded -0.15m)
  // =================================================================================================
  const vmW5Stone: THREE.BufferGeometry[] = [];
  const vmW5Crimson: THREE.BufferGeometry[] = [];
  const vmW5Wood: THREE.BufferGeometry[] = [];
  const vmW5Roof: THREE.BufferGeometry[] = [];
  const vmW5Gold: THREE.BufferGeometry[] = [];
  const vmW5Bronze: THREE.BufferGeometry[] = [];
  const vmW5Brick: THREE.BufferGeometry[] = [];

  // 1301-1330. Courtyard 3 Outer Promenade & Courtyard 4 Perimeter Rituals (Wave 20 QC: strictly outside Giếng Thiên Quang pond |x|>=13.0 or z<=-39.5!)
  const c4Y = getVietnamHeritageHeight(0, -40.2);
  // Ceremonial drum & bell stands grounded cleanly on Courtyard 4 outer flank promenade (x = ±13.4, z = -40.2)
  const drY = getVietnamHeritageHeight(-13.4, -40.2);
  addBox(vmW5Wood, 0.92, 0.66, 0.66, -13.4, drY + 0.33, -40.2);
  addCyl(vmW5Crimson, 0.44, 0.44, 0.72, 6, -13.4, drY + 1.00, -40.2, 0, 0, Math.PI * 0.5);
  const blY = getVietnamHeritageHeight(13.4, -40.2);
  addBox(vmW5Wood, 0.12, 2.00, 0.12, 12.7, blY + 0.96, -40.2);
  addBox(vmW5Wood, 0.12, 2.00, 0.12, 14.1, blY + 0.96, -40.2);
  addBox(vmW5Wood, 1.60, 0.16, 0.16, 13.4, blY + 1.98, -40.2);
  addCyl(vmW5Bronze, 0.24, 0.32, 0.72, 6, 13.4, blY + 1.40, -40.2);
  // Grounded Courtyard 4 perimeter ritual accents & Courtyard 3 outer walkway furnishings (strictly outside pond!)
  for (const side of [-1, 1]) {
    const p3Y = getVietnamHeritageHeight(side * 13.5, -24.0);
    addBox(vmW5Stone, 0.26, 0.08, 12.0, side * 15.5, p3Y + 0.04, -28.5);
    addBox(vmW5Stone, 0.95, 0.24, 2.4, side * 15.0, p3Y + 0.12, -28.5);
    addBox(vmW5Stone, 0.48, 0.42, 1.65, side * 13.5, getVietnamHeritageHeight(side * 13.5, -23.5) + 0.21, -23.5);
    addBox(vmW5Wood, 0.78, 0.76, 1.45, side * 14.2, getVietnamHeritageHeight(side * 14.2, -28.0) + 0.38, -28.0);
    addBox(vmW5Wood, 0.12, 1.65, 1.85, side * 13.6, getVietnamHeritageHeight(side * 13.6, -31.5) + 0.82, -31.5);
    addCyl(vmW5Brick, 0.32, 0.24, 0.44, 6, side * 13.6, getVietnamHeritageHeight(side * 13.6, -18.5) + 0.22, -18.5);
    addCyl(vmW5Bronze, 0.28, 0.24, 0.56, 6, side * 10.6, c4Y + 0.28, -40.2);
    for (const lz of [-20.0, -34.0]) {
      const ly = getVietnamHeritageHeight(side * 13.2, lz);
      addBox(vmW5Stone, 0.42, 1.02, 0.42, side * 13.2, ly + 0.51, lz);
      addBox(vmW5Roof, 0.56, 0.16, 0.56, side * 13.2, ly + 1.10, lz);
    }
    for (const bz of [-41.8, -44.2]) {
      const by = getVietnamHeritageHeight(side * 11.4, bz);
      addCyl(vmW5Crimson, 0.04, 0.05, 3.6, 5, side * 11.4, by + 1.78, bz);
      addBox(vmW5Gold, 0.05, 1.18, 0.48, side * 11.4, by + 3.05, bz + 0.30);
    }
  }

  // 1331-1365. Courtyards 1–3 Outer Scholar Gardens (±28.5, z = -22..44), Tea Pavilions, Moon Gates, Stelae & Inner Accents
  for (const side of [-1, 1]) {
    const ox = side * 28.5;
    const tpY = getVietnamHeritageHeight(ox, 24.0);
    addBox(vmW5Stone, 4.2, 0.38, 4.2, ox, tpY + 0.19, 24.0);
    for (const dx of [-1.55, 1.55]) {
      for (const dz of [-1.55, 1.55]) {
        addCyl(vmW5Crimson, 0.10, 0.12, 2.75, 6, ox + dx, tpY + 1.58, 24.0 + dz);
      }
    }
    addBox(vmW5Roof, 4.8, 0.34, 4.8, ox, tpY + 3.04, 24.0);
    addCyl(vmW5Stone, 0.54, 0.34, 0.64, 6, ox, tpY + 0.68, 24.0);
    addCyl(vmW5Crimson, 0.14, 0.14, 0.28, 6, ox, tpY + 2.70, 24.0);
    // 1335-1338, 1341-1343, 1346-1350, 1353, 1355-1365. Moon gates, rockeries, chess, lotus basins, woodblock kiosks, screens, pergola & accents
    const mgY = getVietnamHeritageHeight(ox, 36.0);
    addBox(vmW5Brick, 0.42, 2.65, 0.48, ox - 1.25, mgY + 1.32, 36.0);
    addBox(vmW5Brick, 0.42, 2.65, 0.48, ox + 1.25, mgY + 1.32, 36.0);
    addBox(vmW5Roof, 3.4, 0.32, 0.95, ox, mgY + 2.78, 36.0);
    addBox(vmW5Stone, 2.2, 0.45, 2.2, ox, getVietnamHeritageHeight(ox, 16.0) + 0.22, 16.0);
    addBox(vmW5Stone, 0.95, 1.15, 0.85, ox, getVietnamHeritageHeight(ox, 16.0) + 0.95, 16.0);
    addCyl(vmW5Stone, 0.54, 0.34, 0.64, 6, ox, getVietnamHeritageHeight(ox, 31.5) + 0.32, 31.5);
    addCyl(vmW5Stone, 0.72, 0.58, 0.55, 6, ox, getVietnamHeritageHeight(ox, 10.0) + 0.28, 10.0);
    const wkY = getVietnamHeritageHeight(ox, -18.0);
    addBox(vmW5Wood, 1.85, 1.85, 0.95, ox, wkY + 0.92, -18.0);
    addBox(vmW5Roof, 2.35, 0.26, 1.45, ox, wkY + 1.96, -18.0);
    addBox(vmW5Brick, 2.6, 1.55, 0.32, ox, getVietnamHeritageHeight(ox, -22.5) + 0.78, -22.5);
    addBox(vmW5Stone, 0.82, 1.35, 0.24, side * 16.5, getVietnamHeritageHeight(side * 16.5, 8.5) + 0.68, 8.5);
    addBox(vmW5Wood, 1.15, 0.85, 0.58, side * 16.5, getVietnamHeritageHeight(side * 16.5, -4.0) + 0.42, -4.0);
    addBox(vmW5Stone, 1.85, 0.18, 1.15, side * 25.5, tpY + 0.10, 24.0);
    const pgY = getVietnamHeritageHeight(ox, 42.5);
    addBox(vmW5Wood, 2.4, 0.16, 3.2, ox, pgY + 2.42, 42.5);
    addBox(vmW5Wood, 0.12, 2.45, 0.12, ox - 1.0, pgY + 1.18, 41.2);
    addBox(vmW5Wood, 0.12, 2.45, 0.12, ox + 1.0, pgY + 1.18, 41.2);
    addBox(vmW5Wood, 0.12, 2.45, 0.12, ox - 1.0, pgY + 1.18, 43.8);
    addBox(vmW5Wood, 0.12, 2.45, 0.12, ox + 1.0, pgY + 1.18, 43.8);
    addCyl(vmW5Stone, 0.32, 0.26, 0.64, 6, ox, getVietnamHeritageHeight(ox, -15.0) + 0.32, -15.0);
    addBox(vmW5Wood, 0.14, 1.48, 1.65, side * 10.5, getVietnamHeritageHeight(side * 10.5, 50.0) + 0.74, 50.0);
    addBox(vmW5Wood, 0.55, 0.95, 0.95, side * 8.5, getVietnamHeritageHeight(side * 8.5, 54.5) + 0.48, 54.5);
    addBox(vmW5Stone, 0.26, 0.08, 28.0, side * 31.2, getVietnamHeritageHeight(side * 31.2, 12.0) + 0.04, 12.0);
    addBox(vmW5Wood, 0.12, 2.05, 0.12, side * 26.5, getVietnamHeritageHeight(side * 26.5, 44.5) + 1.02, 44.5);
    for (const pz of [4.0, -4.0, -12.0]) {
      addBox(vmW5Stone, 0.85, 1.38, 0.22, ox, getVietnamHeritageHeight(ox, pz) + 0.69, pz);
    }
    for (const lz of [20.0, 12.0, 0.0, -8.0]) {
      const ly = getVietnamHeritageHeight(side * 27.0, lz);
      addBox(vmW5Stone, 0.40, 0.98, 0.40, side * 27.0, ly + 0.49, lz);
      addBox(vmW5Roof, 0.54, 0.16, 0.54, side * 27.0, ly + 1.06, lz);
    }
    for (const bz of [28.0, 14.0, -2.0]) {
      addBox(vmW5Stone, 0.48, 0.42, 1.65, side * 29.8, getVietnamHeritageHeight(side * 29.8, bz) + 0.21, bz);
    }
    for (const tz of [6.5, -14.5]) {
      const ty = getVietnamHeritageHeight(side * 12.8, tz);
      addBox(vmW5Stone, 0.38, 0.92, 0.38, side * 12.8, ty + 0.46, tz);
      addBox(vmW5Roof, 0.52, 0.14, 0.52, side * 12.8, ty + 0.98, tz);
    }
    for (const kz of [6.5, 16.5]) {
      addCyl(vmW5Brick, 0.28, 0.22, 0.40, 6, side * 5.2, getVietnamHeritageHeight(side * 5.2, kz) + 0.20, kz);
    }
    for (const bz of [36.0, 24.0, 12.0, 0.0]) {
      addCyl(vmW5Stone, 0.14, 0.18, 0.68, 5, side * 31.5, getVietnamHeritageHeight(side * 31.5, bz) + 0.34, bz);
    }
    for (const jz of [34.5, 37.5]) {
      addCyl(vmW5Brick, 0.24, 0.28, 0.52, 6, side * 27.2, getVietnamHeritageHeight(side * 27.2, jz) + 0.26, jz);
    }
    for (const rz of [20.5, 27.5]) {
      addBox(vmW5Brick, 2.0, 0.34, 1.15, ox, getVietnamHeritageHeight(ox, rz) + 0.17, rz);
    }
    for (const fz of [30.0, 6.0]) {
      const fy = getVietnamHeritageHeight(side * 30.5, fz);
      addCyl(vmW5Crimson, 0.04, 0.05, 3.6, 5, side * 30.5, fy + 1.75, fz);
      addBox(vmW5Gold, 0.05, 1.15, 0.50, side * 30.5, fy + 2.95, fz + 0.30);
    }
    for (const cz2 of [20.0, 30.0]) {
      addCyl(vmW5Bronze, 0.05, 0.08, 2.65, 5, side * 4.8, getVietnamHeritageHeight(side * 4.8, cz2) + 1.32, cz2);
    }
  }

  // 1366-1385. Hồ Văn Southern Heritage Promenade & Calligraphy Square (z = 77..92.8)
  const spY = getVietnamHeritageHeight(0, 91.5);
  addBox(vmW5Stone, 28.0, 0.65, 0.26, 0, spY + 0.32, 91.5);
  addBox(vmW5Stone, 0.92, 1.45, 0.22, 9.5, getVietnamHeritageHeight(9.5, 89.5) + 0.72, 89.5);
  addBox(vmW5Wood, 1.35, 1.55, 0.62, -9.5, getVietnamHeritageHeight(-9.5, 89.5) + 0.78, 89.5);
  addBox(vmW5Wood, 0.95, 1.25, 0.42, -12.8, getVietnamHeritageHeight(-12.8, 82.5) + 0.62, 82.5);
  addBox(vmW5Wood, 0.12, 2.05, 0.12, -15.5, getVietnamHeritageHeight(-15.5, 90.5) + 1.02, 90.5);
  for (let i = 0; i < 6; i++) {
    const bx = -15.0 + i * 6.0;
    addCyl(vmW5Stone, 0.14, 0.18, 0.68, 5, bx, getVietnamHeritageHeight(bx, 92.8) + 0.34, 92.8);
  }
  for (const side of [-1, 1]) {
    const cpY = getVietnamHeritageHeight(side * 14.8, 82.5);
    for (const dx of [-1.25, 1.25]) {
      for (const dz of [-1.25, 1.25]) {
        addBox(vmW5Wood, 0.10, 2.45, 0.10, side * 14.8 + dx, cpY + 1.12, 82.5 + dz);
      }
    }
    addBox(vmW5Roof, 3.0, 0.26, 3.0, side * 14.8, cpY + 2.42, 82.5);
    addBox(vmW5Wood, 1.45, 0.72, 0.62, side * 14.8, cpY + 0.36, 82.5);
    // 1369. Spring calligraphy stall (±14.8, 77.5)
    const stY = getVietnamHeritageHeight(side * 14.8, 77.5);
    addBox(vmW5Wood, 0.10, 2.20, 0.10, side * 14.8 - 0.9, stY + 1.02, 77.5);
    addBox(vmW5Wood, 0.10, 2.20, 0.10, side * 14.8 + 0.9, stY + 1.02, 77.5);
    addBox(vmW5Roof, 2.2, 0.22, 1.8, side * 14.8, stY + 2.18, 77.5);
    // 1370, 1372-1374, 1376-1377, 1379, 1381-1382, 1384. Bridges, inkslab pedestals, lanterns, benches, planters, lamps, tea tables, flags & jars
    addBox(vmW5Stone, 1.65, 0.24, 3.2, side * 10.5, getVietnamHeritageHeight(side * 10.5, 86.5) + 0.16, 86.5);
    addBox(vmW5Stone, 0.85, 0.92, 0.65, side * 6.5, getVietnamHeritageHeight(side * 6.5, 90.2) + 0.46, 90.2);
    addCyl(vmW5Crimson, 0.05, 0.07, 2.65, 5, side * 11.5, getVietnamHeritageHeight(side * 11.5, 89.5) + 1.28, 89.5);
    addCyl(vmW5Crimson, 0.05, 0.07, 2.65, 5, side * 4.5, getVietnamHeritageHeight(side * 4.5, 90.8) + 1.28, 90.8);
    addBox(vmW5Stone, 1.65, 0.42, 0.48, side * 8.5, getVietnamHeritageHeight(side * 8.5, 90.8) + 0.21, 90.8);
    addBox(vmW5Stone, 0.48, 0.42, 1.65, side * 13.5, getVietnamHeritageHeight(side * 13.5, 88.5) + 0.21, 88.5);
    addBox(vmW5Brick, 2.0, 0.34, 1.15, side * 3.5, getVietnamHeritageHeight(side * 3.5, 89.5) + 0.17, 89.5);
    addCyl(vmW5Bronze, 0.05, 0.08, 2.85, 5, side * 12.5, getVietnamHeritageHeight(side * 12.5, 80.0) + 1.42, 80.0);
    addCyl(vmW5Bronze, 0.05, 0.08, 2.85, 5, side * 12.5, getVietnamHeritageHeight(side * 12.5, 85.0) + 1.42, 85.0);
    addCyl(vmW5Stone, 0.52, 0.32, 0.62, 6, side * 13.2, getVietnamHeritageHeight(side * 13.2, 85.5) + 0.31, 85.5);
    addCyl(vmW5Crimson, 0.04, 0.05, 3.6, 5, side * 16.5, getVietnamHeritageHeight(side * 16.5, 80.0) + 1.75, 80.0);
    addCyl(vmW5Crimson, 0.04, 0.05, 3.6, 5, side * 16.5, getVietnamHeritageHeight(side * 16.5, 86.0) + 1.75, 86.0);
    addCyl(vmW5Brick, 0.24, 0.28, 0.52, 6, side * 2.2, getVietnamHeritageHeight(side * 2.2, 89.6) + 0.26, 89.6);
    addBox(vmW5Stone, 0.42, 1.02, 0.42, side * 10.5, getVietnamHeritageHeight(side * 10.5, 89.0) + 0.51, 89.0);
  }

  // 1386-1400. North Imperial Academy Outer Scholar Cloister (±24.5, -60.0)
  for (const side of [-1, 1]) {
    const nx = side * 24.5;
    const ny = getVietnamHeritageHeight(nx, -60.0);
    addBox(vmW5Stone, 4.4, 0.42, 4.4, nx, ny + 0.21, -60.0);
    for (const dx of [-1.65, 1.65]) {
      for (const dz of [-1.65, 1.65]) {
        addCyl(vmW5Crimson, 0.10, 0.12, 2.80, 6, nx + dx, ny + 1.62, -60.0 + dz);
      }
    }
    addBox(vmW5Roof, 5.0, 0.34, 5.0, nx, ny + 3.12, -60.0);
    addCyl(vmW5Crimson, 0.14, 0.14, 0.28, 6, nx, ny + 2.75, -60.0);
    addBox(vmW5Stone, 1.15, 0.24, 2.2, side * 21.8, ny + 0.12, -60.0);
    addCyl(vmW5Crimson, 0.04, 0.05, 3.8, 5, side * 26.5, ny + 1.85, -63.5);
    addBox(vmW5Gold, 0.05, 1.20, 0.52, side * 26.5, ny + 3.10, -63.15);
    addBox(vmW5Brick, 2.2, 0.34, 1.15, nx, getVietnamHeritageHeight(nx, -54.0) + 0.17, -54.0);
    addBox(vmW5Stone, 0.48, 0.42, 1.65, side * 21.5, getVietnamHeritageHeight(side * 21.5, -55.5) + 0.21, -55.5);
    addBox(vmW5Stone, 0.36, 1.55, 2.6, side * 28.0, ny + 0.78, -60.0);
    addBox(vmW5Stone, 0.26, 0.08, 6.0, side * 27.2, ny + 0.04, -60.0);
    for (const lz of [-55.5, -64.0]) {
      const ly = getVietnamHeritageHeight(nx, lz);
      addBox(vmW5Stone, 0.42, 1.02, 0.42, nx, ly + 0.51, lz);
      addBox(vmW5Roof, 0.56, 0.16, 0.56, nx, ly + 1.10, lz);
      addCyl(vmW5Stone, 0.14, 0.18, 0.68, 5, side * 27.5, getVietnamHeritageHeight(side * 27.5, lz) + 0.34, lz);
    }
  }
  // 1388-1389, 1397-1398. Woodblock rack, stele workbench, reading table & bronze censer
  const nbY = getVietnamHeritageHeight(-24.5, -60.0);
  addBox(vmW5Wood, 0.65, 1.85, 2.4, -25.4, nbY + 1.32, -60.0);
  addBox(vmW5Stone, 1.45, 0.85, 0.95, 24.5, getVietnamHeritageHeight(24.5, -60.0) + 0.82, -60.0);
  addCyl(vmW5Stone, 0.52, 0.32, 0.62, 6, -24.5, getVietnamHeritageHeight(-24.5, -51.5) + 0.31, -51.5);
  addCyl(vmW5Bronze, 0.20, 0.15, 0.38, 6, 21.2, getVietnamHeritageHeight(21.2, -57.5) + 0.19, -57.5);

  // =================================================================================================
  // WAVE 6 REAL-PHOTO VISUAL QC UPGRADE (Items 1701..1800 — castShadow = false, 0 new materials)
  // =================================================================================================
  const vmW6Stone: THREE.BufferGeometry[] = [];
  const vmW6Crimson: THREE.BufferGeometry[] = [];
  const vmW6Wood: THREE.BufferGeometry[] = [];
  const vmW6Roof: THREE.BufferGeometry[] = [];
  const vmW6Brick: THREE.BufferGeometry[] = [];
  const vmW6Bronze: THREE.BufferGeometry[] = [];
  const vmW6Gold: THREE.BufferGeometry[] = [];

  // 1701-1730. Outer Brick Perimeter Gates (±34.5, 24.0 & -12.0) & Scholar Reading Pavilions (±35.5, 6.0)
  for (const side of [-1, 1]) {
    const gx = side * 34.5;
    const px = side * 35.5;
    const pY = getVietnamHeritageHeight(px, 6.0);
    // 1701-1706, 1717-1720. South & North Outer Brick Perimeter Gates
    for (const gz of [24.0, -12.0]) {
      const gy = getVietnamHeritageHeight(gx, gz);
      addBox(vmW6Brick, 0.58, 2.75, 0.58, gx, gy + 1.38, gz - 1.35);
      addBox(vmW6Brick, 0.58, 2.75, 0.58, gx, gy + 1.38, gz + 1.35);
      addBox(vmW6Stone, 0.90, 0.20, 3.2, gx, gy + 0.10, gz);
      addBox(vmW6Roof, 1.65, 0.30, 3.8, gx, gy + 2.86, gz);
      addBox(vmW6Gold, 0.12, 0.42, 1.45, gx - side * 0.32, gy + 2.52, gz);
      for (const lz of [gz - 2.5, gz + 2.5]) {
        const ly = getVietnamHeritageHeight(gx, lz);
        addBox(vmW6Stone, 0.38, 0.96, 0.38, gx, ly + 0.48, lz);
        addBox(vmW6Roof, 0.52, 0.16, 0.52, gx, ly + 1.04, lz);
      }
    }
    // 1707-1710, 1715-1716, 1723-1727. Scholar Reading Pavilions (±35.5, 6.0)
    addBox(vmW6Stone, 4.0, 0.36, 4.0, px, pY + 0.18, 6.0);
    for (const dx of [-1.50, 1.50]) {
      for (const dz of [-1.50, 1.50]) {
        addCyl(vmW6Crimson, 0.09, 0.11, 2.70, 4, px + dx, pY + 1.50, 6.0 + dz);
      }
    }
    addBox(vmW6Roof, 4.6, 0.30, 4.6, px, pY + 2.94, 6.0);
    addBox(vmW6Stone, 1.35, 0.66, 0.72, px, pY + 0.68, 6.0);
    addCyl(vmW6Crimson, 0.13, 0.13, 0.24, 4, px, pY + 2.66, 6.0);
    addCyl(vmW6Brick, 0.26, 0.20, 0.56, 4, side * 32.8, getVietnamHeritageHeight(side * 32.8, 6.0) + 0.28, 6.0);
    addBox(vmW6Stone, 1.05, 0.22, 1.95, side * 33.0, pY + 0.11, 6.0);
    addBox(vmW6Stone, 0.24, 0.08, 22.0, side * 33.5, pY + 0.04, 6.0);
    addBox(vmW6Brick, 1.45, 0.34, 1.10, px, getVietnamHeritageHeight(px, 2.5) + 0.17, 2.5);
    addBox(vmW6Brick, 1.45, 0.34, 1.10, px, getVietnamHeritageHeight(px, 9.5) + 0.17, 9.5);
    // 1711-1714, 1721-1722, 1728-1730. Perimeter brick walls, benches, bollards & plaques
    addBox(vmW6Brick, 0.44, 1.95, 9.2, px, getVietnamHeritageHeight(px, 15.0) + 0.98, 15.0);
    addBox(vmW6Brick, 0.44, 1.95, 9.2, px, getVietnamHeritageHeight(px, -3.0) + 0.98, -3.0);
    addBox(vmW6Stone, 0.48, 0.42, 1.55, side * 33.2, getVietnamHeritageHeight(side * 33.2, 12.0) + 0.21, 12.0);
    addBox(vmW6Stone, 0.48, 0.42, 1.55, side * 33.2, getVietnamHeritageHeight(side * 33.2, 0.0) + 0.21, 0.0);
    addBox(vmW6Stone, 0.85, 1.38, 0.22, side * 33.2, getVietnamHeritageHeight(side * 33.2, 27.5) + 0.69, 27.5);
    for (const bz of [24.0, 12.0, 0.0, -12.0]) {
      addCyl(vmW6Stone, 0.13, 0.16, 0.66, 4, side * 37.2, getVietnamHeritageHeight(side * 37.2, bz) + 0.33, bz);
    }

    // 1731-1760. Woodblock Printing & Calligraphy Artisan Court (±34.5, -20.5..-42.5)
    for (const wz of [-24.0, -28.0]) {
      const wy = getVietnamHeritageHeight(gx, wz);
      addBox(vmW6Wood, 1.55, 0.78, 0.85, gx, wy + 0.39, wz);
      addBox(vmW6Stone, 0.38, 0.12, 0.28, gx, wy + 0.84, wz);
    }
    const drY = getVietnamHeritageHeight(side * 36.5, -26.0);
    addBox(vmW6Wood, 0.12, 2.05, 0.12, side * 36.5, drY + 0.95, -24.8);
    addBox(vmW6Wood, 0.12, 2.05, 0.12, side * 36.5, drY + 0.95, -27.2);
    addBox(vmW6Gold, 0.06, 1.05, 2.15, side * 36.5, drY + 1.45, -26.0);
    addBox(vmW6Stone, 1.65, 0.62, 1.15, gx, getVietnamHeritageHeight(gx, -32.5) + 0.31, -32.5);
    const wkY = getVietnamHeritageHeight(gx, -37.5);
    addBox(vmW6Stone, 3.0, 0.28, 2.8, gx, wkY + 0.14, -37.5);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-1.05, 1.05]) {
        addCyl(vmW6Wood, 0.08, 0.09, 2.40, 4, gx + dx, wkY + 1.25, -37.5 + dz);
      }
    }
    addBox(vmW6Roof, 3.5, 0.24, 3.3, gx, wkY + 2.52, -37.5);
    addBox(vmW6Wood, 0.85, 0.78, 0.52, side * 32.5, getVietnamHeritageHeight(side * 32.5, -24.0) + 0.39, -24.0);
    addCyl(vmW6Brick, 0.22, 0.26, 0.48, 4, side * 32.5, getVietnamHeritageHeight(side * 32.5, -27.0) + 0.24, -27.0);
    addCyl(vmW6Brick, 0.22, 0.26, 0.48, 4, side * 32.5, getVietnamHeritageHeight(side * 32.5, -29.0) + 0.24, -29.0);
    addCyl(vmW6Brick, 0.26, 0.20, 0.56, 4, side * 32.5, getVietnamHeritageHeight(side * 32.5, -32.5) + 0.28, -32.5);
    addBox(vmW6Brick, 0.36, 1.60, 2.6, gx, getVietnamHeritageHeight(gx, -42.5) + 0.80, -42.5);
    addBox(vmW6Brick, 1.85, 0.34, 1.15, gx, getVietnamHeritageHeight(gx, -20.5) + 0.17, -20.5);
    addBox(vmW6Wood, 0.12, 1.25, 0.88, side * 32.5, getVietnamHeritageHeight(side * 32.5, -37.5) + 0.62, -37.5);
    for (const fz of [-22.0, -34.0]) {
      const fy = getVietnamHeritageHeight(side * 36.5, fz);
      addCyl(vmW6Crimson, 0.04, 0.05, 3.5, 4, side * 36.5, fy + 1.68, fz);
      addBox(vmW6Gold, 0.05, 1.05, 0.46, side * 36.5, fy + 2.90, fz + 0.28);
    }
    for (const lz of [-22.0, -30.0, -38.0]) {
      addCyl(vmW6Bronze, 0.05, 0.08, 2.65, 4, side * 32.2, getVietnamHeritageHeight(side * 32.2, lz) + 1.32, lz);
    }
    for (const bz of [-30.5, -40.5]) {
      addBox(vmW6Stone, 0.48, 0.42, 1.55, side * 36.2, getVietnamHeritageHeight(side * 36.2, bz) + 0.21, bz);
    }
    for (const cz2 of [-24.0, -32.0, -40.0]) {
      addCyl(vmW6Stone, 0.13, 0.16, 0.66, 4, side * 37.5, getVietnamHeritageHeight(side * 37.5, cz2) + 0.33, cz2);
    }

    // 1761-1780. Hồ Văn Outer East & West Lakeside Promenades (±20.5, 76.5..92.0)
    const hx = side * 20.5;
    const hy = getVietnamHeritageHeight(hx, 84.0);
    addBox(vmW6Stone, 3.6, 0.34, 3.6, hx, hy + 0.17, 84.0);
    for (const dx of [-1.35, 1.35]) {
      for (const dz of [-1.35, 1.35]) {
        addCyl(vmW6Crimson, 0.09, 0.11, 2.55, 4, hx + dx, hy + 1.40, 84.0 + dz);
      }
    }
    addBox(vmW6Roof, 4.2, 0.28, 4.2, hx, hy + 2.76, 84.0);
    addCyl(vmW6Crimson, 0.13, 0.13, 0.24, 4, hx, hy + 2.48, 84.0);
    addCyl(vmW6Stone, 0.48, 0.30, 0.60, 4, hx, hy + 0.64, 84.0);
    addBox(vmW6Stone, 0.26, 0.62, 6.2, side * 18.8, getVietnamHeritageHeight(side * 18.8, 78.5) + 0.31, 78.5);
    addBox(vmW6Wood, 0.12, 1.35, 0.85, side * 22.0, getVietnamHeritageHeight(side * 22.0, 76.5) + 0.68, 76.5);
    addBox(vmW6Stone, 0.86, 1.38, 0.22, side * 22.2, getVietnamHeritageHeight(side * 22.2, 91.5) + 0.69, 91.5);
    for (const bz of [77.5, 90.0]) {
      addBox(vmW6Stone, 0.48, 0.42, 1.55, hx, getVietnamHeritageHeight(hx, bz) + 0.21, bz);
    }
    for (const lz of [80.5, 87.5]) {
      const ly = getVietnamHeritageHeight(side * 22.2, lz);
      addCyl(vmW6Crimson, 0.05, 0.07, 2.75, 4, side * 22.2, ly + 1.30, lz);
      addBox(vmW6Gold, 0.22, 0.26, 0.22, side * 22.2, ly + 2.72, lz);
    }
    for (const uz of [81.0, 87.0]) {
      addCyl(vmW6Brick, 0.24, 0.28, 0.50, 4, hx, getVietnamHeritageHeight(hx, uz) + 0.25, uz);
    }
    for (const lz of [88.5, 92.0]) {
      addCyl(vmW6Bronze, 0.05, 0.08, 2.65, 4, side * 19.2, getVietnamHeritageHeight(side * 19.2, lz) + 1.32, lz);
    }
    for (const cz2 of [78.0, 84.0, 90.0]) {
      addCyl(vmW6Stone, 0.13, 0.16, 0.66, 4, side * 23.2, getVietnamHeritageHeight(side * 23.2, cz2) + 0.33, cz2);
    }

    // 1795-1798. Far-North Flank Lanterns & Benches (±31.5, -56..-64)
    for (const lz of [-56.0, -64.0]) {
      const ly = getVietnamHeritageHeight(side * 31.5, lz);
      addBox(vmW6Stone, 0.38, 0.96, 0.38, side * 31.5, ly + 0.48, lz);
      addBox(vmW6Roof, 0.52, 0.16, 0.52, side * 31.5, ly + 1.04, lz);
    }
    addBox(vmW6Stone, 0.48, 0.42, 1.55, side * 31.5, getVietnamHeritageHeight(side * 31.5, -60.0) + 0.21, -60.0);
  }

  // 1781-1794, 1799-1800. North Thái Học Outer Heritage Terrace (0, -68.5)
  const ng6Y = getVietnamHeritageHeight(0, -68.5);
  addBox(vmW6Brick, 0.68, 3.05, 0.68, -2.0, ng6Y + 1.52, -68.5);
  addBox(vmW6Brick, 0.68, 3.05, 0.68, 2.0, ng6Y + 1.52, -68.5);
  addBox(vmW6Roof, 5.4, 0.34, 1.85, 0, ng6Y + 3.16, -68.5);
  addBox(vmW6Gold, 1.85, 0.46, 0.14, 0, ng6Y + 2.75, -68.15);
  addBox(vmW6Stone, 28.0, 0.08, 0.26, 0, ng6Y + 0.04, -70.2);
  // 1789-1790. Outer North Drum & Bell Stands
  const dY = getVietnamHeritageHeight(-17.5, -67.5);
  addBox(vmW6Wood, 1.45, 0.95, 0.85, -17.5, dY + 0.48, -67.5);
  addCyl(vmW6Crimson, 0.42, 0.42, 0.78, 5, -17.5, dY + 1.25, -67.5);
  const bY = getVietnamHeritageHeight(17.5, -67.5);
  addBox(vmW6Wood, 0.14, 2.15, 0.14, 16.8, bY + 1.00, -67.5);
  addBox(vmW6Wood, 0.14, 2.15, 0.14, 18.2, bY + 1.00, -67.5);
  addBox(vmW6Wood, 1.75, 0.16, 0.16, 17.5, bY + 2.12, -67.5);
  addCyl(vmW6Bronze, 0.24, 0.34, 0.62, 5, 17.5, bY + 1.48, -67.5);
  // 1799-1800. Reading Table & 1076 Milestone
  addCyl(vmW6Stone, 0.50, 0.32, 0.62, 4, 31.5, getVietnamHeritageHeight(31.5, -52.5) + 0.31, -52.5);
  addBox(vmW6Stone, 0.95, 1.55, 0.24, -19.5, getVietnamHeritageHeight(-19.5, -66.8) + 0.78, -66.8);
  addBox(vmW6Gold, 0.65, 0.36, 0.08, -19.5, getVietnamHeritageHeight(-19.5, -66.8) + 1.15, -66.65);
  for (const side of [-1, 1]) {
    addCyl(vmW6Bronze, 0.32, 0.24, 0.68, 4, side * 3.8, getVietnamHeritageHeight(side * 3.8, -67.5) + 0.34, -67.5);
    addBox(vmW6Stone, 0.88, 1.45, 0.22, side * 8.5, getVietnamHeritageHeight(side * 8.5, -67.8) + 0.72, -67.8);
    addBox(vmW6Brick, 2.0, 0.34, 1.15, side * 14.0, getVietnamHeritageHeight(side * 14.0, -67.2) + 0.17, -67.2);
    addCyl(vmW6Brick, 0.24, 0.28, 0.50, 4, side * 2.4, getVietnamHeritageHeight(side * 2.4, -67.0) + 0.25, -67.0);
    for (const lx of [5.5, 11.5]) {
      const ly = getVietnamHeritageHeight(side * lx, -67.5);
      addBox(vmW6Stone, 0.38, 0.96, 0.38, side * lx, ly + 0.48, -67.5);
      addBox(vmW6Roof, 0.52, 0.16, 0.52, side * lx, ly + 1.04, -67.5);
    }
    for (const bx of [7.0, 14.0]) {
      addBox(vmW6Stone, 1.55, 0.42, 0.48, side * bx, getVietnamHeritageHeight(side * bx, -69.5) + 0.21, -69.5);
    }
    for (const fx of [11.5, 19.5]) {
      const fy = getVietnamHeritageHeight(side * fx, -69.5);
      addCyl(vmW6Crimson, 0.04, 0.05, 3.6, 4, side * fx, fy + 1.72, -69.5);
      addBox(vmW6Gold, 0.05, 1.05, 0.46, side * fx, fy + 2.95, -69.15);
    }
  }
  for (let i = 0; i < 6; i++) {
    const bx = -18.0 + i * 7.2;
    addCyl(vmW6Stone, 0.13, 0.16, 0.66, 4, bx, getVietnamHeritageHeight(bx, -70.8) + 0.33, -70.8);
  }

  // =================================================================================================
  // WAVE 7 REAL-PHOTO VISUAL QC UPGRADE (Items 2101..2200 — castShadow = false, 0 new materials)
  // =================================================================================================
  const vmW7Stone: THREE.BufferGeometry[] = [];
  const vmW7Crimson: THREE.BufferGeometry[] = [];
  const vmW7Wood: THREE.BufferGeometry[] = [];
  const vmW7Roof: THREE.BufferGeometry[] = [];
  const vmW7Brick: THREE.BufferGeometry[] = [];
  const vmW7Bronze: THREE.BufferGeometry[] = [];
  const vmW7Gold: THREE.BufferGeometry[] = [];

  // 2101-2130. Outer East & West Imperial Exam Galleries (±41.5, 24.0..-12.0)
  for (const side of [-1, 1]) {
    const gx7 = side * 41.5;
    const p7Y = getVietnamHeritageHeight(gx7, 6.0);
    for (const gz of [24.0, -12.0]) {
      const gy7 = getVietnamHeritageHeight(gx7, gz);
      addBox(vmW7Brick, 0.58, 2.75, 0.58, gx7, gy7 + 1.38, gz - 1.35);
      addBox(vmW7Brick, 0.58, 2.75, 0.58, gx7, gy7 + 1.38, gz + 1.35);
      addBox(vmW7Stone, 0.90, 0.20, 3.2, gx7, gy7 + 0.10, gz);
      addBox(vmW7Roof, 1.65, 0.30, 3.8, gx7, gy7 + 2.86, gz);
      addBox(vmW7Gold, 0.12, 0.42, 1.45, gx7 - side * 0.32, gy7 + 2.52, gz);
      for (const lz of [gz - 2.5, gz + 2.5]) {
        const ly7 = getVietnamHeritageHeight(gx7, lz);
        addBox(vmW7Stone, 0.38, 0.96, 0.38, gx7, ly7 + 0.48, lz);
        addBox(vmW7Roof, 0.52, 0.16, 0.52, gx7, ly7 + 1.04, lz);
      }
    }
    addBox(vmW7Stone, 4.0, 0.36, 4.0, gx7, p7Y + 0.18, 6.0);
    for (const dx of [-1.50, 1.50]) {
      for (const dz of [-1.50, 1.50]) {
        addCyl(vmW7Crimson, 0.09, 0.11, 2.70, 4, gx7 + dx, p7Y + 1.50, 6.0 + dz);
      }
    }
    addBox(vmW7Roof, 4.6, 0.30, 4.6, gx7, p7Y + 2.94, 6.0);
    addBox(vmW7Stone, 1.35, 0.66, 0.72, gx7, p7Y + 0.68, 6.0);
    addCyl(vmW7Crimson, 0.13, 0.13, 0.24, 4, gx7, p7Y + 2.66, 6.0);
    addCyl(vmW7Brick, 0.26, 0.20, 0.56, 4, side * 38.8, getVietnamHeritageHeight(side * 38.8, 6.0) + 0.28, 6.0);
    addBox(vmW7Stone, 1.05, 0.22, 1.95, side * 39.0, p7Y + 0.11, 6.0);
    addBox(vmW7Stone, 0.24, 0.08, 22.0, side * 39.5, p7Y + 0.04, 6.0);
    addBox(vmW7Brick, 1.45, 0.34, 1.10, gx7, getVietnamHeritageHeight(gx7, 2.5) + 0.17, 2.5);
    addBox(vmW7Brick, 1.45, 0.34, 1.10, gx7, getVietnamHeritageHeight(gx7, 9.5) + 0.17, 9.5);
    addBox(vmW7Brick, 0.44, 1.95, 9.2, gx7, getVietnamHeritageHeight(gx7, 15.0) + 0.98, 15.0);
    addBox(vmW7Brick, 0.44, 1.95, 9.2, gx7, getVietnamHeritageHeight(gx7, -3.0) + 0.98, -3.0);
    addBox(vmW7Stone, 0.48, 0.42, 1.55, side * 39.2, getVietnamHeritageHeight(side * 39.2, 12.0) + 0.21, 12.0);
    addBox(vmW7Stone, 0.48, 0.42, 1.55, side * 39.2, getVietnamHeritageHeight(side * 39.2, 0.0) + 0.21, 0.0);
    addBox(vmW7Stone, 0.85, 1.38, 0.22, side * 39.2, getVietnamHeritageHeight(side * 39.2, 27.5) + 0.69, 27.5);
    for (const bz of [24.0, 12.0, 0.0, -12.0]) {
      addCyl(vmW7Stone, 0.13, 0.16, 0.66, 4, side * 44.2, getVietnamHeritageHeight(side * 44.2, bz) + 0.33, bz);
    }

    // 2131-2160. Outer Calligraphy & Stele-Rubbing Gardens (±41.5, -20.5..-42.5)
    for (const wz of [-24.0, -28.0]) {
      const wy7 = getVietnamHeritageHeight(gx7, wz);
      addBox(vmW7Wood, 1.55, 0.78, 0.85, gx7, wy7 + 0.39, wz);
      addBox(vmW7Stone, 0.38, 0.12, 0.28, gx7, wy7 + 0.84, wz);
    }
    const dr7Y = getVietnamHeritageHeight(side * 43.5, -26.0);
    addBox(vmW7Wood, 0.12, 2.05, 0.12, side * 43.5, dr7Y + 0.95, -24.8);
    addBox(vmW7Wood, 0.12, 2.05, 0.12, side * 43.5, dr7Y + 0.95, -27.2);
    addBox(vmW7Gold, 0.06, 1.05, 2.15, side * 43.5, dr7Y + 1.45, -26.0);
    addBox(vmW7Stone, 1.65, 0.62, 1.15, gx7, getVietnamHeritageHeight(gx7, -32.5) + 0.31, -32.5);
    const wk7Y = getVietnamHeritageHeight(gx7, -37.5);
    addBox(vmW7Stone, 3.0, 0.28, 2.8, gx7, wk7Y + 0.14, -37.5);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-1.05, 1.05]) {
        addCyl(vmW7Wood, 0.08, 0.09, 2.40, 4, gx7 + dx, wk7Y + 1.25, -37.5 + dz);
      }
    }
    addBox(vmW7Roof, 3.5, 0.24, 3.3, gx7, wk7Y + 2.52, -37.5);
    addBox(vmW7Wood, 0.85, 0.78, 0.52, side * 38.5, getVietnamHeritageHeight(side * 38.5, -24.0) + 0.39, -24.0);
    addCyl(vmW7Brick, 0.22, 0.26, 0.48, 4, side * 38.5, getVietnamHeritageHeight(side * 38.5, -27.0) + 0.24, -27.0);
    addCyl(vmW7Brick, 0.22, 0.26, 0.48, 4, side * 38.5, getVietnamHeritageHeight(side * 38.5, -29.0) + 0.24, -29.0);
    addCyl(vmW7Brick, 0.26, 0.20, 0.56, 4, side * 38.5, getVietnamHeritageHeight(side * 38.5, -32.5) + 0.28, -32.5);
    addBox(vmW7Brick, 0.36, 1.60, 2.6, gx7, getVietnamHeritageHeight(gx7, -42.5) + 0.80, -42.5);
    addBox(vmW7Brick, 1.85, 0.34, 1.15, gx7, getVietnamHeritageHeight(gx7, -20.5) + 0.17, -20.5);
    addBox(vmW7Wood, 0.12, 1.25, 0.88, side * 38.5, getVietnamHeritageHeight(side * 38.5, -37.5) + 0.62, -37.5);
    for (const fz of [-22.0, -34.0]) {
      const fy7 = getVietnamHeritageHeight(side * 43.5, fz);
      addCyl(vmW7Crimson, 0.04, 0.05, 3.5, 4, side * 43.5, fy7 + 1.68, fz);
      addBox(vmW7Gold, 0.05, 1.05, 0.46, side * 43.5, fy7 + 2.90, fz + 0.28);
    }
    for (const lz of [-22.0, -30.0, -38.0]) {
      addCyl(vmW7Bronze, 0.05, 0.08, 2.65, 4, side * 38.2, getVietnamHeritageHeight(side * 38.2, lz) + 1.32, lz);
    }
    for (const bz of [-30.5, -40.5]) {
      addBox(vmW7Stone, 0.48, 0.42, 1.55, side * 42.2, getVietnamHeritageHeight(side * 42.2, bz) + 0.21, bz);
    }
    for (const cz2 of [-24.0, -32.0, -40.0]) {
      addCyl(vmW7Stone, 0.13, 0.16, 0.66, 4, side * 44.5, getVietnamHeritageHeight(side * 44.5, cz2) + 0.33, cz2);
    }

    // 2161-2180. Hồ Văn Outer Far-East & Far-West Heritage Cloisters (±27.5, 76.5..92.0)
    const hx7 = side * 27.5;
    const h7Y = getVietnamHeritageHeight(hx7, 84.0);
    addBox(vmW7Stone, 3.6, 0.34, 3.6, hx7, h7Y + 0.17, 84.0);
    for (const dx of [-1.35, 1.35]) {
      for (const dz of [-1.35, 1.35]) {
        addCyl(vmW7Crimson, 0.09, 0.11, 2.55, 4, hx7 + dx, h7Y + 1.40, 84.0 + dz);
      }
    }
    addBox(vmW7Roof, 4.2, 0.28, 4.2, hx7, h7Y + 2.76, 84.0);
    addCyl(vmW7Crimson, 0.13, 0.13, 0.24, 4, hx7, h7Y + 2.48, 84.0);
    addCyl(vmW7Stone, 0.48, 0.30, 0.60, 4, hx7, h7Y + 0.64, 84.0);
    addBox(vmW7Stone, 0.26, 0.62, 6.2, side * 25.8, getVietnamHeritageHeight(side * 25.8, 78.5) + 0.31, 78.5);
    addBox(vmW7Wood, 0.12, 1.35, 0.85, side * 29.0, getVietnamHeritageHeight(side * 29.0, 76.5) + 0.68, 76.5);
    addBox(vmW7Stone, 0.86, 1.38, 0.22, side * 29.2, getVietnamHeritageHeight(side * 29.2, 91.5) + 0.69, 91.5);
    for (const bz of [77.5, 90.0]) {
      addBox(vmW7Stone, 0.48, 0.42, 1.55, hx7, getVietnamHeritageHeight(hx7, bz) + 0.21, bz);
    }
    for (const lz of [80.5, 87.5]) {
      const ly7 = getVietnamHeritageHeight(side * 29.2, lz);
      addCyl(vmW7Crimson, 0.05, 0.07, 2.75, 4, side * 29.2, ly7 + 1.30, lz);
      addBox(vmW7Gold, 0.22, 0.26, 0.22, side * 29.2, ly7 + 2.72, lz);
    }
    for (const uz of [81.0, 87.0]) {
      addCyl(vmW7Brick, 0.24, 0.28, 0.50, 4, hx7, getVietnamHeritageHeight(hx7, uz) + 0.25, uz);
    }
    for (const lz of [88.5, 92.0]) {
      addCyl(vmW7Bronze, 0.05, 0.08, 2.65, 4, side * 26.2, getVietnamHeritageHeight(side * 26.2, lz) + 1.32, lz);
    }
    for (const cz2 of [78.0, 84.0, 90.0]) {
      addCyl(vmW7Stone, 0.13, 0.16, 0.66, 4, side * 30.2, getVietnamHeritageHeight(side * 30.2, cz2) + 0.33, cz2);
    }

    // 2195-2198. Far-North Outer Flank Lanterns & Benches (±38.0, -56..-64)
    for (const lz of [-56.0, -64.0]) {
      const ly7 = getVietnamHeritageHeight(side * 38.0, lz);
      addBox(vmW7Stone, 0.38, 0.96, 0.38, side * 38.0, ly7 + 0.48, lz);
      addBox(vmW7Roof, 0.52, 0.16, 0.52, side * 38.0, ly7 + 1.04, lz);
    }
    addBox(vmW7Stone, 0.48, 0.42, 1.55, side * 38.0, getVietnamHeritageHeight(side * 38.0, -60.0) + 0.21, -60.0);
  }

  // 2181-2194, 2199-2200. Far-North Quốc Tử Giám Imperial Academy Outer Court (0, -75.5)
  const ng7Y = getVietnamHeritageHeight(0, -75.5);
  addBox(vmW7Brick, 0.68, 3.05, 0.68, -2.0, ng7Y + 1.52, -75.5);
  addBox(vmW7Brick, 0.68, 3.05, 0.68, 2.0, ng7Y + 1.52, -75.5);
  addBox(vmW7Roof, 5.4, 0.34, 1.85, 0, ng7Y + 3.16, -75.5);
  addBox(vmW7Gold, 1.85, 0.46, 0.14, 0, ng7Y + 2.75, -75.15);
  addBox(vmW7Stone, 28.0, 0.08, 0.26, 0, ng7Y + 0.04, -77.2);
  const d7Y = getVietnamHeritageHeight(-17.5, -74.5);
  addBox(vmW7Wood, 1.45, 0.95, 0.85, -17.5, d7Y + 0.48, -74.5);
  addCyl(vmW7Crimson, 0.42, 0.42, 0.78, 5, -17.5, d7Y + 1.25, -74.5);
  const b7Y = getVietnamHeritageHeight(17.5, -74.5);
  addBox(vmW7Wood, 0.14, 2.15, 0.14, 16.8, b7Y + 1.00, -74.5);
  addBox(vmW7Wood, 0.14, 2.15, 0.14, 18.2, b7Y + 1.00, -74.5);
  addBox(vmW7Wood, 1.75, 0.16, 0.16, 17.5, b7Y + 2.12, -74.5);
  addCyl(vmW7Bronze, 0.24, 0.34, 0.62, 5, 17.5, b7Y + 1.48, -74.5);
  addCyl(vmW7Stone, 0.50, 0.32, 0.62, 4, 38.0, getVietnamHeritageHeight(38.0, -52.5) + 0.31, -52.5);
  addBox(vmW7Stone, 0.95, 1.55, 0.24, -19.5, getVietnamHeritageHeight(-19.5, -73.8) + 0.78, -73.8);
  addBox(vmW7Gold, 0.65, 0.36, 0.08, -19.5, getVietnamHeritageHeight(-19.5, -73.8) + 1.15, -73.65);
  for (const side of [-1, 1]) {
    addCyl(vmW7Bronze, 0.32, 0.24, 0.68, 4, side * 3.8, getVietnamHeritageHeight(side * 3.8, -74.5) + 0.34, -74.5);
    addBox(vmW7Stone, 0.88, 1.45, 0.22, side * 8.5, getVietnamHeritageHeight(side * 8.5, -74.8) + 0.72, -74.8);
    addBox(vmW7Brick, 2.0, 0.34, 1.15, side * 14.0, getVietnamHeritageHeight(side * 14.0, -74.2) + 0.17, -74.2);
    addCyl(vmW7Brick, 0.24, 0.28, 0.50, 4, side * 2.4, getVietnamHeritageHeight(side * 2.4, -74.0) + 0.25, -74.0);
    for (const lx of [5.5, 11.5]) {
      const ly7 = getVietnamHeritageHeight(side * lx, -74.5);
      addBox(vmW7Stone, 0.38, 0.96, 0.38, side * lx, ly7 + 0.48, -74.5);
      addBox(vmW7Roof, 0.52, 0.16, 0.52, side * lx, ly7 + 1.04, -74.5);
    }
    for (const bx of [7.0, 14.0]) {
      addBox(vmW7Stone, 1.55, 0.42, 0.48, side * bx, getVietnamHeritageHeight(side * bx, -76.5) + 0.21, -76.5);
    }
    for (const fx of [11.5, 19.5]) {
      const fy7 = getVietnamHeritageHeight(side * fx, -76.5);
      addCyl(vmW7Crimson, 0.04, 0.05, 3.6, 4, side * fx, fy7 + 1.72, -76.5);
      addBox(vmW7Gold, 0.05, 1.05, 0.46, side * fx, fy7 + 2.95, -76.15);
    }
  }
  for (let i = 0; i < 6; i++) {
    const bx = -18.0 + i * 7.2;
    addCyl(vmW7Stone, 0.13, 0.16, 0.66, 4, bx, getVietnamHeritageHeight(bx, -77.8) + 0.33, -77.8);
  }

  // =================================================================================================
  // WAVE 8 REAL-PHOTO VISUAL QC UPGRADE (Items 2501..2600 — castShadow = false, 0 new materials)
  // =================================================================================================
  const vmW8Stone: THREE.BufferGeometry[] = [];
  const vmW8Crimson: THREE.BufferGeometry[] = [];
  const vmW8Wood: THREE.BufferGeometry[] = [];
  const vmW8Roof: THREE.BufferGeometry[] = [];
  const vmW8Brick: THREE.BufferGeometry[] = [];
  const vmW8Bronze: THREE.BufferGeometry[] = [];
  const vmW8Gold: THREE.BufferGeometry[] = [];

  // 2501-2530. Outer East & West Imperial Scholar Garden Pavilions & Stele Courtyards (±48.5, 22.0..-12.0)
  for (const side of [-1, 1]) {
    const gx8 = side * 48.5;
    const p8Y = getVietnamHeritageHeight(gx8, 5.0);
    for (const gz of [22.0, -12.0]) {
      const gy8 = getVietnamHeritageHeight(gx8, gz);
      addBox(vmW8Brick, 0.58, 2.75, 0.58, gx8, gy8 + 1.38, gz - 1.35);
      addBox(vmW8Brick, 0.58, 2.75, 0.58, gx8, gy8 + 1.38, gz + 1.35);
      addBox(vmW8Stone, 0.90, 0.20, 3.2, gx8, gy8 + 0.10, gz);
      addBox(vmW8Roof, 1.65, 0.30, 3.8, gx8, gy8 + 2.86, gz);
      addBox(vmW8Gold, 0.12, 0.42, 1.45, gx8 - side * 0.32, gy8 + 2.52, gz);
      for (const lz of [gz - 2.5, gz + 2.5]) {
        const ly8 = getVietnamHeritageHeight(gx8, lz);
        addBox(vmW8Stone, 0.38, 0.96, 0.38, gx8, ly8 + 0.48, lz);
        addBox(vmW8Roof, 0.52, 0.16, 0.52, gx8, ly8 + 1.04, lz);
      }
    }
    addBox(vmW8Stone, 4.0, 0.36, 4.0, gx8, p8Y + 0.18, 5.0);
    for (const dx of [-1.50, 1.50]) {
      for (const dz of [-1.50, 1.50]) {
        addCyl(vmW8Crimson, 0.09, 0.11, 2.70, 4, gx8 + dx, p8Y + 1.50, 5.0 + dz);
      }
    }
    addBox(vmW8Roof, 4.6, 0.30, 4.6, gx8, p8Y + 2.94, 5.0);
    addBox(vmW8Stone, 1.35, 0.66, 0.72, gx8, p8Y + 0.68, 5.0);
    addCyl(vmW8Crimson, 0.13, 0.13, 0.24, 4, gx8, p8Y + 2.66, 5.0);
    addCyl(vmW8Bronze, 0.26, 0.20, 0.56, 4, side * 45.8, getVietnamHeritageHeight(side * 45.8, 5.0) + 0.28, 5.0);
    addBox(vmW8Stone, 1.05, 0.22, 1.95, side * 46.0, p8Y + 0.11, 5.0);
    addBox(vmW8Stone, 0.24, 0.08, 22.0, side * 46.5, p8Y + 0.04, 5.0);
    addBox(vmW8Brick, 1.45, 0.34, 1.10, gx8, getVietnamHeritageHeight(gx8, 1.5) + 0.17, 1.5);
    addBox(vmW8Brick, 1.45, 0.34, 1.10, gx8, getVietnamHeritageHeight(gx8, 8.5) + 0.17, 8.5);
    addBox(vmW8Brick, 0.44, 1.95, 8.2, gx8, getVietnamHeritageHeight(gx8, 14.0) + 0.98, 14.0);
    addBox(vmW8Brick, 0.44, 1.95, 8.2, gx8, getVietnamHeritageHeight(gx8, -3.5) + 0.98, -3.5);
    addBox(vmW8Stone, 0.48, 0.42, 1.55, side * 46.2, getVietnamHeritageHeight(side * 46.2, 11.5) + 0.21, 11.5);
    addBox(vmW8Stone, 0.48, 0.42, 1.55, side * 46.2, getVietnamHeritageHeight(side * 46.2, -1.0) + 0.21, -1.0);
    addBox(vmW8Stone, 0.85, 1.38, 0.22, side * 46.2, getVietnamHeritageHeight(side * 46.2, 25.5) + 0.69, 25.5);
    for (const bz of [22.0, 11.0, 0.0, -12.0]) {
      addCyl(vmW8Stone, 0.13, 0.16, 0.66, 4, side * 51.2, getVietnamHeritageHeight(side * 51.2, bz) + 0.33, bz);
    }

    // 2531-2560. Outer Stele-Rubbing & Imperial Library Cloisters (±48.5, -20.5..-42.5)
    for (const wz of [-24.0, -28.0]) {
      const wy8 = getVietnamHeritageHeight(gx8, wz);
      addBox(vmW8Wood, 1.55, 0.78, 0.85, gx8, wy8 + 0.39, wz);
      addBox(vmW8Stone, 0.38, 0.12, 0.28, gx8, wy8 + 0.84, wz);
    }
    const dr8Y = getVietnamHeritageHeight(side * 50.5, -26.0);
    addBox(vmW8Wood, 0.12, 2.05, 0.12, side * 50.5, dr8Y + 0.95, -24.8);
    addBox(vmW8Wood, 0.12, 2.05, 0.12, side * 50.5, dr8Y + 0.95, -27.2);
    addBox(vmW8Gold, 0.06, 1.05, 2.15, side * 50.5, dr8Y + 1.45, -26.0);
    addBox(vmW8Stone, 1.65, 0.62, 1.15, gx8, getVietnamHeritageHeight(gx8, -32.5) + 0.31, -32.5);
    const wk8Y = getVietnamHeritageHeight(gx8, -37.5);
    addBox(vmW8Stone, 3.0, 0.28, 2.8, gx8, wk8Y + 0.14, -37.5);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-1.05, 1.05]) {
        addCyl(vmW8Wood, 0.08, 0.09, 2.40, 4, gx8 + dx, wk8Y + 1.25, -37.5 + dz);
      }
    }
    addBox(vmW8Roof, 3.5, 0.24, 3.3, gx8, wk8Y + 2.52, -37.5);
    addBox(vmW8Wood, 0.85, 0.78, 0.52, side * 45.5, getVietnamHeritageHeight(side * 45.5, -24.0) + 0.39, -24.0);
    addCyl(vmW8Brick, 0.22, 0.26, 0.48, 4, side * 45.5, getVietnamHeritageHeight(side * 45.5, -27.0) + 0.24, -27.0);
    addCyl(vmW8Brick, 0.22, 0.26, 0.48, 4, side * 45.5, getVietnamHeritageHeight(side * 45.5, -29.0) + 0.24, -29.0);
    addCyl(vmW8Brick, 0.26, 0.20, 0.56, 4, side * 45.5, getVietnamHeritageHeight(side * 45.5, -32.5) + 0.28, -32.5);
    addBox(vmW8Brick, 0.36, 1.60, 2.6, gx8, getVietnamHeritageHeight(gx8, -42.5) + 0.80, -42.5);
    addBox(vmW8Brick, 1.85, 0.34, 1.15, gx8, getVietnamHeritageHeight(gx8, -20.5) + 0.17, -20.5);
    addBox(vmW8Wood, 0.12, 1.25, 0.88, side * 45.5, getVietnamHeritageHeight(side * 45.5, -37.5) + 0.62, -37.5);
    for (const fz of [-22.0, -34.0]) {
      const fy8 = getVietnamHeritageHeight(side * 50.5, fz);
      addCyl(vmW8Crimson, 0.04, 0.05, 3.5, 4, side * 50.5, fy8 + 1.68, fz);
      addBox(vmW8Gold, 0.05, 1.05, 0.46, side * 50.5, fy8 + 2.90, fz + 0.28);
    }
    for (const lz of [-22.0, -30.0, -38.0]) {
      addCyl(vmW8Bronze, 0.05, 0.08, 2.65, 4, side * 45.2, getVietnamHeritageHeight(side * 45.2, lz) + 1.32, lz);
    }
    for (const bz of [-30.5, -40.5]) {
      addBox(vmW8Stone, 0.48, 0.42, 1.55, side * 49.2, getVietnamHeritageHeight(side * 49.2, bz) + 0.21, bz);
    }
    for (const cz2 of [-24.0, -32.0, -40.0]) {
      addCyl(vmW8Stone, 0.13, 0.16, 0.66, 4, side * 51.5, getVietnamHeritageHeight(side * 51.5, cz2) + 0.33, cz2);
    }

    // 2561-2580. Hồ Văn Outer Scholar Garden Terraces (±34.5, 76.5..92.0)
    const hx8 = side * 34.5;
    const h8Y = getVietnamHeritageHeight(hx8, 84.0);
    addBox(vmW8Stone, 3.6, 0.34, 3.6, hx8, h8Y + 0.17, 84.0);
    for (const dx of [-1.35, 1.35]) {
      for (const dz of [-1.35, 1.35]) {
        addCyl(vmW8Crimson, 0.09, 0.11, 2.55, 4, hx8 + dx, h8Y + 1.40, 84.0 + dz);
      }
    }
    addBox(vmW8Roof, 4.2, 0.28, 4.2, hx8, h8Y + 2.76, 84.0);
    addCyl(vmW8Crimson, 0.13, 0.13, 0.24, 4, hx8, h8Y + 2.48, 84.0);
    addCyl(vmW8Stone, 0.48, 0.30, 0.60, 4, hx8, h8Y + 0.64, 84.0);
    addBox(vmW8Stone, 0.26, 0.62, 6.2, side * 32.8, getVietnamHeritageHeight(side * 32.8, 78.5) + 0.31, 78.5);
    addBox(vmW8Wood, 0.12, 1.35, 0.85, side * 36.0, getVietnamHeritageHeight(side * 36.0, 76.5) + 0.68, 76.5);
    addBox(vmW8Stone, 0.86, 1.38, 0.22, side * 36.2, getVietnamHeritageHeight(side * 36.2, 91.5) + 0.69, 91.5);
    for (const bz of [77.5, 90.0]) {
      addBox(vmW8Stone, 0.48, 0.42, 1.55, hx8, getVietnamHeritageHeight(hx8, bz) + 0.21, bz);
    }
    for (const lz of [80.5, 87.5]) {
      const ly8 = getVietnamHeritageHeight(side * 36.2, lz);
      addCyl(vmW8Crimson, 0.05, 0.07, 2.75, 4, side * 36.2, ly8 + 1.30, lz);
      addBox(vmW8Gold, 0.22, 0.26, 0.22, side * 36.2, ly8 + 2.72, lz);
    }
    for (const uz of [81.0, 87.0]) {
      addCyl(vmW8Brick, 0.24, 0.28, 0.50, 4, hx8, getVietnamHeritageHeight(hx8, uz) + 0.25, uz);
    }
    for (const lz of [88.5, 92.0]) {
      addCyl(vmW8Bronze, 0.05, 0.08, 2.65, 4, side * 33.2, getVietnamHeritageHeight(side * 33.2, lz) + 1.32, lz);
    }
    for (const cz2 of [78.0, 84.0, 90.0]) {
      addCyl(vmW8Stone, 0.13, 0.16, 0.66, 4, side * 37.2, getVietnamHeritageHeight(side * 37.2, cz2) + 0.33, cz2);
    }

    // 2600. Far-North Outer Flank Lanterns & Benches (±45.0, -56..-64)
    for (const lz of [-56.0, -64.0]) {
      const ly8 = getVietnamHeritageHeight(side * 45.0, lz);
      addBox(vmW8Stone, 0.38, 0.96, 0.38, side * 45.0, ly8 + 0.48, lz);
      addBox(vmW8Roof, 0.52, 0.16, 0.52, side * 45.0, ly8 + 1.04, lz);
    }
    addBox(vmW8Stone, 0.48, 0.42, 1.55, side * 45.0, getVietnamHeritageHeight(side * 45.0, -60.0) + 0.21, -60.0);
  }

  // 2581-2599. Far-North Quốc Tử Giám Imperial Academy Ceremonial Forecourt (0, -83.5)
  const ng8Y = getVietnamHeritageHeight(0, -83.5);
  addBox(vmW8Brick, 0.68, 3.05, 0.68, -2.0, ng8Y + 1.52, -83.5);
  addBox(vmW8Brick, 0.68, 3.05, 0.68, 2.0, ng8Y + 1.52, -83.5);
  addBox(vmW8Roof, 5.4, 0.34, 1.85, 0, ng8Y + 3.16, -83.5);
  addBox(vmW8Gold, 1.85, 0.46, 0.14, 0, ng8Y + 2.75, -83.15);
  addBox(vmW8Stone, 28.0, 0.08, 0.26, 0, ng8Y + 0.04, -85.2);
  const d8Y = getVietnamHeritageHeight(-17.5, -82.5);
  addBox(vmW8Wood, 1.45, 0.95, 0.85, -17.5, d8Y + 0.48, -82.5);
  addCyl(vmW8Crimson, 0.42, 0.42, 0.78, 5, -17.5, d8Y + 1.25, -82.5);
  const b8Y = getVietnamHeritageHeight(17.5, -82.5);
  addBox(vmW8Wood, 0.14, 2.15, 0.14, 16.8, b8Y + 1.00, -82.5);
  addBox(vmW8Wood, 0.14, 2.15, 0.14, 18.2, b8Y + 1.00, -82.5);
  addBox(vmW8Wood, 1.75, 0.16, 0.16, 17.5, b8Y + 2.12, -82.5);
  addCyl(vmW8Bronze, 0.24, 0.34, 0.62, 5, 17.5, b8Y + 1.48, -82.5);
  addCyl(vmW8Stone, 0.50, 0.32, 0.62, 4, 45.0, getVietnamHeritageHeight(45.0, -52.5) + 0.31, -52.5);
  addBox(vmW8Stone, 0.95, 1.55, 0.24, -19.5, getVietnamHeritageHeight(-19.5, -81.8) + 0.78, -81.8);
  addBox(vmW8Gold, 0.65, 0.36, 0.08, -19.5, getVietnamHeritageHeight(-19.5, -81.8) + 1.15, -81.65);
  for (const side of [-1, 1]) {
    addCyl(vmW8Bronze, 0.32, 0.24, 0.68, 4, side * 3.8, getVietnamHeritageHeight(side * 3.8, -82.5) + 0.34, -82.5);
    addBox(vmW8Stone, 0.88, 1.45, 0.22, side * 8.5, getVietnamHeritageHeight(side * 8.5, -82.8) + 0.72, -82.8);
    addBox(vmW8Brick, 2.0, 0.34, 1.15, side * 14.0, getVietnamHeritageHeight(side * 14.0, -82.2) + 0.17, -82.2);
    addCyl(vmW8Brick, 0.24, 0.28, 0.50, 4, side * 2.4, getVietnamHeritageHeight(side * 2.4, -82.0) + 0.25, -82.0);
    for (const lx of [5.5, 11.5]) {
      const ly8 = getVietnamHeritageHeight(side * lx, -82.5);
      addBox(vmW8Stone, 0.38, 0.96, 0.38, side * lx, ly8 + 0.48, -82.5);
      addBox(vmW8Roof, 0.52, 0.16, 0.52, side * lx, ly8 + 1.04, -82.5);
    }
    for (const bx of [7.0, 14.0]) {
      addBox(vmW8Stone, 1.55, 0.42, 0.48, side * bx, getVietnamHeritageHeight(side * bx, -84.5) + 0.21, -84.5);
    }
    for (const fx of [11.5, 19.5]) {
      const fy8 = getVietnamHeritageHeight(side * fx, -84.5);
      addCyl(vmW8Crimson, 0.04, 0.05, 3.6, 4, side * fx, fy8 + 1.72, -84.5);
      addBox(vmW8Gold, 0.05, 1.05, 0.46, side * fx, fy8 + 2.95, -84.15);
    }
  }
  for (let i = 0; i < 6; i++) {
    const bx = -18.0 + i * 7.2;
    addCyl(vmW8Stone, 0.13, 0.16, 0.66, 4, bx, getVietnamHeritageHeight(bx, -85.8) + 0.33, -85.8);
  }

  // =================================================================================================
  // WAVE 9 REAL-PHOTO VISUAL QC UPGRADE (Items 2901..3000 — castShadow = false, 0 new materials)
  // =================================================================================================
  const vmW9Stone: THREE.BufferGeometry[] = [];
  const vmW9Crimson: THREE.BufferGeometry[] = [];
  const vmW9Wood: THREE.BufferGeometry[] = [];
  const vmW9Roof: THREE.BufferGeometry[] = [];
  const vmW9Brick: THREE.BufferGeometry[] = [];
  const vmW9Bronze: THREE.BufferGeometry[] = [];
  const vmW9Gold: THREE.BufferGeometry[] = [];

  // 2901-2930. Far-Outer East & West Imperial Stele Terraces & Scholar Gardens (±56.5, 22.0..-12.0)
  for (const side of [-1, 1]) {
    const gx9 = side * 56.5;
    const p9Y = getVietnamHeritageHeight(gx9, 5.0);
    for (const gz of [22.0, -12.0]) {
      const gy9 = getVietnamHeritageHeight(gx9, gz);
      addBox(vmW9Brick, 0.58, 2.75, 0.58, gx9, gy9 + 1.38, gz - 1.35);
      addBox(vmW9Brick, 0.58, 2.75, 0.58, gx9, gy9 + 1.38, gz + 1.35);
      addBox(vmW9Stone, 0.90, 0.20, 3.2, gx9, gy9 + 0.10, gz);
      addBox(vmW9Roof, 1.65, 0.30, 3.8, gx9, gy9 + 2.86, gz);
      addBox(vmW9Gold, 0.12, 0.42, 1.45, gx9 - side * 0.32, gy9 + 2.52, gz);
      for (const lz of [gz - 2.5, gz + 2.5]) {
        const ly9 = getVietnamHeritageHeight(gx9, lz);
        addBox(vmW9Stone, 0.38, 0.96, 0.38, gx9, ly9 + 0.48, lz);
        addBox(vmW9Roof, 0.52, 0.16, 0.52, gx9, ly9 + 1.04, lz);
      }
    }
    addBox(vmW9Stone, 4.0, 0.36, 4.0, gx9, p9Y + 0.18, 5.0);
    for (const dx of [-1.50, 1.50]) {
      for (const dz of [-1.50, 1.50]) {
        addCyl(vmW9Crimson, 0.09, 0.11, 2.70, 4, gx9 + dx, p9Y + 1.48, 5.0 + dz);
      }
    }
    addBox(vmW9Roof, 4.6, 0.30, 4.6, gx9, p9Y + 2.94, 5.0);
    addBox(vmW9Stone, 1.35, 0.66, 0.72, gx9, p9Y + 0.68, 5.0);
    addCyl(vmW9Crimson, 0.13, 0.13, 0.24, 4, gx9, p9Y + 2.66, 5.0);
    addCyl(vmW9Bronze, 0.26, 0.20, 0.56, 4, side * 53.8, getVietnamHeritageHeight(side * 53.8, 5.0) + 0.28, 5.0);
    addBox(vmW9Stone, 1.05, 0.22, 1.95, side * 54.0, p9Y + 0.11, 5.0);
    addBox(vmW9Stone, 0.24, 0.08, 22.0, side * 54.5, p9Y + 0.04, 5.0);
    addBox(vmW9Brick, 1.45, 0.34, 1.10, gx9, getVietnamHeritageHeight(gx9, 1.5) + 0.17, 1.5);
    addBox(vmW9Brick, 1.45, 0.34, 1.10, gx9, getVietnamHeritageHeight(gx9, 8.5) + 0.17, 8.5);
    addBox(vmW9Brick, 0.44, 1.95, 8.2, gx9, getVietnamHeritageHeight(gx9, 14.0) + 0.98, 14.0);
    addBox(vmW9Brick, 0.44, 1.95, 8.2, gx9, getVietnamHeritageHeight(gx9, -3.5) + 0.98, -3.5);
    addBox(vmW9Stone, 0.48, 0.42, 1.55, side * 54.2, getVietnamHeritageHeight(side * 54.2, 11.5) + 0.21, 11.5);
    addBox(vmW9Stone, 0.48, 0.42, 1.55, side * 54.2, getVietnamHeritageHeight(side * 54.2, -1.0) + 0.21, -1.0);
    addBox(vmW9Stone, 0.85, 1.38, 0.22, side * 54.2, getVietnamHeritageHeight(side * 54.2, 25.5) + 0.69, 25.5);
    for (const bz of [22.0, 11.0, 0.0, -12.0]) {
      addCyl(vmW9Stone, 0.13, 0.16, 0.66, 4, side * 59.2, getVietnamHeritageHeight(side * 59.2, bz) + 0.33, bz);
    }

    // 2931-2960. Far-Outer Imperial Library Cloisters & Woodblock Scriptoria (±56.5, -20.5..-42.5)
    for (const wz of [-24.0, -28.0]) {
      const wy9 = getVietnamHeritageHeight(gx9, wz);
      addBox(vmW9Wood, 1.55, 0.78, 0.85, gx9, wy9 + 0.39, wz);
      addBox(vmW9Stone, 0.38, 0.12, 0.28, gx9, wy9 + 0.84, wz);
    }
    const dr9Y = getVietnamHeritageHeight(side * 58.5, -26.0);
    addBox(vmW9Wood, 0.12, 2.05, 0.12, side * 58.5, dr9Y + 0.90, -24.8);
    addBox(vmW9Wood, 0.12, 2.05, 0.12, side * 58.5, dr9Y + 0.90, -27.2);
    addBox(vmW9Gold, 0.06, 1.05, 2.15, side * 58.5, dr9Y + 1.45, -26.0);
    addBox(vmW9Stone, 1.65, 0.62, 1.15, gx9, getVietnamHeritageHeight(gx9, -32.5) + 0.31, -32.5);
    const wk9Y = getVietnamHeritageHeight(gx9, -37.5);
    addBox(vmW9Stone, 3.0, 0.28, 2.8, gx9, wk9Y + 0.14, -37.5);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-1.05, 1.05]) {
        addCyl(vmW9Wood, 0.08, 0.09, 2.40, 4, gx9 + dx, wk9Y + 1.22, -37.5 + dz);
      }
    }
    addBox(vmW9Roof, 3.5, 0.24, 3.3, gx9, wk9Y + 2.52, -37.5);
    addBox(vmW9Wood, 0.85, 0.78, 0.52, side * 53.5, getVietnamHeritageHeight(side * 53.5, -24.0) + 0.39, -24.0);
    addCyl(vmW9Brick, 0.22, 0.26, 0.48, 4, side * 53.5, getVietnamHeritageHeight(side * 53.5, -27.0) + 0.24, -27.0);
    addCyl(vmW9Brick, 0.22, 0.26, 0.48, 4, side * 53.5, getVietnamHeritageHeight(side * 53.5, -29.0) + 0.24, -29.0);
    addCyl(vmW9Brick, 0.26, 0.20, 0.56, 4, side * 53.5, getVietnamHeritageHeight(side * 53.5, -32.5) + 0.28, -32.5);
    addBox(vmW9Brick, 0.36, 1.60, 2.6, gx9, getVietnamHeritageHeight(gx9, -42.5) + 0.80, -42.5);
    addBox(vmW9Brick, 1.85, 0.34, 1.15, gx9, getVietnamHeritageHeight(gx9, -20.5) + 0.17, -20.5);
    addBox(vmW9Wood, 0.12, 1.25, 0.88, side * 53.5, getVietnamHeritageHeight(side * 53.5, -37.5) + 0.62, -37.5);
    for (const fz of [-22.0, -34.0]) {
      const fy9 = getVietnamHeritageHeight(side * 58.5, fz);
      addCyl(vmW9Crimson, 0.04, 0.05, 3.5, 4, side * 58.5, fy9 + 1.62, fz);
      addBox(vmW9Gold, 0.05, 1.05, 0.46, side * 58.5, fy9 + 2.90, fz + 0.28);
    }
    for (const lz of [-22.0, -30.0, -38.0]) {
      addCyl(vmW9Bronze, 0.05, 0.08, 2.65, 4, side * 53.2, getVietnamHeritageHeight(side * 53.2, lz) + 1.20, lz);
    }
    for (const bz of [-30.5, -40.5]) {
      addBox(vmW9Stone, 0.48, 0.42, 1.55, side * 57.2, getVietnamHeritageHeight(side * 57.2, bz) + 0.21, bz);
    }
    for (const cz2 of [-24.0, -32.0, -40.0]) {
      addCyl(vmW9Stone, 0.13, 0.16, 0.66, 4, side * 59.5, getVietnamHeritageHeight(side * 59.5, cz2) + 0.33, cz2);
    }

    // 2961-2980. Hồ Văn Far-Outer Literary Pavilion Terraces (±42.5, 76.5..92.0)
    const hx9 = side * 42.5;
    const h9Y = getVietnamHeritageHeight(hx9, 84.0);
    addBox(vmW9Stone, 3.6, 0.34, 3.6, hx9, h9Y + 0.17, 84.0);
    for (const dx of [-1.35, 1.35]) {
      for (const dz of [-1.35, 1.35]) {
        addCyl(vmW9Crimson, 0.09, 0.11, 2.55, 4, hx9 + dx, h9Y + 1.38, 84.0 + dz);
      }
    }
    addBox(vmW9Roof, 4.2, 0.28, 4.2, hx9, h9Y + 2.76, 84.0);
    addCyl(vmW9Crimson, 0.13, 0.13, 0.24, 4, hx9, h9Y + 2.48, 84.0);
    addCyl(vmW9Stone, 0.48, 0.30, 0.60, 4, hx9, h9Y + 0.64, 84.0);
    addBox(vmW9Stone, 0.26, 0.62, 6.2, side * 40.8, getVietnamHeritageHeight(side * 40.8, 78.5) + 0.31, 78.5);
    addBox(vmW9Wood, 0.12, 1.35, 0.85, side * 44.0, getVietnamHeritageHeight(side * 44.0, 76.5) + 0.68, 76.5);
    addBox(vmW9Stone, 0.86, 1.38, 0.22, side * 44.2, getVietnamHeritageHeight(side * 44.2, 91.5) + 0.69, 91.5);
    for (const bz of [77.5, 90.0]) {
      addBox(vmW9Stone, 0.48, 0.42, 1.55, hx9, getVietnamHeritageHeight(hx9, bz) + 0.21, bz);
    }
    for (const lz of [80.5, 87.5]) {
      const ly9 = getVietnamHeritageHeight(side * 44.2, lz);
      addCyl(vmW9Crimson, 0.05, 0.07, 2.75, 4, side * 44.2, ly9 + 1.25, lz);
      addBox(vmW9Gold, 0.22, 0.26, 0.22, side * 44.2, ly9 + 2.72, lz);
    }
    for (const uz of [81.0, 87.0]) {
      addCyl(vmW9Brick, 0.24, 0.28, 0.50, 4, hx9, getVietnamHeritageHeight(hx9, uz) + 0.25, uz);
    }
    for (const lz of [88.5, 92.0]) {
      addCyl(vmW9Bronze, 0.05, 0.08, 2.65, 4, side * 41.2, getVietnamHeritageHeight(side * 41.2, lz) + 1.20, lz);
    }
    for (const cz2 of [78.0, 84.0, 90.0]) {
      addCyl(vmW9Stone, 0.13, 0.16, 0.66, 4, side * 45.2, getVietnamHeritageHeight(side * 45.2, cz2) + 0.33, cz2);
    }

    // 3000. Far-North Outer Flank Lanterns & Benches (±53.0, -56..-64)
    for (const lz of [-56.0, -64.0]) {
      const ly9 = getVietnamHeritageHeight(side * 53.0, lz);
      addBox(vmW9Stone, 0.38, 0.96, 0.38, side * 53.0, ly9 + 0.48, lz);
      addBox(vmW9Roof, 0.52, 0.16, 0.52, side * 53.0, ly9 + 1.04, lz);
    }
    addBox(vmW9Stone, 0.48, 0.42, 1.55, side * 53.0, getVietnamHeritageHeight(side * 53.0, -60.0) + 0.21, -60.0);
  }

  // 2981-2999. Far-North Quốc Tử Giám Imperial Academy Outer Ceremonial Esplanade (0, -91.5)
  const ng9Y = getVietnamHeritageHeight(0, -91.5);
  addBox(vmW9Brick, 0.68, 3.05, 0.68, -2.0, ng9Y + 1.52, -91.5);
  addBox(vmW9Brick, 0.68, 3.05, 0.68, 2.0, ng9Y + 1.52, -91.5);
  addBox(vmW9Roof, 5.4, 0.34, 1.85, 0, ng9Y + 3.16, -91.5);
  addBox(vmW9Gold, 1.85, 0.46, 0.14, 0, ng9Y + 2.75, -91.15);
  addBox(vmW9Stone, 28.0, 0.08, 0.26, 0, ng9Y + 0.04, -93.2);
  const d9Y = getVietnamHeritageHeight(-17.5, -90.5);
  addBox(vmW9Wood, 1.45, 0.95, 0.85, -17.5, d9Y + 0.48, -90.5);
  addCyl(vmW9Crimson, 0.42, 0.42, 0.78, 5, -17.5, d9Y + 1.25, -90.5);
  const b9Y = getVietnamHeritageHeight(17.5, -90.5);
  addBox(vmW9Wood, 0.14, 2.15, 0.14, 16.8, b9Y + 0.95, -90.5);
  addBox(vmW9Wood, 0.14, 2.15, 0.14, 18.2, b9Y + 0.95, -90.5);
  addBox(vmW9Wood, 1.75, 0.16, 0.16, 17.5, b9Y + 2.08, -90.5);
  addCyl(vmW9Bronze, 0.24, 0.34, 0.62, 5, 17.5, b9Y + 1.48, -90.5);
  addCyl(vmW9Stone, 0.50, 0.32, 0.62, 4, 53.0, getVietnamHeritageHeight(53.0, -52.5) + 0.31, -52.5);
  addBox(vmW9Stone, 0.95, 1.55, 0.24, -19.5, getVietnamHeritageHeight(-19.5, -89.8) + 0.78, -89.8);
  addBox(vmW9Gold, 0.65, 0.36, 0.08, -19.5, getVietnamHeritageHeight(-19.5, -89.8) + 1.15, -89.65);
  for (const side of [-1, 1]) {
    addCyl(vmW9Bronze, 0.32, 0.24, 0.68, 4, side * 3.8, getVietnamHeritageHeight(side * 3.8, -90.5) + 0.34, -90.5);
    addBox(vmW9Stone, 0.88, 1.45, 0.22, side * 8.5, getVietnamHeritageHeight(side * 8.5, -90.8) + 0.72, -90.8);
    addBox(vmW9Brick, 2.0, 0.34, 1.15, side * 14.0, getVietnamHeritageHeight(side * 14.0, -90.2) + 0.17, -90.2);
    addCyl(vmW9Brick, 0.24, 0.28, 0.50, 4, side * 2.4, getVietnamHeritageHeight(side * 2.4, -90.0) + 0.25, -90.0);
    for (const lx of [5.5, 11.5]) {
      const ly9 = getVietnamHeritageHeight(side * lx, -90.5);
      addBox(vmW9Stone, 0.38, 0.96, 0.38, side * lx, ly9 + 0.48, -90.5);
      addBox(vmW9Roof, 0.52, 0.16, 0.52, side * lx, ly9 + 1.04, -90.5);
    }
    for (const bx of [7.0, 14.0]) {
      addBox(vmW9Stone, 1.55, 0.42, 0.48, side * bx, getVietnamHeritageHeight(side * bx, -92.5) + 0.21, -92.5);
    }
    for (const fx of [11.5, 19.5]) {
      const fy9 = getVietnamHeritageHeight(side * fx, -92.5);
      addCyl(vmW9Crimson, 0.04, 0.05, 3.6, 4, side * fx, fy9 + 1.65, -92.5);
      addBox(vmW9Gold, 0.05, 1.05, 0.46, side * fx, fy9 + 2.95, -92.15);
    }
  }
  for (let i = 0; i < 6; i++) {
    const bx = -18.0 + i * 7.2;
    addCyl(vmW9Stone, 0.13, 0.16, 0.66, 4, bx, getVietnamHeritageHeight(bx, -93.8) + 0.33, -93.8);
  }

  // =================================================================================================
  // WAVE 10 REAL-PHOTO VISUAL QC UPGRADE (Items 3301..3400 — castShadow = false, 0 new materials)
  // =================================================================================================
  const vmW10Stone: THREE.BufferGeometry[] = [];
  const vmW10Crimson: THREE.BufferGeometry[] = [];
  const vmW10Wood: THREE.BufferGeometry[] = [];
  const vmW10Roof: THREE.BufferGeometry[] = [];
  const vmW10Brick: THREE.BufferGeometry[] = [];
  const vmW10Bronze: THREE.BufferGeometry[] = [];
  const vmW10Gold: THREE.BufferGeometry[] = [];

  // 3301-3330. Outer-Rim East & West Imperial Stele Terraces & Scholar Gardens (±65.5, 22.0..-12.0)
  for (const side of [-1, 1]) {
    const gx10 = side * 65.5;
    const p10Y = getVietnamHeritageHeight(gx10, 5.0);
    for (const gz of [22.0, -12.0]) {
      const gy10 = getVietnamHeritageHeight(gx10, gz);
      addBox(vmW10Brick, 0.58, 2.75, 0.58, gx10, gy10 + 1.38, gz - 1.35);
      addBox(vmW10Brick, 0.58, 2.75, 0.58, gx10, gy10 + 1.38, gz + 1.35);
      addBox(vmW10Stone, 0.90, 0.20, 3.2, gx10, gy10 + 0.10, gz);
      addBox(vmW10Roof, 1.65, 0.30, 3.8, gx10, gy10 + 2.86, gz);
      addBox(vmW10Gold, 0.12, 0.42, 1.45, gx10 - side * 0.32, gy10 + 2.52, gz);
      for (const lz of [gz - 2.5, gz + 2.5]) {
        const ly10 = getVietnamHeritageHeight(gx10, lz);
        addBox(vmW10Stone, 0.38, 0.96, 0.38, gx10, ly10 + 0.48, lz);
        addBox(vmW10Roof, 0.52, 0.16, 0.52, gx10, ly10 + 1.04, lz);
      }
    }
    addBox(vmW10Stone, 4.0, 0.36, 4.0, gx10, p10Y + 0.18, 5.0);
    for (const dx of [-1.50, 1.50]) {
      for (const dz of [-1.50, 1.50]) {
        addCyl(vmW10Crimson, 0.09, 0.11, 2.70, 4, gx10 + dx, p10Y + 1.48, 5.0 + dz);
      }
    }
    addBox(vmW10Roof, 4.6, 0.30, 4.6, gx10, p10Y + 2.94, 5.0);
    addBox(vmW10Stone, 1.35, 0.66, 0.72, gx10, p10Y + 0.68, 5.0);
    addCyl(vmW10Crimson, 0.13, 0.13, 0.24, 4, gx10, p10Y + 2.66, 5.0);
    addCyl(vmW10Bronze, 0.26, 0.20, 0.56, 4, side * 62.8, getVietnamHeritageHeight(side * 62.8, 5.0) + 0.28, 5.0);
    addBox(vmW10Stone, 1.05, 0.22, 1.95, side * 63.0, p10Y + 0.11, 5.0);
    addBox(vmW10Stone, 0.24, 0.08, 22.0, side * 63.5, p10Y + 0.04, 5.0);
    addBox(vmW10Brick, 1.45, 0.34, 1.10, gx10, getVietnamHeritageHeight(gx10, 1.5) + 0.17, 1.5);
    addBox(vmW10Brick, 1.45, 0.34, 1.10, gx10, getVietnamHeritageHeight(gx10, 8.5) + 0.17, 8.5);
    addBox(vmW10Brick, 0.44, 1.95, 8.2, gx10, getVietnamHeritageHeight(gx10, 14.0) + 0.98, 14.0);
    addBox(vmW10Brick, 0.44, 1.95, 8.2, gx10, getVietnamHeritageHeight(gx10, -3.5) + 0.98, -3.5);
    addBox(vmW10Stone, 0.48, 0.42, 1.55, side * 63.2, getVietnamHeritageHeight(side * 63.2, 11.5) + 0.21, 11.5);
    addBox(vmW10Stone, 0.48, 0.42, 1.55, side * 63.2, getVietnamHeritageHeight(side * 63.2, -1.0) + 0.21, -1.0);
    addBox(vmW10Stone, 0.85, 1.38, 0.22, side * 63.2, getVietnamHeritageHeight(side * 63.2, 25.5) + 0.69, 25.5);
    for (const bz of [22.0, 11.0, 0.0, -12.0]) {
      addCyl(vmW10Stone, 0.13, 0.16, 0.66, 4, side * 68.2, getVietnamHeritageHeight(side * 68.2, bz) + 0.33, bz);
    }

    // 3331-3360. Outer-Rim Imperial Woodblock Scriptoria & Sutra Cloisters (±65.5, -20.5..-42.5)
    for (const wz of [-24.0, -28.0]) {
      const wy10 = getVietnamHeritageHeight(gx10, wz);
      addBox(vmW10Wood, 1.55, 0.78, 0.85, gx10, wy10 + 0.39, wz);
      addBox(vmW10Stone, 0.38, 0.12, 0.28, gx10, wy10 + 0.84, wz);
    }
    const dr10Y = getVietnamHeritageHeight(side * 67.5, -26.0);
    addBox(vmW10Wood, 0.12, 2.05, 0.12, side * 67.5, dr10Y + 0.90, -24.8);
    addBox(vmW10Wood, 0.12, 2.05, 0.12, side * 67.5, dr10Y + 0.90, -27.2);
    addBox(vmW10Gold, 0.06, 1.05, 2.15, side * 67.5, dr10Y + 1.45, -26.0);
    addBox(vmW10Stone, 1.65, 0.62, 1.15, gx10, getVietnamHeritageHeight(gx10, -32.5) + 0.31, -32.5);
    const wk10Y = getVietnamHeritageHeight(gx10, -37.5);
    addBox(vmW10Stone, 3.0, 0.28, 2.8, gx10, wk10Y + 0.14, -37.5);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-1.05, 1.05]) {
        addCyl(vmW10Wood, 0.08, 0.09, 2.40, 4, gx10 + dx, wk10Y + 1.22, -37.5 + dz);
      }
    }
    addBox(vmW10Roof, 3.5, 0.24, 3.3, gx10, wk10Y + 2.52, -37.5);
    addBox(vmW10Wood, 0.85, 0.78, 0.52, side * 62.5, getVietnamHeritageHeight(side * 62.5, -24.0) + 0.39, -24.0);
    addCyl(vmW10Brick, 0.22, 0.26, 0.48, 4, side * 62.5, getVietnamHeritageHeight(side * 62.5, -27.0) + 0.24, -27.0);
    addCyl(vmW10Brick, 0.22, 0.26, 0.48, 4, side * 62.5, getVietnamHeritageHeight(side * 62.5, -29.0) + 0.24, -29.0);
    addCyl(vmW10Brick, 0.26, 0.20, 0.56, 4, side * 62.5, getVietnamHeritageHeight(side * 62.5, -32.5) + 0.28, -32.5);
    addBox(vmW10Brick, 0.36, 1.60, 2.6, gx10, getVietnamHeritageHeight(gx10, -42.5) + 0.80, -42.5);
    addBox(vmW10Brick, 1.85, 0.34, 1.15, gx10, getVietnamHeritageHeight(gx10, -20.5) + 0.17, -20.5);
    addBox(vmW10Wood, 0.12, 1.25, 0.88, side * 62.5, getVietnamHeritageHeight(side * 62.5, -37.5) + 0.62, -37.5);
    for (const fz of [-22.0, -34.0]) {
      const fy10 = getVietnamHeritageHeight(side * 67.5, fz);
      addCyl(vmW10Crimson, 0.04, 0.05, 3.5, 4, side * 67.5, fy10 + 1.62, fz);
      addBox(vmW10Gold, 0.05, 1.05, 0.46, side * 67.5, fy10 + 2.90, fz + 0.28);
    }
    for (const lz of [-22.0, -30.0, -38.0]) {
      addCyl(vmW10Bronze, 0.05, 0.08, 2.65, 4, side * 62.2, getVietnamHeritageHeight(side * 62.2, lz) + 1.20, lz);
    }
    for (const bz of [-30.5, -40.5]) {
      addBox(vmW10Stone, 0.48, 0.42, 1.55, side * 66.2, getVietnamHeritageHeight(side * 66.2, bz) + 0.21, bz);
    }
    for (const cz2 of [-24.0, -32.0, -40.0]) {
      addCyl(vmW10Stone, 0.13, 0.16, 0.66, 4, side * 68.5, getVietnamHeritageHeight(side * 68.5, cz2) + 0.33, cz2);
    }

    // 3361-3380. Hồ Văn Outer-Rim Literary Pavilion Terraces (±51.5, 76.5..92.0)
    const hx10 = side * 51.5;
    const h10Y = getVietnamHeritageHeight(hx10, 84.0);
    addBox(vmW10Stone, 3.6, 0.34, 3.6, hx10, h10Y + 0.17, 84.0);
    for (const dx of [-1.35, 1.35]) {
      for (const dz of [-1.35, 1.35]) {
        addCyl(vmW10Crimson, 0.09, 0.11, 2.55, 4, hx10 + dx, h10Y + 1.38, 84.0 + dz);
      }
    }
    addBox(vmW10Roof, 4.2, 0.28, 4.2, hx10, h10Y + 2.76, 84.0);
    addCyl(vmW10Crimson, 0.13, 0.13, 0.24, 4, hx10, h10Y + 2.48, 84.0);
    addCyl(vmW10Stone, 0.48, 0.30, 0.60, 4, hx10, h10Y + 0.64, 84.0);
    addBox(vmW10Stone, 0.26, 0.62, 6.2, side * 49.8, getVietnamHeritageHeight(side * 49.8, 78.5) + 0.31, 78.5);
    addBox(vmW10Wood, 0.12, 1.35, 0.85, side * 53.0, getVietnamHeritageHeight(side * 53.0, 76.5) + 0.68, 76.5);
    addBox(vmW10Stone, 0.86, 1.38, 0.22, side * 53.2, getVietnamHeritageHeight(side * 53.2, 91.5) + 0.69, 91.5);
    for (const bz of [77.5, 90.0]) {
      addBox(vmW10Stone, 0.48, 0.42, 1.55, hx10, getVietnamHeritageHeight(hx10, bz) + 0.21, bz);
    }
    for (const lz of [80.5, 87.5]) {
      const ly10 = getVietnamHeritageHeight(side * 53.2, lz);
      addCyl(vmW10Crimson, 0.05, 0.07, 2.75, 4, side * 53.2, ly10 + 1.25, lz);
      addBox(vmW10Gold, 0.22, 0.26, 0.22, side * 53.2, ly10 + 2.72, lz);
    }
    for (const uz of [81.0, 87.0]) {
      addCyl(vmW10Brick, 0.24, 0.28, 0.50, 4, hx10, getVietnamHeritageHeight(hx10, uz) + 0.25, uz);
    }
    for (const lz of [88.5, 92.0]) {
      addCyl(vmW10Bronze, 0.05, 0.08, 2.65, 4, side * 50.2, getVietnamHeritageHeight(side * 50.2, lz) + 1.20, lz);
    }
    for (const cz2 of [78.0, 84.0, 90.0]) {
      addCyl(vmW10Stone, 0.13, 0.16, 0.66, 4, side * 54.2, getVietnamHeritageHeight(side * 54.2, cz2) + 0.33, cz2);
    }

    // 3400. Far-North Outer-Rim Flank Lanterns & Benches (±62.0, -56..-64)
    for (const lz of [-56.0, -64.0]) {
      const ly10 = getVietnamHeritageHeight(side * 62.0, lz);
      addBox(vmW10Stone, 0.38, 0.96, 0.38, side * 62.0, ly10 + 0.48, lz);
      addBox(vmW10Roof, 0.52, 0.16, 0.52, side * 62.0, ly10 + 1.04, lz);
    }
    addBox(vmW10Stone, 0.48, 0.42, 1.55, side * 62.0, getVietnamHeritageHeight(side * 62.0, -60.0) + 0.21, -60.0);
  }

  // 3381-3399. Far-North Quốc Tử Giám Imperial Academy Outer Ceremonial Esplanade #2 (0, -100.5)
  const ng10Y = getVietnamHeritageHeight(0, -100.5);
  addBox(vmW10Brick, 0.68, 3.05, 0.68, -2.0, ng10Y + 1.52, -100.5);
  addBox(vmW10Brick, 0.68, 3.05, 0.68, 2.0, ng10Y + 1.52, -100.5);
  addBox(vmW10Roof, 5.4, 0.34, 1.85, 0, ng10Y + 3.16, -100.5);
  addBox(vmW10Gold, 1.85, 0.46, 0.14, 0, ng10Y + 2.75, -100.15);
  addBox(vmW10Stone, 28.0, 0.08, 0.26, 0, ng10Y + 0.04, -102.2);
  const d10Y = getVietnamHeritageHeight(-17.5, -99.5);
  addBox(vmW10Wood, 1.45, 0.95, 0.85, -17.5, d10Y + 0.48, -99.5);
  addCyl(vmW10Crimson, 0.42, 0.42, 0.78, 5, -17.5, d10Y + 1.25, -99.5);
  const b10Y = getVietnamHeritageHeight(17.5, -99.5);
  addBox(vmW10Wood, 0.14, 2.15, 0.14, 16.8, b10Y + 0.95, -99.5);
  addBox(vmW10Wood, 0.14, 2.15, 0.14, 18.2, b10Y + 0.95, -99.5);
  addBox(vmW10Wood, 1.75, 0.16, 0.16, 17.5, b10Y + 2.08, -99.5);
  addCyl(vmW10Bronze, 0.24, 0.34, 0.62, 5, 17.5, b10Y + 1.48, -99.5);
  addCyl(vmW10Stone, 0.50, 0.32, 0.62, 4, 62.0, getVietnamHeritageHeight(62.0, -52.5) + 0.31, -52.5);
  addBox(vmW10Stone, 0.95, 1.55, 0.24, -19.5, getVietnamHeritageHeight(-19.5, -98.8) + 0.78, -98.8);
  addBox(vmW10Gold, 0.65, 0.36, 0.08, -19.5, getVietnamHeritageHeight(-19.5, -98.8) + 1.15, -98.65);
  for (const side of [-1, 1]) {
    addCyl(vmW10Bronze, 0.32, 0.24, 0.68, 4, side * 3.8, getVietnamHeritageHeight(side * 3.8, -99.5) + 0.34, -99.5);
    addBox(vmW10Stone, 0.88, 1.45, 0.22, side * 8.5, getVietnamHeritageHeight(side * 8.5, -99.8) + 0.72, -99.8);
    addBox(vmW10Brick, 2.0, 0.34, 1.15, side * 14.0, getVietnamHeritageHeight(side * 14.0, -99.2) + 0.17, -99.2);
    addCyl(vmW10Brick, 0.24, 0.28, 0.50, 4, side * 2.4, getVietnamHeritageHeight(side * 2.4, -99.0) + 0.25, -99.0);
    for (const lx of [5.5, 11.5]) {
      const ly10 = getVietnamHeritageHeight(side * lx, -99.5);
      addBox(vmW10Stone, 0.38, 0.96, 0.38, side * lx, ly10 + 0.48, -99.5);
      addBox(vmW10Roof, 0.52, 0.16, 0.52, side * lx, ly10 + 1.04, -99.5);
    }
    for (const bx of [7.0, 14.0]) {
      addBox(vmW10Stone, 1.55, 0.42, 0.48, side * bx, getVietnamHeritageHeight(side * bx, -101.5) + 0.21, -101.5);
    }
    for (const fx of [11.5, 19.5]) {
      const fy10 = getVietnamHeritageHeight(side * fx, -101.5);
      addCyl(vmW10Crimson, 0.04, 0.05, 3.6, 4, side * fx, fy10 + 1.65, -101.5);
      addBox(vmW10Gold, 0.05, 1.05, 0.46, side * fx, fy10 + 2.95, -101.15);
    }
  }
  for (let i = 0; i < 6; i++) {
    const bx = -18.0 + i * 7.2;
    addCyl(vmW10Stone, 0.13, 0.16, 0.66, 4, bx, getVietnamHeritageHeight(bx, -102.8) + 0.33, -102.8);
  }

  // =================================================================================================
  // WAVE 11 REAL-PHOTO VISUAL QC UPGRADE (Items 3701..3800 — castShadow = false, 0 new materials)
  // =================================================================================================
  const vmW11Stone: THREE.BufferGeometry[] = [];
  const vmW11Crimson: THREE.BufferGeometry[] = [];
  const vmW11Wood: THREE.BufferGeometry[] = [];
  const vmW11Roof: THREE.BufferGeometry[] = [];
  const vmW11Brick: THREE.BufferGeometry[] = [];
  const vmW11Bronze: THREE.BufferGeometry[] = [];
  const vmW11Gold: THREE.BufferGeometry[] = [];

  // 3701-3730. Outer-Rim East & West Imperial Stele Terraces & Scholar Gardens #3 (±74.5, 22.0..-12.0)
  for (const side of [-1, 1]) {
    const gx11 = side * 74.5;
    const p11Y = getVietnamHeritageHeight(gx11, 5.0);
    for (const gz of [22.0, -12.0]) {
      const gy11 = getVietnamHeritageHeight(gx11, gz);
      addBox(vmW11Brick, 0.58, 2.75, 0.58, gx11, gy11 + 1.38, gz - 1.35);
      addBox(vmW11Brick, 0.58, 2.75, 0.58, gx11, gy11 + 1.38, gz + 1.35);
      addBox(vmW11Stone, 0.90, 0.20, 3.2, gx11, gy11 + 0.10, gz);
      addBox(vmW11Roof, 1.65, 0.30, 3.8, gx11, gy11 + 2.86, gz);
      addBox(vmW11Gold, 0.12, 0.42, 1.45, gx11 - side * 0.32, gy11 + 2.52, gz);
      for (const lz of [gz - 2.5, gz + 2.5]) {
        const ly11 = getVietnamHeritageHeight(gx11, lz);
        addBox(vmW11Stone, 0.38, 0.96, 0.38, gx11, ly11 + 0.48, lz);
        addBox(vmW11Roof, 0.52, 0.16, 0.52, gx11, ly11 + 1.04, lz);
      }
    }
    addBox(vmW11Stone, 4.0, 0.36, 4.0, gx11, p11Y + 0.18, 5.0);
    for (const dx of [-1.50, 1.50]) {
      for (const dz of [-1.50, 1.50]) {
        addCyl(vmW11Crimson, 0.09, 0.11, 2.70, 4, gx11 + dx, p11Y + 1.48, 5.0 + dz);
      }
    }
    addBox(vmW11Roof, 4.6, 0.30, 4.6, gx11, p11Y + 2.94, 5.0);
    addBox(vmW11Stone, 1.35, 0.66, 0.72, gx11, p11Y + 0.68, 5.0);
    addCyl(vmW11Crimson, 0.13, 0.13, 0.24, 4, gx11, p11Y + 2.66, 5.0);
    addCyl(vmW11Bronze, 0.26, 0.20, 0.56, 4, side * 71.8, getVietnamHeritageHeight(side * 71.8, 5.0) + 0.28, 5.0);
    addBox(vmW11Stone, 1.05, 0.22, 1.95, side * 72.0, p11Y + 0.11, 5.0);
    addBox(vmW11Stone, 0.24, 0.08, 22.0, side * 72.5, p11Y + 0.04, 5.0);
    addBox(vmW11Brick, 1.45, 0.34, 1.10, gx11, getVietnamHeritageHeight(gx11, 1.5) + 0.17, 1.5);
    addBox(vmW11Brick, 1.45, 0.34, 1.10, gx11, getVietnamHeritageHeight(gx11, 8.5) + 0.17, 8.5);
    addBox(vmW11Brick, 0.44, 1.95, 8.2, gx11, getVietnamHeritageHeight(gx11, 14.0) + 0.98, 14.0);
    addBox(vmW11Brick, 0.44, 1.95, 8.2, gx11, getVietnamHeritageHeight(gx11, -3.5) + 0.98, -3.5);
    addBox(vmW11Stone, 0.48, 0.42, 1.55, side * 72.2, getVietnamHeritageHeight(side * 72.2, 11.5) + 0.21, 11.5);
    addBox(vmW11Stone, 0.48, 0.42, 1.55, side * 72.2, getVietnamHeritageHeight(side * 72.2, -1.0) + 0.21, -1.0);
    addBox(vmW11Stone, 0.85, 1.38, 0.22, side * 72.2, getVietnamHeritageHeight(side * 72.2, 25.5) + 0.69, 25.5);
    for (const bz of [22.0, 11.0, 0.0, -12.0]) {
      addCyl(vmW11Stone, 0.13, 0.16, 0.66, 4, side * 77.2, getVietnamHeritageHeight(side * 77.2, bz) + 0.33, bz);
    }

    // 3731-3760. Outer-Rim Imperial Woodblock Scriptoria & Sutra Cloisters #3 (±74.5, -20.5..-42.5)
    for (const wz of [-24.0, -28.0]) {
      const wy11 = getVietnamHeritageHeight(gx11, wz);
      addBox(vmW11Wood, 1.55, 0.78, 0.85, gx11, wy11 + 0.39, wz);
      addBox(vmW11Stone, 0.38, 0.12, 0.28, gx11, wy11 + 0.84, wz);
    }
    const dr11Y = getVietnamHeritageHeight(side * 76.5, -26.0);
    addBox(vmW11Wood, 0.12, 2.05, 0.12, side * 76.5, dr11Y + 0.90, -24.8);
    addBox(vmW11Wood, 0.12, 2.05, 0.12, side * 76.5, dr11Y + 0.90, -27.2);
    addBox(vmW11Gold, 0.06, 1.05, 2.15, side * 76.5, dr11Y + 1.45, -26.0);
    addBox(vmW11Stone, 1.65, 0.62, 1.15, gx11, getVietnamHeritageHeight(gx11, -32.5) + 0.31, -32.5);
    const wk11Y = getVietnamHeritageHeight(gx11, -37.5);
    addBox(vmW11Stone, 3.0, 0.28, 2.8, gx11, wk11Y + 0.14, -37.5);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-1.05, 1.05]) {
        addCyl(vmW11Wood, 0.08, 0.09, 2.40, 4, gx11 + dx, wk11Y + 1.22, -37.5 + dz);
      }
    }
    addBox(vmW11Roof, 3.5, 0.24, 3.3, gx11, wk11Y + 2.52, -37.5);
    addBox(vmW11Wood, 0.85, 0.78, 0.52, side * 71.5, getVietnamHeritageHeight(side * 71.5, -24.0) + 0.39, -24.0);
    addCyl(vmW11Brick, 0.22, 0.26, 0.48, 4, side * 71.5, getVietnamHeritageHeight(side * 71.5, -27.0) + 0.24, -27.0);
    addCyl(vmW11Brick, 0.22, 0.26, 0.48, 4, side * 71.5, getVietnamHeritageHeight(side * 71.5, -29.0) + 0.24, -29.0);
    addCyl(vmW11Brick, 0.26, 0.20, 0.56, 4, side * 71.5, getVietnamHeritageHeight(side * 71.5, -32.5) + 0.28, -32.5);
    addBox(vmW11Brick, 0.36, 1.60, 2.6, gx11, getVietnamHeritageHeight(gx11, -42.5) + 0.80, -42.5);
    addBox(vmW11Brick, 1.85, 0.34, 1.15, gx11, getVietnamHeritageHeight(gx11, -20.5) + 0.17, -20.5);
    addBox(vmW11Wood, 0.12, 1.25, 0.88, side * 71.5, getVietnamHeritageHeight(side * 71.5, -37.5) + 0.62, -37.5);
    for (const fz of [-22.0, -34.0]) {
      const fy11 = getVietnamHeritageHeight(side * 76.5, fz);
      addCyl(vmW11Crimson, 0.04, 0.05, 3.5, 4, side * 76.5, fy11 + 1.62, fz);
      addBox(vmW11Gold, 0.05, 1.05, 0.46, side * 76.5, fy11 + 2.90, fz + 0.28);
    }
    for (const lz of [-22.0, -30.0, -38.0]) {
      addCyl(vmW11Bronze, 0.05, 0.08, 2.65, 4, side * 71.2, getVietnamHeritageHeight(side * 71.2, lz) + 1.20, lz);
    }
    for (const bz of [-30.5, -40.5]) {
      addBox(vmW11Stone, 0.48, 0.42, 1.55, side * 75.2, getVietnamHeritageHeight(side * 75.2, bz) + 0.21, bz);
    }
    for (const cz2 of [-24.0, -32.0, -40.0]) {
      addCyl(vmW11Stone, 0.13, 0.16, 0.66, 4, side * 77.5, getVietnamHeritageHeight(side * 77.5, cz2) + 0.33, cz2);
    }

    // 3761-3780. Hồ Văn Outer-Rim Literary Pavilion Terraces #3 (±60.5, 76.5..92.0)
    const hx11 = side * 60.5;
    const h11Y = getVietnamHeritageHeight(hx11, 84.0);
    addBox(vmW11Stone, 3.6, 0.34, 3.6, hx11, h11Y + 0.17, 84.0);
    for (const dx of [-1.35, 1.35]) {
      for (const dz of [-1.35, 1.35]) {
        addCyl(vmW11Crimson, 0.09, 0.11, 2.55, 4, hx11 + dx, h11Y + 1.38, 84.0 + dz);
      }
    }
    addBox(vmW11Roof, 4.2, 0.28, 4.2, hx11, h11Y + 2.76, 84.0);
    addCyl(vmW11Crimson, 0.13, 0.13, 0.24, 4, hx11, h11Y + 2.48, 84.0);
    addCyl(vmW11Stone, 0.48, 0.30, 0.60, 4, hx11, h11Y + 0.64, 84.0);
    addBox(vmW11Stone, 0.26, 0.62, 6.2, side * 58.8, getVietnamHeritageHeight(side * 58.8, 78.5) + 0.31, 78.5);
    addBox(vmW11Wood, 0.12, 1.35, 0.85, side * 62.0, getVietnamHeritageHeight(side * 62.0, 76.5) + 0.68, 76.5);
    addBox(vmW11Stone, 0.86, 1.38, 0.22, side * 62.2, getVietnamHeritageHeight(side * 62.2, 91.5) + 0.69, 91.5);
    for (const bz of [77.5, 90.0]) {
      addBox(vmW11Stone, 0.48, 0.42, 1.55, hx11, getVietnamHeritageHeight(hx11, bz) + 0.21, bz);
    }
    for (const lz of [80.5, 87.5]) {
      const ly11 = getVietnamHeritageHeight(side * 62.2, lz);
      addCyl(vmW11Crimson, 0.05, 0.07, 2.75, 4, side * 62.2, ly11 + 1.25, lz);
      addBox(vmW11Gold, 0.22, 0.26, 0.22, side * 62.2, ly11 + 2.72, lz);
    }
    for (const uz of [81.0, 87.0]) {
      addCyl(vmW11Brick, 0.24, 0.28, 0.50, 4, hx11, getVietnamHeritageHeight(hx11, uz) + 0.25, uz);
    }
    for (const lz of [88.5, 92.0]) {
      addCyl(vmW11Bronze, 0.05, 0.08, 2.65, 4, side * 59.2, getVietnamHeritageHeight(side * 59.2, lz) + 1.20, lz);
    }
    for (const cz2 of [78.0, 84.0, 90.0]) {
      addCyl(vmW11Stone, 0.13, 0.16, 0.66, 4, side * 63.2, getVietnamHeritageHeight(side * 63.2, cz2) + 0.33, cz2);
    }

    // 3800. Far-North Outer-Rim Flank Lanterns & Benches #3 (±71.0, -56..-64)
    for (const lz of [-56.0, -64.0]) {
      const ly11 = getVietnamHeritageHeight(side * 71.0, lz);
      addBox(vmW11Stone, 0.38, 0.96, 0.38, side * 71.0, ly11 + 0.48, lz);
      addBox(vmW11Roof, 0.52, 0.16, 0.52, side * 71.0, ly11 + 1.04, lz);
    }
    addBox(vmW11Stone, 0.48, 0.42, 1.55, side * 71.0, getVietnamHeritageHeight(side * 71.0, -60.0) + 0.21, -60.0);
  }

  // 3781-3799. Far-North Quốc Tử Giám Imperial Academy Outer Ceremonial Esplanade #3 (0, -108.5)
  const ng11Y = getVietnamHeritageHeight(0, -108.5);
  addBox(vmW11Brick, 0.68, 3.05, 0.68, -2.0, ng11Y + 1.52, -108.5);
  addBox(vmW11Brick, 0.68, 3.05, 0.68, 2.0, ng11Y + 1.52, -108.5);
  addBox(vmW11Roof, 5.4, 0.34, 1.85, 0, ng11Y + 3.16, -108.5);
  addBox(vmW11Gold, 1.85, 0.46, 0.14, 0, ng11Y + 2.75, -108.15);
  addBox(vmW11Stone, 28.0, 0.08, 0.26, 0, ng11Y + 0.04, -110.2);
  const d11Y = getVietnamHeritageHeight(-17.5, -107.5);
  addBox(vmW11Wood, 1.45, 0.95, 0.85, -17.5, d11Y + 0.48, -107.5);
  addCyl(vmW11Crimson, 0.42, 0.42, 0.78, 5, -17.5, d11Y + 1.25, -107.5);
  const b11Y = getVietnamHeritageHeight(17.5, -107.5);
  addBox(vmW11Wood, 0.14, 2.15, 0.14, 16.8, b11Y + 0.95, -107.5);
  addBox(vmW11Wood, 0.14, 2.15, 0.14, 18.2, b11Y + 0.95, -107.5);
  addBox(vmW11Wood, 1.75, 0.16, 0.16, 17.5, b11Y + 2.08, -107.5);
  addCyl(vmW11Bronze, 0.24, 0.34, 0.62, 5, 17.5, b11Y + 1.48, -107.5);
  addCyl(vmW11Stone, 0.50, 0.32, 0.62, 4, 71.0, getVietnamHeritageHeight(71.0, -52.5) + 0.31, -52.5);
  addBox(vmW11Stone, 0.95, 1.55, 0.24, -19.5, getVietnamHeritageHeight(-19.5, -106.8) + 0.78, -106.8);
  addBox(vmW11Gold, 0.65, 0.36, 0.08, -19.5, getVietnamHeritageHeight(-19.5, -106.8) + 1.15, -106.65);
  for (const side of [-1, 1]) {
    addCyl(vmW11Bronze, 0.32, 0.24, 0.68, 4, side * 3.8, getVietnamHeritageHeight(side * 3.8, -107.5) + 0.34, -107.5);
    addBox(vmW11Stone, 0.88, 1.45, 0.22, side * 8.5, getVietnamHeritageHeight(side * 8.5, -107.8) + 0.72, -107.8);
    addBox(vmW11Brick, 2.0, 0.34, 1.15, side * 14.0, getVietnamHeritageHeight(side * 14.0, -107.2) + 0.17, -107.2);
    addCyl(vmW11Brick, 0.24, 0.28, 0.50, 4, side * 2.4, getVietnamHeritageHeight(side * 2.4, -107.0) + 0.25, -107.0);
    for (const lx of [5.5, 11.5]) {
      const ly11 = getVietnamHeritageHeight(side * lx, -107.5);
      addBox(vmW11Stone, 0.38, 0.96, 0.38, side * lx, ly11 + 0.48, -107.5);
      addBox(vmW11Roof, 0.52, 0.16, 0.52, side * lx, ly11 + 1.04, -107.5);
    }
    for (const bx of [7.0, 14.0]) {
      addBox(vmW11Stone, 1.55, 0.42, 0.48, side * bx, getVietnamHeritageHeight(side * bx, -109.5) + 0.21, -109.5);
    }
    for (const fx of [11.5, 19.5]) {
      const fy11 = getVietnamHeritageHeight(side * fx, -109.5);
      addCyl(vmW11Crimson, 0.04, 0.05, 3.6, 4, side * fx, fy11 + 1.65, -109.5);
      addBox(vmW11Gold, 0.05, 1.05, 0.46, side * fx, fy11 + 2.95, -109.15);
    }
  }
  for (let i = 0; i < 6; i++) {
    const bx = -18.0 + i * 7.2;
    addCyl(vmW11Stone, 0.13, 0.16, 0.66, 4, bx, getVietnamHeritageHeight(bx, -110.8) + 0.33, -110.8);
  }

  // =================================================================================================
  // WAVE 12 REAL-PHOTO VISUAL QC UPGRADE (Items 4101..4200 — castShadow = false, 0 new materials)
  // =================================================================================================
  const vmW12Stone: THREE.BufferGeometry[] = [];
  const vmW12Crimson: THREE.BufferGeometry[] = [];
  const vmW12Wood: THREE.BufferGeometry[] = [];
  const vmW12Roof: THREE.BufferGeometry[] = [];
  const vmW12Brick: THREE.BufferGeometry[] = [];
  const vmW12Bronze: THREE.BufferGeometry[] = [];
  const vmW12Gold: THREE.BufferGeometry[] = [];

  // 4101-4130. Outer-Rim East & West Imperial Stele Terraces & Scholar Gardens #4 (±83.5, 22.0..-12.0)
  for (const side of [-1, 1]) {
    const gx12 = side * 83.5;
    const p12Y = getVietnamHeritageHeight(gx12, 5.0);
    for (const gz of [22.0, -12.0]) {
      const gy12 = getVietnamHeritageHeight(gx12, gz);
      addBox(vmW12Brick, 0.58, 2.75, 0.58, gx12, gy12 + 1.38, gz - 1.35);
      addBox(vmW12Brick, 0.58, 2.75, 0.58, gx12, gy12 + 1.38, gz + 1.35);
      addBox(vmW12Stone, 0.90, 0.20, 3.2, gx12, gy12 + 0.10, gz);
      addBox(vmW12Roof, 1.65, 0.30, 3.8, gx12, gy12 + 2.86, gz);
      addBox(vmW12Gold, 0.12, 0.42, 1.45, gx12 - side * 0.32, gy12 + 2.52, gz);
      for (const lz of [gz - 2.5, gz + 2.5]) {
        const ly12 = getVietnamHeritageHeight(gx12, lz);
        addBox(vmW12Stone, 0.38, 0.96, 0.38, gx12, ly12 + 0.48, lz);
        addBox(vmW12Roof, 0.52, 0.16, 0.52, gx12, ly12 + 1.04, lz);
      }
    }
    addBox(vmW12Stone, 4.0, 0.36, 4.0, gx12, p12Y + 0.18, 5.0);
    for (const dx of [-1.50, 1.50]) {
      for (const dz of [-1.50, 1.50]) {
        addCyl(vmW12Crimson, 0.09, 0.11, 2.70, 4, gx12 + dx, p12Y + 1.48, 5.0 + dz);
      }
    }
    addBox(vmW12Roof, 4.6, 0.30, 4.6, gx12, p12Y + 2.94, 5.0);
    addBox(vmW12Stone, 1.35, 0.66, 0.72, gx12, p12Y + 0.68, 5.0);
    addCyl(vmW12Crimson, 0.13, 0.13, 0.24, 4, gx12, p12Y + 2.66, 5.0);
    addCyl(vmW12Bronze, 0.26, 0.20, 0.56, 4, side * 80.8, getVietnamHeritageHeight(side * 80.8, 5.0) + 0.28, 5.0);
    addBox(vmW12Stone, 1.05, 0.22, 1.95, side * 81.0, p12Y + 0.11, 5.0);
    addBox(vmW12Stone, 0.24, 0.08, 22.0, side * 81.5, p12Y + 0.04, 5.0);
    addBox(vmW12Brick, 1.45, 0.34, 1.10, gx12, getVietnamHeritageHeight(gx12, 1.5) + 0.17, 1.5);
    addBox(vmW12Brick, 1.45, 0.34, 1.10, gx12, getVietnamHeritageHeight(gx12, 8.5) + 0.17, 8.5);
    addBox(vmW12Brick, 0.44, 1.95, 8.2, gx12, getVietnamHeritageHeight(gx12, 14.0) + 0.98, 14.0);
    addBox(vmW12Brick, 0.44, 1.95, 8.2, gx12, getVietnamHeritageHeight(gx12, -3.5) + 0.98, -3.5);
    addBox(vmW12Stone, 0.48, 0.42, 1.55, side * 81.2, getVietnamHeritageHeight(side * 81.2, 11.5) + 0.21, 11.5);
    addBox(vmW12Stone, 0.48, 0.42, 1.55, side * 81.2, getVietnamHeritageHeight(side * 81.2, -1.0) + 0.21, -1.0);
    addBox(vmW12Stone, 0.85, 1.38, 0.22, side * 81.2, getVietnamHeritageHeight(side * 81.2, 25.5) + 0.69, 25.5);
    for (const bz of [22.0, 11.0, 0.0, -12.0]) {
      addCyl(vmW12Stone, 0.13, 0.16, 0.66, 4, side * 86.2, getVietnamHeritageHeight(side * 86.2, bz) + 0.33, bz);
    }

    // 4131-4160. Outer-Rim Imperial Woodblock Scriptoria & Sutra Cloisters #4 (±83.5, -20.5..-42.5)
    for (const wz of [-24.0, -28.0]) {
      const wy12 = getVietnamHeritageHeight(gx12, wz);
      addBox(vmW12Wood, 1.55, 0.78, 0.85, gx12, wy12 + 0.39, wz);
      addBox(vmW12Stone, 0.38, 0.12, 0.28, gx12, wy12 + 0.84, wz);
    }
    const dr12Y = getVietnamHeritageHeight(side * 85.5, -26.0);
    addBox(vmW12Wood, 0.12, 2.05, 0.12, side * 85.5, dr12Y + 0.90, -24.8);
    addBox(vmW12Wood, 0.12, 2.05, 0.12, side * 85.5, dr12Y + 0.90, -27.2);
    addBox(vmW12Gold, 0.06, 1.05, 2.15, side * 85.5, dr12Y + 1.45, -26.0);
    addBox(vmW12Stone, 1.65, 0.62, 1.15, gx12, getVietnamHeritageHeight(gx12, -32.5) + 0.31, -32.5);
    const wk12Y = getVietnamHeritageHeight(gx12, -37.5);
    addBox(vmW12Stone, 3.0, 0.28, 2.8, gx12, wk12Y + 0.14, -37.5);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-1.05, 1.05]) {
        addCyl(vmW12Wood, 0.08, 0.09, 2.40, 4, gx12 + dx, wk12Y + 1.22, -37.5 + dz);
      }
    }
    addBox(vmW12Roof, 3.5, 0.24, 3.3, gx12, wk12Y + 2.52, -37.5);
    addBox(vmW12Wood, 0.85, 0.78, 0.52, side * 80.5, getVietnamHeritageHeight(side * 80.5, -24.0) + 0.39, -24.0);
    addCyl(vmW12Brick, 0.22, 0.26, 0.48, 4, side * 80.5, getVietnamHeritageHeight(side * 80.5, -27.0) + 0.24, -27.0);
    addCyl(vmW12Brick, 0.22, 0.26, 0.48, 4, side * 80.5, getVietnamHeritageHeight(side * 80.5, -29.0) + 0.24, -29.0);
    addCyl(vmW12Brick, 0.26, 0.20, 0.56, 4, side * 80.5, getVietnamHeritageHeight(side * 80.5, -32.5) + 0.28, -32.5);
    addBox(vmW12Brick, 0.36, 1.60, 2.6, gx12, getVietnamHeritageHeight(gx12, -42.5) + 0.80, -42.5);
    addBox(vmW12Brick, 1.85, 0.34, 1.15, gx12, getVietnamHeritageHeight(gx12, -20.5) + 0.17, -20.5);
    addBox(vmW12Wood, 0.12, 1.25, 0.88, side * 80.5, getVietnamHeritageHeight(side * 80.5, -37.5) + 0.62, -37.5);
    for (const fz of [-22.0, -34.0]) {
      const fy12 = getVietnamHeritageHeight(side * 85.5, fz);
      addCyl(vmW12Crimson, 0.04, 0.05, 3.5, 4, side * 85.5, fy12 + 1.62, fz);
      addBox(vmW12Gold, 0.05, 1.05, 0.46, side * 85.5, fy12 + 2.90, fz + 0.28);
    }
    for (const lz of [-22.0, -30.0, -38.0]) {
      addCyl(vmW12Bronze, 0.05, 0.08, 2.65, 4, side * 80.2, getVietnamHeritageHeight(side * 80.2, lz) + 1.20, lz);
    }
    for (const bz of [-30.5, -40.5]) {
      addBox(vmW12Stone, 0.48, 0.42, 1.55, side * 84.2, getVietnamHeritageHeight(side * 84.2, bz) + 0.21, bz);
    }
    for (const cz2 of [-24.0, -32.0, -40.0]) {
      addCyl(vmW12Stone, 0.13, 0.16, 0.66, 4, side * 86.5, getVietnamHeritageHeight(side * 86.5, cz2) + 0.33, cz2);
    }

    // 4161-4180. Hồ Văn Outer-Rim Literary Pavilion Terraces #4 (±69.5, 76.5..92.0)
    const hx12 = side * 69.5;
    const h12Y = getVietnamHeritageHeight(hx12, 84.0);
    addBox(vmW12Stone, 3.6, 0.34, 3.6, hx12, h12Y + 0.17, 84.0);
    for (const dx of [-1.35, 1.35]) {
      for (const dz of [-1.35, 1.35]) {
        addCyl(vmW12Crimson, 0.09, 0.11, 2.55, 4, hx12 + dx, h12Y + 1.38, 84.0 + dz);
      }
    }
    addBox(vmW12Roof, 4.2, 0.28, 4.2, hx12, h12Y + 2.76, 84.0);
    addCyl(vmW12Crimson, 0.13, 0.13, 0.24, 4, hx12, h12Y + 2.48, 84.0);
    addCyl(vmW12Stone, 0.48, 0.30, 0.60, 4, hx12, h12Y + 0.64, 84.0);
    addBox(vmW12Stone, 0.26, 0.62, 6.2, side * 67.8, getVietnamHeritageHeight(side * 67.8, 78.5) + 0.31, 78.5);
    addBox(vmW12Wood, 0.12, 1.35, 0.85, side * 71.0, getVietnamHeritageHeight(side * 71.0, 76.5) + 0.68, 76.5);
    addBox(vmW12Stone, 0.86, 1.38, 0.22, side * 71.2, getVietnamHeritageHeight(side * 71.2, 91.5) + 0.69, 91.5);
    for (const bz of [77.5, 90.0]) {
      addBox(vmW12Stone, 0.48, 0.42, 1.55, hx12, getVietnamHeritageHeight(hx12, bz) + 0.21, bz);
    }
    for (const lz of [80.5, 87.5]) {
      const ly12 = getVietnamHeritageHeight(side * 71.2, lz);
      addCyl(vmW12Crimson, 0.05, 0.07, 2.75, 4, side * 71.2, ly12 + 1.25, lz);
      addBox(vmW12Gold, 0.22, 0.26, 0.22, side * 71.2, ly12 + 2.72, lz);
    }
    for (const uz of [81.0, 87.0]) {
      addCyl(vmW12Brick, 0.24, 0.28, 0.50, 4, hx12, getVietnamHeritageHeight(hx12, uz) + 0.25, uz);
    }
    for (const lz of [88.5, 92.0]) {
      addCyl(vmW12Bronze, 0.05, 0.08, 2.65, 4, side * 68.2, getVietnamHeritageHeight(side * 68.2, lz) + 1.20, lz);
    }
    for (const cz2 of [78.0, 84.0, 90.0]) {
      addCyl(vmW12Stone, 0.13, 0.16, 0.66, 4, side * 72.2, getVietnamHeritageHeight(side * 72.2, cz2) + 0.33, cz2);
    }

    // 4200. Far-North Outer-Rim Flank Lanterns & Benches #4 (±80.0, -56..-64)
    for (const lz of [-56.0, -64.0]) {
      const ly12 = getVietnamHeritageHeight(side * 80.0, lz);
      addBox(vmW12Stone, 0.38, 0.96, 0.38, side * 80.0, ly12 + 0.48, lz);
      addBox(vmW12Roof, 0.52, 0.16, 0.52, side * 80.0, ly12 + 1.04, lz);
    }
    addBox(vmW12Stone, 0.48, 0.42, 1.55, side * 80.0, getVietnamHeritageHeight(side * 80.0, -60.0) + 0.21, -60.0);
  }

  // 4181-4199. Far-North Quốc Tử Giám Imperial Academy Outer Ceremonial Esplanade #4 (0, -117.5)
  const ng12Y = getVietnamHeritageHeight(0, -117.5);
  addBox(vmW12Brick, 0.68, 3.05, 0.68, -2.0, ng12Y + 1.52, -117.5);
  addBox(vmW12Brick, 0.68, 3.05, 0.68, 2.0, ng12Y + 1.52, -117.5);
  addBox(vmW12Roof, 5.4, 0.34, 1.85, 0, ng12Y + 3.16, -117.5);
  addBox(vmW12Gold, 1.85, 0.46, 0.14, 0, ng12Y + 2.75, -117.15);
  addBox(vmW12Stone, 28.0, 0.08, 0.26, 0, ng12Y + 0.04, -119.2);
  const d12Y = getVietnamHeritageHeight(-17.5, -116.5);
  addBox(vmW12Wood, 1.45, 0.95, 0.85, -17.5, d12Y + 0.48, -116.5);
  addCyl(vmW12Crimson, 0.42, 0.42, 0.78, 5, -17.5, d12Y + 1.25, -116.5);
  const b12Y = getVietnamHeritageHeight(17.5, -116.5);
  addBox(vmW12Wood, 0.14, 2.15, 0.14, 16.8, b12Y + 0.95, -116.5);
  addBox(vmW12Wood, 0.14, 2.15, 0.14, 18.2, b12Y + 0.95, -116.5);
  addBox(vmW12Wood, 1.75, 0.16, 0.16, 17.5, b12Y + 2.08, -116.5);
  addCyl(vmW12Bronze, 0.24, 0.34, 0.62, 5, 17.5, b12Y + 1.48, -116.5);
  addCyl(vmW12Stone, 0.50, 0.32, 0.62, 4, 80.0, getVietnamHeritageHeight(80.0, -52.5) + 0.31, -52.5);
  addBox(vmW12Stone, 0.95, 1.55, 0.24, -19.5, getVietnamHeritageHeight(-19.5, -115.8) + 0.78, -115.8);
  addBox(vmW12Gold, 0.65, 0.36, 0.08, -19.5, getVietnamHeritageHeight(-19.5, -115.8) + 1.15, -115.65);
  for (const side of [-1, 1]) {
    addCyl(vmW12Bronze, 0.32, 0.24, 0.68, 4, side * 3.8, getVietnamHeritageHeight(side * 3.8, -116.5) + 0.34, -116.5);
    addBox(vmW12Stone, 0.88, 1.45, 0.22, side * 8.5, getVietnamHeritageHeight(side * 8.5, -116.8) + 0.72, -116.8);
    addBox(vmW12Brick, 2.0, 0.34, 1.15, side * 14.0, getVietnamHeritageHeight(side * 14.0, -116.2) + 0.17, -116.2);
    addCyl(vmW12Brick, 0.24, 0.28, 0.50, 4, side * 2.4, getVietnamHeritageHeight(side * 2.4, -116.0) + 0.25, -116.0);
    for (const lx of [5.5, 11.5]) {
      const ly12 = getVietnamHeritageHeight(side * lx, -116.5);
      addBox(vmW12Stone, 0.38, 0.96, 0.38, side * lx, ly12 + 0.48, -116.5);
      addBox(vmW12Roof, 0.52, 0.16, 0.52, side * lx, ly12 + 1.04, -116.5);
    }
    for (const bx of [7.0, 14.0]) {
      addBox(vmW12Stone, 1.55, 0.42, 0.48, side * bx, getVietnamHeritageHeight(side * bx, -118.5) + 0.21, -118.5);
    }
    for (const fx of [11.5, 19.5]) {
      const fy12 = getVietnamHeritageHeight(side * fx, -118.5);
      addCyl(vmW12Crimson, 0.04, 0.05, 3.6, 4, side * fx, fy12 + 1.65, -118.5);
      addBox(vmW12Gold, 0.05, 1.05, 0.46, side * fx, fy12 + 2.95, -118.15);
    }
  }
  for (let i = 0; i < 6; i++) {
    const bx = -18.0 + i * 7.2;
    addCyl(vmW12Stone, 0.13, 0.16, 0.66, 4, bx, getVietnamHeritageHeight(bx, -119.8) + 0.33, -119.8);
  }

  // =================================================================================================
  // WAVE 13 REAL-PHOTO VISUAL QC UPGRADE (Items 4501..4600 — castShadow = false, 0 new materials)
  // =================================================================================================
  const vmW13Stone: THREE.BufferGeometry[] = [];
  const vmW13Crimson: THREE.BufferGeometry[] = [];
  const vmW13Wood: THREE.BufferGeometry[] = [];
  const vmW13Roof: THREE.BufferGeometry[] = [];
  const vmW13Brick: THREE.BufferGeometry[] = [];
  const vmW13Bronze: THREE.BufferGeometry[] = [];
  const vmW13Gold: THREE.BufferGeometry[] = [];

  // 4501-4530. Outer-Rim East & West Imperial Stele Terraces & Scholar Gardens #5 (±93.5, 22.0..-12.0)
  for (const side of [-1, 1]) {
    const gx13 = side * 93.5;
    const p13Y = getVietnamHeritageHeight(gx13, 5.0);
    for (const gz of [22.0, -12.0]) {
      const gy13 = getVietnamHeritageHeight(gx13, gz);
      addBox(vmW13Brick, 0.58, 2.75, 0.58, gx13, gy13 + 1.38, gz - 1.35);
      addBox(vmW13Brick, 0.58, 2.75, 0.58, gx13, gy13 + 1.38, gz + 1.35);
      addBox(vmW13Stone, 0.90, 0.20, 3.2, gx13, gy13 + 0.10, gz);
      addBox(vmW13Roof, 1.65, 0.30, 3.8, gx13, gy13 + 2.86, gz);
      addBox(vmW13Gold, 0.12, 0.42, 1.45, gx13 - side * 0.32, gy13 + 2.52, gz);
      for (const lz of [gz - 2.5, gz + 2.5]) {
        const ly13 = getVietnamHeritageHeight(gx13, lz);
        addBox(vmW13Stone, 0.38, 0.96, 0.38, gx13, ly13 + 0.48, lz);
        addBox(vmW13Roof, 0.52, 0.16, 0.52, gx13, ly13 + 1.04, lz);
      }
    }
    addBox(vmW13Stone, 4.0, 0.36, 4.0, gx13, p13Y + 0.18, 5.0);
    for (const dx of [-1.50, 1.50]) {
      for (const dz of [-1.50, 1.50]) {
        addCyl(vmW13Crimson, 0.09, 0.11, 2.70, 4, gx13 + dx, p13Y + 1.48, 5.0 + dz);
      }
    }
    addBox(vmW13Roof, 4.6, 0.30, 4.6, gx13, p13Y + 2.94, 5.0);
    addBox(vmW13Stone, 1.35, 0.66, 0.72, gx13, p13Y + 0.68, 5.0);
    addCyl(vmW13Crimson, 0.13, 0.13, 0.24, 4, gx13, p13Y + 2.66, 5.0);
    addCyl(vmW13Bronze, 0.26, 0.20, 0.56, 4, side * 90.8, getVietnamHeritageHeight(side * 90.8, 5.0) + 0.28, 5.0);
    addBox(vmW13Stone, 1.05, 0.22, 1.95, side * 91.0, p13Y + 0.11, 5.0);
    addBox(vmW13Stone, 0.24, 0.08, 22.0, side * 91.5, p13Y + 0.04, 5.0);
    addBox(vmW13Brick, 1.45, 0.34, 1.10, gx13, getVietnamHeritageHeight(gx13, 1.5) + 0.17, 1.5);
    addBox(vmW13Brick, 1.45, 0.34, 1.10, gx13, getVietnamHeritageHeight(gx13, 8.5) + 0.17, 8.5);
    addBox(vmW13Brick, 0.44, 1.95, 8.2, gx13, getVietnamHeritageHeight(gx13, 14.0) + 0.98, 14.0);
    addBox(vmW13Brick, 0.44, 1.95, 8.2, gx13, getVietnamHeritageHeight(gx13, -3.5) + 0.98, -3.5);
    addBox(vmW13Stone, 0.48, 0.42, 1.55, side * 91.2, getVietnamHeritageHeight(side * 91.2, 11.5) + 0.21, 11.5);
    addBox(vmW13Stone, 0.48, 0.42, 1.55, side * 91.2, getVietnamHeritageHeight(side * 91.2, -1.0) + 0.21, -1.0);
    addBox(vmW13Stone, 0.85, 1.38, 0.22, side * 91.2, getVietnamHeritageHeight(side * 91.2, 25.5) + 0.69, 25.5);
    for (const bz of [22.0, 11.0, 0.0, -12.0]) {
      addCyl(vmW13Stone, 0.13, 0.16, 0.66, 4, side * 96.2, getVietnamHeritageHeight(side * 96.2, bz) + 0.33, bz);
    }

    // 4531-4560. Outer-Rim Imperial Woodblock Scriptoria & Sutra Cloisters #5 (±93.5, -20.5..-42.5)
    for (const wz of [-24.0, -28.0]) {
      const wy13 = getVietnamHeritageHeight(gx13, wz);
      addBox(vmW13Wood, 1.55, 0.78, 0.85, gx13, wy13 + 0.39, wz);
      addBox(vmW13Stone, 0.38, 0.12, 0.28, gx13, wy13 + 0.84, wz);
    }
    const dr13Y = getVietnamHeritageHeight(side * 95.5, -26.0);
    addBox(vmW13Wood, 0.12, 2.05, 0.12, side * 95.5, dr13Y + 0.90, -24.8);
    addBox(vmW13Wood, 0.12, 2.05, 0.12, side * 95.5, dr13Y + 0.90, -27.2);
    addBox(vmW13Gold, 0.06, 1.05, 2.15, side * 95.5, dr13Y + 1.45, -26.0);
    addBox(vmW13Stone, 1.65, 0.62, 1.15, gx13, getVietnamHeritageHeight(gx13, -32.5) + 0.31, -32.5);
    const wk13Y = getVietnamHeritageHeight(gx13, -37.5);
    addBox(vmW13Stone, 3.0, 0.28, 2.8, gx13, wk13Y + 0.14, -37.5);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-1.05, 1.05]) {
        addCyl(vmW13Wood, 0.08, 0.09, 2.40, 4, gx13 + dx, wk13Y + 1.22, -37.5 + dz);
      }
    }
    addBox(vmW13Roof, 3.5, 0.24, 3.3, gx13, wk13Y + 2.52, -37.5);
    addBox(vmW13Wood, 0.85, 0.78, 0.52, side * 90.5, getVietnamHeritageHeight(side * 90.5, -24.0) + 0.39, -24.0);
    addCyl(vmW13Brick, 0.22, 0.26, 0.48, 4, side * 90.5, getVietnamHeritageHeight(side * 90.5, -27.0) + 0.24, -27.0);
    addCyl(vmW13Brick, 0.22, 0.26, 0.48, 4, side * 90.5, getVietnamHeritageHeight(side * 90.5, -29.0) + 0.24, -29.0);
    addCyl(vmW13Brick, 0.26, 0.20, 0.56, 4, side * 90.5, getVietnamHeritageHeight(side * 90.5, -32.5) + 0.28, -32.5);
    addBox(vmW13Brick, 0.36, 1.60, 2.6, gx13, getVietnamHeritageHeight(gx13, -42.5) + 0.80, -42.5);
    addBox(vmW13Brick, 1.85, 0.34, 1.15, gx13, getVietnamHeritageHeight(gx13, -20.5) + 0.17, -20.5);
    addBox(vmW13Wood, 0.12, 1.25, 0.88, side * 90.5, getVietnamHeritageHeight(side * 90.5, -37.5) + 0.62, -37.5);
    for (const fz of [-22.0, -34.0]) {
      const fy13 = getVietnamHeritageHeight(side * 95.5, fz);
      addCyl(vmW13Crimson, 0.04, 0.05, 3.5, 4, side * 95.5, fy13 + 1.62, fz);
      addBox(vmW13Gold, 0.05, 1.05, 0.46, side * 95.5, fy13 + 2.90, fz + 0.28);
    }
    for (const lz of [-22.0, -30.0, -38.0]) {
      addCyl(vmW13Bronze, 0.05, 0.08, 2.65, 4, side * 90.2, getVietnamHeritageHeight(side * 90.2, lz) + 1.20, lz);
    }
    for (const bz of [-30.5, -40.5]) {
      addBox(vmW13Stone, 0.48, 0.42, 1.55, side * 94.2, getVietnamHeritageHeight(side * 94.2, bz) + 0.21, bz);
    }
    for (const cz2 of [-24.0, -32.0, -40.0]) {
      addCyl(vmW13Stone, 0.13, 0.16, 0.66, 4, side * 96.5, getVietnamHeritageHeight(side * 96.5, cz2) + 0.33, cz2);
    }

    // 4561-4580. Hồ Văn Outer-Rim Literary Pavilion Terraces #5 (±79.5, 76.5..92.0)
    const hx13 = side * 79.5;
    const h13Y = getVietnamHeritageHeight(hx13, 84.0);
    addBox(vmW13Stone, 3.6, 0.34, 3.6, hx13, h13Y + 0.17, 84.0);
    for (const dx of [-1.35, 1.35]) {
      for (const dz of [-1.35, 1.35]) {
        addCyl(vmW13Crimson, 0.09, 0.11, 2.55, 4, hx13 + dx, h13Y + 1.38, 84.0 + dz);
      }
    }
    addBox(vmW13Roof, 4.2, 0.28, 4.2, hx13, h13Y + 2.76, 84.0);
    addCyl(vmW13Crimson, 0.13, 0.13, 0.24, 4, hx13, h13Y + 2.48, 84.0);
    addCyl(vmW13Stone, 0.48, 0.30, 0.60, 4, hx13, h13Y + 0.64, 84.0);
    addBox(vmW13Stone, 0.26, 0.62, 6.2, side * 77.8, getVietnamHeritageHeight(side * 77.8, 78.5) + 0.31, 78.5);
    addBox(vmW13Wood, 0.12, 1.35, 0.85, side * 81.0, getVietnamHeritageHeight(side * 81.0, 76.5) + 0.68, 76.5);
    addBox(vmW13Stone, 0.86, 1.38, 0.22, side * 81.2, getVietnamHeritageHeight(side * 81.2, 91.5) + 0.69, 91.5);
    for (const bz of [77.5, 90.0]) {
      addBox(vmW13Stone, 0.48, 0.42, 1.55, hx13, getVietnamHeritageHeight(hx13, bz) + 0.21, bz);
    }
    for (const lz of [80.5, 87.5]) {
      const ly13 = getVietnamHeritageHeight(side * 81.2, lz);
      addCyl(vmW13Crimson, 0.05, 0.07, 2.75, 4, side * 81.2, ly13 + 1.25, lz);
      addBox(vmW13Gold, 0.22, 0.26, 0.22, side * 81.2, ly13 + 2.72, lz);
    }
    for (const uz of [81.0, 87.0]) {
      addCyl(vmW13Brick, 0.24, 0.28, 0.50, 4, hx13, getVietnamHeritageHeight(hx13, uz) + 0.25, uz);
    }
    for (const lz of [88.5, 92.0]) {
      addCyl(vmW13Bronze, 0.05, 0.08, 2.65, 4, side * 78.2, getVietnamHeritageHeight(side * 78.2, lz) + 1.20, lz);
    }
    for (const cz2 of [78.0, 84.0, 90.0]) {
      addCyl(vmW13Stone, 0.13, 0.16, 0.66, 4, side * 82.2, getVietnamHeritageHeight(side * 82.2, cz2) + 0.33, cz2);
    }
    // Round 6 Focal Upgrade: Twin Trụ Biểu Văn Miếu scholar ceremonial pillars with gilded lotus finials framing Hồ Văn approach
    const tbX = side * 74.5;
    const tbZ = 72.0;
    const tbY = getVietnamHeritageHeight(tbX, tbZ);
    addBox(vmW13Stone, 1.15, 0.55, 1.15, tbX, tbY + 0.28, tbZ);
    addBox(vmW13Brick, 0.68, 3.65, 0.68, tbX, tbY + 2.38, tbZ);
    addBox(vmW13Crimson, 0.88, 0.28, 0.88, tbX, tbY + 4.25, tbZ);
    addBox(vmW13Gold, 0.42, 0.58, 0.42, tbX, tbY + 4.68, tbZ);
    addBox(vmW13Stone, 0.36, 0.45, 5.2, tbX, tbY + 0.22, tbZ + 3.2);

    // 4600. Far-North Outer-Rim Flank Lanterns & Benches #5 (±90.0, -56..-64)
    for (const lz of [-56.0, -64.0]) {
      const ly13 = getVietnamHeritageHeight(side * 90.0, lz);
      addBox(vmW13Stone, 0.38, 0.96, 0.38, side * 90.0, ly13 + 0.48, lz);
      addBox(vmW13Roof, 0.52, 0.16, 0.52, side * 90.0, ly13 + 1.04, lz);
    }
    addBox(vmW13Stone, 0.48, 0.42, 1.55, side * 90.0, getVietnamHeritageHeight(side * 90.0, -60.0) + 0.21, -60.0);
  }

  // 4581-4599. Far-North Quốc Tử Giám Imperial Academy Outer Ceremonial Esplanade #5 (0, -127.5)
  const ng13Y = getVietnamHeritageHeight(0, -127.5);
  addBox(vmW13Brick, 0.68, 3.05, 0.68, -2.0, ng13Y + 1.52, -127.5);
  addBox(vmW13Brick, 0.68, 3.05, 0.68, 2.0, ng13Y + 1.52, -127.5);
  addBox(vmW13Roof, 5.4, 0.34, 1.85, 0, ng13Y + 3.16, -127.5);
  addBox(vmW13Gold, 1.85, 0.46, 0.14, 0, ng13Y + 2.75, -127.15);
  addBox(vmW13Stone, 28.0, 0.08, 0.26, 0, ng13Y + 0.04, -129.2);
  const d13Y = getVietnamHeritageHeight(-17.5, -126.5);
  addBox(vmW13Wood, 1.45, 0.95, 0.85, -17.5, d13Y + 0.48, -126.5);
  addCyl(vmW13Crimson, 0.42, 0.42, 0.78, 5, -17.5, d13Y + 1.25, -126.5);
  const b13Y = getVietnamHeritageHeight(17.5, -126.5);
  addBox(vmW13Wood, 0.14, 2.15, 0.14, 16.8, b13Y + 0.95, -126.5);
  addBox(vmW13Wood, 0.14, 2.15, 0.14, 18.2, b13Y + 0.95, -126.5);
  addBox(vmW13Wood, 1.75, 0.16, 0.16, 17.5, b13Y + 2.08, -126.5);
  addCyl(vmW13Bronze, 0.24, 0.34, 0.62, 5, 17.5, b13Y + 1.48, -126.5);
  addCyl(vmW13Stone, 0.50, 0.32, 0.62, 4, 90.0, getVietnamHeritageHeight(90.0, -52.5) + 0.31, -52.5);
  addBox(vmW13Stone, 0.95, 1.55, 0.24, -19.5, getVietnamHeritageHeight(-19.5, -125.8) + 0.78, -125.8);
  addBox(vmW13Gold, 0.65, 0.36, 0.08, -19.5, getVietnamHeritageHeight(-19.5, -125.8) + 1.15, -125.65);
  for (const side of [-1, 1]) {
    addCyl(vmW13Bronze, 0.32, 0.24, 0.68, 4, side * 3.8, getVietnamHeritageHeight(side * 3.8, -126.5) + 0.34, -126.5);
    addBox(vmW13Stone, 0.88, 1.45, 0.22, side * 8.5, getVietnamHeritageHeight(side * 8.5, -126.8) + 0.72, -126.8);
    addBox(vmW13Brick, 2.0, 0.34, 1.15, side * 14.0, getVietnamHeritageHeight(side * 14.0, -126.2) + 0.17, -126.2);
    addCyl(vmW13Brick, 0.24, 0.28, 0.50, 4, side * 2.4, getVietnamHeritageHeight(side * 2.4, -126.0) + 0.25, -126.0);
    for (const lx of [5.5, 11.5]) {
      const ly13 = getVietnamHeritageHeight(side * lx, -126.5);
      addBox(vmW13Stone, 0.38, 0.96, 0.38, side * lx, ly13 + 0.48, -126.5);
      addBox(vmW13Roof, 0.52, 0.16, 0.52, side * lx, ly13 + 1.04, -126.5);
    }
    for (const bx of [7.0, 14.0]) {
      addBox(vmW13Stone, 1.55, 0.42, 0.48, side * bx, getVietnamHeritageHeight(side * bx, -128.5) + 0.21, -128.5);
    }
    for (const fx of [11.5, 19.5]) {
      const fy13 = getVietnamHeritageHeight(side * fx, -128.5);
      addCyl(vmW13Crimson, 0.04, 0.05, 3.6, 4, side * fx, fy13 + 1.65, -128.5);
      addBox(vmW13Gold, 0.05, 1.05, 0.46, side * fx, fy13 + 2.95, -128.15);
    }
  }
  for (let i = 0; i < 6; i++) {
    const bx = -18.0 + i * 7.2;
    addCyl(vmW13Stone, 0.13, 0.16, 0.66, 4, bx, getVietnamHeritageHeight(bx, -129.8) + 0.33, -129.8);
  }

  // =================================================================================================
  // WAVE 20 REAL-PHOTO VISUAL QC ARCHITECTURAL UPGRADE (castShadow = false, 0 new materials)
  // Targets: Khuê Văn Các upper eaves/platform, Giếng Thiên Quang spouts/curbs, Nhà Bia Tiến Sĩ
  // eave brackets & hip ridges, Đại Trung Môn tie-beams/soffit/steps, Đại Thành Môn steps/hip ridges.
  // =================================================================================================
  const vmW20Stone: THREE.BufferGeometry[] = [];
  const vmW20Plaster: THREE.BufferGeometry[] = [];
  const vmW20Crimson: THREE.BufferGeometry[] = [];
  const vmW20Wood: THREE.BufferGeometry[] = [];
  const vmW20Gold: THREE.BufferGeometry[] = [];

  // 1. Khuê Văn Các Real-Photo Upgrades: Bát Tràng platform top apron, carved step cheek curbs,
  //    cổ diêm clerestory collar trim, upper-roof exposed rafter tails & upper corner brackets
  addBox(batTrangParts, 6.62, 0.04, 6.62, 0, plinthTop + 0.01, 0);
  for (const dirZ of [-1, 1]) {
    for (const side of [-1, 1]) {
      addBox(vmW20Stone, 0.24, 0.42, 0.96, side * 1.82, courtY + 0.21, dirZ * 3.74);
    }
    // Wooden threshold sills (`ngưỡng cửa`) spanning between the 4 square lower piers
    addBox(vmW20Wood, 3.84, 0.08, 0.18, 0, plinthTop + 0.05, dirZ * 2.44);
    addBox(vmW20Wood, 0.18, 0.08, 3.84, dirZ * 2.44, plinthTop + 0.05, 0);
  }
  // Cổ diêm clerestory recessed frame molding on all 4 sides
  const coDiemY = roof1Y + r1H + 0.24;
  for (const s of [-1, 1]) {
    addBox(vmW20Gold, 4.10, 0.05, 0.05, 0, coDiemY + 0.12, s * 2.21);
    addBox(vmW20Gold, 4.10, 0.05, 0.05, 0, coDiemY - 0.12, s * 2.21);
    addBox(vmW20Gold, 0.05, 0.05, 4.10, s * 2.21, coDiemY + 0.12, 0);
    addBox(vmW20Gold, 0.05, 0.05, 4.10, s * 2.21, coDiemY - 0.12, 0);
  }
  // Upper 4-roof (`roof2`) exposed dark-ironwood eave rafter tails (`rui`) & 4 corner brackets (`bẩy góc`)
  for (let ri = -4; ri <= 4; ri++) {
    const rOff = ri * 0.46;
    for (const s of [-1, 1]) {
      addBox(vmW20Wood, 0.05, 0.065, 0.72, rOff, roof2Y + 0.12, s * 2.24, 0, s * 0.36, 0);
      addBox(vmW20Wood, 0.72, 0.065, 0.05, s * 2.34, roof2Y + 0.12, rOff, 0, 0, -s * 0.36);
    }
  }
  for (const [ox, oz] of [
    [-2.08, -2.08],
    [2.08, -2.08],
    [-2.08, 2.08],
    [2.08, 2.08]
  ]) {
    addBox(vmW20Crimson, 0.14, 0.24, 0.56, ox, roof2Y - 0.06, oz, Math.atan2(ox, oz));
  }

  // 2. Giếng Thiên Quang Real-Photo Upgrades: 4 carved inner-corner stone overflow spouts + N/S promenade threshold curbs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(vmW20Stone, 0.32, 0.14, 0.32, wellCx + sx * (wellHalf - 0.32), wellY - 0.16, wellCz + sz * (wellHalf - 0.32), Math.PI * 0.25);
    }
    addBox(vmW20Stone, wellHalf * 2 + 1.2, 0.10, 0.36, wellCx, wellY + 0.06, wellCz + sx * (wellHalf + 0.48));
    addBox(vmW20Stone, 0.36, 0.10, wellHalf * 2 + 1.2, wellCx + sx * (wellHalf + 0.48), wellY + 0.06, wellCz);
  }

  // 3. Hai Nhà Bia Tiến Sĩ Real-Photo Upgrades: 24 exterior `bẩy hiên` eave brackets, 8 roof hip-ridge ribs + corner `đầu đao`, stepped dais base moldings
  for (const side of [-1, 1]) {
    const sx = side * 21.5;
    const sz = -24.0;
    const sy = getVietnamHeritageHeight(sx, sz);
    const eaveY = sy + 0.48 + 3.05;
    // 12 exterior `bẩy hiên` carved ironwood eave brackets per pavilion
    for (const ox of [-2.42, 2.42]) {
      const dirX = Math.sign(ox);
      for (let rz = 0; rz < 6; rz++) {
        const czCol = sz - 9.6 + rz * 3.84;
        addBox(vmW20Wood, 0.72, 0.14, 0.12, sx + ox + dirX * 0.32, eaveY - 0.22, czCol, 0, 0, -dirX * 0.32);
      }
    }
    // 4 hip-ridge lime-mortar ribs (`bờ chảy`) & upturned corner `đầu đao` tips on each Nhà Bia roof
    for (const rx of [-1, 1]) {
      for (const rz of [-1, 1]) {
        const dxHip = rx * (4.05 - 0.14);
        const dzHip = rz * (11.95 - 9.30);
        const dyHip = 2.02;
        const hipLen = Math.hypot(dxHip, dyHip, dzHip);
        const midX = sx + rx * (4.05 + 0.14) * 0.5;
        const midZ = sz + rz * (11.95 + 9.30) * 0.5;
        const midY = eaveY + 0.90;
        const yaw = Math.atan2(dxHip, dzHip);
        const pitch = Math.atan2(dyHip, Math.hypot(dxHip, dzHip));
        addBox(vmW20Plaster, 0.14, 0.14, hipLen, midX, midY, midZ, yaw, -pitch, 0);
        addBox(vmW20Plaster, 0.14, 0.34, 0.42, sx + rx * 4.08, eaveY + 0.16, sz + rz * 11.98, yaw, -0.45, 0);
      }
    }
    // Stepped stone dais base curb molding under both turtle-stele rows
    for (const colIdx of [0, 1]) {
      const daisX = sx + (colIdx === 0 ? -1.20 : 1.20);
      addBox(vmW20Stone, 1.92, 0.08, 18.6, daisX, sy + 0.49, sz);
    }
  }

  // 4. Đại Trung Môn (`z = 44.5`) & Thành Đức / Đạt Tài Side Gates Real-Photo Upgrades:
  //    Crimson structural tie-beams, dark-ironwood ceiling soffit, outer bay gable walls, N/S steps with cheek curbs, hip ridges & side-gate plinths/ridges
  for (const pz of [-2.1, 2.1]) {
    addBox(vmW20Crimson, 9.6, 0.24, 0.22, 0, dtmExpY + 3.68, dtmExpZ + pz);
  }
  for (const px of [-4.6, -1.8, 1.8, 4.6]) {
    addBox(vmW20Crimson, 0.20, 0.22, 4.4, px, dtmExpY + 3.68, dtmExpZ);
  }
  addBox(vmW20Wood, 9.4, 0.12, 4.4, 0, dtmExpY + 3.76, dtmExpZ);
  for (const side of [-1, 1]) {
    addBox(vmW20Plaster, 0.34, 3.38, 4.2, side * 4.72, dtmExpY + 2.06, dtmExpZ);
    // 2-riser South & North entry steps with carved stone cheek curbs (`thành bậc`)
    addBox(vmW20Stone, 4.0, 0.20, 0.56, 0, dtmExpY + 0.28, dtmExpZ + side * 3.16);
    for (const sx of [-2.12, 2.12]) {
      addBox(vmW20Stone, 0.26, 0.44, 1.15, sx, dtmExpY + 0.22, dtmExpZ + side * 3.35);
    }
    // Thành Đức & Đạt Tài stone plinths & lime-mortar ridge beams
    const sgX = side * 12.5;
    addBox(vmW20Stone, 4.6, 0.26, 1.12, sgX, dtmExpY + 0.13, dtmExpZ);
    addBox(vmW20Plaster, 1.95, 0.18, 0.24, sgX, dtmExpY + 3.86, dtmExpZ);
  }
  // 4 hip-ridge lime-mortar ribs on Đại Trung Môn lower roof
  for (const rx of [-1, 1]) {
    for (const rz of [-1, 1]) {
      const dxHip = rx * (6.25 - 4.15);
      const dzHip = rz * (3.75 - 1.88);
      const hipLen = Math.hypot(dxHip, 1.44, dzHip);
      const yaw = Math.atan2(dxHip, dzHip);
      const pitch = Math.atan2(1.44, Math.hypot(dxHip, dzHip));
      addBox(vmW20Plaster, 0.14, 0.14, hipLen, rx * 5.20, dtmExpY + 4.54, dtmExpZ + rz * 2.82, yaw, -pitch, 0);
    }
  }

  // 5. Đại Thành Môn (`z = -37.2`) Real-Photo Upgrades: North entry steps, N/S stone cheek curbs, 4 roof hip-ridge ribs + `đầu đao` & corner eave brackets
  addBox(vmW20Stone, 4.6, 0.24, 1.25, 0, dtmY + 0.12, dtmZ - 2.95);
  addBox(vmW20Stone, 4.6, 0.20, 0.62, 0, dtmY + 0.28, dtmZ - 2.65);
  for (const dirZ of [-1, 1]) {
    for (const sx of [-2.42, 2.42]) {
      addBox(vmW20Stone, 0.28, 0.46, 1.25, sx, dtmY + 0.23, dtmZ + dirZ * 2.85);
    }
  }
  for (const rx of [-1, 1]) {
    for (const rz of [-1, 1]) {
      const dxHip = rx * (8.15 - 4.78);
      const dzHip = rz * (3.76 - 0.16);
      const hipLen = Math.hypot(dxHip, 2.20, dzHip);
      const yaw = Math.atan2(dxHip, dzHip);
      const pitch = Math.atan2(2.20, Math.hypot(dxHip, dzHip));
      addBox(vmW20Plaster, 0.15, 0.15, hipLen, rx * 6.46, dtmY + 5.14, dtmZ + rz * 1.96, yaw, -pitch, 0);
      addBox(vmW20Plaster, 0.15, 0.34, 0.44, rx * 8.18, dtmY + 4.30, dtmZ + rz * 3.78, yaw, -0.45, 0);
      addBox(vmW20Crimson, 0.16, 0.24, 0.62, rx * 6.0, dtmY + 3.78, dtmZ + rz * 1.75, Math.atan2(rx, rz));
    }
  }

  // =================================================================================================
  // WAVE 25 REAL-PHOTO VISUAL QC UPGRADE (castShadow = false, 0 new materials, unique w25* locals)
  // Targets: Văn Miếu Môn (Tứ Trụ & Bia Hạ Mã) + Nhà Thái Học (Lầu Chuông Bích Ung & Lầu Trống Sấm).
  // =================================================================================================
  const w25Stone: THREE.BufferGeometry[] = [];
  const w25Plaster: THREE.BufferGeometry[] = [];
  const w25Crimson: THREE.BufferGeometry[] = [];
  const w25Wood: THREE.BufferGeometry[] = [];
  const w25Roof: THREE.BufferGeometry[] = [];
  const w25Gold: THREE.BufferGeometry[] = [];
  const w25Bronze: THREE.BufferGeometry[] = [];
  const w25BatTrang: THREE.BufferGeometry[] = [];

  // 1. Văn Miếu Môn: Tứ Trụ (z = 62.5) & Bia Hạ Mã (x = ±11.2, z = 68.5) Real-Photo Micro-Details
  for (const w25Side of [-1, 1]) {
    const w25InX = w25Side * 4.6;
    const w25OutX = w25Side * 9.2;
    const w25WallX = w25Side * 6.9;

    // Outer Tứ Trụ stepped stone plinth collar (matching inner lotus collar)
    addBox(w25Stone, 1.44, 0.16, 1.44, w25OutX, vmmY + 0.54, vmmZ);

    // Iconic *Ô Lồng Đèn* (carved lantern-box neck chambers) directly beneath all 4 Tứ Trụ capitals
    addBox(w25Plaster, 1.22, 0.08, 1.22, w25InX, vmmY + 5.36, vmmZ);
    addBox(w25Plaster, 1.22, 0.08, 1.22, w25InX, vmmY + 5.84, vmmZ);
    addBox(w25Gold, 1.09, 0.30, 1.09, w25InX, vmmY + 5.60, vmmZ);
    for (const w25Mx of [-0.50, 0.50]) {
      for (const w25Mz of [-0.50, 0.50]) {
        addBox(w25Plaster, 0.14, 0.44, 0.14, w25InX + w25Mx, vmmY + 5.60, vmmZ + w25Mz);
      }
    }
    addBox(w25Plaster, 1.04, 0.07, 1.04, w25OutX, vmmY + 4.02, vmmZ);
    addBox(w25Plaster, 1.04, 0.07, 1.04, w25OutX, vmmY + 4.44, vmmZ);
    addBox(w25Gold, 0.91, 0.26, 0.91, w25OutX, vmmY + 4.23, vmmZ);
    for (const w25Mx of [-0.42, 0.42]) {
      for (const w25Mz of [-0.42, 0.42]) {
        addBox(w25Plaster, 0.12, 0.38, 0.12, w25OutX + w25Mx, vmmY + 4.23, vmmZ + w25Mz);
      }
    }

    // South-facing (+Z) recessed *Câu Đối* vertical couplet frames & gilded calligraphy strips (cleanly below lantern at y+3.85)
    addBox(w25Crimson, 0.48, 2.18, 0.05, w25InX, vmmY + 2.35, vmmZ + 0.545);
    addBox(w25Gold, 0.36, 2.04, 0.06, w25InX, vmmY + 2.35, vmmZ + 0.55);
    addBox(w25Crimson, 0.42, 2.12, 0.05, w25OutX, vmmY + 2.35, vmmZ + 0.455);
    addBox(w25Gold, 0.30, 1.98, 0.06, w25OutX, vmmY + 2.35, vmmZ + 0.46);

    // Connecting wing-wall grounded stone plinth curb & curved wing-roof ridge beam with upturned crests
    addBox(w25Stone, 3.84, 0.28, 0.58, w25WallX, vmmY + 0.14, vmmZ);
    addBox(w25Plaster, 3.28, 0.16, 0.20, w25WallX, vmmY + 3.82, vmmZ);
    for (const w25End of [-1, 1]) {
      addBox(w25Plaster, 0.22, 0.24, 0.18, w25WallX + w25End * 1.66, vmmY + 3.92, vmmZ, 0, 0, -w25End * 0.32);
    }

    // Bia Hạ Mã (1771 Lê Dynasty Dismounting Steles at ±11.2, 68.5): stepped base, mortise collar, open-air protective shelter & incense bowl
    const w25HmX = w25Side * 11.2;
    const w25HmZ = 68.5;
    const w25HmY = getVietnamHeritageHeight(w25HmX, w25HmZ);
    addBox(w25Stone, 1.54, 0.16, 1.08, w25HmX, w25HmY + 0.08, w25HmZ);
    addBox(w25Stone, 0.94, 0.14, 0.44, w25HmX, w25HmY + 0.48, w25HmZ);
    for (const w25Px of [-0.58, 0.58]) {
      for (const w25Pz of [-0.36, 0.36]) {
        addBox(w25Plaster, 0.14, 2.26, 0.14, w25HmX + w25Px, w25HmY + 1.41, w25HmZ + w25Pz);
      }
    }
    for (const w25Pz of [-0.36, 0.36]) {
      addBox(w25Crimson, 1.24, 0.12, 0.12, w25HmX, w25HmY + 2.42, w25HmZ + w25Pz);
    }
    addBox(w25Roof, 1.62, 0.22, 1.12, w25HmX, w25HmY + 2.58, w25HmZ);
    addBox(w25Plaster, 1.44, 0.16, 0.22, w25HmX, w25HmY + 2.74, w25HmZ);
    addBox(w25Gold, 0.56, 1.18, 0.04, w25HmX, w25HmY + 1.28, w25HmZ + 0.13);
    addCyl(w25Bronze, 0.11, 0.08, 0.14, 6, w25HmX, w25HmY + 0.49, w25HmZ + 0.34);

    // 2. Nhà Thái Học: Lầu Trống Sấm (+22.5, -46.0) & Lầu Chuông Bích Ung (-22.5, -46.0) Real-Photo Micro-Details
    const w25ThX = w25Side * 22.5;
    const w25ThZ = -46.0;
    const w25ThY = getVietnamHeritageHeight(w25ThX, w25ThZ);

    // Bát Tràng terracotta floor apron + 4 carved *chân tảng đá* column plinths
    addBox(w25BatTrang, 4.96, 0.05, 4.96, w25ThX, w25ThY + 0.56, w25ThZ);
    for (const w25Cx of [-1.95, 1.95]) {
      for (const w25Cz of [-1.95, 1.95]) {
        addBox(w25Stone, 0.50, 0.14, 0.50, w25ThX + w25Cx, w25ThY + 0.62, w25ThZ + w25Cz);
        addCyl(w25Plaster, 0.20, 0.24, 0.14, 6, w25ThX + w25Cx, w25ThY + 0.76, w25ThZ + w25Cz);
      }
    }

    // Complete 3-side perimeter balustrade (North, West, East — matching South rail at -44.0) + corner newel caps + South stair cheek curbs
    addBox(w25Wood, 4.1, 0.72, 0.12, w25ThX, w25ThY + 0.92, w25ThZ - 2.0);
    for (const w25RailSide of [-1, 1]) {
      addBox(w25Wood, 0.12, 0.72, 4.1, w25ThX + w25RailSide * 2.0, w25ThY + 0.92, w25ThZ);
      addBox(w25Stone, 0.24, 0.44, 1.32, w25ThX + w25RailSide * 1.40, w25ThY + 0.22, w25ThZ + 3.0);
      for (const w25Nz of [-2.0, 2.0]) {
        addBox(w25Stone, 0.22, 0.14, 0.22, w25ThX + w25RailSide * 2.0, w25ThY + 1.32, w25ThZ + w25Nz);
      }
    }

    // Recessed *Cổ Diêm* clerestory collar bridging thRoof1 & thRoof2 + gold cornice moldings
    addBox(w25Crimson, 3.08, 0.36, 3.08, w25ThX, w25ThY + 6.08, w25ThZ);
    for (const w25Cs of [-1, 1]) {
      addBox(w25Gold, 3.16, 0.06, 0.06, w25ThX, w25ThY + 6.20, w25ThZ + w25Cs * 1.56);
      addBox(w25Gold, 0.06, 0.06, 3.16, w25ThX + w25Cs * 1.56, w25ThY + 6.20, w25ThZ);
    }

    // Diagonal *Bẩy Góc* eave brackets, 8 mossy lime-mortar hip ridges (*Bờ Chảy*) + 4 lower *Đầu Đao* corner crests
    for (const w25Rx of [-1, 1]) {
      for (const w25Rz of [-1, 1]) {
        const w25DiagYaw = Math.atan2(w25Rx, w25Rz);
        addBox(w25Crimson, 0.16, 0.24, 0.68, w25ThX + w25Rx * 1.95, w25ThY + 4.48, w25ThZ + w25Rz * 1.95, w25DiagYaw);
        // Lower roof hip ridge (6.2 -> 3.2, h = 1.45) + upturned corner *đầu đao*
        const w25L1 = Math.hypot(1.50, 1.45, 1.50);
        const w25P1 = Math.atan2(1.45, Math.hypot(1.50, 1.50));
        addBox(w25Plaster, 0.14, 0.14, w25L1, w25ThX + w25Rx * 2.35, w25ThY + 5.52, w25ThZ + w25Rz * 2.35, w25DiagYaw, -w25P1, 0);
        addBox(w25Plaster, 0.14, 0.32, 0.40, w25ThX + w25Rx * 3.12, w25ThY + 5.04, w25ThZ + w25Rz * 3.12, w25DiagYaw, -0.46, 0);
        // Upper roof hip ridge (3.8 -> 0.6, h = 1.35)
        const w25L2 = Math.hypot(1.60, 1.35, 1.60);
        const w25P2 = Math.atan2(1.35, Math.hypot(1.60, 1.60));
        addBox(w25Plaster, 0.13, 0.13, w25L2, w25ThX + w25Rx * 1.10, w25ThY + 6.82, w25ThZ + w25Rz * 1.10, w25DiagYaw, -w25P2, 0);
      }
    }
    // Central turned *Hồ Lô* lotus gourd apex roof finial (w25ThY + 7.47..8.14)
    addCyl(w25Plaster, 0.22, 0.34, 0.18, 6, w25ThX, w25ThY + 7.54, w25ThZ);
    addCyl(w25Gold, 0.16, 0.18, 0.24, 6, w25ThX, w25ThY + 7.74, w25ThZ);
    const w25FinialTip = new THREE.ConeGeometry(0.11, 0.34, 6);
    w25FinialTip.translate(w25ThX, w25ThY + 8.02, w25ThZ);
    w25Gold.push(w25FinialTip);

    if (w25Side < 0) {
      // Lầu Chuông Bích Ung: carved dragon-head timber suspension crossbeam (*Xà Treo Chuông Đầu Rồng*) + bronze yoke
      addBox(w25Crimson, 4.15, 0.24, 0.24, w25ThX, w25ThY + 4.38, w25ThZ);
      for (const w25End of [-1, 1]) {
        addBox(w25Gold, 0.32, 0.28, 0.26, w25ThX + w25End * 2.18, w25ThY + 4.40, w25ThZ);
        addBox(w25Wood, 0.14, 0.62, 0.14, w25ThX + w25End * 1.72, w25ThY + 4.14, w25ThZ, 0, 0, w25End * 0.55);
      }
      addBox(w25Bronze, 0.14, 0.72, 0.14, w25ThX, w25ThY + 4.02, w25ThZ);
    } else {
      // Lầu Trống Sấm: authentic Đọi Tam stretched cream buffalo-hide drumheads, gilded brass tack hoops & cradle braces
      for (const w25End of [-1, 1]) {
        addCyl(w25Plaster, 0.78, 0.78, 0.04, 8, w25ThX + w25End * 0.635, w25ThY + 2.55, w25ThZ, 0, 0, Math.PI * 0.5);
        addCyl(w25Gold, 0.84, 0.84, 0.08, 8, w25ThX + w25End * 0.58, w25ThY + 2.55, w25ThZ, 0, 0, Math.PI * 0.5);
        addBox(w25Gold, 0.10, 0.26, 1.18, w25ThX + w25End * 0.48, w25ThY + 1.82, w25ThZ);
      }
    }
  }

  // =================================================================================================
  // SECTION 8: CLEAN BATCHED MERGE & SHADOW BUDGET HYGIENE
  // =================================================================================================
  const addMerged = (
    parts: THREE.BufferGeometry[],
    mat: THREE.Material,
    castShadow: boolean,
    receiveShadow: boolean,
    worldUvScale?: number
  ) => {
    if (parts.length === 0) return;
    let geo = mergeNormalized(parts);
    if (worldUvScale) geo = applyWorldBoxUV(geo, worldUvScale);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
  };

  // Pack all 5 high-relief geometry buckets into ONE `vanMieuReliefAtlasMat` (2048×2048 albedo + Sobel normal!)
  const reliefAtlasParts: THREE.BufferGeometry[] = [
    ...kvcPierReliefParts.map((g) => remapReliefUv(g, 'kvcPierRelief')),
    ...kvcFriezeParts.map((g) => remapReliefUv(g, 'kvcCarvedFrieze')),
    ...ngoiChieuParts.map((g) => remapReliefUv(g, 'ngoiChieu')),
    ...steleFaceParts.map((g) => remapReliefUv(g, 'doctorsStele')),
    ...carapaceParts.map((g) => remapReliefUv(g, 'tortoiseCarapace'))
  ];
  // Pack Confucius hero geometry directly into `vanMieuCalligraphyMat` (fog: false, warm temple glow!)
  calligraphyAtlasParts.push(...confuciusHeroParts);
  // Pack dark rubbed glossy tortoise crown into vertex-colored `solidColorParts` (0 extra materials!)
  for (const ch of polishedHeadParts) {
    solidColorParts.push(colorizeGeo(ch, '#282c30'));
  }

  addMerged(stoneParts, stoneMat, true, true, 2.0);
  addMerged(wellPlasterParts, wellPlasterMat, true, true, 2.2);
  addMerged(kvcCrimsonParts, vm.kvcWeatheredCrimsonMat, true, true, 1.8);
  addMerged(kvcRoofParts, vm.kvcAgedTerracottaMat, true, true);
  addMerged(ancientBrickParts, ancientBrickMat, true, true, 2.2);
  addMerged(ironwoodParts, ironwoodMat, true, true, 2.4);
  addMerged(batTrangParts, batTrangMat, false, true, 1.35);
  addMerged(greenCeramicParts, jadeCeramicMat, false, true);
  addMerged(steleLimestoneParts, steleLimestoneMat, false, true, 2.6);
  addMerged(reliefAtlasParts, vm.vanMieuReliefAtlasMat, false, true);
  addMerged(sanctuaryCrimsonParts, vm.sanctuaryCrimsonLacquerMat, false, true, 1.8);
  addMerged(sanctuaryGoldParts, vm.sanctuaryCarvedGoldMat, false, false, 1.2);
  addMerged(calligraphyAtlasParts, vm.vanMieuCalligraphyMat, false, true);
  addMerged(bronzeParts, bronzeMat, false, true);
  addMerged(goldParts, goldMat, false, false);

  // Wave 2 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW2Stone, stoneMat, false, true, 2.0);
  addMerged(vmW2Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW2Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW2Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW2Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW2Bronze, bronzeMat, false, true);
  addMerged(vmW2Gold, goldMat, false, false);

  // Wave 3 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW3Stone, stoneMat, false, true, 2.0);
  addMerged(vmW3Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW3Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW3Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW3Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW3Bronze, bronzeMat, false, true);
  addMerged(vmW3Gold, goldMat, false, false);

  // Wave 4 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW4Stone, stoneMat, false, true, 2.0);
  addMerged(vmW4Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW4Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW4Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW4Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW4Bronze, bronzeMat, false, true);
  addMerged(vmW4Gold, goldMat, false, false);

  // Wave 5 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW5Stone, stoneMat, false, true, 2.0);
  addMerged(vmW5Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW5Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW5Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW5Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW5Bronze, bronzeMat, false, true);
  addMerged(vmW5Gold, goldMat, false, false);

  // Wave 6 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW6Stone, stoneMat, false, true, 2.0);
  addMerged(vmW6Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW6Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW6Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW6Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW6Bronze, bronzeMat, false, true);
  addMerged(vmW6Gold, goldMat, false, false);

  // Wave 7 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW7Stone, stoneMat, false, true, 2.0);
  addMerged(vmW7Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW7Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW7Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW7Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW7Bronze, bronzeMat, false, true);
  addMerged(vmW7Gold, goldMat, false, false);

  // Wave 8 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW8Stone, stoneMat, false, true, 2.0);
  addMerged(vmW8Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW8Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW8Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW8Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW8Bronze, bronzeMat, false, true);
  addMerged(vmW8Gold, goldMat, false, false);

  // Wave 9 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW9Stone, stoneMat, false, true, 2.0);
  addMerged(vmW9Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW9Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW9Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW9Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW9Bronze, bronzeMat, false, true);
  addMerged(vmW9Gold, goldMat, false, false);

  // Wave 10 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW10Stone, stoneMat, false, true, 2.0);
  addMerged(vmW10Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW10Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW10Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW10Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW10Bronze, bronzeMat, false, true);
  addMerged(vmW10Gold, goldMat, false, false);

  // Wave 11 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW11Stone, stoneMat, false, true, 2.0);
  addMerged(vmW11Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW11Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW11Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW11Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW11Bronze, bronzeMat, false, true);
  addMerged(vmW11Gold, goldMat, false, false);

  // Wave 12 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW12Stone, stoneMat, false, true, 2.0);
  addMerged(vmW12Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW12Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW12Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW12Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW12Bronze, bronzeMat, false, true);
  addMerged(vmW12Gold, goldMat, false, false);

  // Wave 13 batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW13Stone, stoneMat, false, true, 2.0);
  addMerged(vmW13Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW13Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW13Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(vmW13Brick, ancientBrickMat, false, true, 2.2);
  addMerged(vmW13Bronze, bronzeMat, false, true);
  addMerged(vmW13Gold, goldMat, false, false);

  // Wave 20 Real-Photo QC batched meshes (castShadow = false, 0 new materials)
  addMerged(vmW20Stone, stoneMat, false, true, 2.0);
  addMerged(vmW20Plaster, wellPlasterMat, false, true, 2.2);
  addMerged(vmW20Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(vmW20Wood, ironwoodMat, false, true, 2.4);
  addMerged(vmW20Gold, goldMat, false, false);

  // Wave 25 Real-Photo QC batched meshes (castShadow = false, 0 new materials)
  addMerged(w25Stone, stoneMat, false, true, 2.0);
  addMerged(w25Plaster, wellPlasterMat, false, true, 2.2);
  addMerged(w25Crimson, vm.kvcWeatheredCrimsonMat, false, true, 1.8);
  addMerged(w25Wood, ironwoodMat, false, true, 2.4);
  addMerged(w25Roof, vm.kvcAgedTerracottaMat, false, true);
  addMerged(w25Gold, goldMat, false, false);
  addMerged(w25Bronze, bronzeMat, false, true);
  addMerged(w25BatTrang, batTrangMat, false, true, 1.35);

  // Vertex-colored solid props (matches canonical roughness: 0.78, DoubleSide so MaterialLibrary deduplicates it!)
  if (solidColorParts.length > 0) {
    const solidMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      side: THREE.DoubleSide
    });
    extraMaterials.push(solidMat);
    addMerged(solidColorParts, solidMat, false, true);
  }

  // Alpha-tested leaf-atlas ancient Hanoi trees, bonsai & `cỏ mạch môn` hedges (matches canonical leafAtlas material!)
  if (foliageCardParts.length > 0) {
    const folMat = new THREE.MeshStandardMaterial({
      map: leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    extraMaterials.push(folMat);
    addMerged(foliageCardParts, folMat, false, true);
  }

  if (lanternSilkParts.length > 0) {
    const lanternSilkMesh = new THREE.Mesh(mergeNormalized(lanternSilkParts), lanternSilkMaterial);
    lanternSilkMesh.name = 'VietnameseSilkLanterns';
    group.add(lanternSilkMesh);
  }
  if (lanternCoreParts.length > 0) {
    const lanternCoreMesh = new THREE.Mesh(mergeNormalized(lanternCoreParts), lanternCoreMaterial);
    lanternCoreMesh.name = 'VietnameseLanternCores';
    group.add(lanternCoreMesh);
  }

  tagMotifIds(group, [
    'HV-NEW-MB-01', 'HV-B04', 'HV-I01', 'HV-I02', 'HV-I03', 'HV-D15',
    'HV-A04', 'HV-A06', 'HV-D01', 'HV-D02', 'HV-D06', 'HV-D10', 'HV-D11', 'HV-D12',
    'HV-C02', 'HV-C07', 'HV-C08', 'HV-C13', 'HV-B05', 'HV-B06', 'HV-E06', 'HV-E07',
    'HV-J04', 'HV-NEW-MB-03', 'HV-NEW-MB-12'
  ]);

  scene.add(group);
  return group;
}
