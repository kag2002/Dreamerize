import * as THREE from 'three';
import type {
  FurinBellVariant,
  HeroAnimatedPivot,
  WindChimeBuilderContext,
  WindChimeHeroLandmarksResult,
} from './windChimeBuilderTypes';
import { createLotusFinialParts, createSculptedRockGeometry } from './vietnamGeometryHelpers';

interface HeroMaterials {
  sakuraBark: THREE.MeshStandardMaterial;
  sakuraBlossom: THREE.MeshStandardMaterial;
  granite: THREE.MeshStandardMaterial;
  mossyStone: THREE.MeshStandardMaterial;
  darkGranite: THREE.MeshStandardMaterial;
  inscribedFace: THREE.MeshStandardMaterial;
  cedarWood: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  vermilion: THREE.MeshStandardMaterial;
  darkRoof: THREE.MeshStandardMaterial;
  bronzeBell: THREE.MeshStandardMaterial;
  goldAccent: THREE.MeshStandardMaterial;
  shojiGlow: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  moss: THREE.MeshStandardMaterial;
  waterBasin: THREE.MeshStandardMaterial;
  bambooCulm: THREE.MeshStandardMaterial;
  charredBamboo: THREE.MeshStandardMaterial;
  cushionRed: THREE.MeshStandardMaterial;
  tatami: THREE.MeshStandardMaterial;
  cord: THREE.MeshStandardMaterial;
}

/**
 * Generates a tileable engraved granite calligraphy texture for memorial steles (Sekihi).
 */
function createInscribedSteleTexture(size = 256): THREE.DataTexture {
  const buf = new Uint8Array(size * size * 4);
  const strokes: Array<{ x: number; y0: number; y1: number; w: number; cross?: number }> = [
    { x: 0.50, y0: 0.14, y1: 0.22, w: 0.045, cross: 0.12 },
    { x: 0.50, y0: 0.27, y1: 0.36, w: 0.040, cross: 0.10 },
    { x: 0.50, y0: 0.41, y1: 0.50, w: 0.045, cross: 0.13 },
    { x: 0.50, y0: 0.55, y1: 0.64, w: 0.040, cross: 0.11 },
    { x: 0.50, y0: 0.69, y1: 0.80, w: 0.042, cross: 0.12 },
    { x: 0.28, y0: 0.22, y1: 0.72, w: 0.028 },
    { x: 0.72, y0: 0.22, y1: 0.72, w: 0.028 },
  ];

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const grain =
        Math.sin(u * 90.0 + v * 17.0) * 6.0 +
        Math.cos(v * 110.0 - u * 23.0) * 5.0;
      let r = 82 + grain;
      let g = 84 + grain;
      let b = 80 + grain;

      // Carved outer frame border
      const inBorder =
        (Math.abs(u - 0.12) < 0.022 || Math.abs(u - 0.88) < 0.022) && v > 0.08 && v < 0.92;
      const inTopBot =
        (Math.abs(v - 0.08) < 0.018 || Math.abs(v - 0.92) < 0.018) && u > 0.10 && u < 0.90;
      if (inBorder || inTopBot) {
        r = 166;
        g = 152;
        b = 118;
      }

      // Vertical incised gold-leaf calligraphy glyph strokes
      for (const st of strokes) {
        const vertHit =
          v >= st.y0 &&
          v <= st.y1 &&
          Math.abs(u - st.x + Math.sin(v * 35.0) * 0.008) < st.w * 0.5;
        const midY = (st.y0 + st.y1) * 0.5;
        const crossHit =
          st.cross !== undefined &&
          Math.abs(v - midY) < 0.016 &&
          Math.abs(u - st.x) < st.cross;
        if (vertHit || crossHit) {
          r = 212;
          g = 186;
          b = 114;
        }
      }

      const idx = (py * size + px) * 4;
      buf[idx] = Math.max(0, Math.min(255, r | 0));
      buf[idx + 1] = Math.max(0, Math.min(255, g | 0));
      buf[idx + 2] = Math.max(0, Math.min(255, b | 0));
      buf[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function createHeroMaterials(ctx: WindChimeBuilderContext): {
  mats: HeroMaterials;
  steleTex: THREE.DataTexture;
} {
  const { texPack, stonePbr, roofPbr, barkPbr, timberPbr } = ctx;
  const steleTex = createInscribedSteleTexture(ctx.headless ? 64 : 256);

  const mats: HeroMaterials = {
    sakuraBark: new THREE.MeshStandardMaterial({
      color: '#4e3326',
      map: barkPbr.map,
      normalMap: barkPbr.normalMap,
      roughnessMap: barkPbr.roughnessMap,
      roughness: 0.9,
    }),
    sakuraBlossom: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: texPack.sakuraBlossomSpray,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      emissive: '#381e24',
      emissiveIntensity: 0.14,
      roughness: 0.68,
    }),
    granite: new THREE.MeshStandardMaterial({
      color: '#ccc7bd',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.86,
    }),
    mossyStone: new THREE.MeshStandardMaterial({
      color: '#6b775b',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.92,
    }),
    darkGranite: new THREE.MeshStandardMaterial({
      color: '#63665f',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughness: 0.9,
    }),
    inscribedFace: new THREE.MeshStandardMaterial({
      map: steleTex,
      normalMap: stonePbr.normalMap,
      roughness: 0.78,
    }),
    cedarWood: new THREE.MeshStandardMaterial({
      color: '#7c4e31',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughnessMap: timberPbr.roughnessMap,
      roughness: 0.72,
    }),
    darkTimber: new THREE.MeshStandardMaterial({
      color: '#3c2316',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughness: 0.78,
    }),
    vermilion: new THREE.MeshStandardMaterial({
      color: '#a62a20',
      normalMap: timberPbr.normalMap,
      roughness: 0.52,
    }),
    darkRoof: new THREE.MeshStandardMaterial({
      color: '#2d3748',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughnessMap: roofPbr.roughnessMap,
      roughness: 0.58,
      side: THREE.DoubleSide,
    }),
    bronzeBell: new THREE.MeshStandardMaterial({
      color: '#4e4838',
      bumpMap: texPack.bronzePagoda.bumpMap,
      bumpScale: 0.032,
      roughnessMap: texPack.bronzePagoda.roughnessMap,
      metalness: 0.82,
      roughness: 0.3,
      envMapIntensity: 1.35,
    }),
    goldAccent: new THREE.MeshStandardMaterial({
      color: '#ecc65c',
      metalness: 0.86,
      roughness: 0.22,
      envMapIntensity: 1.4,
    }),
    shojiGlow: new THREE.MeshStandardMaterial({
      color: '#fff2d6',
      emissive: '#ffb658',
      emissiveIntensity: 0.6,
      roughness: 0.5,
    }),
    lanternGlow: new THREE.MeshStandardMaterial({
      color: '#fff4d8',
      emissive: '#ffaa40',
      emissiveIntensity: 1.15,
      roughness: 0.4,
    }),
    moss: new THREE.MeshStandardMaterial({
      color: '#2b582c',
      roughness: 0.95,
    }),
    waterBasin: new THREE.MeshStandardMaterial({
      color: '#52a6aa',
      metalness: 0.24,
      roughness: 0.08,
      transparent: true,
      opacity: 0.84,
    }),
    bambooCulm: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: texPack.bambooCulm.map,
      bumpMap: texPack.bambooCulm.bumpMap,
      bumpScale: 0.022,
      roughnessMap: texPack.bambooCulm.roughnessMap,
      roughness: 0.36,
    }),
    charredBamboo: new THREE.MeshStandardMaterial({
      color: '#a87d56',
      map: texPack.charredBamboo.map,
      bumpMap: texPack.charredBamboo.bumpMap,
      bumpScale: 0.026,
      roughnessMap: texPack.charredBamboo.roughnessMap,
      roughness: 0.38,
    }),
    cushionRed: new THREE.MeshStandardMaterial({ color: '#b43028', roughness: 0.84 }),
    tatami: new THREE.MeshStandardMaterial({ color: '#c4ba84', roughness: 0.88 }),
    cord: new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.68 }),
  };

  return { mats, steleTex };
}

/**
 * Sweeps a smoothly tapering, organically fluted bark tube along a CatmullRomCurve3
 * so ancient tree trunks, buttress roots, and branches taper naturally without stepped joins.
 */
function createTaperedBarkTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegs: number,
  rStart: number,
  rEnd: number,
  radialSegs: number,
  fluteAmp = 0.0,
  fluteFreq = 5,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const cols = radialSegs + 1;
  const rows = tubularSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const baseR = rStart + (rEnd - rStart) * t;
    const fluteFalloff = (1.0 - t) * fluteAmp;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const flute =
        fluteFalloff > 0
          ? Math.sin(theta * fluteFreq + t * 3.8) * fluteFalloff +
            Math.cos(theta * (fluteFreq + 2) - t * 2.5) * fluteFalloff * 0.45
          : 0;
      const r = Math.max(0.008, baseR + flute);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      v.copy(pt)
        .addScaledVector(N, cosT * r)
        .addScaledVector(B, sinT * r);

      const idx = i * cols + j;
      positions[idx * 3] = v.x;
      positions[idx * 3 + 1] = v.y;
      positions[idx * 3 + 2] = v.z;
      uvs[idx * 2] = u * 2.0;
      uvs[idx * 2 + 1] = t * 4.0;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a sculpted Kasuga-style Japanese stone Toro lantern.
 */
