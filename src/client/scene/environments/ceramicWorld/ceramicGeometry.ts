import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ResourceScope } from '../../framework/ResourceScope';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';
import { CeramicMaterialLibrary } from './ceramicMaterials';

/**
 * Shared Curved Vietnamese Ceramic Roof Surface (Single Source of Truth):
 * Includes yin-yang tiled roof shell, dark timber under-eaves rafters, carved corner
 * brackets, four curved dragon-spine corner ridges, and an ornate lotus-bud finial.
 */
export function buildCurvedCeramicPavilionRoof(
  scope: ResourceScope,
  width: number,
  depth: number,
  height: number,
  roofMat: THREE.Material,
  ridgeMat: THREE.Material,
  finialMat: THREE.Material,
  timberMat?: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const segU = 16;
  const segV = 16;
  const topGeo = scope.trackGeometry(new THREE.BufferGeometry());
  const topPositions: number[] = [];
  const topUvs: number[] = [];
  const topIndices: number[] = [];

  const soffitGeo = scope.trackGeometry(new THREE.BufferGeometry());
  const soffitPositions: number[] = [];
  const soffitUvs: number[] = [];
  const soffitIndices: number[] = [];

  const surfaceY = (nx: number, nz: number): number => {
    const r = Math.max(Math.abs(nx), Math.abs(nz));
    const dome = Math.pow(1 - r, 1.38) * height;
    const cornerFlare = Math.pow(Math.abs(nx) * Math.abs(nz), 1.6) * height * 0.42;
    return dome + cornerFlare;
  };

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const nz = v * 2 - 1;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const nx = u * 2 - 1;
      const px = nx * (width * 0.5);
      const py = surfaceY(nx, nz);
      const pz = nz * (depth * 0.5);
      topPositions.push(px, py, pz);
      topUvs.push(u * 2.5, v * 2.5);

      // Cleanly offset dark timber under-eaves soffit shell (zero z-fighting & crisp normals!)
      soffitPositions.push(px * 0.985, py - 0.14, pz * 0.985);
      soffitUvs.push(u * 2.0, v * 2.0);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      topIndices.push(a, c, b, b, c, d);
      soffitIndices.push(a, b, c, b, d, c);
    }
  }

  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPositions, 3));
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUvs, 2));
  topGeo.setIndex(topIndices);
  topGeo.computeVertexNormals();

  soffitGeo.setAttribute('position', new THREE.Float32BufferAttribute(soffitPositions, 3));
  soffitGeo.setAttribute('uv', new THREE.Float32BufferAttribute(soffitUvs, 2));
  soffitGeo.setIndex(soffitIndices);
  soffitGeo.computeVertexNormals();

  const roofMesh = new THREE.Mesh(topGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Under-eave carved timber ceiling soffit & exposed rafter beams (dau cung)
  const wood = timberMat ?? ridgeMat;
  const soffitMesh = new THREE.Mesh(soffitGeo, wood);
  group.add(soffitMesh);

  const collar = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(width * 0.78, 0.24, depth * 0.78)),
    wood,
  );
  collar.position.y = -0.06;
  group.add(collar);

  const beamCount = 5;
  for (let i = 0; i < beamCount; i++) {
    const t = -0.38 + (i / (beamCount - 1)) * 0.76;
    const rafterX = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(width * 0.94, 0.12, 0.14)),
      wood,
    );
    rafterX.position.set(0, -0.04, t * depth);
    group.add(rafterX);

    const rafterZ = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(0.14, 0.12, depth * 0.94)),
      wood,
    );
    rafterZ.position.set(t * width, -0.04, 0);
    group.add(rafterZ);
  }

  // Four diagonal corner ceramic ridges sampled from exact same surfaceY(nx, nz)
  const diagDirs: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [sx, sz] of diagDirs) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const nx = sx * t;
      const nz = sz * t;
      pts.push(new THREE.Vector3(nx * width * 0.5, surfaceY(nx, nz) + 0.06, nz * depth * 0.5));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const ridgeGeo = scope.trackGeometry(new THREE.TubeGeometry(curve, 14, 0.1, 8, false));
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.castShadow = true;
    group.add(ridge);
  }

  // Sculpted tiered lotus-bud finial anchored cleanly at apex
  const apexY = surfaceY(0, 0) - 0.05;
  const finialProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.36, 0.06),
    new THREE.Vector2(0.2, 0.28),
    new THREE.Vector2(0.3, 0.58),
    new THREE.Vector2(0.15, 0.92),
    new THREE.Vector2(0.01, 1.26),
  ];
  const finial = new THREE.Mesh(
    scope.trackGeometry(new THREE.LatheGeometry(finialProfile, 18)),
    finialMat,
  );
  finial.position.y = apexY;
  group.add(finial);

  return group;
}

export type CeramicVesselKind =
  | 'ty-ba'
  | 'chum'
  | 'candle-stand'
  | 'buk'
  | 'kendi'
  | 'incense'
  | 'gourd-ewer'
  | 'charger-plate'
  | 'octagonal-jar'
  | 'temple-urn'
  | 'phoenix-pitcher'
  | 'lotus-tower';

/**
 * Natural unit heights (in meters at scale = 1.0) for each of the 12 Vietnamese vessel silhouettes.
 */
export const VESSEL_UNIT_HEIGHT: Record<CeramicVesselKind, number> = {
  'ty-ba': 2.86,
  'chum': 2.28,
  'candle-stand': 3.16,
  'buk': 2.18,
  'kendi': 2.10,
  'incense': 2.02,
  'gourd-ewer': 2.86,
  'charger-plate': 2.60,
  'octagonal-jar': 2.94,
  'temple-urn': 3.30,
  'phoenix-pitcher': 2.84,
  'lotus-tower': 3.46,
};

/**
 * Conservative unit maximum horizontal radius (in meters at scale = 1.0, including spouts,
 * handles, lugs, and easel stands) used alongside exact geometry measurement for 0-overlap placement.
 */
