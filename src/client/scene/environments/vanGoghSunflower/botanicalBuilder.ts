import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  WORLD_PLAYABLE_RADIUS,
  canPlantSunflower,
  canPlantWildflower,
  createSeededRng,
  getCanalDistance,
  getPathDistance,
  getSunflowerHeight,
  isInsideExclusionZone,
} from './sunflowerTerrain';
import {
  attachImpastoWindShader,
  type WindShaderUniforms,
} from './shaders/sunflowerWindShader';
import type { ImpastoTextureBundle } from './textures/impastoCanvasTextures';
import { SUNFLOWER_QUALITY_PRESETS, type SunflowerQualityTier } from './types';

export interface BotanicalFieldResult {
  group: THREE.Group;
  sunflowerStems: THREE.InstancedMesh;
  sunflowerHeads: THREE.InstancedMesh;
  grassTufts: THREE.InstancedMesh;
  wildflowers: THREE.InstancedMesh;
  maxSunflowers: number;
  maxGrassTufts: number;
  maxWildflowers: number;
  applyQualityTier: (tier: SunflowerQualityTier) => { sunflowerCount: number; grassBladeCount: number };
  dispose: () => void;
}

/** Assign uniform or height-shaded vertex colors and normalize attributes for merging */
function normalizeGeoWithColor(
  rawGeo: THREE.BufferGeometry,
  colorFn: (x: number, y: number, z: number, out: THREE.Color) => void,
): THREE.BufferGeometry {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  rawGeo.dispose();

  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const pos = geo.attributes.position;
  const count = pos.count;

  if (!geo.attributes.uv) {
    const uvs = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      uvs[i * 2] = pos.getX(i) * 2.0 + 0.5;
      uvs[i * 2 + 1] = pos.getY(i);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      geo.deleteAttribute(key);
    }
  }

  const colors = new Float32Array(count * 3);
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), col);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Build a sculpted 2-triangle cupped sunflower petal or heart leaf */
function buildCuppedBladeGeo(
  length: number,
  width: number,
  arch: number,
  cup: number,
): THREE.BufferGeometry {
  const positions = new Float32Array([
    0, 0, 0,
    -width * 0.5, length * 0.44, arch * 0.45 + cup,
    0, length, arch,
    0, 0, 0,
    0, length, arch,
    width * 0.5, length * 0.44, arch * 0.45 + cup,
  ]);
  const uvs = new Float32Array([
    0.5, 0,
    0, 0.48,
    0.5, 1,
    0.5, 0,
    0.5, 1,
    1, 0.48,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build lean, bold Van Gogh sculpted sunflower geometries:
 * - stemGeo: curved tapering stem rooted down to y = -0.18 + 2 broad heart-shaped leaves
 * - headGeo: large velvety espresso-brown domed seed disc + vibrant shaggy double-ring cadmium-yellow petals
 */
function buildSunflowerGeometries(): {
  stemGeo: THREE.BufferGeometry;
  headGeo: THREE.BufferGeometry;
} {
  const stemParts: THREE.BufferGeometry[] = [];
  const headParts: THREE.BufferGeometry[] = [];

  // 1. Curved stem rooted below ground (-0.18) so zero floating on sloped hills
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.18, 0),
    new THREE.Vector3(0.02, 0.52, 0.03),
    new THREE.Vector3(0.01, 1.08, 0.08),
    new THREE.Vector3(0, 1.48, 0.14),
  ]);
  const rawStem = new THREE.TubeGeometry(stemCurve, 3, 0.038, 4, false);
  const stemPos = rawStem.attributes.position;
  for (let i = 0; i < stemPos.count; i++) {
    const y = stemPos.getY(i);
    const taper = 1.0 - Math.max(0, Math.min(1, y / 1.5)) * 0.34;
    const cx = 0.015 * Math.sin(y * 1.6);
    const cz = Math.max(0, y) * 0.095;
    stemPos.setX(i, cx + (stemPos.getX(i) - cx) * taper);
    stemPos.setZ(i, cz + (stemPos.getZ(i) - cz) * taper);
  }
  rawStem.computeVertexNormals();

  const stemBaseCol = new THREE.Color(0x1f3610);
  const stemTopCol = new THREE.Color(0x466d22);
  stemParts.push(
    normalizeGeoWithColor(rawStem, (_x, y, _z, out) => {
      const t = Math.max(0, Math.min(1, y / 1.48));
      out.copy(stemBaseCol).lerp(stemTopCol, t);
    }),
  );

  // 2. Two broad Provençal heart leaves on opposite sides of stem
  const leafDark = new THREE.Color(0x223e12);
  const leafMid = new THREE.Color(0x446b20);
  const leafTip = new THREE.Color(0x6b8c2c);
  const leafSpecs = [
    { y: 0.54, z: 0.04, rotY: 0.72, rotX: 0.92, rotZ: 0.25, len: 0.42, wid: 0.28 },
    { y: 0.94, z: 0.07, rotY: -0.82, rotX: 0.84, rotZ: -0.22, len: 0.38, wid: 0.25 },
  ];
  for (const spec of leafSpecs) {
    const leaf = buildCuppedBladeGeo(spec.len, spec.wid, -0.09, 0.035);
    const mat = new THREE.Matrix4().compose(
      new THREE.Vector3(0, spec.y, spec.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(spec.rotX, spec.rotY, spec.rotZ, 'YXZ')),
      new THREE.Vector3(1, 1, 1),
    );
    leaf.applyMatrix4(mat);
    stemParts.push(
      normalizeGeoWithColor(leaf, (x, y, z, out) => {
        const dist = Math.hypot(x, y - spec.y, z - spec.z) / spec.len;
        if (dist < 0.55) {
          out.copy(leafDark).lerp(leafMid, dist / 0.55);
        } else {
          out.copy(leafMid).lerp(leafTip, Math.min(1, (dist - 0.55) / 0.45));
        }
      }),
    );
  }

  // 3. Sunflower Head Anchor (tilted slightly upward so blooms shine warmly both at eye-level & from above!)
  const headMatrix = new THREE.Matrix4().compose(
    new THREE.Vector3(0, 1.48, 0.16),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.34, 0, 0, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );

  const discR = 0.235;
  const innerR = 0.15;
  const segs = 8;
  const discPositions: number[] = [];
  const discColors: number[] = [];
  const cCenter = new THREE.Color(0x160803);
  const cMid = new THREE.Color(0x2a1207);
  const cRim = new THREE.Color(0x8c440a);

  const pushVert = (vx: number, vy: number, vz: number, col: THREE.Color) => {
    discPositions.push(vx, vy, vz);
    discColors.push(col.r, col.g, col.b);
  };

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    pushVert(0, 0, 0.078, cCenter);
    pushVert(c0 * innerR, s0 * innerR, 0.054, cMid);
    pushVert(c1 * innerR, s1 * innerR, 0.054, cMid);

    pushVert(c0 * innerR, s0 * innerR, 0.054, cMid);
    pushVert(c0 * discR, s0 * discR, 0.012, cRim);
    pushVert(c1 * discR, s1 * discR, 0.012, cRim);

    pushVert(c0 * innerR, s0 * innerR, 0.054, cMid);
    pushVert(c1 * discR, s1 * discR, 0.012, cRim);
    pushVert(c1 * innerR, s1 * innerR, 0.054, cMid);
  }

  const discGeo = new THREE.BufferGeometry();
  discGeo.setAttribute('position', new THREE.Float32BufferAttribute(discPositions, 3));
  discGeo.setAttribute('color', new THREE.Float32BufferAttribute(discColors, 3));
  const vertCount = discPositions.length / 3;
  const discUvs = new Float32Array(vertCount * 2);
  const discNormals = new Float32Array(vertCount * 3);
  for (let i = 0; i < vertCount; i++) {
    const vx = discPositions[i * 3];
    const vy = discPositions[i * 3 + 1];
    const vz = discPositions[i * 3 + 2];
    discUvs[i * 2] = vx * 2.2 + 0.5;
    discUvs[i * 2 + 1] = vy * 2.2 + 0.5;
    const nx = vx * 1.4;
    const ny = vy * 1.4;
    const nz = Math.max(0.28, vz + 0.32);
    const inv = 1 / Math.hypot(nx, ny, nz);
    discNormals[i * 3] = nx * inv;
    discNormals[i * 3 + 1] = ny * inv;
    discNormals[i * 3 + 2] = nz * inv;
  }
  discGeo.setAttribute('uv', new THREE.BufferAttribute(discUvs, 2));
  discGeo.setAttribute('normal', new THREE.BufferAttribute(discNormals, 3));
  discGeo.applyMatrix4(headMatrix);
  headParts.push(discGeo);

  // Dark olive back calyx behind the head
  const calyxGeo = new THREE.ConeGeometry(0.2, 0.1, 6);
  calyxGeo.rotateX(-Math.PI * 0.5);
  calyxGeo.translate(0, 0, -0.045);
  calyxGeo.applyMatrix4(headMatrix);
  const calyxCol = new THREE.Color(0x2e4616);
  headParts.push(
    normalizeGeoWithColor(calyxGeo, (_x, _y, _z, out) => {
      out.copy(calyxCol);
    }),
  );

  // 4. Shaggy Double-Ring Layered Rich Van Gogh Cadmium-Yellow Petals (12 outer + 8 inner)
  const pBaseOuter = new THREE.Color(0xd86e06); // Deep warm chrome-orange base
  const pMidOuter = new THREE.Color(0xfab808);  // Rich Van Gogh cadmium yellow
  const pTipOuter = new THREE.Color(0xffdf24);  // Luminous sunlit lemon-gold tips

  const outerCount = 12;
  for (let i = 0; i < outerCount; i++) {
    const angle = (i / outerCount) * Math.PI * 2;
    const len = 0.28 + (i % 3) * 0.028;
    const wid = 0.108 + (i % 2) * 0.016;
    const petal = buildCuppedBladeGeo(len, wid, -0.045, 0.018);

    const localMat = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(angle) * (discR * 0.86), Math.sin(angle) * (discR * 0.86), 0.008),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0.18 + (i % 2) * 0.08, 0, angle - Math.PI * 0.5, 'ZYX'),
      ),
      new THREE.Vector3(1, 1, 1),
    );
    petal.applyMatrix4(localMat);
    petal.applyMatrix4(headMatrix);

    headParts.push(
      normalizeGeoWithColor(petal, (_x, _y, _z, out) => {
        out.copy(pMidOuter);
      }),
    );

    const pGeo = headParts[headParts.length - 1];
    const pPos = pGeo.attributes.position;
    const pCol = pGeo.attributes.color;
    const hx = 0;
    const hy = 1.48;
    const hz = 0.16;
    const tmpCol = new THREE.Color();
    for (let v = 0; v < pPos.count; v++) {
      const dist = Math.hypot(pPos.getX(v) - hx, pPos.getY(v) - hy, pPos.getZ(v) - hz);
      const t = Math.max(0, Math.min(1, (dist - discR * 0.82) / len));
      if (t < 0.45) {
        tmpCol.copy(pBaseOuter).lerp(pMidOuter, t / 0.45);
      } else {
        tmpCol.copy(pMidOuter).lerp(pTipOuter, (t - 0.45) / 0.55);
      }
      pCol.setXYZ(v, tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const pBaseInner = new THREE.Color(0xe68808);
  const pTipInner = new THREE.Color(0xffec46);
  const innerCount = 8;
  for (let i = 0; i < innerCount; i++) {
    const angle = ((i + 0.5) / innerCount) * Math.PI * 2;
    const len = 0.215 + (i % 2) * 0.024;
    const wid = 0.092;
    const petal = buildCuppedBladeGeo(len, wid, 0.025, 0.015);

    const localMat = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(angle) * (discR * 0.84), Math.sin(angle) * (discR * 0.84), 0.024),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-0.12, 0, angle - Math.PI * 0.5, 'ZYX'),
      ),
      new THREE.Vector3(1, 1, 1),
    );
    petal.applyMatrix4(localMat);
    petal.applyMatrix4(headMatrix);

    headParts.push(
      normalizeGeoWithColor(petal, (_x, _y, _z, out) => {
        out.copy(pTipInner);
      }),
    );

    const pGeo = headParts[headParts.length - 1];
    const pPos = pGeo.attributes.position;
    const pCol = pGeo.attributes.color;
    const hx = 0;
    const hy = 1.48;
    const hz = 0.16;
    const tmpCol = new THREE.Color();
    for (let v = 0; v < pPos.count; v++) {
      const dist = Math.hypot(pPos.getX(v) - hx, pPos.getY(v) - hy, pPos.getZ(v) - hz);
      const t = Math.max(0, Math.min(1, (dist - discR * 0.8) / len));
      tmpCol.copy(pBaseInner).lerp(pTipInner, t);
      pCol.setXYZ(v, tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const stemGeo = mergeGeometries(stemParts, false) ?? new THREE.BufferGeometry();
  const headGeo = mergeGeometries(headParts, false) ?? new THREE.BufferGeometry();
  for (const g of stemParts) g.dispose();
  for (const g of headParts) g.dispose();

  return { stemGeo, headGeo };
}

/** Build a 5-blade Provençal wheat & golden-olive grass tuft rooted down to y = -0.22 */
function buildGrassTuftGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const baseCol = new THREE.Color(0x1f3410);
  const midCol = new THREE.Color(0x5e6d1c);
  const tipCol = new THREE.Color(0xdfa618);

  const bladeSpecs = [
    { ox: 0.0, oz: 0.0, ry: 0.1, tilt: 0.18, h: 0.72, w: 0.072 },
    { ox: 0.07, oz: 0.04, ry: 1.35, tilt: 0.28, h: 0.6, w: 0.068 },
    { ox: -0.06, oz: 0.05, ry: 2.55, tilt: 0.24, h: 0.66, w: 0.07 },
    { ox: -0.05, oz: -0.07, ry: 3.9, tilt: 0.3, h: 0.54, w: 0.064 },
    { ox: 0.06, oz: -0.06, ry: 5.1, tilt: 0.22, h: 0.62, w: 0.064 },
  ];

  for (const b of bladeSpecs) {
    const positions = new Float32Array([
      -b.w * 0.5, -0.18, 0,
      b.w * 0.5, -0.18, 0,
      -b.w * 0.32, b.h * 0.52, b.tilt * 0.45,

      b.w * 0.5, -0.18, 0,
      b.w * 0.32, b.h * 0.52, b.tilt * 0.45,
      -b.w * 0.32, b.h * 0.52, b.tilt * 0.45,

      -b.w * 0.32, b.h * 0.52, b.tilt * 0.45,
      b.w * 0.32, b.h * 0.52, b.tilt * 0.45,
      0, b.h, b.tilt,
    ]);
    const blade = new THREE.BufferGeometry();
    blade.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    blade.computeVertexNormals();
    blade.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(b.ox, -0.04, b.oz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.ry, 0)),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    parts.push(
      normalizeGeoWithColor(blade, (_x, y, _z, out) => {
        const t = Math.max(0, Math.min(1, y / b.h));
        if (t < 0.5) {
          out.copy(baseCol).lerp(midCol, t * 2.0);
        } else {
          out.copy(midCol).lerp(tipCol, (t - 0.5) * 2.0);
        }
      }),
    );
  }

  const merged = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  for (const g of parts) g.dispose();
  return merged;
}