function appendToroLanternParts(
  stoneParts: THREE.BufferGeometry[],
  glowMeshes: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }>,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
): void {
  const s = scale;
  const plinth = new THREE.CylinderGeometry(0.42 * s, 0.50 * s, 0.24 * s, 6);
  plinth.translate(x, y + 0.12 * s, z);
  const shaft = new THREE.CylinderGeometry(0.17 * s, 0.22 * s, 1.18 * s, 6);
  shaft.translate(x, y + 0.83 * s, z);
  const middle = new THREE.CylinderGeometry(0.42 * s, 0.28 * s, 0.18 * s, 6);
  middle.translate(x, y + 1.50 * s, z);

  for (const mx of [-0.18 * s, 0.18 * s]) {
    for (const mz of [-0.18 * s, 0.18 * s]) {
      const mullion = new THREE.BoxGeometry(0.085 * s, 0.44 * s, 0.085 * s);
      mullion.translate(x + mx, y + 1.80 * s, z + mz);
      stoneParts.push(mullion);
    }
  }

  const kasa = new THREE.ConeGeometry(0.66 * s, 0.44 * s, 6);
  kasa.translate(x, y + 2.22 * s, z);
  const hoju = new THREE.SphereGeometry(0.10 * s, 8, 6);
  hoju.scale(1, 1.35, 1);
  hoju.translate(x, y + 2.50 * s, z);

  stoneParts.push(plinth, shaft, middle, kasa, hoju);
  glowMeshes.push({ x, y: y + 1.80 * s, z, sx: 0.30 * s, sy: 0.34 * s, sz: 0.30 * s });
}

/**
 * Builds a carved Japanese granite sanctuary column (Ishi-bashira) with lotus plinth,
 * fluted shaft, collar bands, Masu capital, stone Kasagi roof cap, and bronze Giboshi finial.
 */
function appendCarvedGranitePillarParts(
  graniteParts: THREE.BufferGeometry[],
  goldParts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  height = 4.3,
  radius = 0.36,
): void {
  const plinth1 = new THREE.BoxGeometry(radius * 3.4, 0.32, radius * 3.4);
  plinth1.translate(x, y + 0.16, z);
  const plinth2 = new THREE.CylinderGeometry(radius * 1.45, radius * 1.65, 0.28, 8);
  plinth2.translate(x, y + 0.46, z);
  const lotusCollar = new THREE.CylinderGeometry(radius * 1.15, radius * 1.42, 0.20, 8);
  lotusCollar.translate(x, y + 0.70, z);

  const shaftH = height - 1.35;
  const shaft = new THREE.CylinderGeometry(radius * 0.88, radius, shaftH, 8);
  shaft.translate(x, y + 0.80 + shaftH * 0.5, z);

  // Carved stone relief bands along the shaft
  for (const frac of [0.22, 0.82]) {
    const band = new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, 0.12, 8);
    band.translate(x, y + 0.80 + shaftH * frac, z);
    graniteParts.push(band);
  }

  const capital = new THREE.BoxGeometry(radius * 2.55, 0.26, radius * 2.55);
  capital.translate(x, y + height - 0.42, z);
  const capRoof = new THREE.ConeGeometry(radius * 2.35, 0.42, 4);
  capRoof.rotateY(Math.PI / 4);
  capRoof.translate(x, y + height - 0.08, z);

  const giboshiBase = new THREE.CylinderGeometry(radius * 0.46, radius * 0.55, 0.12, 8);
  giboshiBase.translate(x, y + height + 0.18, z);
  const giboshiOrb = new THREE.SphereGeometry(radius * 0.42, 10, 8);
  giboshiOrb.scale(1, 1.35, 1);
  giboshiOrb.translate(x, y + height + 0.36, z);

  graniteParts.push(plinth1, plinth2, lotusCollar, shaft, capital, capRoof);
  goldParts.push(giboshiBase, giboshiOrb);
}

/**
 * Builds a carved granite memorial stele (Sekihi) with pedestal, pitched cap, and engraved tablet.
 */
function buildInscribedStele(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  x: number,
  y: number,
  z: number,
  rotY: number,
): THREE.Group {
  const stele = new THREE.Group();
  stele.position.set(x, y, z);
  stele.rotation.y = rotY;

  const base1 = new THREE.BoxGeometry(1.55, 0.28, 0.88);
  base1.translate(0, 0.14, 0);
  const base2 = new THREE.BoxGeometry(1.25, 0.24, 0.68);
  base2.translate(0, 0.40, 0);
  const body = new THREE.BoxGeometry(0.98, 1.95, 0.34);
  body.translate(0, 1.48, 0);
  const cap = new THREE.ConeGeometry(0.95, 0.38, 4);
  cap.rotateY(Math.PI / 4);
  cap.scale(1.12, 1.0, 0.62);
  cap.translate(0, 2.64, 0);

  stele.add(new THREE.Mesh(ctx.mergeNormalizedParts([base1, base2, body, cap], true), mats.granite));

  const frontPlaque = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.62), mats.inscribedFace);
  frontPlaque.position.set(0, 1.48, 0.176);
  const backPlaque = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.62), mats.inscribedFace);
  backPlaque.position.set(0, 1.48, -0.176);
  backPlaque.rotation.y = Math.PI;
  stele.add(frontPlaque, backPlaque);

  return stele;
}

/**
 * Builds the Tsukubai bamboo water basin beside the Hero Sakura planter.
 */
function buildTsukubaiBasin(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  x: number,
  y: number,
  z: number,
): THREE.Group {
  const tsukubai = new THREE.Group();
  tsukubai.name = 'HeroPlazaTsukubai';
  tsukubai.position.set(x, y, z);

  // Mossy gravel depression, dark-green moss cushions & river stones
  const bed = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.42, 0.12, 16), mats.moss);
  bed.position.y = 0.06;
  tsukubai.add(bed);

  const mossTuftParts: THREE.BufferGeometry[] = [];
  for (let m = 0; m < 6; m++) {
    const a = (m / 6) * Math.PI * 2 + 0.45;
    const tuft = new THREE.SphereGeometry(0.24 + (m % 2) * 0.07, 8, 6);
    tuft.scale(1.3, 0.42, 1.1);
    tuft.translate(Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72);
    mossTuftParts.push(tuft);
  }
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts(mossTuftParts, true), mats.moss));

  const rockParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = 1.02 + (i % 2) * 0.14;
    const rock = createSculptedRockGeometry(310 + i * 17, 0.28, 0.16, 0.24, 1);
    rock.rotateY(a);
    rock.translate(Math.cos(a) * r, 0.14, Math.sin(a) * r);
    rockParts.push(rock);
  }
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts(rockParts, true), mats.mossyStone));

  // Carved granite Chozubachi basin (LatheGeometry hollowed bowl)
  const basinProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.56, 0.24),
    new THREE.Vector2(0.54, 0.62),
    new THREE.Vector2(0.46, 0.68),
    new THREE.Vector2(0.36, 0.68),
    new THREE.Vector2(0.32, 0.44),
    new THREE.Vector2(0.01, 0.42),
  ];
  const basinMesh = new THREE.Mesh(new THREE.LatheGeometry(basinProfile, 18), mats.granite);
  basinMesh.position.y = 0.08;
  tsukubai.add(basinMesh);

  const waterSurface = new THREE.Mesh(new THREE.CircleGeometry(0.35, 18), mats.waterBasin);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.y = 0.66;
  tsukubai.add(waterSurface);

  // Bamboo feed pipe (Kakei) & spout
  const standPipe = new THREE.CylinderGeometry(0.045, 0.052, 0.92, 10);
  standPipe.translate(-0.55, 0.52, -0.25);
  const spout = new THREE.CylinderGeometry(0.032, 0.034, 0.52, 10);
  spout.rotateZ(-Math.PI / 2 - 0.14);
  spout.rotateY(-0.38);
  spout.translate(-0.34, 0.86, -0.16);
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts([standPipe, spout], true), mats.bambooCulm));

  // Resting wooden ladle (Hishaku) across rim
  const ladleHandle = new THREE.CylinderGeometry(0.012, 0.014, 0.65, 6);
  ladleHandle.rotateZ(Math.PI / 2);
  ladleHandle.rotateY(0.45);
  ladleHandle.translate(0.18, 0.78, 0.08);
  const ladleCup = new THREE.CylinderGeometry(0.048, 0.042, 0.075, 10);
  ladleCup.translate(-0.08, 0.78, -0.04);
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts([ladleHandle, ladleCup], true), mats.cedarWood));

  return tsukubai;
}

