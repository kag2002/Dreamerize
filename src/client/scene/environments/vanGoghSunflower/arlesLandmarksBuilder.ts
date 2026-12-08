import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  CANAL_POLYLINE,
  CANAL_WATER_LEVEL,
  HAYSTACK_PLACEMENTS,
  LANDMARKS,
  PATH_POLYLINES,
  TREE_PLACEMENTS,
  VILLAGE_COTTAGES,
  createSeededRng,
  getSunflowerHeight,
} from './sunflowerTerrain';
import type { ImpastoTextureBundle } from './textures/impastoCanvasTextures';
import {
  attachImpastoWindShader,
  attachPainterlyContourShader,
  type WindShaderUniforms,
} from './shaders/sunflowerWindShader';

export interface ArlesLandmarksResult {
  group: THREE.Group;
  windmillRotor: THREE.Group;
  windowGlowMaterial: THREE.MeshStandardMaterial;
  impastoMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

/**
 * Hand-sculpted, beveled & organically undulated masonry block for Van Gogh oil-painting architecture.
 * Replaces sharp un-beveled BoxGeometry walls with expressive, slightly wobbling impasto stone/plaster forms.
 */
function createSculptedWall(
  w: number,
  h: number,
  d: number,
  wobble = 0.045,
  bevel = 0.06,
): THREE.BufferGeometry {
  const segX = Math.max(2, Math.min(8, Math.round(w / 1.4)));
  const segY = Math.max(2, Math.min(8, Math.round(h / 1.4)));
  const segZ = Math.max(2, Math.min(8, Math.round(d / 1.4)));
  const geo = new THREE.BoxGeometry(w, h, d, segX, segY, segZ);
  const pos = geo.attributes.position;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Subtle organic corner beveling so architectural edges catch warm impasto highlights
    const ax = Math.abs(x) / Math.max(0.01, hw);
    const ay = Math.abs(y) / Math.max(0.01, hh);
    const az = Math.abs(z) / Math.max(0.01, hd);
    if (ax > 0.96 && az > 0.96) {
      x -= Math.sign(x) * Math.min(bevel, hw * 0.12);
      z -= Math.sign(z) * Math.min(bevel, hd * 0.12);
    }
    if (ay > 0.96 && (ax > 0.96 || az > 0.96)) {
      y -= Math.sign(y) * Math.min(bevel * 0.7, hh * 0.1);
    }

    // Expressive Van Gogh hand-painted masonry undulation (low-frequency organic warp)
    const n1 = Math.sin(x * 0.9 + y * 0.7 + z * 0.6);
    const n2 = Math.cos(y * 1.15 - z * 0.85 + x * 0.5);
    x += n1 * wobble;
    z += n2 * wobble;
    y += (n1 * n2) * wobble * 0.45;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Normalize geometry and paint base vertex color with crisp triplanar impasto UVs */
function prepareColoredPart(
  rawGeo: THREE.BufferGeometry,
  hexColor: number,
  colorJitter = 0.04,
  rng?: () => number,
): THREE.BufferGeometry {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  rawGeo.dispose();

  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const count = posAttr.count;

  // Crisp world-scale triplanar UVs (with 1x1 architectural brush maps -> bold visible oil brushstrokes!)
  const uvs = new Float32Array(count * 2);
  const uvScale = 0.24;
  for (let i = 0; i < count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const nx = Math.abs(normAttr.getX(i));
    const ny = Math.abs(normAttr.getY(i));
    const nz = Math.abs(normAttr.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = px * uvScale;
      uvs[i * 2 + 1] = pz * uvScale;
    } else if (nx >= nz) {
      uvs[i * 2] = pz * uvScale;
      uvs[i * 2 + 1] = py * uvScale;
    } else {
      uvs[i * 2] = px * uvScale;
      uvs[i * 2 + 1] = py * uvScale;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      geo.deleteAttribute(key);
    }
  }

  const baseCol = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  const jitterAmt = rng ? (rng() - 0.5) * 2 * colorJitter : 0;
  for (let i = 0; i < count; i++) {
    const yShade = 0.90 + Math.min(0.18, Math.max(-0.12, posAttr.getY(i) * 0.018));
    const mult = Math.max(0.18, yShade + jitterAmt);
    colors[i * 3] = Math.min(1, baseCol.r * mult);
    colors[i * 3 + 1] = Math.min(1, baseCol.g * mult);
    colors[i * 3 + 2] = Math.min(1, baseCol.b * mult);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function addPart(
  bucket: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  hexColor: number,
  matrix: THREE.Matrix4,
  rng: () => number,
  jitter = 0.05,
) {
  geo.applyMatrix4(matrix);
  bucket.push(prepareColoredPart(geo, hexColor, jitter, rng));
}

function makeTransform(
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

/**
 * HERO LANDMARK: The Iconic Van Gogh Spire Church (*L'Église d'Auvers / Arles*)
 * Hand-sculpted wavy impasto walls, stepped stone plinth, 360° Gothic lancet windows & rose apse,
 * layered verdigris-turquoise slate tile roof, belfry arches with hanging bronze bell, and churchyard wall.
 */
function buildVanGoghSpireChurch(
  plasterBucket: THREE.BufferGeometry[],
  roofBucket: THREE.BufferGeometry[],
  woodBucket: THREE.BufferGeometry[],
  stoneBucket: THREE.BufferGeometry[],
  windowBucket: THREE.BufferGeometry[],
  rng: () => number,
) {
  const cx = LANDMARKS.church.x;
  const cz = LANDMARKS.church.z;
  const cy = getSunflowerHeight(cx, cz);
  const rotY = LANDMARKS.church.rotationY;

  const rootMat = makeTransform(cx, cy, cz, 0, rotY, 0);
  const local = (
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ) => rootMat.clone().multiply(makeTransform(x, y, z, rx, ry, rz, sx, sy, sz));

  const sageWall = 0x527638;
  const sageLight = 0x6c8c46;
  const ochreTrim = 0xc28028;
  const siennaButtress = 0x94521c;
  const umberOutline = 0x24160b;
  const turquoiseRoof = 0x4b9494;
  const turquoiseLight = 0x82bcb6;
  const spireBrown = 0x564022;
  const stonePlinth = 0x424d34;
  const stoneWarm = 0x98886c;

  // 1. Stepped Grounded Stone Plinth (skirt extends -2.4m below terrain so zero hillside gap)
  addPart(stoneBucket, createSculptedWall(11.6, 3.2, 7.0, 0.05, 0.08), stonePlinth, local(-1.0, -0.8, 0), rng, 0.05);
  addPart(stoneBucket, createSculptedWall(10.8, 0.6, 6.4, 0.03, 0.06), stoneWarm, local(-1.0, 0.85, 0), rng, 0.04);

  // 2. Sculpted Main Nave Body + Side Vestry Chapel + Rear Polychrome Apse
  addPart(plasterBucket, createSculptedWall(8.2, 5.2, 5.4, 0.055, 0.07), sageWall, local(-1.6, 3.4, 0), rng, 0.05);
  addPart(plasterBucket, createSculptedWall(2.6, 3.6, 4.4, 0.045, 0.06), sageWall, local(-6.5, 2.4, 0.2), rng, 0.05);
  // Pitched turquoise roof over side chapel
  addPart(roofBucket, createSculptedWall(2.9, 0.24, 2.8, 0.03, 0.04), turquoiseRoof, local(-6.5, 4.55, 1.3, 0.55, 0, 0), rng, 0.05);
  addPart(roofBucket, createSculptedWall(2.9, 0.24, 2.8, 0.03, 0.04), turquoiseRoof, local(-6.5, 4.55, -0.9, -0.55, 0, 0), rng, 0.05);

  // Rear semi-octagonal Apse on the -Z facade (full 360° architecture!)
  addPart(plasterBucket, new THREE.CylinderGeometry(2.3, 2.45, 4.4, 7), sageLight, local(-1.6, 3.0, -3.2), rng, 0.05);
  addPart(roofBucket, new THREE.ConeGeometry(2.65, 2.2, 7), turquoiseRoof, local(-1.6, 6.2, -3.2), rng, 0.05);
  // Glowing stained-glass lancet windows around the rear apse
  for (let a = -1; a <= 1; a++) {
    const ang = Math.PI + a * 0.52;
    const wx = -1.6 + Math.sin(ang) * 2.38;
    const wz = -3.2 + Math.cos(ang) * 2.38;
    addPart(windowBucket, new THREE.BoxGeometry(0.55, 1.65, 0.14), 0xffd874, local(wx, 3.3, wz, 0, ang, 0), rng, 0.02);
    addPart(woodBucket, new THREE.BoxGeometry(0.7, 0.14, 0.2), umberOutline, local(wx, 4.18, wz, 0, ang, 0), rng, 0.02);
  }

  // Expressive vertical masonry buttresses, recessed nave lancet windows & dark-umber contour ribs on front & back
  for (let i = -4.9; i <= 1.6; i += 1.6) {
    const col = Math.abs(i) % 2 > 0.8 ? sageLight : 0x44622e;
    addPart(plasterBucket, createSculptedWall(0.42, 5.1, 0.42, 0.025, 0.04), col, local(i, 3.4, 2.78), rng, 0.05);
    addPart(plasterBucket, createSculptedWall(0.42, 5.1, 0.42, 0.025, 0.04), col, local(i, 3.4, -2.78), rng, 0.05);
    addPart(woodBucket, new THREE.BoxGeometry(0.12, 5.2, 0.16), umberOutline, local(i + 0.8, 3.4, 2.74), rng, 0.02);
    // Recessed Gothic nave window between buttresses
    if (i < 0.8) {
      const wx = i + 0.8;
      addPart(windowBucket, new THREE.BoxGeometry(0.58, 1.85, 0.14), 0xffda78, local(wx, 3.5, 2.72), rng, 0.02);
      addPart(woodBucket, new THREE.TorusGeometry(0.32, 0.07, 5, 10, Math.PI), umberOutline, local(wx, 4.42, 2.76), rng, 0.02);
      addPart(stoneBucket, new THREE.BoxGeometry(0.76, 0.14, 0.24), stoneWarm, local(wx, 2.52, 2.78), rng, 0.03);
    }
  }
  addPart(plasterBucket, createSculptedWall(8.6, 0.4, 5.8, 0.02, 0.04), ochreTrim, local(-1.6, 6.02, 0), rng, 0.04);
  addPart(woodBucket, createSculptedWall(8.8, 0.24, 5.95, 0.02, 0.03), umberOutline, local(-1.6, 6.26, 0), rng, 0.02);

  // 3. Layered Cool Verdigris-Turquoise Slate Gable Roof with Tile Ribs & Bold Ridge Cresting
  const roofPitch = 0.62;
  const roofSlopeLen = 4.25;
  addPart(roofBucket, createSculptedWall(8.9, 0.3, roofSlopeLen, 0.04, 0.04), turquoiseRoof, local(-1.6, 7.25, 1.62, roofPitch, 0, 0), rng, 0.05);
  addPart(roofBucket, createSculptedWall(8.9, 0.3, roofSlopeLen, 0.04, 0.04), turquoiseRoof, local(-1.6, 7.25, -1.62, -roofPitch, 0, 0), rng, 0.05);
  for (let k = -5.4; k <= 2.2; k += 0.95) {
    const ribCol = Math.abs(k) % 1.9 > 0.95 ? turquoiseLight : 0x3b7a7c;
    addPart(roofBucket, new THREE.BoxGeometry(0.24, 0.14, roofSlopeLen * 0.94), ribCol, local(k, 7.42, 1.62, roofPitch, 0, 0), rng, 0.05);
    addPart(roofBucket, new THREE.BoxGeometry(0.24, 0.14, roofSlopeLen * 0.94), ribCol, local(k, 7.42, -1.62, -roofPitch, 0, 0), rng, 0.05);
  }
  addPart(woodBucket, createSculptedWall(9.1, 0.3, 0.32, 0.02, 0.03), umberOutline, local(-1.6, 8.48, 0), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.26, 0.26, roofSlopeLen + 0.22), umberOutline, local(-6.0, 7.3, 1.62, roofPitch, 0, 0), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.26, 0.26, roofSlopeLen + 0.22), umberOutline, local(-6.0, 7.3, -1.62, -roofPitch, 0, 0), rng, 0.02);

  // 4. Front Transept Gable with Pointed Gothic Portal, Rose Window & Warm Ochre-Sienna Buttresses
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.5, 0);
  gableShape.lineTo(2.5, 0);
  gableShape.lineTo(2.5, 4.9);
  gableShape.lineTo(0, 7.6);
  gableShape.lineTo(-2.5, 4.9);
  gableShape.closePath();
  const transeptGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 });
  addPart(plasterBucket, transeptGeo, ochreTrim, local(2.0, 0.8, 0.2), rng, 0.05);

