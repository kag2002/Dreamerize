import * as THREE from 'three';
import type { InkWashSharedUniforms } from './shaders';
import {
  attachInkBrushOutlines,
  createInkFoliageMaterial,
  createInkTrailMaterial,
  createInkWashObjectMaterial,
} from './shaders';
import type { InkWashTextureBundle } from './textures';
import { SW_LOTUS_LAKE, WATER_LEVEL, ZIGZAG_BRIDGE_ANCHOR, getBaseTerrainHeight, getRiverCenterX } from './terrain';

export interface CulturalLandmarksResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

function createUpturnedCurvedRoof(
  sides: number,
  innerR: number,
  outerR: number,
  height: number,
  flare: number,
): THREE.BufferGeometry {
  const steps = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let r = 0; r <= steps; r++) {
    const t = r / steps;
    const rad = THREE.MathUtils.lerp(innerR, outerR, t);
    const y = height * Math.pow(Math.max(0, 1.0 - t), 1.45) + flare * Math.pow(Math.max(0, t - 0.55) / 0.45, 2.2);
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const cf = 1.0 + 0.14 * t * t;
      positions.push(Math.cos(a) * rad * cf, y, Math.sin(a) * rad * cf);
      uvs.push(s / sides, t);
    }
  }
  const stride = sides + 1;
  for (let r = 0; r < steps; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a crisp circular Taiji (Yin-Yang) + Eight Trigrams (Bát Quái) stone plaza texture
 * that looks unmistakable from both walking level and high-altitude Bird's-Eye Top-Down View!
 */
function buildTaijiPlazaTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([240, 232, 218, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const cx = 256;
  const cy = 256;

  // Outer carved stone octagon border
  ctx.fillStyle = '#e8decb';
  ctx.fillRect(0, 0, 512, 512);

  // Outer Bagua ring
  ctx.strokeStyle = '#1d1f24';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 174, 0, Math.PI * 2);
  ctx.stroke();

  // Eight Bagua Trigrams (Bát Quái) radiating around the outer ring
  const trigrams = [
    [1, 1, 1],
    [0, 1, 1],
    [1, 0, 1],
    [0, 0, 1],
    [1, 1, 0],
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.fillStyle = '#18191e';
    for (let line = 0; line < 3; line++) {
      const y = -188 - line * 14;
      if (trigrams[i][line] === 1) {
        ctx.fillRect(-26, y, 52, 7);
      } else {
        ctx.fillRect(-26, y, 22, 7);
        ctx.fillRect(4, y, 22, 7);
      }
    }
    ctx.restore();
  }

  // Iconic Central Taiji (Âm Dương) Medallion
  const R = 166;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  // Yang half (warm Xuan ivory)
  ctx.fillStyle = '#f2eadc';
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  // Yin half (deep sumi black ink)
  ctx.fillStyle = '#18191d';
  ctx.beginPath();
  ctx.arc(cx, cy, R, -Math.PI / 2, Math.PI / 2, false);
  ctx.arc(cx, cy + R / 2, R / 2, Math.PI / 2, -Math.PI / 2, true);
  ctx.arc(cx, cy - R / 2, R / 2, Math.PI / 2, -Math.PI / 2, false);
  ctx.closePath();
  ctx.fill();

  // Complementary eyes (Yang dot in Yin, Vermilion-ringed Yin dot in Yang)
  ctx.fillStyle = '#f2eadc';
  ctx.beginPath();
  ctx.arc(cx, cy - R / 2, R * 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#18191d';
  ctx.beginPath();
  ctx.arc(cx, cy + R / 2, R * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Subtle vermilion spiritual heart rings inside both eyes
  ctx.strokeStyle = '#c8231c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy - R / 2, R * 0.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + R / 2, R * 0.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp 19×19 Classical Weiqi (Go) Board grid texture for the Northwest Courtyard.
 */
function buildWeiqiBoardTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([232, 222, 202, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = '#e7dbc6';
  ctx.fillRect(0, 0, 512, 512);

  const margin = 32;
  const span = 512 - margin * 2;
  const step = span / 18;

  ctx.strokeStyle = '#24262c';
  ctx.lineWidth = 2;
  for (let i = 0; i < 19; i++) {
    const p = margin + i * step;
    ctx.beginPath();
    ctx.moveTo(margin, p);
    ctx.lineTo(512 - margin, p);
    ctx.moveTo(p, margin);
    ctx.lineTo(p, 512 - margin);
    ctx.stroke();
  }

  // 9 Star points (Hoshi / Thiên Nguyên)
  const stars = [3, 9, 15];
  ctx.fillStyle = '#c8231c';
  for (const sx of stars) {
    for (const sy of stars) {
      ctx.beginPath();
      ctx.arc(margin + sx * step, margin + sy * step, sx === 9 && sy === 9 ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds an iconic circular Chinese Moon Gate (Cổng Trăng Nguyệt Môn) with curved tiled coping.
 */
function createMoonGate(
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  accentMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  // Rectangular outer garden wall with a clean circular moon portal cut out via Shape + Path hole
  const shape = new THREE.Shape();
  shape.moveTo(-4.6, 0);
  shape.lineTo(4.6, 0);
  shape.lineTo(4.6, 6.2);
  shape.lineTo(-4.6, 6.2);
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 2.75, 2.35, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const wallGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.65,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  wallGeo.translate(0, 0, -0.325);
  g.add(new THREE.Mesh(wallGeo, wallMat));

  // Decorative dark ink coping roof along top of moon gate
  const coping = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.36, 1.35), roofMat);
  coping.position.y = 6.38;
  g.add(coping);

  // Subtle vermilion circular rim accent around the moon portal
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.08, 8, 32), accentMat);
  rim.position.set(0, 2.75, 0);
  g.add(rim);

  return g;
}

/**
 * Builds an Imperial Stone Guardian Lion / Qilin Pedestal Sculpture (Thạch Sư / Kỳ Lân).
 */
function createGuardianLion(stoneMat: THREE.Material, darkMat: THREE.Material, vermilionMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 2.6), stoneMat);
  base.position.y = 0.67;
  g.add(base);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.82, 10, 8), darkMat);
  body.scale.set(0.88, 0.95, 1.32);
  body.position.set(0, 2.1, -0.15);
  g.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), darkMat);
  chest.position.set(0, 2.55, 0.45);
  g.add(chest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), darkMat);
  head.position.set(0, 3.12, 0.72);
  g.add(head);

  // Sculpted curling mane ring
  const mane = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.22, 8, 14), stoneMat);
  mane.position.set(0, 3.05, 0.48);
  g.add(mane);

  // Auspicious Vermilion Silk Ball under front paw (Sư Tử Hý Cầu)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), vermilionMat);
  ball.position.set(0.35, 1.65, 0.95);
  g.add(ball);

  return g;
}