export const VESSEL_UNIT_RADIUS: Record<CeramicVesselKind, number> = {
  'ty-ba': 0.98,
  'chum': 1.02,
  'candle-stand': 0.76,
  'buk': 0.84,
  'kendi': 1.24,
  'incense': 1.12,
  'gourd-ewer': 1.18,
  'charger-plate': 1.26,
  'octagonal-jar': 0.94,
  'temple-urn': 1.02,
  'phoenix-pitcher': 1.16,
  'lotus-tower': 0.92,
};

function normalizeGeoForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  raw.dispose();
  return g;
}

/**
 * Smoothly interpolates ceramic wall profile segments using Catmull-Rom spline sampling
 * while preserving crisp foot-ring steps and rolled mouth rims.
 */
function sampleSplineSegment(pts: [number, number][], samples: number): THREE.Vector2[] {
  if (pts.length <= 2) {
    return pts.map(([r, y]) => new THREE.Vector2(Math.max(0.005, r), y));
  }
  const curve = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y)));
  const out = curve.getPoints(samples);
  for (let i = 0; i < out.length; i++) {
    if (out[i].x < 0.005) out[i].x = 0.005;
  }
  return out;
}

/**
 * Normalizes LatheGeometry UVs strictly across [0..1] vertically based on world Y
 * so seamless ceramic glaze wraps map cleanly from foot ring to crown without stretching.
 */
