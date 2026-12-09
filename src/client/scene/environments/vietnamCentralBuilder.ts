import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { buildHoiAnAncientTownComplex } from './hoiAnAncientTownBuilder';
import {
  buildMySonSanctuaryComplex,
  buildBienHoTNungComplex
} from './mySonTayNguyenBuilder';
import {
  VietnamBuilderContext,
  clamp01,
  mulberry32,
  mergeNormalized,
  applyWorldBoxUV,
  createSculptedRockGeometry,
  createArchedWallGeometry,
  createSteppedCorbelArchWallGeometry,
  createGableRoofGeometry,
  createBoatSaddleRoofGeometry,
  createVietnameseCurvedRoofGeometry,
  createHueImperialHipRoofGeometry,
  createChamTowerGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial
} from './vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedDragonBalustradeParts,
  createGuardianBeastParts,
  createSculptedDeityParts,
  createHoiAnDoorEyesParts,
  createImperialUrnParts,
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createChamReliefTympanumParts,
  createUAZ469JeepParts,
  createNhaMoFolkStatueParts,
  createUmbrellaPineParts,
  createSmoothTaperedTubeGeometry,
  createSmoothDragonParts,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createArtDecoReliefParts,
  tagMotifIds
} from './vietnamMotifHelpers';
import {
  addStrut,
  colorizeGeometry,
  transformGeometryXZY
} from '../vietnam/geometry/PartsBuilder';

export interface VietnamCentralBuildResult {
  animatedUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>;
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
  parts.push(transformGeometryXZY(new THREE.BoxGeometry(w, h, d), x, y, z, rotX, rotZ, rotY));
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
  parts.push(transformGeometryXZY(new THREE.CylinderGeometry(rTop, rBot, h, segs), x, y, z, rotX, rotZ, rotY));
}

function addCone(
  parts: THREE.BufferGeometry[],
  r: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotY = 0,
  rotZ = 0
): void {
  parts.push(transformGeometryXZY(new THREE.ConeGeometry(r, h, segs), x, y, z, rotX, rotZ, rotY));
}

/**
 * Creates a sloped/battered rectangular masonry frustum (for Ngọ Môn's ~8° batter, Kỳ Đài Vauban tiers,
 * and trapezoidal stone heritage pedestals) centered at (x, y, z) with independent top/bottom X and Z dimensions.
 */
function addBatteredBox(
  parts: THREE.BufferGeometry[],
  topW: number,
  botW: number,
  topD: number,
  botD: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rotY = 0
): void {
  const geo = new THREE.BoxGeometry(1, h, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const isTop = py > 0;
    pos.setX(i, pos.getX(i) * (isTop ? topW : botW));
    pos.setZ(i, pos.getZ(i) * (isTop ? topD : botD));
  }
  geo.computeVertexNormals();
  parts.push(transformGeometryXZY(geo, x, y, z, 0, 0, rotY));
}

/**
 * Creates a sculpted 3D extruded heart geometry centered near the origin in the XY plane.
 */
function createHeartGeometry(scale = 0.5, depth = 0.18): THREE.BufferGeometry {
  const s = Math.max(0.05, scale);
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.78 * s);
  shape.bezierCurveTo(0.88 * s, -0.22 * s, 1.02 * s, 0.52 * s, 0.48 * s, 0.78 * s);
  shape.bezierCurveTo(0.18 * s, 0.92 * s, 0.02 * s, 0.65 * s, 0, 0.42 * s);
  shape.bezierCurveTo(-0.02 * s, 0.65 * s, -0.18 * s, 0.92 * s, -0.48 * s, 0.78 * s);
  shape.bezierCurveTo(-1.02 * s, 0.52 * s, -0.88 * s, -0.22 * s, 0, -0.78 * s);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.04, depth),
    bevelEnabled: true,
    bevelThickness: Math.max(0.015, depth * 0.25),
    bevelSize: Math.max(0.015, s * 0.06),
    bevelSegments: 1,
    curveSegments: 6
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Generates a curved upturned hexagonal Vietnamese / highland pavilion tiled roof.
 */
function createHexCurvedRoofGeometry(
  radius: number,
  height: number,
  eaveFlare = 0.42,
  topRadius = 0.16
): THREE.BufferGeometry {
  const sides = 6;
  const ringSegs = 8;
  const rTop = Math.max(0.06, topRadius);
  const geo = new THREE.CylinderGeometry(rTop, radius, height, sides, ringSegs, false);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const radial = clamp01(Math.hypot(x, z) / Math.max(0.1, radius));
    const concave = Math.pow(1.0 - radial, 1.45);
    const ang = Math.atan2(z, x);
    // Upturned dragon-tail corner eaves along the 6 hexagonal hip ridges
    const ridgeAlign = Math.pow(Math.abs(Math.cos(ang * 3.0)), 3.0);
    const upturn = eaveFlare * Math.pow(radial, 2.3) * (0.35 + 0.95 * ridgeAlign);
    const targetY = y > 0.001 ? concave * height + upturn : 0.0;
    pos.setY(i, targetY);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates closed triangular/concave woven gable end walls matching `createNhaRongRoofGeometry`
 * at both `u = -1` and `u = +1` so the steep axe-blade roof is 100% enclosed (Fixes Bug B11).
 */
function createNhaRongGableWallsGeometry(
  length: number,
  width: number,
  height: number
): THREE.BufferGeometry {
  const halfLenTop = length * 0.43;
  const halfLenBase = length * 0.56;
  const strips = 18;
  const positions: number[] = [];
  const uvs: number[] = [];

  const evalX = (u: number, v: number): number =>
    u * THREE.MathUtils.lerp(halfLenTop, halfLenBase, Math.pow(v, 0.72));
  const evalY = (v: number): number =>
    (1.0 - Math.pow(v, 0.90)) * height + 0.18 * (1.0 - v * 0.65);
  const evalHalfW = (v: number): number => (width * 0.5) * Math.pow(v, 1.42);

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number]
  ): void => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  for (const u of [-1, 1]) {
    for (let i = 0; i < strips; i++) {
      const v0 = i / strips;
      const v1 = (i + 1) / strips;
      const x0 = evalX(u, v0);
      const y0 = evalY(v0);
      const w0 = evalHalfW(v0);
      const x1 = evalX(u, v1);
      const y1 = evalY(v1);
      const w1 = evalHalfW(v1);

      if (i === 0) {
        const apex: [number, number, number] = [x0, y0, 0];
        const bl: [number, number, number] = [x1, y1, -w1];
        const br: [number, number, number] = [x1, y1, w1];
        if (u > 0) {
          pushTri(apex, br, bl, [0.5, 1.0], [1.0, 1.0 - v1], [0.0, 1.0 - v1]);
        } else {
          pushTri(apex, bl, br, [0.5, 1.0], [0.0, 1.0 - v1], [1.0, 1.0 - v1]);
        }
      } else {
        const tl: [number, number, number] = [x0, y0, -w0];
        const tr: [number, number, number] = [x0, y0, w0];
        const bl: [number, number, number] = [x1, y1, -w1];
        const br: [number, number, number] = [x1, y1, w1];
        if (u > 0) {
          pushTri(tl, tr, br, [0.0, 1.0 - v0], [1.0, 1.0 - v0], [1.0, 1.0 - v1]);
          pushTri(tl, br, bl, [0.0, 1.0 - v0], [1.0, 1.0 - v1], [0.0, 1.0 - v1]);
        } else {
          pushTri(tr, tl, bl, [1.0, 1.0 - v0], [0.0, 1.0 - v0], [0.0, 1.0 - v1]);
          pushTri(tr, bl, br, [1.0, 1.0 - v0], [0.0, 1.0 - v1], [1.0, 1.0 - v1]);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Converts geometry to non-indexed with normals, uvs, and uniform RGB vertex color so
 * multi-colored static props (lanterns, flower clusters, pines) merge into a single draw call.
 */
function colorizeForMerge(geo: THREE.BufferGeometry, hexColor: string): THREE.BufferGeometry {
  return colorizeGeometry(geo, hexColor);
}

/**
 * Creates a smooth tapered tube along 3D spine points with per-sample radius.
 */
function createVariableTubeGeometry(
  points: THREE.Vector3[],
  radii: number[],
  radialSegs = 12
): THREE.BufferGeometry {
  const nPts = points.length;
  const ringVerts = radialSegs + 1;
  const positions = new Float32Array(nPts * ringVerts * 3);
  const uvs = new Float32Array(nPts * ringVerts * 2);
  const indices: number[] = [];

  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();

  for (let i = 0; i < nPts; i++) {
    if (i === 0) {
      tangent.subVectors(points[1], points[0]).normalize();
    } else if (i === nPts - 1) {
      tangent.subVectors(points[i], points[i - 1]).normalize();
    } else {
      tangent.subVectors(points[i + 1], points[i - 1]).normalize();
    }

    if (Math.abs(tangent.dot(up)) > 0.96) {
      normal.set(1, 0, 0).cross(tangent).normalize();
    } else {
      normal.copy(up).cross(tangent).normalize();
    }
    binormal.crossVectors(tangent, normal).normalize();

    const r = Math.max(0.03, radii[i]);
    const vCoord = i / Math.max(1, nPts - 1);

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const idx = i * ringVerts + j;

      positions[idx * 3] = points[i].x + (normal.x * ca + binormal.x * sa) * r;
      positions[idx * 3 + 1] = points[i].y + (normal.y * ca + binormal.y * sa) * r;
      positions[idx * 3 + 2] = points[i].z + (normal.z * ca + binormal.z * sa) * r;

      uvs[idx * 2] = j / radialSegs;
      uvs[idx * 2 + 1] = vCoord * 8.0;
    }
  }

  for (let i = 0; i < nPts - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringVerts + j;
      const b = (i + 1) * ringVerts + j;
      const c = (i + 1) * ringVerts + (j + 1);
      const d = i * ringVerts + (j + 1);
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
 * Creates a crossed botanical leaf card cluster for shrubs, ferns, and undergrowth.
 */
function createShrubCardCluster(x: number, y: number, z: number, scale: number, seed: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // True botanical scale: clamp card size to realistic foliage clumps (<= 0.55m)
  const cScale = Math.min(1.15, Math.max(0.6, scale * 0.42));
  for (let i = 0; i < 5; i++) {
    const card = new THREE.PlaneGeometry(0.52 * cScale, 0.45 * cScale);
    card.translate(0, 0.22 * cScale, 0);
    card.rotateX((i % 2 === 0 ? 1 : -1) * 0.24);
    card.rotateY((i / 5) * Math.PI + seed * 0.7);
    card.translate(x, y, z);
    parts.push(card);
  }
  return mergeNormalized(parts);
}

/**
 * Generates the iconic steep axe-blade Central Highlands Nhà Rông roof split cleanly into:
 *  - Upper 2/3 woven bamboo matting panel (`v` in [0..splitV])
 *  - Lower 1/3 shaggy thatch skirt (`v` in [splitV..1.0])
 * so both materials sit flush on the exact same swept hyperbolic silhouette.
 */
function createNhaRongRoofSplitGeometries(
  length: number,
  width: number,
  height: number,
  splitV = 0.66
): { upperBamboo: THREE.BufferGeometry; lowerThatch: THREE.BufferGeometry } {
  const buildBand = (vMin: number, vMax: number, segV: number, extraFlare = 0): THREE.BufferGeometry => {
    const segU = 20;
    const bandParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(1, 1, segU, segV);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) * 2.0; // -1..1 along ridge length
        const t = pos.getZ(i) + 0.5; // 0..1 within band
        const v = THREE.MathUtils.lerp(vMin, vMax, t);

        const halfLenTop = length * 0.43;
        const halfLenBase = length * 0.56;
        const halfLen = THREE.MathUtils.lerp(halfLenTop, halfLenBase, Math.pow(v, 0.72));
        const halfW = (width * 0.5) * Math.pow(v, 1.42) + extraFlare * t;
        const ridgeSaddle = 0.18 * (u * u) * (1.0 - v * 0.65);
        const y = (1.0 - Math.pow(v, 0.90)) * height + ridgeSaddle;

        pos.setXYZ(i, u * halfLen, y, side * halfW);
        uv.setXY(i, (u * 0.5 + 0.5) * 6.0, v * 8.0);
      }
      geo.computeVertexNormals();
      bandParts.push(geo);
    }
    return mergeNormalized(bandParts);
  };

  return {
    upperBamboo: buildBand(0.0, splitV, 14, 0.0),
    lowerThatch: buildBand(splitV, 1.0, 8, 0.06)
  };
}

/**
 * 1. Quần thể Di tích Cố đô Huế — Ngọ Môn (-185, 42, facing East +X):
 *    True 1:1 57.8m U-shaped bastion (5.0m high, 18m wing arms), 3 central rectangular trabeated portals
 *    with crimson studded doors + 2 outer arched Dịch Môn, rear dragon staircases, Lầu Ngũ Phụng with
 *    open colonnaded wing pavilions exposing Đại Hồng Chung & Trống Sấm (Fixes Bug B2), chu_van balustrades,
 *    dragon-phoenix roof finials, NGỌ MÔN plaque, 9 Cửu Đỉnh urns, 8 Nguyễn Dynasty cannons, lotus-filled
 *    Thái Dịch moat, Tứ Trụ Nghi Môn with Nghê finials, and 42m Kỳ Đài flag tower.
 */
function buildHueImperialCitadel(
  ctx: VietnamBuilderContext,
  imperialGoldRoofMat: THREE.MeshStandardMaterial,
  animatedUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'HueImperialCitadelComplex';

  const cx = -185;
  const cz = 52;
  const yBase = ctx.getHeight(cx, cz); // 1.55m
  // Local (-28, +48) -> world (-137, +80)
  ctx.exclusionCircles.push(
    { x: -185, z: 52, r: 46.0 },
    { x: -136, z: 52, r: 20.0 },
    { x: -137, z: 80, r: 16.0 }
  );

  // Local coordinates: +Z faces East (+X world), +X points North (-Z world); rotated +PI/2 around Y.
  const localToWorld = (lx: number, lz: number): [number, number] => [cx + lz, cz - lx];

  const stoneParts: THREE.BufferGeometry[] = [];
  const marbleParts: THREE.BufferGeometry[] = [];
  const brickParts: THREE.BufferGeometry[] = [];
  const batTrangParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const centralRoofParts: THREE.BufferGeometry[] = [];
  const jadeRoofParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const cuuDinhParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const lotusLeafParts: THREE.BufferGeometry[] = [];
  const moatRubbleParts: THREE.BufferGeometry[] = [];
  const ceramicParts: THREE.BufferGeometry[] = [];
  const terracottaBalParts: THREE.BufferGeometry[] = [];
  const plasterArchParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];
  const lampGlobeParts: THREE.BufferGeometry[] = [];

  // 1. 57.8m wide U-shaped limestone-and-imperial-brick bastion (5.0m high, ~8° inward batter = 0.70m inset)
  const gateZ = -10.0;
  const rampartH = 5.0;
  const rampartDepth = 10.2;
  const batter = 0.70; // tan(8°) * 5.0m ≈ 0.70m

  // 3 central rectangular trabeated portals (Chính Môn, Tả/Hữu Giáp Môn) in dressed Thanh grey stone
  const centralPortals = [
    { x: 0.0, w: 9.6, openW: 4.5, openH: 3.95 },   // Chính Môn (rectangular trabeated)
    { x: -8.6, w: 7.6, openW: 3.1, openH: 3.35 },  // Tả Giáp Môn (rectangular trabeated)
    { x: 8.6, w: 7.6, openW: 3.1, openH: 3.35 }    // Hữu Giáp Môn (rectangular trabeated)
  ];

  for (let i = 0; i < centralPortals.length; i++) {
    const p = centralPortals[i];
    const pierW = Math.max(0.4, (p.w - p.openW) * 0.5);
    for (const side of [-1, 1]) {
      addBatteredBox(
        stoneParts,
        pierW,
        pierW,
        rampartDepth - batter,
        rampartDepth,
        rampartH,
        p.x + side * (p.openW * 0.5 + pierW * 0.5),
        rampartH * 0.5,
        gateZ
      );
      // Carved granite door jamb stone moldings
      addBox(
        marbleParts,
        0.26,
        p.openH,
        0.42,
        p.x + side * (p.openW * 0.5 + 0.08),
        p.openH * 0.5,
        gateZ + rampartDepth * 0.5 - 0.14
      );
    }
    const lintelH = Math.max(0.5, rampartH - p.openH);
    addBatteredBox(
      stoneParts,
      p.openW + 0.16,
      p.openW + 0.16,
      rampartDepth - batter,
      rampartDepth - batter * 0.72,
      lintelH,
      p.x,
      p.openH + lintelH * 0.5,
      gateZ
    );
    // Heavy rectangular stone lintel header molding
    addBox(
      marbleParts,
      p.openW + 0.65,
      0.32,
      0.44,
      p.x,
      p.openH + 0.16,
      gateZ + rampartDepth * 0.5 - 0.24
    );

    // FIX NM-03: Open recessed crimson gate leaves folded cleanly inward against portal jambs so visitors see & pass into Imperial City!
    const doorDepth = rampartDepth * 0.36;
    addBox(voidParts, p.openW * 0.94, p.openH * 0.94, doorDepth, p.x, p.openH * 0.47, gateZ - 1.25);
    const leafW = p.openW * 0.42;
    const leafH = p.openH * 0.92;
    const doorZ = gateZ + 0.10;
    for (const side of [-1, 1]) {
      // Fold each door leaf open 72° inward against the side reveal (no solid wall blocking the passageway!)
      const lx = p.x + side * (p.openW * 0.44);
      const rotOpen = side * 1.22;
      addBox(crimsonParts, leafW, leafH, 0.24, lx, leafH * 0.5, doorZ - 0.55, rotOpen);
      addBox(goldParts, leafW * 0.92, 0.13, 0.28, lx, leafH * 0.78, doorZ - 0.55, rotOpen);
      addBox(goldParts, leafW * 0.92, 0.13, 0.28, lx, leafH * 0.24, doorZ - 0.55, rotOpen);
    }

    // Grounded foundation apron under every central stone pier section
    const [wx, wz] = localToWorld(p.x, gateZ);
    const localSink = Math.max(1.2, yBase - ctx.getHeight(wx, wz) + 1.5);
    addBox(stoneParts, p.w + 0.25, localSink, rampartDepth + 0.8, p.x, -localSink * 0.5 + 0.08, gateZ);
  }

  // Outer shoulder bastions linking central stone section (±12.4m) to outer U-edge (±28.9m -> total 57.8m width)
  // Built in weathered imperial brick with ~8° inward batter
  for (const side of [-1, 1]) {
    const shW = 16.5;
    const shX = side * (12.4 + shW * 0.5); // ±20.65
    const [wx, wz] = localToWorld(shX, gateZ);
    const sink = Math.max(1.2, yBase - ctx.getHeight(wx, wz) + 1.5);
    addBox(stoneParts, shW + 0.2, sink, rampartDepth + 0.6, shX, -sink * 0.5 + 0.08, gateZ);
    addBatteredBox(
      brickParts,
      shW - batter * 0.5,
      shW,
      rampartDepth - batter,
      rampartDepth,
      rampartH,
      shX - side * (batter * 0.25),
      rampartH * 0.5,
      gateZ
    );
  }

  // Forward-wrapping U-shaped wing bastions (18m projecting arms from z = -4.9 to +13.1) in weathered imperial brick
  // with ~8° inward batter, relocated perpendicular arched Tả/Hữu Dịch Môn on INNER side faces,
  // zero invented merlons, and circular white-framed Chữ Thọ ventilation medallions on front faces!
  for (const side of [-1, 1]) {
    const wingX = side * 23.4;
    const wingW = 11.0; // outer face at ±28.9m, inner face at ±17.9m
    const wingLen = 18.0;
    const wingZStart = gateZ + rampartDepth * 0.5; // -4.9
    const wingZ = wingZStart + wingLen * 0.5; // +4.1
    const [wxF, wzF] = localToWorld(wingX, wingZ + 4.5);
    const [wxB, wzB] = localToWorld(wingX, wingZ - 4.5);
    const minGround = Math.min(ctx.getHeight(wxF, wzF), ctx.getHeight(wxB, wzB), yBase);
    const sink = Math.max(1.2, yBase - minGround + 1.5);

    // Grounded stone plinth apron under entire U-wing
    addBox(stoneParts, wingW + 0.4, sink, wingLen + 0.4, wingX, -sink * 0.5 + 0.08, wingZ);

    // Relocated perpendicular arched Tả/Hữu Dịch Môn at z = -1.2 on the INNER face (x = ±17.9, facing ∓X)
    const dichZ = wingZStart + 3.7; // -1.2 (right at inner U-elbow, perpendicular 90° to Chính Môn!)
    const dichSpan = 6.2; // z in [-4.3 .. +1.9]
    const dichOpenW = 2.5;
    const dichOpenH = 2.95;
    const dichSpringY = dichOpenH - dichOpenW * 0.5; // 1.70m

    // Outer solid battered brick core of U-wing behind the inner arched portal recess (x = ±19.8..±28.9)
    const coreW = wingW - 2.2;
    const coreX = side * (17.9 + 2.2 + coreW * 0.5);
    addBatteredBox(
      brickParts,
      coreW - batter * 0.6,
      coreW,
      wingLen - batter * 0.6,
      wingLen,
      rampartH,
      coreX - side * (batter * 0.25),
      rampartH * 0.5,
      wingZ - batter * 0.25
    );

    // Forward inner brick cheek (z = +1.9 .. +13.1, length = 11.2m) battered cleanly
    const fwdLen = wingZStart + wingLen - (dichZ + dichSpan * 0.5); // 11.2m
    const fwdZ = dichZ + dichSpan * 0.5 + fwdLen * 0.5;
    addBatteredBox(
      brickParts,
      2.2,
      2.4,
      fwdLen - batter * 0.5,
      fwdLen,
      rampartH,
      side * 19.1,
      rampartH * 0.5,
      fwdZ - batter * 0.22
    );

    // Arched Tả/Hữu Dịch Môn inner-wing portal wall facing perpendicular 90° into the central U-forecourt
    const dichArchWall = createArchedWallGeometry(dichSpan, rampartH, 2.2, dichOpenW, dichOpenH);
    dichArchWall.rotateY(side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    dichArchWall.translate(side * 19.0, 0, dichZ);
    brickParts.push(dichArchWall);

    // Prominent pale-white plastered semicircular architrave & pilasters framing Tả/Hữu Dịch Môn (Photo 2 left wing!)
    const archFrameShape = new THREE.Shape();
    const afOuter = dichOpenW * 0.5 + 0.52;
    const afInner = dichOpenW * 0.5 + 0.02;
    archFrameShape.moveTo(-afOuter, 0);
    archFrameShape.lineTo(-afOuter, dichSpringY);
    archFrameShape.absarc(0, dichSpringY, afOuter, Math.PI, 0, true);
    archFrameShape.lineTo(afOuter, 0);
    archFrameShape.lineTo(afInner, 0);
    archFrameShape.lineTo(afInner, dichSpringY);
    archFrameShape.absarc(0, dichSpringY, afInner, 0, Math.PI, false);
    archFrameShape.lineTo(-afInner, 0);
    archFrameShape.closePath();
    const archFrame = new THREE.ExtrudeGeometry(archFrameShape, { depth: 0.24, bevelEnabled: false, curveSegments: 14 });
    archFrame.rotateY(side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    archFrame.translate(side * 17.88, 0, dichZ);
    plasterArchParts.push(archFrame);

    // Deep dark shadowed arched tunnel void behind Dịch Môn + recessed open doors
    addBox(voidParts, 1.85, dichOpenH * 0.94, dichOpenW * 0.96, side * 19.8, dichOpenH * 0.47, dichZ);
    const dLeafW = dichOpenW * 0.42;
    const dLeafH = dichSpringY - 0.04;
    const dDoorX = side * 19.65;
    for (const dSide of [-1, 1]) {
      const dz = dichZ + dSide * (dichOpenW * 0.42);
      addBox(crimsonParts, 0.22, dLeafH, dLeafW, dDoorX, dLeafH * 0.5, dz, dSide * 1.15);
    }

    // Stepped 3-tier weathered Huế bastion cornice + projecting stone base plinth (`chân tường đá`) wrapping the U-wings — NM-15, NM-27!
    addBox(brickParts, wingW - batter + 0.2, 0.36, wingLen - batter + 0.2, wingX - side * 0.1, rampartH + 0.18, wingZ - 0.2);
    addBox(stoneParts, wingW - batter + 0.56, 0.26, wingLen - batter + 0.56, wingX - side * 0.1, rampartH + 0.48, wingZ - 0.2);
    addBox(stoneParts, wingW + 0.44, 0.44, wingLen + 0.44, wingX, 0.72, wingZ);
    // Stone impost blocks & carved keystone on Tả/Hữu Dịch Môn semicircular archivolts — NM-16!
    addBox(stoneParts, 0.36, 0.24, 0.46, side * 17.84, dichSpringY, dichZ - afOuter + 0.22);
    addBox(stoneParts, 0.36, 0.24, 0.46, side * 17.84, dichSpringY, dichZ + afOuter - 0.22);
    addBox(stoneParts, 0.36, 0.42, 0.34, side * 17.84, dichSpringY + afOuter - 0.12, dichZ);
  }

  // Main bastion 3-step cornice + projecting stone base plinth + stepped carved stone frame around "門   午" plaque (NM-12, NM-15, NM-27)
  addBox(brickParts, 57.4, 0.36, rampartDepth - batter + 0.25, 0, rampartH + 0.18, gateZ);
  addBox(stoneParts, 57.9, 0.26, rampartDepth - batter + 0.62, 0, rampartH + 0.48, gateZ);
  addBox(stoneParts, 58.2, 0.44, rampartDepth + 0.44, 0, 0.72, gateZ);

  // Stepped carved weathered stone surround framing "門   午" royal plaque (NM-12!)
  addBox(stoneParts, 3.62, 1.18, 0.28, 0, 5.02, gateZ + (rampartDepth - batter) * 0.5 + 0.08);
  const ngoMonPlaque = createSignagePlaqueMesh(
    {
      text: '門   午',
      subText: '',
      style: 'royal',
      width: 3.18,
      height: 0.88,
      depth: 0.16,
      motifSeed: 1833
    },
    ctx
  );
  ngoMonPlaque.position.set(0, 5.02, gateZ + (rampartDepth - batter) * 0.5 + 0.16);
  group.add(ngoMonPlaque);

  // Ceremonial aged patinated Thanh stone forecourt paving FLUSH with flat bridge deck (NO blinding white central stripe — NM-21!)
  addBox(stoneParts, 72.0, 0.90, 29.0, 0, 0.09, 6.2);
  addBox(stoneParts, 16.0, 0.12, 26.0, 0, 0.50, 6.5);
  addBox(batTrangParts, 4.4, 0.18, 22.0, 14.8, 0.08, -32.0);

  // 2. Lầu Ngũ Phụng (2-Story Five Phoenixes Pavilion) atop the 5.0m bastion (deckY = 5.62m)
  const deckY = rampartH + 0.62;

  // Rear Stone Dragon Staircases behind the U-wings allowing visitors to climb onto Lầu Ngũ Phụng deck
  const rearWallZ = gateZ - rampartDepth * 0.5; // -15.1
  const stairLen = 9.4;
  const stairW = 4.2;
  for (const side of [-1, 1]) {
    const sx = side * 21.8;
    const zBot = rearWallZ - stairLen;
    const zTop = rearWallZ;
    const numSteps = 14;
    for (let st = 0; st < numSteps; st++) {
      const frac = (st + 0.5) / numSteps;
      const stepH = deckY * ((st + 1) / numSteps);
      const sz = THREE.MathUtils.lerp(zBot, zTop, frac);
      addBox(stoneParts, stairW, stepH + 0.6, stairLen / numSteps + 0.12, sx, (stepH - 0.6) * 0.5, sz);
    }
    for (const bxOff of [-stairW * 0.5 - 0.25, stairW * 0.5 + 0.25]) {
      marbleParts.push(
        ...createCarvedDragonBalustradeParts(sx + bxOff, 0.0, zBot - 0.3, sx + bxOff, deckY, zTop, 0.95)
      );
    }
  }

  // Dense Weathered Terracotta-Brick Pierced Lattice (`Gạch Hoa Chanh`, 2×4 grid) + Aged Dark Stone Piers (NM-11!)
  const forecourtEdgeZ = gateZ + (rampartDepth - batter) * 0.5 - 0.15;
  terracottaBalParts.push(
    ...createPiercedBalustradeParts(-17.8, forecourtEdgeZ, 17.8, forecourtEdgeZ, deckY, 0.96, 'hue_terracotta_lattice')
  );
  for (const side of [-1, 1]) {
    terracottaBalParts.push(
      ...createPiercedBalustradeParts(
        side * 18.1,
        forecourtEdgeZ,
        side * 18.1,
        gateZ + rampartDepth * 0.5 + 17.3,
        deckY,
        0.96,
        'hue_terracotta_lattice'
      ),
      ...createPiercedBalustradeParts(
        side * 18.1,
        gateZ + rampartDepth * 0.5 + 17.3,
        side * 28.0,
        gateZ + rampartDepth * 0.5 + 17.3,
        deckY,
        0.96,
        'hue_terracotta_lattice'
      ),
      ...createPiercedBalustradeParts(
        side * 28.2,
        gateZ - 4.0,
        side * 28.2,
        gateZ + rampartDepth * 0.5 + 17.3,
        deckY,
        0.96,
        'hue_terracotta_lattice'
      )
    );
    // Aged weathered stone square balustrade corner/bay piers (NO stark bright white blocks! NM-11)
    for (const pz of [-4.6, 1.5, 7.2, 12.6]) {
      addBox(stoneParts, 0.48, 1.10, 0.48, side * 28.2, deckY + 0.55, pz);
      addBox(stoneParts, 0.48, 1.10, 0.48, side * 18.1, deckY + 0.55, pz);
    }
  }

  // Continuous U-shaped Tier-1 Eaves Gallery Platform + Open Wooden Louvered Doorways (*cửa bức bàn / lá sách*)
  addBox(marbleParts, 55.2, 0.42, 9.6, 0, deckY + 0.21, gateZ);
  for (const side of [-1, 1]) {
    addBox(marbleParts, 9.4, 0.42, 17.4, side * 23.3, deckY + 0.21, gateZ + 13.4);
  }
  const hallFloorY = deckY + 0.42;

  // Story 1 Central Hall: open wooden louvered doorways & crimson colonnade (NO solid closed red wall!)
  addBox(crimsonParts, 23.6, 0.55, 6.2, 0, hallFloorY + 3.82, gateZ); // continuous overhead lintel transom
  addBox(crimsonParts, 23.6, 4.05, 0.26, 0, hallFloorY + 2.02, gateZ - 2.95); // rear wall
  for (let bay = -3; bay <= 3; bay++) {
    const bx = bay * 3.2;
    const isCenter = bay === 0;
    const openW = isCenter ? 2.65 : 2.15;
    addBox(voidParts, openW, 3.35, 0.16, bx, hallFloorY + 1.68, gateZ + 2.85);
    // Open louvered wooden panel leaves folded slightly back flanking each doorway
    for (const s of [-1, 1]) {
      addBox(woodParts, 0.48, 3.25, 0.12, bx + s * (openW * 0.5 + 0.18), hallFloorY + 1.62, gateZ + 2.95, s * 0.35);
      // Louver slats on upper half of door leaf
      addBox(crimsonParts, 0.42, 1.15, 0.15, bx + s * (openW * 0.5 + 0.18), hallFloorY + 0.65, gateZ + 2.95, s * 0.35);
    }
  }
  for (let ix = -5; ix <= 5; ix++) {
    const px = ix * 2.52;
    for (const pz of [gateZ - 4.3, gateZ + 4.3]) {
      addCyl(crimsonParts, 0.20, 0.24, 4.1, 8, px, hallFloorY + 2.05, pz);
    }
  }

  // Story 1 Continuous U-Wing Colonnaded Galleries — slender crimson-mahogany pillars on stone bases + carved `con sơn` brackets (ZERO grey void cube! NM-09, NM-10, NM-28!)
  const addHueColWithBaseAndBracket = (px: number, y0: number, pz: number, colH: number) => {
    addBox(stoneParts, 0.44, 0.24, 0.44, px, y0 + 0.12, pz);
    addCyl(crimsonParts, 0.155, 0.175, colH, 8, px, y0 + 0.24 + colH * 0.5, pz);
    addBox(crimsonParts, 0.56, 0.14, 0.56, px, y0 + 0.24 + colH - 0.10, pz);
    addBox(woodParts, 0.74, 0.11, 0.22, px, y0 + 0.24 + colH - 0.22, pz);
  };

  for (const side of [-1, 1]) {
    for (const px of [side * 15.6, side * 19.0, side * 22.8, side * 26.8]) {
      for (const pz of [gateZ - 4.1, gateZ + 4.1]) {
        addHueColWithBaseAndBracket(px, hallFloorY, pz, 3.65);
      }
    }
    addBox(crimsonParts, 14.0, 0.40, 5.2, side * 20.0, hallFloorY + 3.68, gateZ);
    addBox(voidParts, 13.4, 3.50, 0.24, side * 20.0, hallFloorY + 1.78, gateZ - 1.4);
    for (const pz of [-3.4, -0.6, 2.2, 5.0, 7.8, 10.6, 12.6]) {
      for (const px of [side * 19.2, side * 27.4]) {
        addHueColWithBaseAndBracket(px, hallFloorY, pz, 3.65);
      }
      // Overhead transverse timber tie-beams connecting outer gallery columns (replaces giant grey cube! NM-09)
      addBox(crimsonParts, 8.2, 0.24, 0.24, side * 23.3, hallFloorY + 3.52, pz);
    }
    for (const px of [side * 21.2, side * 23.3, side * 25.4]) {
      addHueColWithBaseAndBracket(px, hallFloorY, 12.6, 3.65);
    }
    // Recessed dark-crimson paneled interior screen wall + dark rear shadow (ZERO giant flat grey block! NM-09!)
    addBox(crimsonParts, 0.26, 3.65, 15.6, side * 25.8, hallFloorY + 1.82, gateZ + 13.4);
    addBox(crimsonParts, 7.6, 0.40, 16.0, side * 23.3, hallFloorY + 3.68, gateZ + 13.4);
    for (const pz of [-1.2, 2.8, 6.8, 10.6]) {
      addBox(crimsonParts, 0.16, 3.2, 1.9, side * 21.8, hallFloorY + 1.60, pz);
    }
  }

  // Exact grounded concave hip-ridge generator matching updated createHueImperialHipRoofGeometry (1.38 pitch, 1.10 upturn — ZERO skinny tusks! NM-04, NM-06!)
  const addFlushHipRidges = (
    rx: number,
    y0: number,
    rz: number,
    baseW: number,
    baseD: number,
    topW: number,
    topD: number,
    h: number,
    flare: number,
    tubeR = 0.13,
    finialScale = 1.0
  ) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        const samples = 9;
        for (let k = 0; k <= samples; k++) {
          const r = k / samples;
          const w = THREE.MathUtils.lerp(topW, baseW, r);
          const d = THREE.MathUtils.lerp(topD, baseD, r);
          const concave = Math.pow(1.0 - r, 1.38);
          const upturn = flare * Math.pow(r, 2.55) * 1.10;
          const py = y0 + concave * h + upturn + 0.08;
          pts.push(new THREE.Vector3(rx + sx * w * 0.5, py, rz + sz * d * 0.5));
        }
        const hipCurve = new THREE.CatmullRomCurve3(pts);
        ceramicParts.push(new THREE.TubeGeometry(hipCurve, 6, tubeR, 4, false));
        const tip = pts[pts.length - 1];
        const volute = new THREE.TorusGeometry(0.20 * finialScale, 0.075 * finialScale, 4, 6, Math.PI * 1.45);
        volute.rotateY(Math.atan2(sx, sz));
        volute.translate(tip.x + sx * 0.08 * finialScale, tip.y + 0.16 * finialScale, tip.z + sz * 0.08 * finialScale);
        ceramicParts.push(volute);
        for (const cIdx of [3, 6]) {
          const cp = pts[cIdx];
          const conXo = new THREE.BoxGeometry(0.20 * finialScale, 0.28 * finialScale, 0.22 * finialScale);
          conXo.translate(cp.x, cp.y + 0.14 * finialScale, cp.z);
          ceramicParts.push(conXo);
        }
      }
    }
  };

  // Tier-1 Continuous U-Shaped Eaves Roofs — grounded Huế eaveFlare (0.20–0.24) + recessed soffits strictly INSIDE column perimeter (ZERO stretched grey slabs! NM-01, NM-04!)
  const cRoof1 = createHueImperialHipRoofGeometry(28.0, 12.2, 17.6, 6.8, 2.75, 0.24, 10, 7);
  cRoof1.translate(0, hallFloorY + 3.92, gateZ);
  centralRoofParts.push(cRoof1);
  addBox(woodParts, 23.2, 0.20, 7.6, 0, hallFloorY + 3.88, gateZ);

  for (const side of [-1, 1]) {
    const bwRoof1 = createHueImperialHipRoofGeometry(15.6, 10.6, 11.8, 6.4, 2.35, 0.20, 8, 6);
    bwRoof1.translate(side * 20.8, hallFloorY + 3.76, gateZ);
    jadeRoofParts.push(bwRoof1);
    addBox(woodParts, 11.6, 0.20, 6.8, side * 20.8, hallFloorY + 3.74, gateZ);

    const armRoof1 = createHueImperialHipRoofGeometry(10.8, 18.2, 6.2, 13.8, 2.50, 0.22, 8, 6);
    armRoof1.translate(side * 23.3, hallFloorY + 3.76, 3.9);
    jadeRoofParts.push(armRoof1);
    addBox(woodParts, 7.2, 0.20, 14.4, side * 23.3, hallFloorY + 3.74, 3.9);
    addFlushHipRidges(side * 23.3, hallFloorY + 3.76, 3.9, 10.8, 18.2, 6.2, 13.8, 2.50, 0.22, 0.12, 0.88);
  }

  // Enamel *Nhất Thi Nhất Họa* frieze (Cổ diêm Pháp lam) mounted cleanly between Tier-1 roof & Tier-2 eaves
  const upperFloorY = hallFloorY + 5.15;
  for (const fz of [gateZ + 3.45, gateZ - 3.45]) {
    const rotY = fz > gateZ ? 0 : Math.PI;
    for (const fx of [-4.2, 4.2]) {
      const frieze = createSignagePlaqueMesh(
        {
          text: '',
          style: 'nhat_thi_nhat_hoa',
          width: 7.6,
          height: 0.72,
          depth: 0.14,
          motifSeed: 1833 + Math.round(fx * 10 + fz)
        },
        ctx
      );
      frieze.position.set(fx, upperFloorY + 2.92, fz);
      frieze.rotation.y = rotY;
      group.add(frieze);
    }
  }

  // Story 2 Central Royal Hall (Pavilion #1 of 9 — Hoàng Lưu Ly)
  addBox(crimsonParts, 16.0, 0.24, 6.8, 0, upperFloorY + 0.12, gateZ);
  addBox(crimsonParts, 15.6, 3.25, 0.24, 0, upperFloorY + 1.72, gateZ - 2.8);
  addBox(crimsonParts, 15.8, 0.22, 6.6, 0, upperFloorY + 3.35, gateZ);

  jadeRoofParts.push(
    ...createPiercedBalustradeParts(-7.6, gateZ + 3.2, -2.0, gateZ + 3.2, upperFloorY + 0.22, 0.88, 'chu_van'),
    ...createPiercedBalustradeParts(2.0, gateZ + 3.2, 7.6, gateZ + 3.2, upperFloorY + 0.22, 0.88, 'chu_van'),
    ...createPiercedBalustradeParts(-7.6, gateZ - 2.8, -7.6, gateZ + 3.2, upperFloorY + 0.22, 0.88, 'chu_van'),
    ...createPiercedBalustradeParts(7.6, gateZ - 2.8, 7.6, gateZ + 3.2, upperFloorY + 0.22, 0.88, 'chu_van')
  );

  // Imperial Dragon Throne Dais (*Ngai Vàng Lầu Ngũ Phụng*) + Twin Imperial Parasols (*Tàn lọng hoàng đế*)
  addBox(crimsonParts, 2.4, 0.35, 2.4, 0, upperFloorY + 0.22, gateZ);
  addBox(goldParts, 2.0, 0.15, 2.0, 0, upperFloorY + 0.46, gateZ);
  addBox(goldParts, 0.95, 0.75, 0.85, 0, upperFloorY + 0.92, gateZ - 0.2);
  addBox(crimsonParts, 0.88, 0.12, 0.80, 0, upperFloorY + 0.96, gateZ - 0.2);
  addBox(goldParts, 0.95, 0.95, 0.15, 0, upperFloorY + 1.44, gateZ - 0.55);
  for (const px of [-1.55, 1.55]) {
    addCyl(crimsonParts, 0.035, 0.035, 2.45, 6, px, upperFloorY + 1.32, gateZ - 0.35);
    addCone(goldParts, 0.72, 0.45, 8, px, upperFloorY + 2.56, gateZ - 0.35);
    addCyl(goldParts, 0.06, 0.08, 0.24, 6, px, upperFloorY + 2.88, gateZ - 0.35);
  }

  for (let ix = -3; ix <= 3; ix++) {
    if (ix === 0) continue;
    const px = ix * 2.45;
    for (const pz of [gateZ - 3.3, gateZ + 3.3]) {
      addCyl(crimsonParts, 0.18, 0.21, 3.4, 8, px, upperFloorY + 1.7, pz);
    }
  }

  // Pavilion #1 Tier-2 Roof (MASSIVE BROAD Fiery Imperial Golden-Orange Hoàng Lưu Ly + Grounded Huế Eave Curves! NM-01, NM-02, NM-04!)
  const cRoof2H = 4.25;
  const cRoof2 = createHueImperialHipRoofGeometry(21.6, 10.4, 11.4, 1.4, cRoof2H, 0.28, 14, 10);
  cRoof2.translate(0, upperFloorY + 3.35, gateZ);
  centralRoofParts.push(cRoof2);

  addBox(ceramicParts, 11.6, 0.36, 0.44, 0, upperFloorY + 3.35 + cRoof2H + 0.04, gateZ);
  addBox(goldParts, 11.4, 0.12, 0.48, 0, upperFloorY + 3.35 + cRoof2H + 0.24, gateZ);
  addBox(woodParts, 15.4, 0.22, 6.2, 0, upperFloorY + 3.32, gateZ);
  addFlushHipRidges(0, upperFloorY + 3.35, gateZ, 21.6, 10.4, 11.4, 1.4, cRoof2H, 0.28, 0.14, 1.05);
  const centralFinials = createRoofFinialSetParts(0, upperFloorY + 3.35 + cRoof2H + 0.16, gateZ, 11.4, 0, 1.32, true);
  ceramicParts.push(...centralFinials.mainParts);
  goldParts.push(...centralFinials.goldParts);

  // Pavilions #2–#9: Tighter Monumental Interlocking 9-Roof Cascade (`Trùng Thiềm Điệp Ốc`, compact Tier-2 height, louvers & ZERO protruding grey ceiling slabs! NM-01, NM-04, NM-07, NM-08!)
  const wingPavSpecs = [
    { x: -13.2, z: gateZ, w: 7.2, d: 6.8, roofW: 9.4, roofD: 8.6, role: 'inner' as const, yOff: 0.05 },
    { x: 13.2, z: gateZ, w: 7.2, d: 6.8, roofW: 9.4, roofD: 8.6, role: 'inner' as const, yOff: 0.05 },
    { x: -22.8, z: gateZ, w: 7.8, d: 7.2, roofW: 10.2, roofD: 9.2, role: 'bell' as const, yOff: 0.22 },
    { x: 22.8, z: gateZ, w: 7.8, d: 7.2, roofW: 10.2, roofD: 9.2, role: 'drum' as const, yOff: 0.22 },
    { x: -23.3, z: -0.6, w: 7.2, d: 6.6, roofW: 9.6, roofD: 8.8, role: 'wing' as const, yOff: -0.05 },
    { x: 23.3, z: -0.6, w: 7.2, d: 6.6, roofW: 9.6, roofD: 8.8, role: 'wing' as const, yOff: -0.05 },
    { x: -23.3, z: 8.4, w: 7.6, d: 7.2, roofW: 10.2, roofD: 9.4, role: 'wing' as const, yOff: 0.16 },
    { x: 23.3, z: 8.4, w: 7.6, d: 7.2, roofW: 10.2, roofD: 9.4, role: 'wing' as const, yOff: 0.16 }
  ];

  for (const wp of wingPavSpecs) {
    const wUpperY = hallFloorY + 4.65 + wp.yOff;
    const uW = wp.w * 0.84;
    const uD = wp.d * 0.84;
    const uColH = wp.role === 'bell' || wp.role === 'drum' ? 2.55 : 2.30;
    addBox(crimsonParts, uW + 0.25, 0.24, uD + 0.25, wp.x, wUpperY + 0.12, wp.z);

    // Recessed dark-crimson multi-bay louvered shutters (`Cửa Lá Sách`) + subtle dark frieze (NO garish flat yellow stripe! NM-08!)
    if (wp.role !== 'bell' && wp.role !== 'drum') {
      addBox(voidParts, uW * 0.80, uColH * 0.86, uD * 0.80, wp.x, wUpperY + 0.24 + uColH * 0.43, wp.z);
      for (let lv = 0; lv < 5; lv++) {
        const ly = wUpperY + 0.62 + lv * 0.34;
        addBox(crimsonParts, uW * 0.86, 0.08, uD * 0.86, wp.x, ly, wp.z);
      }
      addBox(crimsonParts, uW * 0.88, 0.34, uD * 0.88, wp.x, wUpperY + 0.24 + uColH - 0.18, wp.z);
    }

    const hx = uW * 0.46;
    const hz = uD * 0.46;
    for (const ox of [-hx, 0, hx]) {
      for (const oz of [-hz, hz]) {
        addCyl(crimsonParts, 0.13, 0.16, uColH, 8, wp.x + ox, wUpperY + 0.24 + uColH * 0.5, wp.z + oz);
      }
    }
    for (const ox of [-hx, hx]) {
      addCyl(crimsonParts, 0.13, 0.16, uColH, 8, wp.x + ox, wUpperY + 0.24 + uColH * 0.5, wp.z);
    }
    // Ceiling cap STRICTLY inside column footprint so ZERO grey wood slab pokes under eaves! (NM-01!)
    addBox(crimsonParts, uW + 0.1, 0.20, uD + 0.1, wp.x, wUpperY + 0.20 + uColH, wp.z);

    const balY = wUpperY + 0.24;
    terracottaBalParts.push(
      ...createPiercedBalustradeParts(wp.x - hx, wp.z + hz, wp.x + hx, wp.z + hz, balY, 0.72, 'chu_van'),
      ...createPiercedBalustradeParts(wp.x - hx, wp.z - hz, wp.x + hx, wp.z - hz, balY, 0.72, 'chu_van'),
      ...createPiercedBalustradeParts(wp.x - hx, wp.z - hz, wp.x - hx, wp.z + hz, balY, 0.72, 'chu_van'),
      ...createPiercedBalustradeParts(wp.x + hx, wp.z - hz, wp.x + hx, wp.z + hz, balY, 0.72, 'chu_van')
    );

    if (wp.role === 'bell') {
      addCyl(crimsonParts, 0.10, 0.12, 2.15, 8, wp.x - 1.1, balY + 1.08, wp.z);
      addCyl(crimsonParts, 0.10, 0.12, 2.15, 8, wp.x + 1.1, balY + 1.08, wp.z);
      addBox(crimsonParts, 2.55, 0.20, 0.24, wp.x, balY + 2.15, wp.z);
      bronzeParts.push(...createBronzeBellParts(wp.x, balY + 0.72, wp.z, 1.1));
    } else if (wp.role === 'drum') {
      addCyl(crimsonParts, 0.10, 0.12, 1.35, 8, wp.x - 0.9, balY + 0.68, wp.z);
      addCyl(crimsonParts, 0.10, 0.12, 1.35, 8, wp.x + 0.9, balY + 0.68, wp.z);
      addBox(crimsonParts, 2.05, 0.18, 0.22, wp.x, balY + 0.72, wp.z);
      addCyl(woodParts, 0.72, 0.72, 1.36, 8, wp.x, balY + 1.38, wp.z, Math.PI * 0.5, 0);
      addCyl(marbleParts, 0.66, 0.66, 0.08, 8, wp.x, balY + 1.38, wp.z - 0.68, Math.PI * 0.5, 0);
      addCyl(marbleParts, 0.66, 0.66, 0.08, 8, wp.x, balY + 1.38, wp.z + 0.68, Math.PI * 0.5, 0);
      addCyl(goldParts, 0.74, 0.74, 0.10, 8, wp.x, balY + 1.38, wp.z - 0.62, Math.PI * 0.5, 0);
      addCyl(goldParts, 0.74, 0.74, 0.10, 8, wp.x, balY + 1.38, wp.z + 0.62, Math.PI * 0.5, 0);
    }

    // Velvety Deep Emerald-Jade Thanh Lưu Ly Roof + Grounded Flush Ceramic-Mosaic Hip Ridges & Con Xô! (NM-03, NM-04, NM-06!)
    const wRoof2Y = wUpperY + 0.24 + uColH;
    const wRoof2H = wp.role === 'bell' || wp.role === 'drum' ? 3.25 : 2.95;
    const wRoof2 = createHueImperialHipRoofGeometry(wp.roofW, wp.roofD, 3.2, 1.2, wRoof2H, 0.24, 8, 6);
    wRoof2.translate(wp.x, wRoof2Y, wp.z);
    jadeRoofParts.push(wRoof2);
    addBox(ceramicParts, 3.4, 0.34, 0.38, wp.x, wRoof2Y + wRoof2H + 0.12, wp.z);
    const wingFinials = createRoofFinialSetParts(wp.x, wRoof2Y + wRoof2H + 0.16, wp.z, 3.4, 0, 0.88, true);
    ceramicParts.push(...wingFinials.mainParts);
    goldParts.push(...wingFinials.goldParts);
    addFlushHipRidges(wp.x, wRoof2Y, wp.z, wp.roofW, wp.roofD, 3.2, 1.2, wRoof2H, 0.24, 0.12, 0.86);
  }

  // 2.5. Relocate 9 Cửu Đỉnh Imperial Bronze Urns + Cycad Bed to REAR courtyard behind Ngọ Môn (z = -24..-44, historically accurate near Hiển Lâm Các!)
  for (let i = 0; i < 9; i++) {
    const isCaoDinh = i === 4;
    const ux = 14.4 + (isCaoDinh ? 0.75 : 0);
    const uz = -24.0 - i * 2.55;
    addBox(marbleParts, 1.85, 0.14, 1.85, ux, 0.22, uz);
    const urn = createImperialUrnParts(ux, 0.29, uz, isCaoDinh ? 1.24 : 1.14);
    stoneParts.push(...urn.stoneParts);
    cuuDinhParts.push(...urn.bronzeParts);
  }
  addBox(brickParts, 1.8, 0.28, 20.0, 11.4, 0.22, -34.0);

  // 2.55. HIỂN LÂM CÁC (3-Tiered 17m Monumental Imperial Memorial Pavilion behind Cửu Đỉnh — ref 113_dai_noi_hue_hien_lam_cac.jpg!)
  //       + Lầu Ngũ Phụng 1st-Floor Royal Palanquin (*Kiệu Hoàng Đế*) & Ngọ Môn Portal Ceiling Cross-Beams (ref 111 & 112!)
  const hlcX = 22.8;
  const hlcZ = -18.5;
  addBox(stoneParts, 15.6, 0.85, 11.4, hlcX, 0.42, hlcZ);
  addBox(batTrangParts, 15.0, 0.10, 10.8, hlcX, 0.88, hlcZ);
  // Tier 1: open central 3-bay crimson colonnade flanked by yellow-brick side chambers with pierced lattice windows (ref 113)
  const hlcY0 = 0.92;
  for (const side of [-1, 1]) {
    addBox(brickParts, 3.8, 3.8, 7.8, hlcX + side * 5.2, hlcY0 + 1.9, hlcZ);
    addBox(marbleParts, 1.35, 1.15, 0.16, hlcX + side * 5.2, hlcY0 + 2.1, hlcZ + 3.92);
  }
  for (const cxOff of [-2.8, -0.95, 0.95, 2.8]) {
    for (const czOff of [-3.6, 3.6]) {
      addCyl(crimsonParts, 0.18, 0.22, 3.8, 8, hlcX + cxOff, hlcY0 + 1.9, hlcZ + czOff);
    }
  }
  const hlcRoof1 = createVietnameseCurvedRoofGeometry(16.8, 12.2, 11.2, 6.8, 2.15, 0.48);
  hlcRoof1.translate(hlcX, hlcY0 + 3.8, hlcZ);
  centralRoofParts.push(hlcRoof1);
  // Tier 2: crimson timber gallery with pierced balustrade & Hoàng Lưu Ly roof
  const hlcY1 = hlcY0 + 5.35;
  addBox(crimsonParts, 10.2, 2.85, 6.6, hlcX, hlcY1 + 1.42, hlcZ);
  addBox(woodParts, 10.8, 0.55, 7.2, hlcX, hlcY1 + 0.35, hlcZ);
  const hlcRoof2 = createVietnameseCurvedRoofGeometry(12.2, 8.8, 6.8, 3.8, 2.05, 0.52);
  hlcRoof2.translate(hlcX, hlcY1 + 2.85, hlcZ);
  centralRoofParts.push(hlcRoof2);
  // Tier 3: crowning sacred chamber & golden dragon ridge finials reaching ~16.8m
  const hlcY2 = hlcY1 + 4.35;
  addBox(crimsonParts, 6.2, 2.45, 4.2, hlcX, hlcY2 + 1.22, hlcZ);
  const hlcRoof3 = createVietnameseCurvedRoofGeometry(8.2, 6.2, 3.2, 1.2, 2.35, 0.58);
  hlcRoof3.translate(hlcX, hlcY2 + 2.45, hlcZ);
  centralRoofParts.push(hlcRoof3);
  const hlcFinials = createRoofFinialSetParts(hlcX, hlcY2 + 4.75, hlcZ, 3.4, 0, 0.82, true);
  centralRoofParts.push(...hlcFinials.mainParts);
  goldParts.push(...hlcFinials.goldParts);

  // Interior Stone Lintel Ceiling Cross-Beams inside Ngọ Môn's 3 central portals + Gilded Royal Palanquin (*Kiệu Bát Cống*) inside Story 1 of Lầu Ngũ Phụng
  for (const p of centralPortals) {
    for (let bz = -3.6; bz <= 3.6; bz += 1.8) {
      addBox(stoneParts, p.openW, 0.24, 0.32, p.x, p.openH - 0.12, gateZ + bz);
    }
  }
  addBox(goldParts, 3.6, 0.16, 1.45, 0, hallFloorY + 0.65, gateZ); // palanquin carrying poles
  addBox(crimsonParts, 1.55, 1.25, 1.25, 0, hallFloorY + 1.32, gateZ);
  const kieuRoof = createVietnameseCurvedRoofGeometry(2.1, 1.85, 0.6, 0.5, 0.72, 0.28);
  kieuRoof.translate(0, hallFloorY + 1.95, gateZ);
  goldParts.push(kieuRoof);
  // Carved Imperial Dragon Screen (*Bình Phong Sơn Son Thếp Vàng*) & flanking *Bát Bửu* gilded weapon stands inside Lầu Ngũ Phụng
  addBox(crimsonParts, 3.8, 2.35, 0.18, 0, hallFloorY + 1.22, gateZ - 2.35);
  addBox(goldParts, 3.96, 0.16, 0.24, 0, hallFloorY + 2.42, gateZ - 2.35);
  for (const side of [-1, 1]) {
    addBox(crimsonParts, 0.28, 0.92, 1.55, side * 3.1, hallFloorY + 0.46, gateZ - 0.8);
    for (const wz of [-0.55, -0.18, 0.18, 0.55]) {
      addCyl(goldParts, 0.025, 0.03, 2.55, 5, side * 3.1, hallFloorY + 1.32, gateZ - 0.8 + wz);
    }
    // Carved stone lotus plinths (`HV-C02`) flanking the Hiển Lâm Các ceremonial stair approach
    addBox(stoneParts, 0.95, 0.65, 0.95, hlcX + side * 3.4, 0.75, hlcZ + 6.4);
    stoneParts.push(...createLotusPetalRingParts(hlcX + side * 3.4, 1.12, hlcZ + 6.4, 0.36, 10, 1, false));
    addCyl(goldParts, 0.28, 0.22, 0.72, 8, hlcX + side * 3.4, 1.42, hlcZ + 6.4);
    // Phượng hoàng (`HV-B01`) seated flush on Story-1 eave corners & Chữ Thọ (`HV-D02`) adorning Hiển Lâm Các
    goldParts.push(...createPhoenixFinialParts(side * 13.4, hallFloorY + 4.10, gateZ + 5.8, side < 0 ? 0.5 : -0.5, 0.78, 'single'));
    marbleParts.push(...createShouCharacterParts(hlcX + side * 5.2, hlcY0 + 2.1, hlcZ + 4.02, 0.36, 'tron', 0));
  }
  // P0/P1 Đại Nội Huế Motif Upgrades (MOTIF_PLAN_MIEN_TRUNG.md MT-001..MT-022):
  // - Hemispherical bronze door studs (`HV-D14`) on Ngọ Môn central portals
  // - Carved Cửa Võng (`HV-D12`) inside Lầu Ngũ Phụng + Key-fret (`HV-D01`) & Wave (`HV-D06`) bands along Đại Triều terrace
  // - Cửu Đỉnh bas-relief panels (`HV-E05`) on Hiển Lâm Các forecourt plinth
  bronzeParts.push(
    ...createDoorStudGridParts(-1.25, 2.25, gateZ + 4.15, 1.5, 2.8, 5, 4, 0),
    ...createDoorStudGridParts(1.25, 2.25, gateZ + 4.15, 1.5, 2.8, 5, 4, 0)
  );
  goldParts.push(...createCuaVongParts(0, hallFloorY + 3.25, gateZ + 2.35, 3.8, 0.85, 0, 'long_phung'));
  bronzeParts.push(...createBasReliefPanelParts(hlcX, 0.52, hlcZ + 5.78, 3.2, 0.72, 0, 'cuu_dinh'));
  stoneParts.push(
    ...createMotifBandParts('hoi_van', -12.0, gateZ + 5.65, 12.0, gateZ + 5.65, 0.35, 0.16, 0.05),
    ...createMotifBandParts('song_nuoc', hlcX - 7.5, hlcZ + 5.72, hlcX + 7.5, hlcZ + 5.72, 0.25, 0.14, 0.05)
  );
  tagMotifIds(group, [
    'HV-A03', 'HV-A04', 'HV-A06', 'HV-B01', 'HV-B03', 'HV-C02', 'HV-C03', 'HV-C13',
    'HV-D01', 'HV-D02', 'HV-D04', 'HV-D06', 'HV-D10', 'HV-D12', 'HV-D14', 'HV-D15',
    'HV-E05', 'HV-E06', 'HV-H11', 'HV-I01', 'HV-J01', 'HV-J02', 'HV-J03', 'HV-J04',
    'HV-NEW-MT-15', 'HV-NEW-MT-16'
  ]);

  // 2.6. Relocate 8 Nguyễn Dynasty Bronze Cannons (*Thần Công*) out of immediate U-forecourt to outer terrace flanks (clean Photo 2 plaza!)
  const cannonPlacements: Array<[number, number, number]> = [
    [-21.0, 44.5, 0],
    [-25.5, 44.5, 0],
    [-30.0, 44.5, 0],
    [-34.5, 44.5, 0],
    [21.0, 44.5, 0],
    [25.5, 44.5, 0],
    [30.0, 44.5, 0],
    [34.5, 44.5, 0]
  ];
  // Outer Thanh-Stone Royal Forecourt Plaza (*Quảng Trường Ngọ Môn*) sealing the depressed meadow/waterline under Tứ Trụ Nghi Môn & Cửu Vị Thần Công
  addBox(stoneParts, 60.0, 3.14, 21.5, 9.0, -1.23, 50.2);
  addBox(marbleParts, 60.6, 0.24, 0.72, 9.0, 0.42, 60.8);
  addBox(marbleParts, 0.72, 0.24, 21.6, 39.0, 0.42, 50.2);
  // Raised Imperial Brick & Thanh-Stone Ceremonial Artillery Terrace for Cửu Vị Thần Công cannons (replaces cannons resting on bare uneven grass!)
  addBox(brickParts, 19.2, 0.56, 5.4, 27.75, 0.42, 44.5);
  addBox(marbleParts, 19.8, 0.16, 5.8, 27.75, 0.72, 44.5);
  for (const [canX, canZ, canRot] of cannonPlacements) {
    const cy = 0.78;
    for (const sx of [-0.42, 0.42]) {
      addBox(crimsonParts, 0.16, 0.65, 2.35, canX + sx, cy + 0.56, canZ, canRot);
      for (const wz of [-0.68, 0.68]) {
        addCyl(woodParts, 0.34, 0.34, 0.14, 8, canX + sx * 1.32, cy + 0.34, canZ + wz, 0, 0, Math.PI * 0.5);
      }
    }
    addBox(woodParts, 0.86, 0.18, 1.85, canX, cy + 0.45, canZ, canRot);
    addCyl(bronzeParts, 0.15, 0.24, 3.15, 8, canX, cy + 0.96, canZ + 0.28, Math.PI * 0.5 - 0.08, canRot);
    addCyl(bronzeParts, 0.11, 0.11, 1.15, 8, canX, cy + 0.94, canZ + 0.10, 0, 0, Math.PI * 0.5);
    const cascabel = new THREE.SphereGeometry(0.14, 8, 6);
    cascabel.translate(canX, cy + 0.84, canZ - 1.35);
    bronzeParts.push(cascabel);
  }

  // 2.7. Photo 2 Foreground Landscape: TWO Velvety Dense Fibonacci-Distributed Emerald Ornamental Bushes (ZERO poking core! NM-23!)
  const bushCoreParts: THREE.BufferGeometry[] = [];
  const moatBalParts: THREE.BufferGeometry[] = [];
  const addSculptedDomeBush = (bx: number, bz: number, rx: number, ry: number, rz: number, seed: number, dense = true) => {
    const bRand = mulberry32(seed);
    // Deeply tucked dark-forest shadow core (`0.38x` radius -> NEVER pokes through outer foliage! NM-23)
    const core = new THREE.DodecahedronGeometry(1.0, 1);
    core.scale(rx * 0.38, ry * 0.38, rz * 0.38);
    core.translate(bx, ry * 0.42, bz);
    bushCoreParts.push(colorizeForMerge(core, '#0a2208'));

    const cardCount = dense ? 260 : 72;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const sunX = -0.55;
    const sunY = 0.72;
    const sunZ = 0.42;
    const cDark = new THREE.Color('#0c2c0a');
    const cMid = new THREE.Color('#286e18');
    const cLit = new THREE.Color('#5cb52e');
    const tmpCol = new THREE.Color();

    for (let k = 0; k < cardCount; k++) {
      // Uniform Fibonacci hemisphere spiral eliminates bald patches & spiky silhouette gaps!
      const frac = (k + 0.5) / cardCount;
      const ny = Math.pow(frac, 0.78); // 0..1 from base to crown
      const ringR = Math.sqrt(Math.max(0.02, 1.0 - ny * ny));
      const theta = k * goldenAngle + bRand() * 0.35;
      const nx = Math.cos(theta) * ringR;
      const nz = Math.sin(theta) * ringR;
      const jitterR = 0.86 + bRand() * 0.20;
      const px = bx + nx * rx * jitterR;
      const pz = bz + nz * rz * jitterR;
      const py = 0.48 + ny * ry * 0.90;

      const cardW = (0.30 + bRand() * 0.14) * Math.min(rx, rz) * 1.45;
      const cardH = cardW * (0.85 + bRand() * 0.25);
      const card = new THREE.PlaneGeometry(cardW, cardH);
      card.rotateX((bRand() - 0.5) * 0.95);
      card.rotateY(theta + (bRand() - 0.5) * 1.2);
      card.rotateZ((bRand() - 0.5) * 0.65);
      card.translate(px, py, pz);

      // Directional sun-to-shadow shading across dome (bright sunlit upper-left -> velvety dark forest base!)
      const sunDot = Math.max(0, Math.min(1, nx * sunX + ny * sunY + nz * sunZ + 0.35));
      if (sunDot < 0.5) {
        tmpCol.copy(cDark).lerp(cMid, sunDot * 2.0);
      } else {
        tmpCol.copy(cMid).lerp(cLit, (sunDot - 0.5) * 2.0);
      }
      foliageParts.push(colorizeForMerge(card, `#${tmpCol.getHexString()}`));
    }
  };
  // Carved Thanh-stone heritage planter curbs grounding the 3 forecourt ornamental bushes
  for (const [pbx, pbz, pr] of [[16.6, 16.0, 2.4], [23.8, 16.2, 2.6], [26.8, 14.8, 2.0]]) {
    addCyl(stoneParts, pr, pr + 0.14, 0.52, 8, pbx, 0.26, pbz);
  }
  addSculptedDomeBush(16.6, 16.0, 2.35, 3.65, 2.25, 18331, true);
  addSculptedDomeBush(23.8, 16.2, 2.55, 4.10, 2.35, 18332, true);
  addSculptedDomeBush(26.8, 14.8, 1.90, 2.95, 1.90, 18333, true);

  // Lean quaternion-branched Huế Imperial *Phượng Vĩ* & *Cây Sứ* Shade Trees framing outer Ngọ Môn plaza & right hillside (0 new materials!)
  const hueUpVec = new THREE.Vector3(0, 1, 0);
  const addHueParkTree = (tx: number, tz: number, height: number, isFlame: boolean, seed: number) => {
    const tRand = mulberry32(seed);
    const [twx, twz] = localToWorld(tx, tz);
    const baseY = Math.max(0.32, ctx.getHeight(twx, twz) - yBase);
    const p0 = new THREE.Vector3(tx, baseY - 0.5, tz);
    const pFork = new THREE.Vector3(tx + (tRand() - 0.5) * 0.35, baseY + height * 0.46, tz + (tRand() - 0.5) * 0.35);
    const addLimb = (a: THREE.Vector3, b: THREE.Vector3, rT: number, rB: number) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      if (len < 0.05) return;
      const c = new THREE.CylinderGeometry(rT, rB, len, 5, 1);
      const q = new THREE.Quaternion().setFromUnitVectors(hueUpVec, dir.normalize());
      c.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
      woodParts.push(c);
    };
    addLimb(p0, pFork, height * 0.022, height * 0.036);
    const colors = isFlame
      ? ['#2a5d26', '#38702e', '#d63b28', '#e55432']
      : ['#234f23', '#30652b', '#417834', '#50893d'];
    const addCanopy = (cx: number, cy: number, cz: number, span: number, hex: string) => {
      const yaw0 = tRand() * Math.PI;
      for (let k = 0; k < 3; k++) {
        const pl = new THREE.PlaneGeometry(span, span * 0.88);
        pl.rotateX((tRand() - 0.5) * 0.30);
        pl.rotateY(yaw0 + k * (Math.PI / 3));
        pl.translate(cx, cy, cz);
        foliageParts.push(colorizeForMerge(pl, hex));
      }
      const cap = new THREE.PlaneGeometry(span * 0.98, span * 0.98);
      cap.rotateX(-Math.PI * 0.5);
      cap.translate(cx, cy + span * 0.16, cz);
      foliageParts.push(colorizeForMerge(cap, hex));
    };
    const baseYaw = tRand() * Math.PI * 2;
    for (let b = 0; b < 4; b++) {
      const ang = baseYaw + (b / 4) * Math.PI * 2 + (tRand() - 0.5) * 0.36;
      const reach = height * (0.26 + tRand() * 0.12);
      const pTip = new THREE.Vector3(pFork.x + Math.cos(ang) * reach, baseY + height * (0.72 + tRand() * 0.14), pFork.z + Math.sin(ang) * reach);
      addLimb(pFork, pTip, height * 0.010, height * 0.020);
      const hex = colors[Math.floor(tRand() * colors.length)];
      addCanopy(pTip.x, pTip.y, pTip.z, height * 0.50, hex);
      // Mid-bough secondary foliage spray softens fork silhouette (zero bare Y-stick look)
      const pMid = new THREE.Vector3().lerpVectors(pFork, pTip, 0.58);
      addCanopy(pMid.x, pMid.y + height * 0.04, pMid.z, height * 0.38, colors[(b + 1) % colors.length]);
    }
    addCanopy(pFork.x, baseY + height * 0.88, pFork.z, height * 0.56, isFlame ? '#d9412a' : '#3a7130');
  };
  const hueParkTrees: Array<[number, number, number, boolean]> = [
    [35.5, 52.0, 10.5, true],
    [40.5, 44.0, 12.2, false],
    [42.0, 32.0, 13.5, true],
    [45.0, 22.0, 14.5, false],
    [41.0, 12.0, 13.0, false],
    [48.0, 6.0, 15.0, false],
    [52.0, 18.0, 15.5, false],
    [50.0, 30.0, 14.0, true],
    [-34.0, 34.0, 11.5, true],
    [-38.5, 24.0, 13.0, false]
  ];
  hueParkTrees.forEach(([tx, tz, th, isFlame], idx) => {
    addHueParkTree(tx, tz, th, isFlame, 18900 + idx * 31);
  });

  // Expanded Lush Tropical Park Canopy Screen blocking far-left distant pagoda & background skyline cliffs (NM-25!)
  for (const [lx, lz, sc, sd] of [
    [-36.5, -14.0, 1.85, 701],
    [-42.0, -4.0, 2.05, 702],
    [-38.5, 6.0, 1.85, 703],
    [-46.0, 9.5, 2.20, 708],
    [-48.0, 16.5, 2.15, 709],
    [-35.0, 16.0, 1.75, 710],
    [35.0, -14.0, 1.50, 704],
    [34.5, 2.0, 1.55, 705],
    [38.0, 9.5, 1.65, 706],
    [39.5, 14.2, 1.45, 707]
  ]) {
    addCyl(woodParts, 0.26 * sc, 0.42 * sc, 4.8 * sc, 6, lx, 2.4 * sc, lz);
    addSculptedDomeBush(lx, lz, 3.6 * sc, 4.8 * sc, 3.6 * sc, sd, false);
  }
  // Weathered citadel garden wall section at far-right terrace edge (Photo 2 right edge! NM-17)
  addBox(brickParts, 8.5, 3.4, 1.2, 34.5, 1.7, 13.8);
  addBox(stoneParts, 8.8, 0.24, 1.45, 34.5, 3.5, 13.8);

  // Vintage Dark-Iron 3-Globe Streetlamps with fluted base, wrought-iron scroll curls & dark iron cap finials (unlit frosted glass daytime! NM-24!)
  for (const [lx, lz] of [
    [25.8, 18.0],
    [13.2, 15.6],
    [-23.2, 16.4]
  ]) {
    addCyl(bronzeParts, 0.14, 0.24, 0.72, 6, lx, 0.36, lz);
    addCyl(bronzeParts, 0.055, 0.09, 4.65, 8, lx, 2.95, lz);
    for (const s of [-1, 1]) {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(lx, 4.95, lz),
        new THREE.Vector3(lx + s * 0.24, 4.84, lz),
        new THREE.Vector3(lx + s * 0.44, 5.20, lz)
      ]);
      bronzeParts.push(new THREE.TubeGeometry(armCurve, 6, 0.024, 5, false));
      const curl = new THREE.TorusGeometry(0.10, 0.016, 4, 8, Math.PI * 1.4);
      curl.translate(lx + s * 0.22, 4.82, lz);
      bronzeParts.push(curl);
    }
    for (const gxOff of [-0.44, 0, 0.44]) {
      const gy = gxOff === 0 ? 5.48 : 5.34;
      const globe = new THREE.SphereGeometry(0.135, 7, 5);
      globe.translate(lx + gxOff, gy, lz);
      lampGlobeParts.push(globe);
      // Dark wrought-iron finial cap crowning each opal globe
      const cap = new THREE.CylinderGeometry(0.015, 0.065, 0.11, 6);
      cap.translate(lx + gxOff, gy + 0.145, lz);
      bronzeParts.push(cap);
    }
  }

  // 3. Kim Thủy Moat: Dark-Weathered Mossy Recessed-Panel Balustrades (`hue_moat_panel`, ZERO white wagon wheels! NM-18!),
  //    Deep Mirror Water (`0x32444d`), 5 Organic Dark-Olive Lily Drifts + Pink Lotus Buds (`NM-22`) & Flush Bridge Mouth (`NM-20`)!
  const bridgeZStart = 20.5;
  const bridgeZEnd = 39.5;
  const bridgeLen = bridgeZEnd - bridgeZStart;
  const bridgeMidZ = (bridgeZStart + bridgeZEnd) * 0.5;
  const bridgeWidth = 9.4;

  const moatRimW = 68.0;
  const sideEmbankW = (moatRimW - bridgeWidth) * 0.5;
  const sideEmbankX = bridgeWidth * 0.5 + sideEmbankW * 0.5;
  for (const s of [-1, 1]) {
    addBox(moatRubbleParts, sideEmbankW, 2.45, 1.65, s * sideEmbankX, -0.78, bridgeZStart - 0.55);
    addBox(moatBalParts, sideEmbankW + 0.2, 0.24, 1.85, s * sideEmbankX, 0.48, bridgeZStart - 0.55);
    addBox(moatRubbleParts, sideEmbankW, 2.45, 1.65, s * sideEmbankX, -0.78, bridgeZEnd + 0.55);
  }
  for (const mxSide of [-moatRimW * 0.5, moatRimW * 0.5]) {
    addBox(moatRubbleParts, 1.65, 2.45, bridgeLen + 2.4, mxSide, -0.78, bridgeMidZ);
  }
  addBox(moatRubbleParts, 1.65, 2.45, 12.0, 31.5, -0.78, bridgeZStart - 6.2);
  addBox(moatBalParts, 1.85, 0.24, 12.2, 31.5, 0.48, bridgeZStart - 6.2);
  moatBalParts.push(
    ...createPiercedBalustradeParts(-31.5, bridgeZStart - 0.55, -bridgeWidth * 0.5 - 0.3, bridgeZStart - 0.55, 0.60, 0.88, 'hue_moat_panel'),
    ...createPiercedBalustradeParts(bridgeWidth * 0.5 + 0.3, bridgeZStart - 0.55, 31.5, bridgeZStart - 0.55, 0.60, 0.88, 'hue_moat_panel'),
    ...createPiercedBalustradeParts(31.5, bridgeZStart - 0.55, 31.5, bridgeZStart - 12.0, 0.60, 0.88, 'hue_moat_panel')
  );

  // Mirror-reflective dark ink-emerald Kim Thủy Moat Water (`0x32444d` deep reflection absorption — NM-22!)
  const moatWaterY = -0.72;
  const moatWaterGeo = new THREE.PlaneGeometry(moatRimW - 1.4, bridgeLen - 0.6);
  const useLiveMirror =
    typeof window !== 'undefined' &&
    Boolean(ctx.renderer && ctx.renderer.domElement && ctx.renderer.domElement.width > 0);
  let moatWaterObj: THREE.Object3D;
  if (useLiveMirror) {
    const reflector = new Reflector(moatWaterGeo, {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x32444d
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(0, moatWaterY, bridgeMidZ);
    moatWaterObj = reflector;
  } else {
    moatWaterGeo.rotateX(-Math.PI / 2);
    moatWaterGeo.translate(0, moatWaterY, bridgeMidZ);
    const moatWaterMat = ctx.huePack?.moatReflectiveWaterMat ?? ctx.materials.granite;
    const mMesh = new THREE.Mesh(moatWaterGeo, moatWaterMat);
    mMesh.receiveShadow = true;
    moatWaterObj = mMesh;
  }

  // 5 Natural Organic Dark-Olive/Bronze Lily Pad Drifts hugging bridge shadow & rubble banks + 14 Pink Lotus Buds (NM-22!)
  const moatRand = mulberry32(180205);
  const driftCenters: Array<[number, number, number]> = [
    [9.2, bridgeZStart + 2.8, 3.8],
    [16.5, bridgeZStart + 4.4, 4.2],
    [24.0, bridgeZStart + 2.4, 3.2],
    [-9.5, bridgeZStart + 3.2, 4.0],
    [-19.0, bridgeZStart + 5.0, 4.5]
  ];
  const padTones = ['#23361a', '#353a1e', '#382a26', '#1e3018'];
  for (let i = 0; i < 120; i++) {
    const [dcx, dcz, dRad] = driftCenters[i % driftCenters.length];
    const ang = moatRand() * Math.PI * 2;
    const r = Math.sqrt(moatRand()) * dRad;
    const lx = dcx + Math.cos(ang) * r * 1.35;
    const lz = Math.max(bridgeZStart + 0.55, Math.min(bridgeZEnd - 0.6, dcz + Math.sin(ang) * r * 0.85));
    const padR = 0.16 + moatRand() * 0.18;
    const pad = createNotchedLotusPadGeometry(padR, 9);
    pad.rotateY(moatRand() * Math.PI * 2);
    pad.translate(lx, moatWaterY + 0.03, lz);
    lotusLeafParts.push(colorizeForMerge(pad, padTones[Math.floor(moatRand() * padTones.length)]));
    if (i < 22) {
      const bud = new THREE.CylinderGeometry(0.016, 0.078, 0.17, 6);
      bud.translate(lx, moatWaterY + 0.13, lz);
      lotusLeafParts.push(colorizeForMerge(bud, i % 3 === 0 ? '#e394a9' : '#c66882'));
    }
  }
  // Round 35 Hero Upgrade (1:1 ref 17_ngo_mon_hue.jpg): Grounded Thanh-stone lotus-bud newel finials (*nụ sen đá thanh*)
  // seated flush atop the existing Cầu Trung Đạo bridge piers & inner Kim Thủy moat balustrade (0 floating blocks!)
  for (let px = -30.0; px <= 30.0; px += 4.0) {
    if (Math.abs(px) < bridgeWidth * 0.5 + 0.4) continue;
    addBox(marbleParts, 0.34, 0.10, 0.34, px, 1.48, bridgeZStart - 0.55);
    addCyl(marbleParts, 0.04, 0.11, 0.20, 6, px, 1.62, bridgeZStart - 0.55);
  }
  for (const side of [-1, 1]) {
    const bx = side * (bridgeWidth * 0.5 + 0.24);
    for (let bz = bridgeZStart + 1.0; bz <= bridgeZEnd - 1.0; bz += 3.0) {
      addBox(marbleParts, 0.32, 0.10, 0.32, bx, 1.48, bz);
      addCyl(marbleParts, 0.04, 0.10, 0.18, 6, bx, 1.61, bz);
    }
  }

  // Bridge piers & arched spandrel STRICTLY BELOW stone roadway (pierTopY <= 0.16 -> ZERO rubble bar at bridge mouth! NM-20!)
  const numArches = 3;
  const archSpan = bridgeLen / numArches;
  const pierZs = [
    bridgeZStart + 1.4,
    bridgeZStart + archSpan,
    bridgeZStart + archSpan * 2.0,
    bridgeZEnd - 1.4
  ];
  for (const pz of pierZs) {
    const [wx, wz] = localToWorld(0, pz);
    const groundOffset = ctx.getHeight(wx, wz) - yBase;
    const botY = Math.min(-2.4, groundOffset - 2.2);
    const pierTopY = 0.14;
    const pierH = pierTopY - botY;
    addBox(moatRubbleParts, bridgeWidth + 0.15, pierH, 1.25, 0, botY + pierH * 0.5, pz);
  }

  // Properly proportioned submerged arched spandrel (`archWidth = 2.0 < height = 1.32` -> top at +0.16, strictly BELOW bridge deck 0.30..0.58! NM-20)
  const centralArchWall = createArchedWallGeometry(bridgeLen - 1.8, 1.32, bridgeWidth - 0.30, 2.0, 0.96);
  centralArchWall.rotateY(Math.PI * 0.5);
  centralArchWall.translate(0, -1.16, bridgeMidZ);
  moatRubbleParts.push(centralArchWall);

  // Continuous flush stone roadway extending seamlessly ±1.1m into forecourt & outer approach (0.0m rubble step bar! NM-20)
  const bridgeSegs = 10;
  const deckZ0 = bridgeZStart - 1.1;
  const deckZ1 = bridgeZEnd + 1.1;
  for (let s = 0; s < bridgeSegs; s++) {
    const tm = (s + 0.5) / bridgeSegs;
    const bz = THREE.MathUtils.lerp(deckZ0, deckZ1, tm);
    const crownY = 0.44 + 0.04 * Math.sin(tm * Math.PI);
    const segLen = (deckZ1 - deckZ0) / bridgeSegs + 0.14;
    addBox(stoneParts, bridgeWidth, 0.28, segLen, 0, crownY, bz);
  }
  const balSegs = 5;
  for (let bs = 0; bs < balSegs; bs++) {
    const t0 = bs / balSegs;
    const t1 = (bs + 1) / balSegs;
    const z0 = THREE.MathUtils.lerp(bridgeZStart, bridgeZEnd, t0);
    const z1 = THREE.MathUtils.lerp(bridgeZStart, bridgeZEnd, t1);
    const by = 0.62 + 0.04 * Math.sin(((t0 + t1) * 0.5) * Math.PI);
    for (const bx of [-bridgeWidth * 0.5 + 0.24, bridgeWidth * 0.5 - 0.24]) {
      moatBalParts.push(...createPiercedBalustradeParts(bx, z0, bx, z1, by, 0.86, 'hue_moat_panel'));
    }
  }

  // Relocated Tứ Trụ Nghi Môn Ceremonial Pillars seated cleanly atop the grand Thanh-stone Outer Royal Forecourt Plaza (z = 52.0, zero floating water!)
  for (const sx of [-bridgeWidth * 0.48, -bridgeWidth * 0.16, bridgeWidth * 0.16, bridgeWidth * 0.48]) {
    const isInner = Math.abs(sx) < bridgeWidth * 0.3;
    const pilH = isInner ? 6.0 : 4.6;
    const tz = 52.0;
    const pGroundY = 0.34;
    const baseSink = 0.45;
    addCyl(stoneParts, 0.34, 0.42, 0.68 + baseSink, 8, sx, pGroundY + (0.68 - baseSink) * 0.5, tz);
    addCyl(crimsonParts, 0.20, 0.24, pilH, 8, sx, pGroundY + 0.68 + pilH * 0.5, tz);
    addBox(marbleParts, 0.60, 0.20, 0.60, sx, pGroundY + 0.68 + pilH + 0.10, tz);
    goldParts.push(
      ...createGuardianBeastParts(sx, pGroundY + 0.68 + pilH + 0.20, tz, 0, isInner ? 0.62 : 0.48, 'nghe')
    );
  }

  // 4. UPGRADED 42m Kỳ Đài (Imperial Flag Tower) at local (-28, +48):
  // FIX Tier-1 buried brick bug -> 3 authentic sloped Vauban frustum weatheredImperialBrick tiers with stone corner/coping trims!
  const flagX = -28.0;
  const flagZ = 48.0;
  const [fwx, fwz] = localToWorld(flagX, flagZ);
  const fSink = Math.max(1.8, yBase - ctx.getHeight(fwx, fwz) + 2.2);

  // Grounded stone subterranean foundation apron ONLY below y = 0.0 (never buries Tier-1 brick!)
  addBox(stoneParts, 19.6, fSink, 19.6, flagX, -fSink * 0.5 + 0.06, flagZ);
  // 3 Sloped Vauban Frustum Brick Tiers totaling 16.5m (6.2m + 5.4m + 4.9m)
  addBatteredBox(brickParts, 16.8, 18.8, 16.8, 18.8, 6.2, flagX, 3.1, flagZ);
  addBox(marbleParts, 17.4, 0.32, 17.4, flagX, 6.2, flagZ);

  addBatteredBox(brickParts, 12.2, 14.0, 12.2, 14.0, 5.4, flagX, 6.2 + 2.7, flagZ);
  addBox(marbleParts, 12.8, 0.30, 12.8, flagX, 11.6, flagZ);

  addBatteredBox(brickParts, 8.6, 9.8, 8.6, 9.8, 4.9, flagX, 11.6 + 2.45, flagZ);
  addBox(marbleParts, 9.2, 0.32, 9.2, flagX, 16.5, flagZ);

  // Stone corner quoining trims along all 3 Vauban tiers + pierced brick/stone parapets
  for (const [botW, topW, y0, th] of [
    [18.8, 16.8, 0.0, 6.2],
    [14.0, 12.2, 6.2, 5.4],
    [9.8, 8.6, 11.6, 4.9]
  ]) {
    const midOff = (botW + topW) * 0.25;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBatteredBox(
          stoneParts,
          0.56,
          0.72,
          0.56,
          0.72,
          th,
          flagX + sx * midOff,
          y0 + th * 0.5,
          flagZ + sz * midOff
        );
      }
    }
  }

  for (const [tierW, tierY] of [
    [16.6, 6.36],
    [12.0, 11.75]
  ]) {
    const hw = tierW * 0.5 - 0.18;
    jadeRoofParts.push(
      ...createPiercedBalustradeParts(flagX - hw, flagZ - hw, flagX + hw, flagZ - hw, tierY, 0.85, 'hoa_chanh_ceramic'),
      ...createPiercedBalustradeParts(flagX - hw, flagZ + hw, flagX + hw, flagZ + hw, tierY, 0.85, 'hoa_chanh_ceramic'),
      ...createPiercedBalustradeParts(flagX - hw, flagZ - hw, flagX - hw, flagZ + hw, tierY, 0.85, 'hoa_chanh_ceramic'),
      ...createPiercedBalustradeParts(flagX + hw, flagZ - hw, flagX + hw, flagZ + hw, tierY, 0.85, 'hoa_chanh_ceramic')
    );
  }
  const kHw = 4.3;
  jadeRoofParts.push(
    ...createPiercedBalustradeParts(flagX - kHw, flagZ - kHw, flagX + kHw, flagZ - kHw, 16.66, 0.92, 'hoa_chanh_ceramic'),
    ...createPiercedBalustradeParts(flagX - kHw, flagZ + kHw, flagX + kHw, flagZ + kHw, 16.66, 0.92, 'hoa_chanh_ceramic'),
    ...createPiercedBalustradeParts(flagX - kHw, flagZ - kHw, flagX - kHw, flagZ + kHw, 16.66, 0.92, 'hoa_chanh_ceramic'),
    ...createPiercedBalustradeParts(flagX + kHw, flagZ - kHw, flagX + kHw, flagZ + kHw, 16.66, 0.92, 'hoa_chanh_ceramic')
  );

  // 25.5m Flagstaff Mast rising from y = 16.5m to 42.0m total height (with observation ring & cross-yardarm)
  addCyl(marbleParts, 0.44, 0.58, 12.5, 8, flagX, 16.5 + 6.25, flagZ);
  addCyl(crimsonParts, 0.24, 0.42, 13.0, 8, flagX, 29.0 + 6.5, flagZ);
  addCyl(goldParts, 0.95, 0.95, 0.22, 8, flagX, 29.0, flagZ); // mid-mast observation deck ring
  addBox(goldParts, 4.6, 0.16, 0.16, flagX, 34.8, flagZ);      // ceremonial cross-yardarm
  const mastFinial = new THREE.SphereGeometry(0.45, 7, 5);
  mastFinial.translate(flagX, 42.15, flagZ);
  goldParts.push(mastFinial);

  // Larger waving crimson silk national banner (9.6m x 5.8m) flying near the 42m peak
  const flagW = 9.6;
  const flagH = 5.8;
  const flagGeo = new THREE.PlaneGeometry(flagW, flagH, 30, 16);
  flagGeo.translate(flagW * 0.5 + 0.18, 0, 0);
  flagGeo.rotateY(-Math.PI * 0.5);
  flagGeo.translate(flagX, 38.6, flagZ);

  const crimsonClothMat = ctx.sharedShaders
    ? ctx.sharedShaders.getWavingFlag({ waveScale: 1.25, color: '#c81d18', showStar: true }).material
    : (() => {
      const res = createWavingSilkFlagMaterial({
        waveScale: 1.25,
        color: '#c81d18',
        showStar: true
      });
      ctx.extraMaterials.push(res.material);
      animatedUniforms.push(res.uniforms);
      return res.material;
    })();

  const stoneMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(stoneParts), 2.8),
    ctx.huePack?.thanhStoneMat ?? ctx.materials.stone
  );
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;

  // Weathered cool-grey Thanh stone coping (ZERO blinding pure-white marble glare!)
  const marbleMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(marbleParts), 2.6),
    ctx.huePack?.thanhStoneMat ?? ctx.materials.stone
  );
  marbleMesh.castShadow = false;
  marbleMesh.receiveShadow = true;

  const brickMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(brickParts), 2.2),
    ctx.huePack?.bastionBrickMat ?? ctx.materials.weatheredImperialBrick ?? ctx.materials.stone
  );
  brickMesh.castShadow = true;
  brickMesh.receiveShadow = true;

  const crimsonMesh = new THREE.Mesh(
    mergeNormalized(crimsonParts),
    ctx.huePack?.imperialCrimsonWoodMat ?? ctx.materials.crimsonLacquer
  );
  crimsonMesh.castShadow = true;
  crimsonMesh.receiveShadow = true;

  const centralRoofMesh = new THREE.Mesh(mergeNormalized(centralRoofParts), imperialGoldRoofMat);
  centralRoofMesh.castShadow = true;
  centralRoofMesh.receiveShadow = true;

  const jadeRoofMesh = new THREE.Mesh(
    mergeNormalized(jadeRoofParts),
    ctx.huePack?.thanhLuuLyMat ?? ctx.materials.jadeRoof ?? ctx.materials.darkRoof
  );
  jadeRoofMesh.castShadow = true;
  jadeRoofMesh.receiveShadow = true;

  const goldMesh = new THREE.Mesh(mergeNormalized(goldParts), ctx.materials.gold);
  goldMesh.castShadow = false;

  const bronzeMesh = new THREE.Mesh(
    mergeNormalized(bronzeParts),
    ctx.huePack?.antiqueBronzeCauldronMat ?? ctx.materials.bronze
  );
  bronzeMesh.castShadow = false;

  const cuuDinhMesh = new THREE.Mesh(
    mergeNormalized(cuuDinhParts),
    ctx.materials.bronzePatina ?? ctx.materials.bronze
  );
  cuuDinhMesh.castShadow = false;

  const batTrangMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(batTrangParts), 1.8),
    ctx.materials.batTrangFloor ?? ctx.materials.terracottaRoof
  );
  batTrangMesh.receiveShadow = true;

  const voidMesh = new THREE.Mesh(mergeNormalized(voidParts), ctx.materials.darkVoid);

  const moatWaterMesh = moatWaterObj;

  const flagMesh = new THREE.Mesh(flagGeo, crimsonClothMat);
  flagMesh.castShadow = false;
  flagMesh.name = 'HueImperialFlagBanner';

  if (moatRubbleParts.length > 0) {
    const rubbleMesh = new THREE.Mesh(
      applyWorldBoxUV(mergeNormalized(moatRubbleParts), 2.4),
      ctx.huePack?.rubbleMoatMat ?? ctx.materials.granite
    );
    rubbleMesh.castShadow = true;
    rubbleMesh.receiveShadow = true;
    group.add(rubbleMesh);
  }
  if (ceramicParts.length > 0) {
    const cerMesh = new THREE.Mesh(
      mergeNormalized(ceramicParts),
      ctx.huePack?.ceramicMosaicMat ?? ctx.materials.stone
    );
    cerMesh.castShadow = false;
    cerMesh.receiveShadow = true;
    group.add(cerMesh);
  }
  if (terracottaBalParts.length > 0) {
    const tBalMesh = new THREE.Mesh(
      mergeNormalized(terracottaBalParts),
      ctx.huePack?.terracottaBalustradeMat ?? ctx.materials.terracottaRoof
    );
    tBalMesh.castShadow = false;
    tBalMesh.receiveShadow = true;
    group.add(tBalMesh);
  }
  if (plasterArchParts.length > 0) {
    const archMesh = new THREE.Mesh(mergeNormalized(plasterArchParts), ctx.materials.agedPlaster ?? ctx.materials.whitePlaster);
    archMesh.castShadow = false;
    archMesh.receiveShadow = true;
    group.add(archMesh);
  }
  if (moatBalParts.length > 0) {
    const mbMesh = new THREE.Mesh(
      applyWorldBoxUV(mergeNormalized(moatBalParts), 1.8),
      ctx.huePack?.weatheredMoatBalustradeMat ?? ctx.materials.stone
    );
    mbMesh.castShadow = false;
    mbMesh.receiveShadow = true;
    group.add(mbMesh);
  }
  if (bushCoreParts.length > 0) {
    const coreMat = ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02
    }) ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
    const coreMesh = new THREE.Mesh(mergeNormalized(bushCoreParts), coreMat);
    coreMesh.castShadow = false;
    coreMesh.receiveShadow = true;
    group.add(coreMesh);
  }
  if (foliageParts.length > 0) {
    const folMat = ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02
    }) ?? new THREE.MeshStandardMaterial({ map: ctx.pbr.leafAtlas, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.84 });
    const folMesh = new THREE.Mesh(mergeNormalized(foliageParts), folMat);
    folMesh.castShadow = false;
    folMesh.receiveShadow = true;
    group.add(folMesh);
  }
  if (lampGlobeParts.length > 0) {
    // Unlit daytime frosted-opal glass globes reusing canonical whitePlaster (0 extra materials! NM-24)
    const globeMesh = new THREE.Mesh(mergeNormalized(lampGlobeParts), ctx.materials.whitePlaster);
    group.add(globeMesh);
  }

  if (woodParts.length > 0) {
    const woodMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(woodParts), 1.6), ctx.materials.darkWood);
    woodMesh.castShadow = true;
    group.add(woodMesh);
  }
  if (lotusLeafParts.length > 0) {
    const lotusLeafMat = ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      roughness: 0.78,
      side: THREE.DoubleSide
    }) ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
    const lotusLeafMesh = new THREE.Mesh(mergeNormalized(lotusLeafParts), lotusLeafMat);
    group.add(lotusLeafMesh);
  }

  // Wave 2 Upgrades (Items 397–400): Kinh Thành Huế Core courtyard stone sundial (Nhật Quỹ),
  // ceremonial royal palanquin (Kiệu Rồng), Cửu Vị Thần Công gun-carriage wheels & Hồ Thái Dịch corner lanterns
  const w2HueStone: THREE.BufferGeometry[] = [];
  const w2HueGold: THREE.BufferGeometry[] = [];
  const w2HueCrimson: THREE.BufferGeometry[] = [];
  const w2HueWood: THREE.BufferGeometry[] = [];
  // 397: Imperial courtyard stone sundial & bronze/gold gnomon on forecourt inside Ngọ Môn
  addCyl(w2HueStone, 0.55, 0.68, 0.85, 6, 4.2, 0.45, gateZ + 12.5);
  addCyl(w2HueGold, 0.48, 0.48, 0.08, 6, 4.2, 0.92, gateZ + 12.5);
  addCyl(w2HueGold, 0.03, 0.04, 0.52, 5, 4.2, 1.18, gateZ + 12.5, 0.42);
  // 398: Ceremonial royal palanquin (Kiệu Rồng) with 4 corner canopy posts & flanking crimson parasols
  addBox(w2HueCrimson, 1.35, 0.24, 1.65, -4.2, 0.68, gateZ + 12.5);
  addBox(w2HueCrimson, 0.10, 0.10, 4.2, -4.85, 0.58, gateZ + 12.5);
  addBox(w2HueCrimson, 0.10, 0.10, 4.2, -3.55, 0.58, gateZ + 12.5);
  for (const px of [-0.58, 0.58]) {
    for (const pz of [-0.72, 0.72]) {
      addCyl(w2HueGold, 0.04, 0.045, 1.35, 5, -4.2 + px, 1.38, gateZ + 12.5 + pz);
    }
  }
  addBox(w2HueGold, 1.65, 0.38, 1.95, -4.2, 2.05, gateZ + 12.5);
  for (const s of [-1, 1]) {
    addCyl(w2HueCrimson, 0.04, 0.05, 2.45, 5, -4.2 + s * 1.45, 1.25, gateZ + 12.5);
    addCone(w2HueGold, 0.58, 0.36, 6, -4.2 + s * 1.45, 2.58, gateZ + 12.5);
    // 399: Cửu Vị Thần Công timber gun-carriage frames & awning beams
    addBox(w2HueWood, 1.45, 0.42, 6.2, s * 22.0, 0.55, 16.0);
    // 400: Hồ Thái Dịch stone lotus-pond corner lantern pedestals & footbridge trim
    addBox(w2HueStone, 0.48, 1.35, 0.48, s * 10.5, 0.68, 4.0);
    addBox(w2HueGold, 0.36, 0.36, 0.36, s * 10.5, 1.52, 4.0);
  }
  const w2HueStoneM = new THREE.Mesh(mergeNormalized(w2HueStone), ctx.materials.stone);
  w2HueStoneM.castShadow = false;
  const w2HueGoldM = new THREE.Mesh(mergeNormalized(w2HueGold), ctx.materials.gold);
  w2HueGoldM.castShadow = false;
  const w2HueCrimM = new THREE.Mesh(mergeNormalized(w2HueCrimson), ctx.materials.crimsonLacquer);
  w2HueCrimM.castShadow = false;
  const w2HueWoodM = new THREE.Mesh(mergeNormalized(w2HueWood), ctx.materials.darkWood);
  w2HueWoodM.castShadow = false;
  group.add(w2HueStoneM, w2HueGoldM, w2HueCrimM, w2HueWoodM);

  // Wave 3 Upgrades (Items 769–776): Kinh Thành Huế Core glazed dragon balustrades, Cầu Trung Đạo cheeks,
  // twin bronze Đỉnh, Tả/Hữu Vu colonnade posts, Cửu Đỉnh curb, Thái Bình Lâu lanterns & Ngọ Môn banners
  const w3HueStone: THREE.BufferGeometry[] = [];
  const w3HueGold: THREE.BufferGeometry[] = [];
  const w3HueCrimson: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    // 769–770: Glazed dragon balustrades & Cầu Trung Đạo moat-bridge cheek walls with lotus posts
    addBox(w3HueStone, 0.36, 0.78, 6.2, s * 3.4, 0.42, gateZ + 6.5);
    addBox(w3HueGold, 0.42, 0.24, 6.3, s * 3.4, 0.90, gateZ + 6.5);
    addBox(w3HueStone, 0.36, 0.85, 7.2, s * 3.6, 0.48, 4.0);
    addCyl(w3HueGold, 0.16, 0.20, 0.42, 5, s * 3.6, 1.05, 0.6);
    addCyl(w3HueGold, 0.16, 0.20, 0.42, 5, s * 3.6, 1.05, 7.4);
    // 771–772: Twin bronze/gold Đỉnh cauldrons & Tả/Hữu Vu veranda colonnade posts
    addCyl(w3HueStone, 0.55, 0.62, 0.32, 6, s * 5.8, 0.16, gateZ + 18.5);
    addCyl(w3HueGold, 0.42, 0.32, 0.72, 6, s * 5.8, 0.68, gateZ + 18.5);
    addCyl(w3HueCrimson, 0.14, 0.16, 3.8, 6, s * 14.2, 1.90, gateZ + 22.0);
    // 774–776: Thái Bình Lâu stone lanterns, Ngọ Môn ceremonial banner standards & Hồ Thái Dịch coping
    addBox(w3HueStone, 0.48, 1.25, 0.48, s * 16.5, 0.62, -16.5);
    addCyl(w3HueCrimson, 0.06, 0.08, 3.2, 5, s * 7.8, 1.60, gateZ - 5.5);
    addBox(w3HueGold, 0.42, 0.85, 0.10, s * 7.8, 2.75, gateZ - 5.5);
    addBox(w3HueStone, 12.0, 0.24, 0.42, s * 11.0, 0.12, 8.2);
  }
  // 773: Cửu Đỉnh paved ceremonial terrace curb & central Cao Đỉnh dais
  addBox(w3HueStone, 18.0, 0.22, 2.4, 0, 0.11, -11.5);
  addBox(w3HueStone, 2.4, 0.38, 2.4, 0, 0.32, -11.5);
  const w3HueStoneM = new THREE.Mesh(mergeNormalized(w3HueStone), ctx.materials.stone);
  w3HueStoneM.castShadow = false;
  const w3HueGoldM = new THREE.Mesh(mergeNormalized(w3HueGold), ctx.materials.gold);
  w3HueGoldM.castShadow = false;
  const w3HueCrimM = new THREE.Mesh(mergeNormalized(w3HueCrimson), ctx.materials.crimsonLacquer);
  w3HueCrimM.castShadow = false;
  group.add(w3HueStoneM, w3HueGoldM, w3HueCrimM);

  // Wave 4 Upgrades (Items 1167–1174): Kinh Thành Huế Core Trụ Biểu obelisks, rear Bình Phong,
  // Hiển Lâm Các bronze Đỉnh, Kỳ Đài sentry boxes, Kim Thủy landing skiff & Cửu Đỉnh lanterns
  const w4HueStone: THREE.BufferGeometry[] = [];
  const w4HueGold: THREE.BufferGeometry[] = [];
  const w4HueWood: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    // 1167: Outer forecourt Trụ Biểu obelisks (grounded to terrain!)
    const [twx, twz] = localToWorld(s * 11.5, 42.5);
    const tGroundY = ctx.getHeight(twx, twz) - yBase;
    addBox(w4HueStone, 0.72, 4.4 + 0.40, 0.72, s * 11.5, tGroundY + (4.4 - 0.40) * 0.5, 42.5);
    addCone(w4HueGold, 0.42, 0.62, 5, s * 11.5, tGroundY + 4.72, 42.5);
    // 1169–1170: Hiển Lâm Các twin bronze/gold Đỉnh & Kỳ Đài base guardhouse sentry boxes
    addCyl(w4HueGold, 0.42, 0.34, 0.78, 6, hlcX + s * 4.2, 0.45, hlcZ + 8.5);
    addBox(w4HueStone, 2.2, 2.2, 2.2, flagX + s * 11.5, 1.10, flagZ - 8.5);
    // 1172–1174: Cửu Đỉnh corner lanterns & Ngọ Môn mounting blocks (grounded to terrain!)
    addBox(w4HueStone, 0.48, 1.35, 0.48, s * 9.5, 0.68, -11.5);
    addBox(w4HueGold, 0.36, 0.36, 0.36, s * 9.5, 1.52, -11.5);
    const [mwx, mwz] = localToWorld(s * 5.2, 44.0);
    const mGroundY = ctx.getHeight(mwx, mwz) - yBase;
    addBox(w4HueStone, 1.15, 0.52 + 0.30, 0.65, s * 5.2, mGroundY + (0.52 - 0.30) * 0.5, 44.0);
  }
  // 1168 & 1171: Rear courtyard Bình Phong spirit screen & Kim Thủy moat royal skiff
  addBox(w4HueStone, 4.8, 2.35, 0.48, 0, 1.18, -21.5);
  addBox(w4HueWood, 4.4, 0.42, 1.35, -14.0, -0.52, 30.0);
  const w4HueStoneM = new THREE.Mesh(mergeNormalized(w4HueStone), ctx.materials.stone);
  w4HueStoneM.castShadow = false;
  const w4HueGoldM = new THREE.Mesh(mergeNormalized(w4HueGold), ctx.materials.gold);
  w4HueGoldM.castShadow = false;
  const w4HueWoodM = new THREE.Mesh(mergeNormalized(w4HueWood), ctx.materials.darkWood);
  w4HueWoodM.castShadow = false;
  group.add(w4HueStoneM, w4HueGoldM, w4HueWoodM);

  // Wave 5 Upgrade (Item 1599): Kinh Thành Huế Core twin outer moat stone lantern piers & ceremonial cauldron
  const w5HueStone: THREE.BufferGeometry[] = [];
  const w5HueGold: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const [lwx, lwz] = localToWorld(s * 14.5, 34.0);
    const lGroundY = Math.min(0, ctx.getHeight(lwx, lwz) - yBase);
    const pierBotY = lGroundY - 0.40;
    const pierTopY = 1.55;
    const pierH = pierTopY - pierBotY;
    addBox(w5HueStone, 0.52, pierH, 0.52, s * 14.5, pierBotY + pierH * 0.5, 34.0);
    addBox(w5HueGold, 0.36, 0.38, 0.36, s * 14.5, pierTopY + 0.17, 34.0);
  }
  addCyl(w5HueGold, 0.46, 0.36, 0.82, 6, 0, 0.45, 22.0);
  const w5HueStoneM = new THREE.Mesh(mergeNormalized(w5HueStone), ctx.materials.stone);
  w5HueStoneM.castShadow = false;
  const w5HueGoldM = new THREE.Mesh(mergeNormalized(w5HueGold), ctx.materials.gold);
  w5HueGoldM.castShadow = false;
  group.add(w5HueStoneM, w5HueGoldM);

  group.add(
    stoneMesh,
    marbleMesh,
    brickMesh,
    batTrangMesh,
    crimsonMesh,
    centralRoofMesh,
    jadeRoofMesh,
    goldMesh,
    bronzeMesh,
    cuuDinhMesh,
    voidMesh,
    moatWaterMesh,
    flagMesh
  );
  group.position.set(cx, yBase, cz);
  group.rotation.y = Math.PI * 0.5;
  ctx.scene.add(group);
  return group;
}

/**
 * 2. Phố cổ Hội An (175, 45): True T-shaped Chùa Cầu (~18m long x 4.6m wide, North Bắc Đế Trấn Võ
 *    shrine pavilion leaving walkway open end-to-end, arch-curved roof with zero air gap — Fixes Bug B8,
 *    sculpted Dog & Monkey guardians, LAI VIỄN KIỀU plaques, con_tien window grilles) +
 *    16 Row-Attached Heritage Tube Houses (5.2m frontage, stepped firewalls, Mắt cửa Hội An,
 *    calligraphy signboards, open ground-floor lantern/tailor/tea interiors, multi-cluster bougainvillea,
 *    stone quay stairs) + Hanging Silk Lantern Arcs + Floating Hoa Đăng + 4 Animated Sampan Boats.
 */
function buildHoiAnAncientTown(
  ctx: VietnamBuilderContext,
  animatedUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>
): THREE.Group {
  return buildHoiAnAncientTownComplex(ctx, animatedUniforms);
}

/**
 * 3. Cầu Rồng Đà Nẵng (335, -35): Monumental 210m long x 18m wide steel-and-concrete bridge
 *    (x = 228..442, deck y = 8.5m, piers to -2.6m) + 26m-tall 5-wave Golden Dragon Spine +
 *    14m-tall Dragon Head at x ~ 418 + animated Fire-Breath / Water Mist Shader Plume.
 */
function buildDragonBridgeDaNang(
  ctx: VietnamBuilderContext,
  animatedUniforms: Array<{ uTime: { value: number } }>
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'DragonBridgeDaNangComplex';

  const cz = -35;
  ctx.exclusionCircles.push({ x: 228, z: -35, r: 16.0 }, { x: 442, z: -35, r: 16.0 });

  const stoneParts: THREE.BufferGeometry[] = [];
  const asphaltParts: THREE.BufferGeometry[] = [];
  const steelParts: THREE.BufferGeometry[] = [];
  const cableParts: THREE.BufferGeometry[] = [];
  const lampPostParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const eyeParts: THREE.BufferGeometry[] = [];

  // Bridge elevation helper: flat y = 8.5m across [258..412], sloped ramps down to y = 2.0m banks at [228..258] & [412..442]
  const getDeckY = (x: number): number => {
    if (x <= 258) {
      const t = clamp01((x - 228) / 30);
      return THREE.MathUtils.lerp(2.0, 8.5, t);
    }
    if (x >= 412) {
      const t = clamp01((x - 412) / 30);
      return THREE.MathUtils.lerp(8.5, 2.0, t);
    }
    return 8.5;
  };

  // 1. FIX CR-01: 4 Spacious Wide Rounded-End Concrete Stadium Piers (replacing 7 crowded piers!)
  //    framing 3 grand asymmetric river arches (tallest 64m center arch) + 1 low west tail arch (ref 21_cau_rong_da_nang.jpg)!
  const pierXs = [264, 308, 372, 412];
  for (const px of pierXs) {
    const topY = getDeckY(px) - 0.85;
    const botY = -2.6;
    const h = topY - botY;
    // Wide monolithic concrete stadium pier body + rounded semicircular cutwater ends
    addBox(stoneParts, 3.2, h, 13.6, px, botY + h * 0.5, cz);
    for (const endZ of [-6.8, 6.8]) {
      addCyl(stoneParts, 1.6, 1.72, h, 8, px, botY + h * 0.5, cz + endZ);
    }
    // Flared stadium pier cap beam cradling under-deck dragon belly & girders
    addBox(stoneParts, 4.0, 1.15, 15.2, px, topY - 0.35, cz);
    for (const endZ of [-7.6, 7.6]) {
      addCyl(stoneParts, 2.0, 1.85, 1.15, 8, px, topY - 0.35, cz + endZ);
    }
  }
  // Solid riverbank approach abutments anchored into y = 2.0m banks
  addBox(stoneParts, 8.0, 4.2, 18.8, 229.0, 0.6, cz);
  addBox(stoneParts, 8.0, 4.2, 18.8, 441.0, 0.6, cz);

  // 2. Monumental 214m x 18m wide roadway deck, ramps, sidewalks, expansion joints & curved white streetlamps
  const deckSegs = 48;
  for (let i = 0; i < deckSegs; i++) {
    const x0 = 228 + (i / deckSegs) * 214;
    const x1 = 228 + ((i + 1) / deckSegs) * 214;
    const xm = (x0 + x1) * 0.5;
    const y0 = getDeckY(x0);
    const y1 = getDeckY(x1);
    const ym = (y0 + y1) * 0.5;
    const len = Math.hypot(x1 - x0, y1 - y0) + 0.14;
    const tiltZ = Math.atan2(y1 - y0, x1 - x0);

    // FIX CR-04 + CR-05: Modern charcoal-grey 6-lane asphalt deck + sleek open steel railing bars (not solid box walls!)
    addBox(asphaltParts, len, 0.34, 15.2, xm, ym - 0.17, cz, 0, 0, tiltZ);
    addBox(stoneParts, len, 0.62, 18.0, xm, ym - 0.65, cz, 0, 0, tiltZ);
    for (const sz of [-8.65, 8.65]) {
      // Open horizontal top & mid steel rail bars instead of solid 0.95m wall
      addBox(steelParts, len, 0.14, 0.14, xm, ym + 0.92, cz + sz, 0, 0, tiltZ);
      addBox(steelParts, len, 0.10, 0.10, xm, ym + 0.52, cz + sz, 0, 0, tiltZ);
      addBox(stoneParts, len, 0.28, 1.5, xm, ym + 0.14, cz + sz * 0.92, 0, 0, tiltZ);
    }
    for (const gz of [-5.2, 5.2]) {
      addBox(steelParts, len, 0.82, 0.68, xm, ym - 1.15, cz + gz, 0, 0, tiltZ);
    }
    addBox(steelParts, len, 0.46, 1.65, xm, ym + 0.23, cz, 0, 0, tiltZ);

    // Curved white deck streetlamps along both outer sidewalks every ~22m
    if (i > 2 && i < deckSegs - 2 && i % 5 === 0) {
      for (const side of [-1, 1]) {
        const lampZ = cz + side * 8.45;
        const lampCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(xm, ym + 0.25, lampZ),
          new THREE.Vector3(xm, ym + 4.4, lampZ),
          new THREE.Vector3(xm, ym + 6.3, lampZ - side * 0.45),
          new THREE.Vector3(xm, ym + 6.7, lampZ - side * 1.65)
        ]);
        lampPostParts.push(new THREE.TubeGeometry(lampCurve, 10, 0.10, 6, false));
        addBox(lampPostParts, 0.45, 0.14, 0.92, xm, ym + 6.62, lampZ - side * 1.95);
      }
    }
  }

  // 3. FIX CR-01 + Smooth C2 Continuous CatmullRom Dragon Spine:
  //    - West Tail (246..264): low graceful lotus tail peaking ~10.8m
  //    - West Main Arch (264..308): peak 20.6m
  //    - Grand Center Arch (308..372): tallest peak 26.8m
  //    - East Main Arch (372..412): peak 20.4m
  //    - East Neck (412..422): soaring smoothly up into Dragon Head!
  const spineControlPts: THREE.Vector3[] = [
    new THREE.Vector3(246.0, 10.9, cz),
    new THREE.Vector3(254.0, 8.8, cz),
    new THREE.Vector3(264.0, 5.8, cz),
    new THREE.Vector3(275.0, 15.2, cz),
    new THREE.Vector3(286.0, 20.6, cz),
    new THREE.Vector3(297.0, 15.2, cz),
    new THREE.Vector3(308.0, 5.8, cz),
    new THREE.Vector3(322.0, 18.8, cz),
    new THREE.Vector3(340.0, 26.8, cz),
    new THREE.Vector3(358.0, 18.8, cz),
    new THREE.Vector3(372.0, 5.8, cz),
    new THREE.Vector3(382.0, 15.0, cz),
    new THREE.Vector3(392.0, 20.4, cz),
    new THREE.Vector3(402.0, 15.0, cz),
    new THREE.Vector3(412.0, 6.2, cz),
    new THREE.Vector3(417.0, 13.8, cz),
    new THREE.Vector3(421.5, 19.0, cz)
  ];
  const smoothSpineCurve = new THREE.CatmullRomCurve3(spineControlPts, false, 'centripetal', 0.5);

  // AUTHENTIC DA NANG DRAGON BRIDGE 5-TUBE SPATIAL STEEL ARCH SYSTEM:
  // Continuous, sleek, aerodynamic 5-tube bundle (1 dorsal + 2 mid-flank + 2 lower-belly tubes)
  // 1. Center Dorsal Spine Arch Tube (r = 0.72m)
  const spinePtsCenter = spineControlPts.map((p) => new THREE.Vector3(p.x, p.y + 0.32, cz));
  const curveCenter = new THREE.CatmullRomCurve3(spinePtsCenter, false, 'centripetal', 0.5);
  goldParts.push(
    createSmoothTaperedTubeGeometry(
      curveCenter,
      120,
      10,
      (t) => {
        if (t < 0.12) return THREE.MathUtils.lerp(0.48, 0.72, t / 0.12);
        if (t > 0.88) return THREE.MathUtils.lerp(0.72, 0.95, (t - 0.88) / 0.12);
        return 0.72;
      }
    )
  );

  // 2 & 3. Twin Mid-Flank Steel Arch Tubes (Left & Right, r = 0.52m, z = cz +- 1.25m)
  const spinePtsLeft = spineControlPts.map((p) => new THREE.Vector3(p.x, p.y - 0.35, cz - 1.25));
  const curveLeft = new THREE.CatmullRomCurve3(spinePtsLeft, false, 'centripetal', 0.5);
  goldParts.push(
    createSmoothTaperedTubeGeometry(
      curveLeft,
      120,
      8,
      (t) => {
        if (t < 0.12) return THREE.MathUtils.lerp(0.36, 0.52, t / 0.12);
        if (t > 0.88) return THREE.MathUtils.lerp(0.52, 0.68, (t - 0.88) / 0.12);
        return 0.52;
      }
    )
  );

  const spinePtsRight = spineControlPts.map((p) => new THREE.Vector3(p.x, p.y - 0.35, cz + 1.25));
  const curveRight = new THREE.CatmullRomCurve3(spinePtsRight, false, 'centripetal', 0.5);
  goldParts.push(
    createSmoothTaperedTubeGeometry(
      curveRight,
      120,
      8,
      (t) => {
        if (t < 0.12) return THREE.MathUtils.lerp(0.36, 0.52, t / 0.12);
        if (t > 0.88) return THREE.MathUtils.lerp(0.52, 0.68, (t - 0.88) / 0.12);
        return 0.52;
      }
    )
  );

  // 4 & 5. Twin Lower-Belly Keel Steel Arch Tubes (r = 0.36m, z = cz +- 0.62m) completing the authentic 5-tube Cầu Rồng arch
  for (const bellySide of [-1, 1]) {
    const spinePtsBelly = spineControlPts.map((p) => new THREE.Vector3(p.x, p.y - 0.80, cz + bellySide * 0.62));
    const curveBelly = new THREE.CatmullRomCurve3(spinePtsBelly, false, 'centripetal', 0.5);
    goldParts.push(
      createSmoothTaperedTubeGeometry(
        curveBelly,
        96,
        6,
        (t) => {
          if (t < 0.12) return THREE.MathUtils.lerp(0.24, 0.36, t / 0.12);
          if (t > 0.88) return THREE.MathUtils.lerp(0.36, 0.44, (t - 0.88) / 0.12);
          return 0.36;
        }
      )
    );
  }

  // 5. Flowing continuous dorsal flame-crest spine ribbon bridging smoothly over all 3 dragon arches
  const dorsalRibbonPts = curveCenter.getSpacedPoints(120).map((pt, idx) => {
    const t = idx / 120;
    const wave = 0.16 * Math.sin(t * Math.PI * 26.0);
    return new THREE.Vector3(pt.x, pt.y + 0.82 + wave, cz);
  });
  goldParts.push(
    createSmoothTaperedTubeGeometry(
      new THREE.CatmullRomCurve3(dorsalRibbonPts),
      120,
      6,
      (t) => 0.12 + 0.05 * Math.sin(t * Math.PI)
    )
  );

  // 6. Stylized Lý-Dynasty CNC Steel Flame-Crest Dorsal Fins (sleek swept-back flame blades)
  const crestFinShape = new THREE.Shape();
  crestFinShape.moveTo(-0.45, 0.0);
  crestFinShape.quadraticCurveTo(-0.15, 0.42, -0.62, 0.88);
  crestFinShape.quadraticCurveTo(-0.08, 0.72, 0.42, 0.42);
  crestFinShape.quadraticCurveTo(0.12, 0.14, 0.45, 0.0);
  crestFinShape.closePath();

  const sampleCount = 96;
  const spineSamples = smoothSpineCurve.getSpacedPoints(sampleCount);
  const zUnit = new THREE.Vector3(0, 0, 1);
  const tmpCollarQuat = new THREE.Quaternion();

  for (let i = 2; i < sampleCount - 2; i++) {
    const p = spineSamples[i];
    const prev = spineSamples[i - 1];
    const next = spineSamples[i + 1];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const slope = Math.atan2(tan.y, tan.x);

    // Sleek flame-crest fins placed rhythmically along the elevated crest of each arch
    if (i % 3 === 0 && p.y > getDeckY(p.x) + 1.8) {
      const fin = new THREE.ExtrudeGeometry(crestFinShape, { depth: 0.08, bevelEnabled: false, curveSegments: 4 });
      fin.translate(0, 0, -0.04);
      fin.rotateZ(slope);
      fin.translate(p.x, p.y + 1.05, cz);
      goldParts.push(fin);
    }

    // Aerodynamic web collar rings cradling the 5-tube truss bundle every 4 stations (~6.8m)
    if (i % 4 === 0) {
      const collar = new THREE.TorusGeometry(1.42, 0.08, 4, 8);
      tmpCollarQuat.setFromUnitVectors(zUnit, tan);
      collar.applyQuaternion(tmpCollarQuat);
      collar.translate(p.x, p.y - 0.22, cz);
      goldParts.push(collar);
    }

    // Parallel vertical silver-white suspender stay cables dropping from flank tubes to bridge deck
    if (i % 2 === 0 && p.y > getDeckY(p.x) + 1.6) {
      const deckY = getDeckY(p.x) + 0.25;
      const lowerFlankY = p.y - 0.35 - 0.52;
      const cableH = lowerFlankY - deckY;
      if (cableH > 0.5) {
        for (const zOff of [-1.25, 1.25]) {
          const cab = new THREE.CylinderGeometry(0.034, 0.034, cableH, 6, 1, true);
          cab.translate(p.x, deckY + cableH * 0.5, cz + zOff);
          cableParts.push(cab);
        }
      }
    }
  }

  // Sculpted Layered Steel-Plate Lotus-Bud Tail at West tip grounded cleanly at (246.5, 10.8, cz)
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.quadraticCurveTo(0.85, 0.75, 0, 2.75);
  petalShape.quadraticCurveTo(-0.85, 0.75, 0, 0);
  const petalHole = new THREE.Path();
  petalHole.absellipse(0, 1.15, 0.22, 0.45, 0, Math.PI * 2, false, 0);
  petalShape.holes.push(petalHole);
  for (let lt = 0; lt < 8; lt++) {
    const la = (lt / 8) * Math.PI * 2;
    const petalGeo = new THREE.ExtrudeGeometry(petalShape, { depth: 0.14, bevelEnabled: false, curveSegments: 8 });
    petalGeo.translate(0, 0, -0.07);
    petalGeo.rotateZ(Math.PI * 0.36);
    petalGeo.rotateX(la);
    petalGeo.translate(246.5, 10.8, cz);
    goldParts.push(petalGeo);
  }

  // 4. Rebuilt Lý-Dynasty Sculpted CNC Steel-Plate Dragon Head at East span (x ~ 418, y ~ 18.8, z = cz)
  const hx = 417.5;
  const hy = 18.8;
  const hz = cz;

  // Layered CNC-cut steel upper jaw & cranium profile with perforated circular cutouts (shape.holes!)
  const upperHeadShape = new THREE.Shape();
  upperHeadShape.moveTo(-1.2, -0.6);
  upperHeadShape.lineTo(1.2, -0.8);
  upperHeadShape.quadraticCurveTo(4.2, -0.5, 6.2, -0.1);
  // S-curved upturned Lý snout crest
  upperHeadShape.quadraticCurveTo(7.4, 0.5, 6.8, 2.3);
  upperHeadShape.quadraticCurveTo(6.1, 3.1, 5.2, 2.2);
  upperHeadShape.quadraticCurveTo(3.8, 1.5, 2.2, 2.3);
  upperHeadShape.quadraticCurveTo(0.4, 2.8, -1.2, 1.6);
  upperHeadShape.closePath();
  // Iconic circular CNC weight-relief perforations along jaw & cheek
  for (const [cxH, cyH, rH] of [
    [1.0, 0.7, 0.42],
    [2.5, 0.6, 0.36],
    [4.0, 0.65, 0.32],
    [5.3, 0.95, 0.26]
  ]) {
    const hole = new THREE.Path();
    hole.absarc(cxH, cyH, rH, 0, Math.PI * 2, false);
    upperHeadShape.holes.push(hole);
  }
  // 5 layered CNC steel plates forming the sculpted 3D width of the Lý Dragon Head
  for (const zPlate of [-1.45, -0.75, 0, 0.75, 1.45]) {
    const scaleX = 1.0 - Math.abs(zPlate) * 0.08;
    const plate = new THREE.ExtrudeGeometry(upperHeadShape, { depth: 0.24, bevelEnabled: false, curveSegments: 10 });
    plate.scale(scaleX, scaleX, 1.0);
    plate.translate(hx, hy, hz + zPlate - 0.12);
    goldParts.push(plate);
  }

  // Perforated CNC-cut lower jaw + pointed chin beard scroll
  const lowerJawShape = new THREE.Shape();
  lowerJawShape.moveTo(0.4, -0.6);
  lowerJawShape.lineTo(5.6, -1.8);
  lowerJawShape.quadraticCurveTo(6.2, -2.5, 4.8, -2.9);
  lowerJawShape.lineTo(0.2, -1.7);
  lowerJawShape.closePath();
  for (const [cxH, cyH, rH] of [
    [2.0, -1.5, 0.25],
    [3.5, -1.9, 0.22]
  ]) {
    const jh = new THREE.Path();
    jh.absarc(cxH, cyH, rH, 0, Math.PI * 2, false);
    lowerJawShape.holes.push(jh);
  }
  for (const zPlate of [-1.0, 0, 1.0]) {
    const jawPlate = new THREE.ExtrudeGeometry(lowerJawShape, { depth: 0.22, bevelEnabled: false, curveSegments: 8 });
    jawPlate.translate(hx, hy, hz + zPlate - 0.11);
    goldParts.push(jawPlate);
  }
  // FIX CR-02: Flat Layered CNC Steel Chin Beard Plates (replacing cone!) + Flat CNC Crown Scroll + 6 Pairs of Flat Steel Flame-Mane Blades
  const beardShape = new THREE.Shape();
  beardShape.moveTo(2.4, -2.0);
  beardShape.lineTo(5.6, -2.5);
  beardShape.lineTo(4.6, -3.5);
  beardShape.lineTo(5.2, -4.2);
  beardShape.lineTo(3.2, -3.6);
  beardShape.lineTo(2.1, -2.8);
  beardShape.closePath();
  for (const bz of [-0.75, 0, 0.75]) {
    const bPlate = new THREE.ExtrudeGeometry(beardShape, { depth: 0.16, bevelEnabled: false });
    bPlate.translate(hx, hy, hz + bz - 0.08);
    goldParts.push(bPlate);
  }
  addBox(goldParts, 4.6, 0.35, 3.1, hx + 2.2, hy + 1.4, hz);
  addBox(goldParts, 4.0, 0.28, 2.2, hx + 2.8, hy - 2.1, hz, 0, 0, -0.22);

  // Iconic Lý-Dynasty Flat CNC Steel Crown Scroll (*Mào bản thép dẹt cuộn tròn* — replacing TubeGeometry!)
  const crownFlatShape = new THREE.Shape();
  crownFlatShape.moveTo(1.8, 2.0);
  crownFlatShape.quadraticCurveTo(0.2, 5.2, -1.5, 6.2);
  crownFlatShape.quadraticCurveTo(-3.2, 5.4, -2.4, 3.8);
  crownFlatShape.quadraticCurveTo(-1.3, 3.4, -1.0, 4.5);
  crownFlatShape.quadraticCurveTo(-1.6, 4.9, -1.7, 4.3);
  crownFlatShape.quadraticCurveTo(-0.4, 4.8, 0.8, 2.0);
  crownFlatShape.closePath();
  for (const czOff of [-0.45, 0.45]) {
    const cPlate = new THREE.ExtrudeGeometry(crownFlatShape, { depth: 0.16, bevelEnabled: false, curveSegments: 8 });
    cPlate.translate(hx, hy, hz + czOff - 0.08);
    goldParts.push(cPlate);
  }

  // 6 Pairs of Swept Flat CNC Steel Flame-Mane Blades (*Lưỡi bờm thép dẹt xếp lớp* — replacing tubes!)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.6, -0.45);
  bladeShape.quadraticCurveTo(-2.4, 0.95, -5.2, 0.25);
  bladeShape.quadraticCurveTo(-2.2, -0.15, 0.6, -0.95);
  bladeShape.closePath();
  const maneLayers: Array<[number, number, number]> = [
    [-1.45, 1.85, 0.18],
    [1.45, 1.85, 0.18],
    [-1.65, 0.75, 0.05],
    [1.65, 0.75, 0.05],
    [-1.55, -0.45, -0.12],
    [1.55, -0.45, -0.12]
  ];
  for (const [mz, my, mRot] of maneLayers) {
    const blade = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.14, bevelEnabled: false, curveSegments: 6 });
    blade.rotateZ(mRot);
    blade.translate(hx + 0.4, hy + my, hz + mz - 0.07);
    goldParts.push(blade);
  }

  // Circular raised steel eye sockets holding Flush Silver-Blue Glass Heart Eyes + CNC Steel Teeth, Tongue/Fire-Nozzle, Nostril Scrolls & Neck Collar!
  for (const sz of [-1, 1]) {
    const eyeZ = hz + sz * 1.64;
    const socket = new THREE.TorusGeometry(0.68, 0.14, 5, 8);
    socket.translate(hx + 2.25, hy + 1.25, eyeZ);
    goldParts.push(socket);
    const heartEye = createHeartGeometry(0.54, 0.10);
    heartEye.translate(hx + 2.25, hy + 1.25, eyeZ + sz * 0.02);
    eyeParts.push(heartEye);
    // Flared nostril scroll rings on upturned Lý snout + upper/lower CNC steel teeth row
    const nostrilScroll = new THREE.TorusGeometry(0.32, 0.08, 4, 7);
    nostrilScroll.translate(hx + 5.95, hy + 1.85, hz + sz * 0.92);
    goldParts.push(nostrilScroll);
    for (let tIdx = 0; tIdx < 4; tIdx++) {
      const tx = hx + 2.2 + tIdx * 0.85;
      addCone(goldParts, 0.16, 0.52, 4, tx, hy - 0.65, hz + sz * 1.15, Math.PI, 0, 0);
      addCone(goldParts, 0.14, 0.45, 4, tx, hy - 1.55 - tIdx * 0.18, hz + sz * 0.92, 0, 0, 0);
    }
  }
  // Internal steel fire-breath nozzle barrel & curled tongue plate inside open jaws
  addCyl(steelParts, 0.28, 0.34, 2.8, 8, hx + 4.1, hy - 0.72, hz, 0, 0, -Math.PI * 0.44);
  addBox(goldParts, 3.2, 0.16, 0.95, hx + 3.8, hy - 1.15, hz, 0, 0, 0.14);
  // Sculpted lotus-petal collar ring plates where the Dragon Neck emerges from the East bridge deck (x = 412)
  for (let cp = 0; cp < 6; cp++) {
    const ca = (cp / 6) * Math.PI * 2;
    addCone(goldParts, 0.55, 1.45, 4, 412.5 + Math.cos(ca) * 1.65, 9.1, hz + Math.sin(ca) * 1.65, 0, ca, -0.35);
  }

  // 5. Animated Alternating Fire-Breath & Water-Mist Spray Shader Plume
  const fireUniforms = {
    uTime: { value: 0.0 }
  };
  animatedUniforms.push(fireUniforms);

  // FIX CR-06: Tapered realistic Dragon Bridge fire/water plume (r = 3.2m, len = 15.5m) with natural breathing rest interval!
  const fireConeGeo = new THREE.ConeGeometry(3.2, 15.5, 12, 8, true);
  fireConeGeo.rotateZ(Math.PI * 0.5 + 0.18);
  fireConeGeo.translate(hx + 12.6, hy + 0.55, hz);

  const fireShaderMat = new THREE.ShaderMaterial({
    uniforms: fireUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float axial = 1.0 - uv.y;
        pos.y += sin(pos.x * 0.65 - uTime * 7.5) * 0.62 * axial;
        pos.z += cos(pos.x * 0.72 - uTime * 6.2) * 0.54 * axial;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormalDir = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform float uTime;
      void main() {
        float fromMouth = 1.0 - vUv.y;
        float axialFade = smoothstep(0.0, 0.14, fromMouth) * pow(1.0 - smoothstep(0.18, 1.0, fromMouth), 1.45);
        float edgeFade = pow(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 1.35);

        float turb = sin(vUv.x * 18.0 + uTime * 9.0) * cos(fromMouth * 12.0 - uTime * 11.0);
        float flicker = 0.72 + 0.28 * sin(uTime * 13.0 + fromMouth * 6.0) + 0.16 * turb;

        // 16s realistic weekend show cycle: 5.5s fire breath -> 4.5s water mist -> 6.0s calm rest!
        float cycle = mod(uTime, 16.0);
        float activeMask = (1.0 - smoothstep(9.6, 10.4, cycle)) * smoothstep(0.0, 0.45, cycle);
        float mistMix = smoothstep(5.2, 5.8, cycle) * (1.0 - smoothstep(9.8, 10.4, cycle));

        vec3 fireCol = mix(vec3(1.0, 0.90, 0.42), vec3(1.0, 0.34, 0.05), smoothstep(0.05, 0.72, fromMouth));
        vec3 mistCol = mix(vec3(0.86, 0.96, 1.0), vec3(0.32, 0.82, 0.96), smoothstep(0.05, 0.78, fromMouth));
        vec3 col = mix(fireCol, mistCol, mistMix);
        float alpha = clamp(axialFade * edgeFade * flicker * activeMask * mix(0.84, 0.66, mistMix), 0.0, 0.88);
        gl_FragColor = vec4(col * mix(1.45, 1.20, mistMix), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(fireShaderMat);

  // 6. East Riverbank Park Icons: Refined Cá Chép Hóa Rồng White Marble Fountain + Cầu Tình Yêu 5-Heart Lantern Pier
  const parkMarbleParts: THREE.BufferGeometry[] = [];
  const parkWoodParts: THREE.BufferGeometry[] = [];
  const parkHeartParts: THREE.BufferGeometry[] = [];
  const carpX = 446.0;
  const carpZ = -16.0;
  ctx.exclusionCircles.push({ x: carpX, z: carpZ, r: 12.0 });
  // Octagonal stepped fountain basin + lotus pedestal base
  addCyl(parkMarbleParts, 3.2, 3.5, 0.95, 8, carpX, 2.05, carpZ);
  for (let lp = 0; lp < 10; lp++) {
    const a = (lp / 10) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.65, 7, 5);
    petal.scale(0.9, 1.35, 0.45);
    petal.rotateX(0.45);
    petal.rotateY(a);
    petal.translate(carpX + Math.sin(a) * 1.45, 3.05, carpZ + Math.cos(a) * 1.45);
    parkMarbleParts.push(petal);
  }
  // Seamless S-curved white-marble Carp-Dragon (*Cá Chép Hóa Rồng*) sculpted via continuous tapered spline loft
  const carpCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(carpX + 1.35, 4.1, carpZ),
    new THREE.Vector3(carpX + 0.55, 3.3, carpZ + 0.15),
    new THREE.Vector3(carpX - 0.55, 4.85, carpZ + 0.35),
    new THREE.Vector3(carpX + 0.32, 6.55, carpZ - 0.25),
    new THREE.Vector3(carpX - 0.38, 8.15, carpZ)
  ]);
  const smoothCarpDragon = createSmoothDragonParts(carpCurve, {
    baseRadius: 0.92,
    tubularSegments: 32,
    radialSegments: 8,
    headAt: 'end',
    includeLegs: false,
    dorsalCrestHeight: 0.42,
    crestWaveCount: 12
  });
  parkMarbleParts.push(
    ...smoothCarpDragon.bodyParts,
    ...smoothCarpDragon.accentParts,
    ...smoothCarpDragon.maneParts
  );
  // Sculpted carp pectoral & pelvic wave-fins (*vây ngực & vây bụng cá chép chạm sóng*) + 8 fountain water-jet spouts around basin rim!
  for (const side of [-1, 1]) {
    for (let ray = 0; ray < 3; ray++) {
      const finRay = new THREE.ConeGeometry(0.16, 1.35 - ray * 0.18, 4);
      finRay.scale(1.0, 1.0, 0.28);
      finRay.rotateZ(side * (0.85 + ray * 0.18));
      finRay.rotateX(-0.35);
      finRay.translate(carpX - 0.15, 4.95 - ray * 0.25, carpZ + side * (0.95 + ray * 0.12));
      parkMarbleParts.push(finRay);
    }
  }
  for (let j = 0; j < 8; j++) {
    const ja = (j / 8) * Math.PI * 2;
    const jx = carpX + Math.cos(ja) * 2.95;
    const jz = carpZ + Math.sin(ja) * 2.95;
    addCyl(parkMarbleParts, 0.08, 0.11, 0.42, 6, jx, 2.65, jz, -Math.sin(ja) * 0.55, 0, Math.cos(ja) * 0.55);
  }
  // Sculpted sweeping pectoral fins & forked lotus-fan carp tail
  for (const sz of [-1, 1]) {
    const finCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(carpX - 0.15, 5.4, carpZ + sz * 0.65),
      new THREE.Vector3(carpX - 0.55, 5.1, carpZ + sz * 1.45),
      new THREE.Vector3(carpX + 0.15, 4.55, carpZ + sz * 1.95)
    ]);
    parkMarbleParts.push(createSmoothTaperedTubeGeometry(finCurve, 10, 6, (t) => 0.34 * (1.0 - t * 0.72)));
  }
  const fanTail = new THREE.ConeGeometry(1.18, 1.95, 7);
  fanTail.scale(0.32, 1.0, 1.35);
  fanTail.rotateZ(-0.62);
  fanTail.translate(carpX + 1.48, 4.55, carpZ);
  parkMarbleParts.push(fanTail);
  // Water-arc spray jet curving out of Cá Chép Hóa Rồng's mouth into the Han River
  const jetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(carpX - 1.55, 8.2, carpZ),
    new THREE.Vector3(carpX - 4.2, 7.6, carpZ),
    new THREE.Vector3(carpX - 6.8, 4.2, carpZ),
    new THREE.Vector3(carpX - 8.2, 0.3, carpZ)
  ]);
  const waterJetMat = new THREE.MeshStandardMaterial({
    color: '#7ee6ff',
    roughness: 0.15
  });
  ctx.extraMaterials.push(waterJetMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(jetCurve, 14, 0.16, 6, false), waterJetMat));

  // Cầu Tình Yêu pier extending West out over the Han River at z = -16 with railings & 5-heart red lantern clusters!
  addBox(parkWoodParts, 18.0, 0.28, 3.8, 435.0, 1.85, carpZ);
  steelParts.push(
    ...createPiercedBalustradeParts(426.2, carpZ - 1.75, 443.8, carpZ - 1.75, 1.98, 0.92, 'gold_pipe'),
    ...createPiercedBalustradeParts(426.2, carpZ + 1.75, 443.8, carpZ + 1.75, 1.98, 0.92, 'gold_pipe')
  );
  for (let px = 427; px <= 443; px += 4.0) {
    for (const pzOff of [-1.6, 1.6]) {
      addCyl(parkWoodParts, 0.14, 0.17, 4.2, 7, px, -0.1, carpZ + pzOff);
    }
    if (px < 442) {
      // Iconic Cầu Tình Yêu pillar with 5-heart red lantern cluster fanning out at top!
      addCyl(steelParts, 0.06, 0.075, 3.0, 6, px, 3.35, carpZ + 1.65);
      const heartOffsets: Array<[number, number, number]> = [
        [0, 5.15, 0],
        [-0.52, 4.72, 0.16],
        [0.52, 4.72, -0.16],
        [-0.36, 4.28, -0.18],
        [0.36, 4.28, 0.18]
      ];
      for (const [hxO, hyO, hzO] of heartOffsets) {
        const heartL = createHeartGeometry(0.32, 0.14);
        heartL.translate(px + hxO, hyO, carpZ + 1.65 + hzO);
        parkHeartParts.push(heartL);
      }
    }
  }
  const whiteMarbleMat = ctx.materials.whiteMarble ?? ctx.materials.whitePlaster;
  const parkWoodMat = ctx.materials.darkWood;
  const heartLanternMat = new THREE.MeshStandardMaterial({
    color: '#ff4252',
    emissive: new THREE.Color('#ff2942'),
    emissiveIntensity: 1.55,
    roughness: 0.30
  });
  ctx.extraMaterials.push(heartLanternMat);
  group.add(
    new THREE.Mesh(mergeNormalized(parkMarbleParts), whiteMarbleMat),
    new THREE.Mesh(mergeNormalized(lampPostParts), whiteMarbleMat),
    new THREE.Mesh(mergeNormalized(parkWoodParts), parkWoodMat),
    new THREE.Mesh(mergeNormalized(parkHeartParts), heartLanternMat)
  );

  // FIX CR-04 + CR-05: Modern painted industrial yellow steel (#e8ac14), smooth grey concrete piers (#aeb3b6),
  // charcoal 6-lane asphalt roadway (#383c42), and bright silver-white stay cables (#d2d8dc)!
  const modernConcreteMat = ctx.materials.stone;
  const asphaltDeckMat = ctx.materials.darkRoof;
  const dragonPaintYellowMat = ctx.materials.gold;
  const silverCableMat = ctx.materials.whiteMarble ?? ctx.materials.whitePlaster;

  const stoneMesh = new THREE.Mesh(mergeNormalized(stoneParts), modernConcreteMat);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;

  const asphaltMesh = new THREE.Mesh(mergeNormalized(asphaltParts), asphaltDeckMat);
  asphaltMesh.receiveShadow = true;

  const steelMesh = new THREE.Mesh(mergeNormalized(steelParts), ctx.materials.granite);
  steelMesh.castShadow = true;

  const cableMesh = new THREE.Mesh(mergeNormalized(cableParts), silverCableMat);

  const goldMesh = new THREE.Mesh(mergeNormalized(goldParts), dragonPaintYellowMat);
  goldMesh.castShadow = true;

  const dragonEyeMat = new THREE.MeshStandardMaterial({
    color: '#b8c8d4',
    roughness: 0.22,
    metalness: 0.45
  });
  ctx.extraMaterials.push(dragonEyeMat);
  const eyeMesh = new THREE.Mesh(mergeNormalized(eyeParts), dragonEyeMat);

  const fireMesh = new THREE.Mesh(fireConeGeo, fireShaderMat);
  fireMesh.name = 'DragonBridgeFireBreath';

  group.add(stoneMesh, asphaltMesh, steelMesh, cableMesh, goldMesh, eyeMesh, fireMesh);
  // P1 Cầu Rồng Đà Nẵng Motif Upgrades (`MT-046`..`MT-052`): Lotus tail crown (`HV-C01`/`HV-C03`) & wave plinth (`HV-D06`)
  // + Items 157–168: Lý-Dynasty Đầu Rồng whiskers & Ngọc Minh Châu pearl, stylized Đuôi Rồng tail fin, 6-lane dashed markings,
  //   West bank Công Viên Bờ Tây Sông Hàn promenade, Du Thuyền Sông Hàn cruise boat, approach flagpoles, LED edge accents & embankment steps!
  const dbMotifGold = new THREE.Mesh(
    mergeNormalized([
      ...createLotusPetalRingParts(258, 9.2, cz, 1.45, 10, 1, true),
      // 157: Dragon whiskers (Râu Rồng) & glowing Ngọc Minh Châu pearl in front of dragon head
      new THREE.CylinderGeometry(0.06, 0.10, 3.2, 6).rotateZ(0.85).translate(425.5, 19.6, cz - 1.15),
      new THREE.CylinderGeometry(0.06, 0.10, 3.2, 6).rotateZ(0.85).translate(425.5, 19.6, cz + 1.15),
      new THREE.SphereGeometry(0.68, 8, 6).translate(427.4, 20.6, cz),
      // 158: Stylized lotus-flower Đuôi Rồng tail fin radiating at West end (x = 246)
      new THREE.ConeGeometry(1.15, 2.8, 5).rotateZ(0.92).translate(244.8, 11.4, cz),
      // 164: Decorative golden LED strip accents along bridge outer concrete edge beams
      new THREE.BoxGeometry(154.0, 0.18, 0.14).translate(335.0, 7.95, cz - 9.05),
      new THREE.BoxGeometry(154.0, 0.18, 0.14).translate(335.0, 7.95, cz + 9.05)
    ]),
    ctx.materials.gold
  );
  dbMotifGold.castShadow = false;
  group.add(dbMotifGold);

  // 159–161, 165–168: West bank Công Viên Bờ Tây Sông Hàn promenade, East bank Du Thuyền Sông Hàn cruise boat,
  // approach plaza flagpoles, embankment steps & 6-lane roadway dashed white lane markings!
  const dbExtraMarble: THREE.BufferGeometry[] = [];
  for (let lx = 262; lx <= 408; lx += 8.0) {
    for (const lz of [-4.8, -2.4, 2.4, 4.8]) {
      dbExtraMarble.push(new THREE.BoxGeometry(3.2, 0.04, 0.14).translate(lx, 8.53, cz + lz));
    }
  }
  // West bank landscaped riverside promenade & beveled stone seawall (x = 216..228)
  const seawallShape = new THREE.Shape();
  seawallShape.moveTo(-5.25, -1.2);
  seawallShape.lineTo(5.25, -1.2);
  seawallShape.lineTo(5.25, 1.2);
  seawallShape.lineTo(-5.25, 1.2);
  seawallShape.closePath();
  const seawallGeo = new THREE.ExtrudeGeometry(seawallShape, {
    depth: 38.0,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
    bevelSegments: 2
  });
  seawallGeo.translate(221.5, 0.85, cz - 19.0);
  const parapetShape = new THREE.Shape();
  parapetShape.moveTo(-0.7, -0.425);
  parapetShape.lineTo(0.7, -0.425);
  parapetShape.lineTo(0.7, 0.425);
  parapetShape.lineTo(-0.7, 0.425);
  parapetShape.closePath();
  const parapetGeo = new THREE.ExtrudeGeometry(parapetShape, {
    depth: 38.0,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2
  });
  parapetGeo.translate(226.4, 2.15, cz - 19.0);
  dbExtraMarble.push(
    seawallGeo,
    parapetGeo,
    // Approach plaza flagpoles & stone embankment steps
    new THREE.CylinderGeometry(0.08, 0.12, 8.5, 6).translate(227.5, 6.2, cz - 11.0),
    new THREE.CylinderGeometry(0.08, 0.12, 8.5, 6).translate(442.5, 6.2, cz + 11.0),
    new THREE.BoxGeometry(3.6, 0.45, 5.5).translate(442.0, 0.95, cz - 14.0)
  );
  const dbExtraMesh = new THREE.Mesh(mergeNormalized(dbExtraMarble), whiteMarbleMat);
  dbExtraMesh.castShadow = false;
  dbExtraMesh.receiveShadow = true;
  group.add(dbExtraMesh);

  // 166: Illuminated Du Thuyền Sông Hàn river cruise boat moored along East promenade (x = 428, z = -12)
  const cruiseParts: THREE.BufferGeometry[] = [
    new THREE.BoxGeometry(12.5, 1.35, 3.6).translate(428.0, 0.68, cz + 22.0),
    new THREE.BoxGeometry(9.2, 1.45, 3.0).translate(428.0, 2.05, cz + 22.0)
  ];
  const cruiseMesh = new THREE.Mesh(mergeNormalized(cruiseParts), parkWoodMat);
  cruiseMesh.castShadow = false;
  group.add(cruiseMesh);

  // Wave 2 Upgrades (Items 361–370): Cá Chép Hóa Rồng 7.5m Marble Fountain, Cầu Tình Yêu Pier
  // with Heart Lantern Lamp-Posts & Golden Photo Arch, Bến Du Thuyền Kiosk, West Park & Bridge Planters
  const w2DbMarble: THREE.BufferGeometry[] = [];
  const w2DbGold: THREE.BufferGeometry[] = [];
  const w2DbCrimson: THREE.BufferGeometry[] = [];
  const w2DbWood: THREE.BufferGeometry[] = [];
  // 361–362: Tượng Cá Chép Hóa Rồng (7.5m white-marble Carp-Dragon fountain sculpture on stepped octagonal pedestal at 434, cz - 14.5)
  const ccX = 434.0;
  const ccZ = cz - 14.5;
  addCyl(w2DbMarble, 2.6, 2.9, 0.65, 6, ccX, 0.85, ccZ);
  addCyl(w2DbMarble, 1.5, 1.85, 1.15, 6, ccX, 1.72, ccZ);
  addCyl(w2DbMarble, 0.85, 1.15, 3.8, 6, ccX, 4.15, ccZ, 0, 0, 0.18);
  addCone(w2DbMarble, 1.15, 1.85, 5, ccX - 0.55, 6.55, ccZ, 0, 0, 0.55);
  addBox(w2DbMarble, 1.55, 1.15, 1.25, ccX - 0.85, 5.85, ccZ);
  // 363–365: Cầu Tình Yêu arched wooden Love Bridge pier (423.5, cz - 14.5) with grounded pilings, crimson heart lantern posts & golden heart arch
  addBox(w2DbWood, 16.5, 0.32, 3.8, 423.5, 1.25, ccZ);
  for (let lp = 0; lp < 4; lp++) {
    const lx = 417.0 + lp * 4.2;
    for (const s of [-1, 1]) {
      addCyl(w2DbWood, 0.13, 0.16, 3.3, 6, lx, -0.35, ccZ + s * 1.65);
      addCyl(w2DbGold, 0.05, 0.07, 2.8, 5, lx, 2.65, ccZ + s * 1.72);
      addBox(w2DbCrimson, 0.38, 0.42, 0.18, lx, 4.05, ccZ + s * 1.72, 0, 0, Math.PI * 0.25);
    }
  }
  addBox(w2DbGold, 0.16, 2.6, 0.16, 415.6, 2.55, ccZ - 1.4);
  addBox(w2DbGold, 0.16, 2.6, 0.16, 415.6, 2.55, ccZ + 1.4);
  addBox(w2DbGold, 0.18, 0.28, 3.1, 415.6, 3.85, ccZ);
  // 366–370: Bến Du Thuyền ticket kiosk, cruise sun-deck lanterns, West bank park pergola/benches, flat-span guardrail trim & approach Hoa Giấy planters
  addBox(w2DbWood, 3.2, 2.4, 2.6, 436.0, 2.15, cz + 22.0);
  addCone(w2DbCrimson, 1.65, 0.55, 6, 436.0, 3.60, cz + 22.0);
  addBox(w2DbGold, 8.8, 0.12, 2.8, 428.0, 3.15, cz + 22.0);
  for (const s of [-1, 1]) {
    // 368: West bank Công Viên Bờ Tây benches & grounded 4-post pergola frame
    addBox(w2DbMarble, 2.2, 0.48, 0.65, 222.0, 2.25, cz + s * 12.0);
    for (const px of [-1.6, 1.6]) {
      for (const pz of [-1.6, 1.6]) {
        addCyl(w2DbWood, 0.09, 0.11, 2.65, 6, 222.0 + px, 3.15, cz + s * 12.0 + pz);
      }
    }
    addBox(w2DbWood, 3.6, 0.16, 3.6, 222.0, 4.45, cz + s * 12.0);
    // 369–370: Flat-span golden top-rail accent (x = 266..280, y = 9.48 flush atop 8.5m deck railing!) & Hoa Giấy stone planters
    addBox(w2DbGold, 14.0, 0.12, 0.12, 273.0, 9.48, cz + s * 8.65);
    addBox(w2DbMarble, 1.45, 0.58, 1.45, 441.5, 2.15, cz + s * 7.5);
    addCone(w2DbCrimson, 0.68, 0.72, 5, 441.5, 2.82, cz + s * 7.5);
  }
  const w2DbMarbleM = new THREE.Mesh(mergeNormalized(w2DbMarble), whiteMarbleMat);
  w2DbMarbleM.castShadow = false;
  const w2DbGoldM = new THREE.Mesh(mergeNormalized(w2DbGold), ctx.materials.gold);
  w2DbGoldM.castShadow = false;
  const w2DbCrimM = new THREE.Mesh(mergeNormalized(w2DbCrimson), ctx.materials.crimsonLacquer);
  w2DbCrimM.castShadow = false;
  const w2DbWoodM = new THREE.Mesh(mergeNormalized(w2DbWood), parkWoodMat);
  w2DbWoodM.castShadow = false;
  group.add(w2DbMarbleM, w2DbGoldM, w2DbCrimM, w2DbWoodM);

  // Wave 3 Upgrades (Items 721–740): Đà Nẵng APEC Park Kite-Wing Dome, Dragon Bridge Fire-Water
  // Nozzle Manifold inside Dragon Jaw, Han River Promenades, Streetlamps, Pergola & Approach Gantries
  const w3DbMarble: THREE.BufferGeometry[] = [];
  const w3DbGold: THREE.BufferGeometry[] = [];
  const w3DbCrimson: THREE.BufferGeometry[] = [];
  const w3DbWood: THREE.BufferGeometry[] = [];

  // 721–725: Công Viên APEC Đà Nẵng (APEC Park) terraced plaza & iconic white arched kite-wing dome (224.0, cz + 26.0)
  const apX = 224.0;
  const apZ = cz + 26.0;
  const apY = Math.max(
    ctx.getHeight(apX, apZ),
    ctx.getHeight(apX - 8.0, apZ - 7.0),
    ctx.getHeight(apX + 8.0, apZ - 7.0),
    ctx.getHeight(apX - 8.0, apZ + 7.0),
    ctx.getHeight(apX + 8.0, apZ + 7.0)
  );
  // 721: Stepped stone plaza terrace with deep retaining skirt
  addBox(w3DbMarble, 17.5, 5.2, 15.0, apX, apY - 2.45, apZ);
  // 722–723: Iconic white arched kite-wing dome canopy (Mái Vòm Cánh Diều) & 4 grounded flared support columns
  addBox(w3DbMarble, 13.5, 0.42, 9.8, apX, apY + 5.45, apZ, 0, 0, 0.08);
  addBox(w3DbMarble, 11.2, 0.36, 7.6, apX, apY + 6.05, apZ, 0, 0, -0.06);
  for (const axO of [-5.2, 5.2]) {
    for (const azO of [-3.6, 3.6]) {
      addCyl(w3DbMarble, 0.38, 0.24, 5.65, 6, apX + axO, apY + 2.75, apZ + azO);
    }
  }
  // 724–725: Tiered amphitheater seating steps & sculptural modern white-marble APEC art totems
  addBox(w3DbMarble, 7.6, 0.45, 1.45, apX, apY + 0.38, apZ - 4.8);
  addBox(w3DbMarble, 7.6, 0.90, 1.25, apX, apY + 0.62, apZ - 6.0);
  addCyl(w3DbMarble, 0.28, 0.42, 2.45, 5, apX + 6.8, apY + 1.38, apZ + 5.2);
  addCyl(w3DbGold, 0.36, 0.36, 0.16, 6, apX + 6.8, apY + 2.75, apZ + 5.2, Math.PI * 0.5);

  // 726–728: Cầu Rồng authentic Fire-and-Water Nozzle Manifold inside Dragon's open jaw & fuel/water pressure pipes
  addCyl(w3DbGold, 0.28, 0.36, 1.45, 6, 415.6, 15.85, cz, 0, 0, Math.PI * 0.5);
  addCyl(w3DbCrimson, 0.18, 0.18, 0.65, 6, 416.3, 15.85, cz, 0, 0, Math.PI * 0.5);
  for (const s of [-1, 1]) {
    addCyl(w3DbGold, 0.09, 0.09, 3.2, 5, 413.4, 15.45, cz + s * 0.38, 0, 0, Math.PI * 0.46);
    addCone(w3DbGold, 0.16, 0.48, 4, 415.2, 16.35, cz + s * 0.52);
  }

  // 729–740: Bridge pier uplight housings, West & East Han River promenades, curved streetlamps, East pergola,
  // Cá Chép corner finials, floating finger-pier, cruise helm house, approach gantries & floral planters
  for (const px of [285, 325, 365, 405]) {
    addBox(w3DbGold, 0.55, 0.38, 0.55, px, 2.35, cz - 7.8);
    addBox(w3DbGold, 0.55, 0.38, 0.55, px, 2.35, cz + 7.8);
  }
  for (const s of [-1, 1]) {
    // 731–732: West Han River promenade viewing terrace, curved waterfront lamps & benches
    addBox(w3DbMarble, 2.8, 0.45, 8.5, 228.5, 1.95, cz + s * 16.0);
    addCyl(w3DbGold, 0.07, 0.10, 3.8, 5, 229.2, 3.85, cz + s * 14.0);
    addBox(w3DbWood, 0.58, 0.46, 2.0, 227.8, 2.38, cz + s * 16.0);
    // 733–736: East Han River viewing deck, Cầu Tình Yêu bollards & Cá Chép corner lotus posts
    addBox(w3DbMarble, 3.2, 0.42, 6.8, 438.0, 1.85, ccZ + s * 6.5);
    addCyl(w3DbMarble, 0.18, 0.22, 0.95, 5, ccX + 2.8, 1.65, ccZ + s * 2.8);
    addCyl(w3DbGold, 0.16, 0.20, 0.92, 5, 431.2, 1.72, ccZ + s * 2.2);
    // 739–740: Bridge East/West approach heritage gantry pillars & floral planter beds
    addCyl(w3DbGold, 0.22, 0.28, 5.2, 6, 444.0, 4.45, cz + s * 9.5);
    addBox(w3DbMarble, 1.45, 0.55, 2.4, 226.5, 2.15, cz + s * 21.0);
    addCone(w3DbCrimson, 0.65, 0.72, 5, 226.5, 2.80, cz + s * 21.0);
  }
  // 734 & 737–738: East promenade shaded timber pergola (with stone base deck & grounded columns!), floating boarding finger-pier & cruise helm house
  addBox(w3DbMarble, 4.4, 2.2, 4.4, 439.5, 0.55, ccZ);
  addBox(w3DbWood, 3.8, 0.16, 3.8, 439.5, 4.35, ccZ);
  for (const pxO of [-1.6, 1.6]) {
    for (const pzO of [-1.6, 1.6]) {
      addCyl(w3DbWood, 0.09, 0.11, 2.95, 5, 439.5 + pxO, 2.95, ccZ + pzO);
    }
  }
  addBox(w3DbWood, 6.2, 0.24, 1.85, 430.5, 0.52, cz + 17.5);
  addBox(w3DbMarble, 2.4, 1.35, 1.85, 424.5, 3.85, cz + 22.0);
  addBox(w3DbGold, 0.35, 0.42, 19.6, 444.0, 7.05, cz);

  const w3DbMarbleM = new THREE.Mesh(mergeNormalized(w3DbMarble), whiteMarbleMat);
  w3DbMarbleM.castShadow = false;
  const w3DbGoldM = new THREE.Mesh(mergeNormalized(w3DbGold), ctx.materials.gold);
  w3DbGoldM.castShadow = false;
  const w3DbCrimM = new THREE.Mesh(mergeNormalized(w3DbCrimson), ctx.materials.crimsonLacquer);
  w3DbCrimM.castShadow = false;
  const w3DbWoodM = new THREE.Mesh(mergeNormalized(w3DbWood), parkWoodMat);
  w3DbWoodM.castShadow = false;
  group.add(w3DbMarbleM, w3DbGoldM, w3DbCrimM, w3DbWoodM);

  // Wave 4 Upgrades (Items 1121–1140): Han River East Cultural Stage, Sơn Trà Night Market,
  // APEC Park Lotus Fountain, 2nd Han River Cruise Boat & Channel Beacon
  const w4DbMarble: THREE.BufferGeometry[] = [];
  const w4DbGold: THREE.BufferGeometry[] = [];
  const w4DbCrimson: THREE.BufferGeometry[] = [];
  const w4DbWood: THREE.BufferGeometry[] = [];
  // 1121–1123: Sân Khấu Bờ Đông Sông Hàn (Han River East Cultural Stage at 448, -56)
  const stgX = 448.0;
  const stgZ = -56.0;
  const stgY = Math.max(ctx.getHeight(stgX, stgZ), ctx.getHeight(stgX - 5.0, stgZ - 4.0), ctx.getHeight(stgX + 5.0, stgZ + 4.0));
  addBox(w4DbMarble, 10.6, 4.6, 8.6, stgX, stgY - 2.1, stgZ);
  addBox(w4DbWood, 8.6, 0.35, 5.2, stgX, stgY + 0.38, stgZ - 1.2);
  addBox(w4DbGold, 8.2, 3.4, 0.45, stgX, stgY + 2.25, stgZ - 3.6);
  for (let br = 0; br < 3; br++) {
    addBox(w4DbWood, 7.6, 0.45, 0.58, stgX, stgY + 0.45, stgZ + 1.6 + br * 1.15);
  }
  // 1124–1125: Chợ Đêm Sơn Trà (Sơn Trà Night Market 3 shaded booths at 454, -34)
  for (let mb = -1; mb <= 1; mb++) {
    const mz = -34.0 + mb * 4.4;
    addBox(w4DbWood, 2.8, 0.85, 3.4, 454.0, 2.35, mz);
    addBox(w4DbCrimson, 3.2, 0.20, 3.8, 454.0, 4.35, mz);
    for (const pxO of [-1.3, 1.3]) {
      for (const pzO of [-1.5, 1.5]) {
        addCyl(w4DbWood, 0.05, 0.06, 2.55, 5, 454.0 + pxO, 3.15, mz + pzO);
      }
    }
  }
  // 1126–1128: APEC Park lotus reflecting pool & benches
  addCyl(w4DbMarble, 2.4, 2.6, 0.42, 6, apX - 8.5, apY + 0.35, apZ + 8.5);
  addCone(w4DbGold, 0.85, 1.45, 6, apX - 8.5, apY + 1.25, apZ + 8.5);
  // 1129–1135, 1140: Love Bridge heart arch, 2nd Han River cruise boat (428, -4) & river navigation buoy
  addBox(w4DbGold, 0.16, 2.8, 3.4, 428.0, 3.45, carpZ);
  addBox(w4DbWood, 11.5, 1.25, 3.4, 428.0, 0.65, -4.0);
  addBox(w4DbMarble, 8.6, 1.35, 2.8, 428.0, 1.95, -4.0);
  addCyl(w4DbCrimson, 0.72, 0.85, 1.35, 6, 340.0, 0.65, -12.0);
  addCone(w4DbGold, 0.32, 0.55, 5, 340.0, 1.62, -12.0);

  const w4DbMarbleM = new THREE.Mesh(mergeNormalized(w4DbMarble), whiteMarbleMat);
  w4DbMarbleM.castShadow = false;
  const w4DbGoldM = new THREE.Mesh(mergeNormalized(w4DbGold), ctx.materials.gold);
  w4DbGoldM.castShadow = false;
  const w4DbCrimM = new THREE.Mesh(mergeNormalized(w4DbCrimson), ctx.materials.crimsonLacquer);
  w4DbCrimM.castShadow = false;
  const w4DbWoodM = new THREE.Mesh(mergeNormalized(w4DbWood), parkWoodMat);
  w4DbWoodM.castShadow = false;
  group.add(w4DbMarbleM, w4DbGoldM, w4DbCrimM, w4DbWoodM);

  // Wave 5 Upgrades (Items 1521–1545): Han River Promenade Light Pylons, Viewing Balcony,
  // Dragon Bridge Lighting & Spectator Plazas, APEC Park Sculpture Garden & 3rd Dinner-Cruise Vessel
  const w5DbMarble: THREE.BufferGeometry[] = [];
  const w5DbGold: THREE.BufferGeometry[] = [];
  const w5DbCrimson: THREE.BufferGeometry[] = [];
  const w5DbWood: THREE.BufferGeometry[] = [];

  // 1521–1526: 6 sculpted golden-arch Han River promenade light pylons
  for (const lz of [-44.0, -24.0, -4.0]) {
    addCyl(w5DbGold, 0.08, 0.12, 4.6, 5, 346.0, 3.6, lz);
    addCone(w5DbGold, 0.34, 0.45, 5, 346.0, 6.05, lz);
    addCyl(w5DbGold, 0.08, 0.12, 4.6, 5, 442.0, 3.6, lz);
    addCone(w5DbGold, 0.34, 0.45, 5, 442.0, 6.05, lz);
  }
  // 1527–1529: Cantilevered marble Han River viewing balcony (444, -22) & benches + compass medallion
  const vbX = 444.0;
  const vbZ = -22.0;
  const vbY = Math.max(ctx.getHeight(vbX, vbZ), ctx.getHeight(vbX - 3.0, vbZ - 3.5), ctx.getHeight(vbX + 3.0, vbZ + 3.5));
  addBox(w5DbMarble, 6.4, 5.6, 7.6, vbX, vbY - 2.65, vbZ);
  addBox(w5DbGold, 0.10, 0.10, 7.4, vbX - 3.1, vbY + 1.15, vbZ);
  for (const bzO of [-2.4, 2.4]) {
    addBox(w5DbWood, 0.58, 0.46, 2.0, vbX + 1.8, vbY + 0.38, vbZ + bzO);
    addBox(w5DbWood, 0.58, 0.46, 2.0, 348.5, 1.95, bzO - 16.0);
  }
  addCyl(w5DbGold, 1.25, 1.25, 0.08, 6, 436.0, 1.85, carpZ);

  // 1530–1536: Dragon Bridge uplight sconces, East/West spectator terraces, Sơn Trà festival archway & 2 kiosks
  for (const ax of [356.0, 434.0]) {
    addBox(w5DbGold, 0.32, 0.52, 0.32, ax, 4.2, -32.0);
    addBox(w5DbGold, 0.32, 0.52, 0.32, ax, 4.2, -16.0);
  }
  addBox(w5DbMarble, 7.2, 0.65, 4.8, 446.0, 2.15, -14.0);
  addBox(w5DbMarble, 6.2, 0.55, 4.2, 344.0, 2.05, -14.0);
  // 1534: Sơn Trà crimson-and-gold festival archway
  addCyl(w5DbCrimson, 0.12, 0.14, 4.2, 5, 452.0, 3.6, -42.5);
  addCyl(w5DbCrimson, 0.12, 0.14, 4.2, 5, 456.0, 3.6, -42.5);
  addBox(w5DbGold, 4.6, 0.42, 0.36, 454.0, 5.72, -42.5);
  for (const kz of [-48.0, -20.5]) {
    addBox(w5DbWood, 2.6, 0.82, 3.0, 454.0, 2.35, kz);
    addBox(w5DbCrimson, 3.0, 0.20, 3.4, 454.0, 4.35, kz);
    for (const ox of [-1.2, 1.2]) {
      for (const oz of [-1.35, 1.35]) {
        addCyl(w5DbWood, 0.05, 0.06, 2.55, 5, 454.0 + ox, 3.15, kz + oz);
      }
    }
  }

  // 1537–1545: APEC Park 4 sculpture monuments, curved garden bench, 4-post pergola & 3rd Han River dinner-cruise vessel
  for (const [sx, sz] of [[-12.0, -6.5], [-12.0, 14.0], [10.5, -6.5], [10.5, 14.0]] as const) {
    addBox(w5DbMarble, 1.45, 0.72, 1.45, apX + sx, apY + 0.45, apZ + sz);
    addCone(w5DbGold, 0.55, 1.45, 5, apX + sx, apY + 1.52, apZ + sz);
  }
  addBox(w5DbMarble, 5.8, 0.52, 0.75, apX - 8.5, apY + 0.38, apZ + 12.8);
  // 1542: APEC 4-post shaded timber pergola (apX + 9.5, apZ + 8.5)
  addBox(w5DbWood, 4.2, 0.18, 3.4, apX + 9.5, apY + 3.05, apZ + 8.5);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(w5DbWood, 0.08, 0.10, 3.05, 5, apX + 9.5 + ox, apY + 1.52, apZ + 8.5 + oz);
    }
  }
  // 1543–1545: 3rd Han River dinner-cruise vessel (422, 14) & twin channel spar-buoys
  addBox(w5DbWood, 12.0, 1.25, 3.6, 422.0, 0.65, 14.0);
  addBox(w5DbMarble, 8.8, 1.45, 2.8, 422.0, 1.98, 14.0);
  addBox(w5DbGold, 8.6, 0.18, 2.6, 422.0, 2.82, 14.0);
  addCyl(w5DbCrimson, 0.52, 0.65, 1.35, 5, 392.0, 0.65, 24.0);
  addCyl(w5DbGold, 0.52, 0.65, 1.35, 5, 412.0, 0.65, 24.0);

  const w5DbMarbleM = new THREE.Mesh(mergeNormalized(w5DbMarble), whiteMarbleMat);
  w5DbMarbleM.castShadow = false;
  const w5DbGoldM = new THREE.Mesh(mergeNormalized(w5DbGold), ctx.materials.gold);
  w5DbGoldM.castShadow = false;
  const w5DbCrimM = new THREE.Mesh(mergeNormalized(w5DbCrimson), ctx.materials.crimsonLacquer);
  w5DbCrimM.castShadow = false;
  const w5DbWoodM = new THREE.Mesh(mergeNormalized(w5DbWood), parkWoodMat);
  w5DbWoodM.castShadow = false;
  group.add(w5DbMarbleM, w5DbGoldM, w5DbCrimM, w5DbWoodM);

  // Wave 17 Real-Photo QC Upgrades (Cầu Rồng Đà Nẵng):
  // Diagonal 5-tube truss V-bracing struts, Lý-dynasty dragon arched eyebrow crests & lotus neck-collar plates,
  // West lotus-tail golden pistil finial, and Hàn River Bạch Đằng promenade granite seawall balustrade!
  const w17DbGold: THREE.BufferGeometry[] = [];
  const w17DbMarble: THREE.BufferGeometry[] = [];
  const w17DbSteel: THREE.BufferGeometry[] = [];

  for (let i = 6; i < sampleCount - 6; i += 6) {
    const p = spineSamples[i];
    if (p.y > getDeckY(p.x) + 2.0) {
      const pNext = spineSamples[Math.min(sampleCount - 1, i + 2)];
      for (const s of [-1, 1]) {
        // Diagonal V-bracing tying dorsal spine tube to mid-flank & lower-belly tubes
        addStrut(
          w17DbGold,
          new THREE.Vector3(p.x, p.y + 0.32, cz),
          new THREE.Vector3(pNext.x, pNext.y - 0.35, cz + s * 1.25),
          0.075,
          0.075,
          5
        );
        addStrut(
          w17DbGold,
          new THREE.Vector3(p.x, p.y - 0.35, cz + s * 1.25),
          new THREE.Vector3(pNext.x, pNext.y - 0.80, cz + s * 0.62),
          0.065,
          0.065,
          5
        );
      }
    }
  }
  // Lý-Dynasty dragon arched eyebrow scroll crests framing heart eyes + lotus tail inner pistil finial
  for (const s of [-1, 1]) {
    addBox(w17DbGold, 1.55, 0.22, 0.18, hx + 2.15, hy + 2.08, hz + s * 1.66, 0, 0, -0.22);
    addBox(w17DbGold, 0.95, 0.18, 0.16, hx + 1.15, hy + 2.28, hz + s * 1.66, 0, 0, 0.28);
  }
  addCone(w17DbGold, 0.58, 2.2, 6, 244.4, 11.55, cz, 0, 0, Math.PI * 0.42);
  // Bạch Đằng West Promenade granite seawall balustrade posts & twin steel safety rails (x = 226.4, z in [cz-18..cz+18])
  for (let pz = cz - 18.0; pz <= cz + 18.0; pz += 4.5) {
    if (Math.abs(pz - cz) < 9.5) continue; // Keep roadway approach clear
    addBox(w17DbMarble, 0.32, 1.08, 0.32, 226.4, 3.08, pz);
  }
  for (const segZ of [cz - 14.0, cz + 14.0]) {
    addBox(w17DbSteel, 0.10, 0.08, 8.8, 226.4, 3.48, segZ);
    addBox(w17DbSteel, 0.08, 0.06, 8.8, 226.4, 3.02, segZ);
  }
  const w17DbGoldM = new THREE.Mesh(mergeNormalized(w17DbGold), ctx.materials.gold);
  w17DbGoldM.castShadow = false;
  const w17DbMarbleM = new THREE.Mesh(mergeNormalized(w17DbMarble), whiteMarbleMat);
  w17DbMarbleM.castShadow = false;
  const w17DbSteelM = new THREE.Mesh(mergeNormalized(w17DbSteel), ctx.materials.granite);
  w17DbSteelM.castShadow = false;
  group.add(w17DbGoldM, w17DbMarbleM, w17DbSteelM);

  // Wave 23 Real-Photo QC Upgrades (Cầu Rồng Đà Nẵng — Bờ Đông Cầu Tình Yêu):
  // North-railing Love Lock Pier heart-shaped red lantern posts with wrought-iron branch arms,
  // gilded base collars, and clustered brass & crimson love padlocks clipped along both pier railings!
  const w23DbPost: THREE.BufferGeometry[] = [];
  const w23DbHeart: THREE.BufferGeometry[] = [];
  const w23DbGold: THREE.BufferGeometry[] = [];
  const w23DbCrim: THREE.BufferGeometry[] = [];

  for (const w23Px of [431.0, 435.0, 439.0]) {
    const w23Pz = carpZ - 1.65;
    // Grounded base flange + fluted iron post + gilded collar ring (deck top = 1.99)
    addCyl(w23DbPost, 0.12, 0.16, 0.24, 5, w23Px, 2.11, w23Pz);
    addCyl(w23DbGold, 0.11, 0.11, 0.10, 5, w23Px, 2.26, w23Pz);
    addCyl(w23DbPost, 0.055, 0.075, 2.95, 5, w23Px, 3.62, w23Pz);
    // Stylized branching wrought-iron lantern arms
    addBox(w23DbPost, 0.96, 0.06, 0.06, w23Px, 4.55, w23Pz, 0, 0, 0.18);
    addBox(w23DbPost, 0.96, 0.06, 0.06, w23Px, 4.55, w23Pz, 0, 0, -0.18);
    // 3 glowing sculpted heart-shaped red lanterns fanning out at the crown
    const w23HeartOffsets: Array<[number, number, number]> = [
      [0.0, 5.22, 0.0],
      [-0.48, 4.78, 0.14],
      [0.48, 4.78, -0.14]
    ];
    for (const [w23Hx, w23Hy, w23Hz] of w23HeartOffsets) {
      const w23Heart = createHeartGeometry(0.27, 0.11);
      w23Heart.translate(w23Px + w23Hx, w23Hy, w23Pz + w23Hz);
      w23DbHeart.push(w23Heart);
    }
  }
  // Clustered brass & crimson love-lock padlocks clipped directly onto the north & south pier railings
  for (const w23Lx of [429.2, 433.0, 437.0, 440.8]) {
    addBox(w23DbGold, 0.14, 0.18, 0.08, w23Lx, 2.66, carpZ - 1.75);
    addBox(w23DbCrim, 0.14, 0.18, 0.08, w23Lx + 0.22, 2.52, carpZ - 1.75);
    addBox(w23DbCrim, 0.14, 0.18, 0.08, w23Lx, 2.66, carpZ + 1.75);
    addBox(w23DbGold, 0.14, 0.18, 0.08, w23Lx - 0.22, 2.52, carpZ + 1.75);
  }
  const w23DbPostM = new THREE.Mesh(mergeNormalized(w23DbPost), ctx.materials.granite);
  w23DbPostM.castShadow = false;
  const w23DbHeartM = new THREE.Mesh(mergeNormalized(w23DbHeart), heartLanternMat);
  w23DbHeartM.castShadow = false;
  const w23DbGoldM = new THREE.Mesh(mergeNormalized(w23DbGold), ctx.materials.gold);
  w23DbGoldM.castShadow = false;
  const w23DbCrimM = new THREE.Mesh(mergeNormalized(w23DbCrim), ctx.materials.crimsonLacquer);
  w23DbCrimM.castShadow = false;
  group.add(w23DbPostM, w23DbHeartM, w23DbGoldM, w23DbCrimM);

  // Wave 28 Real-Photo QC Upgrades (Cầu Rồng Đà Nẵng — Trần Hưng Đạo East-Bank Promenade):
  // 4 grounded riverside granite-and-timber viewing benches facing the Dragon's Head & Han River,
  // plus 6 dragon-fire safety bollards with reflective golden collar bands & linking safety rails!
  const w28DbStone: THREE.BufferGeometry[] = [];
  const w28DbWood: THREE.BufferGeometry[] = [];
  const w28DbSteel: THREE.BufferGeometry[] = [];
  const w28DbGold: THREE.BufferGeometry[] = [];

  for (const w28Bz of [-42.5, -39.0, -30.5, -27.0]) {
    const w28By = ctx.getHeight(449.4, w28Bz);
    // Twin grounded stone end-supports + slatted timber seat & angled backrest facing West (-X)
    addBox(w28DbStone, 0.56, 0.60, 0.14, 449.4, w28By + 0.14, w28Bz - 0.72);
    addBox(w28DbStone, 0.56, 0.60, 0.14, 449.4, w28By + 0.14, w28Bz + 0.72);
    addBox(w28DbWood, 0.54, 0.08, 1.85, 449.4, w28By + 0.48, w28Bz);
    addBox(w28DbWood, 0.08, 0.36, 1.85, 449.68, w28By + 0.76, w28Bz, 0, 0, -0.14);
  }
  const w28BollardRows: number[][] = [
    [-44.5, -42.5, -40.5],
    [-29.5, -27.5, -25.5]
  ];
  for (const w28Row of w28BollardRows) {
    for (let w28Idx = 0; w28Idx < w28Row.length; w28Idx++) {
      const w28Qz = w28Row[w28Idx];
      const w28Qy = ctx.getHeight(446.8, w28Qz);
      addCyl(w28DbSteel, 0.10, 0.11, 1.00, 6, 446.8, w28Qy + 0.34, w28Qz);
      addCyl(w28DbGold, 0.112, 0.112, 0.12, 6, 446.8, w28Qy + 0.72, w28Qz);
      if (w28Idx < w28Row.length - 1) {
        const w28Nz = w28Row[w28Idx + 1];
        const w28Ny = ctx.getHeight(446.8, w28Nz);
        const w28MidZ = (w28Qz + w28Nz) * 0.5;
        const w28MidY = (w28Qy + w28Ny) * 0.5;
        addBox(w28DbSteel, 0.04, 0.04, Math.abs(w28Nz - w28Qz), 446.8, w28MidY + 0.68, w28MidZ);
      }
    }
  }
  const w28DbStoneM = new THREE.Mesh(mergeNormalized(w28DbStone), whiteMarbleMat);
  w28DbStoneM.castShadow = false;
  w28DbStoneM.receiveShadow = true;
  const w28DbWoodM = new THREE.Mesh(mergeNormalized(w28DbWood), parkWoodMat);
  w28DbWoodM.castShadow = false;
  const w28DbSteelM = new THREE.Mesh(mergeNormalized(w28DbSteel), ctx.materials.granite);
  w28DbSteelM.castShadow = false;
  const w28DbGoldM = new THREE.Mesh(mergeNormalized(w28DbGold), ctx.materials.gold);
  w28DbGoldM.castShadow = false;
  group.add(w28DbStoneM, w28DbWoodM, w28DbSteelM, w28DbGoldM);

  tagMotifIds(group, [
    'HV-A08', 'HV-B08', 'HV-C01', 'HV-C03', 'HV-D06', 'HV-NEW-MT-01'
  ]);
  ctx.scene.add(group);
  return group;
}

/**
 * 4. Hang Sơn Đoòng — Quảng Bình (365, -205): Cathedral-scale 115m wide x 65m tall vaulted
 *    limestone karst cavern dome breached by a collapsed Doline Skylight pouring bright
 *    Volumetric Sunbeams onto 14m cave jungle trees, 28m calcite stalagmite spires, and a turquoise cave lake.
 */
function buildSonDoongCave(
  ctx: VietnamBuilderContext,
  animatedUniforms: Array<{ uTime: { value: number } }>,
  foliageCanopyMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SonDoongCaveComplex';

  const cx = 395;
  const cz = -185;
  const floorY = ctx.getHeight(cx, cz); // 3.0m
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 52.0 });

  const rockParts: THREE.BufferGeometry[] = [];
  const mossRockParts: THREE.BufferGeometry[] = [];
  const calciteParts: THREE.BufferGeometry[] = [];
  const pearlParts: THREE.BufferGeometry[] = [];
  const gourWaterParts: THREE.BufferGeometry[] = [];
  const trunkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(88421);

  // 1. Continuous Sculpted Dark-Wet Limestone Cathedral Cavern Dome (DoubleSide, fog: false for true chiaroscuro!)
  //    with a dramatic overhanging cave roof vault curving smoothly into an irregular Doline skylight chimney!
  const shellAz = 40;
  const shellEl = 20;
  const portalAng = Math.PI * 0.88;
  const shellPositions: number[] = [];
  const shellUvs: number[] = [];
  const shellIndices: number[] = [];

  const getSonDoongShellPoint = (ang: number, v: number): { x: number; y: number; z: number; r: number } => {
    const baseY = floorY - 5.0 + v * 33.0;
    // Sweeping cathedral cave dome (33m-wide Doline opening at floorY + 28m, aligned cleanly to camera FOV!)
    const archCurve = Math.cos(v * Math.PI * 0.49);
    const baseR = 16.8 + 41.0 * Math.pow(Math.max(0, archCurve), 0.78);
    const dolineSkew = v * v * (0.20 * Math.cos(ang * 2.0 - 0.55) - 0.12 * Math.sin(ang * 3.0 + 0.75));
    const bump =
      2.6 * Math.sin(ang * 5.0 + v * 6.0) +
      1.6 * Math.cos(ang * 9.0 - v * 10.0) +
      1.0 * Math.sin(v * Math.PI * 8.0);
    const r = baseR * (1.0 + dolineSkew) + bump;
    const shiftX = v * v * 6.0;
    return { x: cx + shiftX + Math.cos(ang) * r, y: baseY, z: cz + Math.sin(ang) * r, r };
  };

  for (let iy = 0; iy <= shellEl; iy++) {
    const v = iy / shellEl; // 0 = floorY - 6m .. 1 = doline collar floorY + 66m
    for (let ix = 0; ix <= shellAz; ix++) {
      const u = ix / shellAz;
      const ang = u * Math.PI * 2;
      const pt = getSonDoongShellPoint(ang, v);
      shellPositions.push(pt.x, pt.y, pt.z);
      shellUvs.push(u * 12.0, v * 8.0);
    }
  }
  const stride = shellAz + 1;
  for (let iy = 0; iy < shellEl; iy++) {
    const vMid = (iy + 0.5) / shellEl;
    for (let ix = 0; ix < shellAz; ix++) {
      const angMid = ((ix + 0.5) / shellAz) * Math.PI * 2;
      const diffP = Math.abs(Math.atan2(Math.sin(angMid - portalAng), Math.cos(angMid - portalAng)));
      // Carve clean arched walk-in entrance portal on SW side (vMid < 0.34)
      const portalHalfAng = 0.22 * Math.sqrt(Math.max(0, 1.0 - Math.pow(vMid / 0.34, 2.0)));
      if (vMid < 0.34 && diffP < portalHalfAng) continue;

      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      shellIndices.push(a, c, b, b, c, d);
    }
  }
  const cavernShellGeo = new THREE.BufferGeometry();
  cavernShellGeo.setAttribute('position', new THREE.Float32BufferAttribute(shellPositions, 3));
  cavernShellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shellUvs, 2));
  cavernShellGeo.setIndex(shellIndices);
  cavernShellGeo.computeVertexNormals();
  rockParts.push(cavernShellGeo);

  // Low jagged karst Doline lip (14m collar overlapping v=0.80..1.0 rim cleanly — zero sky sliver leak!)
  const chimneyGeo = new THREE.CylinderGeometry(17.4, 20.8, 14.0, 32, 10, true);
  const cPos = chimneyGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const vz = cPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const dolineSkew = 0.20 * Math.cos(ang * 2.0 - 0.55) - 0.12 * Math.sin(ang * 3.0 + 0.75);
    const crag = 0.07 * Math.sin(ang * 11.0 + vy * 0.85) + 0.05 * Math.cos(ang * 7.0 - vy * 0.55);
    const strata = 1.0 + dolineSkew + crag + 0.06 * Math.sin(vy * 1.45);
    cPos.setXYZ(i, vx * strata, vy, vz * strata);
  }
  chimneyGeo.computeVertexNormals();
  chimneyGeo.translate(cx + 6.0, floorY + 28.2, cz);
  rockParts.push(chimneyGeo);

  // Solid sculpted karst limestone rim collar capping the Doline skylight aperture
  const dolineRimGeo = new THREE.TorusGeometry(17.6, 3.8, 8, 28);
  dolineRimGeo.rotateX(Math.PI * 0.5);
  dolineRimGeo.scale(1.0, 0.72, 1.0);
  dolineRimGeo.translate(cx + 6.0, floorY + 33.4, cz);
  rockParts.push(dolineRimGeo);

  // Crown of 22 sculpted rugged karst crags encircling the Doline sinkhole rim
  for (let kr = 0; kr < 22; kr++) {
    const ka = (kr / 22) * Math.PI * 2;
    const kDist = 17.4 + (rand() - 0.5) * 2.4;
    const kx = cx + 6.0 + Math.cos(ka) * kDist;
    const kz = cz + Math.sin(ka) * kDist;
    const kRock = createSculptedRockGeometry(4200 + kr * 17, 4.6, 5.2, 4.4, 2);
    kRock.translate(kx, floorY + 33.2, kz);
    rockParts.push(kRock);
  }

  // Hanging jungle vines anchored directly into the real Doline rim rock (no floating mid-air strips!)
  for (let v = 0; v < 28; v++) {
    const va = (v / 28) * Math.PI * 2 + rand() * 0.14;
    const vr = 16.4 + (rand() - 0.5) * 1.0;
    const vx = cx + 6.0 + Math.cos(va) * vr;
    const vz = cz + Math.sin(va) * vr;
    const vLen = 2.6 + rand() * 3.4;
    const vCard = new THREE.PlaneGeometry(1.4 + rand() * 0.9, vLen);
    vCard.rotateY(-va + Math.PI * 0.5);
    vCard.translate(vx, floorY + 32.2 - vLen * 0.42, vz);
    foliageParts.push(vCard);
  }

  // Authentic Sunlit Doline East Karst Cliff & Terraced Jungle Amphitheater (replaces floating leaf wall!)
  // Rising from floorY + 4m up to floorY + 34m on the far east side of the Doline so rainforest foliage roots into REAL rock!
  const dolineCliffTerraces: Array<[number, number, number, number, number, number]> = [
    [cx + 15.5, floorY + 4.8, cz - 7.0, 7.2, 6.2, 7.8],
    [cx + 16.5, floorY + 5.2, cz + 2.5, 7.8, 6.8, 8.2],
    [cx + 15.0, floorY + 4.5, cz + 11.0, 6.8, 5.8, 7.4],
    [cx + 21.0, floorY + 11.8, cz - 10.5, 7.6, 8.8, 7.8],
    [cx + 22.5, floorY + 13.5, cz - 1.5, 8.4, 10.2, 9.0],
    [cx + 21.5, floorY + 12.2, cz + 8.5, 7.8, 9.2, 8.4],
    [cx + 25.5, floorY + 21.0, cz - 6.0, 7.2, 10.5, 8.4],
    [cx + 26.0, floorY + 22.5, cz + 4.0, 7.6, 11.0, 8.8],
    [cx + 22.0, floorY + 28.5, cz - 1.0, 8.5, 7.2, 11.5]
  ];
  dolineCliffTerraces.forEach(([tx, ty, tz, sx, sy, sz], idx) => {
    const ledge = createSculptedRockGeometry(4600 + idx * 31, sx, sy, sz, 2);
    ledge.rotateY(idx * 0.72);
    ledge.translate(tx, ty, tz);
    mossRockParts.push(ledge);
    // Rooted tropical cliff scrub & canopy bursts directly anchored onto the sunlit limestone ledges
    for (let fc = 0; fc < 6; fc++) {
      const ca = (fc / 6) * Math.PI * 2 + idx * 0.9;
      const fPlane = new THREE.PlaneGeometry(4.2 + (fc % 2) * 1.4, 3.6 + (fc % 3) * 0.8);
      fPlane.rotateX((fc % 2 === 0 ? 1 : -1) * 0.34);
      fPlane.rotateY(ca);
      fPlane.translate(
        tx - sx * 0.25 + Math.cos(ca) * (sx * 0.32),
        ty + sy * 0.42 + (fc % 3) * 0.8,
        tz + Math.sin(ca) * (sz * 0.32)
      );
      foliageParts.push(fPlane);
    }
  });

  // Sculpted uneven dark wet rocky cavern floor spanning entire cave interior (irregular hash relief, zero zebra sine waves!)
  const caveFloorGeo = new THREE.CircleGeometry(55.0, 44, 0, Math.PI * 2);
  caveFloorGeo.rotateX(-Math.PI * 0.5);
  const fPos = caveFloorGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const r = Math.hypot(x, z);
    const poolDist = Math.hypot(x - 13.5, z - 9.5);
    const hash2 = (px: number, pz: number, seed: number): number => {
      const n = Math.sin(px * 127.1 + pz * 311.7 + seed * 74.7) * 43758.5453;
      return (n - Math.floor(n)) * 2.0 - 1.0;
    };
    const rough1 = hash2(Math.floor(x * 0.22), Math.floor(z * 0.22), 881) * 0.5 +
      hash2(Math.floor(x * 0.22 + 0.5), Math.floor(z * 0.22 + 0.5), 887) * 0.5;
    const rough2 = hash2(Math.floor(x * 0.65), Math.floor(z * 0.65), 913);
    const slopeUpEast = THREE.MathUtils.clamp((x + 16.0) / 36.0, 0, 1) * 2.4 * Math.max(0, 1.0 - Math.abs(z) / 28.0);
    const yDip = poolDist < 12.0
      ? -1.4
      : slopeUpEast + rough1 * 0.62 + rough2 * 0.24 + 0.16 * (1.0 - r / 55.0);
    fPos.setY(i, yDip);
  }
  caveFloorGeo.computeVertexNormals();
  caveFloorGeo.translate(cx, floorY + 0.14, cz);
  rockParts.push(caveFloorGeo);

  // Dramatic Jagged Cathedral Cave-Arch Silhouette Framing (multi-scale angular limestone buttresses & ragged overhang ribs)
  const archFrameSpecs: Array<[number, number, number, number, number, number]> = [
    // Left (North) dark rugged cave wall buttresses
    [cx - 21.0, floorY + 2.4, cz - 13.8, 5.2, 4.6, 5.2],
    [cx - 17.5, floorY + 5.8, cz - 15.8, 4.8, 5.8, 4.6],
    [cx - 20.0, floorY + 11.8, cz - 15.2, 6.2, 7.4, 5.8],
    [cx - 16.2, floorY + 17.5, cz - 13.4, 5.6, 6.2, 5.4],
    [cx - 19.2, floorY + 22.8, cz - 10.2, 6.4, 4.8, 6.2],
    // Right (South) dark jagged limestone monolith & overhanging cave shoulder
    [cx - 21.5, floorY + 2.8, cz + 13.2, 5.6, 5.2, 5.4],
    [cx - 16.8, floorY + 6.4, cz + 14.6, 5.2, 6.8, 5.0],
    [cx - 19.4, floorY + 12.6, cz + 14.8, 6.4, 7.6, 6.0],
    [cx - 15.4, floorY + 18.2, cz + 12.4, 5.8, 6.0, 5.2],
    [cx - 18.6, floorY + 23.0, cz + 9.6, 6.6, 4.6, 6.0],
    // Crown jagged limestone ceiling ribs framing the upper Doline opening
    [cx - 19.5, floorY + 26.2, cz - 4.2, 6.8, 4.0, 6.2],
    [cx - 18.8, floorY + 26.6, cz + 4.4, 6.6, 4.2, 6.2],
    [cx - 21.2, floorY + 25.0, cz + 0.2, 5.8, 3.6, 5.8],
    [cx - 23.2, floorY + 19.6, cz - 0.5, 5.8, 3.8, 12.2],
    // Seal far-left SW portal gap so bright outdoor terrain never leaks into cavern frame
    [cx - 14.0, floorY + 4.2, cz - 14.2, 5.8, 6.4, 5.4],
    // Foreground dark boulder shoulders on lower-left and lower-right framing the explorer path (widened cleanly outside central sightline)
    [cx - 23.2, floorY + 0.9, cz - 9.4, 3.8, 2.3, 3.6],
    [cx - 22.8, floorY + 1.2, cz + 8.8, 4.1, 2.6, 3.9]
  ];
  archFrameSpecs.forEach(([fx, fy, fz, sx, sy, sz], idx) => {
    const fRock = createSculptedRockGeometry(3100 + idx * 29, sx, sy, sz, 2);
    fRock.rotateY(idx * 0.65);
    fRock.rotateZ((idx % 2 === 0 ? 1 : -1) * 0.14);
    fRock.translate(fx, fy, fz);
    rockParts.push(fRock);
  });

  // Round 57 1:1 Real-Photo Upgrade (ref 22_hang_son_doong.jpg): 14 jagged dark karst stalactite fangs
  // hanging from the upper doline arch silhouette + 12 pale-limestone breakdown slabs in the dark foreground
  for (let df = 0; df < 14; df++) {
    const t = df / 13;
    const fz = cz - 10.5 + t * 21.0;
    const archH = Math.cos((t - 0.5) * Math.PI * 0.92);
    const fx = cx - 18.4 + Math.sin(df * 2.1) * 1.4;
    const fy = floorY + 18.8 + archH * 6.4;
    const fangH = 1.65 + (df % 3) * 0.95;
    const fang = createSculptedRockGeometry(3300 + df * 17, 0.52 + (df % 2) * 0.24, fangH, 0.48, 1);
    const fp = fang.attributes.position;
    for (let vi = 0; vi < fp.count; vi++) {
      const vy = fp.getY(vi);
      const u = clamp01((fangH - vy) / (fangH * 2.0)); // 0 at ceiling root .. 1 at tip
      const taper = 1.0 - u * 0.82;
      fp.setX(vi, fp.getX(vi) * taper);
      fp.setZ(vi, fp.getZ(vi) * taper);
    }
    fang.computeVertexNormals();
    fang.translate(fx, fy - fangH * 0.4, fz);
    rockParts.push(fang);
  }
  for (let rb = 0; rb < 12; rb++) {
    const rx = cx - 25.2 + (rb % 4) * 1.85 + Math.sin(rb * 2.3) * 0.5;
    let rz = cz - 5.2 + Math.floor(rb / 4) * 4.4 + Math.cos(rb * 1.9) * 1.1;
    // Keep the immediate foreground center camera-to-explorer sightline unobstructed
    if (Math.abs(rz - cz) < 2.6) {
      rz += rz >= cz ? 2.9 : -2.9;
    }
    const slab = createSculptedRockGeometry(3410 + rb * 23, 0.72 + (rb % 3) * 0.36, 0.42 + (rb % 2) * 0.20, 0.64 + (rb % 3) * 0.32, 2);
    slab.rotateY(rb * 1.15);
    slab.rotateZ((rb % 2 === 0 ? 1 : -1) * 0.18);
    slab.translate(rx, ctx.getHeight(rx, rz) + 0.16, rz);
    calciteParts.push(slab);
  }

  // Towering flanking dark limestone crags framing the SW cavern entrance portal
  for (const angOff of [-0.28, 0.28]) {
    const ang = portalAng + angOff;
    const px = cx + Math.cos(ang) * 51.0;
    const pz = cz + Math.sin(ang) * 51.0;
    const portalRock = createSculptedRockGeometry(1500 + angOff * 100, 11.5, 24.0, 11.0, 2);
    portalRock.translate(px, floorY + 6.5, pz);
    rockParts.push(portalRock);
  }

  // 42 Ceiling Stalactites rooted strictly into deep dark west/back vault (ZERO cones near Doline skylight!)
  for (let s = 0; s < 42; s++) {
    const a = (s / 42) * Math.PI * 2 + rand() * 0.08;
    const v = 0.36 + rand() * 0.16; // Deep lower-west vault well outside skylight sightline
    const pt = getSonDoongShellPoint(a, v);
    const sx = pt.x - Math.cos(a) * 0.6;
    const sz = pt.z - Math.sin(a) * 0.6;
    if (sx > cx - 10.0 || Math.hypot(sx - (cx + 6.0), sz - cz) < 28.0) continue;
    const drop = 2.0 + rand() * 2.8;
    addCone(calciteParts, 0.34 + rand() * 0.36, drop + 3.0, 7, sx, pt.y + 1.0 - drop * 0.5, sz, Math.PI, rand() * Math.PI);
  }

  // 3 Terraced Cream-Ochre Calcite Rimstone Gour Pools (FIXED: turquoise water assigned to cavePoolMat, NOT calciteParts!)
  for (const [gx, gz, gr] of [
    [cx - 10, cz - 14, 4.2],
    [cx - 16, cz - 22, 3.6],
    [cx - 24, cz - 18, 3.2]
  ]) {
    // 2 terraced ruffled rimstone calcite dams
    const rimOuter = new THREE.TorusGeometry(gr, 0.36, 5, 8);
    rimOuter.rotateX(Math.PI * 0.5);
    rimOuter.scale(1.12, 0.85, 0.92);
    rimOuter.translate(gx, floorY + 0.34, gz);
    calciteParts.push(rimOuter);
    const rimInner = new THREE.TorusGeometry(gr * 0.68, 0.24, 5, 8);
    rimInner.rotateX(Math.PI * 0.5);
    rimInner.translate(gx + 0.25, floorY + 0.54, gz - 0.15);
    calciteParts.push(rimInner);

    // Glowing turquoise water disks routed to cavePoolMat!
    const waterDisk = new THREE.CircleGeometry(gr * 0.95, 8);
    waterDisk.rotateX(-Math.PI * 0.5);
    waterDisk.scale(1.10, 1.0, 0.90);
    waterDisk.translate(gx, floorY + 0.38, gz);
    gourWaterParts.push(waterDisk);

    for (let p = 0; p < 5; p++) {
      const pearl = new THREE.SphereGeometry(0.18, 7, 6);
      pearl.translate(gx + (p - 2) * 0.55, floorY + 0.52, gz + (p % 2 === 0 ? 0.3 : -0.3));
      pearlParts.push(pearl);
    }
  }

  // 2. Massive 28m-tall Honey-Cream Fluted Calcite Stalagmite Spires deeply grounded
  const stalagmites = [
    { ox: -16.5, oz: -16.0, r: 4.0, h: 28.0 },
    { ox: 18.0, oz: -14.5, r: 4.4, h: 26.5 },
    { ox: 16.5, oz: 17.5, r: 3.8, h: 22.0 },
    { ox: -14.0, oz: 18.5, r: 3.5, h: 19.5 },
    { ox: 24.5, oz: 4.5, r: 3.4, h: 18.0 }
  ];
  stalagmites.forEach((st, idx) => {
    const sx = cx + st.ox;
    const sz = cz + st.oz;
    const gy = ctx.getHeight(sx, sz);
    const sinkBase = gy - 4.0;
    const spire = createSculptedRockGeometry(1700 + idx * 31, st.r, st.h * 0.62, st.r * 0.92, 2);
    spire.translate(sx, sinkBase + st.h * 0.45, sz);
    calciteParts.push(spire);

    const collar = createSculptedRockGeometry(1900 + idx * 19, st.r * 1.48, st.h * 0.24, st.r * 1.38, 2);
    collar.translate(sx, sinkBase + st.h * 0.16, sz);
    calciteParts.push(collar);
  });

  // 2.1 Authentic ~38m-tall "Bàn Tay Của Chàng" (Hand of Dog) Blunt Tapering Stalagmite Monolith (ref 22, 58)
  const hodX = cx - 22.0;
  const hodZ = cz - 12.0;
  const hodBase = createSculptedRockGeometry(3301, 7.6, 20.0, 7.2, 3);
  hodBase.translate(hodX, floorY + 10.0, hodZ);
  const hodShaft = createSculptedRockGeometry(3302, 5.2, 18.5, 4.8, 3);
  hodShaft.translate(hodX + 0.8, floorY + 24.5, hodZ + 0.6);
  const hodCrown = createSculptedRockGeometry(3303, 3.2, 8.0, 3.0, 2);
  hodCrown.translate(hodX + 1.5, floorY + 34.0, hodZ + 1.1);
  calciteParts.push(hodBase, hodShaft, hodCrown);

  // 2.2 "Bức Tường Việt Nam" (The Great Wall of Vietnam): Cascading Sculpted Calcite Flowstone Terraces
  //     (Broad overlapping horizontal travertine ledges — zero repeating vertical pipes or bulbous grid!)
  const wallZ = cz + 23.5;
  const numFlowTiers = 8;
  for (let t = 0; t < numFlowTiers; t++) {
    const frac = t / (numFlowTiers - 1);
    const ty = floorY + 2.2 + t * 4.2;
    const tz = wallZ - 4.0 + frac * 5.2;
    const tw = THREE.MathUtils.lerp(26.0, 16.5, frac);
    const td = 4.8 - frac * 0.9;
    const shelf = createSculptedRockGeometry(4450 + t * 17, tw * 0.54, 2.4, td * 0.58, 2);
    shelf.translate(cx, ty, tz);
    calciteParts.push(shelf);
    // Broad overlapping irregular calcite waterfall sheets (wide & flat, never bumpy sphere grids)
    for (let c = -1; c <= 1; c++) {
      const jitterX = (rand() - 0.5) * 2.2;
      const fx = cx + c * (tw * 0.28) + jitterX;
      const drape = createSculptedRockGeometry(4510 + t * 19 + c * 7, tw * 0.22, 3.2, 1.35, 2);
      drape.rotateY((rand() - 0.5) * 0.32);
      drape.translate(fx, ty - 1.5, tz - td * 0.30);
      calciteParts.push(drape);
    }
  }

  // Expedition ladder & safety rope mounted cleanly against the dark eastern flowstone cliff wall (never slicing through the sunlit Vườn Địa Đàng trees!)
  const metalParts: THREE.BufferGeometry[] = [];
  const ladX = cx + 19.5;
  const ladBotZ = wallZ - 6.8;
  const ladTopZ = wallZ - 1.5;
  const ladBotY = floorY + 0.4;
  const ladTopY = floorY + 26.5;
  const ladVec = new THREE.Vector3(0, ladTopY - ladBotY, ladTopZ - ladBotZ);
  const ladLen = ladVec.length();
  const ladTiltX = Math.atan2(ladTopZ - ladBotZ, ladTopY - ladBotY);
  const ladMidY = (ladBotY + ladTopY) * 0.5;
  const ladMidZ = (ladBotZ + ladTopZ) * 0.5;
  addCyl(metalParts, 0.045, 0.045, ladLen, 6, ladX - 0.45, ladMidY, ladMidZ, ladTiltX);
  addCyl(metalParts, 0.045, 0.045, ladLen, 6, ladX + 0.45, ladMidY, ladMidZ, ladTiltX);
  for (let r = 0; r < 48; r++) {
    const rf = (r + 0.5) / 48;
    const ry = THREE.MathUtils.lerp(ladBotY, ladTopY, rf);
    const rz = THREE.MathUtils.lerp(ladBotZ, ladTopZ, rf);
    addCyl(metalParts, 0.026, 0.026, 0.92, 6, ladX, ry, rz, 0, 0, Math.PI * 0.5);
  }
  addCyl(metalParts, 0.022, 0.022, ladLen + 1.2, 6, ladX + 0.95, ladMidY, ladMidZ, ladTiltX);

  // 2.3 Subterranean Expedition Campsite on Fine Sandy Beach Terrace beside Lake
  const sandParts: THREE.BufferGeometry[] = [];
  const campBaseX = cx + 8.5;
  const campBaseZ = cz - 11.0;
  addBox(sandParts, 22.0, 0.55, 16.0, campBaseX, floorY + 0.25, campBaseZ);

  const tentTops: Array<{ parts: THREE.BufferGeometry[]; color: string }> = [
    { parts: [], color: '#f26522' },
    { parts: [], color: '#1e3d59' },
    { parts: [], color: '#f5b041' },
    { parts: [], color: '#27ae60' }
  ];
  const tentConfigs = [
    { x: campBaseX - 5.5, z: campBaseZ - 3.5, yaw: 0.2 },
    { x: campBaseX + 0.5, z: campBaseZ - 4.2, yaw: -0.15 },
    { x: campBaseX + 6.2, z: campBaseZ - 3.2, yaw: 0.35 },
    { x: campBaseX + 0.8, z: campBaseZ + 3.2, yaw: Math.PI * 0.95 }
  ];
  const innerLanternParts: THREE.BufferGeometry[] = [];
  tentConfigs.forEach((tc, idx) => {
    const dome = new THREE.SphereGeometry(1.4, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
    dome.scale(1.25, 1.05, 1.45);
    dome.rotateY(tc.yaw);
    dome.translate(tc.x, floorY + 0.5, tc.z);
    tentTops[idx].parts.push(dome);

    const innerLamp = new THREE.SphereGeometry(0.14, 8, 6);
    innerLamp.translate(tc.x, floorY + 0.85, tc.z);
    innerLanternParts.push(innerLamp);

    addBox(metalParts, 0.85, 0.48, 0.65, tc.x + 1.6, floorY + 0.72, tc.z + 0.4, tc.yaw);
  });

  // Expedition central table
  addBox(metalParts, 1.8, 0.08, 0.95, campBaseX - 2.5, floorY + 1.15, campBaseZ + 1.5);
  for (const tx of [-0.75, 0.75]) {
    for (const tz of [-0.38, 0.38]) {
      addCyl(metalParts, 0.03, 0.03, 0.65, 6, campBaseX - 2.5 + tx, floorY + 0.82, campBaseZ + 1.5 + tz);
    }
  }

  // FIX Floating kitchenCanopy: add 4 vertical corner frame poles + eave perimeter rails grounding it to sand terrace!
  const kCanX = campBaseX - 6.8;
  const kCanZ = campBaseZ + 2.5;
  const kCanY = floorY + 2.8;
  for (const kx of [-2.05, 2.05]) {
    for (const kz of [-1.75, 1.75]) {
      addCyl(metalParts, 0.045, 0.055, 2.55, 6, kCanX + kx, floorY + 1.52, kCanZ + kz);
    }
  }
  addBox(metalParts, 4.2, 0.06, 0.06, kCanX, kCanY - 0.08, kCanZ - 1.75);
  addBox(metalParts, 4.2, 0.06, 0.06, kCanX, kCanY - 0.08, kCanZ + 1.75);
  addBox(metalParts, 0.06, 0.06, 3.6, kCanX - 2.05, kCanY - 0.08, kCanZ);
  addBox(metalParts, 0.06, 0.06, 3.6, kCanX + 2.05, kCanY - 0.08, kCanZ);

  // 3. "Vườn Địa Đàng" (Garden of Edam) rugged jagged limestone collapse talus slope + genuine branching rainforest trees!
  const moundX = cx - 2.0;
  const moundZ = cz - 1.5;
  const moundGy = ctx.getHeight(moundX, moundZ);
  // Stepped jagged fractured collapse rock ramp sloping up from dark foreground into sunlit emerald Doline
  const coreSlabs: Array<[number, number, number, number, number, number]> = [
    [-11.5, -0.4, -1.5, 6.2, 2.4, 6.6],
    [-6.5, 0.4, 2.2, 7.4, 3.2, 7.2],
    [0, 1.4, 0, 10.5, 4.6, 10.0],
    [6.8, 2.2, -3.2, 8.2, 4.4, 7.4],
    [-2.4, 1.6, -5.2, 6.4, 3.8, 6.0],
    [4.5, 2.4, 4.6, 6.8, 4.2, 6.4],
    [-9.2, -0.6, -5.8, 5.8, 2.8, 5.4],
    [9.8, 3.6, 1.2, 7.6, 5.2, 7.8]
  ];
  coreSlabs.forEach(([ox, oy, oz, sx, sy, sz], idx) => {
    const slab = createSculptedRockGeometry(2110 + idx * 37, sx, sy, sz, 2);
    slab.rotateY(idx * 0.85);
    slab.translate(moundX + ox, moundGy + oy, moundZ + oz);
    if (ox < -7.5) rockParts.push(slab);
    else mossRockParts.push(slab);
  });

  // 75 Jagged Angular Collapse Rubble & Fractured Talus Rocks across foreground passage & Garden of Edam!
  for (let mb = 0; mb < 75; mb++) {
    const isForeground = mb < 26;
    let mx: number;
    let mz: number;
    if (isForeground) {
      // Foreground dark breakdown boulder field along the explorer entry ramp (keep central explorer sightline corridor clear!)
      mx = cx - 27.0 + rand() * 17.5;
      mz = cz + (rand() - 0.5) * 18.0;
      if (Math.abs(mz - cz) < 3.4 && mx < cx - 13.5) {
        mz += (mz >= cz ? 3.8 : -3.8);
      }
    } else {
      const ma = ((mb - 26) / 49) * Math.PI * 2 + rand() * 0.45;
      const md = mb < 50 ? 11.0 + rand() * 14.0 : 2.5 + rand() * 11.5;
      mx = moundX + Math.cos(ma) * md;
      mz = moundZ + Math.sin(ma) * md;
    }
    if (Math.hypot(mx - campBaseX, mz - campBaseZ) < 10.5) continue;
    const rx = isForeground ? 0.65 + rand() * 1.15 : 0.7 + rand() * 1.55;
    const ry = isForeground ? 0.38 + rand() * 0.82 : 0.5 + rand() * 1.25;
    const rz = isForeground ? 0.65 + rand() * 1.15 : 0.65 + rand() * 1.40;
    const mRock = createSculptedRockGeometry(2200 + mb * 19, rx, ry, rz, 2);
    mRock.rotateX((rand() - 0.5) * 0.65);
    mRock.rotateY(rand() * Math.PI * 2);
    const localDist = Math.hypot(mx - moundX, mz - moundZ);
    const baseRaise = isForeground ? 0.18 : (localDist < 10.0 ? 1.85 : 0.35);
    mRock.translate(mx, ctx.getHeight(mx, mz) + baseRaise, mz);
    if (isForeground && mx > cx - 18.5) {
      mossRockParts.push(mRock);
    } else if (isForeground || localDist > 11.5) {
      rockParts.push(mRock);
    } else {
      mossRockParts.push(mRock);
    }
  }
  // Round 76 (1:1 ref 22_hang_son_doong.jpg): Sunlit emerald mossy limestone ledges flanking the foreground explorer path
  for (const [lx, lz, lrx, lry, lrz, lseed] of [
    [cx - 19.5, cz - 4.8, 2.2, 0.85, 1.9, 6101],
    [cx - 18.8, cz + 4.9, 2.4, 0.92, 2.1, 6102],
    [cx - 15.2, cz - 5.6, 2.6, 1.05, 2.2, 6103],
    [cx - 14.6, cz + 5.4, 2.5, 1.02, 2.1, 6104],
    [cx - 11.8, cz - 3.9, 2.1, 0.95, 1.8, 6105],
    [cx - 11.2, cz + 4.1, 2.3, 0.98, 2.0, 6106]
  ] as const) {
    const ledge = createSculptedRockGeometry(lseed, lrx, lry, lrz, 2);
    ledge.translate(lx, ctx.getHeight(lx, lz) + lry * 0.42, lz);
    mossRockParts.push(ledge);
  }

  // 3 Grounded Oxalis Expedition Explorers with High-Vis Hard-Hats, Crimson Trekking Jackets, Dark Packs & Warm Ground Headlamp Pools
  const explorerParts: THREE.BufferGeometry[] = [];
  const explorerHelmetParts: THREE.BufferGeometry[] = [];
  const explorerJacketParts: THREE.BufferGeometry[] = [];
  const explorerGlowSpots: Array<[number, number, number]> = [
    [cx - 17.8, floorY + 1.15, cz - 1.6],
    [cx - 14.5, floorY + 1.55, cz + 0.5],
    [cx - 11.4, floorY + 2.05, cz - 0.8]
  ];
  for (const [ex, ey, ez] of explorerGlowSpots) {
    // Realistic human-scale caver (boots/legs + pack in darkVoid, jacket in crimsonLacquer, safety helmet in gold)
    addCyl(explorerParts, 0.075, 0.085, 0.74, 5, ex, ey + 0.37, ez - 0.09);
    addCyl(explorerParts, 0.075, 0.085, 0.74, 5, ex, ey + 0.37, ez + 0.09);
    addBox(explorerJacketParts, 0.32, 0.58, 0.36, ex, ey + 1.02, ez);
    addBox(explorerParts, 0.20, 0.48, 0.30, ex - 0.22, ey + 1.06, ez); // expedition pack
    const head = new THREE.SphereGeometry(0.115, 7, 6);
    head.translate(ex, ey + 1.42, ez);
    explorerParts.push(head);
    const helmet = new THREE.SphereGeometry(0.145, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.56);
    helmet.translate(ex, ey + 1.46, ez);
    explorerHelmetParts.push(helmet);
    // Crisp tiny warm golden headlamp LED point (never oversized!)
    const headlamp = new THREE.SphereGeometry(0.065, 7, 6);
    headlamp.translate(ex + 0.14, ey + 1.49, ez);
    innerLanternParts.push(headlamp);
  }
  const explorerSilhouetteMesh = new THREE.Mesh(mergeNormalized(explorerParts), ctx.materials.darkVoid);
  explorerSilhouetteMesh.castShadow = false;
  const explorerJacketMesh = new THREE.Mesh(mergeNormalized(explorerJacketParts), ctx.materials.crimsonLacquer);
  explorerJacketMesh.castShadow = false;
  const explorerHelmetMesh = new THREE.Mesh(mergeNormalized(explorerHelmetParts), ctx.materials.gold);
  explorerHelmetMesh.castShadow = false;
  group.add(explorerSilhouetteMesh, explorerJacketMesh, explorerHelmetMesh);

  // Warm amber headlamp ground light pools cast onto dark collapse rocks beneath the 3 explorers (eliminating glitchy white sideways cones!)
  const explorerPoolMat = ctx.sharedShaders
    ? ctx.sharedShaders.warmLightPool.material
    : (() => {
      const res = createWarmLightPoolMaterial();
      res.uniforms.uIntensity.value = 0.72;
      ctx.extraMaterials.push(res.material);
      ctx.animatedUniforms?.push(res.uniforms);
      return res.material;
    })();
  const explorerPoolGeos: THREE.BufferGeometry[] = [];
  for (const [ex, ey, ez] of explorerGlowSpots) {
    const poolY = Math.max(ey + 0.16, ctx.getHeight(ex + 0.55, ez) + 0.18);
    const pGeo = new THREE.PlaneGeometry(3.4, 3.4);
    pGeo.rotateX(-Math.PI * 0.5);
    pGeo.translate(ex + 0.65, poolY, ez);
    explorerPoolGeos.push(pGeo);
  }
  const explorerPoolMesh = new THREE.Mesh(mergeNormalized(explorerPoolGeos), explorerPoolMat);
  group.add(explorerPoolMesh);

  // Helper to emit rich, scaled, non-clamped botanical leaf-card spray anchored right onto branch tips
  const appendSdCanopySpray = (bx: number, by: number, bz: number, radius: number, seed: number) => {
    const cardCount = 10;
    for (let c = 0; c < cardCount; c++) {
      const ca = (c / cardCount) * Math.PI * 2 + seed * 0.7;
      const dist = (c % 3) * radius * 0.24;
      const cardW = radius * (0.95 + (c % 2) * 0.35);
      const cardH = radius * (0.78 + (c % 3) * 0.22);
      const card = new THREE.PlaneGeometry(cardW, cardH);
      card.rotateX((c % 2 === 0 ? 1 : -1) * (0.35 + (c % 3) * 0.22));
      card.rotateZ(((c % 5) - 2) * 0.22);
      card.rotateY(ca);
      card.translate(
        bx + Math.cos(ca) * dist,
        by + ((c % 3) - 1) * radius * 0.22,
        bz + Math.sin(ca) * dist
      );
      foliageParts.push(card);
    }
  };

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + rand() * 0.3;
    const dist = 2.0 + rand() * 16.5;
    const fx = moundX + Math.cos(a) * dist;
    const fz = moundZ + Math.sin(a) * dist;
    if (Math.hypot(fx - campBaseX, fz - campBaseZ) < 9.8) continue;
    const fy = ctx.getHeight(fx, fz) + (dist < 10.5 ? 2.1 : 0.15);
    const sc = 1.1 + rand() * 0.85;

    if (i % 3 === 0) {
      // Keep central POI 24 sightline corridor clear of tall vertical trunks so the Doline skylight frames cleanly!
      if (Math.abs(fz - cz) < 6.2 && fx < cx + 5.5) continue;
      // Rainforest jungle trees with REAL angled boughs & anchored full-scale botanical leaf sprays (ZERO detached specks!)
      const treeH = 12.5 + rand() * 5.5;
      const leanX = Math.cos(a + 0.5) * 0.85;
      const leanZ = Math.sin(a + 0.5) * 0.85;
      const topX = fx + leanX;
      const topY = fy + treeH;
      const topZ = fz + leanZ;
      addCyl(trunkParts, 0.22, 0.44, treeH + 2.4, 7, fx + leanX * 0.45, fy + treeH * 0.5 - 1.2, fz + leanZ * 0.45, leanZ * 0.04, 0, -leanX * 0.04);
      for (let b = 0; b < 3; b++) {
        const ba = (b / 3) * Math.PI * 2 + a;
        addCyl(
          trunkParts,
          0.09,
          0.22,
          1.4,
          5,
          fx + Math.cos(ba) * 0.20,
          fy - 0.20,
          fz + Math.sin(ba) * 0.20,
          Math.sin(ba) * 0.26,
          0,
          -Math.cos(ba) * 0.26
        );
      }
      // 4 visible upward-sweeping organic boughs oriented with exact Quaternion (ZERO horizontal telephone-pole bars!)
      const upVec = new THREE.Vector3(0, 1, 0);
      for (let br = 0; br < 4; br++) {
        const brAng = (br / 4) * Math.PI * 2 + rand() * 0.7;
        const brStartY = fy + treeH * (0.62 + (br % 2) * 0.14);
        const brLen = (2.2 + rand() * 1.1) * sc;
        const tipX = topX + Math.cos(brAng) * brLen;
        const tipY = brStartY + 2.4 + rand() * 1.4;
        const tipZ = topZ + Math.sin(brAng) * brLen;
        const startPt = new THREE.Vector3(topX, brStartY, topZ);
        const endPt = new THREE.Vector3(tipX, tipY, tipZ);
        const dir = new THREE.Vector3().subVectors(endPt, startPt);
        const bMag = Math.max(0.1, dir.length());
        const bCyl = new THREE.CylinderGeometry(0.07, 0.15, bMag, 5);
        bCyl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(upVec, dir.normalize()));
        bCyl.translate((startPt.x + endPt.x) * 0.5, (startPt.y + endPt.y) * 0.5, (startPt.z + endPt.z) * 0.5);
        trunkParts.push(bCyl);
        appendSdCanopySpray(tipX, tipY, tipZ, 1.95 * sc, i * 13 + br);
      }
      appendSdCanopySpray(topX, topY + 0.6, topZ, 2.35 * sc, i * 17);
    } else if (i % 3 === 1) {
      // Wild Banana Clusters (*Chuối rừng*) with broad arched tropical fronds!
      addCyl(trunkParts, 0.12, 0.18, 2.4 * sc, 6, fx, fy + 1.1 * sc, fz);
      for (let bf = 0; bf < 6; bf++) {
        const ba = (bf / 6) * Math.PI * 2 + rand() * 0.25;
        const frond = new THREE.PlaneGeometry(0.95 * sc, 3.2 * sc, 1, 4);
        const fPos = frond.attributes.position;
        for (let k = 0; k < fPos.count; k++) {
          const ly = fPos.getY(k) + 1.6 * sc; // 0 .. 3.2*sc
          const t = ly / (3.2 * sc);
          fPos.setY(k, Math.sin(t * Math.PI * 0.65) * 1.4 * sc);
          fPos.setZ(k, ly * 0.88);
        }
        frond.computeVertexNormals();
        frond.rotateY(ba);
        frond.translate(fx, fy + 2.1 * sc, fz);
        foliageParts.push(frond);
      }
    } else {
      // Dense cave ferns (true ground fern rosette, rooted onto rock)
      appendSdCanopySpray(fx, fy + 0.35, fz, 1.45 * sc, i * 7);
    }
  }

  // 4. Glowing Turquoise Underground Cave Lake in sculpted stone basin
  const poolX = cx + 13.5;
  const poolZ = cz + 9.5;
  const poolBaseY = ctx.getHeight(poolX, poolZ);
  const poolRim = new THREE.TorusGeometry(11.5, 1.35, 6, 18);
  poolRim.rotateX(Math.PI * 0.5);
  poolRim.scale(1.18, 0.65, 0.92);
  poolRim.translate(poolX, poolBaseY + 0.25, poolZ);
  calciteParts.push(poolRim);

  const poolDisk = new THREE.CircleGeometry(11.4, 20);
  poolDisk.rotateX(-Math.PI * 0.5);
  poolDisk.scale(1.16, 1.0, 0.9);
  poolDisk.translate(poolX, poolBaseY + 0.45, poolZ);
  gourWaterParts.push(poolDisk);

  const cavePoolMat = new THREE.MeshStandardMaterial({
    color: '#0e857a',
    roughness: 0.12,
    metalness: 0.25
  });
  ctx.extraMaterials.push(cavePoolMat);
  // FIX SD-03: True Cave Chiaroscuro (fog: false, envMapIntensity: 0.015!) — crisp wet fractured cave rock framing bright doline!
  const darkCaveRockMat = new THREE.MeshStandardMaterial({
    color: '#1b1d1c',
    map: ctx.pbr.granite.map,
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(4.2, 4.2),
    roughnessMap: ctx.pbr.granite.roughnessMap,
    roughness: 0.94,
    metalness: 0.01,
    envMapIntensity: 0.012,
    fog: false,
    side: THREE.DoubleSide
  });
  darkCaveRockMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCaveWorldPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vCaveWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vCaveWorldPos;
float caveHash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float caveNoise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = caveHash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = caveHash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = caveHash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = caveHash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = caveHash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = caveHash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = caveHash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = caveHash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}
float caveFbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * caveNoise3D(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // TRUE LINEAR SPACE COLORS (remember: 0.015 linear = ~#202120 sRGB under sunlit AgX!)
         float strata = caveFbm(vec3(vCaveWorldPos.x * 0.12, vCaveWorldPos.y * 0.34, vCaveWorldPos.z * 0.12));
         float streak = caveFbm(vCaveWorldPos * 0.24 + vec3(13.7, 4.2, 8.9));
         float micro = caveFbm(vCaveWorldPos * 1.45);
         float dSkylight = length(vCaveWorldPos.xz - vec2(401.0, -185.0));
         float rimGlow = (1.0 - smoothstep(11.0, 32.0, dSkylight)) * smoothstep(14.0, 34.0, vCaveWorldPos.y);
         vec3 wetBlack = vec3(0.003, 0.0035, 0.0035);
         vec3 darkSlate = vec3(0.032, 0.031, 0.026);
         vec3 caveCol = mix(wetBlack, darkSlate, smoothstep(0.25, 0.78, strata) * (0.35 + 0.65 * rimGlow)) * (0.65 + 0.35 * micro);
         float mossBand = smoothstep(20.0, 33.5, vCaveWorldPos.y) * smoothstep(0.30, 0.72, streak);
         vec3 dolineMoss = mix(vec3(0.022, 0.068, 0.008), vec3(0.065, 0.145, 0.018), micro);
         // Floor / foreground boulders stay deep dark obsidian basalt, rising into sunlit emerald Hố Sụt cliffs above 18m!
         float sunSplash = 1.0 - smoothstep(5.0, 22.0, dSkylight);
         vec3 floorDark = mix(vec3(0.0018, 0.0020, 0.0020), vec3(0.011, 0.010, 0.008), (strata * 0.75 + micro * 0.25) * (0.25 + 0.75 * sunSplash));
         float texGrain = clamp(0.42 + dot(diffuseColor.rgb, vec3(0.55, 0.95, 0.35)), 0.32, 1.38);
         vec3 litRim = mix(caveCol, dolineMoss, mossBand * 0.85) * texGrain;
         float showLitRim = max(float(!gl_FrontFacing), smoothstep(18.0, 31.0, vCaveWorldPos.y));
         diffuseColor.rgb = mix(floorDark * texGrain, litRim, showLitRim);`
      );
  };
  // Patchy wet dark cave rock + vibrant deep-to-bright emerald moss in LINEAR RGB (0% pale pastel wash!)
  const sunlitMossMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(3.0, 3.0),
    roughnessMap: ctx.pbr.granite.roughnessMap,
    roughness: 0.94,
    metalness: 0.01,
    envMapIntensity: 0.03,
    fog: false
  });
  sunlitMossMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMossWorldPos;\nvarying vec3 vMossWorldNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vMossWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vMossWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vMossWorldPos;
         varying vec3 vMossWorldNormal;
         float mossHash(vec3 p) {
           p = fract(p * 0.3183099 + 0.1);
           p *= 17.0;
           return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
         }
         float mossNoise(vec3 x) {
           vec3 i = floor(x);
           vec3 f = fract(x);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(mix(mossHash(i + vec3(0,0,0)), mossHash(i + vec3(1,0,0)), f.x),
                 mix(mossHash(i + vec3(0,1,0)), mossHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(mossHash(i + vec3(0,0,1)), mossHash(i + vec3(1,0,1)), f.x),
                 mix(mossHash(i + vec3(0,1,1)), mossHash(i + vec3(1,1,1)), f.x), f.y), f.z
           );
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 mp = vMossWorldPos;
         float n1 = mossNoise(mp * 0.85);
         float n2 = mossNoise(mp * 2.6 + vec3(11.3, 4.7, 8.2));
         float n3 = mossNoise(mp * 7.2 + vec3(3.1, 19.4, 2.5));
         float fbm = n1 * 0.44 + n2 * 0.36 + n3 * 0.20;
         float crevice = smoothstep(0.24, 0.72, n2 * 0.55 + n3 * 0.45);
         float upSlope = smoothstep(0.45, 0.88, vMossWorldNormal.y);
         float dCenter = length(mp.xz - vec2(398.0, -185.0));
         float sunSpot = 1.0 - smoothstep(5.0, 22.0, dCenter);
         // True LINEAR RGB values for dramatic chiaroscuro: obsidian-dark foreground rock vs sunlit bright Doline cliff & emerald moss!
         vec3 wetCaveBasalt = vec3(0.0025, 0.0028, 0.0030);
         vec3 shadedLimestone = vec3(0.036, 0.035, 0.030);
         vec3 sunlitCliffLimestone = vec3(0.32, 0.34, 0.28);
         vec3 deepMoss = vec3(0.015, 0.055, 0.006);
         vec3 emeraldMoss = vec3(0.15, 0.36, 0.025);
         float cliffSun = smoothstep(7.0, 24.0, mp.y) * smoothstep(402.0, 418.0, mp.x);
         vec3 rockTone = mix(shadedLimestone, sunlitCliffLimestone, cliffSun * (0.55 + 0.45 * n1));
         vec3 baseRock = mix(wetCaveBasalt, rockTone, fbm * (0.42 + 0.58 * max(sunSpot, cliffSun))) * (0.38 + 0.62 * crevice);
         vec3 mossCol = mix(deepMoss, emeraldMoss, smoothstep(0.25, 0.72, fbm) * max(sunSpot, cliffSun)) * (0.64 + 0.36 * n3);
         float mossMask = clamp((upSlope * 0.80 + (fbm - 0.46) * 0.88) * (0.18 + 0.82 * max(sunSpot, cliffSun)), 0.0, 0.94);
         diffuseColor.rgb = mix(baseRock, mossCol, mossMask);`
      );
  };
  // Sunlit bright moss rock material adds emissive bounce inside the Doline sun-splash so the cliff glows like daylight!
  sunlitMossMat.emissive = new THREE.Color('#000000');
  sunlitMossMat.onBeforeCompile = ((origCompile) => (shader, renderer) => {
    origCompile(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float dCliffGlow = smoothstep(11.0, 27.0, vMossWorldPos.y) * smoothstep(404.0, 420.0, vMossWorldPos.x);
       float dMossSun = (1.0 - smoothstep(4.0, 17.0, length(vMossWorldPos.xz - vec2(396.0, -185.0)))) * smoothstep(0.35, 0.85, vMossWorldNormal.y);
       totalEmissiveRadiance += diffuseColor.rgb * (dCliffGlow * 0.82 + dMossSun * 0.32);`
    );
  })(sunlitMossMat.onBeforeCompile);
  // Damp dark mineral travertine/calcite inside cave (linear dark tone, fog: false, low env reflection!)
  const calciteMat = new THREE.MeshStandardMaterial({
    color: '#2c2822',
    map: ctx.pbr.granite.map,
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughnessMap: ctx.pbr.granite.roughnessMap,
    roughness: 0.90,
    metalness: 0.02,
    envMapIntensity: 0.03,
    fog: false
  });
  const pearlMat = ctx.materials.whitePlaster;
  ctx.extraMaterials.push(darkCaveRockMat, sunlitMossMat, calciteMat);

  // 5. Delicate Translucent Golden Sunbeam Shafts (narrower & soft alpha so cave stays crystal-clear dark!)
  const sunbeamUniforms = {
    uTime: { value: 0.0 }
  };
  animatedUniforms.push(sunbeamUniforms);

  const shaftParts: THREE.BufferGeometry[] = [];
  const shaftOffsets = [
    { ox: 2.0, oz: -1.0, rTop: 6.5, rBot: 11.5, h: 52.0 },
    { ox: 7.5, oz: 2.5, rTop: 4.5, rBot: 8.5, h: 50.0 }
  ];
  for (const s of shaftOffsets) {
    const cyl = new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 16, 1, true);
    cyl.translate(0, s.h * 0.5, 0);
    cyl.rotateZ(-0.22);
    cyl.rotateX(0.12);
    cyl.translate(cx + s.ox, floorY + 0.4, cz + s.oz);
    shaftParts.push(cyl);
  }

  const sunbeamMat = new THREE.ShaderMaterial({
    uniforms: sunbeamUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalDir = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform float uTime;
      void main() {
        float rim = pow(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 2.2);
        float vertFade = smoothstep(0.05, 0.35, vUv.y) * (1.0 - smoothstep(0.76, 1.0, vUv.y));
        float shimmer = 0.84 + 0.16 * sin(vUv.x * 10.0 + vUv.y * 8.0 - uTime * 1.1);
        vec3 beamCol = mix(vec3(1.0, 0.94, 0.78), vec3(1.0, 0.85, 0.56), vUv.y);
        float alpha = clamp(rim * vertFade * shimmer * 0.020, 0.0, 0.038);
        gl_FragColor = vec4(beamCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(sunbeamMat);

  // Dedicated fog-free cave interior bark & foliage materials so indoor rainforest keeps deep crisp contrast!
  const sdTrunkMat = new THREE.MeshStandardMaterial({
    color: '#483424',
    map: ctx.materials.bark.map,
    normalMap: ctx.materials.bark.normalMap,
    roughness: 0.90,
    fog: false
  });
  const sdFoliageMat = new THREE.MeshStandardMaterial({
    color: '#46842e',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.42,
    roughness: 0.84,
    side: THREE.DoubleSide,
    fog: false
  });
  ctx.extraMaterials.push(sdTrunkMat, sdFoliageMat);

  const rockMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(rockParts), 2.4), darkCaveRockMat);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;

  const mossRockMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(mossRockParts), 3.2), sunlitMossMat);
  mossRockMesh.castShadow = true;
  mossRockMesh.receiveShadow = true;

  const calciteMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(calciteParts), 4.0), calciteMat);
  calciteMesh.castShadow = true;
  calciteMesh.receiveShadow = true;

  const pearlMesh = new THREE.Mesh(mergeNormalized(pearlParts), pearlMat);

  const trunkMesh = new THREE.Mesh(mergeNormalized(trunkParts), sdTrunkMat);
  trunkMesh.castShadow = true;

  const foliageMesh = new THREE.Mesh(mergeNormalized(foliageParts), sdFoliageMat);
  foliageMesh.castShadow = true;

  const poolMesh = new THREE.Mesh(mergeNormalized(gourWaterParts), cavePoolMat);
  poolMesh.name = 'SonDoongReflectionPool';

  const sunbeamMesh = new THREE.Mesh(mergeNormalized(shaftParts), sunbeamMat);
  sunbeamMesh.name = 'SonDoongVolumetricSunbeams';

  group.add(rockMesh, mossRockMesh, calciteMesh, pearlMesh, trunkMesh, foliageMesh, poolMesh, sunbeamMesh);

  if (sandParts.length > 0) {
    const sandMat = new THREE.MeshStandardMaterial({
      color: '#c8ad7f',
      roughness: 0.94,
      metalness: 0.05
    });
    ctx.extraMaterials.push(sandMat);
    const sandMesh = new THREE.Mesh(mergeNormalized(sandParts), sandMat);
    sandMesh.receiveShadow = true;
    group.add(sandMesh);
  }

  if (metalParts.length > 0) {
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#cfd8dc',
      metalness: 0.88,
      roughness: 0.24
    });
    ctx.extraMaterials.push(metalMat);
    const metalMesh = new THREE.Mesh(mergeNormalized(metalParts), metalMat);
    metalMesh.castShadow = true;
    group.add(metalMesh);
  }

  for (const tt of tentTops) {
    if (tt.parts.length > 0) {
      const tentMat = new THREE.MeshStandardMaterial({
        color: tt.color,
        transparent: true,
        opacity: 0.78,
        roughness: 0.48,
        metalness: 0.06,
        side: THREE.DoubleSide
      });
      ctx.extraMaterials.push(tentMat);
      const tentMesh = new THREE.Mesh(mergeNormalized(tt.parts), tentMat);
      tentMesh.castShadow = true;
      group.add(tentMesh);
    }
  }
  // Rào Thương Subterranean Emerald River Strip + Grounded Camp Kitchen Canopy Shelter
  // + Items 169–175, 184: Vườn Địa Đàng extra jungle palms, Bức Tường Việt Nam stepped flowstone cliff wall & ladder,
  //   Hồ Nước Ngầm wet sandbar, Ngọc Động cave pearl nests, Thạch Nhũ drapery curtains & Doline mist pool!
  const riverGeo = new THREE.PlaneGeometry(5.5, 52.0);
  riverGeo.rotateX(-Math.PI * 0.5);
  riverGeo.rotateY(0.28);
  riverGeo.translate(cx + 21.0, floorY + 0.14, cz);
  const kitchenCanopy = new THREE.BoxGeometry(4.4, 0.12, 3.8);
  kitchenCanopy.translate(kCanX, kCanY, kCanZ);
  const riverStrip = new THREE.Mesh(riverGeo, cavePoolMat);
  const kitchenMesh = new THREE.Mesh(kitchenCanopy, ctx.materials.darkRoof);
  group.add(riverStrip, kitchenMesh);

  // Bức Tường Việt Nam (Great Wall of Vietnam) rear sculpted travertine buttresses at far end (cz - 34)
  const greatWallParts: THREE.BufferGeometry[] = [];
  for (let tier = 0; tier < 4; tier++) {
    const tierW = (24.0 - tier * 2.5) * 0.5;
    const tierD = (6.0 - tier * 0.8) * 0.5;
    const shelfRock = createSculptedRockGeometry(3801 + tier * 23, tierW, 2.6, tierD, 2);
    shelfRock.translate(cx, floorY + 2.1 + tier * 3.8, cz - 34.0 - tier * 1.4);
    greatWallParts.push(shelfRock);
  }
  // Sculpted Thạch Nhũ drapery buttresses along deep side cavern walls (zero raw cylinders!)
  for (const [idxD, dx] of [-34.0, 34.0].entries()) {
    const curtain = createSculptedRockGeometry(3820 + idxD * 17, 1.9, 8.6, 1.8, 2);
    curtain.translate(cx + dx, floorY + 11.5, cz - 10.0);
    greatWallParts.push(curtain);
  }
  const gwMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(greatWallParts), 3.6), calciteMat);
  gwMesh.castShadow = false;
  gwMesh.receiveShadow = true;
  group.add(gwMesh);

  // Vườn Địa Đàng extra subterranean fern/palm frond clusters inside Doline 1
  const appendSdFernSpray = (out: THREE.BufferGeometry[], fx: number, fy: number, fz: number, rad: number, h: number) => {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + (fx + fz) * 0.17;
      const frond = new THREE.PlaneGeometry(rad * 0.72, h * 0.92, 2, 2);
      const pos = frond.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const ny = pos.getY(v) / Math.max(0.01, h * 0.46);
        pos.setZ(v, (1 - ny * ny) * rad * 0.22);
      }
      frond.computeVertexNormals();
      frond.rotateX(-0.62 - (i % 2) * 0.28);
      frond.rotateY(ang);
      frond.translate(fx + Math.cos(ang) * rad * 0.38, fy + h * 0.32, fz + Math.sin(ang) * rad * 0.38);
      out.push(frond);
    }
  };
  const sdExtraFoliage: THREE.BufferGeometry[] = [];
  for (const [fx, fz, fr, fh] of [
    [cx - 6.0, cz + 4.0, 2.6, 2.2],
    [cx + 5.0, cz - 3.0, 2.6, 2.2],
    [cx - 3.0, cz - 7.0, 2.6, 2.2],
    // Round 86: Lush subterranean giant ferns carpeting the sunlit Doline mossy ledges & foreground boulder skirts
    [cx - 19.2, cz - 4.2, 2.2, 1.8],
    [cx - 16.5, cz + 4.4, 2.4, 2.0],
    [cx - 11.8, cz + 3.8, 2.5, 2.1],
    [cx - 13.4, cz - 5.2, 2.3, 1.9],
    [cx - 8.2, cz - 2.6, 2.8, 2.4],
    [cx - 5.4, cz + 1.6, 2.7, 2.3]
  ] as const) {
    appendSdFernSpray(sdExtraFoliage, fx, floorY + 0.55, fz, fr, fh);
  }
  const sdFoliageMesh = new THREE.Mesh(mergeNormalized(sdExtraFoliage), sdFoliageMat);
  sdFoliageMesh.castShadow = false;
  group.add(sdFoliageMesh);

  if (innerLanternParts.length > 0) {
    const tentLampMesh = new THREE.Mesh(
      mergeNormalized(innerLanternParts),
      ctx.materials.lanternCore ?? ctx.materials.gold
    );
    group.add(tentLampMesh);
  }

  // Wave 2 Upgrades (Items 371–375): Sơn Đoòng Campsite 1 extra expedition dome tents,
  // mess-table & lanterns under kitchen canopy, Bức Tường Việt Nam rope climbing ladder,
  // safety traverse rope stakes & dry-bag gear packs
  const w2SdWood: THREE.BufferGeometry[] = [];
  const w2SdGold: THREE.BufferGeometry[] = [];
  const w2SdCrimson: THREE.BufferGeometry[] = [];
  // 371 & 375: 3 extra expedition tents + dry-bag packs on sandy terrace
  for (const [tx, tz] of [[cx - 11.0, cz + 16.5], [cx - 3.5, cz + 19.0], [cx + 6.5, cz + 17.5]] as const) {
    const ty = ctx.getHeight(tx, tz);
    addCone(w2SdCrimson, 1.35, 1.25, 5, tx, ty + 0.62, tz);
    addBox(w2SdWood, 0.55, 0.35, 0.42, tx + 1.55, ty + 0.18, tz);
  }
  // 372: Folding mess-table with grounded legs, stools & glowing solar lantern under kitchen canopy
  addBox(w2SdWood, 2.4, 0.10, 0.95, kCanX, floorY + 0.78, kCanZ);
  for (const lx of [-1.05, 1.05]) {
    for (const lz of [-0.38, 0.38]) {
      addCyl(w2SdWood, 0.035, 0.04, 0.55, 5, kCanX + lx, floorY + 0.50, kCanZ + lz);
    }
  }
  addBox(w2SdWood, 2.2, 0.42, 0.32, kCanX, floorY + 0.22, kCanZ + 0.85);
  addCyl(w2SdGold, 0.14, 0.14, 0.28, 5, kCanX, kCanY - 0.35, kCanZ);
  // 374: Safety traverse rope-line & anchor stakes along rimstone gour-pool edge (duplicate vertical ladder removed!)
  for (let st = 0; st < 4; st++) {
    addCyl(w2SdGold, 0.04, 0.05, 1.05, 5, cx + 10.5 + st * 2.8, floorY + 0.52, cz - 4.0 + st * 2.2);
  }
  const w2SdWoodM = new THREE.Mesh(mergeNormalized(w2SdWood), ctx.materials.darkWood);
  w2SdWoodM.castShadow = false;
  const w2SdGoldM = new THREE.Mesh(mergeNormalized(w2SdGold), ctx.materials.gold);
  w2SdGoldM.castShadow = false;
  const w2SdCrimM = new THREE.Mesh(mergeNormalized(w2SdCrimson), ctx.materials.crimsonLacquer);
  w2SdCrimM.castShadow = false;
  group.add(w2SdWoodM, w2SdGoldM, w2SdCrimM);

  // Wave 3 Upgrades (Items 741–750): "Watch Out for Dinosaurs" Doline 1 breakdown terrace & prehistoric ferns,
  // dry travertine cave-pearl nests, subterranean river-crossing stepping boulders & rope stakes, camp gear & organ-pipe columns
  const w3SdRock: THREE.BufferGeometry[] = [];
  const w3SdLeaf: THREE.BufferGeometry[] = [];
  const w3SdGold: THREE.BufferGeometry[] = [];
  const w3SdWood: THREE.BufferGeometry[] = [];

  // 741–743: "Watch Out for Dinosaurs" sculpted dark breakdown boulders & prehistoric ferns (ZERO brick boxes or floating cones!)
  const dinoB1 = createSculptedRockGeometry(7410, 4.2, 1.4, 3.6, 2);
  dinoB1.translate(cx - 10.0, floorY + 0.45, cz - 4.0);
  const dinoB2 = createSculptedRockGeometry(7411, 2.8, 1.1, 2.4, 2);
  dinoB2.translate(cx - 10.8, floorY + 1.15, cz - 4.4);
  w3SdRock.push(dinoB1, dinoB2);
  for (const [fx, fz] of [[cx - 12.2, cz - 6.0], [cx - 8.2, cz - 2.2], [cx - 11.4, cz - 2.6], [cx - 7.8, cz - 5.8]] as const) {
    appendSdFernSpray(w3SdLeaf, fx, floorY + 1.25, fz, 1.45, 2.2);
  }

  // 744: Expanded dry travertine Ngọc Động (cave-pearl) rimstone nests at (cx + 12, cz + 6)
  addCyl(w3SdRock, 1.65, 1.85, 0.36, 6, cx + 12.0, floorY + 0.18, cz + 6.0);
  for (const [pxO, pzO] of [[-0.45, -0.35], [0.42, -0.25], [0, 0.45], [-0.25, 0.15]] as const) {
    addCyl(w3SdGold, 0.24, 0.24, 0.28, 6, cx + 12.0 + pxO, floorY + 0.48, cz + 6.0 + pzO);
  }

  // 745–746: Subterranean river crossing stepping boulders & handrail stakes tucked beside river bank (cx + 12)
  for (let sb = 0; sb < 5; sb++) {
    const bx = cx + 10.0 + sb * 1.65;
    const bz = cz + 14.5 + Math.sin(sb * 0.7) * 0.65;
    addCyl(w3SdRock, 0.58, 0.68, 0.48, 6, bx, floorY + 0.18, bz);
    if (sb % 2 === 0) {
      addCyl(w3SdGold, 0.04, 0.05, 1.15, 5, bx, floorY + 0.85, bz + 0.72);
    }
  }
  addBox(w3SdGold, 6.8, 0.05, 0.05, cx + 13.3, floorY + 1.32, cz + 15.2);

  // 747–750: Campsite 1 expedition gear crates, solar camp-lantern posts, Great Wall belay boulders & organ-pipe flowstone columns
  addBox(w3SdWood, 0.85, 0.52, 0.62, cx - 7.5, floorY + 0.26, cz + 17.5);
  addBox(w3SdWood, 0.85, 0.52, 0.62, cx - 6.4, floorY + 0.26, cz + 17.5);
  for (const lx of [cx - 8.5, cx + 2.5]) {
    addCyl(w3SdWood, 0.04, 0.05, 1.95, 5, lx, floorY + 0.95, cz + 15.2);
    addCyl(w3SdGold, 0.12, 0.12, 0.24, 5, lx, floorY + 2.02, cz + 15.2);
  }
  addBox(w3SdRock, 2.8, 1.15, 2.2, cx, floorY + 0.55, cz - 27.8);
  addCyl(w3SdGold, 0.06, 0.07, 1.25, 5, cx + 1.1, floorY + 1.65, cz - 27.8);
  for (let op = 0; op < 3; op++) {
    addCyl(w3SdRock, 0.42, 0.65, 9.5 + op * 1.8, 6, cx + 22.0, floorY + 4.8 + op * 0.9, cz - 14.0 + op * 2.2);
  }

  const w3SdRockM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w3SdRock), 3.0), calciteMat);
  w3SdRockM.castShadow = false;
  const w3SdLeafM = new THREE.Mesh(mergeNormalized(w3SdLeaf), sdFoliageMat);
  w3SdLeafM.castShadow = false;
  const w3SdGoldM = new THREE.Mesh(mergeNormalized(w3SdGold), ctx.materials.gold);
  w3SdGoldM.castShadow = false;
  const w3SdWoodM = new THREE.Mesh(mergeNormalized(w3SdWood), ctx.materials.darkWood);
  w3SdWoodM.castShadow = false;
  group.add(w3SdRockM, w3SdLeafM, w3SdGoldM, w3SdWoodM);

  // Wave 4 Upgrades (Items 1141–1150): Sơn Đoòng Campsite 2 tents, Doline 2 observation deck,
  // joined calcite column, Rào Thương plank bridge & expedition briefing board
  const w4SdRock: THREE.BufferGeometry[] = [];
  const w4SdLeaf: THREE.BufferGeometry[] = [];
  const w4SdGold: THREE.BufferGeometry[] = [];
  const w4SdWood: THREE.BufferGeometry[] = [];
  // 1141: Campsite 2 sandy terrace & 2 expedition dome tents (cx + 16, cz - 2)
  addBox(w4SdRock, 6.8, 0.45, 5.2, cx + 16.0, floorY + 0.22, cz - 2.0);
  addCone(w4SdGold, 1.35, 1.25, 5, cx + 14.2, floorY + 1.05, cz - 2.2);
  addCone(w4SdGold, 1.35, 1.25, 5, cx + 17.8, floorY + 1.05, cz - 1.8);
  // 1142: Doline 2 sunlit timber observation platform tucked neatly beside expedition camp (cx + 6, cz + 14)
  addBox(w4SdWood, 4.4, 0.24, 3.6, cx + 6.0, floorY + 1.45, cz + 14.0);
  for (const ox of [-1.9, 1.9]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(w4SdWood, 0.09, 0.11, 1.65, 5, cx + 6.0 + ox, floorY + 0.75, cz + 14.0 + oz);
    }
  }
  // 1144–1148: Joined calcite column, Rào Thương plank footbridge & tree-fern cluster
  addCyl(w4SdRock, 1.15, 1.65, 22.0, 6, cx + 26.0, floorY + 11.0, cz + 12.0);
  addBox(w4SdWood, 6.2, 0.22, 1.65, cx + 21.0, floorY + 0.42, cz + 6.0);
  appendSdFernSpray(w4SdLeaf, cx - 5.0, floorY + 0.5, cz + 1.5, 1.85, 2.6);
  const w4SdRockM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w4SdRock), 3.0), calciteMat);
  w4SdRockM.castShadow = false;
  const w4SdLeafM = new THREE.Mesh(mergeNormalized(w4SdLeaf), sdFoliageMat);
  w4SdLeafM.castShadow = false;
  const w4SdGoldM = new THREE.Mesh(mergeNormalized(w4SdGold), ctx.materials.gold);
  w4SdGoldM.castShadow = false;
  const w4SdWoodM = new THREE.Mesh(mergeNormalized(w4SdWood), ctx.materials.darkWood);
  w4SdWoodM.castShadow = false;
  group.add(w4SdRockM, w4SdLeafM, w4SdGoldM, w4SdWoodM);

  // Wave 5 Upgrades (Items 1546–1555): Sơn Đoòng Campsite 2 mess-tent & dining table,
  // solar cave-lantern tripods, Great Wall rope stanchions, kayak rack, cave-pearls & ferns
  const w5SdRock: THREE.BufferGeometry[] = [];
  const w5SdLeaf: THREE.BufferGeometry[] = [];
  const w5SdGold: THREE.BufferGeometry[] = [];
  const w5SdWood: THREE.BufferGeometry[] = [];
  // 1546–1547: Campsite 2 4-post mess-tent canopy (cx + 16, cz - 8) & dining table + benches
  addBox(w5SdGold, 4.4, 0.18, 3.4, cx + 16.0, floorY + 2.65, cz - 8.0);
  for (const ox of [-1.9, 1.9]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(w5SdWood, 0.06, 0.07, 2.75, 5, cx + 16.0 + ox, floorY + 1.32, cz - 8.0 + oz);
    }
  }
  addBox(w5SdWood, 2.6, 0.78, 1.05, cx + 16.0, floorY + 0.45, cz - 8.0);
  addBox(w5SdWood, 2.4, 0.42, 0.38, cx + 16.0, floorY + 0.25, cz - 9.0);
  addBox(w5SdWood, 2.4, 0.42, 0.38, cx + 16.0, floorY + 0.25, cz - 7.0);
  // 1548–1553: 3 solar cave-lantern tripods, safety-rope stanchions, gear crates & kayak rack
  for (const [lx, lz] of [[-12.0, 4.5], [-4.0, 6.5], [8.5, 2.5]] as const) {
    addCyl(w5SdWood, 0.05, 0.07, 1.65, 5, cx + lx, floorY + 0.82, cz + lz);
    addBox(w5SdGold, 0.26, 0.32, 0.26, cx + lx, floorY + 1.75, cz + lz);
  }
  for (let rs = 0; rs < 3; rs++) {
    addCyl(w5SdGold, 0.05, 0.06, 1.45, 5, cx + 22.0 + rs * 2.2, floorY + 0.75 + rs * 0.45, cz + 14.0);
  }
  addBox(w5SdWood, 1.45, 0.65, 1.15, cx + 12.2, floorY + 0.45, cz - 5.2);
  addBox(w5SdGold, 3.2, 0.32, 0.78, cx + 18.5, floorY + 0.38, cz + 3.8);
  // 1554–1555: Giant cave-pearl calcite nest & Doline 2 fern/boulder borders
  for (const [px, pz] of [[4.2, -10.2], [5.1, -9.8], [4.6, -11.0]] as const) {
    addCyl(w5SdRock, 0.26, 0.26, 0.36, 6, cx + px, floorY + 0.28, cz + pz);
  }
  appendSdFernSpray(w5SdLeaf, cx - 12.5, floorY + 0.4, cz + 10.5, 1.65, 2.3);
  appendSdFernSpray(w5SdLeaf, cx - 19.5, floorY + 0.4, cz + 5.5, 1.45, 2.0);
  const w5SdRockM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w5SdRock), 3.0), calciteMat);
  w5SdRockM.castShadow = false;
  const w5SdLeafM = new THREE.Mesh(mergeNormalized(w5SdLeaf), sdFoliageMat);
  w5SdLeafM.castShadow = false;
  const w5SdGoldM = new THREE.Mesh(mergeNormalized(w5SdGold), ctx.materials.gold);
  w5SdGoldM.castShadow = false;
  const w5SdWoodM = new THREE.Mesh(mergeNormalized(w5SdWood), ctx.materials.darkWood);
  w5SdWoodM.castShadow = false;
  group.add(w5SdRockM, w5SdLeafM, w5SdGoldM, w5SdWoodM);

  // Wave 17 Real-Photo QC Upgrades (Hang Sơn Đoòng):
  // "Watch Out for Dinosaurs" Doline 1 hanging karst skylight icicles & sunlit mossy breakdown slabs,
  // plus "Great Wall of Vietnam" stainless-steel climbing ladder belay brackets, rest ledges & flanking organ-pipe stalagmites!
  const w17SdCalcite: THREE.BufferGeometry[] = [];
  const w17SdMoss: THREE.BufferGeometry[] = [];
  const w17SdGold: THREE.BufferGeometry[] = [];

  // Doline 1 skylight collar hanging stalactite icicles ROOTED cleanly into real dolineRimGeo (floorY + 33.4, ZERO floating sky cones!)
  for (let kt = 0; kt < 12; kt++) {
    const ka = (kt / 12) * Math.PI * 2 + 0.15;
    const kr = 16.6 + (kt % 2) * 0.9;
    const dropH = 2.2 + (kt % 3) * 1.15;
    const icicle = createSculptedRockGeometry(4028 + kt * 13, 0.55 + (kt % 2) * 0.18, dropH * 0.65, 0.52, 2);
    icicle.scale(1.0, -1.0, 1.0);
    icicle.translate(cx + 6.0 + Math.cos(ka) * kr, floorY + 32.8 - dropH * 0.35, cz + Math.sin(ka) * kr);
    w17SdCalcite.push(icicle);
  }
  // Sunlit Doline 1 sculpted mossy limestone collapse boulders crowning the central sunbeam landing mound (zero raw boxes!)
  for (let bd = 0; bd < 6; bd++) {
    const ba = (bd / 6) * Math.PI * 2 + 0.3;
    const bx = moundX + Math.cos(ba) * 6.8;
    const bz = moundZ + Math.sin(ba) * 6.2;
    const by = ctx.getHeight(bx, bz);
    const mossyBoulder = createSculptedRockGeometry(4040 + bd * 19, 2.1, 1.15, 1.75, 2);
    mossyBoulder.rotateY(ba * 0.5);
    mossyBoulder.translate(bx, by + 1.55, bz);
    w17SdMoss.push(mossyBoulder);
  }
  // Great Wall of Vietnam (Bức Tường Việt Nam) ladder belay anchor brackets & rest platforms + base organ-pipe stalagmites
  for (const frac of [0.28, 0.54, 0.80]) {
    const py = THREE.MathUtils.lerp(ladBotY, ladTopY, frac);
    const pz = THREE.MathUtils.lerp(ladBotZ, ladTopZ, frac);
    addBox(w17SdGold, 1.35, 0.12, 0.95, cx, py, pz + 0.48);
    addBox(w17SdGold, 0.14, 0.14, 1.45, cx - 0.45, py - 0.15, pz + 0.65);
    addBox(w17SdGold, 0.14, 0.14, 1.45, cx + 0.45, py - 0.15, pz + 0.65);
  }
  for (const side of [-1, 1]) {
    for (let op = 0; op < 3; op++) {
      const oh = 5.5 + op * 2.4;
      addCyl(w17SdCalcite, 0.42, 0.72, oh, 6, cx + side * (11.5 + op * 1.45), floorY + oh * 0.45, wallZ - 6.8 + op * 0.5);
    }
  }
  const w17SdCalciteM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w17SdCalcite), 3.0), calciteMat);
  w17SdCalciteM.castShadow = false;
  w17SdCalciteM.receiveShadow = true;
  const w17SdMossM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w17SdMoss), 3.0), sunlitMossMat);
  w17SdMossM.castShadow = false;
  w17SdMossM.receiveShadow = true;
  const w17SdGoldM = new THREE.Mesh(mergeNormalized(w17SdGold), ctx.materials.gold);
  w17SdGoldM.castShadow = false;
  group.add(w17SdCalciteM, w17SdMossM, w17SdGoldM);

  // Wave 23 Real-Photo QC Upgrades (Hang Sơn Đoòng):
  // Subterranean explorer expedition A-frame camp tents (pitched flysheets, ridge poles, groundsheets & stakes)
  // plus stacked reinforced expedition gear crates & waterproof dry-barrels on the Doline sandy terrace!
  const w23SdTent: THREE.BufferGeometry[] = [];
  const w23SdWood: THREE.BufferGeometry[] = [];
  const w23SdGold: THREE.BufferGeometry[] = [];
  const w23SdStone: THREE.BufferGeometry[] = [];
  const w23SdSandY = floorY + 0.52;

  const w23TentSpecs: Array<[number, number, number]> = [
    [campBaseX - 8.0, campBaseZ - 4.2, 0.35],
    [campBaseX - 2.2, campBaseZ - 6.0, -0.18]
  ];
  for (const [w23Tx, w23Tz, w23Tyaw] of w23TentSpecs) {
    const w23Cos = Math.cos(w23Tyaw);
    const w23Sin = Math.sin(w23Tyaw);
    // Waterproof groundsheet pad flush on sand terrace
    addBox(w23SdStone, 2.25, 0.08, 2.75, w23Tx, w23SdSandY + 0.04, w23Tz, w23Tyaw);
    // Pitched A-frame expedition tent flysheet slopes
    addBox(w23SdTent, 1.48, 0.08, 2.65, w23Tx - w23Cos * 0.52, w23SdSandY + 0.68, w23Tz + w23Sin * 0.52, w23Tyaw, 0, 0.72);
    addBox(w23SdTent, 1.48, 0.08, 2.65, w23Tx + w23Cos * 0.52, w23SdSandY + 0.68, w23Tz - w23Sin * 0.52, w23Tyaw, 0, -0.72);
    // Ridge pole & front/rear upright aluminum tent poles
    addCyl(w23SdGold, 0.03, 0.03, 2.72, 4, w23Tx, w23SdSandY + 1.24, w23Tz, Math.PI * 0.5, w23Tyaw);
    for (const w23End of [-1.24, 1.24]) {
      const w23Px = w23Tx + w23Sin * w23End;
      const w23Pz = w23Tz + w23Cos * w23End;
      addCyl(w23SdGold, 0.028, 0.032, 1.26, 4, w23Px, w23SdSandY + 0.63, w23Pz);
    }
    // Corner guy-line stakes anchored into cave sand
    for (const w23Sx of [-1.25, 1.25]) {
      for (const w23Sz of [-1.15, 1.15]) {
        const w23Gx = w23Tx + w23Cos * w23Sx + w23Sin * w23Sz;
        const w23Gz = w23Tz - w23Sin * w23Sx + w23Cos * w23Sz;
        addCyl(w23SdWood, 0.025, 0.02, 0.28, 4, w23Gx, w23SdSandY + 0.10, w23Gz);
      }
    }
  }
  // Stacked reinforced expedition gear crates & waterproof dry-barrels beside the central camp mess area
  for (const [w23Cx, w23Cz, w23Cyaw] of [
    [campBaseX - 4.6, campBaseZ + 0.8, 0.14],
    [campBaseX + 3.8, campBaseZ - 1.2, -0.26]
  ] as const) {
    // Lower large equipment crate + upper stacked supply crate + brass latch trim
    addBox(w23SdWood, 1.05, 0.52, 0.72, w23Cx, w23SdSandY + 0.26, w23Cz, w23Cyaw);
    addBox(w23SdGold, 1.09, 0.07, 0.76, w23Cx, w23SdSandY + 0.50, w23Cz, w23Cyaw);
    addBox(w23SdWood, 0.74, 0.38, 0.56, w23Cx - 0.12, w23SdSandY + 0.72, w23Cz, w23Cyaw + 0.12);
    addBox(w23SdGold, 0.78, 0.06, 0.60, w23Cx - 0.12, w23SdSandY + 0.90, w23Cz, w23Cyaw + 0.12);
    // Waterproof expedition dry-barrel beside crate stack
    addCyl(w23SdTent, 0.24, 0.24, 0.68, 6, w23Cx + 0.82, w23SdSandY + 0.34, w23Cz + 0.18);
    addCyl(w23SdGold, 0.26, 0.26, 0.06, 6, w23Cx + 0.82, w23SdSandY + 0.66, w23Cz + 0.18);
  }
  const w23SdTentM = new THREE.Mesh(mergeNormalized(w23SdTent), ctx.materials.crimsonLacquer);
  w23SdTentM.castShadow = false;
  const w23SdWoodM = new THREE.Mesh(mergeNormalized(w23SdWood), ctx.materials.darkWood);
  w23SdWoodM.castShadow = false;
  const w23SdGoldM = new THREE.Mesh(mergeNormalized(w23SdGold), ctx.materials.gold);
  w23SdGoldM.castShadow = false;
  const w23SdStoneM = new THREE.Mesh(mergeNormalized(w23SdStone), ctx.materials.stone);
  w23SdStoneM.castShadow = false;
  group.add(w23SdTentM, w23SdWoodM, w23SdGoldM, w23SdStoneM);

  // Wave 28 Real-Photo QC Upgrades (Hang Sơn Đoòng — Oxalis Expedition Interior Path):
  // 6 low-impact removable safety rope-posts linked by taut handline rope segments,
  // plus 3 subtle stone-cairn expedition trail markers guiding trekkers from SW portal to Campsite 1!
  const w28SdWood: THREE.BufferGeometry[] = [];
  const w28SdGold: THREE.BufferGeometry[] = [];
  const w28SdCrim: THREE.BufferGeometry[] = [];
  const w28SdStone: THREE.BufferGeometry[] = [];

  const w28TrailPts: Array<[number, number]> = [
    [cx - 24.0, cz + 10.0],
    [cx - 19.5, cz + 5.5],
    [cx - 15.0, cz + 1.0],
    [cx - 12.2, cz - 4.2],
    [cx - 8.2, cz - 8.5],
    [cx - 3.2, cz - 11.2]
  ];
  const w28PostTops: THREE.Vector3[] = [];
  for (const [w28Px, w28Pz] of w28TrailPts) {
    const w28Py = ctx.getHeight(w28Px, w28Pz);
    addCyl(w28SdWood, 0.042, 0.052, 1.28, 5, w28Px, w28Py + 0.44, w28Pz);
    addCyl(w28SdGold, 0.058, 0.058, 0.10, 5, w28Px, w28Py + 0.98, w28Pz);
    w28PostTops.push(new THREE.Vector3(w28Px, w28Py + 0.96, w28Pz));
  }
  for (let w28I = 0; w28I < w28PostTops.length - 1; w28I++) {
    addStrut(w28SdGold, w28PostTops[w28I], w28PostTops[w28I + 1], 0.024, 0.024, 4);
  }
  const w28Markers: Array<[number, number, number]> = [
    [cx - 21.8, cz + 7.2, -0.78],
    [cx - 13.6, cz - 1.8, -0.62],
    [cx - 5.6, cz - 10.0, -0.45]
  ];
  for (const [w28Mx, w28Mz, w28Myaw] of w28Markers) {
    const w28My = ctx.getHeight(w28Mx, w28Mz);
    addBox(w28SdStone, 0.42, 0.34, 0.42, w28Mx, w28My + 0.05, w28Mz, w28Myaw);
    addCyl(w28SdWood, 0.032, 0.038, 0.92, 4, w28Mx, w28My + 0.46, w28Mz);
    addBox(w28SdCrim, 0.28, 0.14, 0.05, w28Mx, w28My + 0.84, w28Mz, w28Myaw);
  }
  const w28SdWoodM = new THREE.Mesh(mergeNormalized(w28SdWood), ctx.materials.darkWood);
  w28SdWoodM.castShadow = false;
  const w28SdGoldM = new THREE.Mesh(mergeNormalized(w28SdGold), ctx.materials.gold);
  w28SdGoldM.castShadow = false;
  const w28SdCrimM = new THREE.Mesh(mergeNormalized(w28SdCrim), ctx.materials.crimsonLacquer);
  w28SdCrimM.castShadow = false;
  const w28SdStoneM = new THREE.Mesh(mergeNormalized(w28SdStone), ctx.materials.stone);
  w28SdStoneM.castShadow = false;
  group.add(w28SdWoodM, w28SdGoldM, w28SdCrimM, w28SdStoneM);

  tagMotifIds(group, ['HV-NEW-MT-04', 'HV-NEW-MB-08']);
  ctx.scene.add(group);
  return group;
}

/**
 * 5. Phong Nha - Kẻ Bàng (275, -255): Monumental 38m wide x 24m tall vaulted subterranean
 *    river cavern portal spanning the emerald water inlet (x in [255..295]), hung with 4-9m
 *    limestone stalactites, riverbank stalagmites, timber sightseeing dock (275, -225) & moored boat.
 */
function buildPhongNhaGrotto(ctx: VietnamBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'PhongNhaGrottoComplex';

  const cx = 292;
  const cz = -268;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 24.0 }, { x: 292, z: -236, r: 10.0 });

  const cliffParts: THREE.BufferGeometry[] = [];
  const calciteParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const lanternParts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(55193);

  // 1. Fractured Pale-Grey-and-Ochre Vertical Limestone Cliff with Asymmetrical Low Slanted Cave Mouth hugging Son River!
  //    Cave mouth spans x in [-13.5 .. +12.5] relative to cx, left ceiling ~11.8m sloping down to ~6.2m on right!
  const cliffShape = new THREE.Shape();
  cliffShape.moveTo(-29.0, -3.0);
  cliffShape.lineTo(29.0, -3.0);
  cliffShape.lineTo(28.0, 26.0);
  cliffShape.lineTo(18.0, 36.5);
  cliffShape.lineTo(6.0, 41.0);
  cliffShape.lineTo(-9.0, 39.5);
  cliffShape.lineTo(-22.0, 34.0);
  cliffShape.lineTo(-28.5, 22.0);
  cliffShape.closePath();

  // FIX PN-01: Authentic Động Phong Nha cave mouth (ref 23): low near water on the LEFT (~2.2m) sloping diagonally UP to ~11.8m on the RIGHT!
  const mouthHole = new THREE.Path();
  mouthHole.moveTo(-13.6, -2.5);
  mouthHole.lineTo(-13.4, 2.2);
  mouthHole.quadraticCurveTo(-8.8, 5.4, -1.5, 8.6);
  mouthHole.quadraticCurveTo(5.8, 11.8, 11.4, 11.6);
  mouthHole.quadraticCurveTo(13.2, 8.8, 12.8, -2.5);
  mouthHole.closePath();
  cliffShape.holes.push(mouthHole);

  const mainCliffGeo = new THREE.ExtrudeGeometry(cliffShape, {
    depth: 10.5,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.35,
    bevelSegments: 2,
    curveSegments: 14
  });
  mainCliffGeo.translate(cx, 0, cz + 3.5);
  cliffParts.push(colorizeForMerge(mainCliffGeo, '#9e9c94'));

  // Natural weathered & vertically fissured limestone karst cliff face across portal facade
  const slabPalette = ['#e6e4dc', '#f2efe6', '#d4d2c9', '#ece9df', '#dedcd2'];
  for (let k = 0; k < 16; k++) {
    const sx = cx - 26.0 + k * 3.45 + (rand() - 0.5) * 1.1;
    const isOverMouth = sx > cx - 13.5 && sx < cx + 13.0;
    const mouthArcY = isOverMouth
      ? THREE.MathUtils.lerp(5.5, 13.2, clamp01((sx - (cx - 13.5)) / 26.5))
      : -1.5;
    const baseY = isOverMouth ? mouthArcY + 2.2 + (rand() - 0.3) * 1.8 : -1.5;
    const slabH = isOverMouth ? 16.5 + rand() * 10.5 : 24.0 + rand() * 13.0;
    const slabW = 3.6 + rand() * 2.1;
    const slabD = 3.2 + rand() * 1.8;
    const slab = createSculptedRockGeometry(8200 + k, slabW, slabH, slabD, 2);
    slab.rotateY((rand() - 0.5) * 0.42);
    slab.translate(sx, baseY + slabH * 0.5, cz + 13.2 + (rand() - 0.5) * 1.5);
    cliffParts.push(colorizeForMerge(slab, slabPalette[k % slabPalette.length]));
  }

  // Deep enclosed slanted limestone cavern tunnel walls & sculpted arched rock ceiling ribs (replaces flat triangular roof slab!)
  const tunnelSpan = 52.0;
  const tunnelMidZ = cz - 21.0;
  const leftWall = new THREE.BoxGeometry(8.0, 22.0, tunnelSpan);
  leftWall.translate(cx - 18.2, 8.0, tunnelMidZ);
  cliffParts.push(colorizeForMerge(leftWall, '#2a2b29'));

  const rightWall = new THREE.BoxGeometry(8.0, 20.0, tunnelSpan);
  rightWall.translate(cx + 17.8, 7.0, tunnelMidZ);
  cliffParts.push(colorizeForMerge(rightWall, '#292a28'));

  // Outer sealing ceiling slab + organic sculpted overhanging interior ceiling rock ribs (zero flat diagonal ceiling!)
  const caveRoof = new THREE.BoxGeometry(34.0, 5.5, tunnelSpan);
  caveRoof.rotateZ(0.16);
  caveRoof.translate(cx, 13.4, tunnelMidZ);
  cliffParts.push(colorizeForMerge(caveRoof, '#242523'));

  for (let rib = 0; rib < 9; rib++) {
    const rz = cz + 11.5 - rib * 5.8;
    for (let seg = -2; seg <= 2; seg++) {
      const rx = cx + seg * 5.4 + (rand() - 0.5) * 1.1;
      const archY = THREE.MathUtils.lerp(4.6, 12.2, clamp01((rx - (cx - 13.5)) / 26.5));
      const ribRock = createSculptedRockGeometry(8310 + rib * 13 + seg * 5, 4.4, 2.4 + rand() * 1.1, 4.6, 2);
      ribRock.rotateZ(0.18 + (rand() - 0.5) * 0.14);
      ribRock.translate(rx, archY + 1.35, rz);
      cliffParts.push(colorizeForMerge(ribRock, rib === 0 ? '#787770' : '#1d1f1e'));
    }
  }

  // Flanking pale-grey striated limestone cliffs hugging Sông Son riverbanks (hiding bare terrain slope on left/right!)
  for (const bankSide of [-1, 1]) {
    for (let bk = 0; bk < 5; bk++) {
      const bankCliff = createSculptedRockGeometry(8260 + bk * 7 + (bankSide > 0 ? 10 : 0), 8.2, 22.0 - bk * 2.2, 10.5, 2);
      bankCliff.translate(cx + bankSide * (18.5 + bk * 1.4), 9.0 - bk * 0.8, cz + 14.0 + bk * 7.5);
      cliffParts.push(colorizeForMerge(bankCliff, slabPalette[(bk + 1) % slabPalette.length]));
    }
  }

  // Lush Tropical Jungle Foliage & Overhanging Branches Framing Left/Right Waterline Banks & Cliff Crevices (1:1 real Phong Nha photo!)
  const vineParts: THREE.BufferGeometry[] = [];
  const appendPnFoliageCluster = (fx: number, fy: number, fz: number, rad: number, count: number, seedBase: number) => {
    for (let lc = 0; lc < count; lc++) {
      const ang = (lc / count) * Math.PI * 2 + seedBase * 0.7;
      const cardW = rad * (0.85 + (lc % 3) * 0.25);
      const cardH = rad * (0.78 + (lc % 2) * 0.24);
      const lCard = new THREE.PlaneGeometry(cardW, cardH);
      lCard.rotateX((lc % 2 === 0 ? 1 : -1) * (0.32 + (lc % 3) * 0.16));
      lCard.rotateZ(((lc % 5) - 2) * 0.18);
      lCard.rotateY(ang);
      lCard.translate(
        fx + Math.cos(ang) * rad * 0.28,
        fy + ((lc % 3) - 1) * rad * 0.22,
        fz + Math.sin(ang) * rad * 0.28
      );
      vineParts.push(lCard);
    }
  };
  // 1) Dense bright-green overhanging tree canopy sitting IN FRONT OF the LEFT waterline cliff & bank (framing left 22% of cave mouth!)
  const leftBankCanopies: Array<[number, number, number, number]> = [
    [cx - 11.8, 1.8, cz + 20.5, 3.6],
    [cx - 13.5, 4.4, cz + 23.2, 4.2],
    [cx - 11.2, 5.2, cz + 18.2, 3.2],
    [cx - 14.8, 7.6, cz + 25.8, 4.4],
    [cx - 12.6, 10.2, cz + 19.5, 3.6],
    [cx - 9.8, 8.2, cz + 16.6, 2.9],
    [cx - 13.8, 2.6, cz + 28.5, 4.2],
    [cx - 15.6, 5.6, cz + 31.8, 4.5]
  ];
  leftBankCanopies.forEach(([lx, ly, lz, lr], idx) => {
    addCyl(woodParts, 0.14, 0.26, 3.6, 5, lx - 0.9, ly - 1.3, lz - 0.3, 0.25, 0, -0.42);
    appendPnFoliageCluster(lx, ly, lz, lr * 1.15, 9, 100 + idx * 13);
  });
  // 2) Dense lush overhanging jungle foliage sitting IN FRONT OF the RIGHT rocky bank & cave shoulder
  const rightBankCanopies: Array<[number, number, number, number]> = [
    [cx + 10.8, 2.0, cz + 19.8, 3.4],
    [cx + 12.6, 4.8, cz + 22.4, 4.0],
    [cx + 10.6, 8.0, cz + 17.8, 3.2],
    [cx + 14.0, 9.2, cz + 24.0, 4.2],
    [cx + 12.0, 12.6, cz + 18.8, 3.5],
    [cx + 13.8, 3.2, cz + 27.2, 4.0],
    [cx + 15.2, 6.2, cz + 30.8, 4.4]
  ];
  rightBankCanopies.forEach(([rx, ry, rz, rr], idx) => {
    addCyl(woodParts, 0.14, 0.26, 3.6, 5, rx + 0.9, ry - 1.3, rz - 0.3, 0.25, 0, 0.42);
    appendPnFoliageCluster(rx, ry, rz, rr * 1.15, 9, 200 + idx * 17);
  });
  // Round 63 1:1 Real-Photo Upgrade (ref 23_dong_phong_nha.jpg): Seal the upper-right cave arch rock junction
  // & add jagged overhanging limestone lintel fangs framing the diagonal cave mouth opening
  const archSealRock = createSculptedRockGeometry(3891, 3.2, 3.4, 2.8, 2);
  archSealRock.rotateZ(-0.28);
  archSealRock.translate(cx + 9.2, 11.4, cz + 14.8);
  cliffParts.push(colorizeForMerge(archSealRock, '#7d7b74'));
  for (let kf = 0; kf < 11; kf++) {
    const t = kf / 10;
    const fx = cx - 7.4 + t * 15.8;
    const fy = 4.8 + t * 6.0;
    const fz = cz + 12.2 - Math.sin(t * Math.PI) * 2.2;
    // Tapered travertine limestone stalactite clusters along the diagonal cave mouth lintel (1:1 ref 23 & 92)
    const fangH = 1.45 + (kf % 3) * 0.52;
    const fang = new THREE.ConeGeometry(0.22 + (kf % 2) * 0.12, fangH, 6);
    fang.rotateX(Math.PI);
    fang.rotateZ((kf % 2 === 0 ? 1 : -1) * 0.06);
    fang.translate(fx, fy - fangH * 0.35, fz);
    cliffParts.push(colorizeForMerge(fang, kf % 3 === 0 ? '#8a7a64' : kf % 2 === 0 ? '#6e6558' : '#524e47'));
    if (kf % 2 === 0) {
      const sideDrip = new THREE.ConeGeometry(0.14, fangH * 0.68, 5);
      sideDrip.rotateX(Math.PI);
      sideDrip.translate(fx + 0.34, fy - fangH * 0.24, fz - 0.35);
      cliffParts.push(colorizeForMerge(sideDrip, '#625a4e'));
    }
  }
  // Round 81: Sunlit rocky limestone shoreline boulder shelf hugging right portal bank at water level (1:1 ref 23_dong_phong_nha.jpg)
  for (const [rx, ry, rz, sx, sy, sz, seed, hex] of [
    [cx + 10.6, 0.35, cz + 16.2, 2.8, 1.35, 2.4, 8811, '#857b68'],
    [cx + 12.8, 0.65, cz + 18.8, 3.2, 1.75, 2.8, 8812, '#787265'],
    [cx + 14.5, 0.95, cz + 21.8, 3.5, 2.05, 3.0, 8813, '#6c685e'],
    [cx - 10.8, 0.28, cz + 17.5, 2.4, 1.15, 2.2, 8814, '#7a7364']
  ] as const) {
    const shoreRock = createSculptedRockGeometry(seed, sx, sy, sz, 2);
    shoreRock.translate(rx, ry, rz);
    cliffParts.push(colorizeForMerge(shoreRock, hex));
  }
  // Round 80: Lush hanging karst ferns & jungle vine curtains draping the bare upper-center cave arch brow
  for (let br = 0; br < 10; br++) {
    const bt = br / 9;
    const bx = cx - 8.6 + bt * 17.6;
    const by = 10.6 + bt * 3.4 + (br % 2) * 1.8;
    const bz = cz + 15.8 - Math.sin(bt * Math.PI) * 0.6;
    appendPnFoliageCluster(bx, by, bz, 2.25 + (br % 3) * 0.55, 5, 420 + br * 13);
  }
  // 3) Clinging cliff-crevice shrubs & crown jungle crest projecting clearly in front of the upper Phong Nha limestone cliff
  for (let v = 0; v < 26; v++) {
    const vx = cx - 22.0 + v * 1.80 + (rand() - 0.5) * 0.7;
    const isCenter = Math.abs(vx - cx) < 12.5;
    const vy = isCenter ? 14.5 + (v % 4) * 3.4 : 12.5 + (v % 3) * 4.0;
    const vz = cz + 16.4 + (isCenter ? 0.4 : 2.8);
    appendPnFoliageCluster(vx, vy, vz, 2.6 + (v % 3) * 0.75, 5, 300 + v * 11);
  }
  const vineMat = new THREE.MeshStandardMaterial({
    color: '#529c2e',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.40,
    roughness: 0.80,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(vineMat);
  group.add(new THREE.Mesh(mergeNormalized(vineParts), vineMat));

  // Deep recessed cavern back closure at cz - 46 + UNCLIPPED Hang Bi Ký sandy beach & wooden boardwalk
  const backWall = createSculptedRockGeometry(3900, 22.0, 16.0, 8.0, 2);
  backWall.translate(cx, 5.0, cz - 47.0);
  cliffParts.push(colorizeForMerge(backWall, '#5a5955'));
  addBox(voidParts, 32.0, 16.0, 1.5, cx, 5.0, cz - 44.0);

  // FIX Hang Bi Ký boardwalk (previously extended to cx-17, clipping 6.7m into left wall!):
  // Now cleanly seated INSIDE open left cavern chamber (x in [cx-11.2 .. cx-5.8], clear of left wall at cx-14.2!)
  const bwX = cx - 8.5;
  const bwZ = cz - 24.0;
  const bwW = 5.4;
  const bwL = 14.5;
  addBox(woodParts, bwW, 0.30, bwL, bwX, 0.85, bwZ);
  for (let pz = -6.2; pz <= 6.2; pz += 3.1) {
    for (const px of [-2.3, 2.3]) {
      addCyl(woodParts, 0.11, 0.14, 2.2, 6, bwX + px, -0.25, bwZ + pz);
    }
  }
  woodParts.push(
    ...createPiercedBalustradeParts(bwX + 2.55, bwZ - 6.8, bwX + 2.55, bwZ + 6.8, 1.0, 0.88, 'bamboo_x')
  );

  // 2. Sculpted Deep-Cavern Limestone Stalactites & Wall-Anchored Bank Formations (ZERO orange cones in open river water!)
  for (let i = 0; i < 18; i++) {
    const sx = cx - 10.5 + rand() * 20.5;
    const sz = cz - 8.0 - rand() * 32.0; // Deep inside shadowed grotto vault, never cluttering entrance portal
    const ceilY = THREE.MathUtils.lerp(5.8, 12.4, clamp01((sx - (cx - 13.5)) / 26.5));
    const dropLen = 1.6 + rand() * 2.6;
    const r = 0.36 + rand() * 0.38;
    const stal = createSculptedRockGeometry(8360 + i * 19, r, dropLen * 0.65, r * 0.9, 2);
    stal.scale(1.0, -1.0, 1.0);
    stal.translate(sx, ceilY - dropLen * 0.25, sz);
    calciteParts.push(stal);
  }
  // Bank-hugging interior travertine formations seated strictly on rocky cavern ledges deep inside (sz < cz - 14)
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const sx = cx + side * (11.6 + rand() * 1.6);
    const sz = cz - 15.0 - rand() * 24.0;
    if (side < 0 && sz < cz - 15.5 && sz > cz - 32.5) continue;
    const riseH = 2.2 + rand() * 3.2;
    const baseRock = createSculptedRockGeometry(8440 + i * 23, 1.8, 1.2, 1.9, 2);
    baseRock.translate(sx + side * 0.4, 0.35, sz);
    cliffParts.push(colorizeForMerge(baseRock, '#282927'));
    const spire = createSculptedRockGeometry(8400 + i * 17, 0.48 + rand() * 0.36, riseH, 0.44 + rand() * 0.36, 2);
    spire.translate(sx, 0.85 + riseH * 0.38, sz);
    calciteParts.push(spire);
  }

  // 3. Weathered timber sightseeing dock tucked cleanly onto far east bank (dockX = 320.5) leaving open river cliff hero vista!
  const dockX = 320.5;
  const dockZ = -236.0;
  addBox(woodParts, 10.5, 0.28, 4.2, dockX, 0.72, dockZ);
  addBox(woodParts, 3.6, 0.28, 8.5, dockX - 3.4, 0.72, dockZ + 5.8);
  for (let px = -4.5; px <= 4.5; px += 2.25) {
    for (const pzOff of [-1.8, 1.8]) {
      addCyl(woodParts, 0.14, 0.18, 3.6, 8, dockX + px, -0.8, dockZ + pzOff);
    }
  }
  const pnSign = createSignagePlaqueMesh(
    { text: 'ĐỘNG PHONG NHA', subText: 'KẺ BÀNG — QUẢNG BÌNH', width: 4.8, height: 0.95, style: 'market' },
    ctx
  );
  pnSign.position.set(dockX - 3.4, 2.85, dockZ + 5.8);
  group.add(pnSign);

  const coreParts: THREE.BufferGeometry[] = [];
  for (const lx of [dockX - 4.4, dockX, dockX + 4.4]) {
    addCyl(woodParts, 0.08, 0.1, 2.2, 6, lx, 1.85, dockZ - 1.8);
    const lOrb = createRibbedLanternShellGeometry(0.28, 0.62, 8, 6);
    lOrb.translate(lx, 3.05, dockZ - 1.8);
    lanternParts.push(lOrb);

    const cap = createLanternCapGeometry(0.28, 0.62);
    cap.translate(lx, 3.05, dockZ - 1.8);
    woodParts.push(cap);

    const core = createLanternCoreGeometry(0.28, 0.62);
    core.translate(lx, 3.05, dockZ - 1.8);
    coreParts.push(core);
  }

  // 3 Rebuilt Authentic Phong Nha Dragon-Painted Wooden Tour Boats:
  // slender double-ended upturned wooden hull, red-gold-teal dragon gunwale trim, open-sided blue canopy timber frame
  // revealing interior wooden benches, orange life-ring & long wooden rowing oars!
  const pnBoatParts: THREE.BufferGeometry[] = [];
  for (const [bx, bz, byaw] of [
    [cx - 3.5, cz + 23.0, 1.38],
    [cx + 6.5, cz + 14.5, 1.62],
    [cx + 1.2, cz - 14.0, 1.52]
  ]) {
    const pushBoatGeo = (g: THREE.BufferGeometry, hex: string): void => {
      g.rotateY(byaw);
      g.translate(bx, 0, bz);
      pnBoatParts.push(colorizeForMerge(g, hex));
    };

    // FIX PN-03: Authentic slender 10.2m × 1.85m open-hull Phong Nha dragon tour boats (removed closed 4-sided ConeGeometry prow blocks!)
    const floor = new THREE.BoxGeometry(8.6, 0.14, 1.65);
    floor.translate(0, 0.08, 0);
    pushBoatGeo(floor, '#6e4526');

    for (const sz of [-1, 1]) {
      const sidePlank = new THREE.BoxGeometry(8.8, 0.56, 0.11);
      sidePlank.rotateX(sz * -0.22);
      sidePlank.translate(0, 0.34, sz * 0.88);
      pushBoatGeo(sidePlank, '#1e5b96');

      // Colorful dragon-painted gunwale trim (crimson red + golden yellow stripe)
      const redTrim = new THREE.BoxGeometry(9.0, 0.12, 0.14);
      redTrim.translate(0, 0.62, sz * 0.94);
      pushBoatGeo(redTrim, '#d12c20');
      const goldTrim = new THREE.BoxGeometry(8.8, 0.08, 0.15);
      goldTrim.translate(0, 0.48, sz * 0.93);
      pushBoatGeo(goldTrim, '#f2c628');

      // Open U-profile upturned tapered bow (+X) & stern (-X) side planks (NO closed cone pyramid!)
      for (const sx of [-1, 1]) {
        const endSide = new THREE.BoxGeometry(1.65, 0.46, 0.10);
        endSide.rotateY(-sx * sz * 0.34);
        endSide.rotateZ(sx * 0.38);
        endSide.translate(sx * 4.95, 0.62, sz * 0.56);
        pushBoatGeo(endSide, '#1e5b96');
        const endGold = new THREE.BoxGeometry(1.65, 0.08, 0.12);
        endGold.rotateY(-sx * sz * 0.34);
        endGold.rotateZ(sx * 0.38);
        endGold.translate(sx * 4.95, 0.84, sz * 0.57);
        pushBoatGeo(endGold, '#f2c628');
      }
    }

    // Upturned open U-profile bow/stern floor ramps: dark weathered timber stern transom (-X, eliminating blocky red Lego slab!) + sculpted crimson-gold Dragon-Head Bow (+X)
    for (const sx of [-1, 1]) {
      const endFloor = new THREE.BoxGeometry(1.55, 0.12, 0.92);
      endFloor.rotateZ(sx * 0.40);
      endFloor.translate(sx * 4.85, 0.36, 0);
      pushBoatGeo(endFloor, '#5e3c22');
      if (sx > 0) {
        const prowTip = new THREE.BoxGeometry(0.16, 0.34, 0.46);
        prowTip.rotateZ(0.26);
        prowTip.translate(5.65, 0.96, 0);
        pushBoatGeo(prowTip, '#c42e22');
      } else {
        // Sloped weathered timber stern plank & carved gunwale cap matching real ref 23_dong_phong_nha.jpg
        const sternBoard = new THREE.BoxGeometry(0.12, 0.34, 0.96);
        sternBoard.rotateZ(-0.34);
        sternBoard.translate(-5.52, 0.72, 0);
        pushBoatGeo(sternBoard, '#4b311d');
      }
    }
    // Seated Phong Nha boatman & passengers wearing white/sky-blue shirts & conical nón lá hats (1:1 ref 23_dong_phong_nha.jpg!)
    for (const [px, pz, shirtHex, hasHat] of [
      [-3.35, -0.32, '#eaf0f6', false],
      [-2.15, 0.28, '#f5f6f8', true],
      [0.85, -0.26, '#3b82c4', true]
    ] as const) {
      const torso = new THREE.CylinderGeometry(0.15, 0.19, 0.56, 6);
      torso.translate(px, 0.80, pz);
      pushBoatGeo(torso, shirtHex);
      const head = new THREE.SphereGeometry(0.12, 6, 5);
      head.translate(px, 1.18, pz);
      pushBoatGeo(head, '#deb28c');
      if (hasHat) {
        const hat = new THREE.ConeGeometry(0.28, 0.17, 10);
        hat.translate(px, 1.32, pz);
        pushBoatGeo(hat, '#e5d4a1');
      }
    }
    // Classic white-and-coral safety life-buoy ring propped beside stern cabin (1:1 ref 23_dong_phong_nha.jpg)
    const sternBuoy = new THREE.TorusGeometry(0.25, 0.072, 6, 10);
    sternBuoy.rotateY(Math.PI * 0.45);
    sternBuoy.translate(-2.45, 0.86, 0.62);
    pushBoatGeo(sternBuoy, '#f2eee6');
    // Carved upward-sweeping golden-crimson Dragon-Head ornament on the +X bow
    const dragNeck = new THREE.BoxGeometry(0.32, 0.68, 0.28);
    dragNeck.rotateZ(-0.24);
    dragNeck.translate(5.78, 1.32, 0);
    pushBoatGeo(dragNeck, '#d12c20');
    const dragSnout = new THREE.BoxGeometry(0.62, 0.28, 0.30);
    dragSnout.rotateZ(0.16);
    dragSnout.translate(6.02, 1.62, 0);
    pushBoatGeo(dragSnout, '#f2c628');
    const dragCrest = new THREE.ConeGeometry(0.14, 0.46, 4);
    dragCrest.rotateZ(0.55);
    dragCrest.translate(5.65, 1.78, 0);
    pushBoatGeo(dragCrest, '#f2c628');

    // 7 Interior transverse wooden passenger benches clearly visible through open-sided canopy!
    for (let b = -3; b <= 3; b++) {
      const bench = new THREE.BoxGeometry(0.36, 0.08, 1.62);
      bench.translate(b * 1.12, 0.44, 0);
      pushBoatGeo(bench, '#9c6838');
    }

    // Open-sided timber canopy frame (8 slender posts + 4 arched wooden canopy ribs + curved blue tarp roof spanning 6.4m)
    for (const px of [-3.0, -1.0, 1.0, 3.0]) {
      for (const pz of [-0.86, 0.86]) {
        const post = new THREE.CylinderGeometry(0.036, 0.040, 1.48, 5);
        post.translate(px, 1.32, pz);
        pushBoatGeo(post, '#5a3820');
      }
      const canopyRib = new THREE.TorusGeometry(0.96, 0.032, 4, 8, Math.PI * 0.72);
      canopyRib.rotateZ(Math.PI * 0.14);
      canopyRib.rotateY(Math.PI * 0.5);
      canopyRib.scale(1.0, 0.46, 1.08);
      canopyRib.translate(px, 1.78, 0);
      pushBoatGeo(canopyRib, '#5a3820');
    }
    const canopyRoof = new THREE.CylinderGeometry(0.98, 0.98, 6.4, 8, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
    canopyRoof.rotateZ(Math.PI * 0.5);
    canopyRoof.scale(1.0, 0.46, 1.08);
    canopyRoof.translate(0, 1.78, 0);
    pushBoatGeo(canopyRoof, '#2474bc');

    // Bright orange safety life-ring hanging on starboard side + 2 long wooden rowing oars
    const lifeRing = new THREE.TorusGeometry(0.24, 0.065, 5, 8);
    lifeRing.translate(1.2, 1.35, 0.92);
    pushBoatGeo(lifeRing, '#f45d1e');
    for (const oz of [-0.96, 0.96]) {
      const oar = new THREE.CylinderGeometry(0.026, 0.032, 3.2, 5);
      oar.rotateZ(Math.PI * 0.46);
      oar.rotateY(oz > 0 ? 0.14 : -0.14);
      oar.translate(-2.4, 0.56, oz);
      pushBoatGeo(oar, '#b5824a');
    }
  }
  const pnBoatMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      normalMap: ctx.pbr.timber.normalMap,
      roughnessMap: ctx.pbr.timber.roughnessMap,
      roughness: 0.78,
      side: THREE.DoubleSide
    }) ??
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: ctx.pbr.timber.normalMap,
      roughnessMap: ctx.pbr.timber.roughnessMap,
      roughness: 0.78,
      side: THREE.DoubleSide
    });
  const cliffMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(4.4, 4.4),
    roughnessMap: ctx.pbr.granite.roughnessMap,
    roughness: 0.93,
    metalness: 0.01,
    envMapIntensity: 0.10,
    vertexColors: true
  });
  cliffMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPnWorldPos;\nvarying vec3 vPnWorldNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vPnWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vPnWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vPnWorldPos;
         varying vec3 vPnWorldNormal;
         float pnHash(vec3 p) {
           p = fract(p * 0.3183099 + 0.1);
           p *= 17.0;
           return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
         }
         float pnNoise(vec3 x) {
           vec3 i = floor(x);
           vec3 f = fract(x);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(mix(pnHash(i + vec3(0,0,0)), pnHash(i + vec3(1,0,0)), f.x),
                 mix(pnHash(i + vec3(0,1,0)), pnHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(pnHash(i + vec3(0,0,1)), pnHash(i + vec3(1,0,1)), f.x),
                 mix(pnHash(i + vec3(0,1,1)), pnHash(i + vec3(1,1,1)), f.x), f.y), f.z
           );
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Authentic Phong Nha vertical karst limestone striations: high-contrast fractured silver-grey + dark rain fissures + warm ochre + pitch-black cave mouth!
         float innerMask = 1.0 - smoothstep(-261.0, -253.5, vPnWorldPos.z);
         float vertFissure = pnNoise(vec3(vPnWorldPos.x * 1.45, vPnWorldPos.y * 0.16, vPnWorldPos.z * 1.10));
         float crackDetail = pnNoise(vec3(vPnWorldPos.x * 4.2, vPnWorldPos.y * 1.15, vPnWorldPos.z * 3.4));
         float micro = pnNoise(vPnWorldPos * 8.2);
         float fbm = vertFissure * 0.46 + crackDetail * 0.34 + micro * 0.20;
         float sharpCrack = 1.0 - smoothstep(0.06, 0.24, abs(crackDetail - 0.5) * 2.0);
         // Sunlit pale-grey / chalky white karst cliff with sharp vertical charcoal water streaks & warm golden-ochre mineral wash
         vec3 paleKarst = vec3(0.46, 0.45, 0.41);
         vec3 chalkHighlight = vec3(0.86, 0.84, 0.78);
         vec3 darkRunoff = vec3(0.025, 0.028, 0.026);
         vec3 ochreMineral = vec3(0.76, 0.46, 0.12);
         vec3 exteriorCol = mix(paleKarst, chalkHighlight, smoothstep(0.38, 0.78, fbm));
         float runoffStreak = (1.0 - smoothstep(0.16, 0.46, vertFissure)) * (0.50 + 0.50 * crackDetail);
         exteriorCol = mix(exteriorCol, darkRunoff, clamp(runoffStreak * 0.82 + sharpCrack * 0.45, 0.0, 0.88));
         float ochreBand = smoothstep(0.60, 0.84, pnNoise(vec3(vPnWorldPos.x * 0.38 + 4.2, vPnWorldPos.y * 0.16, vPnWorldPos.z * 0.38)));
         exteriorCol = mix(exteriorCol, ochreMineral, ochreBand * 0.58);
         // Mossy damp patina near waterline & upward ledges
         float waterMoss = (1.0 - smoothstep(0.5, 4.8, vPnWorldPos.y)) * smoothstep(0.32, 0.70, crackDetail);
         exteriorCol = mix(exteriorCol, vec3(0.04, 0.11, 0.02), waterMoss * 0.72);
         // Deep pitch-black chiaroscuro inside cave arch!
         vec3 deepCave = vec3(0.001, 0.0015, 0.0015);
         diffuseColor.rgb = mix(exteriorCol, deepCave, innerMask * 0.99);`
      );
  };
  ctx.extraMaterials.push(cliffMat);
  // Damp dark mineral travertine for interior Phong Nha formations (never bright orange-tan!)
  const pnCalciteMat = new THREE.MeshStandardMaterial({
    color: '#342f26',
    map: ctx.pbr.granite.map,
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(2.0, 2.0),
    roughnessMap: ctx.pbr.granite.roughnessMap,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.04,
    fog: false
  });
  ctx.extraMaterials.push(pnCalciteMat);

  // Shaded Jade-Emerald Sông Son Grotto River Overlay (deep rich green water reflecting cave shadow, zero glare!)
  const sonRiverMat = new THREE.MeshStandardMaterial({
    color: '#11442a',
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.48,
    metalness: 0.04,
    envMapIntensity: 0.14,
    transparent: true,
    opacity: 0.96
  });
  sonRiverMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSonPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSonPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSonPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float inCave = 1.0 - smoothstep(-264.0, -246.0, vSonPos.z);
         float bankShade = smoothstep(6.0, 18.0, abs(vSonPos.x - 292.0));
         vec3 emeraldLit = vec3(0.035, 0.155, 0.072);
         vec3 emeraldDeep = vec3(0.010, 0.048, 0.024);
         vec3 caveAbyss = vec3(0.002, 0.012, 0.008);
         vec3 col = mix(emeraldLit, emeraldDeep, bankShade * 0.78);
         diffuseColor.rgb = mix(col, caveAbyss, inCave * 0.92);`
      );
  };
  ctx.extraMaterials.push(sonRiverMat);
  const sonRiverGeo = new THREE.PlaneGeometry(46.0, 88.0, 12, 16);
  sonRiverGeo.rotateX(-Math.PI * 0.5);
  sonRiverGeo.translate(cx, 0.09, cz + 2.0);
  const sonRiverMesh = new THREE.Mesh(sonRiverGeo, sonRiverMat);
  sonRiverMesh.receiveShadow = true;
  group.add(
    sonRiverMesh,
    new THREE.Mesh(mergeNormalized(pnBoatParts), pnBoatMat),
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(calciteParts), 3.0), pnCalciteMat)
  );

  // FIX PN-04: Subtle realistic cave lighting illuminating amber-cream stalactites without neon disco wash (ref 23_dong_phong_nha.jpg)
  const grottoLight = new THREE.PointLight('#f5c07a', 14.0, 42.0, 1.8);
  grottoLight.position.set(cx, 7.5, cz - 8.0);
  const innerEmeraldLight = new THREE.PointLight('#3f8e7e', 10.0, 38.0, 1.8);
  innerEmeraldLight.position.set(cx, 5.5, cz - 26.0);
  const dockLanternLight = new THREE.PointLight('#ffbe66', 6.5, 28.0, 1.8);
  dockLanternLight.position.set(dockX - 4.0, 3.6, dockZ + 4.0);
  group.add(grottoLight, innerEmeraldLight, dockLanternLight);

  const rockMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(cliffParts), 6.0), cliffMat);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;

  const voidMesh = new THREE.Mesh(mergeNormalized(voidParts), ctx.materials.darkVoid);

  const woodMesh = new THREE.Mesh(mergeNormalized(woodParts), ctx.materials.darkWood);
  woodMesh.castShadow = true;

  const lanternMesh = new THREE.Mesh(mergeNormalized(lanternParts), ctx.materials.lanternSilk);
  const coreMesh = new THREE.Mesh(
    mergeNormalized(coreParts),
    ctx.materials.lanternCore ?? ctx.materials.lanternSilk
  );

  group.add(rockMesh, voidMesh, woodMesh, lanternMesh, coreMesh);
  // Items 176–183: Động Phong Nha sculpted karst overhang crags, Hang Bi Ký Chăm inscription tablet,
  // Sông Son karst riverbanks with limestone talus boulders & mooring bollards (zero raw ConeGeometry teeth!)
  const pnExtraStone: THREE.BufferGeometry[] = [];
  for (let t = -8; t <= 8; t += 4) {
    const crag = createSculptedRockGeometry(4719 + t * 7, 0.72, 1.15, 0.68, 2);
    crag.translate(cx + t, 10.6 + t * 0.22, cz + 13.0);
    pnExtraStone.push(crag);
  }
  // Hang Bi Ký Chăm inscription tablet on interior left cliff wall
  pnExtraStone.push(new THREE.BoxGeometry(0.35, 1.85, 1.45).translate(cx - 13.8, 3.2, cz - 18.0));
  // Sông Son flanking limestone talus boulders (detail=2, zero low-poly octo-blobs!) & mooring bollards
  for (const sx of [cx - 24.0, cx + 24.0]) {
    pnExtraStone.push(createSculptedRockGeometry(2780 + Math.round(sx), 4.2, 2.8, 4.5, 2).translate(sx, 0.6, cz + 16.0));
  }
  for (const bx of [dockX - 4.8, dockX + 4.8]) {
    pnExtraStone.push(new THREE.CylinderGeometry(0.14, 0.16, 0.65, 6).translate(bx, 1.15, dockZ + 2.0));
  }
  const pnExtraMesh = new THREE.Mesh(mergeNormalized(pnExtraStone), ctx.materials.stone);
  pnExtraMesh.castShadow = false;
  pnExtraMesh.receiveShadow = true;
  group.add(pnExtraMesh);

  // Động Phong Nha thatched-tile waiting pavilion beside timber dock (dockX - 9.5, dockZ + 4.5) with grounded deck & pilings
  const pnPavParts: THREE.BufferGeometry[] = [];
  pnPavParts.push(new THREE.BoxGeometry(5.2, 0.24, 4.4).translate(dockX - 9.5, 0.72, dockZ + 4.5));
  for (const px of [-2.2, 2.2]) {
    for (const pz of [-1.8, 1.8]) {
      pnPavParts.push(
        new THREE.CylinderGeometry(0.12, 0.15, 2.4, 6).translate(dockX - 9.5 + px, -0.45, dockZ + 4.5 + pz),
        new THREE.CylinderGeometry(0.11, 0.13, 2.85, 6).translate(dockX - 9.5 + px, 2.12, dockZ + 4.5 + pz)
      );
    }
  }
  pnPavParts.push(new THREE.ConeGeometry(3.6, 1.65, 4).rotateY(Math.PI * 0.25).translate(dockX - 9.5, 4.3, dockZ + 4.5));
  const pnPavMesh = new THREE.Mesh(mergeNormalized(pnPavParts), ctx.materials.darkWood);
  pnPavMesh.castShadow = false;
  group.add(pnPavMesh);

  // Wave 2 Upgrades (Items 376–380): Động Phong Nha dry-cave tourist walkway (with pilings & posts!), interior stalagmite
  // shrine uplights, Bến Thuyền ticket booth & grounded umbrella, 2nd Thuyền Rồng tour boat & riverbank bamboo
  const w2PnWood: THREE.BufferGeometry[] = [];
  const w2PnStone: THREE.BufferGeometry[] = [];
  const w2PnGold: THREE.BufferGeometry[] = [];
  // 376: Dry-cave timber-and-stone tourist walkway with pilings & supported handrail on right cavern ledge
  addBox(w2PnWood, 1.85, 0.22, 16.0, cx + 12.5, 1.85, cz - 14.0);
  addBox(w2PnGold, 0.08, 0.08, 16.0, cx + 11.6, 2.75, cz - 14.0);
  for (let wp = 0; wp < 5; wp++) {
    const wz = cz - 21.2 + wp * 3.6;
    addCyl(w2PnWood, 0.09, 0.11, 3.4, 5, cx + 11.7, 0.2, wz);
    addCyl(w2PnWood, 0.09, 0.11, 3.4, 5, cx + 13.3, 0.2, wz);
    addCyl(w2PnGold, 0.04, 0.045, 0.96, 5, cx + 11.6, 2.30, wz);
  }
  // 377: Interior calcite Cung Đình stalagmite shrine cluster & uplight housings
  addCone(w2PnStone, 1.15, 3.8, 5, cx - 8.5, 2.1, cz - 22.0);
  addBox(w2PnGold, 0.35, 0.24, 0.35, cx - 7.0, 0.65, cz - 20.5);
  // 378: Ticket-counter booth, life-vest rack & grounded bamboo shade umbrella beside waiting pavilion
  addBox(w2PnWood, 2.2, 2.0, 1.4, dockX - 6.2, 1.65, dockZ + 5.2);
  addCyl(w2PnWood, 0.05, 0.06, 2.2, 6, dockX - 3.6, 1.75, dockZ + 4.8);
  addCone(w2PnGold, 1.25, 0.45, 6, dockX - 3.6, 2.85, dockZ + 4.8);
  // 379: 2nd Thuyền Rồng Phong Nha open wooden tour boat canopy frame moored at dock (no giant shiny gold brick!)
  addBox(w2PnWood, 1.85, 0.36, 6.2, dockX + 5.8, 0.30, dockZ - 2.5);
  for (const rzOff of [-1.4, 0.0, 1.4]) {
    for (const rxOff of [-0.78, 0.78]) {
      addCyl(w2PnWood, 0.04, 0.05, 1.15, 5, dockX + 5.8 + rxOff, 0.95, dockZ - 2.5 + rzOff);
    }
  }
  addBox(w2PnWood, 1.65, 0.08, 3.4, dockX + 5.8, 1.54, dockZ - 2.5);
  // 380: Sông Son karst riverbank bamboo stalks & stepping-stones flanking cave mouth
  for (const sx of [cx - 21.5, cx + 21.5]) {
    for (let bm = 0; bm < 3; bm++) {
      addCyl(w2PnWood, 0.06, 0.08, 4.8, 5, sx + bm * 0.45, 2.6, cz + 14.5 + bm * 0.35);
    }
    addBox(w2PnStone, 1.45, 0.28, 1.25, sx, 0.35, cz + 17.5);
  }
  const w2PnWoodM = new THREE.Mesh(mergeNormalized(w2PnWood), ctx.materials.darkWood);
  w2PnWoodM.castShadow = false;
  const w2PnStoneM = new THREE.Mesh(mergeNormalized(w2PnStone), ctx.materials.stone);
  w2PnStoneM.castShadow = false;
  const w2PnGoldM = new THREE.Mesh(mergeNormalized(w2PnGold), ctx.materials.gold);
  w2PnGoldM.castShadow = false;
  group.add(w2PnWoodM, w2PnStoneM, w2PnGoldM);

  // Wave 3 Upgrades (Items 751–760): Động Phong Nha Hang Bi Ký ledge, Cung Đình spires, dry-cave viewing bump-out,
  // Bến Thuyền Sông Son fenders/cleats, waiting benches/lanterns, boarding gangplanks & western cliff solar beacon
  const w3PnWood: THREE.BufferGeometry[] = [];
  const w3PnStone: THREE.BufferGeometry[] = [];
  const w3PnGold: THREE.BufferGeometry[] = [];
  // 751–754: Interior Hang Bi Ký ledge & spotlight, Cung Đình spires, dry-cave viewing bump-out & waterline cave ledges
  addBox(w3PnStone, 2.4, 0.85, 1.85, cx - 10.5, 1.25, cz - 18.0);
  addBox(w3PnGold, 0.32, 0.22, 0.32, cx - 9.2, 1.78, cz - 17.5);
  addCone(w3PnStone, 0.85, 3.2, 5, cx - 6.5, 1.8, cz - 24.5);
  addBox(w3PnWood, 2.4, 0.22, 3.4, cx + 10.8, 1.85, cz - 14.0);
  addBox(w3PnStone, 3.2, 0.95, 2.4, cx - 16.5, 0.55, cz + 4.5);
  // 755–760: Bến Thuyền boat fenders/cleats, waiting pavilion benches & lanterns (inside waiting pavilion at dockX - 9.5, dockZ + 4.5!), gangplanks, UNESCO welcome stele & cliff solar beacon
  addBox(w3PnWood, 0.28, 0.32, 6.2, dockX + 4.6, 0.62, dockZ - 2.5);
  addCyl(w3PnGold, 0.10, 0.12, 0.32, 5, dockX + 4.2, 0.92, dockZ - 4.5);
  addBox(w3PnWood, 2.2, 0.45, 0.55, dockX - 9.5, 0.95, dockZ + 4.5);
  addBox(w3PnGold, 0.24, 0.32, 0.24, dockX - 9.5, 3.35, dockZ + 4.5);
  addBox(w3PnWood, 2.4, 0.14, 1.05, dockX + 3.6, 0.68, dockZ - 1.2, 0, 0, -0.15);
  addBox(w3PnStone, 1.25, 2.45, 0.35, dockX - 8.5, 1.05, dockZ + 6.5);
  addCyl(w3PnGold, 0.08, 0.10, 2.8, 5, cx - 19.5, 2.2, cz + 11.5);
  addCone(w3PnGold, 0.28, 0.42, 5, cx - 19.5, 3.75, cz + 11.5);
  // Round 2 Focal Upgrade: Twin Sông Son Karst Portal Buttresses (detail=2!) & UNESCO Timber Welcome Archway
  for (const side of [-1, 1]) {
    const bx = cx + side * 23.5;
    const bz = cz + 14.5;
    w3PnStone.push(
      createSculptedRockGeometry(3120 + side * 19, 6.2, 11.5, 5.8, 2).translate(bx, 8.8, bz),
      createSculptedRockGeometry(3140 + side * 23, 4.4, 7.2, 4.2, 2).translate(bx - side * 2.2, 17.6, bz - 1.2)
    );
  }
  // Recessed interior sculpted karst overhang ribs (replaces raw 5-sided ConeGeometry spikes!)
  for (let sc = 0; sc < 6; sc++) {
    const t = sc / 5;
    const sx = cx - 8.5 + t * 17.0;
    const sz = cz - 10.0 - (sc % 3) * 7.5;
    const archH = THREE.MathUtils.lerp(6.4, 12.0, t);
    const ribDrop = createSculptedRockGeometry(4825 + sc * 17, 0.65, 1.35, 0.62, 2);
    ribDrop.translate(sx, archH, sz);
    w3PnStone.push(ribDrop);
  }
  // UNESCO Timber Welcome Archway (*Cổng Chào Động Phong Nha*) spanning embarkation pier
  const archX = dockX - 4.5;
  const archZ = dockZ + 6.5;
  for (const s of [-1, 1]) {
    addCyl(w3PnWood, 0.16, 0.20, 4.6, 6, archX + s * 2.6, 2.55, archZ);
    addBox(w3PnStone, 0.58, 0.45, 0.58, archX + s * 2.6, 0.45, archZ);
    // Vertical hanging rod connecting each lantern cleanly to the crossbeam at y = 4.75
    addCyl(w3PnWood, 0.025, 0.025, 0.72, 5, archX + s * 1.9, 4.39, archZ);
    addBox(w3PnGold, 0.26, 0.36, 0.26, archX + s * 1.9, 3.85, archZ);
  }
  addBox(w3PnWood, 6.2, 0.34, 0.48, archX, 4.75, archZ);
  addBox(w3PnWood, 6.9, 0.24, 1.35, archX, 5.22, archZ);
  addBox(w3PnGold, 3.2, 0.56, 0.16, archX, 4.68, archZ + 0.26);

  const w3PnWoodM = new THREE.Mesh(mergeNormalized(w3PnWood), ctx.materials.darkWood);
  w3PnWoodM.castShadow = false;
  const w3PnStoneM = new THREE.Mesh(mergeNormalized(w3PnStone), ctx.materials.stone);
  w3PnStoneM.castShadow = false;
  const w3PnGoldM = new THREE.Mesh(mergeNormalized(w3PnGold), ctx.materials.gold);
  w3PnGoldM.castShadow = false;
  group.add(w3PnWoodM, w3PnStoneM, w3PnGoldM);

  // Wave 4 Upgrades (Items 1151–1160): Bến Phà Sông Son ferry wharf, shaded ticket pavilion,
  // 3rd Thuyền Rồng boat, Hang Bi Ký altar replica & Sông Son bamboo bench
  const w4PnWood: THREE.BufferGeometry[] = [];
  const w4PnStone: THREE.BufferGeometry[] = [];
  const w4PnGold: THREE.BufferGeometry[] = [];
  // 1151–1152: Bến Phà Sông Son ferry wharf (dockX + 12.5, dockZ + 2.0) & 4-post ticket pavilion
  addBox(w4PnWood, 7.6, 0.26, 4.2, dockX + 12.5, 0.72, dockZ + 2.0);
  addBox(w4PnWood, 3.8, 0.20, 3.0, dockX + 12.5, 3.55, dockZ + 2.0);
  for (const pxO of [-1.6, 1.6]) {
    for (const pzO of [-1.2, 1.2]) {
      addCyl(w4PnWood, 0.11, 0.13, 2.4, 5, dockX + 12.5 + pxO, -0.45, dockZ + 2.0 + pzO);
      addCyl(w4PnWood, 0.08, 0.10, 2.95, 5, dockX + 12.5 + pxO, 2.15, dockZ + 2.0 + pzO);
    }
  }
  // 1153–1160: Riverside bamboo bench & Hang Bi Ký Cham altar stone (removed solid-gold brick blocks obstructing river!)
  addBox(w4PnStone, 1.45, 0.92, 1.15, cx - 10.5, 1.75, cz - 18.0);
  addBox(w4PnWood, 2.2, 0.45, 0.58, cx + 19.5, 0.55, cz + 18.0);
  const w4PnWoodM = new THREE.Mesh(mergeNormalized(w4PnWood), ctx.materials.darkWood);
  w4PnWoodM.castShadow = false;
  const w4PnStoneM = new THREE.Mesh(mergeNormalized(w4PnStone), ctx.materials.stone);
  w4PnStoneM.castShadow = false;
  const w4PnGoldM = new THREE.Mesh(mergeNormalized(w4PnGold), ctx.materials.gold);
  w4PnGoldM.castShadow = false;
  group.add(w4PnWoodM, w4PnStoneM, w4PnGoldM);

  // Wave 5 Upgrades (Items 1556–1565): Phong Nha cave-mouth uplight sconces, Sông Son balustrade,
  // 4th Thuyền Rồng boat, oar rack, karst viewing deck, UNESCO stele & depth-gauge buoy
  const w5PnWood: THREE.BufferGeometry[] = [];
  const w5PnStone: THREE.BufferGeometry[] = [];
  const w5PnGold: THREE.BufferGeometry[] = [];
  // 1556–1558: 3 warm amber cave-mouth uplight sconces on interior ledges
  for (const [ux, uy, uz] of [[-9.5, 2.4, -2.5], [8.5, 2.2, -3.5], [0.0, 2.8, -10.0]] as const) {
    addBox(w5PnStone, 0.55, 0.45, 0.55, cx + ux, uy, cz + uz);
    addBox(w5PnGold, 0.34, 0.34, 0.34, cx + ux, uy + 0.42, cz + uz);
  }
  // 1559–1565: Balustrade & solar lanterns, 4th Thuyền Rồng boat, oar rack, viewing deck & UNESCO stele
  addBox(w5PnStone, 8.2, 0.65, 0.36, dockX + 12.5, 1.05, dockZ + 4.4);
  for (const s of [-1, 1]) {
    addCyl(w5PnWood, 0.06, 0.08, 2.8, 5, dockX + 12.5 + s * 3.8, 2.1, dockZ + 4.4);
    addBox(w5PnGold, 0.28, 0.32, 0.28, dockX + 12.5 + s * 3.8, 3.62, dockZ + 4.4);
  }
  // Open timber viewing platform beside east wharf (zero fake solid-gold boat blocks or yellow cylinder buoy in mid-channel!)
  addBox(w5PnWood, 1.85, 1.25, 0.52, dockX + 15.2, 1.42, dockZ + 2.0);
  addBox(w5PnWood, 5.2, 0.26, 3.6, cx + 22.0, 0.72, cz + 24.0);
  addBox(w5PnWood, 2.0, 0.45, 0.55, cx + 22.0, 1.08, cz + 24.8);
  addBox(w5PnStone, 1.15, 2.1, 0.42, dockX + 5.8, 1.55, dockZ + 5.2);
  const w5PnWoodM = new THREE.Mesh(mergeNormalized(w5PnWood), ctx.materials.darkWood);
  w5PnWoodM.castShadow = false;
  const w5PnStoneM = new THREE.Mesh(mergeNormalized(w5PnStone), ctx.materials.stone);
  w5PnStoneM.castShadow = false;
  const w5PnGoldM = new THREE.Mesh(mergeNormalized(w5PnGold), ctx.materials.gold);
  w5PnGoldM.castShadow = false;
  group.add(w5PnWoodM, w5PnStoneM, w5PnGoldM);

  // Wave 17 Real-Photo QC Upgrades (Động Phong Nha – Kẻ Bàng):
  // Sculpted waterline limestone erosion ledges flanking the asymmetrical Sông Son cave mouth (zero raw boxes or hanging cones!)
  const w17PnStone: THREE.BufferGeometry[] = [];
  const w17PnCalcite: THREE.BufferGeometry[] = [];
  for (const [idxL, [lx, ly, lw]] of ([[-14.6, 1.35, 2.2], [13.8, 1.55, 2.4], [-15.2, 3.25, 1.9], [14.4, 4.10, 2.1]] as const).entries()) {
    const ledgeRock = createSculptedRockGeometry(4914 + idxL * 19, lw, 0.85, 2.2, 2);
    ledgeRock.translate(cx + lx, ly, cz + 13.8);
    w17PnStone.push(ledgeRock);
  }
  for (let dr = 0; dr < 5; dr++) {
    const dx = cx + 1.5 + dr * 2.1;
    const drop = 1.1 + (dr % 3) * 0.45;
    const icicle = createSculptedRockGeometry(4920 + dr * 11, 0.42, drop, 0.40, 2);
    icicle.translate(dx, 11.6 - drop * 0.35, cz + 11.8);
    w17PnCalcite.push(icicle);
  }
  const w17PnStoneM = new THREE.Mesh(mergeNormalized(w17PnStone), ctx.materials.stone);
  w17PnStoneM.castShadow = false;
  w17PnStoneM.receiveShadow = true;
  const w17PnCalciteM = new THREE.Mesh(mergeNormalized(w17PnCalcite), pnCalciteMat);
  w17PnCalciteM.castShadow = false;
  group.add(w17PnStoneM, w17PnCalciteM);

  // Wave 23 Real-Photo QC Upgrades (Động Phong Nha — Bến Thuyền Sông Son):
  // Riverside dressed-limestone ticket steps descending from the upper ticket quay to the timber dock,
  // plus heavy mushroom-head mooring bollards with cross-cleat pins & coiled ropes along the boat pier!
  const w23PnStone: THREE.BufferGeometry[] = [];
  const w23PnWood: THREE.BufferGeometry[] = [];
  const w23PnGold: THREE.BufferGeometry[] = [];
  const w23PnStepX = dockX + 1.5;

  // 6 grounded riverside limestone ticket steps descending from z = dockZ + 6.3 (y = 1.96) to dock edge z = dockZ + 2.1 (y = 0.86)
  // Deeply skirted into the Sông Son riverbed (y = -2.5) so they never hover above the turquoise water!
  for (let w23St = 0; w23St < 6; w23St++) {
    const w23Frac = w23St / 5;
    const w23TopY = THREE.MathUtils.lerp(0.86, 1.96, w23Frac);
    const w23Sz = dockZ + 2.45 + w23St * 0.72;
    const w23H = w23TopY + 2.5;
    addBox(w23PnStone, 4.2, w23H, 0.76, w23PnStepX, w23TopY - w23H * 0.5, w23Sz);
  }
  // Flanking stepped stone cheek walls (deeply grounded to y = -2.5), corner newel posts & sloped timber handrails
  for (const w23Side of [-1, 1]) {
    const w23Cx = w23PnStepX + w23Side * 2.28;
    addBox(w23PnStone, 0.42, 4.30, 4.55, w23Cx, -0.35, dockZ + 4.25);
    addBox(w23PnStone, 0.52, 0.92, 0.52, w23Cx, 1.32, dockZ + 2.18);
    addBox(w23PnStone, 0.52, 0.96, 0.52, w23Cx, 2.38, dockZ + 6.32);
    addBox(w23PnWood, 0.12, 0.10, 4.35, w23Cx, 2.24, dockZ + 4.25, 0, -0.25, 0);
  }
  // 4 heavy boat-pier mooring bollards along the Son River water-facing dock edge (y = 0.86)
  for (const w23Bx of [dockX - 4.2, dockX - 1.4, dockX + 1.4, dockX + 4.2]) {
    const w23Bz = dockZ - 1.92;
    addCyl(w23PnStone, 0.20, 0.22, 0.10, 5, w23Bx, 0.91, w23Bz);
    addCyl(w23PnStone, 0.11, 0.13, 0.56, 5, w23Bx, 1.24, w23Bz);
    addCyl(w23PnGold, 0.15, 0.11, 0.14, 5, w23Bx, 1.56, w23Bz);
    addBox(w23PnGold, 0.38, 0.06, 0.07, w23Bx, 1.40, w23Bz);
    addCyl(w23PnWood, 0.145, 0.145, 0.14, 5, w23Bx, 1.12, w23Bz);
  }
  const w23PnStoneM = new THREE.Mesh(mergeNormalized(w23PnStone), ctx.materials.stone);
  w23PnStoneM.castShadow = false;
  w23PnStoneM.receiveShadow = true;
  const w23PnWoodM = new THREE.Mesh(mergeNormalized(w23PnWood), ctx.materials.darkWood);
  w23PnWoodM.castShadow = false;
  const w23PnGoldM = new THREE.Mesh(mergeNormalized(w23PnGold), ctx.materials.gold);
  w23PnGoldM.castShadow = false;
  group.add(w23PnStoneM, w23PnWoodM, w23PnGoldM);

  // Wave 28 Real-Photo QC Upgrades (Động Phong Nha — Cave-Mouth & Bến Thuyền Stone Lantern Bollards):
  // 6 grounded carved-stone lantern bollards with recessed warm-amber lantern chambers & pyramid stone caps
  // flanking the asymmetrical Sông Son cave-mouth ledges and the limestone boat-landing walkway!
  const w28PnStone: THREE.BufferGeometry[] = [];
  const w28PnGlow: THREE.BufferGeometry[] = [];
  const w28BollardSpecs: Array<[number, number, number, number]> = [
    [cx - 15.6, 1.45, cz + 14.8, 3.85],
    [cx + 14.8, 1.65, cz + 14.8, 4.05],
    [dockX - 2.2, 0.86, dockZ + 2.0, 3.24],
    [dockX + 5.2, 0.86, dockZ + 2.0, 3.24],
    [dockX - 1.5, 1.96, dockZ + 7.2, 4.36],
    [dockX + 4.5, 1.96, dockZ + 7.2, 4.36]
  ];
  for (const [w28Bx, w28By, w28Bz, w28SkirtH] of w28BollardSpecs) {
    addBox(w28PnStone, 0.46, w28SkirtH, 0.46, w28Bx, w28By - w28SkirtH * 0.5 + 0.12, w28Bz);
    addBox(w28PnStone, 0.30, 0.72, 0.30, w28Bx, w28By + 0.48, w28Bz);
    addBox(w28PnGlow, 0.24, 0.24, 0.24, w28Bx, w28By + 0.96, w28Bz);
    addCone(w28PnStone, 0.36, 0.26, 4, w28Bx, w28By + 1.21, w28Bz, 0, Math.PI * 0.25);
  }
  const w28PnStoneM = new THREE.Mesh(mergeNormalized(w28PnStone), ctx.materials.stone);
  w28PnStoneM.castShadow = false;
  w28PnStoneM.receiveShadow = true;
  const w28PnGlowM = new THREE.Mesh(
    mergeNormalized(w28PnGlow),
    ctx.materials.lanternCore ?? ctx.materials.gold
  );
  w28PnGlowM.castShadow = false;
  group.add(w28PnStoneM, w28PnGlowM);

  tagMotifIds(group, ['HV-NEW-MT-04', 'HV-NEW-MT-05', 'HV-NEW-MB-08', 'HV-NEW-MB-11']);
  ctx.scene.add(group);
  return group;
}

/**
 * 6. Thánh địa Mỹ Sơn (-320, -135): True 1:1 ancient Chăm Pa valley temple group:
 *    24m-tall Tower A1 Kalan + 15m & 11.5m flanking chamBrick towers, weathered sandstone
 *    lintels, central Mandapa pillar ruins & mossy jungle boulders.
 */
/**
 * 7. Tháp Chàm Poshanư (435, 95): Real Hoa Lai trio on coastal headland (y = 20m):
 *    16m Tower A, 12m Tower B, 5m Tower C (chamBrick) on stepped stone podiums.
 */
function buildPoshanuTowers(ctx: VietnamBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'PoshanuTowerComplex';

  const cx = 435;
  const cz = 95;
  const yBase = Math.max(
    ctx.getHeight(cx, cz),
    ctx.getHeight(cx - 12, cz - 12),
    ctx.getHeight(cx + 12, cz - 12),
    ctx.getHeight(cx - 12, cz + 12),
    ctx.getHeight(cx + 12, cz + 12)
  );
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 30.0 });

  const brickParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const boulderParts: THREE.BufferGeometry[] = [];
  const blackStoneParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const blossomParts: THREE.BufferGeometry[] = [];

  // 1. Natural 2-Level Bà Nài Hill Bluff with deep retaining foundation skirt (never sinks or floats on headland!)
  addBox(stoneParts, 28.0, 7.0, 30.0, cx, yBase - 3.15, cz);
  addBox(stoneParts, 17.5, 1.15, 16.0, cx - 0.5, yBase + 0.72, cz + 1.8);
  const podiumY = yBase + 1.28;
  const lowerPodiumY = yBase + 0.12;

  // Short red-brick connecting stairs between lower Tower B bluff and higher Tower A terrace (ref 25)
  for (let s = 0; s < 5; s++) {
    addBox(brickParts, 2.6, 0.24, 0.52, cx - 1.8, lowerPodiumY + 0.12 + s * 0.23, cz - 5.2 + s * 0.45);
  }
  // Approach stone stairway on the West (-X) face leading down to bluff ground
  for (let s = 0; s < 6; s++) {
    addBox(stoneParts, 1.0, 0.36, 5.4, cx - 13.8 - s * 0.85, yBase + 0.88 - s * 0.22, cz);
  }

  // 2. Authentic Hoa Lai Style Trio (16m Tower A on upper mound, 12m Tower B on lower step, 5m Tower C)
  const towers = [
    { ox: -1.2, oz: 0.0, w: 5.6, h: 16.0, tiers: 4, ty: podiumY },
    { ox: -2.4, oz: -8.6, w: 4.4, h: 12.0, tiers: 3, ty: lowerPodiumY },
    { ox: 2.8, oz: 8.2, w: 2.6, h: 5.0, tiers: 2, ty: podiumY }
  ];
  towers.forEach((tw, idx) => {
    const tGeo = createChamTowerGeometry(tw.w, tw.h, tw.tiers, {
      hoaLaiStyle: true,
      skipBuiltInVestibule: idx === 0
    });
    tGeo.rotateY(Math.PI * 0.5);
    tGeo.translate(cx + tw.ox, tw.ty, cz + tw.oz);
    brickParts.push(tGeo);
  });

  // FIX PS-01: Iconic Stepped Corbelled Triangular Arch East Vestibule on Tower A (9 crisp brick steps — ref 87_thap_poshanu_chi_tiet.jpg!)
  const vx = cx + 2.55;
  const vestArch = createSteppedCorbelArchWallGeometry(3.8, 4.35, 3.2, 1.95, 3.55, 9);
  vestArch.rotateY(Math.PI * 0.5);
  vestArch.translate(vx, podiumY, cz);
  brickParts.push(vestArch);
  // Weathered stepped brick gable cap crowning the East vestibule (replaces smooth 4-sided cone!)
  addBox(brickParts, 2.7, 0.48, 3.1, vx - 0.15, podiumY + 4.58, cz);
  addBox(brickParts, 2.1, 0.42, 2.4, vx - 0.25, podiumY + 5.02, cz);
  addBox(brickParts, 1.4, 0.36, 1.65, vx - 0.35, podiumY + 5.40, cz);
  // Black-stone Linga-Yoni + bronze censer + oil lamps + warm interior sanctum PointLight
  addBox(blackStoneParts, 1.35, 0.42, 1.35, vx - 0.2, podiumY + 0.22, cz);
  addCyl(blackStoneParts, 0.22, 0.25, 0.88, 8, vx - 0.2, podiumY + 0.84, cz);
  bronzeParts.push(...createBronzeIncenseTripodParts(vx + 0.72, podiumY, cz, 0.55).bronzeParts);
  // Items 185–188: Crisp 3-tier terracotta-brick East Vestibule approach stairs (ref 87_thap_poshanu_chi_tiet.jpg!),
  // sandstone Nandi offering plinth, heritage low brick perimeter wall & paved coastal approach
  for (let st = 0; st < 3; st++) {
    const stepW = 2.6 + st * 0.44;
    const stepD = 0.56;
    addBox(brickParts, stepD, 0.24, stepW, vx + 1.55 + st * 0.44, podiumY + 0.54 - st * 0.21, cz);
  }
  addBox(stoneParts, 1.35, 0.52, 0.95, vx + 3.45, podiumY + 0.26, cz + 2.35);
  addBox(brickParts, 16.0, 0.85, 0.52, cx - 0.5, yBase + 0.42, cz + 15.0);
  addBox(stoneParts, 10.5, 0.22, 3.2, cx + 8.5, yBase + 0.12, cz);
  const poLight = new THREE.PointLight('#ffb562', 2.4, 14, 1.4);
  poLight.position.set(vx + 0.4, podiumY + 2.1, cz);
  group.add(poLight);

  // Authentic Bà Nài Hill Phan Thiết coastal botanical grove (ref 25_thap_cham_poshanu.jpg & 87_thap_poshanu_chi_tiet.jpg):
  // Replaces smooth Play-Doh mushroom spheres & rock-ball tufts with gnarled quaternion-branched leafAtlas trees
  // (fiery crimson Hoa Phượng flame trees, whitewashed-trunk coastal Cây Sứ frangipani, & coastal banyan/acacia screen)
  const rand = mulberry32(72341);
  const leafParts: THREE.BufferGeometry[] = [];
  const limeTrunkParts: THREE.BufferGeometry[] = [];
  const cactusParts: THREE.BufferGeometry[] = [];
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpDir = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();

  const addLeafSpray = (
    sx: number,
    sy: number,
    sz: number,
    w: number,
    h: number,
    hexColor: string,
    seedYaw: number,
    pitchBias = 0.18
  ) => {
    for (let c = 0; c < 3; c++) {
      const card = new THREE.PlaneGeometry(w, h);
      card.rotateX((rand() - 0.5) * 0.34 + pitchBias);
      card.rotateY(seedYaw + (c * Math.PI) / 3 + (rand() - 0.5) * 0.28);
      card.rotateZ((rand() - 0.5) * 0.22);
      card.translate(sx, sy, sz);
      leafParts.push(colorizeForMerge(card, hexColor));
    }
  };

  const addCoastalTree = (
    tx: number,
    tz: number,
    scale: number,
    kind: 'flame' | 'frangipani' | 'canopy',
    whitewashedBase = false
  ) => {
    const ty = ctx.getHeight(tx, tz) - 0.45;
    const trunkH = (kind === 'frangipani' ? 3.2 : kind === 'flame' ? 5.2 : 7.4) * scale;
    // Round 95: Sink steep Bà Nài headland bluff trunks 4.8m deeper so ZERO coastal trunks float over the sea/slope!
    const rootSink = whitewashedBase ? 0.55 : 4.8;
    const totalTrunkH = trunkH + rootSink;
    const baseR = (kind === 'frangipani' ? 0.20 : 0.34) * scale;
    const topR = baseR * 0.56;
    const leanX = (rand() - 0.5) * 0.55 * scale;
    const leanZ = (rand() - 0.5) * 0.55 * scale;

    if (whitewashedBase) {
      const limeH = Math.min(1.55 * scale, trunkH * 0.42);
      addCyl(limeTrunkParts, baseR * 0.88, baseR * 1.06, limeH, 6, tx, ty + limeH * 0.5, tz);
    }
    const trunk = new THREE.CylinderGeometry(topR, baseR, totalTrunkH, 6);
    tmpDir.set(leanX, trunkH, leanZ).normalize();
    tmpQuat.setFromUnitVectors(upVec, tmpDir);
    trunk.applyQuaternion(tmpQuat);
    trunk.translate(tx + leanX * 0.5, ty + (trunkH - rootSink) * 0.5, tz + leanZ * 0.5);
    barkParts.push(trunk);

    // Round 95: Mid-trunk lush coastal hedgerow foliage screening distant city towers & bridge arches cleanly behind Poshanư!
    if (!whitewashedBase) {
      for (let m = 0; m < 3; m++) {
        const ma = (m / 3) * Math.PI * 2 + rand() * 0.8;
        const mh = ty + trunkH * (0.28 + m * 0.16);
        addLeafSpray(
          tx + Math.cos(ma) * 1.35 * scale,
          mh,
          tz + Math.sin(ma) * 1.35 * scale,
          3.4 * scale,
          2.6 * scale,
          m % 2 === 0 ? '#2b5c28' : '#3a6f30',
          ma,
          0.18
        );
      }
    }

    const crownX = tx + leanX;
    const crownY = ty + trunkH * 0.92;
    const crownZ = tz + leanZ;
    const boughCount = kind === 'canopy' ? 5 : 4;
    const palette =
      kind === 'flame'
        ? ['#d84324', '#e85d2a', '#2e5d29', '#3d7231']
        : kind === 'frangipani'
          ? ['#34632c', '#457636', '#e6dca8', '#2c5425']
          : ['#264f25', '#32632c', '#417534', '#4d7d38'];

    for (let b = 0; b < boughCount; b++) {
      const ba = (b / boughCount) * Math.PI * 2 + rand() * 0.55;
      const bLen = (kind === 'frangipani' ? 2.1 : kind === 'flame' ? 3.6 : 4.2) * scale * (0.82 + rand() * 0.35);
      const bRise = (kind === 'frangipani' ? 1.45 : kind === 'flame' ? 1.85 : 2.6) * scale * (0.85 + rand() * 0.3);
      const bx = Math.cos(ba) * bLen;
      const bz = Math.sin(ba) * bLen;
      const segLen = Math.hypot(bx, bRise, bz);
      const bough = new THREE.CylinderGeometry(topR * 0.34, topR * 0.68, segLen, 5);
      tmpDir.set(bx, bRise, bz).normalize();
      tmpQuat.setFromUnitVectors(upVec, tmpDir);
      bough.applyQuaternion(tmpQuat);
      bough.translate(crownX + bx * 0.5, crownY + bRise * 0.5, crownZ + bz * 0.5);
      barkParts.push(bough);

      // Layered botanical leafAtlas sprays along outer bough & tip
      const tipX = crownX + bx;
      const tipY = crownY + bRise;
      const tipZ = crownZ + bz;
      const sprayW = (kind === 'frangipani' ? 2.2 : kind === 'flame' ? 3.4 : 4.2) * scale;
      const sprayH = sprayW * 0.66;
      addLeafSpray(tipX, tipY + 0.25 * scale, tipZ, sprayW, sprayH, palette[b % palette.length], ba);
      addLeafSpray(
        crownX + bx * 0.62,
        crownY + bRise * 0.72 + 0.35 * scale,
        crownZ + bz * 0.62,
        sprayW * 0.85,
        sprayH * 0.85,
        palette[(b + 2) % palette.length],
        ba + 0.7
      );
    }
    // Sunlit crown crest
    const topW = (kind === 'frangipani' ? 2.6 : kind === 'flame' ? 4.1 : 5.2) * scale;
    addLeafSpray(
      crownX,
      crownY + (kind === 'canopy' ? 2.8 : 1.9) * scale,
      crownZ,
      topW,
      topW * 0.65,
      palette[0],
      rand() * Math.PI
    );
  };

  // Sculpted Phan Thiết coastal granite crags & dry golden grass / coastal fern sprays along Bà Nài Hill slopes
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.35;
    const dist = 16.5 + rand() * 7.5;
    const bx = cx + Math.cos(ang) * dist;
    const bz = cz + Math.sin(ang) * dist;
    // Keep front SE camera approach cone clear of tall clutter
    if (bx > cx + 12 && bz > cz - 7 && bz < cz + 11) continue;
    const by = ctx.getHeight(bx, bz);
    if (i % 2 === 0) {
      const rock = createSculptedRockGeometry(5100 + i * 29, 1.15 + rand() * 0.75, 0.58 + rand() * 0.38, 1.05 + rand() * 0.65, 1);
      rock.translate(bx, by + 0.08, bz);
      boulderParts.push(rock);
    }
    addLeafSpray(
      bx + 0.65,
      by + 0.45,
      bz - 0.55,
      1.35 + rand() * 0.75,
      0.88 + rand() * 0.42,
      i % 3 === 0 ? '#8d8342' : '#4a6932',
      rand() * Math.PI,
      0.06
    );
  }

  // Branched coastal Phan Thiết Xương Rồng (columnar cactus clumps) nestled on sunny headland boulders
  for (const [cxOff, czOff] of [[11.5, 13.8], [-12.5, -12.0], [13.2, -10.5], [-14.2, 9.8]]) {
    const kx = cx + cxOff;
    const kz = cz + czOff;
    const ky = ctx.getHeight(kx, kz);
    for (let stem = 0; stem < 3; stem++) {
      const sa = stem * 2.1 + 0.4;
      const h = 1.05 + (stem === 0 ? 0.55 : stem * 0.18);
      const sx = kx + Math.cos(sa) * (stem === 0 ? 0 : 0.34);
      const sz = kz + Math.sin(sa) * (stem === 0 ? 0 : 0.34);
      const colGeo = new THREE.CylinderGeometry(0.11, 0.14, h, 6);
      colGeo.translate(sx, ky + h * 0.48, sz);
      cactusParts.push(colorizeForMerge(colGeo, stem === 0 ? '#3f6b2e' : '#4d7a36'));
    }
  }

  // 28 Bà Nài Hill coastal grove trees framing the Cham trio & naturally screening distant skyline clutter:
  // - SW/West ridge grove (screens distant Gothic spires on the left with crimson Hoa Phượng & lush coastal banyans)
  // - West/NW ridge grove (lush sunlit green backdrop right behind Tower A & Tower B like ref 87)
  // - North/NE flank grove (screens distant bridge arches on the right while keeping Tower B 100% open)
  const coastalGroveSpecs: Array<[number, number, number, 'flame' | 'frangipani' | 'canopy', boolean]> = [
    // Near courtyard coastal frangipani & flame trees (whitewashed lower trunks matching ref 25!)
    [cx - 6.5, cz + 17.5, 0.98, 'frangipani', true],
    [cx + 4.5, cz + 18.2, 0.94, 'flame', true],
    [cx - 14.5, cz + 15.8, 1.15, 'flame', true],
    [cx - 15.5, cz - 14.8, 1.08, 'frangipani', true],
    [cx + 1.5, cz - 17.8, 1.05, 'flame', true],
    // SW & Left-backdrop tall grove (screening distant white church spires)
    [cx - 21.0, cz + 12.5, 1.58, 'canopy', false],
    [cx - 26.5, cz + 19.5, 1.75, 'canopy', false],
    [cx - 18.5, cz + 25.0, 1.48, 'flame', false],
    [cx - 31.0, cz + 11.0, 1.92, 'canopy', false],
    [cx - 34.0, cz + 21.5, 2.05, 'canopy', false],
    [cx - 24.0, cz + 31.0, 1.65, 'canopy', false],
    [cx - 12.0, cz + 28.5, 1.42, 'canopy', false],
    // Direct West backdrop behind Tower A & Tower B (continuous sunlit Bà Nài hilltop forest line)
    [cx - 19.5, cz + 3.5, 1.46, 'canopy', false],
    [cx - 21.5, cz - 4.8, 1.52, 'canopy', false],
    [cx - 28.5, cz + 1.5, 1.88, 'canopy', false],
    [cx - 29.5, cz - 8.5, 1.84, 'canopy', false],
    [cx - 24.5, cz - 14.5, 1.66, 'flame', false],
    [cx - 34.5, cz - 3.0, 2.02, 'canopy', false],
    // NW & North-right tall grove (screening distant yellow bridge arches & Ngũ Hành Sơn behind Tower B)
    [cx - 18.0, cz - 21.5, 1.62, 'canopy', false],
    [cx - 10.5, cz - 24.5, 1.68, 'canopy', false],
    [cx - 2.5, cz - 25.5, 1.64, 'canopy', false],
    [cx + 6.5, cz - 23.5, 1.54, 'canopy', false],
    [cx - 26.0, cz - 23.0, 1.90, 'canopy', false],
    [cx - 15.0, cz - 30.5, 1.96, 'canopy', false],
    [cx - 4.5, cz - 32.0, 1.92, 'canopy', false],
    [cx + 5.5, cz - 30.5, 1.78, 'flame', false],
    [cx + 14.5, cz - 24.0, 1.52, 'canopy', false],
    // Far-left outer terrace accent (keeps SE camera cone 100% open)
    [cx + 12.0, cz + 21.5, 1.12, 'frangipani', true]
  ];
  for (const [tx, tz, sc, kind, lime] of coastalGroveSpecs) {
    addCoastalTree(tx, tz, sc, kind, lime);
  }

  // Lush low coastal ferns & sun-dappled scrub edging the terraced masonry walls & courtyard corners
  for (let s = 0; s < 26; s++) {
    const t = s / 26;
    const sa = t * Math.PI * 2 + 0.15;
    const sr = 12.8 + (s % 3) * 2.2;
    const sx = cx + Math.cos(sa) * sr;
    const sz = cz + Math.sin(sa) * sr;
    if (sx > cx + 10 && sz > cz - 7 && sz < cz + 11) continue;
    const sy = ctx.getHeight(sx, sz);
    addLeafSpray(
      sx,
      sy + 0.36,
      sz,
      1.15 + (s % 4) * 0.22,
      0.74 + (s % 3) * 0.16,
      s % 4 === 0 ? '#9c8a44' : s % 3 === 0 ? '#3a662e' : '#527836',
      sa,
      0.08
    );
  }

  // P1 Tháp Poshanư Hòa Lai Chăm Motif Upgrades (`MT-074`..`MT-078`): Chăm acanthus band (`HV-C10`) & Apsara bas-relief (`HV-F06`)
  const psMotifMesh = new THREE.Mesh(
    mergeNormalized([
      ...createMotifBandParts('day_la_cham', cx - 4.2, cz + 4.2, cx + 4.2, cz + 4.2, podiumY + 0.35, 0.20, 0.055),
      ...createBasReliefPanelParts(cx - 1.8, podiumY + 0.95, cz + 4.25, 0.85, 1.05, 0, 'apsara'),
      ...createBasReliefPanelParts(cx + 1.8, podiumY + 0.95, cz + 4.25, 0.85, 1.05, 0, 'apsara')
    ]),
    ctx.materials.ochreSand ?? ctx.materials.stone
  );
  psMotifMesh.castShadow = false;
  group.add(psMotifMesh);
  tagMotifIds(group, [
    'HV-C09', 'HV-C10', 'HV-F03', 'HV-F04', 'HV-F06', 'HV-F09', 'HV-F11', 'HV-NEW-MT-08'
  ]);
  const poshanuBrickMat = ctx.materials.chamBrick;
  const brickMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(brickParts), 1.9), poshanuBrickMat);
  brickMesh.castShadow = true;
  brickMesh.receiveShadow = true;

  const stoneMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(stoneParts), 2.4),
    ctx.materials.ochreSand ?? ctx.materials.stone
  );
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;

  const boulderMesh = new THREE.Mesh(mergeNormalized(boulderParts), ctx.materials.granite);
  boulderMesh.castShadow = true;

  const blackStoneMat = ctx.materials.granite;
  const poLeafMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide
    }) ?? ctx.materials.bark;
  const poCactusMat =
    ctx.materialLib?.getOrCreateStandard({ vertexColors: true, roughness: 0.86, metalness: 0.0 }) ??
    ctx.materials.bark;

  const poLeafMesh = new THREE.Mesh(mergeNormalized(leafParts), poLeafMat);
  poLeafMesh.name = 'PoshanuCoastalGroveFoliage';
  poLeafMesh.castShadow = false;
  poLeafMesh.receiveShadow = true;

  const poBarkMesh = new THREE.Mesh(mergeNormalized(barkParts), ctx.materials.bark);
  poBarkMesh.castShadow = false;

  group.add(
    brickMesh,
    stoneMesh,
    boulderMesh,
    new THREE.Mesh(mergeNormalized(blackStoneParts), blackStoneMat),
    new THREE.Mesh(mergeNormalized(bronzeParts), ctx.materials.bronze),
    poBarkMesh,
    poLeafMesh
  );
  if (limeTrunkParts.length > 0) {
    const limeM = new THREE.Mesh(mergeNormalized(limeTrunkParts), ctx.materials.whitePlaster);
    limeM.castShadow = false;
    group.add(limeM);
  }
  if (cactusParts.length > 0) {
    const cacM = new THREE.Mesh(mergeNormalized(cactusParts), poCactusMat);
    cacM.castShadow = false;
    group.add(cacM);
  }
  if (blossomParts.length > 0) {
    const blM = new THREE.Mesh(mergeNormalized(blossomParts), poCactusMat);
    blM.castShadow = false;
    group.add(blM);
  }

  // Wave 2 Upgrades (Items 381–386): Po Sah Inư Katê offering altar, Cham culture pavilion,
  // Lầu Ông Hoàng ruin plinth & sea-view benches, Tam Quan brick pillars, Bàu Trúc jars & cliff walls
  const w2PsBrick: THREE.BufferGeometry[] = [];
  const w2PsStone: THREE.BufferGeometry[] = [];
  const w2PsWood: THREE.BufferGeometry[] = [];
  const w2PsCrim: THREE.BufferGeometry[] = [];
  // 381: Tower A side Katê festival offering altar & crimson brocade drape (off-axis so stepped arch stays clear)
  addBox(w2PsStone, 1.25, 0.68, 1.05, vx + 3.6, podiumY + 0.34, cz - 2.65);
  addBox(w2PsCrim, 1.32, 0.14, 1.12, vx + 3.6, podiumY + 0.72, cz - 2.65);
  // 382: Thatched Nhà Trưng Bày Văn Hóa Chăm display pavilion (cx + 13.5, cz + 8.5) with retaining skirt
  const cpY = Math.max(
    ctx.getHeight(cx + 13.5, cz + 8.5),
    ctx.getHeight(cx + 11.2, cz + 6.8),
    ctx.getHeight(cx + 15.8, cz + 10.2)
  );
  addBox(w2PsStone, 5.0, 3.2, 3.8, cx + 13.5, cpY - 1.6, cz + 8.5);
  addBox(w2PsWood, 4.6, 2.35, 3.4, cx + 13.5, cpY + 1.18, cz + 8.5);
  addCone(w2PsWood, 3.6, 1.45, 4, cx + 13.5, cpY + 3.05, cz + 8.5, 0, Math.PI * 0.25);
  // 383: Lầu Ông Hoàng coastal sandstone ruin plinth & panoramic Mui Ne benches (cx - 13.5, cz + 12.5)
  const lhY = Math.max(
    ctx.getHeight(cx - 13.5, cz + 12.5),
    ctx.getHeight(cx - 16.0, cz + 10.3),
    ctx.getHeight(cx - 11.0, cz + 14.7)
  );
  addBox(w2PsStone, 5.2, 3.6, 4.4, cx - 13.5, lhY - 0.95, cz + 12.5);
  addBox(w2PsStone, 1.85, 0.45, 0.55, cx - 13.5, lhY + 1.05, cz + 14.0);
  // 384–386: Widened carved brick Cổng Tam Quan pillars framing the East ceremonial terrace cleanly
  for (const s of [-1, 1]) {
    const pilY = ctx.getHeight(cx + 14.2, cz + s * 5.6);
    addBox(w2PsBrick, 0.76, 3.2, 0.76, cx + 14.2, pilY + 1.15, cz + s * 5.6);
    addCone(w2PsBrick, 0.56, 0.62, 4, cx + 14.2, pilY + 3.05, cz + s * 5.6, 0, Math.PI * 0.25);
  }
  addCyl(w2PsBrick, 0.24, 0.18, 0.55, 6, cx + 4.5, yBase + 0.28, cz - 8.5);
  addBox(w2PsStone, 12.0, 0.72, 0.55, cx - 12.0, yBase + 0.36, cz - 14.5);

  // Round 1 Focal Polish: Hoa Lai sandstone corner flame acroteria (*tai lửa Chăm*) on Tower A & Tower B,
  // West approach ceremonial Makara balustrades, and Katê Sacred Fire-Altar Pavilion (*Nhà Lễ Katê*)
  for (const tw of [
    { ox: -1.2, oz: 0.0, halfW: 2.35, baseY: podiumY + 8.6, tiers: 3 },
    { ox: -2.4, oz: -8.6, halfW: 1.85, baseY: lowerPodiumY + 6.4, tiers: 2 }
  ]) {
    for (let t = 0; t < tw.tiers; t++) {
      const r = tw.halfW * (1.0 - t * 0.22);
      const ay = tw.baseY + t * 2.15;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addCone(w2PsStone, 0.34, 0.92, 4, cx + tw.ox + sx * r, ay, cz + tw.oz + sz * r, 0, Math.PI * 0.25);
        }
      }
    }
  }
  // West approach sandstone colonnade & Makara stair balustrades framing Bà Nài Hill ascent
  for (const side of [-1, 1]) {
    const bz = cz + side * 3.05;
    addBox(w2PsStone, 6.2, 0.68, 0.42, cx - 16.4, yBase + 0.45, bz);
    for (let p = 0; p < 3; p++) {
      const px = cx - 14.2 - p * 2.15;
      const py = ctx.getHeight(px, bz);
      addBox(w2PsBrick, 0.52, 2.25, 0.52, px, py + 1.12, bz);
      addCone(w2PsStone, 0.38, 0.56, 4, px, py + 2.52, bz, 0, Math.PI * 0.25);
    }
  }
  // Sacred Katê Open-Air Fire-Altar Pavilion (*Nhà Lễ Katê*) offset to NE ceremonial terrace
  // so Tower B (12m) stands 100% unobstructed alongside Tower A & Tower C!
  const kateX = vx + 9.2;
  const kateZ = cz - 13.6;
  const kateY = Math.max(lowerPodiumY - 0.15, ctx.getHeight(kateX, kateZ));
  addBox(w2PsStone, 4.6, 2.4, 4.6, kateX, kateY - 0.65, kateZ);
  for (const sx of [-1.75, 1.75]) {
    for (const sz of [-1.75, 1.75]) {
      addBox(w2PsBrick, 0.42, 3.1, 0.42, kateX + sx, kateY + 2.05, kateZ + sz);
    }
  }
  addBox(w2PsBrick, 4.8, 0.38, 4.8, kateX, kateY + 3.72, kateZ);
  addCone(w2PsBrick, 3.35, 1.65, 4, kateX, kateY + 4.72, kateZ, 0, Math.PI * 0.25);
  addBox(w2PsStone, 1.55, 0.85, 0.95, kateX, kateY + 0.98, kateZ);
  addBox(w2PsCrim, 1.62, 0.14, 1.02, kateX, kateY + 1.46, kateZ);

  const w2PsBrickM = new THREE.Mesh(mergeNormalized(w2PsBrick), poshanuBrickMat);
  w2PsBrickM.castShadow = false;
  const w2PsStoneM = new THREE.Mesh(mergeNormalized(w2PsStone), ctx.materials.ochreSand ?? ctx.materials.stone);
  w2PsStoneM.castShadow = false;
  const w2PsWoodM = new THREE.Mesh(mergeNormalized(w2PsWood), ctx.materials.darkWood);
  w2PsWoodM.castShadow = false;
  const w2PsCrimM = new THREE.Mesh(mergeNormalized(w2PsCrim), ctx.materials.crimsonLacquer);
  w2PsCrimM.castShadow = false;
  group.add(w2PsBrickM, w2PsStoneM, w2PsWoodM, w2PsCrimM);

  // Wave 3 Upgrades (Items 761–768): Po Sah Inư Hòa Lai sandstone lintel, Tower B/C steps, Katê Cây Nêu poles,
  // Bàu Trúc pottery display, Lầu Ông Hoàng ruin wall, Bà Nài Hill trail stairs, Xương Rồng rockery & Tam Quan paving
  const w3PsBrick: THREE.BufferGeometry[] = [];
  const w3PsStone: THREE.BufferGeometry[] = [];
  const w3PsWood: THREE.BufferGeometry[] = [];
  const w3PsCrim: THREE.BufferGeometry[] = [];
  // 761–763: Tower B/C approach steps & Katê festival Cây Nêu banner poles framing outer flanks cleanly
  addBox(w3PsStone, 1.45, 0.42, 1.85, cx - 2.5, podiumY + 0.21, cz - 6.8);
  for (const s of [-1, 1]) {
    addCyl(w3PsWood, 0.05, 0.07, 4.6, 5, vx + 5.6, podiumY + 2.25, cz + s * 10.6);
    addBox(w3PsCrim, 0.14, 1.15, 0.42, vx + 5.6, podiumY + 3.85, cz + s * 10.6);
  }
  // 764–768: Bàu Trúc pottery stand, Lầu Ông Hoàng ruin corner wall, Bà Nài trail steps, Xương Rồng rockery & Tam Quan entry paving
  addBox(w3PsWood, 1.65, 0.78, 0.85, cx + 10.2, cpY + 0.40, cz + 8.5);
  addCyl(w3PsBrick, 0.22, 0.16, 0.48, 6, cx + 10.2, cpY + 1.02, cz + 8.5);
  addBox(w3PsStone, 2.8, 2.1, 0.55, cx - 13.5, lhY + 1.85, cz + 10.6);
  addBox(w3PsStone, 2.4, 0.32, 4.8, cx + 14.0, yBase + 0.16, cz);
  addBox(w3PsStone, 1.85, 0.65, 1.65, cx - 7.5, yBase + 0.32, cz + 10.5);
  addBox(w3PsStone, 0.72, 1.35, 0.32, cx + 15.8, yBase + 0.68, cz + 3.2);
  const w3PsBrickM = new THREE.Mesh(mergeNormalized(w3PsBrick), poshanuBrickMat);
  w3PsBrickM.castShadow = false;
  const w3PsStoneM = new THREE.Mesh(mergeNormalized(w3PsStone), ctx.materials.ochreSand ?? ctx.materials.stone);
  w3PsStoneM.castShadow = false;
  const w3PsWoodM = new THREE.Mesh(mergeNormalized(w3PsWood), ctx.materials.darkWood);
  w3PsWoodM.castShadow = false;
  const w3PsCrimM = new THREE.Mesh(mergeNormalized(w3PsCrim), ctx.materials.crimsonLacquer);
  w3PsCrimM.castShadow = false;
  group.add(w3PsBrickM, w3PsStoneM, w3PsWoodM, w3PsCrimM);

  // Wave 4 Upgrades (Items 1161–1166): Katê Festival Stage Terrace, Lầu Ông Hoàng brick archway,
  // Tower B/C offering tables, coastal lookout bench & Bàu Trúc pottery shelter
  const w4PsBrick: THREE.BufferGeometry[] = [];
  const w4PsStone: THREE.BufferGeometry[] = [];
  const w4PsWood: THREE.BufferGeometry[] = [];
  const w4PsCrim: THREE.BufferGeometry[] = [];
  const katX = cx + 16.5;
  const katZ = cz - 11.5;
  const katY = Math.max(ctx.getHeight(katX, katZ), ctx.getHeight(katX - 3.2, katZ - 2.6), ctx.getHeight(katX + 3.2, katZ + 2.6));
  addBox(w4PsStone, 6.8, 4.8, 5.6, katX, katY - 2.2, katZ);
  addBox(w4PsWood, 5.4, 0.20, 4.2, katX, katY + 3.05, katZ);
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(w4PsWood, 0.08, 0.10, 3.05, 5, katX + ox, katY + 1.55, katZ + oz);
    }
  }
  addBox(w4PsCrim, 2.2, 0.78, 0.65, katX, katY + 0.55, katZ);
  // 1163–1166: Lầu Ông Hoàng brick archway, Tower B/C tables & Bàu Trúc 4-post craft shelter
  addBox(w4PsBrick, 0.65, 2.8, 3.2, cx - 15.8, lhY + 2.2, cz + 12.5);
  addBox(w4PsStone, 1.25, 0.65, 0.95, cx + 0.8, lowerPodiumY + 0.35, cz - 8.6);
  addBox(w4PsWood, 3.6, 0.18, 3.0, cx + 13.5, cpY + 2.75, cz + 13.5);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.2, 1.2]) {
      addCyl(w4PsWood, 0.07, 0.08, 2.75, 5, cx + 13.5 + ox, cpY + 1.38, cz + 13.5 + oz);
    }
  }
  const w4PsBrickM = new THREE.Mesh(mergeNormalized(w4PsBrick), poshanuBrickMat);
  w4PsBrickM.castShadow = false;
  const w4PsStoneM = new THREE.Mesh(mergeNormalized(w4PsStone), ctx.materials.ochreSand ?? ctx.materials.stone);
  w4PsStoneM.castShadow = false;
  const w4PsWoodM = new THREE.Mesh(mergeNormalized(w4PsWood), ctx.materials.darkWood);
  w4PsWoodM.castShadow = false;
  const w4PsCrimM = new THREE.Mesh(mergeNormalized(w4PsCrim), ctx.materials.crimsonLacquer);
  w4PsCrimM.castShadow = false;
  group.add(w4PsBrickM, w4PsStoneM, w4PsWoodM, w4PsCrimM);

  // Wave 5 Upgrades (Items 1566–1575): Poshanư Coastal Headland Overlook Terrace,
  // Cham brick parapet, 4-post sun-shelter, Tower A lotus altar & Katê drum rack
  const w5PsBrick: THREE.BufferGeometry[] = [];
  const w5PsStone: THREE.BufferGeometry[] = [];
  const w5PsWood: THREE.BufferGeometry[] = [];
  const w5PsCrim: THREE.BufferGeometry[] = [];
  const coX = cx - 12.0;
  const coZ = cz - 14.5;
  const coY = Math.max(ctx.getHeight(coX, coZ), ctx.getHeight(coX - 3.6, coZ - 3.0), ctx.getHeight(coX + 3.6, coZ + 3.0));
  addBox(w5PsStone, 7.6, 6.8, 6.4, coX, coY - 3.25, coZ);
  addBox(w5PsBrick, 7.4, 0.85, 0.42, coX, coY + 0.55, coZ - 2.95);
  addBox(w5PsWood, 3.8, 0.20, 3.2, coX + 1.4, coY + 2.95, coZ + 0.6);
  for (const ox of [-0.3, 3.1]) {
    for (const oz of [-0.8, 2.0]) {
      addCyl(w5PsWood, 0.08, 0.10, 2.95, 5, coX + ox, coY + 1.48, coZ + oz);
    }
  }
  addBox(w5PsWood, 2.2, 0.46, 0.55, coX + 1.4, coY + 0.42, coZ + 0.6);
  addCyl(w5PsStone, 0.45, 0.52, 0.95, 6, coX - 2.2, coY + 0.62, coZ - 1.2);
  // 1570–1575: Tower A lotus altar, Bàu Trúc amphora pedestals, Lầu Ông Hoàng steps, Katê drum rack & plaque
  addBox(w5PsStone, 1.45, 0.72, 1.15, cx + 6.2, lowerPodiumY + 0.38, cz);
  addCyl(w5PsBrick, 0.28, 0.22, 0.68, 6, cx + 11.2, cpY + 0.42, cz + 13.5);
  addCyl(w5PsBrick, 0.28, 0.22, 0.68, 6, cx + 15.8, cpY + 0.42, cz + 13.5);
  addBox(w5PsStone, 2.4, 0.45, 3.6, cx - 13.5, lhY + 0.25, cz + 12.5);
  addCyl(w5PsCrim, 0.34, 0.34, 0.52, 6, katX + 2.2, katY + 0.72, katZ + 1.6, 0, 0, Math.PI * 0.5);
  addBox(w5PsStone, 1.05, 1.55, 0.36, cx + 11.5, lowerPodiumY + 0.78, cz - 6.2);
  const w5PsBrickM = new THREE.Mesh(mergeNormalized(w5PsBrick), poshanuBrickMat);
  w5PsBrickM.castShadow = false;
  const w5PsStoneM = new THREE.Mesh(mergeNormalized(w5PsStone), ctx.materials.ochreSand ?? ctx.materials.stone);
  w5PsStoneM.castShadow = false;
  const w5PsWoodM = new THREE.Mesh(mergeNormalized(w5PsWood), ctx.materials.darkWood);
  w5PsWoodM.castShadow = false;
  const w5PsCrimM = new THREE.Mesh(mergeNormalized(w5PsCrim), ctx.materials.crimsonLacquer);
  w5PsCrimM.castShadow = false;
  group.add(w5PsBrickM, w5PsStoneM, w5PsWoodM, w5PsCrimM);

  ctx.scene.add(group);
  return group;
}

/**
 * 8. Thung lũng Tình Yêu / Đồi Langbiang (-375, 165): Real scale pine summit ridge (y = 34m)
 *    with 9.5m tall timber overlook gazebo pavilion, stone lookout terrace (clear East entrance),
 *    hydrangea/cosmos flowerbeds & 16m-tall highland pines.
 */
function buildDaLatLangbiang(ctx: VietnamBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'DaLatLangbiangComplex';

  const cx = -375;
  const cz = 165;
  const yBase = ctx.getHeight(cx, cz); // 34.0m
  ctx.exclusionCircles.push(
    { x: cx, z: cz, r: 58.0 },
    { x: cx + 28, z: cz + 18, r: 22.0 },
    { x: cx - 34, z: cz - 14, r: 20.0 },
    { x: cx + 4, z: cz + 38, r: 22.0 }
  );

  const stoneParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const lanternParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const pineParts: THREE.BufferGeometry[] = [];
  const flowerParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];

  // 1. Stone Lookout Terrace (r = 14.5m, grounded deeply) + Connected Overlook Balustrade (clear East corridor!)
  addCyl(stoneParts, 14.2, 15.2, 2.2, 28, cx, yBase - 0.65, cz);
  const terraceY = yBase + 0.45;
  let prevPx: number | null = null;
  let prevPz: number | null = null;
  for (let i = -7; i <= 7; i++) {
    const ang = Math.PI * 0.22 + ((i + 7) / 14) * Math.PI * 1.56;
    const px = cx + Math.cos(ang) * 13.5;
    const pz = cz + Math.sin(ang) * 13.5;
    addBox(stoneParts, 0.55, 1.15, 0.55, px, terraceY + 0.58, pz, -ang);
    if (prevPx !== null && prevPz !== null) {
      stoneParts.push(...createPiercedBalustradeParts(prevPx, prevPz, px, pz, terraceY, 0.96, 'lotus_stone'));
    }
    prevPx = px;
    prevPz = pz;
  }

  // 2. 9.5m-tall Timber Overlook Gazebo Pavilion with Curved Upturned Hexagonal Roofs
  addCyl(stoneParts, 5.8, 6.2, 0.55, 8, cx, terraceY + 0.275, cz);
  const pavY = terraceY + 0.55;
  const postR = 4.6;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const px = cx + Math.cos(ang) * postR;
    const pz = cz + Math.sin(ang) * postR;
    addCyl(woodParts, 0.18, 0.22, 4.95, 8, px, pavY + 2.325, pz);
    if (i > 0 && i < 5) {
      const nAng = ((i + 1) / 6) * Math.PI * 2;
      const mx = cx + (Math.cos(ang) + Math.cos(nAng)) * 0.5 * postR;
      const mz = cz + (Math.sin(ang) + Math.sin(nAng)) * 0.5 * postR;
      addBox(woodParts, 4.4, 0.22, 0.24, mx, pavY + 1.15, mz, -ang - Math.PI / 6);
      addBox(woodParts, 4.4, 0.18, 0.65, mx, pavY + 0.58, mz, -ang - Math.PI / 6);
    }
  }
  const gazeboRoof1 = createHexCurvedRoofGeometry(6.8, 2.8, 0.35);
  gazeboRoof1.translate(cx, pavY + 4.75, cz);
  roofParts.push(gazeboRoof1);

  const gazeboRoof2 = createHexCurvedRoofGeometry(4.2, 2.6, 0.32);
  gazeboRoof2.translate(cx, pavY + 6.65, cz);
  roofParts.push(gazeboRoof2);

  addCyl(woodParts, 0.12, 0.22, 0.75, 6, cx, pavY + 9.35, cz);
  // FIX DL-03: Keep Langbiang timber lookout pavilion authentic without ahistorical Hội An silk lantern (ref 26)!

  // 2b. Sculpted Embracing K'Lang & H'Biang Lovers Statue + Freestanding 3D White "LANGBIANG" Hillside Letters + Trapezoidal Heritage Pedestal + 2 UAZ-469 Jeeps + Đa Thiện Lake & Swan Boats
  const statX = cx - 6.5;
  const statZ = cz - 5.5;
  addBatteredBox(stoneParts, 2.3, 2.7, 2.3, 2.7, 1.4, statX, terraceY + 0.7, statZ);
  // K'Lang (left, taller) & H'Biang (right, leaning inward in embrace)
  addCyl(bronzeParts, 0.24, 0.44, 1.38, 10, statX - 0.30, terraceY + 2.09, statZ, 0, 0, -0.08);
  addCyl(bronzeParts, 0.28, 0.22, 0.96, 10, statX - 0.24, terraceY + 3.22, statZ, 0, 0, -0.10);
  addCyl(bronzeParts, 0.22, 0.48, 1.30, 10, statX + 0.30, terraceY + 2.05, statZ, 0, 0, 0.08);
  addCyl(bronzeParts, 0.24, 0.20, 0.88, 10, statX + 0.22, terraceY + 3.10, statZ, 0, 0, 0.12);
  bronzeParts.push(new THREE.SphereGeometry(0.24, 8, 6).translate(statX - 0.16, terraceY + 3.90, statZ + 0.04));
  bronzeParts.push(new THREE.SphereGeometry(0.22, 8, 6).translate(statX + 0.16, terraceY + 3.74, statZ - 0.02));
  // Embracing arms wrapping across both figures
  addCyl(bronzeParts, 0.08, 0.09, 0.78, 7, statX, terraceY + 3.32, statZ + 0.18, 0.25, 0, Math.PI * 0.46);
  addCyl(bronzeParts, 0.07, 0.08, 0.74, 7, statX, terraceY + 3.18, statZ - 0.16, -0.25, 0, -Math.PI * 0.44);

  // Iconic Freestanding 3D White Hillside Letters "LANGBIANG" (with tall mountain-peak triangles for the two 'A's & pink cherry-blossom dot on 'I') + Trapezoidal National Heritage Rubble Pedestal
  const whiteLetterParts: THREE.BufferGeometry[] = [];
  const letterBaseX = cx + 11.2;
  const letterBaseZ = cz - 9.4;
  const letterBaseY = ctx.getHeight(letterBaseX, letterBaseZ) + 0.15;
  // Trapezoidal dark stone pedestal with blue heritage plaque
  addBatteredBox(stoneParts, 3.6, 4.4, 0.85, 1.25, 1.35, letterBaseX - 3.6, letterBaseY + 0.65, letterBaseZ + 1.5, -0.25);
  const heritagePlaque = createSignagePlaqueMesh(
    { text: 'DI TÍCH QUỐC GIA', subText: 'THẮNG CẢNH LANGBIANG', width: 2.8, height: 0.72, style: 'blue_plaque' },
    ctx
  );
  heritagePlaque.rotation.y = 0.25;
  heritagePlaque.position.set(letterBaseX - 3.45, letterBaseY + 0.72, letterBaseZ + 2.02);
  group.add(heritagePlaque);

  const letterGlyphs = ['L', 'A', 'N', 'G', 'B', 'I', 'A', 'N', 'G'];
  for (let li = 0; li < letterGlyphs.length; li++) {
    const ch = letterGlyphs[li];
    const lx = letterBaseX + (li - 4) * 1.15;
    const lz = letterBaseZ + (li - 4) * 0.28;
    const ly = ctx.getHeight(lx, lz) + 0.18;
    addBox(stoneParts, 0.96, 0.28, 0.56, lx, ly + 0.14, lz, -0.24);
    if (ch === 'A') {
      // Iconic tall pointed mountain-peak triangle 'A' reaching higher than other letters (ref 26)
      addBox(whiteLetterParts, 0.24, 2.65, 0.30, lx - 0.26, ly + 1.48, lz - 0.06, -0.24, 0, -0.21);
      addBox(whiteLetterParts, 0.24, 2.65, 0.30, lx + 0.26, ly + 1.48, lz + 0.06, -0.24, 0, 0.21);
      addBox(whiteLetterParts, 0.24, 0.26, 0.30, lx, ly + 2.72, lz, -0.24);
      addBox(whiteLetterParts, 0.62, 0.22, 0.30, lx, ly + 1.12, lz, -0.24);
    } else if (ch === 'I') {
      addBox(whiteLetterParts, 0.24, 1.48, 0.28, lx, ly + 1.02, lz, -0.24);
      // 5-petal pink Mai Anh Đào cherry blossom crowning the 'I'
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const pet = new THREE.SphereGeometry(0.12, 6, 5);
        pet.translate(lx + Math.cos(pa) * 0.14, ly + 2.04 + Math.sin(pa) * 0.14, lz);
        flowerParts.push(colorizeForMerge(pet, '#f78fb3'));
      }
    } else if (ch === 'L') {
      addBox(whiteLetterParts, 0.22, 1.68, 0.28, lx - 0.24, ly + 1.12, lz - 0.06, -0.24);
      addBox(whiteLetterParts, 0.68, 0.22, 0.28, lx, ly + 0.39, lz, -0.24);
    } else if (ch === 'N') {
      // Clean open 'N': twin verticals + single diagonal stroke (no top/bottom box closure!)
      addBox(whiteLetterParts, 0.20, 1.68, 0.28, lx - 0.28, ly + 1.12, lz - 0.06, -0.24);
      addBox(whiteLetterParts, 0.20, 1.68, 0.28, lx + 0.28, ly + 1.12, lz + 0.06, -0.24);
      addBox(whiteLetterParts, 0.19, 1.78, 0.26, lx, ly + 1.12, lz, -0.24, 0, 0.34);
    } else if (ch === 'G') {
      // Clean open 'G': left stem + top/bottom bars + lower-right half stem + inward spur (no upper-right wall!)
      addBox(whiteLetterParts, 0.20, 1.68, 0.28, lx - 0.28, ly + 1.12, lz - 0.06, -0.24);
      addBox(whiteLetterParts, 0.68, 0.20, 0.28, lx, ly + 1.86, lz, -0.24);
      addBox(whiteLetterParts, 0.68, 0.20, 0.28, lx, ly + 0.39, lz, -0.24);
      addBox(whiteLetterParts, 0.20, 0.84, 0.28, lx + 0.28, ly + 0.72, lz + 0.06, -0.24);
      addBox(whiteLetterParts, 0.36, 0.18, 0.28, lx + 0.16, ly + 1.06, lz + 0.04, -0.24);
    } else {
      // Sculpted 'B': straight left stem + top/mid/bottom bars + twin distinct upper/lower right bowls
      addBox(whiteLetterParts, 0.22, 1.68, 0.28, lx - 0.28, ly + 1.12, lz - 0.06, -0.24);
      addBox(whiteLetterParts, 0.62, 0.20, 0.28, lx - 0.02, ly + 1.86, lz, -0.24);
      addBox(whiteLetterParts, 0.58, 0.18, 0.28, lx - 0.02, ly + 1.14, lz, -0.24);
      addBox(whiteLetterParts, 0.66, 0.20, 0.28, lx, ly + 0.39, lz, -0.24);
      addBox(whiteLetterParts, 0.20, 0.66, 0.28, lx + 0.22, ly + 1.50, lz + 0.05, -0.24);
      addBox(whiteLetterParts, 0.20, 0.68, 0.28, lx + 0.26, ly + 0.76, lz + 0.06, -0.24);
    }
  }

  // "LANGBIANG 1.929m" Welcome Archway on East entrance
  for (const sz of [-2.4, 2.4]) {
    addCyl(woodParts, 0.14, 0.16, 3.95, 7, cx + 13.8, terraceY + 1.825, cz + sz);
  }
  const lbSign = createSignagePlaqueMesh(
    { text: 'LANGBIANG 1.929m', subText: 'ĐÀ LẠT — THUNG LŨNG TÌNH YÊU', width: 5.2, height: 1.0, style: 'market' },
    ctx
  );
  lbSign.rotation.y = Math.PI * 0.5;
  lbSign.position.set(cx + 13.8, terraceY + 3.75, cz);
  group.add(lbSign);

  // 2 Authentic Emerald-Teal Langbiang UAZ-469 Summit Jeeps (with Spare Tire, Roll-Cage & Hood Grille)
  const jeepBodyParts: THREE.BufferGeometry[] = [];
  const jeepDarkParts: THREE.BufferGeometry[] = [];
  for (const [jx, jz, jyaw] of [
    [cx + 16.5, cz - 8.5, -0.45],
    [cx + 15.5, cz + 9.2, 0.38]
  ]) {
    const jy = Math.max(
      ctx.getHeight(jx, jz),
      ctx.getHeight(jx - 1.6, jz - 1.6),
      ctx.getHeight(jx + 1.6, jz + 1.6)
    ) + 0.14;
    const j = createUAZ469JeepParts(jx, jy, jz, jyaw);
    jeepBodyParts.push(...j.bodyParts);
    jeepDarkParts.push(...j.darkParts);
    whiteLetterParts.push(...j.lightParts);
  }
  const jeepMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#107c64', roughness: 0.45, metalness: 0.25 }) ??
    ctx.materials.bronze;
  group.add(
    new THREE.Mesh(mergeNormalized(jeepBodyParts), jeepMat),
    new THREE.Mesh(mergeNormalized(jeepDarkParts), ctx.materials.darkVoid)
  );

  // 3 Floral Heart Archways + Đa Thiện Mini-Lake (16×12m) with 2 Sculpted White Swan Pedal Boats
  for (const [hx, hz, hyaw] of [
    [cx + 9.5, cz - 6.8, 0.5],
    [cx + 9.5, cz + 6.8, -0.5],
    [cx - 16.0, cz + 9.5, 0.8]
  ]) {
    const hy = ctx.getHeight(hx, hz);
    const hArch = createHeartGeometry(2.1, 0.24);
    hArch.rotateY(hyaw);
    hArch.translate(hx, hy + 2.1, hz);
    flowerParts.push(colorizeForMerge(hArch, '#e84393'));
  }
  const lakeX = cx - 22.0;
  const lakeZ = cz + 14.0;
  const lakeY = ctx.getHeight(lakeX, lakeZ);
  const lakeRim = new THREE.TorusGeometry(7.2, 0.55, 5, 14);
  lakeRim.rotateX(Math.PI * 0.5);
  lakeRim.scale(1.15, 1.0, 0.85);
  lakeRim.translate(lakeX, lakeY + 0.18, lakeZ);
  stoneParts.push(lakeRim);
  const lakeWater = new THREE.CircleGeometry(7.0, 14);
  lakeWater.rotateX(-Math.PI * 0.5);
  lakeWater.scale(1.15, 1.0, 0.85);
  lakeWater.translate(lakeX, lakeY + 0.24, lakeZ);
  const lakeWaterMat = ctx.huePack?.moatReflectiveWaterMat ?? ctx.materials.granite;
  const swanMat = ctx.materials.whiteMarble ?? ctx.materials.whitePlaster;
  const swanParts: THREE.BufferGeometry[] = [...whiteLetterParts];
  for (const [sx, sz] of [
    [lakeX - 2.2, lakeZ - 1.0],
    [lakeX + 2.0, lakeZ + 1.2]
  ]) {
    const hull = new THREE.SphereGeometry(0.65, 8, 6);
    hull.scale(0.85, 0.55, 1.45);
    hull.translate(sx, lakeY + 0.42, sz);
    const neck = new THREE.CylinderGeometry(0.08, 0.12, 0.85, 6);
    neck.rotateX(0.32);
    neck.translate(sx, lakeY + 0.92, sz + 0.65);
    const head = new THREE.SphereGeometry(0.13, 7, 6);
    head.translate(sx, lakeY + 1.32, sz + 0.82);
    const beak = new THREE.ConeGeometry(0.06, 0.24, 5);
    beak.rotateX(Math.PI * 0.58);
    beak.translate(sx, lakeY + 1.30, sz + 0.98);
    flowerParts.push(colorizeForMerge(beak, '#f39c12'));
    for (const side of [-1, 1]) {
      const wing = new THREE.SphereGeometry(0.45, 7, 5);
      wing.scale(0.28, 0.52, 1.25);
      wing.translate(sx + side * 0.48, lakeY + 0.62, sz - 0.05);
      swanParts.push(wing);
    }
    swanParts.push(hull, neck, head);
  }
  group.add(
    new THREE.Mesh(lakeWater, lakeWaterMat),
    new THREE.Mesh(mergeNormalized(swanParts), swanMat)
  );

  // 3 & 4. Botanical Đà Lạt Highland Pine Forest (*Rừng Thông Ba Lá — Pinus kesiya*),
  //        Slender Langbiang Ridge Cypresses (*Cây Tùng*), Pink *Mai Anh Đào* Cherry Blossoms,
  //        & Terraced Hydrangea (*Cẩm Tú Cầu*) / Golden *Hoa Dã Quỳ* Wildflower Sprays (ref 26 & 88!)
  //        Completely replaces solid-green pancake umbrella pines, sharp cone trees & pastel Easter-egg spheres!
  const rand = mulberry32(99123);
  const dlLeafParts: THREE.BufferGeometry[] = [];
  const dlUp = new THREE.Vector3(0, 1, 0);
  const dlDir = new THREE.Vector3();
  const dlQuat = new THREE.Quaternion();

  const addDlLeafSpray = (
    sx: number,
    sy: number,
    sz: number,
    w: number,
    h: number,
    hex: string,
    yaw: number,
    pitch = 0.20
  ) => {
    for (let k = 0; k < 3; k++) {
      const card = new THREE.PlaneGeometry(w, h);
      card.rotateX((rand() - 0.5) * 0.28 + pitch);
      card.rotateY(yaw + (k * Math.PI) / 3 + (rand() - 0.5) * 0.24);
      card.rotateZ((rand() - 0.5) * 0.18);
      card.translate(sx, sy, sz);
      dlLeafParts.push(colorizeForMerge(card, hex));
    }
  };

  const addDaLatPineOrCherry = (
    px: number,
    pz: number,
    sc: number,
    kind: 'pine' | 'cherry' | 'cypress'
  ) => {
    const py = ctx.getHeight(px, pz) - 0.85;
    if (kind === 'cypress') {
      // Slender tapering highland Langbiang ridge cypress (*cây tùng* lining the hillside below LANGBIANG letters — ref 26!)
      const h = 4.6 * sc;
      addCyl(barkParts, 0.06 * sc, 0.13 * sc, h * 0.72, 5, px, py + h * 0.36, pz);
      for (let t = 0; t < 4; t++) {
        const tf = t / 3;
        const cw = THREE.MathUtils.lerp(1.45, 0.52, tf) * sc;
        addDlLeafSpray(
          px,
          py + h * (0.28 + tf * 0.68),
          pz,
          cw,
          h * 0.36,
          t % 2 === 0 ? '#1f4f26' : '#2d6630',
          t * 0.85 + rand(),
          0.08
        );
      }
      return;
    }

    const trunkH = (kind === 'cherry' ? 5.2 : 11.4) * sc;
    const baseR = (kind === 'cherry' ? 0.22 : 0.34) * sc;
    const leanX = (rand() - 0.5) * 0.75 * sc;
    const leanZ = (rand() - 0.5) * 0.75 * sc;
    const trunk = new THREE.CylinderGeometry(baseR * 0.44, baseR, trunkH, 6);
    dlDir.set(leanX, trunkH, leanZ).normalize();
    dlQuat.setFromUnitVectors(dlUp, dlDir);
    trunk.applyQuaternion(dlQuat);
    trunk.translate(px + leanX * 0.5, py + trunkH * 0.5, pz + leanZ * 0.5);
    barkParts.push(trunk);

    if (kind === 'cherry') {
      // Romantic Đà Lạt *Mai Anh Đào* pink cherry blossom tree with spreading gnarled boughs
      const crownX = px + leanX;
      const crownY = py + trunkH * 0.90;
      const crownZ = pz + leanZ;
      const blossomPalette = ['#f28fb1', '#f7adc6', '#e8789e', '#3c6e35'];
      for (let b = 0; b < 4; b++) {
        const ba = (b / 4) * Math.PI * 2 + rand() * 0.5;
        const bLen = (2.6 + rand() * 0.85) * sc;
        const bRise = (1.55 + rand() * 0.55) * sc;
        const bx = Math.cos(ba) * bLen;
        const bz = Math.sin(ba) * bLen;
        const bSeg = new THREE.CylinderGeometry(baseR * 0.24, baseR * 0.50, Math.hypot(bx, bRise, bz), 5);
        dlDir.set(bx, bRise, bz).normalize();
        dlQuat.setFromUnitVectors(dlUp, dlDir);
        bSeg.applyQuaternion(dlQuat);
        bSeg.translate(crownX + bx * 0.5, crownY + bRise * 0.5, crownZ + bz * 0.5);
        barkParts.push(bSeg);
        addDlLeafSpray(crownX + bx, crownY + bRise, crownZ + bz, 3.1 * sc, 2.0 * sc, blossomPalette[b % 3], ba);
        addDlLeafSpray(
          crownX + bx * 0.58,
          crownY + bRise * 0.72,
          crownZ + bz * 0.58,
          2.2 * sc,
          1.45 * sc,
          blossomPalette[(b + 1) % blossomPalette.length],
          ba + 0.7
        );
      }
      addDlLeafSpray(crownX, crownY + 2.05 * sc, crownZ, 3.6 * sc, 2.2 * sc, '#f59cb8', rand() * Math.PI);
    } else {
      // Towering Đà Lạt *Thông Ba Lá* (Pinus kesiya): 5 layered broad fanning needle tiers
      const pinePalette = ['#1d4a26', '#265c2e', '#306d35', '#3b793b'];
      for (let tier = 0; tier < 5; tier++) {
        const tf = tier / 4;
        const ty = py + trunkH * (0.48 + tf * 0.56);
        const rad = THREE.MathUtils.lerp(3.6, 1.15, tf) * sc;
        const sprays = tier < 4 ? 4 : 2;
        for (let s = 0; s < sprays; s++) {
          const sa = (s / sprays) * Math.PI * 2 + tier * 0.72 + rand() * 0.28;
          const sx = px + leanX * (0.48 + tf * 0.52) + Math.cos(sa) * rad * 0.66;
          const sz = pz + leanZ * (0.48 + tf * 0.52) + Math.sin(sa) * rad * 0.66;
          addDlLeafSpray(sx, ty, sz, rad * 1.48, rad * 0.78, pinePalette[(tier + s) % pinePalette.length], sa, 0.25);
        }
      }
      addDlLeafSpray(px + leanX, py + trunkH * 1.07, pz + leanZ, 2.6 * sc, 1.85 * sc, '#2b6131', rand() * Math.PI, 0.10);
    }
  };

  // Vibrant terrace Hydrangea (*Cẩm Tú Cầu*), Rose & Golden *Dã Quỳ* botanical floral beds around the lookout terrace
  const flowerHexes = ['#6c8ae8', '#986ae0', '#f08db4', '#f2c12e', '#4f78d8'];
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2 + rand() * 0.12;
    const dist = 7.2 + rand() * 4.8;
    const fx = cx + Math.cos(ang) * dist;
    const fz = cz + Math.sin(ang) * dist;
    if (Math.abs(fz - cz) < 3.6 && fx > cx + 2.5) continue;
    const fy = terraceY + 0.12;
    addDlLeafSpray(fx, fy + 0.42, fz, 1.35 + rand() * 0.45, 0.82 + rand() * 0.28, '#2f6532', ang, 0.12);
    addDlLeafSpray(fx, fy + 0.74, fz, 0.95 + rand() * 0.35, 0.62 + rand() * 0.22, flowerHexes[i % flowerHexes.length], ang + 0.6, 0.16);
  }

  // 42 Towering Đà Lạt *Thông Ba Lá* Pines, Pink *Mai Anh Đào* Cherry Blossoms & Slender Langbiang Ridge Cypresses
  // (Envelops West, NW, North, SW & distant valley slopes to completely screen the distant flat sea horizon!)
  const dalatForestSpecs: Array<[number, number, number, 'pine' | 'cherry' | 'cypress']> = [
    // Slender highland cypresses lining the grassy slope in front of LANGBIANG letters (ref 26 & 88!)
    [cx + 6.5, cz - 14.0, 0.95, 'cypress'],
    [cx + 10.5, cz - 14.5, 1.05, 'cypress'],
    [cx + 14.5, cz - 14.0, 0.98, 'cypress'],
    [cx + 18.5, cz - 13.0, 1.08, 'cypress'],
    [cx + 22.0, cz - 11.5, 0.96, 'cypress'],
    // Romantic pink Mai Anh Đào cherry blossoms framing the terrace & Langbiang ridge
    [cx + 15.5, cz - 18.5, 1.05, 'cherry'],
    [cx - 12.0, cz - 24.5, 1.15, 'cherry'],
    [cx - 26.5, cz - 5.5, 1.12, 'cherry'],
    [cx - 14.5, cz + 18.5, 1.08, 'cherry'],
    [cx + 2.5, cz - 21.0, 1.10, 'cherry'],
    // Towering West & SW pine-forest horizon screen behind Langbiang Pavilion, K'Ho & Crazy-House
    [cx - 46.0, cz + 28.0, 1.85, 'pine'],
    [cx - 48.0, cz + 16.0, 1.95, 'pine'],
    [cx - 50.0, cz + 4.0, 2.05, 'pine'],
    [cx - 49.0, cz - 8.0, 1.95, 'pine'],
    [cx - 48.0, cz - 22.0, 1.98, 'pine'],
    [cx - 42.0, cz - 32.0, 1.92, 'pine'],
    [cx - 34.0, cz + 34.0, 1.78, 'pine'],
    [cx - 22.0, cz + 38.0, 1.72, 'pine'],
    [cx - 56.0, cz + 22.0, 2.25, 'pine'],
    [cx - 58.0, cz + 8.0, 2.30, 'pine'],
    [cx - 56.0, cz - 10.0, 2.25, 'pine'],
    [cx - 54.0, cz - 26.0, 2.20, 'pine'],
    // Towering NW & North pine-forest screen behind Nhà Thờ Con Gà & Radar Hill (screens right-side flat sea!)
    [cx - 32.0, cz - 34.0, 1.88, 'pine'],
    [cx - 22.0, cz - 32.0, 1.82, 'pine'],
    [cx - 10.0, cz - 31.0, 1.78, 'pine'],
    [cx + 2.0, cz - 30.0, 1.76, 'pine'],
    [cx + 14.0, cz - 28.0, 1.72, 'pine'],
    [cx + 24.0, cz - 26.0, 1.68, 'pine'],
    [cx - 28.0, cz - 44.0, 2.18, 'pine'],
    [cx - 14.0, cz - 42.0, 2.15, 'pine'],
    [cx + 0.0, cz - 40.0, 2.12, 'pine'],
    [cx + 14.0, cz - 38.0, 2.08, 'pine'],
    [cx + 26.0, cz - 35.0, 2.02, 'pine'],
    // Mid-ground iconic Đà Lạt pines framing both sides of the overlook valley
    [cx - 24.0, cz - 19.0, 1.38, 'pine'],
    [cx - 17.5, cz - 25.0, 1.34, 'pine'],
    [cx + 26.5, cz - 18.0, 1.32, 'pine'],
    [cx - 34.0, cz + 14.0, 1.42, 'pine'],
    [cx - 18.0, cz + 29.0, 1.36, 'pine'],
    [cx - 42.0, cz + 19.0, 1.56, 'pine'],
    [cx - 44.0, cz - 2.0, 1.62, 'pine'],
    [cx + 35.0, cz - 22.0, 1.64, 'pine'],
    [cx + 42.0, cz - 15.0, 1.70, 'pine'],
    // Round 82: Dense mid-height understory Đà Lạt pine & cherry-blossom screen closing eye-level trunk gaps
    // on the North/Right & SW rim so distant ocean/sand never peeks through the 1,929m Langbiang highland forest!
    [cx + 4.0, cz - 22.5, 0.92, 'pine'],
    [cx - 4.0, cz - 24.0, 0.96, 'pine'],
    [cx - 12.5, cz - 25.5, 0.98, 'cherry'],
    [cx - 21.0, cz - 26.0, 0.94, 'pine'],
    [cx - 29.0, cz - 25.0, 1.02, 'pine'],
    [cx + 12.0, cz - 21.0, 0.88, 'pine'],
    [cx + 19.0, cz - 19.5, 0.92, 'cherry'],
    [cx + 8.0, cz - 28.0, 1.15, 'pine'],
    [cx - 6.0, cz - 30.5, 1.18, 'pine'],
    [cx - 18.0, cz - 31.0, 1.16, 'pine'],
    [cx - 32.0, cz + 22.0, 0.96, 'pine'],
    [cx - 25.0, cz + 26.0, 0.94, 'cherry']
  ];
  for (const [px, pz, sc, kind] of dalatForestSpecs) {
    addDaLatPineOrCherry(px, pz, sc, kind);
  }

  // 5. ICONIC ĐÀ LẠT FAMOUS LANDMARKS PANORAMA:
  //    (a) Quảng Trường Lâm Viên: Nụ Hoa Atisô Khổng Lồ (Emerald Glass Artichoke) & Bông Hoa Dã Quỳ Khổng Lồ (Golden Sunflower)
  //    (b) Nhà Thờ Con Gà (Đà Lạt Romanesque Pink Cathedral with 21m Bell Tower & Golden Rooster Weathervane)
  //    (c) Ga Đà Lạt (Art Deco 3-Peak Roof Railway Station + Vintage Steam Locomotive on Steel Tracks)
  const dalatArchParts: THREE.BufferGeometry[] = [];
  const dalatGlassParts: THREE.BufferGeometry[] = [];

  // (a) Quảng Trường Lâm Viên waterfront plaza at (cx + 26, cz + 18) with deep mountain retaining skirt
  const sqX = cx + 26.0;
  const sqZ = cz + 18.0;
  const sqY = Math.max(
    ctx.getHeight(sqX, sqZ),
    ctx.getHeight(sqX - 13.0, sqZ - 10.0),
    ctx.getHeight(sqX + 13.0, sqZ - 10.0),
    ctx.getHeight(sqX - 13.0, sqZ + 10.0),
    ctx.getHeight(sqX + 13.0, sqZ + 10.0)
  );
  addBox(stoneParts, 28.0, 8.0, 22.0, sqX, sqY - 3.7, sqZ, -0.18);
  const sqTopY = sqY + 0.30;

  // (a1) Nụ Hoa Atisô Khổng Lồ (13m spiral-petal emerald glass artichoke bud with white diagrid steel ribs)
  const artX = sqX - 6.5;
  const artZ = sqZ - 3.5;
  addCyl(stoneParts, 5.2, 5.6, 0.55, 12, artX, sqTopY + 0.25, artZ);
  for (let tier = 0; tier < 4; tier++) {
    const petalCount = 8 - tier;
    const tY = sqTopY + 1.6 + tier * 2.55;
    const ringR = 4.2 - tier * 0.85;
    const tilt = 0.22 + tier * 0.16;
    for (let p = 0; p < petalCount; p++) {
      const a = (p / petalCount) * Math.PI * 2 + tier * 0.42;
      const petH = 3.6 - tier * 0.38;
      const petW = 2.6 - tier * 0.24;
      const pet = new THREE.ConeGeometry(petW * 0.58, petH, 4);
      pet.scale(1.0, 1.0, 0.32);
      pet.rotateX(-tilt);
      pet.rotateY(a);
      pet.translate(artX + Math.sin(a) * ringR * 0.72, tY + petH * 0.35, artZ + Math.cos(a) * ringR * 0.72);
      dalatGlassParts.push(colorizeForMerge(pet, tier % 2 === 0 ? '#27a86b' : '#4ec978'));
      // Crisp white geometric rib framing each artichoke glass leaf
      const rib = new THREE.CylinderGeometry(0.06, 0.08, petH * 1.04, 5);
      rib.rotateX(-tilt);
      rib.rotateY(a);
      rib.translate(artX + Math.sin(a) * (ringR * 0.72 + 0.28), tY + petH * 0.35, artZ + Math.cos(a) * (ringR * 0.72 + 0.28));
      dalatArchParts.push(colorizeForMerge(rib, '#f2f4f0'));
    }
  }
  // Golden spiral apex bud + 2 helical white diagrid space-frame ring hoops + warm amber inner café core
  const artApex = new THREE.ConeGeometry(1.15, 2.4, 6);
  artApex.translate(artX, sqTopY + 12.2, artZ);
  dalatGlassParts.push(colorizeForMerge(artApex, '#e2b938'));
  dalatGlassParts.push(
    colorizeForMerge(new THREE.CylinderGeometry(1.85, 2.15, 5.2, 10).translate(artX, sqTopY + 3.2, artZ), '#f4c55c')
  );
  for (const [hr, hy] of [[4.35, sqTopY + 2.4], [3.15, sqTopY + 5.6], [1.95, sqTopY + 8.6]] as const) {
    const hoop = new THREE.TorusGeometry(hr, 0.09, 5, 10);
    hoop.rotateX(Math.PI * 0.5);
    hoop.translate(artX, hy, artZ);
    dalatArchParts.push(colorizeForMerge(hoop, '#f2f4f0'));
  }
  // Curved Lâm Viên Amphitheater Seating Tiers (*Bậc Khán Đài Vòng Cung*) with green grass strips + interior Artichoke café tables & lakeside bollards
  for (let step = 0; step < 3; step++) {
    const stepR = 11.2 + step * 1.45;
    const stepY = sqTopY + 0.22 + step * 0.36;
    const arcStep = new THREE.TorusGeometry(stepR, 0.34, 5, 12, Math.PI * 0.85);
    arcStep.rotateX(Math.PI * 0.5);
    arcStep.rotateZ(0.25);
    arcStep.translate(sqX, stepY, sqZ + 1.5);
    dalatArchParts.push(colorizeForMerge(arcStep, step % 2 === 0 ? '#dcd8ce' : '#3a843b'));
  }
  for (let tb = 0; tb < 4; tb++) {
    const ta = (tb / 4) * Math.PI * 2;
    const tx = artX + Math.cos(ta) * 2.85;
    const tz = artZ + Math.sin(ta) * 2.85;
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 8).translate(tx, sqTopY + 1.32, tz), '#f5efe2'),
      colorizeForMerge(new THREE.CylinderGeometry(0.06, 0.08, 0.74, 5).translate(tx, sqTopY + 0.92, tz), '#3b322c')
    );
  }
  for (let bl = -3; bl <= 3; bl++) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.11, 0.14, 0.88, 6).translate(sqX + bl * 3.6, sqTopY + 0.44, sqZ - 9.4), '#485058')
    );
  }
  // Ornamental Lâm Viên Plaza Musical Fountain (*Đài Phun Nước Nghệ Thuật*) + 4 Blue-Violet Dalat Hydrangea Planters (*Bồn Hoa Cẩm Tú Cầu*)
  dalatArchParts.push(
    colorizeForMerge(new THREE.TorusGeometry(2.4, 0.18, 5, 10).rotateX(Math.PI * 0.5).translate(sqX + 0.4, sqTopY + 0.14, sqZ - 4.2), '#dcd8ce')
  );
  for (let fj = 0; fj < 8; fj++) {
    const fa = (fj / 8) * Math.PI * 2;
    dalatGlassParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.05, 0.08, 1.35, 5).translate(sqX + 0.4 + Math.cos(fa) * 1.4, sqTopY + 0.72, sqZ - 4.2 + Math.sin(fa) * 1.4), '#c4eef8')
    );
  }
  for (const [hxP, hzP] of [[-10.5, -7.5], [10.5, -7.5], [-10.5, 7.5], [10.5, 7.5]]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.95, 0.82, 0.45, 8).translate(sqX + hxP, sqTopY + 0.22, sqZ + hzP), '#d4cfc4'),
      colorizeForMerge(new THREE.SphereGeometry(0.76, 7, 5).scale(1.15, 0.65, 1.15).translate(sqX + hxP, sqTopY + 0.62, sqZ + hzP), '#5b82d6')
    );
  }

  // (a2) Bông Hoa Dã Quỳ Khổng Lồ (14m tilted golden faceted glass wild-sunflower dome!)
  const sunX = sqX + 6.8;
  const sunZ = sqZ + 2.8;
  addCyl(stoneParts, 6.2, 6.8, 0.55, 12, sunX, sqTopY + 0.25, sunZ);
  // Tilted dark-amber glass floral heart disk + concentric golden stamen rings + green calyx rear cradle + glass entrance
  const heartDisk = new THREE.CylinderGeometry(3.4, 3.8, 2.2, 10);
  heartDisk.rotateZ(-0.34);
  heartDisk.translate(sunX, sqTopY + 5.2, sunZ);
  dalatGlassParts.push(colorizeForMerge(heartDisk, '#5c3a14'));
  for (const sr of [2.1, 1.1]) {
    const stamen = new THREE.TorusGeometry(sr, 0.14, 5, 10);
    stamen.rotateX(Math.PI * 0.5);
    stamen.rotateZ(-0.34);
    stamen.translate(sunX + 0.38, sqTopY + 6.25, sunZ);
    dalatGlassParts.push(colorizeForMerge(stamen, '#f2b824'));
  }
  const calyxCup = new THREE.ConeGeometry(4.4, 3.8, 10, 1, true);
  calyxCup.rotateX(Math.PI);
  calyxCup.rotateZ(-0.34);
  calyxCup.translate(sunX - 0.85, sqTopY + 3.3, sunZ);
  dalatGlassParts.push(colorizeForMerge(calyxCup, '#256e3f'));
  dalatGlassParts.push(
    colorizeForMerge(new THREE.BoxGeometry(2.8, 2.4, 1.2).translate(sunX + 1.8, sqTopY + 1.45, sunZ - 2.6), '#f2d37a')
  );
  // 14 Iconic faceted golden-yellow glass wild-sunflower petals radiating around the tilted dome
  for (let p = 0; p < 14; p++) {
    const a = (p / 14) * Math.PI * 2;
    const blade = new THREE.ConeGeometry(1.55, 6.8, 4);
    blade.scale(1.0, 1.0, 0.26);
    blade.rotateX(Math.PI * 0.38);
    blade.rotateY(a);
    blade.rotateZ(-0.34);
    blade.translate(sunX + Math.cos(a) * 3.8, sqTopY + 5.6 + Math.sin(a) * 1.15, sunZ + Math.sin(a) * 3.8);
    dalatGlassParts.push(colorizeForMerge(blade, p % 2 === 0 ? '#f4c526' : '#e6a817'));
  }
  const lvSign = createSignagePlaqueMesh(
    { text: 'QUẢNG TRƯỜNG LÂM VIÊN', subText: 'ĐÀ LẠT · HỒ XUÂN HƯƠNG', width: 4.8, height: 0.92, style: 'blue_plaque' },
    ctx
  );
  lvSign.position.set(sqX, sqTopY + 1.65, sqZ - 9.8);
  group.add(lvSign);

  // (b) Nhà Thờ Con Gà (Đà Lạt Cathedral) at (cx - 34, cz - 14) — salmon-pink Romanesque nave + 21m spire + golden rooster!
  const chX = cx - 34.0;
  const chZ = cz - 14.0;
  const chY = Math.max(
    ctx.getHeight(chX, chZ),
    ctx.getHeight(chX - 6.0, chZ - 8.5),
    ctx.getHeight(chX + 6.0, chZ - 8.5),
    ctx.getHeight(chX - 6.0, chZ + 8.5),
    ctx.getHeight(chX + 6.0, chZ + 8.5)
  );
  const chRot = 0.38;
  const chPink = '#df8d7f';
  const chTrim = '#f6ece6';
  const chLocal: THREE.BufferGeometry[] = [];
  const chRoofLocal: THREE.BufferGeometry[] = [];
  const chGoldLocal: THREE.BufferGeometry[] = [];
  const chGlassLocal: THREE.BufferGeometry[] = [];

  // Deep beveled stone retaining foundation plinth + nave body (8.4m wide × 6.8m high × 16.5m long)
  const makeBeveledBlock = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w * 0.5, -h * 0.5);
    sh.lineTo(w * 0.5, -h * 0.5);
    sh.lineTo(w * 0.5, h * 0.5);
    sh.lineTo(-w * 0.5, h * 0.5);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2
    });
    g.translate(x, y, z - d * 0.5);
    return g;
  };
  chLocal.push(
    colorizeForMerge(makeBeveledBlock(9.4, 7.2, 17.6, 0, -3.2, 0), '#9a948c'),
    colorizeForMerge(makeBeveledBlock(8.4, 6.8, 16.2, 0, 3.8, 0), chPink)
  );
  // Cruciform transept wings + semicircular rear apse + stepped Romanesque wall buttresses + rose spokes
  chLocal.push(
    colorizeForMerge(makeBeveledBlock(12.8, 6.2, 4.4, 0, 3.5, -1.6), chPink),
    colorizeForMerge(new THREE.CylinderGeometry(3.8, 3.8, 5.8, 8, 1, false, -Math.PI * 0.5, Math.PI).translate(0, 3.3, -8.1), chPink)
  );
  const transeptRoof = createGableRoofGeometry(13.2, 4.8, 2.6, 0.18, 'x');
  transeptRoof.translate(0, 6.6, -1.6);
  const apseRoof = new THREE.ConeGeometry(4.1, 2.8, 8);
  apseRoof.translate(0, 7.6, -8.1);
  chRoofLocal.push(transeptRoof, apseRoof);
  for (let w = -2; w <= 2; w++) {
    for (const side of [-1, 1]) {
      const pil = colorizeForMerge(new THREE.BoxGeometry(0.32, 6.8, 0.42).translate(side * 4.25, 3.8, w * 3.1), chTrim);
      const but = colorizeForMerge(new THREE.BoxGeometry(0.45, 3.2, 0.52).translate(side * 4.38, 2.0, w * 3.1), chPink);
      const win = colorizeForMerge(new THREE.CylinderGeometry(0.55, 0.55, 0.24, 10).rotateZ(Math.PI * 0.5).translate(side * 4.22, 4.4, w * 3.1 + 1.5), '#3c5e8c');
      chLocal.push(pil, but);
      chGlassLocal.push(win);
    }
  }
  // Front Romanesque rose window with 8 radial white wheel-tracery spokes & arched entrance portal
  const roseWin = new THREE.CylinderGeometry(1.15, 1.15, 0.26, 8);
  roseWin.rotateX(Math.PI * 0.5);
  roseWin.translate(0, 5.6, 8.12);
  chGlassLocal.push(colorizeForMerge(roseWin, '#d9534f'));
  for (let sp = 0; sp < 4; sp++) {
    chLocal.push(
      colorizeForMerge(
        new THREE.BoxGeometry(2.2, 0.08, 0.30).rotateZ((sp * Math.PI) / 4).translate(0, 5.6, 8.12),
        chTrim
      )
    );
  }
  const portal = colorizeForMerge(new THREE.BoxGeometry(2.4, 3.2, 0.32).translate(0, 2.0, 8.12), '#3b2419');
  chLocal.push(portal);
  // 6-step stone cathedral entrance stairway + recessed arched portal tympanum, double door mullion & brass door rings + 3 rear apse windows!
  for (let st = 0; st < 6; st++) {
    chLocal.push(
      colorizeForMerge(new THREE.BoxGeometry(3.8 + st * 0.25, 0.26, 0.52).translate(0, 0.35 - st * 0.22, 9.15 + st * 0.42), '#9a948c')
    );
  }
  chLocal.push(
    colorizeForMerge(new THREE.TorusGeometry(1.22, 0.16, 5, 8, Math.PI).translate(0, 3.55, 8.24), chTrim),
    colorizeForMerge(new THREE.BoxGeometry(0.08, 3.15, 0.38).translate(0, 2.0, 8.16), chTrim)
  );
  for (const dSide of [-0.45, 0.45]) {
    addCyl(chGoldLocal, 0.11, 0.11, 0.08, 6, dSide, 1.85, 8.32, Math.PI * 0.5);
  }
  for (const apAng of [-0.65, 0, 0.65]) {
    chGlassLocal.push(
      colorizeForMerge(
        new THREE.BoxGeometry(0.55, 1.85, 0.22).rotateY(apAng).translate(Math.sin(apAng) * 3.76, 3.8, -8.1 - Math.cos(apAng) * 3.76),
        '#3c5e8c'
      )
    );
    // Rear apse vertical Romanesque pilaster buttress ribs (enriching 180° Rear view!)
    chLocal.push(
      colorizeForMerge(
        new THREE.BoxGeometry(0.28, 5.6, 0.32).rotateY(apAng + 0.32).translate(Math.sin(apAng + 0.32) * 3.82, 3.2, -8.1 - Math.cos(apAng + 0.32) * 3.82),
        chTrim
      )
    );
  }
  // Side Transept Circular Rose Windows, Side Portal Doors & Stone Rainwater Gargoyle Spouts (enriching ±90° Side views!)
  for (const tSide of [-1, 1]) {
    chGlassLocal.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.78, 0.78, 0.24, 10).rotateZ(Math.PI * 0.5).translate(tSide * 6.42, 4.85, -1.6), '#e67e22')
    );
    chLocal.push(
      colorizeForMerge(new THREE.BoxGeometry(0.26, 2.45, 1.45).translate(tSide * 6.42, 1.45, -1.6), '#3b2419'),
      colorizeForMerge(new THREE.BoxGeometry(0.55, 0.16, 0.16).translate(tSide * 4.55, 6.72, 1.5), '#9a948c'),
      colorizeForMerge(new THREE.BoxGeometry(0.55, 0.16, 0.16).translate(tSide * 4.55, 6.72, -4.5), '#9a948c')
    );
  }
  // Steep Romanesque pitched terracotta nave roof + 4 roof dormer vents
  const naveRoof = createGableRoofGeometry(9.2, 17.0, 3.6, 0.22, 'z');
  naveRoof.translate(0, 7.2, 0);
  chRoofLocal.push(naveRoof);
  for (const dz of [-4.5, 2.5]) {
    for (const dx of [-2.4, 2.4]) {
      chRoofLocal.push(new THREE.ConeGeometry(0.52, 0.85, 4).rotateY(Math.PI * 0.25).translate(dx, 9.1, dz));
    }
  }

  // Iconic 21m Square Salmon-Pink Bell Tower rising on front-center facade
  chLocal.push(
    colorizeForMerge(makeBeveledBlock(3.6, 14.5, 3.6, 0, 7.6, 7.2), chPink),
    colorizeForMerge(new THREE.BoxGeometry(3.95, 0.35, 3.95).translate(0, 11.4, 7.2), chTrim),
    colorizeForMerge(new THREE.BoxGeometry(3.95, 0.35, 3.95).translate(0, 14.9, 7.2), chTrim)
  );
  // 4 corner spire pinnacle turrets at belfry parapet corners
  for (const cxP of [-1.62, 1.62]) {
    for (const czP of [5.58, 8.82]) {
      chLocal.push(colorizeForMerge(new THREE.ConeGeometry(0.28, 1.45, 4).rotateY(Math.PI * 0.25).translate(cxP, 15.8, czP), chTrim));
    }
  }
  // Arched belfry louver openings with horizontal acoustic louver slats on all 4 sides of tower
  for (const [bx, bz] of [[0, 9.02], [0, 5.38], [1.82, 7.2], [-1.82, 7.2]]) {
    chLocal.push(colorizeForMerge(new THREE.BoxGeometry(bx === 0 ? 1.1 : 0.16, 2.4, bz === 7.2 ? 1.1 : 0.16).translate(bx, 13.1, bz), '#2d2320'));
    for (let lv = -2; lv <= 2; lv++) {
      chLocal.push(
        colorizeForMerge(
          new THREE.BoxGeometry(bx === 0 ? 1.06 : 0.20, 0.06, bz === 7.2 ? 1.06 : 0.20).translate(bx, 13.1 + lv * 0.38, bz),
          chTrim
        )
      );
    }
  }
  // Steep pyramidal tiled spire + Cross + Cardinal N-S-E-W Arms + Detailed Golden Rooster (*Con Gà Đồng*) with comb, wattle, legs & sickle tail!
  const spire = new THREE.ConeGeometry(2.55, 6.2, 4);
  spire.rotateY(Math.PI * 0.25);
  spire.translate(0, 18.0, 7.2);
  chRoofLocal.push(spire);
  addCyl(chGoldLocal, 0.06, 0.08, 2.2, 6, 0, 22.0, 7.2);
  addBox(chGoldLocal, 1.1, 0.10, 0.10, 0, 22.2, 7.2);
  addBox(chGoldLocal, 0.08, 0.08, 1.1, 0, 22.2, 7.2);
  chGoldLocal.push(
    new THREE.SphereGeometry(0.28, 8, 6).scale(1.45, 0.9, 0.72).translate(0, 23.25, 7.2),
    new THREE.ConeGeometry(0.18, 0.62, 5).rotateZ(-0.55).translate(-0.42, 23.54, 7.2),
    new THREE.ConeGeometry(0.14, 0.44, 5).rotateZ(-0.92).translate(-0.46, 23.38, 7.2),
    new THREE.SphereGeometry(0.12, 6, 4).translate(0.32, 23.48, 7.2),
    new THREE.BoxGeometry(0.22, 0.16, 0.06).translate(0.34, 23.62, 7.2),
    new THREE.BoxGeometry(0.10, 0.12, 0.05).translate(0.38, 23.34, 7.2),
    new THREE.ConeGeometry(0.09, 0.26, 5).rotateZ(Math.PI * 0.5).translate(0.46, 23.44, 7.2)
  );
  for (const g of chLocal) {
    g.rotateY(chRot);
    g.translate(chX, chY, chZ);
    dalatArchParts.push(g);
  }
  for (const g of chRoofLocal) {
    g.rotateY(chRot);
    g.translate(chX, chY, chZ);
    roofParts.push(g);
  }
  for (const g of chGoldLocal) {
    g.rotateY(chRot);
    g.translate(chX, chY, chZ);
    bronzeParts.push(g);
  }
  for (const g of chGlassLocal) {
    g.rotateY(chRot);
    g.translate(chX, chY, chZ);
    dalatGlassParts.push(g);
  }

  // (c) Ga Đà Lạt (Art Deco 3-Peak Railway Station + Vintage Steam Locomotive!) at (cx + 4, cz + 38)
  const gaX = cx + 4.0;
  const gaZ = cz + 38.0;
  const gaY = Math.max(
    ctx.getHeight(gaX, gaZ),
    ctx.getHeight(gaX - 10.5, gaZ - 6.5),
    ctx.getHeight(gaX + 10.5, gaZ - 6.5),
    ctx.getHeight(gaX - 10.5, gaZ + 6.5),
    ctx.getHeight(gaX + 10.5, gaZ + 6.5)
  );
  addBox(stoneParts, 22.0, 8.0, 14.0, gaX, gaY - 3.7, gaZ);
  const gaTopY = gaY + 0.30;
  // Bright ochre-yellow Art Deco station hall with 3 iconic triangular Langbiang roof peaks!
  dalatArchParts.push(
    colorizeForMerge(new THREE.BoxGeometry(18.0, 4.8, 7.8).translate(gaX, gaTopY + 2.4, gaZ - 1.2), '#e8b948'),
    colorizeForMerge(new THREE.BoxGeometry(18.6, 0.35, 8.4).translate(gaX, gaTopY + 4.9, gaZ - 1.2), '#f5f2ea')
  );
  for (const pxOff of [-5.6, 0, 5.6]) {
    const peakRoof = createGableRoofGeometry(5.8, 8.6, 4.4, 0.24, 'z');
    peakRoof.translate(gaX + pxOff, gaTopY + 4.95, gaZ - 1.2);
    roofParts.push(peakRoof);
    // Colorful Art Deco stained-glass arch beneath each of the 3 peaks + mullion grille + white stepped pilasters
    const archGlass = new THREE.CylinderGeometry(1.55, 1.55, 0.25, 8, 1, false, 0, Math.PI);
    archGlass.rotateZ(Math.PI * 0.5);
    archGlass.rotateY(Math.PI * 0.5);
    archGlass.translate(gaX + pxOff, gaTopY + 4.95, gaZ + 2.75);
    dalatGlassParts.push(colorizeForMerge(archGlass, pxOff === 0 ? '#e67e22' : '#2e86c1'));
    for (const mx of [-0.55, 0, 0.55]) {
      dalatArchParts.push(colorizeForMerge(new THREE.BoxGeometry(0.08, 1.35, 0.30).translate(gaX + pxOff + mx, gaTopY + 5.45, gaZ + 2.76), '#f5f2ea'));
    }
    // Open colonial station doorway + white Art Deco corner pilasters
    dalatArchParts.push(
      colorizeForMerge(new THREE.BoxGeometry(2.1, 3.0, 0.28).translate(gaX + pxOff, gaTopY + 1.5, gaZ + 2.72), '#33241c'),
      colorizeForMerge(new THREE.BoxGeometry(0.42, 5.2, 0.42).translate(gaX + pxOff - 2.6, gaTopY + 2.6, gaZ + 2.74), '#f5f2ea')
    );
  }
  // Iconic Round Station Clock Face with 12 hour tick-marks on central gable pediment + Cantilevered entrance marquee with 4 iron posts
  dalatArchParts.push(
    colorizeForMerge(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 8).rotateX(Math.PI * 0.5).translate(gaX, gaTopY + 6.95, gaZ + 2.86), '#f6f3ea'),
    colorizeForMerge(new THREE.BoxGeometry(0.07, 0.44, 0.26).translate(gaX, gaTopY + 7.12, gaZ + 2.90), '#1f2328'),
    colorizeForMerge(new THREE.BoxGeometry(0.36, 0.07, 0.26).translate(gaX + 0.14, gaTopY + 6.95, gaZ + 2.90), '#1f2328'),
    colorizeForMerge(new THREE.BoxGeometry(10.2, 0.22, 2.4).translate(gaX, gaTopY + 3.25, gaZ + 3.8), '#d9483b')
  );
  for (let hr = 0; hr < 12; hr++) {
    const ha = (hr / 12) * Math.PI * 2;
    dalatArchParts.push(
      colorizeForMerge(
        new THREE.BoxGeometry(0.04, 0.11, 0.26).rotateZ(ha).translate(gaX + Math.sin(ha) * 0.48, gaTopY + 6.95 + Math.cos(ha) * 0.48, gaZ + 2.90),
        '#1f2328'
      )
    );
  }
  for (const mxPost of [-4.4, -1.5, 1.5, 4.4]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.07, 0.09, 3.35, 6).translate(gaX + mxPost, gaTopY + 1.525, gaZ + 4.75), '#2b3036')
    );
  }
  for (const bxBench of [-4.8, 4.8]) {
    addBox(woodParts, 2.2, 0.12, 0.55, gaX + bxBench, gaTopY + 0.48, gaZ + 3.4);
    addBox(woodParts, 2.2, 0.52, 0.10, gaX + bxBench, gaTopY + 0.78, gaZ + 3.15);
  }
  const gaSign = createSignagePlaqueMesh(
    { text: 'GA ĐÀ LẠT', subText: 'NHÀ GA CỔ ĐÔNG DƯƠNG · 1938', width: 4.4, height: 0.85, style: 'royal' },
    ctx
  );
  gaSign.position.set(gaX, gaTopY + 4.35, gaZ + 2.95);
  group.add(gaSign);

  // Twin steel railway tracks + Iconic Center Cog-Rail Rack Track (*Đường Ray Răng Cưa*) + Vintage Semaphore Signal Post!
  const trackZ = gaZ + 5.8;
  for (const rzOff of [-0.65, 0.65]) {
    dalatArchParts.push(colorizeForMerge(new THREE.BoxGeometry(22.0, 0.10, 0.10).translate(gaX, gaTopY + 0.08, trackZ + rzOff), '#565c62'));
  }
  dalatArchParts.push(
    colorizeForMerge(new THREE.BoxGeometry(22.0, 0.09, 0.14).translate(gaX, gaTopY + 0.09, trackZ), '#3b4046'),
    colorizeForMerge(new THREE.CylinderGeometry(0.08, 0.10, 4.8, 6).translate(gaX - 9.6, gaTopY + 2.4, trackZ - 1.55), '#d8dce0'),
    colorizeForMerge(new THREE.BoxGeometry(1.15, 0.22, 0.08).rotateZ(0.32).translate(gaX - 9.15, gaTopY + 4.45, trackZ - 1.55), '#c92a22'),
    colorizeForMerge(new THREE.SphereGeometry(0.14, 6, 4).translate(gaX - 9.6, gaTopY + 4.15, trackZ - 1.45), '#27ae60')
  );
  for (let sl = -10; sl <= 10; sl++) {
    addBox(woodParts, 0.22, 0.08, 1.85, gaX + sl * 1.0, gaTopY + 0.04, trackZ);
    // Cog teeth along center rack rail
    dalatArchParts.push(colorizeForMerge(new THREE.BoxGeometry(0.10, 0.05, 0.16).translate(gaX + sl * 1.0 + 0.35, gaTopY + 0.14, trackZ), '#6e767e'));
  }
  // Steam locomotive boiler, smokestack, brass steam dome/headlamp, piston cylinders, drive rods & cowcatcher
  const locoX = gaX - 4.2;
  dalatArchParts.push(
    colorizeForMerge(new THREE.CylinderGeometry(0.88, 0.92, 5.2, 8).rotateZ(Math.PI * 0.5).translate(locoX + 0.4, gaTopY + 1.75, trackZ), '#22262b'),
    colorizeForMerge(new THREE.CylinderGeometry(0.28, 0.22, 1.45, 10).translate(locoX - 1.5, gaTopY + 3.05, trackZ), '#1b1e22'),
    colorizeForMerge(new THREE.SphereGeometry(0.52, 8, 6).translate(locoX + 0.4, gaTopY + 2.68, trackZ), '#c89b38'),
    colorizeForMerge(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 8).rotateZ(Math.PI * 0.5).translate(locoX - 2.3, gaTopY + 1.88, trackZ), '#e6b83e'),
    colorizeForMerge(new THREE.BoxGeometry(2.4, 2.85, 2.35).translate(locoX + 3.6, gaTopY + 2.15, trackZ), '#2b3036'),
    colorizeForMerge(new THREE.BoxGeometry(2.75, 0.22, 2.65).translate(locoX + 3.6, gaTopY + 3.65, trackZ), '#9e2620'),
    colorizeForMerge(new THREE.BoxGeometry(6.8, 0.42, 2.25).translate(locoX + 1.2, gaTopY + 0.72, trackZ), '#9e2620'),
    colorizeForMerge(new THREE.ConeGeometry(1.05, 1.15, 4).rotateZ(Math.PI * 0.5).rotateX(Math.PI * 0.25).translate(locoX - 2.55, gaTopY + 0.42, trackZ), '#9e2620')
  );
  for (const wz of [-1.05, 1.05]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.32, 0.32, 1.25, 8).rotateZ(Math.PI * 0.5).translate(locoX - 1.4, gaTopY + 0.65, trackZ + wz), '#32373d'),
      colorizeForMerge(new THREE.BoxGeometry(5.2, 0.12, 0.10).translate(locoX + 1.1, gaTopY + 0.56, trackZ + wz * 1.02), '#cfd4da')
    );
  }
  for (const wx of [-1.4, 0.2, 1.8, 3.6]) {
    for (const wz of [-0.95, 0.95]) {
      dalatArchParts.push(
        colorizeForMerge(new THREE.CylinderGeometry(0.52, 0.52, 0.16, 10).rotateX(Math.PI * 0.5).translate(locoX + wx, gaTopY + 0.56, trackZ + wz), '#b02e26'),
        colorizeForMerge(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 6).rotateX(Math.PI * 0.5).translate(locoX + wx, gaTopY + 0.56, trackZ + wz), '#d4a638')
      );
    }
  }
  // Brass steam whistle, safety valve, 3 brass riveted boiler bands, cab side windows & coal tender mound on the vintage steam locomotive
  for (const bBandX of [-0.9, 0.4, 1.7]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.TorusGeometry(0.91, 0.035, 4, 8).rotateY(Math.PI * 0.5).translate(locoX + bBandX, gaTopY + 1.75, trackZ), '#d4a638')
    );
  }
  dalatGlassParts.push(
    colorizeForMerge(new THREE.BoxGeometry(0.95, 0.72, 2.42).translate(locoX + 3.4, gaTopY + 2.75, trackZ), '#f5d98c')
  );
  dalatArchParts.push(
    colorizeForMerge(new THREE.CylinderGeometry(0.08, 0.10, 0.42, 6).translate(locoX + 1.5, gaTopY + 2.82, trackZ), '#e6b83e'),
    colorizeForMerge(new THREE.SphereGeometry(0.65, 6, 4).scale(1.4, 0.55, 1.2).translate(locoX + 4.1, gaTopY + 2.55, trackZ), '#1a1d20')
  );
  // Vintage mahogany-wood Đà Lạt passenger carriage with clerestory roof monitor & end boarding handrails + step ladders
  const carX = gaX + 4.4;
  dalatArchParts.push(
    colorizeForMerge(new THREE.BoxGeometry(7.2, 2.35, 2.25).translate(carX, gaTopY + 1.95, trackZ), '#7a3b22'),
    colorizeForMerge(new THREE.BoxGeometry(7.6, 0.36, 2.48).translate(carX, gaTopY + 3.25, trackZ), '#32383e'),
    colorizeForMerge(new THREE.BoxGeometry(6.4, 0.28, 1.25).translate(carX, gaTopY + 3.55, trackZ), '#444b52')
  );
  for (const endSide of [-3.68, 3.68]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.BoxGeometry(0.12, 1.15, 2.15).translate(carX + endSide, gaTopY + 1.35, trackZ), '#282c30'),
      colorizeForMerge(new THREE.BoxGeometry(0.32, 0.08, 0.55).translate(carX + endSide, gaTopY + 0.55, trackZ + 1.15), '#282c30')
    );
  }
  for (let cw = -2; cw <= 2; cw++) {
    dalatGlassParts.push(
      colorizeForMerge(new THREE.BoxGeometry(0.85, 0.92, 2.32).translate(carX + cw * 1.28, gaTopY + 2.12, trackZ), '#f5d98c')
    );
  }

  const dlLeafMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide
    }) ?? ctx.materials.bark;
  const pineMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      normalMap: ctx.pbr.stone.normalMap,
      roughnessMap: ctx.pbr.stone.roughnessMap,
      roughness: 0.82,
      side: THREE.DoubleSide
    }) ?? ctx.materials.stone;
  const flowerMat = pineMat;
  const dalatGlassMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      normalMap: ctx.pbr.stone.normalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughness: 0.2,
      metalness: 0.4
    }) ?? ctx.materials.stone;
  const dalatArchMesh = new THREE.Mesh(mergeNormalized(dalatArchParts), flowerMat);
  dalatArchMesh.name = 'DaLatIconicArchitecture';
  dalatArchMesh.castShadow = true;
  dalatArchMesh.receiveShadow = true;
  const dalatGlassMesh = new THREE.Mesh(mergeNormalized(dalatGlassParts), dalatGlassMat);
  dalatGlassMesh.name = 'DaLatLamVienGlassPavilions';
  // P1 Đà Lạt Art Deco Stepped Relief Panels (`HV-NEW-MT-10`) mounted flush onto Ga Đà Lạt Art Deco facade (NOT floating over Hồ Đa Thiện!)
  const dalatArtDecoMesh = new THREE.Mesh(
    mergeNormalized([
      ...createArtDecoReliefParts(gaX - 5.6, gaTopY + 3.85, gaZ + 2.78, 2.2, 1.15, 0),
      ...createArtDecoReliefParts(gaX + 5.6, gaTopY + 3.85, gaZ + 2.78, 2.2, 1.15, 0)
    ]),
    ctx.materials.whitePlaster
  );
  dalatArtDecoMesh.castShadow = false;
  group.add(dalatArchMesh, dalatGlassMesh, dalatArtDecoMesh);
  tagMotifIds(group, [
    'HV-H04', 'HV-H05', 'HV-I04', 'HV-NEW-MT-09', 'HV-NEW-MT-10'
  ]);

  const stoneMesh = new THREE.Mesh(mergeNormalized(stoneParts), ctx.materials.stone);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  const woodMesh = new THREE.Mesh(mergeNormalized(woodParts), ctx.materials.darkWood);
  woodMesh.castShadow = true;
  const roofMesh = new THREE.Mesh(mergeNormalized(roofParts), ctx.materials.terracottaRoof);
  roofMesh.castShadow = true;
  if (lanternParts.length > 0) {
    group.add(new THREE.Mesh(mergeNormalized(lanternParts), ctx.materials.lanternSilk));
  }
  const barkMesh = new THREE.Mesh(mergeNormalized(barkParts), ctx.materials.bark);
  barkMesh.castShadow = false;
  if (pineParts.length > 0) {
    const pineMesh = new THREE.Mesh(mergeNormalized(pineParts), pineMat);
    pineMesh.castShadow = false;
    group.add(pineMesh);
  }
  const dlForestMesh = new THREE.Mesh(mergeNormalized(dlLeafParts), dlLeafMat);
  dlForestMesh.name = 'DaLatHighlandPineAndFlowerFoliage';
  dlForestMesh.castShadow = false;
  dlForestMesh.receiveShadow = true;
  group.add(dlForestMesh);
  const flowerMesh = new THREE.Mesh(mergeNormalized(flowerParts), flowerMat);
  const bronzeMesh = new THREE.Mesh(mergeNormalized(bronzeParts), ctx.materials.bronze);

  // Items 189–194 (Area Expansion): Đà Lạt Langbiang Nhà Sàn K'Ho stilt-house cultural pavilion (terrain-grounded stilts!),
  // terraced Vườn Hoa Cẩm Tú Cầu & Dã Quỳ flowerbeds, Hoa Mai Anh Đào cherry blossoms framing LANGBIANG letters,
  // Đồi Thông Ba Lá mossy trail steps & Hồ Đa Thiện wooden swan-boat pier (correctly at lakeX = cx - 22)!
  const dlExtraWood: THREE.BufferGeometry[] = [];
  // Relocated cleanly onto dry highland slope clear of Hồ Đa Thiện lake (cx-22, cz+14) & Ga Đà Lạt (cx+4, cz+38)!
  const khX = cx - 6.0;
  const khZ = cz + 23.0;
  const khY = Math.max(
    ctx.getHeight(khX, khZ),
    ctx.getHeight(khX - 2.4, khZ - 2.8),
    ctx.getHeight(khX + 2.4, khZ - 2.8),
    ctx.getHeight(khX - 2.4, khZ + 2.8),
    ctx.getHeight(khX + 2.4, khZ + 2.8)
  );
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-2.8, 2.8]) {
      const gy = ctx.getHeight(khX + ox, khZ + oz) - 0.5;
      const sh = Math.max(2.0, khY + 2.2 - gy);
      dlExtraWood.push(new THREE.CylinderGeometry(0.14, 0.16, sh, 6).translate(khX + ox, gy + sh * 0.5, khZ + oz));
    }
  }
  const dtPierX = lakeX + 5.8;
  const dtPierZ = lakeZ;
  dlExtraWood.push(
    new THREE.BoxGeometry(6.2, 0.24, 7.2).translate(khX, khY + 2.2, khZ),
    new THREE.BoxGeometry(5.2, 2.4, 6.0).translate(khX, khY + 3.4, khZ),
    // Hồ Đa Thiện wooden swan-boat pier seated cleanly on lake shore
    new THREE.BoxGeometry(5.2, 0.24, 2.2).translate(dtPierX, lakeY + 0.42, dtPierZ)
  );
  for (const pxOff of [-2.2, 0, 2.2]) {
    for (const pzOff of [-0.98, 0.98]) {
      dlExtraWood.push(new THREE.CylinderGeometry(0.08, 0.10, 2.2, 5).translate(dtPierX + pxOff, lakeY + 0.30, dtPierZ + pzOff));
    }
  }
  // Mossy wooden trail steps descending toward Thung Lũng Tình Yêu
  for (let st = 0; st < 6; st++) {
    dlExtraWood.push(new THREE.BoxGeometry(2.2, 0.18, 0.65).translate(cx + 15.5 + st * 0.9, terraceY - 0.35 - st * 0.22, cz));
  }
  const dlExtraWoodMesh = new THREE.Mesh(mergeNormalized(dlExtraWood), ctx.materials.darkWood);
  dlExtraWoodMesh.castShadow = false;
  group.add(dlExtraWoodMesh);

  // Terraced Vườn Hoa Cẩm Tú Cầu (hydrangea blue/purple) & Dã Quỳ (yellow) botanical leafAtlas beds (replaces giant pastel spheres!)
  const dlHillsideFlora: THREE.BufferGeometry[] = [];
  const flowerCols = ['#5c88da', '#8e6bd6', '#f2c12e', '#f78fb3'];
  for (let fi = 0; fi < 16; fi++) {
    const fx = cx - 10.0 + (fi % 8) * 3.4;
    const fz = cz - 14.5 - Math.floor(fi / 8) * 3.2;
    const fy = ctx.getHeight(fx, fz);
    for (let k = 0; k < 3; k++) {
      const leafCard = new THREE.PlaneGeometry(1.55, 0.92);
      leafCard.rotateX(0.14);
      leafCard.rotateY(fi * 0.7 + (k * Math.PI) / 3);
      leafCard.translate(fx, fy + 0.42, fz);
      dlHillsideFlora.push(colorizeForMerge(leafCard, '#2f6532'));
      const petalCard = new THREE.PlaneGeometry(1.05, 0.68);
      petalCard.rotateX(0.22);
      petalCard.rotateY(fi * 0.7 + 0.4 + (k * Math.PI) / 3);
      petalCard.translate(fx, fy + 0.76, fz);
      dlHillsideFlora.push(colorizeForMerge(petalCard, flowerCols[fi % 4]));
    }
  }
  const dlExtraFlowerMesh = new THREE.Mesh(mergeNormalized(dlHillsideFlora), dlLeafMat);
  dlExtraFlowerMesh.castShadow = false;
  group.add(dlExtraFlowerMesh);

  // Wave 2 Upgrades (Items 387–396): 3 Đà Lạt Flower Greenhouses with grow troughs, Extended Wooden
  // Railway Trestle Track, Ga Đà Lạt Steam Water-Tower & Luggage Trolley, Nhà Sàn K'Ho Roof,
  // Hồ Đa Thiện Pier Railings, Lâm Viên Flower Carts, Cathedral Grotto & Langbiang Milestone
  const w2DlGlass: THREE.BufferGeometry[] = [];
  const w2DlWood: THREE.BufferGeometry[] = [];
  const w2DlStone: THREE.BufferGeometry[] = [];
  const w2DlArch: THREE.BufferGeometry[] = [];
  // 387–388 (Area Expansion): 3 arched-roof Đà Lạt translucent flower & strawberry greenhouses east of Ga Đà Lạt (clear NORTH of railway trestle trackZ = gaZ + 5.8!)
  for (let gh = 0; gh < 3; gh++) {
    const gx = gaX + 16.5;
    const gz = gaZ - 12.5 + gh * 6.5;
    const gy = Math.max(
      ctx.getHeight(gx, gz),
      ctx.getHeight(gx - 4.2, gz - 2.2),
      ctx.getHeight(gx + 4.2, gz - 2.2),
      ctx.getHeight(gx - 4.2, gz + 2.2),
      ctx.getHeight(gx + 4.2, gz + 2.2)
    );
    w2DlStone.push(new THREE.BoxGeometry(8.8, 4.4, 4.8).translate(gx, gy - 2.2, gz));
    w2DlGlass.push(
      colorizeForMerge(new THREE.BoxGeometry(8.4, 2.2, 4.4).translate(gx, gy + 1.1, gz), '#d8eef2'),
      colorizeForMerge(new THREE.CylinderGeometry(2.2, 2.2, 8.4, 6, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).translate(gx, gy + 2.2, gz), '#e4f6fa')
    );
    // Interior raised strawberry/hydrangea troughs & warm grow-lamp bar
    w2DlWood.push(
      new THREE.BoxGeometry(7.2, 0.58, 0.95).translate(gx, gy + 0.35, gz - 1.1),
      new THREE.BoxGeometry(7.2, 0.58, 0.95).translate(gx, gy + 0.35, gz + 1.1)
    );
    w2DlArch.push(colorizeForMerge(new THREE.BoxGeometry(7.0, 0.12, 0.14).translate(gx, gy + 2.85, gz), '#ffda66'));
  }
  // 389 (Area Expansion): Extended timber-trestle wooden railway track east of Ga Đà Lạt (grounded piers & handrail posts!)
  w2DlWood.push(
    new THREE.BoxGeometry(14.0, 0.24, 2.2).translate(gaX + 18.0, gaTopY + 0.12, trackZ),
    new THREE.BoxGeometry(14.0, 0.10, 0.10).translate(gaX + 18.0, gaTopY + 0.95, trackZ - 1.05),
    new THREE.BoxGeometry(14.0, 0.10, 0.10).translate(gaX + 18.0, gaTopY + 0.95, trackZ + 1.05)
  );
  for (let tr = 0; tr < 4; tr++) {
    const tx = gaX + 13.0 + tr * 3.4;
    const tGy = ctx.getHeight(tx, trackZ) - 0.5;
    const pierH = Math.max(2.0, gaTopY - tGy);
    w2DlWood.push(
      new THREE.CylinderGeometry(0.14, 0.16, pierH, 5).translate(tx, tGy + pierH * 0.5, trackZ),
      new THREE.CylinderGeometry(0.05, 0.06, 0.92, 5).translate(tx, gaTopY + 0.52, trackZ - 1.05),
      new THREE.CylinderGeometry(0.05, 0.06, 0.92, 5).translate(tx, gaTopY + 0.52, trackZ + 1.05)
    );
  }
  // 390–391: Ga Đà Lạt steam water-tower tank & platform luggage trolley
  w2DlWood.push(
    new THREE.CylinderGeometry(0.14, 0.16, 3.8, 5).translate(gaX - 11.5, gaTopY + 1.9, trackZ - 3.5),
    new THREE.CylinderGeometry(1.15, 1.15, 1.85, 6).translate(gaX - 11.5, gaTopY + 4.45, trackZ - 3.5),
    new THREE.BoxGeometry(1.35, 0.55, 0.78).translate(gaX + 1.8, gaTopY + 0.45, gaZ + 3.8)
  );
  // 392–393: Nhà Sàn K'Ho pitched roof & notched ladder + Hồ Đa Thiện pier handrails
  w2DlWood.push(
    new THREE.ConeGeometry(4.6, 2.6, 4).rotateY(Math.PI * 0.25).translate(khX, khY + 5.85, khZ),
    new THREE.BoxGeometry(0.55, 2.4, 0.14).rotateZ(0.45).translate(khX + 3.4, khY + 1.15, khZ),
    new THREE.BoxGeometry(5.2, 0.10, 0.10).translate(dtPierX, lakeY + 1.38, dtPierZ - 0.98),
    new THREE.BoxGeometry(5.2, 0.10, 0.10).translate(dtPierX, lakeY + 1.38, dtPierZ + 0.98)
  );
  // 394–396: Lâm Viên flower-cart kiosk (with 4 canopy posts!), Nhà Thờ Con Gà stone grotto shrine & Langbiang hitching post (with 2 grounded legs!)
  w2DlArch.push(
    colorizeForMerge(new THREE.BoxGeometry(1.85, 0.95, 1.05).translate(sqX - 10.2, sqTopY + 0.55, sqZ + 2.5), '#d9534f'),
    colorizeForMerge(new THREE.BoxGeometry(1.95, 0.14, 1.25).translate(sqX - 10.2, sqTopY + 2.05, sqZ + 2.5), '#f4c526')
  );
  for (const cxO of [-0.85, 0.85]) {
    for (const czO of [-0.48, 0.48]) {
      w2DlWood.push(new THREE.CylinderGeometry(0.04, 0.045, 1.15, 5).translate(sqX - 10.2 + cxO, sqTopY + 1.50, sqZ + 2.5 + czO));
    }
  }
  w2DlStone.push(
    new THREE.ConeGeometry(1.65, 2.4, 5).translate(chX + 7.5, ctx.getHeight(chX + 7.5, chZ + 4.5) + 1.2, chZ + 4.5),
    new THREE.BoxGeometry(0.65, 1.45, 0.28).translate(cx + 12.2, terraceY + 0.72, cz - 7.5)
  );
  const hpY = ctx.getHeight(cx + 18.5, cz - 5.0);
  w2DlWood.push(
    new THREE.BoxGeometry(2.6, 0.12, 0.12).translate(cx + 18.5, hpY + 1.05, cz - 5.0),
    new THREE.CylinderGeometry(0.07, 0.08, 1.30, 5).translate(cx + 17.3, hpY + 0.45, cz - 5.0),
    new THREE.CylinderGeometry(0.07, 0.08, 1.30, 5).translate(cx + 19.7, hpY + 0.45, cz - 5.0)
  );

  const w2DlGlassM = new THREE.Mesh(mergeNormalized(w2DlGlass), dalatGlassMat);
  w2DlGlassM.castShadow = false;
  const w2DlWoodM = new THREE.Mesh(mergeNormalized(w2DlWood), ctx.materials.darkWood);
  w2DlWoodM.castShadow = false;
  const w2DlStoneM = new THREE.Mesh(mergeNormalized(w2DlStone), ctx.materials.stone);
  w2DlStoneM.castShadow = false;
  const w2DlArchM = new THREE.Mesh(mergeNormalized(w2DlArch), flowerMat);
  w2DlArchM.castShadow = false;
  group.add(w2DlGlassM, w2DlWoodM, w2DlStoneM, w2DlArchM);

  // Wave 3 Upgrades (Items 777–800): Đà Lạt Crazy-House Organic Pine Villas & Sky-Bridge,
  // Langbiang Radar Hill 1,929m Radome Bastion, Stepped Hydrangea Terraces, Ga Đà Lạt Semaphore & Lake Pergola
  const w3DlWood: THREE.BufferGeometry[] = [];
  const w3DlStone: THREE.BufferGeometry[] = [];
  const w3DlFlower: THREE.BufferGeometry[] = [];
  const w3DlPlaster: THREE.BufferGeometry[] = [];
  const w3DlGold: THREE.BufferGeometry[] = [];

  // 777–781: Crazy-House-inspired whimsical organic pine villas 1 & 2 linked by curved timber sky-bridge (cx - 28, cz + 22)
  const ch1X = cx - 28.0;
  const ch1Z = cz + 22.0;
  const ch1Y = Math.max(
    ctx.getHeight(ch1X, ch1Z),
    ctx.getHeight(ch1X - 3.2, ch1Z - 3.2),
    ctx.getHeight(ch1X + 3.2, ch1Z + 3.2)
  );
  const ch2X = cx - 20.5;
  const ch2Z = cz + 25.5;
  const ch2Y = Math.max(
    ctx.getHeight(ch2X, ch2Z),
    ctx.getHeight(ch2X - 2.6, ch2Z - 2.6),
    ctx.getHeight(ch2X + 2.6, ch2Z + 2.6)
  );
  // 777–778: Villa 1 deep retaining skirt (-3.2m), gnarled-bark cylindrical turret, tilted conical roof & round window frames
  w3DlStone.push(new THREE.BoxGeometry(6.8, 6.4, 6.8).translate(ch1X, ch1Y - 3.0, ch1Z));
  w3DlWood.push(
    new THREE.CylinderGeometry(2.15, 2.65, 5.2, 6).translate(ch1X, ch1Y + 2.6, ch1Z),
    new THREE.CylinderGeometry(0.18, 2.95, 3.4, 6).rotateZ(0.14).translate(ch1X + 0.18, ch1Y + 6.75, ch1Z)
  );
  w3DlGold.push(new THREE.CylinderGeometry(0.58, 0.58, 0.24, 6).rotateZ(Math.PI * 0.5).translate(ch1X + 2.35, ch1Y + 3.2, ch1Z));
  // 779–781: Villa 2 companion organic treehouse, elevated timber sky-bridge with grounded piers & stone mushroom stools
  const sbX = (ch1X + ch2X) * 0.5;
  const sbZ = (ch1Z + ch2Z) * 0.5;
  const sbTopY = Math.max(ch1Y, ch2Y) + 2.45;
  const sbGroundY = ctx.getHeight(sbX, sbZ) - 1.2;
  const sbPierH = Math.max(3.6, sbTopY - sbGroundY);
  w3DlStone.push(new THREE.BoxGeometry(5.4, 6.0, 5.4).translate(ch2X, ch2Y - 2.8, ch2Z));
  w3DlWood.push(
    new THREE.CylinderGeometry(1.75, 2.15, 4.4, 6).translate(ch2X, ch2Y + 2.2, ch2Z),
    new THREE.ConeGeometry(2.45, 2.8, 6).rotateZ(-0.12).translate(ch2X - 0.14, ch2Y + 5.65, ch2Z),
    // Elevated sky-bridge & deeply grounded mid-span support pier
    new THREE.BoxGeometry(8.4, 0.26, 1.45).rotateY(-0.42).translate(sbX, sbTopY, sbZ),
    new THREE.CylinderGeometry(0.18, 0.24, sbPierH, 5).translate(sbX, sbGroundY + sbPierH * 0.5, sbZ)
  );
  w3DlStone.push(
    new THREE.CylinderGeometry(0.45, 0.18, 0.58, 6).translate(ch1X + 3.6, ch1Y + 0.32, ch1Z - 2.4),
    new THREE.CylinderGeometry(0.45, 0.18, 0.58, 6).translate(ch1X + 4.8, ch1Y + 0.32, ch1Z - 1.6)
  );

  // 782–786: Đỉnh Radar Langbiang 1,929m octagonal concrete bastion, white radome cupola, steel antenna mast & viewing deck (cx - 16, cz - 14)
  const rdX = cx - 16.0;
  const rdZ = cz - 14.0;
  const rdY = Math.max(
    ctx.getHeight(rdX, rdZ),
    ctx.getHeight(rdX - 4.2, rdZ - 4.2),
    ctx.getHeight(rdX + 4.2, rdZ + 4.2),
    ctx.getHeight(rdX - 4.2, rdZ + 4.2),
    ctx.getHeight(rdX + 4.2, rdZ - 4.2)
  );
  w3DlStone.push(
    new THREE.CylinderGeometry(4.6, 5.0, 7.2, 6).translate(rdX, rdY - 3.3, rdZ),
    new THREE.CylinderGeometry(3.4, 3.6, 2.2, 6).translate(rdX, rdY + 1.35, rdZ),
    // 786: Stepped stone summit trail linking to overlook terrace
    new THREE.BoxGeometry(2.6, 0.45, 5.4).translate(rdX + 4.2, rdY - 0.15, rdZ + 4.2)
  );
  // 783: Iconic white cylindrical/geodesic radome cupola seated flush atop bastion
  w3DlPlaster.push(
    new THREE.CylinderGeometry(2.35, 2.55, 2.15, 6).translate(rdX, rdY + 3.45, rdZ),
    new THREE.ConeGeometry(2.35, 1.35, 6).translate(rdX, rdY + 5.15, rdZ)
  );
  // 784–785: Tall steel radar lattice antenna mast, twin parabolic dishes, timber viewing deck & brass elevation plaque
  w3DlGold.push(
    new THREE.CylinderGeometry(0.10, 0.24, 9.2, 5).translate(rdX - 3.2, rdY + 4.85, rdZ - 2.6),
    new THREE.CylinderGeometry(0.85, 0.18, 0.35, 6).rotateZ(Math.PI * 0.45).translate(rdX - 2.6, rdY + 7.2, rdZ - 2.6),
    new THREE.BoxGeometry(0.95, 0.55, 0.12).translate(rdX + 4.2, rdY + 1.35, rdZ)
  );
  w3DlWood.push(
    new THREE.BoxGeometry(3.4, 0.24, 5.2).translate(rdX + 4.4, rdY + 0.35, rdZ),
    new THREE.BoxGeometry(0.10, 0.95, 5.2).translate(rdX + 6.0, rdY + 0.88, rdZ)
  );

  // 787–790: 3 stepped stone-retained Vườn Hoa Cẩm Tú Cầu (Hydrangea) terraces, multi-tone blossoms, white photo arch & Hoa Dã Quỳ borders (cx + 12, cz + 26)
  const hyColors = ['#5fa8e6', '#8a7be0', '#e37ba8'];
  for (let tr = 0; tr < 3; tr++) {
    const tx = cx + 12.0;
    const tz = cz + 24.0 + tr * 3.8;
    const ty = Math.max(ctx.getHeight(tx, tz), ctx.getHeight(tx - 4.5, tz), ctx.getHeight(tx + 4.5, tz));
    w3DlStone.push(new THREE.BoxGeometry(9.6, 3.2, 3.2).translate(tx, ty - 1.4, tz));
    for (let fl = 0; fl < 5; fl++) {
      w3DlFlower.push(
        colorizeForMerge(new THREE.ConeGeometry(0.72, 0.65, 5).translate(tx - 3.6 + fl * 1.8, ty + 0.48, tz), hyColors[(tr + fl) % 3])
      );
    }
  }
  // 789: White photo-frame arch & stairs on hydrangea terrace
  const hyArchY = ctx.getHeight(cx + 12.0, cz + 27.8);
  w3DlPlaster.push(
    new THREE.BoxGeometry(0.22, 2.8, 0.22).translate(cx + 10.6, hyArchY + 1.4, cz + 27.8),
    new THREE.BoxGeometry(0.22, 2.8, 0.22).translate(cx + 13.4, hyArchY + 1.4, cz + 27.8),
    new THREE.BoxGeometry(3.1, 0.28, 0.28).translate(cx + 12.0, hyArchY + 2.85, cz + 27.8)
  );
  // 790: Hoa Dã Quỳ wild sunflower borders flanking Jeep apron (organic leafy bushes + golden blossom clusters)
  for (let dq = 0; dq < 4; dq++) {
    const dqz = cz - 9.0 + dq * 2.2;
    const dqy = ctx.getHeight(cx + 16.5, dqz);
    const bush = new THREE.IcosahedronGeometry(0.48, 1);
    bush.scale(1.15, 0.62, 1.15);
    bush.translate(cx + 16.5, dqy + 0.24, dqz);
    w3DlFlower.push(colorizeForMerge(bush, '#3a6b28'));
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + dq * 0.7;
      const bloom = new THREE.IcosahedronGeometry(0.18, 0);
      bloom.translate(cx + 16.5 + Math.cos(ba) * 0.24, dqy + 0.52 + (b % 2) * 0.08, dqz + Math.sin(ba) * 0.24);
      w3DlFlower.push(colorizeForMerge(bloom, '#f5c71a'));
    }
  }

  // 791–800: Ga Đà Lạt semaphore signal & platform benches, greenhouse cisterns, Hồ Đa Thiện 4-post pergola & swan boat,
  // Lâm Viên artichoke lamps, Nhà Thờ Con Gà steps, Nhà Sàn K'Ho gong rack, K'Lang & H'Biang floral ring & pine clusters
  const dtPergX = lakeX + 5.8;
  const dtPergZ = lakeZ - 5.2;
  const dtPergY = Math.max(
    ctx.getHeight(dtPergX, dtPergZ),
    ctx.getHeight(dtPergX - 1.8, dtPergZ - 1.5),
    ctx.getHeight(dtPergX + 1.8, dtPergZ + 1.5)
  );
  w3DlStone.push(new THREE.BoxGeometry(4.4, 3.6, 3.6).translate(dtPergX, dtPergY - 1.7, dtPergZ));
  w3DlWood.push(
    // 791–792: Ga Đà Lạt semaphore signal post & platform benches
    new THREE.CylinderGeometry(0.08, 0.10, 4.6, 5).translate(gaX + 11.2, gaTopY + 2.3, trackZ - 1.8),
    new THREE.BoxGeometry(1.85, 0.45, 0.55).translate(gaX - 3.5, gaTopY + 0.35, gaZ + 4.2),
    new THREE.BoxGeometry(1.85, 0.45, 0.55).translate(gaX + 4.5, gaTopY + 0.35, gaZ + 4.2),
    // 793: Greenhouse rainwater cistern barrels
    new THREE.CylinderGeometry(0.42, 0.42, 1.15, 6).translate(gaX + 11.6, ctx.getHeight(gaX + 11.6, gaZ) + 0.58, gaZ),
    // 794: Hồ Đa Thiện lakeside 4-post timber pine pergola (seated cleanly on Hồ Đa Thiện shore at lakeX + 5.8, lakeZ - 5.2!)
    new THREE.BoxGeometry(4.2, 0.18, 3.4).translate(dtPergX, dtPergY + 2.85, dtPergZ),
    new THREE.CylinderGeometry(0.09, 0.11, 2.95, 5).translate(dtPergX - 1.8, dtPergY + 1.40, dtPergZ - 1.5),
    new THREE.CylinderGeometry(0.09, 0.11, 2.95, 5).translate(dtPergX + 1.8, dtPergY + 1.40, dtPergZ - 1.5),
    new THREE.CylinderGeometry(0.09, 0.11, 2.95, 5).translate(dtPergX - 1.8, dtPergY + 1.40, dtPergZ + 1.5),
    new THREE.CylinderGeometry(0.09, 0.11, 2.95, 5).translate(dtPergX + 1.8, dtPergY + 1.40, dtPergZ + 1.5),
    // 797–799: Nhà Thờ Con Gà benches, Nhà Sàn K'Ho outdoor gong rack & K'Lang/H'Biang totem posts
    new THREE.BoxGeometry(1.85, 0.45, 0.55).translate(chX + 5.2, ctx.getHeight(chX + 5.2, chZ + 6.5) + 0.25, chZ + 6.5),
    new THREE.CylinderGeometry(0.06, 0.07, 2.25, 5).translate(khX + 5.2, khY + 0.72, khZ - 1.2),
    new THREE.CylinderGeometry(0.06, 0.07, 2.25, 5).translate(khX + 5.2, khY + 0.72, khZ + 1.2),
    new THREE.BoxGeometry(0.08, 0.08, 2.6).translate(khX + 5.2, khY + 1.80, khZ)
  );
  // 791 semaphore blade, 795 white swan-boat silhouette on Hồ Đa Thiện, 796 Lâm Viên artichoke lamps & 798 K'Ho bronze gongs
  w3DlGold.push(
    new THREE.BoxGeometry(1.15, 0.24, 0.08).rotateZ(0.28).translate(gaX + 11.7, gaTopY + 4.25, trackZ - 1.8),
    new THREE.CylinderGeometry(0.28, 0.28, 0.06, 6).rotateZ(Math.PI * 0.5).translate(khX + 5.2, khY + 1.35, khZ - 0.55),
    new THREE.CylinderGeometry(0.28, 0.28, 0.06, 6).rotateZ(Math.PI * 0.5).translate(khX + 5.2, khY + 1.35, khZ + 0.55)
  );
  w3DlPlaster.push(
    new THREE.BoxGeometry(2.2, 0.58, 1.15).translate(dtPierX + 1.8, lakeY + 0.35, dtPierZ + 2.4),
    new THREE.CylinderGeometry(0.14, 0.22, 1.15, 5).translate(dtPierX + 2.6, lakeY + 0.95, dtPierZ + 2.4)
  );
  for (const s of [-1, 1]) {
    w3DlWood.push(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 5).translate(sqX + s * 8.5, sqTopY + 1.6, sqZ + 6.5));
    for (let k = 0; k < 2; k++) {
      w3DlFlower.push(
        colorizeForMerge(
          new THREE.PlaneGeometry(0.92, 0.72).rotateY(k * Math.PI * 0.5).translate(sqX + s * 8.5, sqTopY + 3.45, sqZ + 6.5),
          '#3ea862'
        )
      );
    }
  }
  // 800: Replaced legacy cones with botanical canopy already integrated in DaLatHighlandPineAndFlowerFoliage.

  const w3DlWoodM = new THREE.Mesh(mergeNormalized(w3DlWood), ctx.materials.darkWood);
  w3DlWoodM.castShadow = false;
  const w3DlStoneM = new THREE.Mesh(mergeNormalized(w3DlStone), ctx.materials.stone);
  w3DlStoneM.castShadow = false;
  const w3DlFlowerM = new THREE.Mesh(mergeNormalized(w3DlFlower), flowerMat);
  w3DlFlowerM.castShadow = false;
  const w3DlPlasterM = new THREE.Mesh(mergeNormalized(w3DlPlaster), ctx.materials.whitePlaster);
  w3DlPlasterM.castShadow = false;
  const w3DlGoldM = new THREE.Mesh(mergeNormalized(w3DlGold), ctx.materials.gold);
  w3DlGoldM.castShadow = false;
  group.add(w3DlWoodM, w3DlStoneM, w3DlFlowerM, w3DlPlasterM, w3DlGoldM);

  // Wave 4 Upgrades (Items 1175–1200): French Colonial Pine Villa, Đồi Chè Cầu Đất Tea Sky-Deck
  // & Windmill, 4th Rose Greenhouse, Ga Đà Lạt 2nd Carriage, Stairway to Heaven & Đà Lạt Horse Carriage
  const w4DlWood: THREE.BufferGeometry[] = [];
  const w4DlStone: THREE.BufferGeometry[] = [];
  const w4DlFlower: THREE.BufferGeometry[] = [];
  const w4DlPlaster: THREE.BufferGeometry[] = [];
  const w4DlGold: THREE.BufferGeometry[] = [];
  const w4DlGlass: THREE.BufferGeometry[] = [];

  // 1175–1178: Biệt Thự Pháp Cổ Đà Lạt (French Colonial Pine Villa at cx - 38.0, cz + 6.0)
  const fvDlX = cx - 38.0;
  const fvDlZ = cz + 6.0;
  const fvDlY = Math.max(ctx.getHeight(fvDlX, fvDlZ), ctx.getHeight(fvDlX - 4.5, fvDlZ - 4.0), ctx.getHeight(fvDlX + 4.5, fvDlZ + 4.0));
  w4DlStone.push(new THREE.BoxGeometry(9.2, 6.8, 8.2).translate(fvDlX, fvDlY - 3.2, fvDlZ));
  w4DlFlower.push(
    colorizeForMerge(new THREE.BoxGeometry(7.2, 5.4, 6.2).translate(fvDlX - 0.5, fvDlY + 2.85, fvDlZ), '#e6b85c'),
    colorizeForMerge(new THREE.ConeGeometry(5.6, 2.8, 4).rotateY(Math.PI * 0.25).translate(fvDlX - 0.5, fvDlY + 6.90, fvDlZ), '#b8422a')
  );
  w4DlPlaster.push(new THREE.BoxGeometry(0.95, 7.6, 0.95).translate(fvDlX - 3.6, fvDlY + 4.0, fvDlZ - 2.2));
  w4DlWood.push(new THREE.BoxGeometry(2.2, 0.22, 6.0).translate(fvDlX + 3.8, fvDlY + 3.25, fvDlZ));
  for (const pzO of [-2.6, -0.85, 0.85, 2.6]) {
    w4DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 3.25, 5).translate(fvDlX + 4.6, fvDlY + 1.65, fvDlZ + pzO));
  }

  // 1179–1181: Đồi Chè Cầu Đất (Cầu Đất Tea-Hill Wooden Sky-Deck, tea rows & iconic windmill at cx + 34.0, cz - 8.0)
  const cdX = cx + 34.0;
  const cdZ = cz - 8.0;
  const cdY = Math.max(ctx.getHeight(cdX, cdZ), ctx.getHeight(cdX - 5.0, cdZ - 4.0), ctx.getHeight(cdX + 5.0, cdZ + 4.0));
  w4DlStone.push(new THREE.BoxGeometry(9.6, 6.2, 7.6).translate(cdX, cdY - 2.9, cdZ));
  w4DlWood.push(
    new THREE.BoxGeometry(10.0, 0.26, 8.0).translate(cdX, cdY + 0.25, cdZ),
    new THREE.BoxGeometry(10.0, 0.10, 0.10).translate(cdX, cdY + 1.25, cdZ + 3.8),
    new THREE.BoxGeometry(3.6, 0.18, 3.2).translate(cdX - 2.2, cdY + 3.05, cdZ - 1.2)
  );
  for (const ox of [-3.8, -0.6]) {
    for (const oz of [-2.6, 0.2]) {
      w4DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 3.0, 5).translate(cdX + ox, cdY + 1.55, cdZ + oz));
    }
  }
  for (let tr = 0; tr < 4; tr++) {
    w4DlFlower.push(
      colorizeForMerge(new THREE.BoxGeometry(8.5, 0.65, 0.95).translate(cdX, cdY + 0.45, cdZ - 5.5 - tr * 1.8), '#2d7430')
    );
  }
  // 1181: Iconic white-and-gold highland wind-turbine / windmill tower
  w4DlPlaster.push(new THREE.CylinderGeometry(0.24, 0.48, 12.5, 6).translate(cdX + 4.2, cdY + 6.4, cdZ - 3.2));
  for (let bl = 0; bl < 3; bl++) {
    w4DlGold.push(new THREE.BoxGeometry(0.32, 4.2, 0.10).rotateZ((bl * Math.PI * 2) / 3).translate(cdX + 4.2, cdY + 12.6, cdZ - 2.8));
  }

  // 1182–1185: 4th Rose Greenhouse, Ga Đà Lạt switch-house, 2nd mahogany carriage & clock post
  const gh4X = gaX + 26.5;
  const gh4Z = gaZ - 6.0;
  const gh4Y = Math.max(ctx.getHeight(gh4X, gh4Z), ctx.getHeight(gh4X - 4.2, gh4Z - 2.2), ctx.getHeight(gh4X + 4.2, gh4Z + 2.2));
  w4DlStone.push(new THREE.BoxGeometry(8.8, 4.4, 4.8).translate(gh4X, gh4Y - 2.2, gh4Z));
  w4DlGlass.push(
    colorizeForMerge(new THREE.BoxGeometry(8.4, 2.2, 4.4).translate(gh4X, gh4Y + 1.1, gh4Z), '#f5d8e2'),
    colorizeForMerge(new THREE.CylinderGeometry(2.2, 2.2, 8.4, 6, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).translate(gh4X, gh4Y + 2.2, gh4Z), '#fae6ee')
  );
  w4DlWood.push(
    new THREE.BoxGeometry(2.6, 2.4, 2.2).translate(gaX + 12.5, gaTopY + 1.2, trackZ + 3.2),
    new THREE.ConeGeometry(2.1, 1.05, 4).rotateY(Math.PI * 0.25).translate(gaX + 12.5, gaTopY + 2.88, trackZ + 3.2),
    new THREE.BoxGeometry(7.0, 2.35, 2.25).translate(gaX + 16.5, gaTopY + 1.45, trackZ)
  );

  // 1186–1200: Lâm Viên boardwalk, Crazy-House mushroom gazebo, Hồ Đa Thiện ticket booth & heart raft,
  // K'Ho Cây Nêu, Stairway to Heaven photo prop, Đà Lạt horse carriage & outer pines
  w4DlWood.push(
    new THREE.BoxGeometry(8.2, 0.24, 3.2).translate(sqX + 12.5, sqTopY + 0.15, sqZ - 9.5),
    // 1191: Crazy-House mushroom gazebo
    new THREE.CylinderGeometry(0.09, 0.11, 2.8, 5).translate(ch2X + 4.5, ch2Y + 1.4, ch2Z),
    // 1194: Hồ Đa Thiện pedalo ticket booth (4 grounded posts + roof)
    new THREE.BoxGeometry(2.6, 0.18, 2.2).translate(dtPierX + 1.8, lakeY + 2.65, dtPierZ - 2.4),
    new THREE.CylinderGeometry(0.06, 0.08, 2.75, 5).translate(dtPierX + 0.65, lakeY + 1.32, dtPierZ - 3.35),
    new THREE.CylinderGeometry(0.06, 0.08, 2.75, 5).translate(dtPierX + 2.95, lakeY + 1.32, dtPierZ - 3.35),
    new THREE.CylinderGeometry(0.06, 0.08, 2.75, 5).translate(dtPierX + 0.65, lakeY + 1.32, dtPierZ - 1.45),
    new THREE.CylinderGeometry(0.06, 0.08, 2.75, 5).translate(dtPierX + 2.95, lakeY + 1.32, dtPierZ - 1.45),
    // 1196: Nhà Sàn K'Ho outdoor Cây Nêu pole & fire-pit
    new THREE.CylinderGeometry(0.08, 0.12, 6.8, 5).translate(khX + 5.8, khY + 3.4, khZ + 3.2)
  );
  // 1195: Cafe sunshade umbrella roof (moved to terracotta/ceramic trim rather than flower mesh)
  w4DlWood.push(
    new THREE.CylinderGeometry(0.05, 0.06, 2.5, 6).translate(ch2X + 4.5, ch2Y + 1.85, ch2Z)
  );
  w4DlPlaster.push(
    new THREE.CylinderGeometry(0.18, 2.05, 0.92, 8).translate(ch2X + 4.5, ch2Y + 3.15, ch2Z)
  );
  w4DlFlower.push(
    colorizeForMerge(new THREE.CylinderGeometry(1.85, 1.85, 0.24, 6).translate(lakeX, lakeY + 0.32, lakeZ), '#e84393')
  );
  // 1197: White "Stairway to Heaven" (Nấc Thang Lên Thiên Đường) photo-prop on Hydrangea Terraces
  for (let st = 0; st < 7; st++) {
    w4DlPlaster.push(new THREE.BoxGeometry(1.45, 0.18, 0.42).translate(cx + 18.5, ctx.getHeight(cx + 18.5, cz + 26.0) + 0.35 + st * 0.42, cz + 26.0 - st * 0.38));
  }
  w4DlGold.push(new THREE.CylinderGeometry(0.04, 0.30, 0.65, 6).translate(khX + 5.8, khY + 7.1, khZ + 3.2));
  // 1200: Scenic outer highland canopy upgraded in DaLatHighlandPineAndFlowerFoliage.

  const w4DlWoodM = new THREE.Mesh(mergeNormalized(w4DlWood), ctx.materials.darkWood);
  w4DlWoodM.castShadow = false;
  const w4DlStoneM = new THREE.Mesh(mergeNormalized(w4DlStone), ctx.materials.stone);
  w4DlStoneM.castShadow = false;
  const w4DlFlowerM = new THREE.Mesh(mergeNormalized(w4DlFlower), flowerMat);
  w4DlFlowerM.castShadow = false;
  const w4DlPlasterM = new THREE.Mesh(mergeNormalized(w4DlPlaster), ctx.materials.whitePlaster);
  w4DlPlasterM.castShadow = false;
  const w4DlGoldM = new THREE.Mesh(mergeNormalized(w4DlGold), ctx.materials.gold);
  w4DlGoldM.castShadow = false;
  const w4DlGlassM = new THREE.Mesh(mergeNormalized(w4DlGlass), dalatGlassMat);
  w4DlGlassM.castShadow = false;
  group.add(w4DlWoodM, w4DlStoneM, w4DlFlowerM, w4DlPlasterM, w4DlGoldM, w4DlGlassM);

  // Wave 5 Upgrades (Items 1576–1598, 1600): 2nd French Colonial Pine Villa, Đà Lạt Flower Garden
  // Pergola & Seasonal Parterres, Ga Đà Lạt Steam Water-Tower Crane, Baggage Cart & Langbiang Coffee Kiosk
  const w5DlWood: THREE.BufferGeometry[] = [];
  const w5DlStone: THREE.BufferGeometry[] = [];
  const w5DlFlower: THREE.BufferGeometry[] = [];
  const w5DlPlaster: THREE.BufferGeometry[] = [];
  const w5DlGold: THREE.BufferGeometry[] = [];

  // 1576–1581: Biệt Thự Pháp Cổ #2 (2nd French Colonial Pine Villa at cx - 38.0, cz - 14.0)
  const fv2X = cx - 38.0;
  const fv2Z = cz - 14.0;
  const fv2Y = Math.max(ctx.getHeight(fv2X, fv2Z), ctx.getHeight(fv2X - 4.5, fv2Z - 4.0), ctx.getHeight(fv2X + 4.5, fv2Z + 4.0));
  w5DlStone.push(new THREE.BoxGeometry(9.2, 6.8, 8.2).translate(fv2X, fv2Y - 3.25, fv2Z));
  w5DlFlower.push(
    colorizeForMerge(new THREE.BoxGeometry(7.0, 5.2, 6.0).translate(fv2X - 0.5, fv2Y + 2.75, fv2Z), '#eed6a0'),
    colorizeForMerge(new THREE.ConeGeometry(5.5, 2.7, 4).rotateY(Math.PI * 0.25).translate(fv2X - 0.5, fv2Y + 6.65, fv2Z), '#a93b28'),
    // 1581: Hydrangea & mimosa flowerbed borders
    colorizeForMerge(new THREE.BoxGeometry(5.8, 0.58, 1.15).translate(fv2X + 4.8, fv2Y + 0.42, fv2Z - 2.4), '#5c92e8'),
    colorizeForMerge(new THREE.BoxGeometry(5.8, 0.58, 1.15).translate(fv2X + 4.8, fv2Y + 0.42, fv2Z + 2.4), '#f4c430')
  );
  // 1578–1580: Dormer, stone chimney, 4-post covered veranda & stone gate pillars
  w5DlPlaster.push(
    new THREE.BoxGeometry(1.45, 1.25, 1.65).translate(fv2X + 1.8, fv2Y + 5.85, fv2Z),
    new THREE.BoxGeometry(0.95, 7.4, 0.95).translate(fv2X - 3.5, fv2Y + 3.9, fv2Z + 2.2)
  );
  w5DlWood.push(new THREE.BoxGeometry(2.2, 0.22, 5.8).translate(fv2X + 3.8, fv2Y + 3.18, fv2Z));
  for (const pzO of [-2.5, -0.85, 0.85, 2.5]) {
    w5DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 3.20, 5).translate(fv2X + 4.6, fv2Y + 1.60, fv2Z + pzO));
  }
  w5DlStone.push(
    new THREE.BoxGeometry(0.75, 2.1, 0.75).translate(fv2X + 6.8, fv2Y + 1.05, fv2Z - 1.8),
    new THREE.BoxGeometry(0.75, 2.1, 0.75).translate(fv2X + 6.8, fv2Y + 1.05, fv2Z + 1.8)
  );
  w5DlGold.push(new THREE.BoxGeometry(0.16, 0.28, 3.4).translate(fv2X + 6.8, fv2Y + 2.25, fv2Z));

  // 1582–1590: Vườn Hoa Thành Phố Đà Lạt (Flower Garden Terrace, Pergola & Seasonal Parterres at cx + 20.0, cz + 16.0)
  const fgX = cx + 20.0;
  const fgZ = cz + 16.0;
  const fgY = Math.max(ctx.getHeight(fgX, fgZ), ctx.getHeight(fgX - 4.8, fgZ - 4.2), ctx.getHeight(fgX + 4.8, fgZ + 4.2));
  w5DlStone.push(new THREE.BoxGeometry(10.0, 5.6, 8.8).translate(fgX, fgY - 2.65, fgZ));
  // 1583–1584: Whitewashed floral archway & 4-post hydrangea pergola
  w5DlPlaster.push(
    new THREE.CylinderGeometry(0.10, 0.12, 3.4, 5).translate(fgX - 4.6, fgY + 1.70, fgZ - 1.5),
    new THREE.CylinderGeometry(0.10, 0.12, 3.4, 5).translate(fgX - 4.6, fgY + 1.70, fgZ + 1.5),
    new THREE.BoxGeometry(0.28, 0.34, 3.4).translate(fgX - 4.6, fgY + 3.42, fgZ)
  );
  w5DlWood.push(
    new THREE.BoxGeometry(4.2, 0.18, 3.4).translate(fgX + 1.8, fgY + 3.05, fgZ),
    new THREE.BoxGeometry(2.2, 0.46, 0.56).translate(fgX + 1.8, fgY + 0.42, fgZ),
    new THREE.BoxGeometry(1.85, 0.46, 0.54).translate(fgX - 1.8, fgY + 0.42, fgZ + 3.2),
    // 1589: Decorative garden windmill ornament
    new THREE.CylinderGeometry(0.45, 0.72, 3.2, 6).translate(fgX - 1.8, fgY + 1.72, fgZ - 2.6)
  );
  for (const ox of [-0.1, 3.7]) {
    for (const oz of [-1.4, 1.4]) {
      w5DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 3.05, 5).translate(fgX + ox, fgY + 1.52, fgZ + oz));
    }
  }
  for (let bl = 0; bl < 4; bl++) {
    w5DlGold.push(new THREE.BoxGeometry(0.22, 2.2, 0.08).rotateZ((bl * Math.PI) / 2).translate(fgX - 1.8, fgY + 3.25, fgZ - 2.0));
  }
  // 1585–1588: 4 stepped circular seasonal flowerbed parterres
  const parterreSpecs: Array<[number, number, string]> = [
    [-2.4, 0.6, '#5c92e8'],
    [-0.2, 2.6, '#f4c430'],
    [2.8, -2.8, '#f28db2'],
    [3.2, 2.8, '#8e6bd6']
  ];
  for (const [px, pz, col] of parterreSpecs) {
    w5DlFlower.push(colorizeForMerge(new THREE.CylinderGeometry(1.05, 1.25, 0.52, 6).translate(fgX + px, fgY + 0.42, fgZ + pz), col));
  }

  // 1591–1598, 1600: Ga Đà Lạt steam water-tower crane, baggage cart, clock-arch gantry, cog-rail buffer stop,
  // Hồ Đa Thiện 2nd swan-boat & floral heart-arch, Langbiang summit coffee kiosk, Lâm Viên artichoke bollards & outer pines
  w5DlWood.push(
    // 1591–1594: Steam water-tower crane, baggage handcart, clock-arch gantry & cog-rail buffer stop
    new THREE.CylinderGeometry(0.18, 0.24, 4.4, 6).translate(gaX + 18.5, gaTopY + 2.2, trackZ - 3.2),
    new THREE.BoxGeometry(1.85, 0.18, 0.18).translate(gaX + 18.5, gaTopY + 4.2, trackZ - 2.4),
    new THREE.BoxGeometry(1.35, 0.52, 0.85).translate(gaX + 1.2, gaTopY + 0.42, gaZ + 4.4),
    new THREE.CylinderGeometry(0.08, 0.10, 3.8, 5).translate(gaX + 6.5, gaTopY + 1.9, gaZ + 4.2),
    new THREE.CylinderGeometry(0.08, 0.10, 3.8, 5).translate(gaX + 10.5, gaTopY + 1.9, gaZ + 4.2),
    new THREE.BoxGeometry(4.4, 0.32, 0.24).translate(gaX + 8.5, gaTopY + 3.78, gaZ + 4.2),
    new THREE.BoxGeometry(0.55, 1.15, 2.2).translate(gaX + 21.5, gaTopY + 0.62, trackZ)
  );
  w5DlGold.push(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 6).rotateX(Math.PI * 0.5).translate(gaX + 8.5, gaTopY + 4.18, gaZ + 4.2));
  // 1595–1596: Hồ Đa Thiện 2nd white swan-boat & lakeside floral heart-arch
  w5DlPlaster.push(
    new THREE.BoxGeometry(2.2, 0.58, 1.15).translate(dtPierX - 2.4, lakeY + 0.35, dtPierZ + 2.2),
    new THREE.CylinderGeometry(0.14, 0.22, 1.15, 5).translate(dtPierX - 1.6, lakeY + 0.95, dtPierZ + 2.2),
    new THREE.BoxGeometry(2.6, 2.8, 0.28).translate(dtPierX - 2.8, lakeY + 1.55, dtPierZ - 2.2)
  );
  // 1597–1598: Đỉnh Langbiang 4-post summit coffee kiosk & Lâm Viên artichoke bollards
  const lkX = cx - 10.5;
  const lkZ = cz - 14.5;
  const lkY = Math.max(ctx.getHeight(lkX, lkZ), ctx.getHeight(lkX - 2.0, lkZ - 1.8), ctx.getHeight(lkX + 2.0, lkZ + 1.8));
  w5DlStone.push(new THREE.BoxGeometry(4.4, 4.8, 3.8).translate(lkX, lkY - 2.25, lkZ));
  w5DlWood.push(
    new THREE.BoxGeometry(3.8, 0.20, 3.2).translate(lkX, lkY + 2.95, lkZ),
    new THREE.BoxGeometry(2.6, 0.88, 0.72).translate(lkX, lkY + 0.58, lkZ)
  );
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.3, 1.3]) {
      w5DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 2.95, 5).translate(lkX + ox, lkY + 1.48, lkZ + oz));
    }
  }
  for (const s of [-1, 1]) {
    w5DlGold.push(new THREE.CylinderGeometry(0.16, 0.22, 0.95, 6).translate(sqX + s * 11.5, sqTopY + 0.55, sqZ - 5.5));
    for (let k = 0; k < 2; k++) {
      w5DlFlower.push(
        colorizeForMerge(
          new THREE.PlaneGeometry(0.68, 0.54).rotateY(k * Math.PI * 0.5).translate(sqX + s * 11.5, sqTopY + 1.25, sqZ - 5.5),
          '#3ea862'
        )
      );
    }
  }
  // 1600: Distant outer highland canopy upgraded in DaLatHighlandPineAndFlowerFoliage.

  const w5DlWoodM = new THREE.Mesh(mergeNormalized(w5DlWood), ctx.materials.darkWood);
  w5DlWoodM.castShadow = false;
  const w5DlStoneM = new THREE.Mesh(mergeNormalized(w5DlStone), ctx.materials.stone);
  w5DlStoneM.castShadow = false;
  const w5DlFlowerM = new THREE.Mesh(mergeNormalized(w5DlFlower), flowerMat);
  w5DlFlowerM.castShadow = false;
  const w5DlPlasterM = new THREE.Mesh(mergeNormalized(w5DlPlaster), ctx.materials.whitePlaster);
  w5DlPlasterM.castShadow = false;
  const w5DlGoldM = new THREE.Mesh(mergeNormalized(w5DlGold), ctx.materials.gold);
  w5DlGoldM.castShadow = false;
  group.add(w5DlWoodM, w5DlStoneM, w5DlFlowerM, w5DlPlasterM, w5DlGoldM);

  // Wave 17 Real-Photo QC Upgrades (Đà Lạt Langbiang):
  // Radar Hill panoramic coin-operated viewing binoculars along the overlook terrace,
  // K'Lang & H'Biang statue Tây Nguyên ethnic headwear/sash & stepped stone flower-curb border,
  // and carved summit directional trail signpost near the East archway!
  const w17DlBronze: THREE.BufferGeometry[] = [];
  const w17DlStone: THREE.BufferGeometry[] = [];
  const w17DlWood: THREE.BufferGeometry[] = [];
  const w17DlGold: THREE.BufferGeometry[] = [];

  // 2 Radar Hill coin-operated panoramic viewing binoculars along the southern/SW overlook balustrade
  for (const bAng of [Math.PI * 0.58, Math.PI * 0.88]) {
    const bx = cx + Math.cos(bAng) * 12.2;
    const bz = cz + Math.sin(bAng) * 12.2;
    addCyl(w17DlBronze, 0.16, 0.22, 0.18, 6, bx, terraceY + 0.09, bz);
    addCyl(w17DlBronze, 0.07, 0.08, 1.25, 6, bx, terraceY + 0.78, bz);
    for (const side of [-0.08, 0.08]) {
      const rx = bx + Math.cos(bAng + Math.PI * 0.5) * side;
      const rz = bz + Math.sin(bAng + Math.PI * 0.5) * side;
      addCyl(w17DlGold, 0.055, 0.045, 0.44, 6, rx, terraceY + 1.48, rz, 0, -bAng, Math.PI * 0.46);
    }
  }
  // K'Lang & H'Biang statue stepped stone flower-bed border + ethnic Central Highlands headwear & woven sash relief
  addCyl(w17DlStone, 2.25, 2.42, 0.28, 8, statX, terraceY + 0.14, statZ);
  addBox(w17DlGold, 2.42, 0.10, 2.42, statX, terraceY + 1.42, statZ);
  addCone(w17DlBronze, 0.22, 0.20, 6, statX - 0.16, terraceY + 4.18, statZ + 0.04);
  addCyl(w17DlGold, 0.28, 0.26, 0.14, 6, statX - 0.24, terraceY + 2.86, statZ, 0, 0, -0.10);
  addCyl(w17DlGold, 0.25, 0.24, 0.14, 6, statX + 0.22, terraceY + 2.76, statZ, 0, 0, 0.12);
  // Langbiang summit directional trail signpost grounded on East terrace approach
  addCyl(w17DlWood, 0.08, 0.10, 2.65, 6, cx + 11.8, terraceY + 1.32, cz + 4.2);
  addBox(w17DlWood, 0.95, 0.22, 0.08, cx + 12.22, terraceY + 2.38, cz + 4.2, 0.25);
  addBox(w17DlWood, 0.90, 0.22, 0.08, cx + 11.42, terraceY + 2.02, cz + 4.2, -0.35);

  const w17DlBronzeM = new THREE.Mesh(mergeNormalized(w17DlBronze), ctx.materials.bronze);
  w17DlBronzeM.castShadow = false;
  const w17DlStoneM = new THREE.Mesh(mergeNormalized(w17DlStone), ctx.materials.stone);
  w17DlStoneM.castShadow = false;
  w17DlStoneM.receiveShadow = true;
  const w17DlWoodM = new THREE.Mesh(mergeNormalized(w17DlWood), ctx.materials.darkWood);
  w17DlWoodM.castShadow = false;
  const w17DlGoldM = new THREE.Mesh(mergeNormalized(w17DlGold), ctx.materials.gold);
  w17DlGoldM.castShadow = false;
  group.add(w17DlBronzeM, w17DlStoneM, w17DlWoodM, w17DlGoldM);

  // Wave 23 Real-Photo QC Upgrades (Đà Lạt Langbiang):
  // Rustic highland-pine wooden trailhead arch framing the East summit approach corridor
  // plus a slatted pine-ridge panoramic viewing bench & trail-map lectern on the NE overlook terrace!
  const w23DlWood: THREE.BufferGeometry[] = [];
  const w23DlStone: THREE.BufferGeometry[] = [];
  const w23DlGold: THREE.BufferGeometry[] = [];

  // Wooden trailhead arch at (cx + 19.2, cz) — pine-free East corridor, grounded deeply on ridge slope
  const w23ArchX = cx + 19.2;
  const w23ArchZ = cz;
  const w23ArchY = Math.min(ctx.getHeight(w23ArchX, w23ArchZ - 2.3), ctx.getHeight(w23ArchX, w23ArchZ + 2.3));
  for (const w23Side of [-1, 1]) {
    const w23Pz = w23ArchZ + w23Side * 2.3;
    // Deep stone post footing + heavy highland-pine log column + diagonal knee brace
    addBox(w23DlStone, 0.72, 1.45, 0.72, w23ArchX, w23ArchY - 0.35, w23Pz);
    addCyl(w23DlWood, 0.16, 0.20, 4.15, 6, w23ArchX, w23ArchY + 2.35, w23Pz);
    addBox(w23DlWood, 0.16, 0.16, 1.15, w23ArchX, w23ArchY + 3.62, w23Pz - w23Side * 0.52, 0, w23Side * 0.72, 0);
    // Flanking low trailhead log bollards
    addCyl(w23DlWood, 0.12, 0.14, 1.25, 5, w23ArchX + 1.45, w23ArchY + 0.45, w23Pz + w23Side * 0.85);
  }
  // Double timber cross-lintel beams, pitched gable shingle canopy roof & brass crest plaque
  addBox(w23DlWood, 0.28, 0.26, 5.4, w23ArchX, w23ArchY + 4.15, w23ArchZ);
  addBox(w23DlWood, 0.22, 0.18, 5.0, w23ArchX, w23ArchY + 3.58, w23ArchZ);
  addBox(w23DlWood, 0.92, 0.10, 5.7, w23ArchX - 0.36, w23ArchY + 4.54, w23ArchZ, 0, 0, 0.36);
  addBox(w23DlWood, 0.92, 0.10, 5.7, w23ArchX + 0.36, w23ArchY + 4.54, w23ArchZ, 0, 0, -0.36);
  addBox(w23DlWood, 0.18, 0.18, 5.8, w23ArchX, w23ArchY + 4.74, w23ArchZ);
  addBox(w23DlGold, 0.34, 0.42, 1.85, w23ArchX, w23ArchY + 3.86, w23ArchZ);

  // Pine-ridge panoramic viewing bench & trail-map lectern on the NE overlook terrace (r = 13.04m < 14.2m)
  const w23BenchX = cx + 12.2;
  const w23BenchZ = cz - 4.6;
  const w23BenchYaw = 0.36;
  const w23BCos = Math.cos(w23BenchYaw);
  const w23BSin = Math.sin(w23BenchYaw);
  // 3 grounded timber bench leg trestles
  for (const w23Bo of [-0.95, 0.0, 0.95]) {
    const w23Lx = w23BenchX + w23BSin * w23Bo;
    const w23Lz = w23BenchZ + w23BCos * w23Bo;
    addBox(w23DlWood, 0.56, 0.44, 0.12, w23Lx, terraceY + 0.22, w23Lz, w23BenchYaw);
    // Backrest support uprights
    addBox(w23DlWood, 0.10, 0.58, 0.10, w23Lx - w23BCos * 0.24, terraceY + 0.68, w23Lz + w23BSin * 0.24, w23BenchYaw, 0, 0.18);
  }
  // 3 contoured seat slats + 2 angled backrest slats + twin armrests
  for (const w23So of [-0.18, 0.0, 0.18]) {
    addBox(w23DlWood, 0.14, 0.06, 2.35, w23BenchX + w23BCos * w23So, terraceY + 0.46, w23BenchZ - w23BSin * w23So, w23BenchYaw);
  }
  for (const w23Bh of [0.68, 0.88]) {
    addBox(w23DlWood, 0.06, 0.14, 2.35, w23BenchX - w23BCos * 0.26, terraceY + w23Bh, w23BenchZ + w23BSin * 0.26, w23BenchYaw, 0, 0.18);
  }
  for (const w23Ao of [-1.14, 1.14]) {
    addBox(w23DlWood, 0.52, 0.08, 0.10, w23BenchX + w23BSin * w23Ao, terraceY + 0.66, w23BenchZ + w23BCos * w23Ao, w23BenchYaw);
  }
  // Trail-map lectern stand beside the viewing bench
  const w23MapX = w23BenchX + w23BSin * 1.65;
  const w23MapZ = w23BenchZ + w23BCos * 1.65;
  addBox(w23DlStone, 0.48, 0.16, 0.48, w23MapX, terraceY + 0.08, w23MapZ, w23BenchYaw);
  addCyl(w23DlWood, 0.06, 0.075, 1.05, 5, w23MapX, terraceY + 0.62, w23MapZ);
  addBox(w23DlGold, 0.56, 0.06, 0.78, w23MapX, terraceY + 1.16, w23MapZ, w23BenchYaw, 0, -0.42);

  const w23DlWoodM = new THREE.Mesh(mergeNormalized(w23DlWood), ctx.materials.darkWood);
  w23DlWoodM.castShadow = false;
  const w23DlStoneM = new THREE.Mesh(mergeNormalized(w23DlStone), ctx.materials.stone);
  w23DlStoneM.castShadow = false;
  w23DlStoneM.receiveShadow = true;
  const w23DlGoldM = new THREE.Mesh(mergeNormalized(w23DlGold), ctx.materials.gold);
  w23DlGoldM.castShadow = false;
  group.add(w23DlWoodM, w23DlStoneM, w23DlGoldM);

  group.add(stoneMesh, woodMesh, roofMesh, barkMesh, flowerMesh, bronzeMesh);
  ctx.scene.add(group);
  return group;
}

/**
 * 9. Biển hồ T'Nưng (-455, 42 lake / -405, 42 rim): 18m-tall traditional Gia Lai Nhà Rông
 *    axe-blade thatched communal longhouse anchored at (-404, 42) (y = 14m rim) with timber deck,
 *    grounded staircase stringers + basalt rim boulders framing the 85m sapphire crater lake.
 */
/**
 * Builds all 9 Central Vietnam & Central Highlands heritage landmarks and returns animated shader uniforms.
 */
export function buildVietnamCentralLandmarks(ctx: VietnamBuilderContext): VietnamCentralBuildResult {
  const animatedUniforms: Array<{ uTime: { value: number } }> = [];

  // Shared extra materials used across Central landmarks
  const imperialGoldRoofMat = ctx.huePack?.hoangLuuLyMat ?? new THREE.MeshStandardMaterial({
    color: '#c48534',
    normalMap: ctx.pbr.darkRoof.normalMap,
    roughnessMap: ctx.pbr.darkRoof.roughnessMap,
    roughness: 0.24,
    metalness: 0.12,
    side: THREE.DoubleSide
  });
  const foliageCanopyMat = new THREE.MeshStandardMaterial({
    color: '#3a7a30',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.42,
    roughness: 0.78,
    side: THREE.DoubleSide
  });
  if (!ctx.huePack?.hoangLuuLyMat) ctx.extraMaterials.push(imperialGoldRoofMat);
  ctx.extraMaterials.push(foliageCanopyMat);

  buildHueImperialCitadel(ctx, imperialGoldRoofMat, animatedUniforms);
  buildHoiAnAncientTown(ctx, animatedUniforms);
  buildDragonBridgeDaNang(ctx, animatedUniforms);
  buildSonDoongCave(ctx, animatedUniforms, foliageCanopyMat);
  buildPhongNhaGrotto(ctx);
  buildMySonSanctuaryComplex(ctx);
  buildPoshanuTowers(ctx);
  buildDaLatLangbiang(ctx);
  buildBienHoTNungComplex(ctx);

  return { animatedUniforms };
}