/**
 * Builds Landmark (1): Monumental 14m gnarled Ancient Hero Sakura Tree at Central Plaza approach (z≈46),
 * rooted in a circular mossy Ishigaki stone wall planter, holding the 6 signature Furin bells & tanzaku
 * strips on a sweeping low bough, framed by carved granite pillars, steles, stone Toro lanterns & Tsukubai.
 */
function buildAncientHeroSakuraAndGrounds(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const { texPack } = ctx;
  const rand = ctx.createRng(ctx.seed + 1046);
  const group = new THREE.Group();
  group.name = 'AncientHeroSakuraSanctuaryGrounds';

  const treeX = -5.4;
  const treeZ = 44.2;
  const groundY = ctx.getHeight(treeX, treeZ);

  // 1. Circular Mossy Ishigaki Stone Wall Planter around trunk base
  const planter = new THREE.Group();
  planter.name = 'HeroSakuraIshigakiPlanter';
  const stoneBlocks: THREE.BufferGeometry[] = [];
  const planterRadius = 2.50;
  const courses = 3;
  for (let c = 0; c < courses; c++) {
    const count = 20 - c;
    const rCourse = planterRadius - c * 0.11;
    const blockH = 0.28;
    const cy = groundY + 0.14 + c * 0.26;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + c * 0.16;
      const bw = (2 * Math.PI * rCourse) / count * 0.94;
      const block = new THREE.BoxGeometry(0.56, blockH, bw);
      block.rotateY(-a + (rand() - 0.5) * 0.04);
      block.translate(
        treeX + Math.cos(a) * (rCourse + (rand() - 0.5) * 0.04),
        cy,
        treeZ + Math.sin(a) * (rCourse + (rand() - 0.5) * 0.04),
      );
      stoneBlocks.push(block);
    }
  }
  const copingRing = new THREE.TorusGeometry(planterRadius - 0.22, 0.22, 6, 24);
  copingRing.rotateX(Math.PI / 2);
  copingRing.scale(1, 1, 0.55);
  copingRing.translate(treeX, groundY + 0.86, treeZ);
  stoneBlocks.push(copingRing);
  planter.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneBlocks, true), mats.mossyStone));

  // Mossy soil mound & lush overhanging moss cushions around Ishigaki coping stones
  const mossMound = new THREE.Mesh(
    new THREE.SphereGeometry(planterRadius - 0.35, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    mats.moss,
  );
  mossMound.scale.set(1, 0.26, 1);
  mossMound.position.set(treeX, groundY + 0.62, treeZ);
  planter.add(mossMound);

  const planterMossParts: THREE.BufferGeometry[] = [];
  for (let m = 0; m < 14; m++) {
    const a = (m / 14) * Math.PI * 2 + 0.18;
    const rM = planterRadius - 0.16 + (m % 2) * 0.14;
    const cushion = new THREE.SphereGeometry(0.32 + (m % 3) * 0.08, 8, 6);
    cushion.scale(1.4, 0.38, 1.1);
    cushion.rotateY(-a);
    cushion.translate(treeX + Math.cos(a) * rM, groundY + 0.90, treeZ + Math.sin(a) * rM);
    planterMossParts.push(cushion);
  }
  planter.add(new THREE.Mesh(ctx.mergeNormalizedParts(planterMossParts, true), mats.moss));
  group.add(planter);

  // 2. Monumental 14m Gnarled Ancient Sakura Trunk, Buttress Roots, Sweeping Low Bough & Spreading Limbs
  const treeGroup = new THREE.Group();
  treeGroup.name = 'AncientHeroSakuraTree';
  const woodParts: THREE.BufferGeometry[] = [];
  const rootBaseY = groundY + 0.55;

  // 7 gnarled buttress roots radiating into the mossy Ishigaki mound
  for (let r = 0; r < 7; r++) {
    const a = (r / 7) * Math.PI * 2 + 0.25;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(treeX + Math.cos(a) * 0.42, rootBaseY + 1.05, treeZ + Math.sin(a) * 0.42),
      new THREE.Vector3(treeX + Math.cos(a + 0.12) * 1.05, rootBaseY + 0.42, treeZ + Math.sin(a + 0.12) * 1.05),
      new THREE.Vector3(treeX + Math.cos(a - 0.06) * 1.88, rootBaseY + 0.08, treeZ + Math.sin(a - 0.06) * 1.88),
    ]);
    woodParts.push(createTaperedBarkTubeGeometry(rootCurve, 12, 0.30, 0.075, 8, 0.03, 4));
  }

  // Main gnarled fluted trunk rising to primary crown fork (y ≈ 6.6m)
  const mainTrunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(treeX, rootBaseY, treeZ),
    new THREE.Vector3(treeX + 0.15, rootBaseY + 1.8, treeZ + 0.15),
    new THREE.Vector3(treeX + 0.48, rootBaseY + 3.6, treeZ + 0.05),
    new THREE.Vector3(treeX + 0.75, rootBaseY + 5.2, treeZ - 0.15),
    new THREE.Vector3(treeX + 0.62, rootBaseY + 6.4, treeZ - 0.35),
  ]);
  woodParts.push(createTaperedBarkTubeGeometry(mainTrunkCurve, 22, 0.86, 0.44, 14, 0.085, 6));

  // Sculpted burl collar swell at fork
  const burl = new THREE.SphereGeometry(0.64, 12, 10);
  burl.scale(1.15, 0.9, 1.05);
  burl.translate(treeX + 0.56, rootBaseY + 4.45, treeZ + 0.02);
  woodParts.push(burl);

  // Sweeping Low Hero Furin Bough with organic S-curve undulation emerging from trunk collar across z≈46.1
  const heroBoughPts = [
    new THREE.Vector3(treeX + 0.55, groundY + 4.85, treeZ + 0.25),
    new THREE.Vector3(-4.0, groundY + 5.42, 46.05),
    new THREE.Vector3(-2.5, groundY + 5.76, 46.28),
    new THREE.Vector3(-0.9, groundY + 5.62, 45.95),
    new THREE.Vector3(0.7, groundY + 5.96, 46.10),
    new THREE.Vector3(2.3, groundY + 5.84, 46.36),
    new THREE.Vector3(3.9, groundY + 6.32, 46.18),
    new THREE.Vector3(5.3, groundY + 7.12, 45.55),
  ];
  const heroBoughCurve = new THREE.CatmullRomCurve3(heroBoughPts);
  woodParts.push(createTaperedBarkTubeGeometry(heroBoughCurve, 30, 0.30, 0.036, 10, 0.018, 4));

  // Secondary organic blossom twigs & arching canopy sub-branches framing the upper bough
  const heroTwigs = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.3, groundY + 5.56, 46.15),
      new THREE.Vector3(-3.8, groundY + 6.32, 45.55),
      new THREE.Vector3(-4.5, groundY + 7.05, 44.85),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.4, groundY + 5.68, 46.12),
      new THREE.Vector3(-0.7, groundY + 6.45, 45.45),
      new THREE.Vector3(0.2, groundY + 7.18, 44.85),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.8, groundY + 5.96, 46.10),
      new THREE.Vector3(1.7, groundY + 6.68, 45.45),
      new THREE.Vector3(2.8, groundY + 7.35, 44.85),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.5, groundY + 5.90, 46.34),
      new THREE.Vector3(3.5, groundY + 6.35, 45.75),
      new THREE.Vector3(4.5, groundY + 6.85, 45.10),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.9, groundY + 6.32, 46.18),
      new THREE.Vector3(4.7, groundY + 5.98, 46.65),
      new THREE.Vector3(5.6, groundY + 6.12, 46.95),
    ]),
  ];
  for (const tw of heroTwigs) {
    woodParts.push(createTaperedBarkTubeGeometry(tw, 12, 0.065, 0.018, 7));
  }

  // Primary Spreading Limbs forming a monumental 14m-tall Ancient Sakura Crown
  const primaryLimbSpecs: Array<{
    pts: THREE.Vector3[];
    r0: number;
    r1: number;
    forks: THREE.Vector3[][];
  }> = [
    // Limb 1: High arching canopy bough sweeping eastward over the plaza walkway (up to 13.4m)
    {
      pts: [
        new THREE.Vector3(treeX + 0.65, groundY + 6.4, treeZ - 0.2),
        new THREE.Vector3(-3.2, groundY + 9.2, 44.5),
        new THREE.Vector3(-0.2, groundY + 11.4, 44.0),
        new THREE.Vector3(3.0, groundY + 12.6, 44.4),
      ],
      r0: 0.36,
      r1: 0.11,
      forks: [
        [new THREE.Vector3(-1.8, groundY + 10.2, 44.2), new THREE.Vector3(-0.4, groundY + 12.4, 42.1), new THREE.Vector3(1.4, groundY + 13.3, 41.2)],
        [new THREE.Vector3(1.1, groundY + 11.9, 44.2), new THREE.Vector3(2.8, groundY + 13.1, 46.2), new THREE.Vector3(4.4, groundY + 12.5, 47.4)],
        [new THREE.Vector3(2.0, groundY + 12.2, 44.3), new THREE.Vector3(4.2, groundY + 12.1, 42.9), new THREE.Vector3(5.6, groundY + 11.4, 42.4)],
      ],
    },
    // Limb 2: Tall North-East Sky Crown (reaching 13.8m)
    {
      pts: [
        new THREE.Vector3(treeX + 0.6, groundY + 6.5, treeZ - 0.3),
        new THREE.Vector3(-5.0, groundY + 9.6, 42.2),
        new THREE.Vector3(-3.4, groundY + 12.2, 39.8),
        new THREE.Vector3(-1.6, groundY + 13.5, 38.6),
      ],
      r0: 0.34,
      r1: 0.10,
      forks: [
        [new THREE.Vector3(-4.2, groundY + 10.8, 41.0), new THREE.Vector3(-5.8, groundY + 12.8, 38.8), new THREE.Vector3(-6.4, groundY + 13.6, 37.5)],
        [new THREE.Vector3(-2.6, groundY + 12.8, 39.2), new THREE.Vector3(-0.6, groundY + 13.8, 37.9), new THREE.Vector3(0.8, groundY + 13.2, 37.2)],
      ],
    },
    // Limb 3: North-West Deep Canopy Limb
    {
      pts: [
        new THREE.Vector3(treeX + 0.5, groundY + 6.3, treeZ - 0.35),
        new THREE.Vector3(-7.8, groundY + 8.8, 42.6),
        new THREE.Vector3(-10.6, groundY + 11.0, 40.4),
        new THREE.Vector3(-12.4, groundY + 12.2, 39.2),
      ],
      r0: 0.33,
      r1: 0.10,
      forks: [
        [new THREE.Vector3(-8.8, groundY + 9.8, 41.5), new THREE.Vector3(-10.8, groundY + 11.8, 42.8), new THREE.Vector3(-12.6, groundY + 12.0, 43.4)],
        [new THREE.Vector3(-10.8, groundY + 11.2, 40.2), new THREE.Vector3(-9.5, groundY + 12.9, 38.2), new THREE.Vector3(-8.8, groundY + 13.4, 37.2)],
      ],
    },
    // Limb 4: West Sweeping Mid-Canopy Limb
    {
      pts: [
        new THREE.Vector3(treeX + 0.4, groundY + 5.6, treeZ + 0.1),
        new THREE.Vector3(-8.6, groundY + 7.4, 46.2),
        new THREE.Vector3(-11.8, groundY + 9.0, 47.2),
        new THREE.Vector3(-14.0, groundY + 10.2, 47.6),
      ],
      r0: 0.30,
      r1: 0.085,
      forks: [
        [new THREE.Vector3(-9.8, groundY + 8.1, 46.6), new THREE.Vector3(-12.0, groundY + 10.2, 45.2), new THREE.Vector3(-13.6, groundY + 10.8, 44.5)],
        [new THREE.Vector3(-11.4, groundY + 8.8, 47.1), new THREE.Vector3(-12.6, groundY + 9.4, 49.6), new THREE.Vector3(-13.4, groundY + 9.2, 50.8)],
      ],
    },
    // Limb 5: South-West Crown Limb curving toward spawn foreground
    {
      pts: [
        new THREE.Vector3(treeX + 0.55, groundY + 6.2, treeZ + 0.25),
        new THREE.Vector3(-6.8, groundY + 8.9, 48.0),
        new THREE.Vector3(-8.0, groundY + 11.4, 50.2),
        new THREE.Vector3(-9.2, groundY + 12.8, 51.6),
      ],
      r0: 0.32,
      r1: 0.09,
      forks: [
        [new THREE.Vector3(-7.4, groundY + 10.1, 49.0), new THREE.Vector3(-5.2, groundY + 11.9, 50.6), new THREE.Vector3(-3.6, groundY + 12.2, 51.2)],
        [new THREE.Vector3(-8.2, groundY + 11.6, 50.3), new THREE.Vector3(-10.4, groundY + 12.4, 49.5), new THREE.Vector3(-11.6, groundY + 12.1, 49.1)],
      ],
    },
  ];

  const blossomAnchors: Array<{ pos: THREE.Vector3; scale: number }> = [];

  for (const limb of primaryLimbSpecs) {
    const curve = new THREE.CatmullRomCurve3(limb.pts);
    woodParts.push(createTaperedBarkTubeGeometry(curve, 16, limb.r0, limb.r1, 9, 0.025, 4));
    for (const tu of [0.58, 0.78, 0.96]) {
      blossomAnchors.push({ pos: curve.getPointAt(tu), scale: 1.55 + rand() * 0.6 });
    }
    for (const forkPts of limb.forks) {
      const fCurve = new THREE.CatmullRomCurve3(forkPts);
      woodParts.push(createTaperedBarkTubeGeometry(fCurve, 12, limb.r1 * 1.15, 0.032, 7));
      for (const tu of [0.35, 0.65, 0.88, 1.0]) {
        const pt = fCurve.getPointAt(tu);
        blossomAnchors.push({ pos: pt, scale: 1.25 + rand() * 0.65 });
        // Extra surrounding outer cloud sprays for lush layered cherry blossom crown
        blossomAnchors.push({
          pos: new THREE.Vector3(
            pt.x + (rand() - 0.5) * 1.8,
            pt.y + 0.35 + (rand() - 0.5) * 0.9,
            pt.z + (rand() - 0.5) * 1.8,
          ),
          scale: 1.35 + rand() * 0.55,
        });
      }
    }
  }

  treeGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.sakuraBark));

  // Dense sakura blossom sprays framing the upper & outer curve of the low hero bough (keeping bell hanging zone crisp)
  const lowSprigGeo = ctx.createBotanicalCanopyCardClusterGeometry(0.88, 0.64, 0);
  const lowSmallGeo = ctx.createBotanicalCanopyCardClusterGeometry(0.62, 0.46, 0);
  for (let k = 0; k < 44; k++) {
    const t = 0.12 + (k / 43) * 0.86;
    const pt = heroBoughCurve.getPoint(t);
    const spray = new THREE.Mesh(k % 2 === 0 ? lowSprigGeo : lowSmallGeo, mats.sakuraBlossom);
    spray.position.set(
      pt.x + (k % 3 === 0 ? 0.14 : -0.10),
      pt.y + 0.24 + (k % 4) * 0.10,
      pt.z + (k % 2 === 0 ? -0.18 : 0.12),
    );
    spray.rotation.set((k % 3) * 0.12, k * 1.15, 0);
    treeGroup.add(spray);
  }
  for (const tw of heroTwigs) {
    for (const tu of [0.22, 0.50, 0.76, 1.0]) {
      const pt = tw.getPoint(tu);
      const spray = new THREE.Mesh(tu > 0.6 ? lowSprigGeo : lowSmallGeo, mats.sakuraBlossom);
      spray.position.set(pt.x, pt.y + 0.08, pt.z);
      spray.rotation.y = tu * 6.0;
      treeGroup.add(spray);
    }
  }

  // Dense snow-white & blush blooming upper canopy via InstancedMesh
  const crownSprayGeo = ctx.createBotanicalCanopyCardClusterGeometry(2.35, 1.65, 0);
  const crownInst = new THREE.InstancedMesh(crownSprayGeo, mats.sakuraBlossom, blossomAnchors.length);
  crownInst.name = 'HeroSakuraCanopyBlossoms';
  const blossomTints = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#fff5f8'),
    new THREE.Color('#ffe6f0'),
    new THREE.Color('#ffd6e6'),
  ];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < blossomAnchors.length; i++) {
    const a = blossomAnchors[i];
    dummy.position.copy(a.pos);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.setScalar(a.scale);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
    crownInst.setColorAt(i, blossomTints[i % blossomTints.length]);
  }
  crownInst.matrixAutoUpdate = false;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  treeGroup.add(crownInst);

  // 3. The 6 Signature Cast-Iron/Ceramic Furin Bells & Patterned Tanzaku Strips on the low sweeping bough
  const bellSpecs: Array<{
    t: number;
    dropLen: number;
    variant: FurinBellVariant;
    color: string;
    ribbonTex: THREE.DataTexture;
  }> = [
    { t: 0.24, dropLen: 0.68, variant: 'dome', color: '#f3d248', ribbonTex: texPack.tanzakuPink },
    { t: 0.34, dropLen: 0.56, variant: 'ribbed', color: '#5b2d19', ribbonTex: texPack.tanzakuBlack },
    { t: 0.44, dropLen: 0.48, variant: 'pinecone', color: '#1b6d42', ribbonTex: texPack.tanzakuBlack },
    { t: 0.54, dropLen: 0.40, variant: 'dome', color: '#49291d', ribbonTex: texPack.tanzakuBlack },
    { t: 0.64, dropLen: 0.52, variant: 'cone', color: '#2b6b88', ribbonTex: texPack.tanzakuNight },
    { t: 0.74, dropLen: 0.38, variant: 'bowl', color: '#182848', ribbonTex: texPack.tanzakuPink },
  ];
  const ribbonGeo = ctx.createFurinRibbonGeometry();
  const leafClapperMat = new THREE.MeshStandardMaterial({
    color: '#185e36',
    roughness: 0.36,
    metalness: 0.15,
  });

  bellSpecs.forEach((spec, idx) => {
    const anchor = heroBoughCurve.getPoint(spec.t);
    const pivot = new THREE.Group();
    pivot.position.set(anchor.x, anchor.y - 0.025, anchor.z);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, spec.dropLen, 6),
      mats.cord,
    );
    cord.position.y = -spec.dropLen * 0.5;
    pivot.add(cord);

    const bellMat = new THREE.MeshStandardMaterial({
      color: idx === 0 ? '#ffffff' : spec.color,
      ...(idx === 0 ? { map: texPack.yellowCeramicMap } : {}),
      bumpMap: texPack.furinIron.bumpMap,
      bumpScale: 0.048,
      roughnessMap: texPack.furinIron.roughnessMap,
      metalness: spec.variant === 'dome' || spec.variant === 'cone' ? 0.35 : 0.48,
      roughness: 0.25,
      envMapIntensity: 1.25,
    });
    const bellMesh = new THREE.Mesh(ctx.createFurinBellGeometry(spec.variant), bellMat);
    bellMesh.position.y = -spec.dropLen - 0.06;
    bellMesh.scale.setScalar(1.44);
    pivot.add(bellMesh);

    if (idx === 5) {
      const leafBlade = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.145, 4), leafClapperMat);
      leafBlade.scale.set(1.0, 1.0, 0.28);
      leafBlade.position.set(0, -spec.dropLen - 0.165, 0.02);
      leafBlade.rotation.set(0.45, 0.35, -0.22);
      pivot.add(leafBlade);
    }

    const ribbonMat = new THREE.MeshStandardMaterial({
      map: spec.ribbonTex,
      side: THREE.DoubleSide,
      roughness: 0.65,
    });
    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbonMesh.position.y = -spec.dropLen - 0.12;
    ribbonMesh.scale.setScalar(1.38);
    ribbonMesh.rotation.y = (idx - 2.5) * 0.08;
    pivot.add(ribbonMesh);

    treeGroup.add(pivot);
    heroAnimatedPivots.push({ pivot, phase: idx * 0.95, amp: 0.085 });
  });

  group.add(treeGroup);

  // Fallen pink petals around the Ishigaki planter & plaza base
  const petalGeo = new THREE.PlaneGeometry(0.09, 0.07);
  petalGeo.rotateX(-Math.PI / 2);
  const petalInst = new THREE.InstancedMesh(
    petalGeo,
    new THREE.MeshStandardMaterial({ color: '#ffd4e6', roughness: 0.7, side: THREE.DoubleSide }),
    260,
  );
  petalInst.name = 'HeroSakuraFallenPetals';
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 1.2 + Math.sqrt(rand()) * 6.8;
    const px = treeX + Math.cos(a) * rad;
    const pz = treeZ + Math.sin(a) * rad;
    const py = rad < planterRadius - 0.35 ? groundY + 0.86 : ctx.getHeight(px, pz) + 0.03;
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.85 + rand() * 0.55);
    dummy.updateMatrix();
    petalInst.setMatrixAt(i, dummy.matrix);
  }
  petalInst.matrixAutoUpdate = false;
  petalInst.instanceMatrix.needsUpdate = true;
  group.add(petalInst);

  // 4. Carved Japanese Granite Stone Pillars, Inscribed Steles, Stone Toro Lanterns & Tsukubai
  const graniteParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const toroGlows: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];

  const pillarCoords: Array<[number, number, number]> = [
    [-5.2, 50.8, 4.4],
    [5.2, 50.8, 4.4],
    [4.6, 44.2, 4.6],
    [5.4, 40.4, 4.2],
    [-5.4, 40.4, 4.2],
  ];
  for (const [px, pz, ph] of pillarCoords) {
    appendCarvedGranitePillarParts(graniteParts, goldParts, px, ctx.getHeight(px, pz), pz, ph, 0.36);
  }

  const lanternCoords: Array<[number, number, number]> = [
    [-3.4, 52.0, 0.95],
    [3.4, 52.0, 0.95],
    [4.0, 46.8, 0.95],
    [-3.4, 41.6, 0.95],
    [3.4, 41.6, 0.95],
    [-8.8, 43.0, 0.90],
  ];
  for (const [lx, lz, ls] of lanternCoords) {
    appendToroLanternParts(graniteParts, toroGlows, lx, ctx.getHeight(lx, lz), lz, ls);
  }

  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(graniteParts, true), mats.granite));
  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent));

  for (const g of toroGlows) {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(g.sx, g.sy, g.sz), mats.lanternGlow);
    glow.position.set(g.x, g.y, g.z);
    group.add(glow);
  }

  // Two Inscribed Granite Steles framing the Hero Sakura & Plaza entrance
  group.add(buildInscribedStele(ctx, mats, 6.4, ctx.getHeight(6.4, 47.4), 47.4, -0.42));
  group.add(buildInscribedStele(ctx, mats, -9.0, ctx.getHeight(-9.0, 46.8), 46.8, 0.48));

  // Tsukubai Bamboo Water Basin beside the mossy Ishigaki planter
  group.add(buildTsukubaiBasin(ctx, mats, -2.85, ctx.getHeight(-2.85, 47.4), 47.4));

  return group;
}