/**
 * Builds an Ancient Bronze Ritual Ding Cauldron / Incense Burner (Cửu Đỉnh / Lư Hương Cổ).
 */
function createBronzeDingCauldron(bronzeMat: THREE.Material, emberMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // 3 sturdy curved tripod legs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 2.2, 8), bronzeMat);
    leg.position.set(Math.cos(a) * 1.15, 1.1, Math.sin(a) * 1.15);
    g.add(leg);
  }
  // Ribbed round cauldron bowl
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1.55, 14, 10, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.72), bronzeMat);
  bowl.position.y = 2.65;
  g.add(bowl);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.16, 8, 22), bronzeMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 3.65;
  g.add(rim);

  // Twin upright ritual loop handles (tai đỉnh)
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.11, 7, 14, Math.PI), bronzeMat);
    ear.position.set(side * 1.45, 3.75, 0);
    g.add(ear);
  }

  // Glowing vermilion ceremonial incense ember bed
  const ember = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.18, 16), emberMat);
  ember.position.y = 3.55;
  g.add(ember);

  return g;
}

/**
 * Populates all four quadrants, river bends, and connecting avenues with iconic Chinese cultural landmarks
 * so EVERY step and EVERY top-down Bird's-Eye quadrant looks rich, intentional, and art-filled!
 */