function createCleanLathe(
  profile: THREE.Vector2[],
  radialSegs: number,
  flatFaceted = false,
): THREE.BufferGeometry {
  const effectiveSegs = isMobileOrTabletDevice()
    ? Math.max(10, Math.round(radialSegs * 0.5))
    : radialSegs;
  const geo = new THREE.LatheGeometry(profile, effectiveSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    uv.setY(i, THREE.MathUtils.clamp((pos.getY(i) - minY) / spanY, 0, 1));
  }
  uv.needsUpdate = true;
  if (flatFaceted) {
    const nonIdx = geo.toNonIndexed();
    geo.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a clean multi-group BufferGeometry (bottom pivot y = 0):
 *  - Material Group 0: Glazed ceramic / terracotta vessel body (with seamless cylindrical UVs)
 *  - Material Group 1: Contrasting bronze / ironwood / stoneware trim, foot rings, collars,
 *    sculpted handles, curved spouts, cabriole tripod legs, lotus finials, and charger easels.
 *
 * Supports both InstancedMesh multi-material rendering `[bodyMat, accentMat]` AND hero vessels!
 */
export function buildMergedCeramicVesselGeometry(
  scope: ResourceScope,
  kind: CeramicVesselKind,
): THREE.BufferGeometry {
  const bodyParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  const addBody = (raw: THREE.BufferGeometry) => bodyParts.push(normalizeGeoForMerge(raw));
  const addAccent = (raw: THREE.BufferGeometry) => accentParts.push(normalizeGeoForMerge(raw));

  const addRing = (radius: number, tube: number, y: number, radialSegs = 32, target: 'body' | 'accent' = 'accent') => {
    const ring = new THREE.TorusGeometry(radius, tube, 10, radialSegs);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, y, 0);
    if (target === 'body') addBody(ring);
    else addAccent(ring);
  };

  const addTube = (points: THREE.Vector3[], radius: number, tubularSegs = 18, radialSegs = 10) => {
    const curve = new THREE.CatmullRomCurve3(points);
    addAccent(new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false));
  };

  const addLotusFinial = (baseY: number, scale = 1.0) => {
    const fPts: [number, number][] = [
      [0.01, baseY],
      [0.22 * scale, baseY + 0.03 * scale],
      [0.14 * scale, baseY + 0.12 * scale],
      [0.20 * scale, baseY + 0.24 * scale],
      [0.11 * scale, baseY + 0.38 * scale],
      [0.01, baseY + 0.48 * scale],
    ];
    addAccent(createCleanLathe(sampleSplineSegment(fPts, 18), 24));
  };

  if (kind === 'charger-plate') {
    // --- MONUMENTAL CEREMONIAL CHARGER PLATE ON CARVED CURVED IRONWOOD EASEL ---
    // Carved splayed easel side frames (left & right) with rear brace & front cradle hook
    for (const side of [-1, 1]) {
      const sx = side * 0.56;
      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 0.05, 0.46),
        new THREE.Vector3(sx, 0.24, 0.24),
        new THREE.Vector3(sx, 0.68, -0.02),
        new THREE.Vector3(sx, 1.32, -0.26),
      ]);
      addAccent(new THREE.TubeGeometry(legCurve, 16, 0.068, 10, false));

      // Rear stabilizing easel strut
      const rearStrut = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 0.05, -0.48),
        new THREE.Vector3(sx, 0.48, -0.34),
        new THREE.Vector3(sx, 1.18, -0.22),
      ]);
      addAccent(new THREE.TubeGeometry(rearStrut, 12, 0.055, 8, false));

      // Carved front upturned lip hook cradling the dish rim
      const hookCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 0.24, 0.24),
        new THREE.Vector3(sx, 0.29, 0.48),
        new THREE.Vector3(sx, 0.46, 0.52),
      ]);
      addAccent(new THREE.TubeGeometry(hookCurve, 10, 0.05, 8, false));

      // Grounded foot pad
      const pad = new THREE.CylinderGeometry(0.095, 0.115, 0.08, 10);
      pad.translate(sx, 0.04, 0.46);
      addAccent(pad);
      const rearPad = new THREE.CylinderGeometry(0.085, 0.105, 0.08, 10);
      rearPad.translate(sx, 0.04, -0.48);
      addAccent(rearPad);
    }

    // Two mortised horizontal carved crossbeams uniting the easel
    const lowBar = new THREE.BoxGeometry(1.36, 0.11, 0.16);
    lowBar.translate(0, 0.28, -0.04);
    addAccent(lowBar);
    const highBar = new THREE.BoxGeometry(1.26, 0.10, 0.14);
    highBar.translate(0, 0.94, -0.18);
    addAccent(highBar);

    // Double-sided cavetto porcelain charger plate with stepped back foot-ring & flared foliate lip
    const dishProfile = [
      new THREE.Vector2(0.008, 0.02),
      new THREE.Vector2(0.56, 0.02),
      new THREE.Vector2(0.60, 0.0), // back stoneware foot-ring
      new THREE.Vector2(0.64, 0.04),
      ...sampleSplineSegment(
        [
          [0.64, 0.04],
          [0.92, 0.12],
          [1.12, 0.23],
          [1.20, 0.30],
        ],
        12,
      ),
      new THREE.Vector2(1.19, 0.34),
      ...sampleSplineSegment(
        [
          [1.16, 0.33],
          [0.98, 0.23],
          [0.68, 0.14],
          [0.28, 0.12],
          [0.008, 0.12],
        ],
        14,
      ),
    ];
    const plate = createCleanLathe(dishProfile, 36);
    // Remap charger dish UVs planarly across the front face so cobalt/polychrome floral medallions display richly!
    const pPos = plate.attributes.position as THREE.BufferAttribute;
    const pUv = plate.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i);
      const pz = pPos.getZ(i);
      pUv.setXY(i, px / 2.4 + 0.5, pz / 2.4 + 0.5);
    }
    pUv.needsUpdate = true;

    const tiltX = Math.PI * 0.44;
    plate.rotateX(tiltX);
    plate.translate(0, 1.40, 0.08);
    addBody(plate);

    // Gilded bronze beaded rim framing the monumental plate
    const rim = new THREE.TorusGeometry(1.195, 0.036, 10, 36);
    rim.rotateX(tiltX - Math.PI * 0.5);
    rim.translate(0, 1.44, 0.39);
    addAccent(rim);
  } else if (kind === 'ty-ba') {
    // --- BÌNH TỲ BÀ (Chu Đậu Pear-Shaped Royal Vase with Rolled Lip & Twin Cloud Lugs) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.45, 0.0),
      new THREE.Vector2(0.47, 0.09),
      new THREE.Vector2(0.42, 0.16),
      ...sampleSplineSegment(
        [
          [0.42, 0.16],
          [0.68, 0.54],
          [0.85, 1.04],
          [0.77, 1.46],
          [0.48, 1.84],
          [0.24, 2.18],
          [0.24, 2.52],
          [0.45, 2.82],
        ],
        34,
      ),
      // Thick rolled mouth lip turning inward into dark throat
      new THREE.Vector2(0.42, 2.86),
      new THREE.Vector2(0.36, 2.84),
      new THREE.Vector2(0.21, 2.50),
      new THREE.Vector2(0.18, 2.18),
    ];
    addBody(createCleanLathe(profile, 36));
    addRing(0.46, 0.036, 0.045, 36, 'accent'); // Stepped stoneware foot ring
    addRing(0.47, 0.028, 1.86, 36, 'accent'); // Shoulder relief collar
    addRing(0.25, 0.024, 2.22, 32, 'accent'); // Neck lotus band
    addRing(0.44, 0.022, 2.84, 36, 'accent'); // Gilded lip rim

    // Twin sculpted cloud-scroll shoulder lugs
    for (const side of [-1, 1]) {
      addTube(
        [
          new THREE.Vector3(side * 0.36, 2.04, 0),
          new THREE.Vector3(side * 0.64, 2.12, 0),
          new THREE.Vector3(side * 0.68, 1.86, 0),
          new THREE.Vector3(side * 0.56, 1.72, 0),
        ],
        0.044,
        14,
        8,
      );
    }
  } else if (kind === 'chum') {
    // --- CHUM SÀNH (Phù Lãng / Bát Tràng Broad-Shouldered Jar with 4 Embossed Loop Lugs) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.54, 0.0),
      new THREE.Vector2(0.58, 0.11),
      ...sampleSplineSegment(
        [
          [0.58, 0.11],
          [0.78, 0.48],
          [0.95, 1.06],
          [0.92, 1.56],
          [0.70, 1.94],
          [0.64, 2.06],
          [0.74, 2.20],
        ],
        30,
      ),
      // Heavy rolled stoneware rim + recessed throat
      new THREE.Vector2(0.71, 2.28),
      new THREE.Vector2(0.62, 2.26),
      new THREE.Vector2(0.56, 2.02),
      new THREE.Vector2(0.52, 1.74),
    ];
    addBody(createCleanLathe(profile, 36));
    addRing(0.56, 0.04, 0.05, 36, 'accent');
    addRing(0.93, 0.026, 1.48, 36, 'accent'); // Wheel-thrown shoulder cord rib
    addRing(0.76, 0.028, 1.88, 36, 'accent');
    addRing(0.72, 0.032, 2.24, 36, 'accent');

    // 4 Authentic hand-pressed shoulder loop lugs (tai chum)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      addTube(
        [
          new THREE.Vector3(ca * 0.72, 1.94, sa * 0.72),
          new THREE.Vector3(ca * 0.96, 1.86, sa * 0.96),
          new THREE.Vector3(ca * 0.98, 1.66, sa * 0.98),
          new THREE.Vector3(ca * 0.86, 1.58, sa * 0.86),
        ],
        0.046,
        12,
        8,
      );
    }
  } else if (kind === 'candle-stand') {
    // --- CHÂN ĐÈN CỔ (Imperial Multi-Tiered Altar Candle Stand with Drip Saucer) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.72, 0.0),
      new THREE.Vector2(0.72, 0.12),
      new THREE.Vector2(0.64, 0.20),
      ...sampleSplineSegment(
        [
          [0.64, 0.20],
          [0.54, 0.44],
          [0.66, 0.86],
          [0.52, 1.18],
          [0.30, 1.38],
        ],
        18,
      ),
      // Central waisted lotus flange
      new THREE.Vector2(0.48, 1.54),
      new THREE.Vector2(0.46, 1.62),
      ...sampleSplineSegment(
        [
          [0.32, 1.72],
          [0.24, 1.96],
          [0.44, 2.18],
          [0.64, 2.34], // Wide wax drip-catcher saucer
        ],
        14,
      ),
      new THREE.Vector2(0.62, 2.40),
      new THREE.Vector2(0.38, 2.32),
      ...sampleSplineSegment(
        [
          [0.32, 2.44],
          [0.22, 2.82],
          [0.44, 3.08],
        ],
        12,
      ),
      new THREE.Vector2(0.42, 3.16),
      new THREE.Vector2(0.32, 3.14),
      new THREE.Vector2(0.20, 2.86),
    ];
    addBody(createCleanLathe(profile, 36));
    addRing(0.72, 0.036, 0.06, 36, 'accent');
    addRing(0.48, 0.032, 1.58, 36, 'accent');
    addRing(0.64, 0.028, 2.37, 36, 'accent');
    addRing(0.43, 0.026, 3.12, 36, 'accent');

    // Bronze candle spike nestled inside upper cup
    const spike = new THREE.ConeGeometry(0.055, 0.34, 12);
    spike.translate(0, 3.08, 0);
    addAccent(spike);
  } else if (kind === 'buk') {
    // --- BÌNH BÀU TRÚC / CHÕ CHĂM (Hand-Built Cham Terracotta Vessel with Embossed Rim) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.46, 0.08),
      ...sampleSplineSegment(
        [
          [0.46, 0.08],
          [0.74, 0.44],
          [0.80, 1.02],
          [0.64, 1.48],
          [0.36, 1.84],
          [0.52, 2.12],
        ],
        28,
      ),
      new THREE.Vector2(0.48, 2.18),
      new THREE.Vector2(0.40, 2.14),
      new THREE.Vector2(0.30, 1.82),
    ];
    addBody(createCleanLathe(profile, 36));
    addRing(0.45, 0.036, 0.04, 36, 'accent');
    addRing(0.76, 0.028, 1.24, 36, 'accent'); // Hand-combed Cham belly cordon
    addRing(0.42, 0.03, 1.78, 36, 'accent'); // Carved neck band
    addRing(0.50, 0.026, 2.15, 36, 'accent');
  } else if (kind === 'kendi') {
    // --- BÌNH KENDI VÒI BẦU (Chu Đậu Ceremonial Spouted Vessel with Rotated Mammiform Spout) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.44, 0.0),
      new THREE.Vector2(0.46, 0.10),
      ...sampleSplineSegment(
        [
          [0.46, 0.10],
          [0.74, 0.44],
          [0.79, 0.80],
          [0.62, 1.12],
          [0.24, 1.34],
          [0.22, 1.76],
          [0.44, 1.92], // Iconic broad flanged kendi disc mouth
        ],
        28,
      ),
      new THREE.Vector2(0.42, 2.02),
      new THREE.Vector2(0.26, 2.08),
      new THREE.Vector2(0.18, 2.02),
      new THREE.Vector2(0.17, 1.66),
    ];
    addBody(createCleanLathe(profile, 36));
    addRing(0.45, 0.036, 0.05, 36, 'accent');
    addRing(0.28, 0.026, 1.36, 32, 'accent');
    addRing(0.43, 0.026, 1.97, 36, 'accent');

    // Authentic sculpted mammiform kendi spout (rotated LatheGeometry, NOT a crude cone!)
    const spoutProfile = sampleSplineSegment(
      [
        [0.24, 0.0],
        [0.26, 0.16],
        [0.21, 0.34],
        [0.10, 0.52],
        [0.085, 0.72],
        [0.06, 0.74],
        [0.05, 0.56],
      ],
      16,
    );
    const spout = createCleanLathe(spoutProfile, 24);
    spout.rotateZ(-Math.PI * 0.33);
    spout.translate(0.58, 0.74, 0);
    addBody(spout);

    // Gilded collar where spout meets belly & tip ferrule
    const spoutRim = new THREE.TorusGeometry(0.082, 0.018, 8, 20);
    spoutRim.rotateY(Math.PI * 0.5);
    spoutRim.rotateZ(-Math.PI * 0.33);
    spoutRim.translate(1.16, 1.12, 0);
    addAccent(spoutRim);
  } else if (kind === 'incense') {
    // --- LƯ HƯƠNG TAM TÚC (Imperial Tripod Incense Censer on Pedestal Ring with Cloud Ears) ---
    // Carved grounded circular pedestal ring (y = 0..0.15)
    const baseRing = createCleanLathe(
      [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.76, 0.0),
        new THREE.Vector2(0.78, 0.08),
        new THREE.Vector2(0.70, 0.15),
        new THREE.Vector2(0.56, 0.15),
        new THREE.Vector2(0.54, 0.06),
        new THREE.Vector2(0.01, 0.06),
      ],
      36,
    );
    addAccent(baseRing);

    // 3 Sculpted curved cabriole tripod legs (chân quỳ tam túc) supporting the cauldron
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI * 0.5;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      addTube(
        [
          new THREE.Vector3(ca * 0.64, 0.11, sa * 0.64),
          new THREE.Vector3(ca * 0.74, 0.36, sa * 0.74),
          new THREE.Vector3(ca * 0.60, 0.64, sa * 0.60),
          new THREE.Vector3(ca * 0.44, 0.84, sa * 0.44),
        ],
        0.095,
        14,
        10,
      );
      // Paw foot boss
      const paw = new THREE.SphereGeometry(0.11, 10, 8);
      paw.scale(1.15, 0.7, 1.15);
      paw.translate(ca * 0.65, 0.14, sa * 0.65);
      addAccent(paw);
    }

    // Broad ribbed cauldron body floating cleanly atop the 3 legs (y = 0.62 .. 1.98)
    const cauldronProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.64),
      ...sampleSplineSegment(
        [
          [0.01, 0.64],
          [0.44, 0.68],
          [0.78, 0.94],
          [0.85, 1.28],
          [0.76, 1.56],
          [0.86, 1.72],
        ],
        24,
      ),
      new THREE.Vector2(0.84, 1.80),
      new THREE.Vector2(0.72, 1.80),
      new THREE.Vector2(0.68, 1.46),
      new THREE.Vector2(0.01, 1.38),
    ];
    addBody(createCleanLathe(cauldronProfile, 36));
    addRing(0.84, 0.032, 1.32, 36, 'accent');
    addRing(0.77, 0.028, 1.56, 36, 'accent');
    addRing(0.85, 0.032, 1.76, 36, 'accent');

    // Twin iconic upright cloud-dragon ear handles (tai mây đỉnh hương)
    for (const side of [-1, 1]) {
      addTube(
        [
          new THREE.Vector3(side * 0.74, 1.74, 0),
          new THREE.Vector3(side * 1.02, 1.98, 0),
          new THREE.Vector3(side * 1.06, 1.54, 0),
          new THREE.Vector3(side * 0.96, 1.14, 0),
          new THREE.Vector3(side * 0.76, 1.02, 0),
        ],
        0.062,
        18,
        10,
      );
      const boss = new THREE.SphereGeometry(0.088, 10, 8);
      boss.translate(side * 1.02, 1.94, 0);
      addAccent(boss);
    }
  } else if (kind === 'gourd-ewer') {
    // --- BÌNH HỒ LÔ (Double-Gourd Ewer with Curved S-Spout, Scroll Handle & Lotus Stopper) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.46, 0.0),
      new THREE.Vector2(0.48, 0.10),
      ...sampleSplineSegment(
        [
          [0.48, 0.10],
          [0.78, 0.44],
          [0.84, 0.88],
          [0.64, 1.24],
          [0.37, 1.46], // Classic pinched gourd waist
          [0.60, 1.74],
          [0.64, 2.04],
          [0.44, 2.34],
          [0.21, 2.52],
          [0.27, 2.74],
        ],
        36,
      ),
      new THREE.Vector2(0.24, 2.80),
      new THREE.Vector2(0.18, 2.78),
      new THREE.Vector2(0.15, 2.48),
    ];
    addBody(createCleanLathe(profile, 36));
    addRing(0.47, 0.036, 0.05, 36, 'accent');
    addRing(0.38, 0.032, 1.46, 32, 'accent'); // Waist silk-cord molding
    addRing(0.25, 0.024, 2.76, 28, 'accent');
    addLotusFinial(2.58, 0.56);

    // Graceful curved S-neck pouring spout
    addTube(
      [
        new THREE.Vector3(0.68, 1.10, 0),
        new THREE.Vector3(0.98, 1.38, 0),
        new THREE.Vector3(1.00, 1.88, 0),
        new THREE.Vector3(1.13, 2.24, 0),
      ],
      0.062,
      18,
      10,
    );
    const nozzle = new THREE.TorusGeometry(0.068, 0.018, 8, 18);
    nozzle.rotateY(Math.PI * 0.5);
    nozzle.rotateZ(-0.45);
    nozzle.translate(1.13, 2.24, 0);
    addAccent(nozzle);

    // High-arch dragon scroll handle on opposite side
    addTube(
      [
        new THREE.Vector3(-0.56, 2.08, 0),
        new THREE.Vector3(-0.98, 2.18, 0),
        new THREE.Vector3(-1.08, 1.56, 0),
        new THREE.Vector3(-0.96, 0.98, 0),
        new THREE.Vector3(-0.76, 0.84, 0),
      ],
      0.06,
      20,
      10,
    );
  } else if (kind === 'octagonal-jar') {
    // --- BÌNH BÁT GIÁC CÓ NẮP (Crisp 8-Faceted Royal Lidded Jar with Raised Corner Ribs) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.58, 0.0),
      new THREE.Vector2(0.62, 0.14),
      new THREE.Vector2(0.78, 0.42),
      new THREE.Vector2(0.89, 1.06),
      new THREE.Vector2(0.85, 1.66),
      new THREE.Vector2(0.62, 2.04),
      new THREE.Vector2(0.70, 2.14), // Octagonal lid eave
      new THREE.Vector2(0.54, 2.40),
      new THREE.Vector2(0.24, 2.58),
      new THREE.Vector2(0.01, 2.62),
    ];
    addBody(createCleanLathe(profile, 8, true));
    addRing(0.60, 0.038, 0.07, 8, 'accent');
    addRing(0.68, 0.032, 2.14, 8, 'accent');
    addLotusFinial(2.54, 0.82);

    // 8 crisp vertical corner bead ribs accenting the octagonal geometry
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      addTube(
        [
          new THREE.Vector3(ca * 0.62, 0.14, sa * 0.62),
          new THREE.Vector3(ca * 0.78, 0.42, sa * 0.78),
          new THREE.Vector3(ca * 0.89, 1.06, sa * 0.89),
          new THREE.Vector3(ca * 0.85, 1.66, sa * 0.85),
          new THREE.Vector3(ca * 0.62, 2.04, sa * 0.62),
        ],
        0.022,
        14,
        6,
      );
    }
  } else if (kind === 'temple-urn') {
    // --- CHÓE ĐẠI HOÀNG GIA (Imperial Lidded Temple Urn with Lotus Crown) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.56, 0.0),
      new THREE.Vector2(0.60, 0.14),
      new THREE.Vector2(0.55, 0.24),
      ...sampleSplineSegment(
        [
          [0.55, 0.24],
          [0.88, 0.84],
          [0.98, 1.46],
          [0.86, 1.88],
          [0.64, 2.10],
        ],
        26,
      ),
      // Stepped royal dome lid
      new THREE.Vector2(0.75, 2.18),
      new THREE.Vector2(0.74, 2.26),
      ...sampleSplineSegment(
        [
          [0.74, 2.26],
          [0.56, 2.54],
          [0.32, 2.74],
          [0.18, 2.86],
        ],
        12,
      ),
      new THREE.Vector2(0.01, 2.88),
    ];
    addBody(createCleanLathe(profile, 36));
    addRing(0.58, 0.04, 0.07, 36, 'accent');
    addRing(0.95, 0.028, 1.62, 36, 'accent');
    addRing(0.75, 0.036, 2.22, 36, 'accent');
    addLotusFinial(2.82, 0.98);
  } else if (kind === 'phoenix-pitcher') {
    // --- ẤM ĐẦU PHƯỢNG (Tall Slender Royal Phoenix Ewer with Flared Crown & Arched Handle) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.48, 0.0),
      new THREE.Vector2(0.50, 0.10),
      new THREE.Vector2(0.43, 0.22),
      ...sampleSplineSegment(
        [
          [0.43, 0.22],
          [0.75, 0.78],
          [0.72, 1.38],
          [0.36, 1.86],
          [0.24, 2.34],
          [0.46, 2.66],
        ],
        32,
      ),
      new THREE.Vector2(0.42, 2.74),
      new THREE.Vector2(0.32, 2.70),
      new THREE.Vector2(0.20, 2.36),
    ];
    addBody(createCleanLathe(profile, 36));
    addRing(0.49, 0.036, 0.05, 36, 'accent');
    addRing(0.37, 0.028, 1.88, 32, 'accent');
    addRing(0.26, 0.024, 2.34, 28, 'accent');
    addRing(0.44, 0.024, 2.70, 32, 'accent');
    addLotusFinial(2.50, 0.68);

    // Sweeping phoenix-neck pouring spout
    addTube(
      [
        new THREE.Vector3(0.62, 1.24, 0),
        new THREE.Vector3(0.96, 1.56, 0),
        new THREE.Vector3(0.98, 2.08, 0),
        new THREE.Vector3(1.11, 2.44, 0),
      ],
      0.058,
      18,
      10,
    );

    // Arched phoenix-tail ribbon handle
    addTube(
      [
        new THREE.Vector3(-0.34, 2.46, 0),
        new THREE.Vector3(-0.92, 2.52, 0),
        new THREE.Vector3(-1.05, 1.72, 0),
        new THREE.Vector3(-0.94, 1.04, 0),
        new THREE.Vector3(-0.68, 0.88, 0),
      ],
      0.056,
      20,
      10,
    );
  } else {
    // --- THÁP SEN GỐM (Multi-Tier Ceramic Lotus Stupa Monument with Upturned Eaves) ---
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.84, 0.0),
      new THREE.Vector2(0.86, 0.14),
      new THREE.Vector2(0.72, 0.24),
      new THREE.Vector2(0.66, 0.46),
      // Tier 1 upturned lotus eave
      new THREE.Vector2(0.88, 0.62),
      new THREE.Vector2(0.84, 0.70),
      new THREE.Vector2(0.56, 0.84),
      new THREE.Vector2(0.54, 1.12),
      // Tier 2 upturned lotus eave
      new THREE.Vector2(0.74, 1.28),
      new THREE.Vector2(0.70, 1.35),
      new THREE.Vector2(0.44, 1.48),
      new THREE.Vector2(0.42, 1.74),
      // Tier 3 upturned lotus eave
      new THREE.Vector2(0.60, 1.90),
      new THREE.Vector2(0.56, 1.96),
      new THREE.Vector2(0.32, 2.10),
      new THREE.Vector2(0.30, 2.34),
      // Tier 4 crown eave
      new THREE.Vector2(0.44, 2.48),
      new THREE.Vector2(0.40, 2.54),
      new THREE.Vector2(0.18, 2.72),
      new THREE.Vector2(0.01, 2.76),
    ];
    addBody(createCleanLathe(profile, 8, true));
    addRing(0.85, 0.04, 0.08, 8, 'accent');
    addRing(0.86, 0.028, 0.65, 8, 'accent');
    addRing(0.72, 0.026, 1.31, 8, 'accent');
    addRing(0.58, 0.024, 1.93, 8, 'accent');
    addRing(0.42, 0.022, 2.51, 8, 'accent');
    addLotusFinial(2.74, 1.48);
  }

  const mergedBody = bodyParts.length > 0 ? mergeGeometries(bodyParts, false) : null;
  const mergedAccent = accentParts.length > 0 ? mergeGeometries(accentParts, false) : null;
  for (const p of bodyParts) p.dispose();
  for (const p of accentParts) p.dispose();

  if (mergedBody && mergedAccent) {
    const dual = mergeGeometries([mergedBody, mergedAccent], true);
    mergedBody.dispose();
    mergedAccent.dispose();
    if (dual) {
      dual.computeBoundingBox();
      dual.computeBoundingSphere();
      return scope.trackGeometry(dual);
    }
  }

  const fallback = mergedBody ?? mergedAccent ?? new THREE.CylinderGeometry(0.6, 0.5, 2.5, 24);
  fallback.computeBoundingBox();
  fallback.computeBoundingSphere();
  return scope.trackGeometry(fallback);
}