/**
 * Builds Landmark (2a): Carved Wooden Temple Bell Tower (Shōrō) with suspended Cast-Bronze
 * Bonshō temple bell and Shumoku striking log at Temple District (-19.5, -396.5).
 */
function buildTempleBellTowerShoro(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const cx = -19.5;
  const cz = -396.5;
  const baseY = ctx.getHeight(cx, cz);

  const shoro = new THREE.Group();
  shoro.name = 'TempleBellTowerShoro';
  shoro.position.set(cx, baseY, cz);

  // Stepped Ishigaki stone podium + East access steps
  const podium1 = new THREE.BoxGeometry(7.2, 0.72, 7.2);
  podium1.translate(0, 0.36, 0);
  const podium2 = new THREE.BoxGeometry(6.2, 0.68, 6.2);
  podium2.translate(0, 1.06, 0);
  const stoneParts: THREE.BufferGeometry[] = [podium1, podium2];
  for (let s = 0; s < 4; s++) {
    const step = new THREE.BoxGeometry(0.55, 0.32, 2.8);
    step.translate(3.55 + s * 0.42, 1.24 - s * 0.30, 0);
    stoneParts.push(step);
  }
  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite));

  const deckY = 1.40;
  const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 5.8), mats.cedarWood);
  floorDeck.position.y = deckY + 0.11;
  shoro.add(floorDeck);

  // 4 inward-battered Korobi vermilion pillars + heavy timber tie beams + balcony rail
  const vermParts: THREE.BufferGeometry[] = [];
  const timberParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 2.25, deckY + 0.18, sz * 2.25),
        new THREE.Vector3(sx * 1.92, deckY + 4.25, sz * 1.92),
      ]);
      vermParts.push(createTaperedBarkTubeGeometry(pCurve, 4, 0.22, 0.19, 10));

      // Diagonal corner knee braces
      const braceX = new THREE.BoxGeometry(0.16, 1.05, 0.16);
      braceX.rotateZ(sx * 0.72);
      braceX.translate(sx * 1.62, deckY + 3.55, sz * 1.92);
      timberParts.push(braceX);
    }
  }

  // Horizontal upper tie beams & central ridge bell beam
  for (const sz of [-1.92, 1.92]) {
    const beamX = new THREE.BoxGeometry(4.5, 0.28, 0.24);
    beamX.translate(0, deckY + 4.15, sz);
    vermParts.push(beamX);
  }
  for (const sx of [-1.92, 1.92]) {
    const beamZ = new THREE.BoxGeometry(0.24, 0.28, 4.5);
    beamZ.translate(sx, deckY + 4.15, 0);
    vermParts.push(beamZ);
  }
  const bellBeam = new THREE.BoxGeometry(4.2, 0.36, 0.34);
  bellBeam.translate(0, deckY + 4.35, 0);
  timberParts.push(bellBeam);

  // Perimeter Korān wooden balustrade
  for (const side of [-2.45, 2.45]) {
    const railX = new THREE.BoxGeometry(5.1, 0.12, 0.14);
    railX.translate(0, deckY + 0.92, side);
    const railZ = new THREE.BoxGeometry(0.14, 0.12, 5.1);
    railZ.translate(side, deckY + 0.92, 0);
    timberParts.push(railX, railZ);
  }

  // Exposed underside eaves rafters
  for (let r = 0; r < 16; r++) {
    const ra = (r / 16) * Math.PI * 2;
    const rafter = new THREE.BoxGeometry(0.12, 0.14, 3.8);
    rafter.rotateX(0.26);
    rafter.rotateY(ra);
    rafter.translate(Math.sin(ra) * 2.1, deckY + 4.72, Math.cos(ra) * 2.1);
    timberParts.push(rafter);
  }

  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(vermParts, true), mats.vermilion));
  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(timberParts, true), mats.darkTimber));

  // Curved Irimoya pagoda roof + bronze lotus finial
  const roofMesh = new THREE.Mesh(
    ctx.createSolidPagodaRoofGeometry(8.8, 8.8, 2.2, 2.2, 2.25, 0.56, 0.24, 8, 8),
    mats.darkRoof,
  );
  roofMesh.position.y = deckY + 4.30;
  shoro.add(roofMesh);

  for (const part of createLotusFinialParts(0, deckY + 6.52, 0, 1.05)) {
    goldParts.push(part);
  }

  // Central Cast-Bronze Temple Bell (Bonshō) + Wooden Battering Log (Shumoku)
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, deckY + 4.20, 0);

  const bonshoProfile = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.48, -0.05),
    new THREE.Vector2(0.62, -0.35),
    new THREE.Vector2(0.66, -1.05),
    new THREE.Vector2(0.72, -1.55),
    new THREE.Vector2(0.80, -1.85),
    new THREE.Vector2(0.70, -1.88),
    new THREE.Vector2(0.60, -1.60),
  ];
  const bonshoGeo = new THREE.LatheGeometry(bonshoProfile, 28);
  const dragonLoop = new THREE.TorusGeometry(0.14, 0.045, 8, 16);
  dragonLoop.translate(0, 0.05, 0);
  const bellParts: THREE.BufferGeometry[] = [bonshoGeo, dragonLoop];
  // Embossed horizontal casting rings (Kasa-gata bands)
  for (const ry of [-0.45, -1.10, -1.68]) {
    const band = new THREE.TorusGeometry(0.66 - ry * 0.06, 0.024, 6, 24);
    band.rotateX(Math.PI / 2);
    band.translate(0, ry, 0);
    bellParts.push(band);
  }
  bellPivot.add(new THREE.Mesh(ctx.mergeNormalizedParts(bellParts, true), mats.bronzeBell));

  // Striking log (Shumoku) suspended beside bell
  const shumoku = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.12, 2.25, 10),
    mats.cedarWood,
  );
  shumoku.rotation.z = Math.PI / 2;
  shumoku.position.set(1.65, -1.48, 0);
  bellPivot.add(shumoku);
  for (const rx of [1.15, 2.15]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.55, 6), mats.cord);
    rope.position.set(rx, -0.72, 0);
    bellPivot.add(rope);
  }

  shoro.add(bellPivot);
  heroAnimatedPivots.push({ pivot: bellPivot, phase: 0.7, amp: 0.022 });

  // 4 Swaying Bronze Pagoda Wind Chimes on the Shoro eaves corners
  const cornerChimeGeo = ctx.createBronzePagodaChimeGeometry();
  for (let c = 0; c < 4; c++) {
    const sx = c < 2 ? -1 : 1;
    const sz = c % 2 === 0 ? -1 : 1;
    const chimePivot = new THREE.Group();
    chimePivot.position.set(sx * 3.85, deckY + 4.36, sz * 3.85);
    const chimeMesh = new THREE.Mesh(cornerChimeGeo, mats.goldAccent);
    chimeMesh.scale.setScalar(1.35);
    chimePivot.add(chimeMesh);
    shoro.add(chimePivot);
    heroAnimatedPivots.push({ pivot: chimePivot, phase: 1.9 + c * 0.7, amp: 0.065 });
  }

  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent));
  return shoro;
}