export function buildCulturalLandmarks(
  uniforms: InkWashSharedUniforms,
  textures: InkWashTextureBundle,
): CulturalLandmarksResult {
  const group = new THREE.Group();
  group.name = 'ChineseCulturalLandmarksGroup';

  const darkTimberMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#3a3026',
    outlineStrength: 0.8,
    useWoodMap: true,
    customMap: textures.woodGrain,
    uvRepeat: [2, 2],
    hatchStrength: 0.36,
  });
  const ochreTrimMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#c99a45',
    outlineStrength: 0.56,
    hatchStrength: 0.25,
  });
  const deepInkRoofMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#2a2d33',
    outlineStrength: 0.88,
    customMap: textures.roofTileInk,
    mapWeight: 0.82,
    uvRepeat: [4, 2.5],
    hatchStrength: 0.42,
    doubleSide: true,
  });
  const carvedStoneMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#908d86',
    outlineStrength: 0.78,
    customMap: textures.stoneWashInk,
    mapWeight: 0.75,
    uvRepeat: [2, 2],
    hatchStrength: 0.4,
  });
  const mossyRockMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#435a54',
    outlineStrength: 0.84,
    customMap: textures.stoneWashInk,
    mapWeight: 0.58,
    uvRepeat: [2, 2],
    hatchStrength: 0.46,
  });
  const paleWallMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#f1eadc',
    outlineStrength: 0.72,
    customMap: textures.stoneWashInk,
    mapWeight: 0.44,
    uvRepeat: [3, 2],
    hatchStrength: 0.28,
  });
  const bronzeMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#30433f',
    outlineStrength: 0.84,
    hatchStrength: 0.44,
  });
  const ivoryStoneMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#f4efe6',
    outlineStrength: 0.6,
  });
  const deepInkStoneMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#18191d',
    outlineStrength: 0.62,
  });
  const vermilionMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#c83e2b',
    accentColor: '#c83e2b',
    accentMix: 0.88,
    outlineStrength: 0.38,
    emissiveColor: '#c83e2b',
    emissiveStrength: 0.42,
  });
  const plumCardMat = createInkFoliageMaterial(uniforms, textures.plumBlossomFoliage, true);
  const pineCardMat = createInkFoliageMaterial(uniforms, textures.pineFoliage, false, '#2e6b62', 0.25);
  const incenseSmokeMat = createInkTrailMaterial(uniforms, '#c6bfb2', 0.36);

  const leapingKoiPivots: THREE.Group[] = [];
  const smokeRibbons: THREE.Mesh[] = [];
  const scratchObj = new THREE.Object3D();

  // =========================================================================
  // 1. LONG MÔN HÓA RỒNG — Dragon Gate & Leaping Carp Monument in River (0, 0, -48)
  // =========================================================================
  const dragonGateGroup = new THREE.Group();
  dragonGateGroup.name = 'LongMonDragonGate';
  const dgX = getRiverCenterX(-48);
  dragonGateGroup.position.set(dgX, WATER_LEVEL, -48);

  // Monumental stone archway rising heroically out of the Mirror Ink River
  const dgHalf = 6.2;
  for (const side of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 12.0, 8), carvedStoneMat);
    col.position.set(side * dgHalf, 5.2, 0);
    dragonGateGroup.add(col);

    const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 1), bronzeMat);
    baseRock.scale.set(1.2, 0.75, 1.1);
    baseRock.position.set(side * dgHalf, 0.2, 0);
    dragonGateGroup.add(baseRock);
  }
  const dgArch = new THREE.Mesh(new THREE.TorusGeometry(dgHalf, 0.58, 8, 28, Math.PI), carvedStoneMat);
  dgArch.position.y = 9.5;
  dragonGateGroup.add(dgArch);

  const dgRoof = new THREE.Mesh(createUpturnedCurvedRoof(4, 1.4, 10.6, 2.2, 1.15), deepInkRoofMat);
  dgRoof.scale.set(1.18, 1.0, 0.36);
  dgRoof.rotation.y = Math.PI * 0.25;
  dgRoof.position.y = 15.5;
  dragonGateGroup.add(dgRoof);
  for (const side of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.25, 5), deepInkRoofMat);
    finial.position.set(side * 7.6, 17.6, 0);
    finial.rotation.z = side * -0.48;
    dragonGateGroup.add(finial);
  }

  // Radiant Vermilion Dragon Pearl suspended beneath the arch apex
  const dgPearl = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 12), vermilionMat);
  dgPearl.position.y = 11.4;
  dragonGateGroup.add(dgPearl);

  // Two Giant Sculpted Koi arching mid-leap over the Dragon Gate!
  for (const side of [-1, 1]) {
    const leapPivot = new THREE.Group();
    leapPivot.position.set(side * 2.2, 4.5, side * 0.8);
    leapPivot.rotation.z = side * 0.55;

    const kBody = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), side > 0 ? ivoryStoneMat : deepInkStoneMat);
    kBody.scale.set(0.68, 0.62, 2.3);
    kBody.rotation.x = -Math.PI * 0.35;
    leapPivot.add(kBody);

    const kSpot = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), vermilionMat);
    kSpot.position.set(0, 0.85, 0.45);
    leapPivot.add(kSpot);

    const kTail = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.65, 4), vermilionMat);
    kTail.position.set(0, -1.65, -0.75);
    kTail.rotation.x = Math.PI * 0.68;
    leapPivot.add(kTail);

    dragonGateGroup.add(leapPivot);
    leapingKoiPivots.push(leapPivot);
  }
  group.add(dragonGateGroup);

  // =========================================================================
  // 2. THÁI CỰC BÁT QUÁI ĐÀI — 32m Southeast Taiji Yin-Yang Plaza & Bronze Ding (74, y, 82)
  // =========================================================================
  const taijiGroup = new THREE.Group();
  taijiGroup.name = 'TaijiBaguaPlaza';
  const tjY = getBaseTerrainHeight(74, 82);
  taijiGroup.position.set(74, tjY, 82);

  const taijiTex = buildTaijiPlazaTexture();
  const taijiTopMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#ffffff',
    outlineStrength: 0.25,
    customMap: taijiTex,
    mapWeight: 0.96,
  });

  // Circular raised altar with unmistakable high-contrast Yin-Yang & Bagua floor
  const taijiBase = new THREE.Mesh(new THREE.CylinderGeometry(16.8, 17.8, 0.65, 36), carvedStoneMat);
  taijiBase.position.y = 0.32;
  taijiGroup.add(taijiBase);

  const taijiDisc = new THREE.Mesh(new THREE.CircleGeometry(16.2, 48), taijiTopMat);
  taijiDisc.rotation.x = -Math.PI / 2;
  taijiDisc.position.y = 0.68;
  taijiGroup.add(taijiDisc);

  // 4 Ancient Bronze Ritual Ding Cauldrons with gentle rising incense smoke curls (Khói hương lững lờ)
  const smokeGeo = new THREE.PlaneGeometry(1.6, 8.5);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ding = createBronzeDingCauldron(bronzeMat, vermilionMat);
    ding.position.set(Math.cos(a) * 19.5, 0, Math.sin(a) * 19.5);
    ding.scale.setScalar(0.95);
    taijiGroup.add(ding);

    for (let s = 0; s < 2; s++) {
      const smoke = new THREE.Mesh(smokeGeo, incenseSmokeMat);
      smoke.position.set(Math.cos(a) * 19.5, 7.6, Math.sin(a) * 19.5);
      smoke.rotation.y = s * Math.PI * 0.5 + i * 0.4;
      taijiGroup.add(smoke);
      smokeRibbons.push(smoke);
    }
  }
  const tjMoonGate = createMoonGate(paleWallMat, deepInkRoofMat, vermilionMat);
  tjMoonGate.position.set(-21, 0, 0);
  tjMoonGate.rotation.y = Math.PI / 2;
  taijiGroup.add(tjMoonGate);
  group.add(taijiGroup);

  // =========================================================================
  // 3. KỲ BÀN CỜ VÂY THIÊN HẠ — Monumental 28m Walkable Weiqi Go Board (-72, y, -106)
  // =========================================================================
  const weiqiGroup = new THREE.Group();
  weiqiGroup.name = 'GiantWeiqiGoBoard';
  const wqY = getBaseTerrainHeight(-72, -106);
  weiqiGroup.position.set(-72, wqY, -106);

  const weiqiTex = buildWeiqiBoardTexture();
  const weiqiBoardMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#ffffff',
    outlineStrength: 0.32,
    customMap: weiqiTex,
    mapWeight: 0.95,
  });

  const boardPlinth = new THREE.Mesh(new THREE.BoxGeometry(28.5, 0.62, 28.5), darkTimberMat);
  boardPlinth.position.y = 0.31;
  weiqiGroup.add(boardPlinth);

  const boardTop = new THREE.Mesh(new THREE.PlaneGeometry(26.8, 26.8), weiqiBoardMat);
  boardTop.rotation.x = -Math.PI / 2;
  boardTop.position.y = 0.65;
  weiqiGroup.add(boardTop);

  // 42 Giant Walkable Sculpted Go Stones (21 Black Ink + 21 Ivory White) in a classical grand opening!
  const goStoneGeo = new THREE.SphereGeometry(0.68, 12, 8);
  goStoneGeo.scale(1.0, 0.42, 1.0);
  const blackStones = new THREE.InstancedMesh(goStoneGeo, deepInkStoneMat, 21);
  const whiteStones = new THREE.InstancedMesh(goStoneGeo, ivoryStoneMat, 21);

  const classicalCoords: Array<[number, number, boolean]> = [
    [3, 3, true], [15, 15, false], [15, 3, true], [3, 15, false],
    [9, 9, true], [5, 3, false], [3, 6, true], [13, 15, false],
    [15, 12, true], [6, 15, false], [12, 3, true], [15, 6, false],
    [9, 4, true], [9, 14, false], [4, 9, true], [14, 9, false],
    [7, 7, true], [11, 11, false], [11, 7, true], [7, 11, false],
    [8, 6, true], [10, 12, false], [6, 10, true], [12, 8, false],
    [5, 8, true], [13, 10, false], [8, 13, true], [10, 5, false],
    [2, 5, true], [16, 13, false], [5, 16, true], [13, 2, false],
    [10, 8, true], [8, 10, false], [9, 6, true], [9, 12, false],
    [6, 8, true], [12, 10, false], [7, 14, true], [11, 4, false],
    [4, 12, true], [14, 6, false],
  ];

  let bIdx = 0;
  let wIdx = 0;
  const gridOrigin = -11.7;
  const cell = 23.4 / 18;
  for (const [gx, gy, isBlack] of classicalCoords) {
    scratchObj.position.set(gridOrigin + gx * cell, 0.85, gridOrigin + gy * cell);
    scratchObj.rotation.set(0, 0, 0);
    scratchObj.scale.set(1, 1, 1);
    scratchObj.updateMatrix();
    if (isBlack && bIdx < 21) blackStones.setMatrixAt(bIdx++, scratchObj.matrix);
    else if (!isBlack && wIdx < 21) whiteStones.setMatrixAt(wIdx++, scratchObj.matrix);
  }
  blackStones.instanceMatrix.needsUpdate = true;
  whiteStones.instanceMatrix.needsUpdate = true;
  blackStones.computeBoundingSphere();
  whiteStones.computeBoundingSphere();
  weiqiGroup.add(blackStones, whiteStones);

  // Flanking viewing pavilion & bronze incense cauldron beside the Weiqi board
  const wqGate = createMoonGate(paleWallMat, deepInkRoofMat, vermilionMat);
  wqGate.position.set(0, 0, 17.5);
  weiqiGroup.add(wqGate);
  group.add(weiqiGroup);

  // =========================================================================
  // 4. HỒ LIÊN HOA & TÔM THỦY MẶC — Curved Antique Timber Bridge & 280 Ruffled Jade Lotus Pads (-78, 0, 94)
  // =========================================================================
  const swLotusGroup = new THREE.Group();
  swLotusGroup.name = 'SouthwestLotusAndShrimpLake';

  // Graceful arched antique-wood & ochre-gold trimmed bridge with carved balustrades (not a flat black bar!)
  const swBridgeLen = SW_LOTUS_LAKE.rz * 2 + 2;
  const deckMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#7a6347',
    outlineStrength: 0.62,
    useWoodMap: true,
    customMap: textures.woodGrain,
  });
  for (let i = 0; i < 22; i++) {
    const t = (i + 0.5) / 22;
    const z = SW_LOTUS_LAKE.z - swBridgeLen * 0.5 + t * swBridgeLen;
    const u = (z - SW_LOTUS_LAKE.z) / SW_LOTUS_LAKE.rz;
    const y = 0.95 + (1.0 - Math.min(1, u * u)) * 1.4;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 2.15), deckMat);
    plank.position.set(SW_LOTUS_LAKE.x, y, z);
    swLotusGroup.add(plank);

    // Warm ochre-gold carved side rails & posts every other bay
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.35), ochreTrimMat);
      rail.position.set(SW_LOTUS_LAKE.x + side * 2.05, y + 0.95, z);
      swLotusGroup.add(rail);
      if (i % 3 === 0) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.25, 6), darkTimberMat);
        post.position.set(SW_LOTUS_LAKE.x + side * 2.05, y + 0.6, z);
        swLotusGroup.add(post);
        if (i % 6 === 0) {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), vermilionMat);
          cap.position.set(SW_LOTUS_LAKE.x + side * 2.05, y + 1.32, z);
          swLotusGroup.add(cap);
        }
      }
    }
  }

  // Iconic Circular Moon Gate crowning the center of the Lotus Lake Bridge!
  const lakeMoonGate = createMoonGate(paleWallMat, deepInkRoofMat, vermilionMat);
  lakeMoonGate.position.set(SW_LOTUS_LAKE.x, 2.25, SW_LOTUS_LAKE.z);
  lakeMoonGate.scale.setScalar(0.88);
  swLotusGroup.add(lakeMoonGate);

  // 280 Organic Ruffled Mineral Jade-Green (#2E6B62) Lotus Pads (alpha-card watercolor) + 96 Lotus Blossoms!
  const padCount = 280;
  const blossomCount = 96;
  const padGeo = new THREE.PlaneGeometry(2.6, 2.6);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = createInkFoliageMaterial(uniforms, textures.lotusLeaf, false, '#2e6b62', 0.14);
  const padMesh = new THREE.InstancedMesh(padGeo, padMat, padCount);
  padMesh.name = 'InstancedInkLotusPads';

  const blossomGeo = new THREE.ConeGeometry(0.46, 0.62, 6);
  blossomGeo.rotateX(Math.PI);
  const blossomMesh = new THREE.InstancedMesh(blossomGeo, vermilionMat, blossomCount);
  blossomMesh.name = 'InstancedVermilionLotusBlossoms';

  let pSeed = 91827;
  const rand = () => {
    pSeed = (pSeed * 1664525 + 1013904223) >>> 0;
    return pSeed / 4294967296;
  };

  let blIdx = 0;
  for (let i = 0; i < padCount; i++) {
    const inSW = i < 165;
    const cx = inSW ? SW_LOTUS_LAKE.x : ZIGZAG_BRIDGE_ANCHOR.x;
    const cz = inSW ? SW_LOTUS_LAKE.z : ZIGZAG_BRIDGE_ANCHOR.z;
    const rx = inSW ? SW_LOTUS_LAKE.rx * 0.88 : 22.0;
    const rz = inSW ? SW_LOTUS_LAKE.rz * 0.88 : 16.0;
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand());
    const lx = cx + Math.cos(a) * rx * r;
    const lz = cz + Math.sin(a) * rz * r;
    const sc = 0.72 + rand() * 1.12;

    scratchObj.position.set(lx, WATER_LEVEL + 0.08 + (i % 4) * 0.05, lz);
    scratchObj.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    scratchObj.scale.set(sc, 1.0, sc);
    scratchObj.updateMatrix();
    padMesh.setMatrixAt(i, scratchObj.matrix);

    if (blIdx < blossomCount && i % 2 === 0) {
      scratchObj.position.set(lx + 0.15, WATER_LEVEL + 0.42, lz - 0.1);
      scratchObj.rotation.set(0, rand() * Math.PI * 2, 0);
      scratchObj.scale.setScalar(0.75 + rand() * 0.55);
      scratchObj.updateMatrix();
      blossomMesh.setMatrixAt(blIdx++, scratchObj.matrix);
    }
  }
  padMesh.instanceMatrix.needsUpdate = true;
  blossomMesh.instanceMatrix.needsUpdate = true;
  padMesh.computeBoundingSphere();
  blossomMesh.computeBoundingSphere();
  swLotusGroup.add(padMesh, blossomMesh);
  group.add(swLotusGroup);

  // =========================================================================
  // 5. VƯỜN HỒNG MAI TỨ QUÝ & LẦU THƯỞNG NGUYỆT — NE Plum Pavilion w/ Layered Alpha-Card Blossoms
  // =========================================================================
  const plumGroup = new THREE.Group();
  plumGroup.name = 'NortheastPlumBlossomGarden';
  const plY = getBaseTerrainHeight(78, -142);
  plumGroup.position.set(78, plY, -142);

  // Moon-Viewing Octagonal Pavilion (Lầu Thưởng Nguyệt) with ochre-gold frieze & upturned eaves
  const plBase = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 0.72, 8), carvedStoneMat);
  plBase.position.y = 0.36;
  plumGroup.add(plBase);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.6, 7), darkTimberMat);
    col.position.set(Math.cos(a) * 5.8, 2.95, Math.sin(a) * 5.8);
    plumGroup.add(col);
  }
  const plTrim = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.16, 6, 8), ochreTrimMat);
  plTrim.rotation.x = Math.PI / 2;
  plTrim.position.y = 5.05;
  plumGroup.add(plTrim);

  const plRoof = new THREE.Mesh(createUpturnedCurvedRoof(8, 0.2, 8.6, 2.8, 0.95), deepInkRoofMat);
  plRoof.position.y = 5.15;
  plumGroup.add(plRoof);

  const gardenMoonGate = createMoonGate(paleWallMat, deepInkRoofMat, vermilionMat);
  gardenMoonGate.position.set(-16.5, 0, 8.0);
  gardenMoonGate.rotation.y = 0.75;
  plumGroup.add(gardenMoonGate);

  // 16 Sculpted Sumi-e Crimson Plum Trees using layered alpha-card brush blossoms (ZERO polygon balls!)
  const plumTrunkGeo = new THREE.CylinderGeometry(0.14, 0.26, 3.8, 6);
  const cardGeo = new THREE.PlaneGeometry(5.2, 4.6);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = 13.5 + (i % 3) * 5.2;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    const tMesh = new THREE.Mesh(plumTrunkGeo, darkTimberMat);
    tMesh.position.set(tx, 1.85, tz);
    tMesh.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.24;
    plumGroup.add(tMesh);

    // Layered horizontal + crossed vertical brush cards for authentic Sumi-e plum crown!
    const hCard = new THREE.Mesh(cardGeo, plumCardMat);
    hCard.position.set(tx, 4.2, tz);
    hCard.rotation.set(-Math.PI * 0.44, a, 0.1);
    plumGroup.add(hCard);

    const vCard = new THREE.Mesh(cardGeo, plumCardMat);
    vCard.position.set(tx, 4.0, tz);
    vCard.rotation.set(-0.15, a + Math.PI * 0.5, 0);
    plumGroup.add(vCard);
  }
  group.add(plumGroup);

  // =========================================================================
  // 6. IMPERIAL STONE GUARDIAN LIONS & AVENUE STONE LANTERNS (100+ Thạch Đăng)
  // =========================================================================
  // Twin Guardian Lions flanking the Grand Welcome Plaza northern entrance & Pagoda approach
  const lionSpots: Array<[number, number, number]> = [
    [-14, 114, 0.15],
    [14, 114, -0.15],
    [-16, -132, 0.2],
    [16, -132, -0.2],
    [88, 28, -Math.PI / 2],
    [88, 16, -Math.PI / 2],
  ];
  for (const [lx, lz, rot] of lionSpots) {
    const lion = createGuardianLion(carvedStoneMat, bronzeMat, vermilionMat);
    lion.position.set(lx, getBaseTerrainHeight(lx, lz) - 0.05, lz);
    lion.rotation.y = rot;
    lion.scale.setScalar(1.22);
    group.add(lion);
  }

  // 100 Instanced Traditional Stone Pagoda Lanterns (Thạch Đăng) lighting all avenues & plazas
  const lanternPositions: Array<[number, number]> = [];
  for (let i = 0; i < 100; i++) {
    const a = (i / 100) * Math.PI * 2;
    const ring = i < 36 ? 68 : i < 72 ? 128 : 178;
    const lx = Math.cos(a) * ring + Math.sin(i * 1.9) * 12;
    const lz = Math.sin(a) * ring + Math.cos(i * 1.7) * 12;
    const h = getBaseTerrainHeight(lx, lz);
    if (h > 0.6 && h < 12.0) {
      lanternPositions.push([lx, lz]);
    }
  }

  const stPostGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.8, 6);
  const stGlowGeo = new THREE.SphereGeometry(0.26, 7, 6);
  const stCapGeo = createUpturnedCurvedRoof(6, 0.1, 0.95, 0.55, 0.22);

  const stPosts = new THREE.InstancedMesh(stPostGeo, carvedStoneMat, lanternPositions.length);
  const stGlows = new THREE.InstancedMesh(stGlowGeo, vermilionMat, lanternPositions.length);
  const stCaps = new THREE.InstancedMesh(stCapGeo, deepInkRoofMat, lanternPositions.length);

  for (let i = 0; i < lanternPositions.length; i++) {
    const [lx, lz] = lanternPositions[i];
    const ly = getBaseTerrainHeight(lx, lz);
    scratchObj.position.set(lx, ly + 1.35, lz);
    scratchObj.rotation.set(0, i * 0.6, 0);
    scratchObj.scale.set(1, 1, 1);
    scratchObj.updateMatrix();
    stPosts.setMatrixAt(i, scratchObj.matrix);

    scratchObj.position.set(lx, ly + 2.95, lz);
    scratchObj.updateMatrix();
    stGlows.setMatrixAt(i, scratchObj.matrix);

    scratchObj.position.set(lx, ly + 3.22, lz);
    scratchObj.updateMatrix();
    stCaps.setMatrixAt(i, scratchObj.matrix);
  }
  stPosts.instanceMatrix.needsUpdate = true;
  stGlows.instanceMatrix.needsUpdate = true;
  stCaps.instanceMatrix.needsUpdate = true;
  stPosts.computeBoundingSphere();
  stGlows.computeBoundingSphere();
  stCaps.computeBoundingSphere();
  group.add(stPosts, stGlows, stCaps);

  // =========================================================================
  // 7. TỨ PHƯƠNG TỨ QUÝ ĐÌNH & TRƯỜNG LANG TÔ CHÂU (Suzhou Covered Winding Corridors)
  // =========================================================================
  const cornerSanctuariesGroup = new THREE.Group();
  cornerSanctuariesGroup.name = 'FourCornerSeasonalSanctuaries';

  // Organically vertex-displaced Taihu Scholar Rock geometry (no raw dodecahedrons!)
  const cornerRockGeo = new THREE.IcosahedronGeometry(1.55, 2);
  const crPos = cornerRockGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < crPos.count; i++) {
    const vx = crPos.getX(i);
    const vy = crPos.getY(i);
    const vz = crPos.getZ(i);
    const crag = 1.0 + Math.sin(vx * 3.8 + vy * 2.9) * 0.28 + Math.cos(vz * 4.3 - vx * 2.5) * 0.22;
    crPos.setXYZ(i, vx * crag, vy * crag * 1.45, vz * crag);
  }
  cornerRockGeo.computeVertexNormals();

  const cornerSites: Array<{ x: number; z: number; rot: number; hasDing: boolean }> = [
    { x: -178, z: -178, rot: Math.PI * 0.25, hasDing: true }, // NW: Đông Tùng Đình
    { x: 178, z: -178, rot: -Math.PI * 0.25, hasDing: false }, // NE: Xuân Mai Đình
    { x: -178, z: 178, rot: Math.PI * 0.75, hasDing: false }, // SW: Thu Trúc Đình
    { x: 178, z: 178, rot: -Math.PI * 0.75, hasDing: true }, // SE: Hạ Liên Đình
    { x: 132, z: 152, rot: -Math.PI * 0.65, hasDing: true }, // Inner SE Courtyard
    { x: 132, z: 192, rot: -Math.PI * 0.82, hasDing: false }, // Far SE Promenade Pavilion
  ];

  const cornerRoofGeo = createUpturnedCurvedRoof(6, 0.16, 6.2, 2.35, 0.8);
  const cornerColGeo = new THREE.CylinderGeometry(0.15, 0.19, 3.9, 6);
  const cornerPlinthGeo = new THREE.CylinderGeometry(5.2, 5.8, 0.6, 6);
  const cornerLanternGeo = new THREE.SphereGeometry(0.32, 8, 6);

  for (let sIdx = 0; sIdx < cornerSites.length; sIdx++) {
    const site = cornerSites[sIdx];
    const sy = getBaseTerrainHeight(site.x, site.z);
    const pavilion = new THREE.Group();
    pavilion.position.set(site.x, sy, site.z);
    pavilion.rotation.y = site.rot;

    const plinth = new THREE.Mesh(cornerPlinthGeo, carvedStoneMat);
    plinth.position.y = 0.3;
    pavilion.add(plinth);

    for (let c = 0; c < 6; c++) {
      const ca = (c / 6) * Math.PI * 2;
      const col = new THREE.Mesh(cornerColGeo, darkTimberMat);
      col.position.set(Math.cos(ca) * 4.3, 2.45, Math.sin(ca) * 4.3);
      pavilion.add(col);
    }

    const roof = new THREE.Mesh(cornerRoofGeo, deepInkRoofMat);
    roof.position.y = 4.35;
    pavilion.add(roof);

    const finial = new THREE.Mesh(cornerLanternGeo, vermilionMat);
    finial.position.y = 6.95;
    pavilion.add(finial);

    const gate = createMoonGate(paleWallMat, deepInkRoofMat, vermilionMat);
    gate.position.set(0, 0, 11.2);
    gate.scale.setScalar(0.82);
    pavilion.add(gate);

    if (site.hasDing) {
      const ding = createBronzeDingCauldron(bronzeMat, vermilionMat);
      ding.position.set(0, 0, 7.6);
      ding.scale.setScalar(0.75);
      pavilion.add(ding);
    }

    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2 + 0.35;
      const kr = 11.5 + (k % 3) * 4.5;
      const rx = Math.cos(ka) * kr;
      const rz = Math.sin(ka) * kr;
      if (k % 2 === 0) {
        const rock = new THREE.Mesh(cornerRockGeo, mossyRockMat);
        rock.scale.set(1.05, 1.15 + (k % 3) * 0.25, 0.95);
        rock.position.set(rx, 1.15, rz);
        rock.rotation.set(0.12 * k, ka, 0.08 * k);
        pavilion.add(rock);
      } else {
        const trunk = new THREE.Mesh(plumTrunkGeo, darkTimberMat);
        trunk.position.set(rx, 1.85, rz);
        trunk.rotation.z = (k % 2 === 0 ? 1 : -1) * 0.2;
        pavilion.add(trunk);

        const mat = sIdx % 2 === 0 ? plumCardMat : pineCardMat;
        const hCanopy = new THREE.Mesh(cardGeo, mat);
        hCanopy.position.set(rx, 4.1, rz);
        hCanopy.rotation.set(-Math.PI * 0.44, ka, 0);
        pavilion.add(hCanopy);

        const vCanopy = new THREE.Mesh(cardGeo, mat);
        vCanopy.position.set(rx, 3.9, rz);
        vCanopy.rotation.set(-0.15, ka + Math.PI * 0.5, 0);
        pavilion.add(vCanopy);
      }
    }

    cornerSanctuariesGroup.add(pavilion);
  }
  group.add(cornerSanctuariesGroup);

  // =========================================================================
  // 8. TRƯỜNG LANG TÔ CHÂU — 4 Suzhou Covered Winding Garden Corridors!
  //    Weaves classical Chinese architecture smoothly through the entire landscape
  // =========================================================================
  const corridorGroup = new THREE.Group();
  corridorGroup.name = 'SuzhouCoveredCorridors';

  const buildCoveredCorridor = (pts: THREE.Vector3[], bays: number) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i < bays; i++) {
      const t0 = i / bays;
      const t1 = (i + 1) / bays;
      const p0 = curve.getPoint(t0);
      const p1 = curve.getPoint(t1);
      const midX = (p0.x + p1.x) * 0.5;
      const midZ = (p0.z + p1.z) * 0.5;
      const y = getBaseTerrainHeight(midX, midZ);
      if (y < 0.45) continue;

      const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      const angle = Math.atan2(p1.x - p0.x, p1.z - p0.z);

      const bay = new THREE.Group();
      bay.position.set(midX, y, midZ);
      bay.rotation.y = angle;

      // Raised stone curb floor + ochre timber beam + pitched dark-tile canopy roof
      const floor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, segLen + 0.15), carvedStoneMat);
      floor.position.y = 0.14;
      bay.add(floor);

      const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.18, segLen + 0.4), deepInkRoofMat);
      roofSlopeL.position.set(-1.05, 3.85, 0);
      roofSlopeL.rotation.z = 0.34;
      bay.add(roofSlopeL);

      const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.18, segLen + 0.4), deepInkRoofMat);
      roofSlopeR.position.set(1.05, 3.85, 0);
      roofSlopeR.rotation.z = -0.34;
      bay.add(roofSlopeR);

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, segLen + 0.5), ochreTrimMat);
      ridge.position.y = 4.28;
      bay.add(ridge);

      // Pair of dark timber columns + warm red hanging lantern every 2nd bay
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.4, 6), darkTimberMat);
        col.position.set(side * 1.48, 1.9, 0);
        bay.add(col);
      }
      if (i % 2 === 0) {
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), vermilionMat);
        lantern.scale.set(0.9, 1.25, 0.9);
        lantern.position.set(0, 3.35, 0);
        bay.add(lantern);
      }

      corridorGroup.add(bay);
    }
  };

  // Corridor A: SE Garden Promenade linking Taiji Plaza toward Bi Lâm Stele Forest
  buildCoveredCorridor(
    [new THREE.Vector3(88, 0, 66), new THREE.Vector3(102, 0, 50), new THREE.Vector3(108, 0, 36)],
    7,
  );
  // Corridor B: Northern Scenic Cloister linking Bảo Tháp Mặc Vân toward Vườn Hồng Mai
  buildCoveredCorridor(
    [new THREE.Vector3(24, 0, -150), new THREE.Vector3(44, 0, -152), new THREE.Vector3(60, 0, -148)],
    7,
  );
  // Corridor C: Western Garden Gallery linking Tĩnh Viện Thiền Đá toward Kỳ Bàn Cờ Vây
  buildCoveredCorridor(
    [new THREE.Vector3(-110, 0, -68), new THREE.Vector3(-96, 0, -84), new THREE.Vector3(-82, 0, -96)],
    7,
  );
  // Corridor D: Southern Lakefront Cloister curving beside Quảng Trường Nghênh Phong & SW Lotus Lake
  buildCoveredCorridor(
    [new THREE.Vector3(-38, 0, 138), new THREE.Vector3(-56, 0, 128), new THREE.Vector3(-68, 0, 118)],
    7,
  );
  group.add(corridorGroup);

  // Attach hand-inked calligraphic brush outlines across Dragon Gate, Moon Gates, Ding Cauldrons, Lions & Corridors
  attachInkBrushOutlines(group, uniforms, { thickness: 0.9, inkHex: '#121316', maxMeshes: 420 });

  // =========================================================================
  // Zero-allocation per-frame animation update
  // =========================================================================
  const update = (_dt: number, elapsed: number) => {
    for (let i = 0; i < leapingKoiPivots.length; i++) {
      const p = leapingKoiPivots[i];
      p.position.y = 4.6 + Math.sin(elapsed * 2.2 + i * Math.PI) * 0.68;
    }
    dgPearl.position.y = 11.4 + Math.sin(elapsed * 1.5) * 0.32;

    // Gentle rising incense smoke drift ("Khí" motion) above the Bronze Ding Cauldrons
    for (let i = 0; i < smokeRibbons.length; i++) {
      const sm = smokeRibbons[i];
      sm.position.y = 7.4 + Math.sin(elapsed * 0.7 + i * 0.8) * 0.55;
      sm.rotation.z = Math.sin(elapsed * 0.55 + i) * 0.08;
    }
  };

  return { group, update };
}