  addPart(woodBucket, createSculptedWall(3.9, 0.28, 3.75, 0.02, 0.03), umberOutline, local(0.72, 7.05, 1.9, 0, 0, 0.8), rng, 0.02);
  addPart(woodBucket, createSculptedWall(3.9, 0.28, 3.75, 0.02, 0.03), umberOutline, local(3.28, 7.05, 1.9, 0, 0, -0.8), rng, 0.02);
  addPart(plasterBucket, createSculptedWall(0.92, 5.5, 0.96, 0.035, 0.05), siennaButtress, local(-0.2, 3.5, 3.62), rng, 0.05);
  addPart(plasterBucket, createSculptedWall(0.92, 5.5, 0.96, 0.035, 0.05), siennaButtress, local(4.2, 3.5, 3.62), rng, 0.05);
  addPart(woodBucket, new THREE.BoxGeometry(0.18, 5.6, 1.02), umberOutline, local(-0.66, 3.5, 3.64), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.18, 5.6, 1.02), umberOutline, local(4.66, 3.5, 3.64), rng, 0.02);

  // Recessed Gothic portal arch, stained-glass rose window above, & warm glowing lancet
  addPart(plasterBucket, createSculptedWall(2.4, 4.1, 0.42, 0.02, 0.04), 0x426030, local(2.0, 2.9, 3.5), rng, 0.04);
  addPart(woodBucket, new THREE.TorusGeometry(1.18, 0.2, 7, 14, Math.PI), umberOutline, local(2.0, 4.75, 3.68), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.24, 4.2, 0.34), umberOutline, local(0.82, 2.7, 3.68), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.24, 4.2, 0.34), umberOutline, local(3.18, 2.7, 3.68), rng, 0.02);
  addPart(windowBucket, new THREE.BoxGeometry(0.82, 2.25, 0.14), 0xffde82, local(2.0, 3.75, 3.7), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.1, 2.35, 0.2), umberOutline, local(2.0, 3.75, 3.74), rng, 0.01);
  addPart(woodBucket, new THREE.BoxGeometry(0.9, 0.1, 0.2), umberOutline, local(2.0, 3.85, 3.74), rng, 0.01);
  // Upper rose window in gable peak
  addPart(woodBucket, new THREE.TorusGeometry(0.55, 0.1, 6, 12), umberOutline, local(2.0, 6.45, 3.68), rng, 0.02);
  addPart(windowBucket, new THREE.CylinderGeometry(0.48, 0.48, 0.12, 12), 0xffd268, local(2.0, 6.45, 3.65, Math.PI * 0.5, 0, 0), rng, 0.02);

  // 5. Soaring Sculpted Bell Tower, Belfry Arches with Bronze Bell & Organic Needle Spire
  const tx = 4.4;
  const tz = -0.35;
  addPart(plasterBucket, createSculptedWall(3.3, 11.6, 3.3, 0.05, 0.06), sageLight, local(tx, 6.5, tz), rng, 0.05);
  addPart(plasterBucket, createSculptedWall(0.68, 11.4, 3.36, 0.03, 0.04), ochreTrim, local(tx + 1.36, 6.5, tz), rng, 0.05);
  // Horizontal stone stringcourses breaking up tower shaft
  addPart(stoneBucket, createSculptedWall(3.65, 0.32, 3.65, 0.02, 0.04), stoneWarm, local(tx, 5.2, tz), rng, 0.04);
  addPart(stoneBucket, createSculptedWall(3.65, 0.32, 3.65, 0.02, 0.04), stoneWarm, local(tx, 9.1, tz), rng, 0.04);
  for (const ox of [-1.66, 1.66]) {
    for (const oz of [-1.66, 1.66]) {
      addPart(woodBucket, new THREE.BoxGeometry(0.24, 11.8, 0.24), umberOutline, local(tx + ox, 6.5, tz + oz), rng, 0.02);
    }
  }
  addPart(plasterBucket, createSculptedWall(3.85, 0.5, 3.85, 0.025, 0.05), ochreTrim, local(tx, 12.3, tz), rng, 0.04);
  addPart(woodBucket, createSculptedWall(4.0, 0.28, 4.0, 0.02, 0.04), umberOutline, local(tx, 12.6, tz), rng, 0.02);
  addPart(windowBucket, new THREE.BoxGeometry(0.95, 1.75, 3.42), 0xffd46c, local(tx, 10.9, tz), rng, 0.02);
  addPart(windowBucket, new THREE.BoxGeometry(3.42, 1.75, 0.95), 0xffd46c, local(tx, 10.9, tz), rng, 0.02);
  // Bronze church bell silhouette inside belfry
  addPart(woodBucket, new THREE.ConeGeometry(0.38, 0.55, 8), 0x6b4e24, local(tx, 10.9, tz), rng, 0.02);

  // Tapered octagonal shingle spire with bold dark-umber ribs & iron cross finial
  addPart(plasterBucket, new THREE.ConeGeometry(1.85, 5.0, 8), spireBrown, local(tx, 15.0, tz, 0, Math.PI / 8, 0), rng, 0.05);
  addPart(woodBucket, new THREE.ConeGeometry(0.8, 5.1, 8), umberOutline, local(tx, 19.1, tz, 0.02, 0, -0.025), rng, 0.02);
  addPart(woodBucket, new THREE.CylinderGeometry(0.05, 0.14, 2.4, 6), umberOutline, local(tx - 0.08, 22.0, tz, 0, 0, -0.03), rng, 0.01);
  // Wrought-iron cross atop spire
  addPart(woodBucket, new THREE.BoxGeometry(0.75, 0.1, 0.1), umberOutline, local(tx - 0.1, 22.8, tz), rng, 0.01);
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + Math.PI * 0.25;
    addPart(
      woodBucket,
      new THREE.CylinderGeometry(0.06, 0.15, 5.4, 5),
      umberOutline,
      local(tx + Math.cos(a) * 0.9, 15.1, tz + Math.sin(a) * 0.9, -Math.sin(a) * 0.28, 0, Math.cos(a) * 0.28),
      rng,
      0.01,
    );
  }

  // Secondary village annex cottage tucked beside the church + low dry-stone churchyard boundary wall
  addPart(plasterBucket, createSculptedWall(4.4, 2.8, 3.6, 0.04, 0.05), 0x4c6258, local(9.4, 1.8, -1.8, 0, 0.18, 0), rng, 0.05);
  addPart(roofBucket, new THREE.ConeGeometry(3.35, 2.0, 4), 0x4f8486, local(9.4, 4.1, -1.8, 0, Math.PI * 0.25 + 0.18, 0), rng, 0.05);
  addPart(woodBucket, createSculptedWall(4.5, 0.2, 3.7, 0.02, 0.03), umberOutline, local(9.4, 3.1, -1.8, 0, 0.18, 0), rng, 0.02);

  // Low stone churchyard wall wrapping south & west sides
  addPart(stoneBucket, createSculptedWall(7.5, 1.1, 0.55, 0.03, 0.04), stoneWarm, local(-4.2, 0.5, 5.8), rng, 0.06);
  addPart(stoneBucket, createSculptedWall(0.55, 1.1, 8.8, 0.03, 0.04), stoneWarm, local(-8.0, 0.5, 1.5), rng, 0.06);
  addPart(stoneBucket, createSculptedWall(0.85, 1.5, 0.85, 0.02, 0.04), stoneWarm, local(-0.4, 0.7, 5.8), rng, 0.04);
}