/**
 * Builds Landmark (2b): Pair of Komainu Stone Guardian Pillars flanking Temple Courtyard entrance.
 */
function buildKomainuGuardianPillars(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const guardians = new THREE.Group();
  guardians.name = 'TempleKomainuGuardianPillars';

  for (const side of [-1, 1]) {
    const px = side * 7.2;
    const pz = -378.0;
    const py = ctx.getHeight(px, pz);
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    g.rotation.y = side < 0 ? 0.22 : -0.22;

    const parts: THREE.BufferGeometry[] = [];
    // Stepped carved pedestal
    const p1 = new THREE.BoxGeometry(1.85, 0.34, 1.85);
    p1.translate(0, 0.17, 0);
    const p2 = new THREE.BoxGeometry(1.42, 1.05, 1.42);
    p2.translate(0, 0.86, 0);
    const pWaist = new THREE.BoxGeometry(1.24, 0.24, 1.24);
    pWaist.translate(0, 1.50, 0);
    const pTop = new THREE.BoxGeometry(1.56, 0.26, 1.56);
    pTop.translate(0, 1.75, 0);
    parts.push(p1, p2, pWaist, pTop);

    // Sculpted sitting Komainu lion-dog (yBase = 1.88)
    const yb = 1.88;
    const haunches = new THREE.SphereGeometry(0.42, 10, 8);
    haunches.scale(1.05, 0.92, 1.15);
    haunches.translate(0, yb + 0.36, -0.18);
    const chest = new THREE.SphereGeometry(0.46, 10, 8);
    chest.scale(1.02, 1.18, 0.96);
    chest.translate(0, yb + 0.78, 0.12);
    const head = new THREE.SphereGeometry(0.32, 10, 8);
    head.translate(0, yb + 1.24, 0.26);
    const muzzle = new THREE.BoxGeometry(0.32, 0.20, 0.30);
    muzzle.translate(0, yb + 1.16, 0.48);

    // Open mouth on right (A-gyō), closed on left (Un-gyō)
    if (side > 0) {
      const lowerJaw = new THREE.BoxGeometry(0.26, 0.10, 0.26);
      lowerJaw.rotateX(0.35);
      lowerJaw.translate(0, yb + 1.02, 0.46);
      parts.push(lowerJaw);
    }

    for (const fx of [-0.24, 0.24]) {
      const foreLeg = new THREE.CylinderGeometry(0.11, 0.13, 0.72, 8);
      foreLeg.translate(fx, yb + 0.36, 0.34);
      const ear = new THREE.ConeGeometry(0.10, 0.22, 5);
      ear.rotateZ(fx < 0 ? 0.3 : -0.3);
      ear.translate(fx * 0.95, yb + 1.52, 0.22);
      const maneCurl = new THREE.SphereGeometry(0.16, 7, 6);
      maneCurl.translate(fx * 1.25, yb + 1.12, 0.16);
      parts.push(foreLeg, ear, maneCurl);
    }

    // Flame-curled upright tail
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, yb + 0.40, -0.50),
      new THREE.Vector3(0, yb + 0.82, -0.68),
      new THREE.Vector3(0, yb + 1.15, -0.45),
    ]);
    parts.push(createTaperedBarkTubeGeometry(tailCurve, 10, 0.13, 0.18, 7));
    parts.push(haunches, chest, head, muzzle);

    g.add(new THREE.Mesh(ctx.mergeNormalizedParts(parts, true), mats.granite));
    guardians.add(g);
  }

  return guardians;
}

