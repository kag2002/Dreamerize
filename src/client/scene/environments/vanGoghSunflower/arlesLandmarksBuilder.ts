import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  LANDMARKS,
  PATH_POLYLINES,
  TREE_PLACEMENTS,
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

/** Normalize geometry and paint base vertex color with subtle impasto tonal variation */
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

  // World-scale triplanar UVs so thick Van Gogh impasto palette-knife strokes tile crisply on every wall & roof
  const uvs = new Float32Array(count * 2);
  const uvScale = 0.28;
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
    const yShade = 0.93 + Math.min(0.14, Math.max(-0.08, posAttr.getY(i) * 0.014));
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
 * HERO LANDMARK: The Iconic Van Gogh Spire Church (*L'Église*)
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

  const sageWall = 0x5c7c40;
  const sageLight = 0x738e4e;
  const ochreTrim = 0xb37b30;
  const siennaButtress = 0x8b5220;
  const umberOutline = 0x2c1d11;
  const turquoiseRoof = 0x6ea6a4;
  const turquoiseLight = 0x9bc4be;
  const spireBrown = 0x5a4628;

  // 1. Grounded stone base plinth (sunk slightly below terrain so zero gap)
  addPart(stoneBucket, new THREE.BoxGeometry(10.6, 1.4, 6.2), 0x3b482c, local(-1.0, 0.2, 0), rng, 0.04);

  // 2. Main Nave Body (sage-olive vertical masonry with painted buttress strips)
  addPart(plasterBucket, new THREE.BoxGeometry(8.2, 5.2, 5.4), sageWall, local(-1.6, 3.1, 0), rng, 0.04);
  addPart(plasterBucket, new THREE.BoxGeometry(2.4, 3.5, 4.2), sageWall, local(-6.5, 2.2, 0.2), rng, 0.04);
  for (let i = -5.2; i <= 1.8; i += 1.15) {
    const col = Math.abs(i) % 2 > 0.8 ? sageLight : 0x486532;
    addPart(plasterBucket, new THREE.BoxGeometry(0.28, 5.1, 0.24), col, local(i, 3.1, 2.75), rng, 0.05);
    addPart(plasterBucket, new THREE.BoxGeometry(0.28, 5.1, 0.24), col, local(i, 3.1, -2.75), rng, 0.05);
    addPart(woodBucket, new THREE.BoxGeometry(0.11, 5.15, 0.14), umberOutline, local(i + 0.55, 3.1, 2.74), rng, 0.02);
  }
  addPart(plasterBucket, new THREE.BoxGeometry(8.5, 0.36, 5.7), ochreTrim, local(-1.6, 5.72, 0), rng, 0.03);
  addPart(woodBucket, new THREE.BoxGeometry(8.7, 0.22, 5.85), umberOutline, local(-1.6, 5.95, 0), rng, 0.02);

  // 3. Cool Verdigris-Turquoise Slate Gable Roof over Nave
  const roofPitch = 0.62;
  const roofSlopeLen = 4.15;
  addPart(roofBucket, new THREE.BoxGeometry(8.8, 0.28, roofSlopeLen), turquoiseRoof, local(-1.6, 6.95, 1.62, roofPitch, 0, 0), rng, 0.05);
  addPart(roofBucket, new THREE.BoxGeometry(8.8, 0.28, roofSlopeLen), turquoiseRoof, local(-1.6, 6.95, -1.62, -roofPitch, 0, 0), rng, 0.05);
  for (let k = -3.4; k <= 1.4; k += 1.6) {
    addPart(roofBucket, new THREE.BoxGeometry(1.15, 0.12, roofSlopeLen * 0.78), turquoiseLight, local(k, 7.12, 1.56, roofPitch, 0, 0), rng, 0.04);
  }
  addPart(woodBucket, new THREE.BoxGeometry(8.9, 0.26, 0.28), umberOutline, local(-1.6, 8.15, 0), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.24, 0.24, roofSlopeLen + 0.2), umberOutline, local(-5.95, 7.0, 1.62, roofPitch, 0, 0), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.24, 0.24, roofSlopeLen + 0.2), umberOutline, local(-5.95, 7.0, -1.62, -roofPitch, 0, 0), rng, 0.02);

  // 4. Front Transept Gable with Pointed Gothic Arch Portal & Warm Ochre-Sienna Buttresses
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.5, 0);
  gableShape.lineTo(2.5, 0);
  gableShape.lineTo(2.5, 4.9);
  gableShape.lineTo(0, 7.5);
  gableShape.lineTo(-2.5, 4.9);
  gableShape.closePath();
  const transeptGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 3.4, bevelEnabled: false });
  addPart(plasterBucket, transeptGeo, ochreTrim, local(2.0, 0.5, 0.2, 0, 0, 0), rng, 0.04);

  addPart(woodBucket, new THREE.BoxGeometry(3.85, 0.26, 3.7), umberOutline, local(0.72, 6.72, 1.9, 0, 0, 0.8), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(3.85, 0.26, 3.7), umberOutline, local(3.28, 6.72, 1.9, 0, 0, -0.8), rng, 0.02);
  addPart(plasterBucket, new THREE.BoxGeometry(0.85, 5.4, 0.9), siennaButtress, local(-0.2, 3.2, 3.6), rng, 0.04);
  addPart(plasterBucket, new THREE.BoxGeometry(0.85, 5.4, 0.9), siennaButtress, local(4.2, 3.2, 3.6), rng, 0.04);
  addPart(woodBucket, new THREE.BoxGeometry(0.18, 5.5, 0.96), umberOutline, local(-0.62, 3.2, 3.62), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.18, 5.5, 0.96), umberOutline, local(4.62, 3.2, 3.62), rng, 0.02);

  addPart(plasterBucket, new THREE.BoxGeometry(2.4, 4.1, 0.4), 0x4b6a38, local(2.0, 2.6, 3.48), rng, 0.03);
  addPart(woodBucket, new THREE.TorusGeometry(1.18, 0.2, 7, 14, Math.PI), umberOutline, local(2.0, 4.45, 3.64), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.24, 4.2, 0.34), umberOutline, local(0.82, 2.4, 3.64), rng, 0.02);
  addPart(woodBucket, new THREE.BoxGeometry(0.24, 4.2, 0.34), umberOutline, local(3.18, 2.4, 3.64), rng, 0.02);
  addPart(windowBucket, new THREE.BoxGeometry(0.75, 2.2, 0.14), 0xffde88, local(2.0, 3.5, 3.65), rng, 0.01);
  addPart(woodBucket, new THREE.BoxGeometry(0.1, 2.3, 0.18), umberOutline, local(2.0, 3.5, 3.69), rng, 0.01);
  addPart(woodBucket, new THREE.BoxGeometry(0.85, 0.1, 0.18), umberOutline, local(2.0, 3.6, 3.69), rng, 0.01);

  // 5. Soaring Tapered Bell Tower & Needle Spire on the Right
  const tx = 4.4;
  const tz = -0.35;
  addPart(plasterBucket, new THREE.BoxGeometry(3.2, 11.4, 3.2), sageLight, local(tx, 6.2, tz), rng, 0.04);
  addPart(plasterBucket, new THREE.BoxGeometry(0.65, 11.2, 3.26), ochreTrim, local(tx + 1.32, 6.2, tz), rng, 0.04);
  for (const ox of [-1.62, 1.62]) {
    for (const oz of [-1.62, 1.62]) {
      addPart(woodBucket, new THREE.BoxGeometry(0.22, 11.6, 0.22), umberOutline, local(tx + ox, 6.2, tz + oz), rng, 0.02);
    }
  }
  addPart(plasterBucket, new THREE.BoxGeometry(3.7, 0.48, 3.7), ochreTrim, local(tx, 11.95, tz), rng, 0.03);
  addPart(woodBucket, new THREE.BoxGeometry(3.85, 0.26, 3.85), umberOutline, local(tx, 12.22, tz), rng, 0.02);
  addPart(windowBucket, new THREE.BoxGeometry(0.85, 1.55, 3.32), 0xffd578, local(tx, 10.6, tz), rng, 0.01);
  addPart(windowBucket, new THREE.BoxGeometry(3.32, 1.55, 0.85), 0xffd578, local(tx, 10.6, tz), rng, 0.01);

  addPart(plasterBucket, new THREE.ConeGeometry(1.75, 4.8, 6), spireBrown, local(tx, 14.6, tz, 0, Math.PI / 6, 0), rng, 0.04);
  addPart(woodBucket, new THREE.ConeGeometry(0.75, 4.9, 6), umberOutline, local(tx, 18.6, tz, 0.02, 0, -0.025), rng, 0.02);
  addPart(woodBucket, new THREE.CylinderGeometry(0.05, 0.14, 2.2, 6), umberOutline, local(tx - 0.08, 21.4, tz, 0, 0, -0.03), rng, 0.01);
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + Math.PI * 0.25;
    addPart(
      woodBucket,
      new THREE.CylinderGeometry(0.06, 0.14, 5.2, 5),
      umberOutline,
      local(tx + Math.cos(a) * 0.85, 14.7, tz + Math.sin(a) * 0.85, -Math.sin(a) * 0.28, 0, Math.cos(a) * 0.28),
      rng,
      0.01,
    );
  }

  // Secondary dark blue-grey village cottage roof silhouette peeking to the far right
  addPart(plasterBucket, new THREE.BoxGeometry(4.2, 2.6, 3.4), 0x4c5d58, local(9.2, 1.5, -1.8, 0, 0.18, 0), rng, 0.05);
  addPart(roofBucket, new THREE.ConeGeometry(3.2, 1.9, 4), 0x5c7c7e, local(9.2, 3.6, -1.8, 0, Math.PI * 0.25 + 0.18, 0), rng, 0.05);
  addPart(woodBucket, new THREE.BoxGeometry(4.3, 0.18, 3.5), umberOutline, local(9.2, 2.75, -1.8, 0, 0.18, 0), rng, 0.02);
}

