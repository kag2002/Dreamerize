import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { buildHoiAnAncientTownComplex } from '../hoiAnAncientTownBuilder';
import {
  buildMySonSanctuaryComplex,
  buildBienHoTNungComplex
} from '../mySonTayNguyenBuilder';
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
} from '../vietnamGeometryHelpers';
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
} from '../vietnamMotifHelpers';
import {
  addStrut,
  colorizeGeometry,
  transformGeometryXZY
} from '../../../vietnam/geometry/PartsBuilder';



export function addBox(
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


export function addCyl(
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


export function addCone(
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


export /**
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


export /**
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


export /**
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


export /**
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


export /**
 * Converts geometry to non-indexed with normals, uvs, and uniform RGB vertex color so
 * multi-colored static props (lanterns, flower clusters, pines) merge into a single draw call.
 */
function colorizeForMerge(geo: THREE.BufferGeometry, hexColor: string): THREE.BufferGeometry {
  return colorizeGeometry(geo, hexColor);
}


export /**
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


export /**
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


export /**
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