/**
 * Computes the exact analytical Inner Ring Canal radius from windChimeSanctuaryShader.ts.
 */
function getInnerRingCanalRadius(theta: number): number {
  return 215 + 16 * Math.sin(4 * theta + 0.35) + 8 * Math.cos(8 * theta - 0.5);
}

/**
 * Builds Landmark (3): 2 Floating Water Tea Pavilions (Ukimidō) anchored over the Inner Ring Canal
 * in open diagonal pockets (SE θ=1.15 and SW θ=2.00) with wooden trestle walkways to the shore.
 */
function buildFloatingWaterTeaPavilionsUkimido(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'FloatingWaterTeaPavilionsUkimido';
  const furinGeo = ctx.createFurinBellGeometry('dome');
  const ribbonGeo = ctx.createFurinRibbonGeometry();
  const tanzakuMat = new THREE.MeshStandardMaterial({
    map: ctx.texPack.tanzakuPink,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });

  const thetas = [1.15, 2.00];
  thetas.forEach((theta, idx) => {
    const rCenter = getInnerRingCanalRadius(theta);
    const cx = Math.cos(theta) * rCenter;
    const cz = -20 + Math.sin(theta) * rCenter;
    const deckY = ctx.waterLevel + 1.05;

    const uki = new THREE.Group();
    uki.name = `UkimidoFloatingPavilion_${idx + 1}`;
    uki.position.set(cx, 0, cz);
    // Face radially toward the canal / Grand Serenity Park approach
    uki.rotation.y = -theta + Math.PI / 2;

    const stoneParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];
    const vermParts: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];

    // 1. Submerged granite & timber pilings descending well below canal bed
    const pileBottom = ctx.waterLevel - 2.35;
    const pileH = deckY - pileBottom;
    for (const sx of [-3.4, 0, 3.4]) {
      for (const sz of [-3.4, 0, 3.4]) {
        const pile = new THREE.CylinderGeometry(0.18, 0.22, pileH, 8);
        pile.translate(sx, pileBottom + pileH * 0.5, sz);
        stoneParts.push(pile);
      }
    }

    // 2. Square over-water wooden veranda deck (8.8m × 8.8m) + Kōran railings
    const deck = new THREE.BoxGeometry(8.8, 0.26, 8.8);
    deck.translate(0, deckY, 0);
    woodParts.push(deck);

    for (const side of [-4.2, 4.2]) {
      const railF = new THREE.BoxGeometry(8.6, 0.12, 0.14);
      railF.translate(0, deckY + 0.88, side);
      vermParts.push(railF);
      // Leave entry gap on +Z pier side
      if (side < 0) {
        const railS = new THREE.BoxGeometry(0.14, 0.12, 8.6);
        railS.translate(side, deckY + 0.88, 0);
        vermParts.push(railS);
      } else {
        for (const gz of [-2.85, 2.85]) {
          const seg = new THREE.BoxGeometry(0.14, 0.12, 2.9);
          seg.translate(side, deckY + 0.88, gz);
          vermParts.push(seg);
        }
      }
    }

    // 3. Connecting wooden trestle pier extending radially outward (+Z local -> +r world) to outer canal bank
    const pierLen = 17.5;
    const pierDeck = new THREE.BoxGeometry(2.6, 0.22, pierLen);
    pierDeck.translate(0, deckY - 0.04, 4.4 + pierLen * 0.5);
    woodParts.push(pierDeck);
    for (const pzOff of [7.5, 12.5, 17.5, 21.0]) {
      for (const pxOff of [-1.1, 1.1]) {
        const pierPile = new THREE.CylinderGeometry(0.14, 0.17, pileH, 8);
        pierPile.translate(pxOff, pileBottom + pileH * 0.5, pzOff);
        stoneParts.push(pierPile);
      }
      for (const pxOff of [-1.22, 1.22]) {
        const post = new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8);
        post.translate(pxOff, deckY + 0.45, pzOff);
        vermParts.push(post);
        const cap = new THREE.SphereGeometry(0.11, 8, 6);
        cap.translate(pxOff, deckY + 1.02, pzOff);
        goldParts.push(cap);
      }
    }
    for (const pxOff of [-1.22, 1.22]) {
      const pierRail = new THREE.BoxGeometry(0.10, 0.10, pierLen);
      pierRail.translate(pxOff, deckY + 0.82, 4.4 + pierLen * 0.5);
      vermParts.push(pierRail);
    }

    // 4. Open Pavilion Columns, Interior Tatami/Tea Table & Glowing Paper Lanterns
    for (const sx of [-2.9, 2.9]) {
      for (const sz of [-2.9, 2.9]) {
        const col = new THREE.CylinderGeometry(0.19, 0.22, 3.6, 10);
        col.translate(sx, deckY + 1.85, sz);
        vermParts.push(col);

        const lantern = new THREE.Mesh(
          new THREE.CylinderGeometry(0.19, 0.17, 0.44, 10),
          mats.lanternGlow,
        );
        lantern.position.set(sx * 1.15, deckY + 3.15, sz * 1.15);
        uki.add(lantern);
      }
    }

    const tatamiMatMesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 4.4), mats.tatami);
    tatamiMatMesh.position.set(0, deckY + 0.18, 0);
    uki.add(tatamiMatMesh);

    const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.36, 12), mats.darkTimber);
    teaTable.position.set(0, deckY + 0.42, 0);
    uki.add(teaTable);

    // Exposed eaves rafters
    for (let r = 0; r < 16; r++) {
      const ra = (r / 16) * Math.PI * 2;
      const rafter = new THREE.BoxGeometry(0.11, 0.13, 4.8);
      rafter.rotateX(0.26);
      rafter.rotateY(ra);
      rafter.translate(Math.sin(ra) * 2.5, deckY + 3.92, Math.cos(ra) * 2.5);
      woodParts.push(rafter);
    }

    // 5. Two-Tier Curved Japanese Pagoda Roof + Gold Finial + 4 Swaying Furin Wind Chimes
    const roof1 = new THREE.Mesh(
      ctx.createSolidPagodaRoofGeometry(10.6, 10.6, 3.8, 3.8, 1.8, 0.48, 0.22, 8, 8),
      mats.darkRoof,
    );
    roof1.position.y = deckY + 3.55;
    const roof2 = new THREE.Mesh(
      ctx.createSolidPagodaRoofGeometry(6.2, 6.2, 0.6, 0.6, 1.5, 0.36, 0.18, 6, 6),
      mats.darkRoof,
    );
    roof2.position.y = deckY + 5.10;
    uki.add(roof1, roof2);

    for (const part of createLotusFinialParts(0, deckY + 6.58, 0, 0.95)) {
      goldParts.push(part);
    }

    for (let c = 0; c < 4; c++) {
      const sx = c < 2 ? -1 : 1;
      const sz = c % 2 === 0 ? -1 : 1;
      const pivot = new THREE.Group();
      pivot.position.set(sx * 4.55, deckY + 3.60, sz * 4.55);
      const bell = new THREE.Mesh(furinGeo, mats.goldAccent);
      bell.scale.setScalar(1.45);
      bell.position.y = -0.22;
      const ribbon = new THREE.Mesh(ribbonGeo, tanzakuMat);
      ribbon.scale.setScalar(1.35);
      ribbon.position.y = -0.28;
      pivot.add(bell, ribbon);
      uki.add(pivot);
      heroAnimatedPivots.push({ pivot, phase: 2.4 + idx * 1.1 + c * 0.6, amp: 0.08 });
    }

    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.mossyStone));
    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.cedarWood));
    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(vermParts, true), mats.vermilion));
    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent));
    group.add(uki);
  });

  return group;
}