/**
 * Computes the exact worst-case horizontal bounding radius (in meters at scale = 1.0)
 * across all vertices of a vessel geometry so collision spacing is 100% mathematically sound
 * under any Y rotation.
 */
export function measureVesselUnitHorizontalRadius(geo: THREE.BufferGeometry): number {
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (!pos) return 1.0;
  let maxR2 = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r2 = x * x + z * z;
    if (r2 > maxR2) maxR2 = r2;
  }
  return Math.sqrt(maxR2);
}

/**
 * High-Detail 12-Silhouette Vietnamese Ceramic Vessel Generator (bottom pivot y = 0).
 * Uses the exact same upgraded dual-material geometry (Group 0 = glazed body, Group 1 = trim/appendages).
 */
export function buildCeramicVessel(
  scope: ResourceScope,
  kind: CeramicVesselKind,
  scale: number,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const geo = buildMergedCeramicVesselGeometry(scope, kind);
  const mesh = new THREE.Mesh(geo, [bodyMat, accentMat]);
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}


/**
 * Photorealistic Vietnamese Botanical Trees & Desert Flora (ZERO cartoon blob spheres!):
 * Uses curved branching bark trunks + layered crossed alpha-cutout botanical frond cards.
 */
export function buildStylizedTree(
  scope: ResourceScope,
  style: 'willow' | 'banyan' | 'bamboo' | 'cactus',
  scale: number,
  mats: CeramicMaterialLibrary,
  potMat?: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();

  if (style === 'cactus') {
    // Ribbed multi-arm Ninh Thuan desert cactus with vertical flutes & sandstone rocks
    const ribGeo = scope.trackGeometry(new THREE.CylinderGeometry(0.24 * scale, 0.31 * scale, 2.9 * scale, 14, 1));
    const rPos = ribGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const ang = Math.atan2(rPos.getZ(i), rPos.getX(i));
      const flute = 1.0 + Math.cos(ang * 7.0) * 0.1;
      rPos.setX(i, rPos.getX(i) * flute);
      rPos.setZ(i, rPos.getZ(i) * flute);
    }
    ribGeo.computeVertexNormals();
    const main = new THREE.Mesh(ribGeo, mats.cactusGreen);
    main.position.y = 1.42 * scale;
    main.castShadow = true;
    group.add(main);

    const topCap = new THREE.Mesh(
      scope.trackGeometry(new THREE.SphereGeometry(0.24 * scale, 12, 10)),
      mats.cactusGreen,
    );
    topCap.position.y = 2.85 * scale;
    group.add(topCap);

    for (const [side, hOff, len] of [
      [-1, 1.32, 1.15],
      [1, 1.72, 0.92],
    ] as const) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.16 * scale, hOff * scale, 0),
        new THREE.Vector3(side * 0.56 * scale, (hOff + 0.08) * scale, 0),
        new THREE.Vector3(side * 0.6 * scale, (hOff + len) * scale, 0),
      ]);
      const arm = new THREE.Mesh(
        scope.trackGeometry(new THREE.TubeGeometry(curve, 12, 0.15 * scale, 10, false)),
        mats.cactusGreen,
      );
      arm.castShadow = true;
      group.add(arm);

      const cap = new THREE.Mesh(
        scope.trackGeometry(new THREE.SphereGeometry(0.15 * scale, 10, 8)),
        mats.cactusGreen,
      );
      cap.position.set(side * 0.6 * scale, (hOff + len) * scale, 0);
      group.add(cap);
    }

    if (potMat) {
      const basePot = buildCeramicVessel(scope, 'buk', 0.42 * scale, potMat, mats.bauTrucSandstone);
      group.add(basePot);
    }
    return group;
  }

  if (style === 'bamboo') {
    const culms: [number, number, number, number][] = [
      [0, 0, 5.4, 0.06],
      [0.38, 0.26, 4.7, -0.09],
      [-0.32, 0.3, 4.2, 0.08],
      [0.18, -0.36, 4.9, -0.05],
      [-0.24, -0.22, 3.8, 0.1],
    ];
    const leafCardGeo = scope.trackGeometry(new THREE.PlaneGeometry(1.75 * scale, 1.55 * scale));
    for (const [ox, oz, h, lean] of culms) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ox * scale, 0, oz * scale),
        new THREE.Vector3((ox + lean * 1.4) * scale, h * 0.55 * scale, oz * scale),
        new THREE.Vector3((ox + lean * 3.8) * scale, h * scale, (oz + lean * 1.5) * scale),
      ]);
      const stalk = new THREE.Mesh(
        scope.trackGeometry(new THREE.TubeGeometry(curve, 10, 0.075 * scale, 8, false)),
        mats.foliageJade,
      );
      stalk.castShadow = true;
      group.add(stalk);

      // Crossed alpha-cutout wispy bamboo leaf sprays at upper nodes
      for (let tier = 0; tier < 3; tier++) {
        const pt = curve.getPoint(0.62 + tier * 0.17);
        for (let k = 0; k < 2; k++) {
          const card = new THREE.Mesh(leafCardGeo, mats.foliageBambooMat);
          card.position.copy(pt);
          card.rotation.y = tier * 1.1 + k * (Math.PI * 0.5);
          card.rotation.x = 0.22;
          group.add(card);
        }
      }
    }
    return group;
  }

  // Organic curved branching trunk + root flare (willow / banyan)
  const isWillow = style === 'willow';
  const trunkH = (isWillow ? 3.5 : 3.9) * scale;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.22 * scale, trunkH * 0.45, 0.12 * scale),
    new THREE.Vector3(-0.08 * scale, trunkH * 0.92, -0.08 * scale),
  ]);
  const trunk = new THREE.Mesh(
    scope.trackGeometry(new THREE.TubeGeometry(trunkCurve, 10, 0.26 * scale, 10, false)),
    mats.barkMat,
  );
  trunk.castShadow = true;
  group.add(trunk);

  // Flared root buttresses gripping the earth
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.4;
    const root = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(0.11 * scale, 0.22 * scale, 0.95 * scale, 7)),
      mats.barkMat,
    );
    root.position.set(Math.cos(a) * 0.26 * scale, 0.35 * scale, Math.sin(a) * 0.26 * scale);
    root.rotation.z = -Math.cos(a) * 0.42;
    root.rotation.x = Math.sin(a) * 0.42;
    group.add(root);
  }

  // Spreading wooden boughs + layered crossed alpha-cutout botanical foliage clusters
  const topOrigin = trunkCurve.getPoint(0.92);
  const branchCount = 5;
  const leafMat = isWillow ? mats.foliageWillowMat : mats.foliageBanyanMat;
  const frondGeo = scope.trackGeometry(
    new THREE.PlaneGeometry((isWillow ? 2.4 : 2.85) * scale, (isWillow ? 3.2 : 2.45) * scale),
  );

  for (let b = 0; b < branchCount; b++) {
    const ang = (b / branchCount) * Math.PI * 2 + 0.3;
    const reach = (isWillow ? 2.1 : 2.35) * scale;
    const endPt = new THREE.Vector3(
      topOrigin.x + Math.cos(ang) * reach,
      topOrigin.y + (isWillow ? 0.55 : 0.95) * scale,
      topOrigin.z + Math.sin(ang) * reach,
    );
    const bCurve = new THREE.CatmullRomCurve3([
      topOrigin,
      topOrigin.clone().lerp(endPt, 0.55).add(new THREE.Vector3(0, 0.45 * scale, 0)),
      endPt,
    ]);
    const limb = new THREE.Mesh(
      scope.trackGeometry(new THREE.TubeGeometry(bCurve, 8, 0.11 * scale, 7, false)),
      mats.barkMat,
    );
    limb.castShadow = true;
    group.add(limb);

    // 3 crossed leaf cards per branch tip for lush volumetric foliage from every angle
    for (let c = 0; c < 3; c++) {
      const card = new THREE.Mesh(frondGeo, leafMat);
      card.position.copy(endPt);
      if (isWillow) {
        card.position.y -= (0.62 + (c % 2) * 0.26) * scale;
        card.scale.setScalar(0.86 + (b % 3) * 0.14);
      }
      card.rotation.y = ang + (c * Math.PI) / 3;
      card.rotation.x = isWillow ? 0.2 : (c - 1) * 0.26;
      card.castShadow = true;
      group.add(card);
    }
  }

  // Crown apex leaf cards
  for (let c = 0; c < 3; c++) {
    const crown = new THREE.Mesh(frondGeo, leafMat);
    crown.position.set(topOrigin.x, topOrigin.y + (isWillow ? 0.48 : 1.25) * scale, topOrigin.z);
    crown.rotation.y = (c * Math.PI) / 3 + 0.4;
    crown.rotation.x = isWillow ? 0.22 : 0.22;
    group.add(crown);
  }

  if (potMat) {
    const planter = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(1.05 * scale, 0.82 * scale, 0.72 * scale, 18)),
      potMat,
    );
    planter.position.y = 0.35 * scale;
    planter.castShadow = true;
    planter.receiveShadow = true;
    group.add(planter);
  }

  // Soft grounded ambient occlusion shadow pool beneath every tree canopy
  const shadowPool = new THREE.Mesh(
    scope.trackGeometry(new THREE.CircleGeometry(2.65 * scale, 20)),
    mats.contactShadowMat,
  );
  shadowPool.rotation.x = -Math.PI / 2;
  shadowPool.position.y = 0.04;
  group.add(shadowPool);

  return group;
}