/** Build a sculpted 4-petal Provençal poppy / lavender wildflower rooted cleanly below terrain */
function buildWildflowerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.012, 0.016, 0.68, 4);
  stem.translate(0, 0.2, 0);
  const stemShade = new THREE.Color(0x3a5824);
  parts.push(
    normalizeGeoWithColor(stem, (_x, _y, _z, out) => {
      out.copy(stemShade);
    }),
  );

  const petalWhite = new THREE.Color(0xffffff);
  const centerDark = new THREE.Color(0x241008);
  for (let p = 0; p < 4; p++) {
    const a = (p / 4) * Math.PI * 2 + 0.35;
    const petal = buildCuppedBladeGeo(0.18, 0.145, -0.04, 0.02);
    petal.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(0, 0.52, 0),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0.95, a, 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    parts.push(
      normalizeGeoWithColor(petal, (x, y, z, out) => {
        const d = Math.hypot(x, y - 0.52, z);
        out.copy(centerDark).lerp(petalWhite, Math.min(1, d / 0.065));
      }),
    );
  }

  const merged = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  for (const g of parts) g.dispose();
  return merged;
}

/**
 * Build the vast instanced Van Gogh Sunflower Field (up to 15,000 blooms),
 * Provençal Wheat/Grass (up to 45,000 blades), and Poppies/Lavender (up to 3,200 blooms)
 * seamlessly extending across the valley & hills with zero abrupt circular cutoff!
 */