/**
 * Builds Landmark (4): 4 Ema Wish & Wind-Chime Arbors (Ema-kake) distributed across the sanctuary.
 */
function buildEmaWishArbors(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SanctuaryEmaWishArbors';
  const furinGeo = ctx.createFurinBellGeometry('ribbed');
  const ribbonGeo = ctx.createFurinRibbonGeometry();
  const tanzakuMat = new THREE.MeshStandardMaterial({
    map: ctx.texPack.tanzakuPink,
    side: THREE.DoubleSide,
    roughness: 0.68,
  });

  // Pentagonal wooden Ema wish plaque geometry
  const emaShape = new THREE.Shape();
  emaShape.moveTo(-0.11, -0.11);
  emaShape.lineTo(0.11, -0.11);
  emaShape.lineTo(0.11, 0.04);
  emaShape.lineTo(0, 0.13);
  emaShape.lineTo(-0.11, 0.04);
  emaShape.closePath();
  const emaPlaqueGeo = new THREE.ExtrudeGeometry(emaShape, { depth: 0.018, bevelEnabled: false });

  const emaMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 });
  const emaPalette = [
    new THREE.Color('#f4d8a8'),
    new THREE.Color('#fde8ef'),
    new THREE.Color('#e8d2a6'),
    new THREE.Color('#f8f2e2'),
  ];

  const arborSpecs: Array<{ x: number; z: number; rotY: number }> = [
    { x: 21.5, z: 27.5, rotY: -0.65 },
    { x: 24.5, z: -402.0, rotY: -Math.PI / 2 },
    { x: 437.5, z: -16.5, rotY: 0.78 },
    { x: -32.0, z: 434.0, rotY: 0.45 },
  ];

  const dummy = new THREE.Object3D();

  arborSpecs.forEach((spec, idx) => {
    const ay = ctx.getHeight(spec.x, spec.z);
    const arbor = new THREE.Group();
    arbor.name = `EmaWishArbor_${idx + 1}`;
    arbor.position.set(spec.x, ay, spec.z);
    arbor.rotation.y = spec.rotY;

    const stoneParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];

    for (const px of [-2.4, 2.4]) {
      for (const pz of [-0.65, 0.65]) {
        const plinth = new THREE.BoxGeometry(0.46, 0.28, 0.46);
        plinth.translate(px, 0.14, pz);
        stoneParts.push(plinth);
        const post = new THREE.CylinderGeometry(0.11, 0.13, 3.3, 8);
        post.translate(px, 1.88, pz);
        woodParts.push(post);
      }
      const crossZ = new THREE.BoxGeometry(0.14, 0.18, 1.5);
      crossZ.translate(px, 3.28, 0);
      woodParts.push(crossZ);
    }

    for (const ry of [1.45, 2.25, 2.95]) {
      const rail = new THREE.BoxGeometry(4.9, 0.10, 0.12);
      rail.translate(0, ry, 0);
      woodParts.push(rail);
    }

    arbor.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite));
    arbor.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.cedarWood));

    const roof = new THREE.Mesh(
      ctx.createSolidPagodaRoofGeometry(6.4, 2.5, 4.6, 0.35, 1.05, 0.24, 0.16, 6, 4),
      mats.darkRoof,
    );
    roof.position.y = 3.40;
    arbor.add(roof);

    // 28 colorful Ema wish plaques hung in 2 rows
    const emaInst = new THREE.InstancedMesh(emaPlaqueGeo, emaMat, 28);
    for (let e = 0; e < 28; e++) {
      const row = e < 14 ? 0 : 1;
      const col = e % 14;
      const ex = -2.05 + col * 0.315;
      const ey = row === 0 ? 2.02 : 1.22;
      dummy.position.set(ex, ey, row === 0 ? 0.08 : -0.08);
      dummy.rotation.set((row === 0 ? 0.06 : -0.06), 0, ((e % 3) - 1) * 0.05);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      emaInst.setMatrixAt(e, dummy.matrix);
      emaInst.setColorAt(e, emaPalette[(e + idx) % emaPalette.length]);
    }
    emaInst.matrixAutoUpdate = false;
    emaInst.instanceMatrix.needsUpdate = true;
    if (emaInst.instanceColor) emaInst.instanceColor.needsUpdate = true;
    arbor.add(emaInst);

    // 6 swaying Furin wind chimes along the front eave + 2 warm lanterns
    for (let c = 0; c < 6; c++) {
      const cx = -2.0 + c * 0.8;
      const pivot = new THREE.Group();
      pivot.position.set(cx, 3.25, 0.92);
      const bell = new THREE.Mesh(furinGeo, mats.goldAccent);
      bell.scale.setScalar(1.25);
      bell.position.y = -0.18;
      const ribbon = new THREE.Mesh(ribbonGeo, tanzakuMat);
      ribbon.scale.setScalar(1.15);
      ribbon.position.y = -0.24;
      pivot.add(bell, ribbon);
      arbor.add(pivot);
      heroAnimatedPivots.push({ pivot, phase: idx * 1.3 + c * 0.65, amp: 0.09 });
    }
    for (const lx of [-2.45, 2.45]) {
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.13, 0.36, 8),
        mats.lanternGlow,
      );
      lantern.position.set(lx, 2.92, 0.82);
      arbor.add(lantern);
    }

    group.add(arbor);
  });

  return group;
}