/**
 * Multi-part weathered wooden Vietnamese ceramic cargo junk / sampan anchored at y = 0.
 */
export function buildCeramicCargoBoat(
  scope: ResourceScope,
  length: number,
  hullMat: THREE.Material,
  cargoMat: THREE.Material,
  sailMat: THREE.Material,
  accentMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();

  const hullShape = new THREE.Shape();
  hullShape.moveTo(-length * 0.5, 0);
  hullShape.quadraticCurveTo(0, -length * 0.24, length * 0.5, 0);
  hullShape.quadraticCurveTo(0, length * 0.24, -length * 0.5, 0);
  const hullGeo = scope.trackGeometry(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.74,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 3,
    }),
  );
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.56;
  hull.castShadow = true;
  group.add(hull);

  // Curved woven bamboo cabin awning on stern
  const awning = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.95, 0.95, 1.8, 12, 1, true, 0, Math.PI)),
    accentMat,
  );
  awning.rotation.z = Math.PI / 2;
  awning.rotation.y = Math.PI / 2;
  awning.position.set(-length * 0.22, 0.58, 0);
  group.add(awning);

  for (let i = 0; i <= 1; i++) {
    const jar = buildCeramicVessel(scope, 'chum', 0.36, cargoMat, accentMat);
    jar.position.set(0.6 + i * 0.85, 0.48, (i % 2 === 0 ? 1 : -1) * 0.22);
    group.add(jar);
  }

  const mast = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.075, 0.11, 4.6, 10)),
    hullMat,
  );
  mast.position.set(0.45, 2.6, 0);
  group.add(mast);

  // Ribbed Vietnamese junk bat-wing sail
  const sailGeo = scope.trackGeometry(new THREE.PlaneGeometry(2.5, 3.2, 8, 8));
  const sPos = sailGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    sPos.setZ(i, Math.cos((x / 1.25) * Math.PI * 0.5) * 0.45);
  }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0.45, 3.05, 0.22);
  sail.castShadow = true;
  group.add(sail);

  return group;
}