/** Build Van Gogh's Painter Easel Overlook: wooden field easel, miniature painting, palette, jar+brushes, stool+straw hat, picnic basket */
function buildEaselOverlook(
  woodBucket: THREE.BufferGeometry[],
  plasterBucket: THREE.BufferGeometry[],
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

  const oakWarm = 0x8a562c;
  const oakDark = 0x523015;
  const strawCol = 0xecc44e;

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
  addPart(accentBucket, new THREE.CylinderGeometry(0.116, 0.122, 0.032, 14, 1, true), 0x265496, local(stoolX - 0.02, stoolH + 0.085, stoolZ + 0.01, 0.06, 0.5, -0.08), rng);

  // Palette with cadmium/cobalt oil paint dabs
  addPart(woodBucket, new THREE.CylinderGeometry(0.18, 0.18, 0.016, 14), 0xb8864b, local(-0.36, 1.07, 0.11, 0.18, 0.3, -0.1, 1.25, 1, 0.85), rng);
  const paintDabs = [
    { x: -0.46, z: 0.08, c: 0xffd82e },
    { x: -0.39, z: 0.03, c: 0x285ea8 },
    { x: -0.3, z: 0.04, c: 0xc96f1b },
    { x: -0.24, z: 0.1, c: 0x4c6b2a },
    { x: -0.28, z: 0.16, c: 0xc83226 },
    { x: -0.41, z: 0.16, c: 0x6ea6a4 },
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
    const tipColors = [0xffd82e, 0x6ea6a4, 0xc96f1b, 0x4c6b2a, 0xc83226];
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

/** Build The Yellow Provençal Farmhouse (*La Maison Jaune*), courtyard wall, and spoked cart */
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

  const ochreWall = 0xe8b53a;
  const ochreShadow = 0xd69d2c;
  const terracotta = 0xb84c28;
  const terracottaTile = 0xc95e34;
  const cobaltShutter = 0x24569a;
  const stoneWarm = 0xb8a382;
  const stoneDark = 0x8f7c60;
  const oakBeam = 0x452814;

  addPart(stoneBucket, new THREE.BoxGeometry(10.6, 1.3, 7.6), stoneDark, local(0, 0.25, 0), rng);
  addPart(stoneBucket, new THREE.BoxGeometry(4.8, 1.1, 5.4), stoneDark, local(6.8, 0.15, -0.6), rng);

  addPart(plasterBucket, new THREE.BoxGeometry(10.0, 5.6, 7.0), ochreWall, local(0, 3.6, 0), rng, 0.03);
  addPart(plasterBucket, new THREE.BoxGeometry(4.4, 3.8, 5.0), ochreShadow, local(6.7, 2.5, -0.6), rng, 0.03);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-3.55, 0);
  gableShape.lineTo(3.55, 0);
  gableShape.lineTo(0, 2.35);
  gableShape.closePath();
  addPart(plasterBucket, new THREE.ExtrudeGeometry(gableShape, { depth: 0.42, bevelEnabled: false }), ochreWall, local(-5.0, 6.4, 0, 0, Math.PI * 0.5, 0), rng, 0.02);
  addPart(plasterBucket, new THREE.ExtrudeGeometry(gableShape, { depth: 0.42, bevelEnabled: false }), ochreWall, local(4.58, 6.4, 0, 0, Math.PI * 0.5, 0), rng, 0.02);

  for (const sx of [-4.95, 4.95]) {
    for (const sz of [-3.45, 3.45]) {
      for (let q = 0; q < 7; q++) {
        const w = q % 2 === 0 ? 0.52 : 0.36;
        addPart(stoneBucket, new THREE.BoxGeometry(w, 0.52, 0.48), stoneWarm, local(sx, 1.1 + q * 0.72, sz), rng);
      }
    }
  }

  const roofPitch = Math.atan2(2.35, 3.55);
  const roofSlopeLen = Math.hypot(3.55, 2.35) + 0.65;
  addPart(roofBucket, new THREE.BoxGeometry(11.1, 0.24, roofSlopeLen), terracotta, local(0, 7.52, 1.92, roofPitch, 0, 0), rng, 0.04);
  addPart(roofBucket, new THREE.BoxGeometry(11.1, 0.24, roofSlopeLen), terracotta, local(0, 7.52, -1.92, -roofPitch, 0, 0), rng, 0.04);
  addPart(roofBucket, new THREE.CylinderGeometry(0.22, 0.22, 11.2, 8), terracottaTile, local(0, 8.82, 0, 0, 0, Math.PI * 0.5), rng);
  for (let t = -5.1; t <= 5.1; t += 0.85) {
    addPart(roofBucket, new THREE.CylinderGeometry(0.085, 0.095, roofSlopeLen, 5), terracottaTile, local(t, 7.62, 1.92, roofPitch + Math.PI * 0.5, 0, 0), rng, 0.07);
    addPart(roofBucket, new THREE.CylinderGeometry(0.085, 0.095, roofSlopeLen, 5), terracottaTile, local(t, 7.62, -1.92, -roofPitch + Math.PI * 0.5, 0, 0), rng, 0.07);
  }
  for (let r = -4.8; r <= 4.8; r += 1.2) {
    addPart(woodBucket, new THREE.BoxGeometry(0.14, 0.16, 0.72), oakBeam, local(r, 6.26, 3.68), rng);
    addPart(woodBucket, new THREE.BoxGeometry(0.14, 0.16, 0.72), oakBeam, local(r, 6.26, -3.68), rng);
  }
  addPart(roofBucket, new THREE.BoxGeometry(5.1, 0.22, 5.9), terracotta, local(6.9, 4.7, -0.55, 0.26, 0, 0), rng);
  addPart(plasterBucket, new THREE.BoxGeometry(0.95, 2.3, 0.95), ochreShadow, local(-2.8, 8.6, -1.3), rng);
  addPart(roofBucket, new THREE.BoxGeometry(1.18, 0.18, 1.18), terracottaTile, local(-2.8, 9.75, -1.3), rng);

  // Arched doorway with solid jambs
  addPart(stoneBucket, new THREE.BoxGeometry(0.36, 2.5, 0.35), stoneWarm, local(-0.92, 2.1, 3.55), rng);
  addPart(stoneBucket, new THREE.BoxGeometry(0.36, 2.5, 0.35), stoneWarm, local(0.92, 2.1, 3.55), rng);
  addPart(stoneBucket, new THREE.TorusGeometry(0.92, 0.2, 6, 12, Math.PI), stoneWarm, local(0, 3.3, 3.55), rng);
  addPart(woodBucket, new THREE.BoxGeometry(1.52, 2.45, 0.16), oakBeam, local(0, 2.08, 3.46), rng);
  addPart(woodBucket, new THREE.CylinderGeometry(0.76, 0.76, 0.16, 10, 1, false, 0, Math.PI), oakBeam, local(0, 3.3, 3.46, Math.PI * 0.5, 0, -Math.PI * 0.5), rng);
  addPart(stoneBucket, new THREE.BoxGeometry(2.3, 0.28, 0.75), stoneWarm, local(0, 0.82, 3.92), rng);
  addPart(stoneBucket, new THREE.BoxGeometry(2.65, 0.28, 1.15), stoneDark, local(0, 0.55, 4.18), rng);

  const addWindow = (wx: number, wy: number, wz: number, faceSign: number) => {
    const dir = faceSign;
    addPart(stoneBucket, new THREE.BoxGeometry(1.36, 0.14, 0.34), stoneWarm, local(wx, wy - 0.78, wz + dir * 0.08), rng);
    addPart(windowBucket, new THREE.BoxGeometry(1.06, 1.42, 0.08), 0xffe49e, local(wx, wy, wz - dir * 0.02), rng, 0.01);
    addPart(woodBucket, new THREE.BoxGeometry(0.07, 1.44, 0.12), 0xf0e4c8, local(wx, wy, wz + dir * 0.02), rng);
    addPart(woodBucket, new THREE.BoxGeometry(1.08, 0.07, 0.12), 0xf0e4c8, local(wx, wy + 0.1, wz + dir * 0.02), rng);
    addPart(woodBucket, new THREE.BoxGeometry(0.54, 1.46, 0.08), cobaltShutter, local(wx - 0.84, wy, wz + dir * 0.08, 0, dir * 0.18, 0), rng, 0.04);
    addPart(woodBucket, new THREE.BoxGeometry(0.54, 1.46, 0.08), cobaltShutter, local(wx + 0.84, wy, wz + dir * 0.08, 0, -dir * 0.18, 0), rng, 0.04);
  };

  addWindow(-3.0, 2.35, 3.5, 1);
  addWindow(3.0, 2.35, 3.5, 1);
  addWindow(-3.0, 4.95, 3.5, 1);
  addWindow(0.0, 4.95, 3.5, 1);
  addWindow(3.0, 4.95, 3.5, 1);
  addWindow(6.7, 2.45, 1.9, 1);
  addWindow(-2.8, 4.95, -3.5, -1);
  addWindow(2.8, 4.95, -3.5, -1);

  const wallSegs: Array<[number, number, number, number]> = [
    [-5.8, 6.2, 4.8, 0.0],
    [5.8, 6.2, 4.8, 0.0],
    [-8.1, 3.0, 6.4, Math.PI * 0.5],
    [9.4, 3.2, 6.2, Math.PI * 0.5],
  ];
  for (const [cx, cz, len, ry] of wallSegs) {
    addPart(stoneBucket, new THREE.BoxGeometry(len, 1.15, 0.55), stoneWarm, local(cx, 0.52, cz, 0, ry, 0), rng, 0.06);
    addPart(stoneBucket, new THREE.BoxGeometry(len + 0.1, 0.16, 0.65), stoneDark, local(cx, 1.12, cz, 0, ry, 0), rng, 0.05);
  }
  for (const gx of [-3.3, 3.3]) {
    addPart(stoneBucket, new THREE.BoxGeometry(0.82, 1.55, 0.82), stoneWarm, local(gx, 0.72, 6.2), rng);
    addPart(roofBucket, new THREE.CylinderGeometry(0.28, 0.18, 0.36, 8), terracottaTile, local(gx, 1.66, 6.2), rng);
  }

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
  addPart(plasterBucket, new THREE.BoxGeometry(1.22, 0.62, 1.45), 0xdca734, cLoc(0, wheelR + 0.48, -0.25, 0.04, 0.08, 0), rng, 0.05);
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

/** Build Provençal Stone Windmill (*Moulin d'Arles*) on Cypress Ridge + animated 4-sail lattice rotor */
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

  const towerPts = [
    new THREE.Vector2(3.35, -0.5),
    new THREE.Vector2(3.3, 0.9),
    new THREE.Vector2(3.05, 1.3),
    new THREE.Vector2(2.65, 5.0),
    new THREE.Vector2(2.38, 8.6),
    new THREE.Vector2(2.58, 8.95),
    new THREE.Vector2(2.25, 9.15),
  ];
  addPart(plasterBucket, new THREE.LatheGeometry(towerPts, 18), 0xe3d1aa, local(0, 0, 0), rng, 0.03);
  addPart(stoneBucket, new THREE.CylinderGeometry(3.25, 3.55, 1.55, 16), 0x9b896c, local(0, 0.35, 0), rng, 0.05);
  addPart(woodBucket, new THREE.ConeGeometry(2.72, 2.75, 16), 0x57331a, local(0, 10.45, 0), rng, 0.04);
  addPart(roofBucket, new THREE.CylinderGeometry(2.68, 2.68, 0.24, 16), 0x6ea6a4, local(0, 9.05, 0), rng);
  addPart(woodBucket, new THREE.CylinderGeometry(0.08, 0.11, 8.4, 6), 0x4b2b15, local(0, 5.7, -3.55, 0.42, 0, 0), rng);

  addPart(stoneBucket, new THREE.BoxGeometry(1.45, 2.2, 0.45), 0x9b896c, local(0, 1.3, 3.05), rng);
  addPart(woodBucket, new THREE.BoxGeometry(1.05, 1.95, 0.22), 0x452712, local(0, 1.25, 3.18), rng);
  addPart(stoneBucket, new THREE.BoxGeometry(0.95, 1.15, 0.32), 0x9b896c, local(0, 6.2, 2.55), rng);
  addPart(windowBucket, new THREE.BoxGeometry(0.68, 0.88, 0.15), 0xffe49e, local(0, 6.2, 2.66), rng, 0.01);

  const rotorParts: THREE.BufferGeometry[] = [];
  const sailWood = 0x452712;
  const sailCloth = 0xf2e4c4;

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

/** Build Rustic Wooden Fence & Dry-Stone Wall accents along footpaths */
function buildPathFences(
  woodBucket: THREE.BufferGeometry[],
  stoneBucket: THREE.BufferGeometry[],
  rng: () => number,
) {
  const fenceWood = 0x6c4420;
  const fenceDark = 0x4a2c14;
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

  const poppyPoly = PATH_POLYLINES[2];
  for (let s = 0; s < 3; s++) {
    const [ax, az] = poppyPoly[s];
    const [bx, bz] = poppyPoly[s + 1];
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
      const h = 0.58 + rng() * 0.22;
      addPart(stoneBucket, new THREE.BoxGeometry(0.54, h, segLen / blocks + 0.08), stoneWarm, makeTransform(px, py + h * 0.42, pz, 0, yaw, 0), rng, 0.08);
    }
  }
}

