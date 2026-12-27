import { clamp01 } from '../../framework/math';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  createDongSonBronzeTextures,
  getVietnamHeritageHeight
} from '../../shaders/vietnamHeritageShader';
import {
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBronzeIncenseTripodParts,
  createForegroundLotusFlowerParts,
  createHueImperialHipRoofGeometry,
  createLanternCapGeometry,
  createLanternCoreGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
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
} from '../../textures/vanMieuPbrTextures';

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
 * Helper: Sculpted 3-Tier Stepped Corner Wooden Bracket (`Bẩy Góc / Con Sơn Chồng Rường` - KVC-09)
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

    // Subdivide bay into: [Solid Recessed Panel (34%)] - [Pierced Emerald Tile Aperture (32%)] - [Solid Recessed Panel (34%)]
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
  const forkY = ty + trunkH * 0.86;
  const leanX = (rand() - 0.5) * 0.24 * crownR;
  const leanZ = (rand() - 0.5) * 0.24 * crownR;

  // Flared root-buttressed tapered trunk rising smoothly to the fork
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(tx, ty - 0.12, tz),
    new THREE.Vector3(tx + leanX * 0.45, ty + trunkH * 0.42, tz + leanZ * 0.45),
    new THREE.Vector3(tx + leanX, forkY, tz + leanZ)
  ]);
  const fPhase = rand() * Math.PI * 2;
  woodParts.push(
    createSmoothTaperedTubeGeometry(
      trunkCurve,
      5,
      6,
      (t) => crownR * (0.068 + Math.pow(1.0 - t, 2.2) * 0.088),
      (t, th) => 1.0 + Math.pow(1.0 - t, 2.0) * 0.24 * Math.sin((th + fPhase) * 5.0)
    )
  );

  // Tapered central leader limb continuing seamlessly through the fork into upper crown (ZERO flat-cut cap!)
  const forkOrigin = trunkCurve.getPoint(0.86);
  const leaderTip: [number, number, number] = [tx + leanX * 1.25, ty + height * 0.84, tz + leanZ * 1.25];
  const leaderCurve = new THREE.CatmullRomCurve3([
    forkOrigin.clone(),
    new THREE.Vector3(tx + leanX * 1.1, ty + trunkH + height * 0.16, tz + leanZ * 1.1),
    new THREE.Vector3(leaderTip[0], leaderTip[1], leaderTip[2])
  ]);
  woodParts.push(
    createSmoothTaperedTubeGeometry(leaderCurve, 4, 5, (t) => crownR * (0.065 * (1.0 - t * 0.82)))
  );

  // 4 spreading curved primary boughs emerging smoothly from the fork (+ lower-mid bough anchors for lush Hanoi Muỗm/Đa shade!)
  const boughTips: Array<[number, number, number]> = [leaderTip];
  const midBoughAnchors: Array<[number, number, number]> = [[forkOrigin.x, forkOrigin.y + height * 0.12, forkOrigin.z]];
  for (let b = 0; b < 4; b++) {
    const ang = (b / 4) * Math.PI * 2 + rand() * 0.5;
    const bx = tx + leanX + Math.cos(ang) * crownR * 0.58;
    const bz = tz + leanZ + Math.sin(ang) * crownR * 0.58;
    const by = ty + trunkH + height * (0.22 + rand() * 0.14);
    const midX = (tx + leanX + bx) * 0.5;
    const midY = ty + trunkH + height * 0.10;
    const midZ = (tz + leanZ + bz) * 0.5;
    const curve = new THREE.CatmullRomCurve3([
      forkOrigin.clone(),
      new THREE.Vector3(midX, midY, midZ),
      new THREE.Vector3(bx, by, bz)
    ]);
    woodParts.push(createSmoothTaperedTubeGeometry(curve, 4, 4, (t) => crownR * (0.056 * (1.0 - t * 0.78))));
    boughTips.push([bx, by, bz]);
    midBoughAnchors.push([midX, midY + height * 0.04, midZ]);
  }

  // Dense lush multi-tone emerald foliage cluster cards across all boughs (botanical leaf scale)
  const cDark = new THREE.Color('#1b3b14');
  const cMid = new THREE.Color('#2b5a20');
  const cLit = new THREE.Color('#497f30');
  const tmp = new THREE.Color();
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let bi = 0; bi < boughTips.length; bi++) {
    const [cx, cy, cz] = boughTips[bi];
    const subR = bi === 0 ? crownR * 0.84 : crownR * 0.68;
    const cards = bi === 0 ? 18 : 12;
    for (let k = 0; k < cards; k++) {
      const f = (k + 0.5) / cards;
      const ny = (f - 0.15) * 1.15;
      const rRing = Math.sqrt(Math.max(0.04, 1 - Math.min(0.96, ny * ny)));
      const th = k * golden + rand() * 0.4;
      const nx = Math.cos(th) * rRing;
      const nz = Math.sin(th) * rRing;
      const dist = subR * (0.46 + rand() * 0.48);
      const cw = subR * (0.68 + rand() * 0.30);
      const card = new THREE.PlaneGeometry(cw, cw * 0.86);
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
  // Round 103: Lush inner/lower-crown foliage sprays cloaking bare V-forks on ancient Courtyard Muỗm/Đa trees
  for (let mi = 0; mi < midBoughAnchors.length; mi++) {
    const [mx, my, mz] = midBoughAnchors[mi];
    const mR = crownR * (mi === 0 ? 0.62 : 0.52);
    for (let k = 0; k < 4; k++) {
      const th = (k / 4) * Math.PI * 2 + mi * 0.75 + rand() * 0.35;
      const cw = mR * (0.76 + rand() * 0.24);
      const card = new THREE.PlaneGeometry(cw, cw * 0.82);
      card.rotateX((rand() - 0.5) * 0.85);
      card.rotateY(th + (rand() - 0.5) * 0.9);
      card.rotateZ((rand() - 0.5) * 0.55);
      card.translate(mx + Math.cos(th) * mR * 0.42, my + (rand() - 0.35) * mR * 0.35, mz + Math.sin(th) * mR * 0.42);
      tmp.copy(cDark).lerp(cMid, 0.35 + rand() * 0.45);
      foliageParts.push(colorizeGeo(card, `#${tmp.getHexString()}`));
    }
  }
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

  // Iconic dark glossy rubbed forehead crown cap (`Đầu rùa xoa bóng` - exact Ref 47 signature!)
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

  // 6. Seamless Arched Limestone Stele Monolith (`ExtrudeGeometry`, 6-seg smooth arch - BTS-03)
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

    // Pointed green leaf blade along stem
    const leaf = new THREE.PlaneGeometry(0.042 * scale, 0.14 * scale);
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
 * Builds the complete Museum-Grade Văn Miếu - Quốc Tử Giám Complex (`KhueVanCacComplex`),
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
  // 1:1 Real-Photo Patina: deepen aged vermilion wood lacquer & matte weathered roughness
  vm.kvcWeatheredCrimsonMat.color.multiplyScalar(0.82);
  vm.kvcWeatheredCrimsonMat.roughness = Math.max(vm.kvcWeatheredCrimsonMat.roughness, 0.74);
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

  // Shared dark reflective pond water material (reused across twin foreground lotus basins & Hồ Văn)
  const pondWaterMat = new THREE.MeshPhysicalMaterial({
    color: '#0c2b26',
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.85
  });
  extraMaterials.push(pondWaterMat);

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

  // Stepped promenade tiers & weathered grey granite step curbs (GTQ-29 - zero stark white glare bar!)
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

  // Four Bronze Incense Tripods on crisp carved Thanh Hóa granite tiered plinths + contact AO
  for (const [ux, uz, uScale] of [
    [-5.8, 22.5, 1.05],
    [5.8, 22.5, 1.05],
    [-3.35, 51.4, 0.92],
    [3.35, 51.4, 0.92]
  ] as const) {
    const uy = getVietnamHeritageHeight(ux, uz);
    const tripod = createBronzeIncenseTripodParts(ux, uy, uz, uScale);
    for (const lp of tripod.limestoneParts) lp.dispose();
    // Crisp 3-tier carved Thanh Hóa granite octagonal/square plinth (total height = 0.44 * uScale) + dark contact AO pad
    const aoPad = new THREE.CylinderGeometry(0.84 * uScale, 0.88 * uScale, 0.025, 8);
    aoPad.translate(ux, uy + 0.012, uz);
    solidColorParts.push(colorizeGeo(aoPad, '#222426'));
    addBox(stoneParts, 1.54 * uScale, 0.14 * uScale, 1.54 * uScale, ux, uy + 0.07 * uScale, uz);
    addCyl(stoneParts, 0.65 * uScale, 0.71 * uScale, 0.16 * uScale, 8, ux, uy + 0.22 * uScale, uz);
    addCyl(stoneParts, 0.55 * uScale, 0.59 * uScale, 0.14 * uScale, 8, ux, uy + 0.37 * uScale, uz);
    bronzeParts.push(...tripod.bronzeParts, ...tripod.goldParts);
    incenseSources.push({ x: ux, y: tripod.smokeY, z: uz, scale: uScale * 0.44 });
  }

  // Twin Foreground Lotus Basins at (±9.4, 48.5) - dark reflective pond water + raised stone curbs (0% green turf bleed!)
  const fgRand = mulberry32(771122);
  const lanternPositions: THREE.Vector3[] = [];
  for (const side of [-1, 1]) {
    const bx = side * 9.4;
    const bz = 48.5;
    const by = getVietnamHeritageHeight(bx, bz);
    const maxCornerY = Math.max(
      by,
      getVietnamHeritageHeight(bx - 3.65, bz - 5.3),
      getVietnamHeritageHeight(bx + 3.65, bz - 5.3),
      getVietnamHeritageHeight(bx - 3.65, bz + 5.3),
      getVietnamHeritageHeight(bx + 3.65, bz + 5.3)
    );
    const waterY = Math.max(by + 0.34, maxCornerY + 0.26);
    const curbBaseY = by - 0.14;
    const curbWallH = Math.max(0.42, waterY - curbBaseY + 0.06);
    const copingY = waterY + 0.13;
    exclusionCircles.push({ x: bx, z: bz, r: 6.4 });
    // Dark contact AO skirt around basin exterior
    const aoSkirt = new THREE.BoxGeometry(8.1, 0.025, 11.4);
    aoSkirt.translate(bx, by + 0.015, bz);
    solidColorParts.push(colorizeGeo(aoSkirt, '#181b1d'));
    for (const sz of [-5.3, 5.3]) {
      addBox(stoneParts, 7.8, curbWallH, 0.46, bx, curbBaseY + curbWallH * 0.5, bz + sz);
      addBox(wellPlasterParts, 7.92, 0.14, 0.54, bx, copingY, bz + sz);
    }
    for (const sx of [-3.65, 3.65]) {
      addBox(stoneParts, 0.46, curbWallH, 11.0, bx + sx, curbBaseY + curbWallH * 0.5, bz);
      addBox(wellPlasterParts, 0.54, 0.14, 11.12, bx + sx, copingY, bz);
    }
    for (const sz of [-5.3, 5.3]) {
      for (const sx of [-3.65, 3.65]) {
        const cx = bx + sx;
        const cz = bz + sz;
        const pierH = copingY + 0.28 - curbBaseY;
        addBox(wellPlasterParts, 0.58, pierH, 0.58, cx, curbBaseY + pierH * 0.5, cz);
        wellPlasterParts.push(...createLotusFinialParts(cx, copingY + 0.28, cz, 0.72));
      }
    }
    // Deep dark silt pond liner beneath reflective water surface
    const bedLiner = new THREE.PlaneGeometry(7.0, 10.4);
    bedLiner.rotateX(-Math.PI * 0.5);
    bedLiner.translate(bx, waterY - 0.18, bz);
    solidColorParts.push(colorizeGeo(bedLiner, '#081311'));

    // Dark reflective pond water surface
    const basinWaterGeo = new THREE.PlaneGeometry(7.0, 10.4);
    basinWaterGeo.rotateX(-Math.PI * 0.5);
    const basinWaterMesh = new THREE.Mesh(basinWaterGeo, pondWaterMat);
    basinWaterMesh.position.set(bx, waterY, bz);
    basinWaterMesh.name = `ForegroundLotusBasinWater_${side < 0 ? 'West' : 'East'}`;
    basinWaterMesh.receiveShadow = true;
    group.add(basinWaterMesh);

    for (let k = 0; k < 28; k++) {
      const px = bx + (fgRand() - 0.5) * 5.8;
      const pz = bz + (fgRand() - 0.5) * 9.0;
      const padR = 0.24 + fgRand() * 0.20;
      const pad = createNotchedLotusPadGeometry(padR, 24);
      pad.rotateY(fgRand() * Math.PI * 2);
      pad.translate(px, waterY + 0.018 + fgRand() * 0.03, pz);
      solidColorParts.push(colorizeGeo(pad, k % 2 === 0 ? '#235c2c' : '#307034'));
    }
    for (let f = 0; f < 8; f++) {
      const fx = bx + (fgRand() - 0.5) * 5.4;
      const fz = bz + (fgRand() - 0.5) * 8.6;
      const flower = createForegroundLotusFlowerParts(fx, waterY, fz, 0.16 + fgRand() * 0.24, 0.95 + fgRand() * 0.35, 0.4 + fgRand() * 0.55, fgRand() * Math.PI * 2);
      for (const g of flower.stemParts) solidColorParts.push(colorizeGeo(g, '#2d5e22'));
      for (const g of flower.petalParts) solidColorParts.push(g);
      for (const g of flower.coreParts) solidColorParts.push(g);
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
  // SECTION 2: KHUÊ VĂN CÁC - AUTHENTIC *LẦU VUÔNG 8 MÁI* (KVC-01..KVC-32)
  // =================================================================================================
  // Low authentic 2-step square stone platform (`0.48m` total rise - KVC-01, zero giant pyramid/wave rails!) + contact AO
  const plinthTop = courtY + 0.48;
  const kvcAo = new THREE.BoxGeometry(7.72, 0.022, 7.72);
  kvcAo.translate(0, courtY + 0.011, 0);
  solidColorParts.push(colorizeGeo(kvcAo, '#191b1e'));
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
    // 2-step subtle damp weathered socle + contact AO (NO oversized capital! KVC-04)
    const pierAo = new THREE.BoxGeometry(1.24, 0.018, 1.24);
    pierAo.translate(ox, plinthTop + 0.009, oz);
    solidColorParts.push(colorizeGeo(pierAo, '#1c1e22'));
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

  // Carved 6-Bay Under-Balcony Frieze (`Yếm chạm rồng mây`, height 0.34m - KVC-10) + Slim Recessed Deck (`KVC-12`)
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

  // Authentic Dense *Con Tiện* Spindle Balcony (`KVC-11` - 4 capped posts, ~10 spindles/bay, lowered center window sill!)
  const balY = upperFloorY + 0.10;
  addKvcBalconySide(kvcCrimsonParts, 0, 2.78, balY, 0, true);
  addKvcBalconySide(kvcCrimsonParts, 0, -2.78, balY, Math.PI, true);
  addKvcBalconySide(kvcCrimsonParts, 2.78, 0, balY, Math.PI * 0.5, false);
  addKvcBalconySide(kvcCrimsonParts, -2.78, 0, balY, -Math.PI * 0.5, false);

  // Upper Pavilion Walls & Aligned 12 Flush Timber Columns (`±2.12m` - KVC-16!)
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

  // Authentic Compact Thickened Double-Tiered 8-Roof Crown (`Lầu Vuông 8 Mái` - KVC-20..27!)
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
        steleLimestoneParts.push(createSmoothTaperedTubeGeometry(curve, 7, 6, () => 0.088));
        // Anchor sculpted `Đầu Đao` flush to outer hip ridge endpoint (`pts[0]`) - weathered aged-stone patina (1:1 real photo)
        const dd = createSculptedDauDaoGeo(daoScale);
        dd.rotateY(Math.atan2(-sz, sx));
        dd.translate(pts[0].x, pts[0].y - 0.04, pts[0].z);
        steleLimestoneParts.push(dd);
      }
    }
  };
  addKvcHipRidgesAndDauDao(r1W, r1W, r1Top, r1Top, roof1Y, r1H, 0.22, 0.88);
  addKvcHipRidgesAndDauDao(r2W, r2D, r2TopW, 0.28, roof2Y, r2H, 0.24, 0.78);

  // Carved 3-Tier Main Ridge (`Bờ Nóc`, KVC-23) + Sculpted `Kìm Nóc` Dragon Finials (`KVC-24`) + Hollow Flaming `Mặt Nguyệt` (`KVC-25`)
  // Uses weathered mossy aged-stone (`steleLimestoneParts`) instead of stark bright-white plaster to match 1:1 real photo!
  const ridgeY = roof2Y + r2H;
  addBox(steleLimestoneParts, r2TopW + 0.16, 0.16, 0.26, 0, ridgeY + 0.08, 0);
  addBox(steleLimestoneParts, r2TopW + 0.06, 0.14, 0.20, 0, ridgeY + 0.22, 0);
  addBox(steleLimestoneParts, r2TopW + 0.22, 0.06, 0.28, 0, ridgeY + 0.30, 0);
  for (const sx of [-1, 1]) {
    const kn = createSculptedKimNocGeo(sx, 0.96);
    kn.translate(sx * (r2TopW * 0.5 - 0.04), ridgeY + 0.24, 0);
    steleLimestoneParts.push(kn);
  }
  // Hollow Flaming `Mặt Nguyệt` on spreading cloud-scroll pedestal
  addBox(steleLimestoneParts, 0.74, 0.18, 0.22, 0, ridgeY + 0.38, 0);
  const moonRing = new THREE.TorusGeometry(0.22, 0.052, 6, 8);
  moonRing.translate(0, ridgeY + 0.68, 0);
  steleLimestoneParts.push(moonRing);
  const centerFlame = new THREE.ConeGeometry(0.075, 0.36, 5);
  centerFlame.translate(0, ridgeY + 1.06, 0);
  steleLimestoneParts.push(centerFlame);
  for (const fa of [-0.72, -0.36, 0.36, 0.72]) {
    const fl = new THREE.ConeGeometry(0.045, 0.20, 4);
    fl.rotateZ(-fa);
    fl.translate(Math.sin(fa) * 0.31, ridgeY + 0.68 + Math.cos(fa) * 0.31, 0);
    steleLimestoneParts.push(fl);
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

    // Twin symmetrical manicured bonsai trees directly in front of North brick wing walls (Ref 01 - `KVC-07`, `GTQ-22`!)
    // + South plinth & outer brick wing manicured stoneware bonsai planters!
    addVietnameseBonsai(wellPlasterParts, ironwoodParts, foliageCardParts, side * 5.2, courtY + 0.04, -1.05, 1.10, 101 + (side > 0 ? 1 : 0));
    addVietnameseBonsai(wellPlasterParts, ironwoodParts, foliageCardParts, side * 2.55, courtY + 0.04, 4.25, 0.96, 105 + (side > 0 ? 1 : 0));
    addVietnameseBonsai(wellPlasterParts, ironwoodParts, foliageCardParts, side * 6.8, courtY + 0.04, 4.15, 1.04, 109 + (side > 0 ? 1 : 0));
  }

  // =================================================================================================
  // SECTION 3: GIẾNG THIÊN QUANG - SUNKEN LIVE-MIRROR POND, STEPPED-CAP BALUSTRADE & EMERALD CERAMIC TILES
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

  // Live Planar Mirror `Reflector` inside Giếng Thiên Quang (`y = wellY - 0.28 = 1.17m`, color `0x4c5f2b` olive-jade - GTQ-03!)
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
      color: 0x688246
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

  // Authentic Non-Clipping Giếng Thiên Quang Balustrade (`GTQ-07..12` - 6 bays/side, 3-tier chamfered stepped-cap posts, recessed plaster frames, pierced emerald ceramic tiles!)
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

    // Dedicated Inward-Facing Warm Burnt-Terracotta *Ngói Chiếu* Ceiling Soffit (`BTS-21` - ZERO exterior brick grid bleed!)
    for (const s of [-1, 1]) {
      const soff = new THREE.PlaneGeometry(22.2, ruiSlopeLen + 0.15);
      soff.rotateX(Math.PI * 0.5);
      soff.rotateY(Math.PI * 0.5);
      soff.rotateZ(-s * ruiAng);
      soff.translate(sx + s * 1.92, eaveY + 0.94, sz);
      ngoiChieuParts.push(soff);
    }

    // Authentic Knife-Edge Hipped Curved Mossy Terracotta Roof (`topWidth = 0.28m`, deep `8.2m` eaves - BTS-28!)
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

  // ---- ĐIỆN ĐẠI THÀNH WALK-IN CONFUCIAN SANCTUARY (`(0, -45.8)`, Ref 110 - DDT-01..DDT-32!) ----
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

  // 100% SEALED Rear, Side & Triangular Gable Enclosure Walls (`height = 4.65m` - ZERO sky leaks! DDT-27)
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

  // Foreground Dark-Crimson Lacquered Offering Table (`Bàn Lễ`, Ref 110 bottom third - `DDT-16`!)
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

  // Dedicated Warm Intimate Sanctuary Lighting Rig inside Điện Đại Thành (`DDT-30` - zero bloom washout!)
  const confuciusLight = new THREE.PointLight('#ffd27c', 5.6, 11.0, 1.65);
  confuciusLight.position.set(0, dtdFloorY + 3.25, khamZ + 1.55);
  const leftAltarLampLight = new THREE.PointLight('#ffaa38', 3.4, 6.0, 1.75);
  leftAltarLampLight.position.set(-0.62, censerY + 0.55, haZ + 0.15);
  const rightAltarLampLight = new THREE.PointLight('#ffaa38', 3.4, 6.0, 1.75);
  rightAltarLampLight.position.set(0.62, censerY + 0.55, haZ + 0.15);
  group.add(confuciusLight, leftAltarLampLight, rightAltarLampLight);

  // =================================================================================================
  // SECTION 6: ANCIENT HANOI `MUỖM / SẤU / BANYAN` CANOPY SCREENING RING (26 TREES - GTQ-16..18, BTS-27, KVC-32!)
  // Completely screens modern distant landmarks behind Khuê Văn Các (Ref 01 & Ref 71) & empty grass behind Nhà Bia!
  // =================================================================================================
  const treeSpecs: Array<[number, number, number, number, number]> = [
    // Symmetrical ancient Hanoi Muỗm & Banyan grove framing BOTH flanks behind Khuê Văn Các (matches Ref 01 lush backdrop!)
    [-13.5, -7.8, 15.0, 5.2, 881],
    [13.5, -7.8, 15.2, 5.2, 882],
    [-19.5, -13.5, 15.8, 5.4, 883],
    [19.5, -13.5, 15.6, 5.4, 884],
    [-14.5, -23.5, 15.4, 5.0, 885],
    [14.5, -23.5, 15.4, 5.0, 886],
    [-21.5, -3.5, 14.8, 4.8, 887],
    [21.5, -3.5, 14.8, 4.8, 888],
    [14.2, 6.8, 14.6, 4.8, 889],
    // South screening curtain right behind Khuê Văn Các brick wing walls
    [-11.4, 8.6, 13.5, 5.0, 901],
    [-16.2, 6.5, 15.2, 5.2, 903],
    [-21.0, 8.5, 14.8, 4.8, 905],
    [25.0, -4.0, 14.2, 4.4, 906],
    [-11.5, 16.5, 16.0, 5.0, 907],
    [-21.5, 18.0, 16.5, 5.0, 909],
    [21.5, 2.0, 14.8, 4.4, 910],
    // Relocated outside Courtyard 2 waiting pavilions with open SE courtyard sightline
    [-23.8, 28.5, 15.0, 4.6, 911],
    [22.5, 39.5, 14.8, 4.4, 912],
    [-24.5, 38.0, 16.0, 4.6, 913],
    [18.5, 42.5, 15.2, 4.4, 914],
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
    // Raised octagonal brick & granite tree well (`bồn cây`) with dark soil & ferns so trunks never poke nakedly out of pavers
    if (Math.abs(tx) <= 29.0 && tz >= -5.0 && tz <= 40.0) {
      addCyl(ancientBrickParts, 1.38, 1.44, 0.34, 8, tx, ty + 0.14, tz);
      addCyl(stoneParts, 1.46, 1.48, 0.08, 8, tx, ty + 0.32, tz);
      const soilDisc = new THREE.CircleGeometry(1.16, 8);
      soilDisc.rotateX(-Math.PI * 0.5);
      soilDisc.translate(tx, ty + 0.28, tz);
      solidColorParts.push(colorizeGeo(soilDisc, '#34271c'));
      for (let f = 0; f < 4; f++) {
        const fa = (f / 4) * Math.PI * 2 + (sd % 7) * 0.4;
        const fern = new THREE.PlaneGeometry(0.85, 0.52);
        fern.rotateX(0.55);
        fern.rotateY(fa);
        fern.translate(tx + Math.cos(fa) * 0.72, ty + 0.40, tz + Math.sin(fa) * 0.72);
        foliageCardParts.push(colorizeGeo(fern, f % 2 === 0 ? '#2b6120' : '#397528'));
      }
    }
  }

  // =================================================================================================
  // SECTION 7: VĂN MIẾU MÔN CEREMONIAL GATE PILLARS (*Tứ Trụ* at z = 62.5) & FESTIVAL BANNERS
  // =================================================================================================
  const vmmZ = 62.5;
  const vmmY = getVietnamHeritageHeight(0, vmmZ);
  exclusionCircles.push({ x: 0, z: vmmZ, r: 10.5 });

  for (const side of [-1, 1]) {
    const inX = side * 4.6;
    const tAo = new THREE.BoxGeometry(1.76, 0.024, 1.76);
    tAo.translate(inX, vmmY + 0.012, vmmZ);
    solidColorParts.push(colorizeGeo(tAo, '#191b1e'));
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

  // Courtyard Silk Lanterns strictly along south spawn promenade (`z >= 28` - zero blocking of Khuê Văn Các brick walls!)
  const lanternSilkParts: THREE.BufferGeometry[] = [];
  const lanternCoreParts: THREE.BufferGeometry[] = [];
  const lanternGlowPools: THREE.BufferGeometry[] = [];
  const addGroundLightPool = (px: number, py: number, pz: number, radius: number, hex = '#ffb048') => {
    const g = new THREE.PlaneGeometry(radius * 2, radius * 2);
    g.rotateX(-Math.PI * 0.5);
    const c = new THREE.Color(hex);
    const cnt = g.attributes.position.count;
    const cols = new Float32Array(cnt * 3);
    for (let ci = 0; ci < cnt; ci++) {
      cols[ci * 3] = c.r;
      cols[ci * 3 + 1] = c.g;
      cols[ci * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.translate(px, py, pz);
    lanternGlowPools.push(g);
  };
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
    addGroundLightPool(lx, lp.y + 0.035, lp.z, 3.6, '#ffac46');
  }
  addGroundLightPool(0, getVietnamHeritageHeight(0, 44.5) + 0.05, 44.5, 5.4, '#ffb658');
  addGroundLightPool(0, courtY + 0.05, 0, 5.8, '#ffc064');

  // Waving Silk Ceremonial Festival Banners cleanly framing Courtyard 1 & Courtyard 2 outer lawns (0% roof-eave clipping!)
  const plazaFlagHandle = sharedShaders
    ? sharedShaders.getWavingFlag({ waveScale: 0.92, color: '#d41b1e', showStar: true })
    : createWavingSilkFlagMaterial({ waveScale: 0.92, color: '#d41b1e', showStar: true });
  if (!sharedShaders) {
    extraMaterials.push(plazaFlagHandle.material);
    extraAnimatedUniforms.push(plazaFlagHandle.uniforms);
  }
  for (const [bannerX, bz] of [
    [13.6, 53.6],
    [13.8, 36.2]
  ] as const) {
    for (const side of [-1, 1]) {
      const bx = side * bannerX;
      const by = getVietnamHeritageHeight(bx, bz);
      addCyl(stoneParts, 0.22, 0.28, 0.26, 6, bx, by + 0.13, bz);
      addCyl(kvcCrimsonParts, 0.05, 0.065, 5.1, 8, bx, by + 2.65, bz);
      const spear = new THREE.ConeGeometry(0.10, 0.34, 6);
      spear.translate(bx, by + 5.34, bz);
      goldParts.push(spear);
      const bannerGeo = new THREE.PlaneGeometry(1.65, 1.08, 12, 6);
      bannerGeo.translate(0.88, 0, 0);
      const bannerMesh = new THREE.Mesh(bannerGeo, plazaFlagHandle.material);
      bannerMesh.position.set(bx, by + 4.55, bz);
      // Fly outward from courtyard axis at 3/4 oblique angle so silk wave silhouette reads cleanly
      bannerMesh.rotation.y = side < 0 ? Math.PI + 0.38 : -0.38;
      group.add(bannerMesh);
    }
  }

  // =================================================================================================
  // SECTION 7B: VĂN MIẾU – QUỐC TỬ GIÁM QC & AREA EXPANSION (Items 051..100)
  // =================================================================================================
  // 051-054. Continuous Framed South Ceremonial Esplanade (z = 63.2..76.4), twin Hạ Mã stelae (±11.2, 68.5), Hồ Văn terrace, Tứ Trụ lotus collars
  exclusionCircles.push(
    { x: 0, z: 78.5, r: 21.0 },
    { x: -18.5, z: 84.5, r: 4.8 },
    { x: 18.5, z: 84.5, r: 4.8 }
  );
  const esplY = Math.max(
    getVietnamHeritageHeight(0, 65.0),
    getVietnamHeritageHeight(0, 71.0),
    getVietnamHeritageHeight(0, 76.0),
    getVietnamHeritageHeight(-10.0, 70.0),
    getVietnamHeritageHeight(10.0, 70.0)
  );
  addBox(stoneParts, 21.6, 0.56, 13.4, 0, esplY - 0.16, 69.8);
  addBox(batTrangParts, 8.2, 0.06, 13.0, 0, esplY + 0.15, 69.8);
  for (const side of [-1, 1]) {
    // Crisp continuous granite perimeter curbs & central Thần Đạo kerb borders
    addBox(stoneParts, 0.34, 0.24, 13.4, side * 10.65, esplY + 0.20, 69.8);
    addBox(stoneParts, 0.22, 0.12, 13.2, side * 4.22, esplY + 0.16, 69.8);
    addBox(stoneParts, 6.2, 0.22, 0.32, side * 7.5, esplY + 0.18, 63.26);

    const hmX = side * 11.2;
    const hmZ = 68.5;
    const hmY = getVietnamHeritageHeight(hmX, hmZ);
    addBox(stoneParts, 1.35, 0.42, 0.92, hmX, hmY + 0.21, hmZ);
    addBox(steleLimestoneParts, 0.72, 1.65, 0.24, hmX, hmY + 1.24, hmZ);
    addBox(stoneParts, 0.88, 0.18, 0.34, hmX, hmY + 2.15, hmZ);
    // 054. Tứ Trụ lotus-petal plinth collars
    addBox(stoneParts, 1.72, 0.18, 1.72, side * 4.6, vmmY + 0.64, vmmZ);
  }
  const hvY = Math.max(
    getVietnamHeritageHeight(0, 77.5),
    getVietnamHeritageHeight(0, 84.5),
    getVietnamHeritageHeight(-13.0, 84.5),
    getVietnamHeritageHeight(13.0, 84.5)
  );

  // 055-059. Đại Trung Môn (Great Middle Gate at z = 44.5) + Thành Đức & Đạt Tài side gates (±12.5, 44.5) + dividing brick wall
  // Center portico bay elevated so spawn ray (0, 2.2, 58) cleanly frames Khuê Văn Các through the open archway!
  const dtmExpZ = 44.5;
  const dtmExpY = getVietnamHeritageHeight(0, dtmExpZ);
  addBox(stoneParts, 11.2, 0.38, 6.2, 0, dtmExpY + 0.19, dtmExpZ);
  for (const px of [-4.6, 4.6]) {
    for (const pz of [-2.1, 2.1]) {
      addCyl(kvcCrimsonParts, 0.14, 0.16, 3.4, 8, px, dtmExpY + 2.08, dtmExpZ + pz);
    }
  }
  for (const px of [-1.8, 1.8]) {
    for (const pz of [-2.1, 2.1]) {
      addCyl(kvcCrimsonParts, 0.16, 0.18, 4.90, 8, px, dtmExpY + 0.38 + 2.45, dtmExpZ + pz);
    }
  }
  // Center portico scarlet-and-gold lintel beams framing Khuê Văn Các above y = 4.99
  for (const pz of [-2.1, 2.1]) {
    addBox(kvcCrimsonParts, 4.0, 0.32, 0.30, 0, dtmExpY + 5.15, dtmExpZ + pz);
    addBox(goldParts, 3.85, 0.08, 0.34, 0, dtmExpY + 4.99, dtmExpZ + pz);
  }
  // Flanking lower bay roofs over x = ±3.4, seated flush on soffit (y = 3.72) with solid ridge cap
  for (const side of [-1, 1]) {
    const sideBayRoof = createHueImperialHipRoofGeometry(4.4, 7.2, 0.26, 2.8, 1.15, 0.24, 6, 4, true);
    sideBayRoof.translate(side * 3.4, dtmExpY + 3.72, dtmExpZ);
    kvcRoofParts.push(sideBayRoof);
    addBox(wellPlasterParts, 0.24, 0.16, 2.9, side * 3.4, dtmExpY + 4.91, dtmExpZ);
  }
  const dtmExpRoof1 = createHueImperialHipRoofGeometry(6.2, 7.6, 4.4, 3.8, 1.25, 0.28, 8, 5, false);
  dtmExpRoof1.translate(0, dtmExpY + 5.18, dtmExpZ);
  kvcRoofParts.push(dtmExpRoof1);
  // Recessed Cổ Diêm clerestory collar & flashing ledge bridging dtmExpRoof1 (top 6.43) and dtmExpRoof2
  addBox(kvcCrimsonParts, 4.18, 0.34, 3.58, 0, dtmExpY + 6.38, dtmExpZ);
  addBox(wellPlasterParts, 4.42, 0.10, 3.82, 0, dtmExpY + 6.43, dtmExpZ);
  const dtmExpRoof2 = createHueImperialHipRoofGeometry(5.2, 4.2, 3.0, 0.28, 1.15, 0.24, 8, 5, false);
  dtmExpRoof2.translate(0, dtmExpY + 6.36, dtmExpZ);
  kvcRoofParts.push(dtmExpRoof2);
  addBox(wellPlasterParts, 3.4, 0.20, 0.28, 0, dtmExpY + 7.52, dtmExpZ);
  const dtmExpFinials = createRoofFinialSetParts(0, dtmExpY + 7.58, dtmExpZ, 3.0, 0, 0.54, false);
  wellPlasterParts.push(...dtmExpFinials.mainParts, ...dtmExpFinials.goldParts);
  const dtmSign = createSignagePlaqueMesh(
    { text: 'ĐẠI TRUNG MÔN', subText: '大 中 門', width: 2.35, height: 0.62, depth: 0.10, style: 'royal', motifSeed: 141 },
    signageCtx
  );
  dtmSign.position.set(0, dtmExpY + 5.48, dtmExpZ + 2.35);
  group.add(dtmSign);
  for (const side of [-1, 1]) {
    const sgX = side * 12.5;
    addBox(ancientBrickParts, 4.2, 2.8, 0.62, sgX, dtmExpY + 1.4, dtmExpZ);
    addBox(ironwoodParts, 4.35, 0.18, 1.05, sgX, dtmExpY + 2.74, dtmExpZ);
    const sgRoof = createVietnameseCurvedRoofGeometry(4.6, 3.8, 1.8, 1.0, 1.05, 0.24);
    sgRoof.translate(sgX, dtmExpY + 2.66, dtmExpZ);
    kvcRoofParts.push(sgRoof);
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
    // Solid brick cornice & dark-ironwood eave collar anchoring the curved roof flush onto the brick arch
    addBox(ancientBrickParts, 3.64, 0.16, 0.88, bvX, bvY + 3.24, 22.0);
    addBox(ironwoodParts, 3.86, 0.18, 1.24, bvX, bvY + 3.30, 22.0);
    // Seated weathered stone ridge cap & subtle end scrolls (zero hovering white slab!)
    addBox(stoneParts, 1.56, 0.10, 0.18, bvX, bvY + 3.97, 22.0);
    for (const endS of [-1, 1]) {
      addBox(stoneParts, 0.14, 0.16, 0.16, bvX + endS * 0.74, bvY + 4.04, 22.0, 0, 0, -endS * 0.25);
    }
    const bvRoof = createVietnameseCurvedRoofGeometry(4.1, 1.8, 1.6, 0.4, 0.85, 0.22);
    bvRoof.translate(bvX, bvY + 3.16, 22.0);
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
    wvRoof.translate(wvX, wvY + 2.96, 33.5);
    kvcRoofParts.push(wvRoof);
    // 068. Stone scholars' benches in Courtyard 2
    addBox(stoneParts, 0.52, 0.44, 1.85, side * 14.0, wvY + 0.22, 28.0);
  }
  // 062-063. Twin flanking carved Bình Phong spirit screens (±5.8, 55.6) sculpted on both faces + Bát Tràng curb (z = 26..62)
  const bpY = getVietnamHeritageHeight(0, 52.5);
  for (const side of [-1, 1]) {
    const bpX = side * 5.8;
    const bpZ = 55.6;
    const bpY = getVietnamHeritageHeight(bpX, bpZ);
    const bpAo = new THREE.BoxGeometry(2.65, 0.022, 0.95);
    bpAo.translate(bpX, bpY + 0.011, bpZ);
    solidColorParts.push(colorizeGeo(bpAo, '#191b1e'));
    addBox(stoneParts, 2.4, 0.32, 0.72, bpX, bpY + 0.16, bpZ);
    addBox(wellPlasterParts, 2.05, 1.85, 0.30, bpX, bpY + 1.24, bpZ);
    // Decorative brick/crimson border frame, side pilasters & double-sided golden longevity medallion relief
    addBox(ancientBrickParts, 2.18, 0.18, 0.36, bpX, bpY + 0.40, bpZ);
    addBox(kvcCrimsonParts, 1.62, 1.24, 0.33, bpX, bpY + 1.24, bpZ);
    addBox(wellPlasterParts, 1.44, 1.06, 0.35, bpX, bpY + 1.24, bpZ);
    addCyl(goldParts, 0.34, 0.34, 0.38, 10, bpX, bpY + 1.24, bpZ, Math.PI * 0.5, 0, 0);
    addBox(ironwoodParts, 2.18, 0.12, 0.44, bpX, bpY + 2.12, bpZ);
    const bpRoof = createVietnameseCurvedRoofGeometry(2.35, 0.68, 1.2, 0.25, 0.42, 0.14);
    bpRoof.translate(bpX, bpY + 2.04, bpZ);
    kvcRoofParts.push(bpRoof);
  }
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
    const thRoof1 = createHueImperialHipRoofGeometry(6.2, 6.2, 3.2, 3.2, 1.45, 0.32, 10, 6, false);
    thRoof1.translate(thX, thY + 4.75, thZ);
    kvcRoofParts.push(thRoof1);
    const thRoof2 = createHueImperialHipRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.35, 0.28, 10, 6, false);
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
      addGroundLightPool(lx - side * 0.42, ly + 0.035, lz, 3.4, '#ffac46');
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

  // 260-262. Văn Miếu Môn sculpted stone Nghê guardians & flanking tiled brick wing screens
  // (Flat-box Phố Ông Đồ stalls & blocking red Hội Chữ Xuân U-arch removed for dignified imperial sightline)
  for (const side of [-1, 1]) {
    const ly = esplY + 0.12;
    addBox(vmW2Stone, 0.72, 0.36, 0.88, side * 3.2, ly + 0.18, 63.8);
    vmW2Stone.push(...createGuardianBeastParts(side * 3.2, ly + 0.36, 63.8, 0, 0.72, 'nghe'));
    addBox(vmW2Brick, 2.8, 1.98, 0.36, side * 12.2, vmmY + 0.99, vmmZ);
    const wingScreenCap = createHueImperialHipRoofGeometry(3.2, 0.76, 2.4, 0.14, 0.36, 0.08, 4, 2, false);
    wingScreenCap.translate(side * 12.2, vmmY + 1.98, vmmZ);
    vmW2Roof.push(wingScreenCap);
  }

    // 263-270. Side-gate incense tables, 4 Courtyard 1 stone lanterns, Courtyard 2 exhibition boards, benches, Hòn Non Bộ basins, drainage footbridges & bonsai plinths
  for (const side of [-1, 1]) {
    addBox(vmW2Wood, 0.95, 0.76, 0.55, side * 12.5, dtmExpY + 0.38, dtmExpZ - 1.1);
    for (const lz of [49.0, 56.5]) {
      const ly = getVietnamHeritageHeight(side * 7.2, lz);
      if (lz === 56.5) {
        stoneParts.push(...createAncientStoneLanternParts(side * 7.2, ly, lz, 0.86));
        const c1Core = createLanternCoreGeometry(0.12, 0.22);
        c1Core.translate(side * 7.2, ly + 1.02, lz);
        lanternCoreParts.push(c1Core);
        addGroundLightPool(side * 7.2, ly + 0.035, lz, 2.8, '#ffae48');
      } else {
        addCyl(vmW2Stone, 0.22, 0.18, 0.46, 6, side * 7.2, ly + 0.23, lz);
      }
    }
    // 266-267. Courtyard 2 heritage exhibition boards (carved plinth, timber posts, crimson-lacquer & gold framed board & tiled eaves cap!) & scholar benches
    const c2y = getVietnamHeritageHeight(side * 9.5, 31.0);
    addBox(vmW2Stone, 0.42, 0.28, 2.15, side * 9.5, c2y + 0.14, 31.0);
    addBox(vmW2Wood, 0.12, 1.65, 1.75, side * 9.5, c2y + 1.10, 31.0);
    // Framed crimson-lacquer heritage panel with gilded border moldings & header/text relief strips (replaces blank yellow box!)
    addBox(vmW2Crimson, 0.15, 1.24, 1.44, side * 9.5, c2y + 1.12, 31.0);
    addBox(vmW2Gold, 0.17, 0.08, 1.50, side * 9.5, c2y + 1.72, 31.0);
    addBox(vmW2Gold, 0.17, 0.08, 1.50, side * 9.5, c2y + 0.52, 31.0);
    addBox(vmW2Gold, 0.17, 0.14, 1.08, side * 9.5, c2y + 1.48, 31.0);
    for (const ty of [1.24, 1.08, 0.92, 0.76]) {
      addBox(vmW2Gold, 0.165, 0.045, 1.16, side * 9.5, c2y + ty, 31.0);
    }
    for (const pz of [-0.95, 0.95]) {
      addCyl(vmW2Crimson, 0.06, 0.07, 1.95, 6, side * 9.5, c2y + 1.18, 31.0 + pz);
    }
    const c2Cap = createHueImperialHipRoofGeometry(0.85, 2.35, 0.22, 1.45, 0.42, 0.12, 4, 3, true);
    c2Cap.translate(side * 9.5, c2y + 2.10, 31.0);
    vmW2Roof.push(c2Cap);
    addBox(vmW2Wood, 0.48, 0.44, 2.2, side * 15.8, getVietnamHeritageHeight(side * 15.8, 33.5) + 0.54, 33.5);
    // 268-270. Carved Thanh Hóa stone lanterns & incense stands flanking KVC (replaces cone/pyramid props), drainage footbridges & Courtyard 3 bonsai plinths
    const kvcSy = getVietnamHeritageHeight(side * 5.8, 25.5);
    stoneParts.push(...createAncientStoneLanternParts(side * 5.8, kvcSy, 25.5, 0.94));
    const slCore = createLanternCoreGeometry(0.14, 0.24);
    slCore.translate(side * 5.8, kvcSy + 1.12, 25.5);
    lanternCoreParts.push(slCore);
    addGroundLightPool(side * 5.8, kvcSy + 0.035, 25.5, 3.2, '#ffae48');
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

  // 510-525. Văn Miếu Môn brackets, Tứ Trụ hanging lanterns & Courtyard 1 perimeter details
  // (Off-center Hồ Văn pavilion, cluttering racks/booths, boxy yellow flags, stray door planks inside Tứ Trụ, and blocky ticket kiosk removed)
  for (const side of [-1, 1]) {
    addBox(vmW3Crimson, 0.28, 0.28, 0.52, side * 2.6, vmmY + 3.45, vmmZ + 1.45);
    addBox(vmW3Crimson, 0.48, 0.08, 0.08, side * 4.6, vmmY + 4.15, vmmZ + 0.45);
    addCyl(vmW3Gold, 0.16, 0.16, 0.36, 6, side * 4.6, vmmY + 3.85, vmmZ + 0.68);
    // 517, 519-522. Courtyard 1 grounded curb edging, twin Bình Phong bonsai, drainage curbs, benches & sculpted corner stone lanterns
    const c1CurbY = getVietnamHeritageHeight(side * 5.8, 55.6);
    addBox(vmW3Stone, 0.34, 0.14, 3.4, side * 5.8, c1CurbY + 0.05, 55.6);
    addCyl(vmW3Stone, 0.42, 0.32, 0.42, 6, side * 4.4, bpY + 0.21, 55.6);
    addBox(vmW3Stone, 0.26, 0.08, 12.5, side * 4.2, bpY + 0.04, 53.5);
    for (const cz1 of [50.0, 56.0]) {
      const c1y = getVietnamHeritageHeight(side * 12.8, cz1);
      addBox(vmW3Stone, 0.48, 0.42, 1.75, side * 12.8, c1y + 0.21, cz1);
      stoneParts.push(...createAncientStoneLanternParts(side * 11.5, c1y, cz1 + 1.8, 0.84));
      const c1LCore = createLanternCoreGeometry(0.11, 0.20);
      c1LCore.translate(side * 11.5, c1y + 1.00, cz1 + 1.8);
      lanternCoreParts.push(c1LCore);
    }
    // 525. Bát Tràng rainwater jars tucked at Văn Miếu Môn corners
    addCyl(vmW3Brick, 0.24, 0.28, 0.54, 6, side * 6.2, vmmY + 0.27, vmmZ - 1.6);
  }
  // Carved stone-plinthed welcome inscription pedestal & scholar reception table (replaces flat dark boxes!)
  const deskY = getVietnamHeritageHeight(6.8, 59.5);
  addBox(vmW3Stone, 1.55, 0.18, 0.78, 6.8, deskY + 0.09, 59.5);
  for (const lx of [-0.55, 0.55]) {
    for (const lz of [-0.22, 0.22]) {
      addCyl(vmW3Wood, 0.05, 0.06, 0.72, 6, 6.8 + lx, deskY + 0.48, 59.5 + lz);
    }
  }
  addBox(vmW3Wood, 1.38, 0.12, 0.64, 6.8, deskY + 0.88, 59.5);
  addBox(vmW3Gold, 0.48, 0.06, 0.36, 6.8, deskY + 0.96, 59.5);
  for (const side of [-1, 1]) {
    addBox(vmW3Stone, 2.6, 0.14, 0.85, side * 5.8, getVietnamHeritageHeight(side * 5.8, 55.6) + 0.34, 55.6);
  }
  const kioskY = getVietnamHeritageHeight(13.8, 58.2);
  addBox(vmW3Stone, 1.75, 0.28, 1.25, 13.8, kioskY + 0.14, 58.2);
  for (const ox of [-0.68, 0.68]) {
    for (const oz of [-0.42, 0.42]) {
      addCyl(vmW3Crimson, 0.06, 0.075, 1.75, 6, 13.8 + ox, kioskY + 1.15, 58.2 + oz);
    }
  }
  addBox(vmW3Wood, 1.25, 0.95, 0.16, 13.8, kioskY + 1.22, 58.2);
  addBox(vmW3Gold, 0.96, 0.72, 0.20, 13.8, kioskY + 1.24, 58.2);
  const kioskRoof = createHueImperialHipRoofGeometry(2.15, 1.65, 1.05, 0.55, 0.65, 0.18, 4, 3, true);
  kioskRoof.translate(13.8, kioskY + 1.98, 58.2);
  vmW3Roof.push(kioskRoof);
  addBox(vmW3Stone, 0.92, 1.45, 0.24, 9.2, getVietnamHeritageHeight(9.2, 54.5) + 0.72, 54.5);

  // 526-550. Đại Trung Môn, Khuê Văn Các (at z = 0!) & Courtyard 2 details (đấu củng, wooden shutters, ladder, poetry desk, lanterns, vitrines, chess/poetry tables)
  for (const px of [-4.6, -1.8, 1.8, 4.6]) {
    const dtmColTop = Math.abs(px) < 2.5 ? dtmExpY + 4.92 : dtmExpY + 3.62;
    for (const pz of [-2.1, 2.1]) {
      addBox(vmW3Crimson, 0.28, 0.24, 0.48, px, dtmColTop, dtmExpZ + pz);
      addCyl(vmW3Stone, 0.22, 0.26, 0.20, 6, px, dtmExpY + 0.44, dtmExpZ + pz);
    }
  }
  addBox(vmW3Stone, 4.2, 0.24, 1.25, 0, dtmExpY + 0.12, dtmExpZ + 3.4);
  addBox(vmW3Stone, 4.2, 0.24, 1.25, 0, dtmExpY + 0.12, dtmExpZ - 3.4);
  const kvcBaseY = courtY; // Khuê Văn Các sits at z = 0, courtY!
  for (const side of [-1, 1]) {
    addBox(vmW3Wood, 0.95, 1.45, 0.12, side * 12.5, dtmExpY + 1.45, dtmExpZ + 0.38);
    addBox(vmW3Crimson, 0.12, 0.42, 0.12, side * 3.2, dtmExpY + 3.68, dtmExpZ + 2.35);
    const dtmLan = createRibbedLanternShellGeometry(0.18, 0.40, 8, 5, 'pumpkin');
    dtmLan.translate(side * 3.2, dtmExpY + 3.35, dtmExpZ + 2.35);
    lanternSilkParts.push(dtmLan);
    const dtmLCore = createLanternCoreGeometry(0.18, 0.40);
    dtmLCore.translate(side * 3.2, dtmExpY + 3.35, dtmExpZ + 2.35);
    lanternCoreParts.push(dtmLCore);
    const dtmLCap = createLanternCapGeometry(0.18, 0.40, true);
    dtmLCap.translate(side * 3.2, dtmExpY + 3.35, dtmExpZ + 2.35);
    goldParts.push(dtmLCap);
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
      const c2Lan = createRibbedLanternShellGeometry(0.17, 0.38, 8, 5, 'garlic');
      c2Lan.translate(side * 12.2, lpy + 2.45, lpz);
      lanternSilkParts.push(c2Lan);
      const c2Core = createLanternCoreGeometry(0.17, 0.38);
      c2Core.translate(side * 12.2, lpy + 2.45, lpz);
      lanternCoreParts.push(c2Core);
      const c2Cap = createLanternCapGeometry(0.17, 0.38, true);
      c2Cap.translate(side * 12.2, lpy + 2.45, lpz);
      goldParts.push(c2Cap);
    }
    // Low bronze lotus bowls flanking Trống Đồng outer plaza (keeps 06-poi-closeup foreground unobstructed)
    addCyl(vmW3Stone, 0.32, 0.24, 0.38, 6, side * 4.8, getVietnamHeritageHeight(side * 4.8, 37.0) + 0.19, 37.0);
    const tbY = getVietnamHeritageHeight(side * 11.2, 37.5);
    addCyl(vmW3Stone, 0.55, 0.34, 0.66, 6, side * 11.2, tbY + 0.33, 37.5);
    addCyl(vmW3Stone, 0.22, 0.22, 0.38, 5, side * 11.2 - 0.95, tbY + 0.19, 37.5);
    addCyl(vmW3Stone, 0.22, 0.22, 0.38, 5, side * 11.2 + 0.95, tbY + 0.19, 37.5);
    const fbY = getVietnamHeritageHeight(side * 8.2, 23.8);
    addBox(vmW3Brick, 2.2, 0.34, 1.25, side * 8.2, fbY + 0.17, 23.8);
    addCyl(vmW3Stone, 0.28, 0.22, 0.42, 6, side * 4.8, getVietnamHeritageHeight(side * 4.8, 20.5) + 0.21, 20.5);
    addBox(vmW3Wood, 0.10, 0.42, 12.0, side * 9.8, getVietnamHeritageHeight(side * 9.8, 33.5) + 0.21, 33.5);
  }
  // 534-535, 545, 547-549. KVC open ceremonial lower archway (Round 103: removed intrusive diagonal wooden plank blocking central sightline!), upper poetry desk, drainage curb, West cabinet, East signal bell & KVC info plaque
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
      const c3Lan = createRibbedLanternShellGeometry(0.17, 0.38, 8, 5, 'pumpkin');
      c3Lan.translate(side * 14.8, l3y + 2.55, lz3);
      lanternSilkParts.push(c3Lan);
      const c3Core = createLanternCoreGeometry(0.17, 0.38);
      c3Core.translate(side * 14.8, l3y + 2.55, lz3);
      lanternCoreParts.push(c3Core);
      const c3Cap = createLanternCapGeometry(0.17, 0.38, true);
      c3Cap.translate(side * 14.8, l3y + 2.55, lz3);
      goldParts.push(c3Cap);
    }
    // 562-568, 570-572. Đại Thành Môn brackets, lanterns (with suspension rods!), bronze tripods, stone cranes, flowerbeds, flagpole sockets & exhibition boards
    addBox(vmW3Crimson, 0.32, 0.28, 0.52, side * 3.8, getVietnamHeritageHeight(0, dtmZ) + 3.45, dtmZ + 1.85);
    addBox(vmW3Crimson, 0.10, 0.68, 0.10, side * 3.2, getVietnamHeritageHeight(0, dtmZ) + 3.62, dtmZ + 1.95);
    addCyl(vmW3Gold, 0.16, 0.16, 0.34, 6, side * 3.2, getVietnamHeritageHeight(0, dtmZ) + 3.15, dtmZ + 1.95);
    addCyl(vmW3Bronze, 0.26, 0.18, 0.52, 6, side * 4.8, getVietnamHeritageHeight(side * 4.8, -35.8) + 0.26, -35.8);
    addCyl(vmW3Stone, 0.22, 0.28, 0.85, 6, side * 2.8, getVietnamHeritageHeight(side * 2.8, -35.6) + 0.42, -35.6);
    addBox(vmW3Brick, 2.2, 0.32, 1.15, side * 8.2, getVietnamHeritageHeight(side * 8.2, -10.5) + 0.16, -10.5);
    // Round 103: Framed museum-grade crimson-lacquer & gilded heritage display kiosks flanking Khuê Văn Các courtyard (replaces blank yellow boxes!)
    const eb6Y = getVietnamHeritageHeight(side * 10.2, 6.2);
    addBox(vmW3Stone, 0.44, 0.26, 2.02, side * 10.2, eb6Y + 0.13, 6.2);
    addBox(vmW3Wood, 0.11, 1.46, 1.66, side * 10.2, eb6Y + 0.96, 6.2);
    addBox(vmW3Crimson, 0.14, 1.14, 1.38, side * 10.2, eb6Y + 0.98, 6.2);
    addBox(vmW3Gold, 0.16, 0.07, 1.44, side * 10.2, eb6Y + 1.54, 6.2);
    addBox(vmW3Gold, 0.16, 0.07, 1.44, side * 10.2, eb6Y + 0.42, 6.2);
    addBox(vmW3Gold, 0.16, 0.13, 1.04, side * 10.2, eb6Y + 1.32, 6.2);
    for (let li = 0; li < 4; li++) {
      addBox(vmW3Gold, 0.155, 0.032, 0.96 - (li % 2) * 0.14, side * 10.2, eb6Y + 1.08 - li * 0.16, 6.2);
    }
    for (const pz of [-0.88, 0.88]) {
      addCyl(vmW3Crimson, 0.055, 0.065, 1.66, 6, side * 10.2, eb6Y + 1.02, 6.2 + pz);
    }
    const eb6Cap = createHueImperialHipRoofGeometry(0.78, 2.18, 0.20, 1.38, 0.38, 0.12, 4, 3, true);
    eb6Cap.translate(side * 10.2, eb6Y + 1.72, 6.2);
    vmW3Roof.push(eb6Cap);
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

  // 901-935. Unified Symmetric Hồ Văn Reflecting Lake, Kim Châu Islet & 2-Tier Curved-Roof Phương Đình (0, 84.5)
  const pdZ = 84.5;
  // Solid submerged granite lake floor (`26.8m × 15.4m`) + North lakeside promenade apron joining South Esplanade seamlessly
  addBox(vmW4Stone, 26.8, 0.50, 15.4, 0, hvY - 0.08, pdZ);
  addBox(vmW4Stone, 26.8, 0.44, 2.6, 0, hvY - 0.06, 77.1);
  // Calm emerald-jade Hồ Văn water plane seated cleanly inside raised granite basin (reusing shared pondWaterMat)
  const hoVanWaterGeo = new THREE.PlaneGeometry(25.2, 13.8);
  hoVanWaterGeo.rotateX(-Math.PI * 0.5);
  const hoVanWaterMesh = new THREE.Mesh(hoVanWaterGeo, pondWaterMat);
  hoVanWaterMesh.position.set(0, hvY + 0.24, pdZ);
  hoVanWaterMesh.name = 'HoVanReflectingWater';
  hoVanWaterMesh.receiveShadow = true;
  group.add(hoVanWaterMesh);

  // Raised granite perimeter embankment walls enclosing all 4 sides of Hồ Văn (top at hvY + 0.48)
  addBox(vmW4Stone, 26.8, 0.62, 0.68, 0, hvY + 0.17, 91.8);
  addBox(vmW4Stone, 11.4, 0.62, 0.68, -7.7, hvY + 0.17, 77.2);
  addBox(vmW4Stone, 11.4, 0.62, 0.68, 7.7, hvY + 0.17, 77.2);
  // North lakeside Chu Văn stone balustrades framing bridge entrance + 4 sculpted corner stone lanterns
  vmW4Stone.push(
    ...createPiercedBalustradeParts(-12.6, 77.2, -2.1, 77.2, hvY + 0.48, 0.72, 'chu_van'),
    ...createPiercedBalustradeParts(2.1, 77.2, 12.6, 77.2, hvY + 0.48, 0.72, 'chu_van')
  );
  for (const side of [-1, 1]) {
    addBox(vmW4Stone, 0.68, 0.62, 15.2, side * 13.0, hvY + 0.17, pdZ);
    vmW4Stone.push(
      ...createAncientStoneLanternParts(side * 12.6, hvY + 0.48, 77.5, 0.85),
      ...createAncientStoneLanternParts(side * 12.6, hvY + 0.48, 91.5, 0.85)
    );
  }

  // Kim Châu Islet (8.8m × 8.8m granite & Bát Tràng island centered at (0, 84.5)) + Stone Footbridge (z = 77.2..80.6)
  addBox(vmW4Stone, 8.8, 0.62, 8.8, 0, hvY + 0.25, pdZ);
  addBox(batTrangParts, 8.0, 0.06, 8.0, 0, hvY + 0.58, pdZ);
  addBox(vmW4Stone, 3.6, 0.42, 3.8, 0, hvY + 0.36, 78.9);
  for (const side of [-1, 1]) {
    addBox(vmW4Stone, 0.24, 0.56, 3.8, side * 1.72, hvY + 0.72, 78.9);
    addBox(vmW4Stone, 0.22, 0.20, 8.8, side * 4.28, hvY + 0.66, pdZ);
  }
  addBox(vmW4Stone, 8.8, 0.20, 0.22, 0, hvY + 0.66, pdZ + 4.28);

  // Hero 2-Tier Curved-Roof Phương Đình Hồ Văn centered symmetrically on Kim Châu Islet (0, 84.5)
  for (const dx of [-2.0, 2.0]) {
    for (const dz of [-2.0, 2.0]) {
      addBox(vmW4Stone, 0.54, 0.18, 0.54, dx, hvY + 0.65, pdZ + dz);
      addCyl(vmW4Crimson, 0.14, 0.16, 3.2, 8, dx, hvY + 2.28, pdZ + dz);
    }
  }
  for (const dz of [-2.0, 2.0]) {
    addBox(vmW4Crimson, 4.3, 0.28, 0.24, 0, hvY + 3.65, pdZ + dz);
    addBox(vmW4Gold, 4.1, 0.07, 0.28, 0, hvY + 3.52, pdZ + dz);
  }
  for (const dx of [-2.0, 2.0]) {
    addBox(vmW4Crimson, 0.24, 0.28, 4.3, dx, hvY + 3.65, pdZ);
  }
  const pdRoof1 = createHueImperialHipRoofGeometry(6.2, 6.2, 3.4, 3.4, 1.15, 0.26, 7, 5, false);
  pdRoof1.translate(0, hvY + 3.72, pdZ);
  kvcRoofParts.push(pdRoof1);
  addBox(wellPlasterParts, 3.1, 0.45, 3.1, 0, hvY + 4.90, pdZ);
  const pdRoof2 = createHueImperialHipRoofGeometry(3.9, 3.9, 0.35, 0.35, 1.05, 0.22, 6, 4, false);
  pdRoof2.translate(0, hvY + 5.10, pdZ);
  kvcRoofParts.push(pdRoof2);
  wellPlasterParts.push(...createLotusFinialParts(0, hvY + 6.20, pdZ, 0.72));

  // Dignified central offering altar & bronze incense cauldron inside Phương Đình
  addBox(vmW4Stone, 1.35, 0.76, 0.68, 0, hvY + 0.96, pdZ - 0.35);
  addCyl(vmW4Bronze, 0.18, 0.14, 0.32, 6, 0, hvY + 1.48, pdZ - 0.35);

  // 936-968. Courtyards 1–3 Outer Cloister Gardens (West-only `-28.5, 48.0` to keep East Hồ Hoàn Kiếm clear!), Six Arts plinths, literary stelae, Nhà Bia troughs & inner courtyard refinements
  for (const side of [-1, 1]) {
    if (side < 0) {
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
    }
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
    stoneParts.push(...createAncientStoneLanternParts(side * 15.5, bpY, 52.5, 0.88));
    addCyl(vmW4Bronze, 0.22, 0.16, 0.42, 6, side * 12.5, dtmExpY + 0.21, 46.8);
    addCyl(vmW4Brick, 0.24, 0.28, 0.52, 6, side * 18.5, getVietnamHeritageHeight(side * 18.5, 30.0) + 0.26, 30.0);
    // Round 103: Framed museum-grade crimson-lacquer & gilded heritage display kiosks flanking Trống Đồng plaza (replaces blank yellow boxes!)
    const eb16Y = getVietnamHeritageHeight(side * 9.5, 16.5);
    addBox(vmW4Stone, 0.44, 0.26, 2.02, side * 9.5, eb16Y + 0.13, 16.5);
    addBox(vmW4Wood, 0.11, 1.46, 1.66, side * 9.5, eb16Y + 0.96, 16.5);
    addBox(vmW4Crimson, 0.14, 1.14, 1.38, side * 9.5, eb16Y + 0.98, 16.5);
    addBox(vmW4Gold, 0.16, 0.07, 1.44, side * 9.5, eb16Y + 1.54, 16.5);
    addBox(vmW4Gold, 0.16, 0.07, 1.44, side * 9.5, eb16Y + 0.42, 16.5);
    addBox(vmW4Gold, 0.16, 0.13, 1.04, side * 9.5, eb16Y + 1.32, 16.5);
    for (let li = 0; li < 4; li++) {
      addBox(vmW4Gold, 0.155, 0.032, 0.96 - (li % 2) * 0.14, side * 9.5, eb16Y + 1.08 - li * 0.16, 16.5);
    }
    for (const pz of [-0.88, 0.88]) {
      addCyl(vmW4Crimson, 0.055, 0.065, 1.66, 6, side * 9.5, eb16Y + 1.02, 16.5 + pz);
    }
    const eb16Cap = createHueImperialHipRoofGeometry(0.78, 2.18, 0.20, 1.38, 0.38, 0.12, 4, 3, true);
    eb16Cap.translate(side * 9.5, eb16Y + 1.72, 16.5);
    vmW4Roof.push(eb16Cap);
    addCyl(vmW4Stone, 0.14, 0.18, 0.68, 5, side * 13.5, wellCenterY + 0.34, -12.5);
    addCyl(vmW4Stone, 0.14, 0.18, 0.68, 5, side * 13.5, wellCenterY + 0.34, -35.5);
    addBox(vmW4Stone, 1.65, 0.42, 0.48, side * 6.8, getVietnamHeritageHeight(side * 6.8, -34.8) + 0.21, -34.8);
    addBox(vmW4Stone, 0.42, 1.05, 0.42, side * 23.2, getVietnamHeritageHeight(side * 23.2, -10.0) + 0.52, -10.0);
    addBox(vmW4Brick, 2.4, 0.34, 1.25, side * 14.8, bpY + 0.17, 55.5);
  }
  addCyl(vmW4Stone, 0.38, 0.30, 0.72, 6, 0, getVietnamHeritageHeight(0, -7.8) + 0.36, -7.8);
  addBox(vmW4Wood, 0.10, 1.65, 0.10, -6.2, wellCenterY + 0.82, -10.5);
  // Open-sided 4-pillar Vietnamese heritage welcome pavilion (*Trạm Tiếp Đón Văn Miếu*) replacing charred dark box!
  const gbY = getVietnamHeritageHeight(15.8, 57.5);
  addBox(vmW4Stone, 3.1, 0.34, 2.6, 15.8, gbY + 0.17, 57.5);
  addBox(vmW4Brick, 2.6, 0.56, 0.16, 15.8, gbY + 0.62, 57.5 - 1.05);
  for (const gx of [-1.25, 1.25]) {
    for (const gz of [-1.02, 1.02]) {
      addCyl(vmW4Crimson, 0.095, 0.115, 2.35, 7, 15.8 + gx, gbY + 1.50, 57.5 + gz);
      addCyl(vmW4Stone, 0.14, 0.16, 0.14, 6, 15.8 + gx, gbY + 0.40, 57.5 + gz);
    }
  }
  addBox(vmW4Crimson, 2.75, 0.16, 0.16, 15.8, gbY + 2.62, 57.5 - 1.02);
  addBox(vmW4Crimson, 2.75, 0.16, 0.16, 15.8, gbY + 2.62, 57.5 + 1.02);
  addBox(vmW4Crimson, 0.16, 0.16, 2.25, 15.8 - 1.25, gbY + 2.62, 57.5);
  addBox(vmW4Crimson, 0.16, 0.16, 2.25, 15.8 + 1.25, gbY + 2.62, 57.5);
  addBox(vmW4Wood, 1.35, 0.78, 0.68, 15.8, gbY + 0.72, 57.5 - 0.15);
  addBox(vmW4Gold, 1.15, 0.34, 0.08, 15.8, gbY + 2.38, 57.5 + 1.06);
  const gbRoof = createHueImperialHipRoofGeometry(3.65, 3.15, 1.55, 0.95, 1.08, 0.28, 6, 4, true);
  gbRoof.translate(15.8, gbY + 2.64, 57.5);
  vmW4Roof.push(gbRoof);
  const gbLantern = createRibbedLanternShellGeometry(0.18, 0.42, 8, 6);
  gbLantern.translate(15.8, gbY + 2.15, 57.5);
  lanternSilkParts.push(gbLantern);
  const gbCore = createLanternCoreGeometry(0.18, 0.42);
  gbCore.translate(15.8, gbY + 2.15, 57.5);
  lanternCoreParts.push(gbCore);
  addGroundLightPool(15.8, gbY + 0.36, 57.5, 3.5, '#ffb454');

  // 969-1000. West Imperial Academy Annex (Trường Thi Khoa Cử - Thái Học Đường, x = -48, z = -34)
  // Authentic curved Vietnamese hip roofs, carved stone bases, X-frame exam drum, Golden Roll canopy,
  // 2 open Lều Chõng bamboo tents, Chu Văn An stele pavilion & elevated Proctor watchtower.
  const w4Ox = -48.0;
  const w4Oz = 26.0;
  const hallZ = -61.5 + w4Oz;
  const naY = getVietnamHeritageHeight(w4Ox, hallZ);

  const addW4CurvedHipRidges = (
    cx: number,
    cz: number,
    baseW: number,
    baseD: number,
    topW: number,
    topD: number,
    baseY: number,
    h: number,
    flare: number,
    radius: number,
    daoScale = 0
  ) => {
    for (const rx of [-1, 1]) {
      for (const rz of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const r = 1 - t;
          const x = cx + rx * (THREE.MathUtils.lerp(baseW, topW, t) * 0.5);
          const z = cz + rz * (THREE.MathUtils.lerp(baseD, topD, t) * 0.5);
          const concave = Math.pow(t, 1.38) * h;
          const cornerUp = flare * Math.pow(r, 2.55) * 1.1;
          pts.push(new THREE.Vector3(x, baseY + concave + cornerUp + 0.04, z));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        wellPlasterParts.push(createSmoothTaperedTubeGeometry(curve, 7, 6, () => radius));
        if (daoScale > 0) {
          const dd = createSculptedDauDaoGeo(daoScale);
          dd.rotateY(Math.atan2(-rz, rx));
          dd.translate(pts[0].x, pts[0].y - 0.04, pts[0].z);
          wellPlasterParts.push(dd);
        }
      }
    }
  };

  // Grounded courtyard terrace with crisp perimeter stone border curbs
  addBox(vmW4Stone, 24.0, 0.34, 12.0, w4Ox, naY + 0.17, -59.5 + w4Oz);
  addBox(vmW4Stone, 24.4, 0.14, 0.38, w4Ox, naY + 0.38, -53.5 + w4Oz);
  for (const side of [-1, 1]) {
    addBox(vmW4Stone, 0.38, 0.14, 12.2, w4Ox + side * 12.0, naY + 0.38, -59.5 + w4Oz);
  }
  // Rear brick garden wall crowned with pitched terracotta coping
  addBox(vmW4Brick, 26.0, 2.15, 0.45, w4Ox, naY + 1.08, -65.5 + w4Oz);
  const w4WallCoping = createHueImperialHipRoofGeometry(26.6, 1.15, 25.8, 0.16, 0.36, 0.06, 6, 3, true);
  w4WallCoping.translate(w4Ox, naY + 2.12, -65.5 + w4Oz);
  vmW4Roof.push(w4WallCoping);

  // Hero Centerpiece: Nhà Tiền Đường Thái Học (2-tier curved imperial hip roof)
  addBox(vmW4Stone, 10.8, 0.44, 5.8, w4Ox, naY + 0.36, hallZ);
  addBox(vmW4Stone, 3.8, 0.16, 1.15, w4Ox, naY + 0.24, hallZ + 3.35);
  addBox(vmW4Stone, 3.8, 0.16, 0.72, w4Ox, naY + 0.40, hallZ + 3.12);
  for (const side of [-1, 1]) {
    addBox(vmW4Stone, 0.24, 0.46, 1.25, w4Ox + side * 2.02, naY + 0.28, hallZ + 3.32);
  }
  for (const dx of [-4.2, -1.5, 1.5, 4.2]) {
    for (const dz of [-2.1, 2.1]) {
      addCyl(vmW4Stone, 0.23, 0.27, 0.22, 8, w4Ox + dx, naY + 0.68, hallZ + dz);
      addCyl(vmW4Crimson, 0.14, 0.16, 3.02, 8, w4Ox + dx, naY + 2.16, hallZ + dz);
    }
  }
  // Tie-beams, ironwood soffit & gold frieze molding
  for (const dz of [-2.1, 2.1]) {
    addBox(vmW4Crimson, 9.2, 0.24, 0.22, w4Ox, naY + 3.58, hallZ + dz);
    addBox(vmW4Gold, 8.9, 0.06, 0.26, w4Ox, naY + 3.45, hallZ + dz);
  }
  for (const dx of [-4.2, -1.5, 1.5, 4.2]) {
    addBox(vmW4Crimson, 0.20, 0.22, 4.4, w4Ox + dx, naY + 3.58, hallZ);
  }
  addBox(vmW4Wood, 10.2, 0.12, 5.2, w4Ox, naY + 3.64, hallZ);

  // Lower & upper curved imperial hip roofs + recessed Cổ Diêm clerestory collar
  const w4Roof1 = createHueImperialHipRoofGeometry(12.0, 7.2, 7.6, 3.6, 1.25, 0.26, 8, 5, false);
  w4Roof1.translate(w4Ox, naY + 3.62, hallZ);
  vmW4Roof.push(w4Roof1);
  addW4CurvedHipRidges(w4Ox, hallZ, 12.0, 7.2, 7.6, 3.6, naY + 3.62, 1.25, 0.26, 0.072, 0.72);
  addBox(vmW4Crimson, 7.2, 0.34, 3.2, w4Ox, naY + 4.86, hallZ);
  addBox(wellPlasterParts, 7.45, 0.10, 3.45, w4Ox, naY + 4.92, hallZ);
  const w4Roof2 = createHueImperialHipRoofGeometry(8.4, 4.4, 4.6, 0.28, 1.15, 0.22, 8, 5, false);
  w4Roof2.translate(w4Ox, naY + 4.90, hallZ);
  vmW4Roof.push(w4Roof2);
  addW4CurvedHipRidges(w4Ox, hallZ, 8.4, 4.4, 4.6, 0.28, naY + 4.90, 1.15, 0.22, 0.065, 0.62);
  addBox(wellPlasterParts, 4.8, 0.18, 0.26, w4Ox, naY + 6.08, hallZ);
  const w4Finials = createRoofFinialSetParts(w4Ox, naY + 6.14, hallZ, 4.4, 0, 0.56, false);
  wellPlasterParts.push(...w4Finials.mainParts, ...w4Finials.goldParts);

  const w4HallSign = createSignagePlaqueMesh(
    { text: 'THÁI HỌC ĐƯỜNG', subText: '太 學 堂', width: 2.25, height: 0.56, depth: 0.08, style: 'royal', motifSeed: 197 },
    signageCtx
  );
  w4HallSign.position.set(w4Ox, naY + 3.32, hallZ + 2.25);
  group.add(w4HallSign);

  // Carved altar table, bronze incense tripod, twin Lọng Vàng parasols & hanging lanterns
  addBox(vmW4Crimson, 2.8, 0.10, 0.96, w4Ox, naY + 1.44, hallZ - 1.0);
  addBox(vmW4Gold, 2.55, 0.24, 0.06, w4Ox, naY + 1.28, hallZ - 0.53);
  for (const lx of [-1.25, 1.25]) {
    for (const lz of [-1.38, -0.62]) {
      addBox(vmW4Crimson, 0.12, 0.86, 0.12, w4Ox + lx, naY + 1.0, hallZ + lz);
    }
  }
  const w4Tripod = createBronzeIncenseTripodParts(w4Ox, naY + 1.49, hallZ - 1.0, 0.55);
  for (const lp of w4Tripod.limestoneParts) lp.dispose();
  vmW4Bronze.push(...w4Tripod.bronzeParts);
  vmW4Gold.push(...w4Tripod.goldParts);
  for (const side of [-1, 1]) {
    const px = w4Ox + side * 2.55;
    addCyl(vmW4Crimson, 0.035, 0.045, 2.5, 6, px, naY + 1.82, hallZ - 1.0);
    vmW4Gold.push(new THREE.ConeGeometry(0.52, 0.34, 8).translate(px, naY + 3.08, hallZ - 1.0));
    addCyl(vmW4Gold, 0.50, 0.50, 0.10, 8, px, naY + 2.90, hallZ - 1.0);
    // Hanging eave silk lanterns
    const lX = w4Ox + side * 2.85;
    const lZ = hallZ + 2.1;
    addCyl(vmW4Gold, 0.015, 0.015, 0.32, 5, lX, naY + 3.30, lZ);
    const lSilk = createRibbedLanternShellGeometry(0.16, 0.30, 8, 5, 'pumpkin');
    lSilk.translate(lX, naY + 3.02, lZ);
    lanternSilkParts.push(colorizeGeo(lSilk, '#e63329'));
    const lCore = createLanternCoreGeometry(0.16, 0.30);
    lCore.translate(lX, naY + 3.02, lZ);
    lanternCoreParts.push(lCore);
    const lCap = createLanternCapGeometry(0.16, 0.30, true);
    lCap.translate(lX, naY + 3.02, lZ);
    goldParts.push(lCap);
  }

  // Twin Stone Nghê guardians flanking stairs & 4 sculpted Vietnamese stone lanterns
  for (const side of [-1, 1]) {
    vmW4Stone.push(...createGuardianBeastParts(w4Ox + side * 2.45, naY + 0.32, -57.6 + w4Oz, 0, 0.72, 'nghe'));
    for (const lz of [-55.2 + w4Oz, -60.8 + w4Oz]) {
      wellPlasterParts.push(...createAncientStoneLanternParts(w4Ox + side * 7.2, naY + 0.32, lz, 0.85));
    }
  }

  // Ceremonial Exam Drum (Trống Báo Giờ Thi) on open crossed wooden X-frame trestle
  const drX = w4Ox - 5.4;
  const drZ = -59.0 + w4Oz;
  for (const s of [-1, 1]) {
    const legA = new THREE.BoxGeometry(0.08, 1.05, 0.08);
    legA.rotateX(0.46);
    legA.translate(drX + s * 0.34, naY + 0.72, drZ);
    vmW4Wood.push(legA);
    const legB = new THREE.BoxGeometry(0.08, 1.05, 0.08);
    legB.rotateX(-0.46);
    legB.translate(drX + s * 0.34, naY + 0.72, drZ);
    vmW4Wood.push(legB);
  }
  addBox(vmW4Wood, 0.74, 0.07, 0.08, drX, naY + 0.56, drZ);
  addCyl(vmW4Crimson, 0.42, 0.42, 0.74, 12, drX, naY + 1.18, drZ, 0, 0, Math.PI * 0.5);
  addCyl(wellPlasterParts, 0.40, 0.40, 0.78, 12, drX, naY + 1.18, drZ, 0, 0, Math.PI * 0.5);
  for (const s of [-1, 1]) {
    const rim = new THREE.TorusGeometry(0.41, 0.025, 6, 12);
    rim.rotateY(Math.PI * 0.5);
    rim.translate(drX + s * 0.37, naY + 1.18, drZ);
    vmW4Gold.push(rim);
  }

  // Golden Roll Board (Bảng Vàng) framed in crimson posts with curved protective canopy roof
  const gbX = w4Ox + 5.4;
  const gbZ = -59.0 + w4Oz;
  addBox(vmW4Stone, 2.15, 0.24, 0.72, gbX, naY + 0.42, gbZ);
  for (const s of [-1, 1]) {
    addCyl(vmW4Crimson, 0.08, 0.09, 2.0, 8, gbX + s * 0.88, naY + 1.48, gbZ);
  }
  addBox(vmW4Crimson, 1.92, 0.14, 0.16, gbX, naY + 2.40, gbZ);
  const w4GbRoof = createHueImperialHipRoofGeometry(2.3, 1.15, 1.35, 0.18, 0.48, 0.12, 6, 4, true);
  w4GbRoof.translate(gbX, naY + 2.38, gbZ);
  vmW4Roof.push(w4GbRoof);
  const w4GoldRoll = createSignagePlaqueMesh(
    { text: 'BẢNG VÀNG', subText: '金 榜 題 名', width: 1.55, height: 1.15, depth: 0.08, style: 'royal', motifSeed: 198 },
    signageCtx
  );
  w4GoldRoll.position.set(gbX, naY + 1.42, gbZ);
  group.add(w4GoldRoll);

  // 2 Traditional Examination Tents (Lều Chõng Khoa Cử) with curved hip roofs & open 4-legged cots
  for (const exOff of [-9.6, 9.6]) {
    const ex = w4Ox + exOff;
    const ez = -56.8 + w4Oz;
    const ey = getVietnamHeritageHeight(ex, ez);
    for (const dx of [-0.95, 0.95]) {
      for (const dz of [-0.95, 0.95]) {
        addCyl(vmW4Wood, 0.045, 0.055, 2.02, 6, ex + dx, ey + 1.0, ez + dz);
      }
    }
    const tentRoof = createHueImperialHipRoofGeometry(2.9, 2.9, 0.32, 0.32, 0.88, 0.16, 6, 4, true);
    tentRoof.translate(ex, ey + 1.92, ez);
    vmW4Roof.push(tentRoof);
    addW4CurvedHipRidges(ex, ez, 2.9, 2.9, 0.32, 0.32, ey + 1.92, 0.88, 0.16, 0.036);
    wellPlasterParts.push(...createLotusFinialParts(ex, ey + 2.80, ez, 0.42));
    // Open 4-legged wooden chõng tre cot + slim writing desk
    addBox(vmW4Wood, 1.18, 0.06, 1.48, ex, ey + 0.42, ez - 0.08);
    for (const lx of [-0.52, 0.52]) {
      for (const lz of [-0.66, 0.66]) {
        addBox(vmW4Wood, 0.06, 0.42, 0.06, ex + lx, ey + 0.21, ez - 0.08 + lz);
      }
    }
    addBox(vmW4Wood, 0.68, 0.05, 0.42, ex, ey + 0.66, ez + 0.36);
    for (const lx of [-0.28, 0.28]) {
      addBox(vmW4Wood, 0.05, 0.26, 0.36, ex + lx, ey + 0.53, ez + 0.36);
    }
  }

  // Chu Văn An Stele Pavilion (Nhà Bia Chu Văn An) with curved hip roof & arched-top stone stele
  const cvaX = w4Ox - 16.5;
  const cvaZ = -58.0 + w4Oz;
  const cvaY = getVietnamHeritageHeight(cvaX, cvaZ);
  addBox(vmW4Stone, 3.8, 0.36, 3.8, cvaX, cvaY + 0.18, cvaZ);
  for (const dx of [-1.35, 1.35]) {
    for (const dz of [-1.35, 1.35]) {
      addCyl(vmW4Stone, 0.18, 0.22, 0.18, 6, cvaX + dx, cvaY + 0.45, cvaZ + dz);
      addCyl(vmW4Crimson, 0.11, 0.13, 2.58, 8, cvaX + dx, cvaY + 1.80, cvaZ + dz);
    }
  }
  addBox(vmW4Wood, 3.1, 0.14, 3.1, cvaX, cvaY + 3.06, cvaZ);
  const cvaRoof = createHueImperialHipRoofGeometry(4.4, 4.4, 0.42, 0.42, 1.28, 0.24, 6, 4, true);
  cvaRoof.translate(cvaX, cvaY + 3.05, cvaZ);
  vmW4Roof.push(cvaRoof);
  addW4CurvedHipRidges(cvaX, cvaZ, 4.4, 4.4, 0.42, 0.42, cvaY + 3.05, 1.28, 0.24, 0.055, 0.48);
  wellPlasterParts.push(...createLotusFinialParts(cvaX, cvaY + 4.33, cvaZ, 0.65));
  // Arched-top Chu Văn An stone stele
  addBox(vmW4Stone, 1.12, 0.28, 0.56, cvaX, cvaY + 0.50, cvaZ);
  addBox(vmW4Stone, 0.88, 1.28, 0.24, cvaX, cvaY + 1.26, cvaZ);
  const steleArch = new THREE.CylinderGeometry(0.44, 0.44, 0.24, 10, 1, false, 0, Math.PI);
  steleArch.rotateX(Math.PI * 0.5);
  steleArch.translate(cvaX, cvaY + 1.90, cvaZ);
  vmW4Stone.push(steleArch);

  // Proctor Watchtower (Chòi Giám Thị) with open railings, angled ladder & curved hip roof
  const ptX = w4Ox + 16.5;
  const ptZ = -58.0 + w4Oz;
  const ptY = getVietnamHeritageHeight(ptX, ptZ);
  for (const dx of [-1.05, 1.05]) {
    for (const dz of [-1.05, 1.05]) {
      addCyl(vmW4Wood, 0.09, 0.11, 3.85, 6, ptX + dx, ptY + 1.92, ptZ + dz);
    }
  }
  addBox(vmW4Wood, 2.4, 0.16, 2.4, ptX, ptY + 1.85, ptZ);
  // Open perimeter timber guardrails on 3 sides (leave front left open for ladder)
  for (const side of [-1, 1]) {
    addBox(vmW4Wood, 0.08, 0.08, 2.2, ptX + side * 1.1, ptY + 2.55, ptZ);
    for (const rz of [-0.65, 0.0, 0.65]) {
      addBox(vmW4Wood, 0.06, 0.68, 0.06, ptX + side * 1.1, ptY + 2.20, ptZ + rz);
    }
  }
  addBox(vmW4Wood, 2.2, 0.08, 0.08, ptX, ptY + 2.55, ptZ - 1.1);
  // Angled wooden access ladder from ground up to watchtower deck
  for (const lx of [-0.28, 0.28]) {
    const rail = new THREE.BoxGeometry(0.06, 2.2, 0.06);
    rail.rotateX(-0.46);
    rail.translate(ptX + lx, ptY + 0.94, ptZ + 1.56);
    vmW4Wood.push(rail);
  }
  for (let ri = 0; ri < 6; ri++) {
    const t = (ri + 0.5) / 6;
    addBox(vmW4Wood, 0.58, 0.04, 0.06, ptX, ptY + t * 1.78, ptZ + 2.02 - t * 0.92);
  }
  const ptRoof = createHueImperialHipRoofGeometry(3.2, 3.2, 0.36, 0.36, 0.96, 0.18, 6, 4, true);
  ptRoof.translate(ptX, ptY + 3.82, ptZ);
  vmW4Roof.push(ptRoof);
  addW4CurvedHipRidges(ptX, ptZ, 3.2, 3.2, 0.36, 0.36, ptY + 3.82, 0.96, 0.18, 0.042);
  wellPlasterParts.push(...createLotusFinialParts(ptX, ptY + 4.78, ptZ, 0.52));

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

  // 1331-1365. Courtyards 1–3 Outer Scholar Gardens (West-only `-28.5, z = -22..44` to keep East Hồ Hoàn Kiếm clear!), Tea Pavilions, Moon Gates, Stelae & Inner Accents
  for (const side of [-1, 1]) {
    if (side < 0) {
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
      addBox(vmW5Stone, 1.85, 0.18, 1.15, side * 25.5, tpY + 0.10, 24.0);
      const pgY = getVietnamHeritageHeight(ox, 42.5);
      addBox(vmW5Wood, 2.4, 0.16, 3.2, ox, pgY + 2.42, 42.5);
      addBox(vmW5Wood, 0.12, 2.45, 0.12, ox - 1.0, pgY + 1.18, 41.2);
      addBox(vmW5Wood, 0.12, 2.45, 0.12, ox + 1.0, pgY + 1.18, 41.2);
      addBox(vmW5Wood, 0.12, 2.45, 0.12, ox - 1.0, pgY + 1.18, 43.8);
      addBox(vmW5Wood, 0.12, 2.45, 0.12, ox + 1.0, pgY + 1.18, 43.8);
      addCyl(vmW5Stone, 0.32, 0.26, 0.64, 6, ox, getVietnamHeritageHeight(ox, -15.0) + 0.32, -15.0);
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
    }
    addBox(vmW5Stone, 0.82, 1.35, 0.24, side * 16.5, getVietnamHeritageHeight(side * 16.5, 8.5) + 0.68, 8.5);
    addBox(vmW5Wood, 1.15, 0.85, 0.58, side * 16.5, getVietnamHeritageHeight(side * 16.5, -4.0) + 0.42, -4.0);
    addBox(vmW5Wood, 0.14, 1.48, 1.65, side * 10.5, getVietnamHeritageHeight(side * 10.5, 50.0) + 0.74, 50.0);
    addBox(vmW5Wood, 0.55, 0.95, 0.95, side * 8.5, getVietnamHeritageHeight(side * 8.5, 54.5) + 0.48, 54.5);
    for (const tz of [6.5, -14.5]) {
      const ty = getVietnamHeritageHeight(side * 12.8, tz);
      addBox(vmW5Stone, 0.38, 0.92, 0.38, side * 12.8, ty + 0.46, tz);
      addBox(vmW5Roof, 0.52, 0.14, 0.52, side * 12.8, ty + 0.98, tz);
    }
    for (const kz of [6.5, 16.5]) {
      addCyl(vmW5Brick, 0.28, 0.22, 0.40, 6, side * 5.2, getVietnamHeritageHeight(side * 5.2, kz) + 0.20, kz);
    }
    if (side < 0) {
      const ox = side * 28.5;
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
    }
    // Sculpted stone lanterns & bonsai planters framing the Trống Đồng Đông Sơn courtyard plaza (breaks up bare tile grid!)
    for (const pz of [11.6, 20.4]) {
      const py = getVietnamHeritageHeight(side * 8.2, pz);
      if (pz < 15) {
        stoneParts.push(...createAncientStoneLanternParts(side * 8.2, py, pz, 0.90));
        const dCore = createLanternCoreGeometry(0.13, 0.22);
        dCore.translate(side * 8.2, py + 1.06, pz);
        lanternCoreParts.push(dCore);
        addGroundLightPool(side * 8.2, py + 0.035, pz, 3.2, '#ffb04a');
      } else {
        addVietnameseBonsai(wellPlasterParts, ironwoodParts, foliageCardParts, side * 8.2, py + 0.02, pz, 0.94, 305 + (side > 0 ? 1 : 0));
      }
    }
  }

  // 1366-1385. Hồ Văn Southern Perimeter Bollards & Symmetric North Lakeside Stone Benches
  for (let i = 0; i < 6; i++) {
    const bx = -12.0 + i * 4.8;
    addCyl(vmW5Stone, 0.14, 0.18, 0.68, 5, bx, hvY + 0.34, 92.6);
  }
  for (const side of [-1, 1]) {
    addBox(vmW5Stone, 1.65, 0.42, 0.48, side * 7.2, hvY + 0.36, 76.2);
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
        addBox(vmW20Plaster, 0.14, 0.14, hipLen, midX, midY, midZ, yaw, pitch, 0);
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
  //    Crimson structural tie-beams, dark-ironwood ceiling soffit (split so center portico clears y = 5.18!), outer bay gable walls, N/S steps with cheek curbs, hip ridges & side-gate plinths/ridges
  for (const side of [-1, 1]) {
    for (const pz of [-2.1, 2.1]) {
      addBox(vmW20Crimson, 3.0, 0.24, 0.22, side * 3.2, dtmExpY + 3.68, dtmExpZ + pz);
    }
    addBox(vmW20Wood, 3.0, 0.12, 4.4, side * 3.2, dtmExpY + 3.76, dtmExpZ);
    for (const rZ of [-1.4, 0.0, 1.4]) {
      addBox(vmW20Crimson, 2.85, 0.12, 0.14, side * 3.2, dtmExpY + 3.69, dtmExpZ + rZ);
    }
  }
  for (const pz of [-2.1, 2.1]) {
    addBox(vmW20Crimson, 3.8, 0.24, 0.22, 0, dtmExpY + 5.18, dtmExpZ + pz);
  }
  addBox(vmW20Wood, 3.8, 0.12, 4.4, 0, dtmExpY + 5.24, dtmExpZ);
  for (const rZ of [-1.45, -0.48, 0.48, 1.45]) {
    addBox(vmW20Crimson, 3.65, 0.14, 0.15, 0, dtmExpY + 5.16, dtmExpZ + rZ);
    addBox(vmW20Gold, 1.65, 0.06, 0.08, 0, dtmExpY + 5.12, dtmExpZ + rZ);
  }
  for (const px of [-4.6, -1.8, 1.8, 4.6]) {
    const tieY = Math.abs(px) < 2.5 ? dtmExpY + 5.18 : dtmExpY + 3.68;
    addBox(vmW20Crimson, 0.20, 0.22, 4.4, px, tieY, dtmExpZ);
  }
  for (const side of [-1, 1]) {
    // Authentic Đại Trung Môn side walls: warm weathered lime-plaster dado (`ô hộc`) + carved *Song Tiện* ironwood lattice panels
    const wallX = side * 4.72;
    addBox(vmW20Stone, 0.44, 0.24, 4.24, wallX, dtmExpY + 0.46, dtmExpZ);
    // Recessed weathered ochre/brick-trimmed lime-plaster dado (`y = 0.58..1.42`)
    addBox(ancientBrickParts, 0.28, 0.84, 4.10, wallX, dtmExpY + 1.00, dtmExpZ);
    for (const zBay of [-1.25, 0.0, 1.25]) {
      addBox(vmW20Plaster, 0.32, 0.58, 0.96, wallX, dtmExpY + 1.00, dtmExpZ + zBay);
      addBox(vmW20Wood, 0.36, 0.06, 1.04, wallX, dtmExpY + 1.30, dtmExpZ + zBay);
      addBox(vmW20Wood, 0.36, 0.06, 1.04, wallX, dtmExpY + 0.70, dtmExpZ + zBay);
    }
    // Carved dark-ironwood dado sill & upper header rail + crimson outer jamb stiles
    addBox(vmW20Wood, 0.42, 0.11, 4.24, wallX, dtmExpY + 1.46, dtmExpZ);
    addBox(vmW20Wood, 0.40, 0.12, 4.24, wallX, dtmExpY + 3.60, dtmExpZ);
    addBox(vmW20Wood, 0.34, 0.08, 4.14, wallX, dtmExpY + 2.74, dtmExpZ);
    for (const zPost of [-2.02, -0.68, 0.68, 2.02]) {
      addBox(vmW20Crimson, 0.34, 2.12, 0.14, wallX, dtmExpY + 2.52, dtmExpZ + zPost);
    }
    // Turned vertical *Song Tiện* ironwood lattice spindles leaving crisp see-through daylight gaps
    for (let si = -7; si <= 7; si++) {
      const sz = dtmExpZ + si * 0.25;
      if (Math.abs(Math.abs(si * 0.25) - 0.68) < 0.08 || Math.abs(Math.abs(si * 0.25) - 2.02) < 0.08) continue;
      addCyl(vmW20Wood, 0.032, 0.036, 2.06, 6, wallX, dtmExpY + 2.52, sz);
    }
    // 2-riser South & North entry steps with carved stone cheek curbs (`thành bậc`)
    addBox(vmW20Stone, 4.0, 0.20, 0.56, 0, dtmExpY + 0.28, dtmExpZ + side * 3.16);
    for (const sx of [-2.12, 2.12]) {
      addBox(vmW20Stone, 0.26, 0.44, 1.15, sx, dtmExpY + 0.22, dtmExpZ + side * 3.35);
    }
    // Thành Đức & Đạt Tài stone plinths & seated stone ridge beams (zero hovering white slab!)
    const sgX = side * 12.5;
    addBox(vmW20Stone, 4.6, 0.26, 1.12, sgX, dtmExpY + 0.13, dtmExpZ);
    addBox(vmW20Stone, 1.76, 0.12, 0.20, sgX, dtmExpY + 3.71, dtmExpZ);
  }
  // Curved flush lime-mortar hip ridges matching createHueImperialHipRoofGeometry on Đại Trung Môn
  const addDtmCurvedHipRidges = (
    cx: number,
    baseW: number,
    baseD: number,
    topW: number,
    topD: number,
    baseY: number,
    h: number,
    flare: number,
    radius: number
  ) => {
    for (const rx of [-1, 1]) {
      for (const rz of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const r = 1 - t;
          const x = cx + rx * (THREE.MathUtils.lerp(baseW, topW, t) * 0.5);
          const z = dtmExpZ + rz * (THREE.MathUtils.lerp(baseD, topD, t) * 0.5);
          const concave = Math.pow(t, 1.38) * h;
          const cornerUp = flare * Math.pow(r, 2.55) * 1.1;
          pts.push(new THREE.Vector3(x, baseY + concave + cornerUp + 0.04, z));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        vmW20Plaster.push(createSmoothTaperedTubeGeometry(curve, 7, 6, () => radius));
      }
    }
  };
  for (const side of [-1, 1]) {
    addDtmCurvedHipRidges(side * 3.4, 4.4, 7.2, 0.26, 2.8, dtmExpY + 3.72, 1.15, 0.24, 0.06);
  }
  addDtmCurvedHipRidges(0, 6.2, 7.6, 4.4, 3.8, dtmExpY + 5.18, 1.25, 0.28, 0.07);
  addDtmCurvedHipRidges(0, 5.2, 4.2, 3.0, 0.28, dtmExpY + 6.36, 1.15, 0.24, 0.065);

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
      addBox(vmW20Plaster, 0.15, 0.15, hipLen, rx * 6.46, dtmY + 5.14, dtmZ + rz * 1.96, yaw, pitch, 0);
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
    const hmShelterRoof = createHueImperialHipRoofGeometry(1.92, 1.36, 0.95, 0.22, 0.56, 0.14, 5, 3, false);
    hmShelterRoof.translate(w25HmX, w25HmY + 2.48, w25HmZ);
    w25Roof.push(hmShelterRoof);
    addBox(w25Plaster, 0.92, 0.10, 0.18, w25HmX, w25HmY + 3.02, w25HmZ);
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

    // Complete 3-side perimeter balustrade (North, West, East - matching South rail at -44.0) + corner newel caps + South stair cheek curbs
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

    // Diagonal *Bẩy Góc* eave brackets, 8 flush curved lime-mortar hip ridges (*Bờ Chảy*) + sculpted *Đầu Đao* corner crests
    const addThCurvedHipRidge = (
      rx: number,
      rz: number,
      baseW: number,
      baseD: number,
      topW: number,
      topD: number,
      baseY: number,
      h: number,
      flare: number,
      radius: number,
      daoScale: number
    ) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const r = 1 - t;
        const x = w25ThX + rx * (THREE.MathUtils.lerp(baseW, topW, t) * 0.5);
        const z = w25ThZ + rz * (THREE.MathUtils.lerp(baseD, topD, t) * 0.5);
        const concave = Math.pow(t, 1.38) * h;
        const cornerUp = flare * Math.pow(r, 2.55) * 1.1;
        pts.push(new THREE.Vector3(x, baseY + concave + cornerUp + 0.04, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      w25Plaster.push(createSmoothTaperedTubeGeometry(curve, 7, 6, () => radius));
      const dd = createSculptedDauDaoGeo(daoScale);
      dd.rotateY(Math.atan2(-rz, rx));
      dd.translate(pts[0].x, pts[0].y - 0.04, pts[0].z);
      w25Plaster.push(dd);
    };
    for (const w25Rx of [-1, 1]) {
      for (const w25Rz of [-1, 1]) {
        const w25DiagYaw = Math.atan2(w25Rx, w25Rz);
        addBox(w25Crimson, 0.16, 0.24, 0.68, w25ThX + w25Rx * 1.95, w25ThY + 4.48, w25ThZ + w25Rz * 1.95, w25DiagYaw);
        // Lower roof curved hip ridge (6.2 -> 3.2, h = 1.45, flare = 0.32) + upturned *đầu đao*
        addThCurvedHipRidge(w25Rx, w25Rz, 6.2, 6.2, 3.2, 3.2, w25ThY + 4.75, 1.45, 0.32, 0.075, 0.78);
        // Upper roof curved hip ridge (3.8 -> 0.6, h = 1.35, flare = 0.28) + upturned *đầu đao*
        addThCurvedHipRidge(w25Rx, w25Rz, 3.8, 3.8, 0.6, 0.6, w25ThY + 6.12, 1.35, 0.28, 0.068, 0.62);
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

  // Vertex-colored solid props with subtle stone micro-bump relief
  if (solidColorParts.length > 0) {
    const solidMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      bumpMap: stoneMat.bumpMap ?? wellPlasterMat.bumpMap ?? null,
      bumpScale: 0.015,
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
  if (lanternGlowPools.length > 0 && sharedShaders?.warmLightPool) {
    const lanternPoolMesh = new THREE.Mesh(mergeNormalized(lanternGlowPools), sharedShaders.warmLightPool.material);
    lanternPoolMesh.name = 'VanMieuLanternWarmGroundPools';
    lanternPoolMesh.renderOrder = 2;
    group.add(lanternPoolMesh);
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