/**
 * Architectural Ceramic & Bronze Temple Lantern Pillar (grounded at y = 0).
 * Replaces bare floating sphere with a detailed hexagonal lattice lantern house & pagoda cap.
 */
export function buildCeramicLantern(
  scope: ResourceScope,
  height: number,
  bodyMat: THREE.Material,
  emberMat: THREE.Material,
  accentMat: THREE.Material,
  stoneMat?: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const sc = height / 3.6;

  // Molded stone base plinth
  const plinth = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.76 * sc, 0.9 * sc, 0.42 * sc, 8)),
    stoneMat ?? accentMat,
  );
  plinth.position.y = 0.21 * sc;
  plinth.receiveShadow = true;
  group.add(plinth);

  const stand = buildCeramicVessel(scope, 'candle-stand', sc * 0.9, bodyMat, accentMat);
  stand.position.y = 0.38 * sc;
  group.add(stand);

  // Hexagonal lantern firebox housing with 6 corner struts around warm glowing core
  const fireY = 3.35 * sc;
  const lanternBase = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.54 * sc, 0.42 * sc, 0.16 * sc, 6)),
    accentMat,
  );
  lanternBase.position.y = fireY - 0.34 * sc;
  group.add(lanternBase);

  const flameCore = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.26 * sc, 0.28 * sc, 0.52 * sc, 10)),
    emberMat,
  );
  flameCore.position.y = fireY;
  group.add(flameCore);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const strut = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(0.035 * sc, 0.035 * sc, 0.62 * sc, 6)),
      accentMat,
    );
    strut.position.set(Math.cos(a) * 0.44 * sc, fireY, Math.sin(a) * 0.44 * sc);
    group.add(strut);
  }

  // Sweeping upturned miniature ceramic pagoda roof cap
  const cap = buildCurvedCeramicPavilionRoof(
    scope,
    1.55 * sc,
    1.55 * sc,
    0.58 * sc,
    accentMat,
    bodyMat,
    accentMat,
  );
  cap.position.y = fireY + 0.3 * sc;
  group.add(cap);

  return group;
}
