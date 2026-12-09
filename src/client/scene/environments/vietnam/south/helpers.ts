import * as THREE from 'three';
import {
  buildIndependencePalaceComplex,
  buildNotreDameSaigonComplex
} from '../saigonHeritageBuilder';
import {
  buildBenThanhMarketComplex,
  buildCaiRangFloatingMarketComplex
} from '../benThanhCaiRangBuilder';
import {
  VietnamBuilderContext,
  JunkBoatMotion,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBoatSaddleRoofGeometry,
  createChamTowerGeometry,
  createGothicSpireGeometry,
  createHueImperialHipRoofGeometry,
  createRoseWindowGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  mergeNormalized,
  mulberry32,
  noise2D
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createSculptedDeityParts,
  createChamReliefTympanumParts,
  createHistoricalTankParts,
  createAngularTankParts,
  createUH1HelicopterParts,
  createMangroveTreeParts,
  createGuardianBeastParts,
  createSmoothTaperedTubeGeometry,
  createRealisticAncientBanyanParts,
  createMotifBandParts,
  createBasReliefPanelParts,
  createBambooBriseSoleilParts,
  createLouverShutterParts,
  createCuaVongParts,
  createAncientStoneLanternParts,
  createLotusPetalRingParts,
  createBoatEyeParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  colorizeGeometry,
  createMergedMesh,
  transformGeometryXYZ
} from '../../../vietnam/geometry/PartsBuilder';



export /**
 * Translates and rotates (XYZ) a BufferGeometry in-place.
 */
function transformGeo(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0
): THREE.BufferGeometry {
  return transformGeometryXYZ(geo, x, y, z, rotY, rotX, rotZ);
}


export function makeMergedMesh(
  name: string,
  parts: THREE.BufferGeometry[],
  material: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  return createMergedMesh(name, parts, material, castShadow, receiveShadow);
}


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
  parts.push(transformGeometryXYZ(new THREE.BoxGeometry(w, h, d), x, y, z, rotY, rotX, rotZ));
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
  rotY = 0,
  rotX = 0,
  rotZ = 0
): void {
  parts.push(transformGeometryXYZ(new THREE.CylinderGeometry(rTop, rBot, h, segs), x, y, z, rotY, rotX, rotZ));
}


export function addColoredBox(
  parts: THREE.BufferGeometry[],
  color: THREE.ColorRepresentation,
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
  transformGeo(b, x, y, z, rotY, rotX, rotZ);
  parts.push(colorizeGeometry(b, color));
}


export function addColoredCylinder(
  parts: THREE.BufferGeometry[],
  color: THREE.ColorRepresentation,
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0
): void {
  const c = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  transformGeo(c, x, y, z, rotY, rotX, rotZ);
  parts.push(colorizeGeometry(c, color));
}


export /**
 * Creates a pitched hipped roof prism (colonial French-Vietnamese style) using a tapered pyramid frustum.
 */
function createHippedRoofGeometry(
  baseW: number,
  baseD: number,
  topW: number,
  topD: number,
  height: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 4, 4);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) * 2.0;
    const uz = pos.getZ(i) * 2.0;
    const radial = Math.max(Math.abs(ux), Math.abs(uz));
    const w = THREE.MathUtils.lerp(topWidthSafe(topW), baseW, radial);
    const d = THREE.MathUtils.lerp(topWidthSafe(topD), baseD, radial);
    pos.setXYZ(i, ux * w * 0.5, (1.0 - radial) * height, uz * d * 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}


export function topWidthSafe(v: number): number {
  return Math.max(0.05, v);
}


export /**
 * Adds a circular colonial clock face with bezel, 12 hour markers, and 10:10 clock hands.
 * Normal faces +Z when rotY = 0, or -Z when rotY = Math.PI.
 */