/** Build Van Gogh's Painter Easel Overlook: stone terrace pad, wooden easel, miniature painting, palette, jar+brushes, stool+hat, basket */
function buildEaselOverlook(
  woodBucket: THREE.BufferGeometry[],
  plasterBucket: THREE.BufferGeometry[],
  stoneBucket: THREE.BufferGeometry[],
  accentBucket: THREE.BufferGeometry[],
  easelPaintingTex: THREE.Texture,
  rng: () => number,
): { paintingMesh: THREE.Mesh; paintingGeo: THREE.BufferGeometry; paintingMat: THREE.MeshStandardMaterial } {
  const ex = LANDMARKS.easel.x;
  const ez = LANDMARKS.easel.z;
  const ey = getSunflowerHeight(ex, ez);
  const rotY = LANDMARKS.easel.rotationY;

  const rootMat = makeTransform(ex, ey, ez, 0, rotY, 0);
  const local = (
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ) => rootMat.clone().multiply(makeTransform(x, y, z, rx, ry, rz, sx, sy, sz));

  // Grounded circular Provençal stone overlook paving pad
  addPart(stoneBucket, new THREE.CylinderGeometry(2.4, 2.65, 0.35, 12), 0xa89270, local(0, -0.06, 0), rng, 0.06);

  const oakWarm = 0x8a562c;
  const oakDark = 0x4c2b12;
  const strawCol = 0xf2c63a;

  addPart(woodBucket, new THREE.BoxGeometry(0.055, 2.08, 0.055), oakWarm, local(-0.34, 0.98, 0.04, 0.14, 0, -0.11), rng);
  addPart(woodBucket, new THREE.BoxGeometry(0.055, 2.08, 0.055), oakWarm, local(0.34, 0.98, 0.04, 0.14, 0, 0.11), rng);
  addPart(woodBucket, new THREE.BoxGeometry(0.055, 2.15, 0.055), oakDark, local(0, 0.95, -0.58, -0.44, 0, 0), rng);
  addPart(woodBucket, new THREE.BoxGeometry(0.05, 1.55, 0.045), oakDark, local(0, 1.25, -0.02, 0.14, 0, 0), rng);
  addPart(woodBucket, new THREE.BoxGeometry(1.18, 0.055, 0.14), oakWarm, local(0, 1.02, 0.07, 0.14, 0, 0), rng);
  addPart(woodBucket, new THREE.BoxGeometry(0.84, 0.045, 0.045), oakDark, local(0, 0.56, 0.11, 0.14, 0, 0), rng);
  addPart(woodBucket, new THREE.BoxGeometry(0.22, 0.07, 0.09), oakDark, local(0, 1.88, -0.04, 0.14, 0, 0), rng);

  const frameW = 1.08;
  const frameH = 0.82;
  const frameCenterY = 1.46;
  const frameCenterZ = 0.015;
  addPart(woodBucket, new THREE.BoxGeometry(frameW + 0.06, 0.045, 0.05), oakDark, local(0, frameCenterY + frameH * 0.5, frameCenterZ - 0.055, 0.14, 0, 0), rng);
  addPart(woodBucket, new THREE.BoxGeometry(frameW + 0.06, 0.045, 0.05), oakDark, local(0, frameCenterY - frameH * 0.5, frameCenterZ + 0.055, 0.14, 0, 0), rng);
  addPart(woodBucket, new THREE.BoxGeometry(0.045, frameH + 0.04, 0.05), oakDark, local(-frameW * 0.5, frameCenterY, frameCenterZ, 0.14, 0, 0), rng);
  addPart(woodBucket, new THREE.BoxGeometry(0.045, frameH + 0.04, 0.05), oakDark, local(frameW * 0.5, frameCenterY, frameCenterZ, 0.14, 0, 0), rng);
  addPart(plasterBucket, new THREE.BoxGeometry(frameW - 0.02, frameH - 0.02, 0.02), 0xd8caa6, local(0, frameCenterY, frameCenterZ - 0.01, 0.14, 0, 0), rng);

  const paintingGeo = new THREE.PlaneGeometry(frameW - 0.04, frameH - 0.04);
  const paintingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: easelPaintingTex,
    roughness: 0.82,
    metalness: 0.0,
  });
  const paintingMesh = new THREE.Mesh(paintingGeo, paintingMat);
  paintingMesh.applyMatrix4(local(0, frameCenterY, frameCenterZ + 0.016, 0.14, 0, 0));
  paintingMesh.name = 'VanGoghEaselPainting';

  // Rustic 3-legged wooden stool + Provençal straw hat
  const stoolX = 1.05;
  const stoolZ = 0.25;
  const stoolH = 0.52;
  addPart(woodBucket, new THREE.CylinderGeometry(0.24, 0.23, 0.055, 12), oakWarm, local(stoolX, stoolH, stoolZ), rng);
  for (let leg = 0; leg < 3; leg++) {
    const a = (leg / 3) * Math.PI * 2 + 0.4;
    addPart(
      woodBucket,
      new THREE.CylinderGeometry(0.022, 0.018, stoolH + 0.04, 7),
      oakDark,
      local(stoolX + Math.cos(a) * 0.15, stoolH * 0.48, stoolZ + Math.sin(a) * 0.15, Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14),
      rng,
    );
  }
  const hatPts = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(0.09, 0.135),
    new THREE.Vector2(0.115, 0.045),
    new THREE.Vector2(0.24, 0.01),
    new THREE.Vector2(0.26, -0.01),
  ];
  addPart(accentBucket, new THREE.LatheGeometry(hatPts, 16), strawCol, local(stoolX - 0.02, stoolH + 0.03, stoolZ + 0.01, 0.06, 0.5, -0.08), rng);
  addPart(accentBucket, new THREE.CylinderGeometry(0.116, 0.122, 0.032, 14, 1, true), 0x224e92, local(stoolX - 0.02, stoolH + 0.085, stoolZ + 0.01, 0.06, 0.5, -0.08), rng);

  // Palette with cadmium/cobalt oil paint dabs
  addPart(woodBucket, new THREE.CylinderGeometry(0.18, 0.18, 0.016, 14), 0xb8864b, local(-0.36, 1.07, 0.11, 0.18, 0.3, -0.1, 1.25, 1, 0.85), rng);
  const paintDabs = [
    { x: -0.46, z: 0.08, c: 0xffd82e },
    { x: -0.39, z: 0.03, c: 0x24569e },
    { x: -0.3, z: 0.04, c: 0xc96f1b },
    { x: -0.24, z: 0.1, c: 0x4c6b2a },
    { x: -0.28, z: 0.16, c: 0xc83226 },
    { x: -0.41, z: 0.16, c: 0x4b9494 },
  ];
  for (const dab of paintDabs) {
    addPart(accentBucket, new THREE.SphereGeometry(0.024, 8, 6), dab.c, local(dab.x, 1.09, dab.z, 0, 0, 0, 1.1, 0.55, 1.1), rng, 0.01);
  }

  // Jar with paintbrushes
  const jarX = 0.44;
  const jarZ = 0.1;
  addPart(plasterBucket, new THREE.CylinderGeometry(0.055, 0.048, 0.14, 10), 0xbd6b3a, local(jarX, 1.12, jarZ, 0.14, 0, 0), rng);
  for (let b = 0; b < 5; b++) {
    const tiltX = -0.12 + b * 0.07;
    const tiltZ = -0.18 + (b % 3) * 0.16;
    addPart(woodBucket, new THREE.CylinderGeometry(0.006, 0.008, 0.34, 5), 0x5c3718, local(jarX + (b - 2) * 0.012, 1.25, jarZ, tiltX, 0, tiltZ), rng);
    const tipColors = [0xffd82e, 0x4b9494, 0xc96f1b, 0x4c6b2a, 0xc83226];
    addPart(accentBucket, new THREE.ConeGeometry(0.013, 0.045, 5), tipColors[b], local(jarX + (b - 2) * 0.012 - tiltZ * 0.16, 1.42, jarZ + tiltX * 0.16, tiltX, 0, tiltZ), rng, 0.01);
  }

  // Picnic basket & cloth
  const bx = -0.92;
  const bz = 0.35;
  addPart(woodBucket, new THREE.BoxGeometry(0.54, 0.3, 0.38), 0xa8763e, local(bx, 0.15, bz, 0, 0.25, 0), rng);
  addPart(woodBucket, new THREE.BoxGeometry(0.58, 0.055, 0.42), 0x94622f, local(bx, 0.31, bz, 0, 0.25, 0), rng);
  addPart(woodBucket, new THREE.TorusGeometry(0.18, 0.018, 6, 12, Math.PI), 0x7c4f24, local(bx, 0.33, bz, 0, 0.25, 0), rng);
  addPart(accentBucket, new THREE.BoxGeometry(0.28, 0.08, 0.22), 0xd85838, local(bx + 0.14, 0.32, bz + 0.12, 0.2, 0.25, -0.3), rng);

  return { paintingMesh, paintingGeo, paintingMat };
}