export function buildBotanicalField(
  windUniforms: WindShaderUniforms,
  initialTier: SunflowerQualityTier,
  textures?: ImpastoTextureBundle,
): BotanicalFieldResult {
  const rng = createSeededRng(188899);
  const group = new THREE.Group();
  group.name = 'VanGoghBotanicalField';

  const maxSunflowers = SUNFLOWER_QUALITY_PRESETS.high.sunflowers;
  const maxGrassTufts = SUNFLOWER_QUALITY_PRESETS.high.grassTufts;
  const maxWildflowers = SUNFLOWER_QUALITY_PRESETS.high.wildflowers;

  const { stemGeo, headGeo } = buildSunflowerGeometries();
  const grassGeo = buildGrassTuftGeometry();
  const wildflowerGeo = buildWildflowerGeometry();

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: textures?.brushAlbedo ?? null,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  attachImpastoWindShader(stemMat, windUniforms, {
    heightScale: 1.5,
    swayAmplitude: 0.18,
    heliotropism: 0.11,
  });

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: textures?.brushAlbedo ?? null,
    normalMap: textures?.brushNormal ?? null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  attachImpastoWindShader(headMat, windUniforms, {
    heightScale: 1.5,
    swayAmplitude: 0.18,
    backlitPetals: true,
    heliotropism: 0.11,
  });

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: textures?.brushAlbedo ?? null,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  attachImpastoWindShader(grassMat, windUniforms, {
    heightScale: 0.7,
    swayAmplitude: 0.24,
  });

  const wildflowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: textures?.brushAlbedo ?? null,
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  attachImpastoWindShader(wildflowerMat, windUniforms, {
    heightScale: 0.55,
    swayAmplitude: 0.2,
    backlitPetals: true,
  });

  const sunflowerStems = new THREE.InstancedMesh(stemGeo, stemMat, maxSunflowers);
  sunflowerStems.name = 'SunflowerStems';
  sunflowerStems.receiveShadow = true;

  const sunflowerHeads = new THREE.InstancedMesh(headGeo, headMat, maxSunflowers);
  sunflowerHeads.name = 'SunflowerHeads';
  sunflowerHeads.receiveShadow = true;

  const grassTufts = new THREE.InstancedMesh(grassGeo, grassMat, maxGrassTufts);
  grassTufts.name = 'ProvencalWheatGrass';
  grassTufts.receiveShadow = true;

  const wildflowers = new THREE.InstancedMesh(wildflowerGeo, wildflowerMat, maxWildflowers);
  wildflowers.name = 'ProvencalPoppiesAndLavender';

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // --- 1. Populate Sunflowers ---
  // Pass A: Lush Hero Foreground Carpet directly in front of POI 1 (Spire Church Vista)
  let planted = 0;
  const heroTarget = 1050;
  let attempts = 0;
  while (planted < heroTarget && attempts < heroTarget * 8) {
    attempts++;
    const x = (rng() - 0.5) * 38.0;
    const z = 14.0 + rng() * 16.5;
    if (!canPlantSunflower(x, z)) continue;

    const y = getSunflowerHeight(x, z);
    const scaleH = 0.88 + rng() * 0.54;
    const scaleW = 0.98 + rng() * 0.44;
    const yaw = (rng() - 0.5) * 1.05;
    const leanX = (rng() - 0.5) * 0.2;
    const leanZ = (rng() - 0.5) * 0.2;

    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(leanX, yaw, leanZ, 'YXZ');
    dummy.scale.set(scaleW, scaleH, scaleW);
    dummy.updateMatrix();

    sunflowerStems.setMatrixAt(planted, dummy.matrix);
    sunflowerHeads.setMatrixAt(planted, dummy.matrix);

    const warmPick = rng();
    if (warmPick < 0.36) {
      color.setRGB(1.16, 0.98, 0.64);
    } else if (warmPick < 0.74) {
      color.setRGB(1.08, 0.86, 0.52);
    } else {
      color.setRGB(0.98, 0.72, 0.38);
    }
    sunflowerHeads.setColorAt(planted, color);

    const stemShade = 0.84 + rng() * 0.3;
    color.setRGB(stemShade * 0.94, stemShade * 1.06, stemShade * 0.88);
    sunflowerStems.setColorAt(planted, color);

    planted++;
  }

  // Pass B: Vast Rolling Sunflower Ocean seamlessly extending out to r = 132m (organic patchy feathering, ZERO hard ring!)
  const fieldR = WORLD_PLAYABLE_RADIUS + 36;
  attempts = 0;
  while (planted < maxSunflowers && attempts < maxSunflowers * 5) {
    attempts++;
    const theta = rng() * Math.PI * 2;
    const u = Math.pow(rng(), 0.62);
    const r = 2.0 + u * fieldR;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;

    // Leave western lavender hills open for lavender fields, feather outer radius organically
    if (x < -28 && z > -14 && z < 44 && rng() < 0.78) continue;
    if (r > 92) {
      const feather = Math.sin(theta * 5.0 + 0.8) * 18.0 + Math.cos(theta * 3.0) * 14.0;
      if (r > 106 + feather) continue;
    }

    if (!canPlantSunflower(x, z)) continue;

    const y = getSunflowerHeight(x, z);
    const patchWave = Math.sin(x * 0.09 + z * 0.07) * 0.16;
    const distBoost = r > 62 ? 1.15 : 1.0; // Slightly bolder heads in mid/far distance for rich aerial tapestry!
    const scaleH = Math.max(0.72, (0.86 + rng() * 0.58 + patchWave) * distBoost);
    const scaleW = (0.92 + rng() * 0.46) * distBoost;

    const yaw = (rng() - 0.5) * 2.35;
    const leanX = (rng() - 0.5) * 0.24;
    const leanZ = (rng() - 0.5) * 0.24;

    dummy.position.set(x, y - 0.05, z);
    dummy.rotation.set(leanX, yaw, leanZ, 'YXZ');
    dummy.scale.set(scaleW, scaleH, scaleW);
    dummy.updateMatrix();

    sunflowerStems.setMatrixAt(planted, dummy.matrix);
    sunflowerHeads.setMatrixAt(planted, dummy.matrix);

    const tone = rng();
    if (tone < 0.35) {
      color.setRGB(1.16, 0.98, 0.62);
    } else if (tone < 0.74) {
      color.setRGB(1.08, 0.85, 0.5);
    } else {
      color.setRGB(0.98, 0.70, 0.36);
    }
    sunflowerHeads.setColorAt(planted, color);

    const stemShade = 0.8 + rng() * 0.34;
    color.setRGB(stemShade * 0.94, stemShade * 1.05, stemShade * 0.88);
    sunflowerStems.setColorAt(planted, color);

    planted++;
  }

  for (let i = planted; i < maxSunflowers; i++) {
    dummy.position.set(0, -100, 0);
    dummy.scale.set(0.001, 0.001, 0.001);
    dummy.updateMatrix();
    sunflowerStems.setMatrixAt(i, dummy.matrix);
    sunflowerHeads.setMatrixAt(i, dummy.matrix);
  }

  sunflowerStems.instanceMatrix.needsUpdate = true;
  sunflowerHeads.instanceMatrix.needsUpdate = true;
  if (sunflowerStems.instanceColor) sunflowerStems.instanceColor.needsUpdate = true;
  if (sunflowerHeads.instanceColor) sunflowerHeads.instanceColor.needsUpdate = true;
  sunflowerStems.computeBoundingSphere();
  sunflowerHeads.computeBoundingSphere();

  // --- 2. Populate Provençal Wheat & Golden-Olive Grass Tufts (extending into eastern wheat fields!) ---
  let grassPlanted = 0;
  attempts = 0;
  while (grassPlanted < maxGrassTufts && attempts < maxGrassTufts * 4) {
    attempts++;
    const theta = rng() * Math.PI * 2;
    const r = Math.pow(rng(), 0.62) * (WORLD_PLAYABLE_RADIUS + 34);
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;

    if (getCanalDistance(x, z) < 3.6) continue;
    if (getPathDistance(x, z) < 1.35) continue;
    if (isInsideExclusionZone(x, z, -0.4)) continue;

    const y = getSunflowerHeight(x, z);
    const sx = 0.85 + rng() * 1.05;
    const sy = 0.74 + rng() * 1.05;

    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    grassTufts.setMatrixAt(grassPlanted, dummy.matrix);

    const isEastWheat = x > 30;
    const gPick = rng();
    if (isEastWheat || gPick < 0.38) {
      color.setRGB(1.08, 0.92, 0.62); // Rich golden Provençal wheat
    } else if (gPick < 0.72) {
      color.setRGB(0.92, 0.98, 0.78); // Sunlit olive-gold grass
    } else {
      color.setRGB(0.7, 0.86, 0.62); // Deep emerald meadow tuft
    }
    grassTufts.setColorAt(grassPlanted, color);
    grassPlanted++;
  }
  grassTufts.instanceMatrix.needsUpdate = true;
  if (grassTufts.instanceColor) grassTufts.instanceColor.needsUpdate = true;
  grassTufts.computeBoundingSphere();

  // --- 3. Populate Provençal Lavender Strips, Crimson Poppies & Canal-Bank Cornflowers ---
  let wildPlanted = 0;
  attempts = 0;
  while (wildPlanted < maxWildflowers && attempts < maxWildflowers * 16) {
    attempts++;
    const x = -84 + rng() * 136;
    const z = -44 + rng() * 96;
    if (!canPlantWildflower(x, z)) continue;

    const y = getSunflowerHeight(x, z);
    const inLavenderZone = x < -22 && z > -16 && z < 44;
    const s = inLavenderZone ? 1.05 + rng() * 0.75 : 0.9 + rng() * 0.65;
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    dummy.scale.set(s, s * (0.9 + rng() * 0.45), s);
    dummy.updateMatrix();
    wildflowers.setMatrixAt(wildPlanted, dummy.matrix);

    const wPick = rng();
    if (inLavenderZone && wPick < 0.78) {
      // Rich Provençal Violet-Indigo Lavender
      color.setRGB(0.42 + rng() * 0.14, 0.30 + rng() * 0.12, 0.78 + rng() * 0.18);
    } else if (wPick < 0.62) {
      // Vibrant Provençal Crimson Poppy
      color.setRGB(0.88 + rng() * 0.12, 0.14 + rng() * 0.08, 0.10 + rng() * 0.06);
    } else if (wPick < 0.84) {
      // Provençal Lavender
      color.setRGB(0.46 + rng() * 0.12, 0.36 + rng() * 0.12, 0.80 + rng() * 0.16);
    } else {
      // Cobalt Cornflower
      color.setRGB(0.18 + rng() * 0.1, 0.42 + rng() * 0.14, 0.86 + rng() * 0.14);
    }
    wildflowers.setColorAt(wildPlanted, color);
    wildPlanted++;
  }
  for (let i = wildPlanted; i < maxWildflowers; i++) {
    dummy.position.set(0, -100, 0);
    dummy.scale.set(0.001, 0.001, 0.001);
    dummy.updateMatrix();
    wildflowers.setMatrixAt(i, dummy.matrix);
  }
  wildflowers.instanceMatrix.needsUpdate = true;
  if (wildflowers.instanceColor) wildflowers.instanceColor.needsUpdate = true;
  wildflowers.computeBoundingSphere();

  group.add(sunflowerStems);
  group.add(sunflowerHeads);
  group.add(grassTufts);
  group.add(wildflowers);

  const applyQualityTier = (tier: SunflowerQualityTier) => {
    const preset = SUNFLOWER_QUALITY_PRESETS[tier];
    const sfCount = Math.min(planted, preset.sunflowers);
    const gtCount = Math.min(grassPlanted, preset.grassTufts);
    const wfCount = Math.min(wildPlanted, preset.wildflowers);

    sunflowerStems.count = sfCount;
    sunflowerHeads.count = sfCount;
    grassTufts.count = gtCount;
    wildflowers.count = wfCount;

    return {
      sunflowerCount: sfCount,
      grassBladeCount: gtCount * 5,
    };
  };

  applyQualityTier(initialTier);

  return {
    group,
    sunflowerStems,
    sunflowerHeads,
    grassTufts,
    wildflowers,
    maxSunflowers,
    maxGrassTufts,
    maxWildflowers,
    applyQualityTier,
    dispose() {
      stemGeo.dispose();
      headGeo.dispose();
      grassGeo.dispose();
      wildflowerGeo.dispose();
      stemMat.dispose();
      headMat.dispose();
      grassMat.dispose();
      wildflowerMat.dispose();
    },
  };
}