/** Build Flame-Shaped Provençal Cypress Trees & Gnarled Olive Trees */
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
  const cypressBark = 0x322114;
  const oliveBark = 0x524230;

  for (const tree of TREE_PLACEMENTS) {
    const ty = getSunflowerHeight(tree.x, tree.z);
    const s = tree.scale;

    if (tree.kind === 'cypress') {
      const height = 10.6 * s;
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.3, 0),
        new THREE.Vector3(Math.sin(tree.rotationY) * 0.25 * s, height * 0.35, Math.cos(tree.rotationY) * 0.2 * s),
        new THREE.Vector3(-Math.cos(tree.rotationY) * 0.22 * s, height * 0.72, Math.sin(tree.rotationY) * 0.18 * s),
        new THREE.Vector3(0.08 * s, height * 0.94, -0.08 * s),
      ]);
      addPart(trunkBucket, new THREE.TubeGeometry(trunkCurve, 7, 0.26 * s, 6, false), cypressBark, makeTransform(tree.x, ty, tree.z), rng, 0.04);

      for (let b = 0; b < 3; b++) {
        const ba = tree.rotationY + (b / 3) * Math.PI * 2;
        const bCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, height * (0.18 + b * 0.14), 0),
          new THREE.Vector3(Math.cos(ba) * 0.75 * s, height * (0.32 + b * 0.14), Math.sin(ba) * 0.75 * s),
          new THREE.Vector3(Math.cos(ba) * 0.45 * s, height * (0.56 + b * 0.12), Math.sin(ba) * 0.45 * s),
        ]);
        addPart(trunkBucket, new THREE.TubeGeometry(bCurve, 4, 0.1 * s, 5, false), cypressBark, makeTransform(tree.x, ty, tree.z), rng, 0.04);
      }

      const layers = 6;
      for (let l = 0; l < layers; l++) {
        const f = l / (layers - 1);
        const layerY = ty + (1.7 + f * 8.6) * s;
        const widthProfile = Math.sin(Math.pow(f, 0.72) * Math.PI * 0.92 + 0.18);
        const cardScaleW = (1.65 + widthProfile * 1.95) * s;
        const cardScaleH = (2.6 + (1 - f * 0.35) * 1.4) * s;
        const swirlX = Math.sin(f * 3.8 + tree.rotationY) * 0.36 * s;
        const swirlZ = Math.cos(f * 3.4 + tree.rotationY) * 0.32 * s;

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
              0.84 + f * 0.22 + (rng() - 0.5) * 0.08,
              0.88 + f * 0.18 + (rng() - 0.5) * 0.08,
              0.82 + (1 - f) * 0.14,
            ),
          );
        }
      }
    } else {
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.3, 0),
        new THREE.Vector3(0.28 * s, 1.0 * s, -0.18 * s),
        new THREE.Vector3(-0.18 * s, 2.25 * s, 0.24 * s),
      ]);
      addPart(trunkBucket, new THREE.TubeGeometry(trunkCurve, 6, 0.34 * s, 6, false), oliveBark, makeTransform(tree.x, ty, tree.z), rng, 0.05);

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
        addPart(trunkBucket, new THREE.TubeGeometry(bCurve, 5, 0.15 * s, 5, false), oliveBark, makeTransform(tree.x, ty, tree.z), rng, 0.05);

        for (let k = 0; k < 4; k++) {
          dummy.position.set(
            tree.x + tipX * (0.65 + rng() * 0.45) + (rng() - 0.5) * 0.9 * s,
            ty + tipY + (rng() - 0.35) * 0.95 * s,
            tree.z + tipZ * (0.65 + rng() * 0.45) + (rng() - 0.5) * 0.9 * s,
          );
          dummy.rotation.set((rng() - 0.5) * 0.72, rng() * Math.PI * 2, (rng() - 0.5) * 0.65);
          const cw = (2.2 + rng() * 1.2) * s;
          const ch = (1.6 + rng() * 0.9) * s;
          dummy.scale.set(cw, ch, cw);
          dummy.updateMatrix();
          oliveCardTransforms.push(dummy.matrix.clone());

          oliveCardColors.push(
            new THREE.Color().setRGB(
              0.92 + (rng() - 0.5) * 0.14,
              0.95 + (rng() - 0.5) * 0.12,
              0.88 + (rng() - 0.5) * 0.12,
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
    { x: LANDMARKS.church.x, z: LANDMARKS.church.z, r: 8.6 },
    { x: LANDMARKS.easel.x, z: LANDMARKS.easel.z, r: 2.3 },
    { x: LANDMARKS.farmhouse.x, z: LANDMARKS.farmhouse.z, r: 9.2 },
    { x: LANDMARKS.windmill.x, z: LANDMARKS.windmill.z, r: 5.5 },
    { x: LANDMARKS.cart.x, z: LANDMARKS.cart.z, r: 2.4 },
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
    opacity: 0.58,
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

  const makeImpastoMat = (roughness: number, normalStrength: number, contourAmt: number) => {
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
      attachPainterlyContourShader(m, windUniforms.uImpastoIntensity, contourAmt);
    }
    createdMats.push(m);
    impastoMaterials.push(m);
    return m;
  };

  const plasterMat = makeImpastoMat(0.88, 1.15, 0.46);
  const roofMat = makeImpastoMat(0.82, 1.25, 0.42);
  const woodMat = makeImpastoMat(0.85, 1.1, 0.34);
  const stoneMat = makeImpastoMat(0.92, 1.35, 0.38);
  const accentMat = makeImpastoMat(0.78, 0.75, 0.2);

  const windowGlowMaterial = new THREE.MeshStandardMaterial({
    color: 0xe6ca82,
    vertexColors: true,
    emissive: new THREE.Color(0xffb444),
    emissiveIntensity: 0.38,
    roughness: 0.35,
    metalness: 0.1,
  });
  createdMats.push(windowGlowMaterial);

  // 1. Hero Van Gogh Spire Church
  buildVanGoghSpireChurch(plasterBucket, roofBucket, woodBucket, stoneBucket, windowBucket, rng);

  // 2. Painter's Easel Overlook
  const easel = buildEaselOverlook(woodBucket, plasterBucket, accentBucket, textures.easelPainting, rng);
  group.add(easel.paintingMesh);
  createdGeos.push(easel.paintingGeo);
  createdMats.push(easel.paintingMat);

  // 3. The Yellow Farmhouse + Courtyard + Spoked Cart
  buildYellowFarmhouse(plasterBucket, roofBucket, woodBucket, stoneBucket, windowBucket, rng);

  // 4. Arles Stone Windmill + Animated Rotor
  const mill = buildArlesWindmill(plasterBucket, roofBucket, woodBucket, stoneBucket, windowBucket, woodMat, rng);
  group.add(mill.windmillRotor);
  createdGeos.push(...mill.rotorGeos);

  // 5. Rustic Wooden Fence & Dry-Stone Footpath Walls
  buildPathFences(woodBucket, stoneBucket, rng);

  // 6. Flame Cypresses & Gnarled Olive Trees
  const groves = buildCypressAndOliveGroves(woodBucket, textures, windUniforms, rng);
  group.add(groves.cypressCanopy);
  group.add(groves.oliveCanopy);
  createdGeos.push(...groves.geometries);
  createdMats.push(...groves.materials);

  // 7. Grounding Contact Shadows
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