/** Build The Yellow Provençal Farmhouse (*La Maison Jaune*), 360° facades, courtyard well, pergola & spoked cart */
function buildYellowFarmhouse(
  plasterBucket: THREE.BufferGeometry[],
  roofBucket: THREE.BufferGeometry[],
  woodBucket: THREE.BufferGeometry[],
  stoneBucket: THREE.BufferGeometry[],
  windowBucket: THREE.BufferGeometry[],
  rng: () => number,
) {
  const fx = LANDMARKS.farmhouse.x;
  const fz = LANDMARKS.farmhouse.z;
  const fy = getSunflowerHeight(fx, fz);
  const rotY = LANDMARKS.farmhouse.rotationY;

  const rootMat = makeTransform(fx, fy, fz, 0, rotY, 0);
  const local = (
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => rootMat.clone().multiply(makeTransform(x, y, z, rx, ry, rz));

  const ochreWall = 0xecaf2a;
  const ochreShadow = 0xd69320;
  const terracotta = 0xb84622;
  const terracottaTile = 0xcf5a2c;
  const cobaltShutter = 0x1e4f96;
  const stoneWarm = 0xb49c78;
  const stoneDark = 0x826f54;
  const oakBeam = 0x3e2210;

  // Deeply rooted stone plinths (-2.4m skirt so zero floating on any slope)
  addPart(stoneBucket, createSculptedWall(10.8, 3.2, 7.8, 0.04, 0.07), stoneDark, local(0, -0.6, 0), rng);
  addPart(stoneBucket, createSculptedWall(5.0, 2.8, 5.6, 0.04, 0.06), stoneDark, local(6.8, -0.5, -0.6), rng);

  // Sculpted hand-painted yellow stucco masonry
  addPart(plasterBucket, createSculptedWall(10.0, 5.6, 7.0, 0.055, 0.07), ochreWall, local(0, 3.6, 0), rng, 0.04);
  addPart(plasterBucket, createSculptedWall(4.4, 3.8, 5.0, 0.045, 0.06), ochreShadow, local(6.7, 2.5, -0.6), rng, 0.04);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-3.55, 0);
  gableShape.lineTo(3.55, 0);
  gableShape.lineTo(0, 2.35);
  gableShape.closePath();
  addPart(plasterBucket, new THREE.ExtrudeGeometry(gableShape, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 }), ochreWall, local(-5.0, 6.4, 0, 0, Math.PI * 0.5, 0), rng, 0.03);
  addPart(plasterBucket, new THREE.ExtrudeGeometry(gableShape, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 }), ochreWall, local(4.56, 6.4, 0, 0, Math.PI * 0.5, 0), rng, 0.03);

  for (const sx of [-4.95, 4.95]) {
    for (const sz of [-3.45, 3.45]) {
      for (let q = 0; q < 7; q++) {
        const w = q % 2 === 0 ? 0.54 : 0.38;
        addPart(stoneBucket, createSculptedWall(w, 0.54, 0.5, 0.015, 0.03), stoneWarm, local(sx, 1.1 + q * 0.72, sz), rng);
      }
    }
  }

  const roofPitch = Math.atan2(2.35, 3.55);
  const roofSlopeLen = Math.hypot(3.55, 2.35) + 0.65;
  addPart(roofBucket, createSculptedWall(11.1, 0.26, roofSlopeLen, 0.035, 0.04), terracotta, local(0, 7.52, 1.92, roofPitch, 0, 0), rng, 0.05);
  addPart(roofBucket, createSculptedWall(11.1, 0.26, roofSlopeLen, 0.035, 0.04), terracotta, local(0, 7.52, -1.92, -roofPitch, 0, 0), rng, 0.05);
  addPart(roofBucket, new THREE.CylinderGeometry(0.24, 0.24, 11.2, 8), terracottaTile, local(0, 8.84, 0, 0, 0, Math.PI * 0.5), rng);
  for (let t = -5.1; t <= 5.1; t += 0.85) {
    addPart(roofBucket, new THREE.CylinderGeometry(0.09, 0.1, roofSlopeLen, 5), terracottaTile, local(t, 7.64, 1.92, roofPitch + Math.PI * 0.5, 0, 0), rng, 0.07);
    addPart(roofBucket, new THREE.CylinderGeometry(0.09, 0.1, roofSlopeLen, 5), terracottaTile, local(t, 7.64, -1.92, -roofPitch + Math.PI * 0.5, 0, 0), rng, 0.07);
  }
  for (let r = -4.8; r <= 4.8; r += 1.2) {
    addPart(woodBucket, new THREE.BoxGeometry(0.14, 0.16, 0.74), oakBeam, local(r, 6.26, 3.68), rng);
    addPart(woodBucket, new THREE.BoxGeometry(0.14, 0.16, 0.74), oakBeam, local(r, 6.26, -3.68), rng);
  }
  addPart(roofBucket, createSculptedWall(5.2, 0.24, 6.0, 0.03, 0.04), terracotta, local(6.9, 4.7, -0.55, 0.26, 0, 0), rng);
  addPart(plasterBucket, createSculptedWall(0.98, 2.35, 0.98, 0.025, 0.04), ochreShadow, local(-2.8, 8.6, -1.3), rng);
  addPart(roofBucket, createSculptedWall(1.22, 0.2, 1.22, 0.02, 0.03), terracottaTile, local(-2.8, 9.8, -1.3), rng);

  // Arched front doorway with stone steps & wrought-iron lantern bracket
  addPart(stoneBucket, createSculptedWall(0.38, 2.5, 0.36, 0.015, 0.03), stoneWarm, local(-0.92, 2.1, 3.56), rng);
  addPart(stoneBucket, createSculptedWall(0.38, 2.5, 0.36, 0.015, 0.03), stoneWarm, local(0.92, 2.1, 3.56), rng);
  addPart(stoneBucket, new THREE.TorusGeometry(0.92, 0.2, 6, 12, Math.PI), stoneWarm, local(0, 3.3, 3.56), rng);
  addPart(woodBucket, new THREE.BoxGeometry(1.52, 2.45, 0.16), oakBeam, local(0, 2.08, 3.46), rng);
  addPart(woodBucket, new THREE.CylinderGeometry(0.76, 0.76, 0.16, 10, 1, false, 0, Math.PI), oakBeam, local(0, 3.3, 3.46, Math.PI * 0.5, 0, -Math.PI * 0.5), rng);
  addPart(stoneBucket, createSculptedWall(2.35, 0.3, 0.78, 0.02, 0.03), stoneWarm, local(0, 0.82, 3.92), rng);
  addPart(stoneBucket, createSculptedWall(2.7, 0.3, 1.18, 0.02, 0.03), stoneDark, local(0, 0.55, 4.18), rng);

  const addWindow = (wx: number, wy: number, wz: number, faceSign: number) => {
    const dir = faceSign;
    addPart(stoneBucket, createSculptedWall(1.4, 0.16, 0.36, 0.015, 0.03), stoneWarm, local(wx, wy - 0.78, wz + dir * 0.08), rng);
    addPart(windowBucket, new THREE.BoxGeometry(1.06, 1.42, 0.08), 0xffe290, local(wx, wy, wz - dir * 0.02), rng, 0.01);
    addPart(woodBucket, new THREE.BoxGeometry(0.08, 1.44, 0.14), 0xf0e4c8, local(wx, wy, wz + dir * 0.02), rng);
    addPart(woodBucket, new THREE.BoxGeometry(1.08, 0.08, 0.14), 0xf0e4c8, local(wx, wy + 0.1, wz + dir * 0.02), rng);
    addPart(woodBucket, new THREE.BoxGeometry(0.54, 1.46, 0.08), cobaltShutter, local(wx - 0.84, wy, wz + dir * 0.08, 0, dir * 0.18, 0), rng, 0.04);
    addPart(woodBucket, new THREE.BoxGeometry(0.54, 1.46, 0.08), cobaltShutter, local(wx + 0.84, wy, wz + dir * 0.08, 0, -dir * 0.18, 0), rng, 0.04);
    // Terracotta flower box under upper windows
    addPart(roofBucket, new THREE.BoxGeometry(1.05, 0.22, 0.24), terracottaTile, local(wx, wy - 0.92, wz + dir * 0.18), rng, 0.04);
  };

  // Front windows
  addWindow(-3.0, 2.35, 3.52, 1);
  addWindow(3.0, 2.35, 3.52, 1);
  addWindow(-3.0, 4.95, 3.52, 1);
  addWindow(0.0, 4.95, 3.52, 1);
  addWindow(3.0, 4.95, 3.52, 1);
  addWindow(6.7, 2.45, 1.92, 1);
  // Rear windows (complete 360° architecture!)
  addWindow(-3.0, 2.35, -3.52, -1);
  addWindow(0.0, 2.35, -3.52, -1);
  addWindow(3.0, 2.35, -3.52, -1);
  addWindow(-2.8, 4.95, -3.52, -1);
  addWindow(2.8, 4.95, -3.52, -1);

  // Courtyard dry-stone walls & stone well
  const wallSegs: Array<[number, number, number, number]> = [
    [-5.8, 6.2, 4.8, 0.0],
    [5.8, 6.2, 4.8, 0.0],
    [-8.1, 3.0, 6.4, Math.PI * 0.5],
    [9.4, 3.2, 6.2, Math.PI * 0.5],
  ];
  for (const [cx, cz, len, ry] of wallSegs) {
    addPart(stoneBucket, createSculptedWall(len, 1.2, 0.58, 0.03, 0.04), stoneWarm, local(cx, 0.52, cz, 0, ry, 0), rng, 0.06);
    addPart(stoneBucket, createSculptedWall(len + 0.12, 0.18, 0.68, 0.02, 0.03), stoneDark, local(cx, 1.15, cz, 0, ry, 0), rng, 0.05);
  }
  for (const gx of [-3.3, 3.3]) {
    addPart(stoneBucket, createSculptedWall(0.84, 1.6, 0.84, 0.02, 0.04), stoneWarm, local(gx, 0.72, 6.2), rng);
    addPart(roofBucket, new THREE.CylinderGeometry(0.3, 0.2, 0.38, 8), terracottaTile, local(gx, 1.68, 6.2), rng);
  }

  // Provençal Stone Courtyard Well with timber roof
  const wellX = -5.6;
  const wellZ = 3.2;
  addPart(stoneBucket, new THREE.CylinderGeometry(0.92, 1.0, 1.05, 10), stoneWarm, local(wellX, 0.45, wellZ), rng, 0.06);
  addPart(woodBucket, new THREE.CylinderGeometry(0.08, 0.09, 2.1, 6), oakBeam, local(wellX - 0.78, 1.35, wellZ), rng);
  addPart(woodBucket, new THREE.CylinderGeometry(0.08, 0.09, 2.1, 6), oakBeam, local(wellX + 0.78, 1.35, wellZ), rng);
  addPart(woodBucket, new THREE.CylinderGeometry(0.06, 0.06, 1.65, 6), oakBeam, local(wellX, 1.75, wellZ, 0, 0, Math.PI * 0.5), rng);
  addPart(roofBucket, new THREE.ConeGeometry(1.25, 0.85, 4), terracotta, local(wellX, 2.65, wellZ, 0, Math.PI * 0.25, 0), rng, 0.05);

  // Provençal Wooden Farm Cart with Spoked Wheels
  const cx = LANDMARKS.cart.x;
  const cz = LANDMARKS.cart.z;
  const cy = getSunflowerHeight(cx, cz);
  const cartRoot = makeTransform(cx, cy, cz, 0, LANDMARKS.cart.rotationY, 0);
  const cLoc = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
    cartRoot.clone().multiply(makeTransform(x, y, z, rx, ry, rz));

  const cartWood = 0x7c4e24;
  const wheelR = 0.62;
  addPart(woodBucket, new THREE.BoxGeometry(1.5, 0.14, 2.35), cartWood, cLoc(0, wheelR + 0.08, 0), rng);
  for (const side of [-0.72, 0.72]) {
    addPart(woodBucket, new THREE.BoxGeometry(0.08, 0.58, 2.35), oakBeam, cLoc(side, wheelR + 0.42, 0), rng);
    addPart(woodBucket, new THREE.BoxGeometry(0.09, 0.09, 1.85), cartWood, cLoc(side * 0.65, wheelR + 0.04, 1.95, 0.14, 0, 0), rng);
  }
  addPart(woodBucket, new THREE.BoxGeometry(1.5, 0.58, 0.09), oakBeam, cLoc(0, wheelR + 0.42, -1.16), rng);
  // Layered golden hay sheaves + harvested sunflower heads & wooden crate in cart (no boulder ball!)
  addPart(plasterBucket, createSculptedWall(1.25, 0.48, 1.05, 0.04, 0.06), 0xe6a81c, cLoc(0, wheelR + 0.42, -0.45, 0.04, 0.06, 0), rng, 0.06);
  addPart(plasterBucket, createSculptedWall(1.12, 0.36, 0.85, 0.04, 0.05), 0xf0bc28, cLoc(0.05, wheelR + 0.72, -0.52, -0.06, -0.1, 0.05), rng, 0.06);
  addPart(woodBucket, createSculptedWall(0.68, 0.42, 0.62, 0.02, 0.03), 0x8a5828, cLoc(-0.22, wheelR + 0.38, 0.55, 0, 0.14, 0), rng, 0.05);
  // Harvested sunflower blooms peeking over the cart edge
  for (let b = 0; b < 5; b++) {
    const bx = -0.38 + b * 0.19;
    const bz = -0.12 + (b % 2) * 0.28;
    addPart(plasterBucket, new THREE.CylinderGeometry(0.18, 0.16, 0.06, 8), 0xffcb1c, cLoc(bx, wheelR + 0.88 + (b % 2) * 0.08, bz, 0.45, b * 0.6, 0), rng, 0.04);
    addPart(woodBucket, new THREE.CylinderGeometry(0.09, 0.09, 0.07, 7), 0x261106, cLoc(bx, wheelR + 0.89 + (b % 2) * 0.08, bz, 0.45, b * 0.6, 0), rng, 0.02);
  }
  addPart(woodBucket, new THREE.CylinderGeometry(0.06, 0.06, 1.95, 7), oakBeam, cLoc(0, wheelR, 0, 0, 0, Math.PI * 0.5), rng);
  for (const wx of [-0.9, 0.9]) {
    addPart(woodBucket, new THREE.TorusGeometry(wheelR, 0.055, 7, 16), oakBeam, cLoc(wx, wheelR, 0, 0, Math.PI * 0.5, 0), rng);
    addPart(woodBucket, new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8), cartWood, cLoc(wx, wheelR, 0, 0, 0, Math.PI * 0.5), rng);
    for (let sp = 0; sp < 4; sp++) {
      const a = (sp / 4) * Math.PI;
      addPart(woodBucket, new THREE.CylinderGeometry(0.024, 0.024, wheelR * 1.92, 5), cartWood, cLoc(wx, wheelR, 0, a, 0, 0), rng);
    }
  }
}