function addClockDial(
  faceParts: THREE.BufferGeometry[],
  bezelParts: THREE.BufferGeometry[],
  handParts: THREE.BufferGeometry[],
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  rotY: number
): void {
  const face = new THREE.CylinderGeometry(radius, radius, 0.16, 28);
  face.rotateX(Math.PI * 0.5);
  face.rotateY(rotY);
  face.translate(cx, cy, cz);
  faceParts.push(face);

  const bezel = new THREE.TorusGeometry(radius * 1.03, Math.max(0.08, radius * 0.08), 10, 28);
  bezel.rotateY(rotY);
  bezel.translate(cx, cy, cz);
  bezelParts.push(bezel);

  const zOff = 0.11;
  const handLong = new THREE.BoxGeometry(radius * 0.075, radius * 0.72, 0.07);
  handLong.translate(0, radius * 0.30, zOff);
  handLong.rotateZ(-0.55);
  handLong.rotateY(rotY);
  handLong.translate(cx, cy, cz);
  handParts.push(handLong);

  const handShort = new THREE.BoxGeometry(radius * 0.09, radius * 0.50, 0.07);
  handShort.translate(0, radius * 0.20, zOff);
  handShort.rotateZ(0.85);
  handShort.rotateY(rotY);
  handShort.translate(cx, cy, cz);
  handParts.push(handShort);

  const hub = new THREE.CylinderGeometry(radius * 0.08, radius * 0.08, 0.09, 10);
  hub.rotateX(Math.PI * 0.5);
  hub.translate(0, 0, zOff);
  hub.rotateY(rotY);
  hub.translate(cx, cy, cz);
  bezelParts.push(hub);

  for (let h = 0; h < 12; h++) {
    const ang = (h / 12) * Math.PI * 2.0;
    const tick = new THREE.BoxGeometry(radius * 0.06, radius * 0.14, 0.05);
    tick.translate(0, radius * 0.82, zOff);
    tick.rotateZ(ang);
    tick.rotateY(rotY);
    tick.translate(cx, cy, cz);
    handParts.push(tick);
  }
}


export function clampVal(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}


export function addColoredSphere(
  parts: THREE.BufferGeometry[],
  color: THREE.ColorRepresentation,
  radius: number,
  wSeg: number,
  hSeg: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1
): void {
  const g = new THREE.SphereGeometry(radius, wSeg, hSeg);
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
  g.translate(x, y, z);
  parts.push(colorizeGeometry(g, color));
}


export function addColoredCone(
  parts: THREE.BufferGeometry[],
  color: THREE.ColorRepresentation,
  radius: number,
  height: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0
): void {
  const g = new THREE.ConeGeometry(radius, height, segs);
  transformGeo(g, x, y, z, rotY, rotX, rotZ);
  parts.push(colorizeGeometry(g, color));
}


export /**
 * Adds a French-colonial wrought-iron Parisian streetlamp (base pedestal, fluted shaft, ornate bracket, warm globe).
 */
function addHeritageStreetlampParts(
  ironParts: THREE.BufferGeometry[],
  glowParts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  height = 4.6,
  doubleGlobe = false
): void {
  addCyl(ironParts, 0.22, 0.30, 0.65, 8, x, y + 0.32, z);
  addCyl(ironParts, 0.08, 0.14, height - 0.8, 8, x, y + 0.65 + (height - 0.8) * 0.5, z);
  addCyl(ironParts, 0.16, 0.10, 0.22, 8, x, y + height - 0.15, z);
  if (doubleGlobe) {
    addBox(ironParts, 1.35, 0.08, 0.08, x, y + height - 0.12, z);
    for (const sx of [-0.62, 0.62]) {
      addCyl(ironParts, 0.12, 0.06, 0.16, 8, x + sx, y + height - 0.02, z);
      glowParts.push(new THREE.SphereGeometry(0.24, 6, 5).translate(x + sx, y + height + 0.20, z));
      addCyl(ironParts, 0.04, 0.16, 0.14, 8, x + sx, y + height + 0.44, z);
    }
  } else {
    glowParts.push(new THREE.SphereGeometry(0.26, 6, 5).translate(x, y + height + 0.14, z));
    addCyl(ironParts, 0.04, 0.18, 0.16, 8, x, y + height + 0.40, z);
  }
}


export /**
 * Creates a shimmering animated water-jet ShaderMaterial for the Independence Palace fountain arcs.
 */
function createAnimatedFountainJetMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: { uTime: { value: number } };
} {
  const uniforms = { uTime: { value: 0.0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float flow = fract(vUv.x * 3.5 - uTime * 2.1);
        float streak = 0.58 + 0.42 * sin(flow * 6.28318);
        float edge = 1.0 - smoothstep(0.32, 0.5, abs(vUv.y - 0.5));
        vec3 col = mix(vec3(0.76, 0.93, 0.98), vec3(1.0, 1.0, 1.0), streak);
        float alpha = clamp(edge * (0.48 + 0.36 * streak), 0.15, 0.86);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  return { material, uniforms };
}