/**
 * Builds Landmark (5): Bamboo Stream Tea House (Chashitsu) overlooking the terraced lotus stream
 * and waterfalls at (-446, -50) with elevated veranda, shoji lattice screens & bamboo wind chimes.
 */
function buildBambooStreamTeaHouse(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const cx = -446.0;
  const cz = -50.0;
  const groundY = ctx.getHeight(cx, cz);

  const teaHouse = new THREE.Group();
  teaHouse.name = 'BambooStreamTeaHouse';
  teaHouse.position.set(cx, groundY, cz);
  teaHouse.rotation.y = -Math.PI * 0.58; // Veranda facing West-Southwest across the stream & waterfalls

  const stoneParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const bambooParts: THREE.BufferGeometry[] = [];

  // Stone foundation piers + mossy approach stepping stones
  for (const sx of [-4.4, 0, 4.4]) {
    for (const sz of [-3.2, 0, 3.2]) {
      const pier = new THREE.CylinderGeometry(0.24, 0.30, 1.35, 8);
      pier.translate(sx, 0.15, sz);
      stoneParts.push(pier);
    }
  }
  for (let s = 0; s < 5; s++) {
    const step = new THREE.CylinderGeometry(0.55, 0.62, 0.18, 9);
    step.translate((s % 2 === 0 ? -0.35 : 0.35), 0.10 + s * 0.06, 4.2 + s * 1.15);
    stoneParts.push(step);
  }

  const deckY = 0.82;
  const engawa = new THREE.BoxGeometry(9.8, 0.24, 7.4);
  engawa.translate(0, deckY, 0);
  woodParts.push(engawa);

  // Interior raised tatami room floor
  const tatamiDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 4.8), mats.tatami);
  tatamiDeck.position.set(0, deckY + 0.18, -0.45);
  teaHouse.add(tatamiDeck);

  // Corner & veranda timber posts
  for (const sx of [-4.4, -3.2, 3.2, 4.4]) {
    for (const sz of [-3.1, 3.1]) {
      if (Math.abs(sx) === 4.4 && sz === -3.1) continue;
      const post = new THREE.CylinderGeometry(0.13, 0.15, 3.55, 8);
      post.translate(sx, deckY + 1.85, sz);
      darkParts.push(post);
    }
  }
  // Veranda bamboo railing along sides & rear
  for (const sx of [-4.4, 4.4]) {
    const rail = new THREE.CylinderGeometry(0.05, 0.05, 6.2, 8);
    rail.rotateX(Math.PI / 2);
    rail.translate(sx, deckY + 0.92, 0);
    bambooParts.push(rail);
  }
  const backRail = new THREE.CylinderGeometry(0.05, 0.05, 8.8, 8);
  backRail.rotateZ(Math.PI / 2);
  backRail.translate(0, deckY + 0.92, -3.1);
  bambooParts.push(backRail);

  // Glowing Shoji screen core + dark kumiko lattice muntins
  const shojiCore = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.75, 4.0), mats.shojiGlow);
  shojiCore.position.set(0, deckY + 1.62, -0.45);
  teaHouse.add(shojiCore);
  for (const mx of [-2.0, -0.7, 0.7, 2.0]) {
    const vBar = new THREE.BoxGeometry(0.10, 2.8, 4.12);
    vBar.translate(mx, deckY + 1.62, -0.45);
    darkParts.push(vBar);
  }
  for (const my of [0.85, 1.65, 2.45]) {
    const hBar = new THREE.BoxGeometry(6.12, 0.10, 4.12);
    hBar.translate(0, deckY + my, -0.45);
    darkParts.push(hBar);
  }

  // Porch Chabudai tea table & cushions
  const teaTable = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.34, 0.92), mats.darkTimber);
  teaTable.position.set(0, deckY + 0.38, 2.25);
  teaHouse.add(teaTable);
  for (const cxOff of [-1.05, 1.05]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.10, 0.68), mats.cushionRed);
    cushion.position.set(cxOff, deckY + 0.22, 2.25);
    teaHouse.add(cushion);
  }

  // Exposed underside eaves rafters
  for (let r = -5; r <= 5; r++) {
    const rafter = new THREE.BoxGeometry(0.10, 0.12, 9.2);
    rafter.translate(r * 0.95, deckY + 3.68, 0);
    darkParts.push(rafter);
  }

  // Curved Japanese Irimoya tile roof
  const roof = new THREE.Mesh(
    ctx.createSolidPagodaRoofGeometry(12.2, 9.8, 4.4, 2.0, 2.45, 0.50, 0.24, 8, 6),
    mats.darkRoof,
  );
  roof.position.y = deckY + 3.42;
  teaHouse.add(roof);

  // 6 Swaying Bamboo Tubular Wind Chimes along the front veranda eaves + warm lanterns
  const bambooChimeGeo = ctx.createBambooTubularChimeGeometry();
  for (let c = 0; c < 6; c++) {
    const bx = -3.2 + c * 1.28;
    const pivot = new THREE.Group();
    pivot.position.set(bx, deckY + 3.32, 3.85);
    const chimeMesh = new THREE.Mesh(bambooChimeGeo, mats.charredBamboo);
    chimeMesh.scale.setScalar(0.92);
    chimeMesh.position.y = -0.25;
    pivot.add(chimeMesh);
    teaHouse.add(pivot);
    heroAnimatedPivots.push({ pivot, phase: 3.1 + c * 0.72, amp: 0.085 });
  }
  for (const lx of [-4.2, 4.2]) {
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.15, 0.42, 8),
      mats.lanternGlow,
    );
    lantern.position.set(lx, deckY + 3.02, 3.35);
    teaHouse.add(lantern);
  }

  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.mossyStone));
  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.cedarWood));
  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(darkParts, true), mats.darkTimber));
  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(bambooParts, true), mats.bambooCulm));

  return teaHouse;
}

/**
 * Freezes world/local transform updates on static landmark objects while leaving animated
 * chime and bell pivots dynamic.
 */
function freezeStaticTransforms(root: THREE.Object3D, animatedPivots: HeroAnimatedPivot[]): void {
  const animatedSet = new Set<THREE.Object3D>();
  for (const entry of animatedPivots) {
    entry.pivot.traverse((child) => animatedSet.add(child));
  }
  root.traverse((obj) => {
    if (animatedSet.has(obj)) return;
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });
}

/**
 * Builds all grounded hero & architectural sanctuary landmarks across the 5 districts.
 */
export function buildWindChimeHeroLandmarks(
  ctx: WindChimeBuilderContext,
): WindChimeHeroLandmarksResult {
  const group = new THREE.Group();
  group.name = 'WindChimeHeroLandmarks';
  const heroAnimatedPivots: HeroAnimatedPivot[] = [];

  const { mats } = createHeroMaterials(ctx);

  group.add(buildAncientHeroSakuraAndGrounds(ctx, mats, heroAnimatedPivots));
  group.add(buildTempleBellTowerShoro(ctx, mats, heroAnimatedPivots));
  group.add(buildKomainuGuardianPillars(ctx, mats));
  group.add(buildFloatingWaterTeaPavilionsUkimido(ctx, mats, heroAnimatedPivots));
  group.add(buildEmaWishArbors(ctx, mats, heroAnimatedPivots));
  group.add(buildBambooStreamTeaHouse(ctx, mats, heroAnimatedPivots));

  freezeStaticTransforms(group, heroAnimatedPivots);

  return { group, heroAnimatedPivots };
}