/** Build Provençal Stone Windmill (*Moulin d'Arles*) on Cypress Ridge + wooden gallery + animated 4-sail rotor */
function buildArlesWindmill(
  plasterBucket: THREE.BufferGeometry[],
  roofBucket: THREE.BufferGeometry[],
  woodBucket: THREE.BufferGeometry[],
  stoneBucket: THREE.BufferGeometry[],
  windowBucket: THREE.BufferGeometry[],
  rotorMat: THREE.MeshStandardMaterial,
  rng: () => number,
): { windmillRotor: THREE.Group; rotorGeos: THREE.BufferGeometry[] } {
  const mx = LANDMARKS.windmill.x;
  const mz = LANDMARKS.windmill.z;
  const my = getSunflowerHeight(mx, mz);
  const rotY = LANDMARKS.windmill.rotationY;

  const rootMat = makeTransform(mx, my, mz, 0, rotY, 0);
  const local = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
    rootMat.clone().multiply(makeTransform(x, y, z, rx, ry, rz));

  // Retaining stone crest terrace extending -3.5m into Cypress Ridge
  addPart(stoneBucket, new THREE.CylinderGeometry(4.4, 5.2, 4.0, 14), 0x8a795e, local(0, -1.65, 0), rng, 0.06);

  const towerPts = [
    new THREE.Vector2(3.4, -0.4),
    new THREE.Vector2(3.32, 0.9),
    new THREE.Vector2(3.06, 1.3),
    new THREE.Vector2(2.68, 5.0),
    new THREE.Vector2(2.4, 8.6),
    new THREE.Vector2(2.62, 8.95),
    new THREE.Vector2(2.28, 9.15),
  ];
  addPart(plasterBucket, new THREE.LatheGeometry(towerPts, 16), 0xdfc696, local(0, 0, 0), rng, 0.04);
  addPart(stoneBucket, new THREE.CylinderGeometry(3.28, 3.6, 1.65, 14), 0x927f62, local(0, 0.45, 0), rng, 0.06);
  // Horizontal stone masonry belt rings
  addPart(stoneBucket, new THREE.TorusGeometry(2.88, 0.14, 6, 16), 0x9b896c, local(0, 3.6, 0, Math.PI * 0.5, 0, 0), rng, 0.04);
  addPart(stoneBucket, new THREE.TorusGeometry(2.58, 0.13, 6, 16), 0x9b896c, local(0, 6.6, 0, Math.PI * 0.5, 0, 0), rng, 0.04);

  // Wooden gallery balcony & posts encircling upper tower
  addPart(woodBucket, new THREE.TorusGeometry(2.85, 0.18, 6, 16), 0x5c361a, local(0, 8.5, 0, Math.PI * 0.5, 0, 0), rng, 0.04);
  addPart(woodBucket, new THREE.TorusGeometry(2.92, 0.07, 5, 16), 0x452712, local(0, 9.25, 0, Math.PI * 0.5, 0, 0), rng, 0.03);
  for (let p = 0; p < 12; p++) {
    const a = (p / 12) * Math.PI * 2;
    addPart(woodBucket, new THREE.CylinderGeometry(0.05, 0.05, 0.9, 5), 0x452712, local(Math.cos(a) * 2.9, 8.88, Math.sin(a) * 2.9), rng);
  }

  addPart(woodBucket, new THREE.ConeGeometry(2.76, 2.85, 14), 0x543018, local(0, 10.5, 0), rng, 0.05);
  addPart(roofBucket, new THREE.CylinderGeometry(2.72, 2.72, 0.26, 14), 0x4b9494, local(0, 9.08, 0), rng);
  addPart(woodBucket, new THREE.CylinderGeometry(0.08, 0.11, 8.6, 6), 0x452712, local(0, 5.7, -3.55, 0.42, 0, 0), rng);

  // Arched stone doorway & windows on front and rear
  addPart(stoneBucket, createSculptedWall(1.5, 2.25, 0.48, 0.02, 0.04), 0x9b896c, local(0, 1.35, 3.05), rng);
  addPart(woodBucket, new THREE.BoxGeometry(1.06, 1.95, 0.24), 0x422410, local(0, 1.28, 3.18), rng);
  addPart(stoneBucket, createSculptedWall(0.98, 1.18, 0.34, 0.02, 0.03), 0x9b896c, local(0, 6.2, 2.55), rng);
  addPart(windowBucket, new THREE.BoxGeometry(0.68, 0.88, 0.15), 0xffe290, local(0, 6.2, 2.66), rng, 0.01);
  addPart(windowBucket, new THREE.BoxGeometry(0.62, 0.82, 0.15), 0xffe290, local(0, 5.4, -2.62), rng, 0.01);

  // Stacked flour sacks & millstone beside doorway
  addPart(plasterBucket, new THREE.DodecahedronGeometry(0.45, 1), 0xdcc494, local(2.0, 0.55, 2.8), rng, 0.05);
  addPart(plasterBucket, new THREE.DodecahedronGeometry(0.38, 1), 0xcfb482, local(2.55, 0.48, 2.55), rng, 0.05);
  addPart(stoneBucket, new THREE.CylinderGeometry(0.75, 0.75, 0.28, 12), 0x92846c, local(-2.2, 0.48, 2.75), rng, 0.05);

  const rotorParts: THREE.BufferGeometry[] = [];
  const sailWood = 0x452712;
  const sailCloth = 0xf0dcac;

  addPart(rotorParts, new THREE.CylinderGeometry(0.28, 0.32, 1.4, 8), sailWood, makeTransform(0, 0, -0.35, Math.PI * 0.5, 0, 0), rng);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const armRoot = makeTransform(0, 0, 0.28, 0, 0, angle);
    addPart(rotorParts, new THREE.BoxGeometry(0.14, 5.6, 0.14), sailWood, armRoot.clone().multiply(makeTransform(0, 2.8, 0)), rng);
    addPart(rotorParts, new THREE.BoxGeometry(0.07, 4.3, 0.07), sailWood, armRoot.clone().multiply(makeTransform(0.95, 3.35, -0.06, 0, 0.18, 0)), rng);
    for (let r = 0; r < 7; r++) {
      const ry = 1.4 + r * 0.65;
      addPart(rotorParts, new THREE.BoxGeometry(1.02, 0.065, 0.065), sailWood, armRoot.clone().multiply(makeTransform(0.48, ry, -0.03, 0, 0.16, 0)), rng);
    }
    addPart(rotorParts, new THREE.BoxGeometry(0.86, 4.0, 0.035), sailCloth, armRoot.clone().multiply(makeTransform(0.49, 3.35, 0.02, 0, 0.16, 0)), rng, 0.04);
  }

  const mergedRotorGeo = mergeGeometries(rotorParts, false);
  for (const g of rotorParts) g.dispose();

  const windmillRotor = new THREE.Group();
  windmillRotor.name = 'ArlesWindmillRotor';
  const rotorAnchor = new THREE.Vector3(0, 9.65, 2.48).applyMatrix4(rootMat);
  windmillRotor.position.copy(rotorAnchor);
  windmillRotor.rotation.set(-0.1, rotY, 0, 'YXZ');

  if (mergedRotorGeo) {
    const rotorMesh = new THREE.Mesh(mergedRotorGeo, rotorMat);
    rotorMesh.castShadow = true;
    windmillRotor.add(rotorMesh);
  }

  return { windmillRotor, rotorGeos: mergedRotorGeo ? [mergedRotorGeo] : [] };
}

/**
 * NEW ICONIC LANDMARK: *Le Pont de Langlois* (Van Gogh's Arles Wooden Drawbridge)
 * + Winding Provençal Canal Water Ribbon with swirling turquoise-cobalt & golden impasto reflection shader!
 */
function buildLangloisBridgeAndCanal(
  woodBucket: THREE.BufferGeometry[],
  stoneBucket: THREE.BufferGeometry[],
  accentBucket: THREE.BufferGeometry[],
  windUniforms: WindShaderUniforms,
  rng: () => number,
): { canalMesh: THREE.Mesh; canalGeo: THREE.BufferGeometry; canalMat: THREE.ShaderMaterial } {
  // 1. Build winding canal water ribbon along CANAL_POLYLINE
  const curvePts = CANAL_POLYLINE.map(([x, z]) => new THREE.Vector3(x, CANAL_WATER_LEVEL, z));
  const canalCurve = new THREE.CatmullRomCurve3(curvePts);
  const steps = 96;
  const halfW = 4.6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = canalCurve.getPoint(t);
    const tan = canalCurve.getTangent(t).normalize();
    const perpX = -tan.z;
    const perpZ = tan.x;

    positions.push(pt.x - perpX * halfW, CANAL_WATER_LEVEL, pt.z - perpZ * halfW);
    positions.push(pt.x + perpX * halfW, CANAL_WATER_LEVEL, pt.z + perpZ * halfW);
    uvs.push(0, t * 24, 1, t * 24);

    if (i < steps) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const canalGeo = new THREE.BufferGeometry();
  canalGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  canalGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  canalGeo.setIndex(indices);
  canalGeo.computeVertexNormals();

  const canalMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: windUniforms.uTime,
      uSunColor: windUniforms.uSunColor,
      uImpasto: windUniforms.uImpastoIntensity,
    },
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunColor;
      uniform float uImpasto;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float wHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
          mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        // Rich Van Gogh oil-painting water strokes (*Starry Night Over the Rhône* / *Langlois Bridge*):
        // Layered horizontal palette-knife dashes in deep Prussian cobalt, Arles turquoise, emerald & cadmium gold!
        float flowT = uTime * 0.24;
        vec2 dabUv1 = vec2(vUv.x * 14.0, vUv.y * 2.8 - flowT);
        vec2 dabUv2 = vec2(vUv.x * 28.0, vUv.y * 6.5 - flowT * 1.45);
        vec2 dabUv3 = vec2(vUv.x * 8.0, vUv.y * 1.6 - flowT * 0.7);

        float warp = wNoise(dabUv3);
        float strokeCoarse = wNoise(dabUv1 + vec2(warp * 2.4, -warp * 1.2));
        float strokeFine = wNoise(dabUv2 + vec2(strokeCoarse * 3.1, warp * 1.8));
        float bankEdge = abs(vUv.x - 0.5) * 2.0;

        vec3 prussianBlue = vec3(0.07, 0.19, 0.38);
        vec3 arlesCobalt = vec3(0.13, 0.34, 0.52);
        vec3 verdigrisTeal = vec3(0.14, 0.44, 0.48);
        vec3 deepUmberRipple = vec3(0.06, 0.12, 0.20);
        vec3 goldDash = mix(vec3(0.95, 0.74, 0.16), uSunColor, 0.35);

        vec3 col = mix(prussianBlue, arlesCobalt, smoothstep(0.24, 0.72, strokeCoarse));
        col = mix(col, verdigrisTeal, smoothstep(0.42, 0.82, warp));
        // Dark impasto brush troughs between strokes
        col = mix(col, deepUmberRipple, (1.0 - smoothstep(0.16, 0.42, strokeFine)) * 0.52);
        // Broken shimmering golden oil dashes across the center current
        float goldMask = smoothstep(0.64, 0.90, strokeFine * 0.65 + strokeCoarse * 0.35) * (1.0 - smoothstep(0.60, 0.92, bankEdge));
        col = mix(col, goldDash, goldMask * 0.72 * clamp(uImpasto, 0.5, 1.4));

        // Dark reed-shadowed olive-indigo banks
        float edgeShade = smoothstep(0.72, 1.0, bankEdge);
        col = mix(col, vec3(0.08, 0.18, 0.14), edgeShade * 0.75);

        float alpha = 1.0 - smoothstep(0.88, 1.0, bankEdge);
        gl_FragColor = vec4(col, alpha * 0.96);
      }
    `,
  });

  const canalMesh = new THREE.Mesh(canalGeo, canalMat);
  canalMesh.name = 'ArlesImpastoCanalWater';

  // 2. Build *Le Pont de Langlois* Wooden Drawbridge spanning the canal at LANDMARKS.bridge
  const bx = LANDMARKS.bridge.x;
  const bz = LANDMARKS.bridge.z;
  const deckY = CANAL_WATER_LEVEL + 1.45;
  const rotY = LANDMARKS.bridge.rotationY;
  const rootMat = makeTransform(bx, deckY, bz, 0, rotY, 0);
  const local = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
    rootMat.clone().multiply(makeTransform(x, y, z, rx, ry, rz));

  const stoneWarm = 0xa89270;
  const stoneDark = 0x7c6a4e;
  const bridgeTimber = 0xe4d2aa; // Iconic pale whitewashed-ochre timber of Langlois Bridge!
  const beamDark = 0x4c2d16;

  // Stone masonry abutments rooted -3.0m into canal banks
  addPart(stoneBucket, createSculptedWall(4.8, 3.6, 2.2, 0.04, 0.06), stoneWarm, local(0, -1.6, -4.6), rng, 0.05);
  addPart(stoneBucket, createSculptedWall(4.8, 3.6, 2.2, 0.04, 0.06), stoneWarm, local(0, -1.6, 4.6), rng, 0.05);
  addPart(stoneBucket, createSculptedWall(5.1, 0.32, 2.4, 0.02, 0.04), stoneDark, local(0, 0.25, -4.6), rng, 0.04);
  addPart(stoneBucket, createSculptedWall(5.1, 0.32, 2.4, 0.02, 0.04), stoneDark, local(0, 0.25, 4.6), rng, 0.04);

  // Bridge timber plank deck spanning the canal
  addPart(woodBucket, createSculptedWall(3.8, 0.24, 9.6, 0.02, 0.03), 0x8a643c, local(0, 0.06, 0), rng, 0.05);
  // Side wooden railings & balusters
  for (const sx of [-1.85, 1.85]) {
    addPart(woodBucket, new THREE.BoxGeometry(0.14, 0.14, 9.8), bridgeTimber, local(sx, 1.15, 0), rng);
    addPart(woodBucket, new THREE.BoxGeometry(0.1, 0.1, 9.8), bridgeTimber, local(sx, 0.65, 0), rng);
    for (let pz = -4.4; pz <= 4.4; pz += 1.45) {
      addPart(woodBucket, new THREE.BoxGeometry(0.14, 1.2, 0.14), bridgeTimber, local(sx, 0.6, pz), rng);
    }
  }

  // Iconic twin tall lifting gantries + overhead counterweighted balance beams!
  for (const sx of [-2.05, 2.05]) {
    addPart(woodBucket, new THREE.BoxGeometry(0.26, 6.2, 0.26), bridgeTimber, local(sx, 3.0, -3.5), rng);
    // Diagonal timber braces
    addPart(woodBucket, new THREE.BoxGeometry(0.18, 3.2, 0.18), bridgeTimber, local(sx, 1.8, -4.6, 0.55, 0, 0), rng);
    // Overhead counterweighted rocker beam extending across the bridge
    addPart(woodBucket, new THREE.BoxGeometry(0.24, 0.28, 7.6), bridgeTimber, local(sx, 5.9, -0.6, 0.08, 0, 0), rng);
    // Hanging iron chains from beam tips down to bridge deck
    addPart(woodBucket, new THREE.CylinderGeometry(0.035, 0.035, 5.4, 5), beamDark, local(sx, 3.1, 2.8, 0.04, 0, 0), rng);
  }
  // Crossbar linking twin gantry tops & counterweights
  addPart(woodBucket, new THREE.BoxGeometry(4.4, 0.28, 0.26), bridgeTimber, local(0, 5.85, -3.5), rng);
  addPart(woodBucket, new THREE.BoxGeometry(4.4, 0.34, 0.4), beamDark, local(0, 5.55, -4.1), rng);

  // Moored Provençal Curved-Hull Wooden Rowboat (tapered bow & stern, hollow gunwales, wooden thwarts, oars & mooring piling!)
  const boatRoot = makeTransform(bx - 6.8, CANAL_WATER_LEVEL - 0.08, bz + 5.2, 0, 0.78, 0);
  const bLoc = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
    boatRoot.clone().multiply(makeTransform(x, y, z, rx, ry, rz));
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -1.85);
  hullShape.quadraticCurveTo(0.78, -0.95, 0.72, 0.0);
  hullShape.quadraticCurveTo(0.72, 1.05, 0, 1.85);
  hullShape.quadraticCurveTo(-0.72, 1.05, -0.72, 0.0);
  hullShape.quadraticCurveTo(-0.78, -0.95, 0, -1.85);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.46, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  hullGeo.rotateX(Math.PI * 0.5);
  addPart(woodBucket, hullGeo, 0x4c2d14, bLoc(0, 0.46, 0), rng, 0.05);
  // Inner dark recessed boat floor & cobalt-painted gunwale trim
  const innerShape = new THREE.Shape();
  innerShape.moveTo(0, -1.52);
  innerShape.quadraticCurveTo(0.56, -0.82, 0.54, 0.0);
  innerShape.quadraticCurveTo(0.54, 0.85, 0, 1.52);
  innerShape.quadraticCurveTo(-0.54, 0.85, -0.54, 0.0);
  innerShape.quadraticCurveTo(-0.56, -0.82, 0, -1.52);
  const innerGeo = new THREE.ExtrudeGeometry(innerShape, { depth: 0.08, bevelEnabled: false });
  innerGeo.rotateX(Math.PI * 0.5);
  addPart(woodBucket, innerGeo, 0x2c1a0b, bLoc(0, 0.52, 0), rng, 0.03);
  // Wooden rowing thwarts (benches) + resting wooden oar + timber mooring post
  addPart(accentBucket, new THREE.BoxGeometry(1.16, 0.08, 0.28), 0x245494, bLoc(0, 0.54, -0.55), rng, 0.04);
  addPart(accentBucket, new THREE.BoxGeometry(1.26, 0.08, 0.28), 0x245494, bLoc(0, 0.54, 0.35), rng, 0.04);
  addPart(woodBucket, new THREE.CylinderGeometry(0.03, 0.035, 2.5, 5), 0x9c6c38, bLoc(0.28, 0.62, 0.0, Math.PI * 0.5, 0.14, 0), rng);
  addPart(woodBucket, new THREE.CylinderGeometry(0.11, 0.13, 2.2, 6), 0x4a2c14, bLoc(1.25, 0.15, -1.65), rng);

  return { canalMesh, canalGeo, canalMat };
}

/**
 * NEW: Build 6 Sculpted Provençal Arles Village Cottages + 9 Golden Van Gogh Haystacks (*Meules de foin*)
 * Fills the northern/eastern ridge and distant vistas so aerial & 360° views feel like a living Provençal town!
 */
function buildArlesVillageAndHaystacks(
  plasterBucket: THREE.BufferGeometry[],
  roofBucket: THREE.BufferGeometry[],
  woodBucket: THREE.BufferGeometry[],
  stoneBucket: THREE.BufferGeometry[],
  windowBucket: THREE.BufferGeometry[],
  rng: () => number,
) {
  const stoneBase = 0x8a795c;
  const umberBeam = 0x3b2210;

  for (const c of VILLAGE_COTTAGES) {
    const cy = getSunflowerHeight(c.x, c.z);
    const s = c.scale;
    const rootMat = makeTransform(c.x, cy, c.z, 0, c.rotationY, 0, s, s, s);
    const local = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
      rootMat.clone().multiply(makeTransform(x, y, z, rx, ry, rz));

    // Rooted stone plinth (-2.2m skirt)
    addPart(stoneBucket, createSculptedWall(6.8, 2.8, 5.4, 0.04, 0.06), stoneBase, local(0, -0.7, 0), rng, 0.05);
    // Sculpted stucco cottage body
    addPart(plasterBucket, createSculptedWall(6.4, 4.2, 5.0, 0.05, 0.06), c.wallHex, local(0, 2.7, 0), rng, 0.05);

    // Gable ends
    const gable = new THREE.Shape();
    gable.moveTo(-2.55, 0);
    gable.lineTo(2.55, 0);
    gable.lineTo(0, 1.85);
    gable.closePath();
    addPart(plasterBucket, new THREE.ExtrudeGeometry(gable, { depth: 0.35, bevelEnabled: false }), c.wallHex, local(-3.2, 4.75, 0, 0, Math.PI * 0.5, 0), rng, 0.04);
    addPart(plasterBucket, new THREE.ExtrudeGeometry(gable, { depth: 0.35, bevelEnabled: false }), c.wallHex, local(2.85, 4.75, 0, 0, Math.PI * 0.5, 0), rng, 0.04);

    // Pitched terracotta/turquoise roof + ridge beam + chimney
    const pitch = Math.atan2(1.85, 2.55);
    const slopeLen = Math.hypot(2.55, 1.85) + 0.55;
    addPart(roofBucket, createSculptedWall(7.1, 0.24, slopeLen, 0.03, 0.04), c.roofHex, local(0, 5.65, 1.4, pitch, 0, 0), rng, 0.05);
    addPart(roofBucket, createSculptedWall(7.1, 0.24, slopeLen, 0.03, 0.04), c.roofHex, local(0, 5.65, -1.4, -pitch, 0, 0), rng, 0.05);
    addPart(woodBucket, new THREE.CylinderGeometry(0.18, 0.18, 7.2, 6), umberBeam, local(0, 6.68, 0, 0, 0, Math.PI * 0.5), rng);
    addPart(plasterBucket, createSculptedWall(0.75, 1.8, 0.75, 0.02, 0.03), c.wallHex, local(-1.8, 6.4, -0.8), rng);
    addPart(roofBucket, createSculptedWall(0.95, 0.16, 0.95, 0.015, 0.02), c.roofHex, local(-1.8, 7.35, -0.8), rng);

    // Door + shutters & windows on front AND back (full 360° detail!)
    addPart(woodBucket, new THREE.BoxGeometry(1.15, 2.1, 0.18), umberBeam, local(0, 1.75, 2.52), rng);
    for (const face of [1, -1]) {
      for (const wx of [-1.9, 1.9]) {
        addPart(windowBucket, new THREE.BoxGeometry(0.82, 1.05, 0.1), 0xffe084, local(wx, 3.35, face * 2.52), rng, 0.02);
        addPart(woodBucket, new THREE.BoxGeometry(0.42, 1.08, 0.08), c.shutterHex, local(wx - 0.64, 3.35, face * 2.56), rng, 0.04);
        addPart(woodBucket, new THREE.BoxGeometry(0.42, 1.08, 0.08), c.shutterHex, local(wx + 0.64, 3.35, face * 2.56), rng, 0.04);
      }
    }
  }

  // Sculpted Golden Van Gogh Haystacks (*Meules de foin*)
  const haystackPts = [
    new THREE.Vector2(0.0, 3.1),
    new THREE.Vector2(0.75, 2.85),
    new THREE.Vector2(1.55, 2.25),
    new THREE.Vector2(2.15, 1.45),
    new THREE.Vector2(2.35, 0.75),
    new THREE.Vector2(2.1, -0.2),
  ];
  for (const h of HAYSTACK_PLACEMENTS) {
    const hy = getSunflowerHeight(h.x, h.z);
    const hayGeo = new THREE.LatheGeometry(haystackPts, 14);
    // Subtle organic haystack hand-sculpted wobble
    const pos = hayGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const wobble = 1.0 + Math.sin(py * 2.6 + px * 1.4) * 0.04;
      pos.setXYZ(i, px * wobble, py, pz * wobble);
    }
    hayGeo.computeVertexNormals();
    addPart(plasterBucket, hayGeo, 0xe4a824, makeTransform(h.x, hy, h.z, 0, h.rotationY, 0, h.scale, h.scale, h.scale), rng, 0.07);
  }
}

/** Build Rustic Wooden Fence & Dry-Stone Wall accents along footpaths */
function buildPathFences(
  woodBucket: THREE.BufferGeometry[],
  stoneBucket: THREE.BufferGeometry[],
  rng: () => number,
) {
  const fenceWood = 0x6c4420;
  const fenceDark = 0x452710;
  const stoneWarm = 0xa89474;

  const mainPoly = PATH_POLYLINES[0];
  for (let s = 0; s < 3; s++) {
    const [ax, az] = mainPoly[s];
    const [bx, bz] = mainPoly[s + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const segLen = Math.hypot(dx, dz);
    const nx = -dz / segLen;
    const nz = dx / segLen;
    const steps = 4;
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps;
      const t1 = (k + 1) / steps;
      const side = -2.6;
      const p0x = ax + dx * t0 + nx * side;
      const p0z = az + dz * t0 + nz * side;
      const p1x = ax + dx * t1 + nx * side;
      const p1z = az + dz * t1 + nz * side;
      const y0 = getSunflowerHeight(p0x, p0z);
      const y1 = getSunflowerHeight(p1x, p1z);

      addPart(woodBucket, new THREE.CylinderGeometry(0.06, 0.075, 1.25, 5), fenceDark, makeTransform(p0x, y0 + 0.45, p0z, (rng() - 0.5) * 0.08, 0, (rng() - 0.5) * 0.08), rng);
      const mx = (p0x + p1x) * 0.5;
      const my = (y0 + y1) * 0.5;
      const mz = (p0z + p1z) * 0.5;
      const railLen = Math.hypot(p1x - p0x, p1z - p0z) + 0.1;
      const yaw = Math.atan2(p1x - p0x, p1z - p0z);
      const pitch = -Math.atan2(y1 - y0, railLen);
      addPart(woodBucket, new THREE.BoxGeometry(0.065, 0.09, railLen), fenceWood, makeTransform(mx, my + 0.84, mz, pitch, yaw, 0), rng);
      addPart(woodBucket, new THREE.BoxGeometry(0.065, 0.09, railLen), fenceWood, makeTransform(mx, my + 0.46, mz, pitch, yaw, 0), rng);
    }
  }

  // Dry-stone walls lining western poppy/lavender road & eastern orchard lane
  for (const polyIdx of [2, 3]) {
    const poly = PATH_POLYLINES[polyIdx];
    const segCount = Math.min(3, poly.length - 1);
    for (let s = 0; s < segCount; s++) {
      const [ax, az] = poly[s];
      const [bx, bz] = poly[s + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const segLen = Math.hypot(dx, dz);
      const nx = -dz / segLen;
      const nz = dx / segLen;
      const blocks = 6;
      for (let k = 0; k < blocks; k++) {
        const t = (k + 0.5) / blocks;
        const px = ax + dx * t - nx * 3.1;
        const pz = az + dz * t - nz * 3.1;
        const py = getSunflowerHeight(px, pz);
        const yaw = Math.atan2(dx, dz) + (rng() - 0.5) * 0.12;
        const h = 0.6 + rng() * 0.24;
        addPart(stoneBucket, createSculptedWall(0.56, h, segLen / blocks + 0.1, 0.03, 0.04), stoneWarm, makeTransform(px, py + h * 0.42, pz, 0, yaw, 0), rng, 0.08);
      }
    }
  }
}

/** Build Flame-Shaped Provençal Cypress Trees & Gnarled Olive Trees across entire valley (75+ trees!) */
function buildCypressAndOliveGroves(
  trunkBucket: THREE.BufferGeometry[],
  textures: ImpastoTextureBundle,
  windUniforms: WindShaderUniforms,
  rng: () => number,
): {
  cypressCanopy: THREE.InstancedMesh;
  oliveCanopy: THREE.InstancedMesh;
  geometries: THREE.BufferGeometry[];
  materials: THREE.MeshStandardMaterial[];
} {
  const cypressCardTransforms: THREE.Matrix4[] = [];
  const cypressCardColors: THREE.Color[] = [];
  const oliveCardTransforms: THREE.Matrix4[] = [];
  const oliveCardColors: THREE.Color[] = [];

  const dummy = new THREE.Object3D();
  const cypressBark = 0x2e1e12;
  const oliveBark = 0x4e3e2c;

  for (const tree of TREE_PLACEMENTS) {
    const ty = getSunflowerHeight(tree.x, tree.z);
    const s = tree.scale;

    if (tree.kind === 'cypress') {
      const height = 10.8 * s;
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.4, 0),
        new THREE.Vector3(Math.sin(tree.rotationY) * 0.25 * s, height * 0.35, Math.cos(tree.rotationY) * 0.2 * s),
        new THREE.Vector3(-Math.cos(tree.rotationY) * 0.22 * s, height * 0.72, Math.sin(tree.rotationY) * 0.18 * s),
        new THREE.Vector3(0.08 * s, height * 0.94, -0.08 * s),
      ]);
      addPart(trunkBucket, new THREE.TubeGeometry(trunkCurve, 6, 0.26 * s, 5, false), cypressBark, makeTransform(tree.x, ty, tree.z), rng, 0.04);

      for (let b = 0; b < 3; b++) {
        const ba = tree.rotationY + (b / 3) * Math.PI * 2;
        const bCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, height * (0.18 + b * 0.14), 0),
          new THREE.Vector3(Math.cos(ba) * 0.75 * s, height * (0.32 + b * 0.14), Math.sin(ba) * 0.75 * s),
          new THREE.Vector3(Math.cos(ba) * 0.45 * s, height * (0.56 + b * 0.12), Math.sin(ba) * 0.45 * s),
        ]);
        addPart(trunkBucket, new THREE.TubeGeometry(bCurve, 4, 0.1 * s, 4, false), cypressBark, makeTransform(tree.x, ty, tree.z), rng, 0.04);
      }

      const layers = 6;
      for (let l = 0; l < layers; l++) {
        const f = l / (layers - 1);
        const layerY = ty + (1.7 + f * 8.8) * s;
        const widthProfile = Math.sin(Math.pow(f, 0.72) * Math.PI * 0.92 + 0.18);
        const cardScaleW = (1.72 + widthProfile * 2.05) * s;
        const cardScaleH = (2.7 + (1 - f * 0.35) * 1.45) * s;
        const swirlX = Math.sin(f * 3.8 + tree.rotationY) * 0.38 * s;
        const swirlZ = Math.cos(f * 3.4 + tree.rotationY) * 0.34 * s;

        for (let c = 0; c < 3; c++) {
          const rotA = tree.rotationY + f * 1.3 + (c / 3) * Math.PI + (rng() - 0.5) * 0.35;
          dummy.position.set(
            tree.x + swirlX + (rng() - 0.5) * 0.25 * s,
            layerY + (rng() - 0.5) * 0.25 * s,
            tree.z + swirlZ + (rng() - 0.5) * 0.25 * s,
          );
          dummy.rotation.set((rng() - 0.5) * 0.18, rotA, (rng() - 0.5) * 0.22);
          dummy.scale.set(cardScaleW, cardScaleH, cardScaleW);
          dummy.updateMatrix();
          cypressCardTransforms.push(dummy.matrix.clone());

          cypressCardColors.push(
            new THREE.Color().setRGB(
              0.78 + f * 0.26 + (rng() - 0.5) * 0.08,
              0.84 + f * 0.20 + (rng() - 0.5) * 0.08,
              0.80 + (1 - f) * 0.16,
            ),
          );
        }
      }
    } else {
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.4, 0),
        new THREE.Vector3(0.28 * s, 1.0 * s, -0.18 * s),
        new THREE.Vector3(-0.18 * s, 2.25 * s, 0.24 * s),
      ]);
      addPart(trunkBucket, new THREE.TubeGeometry(trunkCurve, 5, 0.34 * s, 5, false), oliveBark, makeTransform(tree.x, ty, tree.z), rng, 0.05);

      for (let b = 0; b < 4; b++) {
        const ba = tree.rotationY + (b / 4) * Math.PI * 2 + (rng() - 0.5) * 0.4;
        const reach = (2.1 + rng() * 0.9) * s;
        const tipX = Math.cos(ba) * reach;
        const tipZ = Math.sin(ba) * reach;
        const tipY = (3.4 + rng() * 1.1) * s;

        const bCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.1 * s, 2.0 * s, 0.1 * s),
          new THREE.Vector3(tipX * 0.55, 2.9 * s, tipZ * 0.55),
          new THREE.Vector3(tipX, tipY, tipZ),
        ]);
        addPart(trunkBucket, new THREE.TubeGeometry(bCurve, 4, 0.15 * s, 4, false), oliveBark, makeTransform(tree.x, ty, tree.z), rng, 0.05);

        for (let k = 0; k < 4; k++) {
          dummy.position.set(
            tree.x + tipX * (0.65 + rng() * 0.45) + (rng() - 0.5) * 0.9 * s,
            ty + tipY + (rng() - 0.35) * 0.95 * s,
            tree.z + tipZ * (0.65 + rng() * 0.45) + (rng() - 0.5) * 0.9 * s,
          );
          dummy.rotation.set((rng() - 0.5) * 0.72, rng() * Math.PI * 2, (rng() - 0.5) * 0.65);
          const cw = (2.3 + rng() * 1.25) * s;
          const ch = (1.65 + rng() * 0.95) * s;
          dummy.scale.set(cw, ch, cw);
          dummy.updateMatrix();
          oliveCardTransforms.push(dummy.matrix.clone());

          oliveCardColors.push(
            new THREE.Color().setRGB(
              0.88 + (rng() - 0.5) * 0.14,
              0.92 + (rng() - 0.5) * 0.12,
              0.86 + (rng() - 0.5) * 0.12,
            ),
          );
        }
      }
    }
  }

  const cardA = new THREE.PlaneGeometry(1, 1, 2, 2);
  const posA = cardA.attributes.position;
  for (let i = 0; i < posA.count; i++) {
    const x = posA.getX(i);
    const y = posA.getY(i);
    posA.setZ(i, -(x * x + y * y) * 0.16);
  }
  cardA.computeVertexNormals();
  const cardB = cardA.clone();
  cardB.rotateY(Math.PI * 0.5);
  const foliageCardGeo = mergeGeometries([cardA, cardB], false) ?? cardA.clone();
  cardA.dispose();
  cardB.dispose();

  const cypressMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.cypressFoliage,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
  });
  attachImpastoWindShader(cypressMat, windUniforms, {
    heightScale: 1.0,
    swayAmplitude: 0.12,
    isCanopy: true,
  });

  const oliveMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.oliveFoliage,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
  });
  attachImpastoWindShader(oliveMat, windUniforms, {
    heightScale: 1.0,
    swayAmplitude: 0.1,
    isCanopy: true,
  });

  const cypressCanopy = new THREE.InstancedMesh(foliageCardGeo, cypressMat, cypressCardTransforms.length);
  cypressCanopy.name = 'CypressImpastoCanopies';
  cypressCanopy.castShadow = true;
  cypressCanopy.receiveShadow = true;
  for (let i = 0; i < cypressCardTransforms.length; i++) {
    cypressCanopy.setMatrixAt(i, cypressCardTransforms[i]);
    cypressCanopy.setColorAt(i, cypressCardColors[i]);
  }
  cypressCanopy.instanceMatrix.needsUpdate = true;
  if (cypressCanopy.instanceColor) cypressCanopy.instanceColor.needsUpdate = true;
  cypressCanopy.computeBoundingSphere();

  const oliveCanopy = new THREE.InstancedMesh(foliageCardGeo, oliveMat, oliveCardTransforms.length);
  oliveCanopy.name = 'OliveImpastoCanopies';
  oliveCanopy.castShadow = true;
  oliveCanopy.receiveShadow = true;
  for (let i = 0; i < oliveCardTransforms.length; i++) {
    oliveCanopy.setMatrixAt(i, oliveCardTransforms[i]);
    oliveCanopy.setColorAt(i, oliveCardColors[i]);
  }
  oliveCanopy.instanceMatrix.needsUpdate = true;
  if (oliveCanopy.instanceColor) oliveCanopy.instanceColor.needsUpdate = true;
  oliveCanopy.computeBoundingSphere();

  return {
    cypressCanopy,
    oliveCanopy,
    geometries: [foliageCardGeo],
    materials: [cypressMat, oliveMat],
  };
}

function buildContactShadows(contactShadowTex: THREE.Texture) {
  const discs: Array<{ x: number; z: number; r: number }> = [
    { x: LANDMARKS.church.x, z: LANDMARKS.church.z, r: 8.8 },
    { x: LANDMARKS.easel.x, z: LANDMARKS.easel.z, r: 2.5 },
    { x: LANDMARKS.farmhouse.x, z: LANDMARKS.farmhouse.z, r: 9.4 },
    { x: LANDMARKS.windmill.x, z: LANDMARKS.windmill.z, r: 5.8 },
    { x: LANDMARKS.cart.x, z: LANDMARKS.cart.z, r: 2.4 },
    ...VILLAGE_COTTAGES.map((c) => ({ x: c.x, z: c.z, r: 5.2 * c.scale })),
    ...HAYSTACK_PLACEMENTS.map((h) => ({ x: h.x, z: h.z, r: 2.8 * h.scale })),
    ...TREE_PLACEMENTS.map((t) => ({
      x: t.x,
      z: t.z,
      r: (t.kind === 'olive' ? 3.8 : 2.8) * t.scale,
    })),
  ];

  const geo = new THREE.PlaneGeometry(2, 2);
  geo.rotateX(-Math.PI * 0.5);
  const mat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, discs.length);
  mesh.name = 'LandmarkContactShadows';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < discs.length; i++) {
    const d = discs[i];
    dummy.position.set(d.x, getSunflowerHeight(d.x, d.z) + 0.04, d.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(d.r, 1, d.r);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return { mesh, geo, mat };
}

export function buildArlesLandmarks(
  textures: ImpastoTextureBundle,
  windUniforms: WindShaderUniforms,
): ArlesLandmarksResult {
  const rng = createSeededRng(188810);
  const group = new THREE.Group();
  group.name = 'ArlesLandmarks';

  const plasterBucket: THREE.BufferGeometry[] = [];
  const roofBucket: THREE.BufferGeometry[] = [];
  const woodBucket: THREE.BufferGeometry[] = [];
  const stoneBucket: THREE.BufferGeometry[] = [];
  const accentBucket: THREE.BufferGeometry[] = [];
  const windowBucket: THREE.BufferGeometry[] = [];

  const createdGeos: THREE.BufferGeometry[] = [];
  const createdMats: THREE.Material[] = [];
  const impastoMaterials: THREE.MeshStandardMaterial[] = [];

  const makeImpastoMat = (
    roughness: number,
    normalStrength: number,
    contourAmt: number,
    strokeScale = 1.0,
  ) => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: textures.brushAlbedo,
      normalMap: textures.brushNormal,
      normalScale: new THREE.Vector2(normalStrength, normalStrength),
      roughnessMap: textures.brushRoughness,
      roughness,
      metalness: 0.0,
    });
    if (contourAmt > 0) {
      attachPainterlyContourShader(m, windUniforms.uImpastoIntensity, contourAmt, strokeScale);
    }
    createdMats.push(m);
    impastoMaterials.push(m);
    return m;
  };

  // Bold Van Gogh oil-painting impasto materials with deep normal ridges & world-space directional brushstrokes!
  const plasterMat = makeImpastoMat(0.86, 1.85, 0.56, 1.05);
  const roofMat = makeImpastoMat(0.80, 1.95, 0.52, 1.15);
  const woodMat = makeImpastoMat(0.84, 1.65, 0.42, 1.25);
  const stoneMat = makeImpastoMat(0.90, 2.05, 0.48, 0.95);
  const accentMat = makeImpastoMat(0.76, 1.15, 0.28, 1.3);

  const windowGlowMaterial = new THREE.MeshStandardMaterial({
    color: 0xf2ce72,
    vertexColors: true,
    map: textures.brushAlbedo,
    emissive: new THREE.Color(0xffb444),
    emissiveIntensity: 0.42,
    roughness: 0.42,
    metalness: 0.08,
  });
  createdMats.push(windowGlowMaterial);

  // 1. Hero Van Gogh Spire Church
  buildVanGoghSpireChurch(plasterBucket, roofBucket, woodBucket, stoneBucket, windowBucket, rng);

  // 2. Painter's Easel Overlook
  const easel = buildEaselOverlook(woodBucket, plasterBucket, stoneBucket, accentBucket, textures.easelPainting, rng);
  group.add(easel.paintingMesh);
  createdGeos.push(easel.paintingGeo);
  createdMats.push(easel.paintingMat);

  // 3. The Yellow Farmhouse + Courtyard Well + Spoked Cart
  buildYellowFarmhouse(plasterBucket, roofBucket, woodBucket, stoneBucket, windowBucket, rng);

  // 4. Arles Stone Windmill + Gallery + Animated Rotor
  const mill = buildArlesWindmill(plasterBucket, roofBucket, woodBucket, stoneBucket, windowBucket, woodMat, rng);
  group.add(mill.windmillRotor);
  createdGeos.push(...mill.rotorGeos);

  // 5. Langlois Wooden Drawbridge + Swirling Turquoise-Cobalt Arles Canal
  const canal = buildLangloisBridgeAndCanal(woodBucket, stoneBucket, accentBucket, windUniforms, rng);
  group.add(canal.canalMesh);
  createdGeos.push(canal.canalGeo);
  createdMats.push(canal.canalMat);

  // 6. Arles Village Cottages + Golden Haystacks
  buildArlesVillageAndHaystacks(plasterBucket, roofBucket, woodBucket, stoneBucket, windowBucket, rng);

  // 7. Rustic Wooden Fences & Dry-Stone Walls
  buildPathFences(woodBucket, stoneBucket, rng);

  // 8. Valley-Wide Flame Cypresses & Gnarled Olive Groves
  const groves = buildCypressAndOliveGroves(woodBucket, textures, windUniforms, rng);
  group.add(groves.cypressCanopy);
  group.add(groves.oliveCanopy);
  createdGeos.push(...groves.geometries);
  createdMats.push(...groves.materials);

  // 9. Grounding Contact Shadows
  const shadows = buildContactShadows(textures.contactShadow);
  group.add(shadows.mesh);
  createdGeos.push(shadows.geo);
  createdMats.push(shadows.mat);

  const mountBucket = (
    name: string,
    bucket: THREE.BufferGeometry[],
    mat: THREE.Material,
    castShadow = true,
  ) => {
    if (bucket.length === 0) return;
    const merged = mergeGeometries(bucket, false);
    for (const g of bucket) g.dispose();
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    createdGeos.push(merged);
  };

  mountBucket('ArlesPlasterMasonry', plasterBucket, plasterMat);
  mountBucket('ArlesTerracottaAndTurquoiseRoofs', roofBucket, roofMat);
  mountBucket('ArlesTimberContoursAndTrunks', woodBucket, woodMat);
  mountBucket('ArlesDryStoneWork', stoneBucket, stoneMat);
  mountBucket('ArlesPainterProps', accentBucket, accentMat);
  mountBucket('ArlesGlowingWindows', windowBucket, windowGlowMaterial, false);

  return {
    group,
    windmillRotor: mill.windmillRotor,
    windowGlowMaterial,
    impastoMaterials,
    dispose() {
      for (const g of createdGeos) g.dispose();
      for (const m of createdMats) m.dispose();
    },
  };
}
