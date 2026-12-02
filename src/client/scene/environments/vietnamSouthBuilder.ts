import * as THREE from 'three';
import {
  buildIndependencePalaceComplex,
  buildNotreDameSaigonComplex
} from './saigonHeritageBuilder';
import {
  buildBenThanhMarketComplex,
  buildCaiRangFloatingMarketComplex
} from './benThanhCaiRangBuilder';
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
} from './vietnamGeometryHelpers';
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
} from './vietnamMotifHelpers';
import {
  colorizeGeometry,
  createMergedMesh,
  transformGeometryXYZ
} from '../vietnam/geometry/PartsBuilder';

/**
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

function makeMergedMesh(
  name: string,
  parts: THREE.BufferGeometry[],
  material: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  return createMergedMesh(name, parts, material, castShadow, receiveShadow);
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
  parts.push(transformGeometryXYZ(new THREE.BoxGeometry(w, h, d), x, y, z, rotY, rotX, rotZ));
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
  rotY = 0,
  rotX = 0,
  rotZ = 0
): void {
  parts.push(transformGeometryXYZ(new THREE.CylinderGeometry(rTop, rBot, h, segs), x, y, z, rotY, rotX, rotZ));
}

function addColoredBox(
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

function addColoredCylinder(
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

/**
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

function topWidthSafe(v: number): number {
  return Math.max(0.05, v);
}

/**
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

function clampVal(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function addColoredSphere(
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

function addColoredCone(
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

/**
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

/**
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

// ============================================================================
// 1. Chợ Bến Thành — TP. Hồ Chí Minh (-108, 190), facing north -Z
//    Expanded 98m × 66m cruciform open-portal market hall, 28.5m clock tower,
//    Biên Hòa ceramic reliefs, 24 bustling merchant stalls & heritage streetlamps
// ============================================================================
function buildIndependencePalace(ctx: VietnamBuilderContext): void {
  buildIndependencePalaceComplex(ctx);
}

function buildNotreDameSaigon(ctx: VietnamBuilderContext): void {
  buildNotreDameSaigonComplex(ctx);
}

// 4. Địa đạo Củ Chi & Đền Tưởng Niệm Bến Dược — TP. Hồ Chí Minh (-255, 270)
//    Authentic 0.55m trapdoors, 40m zigzag trench, cut-away command bunker,
//    wrecked M41 tank, Hoàng Cầm GPU smoke + cassava pot, 9-story 39m Bến Dược
//    octagonal tower with 4-sided stairs (Bug B16 fixed), Tam Quan & Memorial Hall
// ============================================================================
function buildCuChiTunnels(ctx: VietnamBuilderContext): void {
  const cx = -255;
  const cz = 270;
  const yCenter = ctx.getHeight(cx, cz);

  const group = new THREE.Group();
  group.name = 'CuChiTunnelsComplex';
  group.position.set(cx, yCenter, cz);

  const roofParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const creamParts: THREE.BufferGeometry[] = [];
  const ochrePierParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const natureParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const graniteParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const tankArmorParts: THREE.BufferGeometry[] = [];
  const tankDarkParts: THREE.BufferGeometry[] = [];

  const relY = (lx: number, lz: number) => ctx.getHeight(cx + lx, cz + lz) - yCenter;

  // 1. Authentic Flush 0.45m × 0.45m Secret Trapdoors (ref 67_ham_bi_mat_cu_chi_detail.jpg)
  // Removed tall red soil mounds; lids rest cleanly beside the flush ground openings with fixed rotateY/translate!
  const hatchCoords: Array<[number, number, number]> = [
    [-8.5, -9.0, 0.22],
    [1.5, -7.5, -0.35],
    [-3.5, -13.0, 0.08]
  ];
  const leafRand = mulberry32(67551);
  for (const [hx, hz, yaw] of hatchCoords) {
    const hy = relY(hx, hz);

    // FIX CC-04: Organic dry-leaf camouflage discs & fully flush sunken wooden collar (NO bright raised wood border — ref 67!)
    for (let lf = 0; lf < 14; lf++) {
      const la = leafRand() * Math.PI * 2;
      const lr = 0.24 + leafRand() * 0.82;
      const leafDisc = new THREE.CircleGeometry(0.11 + leafRand() * 0.08, 5);
      leafDisc.rotateX(-Math.PI * 0.5);
      leafDisc.rotateY(leafRand() * Math.PI);
      leafDisc.translate(hx + Math.cos(la) * lr, hy + 0.016 + (lf % 3) * 0.004, hz + Math.sin(la) * lr);
      natureParts.push(colorizeGeometry(leafDisc, lf % 2 === 0 ? '#5e4c28' : '#785e32'));
    }

    // Fully flush 0.45m × 0.45m timber collar sunken level with forest soil + dark drop shaft
    addBox(woodParts, 0.50, 0.06, 0.50, hx, hy - 0.015, hz, yaw);
    addBox(voidParts, 0.45, 0.52, 0.45, hx, hy - 0.22, hz, yaw);

    // Leaf-covered removable trapdoor lid resting flat/slightly tilted right beside the hole (fixed transform order!)
    const sideOff = 0.52;
    const lx = hx + Math.cos(yaw) * sideOff;
    const lz = hz - Math.sin(yaw) * sideOff;
    const lid = new THREE.BoxGeometry(0.47, 0.055, 0.47);
    lid.rotateX(0.08);
    lid.rotateY(yaw + 0.24);
    lid.translate(lx, hy + 0.05, lz);
    woodParts.push(lid);

    const leafCover = new THREE.BoxGeometry(0.49, 0.04, 0.49);
    leafCover.rotateX(0.08);
    leafCover.rotateY(yaw + 0.24);
    leafCover.translate(lx, hy + 0.095, lz);
    natureParts.push(colorizeGeometry(leafCover, '#6c5a30'));
  }

  // 1b. Iconic Varnished Wooden Củ Chi Welcome Board at Forest Entry (freestanding, NO fake roof cap — ref 31_dia_dao_cu_chi.jpg)
  const wbx = -3.0;
  const wbz = -22.2;
  const wby = relY(wbx, wbz);
  for (const sx of [-2.25, 2.25]) {
    addCyl(woodParts, 0.11, 0.13, 3.0, 7, wbx + sx, wby + 1.45, wbz);
  }
  const welcomeSign = createSignagePlaqueMesh(
    {
      text: 'Kính chào quý khách!',
      subText: 'WELCOME TO THE CU CHI TUNNELS!',
      style: 'cu_chi_welcome',
      width: 4.8,
      height: 1.72,
      depth: 0.18,
      motifSeed: 3101
    },
    ctx
  );
  welcomeSign.name = 'CuChiWelcomeBoard';
  // [091][092][098] Packed-laterite jungle footpaths, directional trail signposts & rest benches beside Welcome Board
  for (const [fx, fz, fw, fl, fyaw] of [
    [-3.0, -14.5, 1.8, 15.0, 0.0],
    [-11.0, -9.5, 1.6, 15.0, 1.15],
    [-16.5, 3.0, 1.6, 16.0, 0.35],
    [6.5, -13.5, 2.2, 22.0, 1.55]
  ]) {
    addColoredBox(natureParts, '#8f5232', fw, 0.06, fl, fx, relY(fx, fz) + 0.03, fz, fyaw);
  }
  for (const [sxP, szP] of [[-12.5, -12.0], [-4.5, 2.0], [5.5, -15.5]]) {
    const syP = relY(sxP, szP);
    addCyl(woodParts, 0.06, 0.07, 1.85, 6, sxP, syP + 0.92, szP);
    addBox(woodParts, 0.95, 0.24, 0.08, sxP + 0.25, syP + 1.65, szP, 0.25);
  }
  addBox(woodParts, 2.2, 0.42, 0.48, wbx + 4.2, wby + 0.22, wbz + 1.2);
  // [081][082] B-52 Bomb Craters (*Hố Bom*) & Cut-Away 3-Level Underground Tunnel Cross-Section Diorama
  for (const [crX, crZ, crR] of [[-26.0, 2.0, 3.2], [-14.0, 18.0, 2.8]]) {
    const crY = relY(crX, crZ);
    const rim = new THREE.TorusGeometry(crR, 0.48, 5, 8);
    rim.rotateX(Math.PI * 0.5);
    rim.translate(crX, crY + 0.12, crZ);
    natureParts.push(colorizeGeometry(rim, '#7c4528'));
    addColoredCylinder(natureParts, '#3a6658', crR * 0.85, crR * 0.85, 0.08, 8, crX, crY + 0.04, crZ);
  }
  const dioX = -3.5;
  const dioZ = -3.0;
  const dioY = relY(dioX, dioZ);
  addColoredBox(natureParts, '#7a4226', 4.6, 2.8, 1.4, dioX, dioY + 1.4, dioZ);
  for (let lv = 0; lv < 3; lv++) {
    addBox(voidParts, 3.6, 0.55, 0.85, dioX, dioY + 0.45 + lv * 0.85, dioZ - 0.35);
    addBox(woodParts, 3.8, 0.12, 1.0, dioX, dioY + 0.18 + lv * 0.85, dioZ - 0.3);
  }
  addCyl(woodParts, 0.08, 0.08, 3.2, 6, dioX + 1.6, dioY + 1.6, dioZ);

  // 2. Sculpted Organic Clay Termite-Mound Concealed Air Vents
  const ventCoords: Array<[number, number, number]> = [
    [-14.5, 1.5, 2.25],
    [4.5, -13.5, 2.05],
    [-4.5, 10.5, 2.3],
    [-20.0, -14.5, 2.15]
  ];
  for (let i = 0; i < ventCoords.length; i++) {
    const [vx, vz, vh] = ventCoords[i];
    const vy = relY(vx, vz);
    const baseMound = createSculptedRockGeometry(510 + i * 29, 0.95, vh * 0.42, 0.92, 2);
    baseMound.translate(vx, vy + vh * 0.32, vz);
    natureParts.push(colorizeGeometry(baseMound, '#a65d38'));
    const spireMound = createSculptedRockGeometry(610 + i * 23, 0.54, vh * 0.44, 0.50, 2);
    spireMound.translate(vx + 0.12, vy + vh * 0.72, vz - 0.08);
    natureParts.push(colorizeGeometry(spireMound, '#94502f'));
    const sideSpire = createSculptedRockGeometry(710 + i * 19, 0.44, vh * 0.30, 0.42, 1);
    sideSpire.translate(vx + 0.55, vy + vh * 0.26, vz + 0.38);
    natureParts.push(colorizeGeometry(sideSpire, '#884728'));
    addBox(voidParts, 0.22, 0.26, 0.28, vx - 0.52, vy + 0.32, vz - 0.42, 0.5);
  }

  // 3. 40m Sunken Zigzag Earthen Communication Trench (spanning west jungle sector)
  const trenchPts: Array<[number, number]> = [
    [-31.0, -17.0],
    [-23.5, -12.5],
    [-16.0, -17.5],
    [-8.0, -13.0],
    [-1.0, -17.5],
    [5.5, -13.5]
  ];
  for (let i = 0; i < trenchPts.length - 1; i++) {
    const [x0, z0] = trenchPts[i];
    const [x1, z1] = trenchPts[i + 1];
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const my = relY(mx, mz);
    const segLen = Math.hypot(x1 - x0, z1 - z0) + 0.45;
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    // Dark recessed laterite trench channel floor + duckboards
    addColoredBox(natureParts, '#593320', 1.35, 0.14, segLen, mx, my + 0.04, mz, yaw);
    // Raised flanking earthen laterite parapet berms & timber revetment logs
    for (const side of [-1, 1]) {
      const ox = Math.cos(yaw) * side * 1.15;
      const oz = -Math.sin(yaw) * side * 1.15;
      addColoredBox(natureParts, '#9c5634', 1.05, 0.78, segLen, mx + ox, my + 0.36, mz + oz, yaw);
      addBox(woodParts, 0.14, 0.65, segLen * 0.96, mx + ox * 0.62, my + 0.32, mz + oz * 0.62, yaw);
    }
  }

  // [087][097] Overhead bamboo camouflage netting & sandbagged trench corner nest
  for (let i = 0; i < trenchPts.length - 1; i += 2) {
    const [x0, z0] = trenchPts[i];
    const [x1, z1] = trenchPts[i + 1];
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const my = relY(mx, mz);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    addColoredBox(natureParts, '#4b722c', 2.4, 0.08, 3.2, mx, my + 0.85, mz, yaw);
  }
  addColoredBox(natureParts, '#bda878', 1.8, 0.55, 1.8, -23.5, relY(-23.5, -12.5) + 0.42, -12.5);

  // 4. Cut-Away Walk-In Underground Command Bunker at (-18.5, -5.0) with Timber/Sandbag Roof
  const bkx = -18.5;
  const bkz = -5.0;
  const bky = relY(bkx, bkz);
  // Excavated earth side walls (front -Z left cut-away open so visitors can see inside!)
  addColoredBox(natureParts, '#7a4226', 6.8, 0.24, 5.4, bkx, bky + 0.08, bkz); // packed-earth floor
  addColoredBox(natureParts, '#8f4f2f', 6.8, 2.3, 0.75, bkx, bky + 1.15, bkz + 2.45); // rear wall
  for (const sx of [-1, 1]) {
    addColoredBox(natureParts, '#8f4f2f', 0.75, 2.3, 5.2, bkx + sx * 3.15, bky + 1.15, bkz);
    for (let p = -2; p <= 2; p++) {
      addCyl(woodParts, 0.12, 0.14, 2.35, 7, bkx + sx * 2.65, bky + 1.18, bkz + p * 1.05);
    }
  }
  // Heavy log timber roof beams + stacked burlap sandbags + camouflaged earth mound atop bunker
  for (let lg = -3; lg <= 3; lg++) {
    addCyl(woodParts, 0.16, 0.16, 5.8, 7, bkx + lg * 0.95, bky + 2.42, bkz, 0, Math.PI * 0.5, 0);
  }
  for (let row = 0; row < 2; row++) {
    for (let sb = -3; sb <= 3; sb++) {
      addColoredBox(natureParts, '#bda878', 0.84, 0.28, 0.52, bkx + sb * 0.88, bky + 2.68 + row * 0.26, bkz - 2.35);
    }
  }
  const bunkerMound = createSculptedRockGeometry(412, 3.8, 0.72, 2.9, 2);
  bunkerMound.translate(bkx, bky + 2.92, bkz + 0.25);
  natureParts.push(colorizeGeometry(bunkerMound, '#4e752c'));
  // Command map table, field benches & campaign map inside cut-away bunker
  addBox(woodParts, 2.6, 0.14, 1.4, bkx, bky + 0.92, bkz + 0.2);
  addColoredBox(natureParts, '#e5d8b2', 1.85, 0.04, 1.05, bkx, bky + 1.01, bkz + 0.2);
  addBox(woodParts, 2.4, 0.45, 0.42, bkx, bky + 0.34, bkz + 1.25);

  // [086] Wrecked M41 Walker Bulldog Tank with road-wheels & muzzle brake at (-23.0, +11.5)
  const tkx = -23.0;
  const tkz = 11.5;
  const tky = relY(tkx, tkz);
  const { armorParts: m41Armor, darkParts: m41Dark } = createAngularTankParts(tkx, tky - 0.12, tkz, 0.72, 0.92, 0.12);
  tankArmorParts.push(...m41Armor);
  tankDarkParts.push(...m41Dark);
  for (let rw = -2; rw <= 2; rw++) {
    for (const side of [-1.05, 1.05]) {
      addCyl(tankDarkParts, 0.28, 0.28, 0.22, 8, tkx + side, tky + 0.28, tkz + rw * 0.72, 0, 0, Math.PI * 0.5);
    }
  }

  // [083][085] Guerrilla Weapon-Making Workshop & Additional Booby-Trap Exhibits at (-7.5, +15.0)
  const wmx = -15.5;
  const wmz = 15.5;
  const wmy = relY(wmx, wmz);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(woodParts, 0.09, 0.11, 2.8, 6, wmx + ox, wmy + 1.4, wmz + oz);
    }
  }
  const wmRoof = createHippedRoofGeometry(4.4, 3.8, 0.2, 2.8, 1.45);
  wmRoof.translate(wmx, wmy + 2.8, wmz);
  natureParts.push(colorizeGeometry(wmRoof, '#b88c4a'));
  addBox(tankDarkParts, 0.65, 0.55, 0.35, wmx - 0.4, wmy + 0.45, wmz);
  addBox(woodParts, 1.2, 0.14, 0.8, wmx + 0.6, wmy + 0.75, wmz);
  // 2 additional booby-trap frames (hầm chông xoay & chông cầu)
  addBox(woodParts, 1.4, 0.18, 1.4, -3.5, relY(-3.5, 15.0) + 0.12, 15.0);
  addColoredSphere(natureParts, '#8f6b3e', 0.32, 6, 5, -3.5, relY(-3.5, 15.0) + 0.45, 15.0);

  // 6. Booby-Trap Exhibit Shelter at (-7.5, +15.0)
  const btx = -7.5;
  const btz = 15.0;
  const bty = relY(btx, btz);
  for (const px of [-2.0, 2.0]) {
    for (const pz of [-1.6, 1.6]) {
      addCyl(woodParts, 0.10, 0.12, 3.2, 7, btx + px, bty + 1.4, btz + pz);
    }
  }
  const btRoof = createHippedRoofGeometry(5.2, 4.4, 0.2, 3.6, 1.65);
  btRoof.translate(btx, bty + 2.95, btz);
  natureParts.push(colorizeGeometry(btRoof, '#b88c4a'));
  // Display trap pit frame with bamboo spikes
  addBox(woodParts, 2.4, 0.22, 1.8, btx, bty + 0.15, btz);
  addBox(voidParts, 1.9, 0.35, 1.3, btx, bty + 0.10, btz);
  for (let sp = -3; sp <= 3; sp++) {
    addColoredCone(natureParts, '#cbb16a', 0.05, 0.55, 5, btx + sp * 0.24, bty + 0.32, btz - 0.25);
    addColoredCone(natureParts, '#cbb16a', 0.05, 0.55, 5, btx + sp * 0.24, bty + 0.32, btz + 0.25);
  }

  // 7. Timber Thatched Hoàng Cầm Field Hearth Pavilion + Steaming Cassava Pot + GPU Ground-Hugging Smoke!
  const sx = -10.5;
  const sz = 4.5;
  const sy = relY(sx, sz);
  for (const px of [-2.6, 0, 2.6]) {
    for (const pz of [-2.1, 2.1]) {
      const post = new THREE.CylinderGeometry(0.13, 0.16, 4.4, 8);
      post.translate(sx + px, sy + 1.1, sz + pz);
      woodParts.push(post);
    }
  }
  // Timber field table with steamed golden cassava (*khoai mì*) platter, sesame-salt bowl & green-tea kettle
  addBox(woodParts, 2.8, 0.14, 1.4, sx - 0.8, sy + 0.88, sz);
  addBox(woodParts, 0.14, 0.88, 1.1, sx - 1.9, sy + 0.44, sz);
  addBox(woodParts, 0.14, 0.88, 1.1, sx + 0.3, sy + 0.44, sz);
  addColoredCylinder(natureParts, '#c49d56', 0.46, 0.42, 0.08, 10, sx - 0.9, sy + 0.98, sz);
  for (let cv = -1; cv <= 1; cv++) {
    addColoredCylinder(natureParts, '#f0d878', 0.08, 0.09, 0.34, 7, sx - 0.9 + cv * 0.16, sy + 1.07, sz, 0.4, 0, Math.PI * 0.5);
  }
  addColoredCylinder(natureParts, '#3a6e4c', 0.14, 0.18, 0.26, 8, sx - 0.1, sy + 1.06, sz - 0.2);

  // Earthen Hoàng Cầm smoke-diffusing stove hearth + steaming cassava pot + underground flue vent pipes
  const stove = new THREE.BoxGeometry(1.45, 0.88, 1.45);
  stove.translate(sx + 1.6, sy + 0.36, sz + 0.4);
  natureParts.push(colorizeGeometry(stove, '#8f5233'));
  // Steaming iron cassava pot resting atop stove
  addColoredCylinder(natureParts, '#3a3d42', 0.38, 0.34, 0.42, 8, sx + 1.6, sy + 0.98, sz + 0.4);
  addColoredCylinder(natureParts, '#c2c7cc', 0.34, 0.36, 0.08, 8, sx + 1.6, sy + 1.22, sz + 0.4);
  // [084] Horizontal Hoàng Cầm smoke-dispersing earthen flues + clay water jar (*lu nước*) & firewood stack
  addColoredCylinder(natureParts, '#7a6345', 0.11, 0.11, 3.2, 7, sx + 3.4, sy + 0.16, sz + 0.4, 0, 0, Math.PI * 0.5);
  addColoredCylinder(natureParts, '#7a6345', 0.11, 0.11, 2.6, 7, sx + 2.8, sy + 0.16, sz - 0.9, 0.55, 0, Math.PI * 0.5);
  addColoredCylinder(natureParts, '#9a5232', 0.34, 0.24, 0.65, 8, sx + 1.8, sy + 0.34, sz - 1.3);
  addBox(woodParts, 0.85, 0.36, 0.55, sx + 0.4, sy + 0.20, sz + 1.4);

  const thatchRoof = createHippedRoofGeometry(6.8, 5.8, 0.2, 5.0, 2.2);
  thatchRoof.translate(sx, sy + 3.15, sz);
  natureParts.push(colorizeGeometry(thatchRoof, '#b88c4a'));

  // 8. Authentic Non-Tapering SQUARE 9-Story Bến Dược Commemorative Tower (~39.2m tall — ref 97_den_ben_duoc_cu_chi.jpg)
  //    2-story square cream base pavilion + 4 continuous massive ochre-brown corner piers running straight up all 9 floors
  //    + 7 projecting chamfered white concrete balconies with red terracotta skirts & green glazed trim
  //    + 2-tier square top roof with pale-blue lotus mosaic gables + pair of monumental dragon-coiled gate pillars!
  const bx = 18.0;
  const bz = 10.0;
  const by = relY(bx, bz);

  // FIX CC-05: Monumental 28m × 28m Two-Tone Alternating Light/Dark Grey Granite Checkerboard Plaza surrounding Bến Dược Tower (ref 97!)
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      const isDark = (gx + gz) % 2 === 0;
      addColoredBox(
        natureParts,
        isDark ? '#70757a' : '#b8bcb9',
        3.94,
        0.16,
        3.94,
        bx + gx * 4.0,
        by + 0.04,
        bz + gz * 4.0
      );
    }
  }
  // Two-tier square granite plinth (grounded deep into soil up to +1.8m)
  addBox(graniteParts, 16.4, 2.2, 16.4, bx, by + 0.1, bz);
  addBox(graniteParts, 13.8, 0.85, 13.8, bx, by + 1.42, bz);

  // 4-Sided Granite Approach Stairs (N/S/E/W) climbing onto the 1.8m memorial plinth
  for (let dir = 0; dir < 4; dir++) {
    const a = (dir / 4) * Math.PI * 2;
    for (let st = 0; st < 6; st++) {
      const dist = 10.6 - st * 0.58;
      const stepH = 0.30 * (st + 1);
      const sxp = bx + Math.sin(a) * dist;
      const szp = bz + Math.cos(a) * dist;
      addBox(graniteParts, 3.8, stepH, 0.68, sxp, by + stepH * 0.5, szp, a);
    }
    for (const side of [-2.05, 2.05]) {
      const chDist = 9.15;
      const chX = bx + Math.sin(a) * chDist + Math.cos(a) * side;
      const chZ = bz + Math.cos(a) * chDist - Math.sin(a) * side;
      addBox(graniteParts, 0.34, 1.35, 3.8, chX, by + 0.92, chZ, a, 0.28, 0);
    }
  }

  // FIX CC-03: Monumental Ceramic Dragon Pillars tucked TIGHT against the 2 front base pavilion corners (bx ± 5.25, bz - 5.15) with arching dragons curving inward toward the tower axis (ref 97!)
  for (const side of [-1, 1]) {
    const px = bx + side * 5.25;
    const pz = bz - 5.15;
    const py = relY(px, pz);
    addBox(graniteParts, 1.55, 1.55, 1.55, px, py + 0.78, pz);
    addCyl(ochrePierParts, 0.44, 0.50, 7.6, 8, px, py + 5.25, pz);
    addBox(creamParts, 1.25, 0.48, 1.25, px, py + 9.25, pz);
    // Helical polychrome ceramic dragon coiling up corner pillar then arching gracefully INWARD toward tower axis!
    const coilPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const ang = t * Math.PI * 3.8 + (side > 0 ? 0 : Math.PI);
      coilPts.push(new THREE.Vector3(px + Math.cos(ang) * 0.54, py + 2.0 + t * 6.4, pz + Math.sin(ang) * 0.54));
    }
    // Arching dragon body sweeping inward toward tower center (y = 9.0 -> 12.6m)
    coilPts.push(
      new THREE.Vector3(bx + side * 4.1, py + 10.6, pz - 0.35),
      new THREE.Vector3(bx + side * 2.4, py + 12.1, pz - 0.45),
      new THREE.Vector3(bx + side * 1.15, py + 11.7, pz - 0.45)
    );
    const dragonTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 18, 0.16, 6, false);
    natureParts.push(colorizeGeometry(dragonTube, '#b8482c'));
    // Dragon head crest facing central tower axis + lotus crown finial
    addColoredSphere(natureParts, '#d9a438', 0.34, 7, 5, bx + side * 0.95, py + 11.7, pz - 0.48);
    addCyl(goldParts, 0.12, 0.34, 0.75, 8, px, py + 9.85, pz);
  }

  // Floors 1–2: Square 2-Story Cream Base Pavilion (10.6m × 10.6m, y = 1.8 .. 9.0m)
  const basePavY0 = by + 1.82;
  addBox(creamParts, 10.4, 3.6, 10.4, bx, basePavY0 + 1.8, bz);
  addBox(voidParts, 3.8, 2.9, 10.65, bx, basePavY0 + 1.45, bz);
  addBox(voidParts, 10.65, 2.9, 3.8, bx, basePavY0 + 1.45, bz);
  const baseRoof1 = createVietnameseCurvedRoofGeometry(13.2, 13.2, 9.8, 9.8, 1.35, 0.32);
  baseRoof1.translate(bx, basePavY0 + 3.55, bz);
  roofParts.push(baseRoof1);
  addColoredBox(natureParts, '#1f7a5c', 13.3, 0.14, 13.3, bx, basePavY0 + 3.52, bz);

  addBox(creamParts, 9.2, 3.4, 9.2, bx, basePavY0 + 5.5, bz);
  addBox(voidParts, 3.2, 2.4, 9.45, bx, basePavY0 + 5.45, bz);
  addBox(voidParts, 9.45, 2.4, 3.2, bx, basePavY0 + 5.45, bz);
  const baseRoof2 = createVietnameseCurvedRoofGeometry(11.8, 11.8, 8.2, 8.2, 1.25, 0.28);
  baseRoof2.translate(bx, basePavY0 + 7.15, bz);
  roofParts.push(baseRoof2);
  addColoredBox(natureParts, '#1f7a5c', 11.9, 0.14, 11.9, bx, basePavY0 + 7.12, bz);

  // Floors 3–9: NON-TAPERING SQUARE Tower Shaft (7.4m × 7.4m, y = 9.0 .. 31.4m)
  const shaftY0 = basePavY0 + 7.2;
  const numBalconyFloors = 7;
  const floorH = 3.18;
  const shaftTotalH = numBalconyFloors * floorH;

  // 4 Continuous Massive Ochre-Brown Corner Piers running straight up ALL 9 floors!
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(
        ochrePierParts,
        1.18,
        shaftTotalH + 7.4,
        1.18,
        bx + sx * 3.45,
        basePavY0 + (shaftTotalH + 7.4) * 0.5,
        bz + sz * 3.45
      );
    }
  }
  // Core white/cream plastered non-tapering square shaft inside the 4 ochre piers
  addBox(creamParts, 6.7, shaftTotalH, 6.7, bx, shaftY0 + shaftTotalH * 0.5, bz);

  // 7 Projecting Chamfered White Concrete Balconies skirted with Red Terracotta Tiles & Green Glazed Trim!
  for (let f = 0; f < numBalconyFloors; f++) {
    const fy = shaftY0 + f * floorH;
    // [088] Recessed dark doorway/window openings on all 4 faces + window lattice & eaves brackets
    addBox(voidParts, 2.6, 2.05, 6.95, bx, fy + 1.45, bz);
    addBox(voidParts, 6.95, 2.05, 2.6, bx, fy + 1.45, bz);
    addBox(goldParts, 2.2, 0.14, 7.02, bx, fy + 1.45, bz);
    addBox(goldParts, 7.02, 0.14, 2.2, bx, fy + 1.45, bz);

    // Projecting chamfered white concrete balcony slab & balustrade parapet
    const balcSlab = new THREE.CylinderGeometry(5.65, 5.65, 0.28, 8);
    balcSlab.rotateY(Math.PI / 8);
    balcSlab.translate(bx, fy + 0.14, bz);
    creamParts.push(balcSlab);

    for (const side of [-1, 1]) {
      addBox(creamParts, 7.6, 0.82, 0.22, bx, fy + 0.65, bz + side * 4.55);
      addBox(creamParts, 0.22, 0.82, 7.6, bx + side * 4.55, fy + 0.65, bz);
    }

    // Red terracotta tile skirt awning + green glazed ceramic trim band at every tier!
    const tierSkirt = createVietnameseCurvedRoofGeometry(9.8, 9.8, 7.2, 7.2, 0.92, 0.22);
    tierSkirt.translate(bx, fy + floorH - 0.55, bz);
    roofParts.push(tierSkirt);
    addColoredBox(natureParts, '#1f7a5c', 9.9, 0.12, 9.9, bx, fy + floorH - 0.58, bz);
  }

  // 2-Tier Square Top Roof Crown (y = 31.4 .. 39.2m) with Pale-Blue Lotus Mosaic Gables!
  const crownY0 = shaftY0 + shaftTotalH;
  const topRoof1 = createVietnameseCurvedRoofGeometry(11.4, 11.4, 7.0, 7.0, 2.35, 0.44);
  topRoof1.translate(bx, crownY0 - 0.15, bz);
  roofParts.push(topRoof1);
  addColoredBox(natureParts, '#1f7a5c', 11.5, 0.16, 11.5, bx, crownY0 - 0.18, bz);

  // Upper Lantern Pavilion & 4 Pale-Blue Lotus Mosaic Triangular Gables
  addBox(creamParts, 6.2, 2.15, 6.2, bx, crownY0 + 2.95, bz);
  for (let face = 0; face < 4; face++) {
    const rot = (face / 4) * Math.PI * 2;
    const gTri = new THREE.ConeGeometry(2.35, 1.95, 3);
    gTri.scale(1.0, 1.0, 0.14);
    gTri.translate(0, crownY0 + 3.05, 3.22);
    gTri.rotateY(rot);
    gTri.translate(bx, 0, bz);
    natureParts.push(colorizeGeometry(gTri, '#72b6de'));
    // Pink sculpted lotus bloom medallion centered inside each pale-blue mosaic gable
    const lBloom = new THREE.SphereGeometry(0.46, 8, 6);
    lBloom.scale(1.0, 0.85, 0.35);
    lBloom.translate(0, crownY0 + 2.85, 3.36);
    lBloom.rotateY(rot);
    lBloom.translate(bx, 0, bz);
    natureParts.push(colorizeGeometry(lBloom, '#e87ca0'));
  }

  const topRoof2 = createVietnameseCurvedRoofGeometry(7.8, 7.8, 0.65, 0.65, 2.65, 0.42);
  topRoof2.translate(bx, crownY0 + 3.95, bz);
  roofParts.push(topRoof2);
  addColoredBox(natureParts, '#1f7a5c', 7.9, 0.14, 7.9, bx, crownY0 + 3.92, bz);

  // Gilded Lotus Finial Spire crowning the 9-story square Bến Dược tower at ~39.2m!
  const finialY = crownY0 + 6.55;
  addCyl(goldParts, 0.18, 0.42, 0.85, 8, bx, finialY + 0.42, bz);
  addCyl(goldParts, 0.04, 0.18, 2.1, 8, bx, finialY + 1.85, bz);
  const towerOrb = new THREE.SphereGeometry(0.28, 10, 8);
  towerOrb.translate(bx, finialY + 1.0, bz);
  goldParts.push(towerOrb);

  // 9. Cổng Tam Quan Bến Dược (3-Bay Memorial Entrance Gate at (18.0, -14.0))
  const tqx = 18.0;
  const tqz = -14.0;
  const tqy = relY(tqx, tqz);
  addBox(graniteParts, 15.2, 0.8, 3.6, tqx, tqy + 0.2, tqz);
  const gateCols = [-6.4, -2.4, 2.4, 6.4];
  for (const gx of gateCols) {
    const isCenter = Math.abs(gx) < 3.0;
    const h = isCenter ? 6.4 : 4.6;
    addBox(graniteParts, 0.95, 0.6, 0.95, tqx + gx, tqy + 0.75, tqz);
    addCyl(crimsonParts, 0.28, 0.34, h, 10, tqx + gx, tqy + 0.8 + h * 0.5, tqz);
  }
  // Central & flanking curved terracotta roofs on Tam Quan
  const tqCenterRoof = createVietnameseCurvedRoofGeometry(7.2, 4.2, 2.2, 0.6, 2.4, 0.45);
  tqCenterRoof.translate(tqx, tqy + 7.1, tqz);
  roofParts.push(tqCenterRoof);
  for (const side of [-1, 1]) {
    const sideRoof = createVietnameseCurvedRoofGeometry(5.0, 3.6, 1.4, 0.5, 1.8, 0.35);
    sideRoof.translate(tqx + side * 4.5, tqy + 5.3, tqz);
    roofParts.push(sideRoof);
  }
  const tqPlaque = createSignagePlaqueMesh(
    {
      text: 'ĐỀN BẾN DƯỢC',
      subText: 'CỦ CHI ĐẤT THÉP',
      style: 'royal',
      width: 4.2,
      height: 0.95,
      depth: 0.16,
      motifSeed: 1995
    },
    ctx
  );
  tqPlaque.name = 'CuChiBenDuocGatePlaque';
  tqPlaque.position.set(tqx, tqy + 6.25, tqz - 0.45);
  tqPlaque.rotation.y = Math.PI;
  group.add(tqPlaque);

  // 10. Main Bến Dược Memorial Temple Hall (*Đền Tưởng Niệm*) at (18.0, +28.5)
  const mhx = 18.0;
  const mhz = 28.5;
  const mhy = relY(mhx, mhz);
  addBox(graniteParts, 20.4, 1.6, 13.6, mhx, mhy + 0.2, mhz);
  for (let st = 0; st < 4; st++) {
    addBox(graniteParts, 6.2, 0.28 * (st + 1), 0.75, mhx, mhy + 0.14 * (st + 1), mhz - 7.8 + st * 0.68);
  }
  for (let i = -3; i <= 3; i++) {
    addCyl(crimsonParts, 0.24, 0.28, 5.2, 8, mhx + i * 2.8, mhy + 3.6, mhz - 5.2);
    addCyl(crimsonParts, 0.24, 0.28, 5.2, 8, mhx + i * 2.8, mhy + 3.6, mhz + 5.2);
  }
  addBox(crimsonParts, 16.4, 4.8, 7.6, mhx, mhy + 3.4, mhz + 1.0);
  addBox(goldParts, 4.4, 1.4, 0.35, mhx, mhy + 2.6, mhz - 2.95);
  const hallRoof1 = createVietnameseCurvedRoofGeometry(21.6, 14.4, 14.2, 7.4, 3.2, 0.58);
  hallRoof1.translate(mhx, mhy + 6.1, mhz);
  const hallRoof2 = createHueImperialHipRoofGeometry(14.8, 7.8, 8.0, 0.8, 2.8, 0.45);
  hallRoof2.translate(mhx, mhy + 9.2, mhz);
  roofParts.push(hallRoof1, hallRoof2);
  const hallFinials = createRoofFinialSetParts(mhx, mhy + 11.98, mhz, 8.0, 0, 1.05, true);
  crimsonParts.push(...hallFinials.mainParts);
  goldParts.push(...hallFinials.goldParts);

  // [093][094][095][099][100] Twin Granite Flagpoles, Trống Đồng Pedestals, Stele Pavilion & Plaza Benches
  for (const side of [-1, 1]) {
    addBox(graniteParts, 1.2, 0.65, 1.2, bx + side * 12.0, by + 0.32, bz - 12.0);
    addCyl(goldParts, 0.06, 0.09, 10.5, 6, bx + side * 12.0, by + 5.8, bz - 12.0);
    addBox(graniteParts, 2.2, 0.45, 0.55, bx + side * 10.5, by + 0.26, bz);
    addCyl(bronzeParts, 0.55, 0.55, 0.58, 10, bx + side * 11.5, by + 0.68, bz + 8.0);
  }
  // Nhà Bia Ghi Danh Liệt Sĩ (Martyrs' Stele Pavilion) west of Memorial Hall
  const stX = bx - 14.5;
  const stZ = mhz - 6.0;
  const stY = relY(stX, stZ);
  addBox(graniteParts, 4.4, 0.5, 4.4, stX, stY + 0.25, stZ);
  for (const px of [-1.6, 1.6]) {
    for (const pz of [-1.6, 1.6]) {
      addCyl(crimsonParts, 0.14, 0.16, 3.2, 7, stX + px, stY + 1.85, stZ + pz);
    }
  }
  const stRoof = createVietnameseCurvedRoofGeometry(5.6, 5.6, 0.6, 0.6, 1.75, 0.32);
  stRoof.translate(stX, stY + 3.45, stZ);
  roofParts.push(stRoof);
  addBox(voidParts, 1.2, 1.8, 0.24, stX, stY + 1.35, stZ);

  // [089] Interior Wooden Altar Table & Golden Hoành Phi inside Memorial Hall
  addBox(woodParts, 4.6, 1.15, 1.25, mhx, mhy + 1.55, mhz - 2.4);
  addBox(goldParts, 3.2, 0.68, 0.14, mhx, mhy + 4.4, mhz - 2.8);

  // [096] Tropical understory ferns & wild banana palms around Củ Chi perimeter
  for (let f = 0; f < 16; f++) {
    const fa = (f / 16) * Math.PI * 2;
    const fx = Math.cos(fa) * 28.0 - 4.0;
    const fz = Math.sin(fa) * 24.0;
    if (fx > 4.0 && fz > -20.0 && fz < 38.0) continue;
    addColoredSphere(natureParts, '#3a7a28', 0.85, 5, 4, fx, relY(fx, fz) + 0.35, fz, 1.3, 0.5, 1.3);
  }

  // Bronze incense tripod in front of Bến Dược Memorial Hall
  const hallUrn = createBronzeIncenseTripodParts(mhx, mhy + 0.1, mhz - 10.6, 1.25);
  graniteParts.push(...hallUrn.limestoneParts);
  bronzeParts.push(...hallUrn.bronzeParts);
  goldParts.push(...hallUrn.goldParts);

  // GPU Rising Thin Ground-Hugging Hoàng Cầm Smoke Wisps + Cassava Steam + Memorial Hall Incense Smoke!
  // Note: createIncenseSmokeSystem uses world coordinates directly!
  const cuChiSmoke = createIncenseSmokeSystem(
    [
      { x: cx + sx + 4.9, y: yCenter + sy + 0.22, z: cz + sz + 0.4, scale: 0.52 },
      { x: cx + sx + 3.9, y: yCenter + sy + 0.22, z: cz + sz - 1.5, scale: 0.46 },
      { x: cx + sx + 1.6, y: yCenter + sy + 1.32, z: cz + sz + 0.4, scale: 0.34 },
      { x: cx + mhx, y: yCenter + hallUrn.smokeY, z: cz + mhz - 10.6, scale: 0.92 }
    ],
    ctx.sharedShaders?.incenseSmoke
  );
  cuChiSmoke.mesh.name = 'CuChiHoangCamAndIncenseSmoke';
  if (!ctx.sharedShaders) {
    ctx.extraMaterials.push(cuChiSmoke.mesh.material as THREE.Material);
    ctx.animatedUniforms?.push(cuChiSmoke.uniforms);
  }
  ctx.scene.add(cuChiSmoke.mesh);

  // 11. Lush Perimeter Bamboo Grove with Feathery Drooping Bamboo Foliage Clusters (replacing solid cones!)
  const rand = mulberry32(44091);
  for (let b = 0; b < 78; b++) {
    const ang = THREE.MathUtils.lerp(-0.18 * Math.PI, 1.18 * Math.PI, b / 77);
    const rad = 32.0 + (b % 4) * 3.0 + rand() * 2.5;
    const tx = Math.cos(ang) * rad - 4.0;
    const tz = Math.sin(ang) * rad + 4.0;
    // Keep memorial plaza & shooting range clear (Phase 1 Fix!)
    if (tx > 4.0 && tz > -20.0 && tz < 38.0) continue;
    if (Math.hypot(tx + 32.0, tz - 6.0) < 7.5) continue;
    const ty = relY(tx, tz);
    const h = 9.0 + rand() * 4.8;
    const leanX = (rand() - 0.5) * 0.18;
    const leanZ = (rand() - 0.5) * 0.18;

    addColoredCylinder(
      natureParts,
      b % 2 === 0 ? '#5b8f38' : '#4a7b2c',
      0.08,
      0.13,
      h,
      6,
      tx,
      ty + h * 0.45,
      tz,
      0,
      leanX,
      leanZ
    );

    // Feathery crossed drooping bamboo foliage blades at upper culm nodes
    const tipX = tx + leanX * h * 0.55;
    const tipZ = tz + leanZ * h * 0.55;
    for (let l = 0; l < 5; l++) {
      const la = (l / 5) * Math.PI * 2 + rand() * 0.5;
      const ly = ty + h - 0.4 - (l % 3) * 0.95;
      const blade = new THREE.BoxGeometry(0.42, 0.06, 2.35);
      blade.rotateX(0.45);
      blade.rotateY(la);
      blade.translate(tipX + Math.sin(la) * 0.95, ly, tipZ + Math.cos(la) * 0.95);
      natureParts.push(colorizeGeometry(blade, l % 2 === 0 ? '#3f7a2a' : '#589438'));
    }
  }

  const cuChiNatureMat =
    ctx.materialLib?.getOrCreateStandard({ vertexColors: true, roughness: 0.84, metalness: 0.02 }) ??
    ctx.materials.stone;
  const m41RustedMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#52573d', roughness: 0.78, metalness: 0.24 }) ??
    ctx.materials.bronze;
  const m41CharredMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#242628', roughness: 0.42, metalness: 0.74 }) ??
    ctx.materials.darkWood;

  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (281–300) — Low-Poly, castShadow=false
  // ==========================================================================
  const ccW2Roof: THREE.BufferGeometry[] = [];
  const ccW2Crimson: THREE.BufferGeometry[] = [];
  const ccW2Wood: THREE.BufferGeometry[] = [];
  const ccW2Nature: THREE.BufferGeometry[] = [];
  const ccW2Granite: THREE.BufferGeometry[] = [];
  const ccW2Bronze: THREE.BufferGeometry[] = [];
  const ccW2Gold: THREE.BufferGeometry[] = [];

  // [281] Hoàng Cầm Kitchen subterranean smoke-diffusing vent mound & bamboo-slat leaf filter screen
  addColoredCylinder(ccW2Nature, '#7d4d2c', 0.48, 0.85, 0.55, 6, sx + 5.0, relY(sx + 5.0, sz + 0.4) + 0.25, sz + 0.4);
  addBox(ccW2Wood, 0.95, 0.08, 0.95, sx + 5.0, relY(sx + 5.0, sz + 0.4) + 0.56, sz + 0.4);
  // [282] Củ Chi Historical Shooting Range (Trường Bắn Củ Chi) earthen safety berm, backstop posts, firing parapet & targets (far west edge)
  const srX = -32.0;
  const srZ = 6.0;
  const srY = relY(srX, srZ);
  addColoredBox(ccW2Nature, '#8c4c2b', 2.4, 2.2, 11.0, srX - 3.2, srY + 1.1, srZ);
  addColoredBox(ccW2Nature, '#bda878', 1.1, 0.85, 9.5, srX + 3.2, srY + 0.42, srZ);
  for (const tz of [-3.2, 0.0, 3.2]) {
    addCyl(ccW2Wood, 0.06, 0.07, 1.8, 5, srX - 1.6, srY + 0.9, srZ + tz);
    addColoredBox(ccW2Nature, '#e6dcc2', 0.08, 0.95, 0.72, srX - 1.52, srY + 1.25, srZ + tz);
  }
  // [283][284] Bến Dược Memorial Bronze Bell Pavilion (Lầu Chuông, East) & Drum Pavilion (Lầu Trống, West)
  for (const side of [-1, 1]) {
    const pvX = mhx + side * 14.5;
    const pvZ = mhz - 12.5;
    const pvY = relY(pvX, pvZ);
    addBox(ccW2Granite, 4.8, 0.55, 4.8, pvX, pvY + 0.28, pvZ);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addCyl(ccW2Crimson, 0.14, 0.16, 3.6, 6, pvX + ox, pvY + 2.2, pvZ + oz);
      }
    }
    const pvRoof = createHippedRoofGeometry(5.8, 5.8, 1.0, 1.0, 1.75);
    pvRoof.translate(pvX, pvY + 4.0, pvZ);
    ccW2Roof.push(pvRoof);
    if (side > 0) {
      // Suspended giant bronze memorial bell
      addCyl(ccW2Bronze, 0.42, 0.68, 1.45, 6, pvX, pvY + 2.35, pvZ);
    } else {
      // Ceremonial lacquer drum on stand
      addCyl(ccW2Crimson, 0.62, 0.62, 1.15, 6, pvX, pvY + 1.85, pvZ, 0, Math.PI * 0.5, 0);
    }
  }
  // [285] Hoàng Cầm kitchen subterranean water-well & bamboo dipper bucket
  addCyl(ccW2Granite, 0.65, 0.72, 0.65, 6, sx - 2.2, sy + 0.32, sz + 3.4);
  addBox(ccW2Wood, 0.12, 1.4, 0.12, sx - 2.8, sy + 0.85, sz + 3.4);
  addBox(ccW2Wood, 0.12, 1.4, 0.12, sx - 1.6, sy + 0.85, sz + 3.4);
  addBox(ccW2Wood, 1.4, 0.10, 0.10, sx - 2.2, sy + 1.55, sz + 3.4);
  // [286] Underground tunnel ventilation shaft camouflaged under roots beside command bunker
  addCyl(ccW2Wood, 0.18, 0.22, 0.42, 6, bkx + 4.2, relY(bkx + 4.2, bkz - 1.2) + 0.20, bkz - 1.2);
  addColoredBox(ccW2Nature, '#4e752c', 0.52, 0.08, 0.52, bkx + 4.2, relY(bkx + 4.2, bkz - 1.2) + 0.44, bkz - 1.2);
  // [287] Guerrilla Dép Râu (Ho Chi Minh sandal) workbench inside workshop shelter
  addBox(ccW2Wood, 1.4, 0.72, 0.65, wmx + 0.6, wmy + 0.36, wmz - 0.85);
  addColoredBox(ccW2Nature, '#26282b', 0.45, 0.12, 0.24, wmx + 0.6, wmy + 0.78, wmz - 0.85);
  // [288] Wartime Field Medical Bunker (Hầm Quân Y) cut-away dugout with stretcher & medicine cabinet
  const medX = -16.5;
  const medZ = -12.0;
  const medY = relY(medX, medZ);
  addColoredBox(ccW2Nature, '#884c2c', 4.4, 1.8, 3.6, medX, medY + 0.9, medZ);
  addColoredBox(ccW2Nature, '#b88c4a', 5.0, 0.24, 4.2, medX, medY + 1.95, medZ);
  addBox(ccW2Wood, 1.85, 0.12, 0.72, medX, medY + 0.55, medZ - 0.4);
  // [289] Bamboo Cầu Khỉ footbridge crossing rainwater-filled B-52 bomb crater pond (with grounded bamboo posts)
  const cr2Y = relY(-26.0, 2.0);
  addBox(ccW2Wood, 6.2, 0.12, 0.34, -26.0, cr2Y + 0.48, 2.0, 0.35);
  addBox(ccW2Wood, 6.2, 0.06, 0.06, -26.0, cr2Y + 1.25, 2.35, 0.35);
  for (const off of [-2.4, 2.4]) {
    addCyl(ccW2Wood, 0.04, 0.05, 1.45, 5, -26.0 + Math.cos(0.35) * off, cr2Y + 0.55, 2.35 - Math.sin(0.35) * off);
  }
  // [290] M41 Walker Bulldog tank interpretive stone plaque & wooden safety rail (with 2 grounded end posts)
  const rlY = relY(tkx + 3.2, tkz);
  addBox(ccW2Granite, 1.15, 0.95, 0.28, tkx + 3.6, relY(tkx + 3.6, tkz - 2.8) + 0.48, tkz - 2.8, 0.45);
  addBox(ccW2Wood, 4.2, 0.08, 0.08, tkx + 3.2, rlY + 0.82, tkz, Math.PI * 0.5);
  addCyl(ccW2Wood, 0.05, 0.06, 0.92, 5, tkx + 3.2, rlY + 0.40, tkz - 2.0);
  addCyl(ccW2Wood, 0.05, 0.06, 0.92, 5, tkx + 3.2, rlY + 0.40, tkz + 2.0);
  // [291] Tunnel entrance visitor timber awning & 4 corner posts over tourist demo hatch
  const thY = relY(-8.5, -9.0);
  addBox(ccW2Wood, 1.8, 0.10, 1.8, -8.5, thY + 1.85, -9.0);
  for (const ox of [-0.75, 0.75]) {
    for (const oz of [-0.75, 0.75]) {
      addCyl(ccW2Wood, 0.05, 0.06, 1.85, 5, -8.5 + ox, thY + 0.92, -9.0 + oz);
    }
  }
  // [292] Bến Dược Memorial Hall carved granite Thềm Rồng (dragon-ramp steps)
  for (const side of [-3.35, 3.35]) {
    addBox(ccW2Granite, 0.42, 0.95, 2.9, mhx + side, mhy + 0.65, mhz - 6.8, 0, 0.32, 0);
  }
  // [293] Bến Dược Tower 4-corner bronze wind-bells under top-tier eaves
  for (const sxB of [-4.6, 4.6]) {
    for (const szB of [-4.6, 4.6]) {
      addCyl(ccW2Bronze, 0.08, 0.14, 0.32, 5, bx + sxB, crownY0 - 0.55, bz + szB);
    }
  }
  // [294] Memorial Plaza ceremonial stone flower-urns & cycad planters lining approach
  for (const side of [-1, 1]) {
    for (const pz of [-6.0, 2.0]) {
      addCyl(ccW2Granite, 0.48, 0.36, 0.65, 6, bx + side * 6.5, by + 0.35, bz + pz);
      addColoredCone(ccW2Nature, '#2c7028', 0.55, 0.65, 5, bx + side * 6.5, by + 0.95, bz + pz);
    }
  }
  // [295] Củ Chi Bamboo-and-Thatch Visitor Rest Hut (Chòi Nghỉ Chân) near Welcome Board
  const rhX = wbx - 6.8;
  const rhZ = wbz + 1.5;
  const rhY = relY(rhX, rhZ);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(ccW2Wood, 0.08, 0.10, 2.6, 5, rhX + ox, rhY + 1.3, rhZ + oz);
    }
  }
  const rhRoof = createHippedRoofGeometry(4.2, 3.6, 0.4, 2.4, 1.25);
  rhRoof.translate(rhX, rhY + 2.6, rhZ);
  ccW2Nature.push(colorizeGeometry(rhRoof, '#b88c4a'));
  addBox(ccW2Wood, 1.5, 0.72, 0.85, rhX, rhY + 0.36, rhZ);
  // [296] Guerrilla bicycle-generator & field telephone spool inside cut-away Command Bunker
  addCyl(ccW2Bronze, 0.28, 0.28, 0.08, 6, bkx - 1.6, bky + 0.42, bkz + 0.8, 0, 0, Math.PI * 0.5);
  addBox(ccW2Wood, 0.55, 0.38, 0.38, bkx + 1.6, bky + 0.32, bkz + 0.8);
  // [297] Additional wooden booby-trap showcase board beside booby-trap shelter
  addBox(ccW2Wood, 1.8, 1.25, 0.12, btx + 3.2, relY(btx + 3.2, btz) + 0.85, btz, -0.35);
  // [298] Bến Dược Memorial Hall rear lotus reflection pool with granite curb
  addBox(ccW2Granite, 11.2, 0.38, 5.2, mhx, relY(mhx, mhz + 11.2) + 0.19, mhz + 11.2);
  addColoredBox(ccW2Nature, '#2d6e66', 10.2, 0.12, 4.2, mhx, relY(mhx, mhz + 11.2) + 0.34, mhz + 11.2);
  // [299][300] Weathered trail map lectern at junction & granite perimeter bollards framing plaza
  addBox(ccW2Wood, 1.2, 1.15, 0.32, 4.5, relY(4.5, -10.5) + 0.58, -10.5);
  addBox(ccW2Gold, 0.95, 0.65, 0.06, 4.5, relY(4.5, -10.5) + 1.22, -10.5, 0, -0.4, 0);
  for (let pb = -2; pb <= 2; pb++) {
    addCyl(ccW2Granite, 0.14, 0.18, 0.72, 6, bx + pb * 5.2, by + 0.36, bz - 15.2);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (641–668) — Low-Poly, castShadow=false
  // ==========================================================================
  const ccW3Roof: THREE.BufferGeometry[] = [];
  const ccW3Crimson: THREE.BufferGeometry[] = [];
  const ccW3Wood: THREE.BufferGeometry[] = [];
  const ccW3Nature: THREE.BufferGeometry[] = [];
  const ccW3Granite: THREE.BufferGeometry[] = [];
  const ccW3Bronze: THREE.BufferGeometry[] = [];
  const ccW3Gold: THREE.BufferGeometry[] = [];

  // [641][642] Cut-Away Underground Meeting Room (Hầm Họp Giao Ban — Phase 1 Fix: flush roof at mtY + 1.98!)
  const mtX = bkx - 8.5;
  const mtZ = bkz + 5.5;
  const mtY = relY(mtX, mtZ);
  addColoredBox(ccW3Nature, '#824729', 5.6, 2.0, 4.4, mtX, mtY + 0.85, mtZ); // earthen bunker walls
  addColoredBox(ccW3Nature, '#b48a48', 6.4, 0.28, 5.2, mtX, mtY + 1.98, mtZ); // thatched roof cover flush on walls
  addBox(ccW3Wood, 3.4, 0.78, 1.25, mtX, mtY + 0.39, mtZ); // long bamboo briefing table
  addBox(ccW3Wood, 3.2, 0.42, 0.38, mtX, mtY + 0.21, mtZ - 1.05); // briefing bench N
  addBox(ccW3Wood, 3.2, 0.42, 0.38, mtX, mtY + 0.21, mtZ + 1.05); // briefing bench S
  addBox(ccW3Gold, 1.6, 1.05, 0.08, mtX - 2.4, mtY + 1.35, mtZ); // tactical map board
  // [643][644][645][659] Tapioca / Cassava Tasting Hut (Chòi Ăn Khoai Mì Củ Chi — Phase 1 Fix: shifted to (-3.5, 3.8) clear of Tunnel Diorama!)
  const tpX = -3.5;
  const tpZ = 3.8;
  const tpY = relY(tpX, tpZ);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(ccW3Wood, 0.08, 0.10, 2.9, 5, tpX + ox, tpY + 1.30, tpZ + oz);
    }
  }
  const tpRoof = createHippedRoofGeometry(5.6, 4.8, 1.2, 0.6, 1.35);
  tpRoof.translate(tpX, tpY + 2.75, tpZ);
  ccW3Nature.push(colorizeGeometry(tpRoof, '#b88c4a'));
  addCyl(ccW3Bronze, 0.36, 0.32, 0.55, 6, tpX - 1.4, tpY + 0.35, tpZ - 0.8); // cassava steaming cauldron
  // Round 4 Focal Upgrade: Bến Dược Memorial Entrance Gate (*Cổng Đền Bến Dược*), 4 Termite-Mound Tunnel Vents & 2 Timber Jungle Lookout Posts
  const gateX = bx;
  const gateZ = bz - 16.5;
  const gateY = by;
  for (const s of [-1, 1]) {
    addBox(ccW3Granite, 1.05, 4.6, 1.05, gateX + s * 3.4, gateY + 2.3, gateZ);
    addBox(ccW3Granite, 1.35, 0.42, 1.35, gateX + s * 3.4, gateY + 0.21, gateZ);
    addBox(ccW3Gold, 0.42, 0.65, 0.42, gateX + s * 3.4, gateY + 4.92, gateZ);
  }
  addBox(ccW3Granite, 8.2, 0.78, 1.15, gateX, gateY + 4.35, gateZ);
  const bdGateRoof = createHippedRoofGeometry(9.4, 2.8, 5.2, 0.8, 1.65);
  bdGateRoof.translate(gateX, gateY + 4.72, gateZ);
  ccW3Roof.push(bdGateRoof);
  addBox(ccW3Gold, 3.6, 0.52, 0.14, gateX, gateY + 4.35, gateZ - 0.62);
  // 4 Camouflaged Termite-Mound Tunnel Ventilation Cones (*Lỗ Thông Hơi Ụ Mối*) along jungle trail
  for (const [vx, vz] of [[-10.5, -3.5], [11.2, -5.0], [-14.2, 4.8], [9.5, 6.2]] as Array<[number, number]>) {
    const vy = relY(vx, vz);
    addColoredCone(ccW3Nature, '#7a4626', 0.85, 1.45, 6, vx, vy + 0.68, vz);
    addColoredCone(ccW3Nature, '#63381d', 0.52, 0.95, 5, vx + 0.42, vy + 0.45, vz + 0.28);
  }
  // 2 Timber Jungle Lookout Watch-Posts framing the guerrilla compound perimeter
  for (const [lx, lz] of [[-16.5, -13.5], [16.5, -13.5]] as Array<[number, number]>) {
    const ly = relY(lx, lz);
    for (const ox of [-1.15, 1.15]) {
      for (const oz of [-1.15, 1.15]) {
        addCyl(ccW3Wood, 0.09, 0.12, 5.8, 5, lx + ox, ly + 2.9, lz + oz);
      }
    }
    addBox(ccW3Wood, 2.9, 0.18, 2.9, lx, ly + 4.1, lz);
    const lpRoof = createHippedRoofGeometry(3.6, 3.6, 0.6, 0.6, 1.15);
    lpRoof.translate(lx, ly + 5.75, lz);
    ccW3Nature.push(colorizeGeometry(lpRoof, '#a88042'));
  }
  addBox(ccW3Wood, 2.2, 0.74, 1.0, tpX + 0.6, tpY + 0.37, tpZ); // tasting picnic table
  addBox(ccW3Wood, 2.2, 0.42, 0.38, tpX + 0.6, tpY + 0.21, tpZ + 0.95); // visitor bench
  addColoredCylinder(ccW3Nature, '#d4c28e', 0.32, 0.24, 0.38, 6, tpX - 1.4, tpY + 0.20, tpZ + 1.0); // cassava basket
  // [646][647][648][649][650][651][652][665][666] Bến Dược Martyrs' Commemorative Wall, Memorial Hall Án Gian altar, Spirit Screen, Tam Quan finials, Bell/Drum plinths & Rear Lotus stepping stones
  const cwZ = mhz + 15.8;
  const cwY = relY(mhx, cwZ);
  addBox(ccW3Granite, 16.0, 2.8, 0.65, mhx, cwY + 1.35, cwZ); // Martyrs' Commemorative Wall
  addBox(ccW3Gold, 13.8, 1.65, 0.12, mhx, cwY + 1.55, cwZ - 0.36); // gilded bronze name tablets
  addCyl(ccW3Bronze, 0.52, 0.44, 0.85, 6, mhx, cwY + 0.45, cwZ - 2.2); // central bronze incense cauldron
  addBox(ccW3Crimson, 3.6, 1.15, 1.1, mhx, mhy + 1.15, mhz + 1.8); // Memorial Hall Án Gian altar
  addBox(ccW3Gold, 0.32, 0.85, 0.32, mhx - 1.4, mhy + 2.05, mhz + 1.8); // brass crane candlestick W
  addBox(ccW3Gold, 0.32, 0.85, 0.32, mhx + 1.4, mhy + 2.05, mhz + 1.8); // brass crane candlestick E
  // Carved granite Bình Phong (spirit screen) on plaza axis
  addBox(ccW3Granite, 4.2, 2.1, 0.45, bx, by + 1.05, bz - 11.5);
  addBox(ccW3Gold, 3.4, 1.35, 0.50, bx, by + 1.15, bz - 11.5);
  // Bell & Drum Pavilion stone corner column plinths & rear lotus stepping stones
  for (const side of [-1, 1]) {
    addBox(ccW3Granite, 0.52, 0.45, 0.52, mhx + side * 14.5, relY(mhx + side * 14.5, mhz - 12.5) + 0.45, mhz - 12.5);
    addBox(ccW3Granite, 0.95, 0.22, 0.95, mhx + side * 2.2, relY(mhx, mhz + 11.2) + 0.36, mhz + 11.2);
  }
  // [653][654][655][656][657][658] Guerrilla Tailoring Hut, Medical Well, Termite-Mound Air-Vent, Bamboo-Spike Bench & B-52 Bomb Casing Exhibit
  const tlX = wmx - 6.2;
  const tlZ = wmz + 4.2;
  const tlY = relY(tlX, tlZ);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(ccW3Wood, 0.07, 0.09, 2.5, 5, tlX + ox, tlY + 1.15, tlZ + oz);
    }
  }
  const tlRoof = createHippedRoofGeometry(4.2, 3.6, 0.8, 0.4, 1.1);
  tlRoof.translate(tlX, tlY + 2.35, tlZ);
  ccW3Nature.push(colorizeGeometry(tlRoof, '#b88c4a'));
  addBox(ccW3Wood, 1.2, 0.78, 0.65, tlX, tlY + 0.39, tlZ); // treadle sewing table
  // Camouflaged Termite-Mound Air-Vent (Ụ Mối Thông Hơi)
  addColoredCone(ccW3Nature, '#8c4e28', 0.85, 1.45, 6, bkx + 6.4, relY(bkx + 6.4, bkz + 2.4) + 0.68, bkz + 2.4);
  // Unexploded B-52 Bomb Casing Exhibit (Vỏ Bom B-52) on timber cradle
  const bmX = tkx - 6.5;
  const bmZ = tkz + 4.2;
  const bmY = relY(bmX, bmZ);
  addBox(ccW3Wood, 2.2, 0.42, 0.85, bmX, bmY + 0.21, bmZ);
  addCyl(ccW3Bronze, 0.34, 0.34, 2.8, 6, bmX, bmY + 0.68, bmZ, 0, 0, Math.PI * 0.5);
  // [660][661][662][663][664][667][668] Shooting Range firing shelter, Documentary Briefing Pavilion, Bamboo Guard Watch-Post & Võng Dù parachute hammock
  for (const oz of [-4.2, 0, 4.2]) {
    addCyl(ccW3Wood, 0.08, 0.10, 2.8, 5, srX + 3.2, srY + 1.25, srZ + oz);
  }
  addColoredBox(ccW3Nature, '#b88c4a', 2.4, 0.18, 9.6, srX + 3.2, srY + 2.65, srZ);
  // Documentary Briefing Pavilion near Welcome Board
  const docX = wbx + 7.2;
  const docZ = wbz + 2.0;
  const docY = relY(docX, docZ);
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(ccW3Wood, 0.09, 0.11, 3.0, 5, docX + ox, docY + 1.35, docZ + oz);
    }
  }
  const docRoof = createHippedRoofGeometry(6.0, 5.2, 1.4, 0.6, 1.4);
  docRoof.translate(docX, docY + 2.8, docZ);
  ccW3Roof.push(docRoof);
  addBox(ccW3Wood, 3.2, 0.42, 0.45, docX, docY + 0.22, docZ + 0.8);
  // Elevated Jungle Bamboo Guard Watch-Post (Chòi Gác Du Kích — Phase 1 Fix: shifted to (-6.5, 22.5) clear of Weapon-Making Workshop!)
  const gpX = -6.5;
  const gpZ = 22.5;
  const gpY = relY(gpX, gpZ);
  for (const ox of [-1.1, 1.1]) {
    for (const oz of [-1.1, 1.1]) {
      addCyl(ccW3Wood, 0.07, 0.09, 5.4, 5, gpX + ox, gpY + 2.5, gpZ + oz);
    }
  }
  addBox(ccW3Wood, 2.5, 0.18, 2.5, gpX, gpY + 3.2, gpZ);
  addColoredCone(ccW3Nature, '#b88c4a', 2.2, 1.15, 4, gpX, gpY + 5.45, gpZ, Math.PI * 0.25);
  // Parachute hammock (Võng Dù) slung between 2 grounded bamboo posts beside Command Bunker
  addCyl(ccW3Wood, 0.06, 0.08, 2.2, 5, bkx - 4.8, relY(bkx - 4.8, bkz - 3.6) + 0.95, bkz - 3.6);
  addCyl(ccW3Wood, 0.06, 0.08, 2.2, 5, bkx - 2.4, relY(bkx - 2.4, bkz - 3.6) + 0.95, bkz - 3.6);
  addColoredBox(ccW3Nature, '#4b6b38', 2.2, 0.14, 0.65, bkx - 3.6, relY(bkx - 3.6, bkz - 3.6) + 1.05, bkz - 3.6);

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1041–1068) — Low-Poly, castShadow=false
  // ==========================================================================
  const ccW4Roof: THREE.BufferGeometry[] = [];
  const ccW4Crimson: THREE.BufferGeometry[] = [];
  const ccW4Wood: THREE.BufferGeometry[] = [];
  const ccW4Nature: THREE.BufferGeometry[] = [];
  const ccW4Granite: THREE.BufferGeometry[] = [];
  const ccW4Bronze: THREE.BufferGeometry[] = [];
  const ccW4Gold: THREE.BufferGeometry[] = [];

  // [1041–1047] Bến Dược Eastern Memorial Stele Gate, Lotus Walkway, Flanking Incense Pavilions & Tam Quan Lantern Pillars
  const sgX = bx + 18.0;
  const sgZ = bz - 10.0;
  const sgY = relY(sgX, sgZ);
  addBox(ccW4Granite, 7.6, 0.52, 2.8, sgX, sgY + 0.22, sgZ);
  for (const ox of [-3.0, 3.0]) {
    addCyl(ccW4Crimson, 0.18, 0.20, 4.4, 6, sgX + ox, sgY + 2.4, sgZ);
  }
  const sgRoof = createHippedRoofGeometry(8.2, 3.4, 4.8, 0.5, 1.55);
  sgRoof.translate(sgX, sgY + 4.55, sgZ);
  ccW4Roof.push(sgRoof);
  // Flanking twin bronze incense pavilions at Memorial Hall (mhx ± 12, mhz + 2)
  for (const side of [-1, 1]) {
    const ipX = mhx + side * 12.0;
    const ipZ = mhz + 2.0;
    const ipY = relY(ipX, ipZ);
    addBox(ccW4Granite, 3.2, 0.36, 3.2, ipX, ipY + 0.18, ipZ);
    for (const ox of [-1.2, 1.2]) {
      for (const oz of [-1.2, 1.2]) {
        addCyl(ccW4Crimson, 0.10, 0.12, 2.8, 5, ipX + ox, ipY + 1.6, ipZ + oz);
      }
    }
    const ipR = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    ipR.translate(ipX, ipY + 2.95, ipZ);
    ccW4Roof.push(ipR);
    addCyl(ccW4Bronze, 0.32, 0.26, 0.65, 6, ipX, ipY + 0.68, ipZ);
    // Tam Quan flanking granite lantern pillars & Martyrs' Wall wreath stands
    addCyl(ccW4Granite, 0.22, 0.28, 2.6, 6, tqx + side * 9.0, relY(tqx + side * 9.0, tqz - 4.0) + 1.3, tqz - 4.0);
    addBox(ccW4Granite, 1.1, 0.72, 0.65, mhx + side * 6.0, cwY + 0.36, cwZ - 1.5);
  }
  // [1048–1068] Guerrilla Dép Râu Craft Hut (-13, 24), Hoàng Cầm Demo Pit, Field Supply Depot, Munitions Cellar, Souvenir Kiosk & South Gatehouse
  const drX = -13.0;
  const drZ = 24.0;
  const drY = relY(drX, drZ);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(ccW4Wood, 0.08, 0.10, 2.8, 5, drX + ox, drY + 1.3, drZ + oz);
    }
  }
  const drR = createHippedRoofGeometry(4.6, 4.0, 1.2, 0.4, 1.15);
  drR.translate(drX, drY + 2.65, drZ);
  ccW4Nature.push(colorizeGeometry(drR, '#b88c4a'));
  addBox(ccW4Wood, 1.6, 0.74, 0.85, drX, drY + 0.37, drZ); // sandal workbench
  // Field Kitchen Supply Depot (sx - 6.5, sz + 3.5) & Welcome Plaza Souvenir Kiosk (wbx + 7.5, wbz - 5.5)
  for (const [hx, hz] of [[sx - 6.5, sz + 3.5], [wbx + 7.5, wbz - 5.5], [-3.0, -28.0]]) {
    const hy = relY(hx, hz);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.3, 1.3]) {
        addCyl(ccW4Wood, 0.07, 0.09, 2.7, 5, hx + ox, hy + 1.25, hz + oz);
      }
    }
    const hR = createHippedRoofGeometry(4.2, 3.6, 1.0, 0.4, 1.1);
    hR.translate(hx, hy + 2.55, hz);
    ccW4Nature.push(colorizeGeometry(hR, '#b88c4a'));
  }
  // Hoàng Cầm Demo Pit (sx + 6.5, sz + 4.5), Munitions Cellar (bkx - 8, bkz - 6), Forest Footbridge & Welcome Stone Milestone
  addColoredBox(ccW4Nature, '#7a4226', 3.4, 0.55, 2.4, sx + 6.5, relY(sx + 6.5, sz + 4.5) + 0.25, sz + 4.5);
  addColoredBox(ccW4Nature, '#824729', 4.6, 1.8, 3.6, bkx - 8.0, relY(bkx - 8.0, bkz - 6.0) + 0.85, bkz - 6.0);
  addColoredBox(ccW4Nature, '#b48a48', 5.2, 0.24, 4.2, bkx - 8.0, relY(bkx - 8.0, bkz - 6.0) + 1.82, bkz - 6.0);
  addBox(ccW4Wood, 2.0, 0.16, 4.6, -8.0, relY(-8.0, -18.0) + 0.35, -18.0); // forest trail footbridge
  addBox(ccW4Granite, 1.8, 1.4, 0.42, wbx - 3.5, relY(wbx - 3.5, wbz - 3.0) + 0.7, wbz - 3.0);
  addBox(ccW4Gold, 1.4, 0.72, 0.46, wbx - 3.5, relY(wbx - 3.5, wbz - 3.0) + 0.82, wbz - 3.0);
  addBox(ccW4Wood, 2.8, 0.45, 0.55, srX + 6.8, srY + 0.22, srZ); // shooting range spectator bench

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1441–1468) — Low-Poly, castShadow=false
  // ==========================================================================
  const ccW5Roof: THREE.BufferGeometry[] = [];
  const ccW5Crimson: THREE.BufferGeometry[] = [];
  const ccW5Wood: THREE.BufferGeometry[] = [];
  const ccW5Nature: THREE.BufferGeometry[] = [];
  const ccW5Granite: THREE.BufferGeometry[] = [];
  const ccW5Bronze: THREE.BufferGeometry[] = [];
  const ccW5Gold: THREE.BufferGeometry[] = [];

  // [1441–1444] Wartime Tailoring Hut (-20, 24), Bamboo-Trap Craft Hut (-20, 14) & Cassava-Steaming Hearth Pavilion (sx + 6.5, sz - 5.5)
  for (const [hx, hz] of [[-20.0, 24.0], [-20.0, 14.0], [sx + 6.5, sz - 5.5]]) {
    const hy = relY(hx, hz);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW5Wood, 0.08, 0.10, 2.8, 5, hx + ox, hy + 1.28, hz + oz);
      }
    }
    const hR = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR.translate(hx, hy + 2.62, hz);
    ccW5Nature.push(colorizeGeometry(hR, '#b88c4a'));
    addBox(ccW5Wood, 1.6, 0.72, 0.85, hx, hy + 0.36, hz);
  }
  addCyl(ccW5Granite, 0.45, 0.52, 0.65, 6, sx + 6.5, relY(sx + 6.5, sz - 5.5) + 0.32, sz - 5.5); // cassava steaming stove
  // [1445–1451] Bến Dược Western Ceremonial Gong Pavilion (bx - 18, bz - 10), Western Lotus Bridge, Flanking Stele Houses & 9-Story Tripod Censer
  const gpCcX = bx - 18.0;
  const gpCcZ = bz - 10.0;
  const gpCcY = relY(gpCcX, gpCcZ);
  addBox(ccW5Granite, 5.2, 0.52, 5.2, gpCcX, gpCcY + 0.22, gpCcZ);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(ccW5Crimson, 0.14, 0.16, 3.8, 5, gpCcX + ox, gpCcY + 2.2, gpCcZ + oz);
    }
  }
  const gpCcR = createHippedRoofGeometry(6.0, 6.0, 1.0, 1.0, 1.55);
  gpCcR.translate(gpCcX, gpCcY + 4.05, gpCcZ);
  ccW5Roof.push(gpCcR);
  addCyl(ccW5Bronze, 0.62, 0.62, 0.16, 8, gpCcX, gpCcY + 2.15, gpCcZ, 0, Math.PI * 0.5, 0); // suspended bronze gong
  addBox(ccW5Granite, 2.4, 0.24, 7.6, bx - 22.0, relY(bx - 22.0, bz + 8.0) + 0.28, bz + 8.0); // western lotus bridge
  addCyl(ccW5Bronze, 0.55, 0.42, 0.95, 6, bx, relY(bx, bz - 11.5) + 0.55, bz - 11.5); // 9-story front tripod censer
  for (const side of [-1, 1]) {
    const shX = mhx + side * 16.0;
    const shZ = mhz - 6.0;
    const shY = relY(shX, shZ);
    addBox(ccW5Granite, 3.0, 0.36, 3.0, shX, shY + 0.18, shZ);
    for (const ox of [-1.1, 1.1]) {
      for (const oz of [-1.1, 1.1]) {
        addCyl(ccW5Crimson, 0.10, 0.12, 2.8, 5, shX + ox, shY + 1.55, shZ + oz);
      }
    }
    const shR = createHippedRoofGeometry(3.6, 3.6, 0.6, 0.6, 1.1);
    shR.translate(shX, shY + 2.90, shZ);
    ccW5Roof.push(shR);
    addBox(ccW5Granite, 1.8, 0.46, 0.55, tqx + side * 13.0, relY(tqx + side * 13.0, tqz + 6.0) + 0.23, tqz + 6.0); // plaza benches
    addCyl(ccW5Granite, 0.06, 0.08, 5.2, 5, wbx - 3.5 + side * 2.5, relY(wbx - 3.5 + side * 2.5, wbz - 3.0) + 2.5, wbz - 3.0); // welcome flagpoles
    addBox(ccW5Crimson, 1.2, 0.65, 0.06, wbx - 3.5 + side * 2.5 + 0.6, relY(wbx - 3.5 + side * 2.5, wbz - 3.0) + 4.7, wbz - 3.0);
  }
  // [1452–1468] Elevated Bamboo Guard-Lookout Platform (-26, -4), Xe Đạp Thồ Exhibit, North Footbridge, Mortar Pit & Trail Signposts
  const lkX = -26.0;
  const lkZ = -4.0;
  const lkY = relY(lkX, lkZ);
  addBox(ccW5Wood, 3.0, 0.22, 3.0, lkX, lkY + 3.2, lkZ);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW5Wood, 0.09, 0.11, 5.8, 5, lkX + ox, lkY + 2.8, lkZ + oz);
    }
  }
  const lkR = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lkR.translate(lkX, lkY + 5.65, lkZ);
  ccW5Nature.push(colorizeGeometry(lkR, '#b88c4a'));
  addBox(ccW5Wood, 2.0, 0.16, 4.6, 6.0, relY(6.0, 18.0) + 0.35, 18.0); // north footpath culvert bridge
  addBox(ccW5Wood, 1.8, 0.28, 2.4, wbx - 8.5, relY(wbx - 8.5, wbz - 5.5) + 0.14, wbz - 5.5); // Xe Đạp Thồ plinth
  addBox(ccW5Wood, 2.4, 1.8, 0.18, wbx + 3.5, relY(wbx + 3.5, wbz - 7.5) + 1.1, wbz - 7.5); // briefing map board
  addColoredBox(ccW5Nature, '#7a4226', 3.4, 0.85, 3.4, -16.0, relY(-16.0, -16.0) + 0.42, -16.0); // camouflaged mortar pit

  // ==========================================================================
  // WAVE 6 REAL-PHOTO VISUAL QC UPGRADES (1841–1868) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const ccW6Roof: THREE.BufferGeometry[] = [];
  const ccW6Crimson: THREE.BufferGeometry[] = [];
  const ccW6Wood: THREE.BufferGeometry[] = [];
  const ccW6Nature: THREE.BufferGeometry[] = [];
  const ccW6Granite: THREE.BufferGeometry[] = [];
  const ccW6Bronze: THREE.BufferGeometry[] = [];
  const ccW6Gold: THREE.BufferGeometry[] = [];

  // [1841–1842][1849–1850] Dép Râu Workshop Extension (-26, 24), Radio-Comm Bunker (-26, 12), Field Kitchen Hearth (sx + 12, sz - 5.5) & Welcome Waiting Pavilion (wbx - 14, wbz - 8)
  for (const [hx, hz] of [[-26.0, 24.0], [-26.0, 12.0], [sx + 12.0, sz - 5.5], [wbx - 14.0, wbz - 8.0]]) {
    const hy = relY(hx, hz);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW6Wood, 0.08, 0.10, 2.8, 4, hx + ox, hy + 1.25, hz + oz);
      }
    }
    const hR = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR.translate(hx, hy + 2.60, hz);
    ccW6Nature.push(colorizeGeometry(hR, '#b88c4a'));
    addBox(ccW6Wood, 1.6, 0.72, 0.85, hx, hy + 0.36, hz);
  }
  addCyl(ccW6Wood, 0.03, 0.05, 4.6, 4, -26.0, relY(-26.0, 12.0) + 4.8, 12.0); // radio bunker whip antenna
  addCyl(ccW6Granite, 0.45, 0.52, 0.65, 5, sx + 12.0, relY(sx + 12.0, sz - 5.5) + 0.32, sz - 5.5); // charcoal hearth
  // [1843–1846][1853–1856] Bến Dược East Ceremonial Drum-House Annex (bx + 24, bz - 10), North Stele Corridor & Axial Bronze Urns
  const dhCcX = bx + 24.0;
  const dhCcZ = bz - 10.0;
  const dhCcY = relY(dhCcX, dhCcZ);
  addBox(ccW6Granite, 5.2, 0.52, 5.2, dhCcX, dhCcY + 0.22, dhCcZ);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(ccW6Crimson, 0.14, 0.16, 3.8, 4, dhCcX + ox, dhCcY + 2.2, dhCcZ + oz);
    }
  }
  const dhCcR = createHippedRoofGeometry(6.0, 6.0, 1.0, 1.0, 1.55);
  dhCcR.translate(dhCcX, dhCcY + 4.05, dhCcZ);
  ccW6Roof.push(dhCcR);
  addCyl(ccW6Bronze, 0.58, 0.58, 0.85, 5, dhCcX, dhCcY + 2.15, dhCcZ, 0, Math.PI * 0.5, 0); // ceremonial war drum
  for (const side of [-1, 1]) {
    addBox(ccW6Granite, 1.4, 2.2, 0.42, mhx + side * 12.0, relY(mhx + side * 12.0, mhz + 18.0) + 1.1, mhz + 18.0); // North stele corridor
    addCyl(ccW6Bronze, 0.42, 0.32, 0.85, 5, tqx + side * 6.5, relY(tqx + side * 6.5, tqz - 5.5) + 0.42, tqz - 5.5); // axial bronze urns
    addCyl(ccW6Bronze, 0.12, 0.16, 2.8, 4, bx + side * 8.5, relY(bx + side * 8.5, bz - 11.5) + 1.35, bz - 11.5); // tower lamp standards
    addCyl(ccW6Granite, 0.14, 0.16, 0.92, 4, tqx + side * 6.5, relY(tqx + side * 6.5, tqz - 3.5) + 0.42, tqz - 3.5); // Tam Quan bollards
    addBox(ccW6Granite, 0.85, 0.85, 0.85, mhx + side * 10.5, relY(mhx + side * 10.5, mhz + 14.0) + 0.42, mhz + 14.0); // reflection pool urns
  }
  addBox(ccW6Granite, 2.4, 0.82, 0.95, mhx, relY(mhx, mhz + 10.5) + 0.41, mhz + 10.5); // Memorial Hall rear offering table
  // [1847–1848][1851–1868] Elevated Bamboo Observation Post #2 (24, -12), West Footbridge (-12, 18), Booby-Trap Table & First-Aid Hut
  const lk2X = 24.0;
  const lk2Z = -12.0;
  const lk2Y = relY(lk2X, lk2Z);
  addBox(ccW6Wood, 3.0, 0.22, 3.0, lk2X, lk2Y + 3.2, lk2Z);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW6Wood, 0.09, 0.11, 5.8, 4, lk2X + ox, lk2Y + 2.8, lk2Z + oz);
    }
  }
  const lk2R = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lk2R.translate(lk2X, lk2Y + 5.65, lk2Z);
  ccW6Nature.push(colorizeGeometry(lk2R, '#b88c4a'));
  addBox(ccW6Wood, 2.0, 0.16, 4.6, -12.0, relY(-12.0, 18.0) + 0.35, 18.0); // west culvert footbridge #3
  addBox(ccW6Wood, 1.8, 0.72, 1.1, -14.0, relY(-14.0, 6.0) + 0.36, 6.0); // booby-trap display table
  addColoredBox(ccW6Nature, '#8c6e42', 2.4, 0.78, 1.2, -16.0, relY(-16.0, -8.0) + 0.39, -8.0); // ammo crate & sandbag parapet
  addBox(ccW6Wood, 2.6, 2.1, 2.2, 14.0, relY(14.0, 8.0) + 1.05, 8.0); // trail first-aid & water station hut
  addBox(ccW6Granite, 1.4, 0.85, 1.4, wbx + 8.5, relY(wbx + 8.5, wbz - 4.0) + 0.42, wbz - 4.0); // welcome plaza water fountain
  addBox(ccW6Granite, 1.8, 0.46, 0.55, bx - 22.0, relY(bx - 22.0, bz + 14.0) + 0.23, bz + 14.0); // western lotus-pond bench
  addBox(ccW6Granite, 1.8, 0.46, 0.55, bx + 18.0, relY(bx + 18.0, bz - 16.0) + 0.23, bz - 16.0); // eastern stele-gate bench
  addBox(ccW6Gold, 1.2, 0.65, 0.12, bx + 24.0, dhCcY + 3.65, bz - 12.6); // Drum-House gold plaque

  // ==========================================================================
  // WAVE 7 REAL-PHOTO VISUAL QC UPGRADES (2241–2268) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const ccW7Roof: THREE.BufferGeometry[] = [];
  const ccW7Crimson: THREE.BufferGeometry[] = [];
  const ccW7Wood: THREE.BufferGeometry[] = [];
  const ccW7Nature: THREE.BufferGeometry[] = [];
  const ccW7Granite: THREE.BufferGeometry[] = [];
  const ccW7Bronze: THREE.BufferGeometry[] = [];
  const ccW7Gold: THREE.BufferGeometry[] = [];

  // [2241–2243][2250] Rice-Paper Craft Hut (-26, 34), Blacksmith Forge (-26, 0) & Welcome Cassava-Tasting Kiosk (wbx + 14, wbz - 8)
  for (const [hx, hz] of [[-26.0, 34.0], [-26.0, 0.0], [wbx + 14.0, wbz - 8.0]]) {
    const hy = relY(hx, hz);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW7Wood, 0.08, 0.10, 2.8, 4, hx + ox, hy + 1.25, hz + oz);
      }
    }
    const hR7 = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR7.translate(hx, hy + 2.60, hz);
    ccW7Nature.push(colorizeGeometry(hR7, '#b88c4a'));
    addBox(ccW7Wood, 1.6, 0.72, 0.85, hx, hy + 0.36, hz);
  }
  addColoredBox(ccW7Nature, '#c4a462', 2.4, 0.12, 1.4, -22.5, relY(-22.5, 34.0) + 0.75, 34.0, 0, 0.22, 0); // Bánh Tráng drying rack
  addCyl(ccW7Granite, 0.45, 0.52, 0.65, 5, -26.0, relY(-26.0, 0.0) + 0.32, 0.0); // Forge hearth
  // [2244–2247][2252–2256] Bến Dược West Ceremonial Bell-House (bx - 24, bz - 10), North Viewing Pavilions & Axial Lanterns
  const bhCcX = bx - 24.0;
  const bhCcZ = bz - 10.0;
  const bhCcY = relY(bhCcX, bhCcZ);
  addBox(ccW7Granite, 5.2, 0.52, 5.2, bhCcX, bhCcY + 0.22, bhCcZ);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(ccW7Crimson, 0.14, 0.16, 3.8, 4, bhCcX + ox, bhCcY + 2.2, bhCcZ + oz);
    }
  }
  const bhCcR = createHippedRoofGeometry(6.0, 6.0, 1.0, 1.0, 1.55);
  bhCcR.translate(bhCcX, bhCcY + 4.05, bhCcZ);
  ccW7Roof.push(bhCcR);
  addCyl(ccW7Bronze, 0.42, 0.56, 1.05, 5, bhCcX, bhCcY + 2.15, bhCcZ); // Suspended temple bell
  addBox(ccW7Gold, 1.2, 0.65, 0.12, bhCcX, bhCcY + 3.65, bhCcZ - 2.6);
  for (const side of [-1, 1]) {
    const npX = mhx + side * 18.0;
    const npZ = mhz + 24.0;
    const npY = relY(npX, npZ);
    addBox(ccW7Granite, 4.4, 0.42, 4.4, npX, npY + 0.21, npZ);
    for (const ox of [-1.7, 1.7]) {
      for (const oz of [-1.7, 1.7]) {
        addCyl(ccW7Crimson, 0.12, 0.14, 3.2, 4, npX + ox, npY + 1.85, npZ + oz);
      }
    }
    const npR = createHippedRoofGeometry(5.0, 5.0, 0.8, 0.8, 1.35);
    npR.translate(npX, npY + 3.40, npZ);
    ccW7Roof.push(npR);
    addBox(ccW7Granite, 2.0, 0.46, 0.56, npX, npY + 0.64, npZ);
    addCyl(ccW7Granite, 0.16, 0.22, 2.4, 4, tqx + side * 9.5, relY(tqx + side * 9.5, tqz - 7.5) + 1.15, tqz - 7.5);
    addCyl(ccW7Bronze, 0.36, 0.26, 0.72, 5, mhx + side * 6.5, relY(mhx + side * 6.5, mhz + 10.5) + 0.36, mhz + 10.5);
    addBox(ccW7Granite, 1.8, 0.46, 0.55, bx + side * 12.0, relY(bx + side * 12.0, bz + 8.0) + 0.23, bz + 8.0);
  }
  // [2248–2268] Elevated Observation Post #3 (24, 14), East Footbridge (12, 18), Tank Bench, Ammo Hut & Drinking Station #2
  const lk3X = 24.0;
  const lk3Z = 14.0;
  const lk3Y = relY(lk3X, lk3Z);
  addBox(ccW7Wood, 3.0, 0.22, 3.0, lk3X, lk3Y + 3.2, lk3Z);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW7Wood, 0.09, 0.11, 5.8, 4, lk3X + ox, lk3Y + 2.8, lk3Z + oz);
    }
  }
  const lk3R = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lk3R.translate(lk3X, lk3Y + 5.65, lk3Z);
  ccW7Nature.push(colorizeGeometry(lk3R, '#b88c4a'));
  addBox(ccW7Wood, 2.0, 0.16, 4.6, 12.0, relY(12.0, 18.0) + 0.35, 18.0);
  addBox(ccW7Wood, 2.2, 0.46, 0.58, tkx - 6.5, relY(tkx - 6.5, tkz - 4.5) + 0.23, tkz - 4.5);
  addBox(ccW7Wood, 2.4, 2.0, 2.0, srX + 6.5, relY(srX + 6.5, srZ + 4.0) + 1.0, srZ + 4.0);
  addBox(ccW7Wood, 2.4, 2.0, 2.0, -14.0, relY(-14.0, 12.0) + 1.0, 12.0);
  addBox(ccW7Granite, 1.8, 0.46, 0.55, bx + 22.0, relY(bx + 22.0, bz + 14.0) + 0.23, bz + 14.0);
  addBox(ccW7Granite, 1.8, 0.46, 0.55, bx - 18.0, relY(bx - 18.0, bz - 16.0) + 0.23, bz - 16.0);

  // ==========================================================================
  // WAVE 8 REAL-PHOTO VISUAL QC UPGRADES (2641–2668) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const ccW8Roof: THREE.BufferGeometry[] = [];
  const ccW8Crimson: THREE.BufferGeometry[] = [];
  const ccW8Wood: THREE.BufferGeometry[] = [];
  const ccW8Nature: THREE.BufferGeometry[] = [];
  const ccW8Granite: THREE.BufferGeometry[] = [];
  const ccW8Bronze: THREE.BufferGeometry[] = [];
  const ccW8Gold: THREE.BufferGeometry[] = [];

  // [2641–2643] Rubber-Sandal Craft Hut (-34, 24), Trap-Exhibit Shelter (-34, -10) & Welcome West Tea Kiosk (wbx - 14, wbz - 8)
  for (const [hx8, hz8] of [[-34.0, 24.0], [-34.0, -10.0], [wbx - 14.0, wbz - 8.0]]) {
    const hy8 = relY(hx8, hz8);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW8Wood, 0.08, 0.10, 2.8, 4, hx8 + ox, hy8 + 1.25, hz8 + oz);
      }
    }
    const hR8 = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR8.translate(hx8, hy8 + 2.60, hz8);
    ccW8Nature.push(colorizeGeometry(hR8, '#b88c4a'));
    addBox(ccW8Wood, 1.6, 0.72, 0.85, hx8, hy8 + 0.36, hz8);
  }
  addColoredBox(ccW8Nature, '#c4a462', 2.2, 0.12, 1.2, -30.5, relY(-30.5, 24.0) + 0.75, 24.0, 0, 0.20, 0); // Sandal display rack
  // [2644–2647][2651–2656] Bến Dược East & West Ceremonial Stele Pavilions (bx ± 24, bz + 12), Outer North Gazebos & Axial Lanterns
  for (const side of [-1, 1]) {
    const stCcX = bx + side * 24.0;
    const stCcZ = bz + 12.0;
    const stCcY = relY(stCcX, stCcZ);
    addBox(ccW8Granite, 4.8, 0.48, 4.8, stCcX, stCcY + 0.22, stCcZ);
    for (const ox of [-1.9, 1.9]) {
      for (const oz of [-1.9, 1.9]) {
        addCyl(ccW8Crimson, 0.14, 0.16, 3.6, 4, stCcX + ox, stCcY + 2.1, stCcZ + oz);
      }
    }
    const stCcR = createHippedRoofGeometry(5.6, 5.6, 1.0, 1.0, 1.50);
    stCcR.translate(stCcX, stCcY + 3.85, stCcZ);
    ccW8Roof.push(stCcR);
    addBox(ccW8Granite, 1.1, 1.85, 0.36, stCcX, stCcY + 1.38, stCcZ); // Granite commemorative stele
    addBox(ccW8Gold, 1.2, 0.65, 0.12, stCcX, stCcY + 3.45, stCcZ - 2.6);

    const np8X = mhx + side * 26.0;
    const np8Z = mhz + 24.0;
    const np8Y = relY(np8X, np8Z);
    addBox(ccW8Granite, 4.4, 0.42, 4.4, np8X, np8Y + 0.21, np8Z);
    for (const ox of [-1.7, 1.7]) {
      for (const oz of [-1.7, 1.7]) {
        addCyl(ccW8Crimson, 0.12, 0.14, 3.2, 4, np8X + ox, np8Y + 1.85, np8Z + oz);
      }
    }
    const np8R = createHippedRoofGeometry(5.0, 5.0, 0.8, 0.8, 1.35);
    np8R.translate(np8X, np8Y + 3.40, np8Z);
    ccW8Roof.push(np8R);
    addBox(ccW8Granite, 2.0, 0.46, 0.56, np8X, np8Y + 0.64, np8Z);
    addCyl(ccW8Granite, 0.16, 0.22, 2.4, 4, tqx + side * 13.5, relY(tqx + side * 13.5, tqz - 7.5) + 1.15, tqz - 7.5);
    addCyl(ccW8Bronze, 0.36, 0.26, 0.72, 5, mhx + side * 11.5, relY(mhx + side * 11.5, mhz + 10.5) + 0.36, mhz + 10.5);
    addBox(ccW8Granite, 1.8, 0.46, 0.55, bx + side * 16.0, relY(bx + side * 16.0, bz - 8.0) + 0.23, bz - 8.0);
  }
  // [2648–2668] Elevated Observation Post #4 (+32, +6), East Footbridge #5 (+18, +26), Tank East Bench, Briefing Hut & Station #3
  const lk4X = 32.0;
  const lk4Z = 6.0;
  const lk4Y = relY(lk4X, lk4Z);
  addBox(ccW8Wood, 3.0, 0.22, 3.0, lk4X, lk4Y + 3.2, lk4Z);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW8Wood, 0.09, 0.11, 5.8, 4, lk4X + ox, lk4Y + 2.8, lk4Z + oz);
    }
  }
  const lk4R = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lk4R.translate(lk4X, lk4Y + 5.65, lk4Z);
  ccW8Nature.push(colorizeGeometry(lk4R, '#b88c4a'));
  addBox(ccW8Wood, 2.0, 0.16, 4.6, 18.0, relY(18.0, 26.0) + 0.35, 26.0);
  addBox(ccW8Wood, 2.2, 0.46, 0.58, tkx + 6.5, relY(tkx + 6.5, tkz - 4.5) + 0.23, tkz - 4.5);
  addBox(ccW8Wood, 2.4, 2.0, 2.0, srX - 6.5, relY(srX - 6.5, srZ + 4.0) + 1.0, srZ + 4.0);
  addBox(ccW8Wood, 2.4, 2.0, 2.0, 16.0, relY(16.0, -12.0) + 1.0, -12.0);
  addBox(ccW8Granite, 1.8, 0.46, 0.55, bx + 26.0, relY(bx + 26.0, bz + 20.0) + 0.23, bz + 20.0);
  addBox(ccW8Granite, 1.8, 0.46, 0.55, bx - 22.0, relY(bx - 22.0, bz - 20.0) + 0.23, bz - 20.0);

  // ==========================================================================
  // WAVE 9 REAL-PHOTO VISUAL QC UPGRADES (3041–3068) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const ccW9Roof: THREE.BufferGeometry[] = [];
  const ccW9Crimson: THREE.BufferGeometry[] = [];
  const ccW9Wood: THREE.BufferGeometry[] = [];
  const ccW9Nature: THREE.BufferGeometry[] = [];
  const ccW9Granite: THREE.BufferGeometry[] = [];
  const ccW9Bronze: THREE.BufferGeometry[] = [];
  const ccW9Gold: THREE.BufferGeometry[] = [];

  // [3041–3043] Weapon-Repair Hut (-42, 16), Cassava Tasting Hut (-42, -16) & Welcome East Souvenir Kiosk (wbx + 14, wbz - 8)
  for (const [hx9, hz9] of [[-42.0, 16.0], [-42.0, -16.0], [wbx + 14.0, wbz - 8.0]]) {
    const hy9 = relY(hx9, hz9);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW9Wood, 0.08, 0.10, 2.8, 4, hx9 + ox, hy9 + 1.25, hz9 + oz);
      }
    }
    const hR9 = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR9.translate(hx9, hy9 + 2.60, hz9);
    ccW9Nature.push(colorizeGeometry(hR9, '#b88c4a'));
    addBox(ccW9Wood, 1.6, 0.72, 0.85, hx9, hy9 + 0.36, hz9);
  }
  addColoredBox(ccW9Nature, '#c4a462', 2.2, 0.12, 1.2, -38.5, relY(-38.5, 16.0) + 0.75, 16.0, 0, 0.20, 0); // Tool-display rack
  // [3044–3047][3051–3062] Bến Dược Far-East Bell Pavilion & Far-West Drum Pavilion (bx ± 32, bz + 12), Outer North Pergolas & Axial Lanterns
  for (const side of [-1, 1]) {
    const bdCcX = bx + side * 32.0;
    const bdCcZ = bz + 12.0;
    const bdCcY = relY(bdCcX, bdCcZ);
    addBox(ccW9Granite, 4.8, 0.48, 4.8, bdCcX, bdCcY + 0.22, bdCcZ);
    for (const ox of [-1.9, 1.9]) {
      for (const oz of [-1.9, 1.9]) {
        addCyl(ccW9Crimson, 0.14, 0.16, 3.6, 4, bdCcX + ox, bdCcY + 2.1, bdCcZ + oz);
      }
    }
    const bdCcR = createHippedRoofGeometry(5.6, 5.6, 1.0, 1.0, 1.50);
    bdCcR.translate(bdCcX, bdCcY + 3.85, bdCcZ);
    ccW9Roof.push(bdCcR);
    addCyl(ccW9Bronze, 0.55, 0.72, 1.35, 5, bdCcX, bdCcY + 1.85, bdCcZ); // Ceremonial Bell / Drum
    addBox(ccW9Gold, 1.2, 0.65, 0.12, bdCcX, bdCcY + 3.45, bdCcZ - 2.6);

    const np9X = mhx + side * 34.0;
    const np9Z = mhz + 24.0;
    const np9Y = relY(np9X, np9Z);
    addBox(ccW9Granite, 4.4, 0.42, 4.4, np9X, np9Y + 0.21, np9Z);
    for (const ox of [-1.7, 1.7]) {
      for (const oz of [-1.7, 1.7]) {
        addCyl(ccW9Crimson, 0.12, 0.14, 3.2, 4, np9X + ox, np9Y + 1.85, np9Z + oz);
      }
    }
    const np9R = createHippedRoofGeometry(5.0, 5.0, 0.8, 0.8, 1.35);
    np9R.translate(np9X, np9Y + 3.40, np9Z);
    ccW9Roof.push(np9R);
    addBox(ccW9Granite, 2.0, 0.46, 0.56, np9X, np9Y + 0.64, np9Z);
    addCyl(ccW9Granite, 0.16, 0.22, 2.4, 4, tqx + side * 17.5, relY(tqx + side * 17.5, tqz - 7.5) + 1.15, tqz - 7.5);
    addCyl(ccW9Granite, 0.34, 0.26, 0.68, 5, tqx + side * 17.5, relY(tqx + side * 17.5, tqz - 3.5) + 0.34, tqz - 3.5);
    addCyl(ccW9Bronze, 0.36, 0.26, 0.72, 5, mhx + side * 15.5, relY(mhx + side * 15.5, mhz + 10.5) + 0.36, mhz + 10.5);
    addBox(ccW9Granite, 1.8, 0.46, 0.55, bx + side * 22.0, relY(bx + side * 22.0, bz - 8.0) + 0.23, bz - 8.0);
    addCyl(ccW9Wood, 0.10, 0.12, 1.65, 4, side * 28.0, relY(side * 28.0, -18.0) + 0.82, -18.0);
    addCyl(ccW9Wood, 0.10, 0.12, 1.65, 4, side * 28.0, relY(side * 28.0, 18.0) + 0.82, 18.0);
  }
  // [3048–3068] Elevated Observation Post #5 (+38, -14), West Footbridge #6 (-18, +26), Tank West Bench, Safety Hut & Station #4
  const lk5X = 38.0;
  const lk5Z = -14.0;
  const lk5Y = relY(lk5X, lk5Z);
  addBox(ccW9Wood, 3.0, 0.22, 3.0, lk5X, lk5Y + 3.2, lk5Z);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW9Wood, 0.09, 0.11, 5.8, 4, lk5X + ox, lk5Y + 2.8, lk5Z + oz);
    }
  }
  const lk5R = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lk5R.translate(lk5X, lk5Y + 5.65, lk5Z);
  ccW9Nature.push(colorizeGeometry(lk5R, '#b88c4a'));
  addBox(ccW9Wood, 2.0, 0.16, 4.6, -18.0, relY(-18.0, 26.0) + 0.35, 26.0);
  addBox(ccW9Wood, 2.2, 0.46, 0.58, tkx - 6.5, relY(tkx - 6.5, tkz - 4.5) + 0.23, tkz - 4.5);
  addBox(ccW9Wood, 2.4, 2.0, 2.0, srX + 6.5, relY(srX + 6.5, srZ + 4.0) + 1.0, srZ + 4.0);
  addBox(ccW9Wood, 2.4, 2.0, 2.0, -16.0, relY(-16.0, -12.0) + 1.0, -12.0);
  addBox(ccW9Wood, 1.8, 0.72, 1.1, 20.0, relY(20.0, -16.0) + 0.36, -16.0); // Wartime supply cart
  addBox(ccW9Wood, 1.4, 1.85, 0.22, 9.5, relY(9.5, -26.0) + 0.92, -26.0); // Trail-map board
  addBox(ccW9Granite, 1.8, 0.46, 0.55, bx - 26.0, relY(bx - 26.0, bz + 20.0) + 0.23, bz + 20.0);
  addBox(ccW9Granite, 1.8, 0.46, 0.55, bx + 22.0, relY(bx + 22.0, bz - 20.0) + 0.23, bz - 20.0);

  // ==========================================================================
  // WAVE 10 REAL-PHOTO VISUAL QC UPGRADES (3441–3468) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const ccW10Roof: THREE.BufferGeometry[] = [];
  const ccW10Crimson: THREE.BufferGeometry[] = [];
  const ccW10Wood: THREE.BufferGeometry[] = [];
  const ccW10Nature: THREE.BufferGeometry[] = [];
  const ccW10Granite: THREE.BufferGeometry[] = [];
  const ccW10Bronze: THREE.BufferGeometry[] = [];
  const ccW10Gold: THREE.BufferGeometry[] = [];

  // [3441–3444][3464–3466] Field-Hospital Hut (-50, +16), Uniform-Tailor Hut (-50, -16), Welcome Far-East Book Kiosk (wbx+22, wbz-8) & Field Stretcher Rack
  for (const [hx10, hz10] of [[-50.0, 16.0], [-50.0, -16.0], [wbx + 22.0, wbz - 8.0]]) {
    const hy10 = relY(hx10, hz10);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW10Wood, 0.08, 0.10, 2.8, 4, hx10 + ox, hy10 + 1.25, hz10 + oz);
      }
    }
    const hR10 = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR10.translate(hx10, hy10 + 2.60, hz10);
    ccW10Nature.push(colorizeGeometry(hR10, '#b88c4a'));
    addBox(ccW10Wood, 1.6, 0.72, 0.85, hx10, hy10 + 0.36, hz10); // [3464–3466] Interior field-kitchen table / sewing-bench / book counter
  }
  addColoredBox(ccW10Nature, '#c4a462', 2.2, 0.12, 1.2, -46.5, relY(-46.5, 16.0) + 0.75, 16.0, 0, 0.20, 0); // [3444] Field-stretcher & medical-supply rack
  // [3445–3447][3451–3457][3467–3468] Bến Dược Far-Outer Stele Pavilions (bx ± 42, bz + 12), Outer North Pergolas, Axial Lanterns, Urns, Censers & Mileposts
  for (const side of [-1, 1]) {
    const bdCc10X = bx + side * 42.0;
    const bdCc10Z = bz + 12.0;
    const bdCc10Y = relY(bdCc10X, bdCc10Z);
    addBox(ccW10Granite, 4.8, 0.48, 4.8, bdCc10X, bdCc10Y + 0.22, bdCc10Z);
    for (const ox of [-1.9, 1.9]) {
      for (const oz of [-1.9, 1.9]) {
        addCyl(ccW10Crimson, 0.14, 0.16, 3.6, 4, bdCc10X + ox, bdCc10Y + 2.1, bdCc10Z + oz);
      }
    }
    const bdCc10R = createHippedRoofGeometry(5.6, 5.6, 1.0, 1.0, 1.50);
    bdCc10R.translate(bdCc10X, bdCc10Y + 3.85, bdCc10Z);
    ccW10Roof.push(bdCc10R);
    addBox(ccW10Granite, 1.15, 1.75, 0.36, bdCc10X, bdCc10Y + 1.32, bdCc10Z); // [3467] Granite stele plinth
    addBox(ccW10Gold, 1.2, 0.65, 0.12, bdCc10X, bdCc10Y + 3.45, bdCc10Z - 2.6); // [3447] Gilded hoành phi
    addCyl(ccW10Bronze, 0.36, 0.26, 0.74, 5, bdCc10X, bdCc10Y + 0.37, bdCc10Z - 3.2); // [3468] Flanking bronze incense urn

    const np10X = mhx + side * 42.0;
    const np10Z = mhz + 24.0;
    const np10Y = relY(np10X, np10Z);
    addBox(ccW10Granite, 4.4, 0.42, 4.4, np10X, np10Y + 0.21, np10Z);
    for (const ox of [-1.7, 1.7]) {
      for (const oz of [-1.7, 1.7]) {
        addCyl(ccW10Crimson, 0.12, 0.14, 3.2, 4, np10X + ox, np10Y + 1.85, np10Z + oz);
      }
    }
    const np10R = createHippedRoofGeometry(5.0, 5.0, 0.8, 0.8, 1.35);
    np10R.translate(np10X, np10Y + 3.40, np10Z);
    ccW10Roof.push(np10R);
    addBox(ccW10Granite, 2.0, 0.46, 0.56, np10X, np10Y + 0.64, np10Z);
    addCyl(ccW10Granite, 0.16, 0.22, 2.4, 4, tqx + side * 22.5, relY(tqx + side * 22.5, tqz - 7.5) + 1.15, tqz - 7.5); // [3453]
    addCyl(ccW10Granite, 0.34, 0.26, 0.68, 5, tqx + side * 22.5, relY(tqx + side * 22.5, tqz - 3.5) + 0.34, tqz - 3.5); // [3454]
    addCyl(ccW10Bronze, 0.36, 0.26, 0.72, 5, mhx + side * 20.5, relY(mhx + side * 20.5, mhz + 10.5) + 0.36, mhz + 10.5); // [3455]
    addBox(ccW10Granite, 1.8, 0.46, 0.55, bx + side * 28.0, relY(bx + side * 28.0, bz - 8.0) + 0.23, bz - 8.0); // [3456]
    addCyl(ccW10Wood, 0.10, 0.12, 1.65, 4, side * 36.0, relY(side * 36.0, -18.0) + 0.82, -18.0); // [3457]
    addCyl(ccW10Wood, 0.10, 0.12, 1.65, 4, side * 36.0, relY(side * 36.0, 18.0) + 0.82, 18.0); // [3457]
  }
  // [3448–3450][3458–3463] Observation Post #6 (+46, -14), West Footbridge #7 (-26, +26), Tank East Bench, Safety Hut #2, Station #5, Xe Đạp Thồ & Outer Benches
  const lk6X = 46.0;
  const lk6Z = -14.0;
  const lk6Y = relY(lk6X, lk6Z);
  addBox(ccW10Wood, 3.0, 0.22, 3.0, lk6X, lk6Y + 3.2, lk6Z);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW10Wood, 0.09, 0.11, 5.8, 4, lk6X + ox, lk6Y + 2.75, lk6Z + oz);
    }
  }
  const lk6R = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lk6R.translate(lk6X, lk6Y + 5.65, lk6Z);
  ccW10Nature.push(colorizeGeometry(lk6R, '#b88c4a'));
  addBox(ccW10Wood, 2.0, 0.16, 4.6, -26.0, relY(-26.0, 26.0) + 0.35, 26.0); // [3449] West Footbridge #7
  addBox(ccW10Wood, 2.2, 0.46, 0.58, tkx + 6.5, relY(tkx + 6.5, tkz - 4.5) + 0.23, tkz - 4.5); // [3450] Tank East bench
  addBox(ccW10Wood, 2.4, 2.0, 2.0, srX - 6.5, relY(srX - 6.5, srZ + 4.0) + 1.0, srZ + 4.0); // [3458] Safety shelter #2
  addBox(ccW10Wood, 2.4, 2.0, 2.0, -22.0, relY(-22.0, -12.0) + 1.0, -12.0); // [3459] Tunnel-Tour Rest Station #5
  addBox(ccW10Wood, 1.8, 0.72, 1.1, 26.0, relY(26.0, -16.0) + 0.36, -16.0); // [3460] Xe đạp thồ cargo-bicycle rack
  addBox(ccW10Wood, 1.4, 1.85, 0.22, 14.5, relY(14.5, -26.0) + 0.92, -26.0); // [3461] Trail-map board #2
  addBox(ccW10Granite, 1.8, 0.46, 0.55, bx - 32.0, relY(bx - 32.0, bz + 20.0) + 0.23, bz + 20.0); // [3462]
  addBox(ccW10Granite, 1.8, 0.46, 0.55, bx + 28.0, relY(bx + 28.0, bz - 20.0) + 0.23, bz - 20.0); // [3463]

  // ==========================================================================
  // WAVE 11 REAL-PHOTO VISUAL QC UPGRADES (3841–3868) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const ccW11Roof: THREE.BufferGeometry[] = [];
  const ccW11Crimson: THREE.BufferGeometry[] = [];
  const ccW11Wood: THREE.BufferGeometry[] = [];
  const ccW11Nature: THREE.BufferGeometry[] = [];
  const ccW11Granite: THREE.BufferGeometry[] = [];
  const ccW11Bronze: THREE.BufferGeometry[] = [];
  const ccW11Gold: THREE.BufferGeometry[] = [];

  // [3841–3844][3864–3866] Radio-Command Hut (-58, +16), Mess-Kitchen Hut (-58, -16), Welcome Far-East Kiosk (wbx+30, wbz-8) & Field Radio Table
  for (const [hx11, hz11] of [[-58.0, 16.0], [-58.0, -16.0], [wbx + 30.0, wbz - 8.0]]) {
    const hy11 = relY(hx11, hz11);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW11Wood, 0.08, 0.10, 2.8, 4, hx11 + ox, hy11 + 1.25, hz11 + oz);
      }
    }
    const hR11 = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR11.translate(hx11, hy11 + 2.60, hz11);
    ccW11Nature.push(colorizeGeometry(hR11, '#b88c4a'));
    addBox(ccW11Wood, 1.6, 0.72, 0.85, hx11, hy11 + 0.36, hz11);
  }
  addColoredBox(ccW11Nature, '#c4a462', 2.2, 0.12, 1.2, -54.5, relY(-54.5, 16.0) + 0.75, 16.0, 0, 0.20, 0);
  // [3845–3847][3851–3857][3867–3868] Bến Dược Far-Outer Stele Pavilions (bx ± 50, bz + 12), Outer North Pergolas, Lanterns, Urns, Censers & Mileposts
  for (const side of [-1, 1]) {
    const bdCc11X = bx + side * 50.0;
    const bdCc11Z = bz + 12.0;
    const bdCc11Y = relY(bdCc11X, bdCc11Z);
    addBox(ccW11Granite, 4.8, 0.48, 4.8, bdCc11X, bdCc11Y + 0.22, bdCc11Z);
    for (const ox of [-1.9, 1.9]) {
      for (const oz of [-1.9, 1.9]) {
        addCyl(ccW11Crimson, 0.14, 0.16, 3.6, 4, bdCc11X + ox, bdCc11Y + 2.1, bdCc11Z + oz);
      }
    }
    const bdCc11R = createHippedRoofGeometry(5.6, 5.6, 1.0, 1.0, 1.50);
    bdCc11R.translate(bdCc11X, bdCc11Y + 3.85, bdCc11Z);
    ccW11Roof.push(bdCc11R);
    addBox(ccW11Granite, 1.15, 1.75, 0.36, bdCc11X, bdCc11Y + 1.32, bdCc11Z);
    addBox(ccW11Gold, 1.2, 0.65, 0.12, bdCc11X, bdCc11Y + 3.45, bdCc11Z - 2.6);
    addCyl(ccW11Bronze, 0.36, 0.26, 0.74, 5, bdCc11X, bdCc11Y + 0.37, bdCc11Z - 3.2);

    const np11X = mhx + side * 50.0;
    const np11Z = mhz + 24.0;
    const np11Y = relY(np11X, np11Z);
    addBox(ccW11Granite, 4.4, 0.42, 4.4, np11X, np11Y + 0.21, np11Z);
    for (const ox of [-1.7, 1.7]) {
      for (const oz of [-1.7, 1.7]) {
        addCyl(ccW11Crimson, 0.12, 0.14, 3.2, 4, np11X + ox, np11Y + 1.85, np11Z + oz);
      }
    }
    const np11R = createHippedRoofGeometry(5.0, 5.0, 0.8, 0.8, 1.35);
    np11R.translate(np11X, np11Y + 3.40, np11Z);
    ccW11Roof.push(np11R);
    addBox(ccW11Granite, 2.0, 0.46, 0.56, np11X, np11Y + 0.64, np11Z);
    addCyl(ccW11Granite, 0.16, 0.22, 2.4, 4, tqx + side * 26.5, relY(tqx + side * 26.5, tqz - 7.5) + 1.15, tqz - 7.5);
    addCyl(ccW11Granite, 0.34, 0.26, 0.68, 5, tqx + side * 26.5, relY(tqx + side * 26.5, tqz - 3.5) + 0.34, tqz - 3.5);
    addCyl(ccW11Bronze, 0.36, 0.26, 0.72, 5, mhx + side * 24.5, relY(mhx + side * 24.5, mhz + 10.5) + 0.36, mhz + 10.5);
    addBox(ccW11Granite, 1.8, 0.46, 0.55, bx + side * 34.0, relY(bx + side * 34.0, bz - 8.0) + 0.23, bz - 8.0);
    addCyl(ccW11Wood, 0.10, 0.12, 1.65, 4, side * 42.0, relY(side * 42.0, -18.0) + 0.82, -18.0);
    addCyl(ccW11Wood, 0.10, 0.12, 1.65, 4, side * 42.0, relY(side * 42.0, 18.0) + 0.82, 18.0);
  }
  // [3848–3850][3858–3863] Observation Post #7 (+54, -14), West Footbridge #8 (-34, +26), Tank Bench, Safety Shelter #3, Station #6 & Outer Benches
  const lk7X = 54.0;
  const lk7Z = -14.0;
  const lk7Y = relY(lk7X, lk7Z);
  addBox(ccW11Wood, 3.0, 0.22, 3.0, lk7X, lk7Y + 3.2, lk7Z);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW11Wood, 0.09, 0.11, 5.8, 4, lk7X + ox, lk7Y + 2.75, lk7Z + oz);
    }
  }
  const lk7R = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lk7R.translate(lk7X, lk7Y + 5.65, lk7Z);
  ccW11Nature.push(colorizeGeometry(lk7R, '#b88c4a'));
  addBox(ccW11Wood, 2.0, 0.16, 4.6, -34.0, relY(-34.0, 26.0) + 0.35, 26.0);
  addBox(ccW11Wood, 2.2, 0.46, 0.58, tkx - 6.5, relY(tkx - 6.5, tkz - 4.5) + 0.23, tkz - 4.5);
  addBox(ccW11Wood, 2.4, 2.0, 2.0, srX - 10.5, relY(srX - 10.5, srZ + 4.0) + 1.0, srZ + 4.0);
  addBox(ccW11Wood, 2.4, 2.0, 2.0, -28.0, relY(-28.0, -12.0) + 1.0, -12.0);
  addBox(ccW11Wood, 1.8, 0.72, 1.1, 32.0, relY(32.0, -16.0) + 0.36, -16.0);
  addBox(ccW11Wood, 1.4, 1.85, 0.22, 20.5, relY(20.5, -26.0) + 0.92, -26.0);
  addBox(ccW11Granite, 1.8, 0.46, 0.55, bx - 38.0, relY(bx - 38.0, bz + 20.0) + 0.23, bz + 20.0);
  addBox(ccW11Granite, 1.8, 0.46, 0.55, bx + 34.0, relY(bx + 34.0, bz - 20.0) + 0.23, bz - 20.0);

  // ==========================================================================
  // WAVE 12 REAL-PHOTO VISUAL QC UPGRADES (4241–4268) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const ccW12Roof: THREE.BufferGeometry[] = [];
  const ccW12Crimson: THREE.BufferGeometry[] = [];
  const ccW12Wood: THREE.BufferGeometry[] = [];
  const ccW12Nature: THREE.BufferGeometry[] = [];
  const ccW12Granite: THREE.BufferGeometry[] = [];
  const ccW12Bronze: THREE.BufferGeometry[] = [];
  const ccW12Gold: THREE.BufferGeometry[] = [];

  // [4241–4244] Field-Infirmary Hut (-66, +16), Garment-Sewing Hut (-66, -16), Welcome Far-East Kiosk (wbx+38, wbz-8) & Map Board
  for (const [hx12, hz12] of [[-66.0, 16.0], [-66.0, -16.0], [wbx + 38.0, wbz - 8.0]]) {
    const hy12 = relY(hx12, hz12);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW12Wood, 0.08, 0.10, 2.8, 4, hx12 + ox, hy12 + 1.25, hz12 + oz);
      }
    }
    const hR12 = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR12.translate(hx12, hy12 + 2.60, hz12);
    ccW12Nature.push(colorizeGeometry(hR12, '#b88c4a'));
    addBox(ccW12Wood, 1.6, 0.72, 0.85, hx12, hy12 + 0.36, hz12);
  }
  addColoredBox(ccW12Nature, '#c4a462', 2.2, 0.12, 1.2, -62.5, relY(-62.5, 16.0) + 0.75, 16.0, 0, 0.20, 0);
  // [4245–4256] Bến Dược Far-Outer Stele Pavilions (bx ± 58, bz + 12), Outer North Pergolas, Lanterns, Urns, Censers & Mileposts
  for (const side of [-1, 1]) {
    const bdCc12X = bx + side * 58.0;
    const bdCc12Z = bz + 12.0;
    const bdCc12Y = relY(bdCc12X, bdCc12Z);
    addBox(ccW12Granite, 4.8, 0.48, 4.8, bdCc12X, bdCc12Y + 0.22, bdCc12Z);
    for (const ox of [-1.9, 1.9]) {
      for (const oz of [-1.9, 1.9]) {
        addCyl(ccW12Crimson, 0.14, 0.16, 3.6, 4, bdCc12X + ox, bdCc12Y + 2.1, bdCc12Z + oz);
      }
    }
    const bdCc12R = createHippedRoofGeometry(5.6, 5.6, 1.0, 1.0, 1.50);
    bdCc12R.translate(bdCc12X, bdCc12Y + 3.85, bdCc12Z);
    ccW12Roof.push(bdCc12R);
    addBox(ccW12Granite, 1.15, 1.75, 0.36, bdCc12X, bdCc12Y + 1.32, bdCc12Z);
    addBox(ccW12Gold, 1.2, 0.65, 0.12, bdCc12X, bdCc12Y + 3.45, bdCc12Z - 2.6);
    addCyl(ccW12Bronze, 0.36, 0.26, 0.74, 5, bdCc12X, bdCc12Y + 0.37, bdCc12Z - 3.2);

    const np12X = mhx + side * 58.0;
    const np12Z = mhz + 24.0;
    const np12Y = relY(np12X, np12Z);
    addBox(ccW12Granite, 4.4, 0.42, 4.4, np12X, np12Y + 0.21, np12Z);
    for (const ox of [-1.7, 1.7]) {
      for (const oz of [-1.7, 1.7]) {
        addCyl(ccW12Crimson, 0.12, 0.14, 3.2, 4, np12X + ox, np12Y + 1.85, np12Z + oz);
      }
    }
    const np12R = createHippedRoofGeometry(5.0, 5.0, 0.8, 0.8, 1.35);
    np12R.translate(np12X, np12Y + 3.40, np12Z);
    ccW12Roof.push(np12R);
    addBox(ccW12Granite, 2.0, 0.46, 0.56, np12X, np12Y + 0.64, np12Z);
    addCyl(ccW12Granite, 0.16, 0.22, 2.4, 4, tqx + side * 32.5, relY(tqx + side * 32.5, tqz - 7.5) + 1.15, tqz - 7.5);
    addCyl(ccW12Granite, 0.34, 0.26, 0.68, 5, tqx + side * 32.5, relY(tqx + side * 32.5, tqz - 3.5) + 0.34, tqz - 3.5);
    addCyl(ccW12Bronze, 0.36, 0.26, 0.72, 5, mhx + side * 30.5, relY(mhx + side * 30.5, mhz + 10.5) + 0.36, mhz + 10.5);
    addBox(ccW12Granite, 1.8, 0.46, 0.55, bx + side * 42.0, relY(bx + side * 42.0, bz - 8.0) + 0.23, bz - 8.0);
    addCyl(ccW12Wood, 0.10, 0.12, 1.65, 4, side * 48.0, relY(side * 48.0, -18.0) + 0.82, -18.0);
    addCyl(ccW12Wood, 0.10, 0.12, 1.65, 4, side * 48.0, relY(side * 48.0, 18.0) + 0.82, 18.0);
  }
  // [4257–4268] Observation Post #8 (+62, -14), West Footbridge #9 (-42, +26), Tank Bench, Safety Shelter #4, Station #7 & Outer Benches
  const lk8X = 62.0;
  const lk8Z = -14.0;
  const lk8Y = relY(lk8X, lk8Z);
  addBox(ccW12Wood, 3.0, 0.22, 3.0, lk8X, lk8Y + 3.2, lk8Z);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW12Wood, 0.09, 0.11, 5.8, 4, lk8X + ox, lk8Y + 2.75, lk8Z + oz);
    }
  }
  const lk8R = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lk8R.translate(lk8X, lk8Y + 5.65, lk8Z);
  ccW12Nature.push(colorizeGeometry(lk8R, '#b88c4a'));
  addBox(ccW12Wood, 2.0, 0.16, 4.6, -42.0, relY(-42.0, 26.0) + 0.35, 26.0);
  addBox(ccW12Wood, 2.2, 0.46, 0.58, tkx - 9.5, relY(tkx - 9.5, tkz - 4.5) + 0.23, tkz - 4.5);
  addBox(ccW12Wood, 2.4, 2.0, 2.0, srX - 14.5, relY(srX - 14.5, srZ + 4.0) + 1.0, srZ + 4.0);
  addBox(ccW12Wood, 2.4, 2.0, 2.0, -34.0, relY(-34.0, -12.0) + 1.0, -12.0);
  addBox(ccW12Wood, 1.8, 0.72, 1.1, 38.0, relY(38.0, -16.0) + 0.36, -16.0);
  addBox(ccW12Wood, 1.4, 1.85, 0.22, 26.5, relY(26.5, -26.0) + 0.92, -26.0);
  addBox(ccW12Granite, 1.8, 0.46, 0.55, bx - 44.0, relY(bx - 44.0, bz + 20.0) + 0.23, bz + 20.0);
  addBox(ccW12Granite, 1.8, 0.46, 0.55, bx + 42.0, relY(bx + 42.0, bz - 20.0) + 0.23, bz - 20.0);

  // ==========================================================================
  // WAVE 13 REAL-PHOTO VISUAL QC UPGRADES (4641–4668) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const ccW13Roof: THREE.BufferGeometry[] = [];
  const ccW13Crimson: THREE.BufferGeometry[] = [];
  const ccW13Wood: THREE.BufferGeometry[] = [];
  const ccW13Nature: THREE.BufferGeometry[] = [];
  const ccW13Granite: THREE.BufferGeometry[] = [];
  const ccW13Bronze: THREE.BufferGeometry[] = [];
  const ccW13Gold: THREE.BufferGeometry[] = [];

  // [4641–4644] Dép Lốp Sandal-Making Hut (-74, +16), Bếp Hoàng Cầm Kitchen Hut (-74, -16), Welcome Far-East Kiosk #2 (wbx+46, wbz-8) & Map Board
  for (const [hx13, hz13] of [[-74.0, 16.0], [-74.0, -16.0], [wbx + 46.0, wbz - 8.0]]) {
    const hy13 = relY(hx13, hz13);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW13Wood, 0.08, 0.10, 2.8, 4, hx13 + ox, hy13 + 1.25, hz13 + oz);
      }
    }
    const hR13 = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR13.translate(hx13, hy13 + 2.60, hz13);
    ccW13Nature.push(colorizeGeometry(hR13, '#b88c4a'));
    addBox(ccW13Wood, 1.6, 0.72, 0.85, hx13, hy13 + 0.36, hz13);
  }
  addColoredBox(ccW13Nature, '#c4a462', 2.2, 0.12, 1.2, -70.5, relY(-70.5, 16.0) + 0.75, 16.0, 0, 0.20, 0);
  // [4645–4656] Bến Dược Far-Outer Stele Pavilions #2 (bx ± 66, bz + 12), Outer North Pergolas #2, Lanterns, Urns, Censers & Mileposts
  for (const side of [-1, 1]) {
    const bdCc13X = bx + side * 66.0;
    const bdCc13Z = bz + 12.0;
    const bdCc13Y = relY(bdCc13X, bdCc13Z);
    addBox(ccW13Granite, 4.8, 0.48, 4.8, bdCc13X, bdCc13Y + 0.22, bdCc13Z);
    for (const ox of [-1.9, 1.9]) {
      for (const oz of [-1.9, 1.9]) {
        addCyl(ccW13Crimson, 0.14, 0.16, 3.6, 4, bdCc13X + ox, bdCc13Y + 2.1, bdCc13Z + oz);
      }
    }
    const bdCc13R = createHippedRoofGeometry(5.6, 5.6, 1.0, 1.0, 1.50);
    bdCc13R.translate(bdCc13X, bdCc13Y + 3.85, bdCc13Z);
    ccW13Roof.push(bdCc13R);
    addBox(ccW13Granite, 1.15, 1.75, 0.36, bdCc13X, bdCc13Y + 1.32, bdCc13Z);
    addBox(ccW13Gold, 1.2, 0.65, 0.12, bdCc13X, bdCc13Y + 3.45, bdCc13Z - 2.6);
    addCyl(ccW13Bronze, 0.36, 0.26, 0.74, 5, bdCc13X, bdCc13Y + 0.37, bdCc13Z - 3.2);

    const np13X = mhx + side * 66.0;
    const np13Z = mhz + 24.0;
    const np13Y = relY(np13X, np13Z);
    addBox(ccW13Granite, 4.4, 0.42, 4.4, np13X, np13Y + 0.21, np13Z);
    for (const ox of [-1.7, 1.7]) {
      for (const oz of [-1.7, 1.7]) {
        addCyl(ccW13Crimson, 0.12, 0.14, 3.2, 4, np13X + ox, np13Y + 1.85, np13Z + oz);
      }
    }
    const np13R = createHippedRoofGeometry(5.0, 5.0, 0.8, 0.8, 1.35);
    np13R.translate(np13X, np13Y + 3.40, np13Z);
    ccW13Roof.push(np13R);
    addBox(ccW13Granite, 2.0, 0.46, 0.56, np13X, np13Y + 0.64, np13Z);
    addCyl(ccW13Granite, 0.16, 0.22, 2.4, 4, tqx + side * 36.5, relY(tqx + side * 36.5, tqz - 7.5) + 1.15, tqz - 7.5);
    addCyl(ccW13Granite, 0.34, 0.26, 0.68, 5, tqx + side * 36.5, relY(tqx + side * 36.5, tqz - 3.5) + 0.34, tqz - 3.5);
    addCyl(ccW13Bronze, 0.36, 0.26, 0.72, 5, mhx + side * 34.5, relY(mhx + side * 34.5, mhz + 10.5) + 0.36, mhz + 10.5);
    addBox(ccW13Granite, 1.8, 0.46, 0.55, bx + side * 48.0, relY(bx + side * 48.0, bz - 8.0) + 0.23, bz - 8.0);
    addCyl(ccW13Wood, 0.10, 0.12, 1.65, 4, side * 54.0, relY(side * 54.0, -18.0) + 0.82, -18.0);
    addCyl(ccW13Wood, 0.10, 0.12, 1.65, 4, side * 54.0, relY(side * 54.0, 18.0) + 0.82, 18.0);
  }
  // [4657–4668] Observation Post #9 (+70, -14), West Footbridge #10 (-50, +26), Tank Bench, Safety Shelter #5, Station #8 & Outer Benches
  const lk9X = 70.0;
  const lk9Z = -14.0;
  const lk9Y = relY(lk9X, lk9Z);
  addBox(ccW13Wood, 3.0, 0.22, 3.0, lk9X, lk9Y + 3.2, lk9Z);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW13Wood, 0.09, 0.11, 5.8, 4, lk9X + ox, lk9Y + 2.75, lk9Z + oz);
    }
  }
  const lk9R = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lk9R.translate(lk9X, lk9Y + 5.65, lk9Z);
  ccW13Nature.push(colorizeGeometry(lk9R, '#b88c4a'));
  addBox(ccW13Wood, 2.0, 0.16, 4.6, -50.0, relY(-50.0, 26.0) + 0.35, 26.0);
  addBox(ccW13Wood, 2.2, 0.46, 0.58, tkx - 13.5, relY(tkx - 13.5, tkz - 4.5) + 0.23, tkz - 4.5);
  addBox(ccW13Wood, 2.4, 2.0, 2.0, srX - 18.5, relY(srX - 18.5, srZ + 4.0) + 1.0, srZ + 4.0);
  addBox(ccW13Wood, 2.4, 2.0, 2.0, -40.0, relY(-40.0, -12.0) + 1.0, -12.0);
  addBox(ccW13Wood, 1.8, 0.72, 1.1, 44.0, relY(44.0, -16.0) + 0.36, -16.0);
  addBox(ccW13Wood, 1.4, 1.85, 0.22, 32.5, relY(32.5, -26.0) + 0.92, -26.0);
  addBox(ccW13Granite, 1.8, 0.46, 0.55, bx - 50.0, relY(bx - 50.0, bz + 20.0) + 0.23, bz + 20.0);
  addBox(ccW13Granite, 1.8, 0.46, 0.55, bx + 48.0, relY(bx + 48.0, bz - 20.0) + 0.23, bz - 20.0);

  group.add(
    makeMergedMesh('CuChiPagodaRoofs', roofParts, ctx.materials.terracottaRoof),
    makeMergedMesh('CuChiPagodaColumns', crimsonParts, ctx.materials.crimsonLacquer),
    makeMergedMesh('CuChiBenDuocTowerCream', creamParts, ctx.materials.whitePlaster),
    makeMergedMesh('CuChiBenDuocTowerOchrePiers', ochrePierParts, ctx.materials.ochreSand ?? ctx.materials.yellowOchrePlaster),
    makeMergedMesh('CuChiTrapdoorsAndShelter', woodParts, ctx.materials.darkWood),
    makeMergedMesh('CuChiTunnelVoid', voidParts, ctx.materials.darkVoid, false, false),
    makeMergedMesh('CuChiLateriteThatchBamboo', natureParts, cuChiNatureMat),
    makeMergedMesh('CuChiPagodaFinial', goldParts, ctx.materials.gold),
    makeMergedMesh('CuChiBenDuocGraniteStairs', graniteParts, ctx.materials.granite),
    makeMergedMesh('CuChiBenDuocBronzeUrn', bronzeParts, ctx.materials.bronze),
    makeMergedMesh('CuChiWreckedM41Armor', tankArmorParts, m41RustedMat),
    makeMergedMesh('CuChiWreckedM41Tracks', tankDarkParts, m41CharredMat),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave2Roof', ccW2Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave2Crimson', ccW2Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave2Wood', ccW2Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave2Nature', ccW2Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave2Granite', ccW2Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave2Bronze', ccW2Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave2Gold', ccW2Gold, ctx.materials.gold, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave3Roof', ccW3Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave3Crimson', ccW3Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave3Wood', ccW3Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave3Nature', ccW3Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave3Granite', ccW3Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave3Bronze', ccW3Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave3Gold', ccW3Gold, ctx.materials.gold, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave4Roof', ccW4Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave4Crimson', ccW4Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave4Wood', ccW4Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave4Nature', ccW4Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave4Granite', ccW4Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave4Bronze', ccW4Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave4Gold', ccW4Gold, ctx.materials.gold, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave5Roof', ccW5Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave5Crimson', ccW5Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave5Wood', ccW5Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave5Nature', ccW5Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave5Granite', ccW5Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave5Bronze', ccW5Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave5Gold', ccW5Gold, ctx.materials.gold, false, false),
    // Wave 6 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave6Roof', ccW6Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave6Crimson', ccW6Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave6Wood', ccW6Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave6Nature', ccW6Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave6Granite', ccW6Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave6Bronze', ccW6Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave6Gold', ccW6Gold, ctx.materials.gold, false, false),
    // Wave 7 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave7Roof', ccW7Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave7Crimson', ccW7Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave7Wood', ccW7Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave7Nature', ccW7Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave7Granite', ccW7Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave7Bronze', ccW7Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave7Gold', ccW7Gold, ctx.materials.gold, false, false),
    // Wave 8 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave8Roof', ccW8Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave8Crimson', ccW8Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave8Wood', ccW8Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave8Nature', ccW8Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave8Granite', ccW8Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave8Bronze', ccW8Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave8Gold', ccW8Gold, ctx.materials.gold, false, false),
    // Wave 9 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave9Roof', ccW9Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave9Crimson', ccW9Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave9Wood', ccW9Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave9Nature', ccW9Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave9Granite', ccW9Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave9Bronze', ccW9Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave9Gold', ccW9Gold, ctx.materials.gold, false, false),
    // Wave 10 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave10Roof', ccW10Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave10Crimson', ccW10Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave10Wood', ccW10Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave10Nature', ccW10Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave10Granite', ccW10Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave10Bronze', ccW10Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave10Gold', ccW10Gold, ctx.materials.gold, false, false),
    // Wave 11 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave11Roof', ccW11Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave11Crimson', ccW11Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave11Wood', ccW11Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave11Nature', ccW11Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave11Granite', ccW11Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave11Bronze', ccW11Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave11Gold', ccW11Gold, ctx.materials.gold, false, false),
    // Wave 12 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave12Roof', ccW12Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave12Crimson', ccW12Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave12Wood', ccW12Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave12Nature', ccW12Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave12Granite', ccW12Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave12Bronze', ccW12Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave12Gold', ccW12Gold, ctx.materials.gold, false, false),
    // Wave 13 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave13Roof', ccW13Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave13Crimson', ccW13Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave13Wood', ccW13Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave13Nature', ccW13Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave13Granite', ccW13Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave13Bronze', ccW13Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave13Gold', ccW13Gold, ctx.materials.gold, false, false)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — Bến Dược 9-Tier Tower & Trapdoors
  // ==========================================================================
  const ccW18Bronze: THREE.BufferGeometry[] = [];
  const ccW18Granite: THREE.BufferGeometry[] = [];
  const ccW18Roof: THREE.BufferGeometry[] = [];
  const ccW18Wood: THREE.BufferGeometry[] = [];
  // 1. Paired bronze resistance bas-relief panels ("Đất thép thành đồng") flush on all 4 base pavilion faces
  for (const side of [-1, 1]) {
    for (const off of [-3.55, 3.55]) {
      addBox(ccW18Bronze, 1.55, 1.15, 0.08, bx + off, basePavY0 + 1.85, bz + side * 5.24);
      addBox(ccW18Bronze, 0.08, 1.15, 1.55, bx + side * 5.24, basePavY0 + 1.85, bz + off);
    }
  }
  // 2. Molded granite base plinth collars & top cornice capitals on the 4 massive ochre corner piers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(ccW18Granite, 1.42, 0.70, 1.42, bx + sx * 3.45, basePavY0 + 0.35, bz + sz * 3.45);
      addBox(ccW18Granite, 1.42, 0.38, 1.42, bx + sx * 3.45, crownY0 - 0.32, bz + sz * 3.45);
    }
  }
  // 3. Terracotta handrail coping strips crowning all 7 chamfered concrete balcony parapets
  for (let f = 0; f < numBalconyFloors; f++) {
    const fy = shaftY0 + f * floorH;
    for (const side of [-1, 1]) {
      addBox(ccW18Roof, 7.72, 0.08, 0.28, bx, fy + 1.10, bz + side * 4.55);
      addBox(ccW18Roof, 0.28, 0.08, 7.72, bx + side * 4.55, fy + 1.10, bz);
    }
  }
  // 4. Authentic trapdoor underside wooden grip-battens & recessed shaft ladder rungs
  for (const [hx, hz, yaw] of hatchCoords) {
    const hy = relY(hx, hz);
    const sideOff = 0.52;
    const lx = hx + Math.cos(yaw) * sideOff;
    const lz = hz - Math.sin(yaw) * sideOff;
    addBox(ccW18Wood, 0.38, 0.04, 0.06, lx, hy + 0.07, lz, yaw + 0.24);
    addBox(ccW18Wood, 0.40, 0.04, 0.06, hx, hy - 0.14, hz, yaw);
    addBox(ccW18Wood, 0.40, 0.04, 0.06, hx, hy - 0.32, hz, yaw);
  }
  group.add(
    makeMergedMesh('CuChiWave18Bronze', ccW18Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave18Granite', ccW18Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave18Roof', ccW18Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave18Wood', ccW18Wood, ctx.materials.darkWood, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Bếp Hoàng Cầm Smokeless Flue & Bamboo Shelter
  // ==========================================================================
  const w23CcWood: THREE.BufferGeometry[] = [];
  const w23CcNature: THREE.BufferGeometry[] = [];
  // 1. Bamboo shelter perimeter tie-beams, transverse eaves rafters & corner wind-braces flush under thatch (sy + 3.15)
  for (const w23Pz of [-2.1, 2.1]) {
    addBox(w23CcWood, 5.45, 0.11, 0.11, sx, sy + 3.12, sz + w23Pz);
  }
  for (const w23Px of [-2.6, 0, 2.6]) {
    addBox(w23CcWood, 0.11, 0.11, 4.42, sx + w23Px, sy + 3.12, sz);
  }
  for (const w23Cx of [-2.6, 2.6]) {
    for (const w23Cz of [-2.1, 2.1]) {
      const w23SxSign = w23Cx < 0 ? 1 : -1;
      addBox(w23CcWood, 0.72, 0.08, 0.08, sx + w23Cx + w23SxSign * 0.28, sy + 2.82, sz + w23Cz, 0, 0, w23SxSign * 0.78);
    }
  }
  // 2. Bamboo utensil crossbar & hanging bamboo water flasks on east shelter bay + sunken fire-pit hearth curb
  addBox(w23CcWood, 0.08, 0.08, 4.2, sx + 2.6, sy + 1.88, sz);
  for (const w23Fz of [-0.9, -0.35]) {
    addColoredCylinder(w23CcNature, '#6a8440', 0.07, 0.08, 0.42, 6, sx + 2.52, sy + 1.56, sz + w23Fz);
  }
  addColoredBox(w23CcNature, '#6f3e24', 0.36, 0.22, 1.38, sx + 0.78, sy + 0.11, sz + 0.4);
  // 3. Packed-earth & damp-leaf flue trench camouflage berms + bamboo retention slats over both Hoàng Cầm flues
  addColoredBox(w23CcNature, '#6d4a2b', 3.15, 0.18, 0.56, sx + 3.4, sy + 0.10, sz + 0.4);
  addColoredBox(w23CcNature, '#5a6e32', 2.85, 0.06, 0.48, sx + 3.4, sy + 0.21, sz + 0.4);
  for (let w23Sl = -2; w23Sl <= 2; w23Sl++) {
    addBox(w23CcWood, 0.06, 0.05, 0.58, sx + 3.4 + w23Sl * 0.58, sy + 0.25, sz + 0.4);
  }
  addColoredBox(w23CcNature, '#6d4a2b', 2.45, 0.18, 0.52, sx + 2.8, sy + 0.10, sz - 0.9, 0.55);
  addColoredBox(w23CcNature, '#5a6e32', 2.20, 0.06, 0.44, sx + 2.8, sy + 0.21, sz - 0.9, 0.55);
  // 4. Secondary NE hidden smoke-diffuser mound & bamboo-slat filter cap directly under GPU smoke emitter (sx + 3.9, sz - 1.5)
  const w23Vent2Y = relY(sx + 3.9, sz - 1.5);
  addColoredCylinder(w23CcNature, '#7d4d2c', 0.44, 0.78, 0.48, 6, sx + 3.9, w23Vent2Y + 0.20, sz - 1.5);
  addBox(w23CcWood, 0.82, 0.07, 0.82, sx + 3.9, w23Vent2Y + 0.47, sz - 1.5, 0.35);
  addColoredBox(w23CcNature, '#4f6d2c', 0.72, 0.05, 0.72, sx + 3.9, w23Vent2Y + 0.53, sz - 1.5, 0.35);
  group.add(
    makeMergedMesh('CuChiWave23Wood', w23CcWood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave23Nature', w23CcNature, cuChiNatureMat, false, true)
  );
  // P1 Địa Đạo Củ Chi & Đền Bến Dược Motif Upgrades (`MN-043`..`MN-052`) — seated directly on Bến Dược Tower plinth & Memorial Hall facade!
  const ccMotifStone = new THREE.Mesh(
    mergeNormalized([
      ...createAncientStoneLanternParts(bx - 6.2, by + 0.08, bz - 12.5, 0.95),
      ...createAncientStoneLanternParts(bx + 6.2, by + 0.08, bz - 12.5, 0.95),
      ...createMotifBandParts('hoi_van', bx - 6.8, bz - 8.22, bx + 6.8, bz - 8.22, by + 0.85, 0.16, 0.05)
    ]),
    ctx.materials.granite
  );
  ccMotifStone.castShadow = false;
  const ccMotifGold = new THREE.Mesh(
    mergeNormalized([
      ...createLotusPetalRingParts(bx, by + 1.85, bz, 2.8, 12, 1, true),
      ...createBasReliefPanelParts(mhx - 4.5, mhy + 2.6, mhz - 2.85, 1.85, 0.95, Math.PI, 'lich_su'),
      ...createBasReliefPanelParts(mhx + 4.5, mhy + 2.6, mhz - 2.85, 1.85, 0.95, Math.PI, 'lich_su')
    ]),
    ctx.materials.gold
  );
  ccMotifGold.castShadow = false;
  group.add(ccMotifStone, ccMotifGold);
  tagMotifIds(group, [
    'HV-A06', 'HV-C01', 'HV-D01', 'HV-D12', 'HV-E07', 'HV-I01',
    'HV-NEW-MB-10', 'HV-NEW-MB-12', 'HV-NEW-MN-11', 'HV-NEW-MN-12'
  ]);

  ctx.scene.add(group);
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 52.0 });
}

// ============================================================================
// 5. Tháp Bà Ponagar — Nha Trang (265, 275), Mandapa at (250, 255)
//    4 Cham Towers (23m Main Kalan + 15m + 11.5m + 9.5m NW saddle-roof tower),
//    22 Mandapa columns (10×6.2m + 12×4.0m), Durga tympanum, Po Nagar statue,
//    GPU incense smoke, Nandi bull, ruined brick wall & frangipani trees
// ============================================================================
function buildPoNagarNhaTrang(ctx: VietnamBuilderContext): void {
  const cx = 265;
  const cz = 275;
  const yHillTop = ctx.getHeight(cx, cz);

  // Rotate group so local -Z (0, 0, -25) lands exactly on Mandapa world coordinates (250, 255)
  const axisYaw = Math.atan2(15, 20);
  const cosA = Math.cos(axisYaw);
  const sinA = Math.sin(axisYaw);

  const group = new THREE.Group();
  group.name = 'PoNagarNhaTrangComplex';
  group.position.set(cx, yHillTop, cz);
  group.rotation.y = axisYaw;

  const brickParts: THREE.BufferGeometry[] = [];
  const graniteParts: THREE.BufferGeometry[] = [];
  const sandstoneParts: THREE.BufferGeometry[] = [];
  const blackStoneParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const lampCoreParts: THREE.BufferGeometry[] = [];
  const floraParts: THREE.BufferGeometry[] = [];

  const localToWorld = (lx: number, ly: number, lz: number): { x: number; y: number; z: number } => ({
    x: cx + lx * cosA + lz * sinA,
    y: yHillTop + ly,
    z: cz - lx * sinA + lz * cosA
  });

  const relY = (lx: number, lz: number): number => {
    const w = localToWorld(lx, 0, lz);
    return ctx.getHeight(w.x, w.z) - yHillTop;
  };

  // 1. Expanded Upper Sanctuary Stepped Granite Podium (accommodating all 4 Cham towers + ruined wall)
  addBox(graniteParts, 38.0, 5.8, 30.0, 0, -2.65, 3.0);
  addBox(graniteParts, 39.2, 0.65, 31.2, 0, 0.28, 3.0);

  // Ruined Ancient Cham Red-Brick Sanctuary Perimeter Wall around Upper Terrace
  const wallY = 0.6;
  // North front parapet segments flanking upper stair entry
  addBox(brickParts, 14.5, 1.45, 0.85, -11.5, wallY + 0.72, -11.6);
  addBox(brickParts, 14.5, 1.35, 0.85, 11.5, wallY + 0.68, -11.6);
  // West, East & South ruined perimeter brick wall segments with weathered stepped breaks
  addBox(brickParts, 0.85, 1.75, 14.0, -18.8, wallY + 0.88, -4.2);
  addBox(brickParts, 0.85, 1.15, 13.0, -18.8, wallY + 0.58, 11.0);
  addBox(brickParts, 0.85, 1.65, 16.0, 18.8, wallY + 0.82, -2.5);
  addBox(brickParts, 0.85, 1.25, 10.5, 18.8, wallY + 0.62, 12.2);
  addBox(brickParts, 18.0, 1.55, 0.85, -8.5, wallY + 0.78, 17.6);
  addBox(brickParts, 14.5, 1.25, 0.85, 10.8, wallY + 0.62, 17.6);

  // 2. Grand 23.0m Main Kalan (*Tháp Bắc*) + 15.0m South + 11.5m SE + 9.5m 4th NW Saddle-Roof Tower
  // FIX PN-06: 3-tier sculpted ogee leaf-arch false doors (via createChamTowerGeometry) + carved sandstone cornice moldings & corner flame pinnacles!
  const mainKalan = createChamTowerGeometry(8.2, 23.0, 4, { skipBuiltInVestibule: true });
  mainKalan.rotateY(Math.PI);
  mainKalan.translate(0, 0.55, 1.5);
  brickParts.push(mainKalan);
  // [101][102][103][104][105][106][107] Carved sandstone frieze, Somasutra spout, Dvarapala guardians, 5th NE shrine foundation & courtyard slabs
  addBox(sandstoneParts, 8.5, 0.28, 8.5, 0, 9.65, 1.5);
  addBox(sandstoneParts, 8.5, 0.24, 8.5, 0, 14.2, 1.5);
  addBox(sandstoneParts, 1.45, 0.26, 0.42, 4.45, 1.25, 1.5); // Somasutra north-wall drainage spout
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      sandstoneParts.push(new THREE.ConeGeometry(0.32, 0.85, 4).translate(sx * 3.85, 10.22, 1.5 + sz * 3.85));
    }
    // Dvarapala guardian pedestals flanking Main Kalan vestibule steps
    addBox(sandstoneParts, 0.72, 1.35, 0.72, sx * 2.45, 1.28, -5.2);
    addBox(crimsonParts, 0.95, 0.14, 0.95, sx * 1.15, 3.65, -3.72); // ceremonial brocade canopy
  }
  // 5th NE shrine brick foundation & weathered courtyard paving slabs
  addBox(brickParts, 4.2, 0.65, 4.2, 11.2, 0.92, 11.2);
  addBox(sandstoneParts, 1.6, 1.4, 0.35, 11.2, 1.65, 11.2);
  for (let pxS = -14; pxS <= 14; pxS += 7) {
    addBox(graniteParts, 6.6, 0.08, 12.0, pxS, 0.62, -4.5);
  }

  // Projecting *Tiền Sảnh* Vestibule + Upgraded Durga Relief Tympanum + Sculpted Goddess Po Nagar (*Thiên Y A Na*)
  addBox(brickParts, 4.6, 0.42, 3.4, 0, 0.76, -3.55);
  for (const side of [-1, 1]) {
    addBox(brickParts, 0.72, 4.45, 3.1, side * 1.88, 3.0, -3.55);
    addBox(sandstoneParts, 0.54, 4.35, 0.54, side * 1.38, 2.95, -4.92);
    addBox(sandstoneParts, 0.76, 0.34, 0.76, side * 1.38, 0.92, -4.92);
  }
  addBox(sandstoneParts, 4.6, 0.55, 0.78, 0, 5.32, -4.92);
  addBox(brickParts, 4.8, 0.62, 3.4, 0, 5.45, -3.45);
  // Sculpted Leaf-Arch Sandstone Dancing 4-Armed Durga Tympanum via createChamReliefTympanumParts
  sandstoneParts.push(...createChamReliefTympanumParts(0, 5.55, -5.06, Math.PI, 1.48, 'durga'));

  // Interior Sculpted Black-Sandstone Statue of Goddess Po Nagar (10 arms + Mukuta crown) via createSculptedDeityParts
  addBox(sandstoneParts, 2.25, 0.62, 1.65, 0, 1.28, -3.72);
  const { bodyParts: poBody, accentParts: poAccent } = createSculptedDeityParts(
    0,
    1.59,
    -3.70,
    Math.PI,
    0.72,
    'ponagar'
  );
  blackStoneParts.push(...poBody);
  goldParts.push(...poAccent);
  // Ceremonial crimson silk offering drape around lower pedestal
  addCyl(crimsonParts, 0.54, 0.66, 0.44, 8, 0, 2.02, -3.70);

  for (const side of [-1, 1]) {
    addCyl(bronzeParts, 0.10, 0.16, 0.72, 8, side * 0.92, 1.32, -4.42);
    lampCoreParts.push(new THREE.SphereGeometry(0.14, 8, 8).translate(side * 0.92, 1.78, -4.42));
  }
  // 4 Bronze Incense Censers (with GPU Incense Smoke wired in world coords!)
  const censer1 = createBronzeIncenseTripodParts(0, 0.60, -6.2, 0.95);
  graniteParts.push(...censer1.limestoneParts);
  bronzeParts.push(...censer1.bronzeParts);
  goldParts.push(...censer1.goldParts);

  const poNagarSanctumLight = new THREE.PointLight('#ffb85c', 2.4, 15, 1.4);
  poNagarSanctumLight.position.set(0, 3.25, -4.15);
  group.add(poNagarSanctumLight);

  // Carved Sandstone Sacred *Nandi* Bull resting on a pedestal before Main Kalan (-3.8, -7.8)
  const nandiX = -4.2;
  const nandiZ = -7.6;
  addBox(sandstoneParts, 2.2, 0.58, 1.45, nandiX, 0.88, nandiZ);
  sandstoneParts.push(...createGuardianBeastParts(nandiX, 1.18, nandiZ, Math.PI * 0.5, 0.92, 'nghe'));
  // Characteristic Nandi bull swept crescent horns & sacred hump
  addBox(sandstoneParts, 0.32, 0.24, 0.36, nandiX - 0.18, 1.88, nandiZ);
  for (const hs of [-1, 1]) {
    const horn = new THREE.ConeGeometry(0.055, 0.34, 6);
    horn.rotateZ(hs * 0.55);
    horn.translate(nandiX + 0.25, 2.15, nandiZ + hs * 0.20);
    sandstoneParts.push(horn);
  }

  // West/South Tower (*Tháp Trung / Nam*, 15.0m) with Carved Lintel & Open *Linga-Yoni* Shrine Niche
  const westTower = createChamTowerGeometry(5.6, 15.0, 3, { skipBuiltInVestibule: true });
  westTower.rotateY(Math.PI);
  westTower.translate(-11.2, 0.55, -0.5);
  brickParts.push(westTower);
  addBox(brickParts, 3.1, 0.35, 2.2, -11.2, 0.72, -3.8);
  for (const side of [-1, 1]) {
    addBox(brickParts, 0.54, 3.25, 2.1, -11.2 + side * 1.25, 2.35, -3.8);
  }
  addBox(sandstoneParts, 3.2, 0.52, 0.62, -11.2, 4.18, -4.82);
  addBox(sandstoneParts, 2.2, 0.48, 0.52, -11.2, 4.66, -4.76);
  addBox(brickParts, 3.2, 0.48, 2.3, -11.2, 4.15, -3.72);
  addBox(sandstoneParts, 1.15, 0.46, 1.15, -11.2, 1.12, -3.85);
  addBox(sandstoneParts, 0.34, 0.18, 0.56, -11.2 + 0.75, 1.22, -3.85);
  addCyl(sandstoneParts, 0.20, 0.24, 0.85, 8, -11.2, 1.72, -3.85);
  const censer2 = createBronzeIncenseTripodParts(-11.2, 0.60, -5.6, 0.78);
  graniteParts.push(...censer2.limestoneParts);
  bronzeParts.push(...censer2.bronzeParts);
  goldParts.push(...censer2.goldParts);

  // East Tower (*Tháp Đông Nam*, 11.5m) with Carved Lintel & Open *Linga-Yoni* Shrine Niche
  const eastTower = createChamTowerGeometry(4.6, 11.5, 3, { skipBuiltInVestibule: true });
  eastTower.rotateY(Math.PI);
  eastTower.translate(10.8, 0.55, 0.8);
  brickParts.push(eastTower);
  addBox(brickParts, 2.7, 0.32, 1.9, 10.8, 0.70, -2.0);
  for (const side of [-1, 1]) {
    addBox(brickParts, 0.48, 2.75, 1.8, 10.8 + side * 1.08, 2.08, -2.0);
  }
  addBox(sandstoneParts, 2.8, 0.46, 0.54, 10.8, 3.65, -2.86);
  addBox(brickParts, 2.8, 0.42, 1.9, 10.8, 3.62, -1.96);
  addBox(sandstoneParts, 0.98, 0.42, 0.98, 10.8, 1.06, -2.05);
  addCyl(sandstoneParts, 0.18, 0.22, 0.72, 10, 10.8, 1.60, -2.05);
  const censer3 = createBronzeIncenseTripodParts(10.8, 0.60, -3.8, 0.72);
  graniteParts.push(...censer3.limestoneParts);
  bronzeParts.push(...censer3.bronzeParts);
  goldParts.push(...censer3.goldParts);

  // 4th Northwest Tower (*Tháp Tây Bắc* — Smooth *mái hình thuyền* boat/saddle-roofed Cham Kosa tower — ref 32)
  const nwX = -11.4;
  const nwZ = 10.6;
  addBox(brickParts, 6.4, 0.75, 5.0, nwX, 0.92, nwZ);
  addBox(brickParts, 5.6, 4.3, 4.2, nwX, 3.45, nwZ);
  // Corner & intermediate fluted brick pilasters on NW tower
  for (const px of [-2.55, -0.95, 0.95, 2.55]) {
    addBox(brickParts, 0.44, 4.3, 4.42, nwX + px, 3.45, nwZ);
  }
  // 3-Tier projecting brick leaf-arch portal on -Z face of NW tower
  for (let tier = 0; tier < 3; tier++) {
    const f = 1.0 - tier * 0.24;
    addBox(brickParts, 2.35 * f, 2.85 * f, 0.28, nwX, 2.25 + tier * 0.48, nwZ - 2.18 - tier * 0.14);
    const leafPeak = new THREE.ConeGeometry(1.18 * f, 1.05 * f, 3);
    leafPeak.scale(1.0, 1.0, 0.22);
    leafPeak.translate(nwX, 3.65 + tier * 0.48, nwZ - 2.20 - tier * 0.14);
    brickParts.push(leafPeak);
  }
  addBox(sandstoneParts, 1.85, 0.38, 0.42, nwX, 3.85, nwZ - 2.22);
  // Lotus-petal eaves frieze wrapping the cornice of the NW boat-roof tower (y = 5.48m)
  for (let p = -5; p <= 5; p++) {
    addBox(brickParts, 0.34, 0.28, 4.55, nwX + p * 0.52, 5.48, nwZ);
  }
  for (let p = -3; p <= 3; p++) {
    addBox(brickParts, 5.95, 0.28, 0.34, nwX, 5.48, nwZ + p * 0.56);
  }
  // Smooth Curved Chăm Boat/Saddle Vaulted Brick Roof (*createBoatSaddleRoofGeometry* — NO jagged slices, NO gold finials!)
  const nwBoatRoof = createBoatSaddleRoofGeometry(6.3, 4.35, 3.35, 0.88);
  nwBoatRoof.translate(nwX, 5.58, nwZ);
  brickParts.push(nwBoatRoof);
  // 2 Miniature Brick Corner Turrets framing the boat-roof eaves
  for (const sx of [-1, 1]) {
    const txTur = nwX + sx * 2.45;
    const tzTur = nwZ - 1.78;
    addBox(brickParts, 0.78, 1.25, 0.78, txTur, 6.20, tzTur);
    const tCap = new THREE.ConeGeometry(0.46, 0.78, 4);
    tCap.rotateY(Math.PI * 0.25);
    tCap.translate(txTur, 7.20, tzTur);
    brickParts.push(tCap);
  }

  // 3. Lower Mandapa Meditation Terrace at world (250, 255) => local (0, y, -25.0)
  const mandapaZ = -25.0;
  const mandapaGroundY = relY(0, mandapaZ);
  const mandapaTopY = Math.max(mandapaGroundY + 0.75, -3.6);

  addBox(graniteParts, 22.0, 8.5, 18.0, 0, mandapaTopY - 4.25, mandapaZ);
  addBox(graniteParts, 23.0, 0.55, 18.8, 0, mandapaTopY, mandapaZ);

  // FIX PN-03: Authentic Stocky Monumental 22 Mandapa Octagonal Brick Columns (ref 98_ponagar_mandapa_cot.jpg):
  // 10 Massive Inner Columns (r = 0.82m, h = 5.5m) + 12 Stocky Outer Columns (r = 0.62m, h = 3.6m) with 3-tier octagonal stepped bases!
  for (const rowX of [-2.55, 2.55]) {
    for (let i = 0; i < 5; i++) {
      const pz = mandapaZ - 5.6 + i * 2.8;
      // 3-tier chamfered octagonal rubbed-brick base plinth
      addCyl(brickParts, 1.06, 1.18, 0.28, 8, rowX, mandapaTopY + 0.18, pz);
      addCyl(brickParts, 0.94, 1.06, 0.28, 8, rowX, mandapaTopY + 0.46, pz);
      addCyl(brickParts, 0.84, 0.94, 0.26, 8, rowX, mandapaTopY + 0.72, pz);
      // Monumental stocky octagonal rubbed-brick shaft (r = 0.82m)
      addCyl(brickParts, 0.80, 0.84, 3.72, 8, rowX, mandapaTopY + 2.71, pz);
      // 3-Tier Flared Octagonal Brick Capital crowning the column (up to +5.55m)
      addCyl(brickParts, 0.88, 0.80, 0.30, 8, rowX, mandapaTopY + 4.72, pz);
      addCyl(brickParts, 0.98, 0.88, 0.32, 8, rowX, mandapaTopY + 5.03, pz);
      addCyl(brickParts, 1.08, 0.98, 0.30, 8, rowX, mandapaTopY + 5.34, pz);
      // Recessed dark square mortise beam holes (*lỗ mộng xà gỗ*) near upper shaft!
      addBox(voidParts, 1.66, 0.32, 0.28, rowX, mandapaTopY + 4.02, pz);
      addBox(voidParts, 0.28, 0.32, 1.66, rowX, mandapaTopY + 4.02, pz);
    }
  }
  for (const rowX of [-7.6, 7.6]) {
    for (let i = 0; i < 6; i++) {
      const pz = mandapaZ - 6.75 + i * 2.7;
      // 3-tier chamfered octagonal rubbed-brick base plinth
      addCyl(brickParts, 0.82, 0.92, 0.22, 8, rowX, mandapaTopY + 0.15, pz);
      addCyl(brickParts, 0.72, 0.82, 0.22, 8, rowX, mandapaTopY + 0.37, pz);
      addCyl(brickParts, 0.64, 0.72, 0.20, 8, rowX, mandapaTopY + 0.58, pz);
      // Stocky octagonal outer column shaft (r = 0.62m)
      addCyl(brickParts, 0.60, 0.64, 2.34, 8, rowX, mandapaTopY + 1.85, pz);
      // 3-Tier Flared Octagonal Brick Capital (up to +3.65m)
      addCyl(brickParts, 0.68, 0.60, 0.22, 8, rowX, mandapaTopY + 3.13, pz);
      addCyl(brickParts, 0.76, 0.68, 0.22, 8, rowX, mandapaTopY + 3.35, pz);
      addCyl(brickParts, 0.84, 0.76, 0.22, 8, rowX, mandapaTopY + 3.57, pz);
      // Recessed dark square mortise beam holes on upper shaft
      addBox(voidParts, 1.26, 0.26, 0.24, rowX, mandapaTopY + 2.62, pz);
      addBox(voidParts, 0.24, 0.26, 1.26, rowX, mandapaTopY + 2.62, pz);
    }
  }

  // Natural Engraved Granite Boulder Plaque "THÁP BÀ PONAGAR — Nha Trang" flanking Mandapa entrance (ref 98)
  const bldX = 6.2;
  const bldZ = mandapaZ - 10.6;
  const bldY = relY(bldX, bldZ);
  const nameBoulder = createSculptedRockGeometry(9825, 1.95, 1.35, 1.15, 2);
  nameBoulder.translate(bldX, bldY + 0.85, bldZ);
  graniteParts.push(nameBoulder);
  const poNagarBoulderPlaque = createSignagePlaqueMesh(
    {
      text: 'THÁP BÀ PONAGAR',
      subText: 'Nha Trang',
      style: 'stone',
      width: 2.35,
      height: 0.92,
      depth: 0.14,
      motifSeed: 9801
    },
    ctx
  );
  poNagarBoulderPlaque.name = 'PoNagarEngravedBoulderPlaque';
  poNagarBoulderPlaque.position.set(bldX, bldY + 1.15, bldZ - 0.96);
  poNagarBoulderPlaque.rotation.y = Math.PI;
  group.add(poNagarBoulderPlaque);

  // [108][109][110][111][115][116][120] Mandapa offering bowls, Cham pottery/weaving pavilion, stone benches & marigold pots
  addBox(sandstoneParts, 2.2, 0.88, 1.45, 0, mandapaTopY + 0.68, mandapaZ);
  addCyl(bronzeParts, 0.24, 0.18, 0.18, 8, -0.65, mandapaTopY + 1.21, mandapaZ);
  addCyl(bronzeParts, 0.24, 0.18, 0.18, 8, 0.65, mandapaTopY + 1.21, mandapaZ);
  // Cham pottery & brocade weaving demonstration pavilion on west Mandapa flank (Phase 1 Fix: shifted to x = -10.8 clear of Mandapa outer columns!)
  for (const px of [-12.2, -9.4]) {
    for (const pz of [mandapaZ - 1.6, mandapaZ + 1.6]) {
      addCyl(brickParts, 0.10, 0.12, 2.6, 6, px, mandapaTopY + 1.3, pz);
    }
  }
  addBox(crimsonParts, 3.4, 0.16, 3.8, -10.8, mandapaTopY + 2.65, mandapaZ);
  addCyl(brickParts, 0.24, 0.18, 0.55, 8, -11.2, mandapaTopY + 0.55, mandapaZ);
  addCyl(brickParts, 0.22, 0.16, 0.48, 8, -10.4, mandapaTopY + 0.52, mandapaZ + 0.4);
  // Stone benches & terracotta marigold pots along Mandapa terrace
  for (const side of [-1, 1]) {
    addBox(graniteParts, 0.65, 0.46, 2.4, side * 9.8, mandapaTopY + 0.45, mandapaZ - 5.5);
    addCyl(brickParts, 0.26, 0.18, 0.38, 7, side * 10.6, mandapaTopY + 0.42, mandapaZ - 8.0);
  }
  // [112][113][114][118] Lower Cù Lao Hill entrance gate pillars, Cái River embankment & moored fishing sampans
  const lowerGateY = relY(0, -44.2) - 0.4;
  for (const sx of [-3.6, 3.6]) {
    addBox(graniteParts, 0.85, 2.4, 0.85, sx, lowerGateY + 1.2, -45.7);
  }
  for (const [rx, rz] of [[-12, -48], [12, -48]]) {
    const ry = relY(rx, rz);
    addBox(brickParts, 3.8, 0.48, 1.15, rx, ry + 0.24, rz, 0.35);
    addColoredSphere(floraParts, '#d43278', 0.68, 5, 4, rx * 0.8, ry + 0.72, rz + 2.5);
  }
  const censer4 = createBronzeIncenseTripodParts(0, mandapaTopY + 1.12, mandapaZ, 0.68);
  graniteParts.push(...censer4.limestoneParts);
  bronzeParts.push(...censer4.bronzeParts);
  goldParts.push(...censer4.goldParts);

  // Wire GPU Incense Smoke to all 4 Bronze Censers (transformed to WORLD coordinates!)
  const wC1 = localToWorld(0, censer1.smokeY, -6.2);
  const wC2 = localToWorld(-11.2, censer2.smokeY, -5.6);
  const wC3 = localToWorld(10.8, censer3.smokeY, -3.8);
  const wC4 = localToWorld(0, censer4.smokeY, mandapaZ);
  const poSmoke = createIncenseSmokeSystem(
    [
      { ...wC1, scale: 0.92 },
      { ...wC2, scale: 0.76 },
      { ...wC3, scale: 0.72 },
      { ...wC4, scale: 0.78 }
    ],
    ctx.sharedShaders?.incenseSmoke
  );
  poSmoke.mesh.name = 'PoNagarIncenseSmoke';
  if (!ctx.sharedShaders) {
    ctx.extraMaterials.push(poSmoke.mesh.material as THREE.Material);
    ctx.animatedUniforms?.push(poSmoke.uniforms);
  }
  ctx.scene.add(poSmoke.mesh);

  addBox(sandstoneParts, 1.05, 1.85, 0.26, -5.2, mandapaTopY + 1.22, mandapaZ - 7.4);
  for (const side of [-1, 1]) {
    for (const lz of [mandapaZ - 8.4, mandapaZ + 8.4]) {
      addBox(graniteParts, 0.72, 0.52, 0.72, side * 4.4, mandapaTopY + 0.52, lz);
      addCyl(bronzeParts, 0.08, 0.11, 1.85, 8, side * 4.4, mandapaTopY + 1.70, lz);
      lampCoreParts.push(new THREE.SphereGeometry(0.22, 8, 8).translate(side * 4.4, mandapaTopY + 2.75, lz));
    }
  }

  // 4. Steep Carved Granite Pilgrim Stairways (Hill Base -> Mandapa -> Upper Sanctuary)
  const lowerSteps = 20;
  const startZ1 = -44.2;
  const endZ1 = mandapaZ - 9.0;
  const startY1 = relY(0, startZ1) - 0.4;
  for (let s = 0; s < lowerSteps; s++) {
    const t = s / (lowerSteps - 1);
    const sz = THREE.MathUtils.lerp(startZ1, endZ1, t);
    const sy = THREE.MathUtils.lerp(startY1, mandapaTopY, t);
    const groundY = relY(0, sz) - 1.6;
    const stepH = Math.max(1.2, sy - groundY);
    addBox(graniteParts, 6.2, stepH, 0.8, 0, sy - stepH * 0.5, sz);
  }
  for (const sx of [-3.4, 3.4]) {
    const midZ = (startZ1 + endZ1) * 0.5;
    const midY = (startY1 + mandapaTopY) * 0.5 + 0.55;
    const len = Math.hypot(endZ1 - startZ1, mandapaTopY - startY1);
    const pitch = Math.atan2(mandapaTopY - startY1, endZ1 - startZ1);
    addBox(graniteParts, 0.65, 1.25, len + 0.6, sx, midY, midZ, 0, -pitch, 0);
  }

  const upperSteps = 14;
  const startZ2 = mandapaZ + 9.0;
  const endZ2 = -12.0;
  for (let s = 0; s < upperSteps; s++) {
    const t = s / (upperSteps - 1);
    const sz = THREE.MathUtils.lerp(startZ2, endZ2, t);
    const sy = THREE.MathUtils.lerp(mandapaTopY, 0.4, t);
    const groundY = relY(0, sz) - 2.0;
    const stepH = Math.max(1.4, sy - groundY);
    addBox(graniteParts, 5.8, stepH, 0.72, 0, sy - stepH * 0.5, sz);
  }
  for (const sx of [-3.2, 3.2]) {
    const midZ = (startZ2 + endZ2) * 0.5;
    const midY = (mandapaTopY + 0.4) * 0.5 + 0.55;
    const len = Math.hypot(endZ2 - startZ2, 0.4 - mandapaTopY);
    const pitch = Math.atan2(0.4 - mandapaTopY, endZ2 - startZ2);
    addBox(graniteParts, 0.65, 1.25, len + 0.6, sx, midY, midZ, 0, -pitch, 0);
  }

  // 5. 12 Flowering Frangipani (*Hoa Sứ / Cây Đại*) Trees framing the Cù Lao hilltop & stairways!
  // Phase 1 Fix: Relocated 3 trees cleanly outside Exhibition Pavilion, Viewpoint Balcony & Lower Ticket Booth!
  const frangCoords: Array<[number, number, number]> = [
    [-21.5, -8.0, 1.05], [-22.0, 4.0, 0.95], [-19.5, 16.5, 1.10],
    [21.5, -7.5, 1.00], [22.5, 5.5, 1.12], [19.0, 16.8, 0.96],
    [-14.0, -20.0, 0.92], [14.0, -20.5, 0.98],
    [-21.5, -33.0, 1.00], [19.5, -31.0, 0.94],
    [-14.5, -41.5, 0.95], [8.5, -40.0, 1.02]
  ];
  for (let f = 0; f < frangCoords.length; f++) {
    const [fx, fz, fs] = frangCoords[f];
    const fy = relY(fx, fz) - 0.35;
    // Gnarled branching pale grey-brown frangipani trunk & forks
    addColoredCylinder(floraParts, '#8a7f74', 0.16 * fs, 0.28 * fs, 2.4 * fs, 7, fx, fy + 1.2 * fs, fz);
    for (let br = 0; br < 4; br++) {
      const ba = (br / 4) * Math.PI * 2 + f * 0.7;
      const bx = fx + Math.cos(ba) * 1.15 * fs;
      const bz = fz + Math.sin(ba) * 1.15 * fs;
      const by = fy + 2.8 * fs + (br % 2) * 0.4 * fs;
      addColoredCylinder(
        floraParts,
        '#94897c',
        0.09 * fs,
        0.14 * fs,
        1.8 * fs,
        6,
        (fx + bx) * 0.5,
        fy + 2.3 * fs,
        (fz + bz) * 0.5,
        -ba,
        0,
        0.58
      );
      const leafPuff = createSculptedRockGeometry(920 + f * 13 + br, 1.25 * fs, 0.75 * fs, 1.25 * fs, 1);
      leafPuff.translate(bx, by + 0.45 * fs, bz);
      floraParts.push(colorizeGeometry(leafPuff, '#2f6e34'));
      // Creamy-white & golden-centered frangipani blossom clusters
      for (let bl = 0; bl < 3; bl++) {
        const bla = ba + bl * 1.1;
        addColoredSphere(
          floraParts,
          bl === 0 ? '#fff6d6' : '#f7f3e8',
          0.22 * fs,
          6,
          5,
          bx + Math.cos(bla) * 0.65 * fs,
          by + 0.95 * fs,
          bz + Math.sin(bla) * 0.65 * fs
        );
      }
    }
  }

  const blackStoneMat = new THREE.MeshStandardMaterial({
    color: '#25262b',
    roughness: 0.36,
    metalness: 0.14
  });
  const poFloraMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.80,
    metalness: 0.03
  });
  ctx.extraMaterials.push(blackStoneMat, poFloraMat);

  const poNagarBrickMat = ctx.materials.chamBrick;
  const poBrickMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(brickParts), 1.9), poNagarBrickMat);
  poBrickMesh.name = 'PoNagarBrickTowers';
  poBrickMesh.castShadow = true;
  poBrickMesh.receiveShadow = true;

  // P0/P1 Tháp Bà Ponagar Chăm Kauthara Motif Upgrades (MOTIF_PLAN_MIEN_NAM.md MN-053..MN-062):
  // Chăm acanthus scroll band (`HV-C10`) & Apsara bas-relief panels (`HV-F06`) seated flush on Main Kalan rear wall (z = 5.62)!
  sandstoneParts.push(
    ...createMotifBandParts('day_la_cham', -4.0, 5.62, 4.0, 5.62, 2.25, 0.22, 0.06),
    ...createBasReliefPanelParts(-2.4, 2.85, 5.64, 0.95, 1.18, 0, 'apsara'),
    ...createBasReliefPanelParts(2.4, 2.85, 5.64, 0.95, 1.18, 0, 'apsara')
  );
  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (301–320) — Low-Poly, castShadow=false
  // ==========================================================================
  const pnW2Brick: THREE.BufferGeometry[] = [];
  const pnW2Granite: THREE.BufferGeometry[] = [];
  const pnW2Sandstone: THREE.BufferGeometry[] = [];
  const pnW2Gold: THREE.BufferGeometry[] = [];
  const pnW2Crimson: THREE.BufferGeometry[] = [];
  const pnW2Bronze: THREE.BufferGeometry[] = [];
  const pnW2Flora: THREE.BufferGeometry[] = [];

  // [301][305] Traditional Cham Múa Apsara Dance Pavilion (Sân Khấu Múa Chăm) with canopy roof & Ghinăng musician platform on east Mandapa terrace
  const stgX = 11.2;
  const stgZ = mandapaZ;
  addBox(pnW2Sandstone, 5.2, 0.55, 6.2, stgX, mandapaTopY + 0.28, stgZ);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.6, 2.6]) {
      addCyl(pnW2Brick, 0.14, 0.16, 3.2, 6, stgX + ox, mandapaTopY + 2.1, stgZ + oz);
    }
  }
  addBox(pnW2Crimson, 5.4, 0.22, 6.4, stgX, mandapaTopY + 3.75, stgZ); // canopy roof connecting all 4 pavilion columns
  addBox(pnW2Crimson, 0.16, 2.4, 4.8, stgX + 2.35, mandapaTopY + 1.85, stgZ); // brocade backdrop banner
  addBox(pnW2Gold, 0.18, 0.24, 4.8, stgX + 2.35, mandapaTopY + 3.15, stgZ);
  addBox(pnW2Sandstone, 1.4, 0.42, 2.4, stgX - 1.2, mandapaTopY + 0.72, stgZ + 3.8); // musician bench
  addCyl(pnW2Crimson, 0.24, 0.24, 0.72, 6, stgX - 1.2, mandapaTopY + 1.15, stgZ + 3.4, 0, Math.PI * 0.5, 0); // Ghinăng drum

  // [302] Ornate Bronze & Ceramic Incense-Offering Stands (Bàn Cắm Nhang) flanking Mandapa & Main Kalan forecourt
  for (const [ix, iy, iz] of [[-2.6, 0.62, -6.2], [2.6, 0.62, -6.2], [-2.2, mandapaTopY + 0.3, mandapaZ - 3.6], [2.2, mandapaTopY + 0.3, mandapaZ - 3.6]]) {
    addBox(pnW2Sandstone, 1.25, 0.85, 0.65, ix, iy + 0.42, iz);
    addCyl(pnW2Bronze, 0.26, 0.20, 0.28, 6, ix, iy + 0.98, iz);
    addCyl(pnW2Crimson, 0.08, 0.06, 0.34, 5, ix, iy + 1.26, iz);
  }
  // [303] Main Kalan upper-story corner flame-finial sandstone sculptures (2nd & 3rd tiers)
  for (const [ty, tr] of [[14.55, 3.15], [18.4, 2.25]] as const) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pnW2Sandstone.push(new THREE.ConeGeometry(0.24, 0.68, 4).translate(sx * tr, ty, 1.5 + sz * tr));
      }
    }
  }
  // [304] Sandstone Kala monster-mask relief plaques above West/South & East tower false-door arches
  addBox(pnW2Sandstone, 1.35, 0.65, 0.22, -11.2, 5.2, -4.85);
  addBox(pnW2Sandstone, 1.15, 0.55, 0.20, 10.8, 4.15, -2.92);
  // [306] Sacred frangipani prayer-ribbon altar & miniature stone shrine on upper sanctuary flank
  addBox(pnW2Sandstone, 1.4, 1.25, 0.95, 14.5, 1.22, -6.8);
  addBox(pnW2Crimson, 0.14, 1.45, 0.85, 14.5, 2.25, -6.8);
  // [307] Po Nagar Archaeological Exhibition Pavilion tucked along NW lower terrace
  const exX = -15.5;
  const exZ = mandapaZ - 4.0;
  const exY = relY(exX, exZ);
  addBox(pnW2Granite, 6.4, 0.55, 4.6, exX, exY + 0.28, exZ);
  addBox(pnW2Brick, 5.8, 2.8, 4.0, exX, exY + 1.9, exZ);
  const exRoof = createHippedRoofGeometry(6.8, 5.0, 4.2, 0.6, 1.35);
  exRoof.translate(exX, exY + 3.3, exZ);
  pnW2Crimson.push(exRoof);
  // [308] Weathered sandstone Yoni & Cham lintel lapidary display pedestals along stele gallery
  for (let lp = 0; lp < 3; lp++) {
    addBox(pnW2Sandstone, 0.85, 0.72, 0.85, -5.2 - lp * 1.4, mandapaTopY + 0.62, mandapaZ - 5.2);
    addCyl(pnW2Sandstone, 0.22, 0.26, 0.45, 6, -5.2 - lp * 1.4, mandapaTopY + 1.18, mandapaZ - 5.2);
  }
  // [309] Pilgrim incense & lotus-offering vendor kiosks flanking lower Cù Lao Hill entrance gate
  for (const sx of [-6.4, 6.4]) {
    const ky = relY(sx, -44.8);
    addBox(pnW2Brick, 2.6, 0.88, 1.6, sx, ky + 0.44, -44.8);
    addBox(pnW2Crimson, 3.0, 0.16, 2.0, sx, ky + 2.35, -44.8);
    addCyl(pnW2Bronze, 0.14, 0.14, 2.3, 5, sx - 1.1, ky + 1.15, -44.8);
    addCyl(pnW2Bronze, 0.14, 0.14, 2.3, 5, sx + 1.1, ky + 1.15, -44.8);
  }
  // [310] Carved sandstone Naga handrail terminations at foot of lower & upper pilgrim stairways
  for (const sx of [-3.4, 3.4]) {
    addBox(pnW2Sandstone, 0.85, 1.15, 0.95, sx, startY1 + 0.58, startZ1 - 0.6);
    addBox(pnW2Sandstone, 0.75, 1.05, 0.85, sx, mandapaTopY + 0.52, startZ2 - 0.4);
  }
  // [311] Mandapa brick-terrace rainwater drainage gargoyle spouts projecting from podium
  for (const sx of [-11.6, 11.6]) {
    addBox(pnW2Sandstone, 1.1, 0.24, 0.28, sx, mandapaTopY - 0.25, mandapaZ - 4.0);
    addBox(pnW2Sandstone, 1.1, 0.24, 0.28, sx, mandapaTopY - 0.25, mandapaZ + 4.0);
  }
  // [312] Ceremonial golden parasol (lọng vàng) stands flanking Goddess Po Nagar vestibule doorway
  for (const sx of [-1.75, 1.75]) {
    addCyl(pnW2Gold, 0.04, 0.05, 2.4, 5, sx, 1.95, -5.35);
    pnW2Gold.push(new THREE.ConeGeometry(0.58, 0.36, 6).translate(sx, 3.25, -5.35));
  }
  // [313] Upper sanctuary brick altar tables in front of South (15m) & SE (11.5m) towers
  addBox(pnW2Brick, 1.9, 0.85, 0.95, -11.2, 1.02, -6.8);
  addBox(pnW2Brick, 1.6, 0.82, 0.85, 10.8, 1.00, -4.9);
  addCyl(pnW2Gold, 0.26, 0.18, 0.14, 6, -11.2, 1.52, -6.8);
  addCyl(pnW2Gold, 0.24, 0.16, 0.14, 6, 10.8, 1.48, -4.9);
  // [314] Cái River wooden boat-landing jetty extending from foot of Cù Lao Hill
  const jetY = relY(0, -49.5);
  addBox(pnW2Granite, 3.2, 0.26, 6.5, 0, jetY + 0.25, -50.2);
  // [315][316] Traditional Cham brocade hanging display rack & Bàu Trúc pottery amphorae beside craft pavilion
  addBox(pnW2Crimson, 2.2, 1.45, 0.10, -9.0, mandapaTopY + 1.45, mandapaZ + 1.5);
  addBox(pnW2Gold, 2.3, 0.10, 0.14, -9.0, mandapaTopY + 2.22, mandapaZ + 1.5);
  for (let pt = 0; pt < 3; pt++) {
    addCyl(pnW2Brick, 0.18, 0.24, 0.52, 6, -10.8, mandapaTopY + 0.52, mandapaZ - 0.8 + pt * 0.8);
  }
  // [317] Granite directional heritage signpost & bilingual history lectern at top of lower stairway
  addBox(pnW2Granite, 1.1, 1.15, 0.38, 4.2, mandapaTopY + 0.58, mandapaZ - 8.2);
  addBox(pnW2Gold, 0.92, 0.62, 0.06, 4.2, mandapaTopY + 1.22, mandapaZ - 8.2, 0, -0.42, 0);
  // [318] Low mossy brick retaining garden walls enclosing frangipani beds
  for (const sx of [-13.5, 13.5]) {
    addBox(pnW2Brick, 0.45, 0.65, 10.5, sx, mandapaTopY + 0.32, mandapaZ - 1.0);
    addColoredSphere(pnW2Flora, '#d9387a', 0.45, 5, 4, sx, mandapaTopY + 0.85, mandapaZ - 3.0);
  }
  // [319] Bronze temple gong (chiêng đồng) suspended in grounded 2-post frame beside Mandapa altar
  addCyl(pnW2Bronze, 0.52, 0.52, 0.10, 6, 3.6, mandapaTopY + 1.45, mandapaZ, 0, Math.PI * 0.5, 0);
  addBox(pnW2Sandstone, 1.45, 0.12, 0.12, 3.6, mandapaTopY + 2.15, mandapaZ);
  addBox(pnW2Sandstone, 0.12, 2.0, 0.12, 3.6 - 0.66, mandapaTopY + 1.15, mandapaZ);
  addBox(pnW2Sandstone, 0.12, 2.0, 0.12, 3.6 + 0.66, mandapaTopY + 1.15, mandapaZ);
  // [320] Carved stone oil-lamp pillars flanking upper stairway landing into 4-tower sanctuary
  for (const sx of [-3.6, 3.6]) {
    addCyl(pnW2Sandstone, 0.22, 0.28, 1.65, 6, sx, 1.42, -11.4);
    addCyl(pnW2Bronze, 0.28, 0.18, 0.24, 6, sx, 2.35, -11.4);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (669–694) — Low-Poly, castShadow=false
  // ==========================================================================
  const pnW3Brick: THREE.BufferGeometry[] = [];
  const pnW3Granite: THREE.BufferGeometry[] = [];
  const pnW3Sandstone: THREE.BufferGeometry[] = [];
  const pnW3Gold: THREE.BufferGeometry[] = [];
  const pnW3Crimson: THREE.BufferGeometry[] = [];
  const pnW3Bronze: THREE.BufferGeometry[] = [];
  const pnW3Flora: THREE.BufferGeometry[] = [];

  // [669][670][673] Po Nagar Cham Sculpture Museum stone retaining skirt (grounding sloped NW terrace!), colonnaded porch & artifact pedestals
  addBox(pnW3Granite, 7.0, 2.2, 5.2, exX, exY - 0.95, exZ); // deep stone retaining skirt into Cù Lao Hill slope
  for (const ox of [-2.8, 0, 2.8]) {
    addCyl(pnW3Brick, 0.14, 0.16, 2.9, 5, exX + ox, exY + 1.65, exZ + 2.65);
  }
  addBox(pnW3Sandstone, 6.2, 0.22, 1.4, exX, exY + 3.12, exZ + 2.55);
  for (let ar = -1; ar <= 1; ar++) {
    addBox(pnW3Sandstone, 0.72, 0.85, 0.72, exX + ar * 1.8, exY + 0.95, exZ + 2.65);
    addCyl(pnW3Sandstone, 0.18, 0.22, 0.55, 6, exX + ar * 1.8, exY + 1.65, exZ + 2.65);
  }
  // [673] Sloped Cù Lao Hill headland stone retaining skirts reinforcing upper & middle terrace edges
  addBox(pnW3Granite, 32.0, 2.8, 1.2, 0, -1.2, 11.2); // upper rear retaining skirt
  addBox(pnW3Granite, 26.0, 2.6, 1.2, 0, mandapaTopY - 1.4, mandapaZ - 10.6); // Mandapa front retaining skirt
  // [671][672] Upper Sanctuary & Middle Mandapa Incense Offering Pavilions (Phase 1 Fix: moved Middle pavilion to (12.2, mandapaZ + 6.5) clear of Mandapa outer columns!)
  for (const [ix, iy, iz] of [[-7.6, 0.62, -9.2], [12.2, mandapaTopY, mandapaZ + 6.5]]) {
    addBox(pnW3Granite, 4.0, 0.35, 3.2, ix, iy + 0.12, iz);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.2, 1.2]) {
        addCyl(pnW3Brick, 0.12, 0.14, 3.1, 5, ix + ox, iy + 1.65, iz + oz);
      }
    }
    const incRoof = createHippedRoofGeometry(4.6, 3.8, 1.2, 0.5, 1.15);
    incRoof.translate(ix, iy + 3.15, iz);
    pnW3Crimson.push(incRoof);
    addCyl(pnW3Bronze, 0.38, 0.32, 0.72, 6, ix, iy + 0.65, iz);
  }
  // [674][675][676] Brick pilgrimage step cheek-walls, upper stairway finials & Mandapa brick-column plinth collars
  for (const sx of [-3.6, 3.6]) {
    addBox(pnW3Brick, 0.45, 1.25, 11.5, sx, (startY1 + mandapaTopY) * 0.5 + 0.35, (startZ1 + mandapaZ - 9.0) * 0.5, 0, -0.22, 0);
    pnW3Sandstone.push(new THREE.ConeGeometry(0.28, 0.68, 4).translate(sx, 1.55, -10.8));
  }
  for (const mx of [-4.2, -1.4, 1.4, 4.2]) {
    addBox(pnW3Sandstone, 1.05, 0.28, 1.05, mx, mandapaTopY + 0.14, mandapaZ - 2.4);
    addBox(pnW3Sandstone, 1.05, 0.28, 1.05, mx, mandapaTopY + 0.14, mandapaZ + 2.4);
  }
  // [677][678][679][680][681] Main Kalan lotus frieze & Makara colonnettes, South/SE/NW tower sandstone details & flush apex finial
  addBox(pnW3Sandstone, 8.8, 0.38, 0.32, 0, 1.65, -4.65);
  for (const sx of [-1.35, 1.35]) {
    addCyl(pnW3Sandstone, 0.16, 0.18, 3.4, 6, sx, 2.35, -5.25);
  }
  addBox(pnW3Sandstone, 2.2, 0.48, 0.28, -11.2, 4.4, -4.75); // South tower false-door pediment
  pnW3Sandstone.push(new THREE.ConeGeometry(0.32, 0.85, 4).translate(10.8, 12.1, 0.8)); // SE tower flush apex finial centered on (10.8, 0.8)
  addBox(pnW3Sandstone, 2.6, 0.28, 1.2, -11.4, 0.72, 8.1); // NW tower entrance threshold slab centered on (-11.4, 10.6)
  // [682][683][684][685][686] Cham weaving loom, Bàu Trúc pottery cluster, Apsara stage lantern posts, Nandi curb & Stele pedestals
  addBox(pnW3Brick, 1.6, 1.15, 0.85, -10.2, mandapaTopY + 0.58, mandapaZ + 3.2); // backstrap loom frame
  addBox(pnW3Crimson, 1.35, 0.10, 0.65, -10.2, mandapaTopY + 1.02, mandapaZ + 3.2); // crimson warp threads
  for (const oz of [-2.6, 2.6]) {
    addCyl(pnW3Bronze, 0.06, 0.08, 2.2, 5, stgX - 2.5, mandapaTopY + 1.15, stgZ + oz);
    addCyl(pnW3Gold, 0.18, 0.14, 0.28, 6, stgX - 2.5, mandapaTopY + 2.35, stgZ + oz);
  }
  // [687][688][689][690][691][692][693][694] Lower ticket-booth brick kiosk (with retaining skirt!), Cái River viewpoint balcony + binoculars, timber jetty pilings, hand-washing basin, marigold pots & Simha lion pedestals
  const tkpX = -8.6;
  const tkpZ = -41.5;
  const tkpY = relY(tkpX, tkpZ);
  addBox(pnW3Granite, 4.2, 2.0, 3.4, tkpX, tkpY - 0.85, tkpZ); // retaining skirt
  addBox(pnW3Brick, 3.6, 2.6, 2.8, tkpX, tkpY + 1.3, tkpZ);
  const tkpRoof = createHippedRoofGeometry(4.4, 3.6, 1.6, 0.4, 1.15);
  tkpRoof.translate(tkpX, tkpY + 2.6, tkpZ);
  pnW3Crimson.push(tkpRoof);
  // Cái River viewpoint balcony on east slope with retaining skirt & brass binoculars
  const vpX = 14.5;
  const vpZ = mandapaZ - 9.5;
  const vpY = mandapaTopY;
  addBox(pnW3Granite, 4.8, 3.2, 3.6, vpX, vpY - 1.5, vpZ);
  addBox(pnW3Sandstone, 4.8, 0.85, 0.24, vpX, vpY + 0.52, vpZ - 1.7);
  addCyl(pnW3Bronze, 0.06, 0.08, 1.25, 5, vpX, vpY + 0.72, vpZ - 1.1);
  addBox(pnW3Gold, 0.26, 0.16, 0.42, vpX, vpY + 1.40, vpZ - 1.1);
  // Cái River jetty pilings grounded to seabed
  for (const ox of [-1.3, 1.3]) {
    addCyl(pnW3Granite, 0.14, 0.16, 3.2, 5, ox, relY(0, -49.5) - 1.3, -52.8);
  }
  // Pilgrim wash-basin, marigold pots, granite benches & Simha guardian pedestals
  addCyl(pnW3Sandstone, 0.52, 0.36, 0.85, 6, 4.8, 1.05, -10.2);
  for (const sx of [-5.2, 5.2]) {
    addBox(pnW3Granite, 1.8, 0.46, 0.55, sx, 0.85, -8.5);
    addBox(pnW3Sandstone, 0.95, 1.15, 0.95, sx * 0.75, mandapaTopY + 0.58, mandapaZ - 8.8);
    addColoredCone(pnW3Flora, '#f0b822', 0.35, 0.42, 5, sx * 0.95, mandapaTopY + 0.65, mandapaZ - 4.5);
  }

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1069–1094) — Low-Poly, castShadow=false
  // ==========================================================================
  const pnW4Brick: THREE.BufferGeometry[] = [];
  const pnW4Granite: THREE.BufferGeometry[] = [];
  const pnW4Sandstone: THREE.BufferGeometry[] = [];
  const pnW4Gold: THREE.BufferGeometry[] = [];
  const pnW4Crimson: THREE.BufferGeometry[] = [];
  const pnW4Bronze: THREE.BufferGeometry[] = [];
  const pnW4Flora: THREE.BufferGeometry[] = [];

  // [1069][1070] Cái River Cham Fishing Wharf & 2 Moored Thuyền Thúng Basket Boats (-16, -50)
  const cwX = -16.0;
  const cwZ = -50.0;
  const cwY = relY(cwX, cwZ);
  addBox(pnW4Granite, 6.4, 0.28, 4.2, cwX, cwY + 0.35, cwZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW4Granite, 0.14, 0.16, 2.6, 5, cwX + ox, cwY - 0.9, cwZ - 1.8);
  }
  addCyl(pnW4Brick, 0.85, 0.58, 0.45, 7, cwX - 2.6, cwY + 0.18, cwZ - 3.6);
  addCyl(pnW4Brick, 0.85, 0.58, 0.45, 7, cwX + 2.4, cwY + 0.18, cwZ - 3.6);
  // [1071] Cham Royal Pottery Kiln Exhibit (Lò Gốm Bàu Trúc) on west slope (-24, -26) with deep stone retaining skirt
  const klX = -24.0;
  const klZ = -26.0;
  const klY = Math.max(relY(klX - 2.4, klZ - 2.4), relY(klX + 2.4, klZ + 2.4));
  addBox(pnW4Granite, 5.6, 3.2, 5.6, klX, klY - 1.5, klZ);
  addCyl(pnW4Brick, 1.4, 2.2, 2.4, 7, klX, klY + 1.2, klZ);
  addCyl(pnW4Brick, 0.35, 0.45, 1.2, 6, klX, klY + 2.8, klZ);
  // [1072] Pilgrim Rest Colonnade & Sandalwood Incense Kiosk (16, -42) with deep stone retaining skirt
  const pkX = 16.0;
  const pkZ = -42.0;
  const pkY = Math.max(relY(pkX - 2.8, pkZ - 2.0), relY(pkX + 2.8, pkZ + 2.0));
  addBox(pnW4Granite, 6.2, 3.0, 4.6, pkX, pkY - 1.4, pkZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.6, 1.6]) {
      addCyl(pnW4Brick, 0.12, 0.14, 3.0, 5, pkX + ox, pkY + 1.5, pkZ + oz);
    }
  }
  const pkR = createHippedRoofGeometry(6.8, 5.0, 3.6, 0.5, 1.35);
  pkR.translate(pkX, pkY + 2.95, pkZ);
  pnW4Crimson.push(pkR);
  // [1073–1080] Kauthara Bronze Stele Shelter (-14, -14), Upper Linga-Yoni Courtyard (12, 10), Lower Pergola & Rear Meditation Pavilion (0, 14.5)
  const ksX = -14.0;
  const ksZ = -14.0;
  const ksY = relY(ksX, ksZ);
  addBox(pnW4Granite, 3.6, 2.2, 3.6, ksX, ksY - 0.9, ksZ);
  for (const ox of [-1.4, 1.4]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(pnW4Sandstone, 0.12, 0.14, 2.8, 5, ksX + ox, ksY + 1.4, ksZ + oz);
    }
  }
  const ksR = createHippedRoofGeometry(4.2, 4.2, 0.6, 0.6, 1.15);
  ksR.translate(ksX, ksY + 2.75, ksZ);
  pnW4Crimson.push(ksR);
  addBox(pnW4Bronze, 0.95, 1.45, 0.24, ksX, ksY + 0.92, ksZ);
  // Upper Sanctuary rear meditation pavilion (0, 14.5)
  addBox(pnW4Granite, 4.8, 0.36, 3.8, 0, 0.72, 14.5);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(pnW4Brick, 0.12, 0.14, 3.0, 5, ox, 2.35, 14.5 + oz);
    }
  }
  const mpR = createHippedRoofGeometry(5.4, 4.4, 1.8, 0.5, 1.25);
  mpR.translate(0, 3.80, 14.5);
  pnW4Crimson.push(mpR);
  // Lower Bougainvillea Pergola (0, -47.5), Forecourt oil-lamp tripods, Mandapa bell frame & Ganesha shrine niche
  addBox(pnW4Brick, 6.8, 0.24, 2.2, 0, lowerGateY + 3.25, -47.5);
  for (const sx of [-3.1, 3.1]) {
    addCyl(pnW4Brick, 0.14, 0.16, 3.4, 5, sx, lowerGateY + 1.55, -47.5);
    addColoredSphere(pnW4Flora, '#d93278', 0.65, 5, 4, sx, lowerGateY + 3.55, -47.5);
    addCyl(pnW4Bronze, 0.16, 0.22, 1.15, 5, sx * 1.8, 1.18, -8.5);
  }
  addCyl(pnW4Bronze, 0.42, 0.52, 0.85, 6, -3.6, mandapaTopY + 1.45, mandapaZ); // Mandapa east/west bronze bell
  addBox(pnW4Sandstone, 1.2, 1.65, 0.85, 17.5, 1.42, 5.5); // Ganesha shrine niche

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1469–1494) — Low-Poly, castShadow=false
  // ==========================================================================
  const pnW5Brick: THREE.BufferGeometry[] = [];
  const pnW5Granite: THREE.BufferGeometry[] = [];
  const pnW5Sandstone: THREE.BufferGeometry[] = [];
  const pnW5Gold: THREE.BufferGeometry[] = [];
  const pnW5Crimson: THREE.BufferGeometry[] = [];
  const pnW5Bronze: THREE.BufferGeometry[] = [];
  const pnW5Flora: THREE.BufferGeometry[] = [];

  // [1469][1470] Cái River Eastern Cham Coracle Landing Pier (14, -50) & 2 Thuyền Thúng Basket Boats
  const epX = 14.0;
  const epZ = -50.0;
  const epY = relY(epX, epZ);
  addBox(pnW5Granite, 6.4, 0.28, 4.2, epX, epY + 0.35, epZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW5Granite, 0.14, 0.16, 2.6, 5, epX + ox, epY - 0.9, epZ - 1.8);
  }
  addCyl(pnW5Brick, 0.85, 0.58, 0.45, 7, epX - 2.4, epY + 0.18, epZ - 3.6);
  addCyl(pnW5Brick, 0.85, 0.58, 0.45, 7, epX + 2.4, epY + 0.18, epZ - 3.6);
  // [1471][1472] Cham Brocade-Weaving Terrace Pavilion (24, -26) with max(getHeight) + deep stone retaining skirt
  const wvX = 24.0;
  const wvZ = -26.0;
  const wvY = Math.max(relY(wvX - 2.8, wvZ - 2.2), relY(wvX + 2.8, wvZ + 2.2));
  addBox(pnW5Granite, 6.4, 3.4, 5.2, wvX, wvY - 1.6, wvZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW5Brick, 0.12, 0.14, 3.0, 5, wvX + ox, wvY + 1.45, wvZ + oz);
    }
  }
  const wvR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  wvR.translate(wvX, wvY + 2.92, wvZ);
  pnW5Crimson.push(wvR);
  addBox(pnW5Crimson, 2.2, 0.72, 1.1, wvX, wvY + 0.36, wvZ); // brocade loom & cloth rolls
  // [1473–1494] Upper Nandi Bull Shrine (8.5, -12), Kala Lapidary Wall (-14, 10), Twin Rear Brick Incense Shrines (±6.5, 10.5), Simha Guardians & Waterfront Balustrade
  addBox(pnW5Brick, 2.2, 0.75, 2.2, 8.5, 0.95, -12.0);
  addBox(pnW5Sandstone, 1.4, 0.85, 1.6, 8.5, 1.72, -12.0); // Sacred Nandi pedestal
  addBox(pnW5Granite, 4.6, 0.42, 1.2, -14.0, 0.75, 10.0);
  addBox(pnW5Sandstone, 3.8, 1.85, 0.45, -14.0, 1.85, 10.0); // Kala & Apsara lapidary stele wall
  for (const side of [-1, 1]) {
    addBox(pnW5Brick, 2.0, 2.2, 2.0, side * 6.5, 1.65, 10.5); // Twin rear terrace brick shrines
    addCyl(pnW5Bronze, 0.28, 0.22, 0.58, 6, side * 6.5, 1.15, 9.0);
    addBox(pnW5Sandstone, 0.85, 1.25, 0.85, side * 3.8, mandapaTopY + 0.62, mandapaZ + 9.5); // Simha guardian plinths
    addBox(pnW5Sandstone, 1.2, 0.65, 0.85, side * 5.5, lowerGateY + 0.35, -43.5); // ablution troughs
    addCyl(pnW5Bronze, 0.14, 0.18, 1.1, 5, stgX + side * 3.2, relY(stgX + side * 3.2, stgZ - 2.8) + 0.55, stgZ - 2.8);
    addBox(pnW5Sandstone, 0.95, 0.85, 0.95, side * 4.8, 0.95, -4.2); // Main Kalan offering pedestals
  }
  addBox(pnW5Granite, 14.0, 0.85, 0.42, 0, lowerGateY + 0.42, -49.5); // Cái River waterfront balustrade
  for (const lx of [-12.0, -4.0, 4.0, 12.0]) {
    addCyl(pnW5Bronze, 0.08, 0.12, 2.8, 5, lx, lowerGateY + 1.35, -49.2); // waterfront pilgrim lanterns
  }
  addBox(pnW5Crimson, 6.2, 2.4, 0.24, stgX, relY(stgX, stgZ + 3.4) + 1.2, stgZ + 3.4); // Apsara stage backdrop
  addColoredSphere(pnW5Flora, '#d93278', 0.62, 5, 4, 18.0, relY(18.0, -26.0) + 0.95, -26.0); // East slope bougainvillea urn

  // ==========================================================================
  // WAVE 6 REAL-PHOTO VISUAL QC UPGRADES (1869–1894) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pnW6Brick: THREE.BufferGeometry[] = [];
  const pnW6Granite: THREE.BufferGeometry[] = [];
  const pnW6Sandstone: THREE.BufferGeometry[] = [];
  const pnW6Gold: THREE.BufferGeometry[] = [];
  const pnW6Crimson: THREE.BufferGeometry[] = [];
  const pnW6Bronze: THREE.BufferGeometry[] = [];
  const pnW6Flora: THREE.BufferGeometry[] = [];

  // [1869][1870] Cái River West Fisherman's Net-Drying Wharf Pavilion (-18, -50) & 2 Thuyền Thúng Coracle Boats
  const wpX = -18.0;
  const wpZ = -50.0;
  const wpY = relY(wpX, wpZ);
  addBox(pnW6Granite, 6.4, 0.28, 4.2, wpX, wpY + 0.35, wpZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW6Granite, 0.14, 0.16, 2.6, 4, wpX + ox, wpY - 0.9, wpZ - 1.8);
    addCyl(pnW6Brick, 0.12, 0.14, 2.9, 4, wpX + ox, wpY + 1.75, wpZ);
  }
  const wpR = createHippedRoofGeometry(6.8, 4.6, 3.4, 0.5, 1.25);
  wpR.translate(wpX, wpY + 3.15, wpZ);
  pnW6Crimson.push(wpR);
  addCyl(pnW6Brick, 0.85, 0.58, 0.45, 5, wpX - 2.5, wpY + 0.18, wpZ - 3.5);
  addCyl(pnW6Brick, 0.85, 0.58, 0.45, 5, wpX + 2.5, wpY + 0.18, wpZ - 3.5);
  // [1871][1872] Western Mid-Slope Cham Pottery Exhibition Terrace (-24, -26) with max(getHeight) + deep stone retaining skirt
  const ptPnX = -24.0;
  const ptPnZ = -26.0;
  const ptPnY = Math.max(relY(ptPnX - 2.8, ptPnZ - 2.2), relY(ptPnX + 2.8, ptPnZ + 2.2));
  addBox(pnW6Granite, 6.4, 3.6, 5.2, ptPnX, ptPnY - 1.7, ptPnZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW6Brick, 0.12, 0.14, 3.0, 4, ptPnX + ox, ptPnY + 1.45, ptPnZ + oz);
    }
  }
  const ptPnR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  ptPnR.translate(ptPnX, ptPnY + 2.92, ptPnZ);
  pnW6Crimson.push(ptPnR);
  addBox(pnW6Brick, 2.2, 0.72, 1.1, ptPnX, ptPnY + 0.36, ptPnZ); // pottery amphora display bench
  // [1873–1894] Twin Upper Linga-Yoni Pedestal Shrines (±10.5, 6.5), Mandapa Offering Tables, Waterfront Lanterns & Slope Planters
  for (const side of [-1, 1]) {
    addBox(pnW6Brick, 2.0, 0.75, 2.0, side * 10.5, 0.95, 6.5);
    addBox(pnW6Sandstone, 1.3, 0.85, 1.3, side * 10.5, 1.72, 6.5); // Linga-Yoni pedestal
    addBox(pnW6Sandstone, 1.6, 0.82, 0.95, side * 6.5, mandapaTopY + 0.41, mandapaZ + 4.0); // Mandapa offering tables
    addCyl(pnW6Granite, 0.16, 0.22, 3.2, 4, side * 16.0, lowerGateY + 1.55, -48.5); // Cái River lantern columns
    addBox(pnW6Sandstone, 1.8, 0.46, 0.58, side * 7.2, relY(side * 7.2, -34.0) + 0.23, -34.0); // Mid-stairway rest benches
    addBox(pnW6Granite, 1.8, 0.46, 0.58, side * 12.5, 0.92, 12.5); // Upper NE/NW meditative benches
    addCyl(pnW6Bronze, 0.28, 0.22, 0.58, 5, side * 12.5, 1.05, 11.2);
    addBox(pnW6Sandstone, 0.72, 0.65, 0.72, side * 16.0, relY(side * 16.0, -30.0) + 0.32, -30.0); // East/West slope urns
    const flCone = new THREE.ConeGeometry(0.55, 0.72, 5);
    flCone.translate(side * 16.0, relY(side * 16.0, -30.0) + 0.95, -30.0);
    pnW6Flora.push(colorizeGeometry(flCone, side > 0 ? '#d93278' : '#f0c422'));
  }
  addBox(pnW6Sandstone, 1.4, 0.85, 1.4, 0, 0.95, 5.2); // Main Kalan rear lotus pedestal
  addCyl(pnW6Bronze, 0.38, 0.28, 0.78, 5, -11.2, 0.95, -6.5); // South Tower front tripod censer
  addBox(pnW6Crimson, 2.2, 0.52, 0.75, stgX - 4.2, relY(stgX - 4.2, stgZ) + 0.26, stgZ); // Ghinăng musician bench
  addCyl(pnW6Gold, 0.28, 0.28, 0.14, 5, 14.5, 1.45, -8.5); // Upper SE bronze temple bell

  // ==========================================================================
  // WAVE 7 REAL-PHOTO VISUAL QC UPGRADES (2269–2294) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pnW7Brick: THREE.BufferGeometry[] = [];
  const pnW7Granite: THREE.BufferGeometry[] = [];
  const pnW7Sandstone: THREE.BufferGeometry[] = [];
  const pnW7Gold: THREE.BufferGeometry[] = [];
  const pnW7Crimson: THREE.BufferGeometry[] = [];
  const pnW7Bronze: THREE.BufferGeometry[] = [];
  const pnW7Flora: THREE.BufferGeometry[] = [];

  // [2269][2270] Cái River Far-East Cham Net-Mending Wharf Pavilion (+30, -50) & 2 Coracles
  const epPnX = 30.0;
  const epPnZ = -50.0;
  const epPnY = relY(epPnX, epPnZ);
  addBox(pnW7Granite, 6.4, 0.28, 4.2, epPnX, epPnY + 0.35, epPnZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW7Granite, 0.14, 0.16, 2.6, 4, epPnX + ox, epPnY - 0.9, epPnZ - 1.8);
    addCyl(pnW7Brick, 0.12, 0.14, 2.9, 4, epPnX + ox, epPnY + 1.75, epPnZ);
  }
  const epPnR = createHippedRoofGeometry(6.8, 4.6, 3.4, 0.5, 1.25);
  epPnR.translate(epPnX, epPnY + 3.15, epPnZ);
  pnW7Crimson.push(epPnR);
  addCyl(pnW7Brick, 0.85, 0.58, 0.45, 5, epPnX - 2.5, epPnY + 0.18, epPnZ - 3.5);
  addCyl(pnW7Brick, 0.85, 0.58, 0.45, 5, epPnX + 2.5, epPnY + 0.18, epPnZ - 3.5);
  // [2271][2272] Eastern Upper-Slope Cham Inscription Gallery Pavilion (+26, -12) with max(getHeight) + deep stone retaining skirt
  const igPnX = 26.0;
  const igPnZ = -12.0;
  const igPnY = Math.max(relY(igPnX - 2.8, igPnZ - 2.2), relY(igPnX + 2.8, igPnZ + 2.2));
  addBox(pnW7Granite, 6.4, 3.6, 5.2, igPnX, igPnY - 1.7, igPnZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW7Brick, 0.12, 0.14, 3.0, 4, igPnX + ox, igPnY + 1.45, igPnZ + oz);
    }
  }
  const igPnR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  igPnR.translate(igPnX, igPnY + 2.92, igPnZ);
  pnW7Crimson.push(igPnR);
  addBox(pnW7Sandstone, 1.4, 1.85, 0.42, igPnX, igPnY + 0.92, igPnZ); // Ancient Cham stele plinth
  // [2273–2294] North-Central Yoni Water-Libation Shrine, Mandapa Guardian Pedestals, Waterfront Benches & Mid-Slope Urns
  addBox(pnW7Brick, 2.2, 0.75, 2.2, 0, 0.95, 14.5);
  addBox(pnW7Sandstone, 1.4, 0.85, 1.4, 0, 1.72, 14.5);
  for (const side of [-1, 1]) {
    addBox(pnW7Sandstone, 1.2, 1.25, 1.2, side * 10.5, mandapaTopY + 0.62, mandapaZ - 4.0);
    addBox(pnW7Granite, 2.0, 0.46, 0.58, side * 22.0, lowerGateY + 0.23, -47.5);
    addCyl(pnW7Bronze, 0.10, 0.14, 2.2, 4, stgX + side * 4.8, relY(stgX + side * 4.8, stgZ - 2.5) + 1.05, stgZ - 2.5);
    addBox(pnW7Sandstone, 1.4, 0.65, 0.85, side * 6.2, 1.15, 0);
    addCyl(pnW7Sandstone, 0.16, 0.22, 2.8, 4, side * 8.5, relY(side * 8.5, -40.0) + 1.35, -40.0);
    addBox(pnW7Sandstone, 0.72, 0.65, 0.72, side * 22.0, relY(side * 22.0, -18.0) + 0.32, -18.0);
    const flCone7 = new THREE.ConeGeometry(0.55, 0.72, 5);
    flCone7.translate(side * 22.0, relY(side * 22.0, -18.0) + 0.95, -18.0);
    pnW7Flora.push(colorizeGeometry(flCone7, side > 0 ? '#d93278' : '#f0c422'));
    addCyl(pnW7Bronze, 0.28, 0.22, 0.62, 5, side * 3.8, 0.95, 14.5);
  }
  addBox(pnW7Sandstone, 1.4, 0.85, 1.4, -11.2, 0.95, 4.5); // South Tower rear pedestal
  addCyl(pnW7Bronze, 0.38, 0.28, 0.78, 5, nwX, 0.95, nwZ - 4.8); // NW Tower front censer
  addCyl(pnW7Gold, 0.28, 0.28, 0.14, 5, -14.5, 1.45, -8.5); // Upper SW heritage gong

  // ==========================================================================
  // WAVE 8 REAL-PHOTO VISUAL QC UPGRADES (2669–2694) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pnW8Brick: THREE.BufferGeometry[] = [];
  const pnW8Granite: THREE.BufferGeometry[] = [];
  const pnW8Sandstone: THREE.BufferGeometry[] = [];
  const pnW8Gold: THREE.BufferGeometry[] = [];
  const pnW8Crimson: THREE.BufferGeometry[] = [];
  const pnW8Bronze: THREE.BufferGeometry[] = [];
  const pnW8Flora: THREE.BufferGeometry[] = [];

  // [2669][2670] Cái River Far-West Cham Boat-Landing Wharf Pavilion (-30, -50) & 2 Coracles
  const wpPnX = -30.0;
  const wpPnZ = -50.0;
  const wpPnY = relY(wpPnX, wpPnZ);
  addBox(pnW8Granite, 6.4, 0.28, 4.2, wpPnX, wpPnY + 0.35, wpPnZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW8Granite, 0.14, 0.16, 2.6, 4, wpPnX + ox, wpPnY - 0.9, wpPnZ - 1.8);
    addCyl(pnW8Brick, 0.12, 0.14, 2.9, 4, wpPnX + ox, wpPnY + 1.75, wpPnZ);
  }
  const wpPnR = createHippedRoofGeometry(6.8, 4.6, 3.4, 0.5, 1.25);
  wpPnR.translate(wpPnX, wpPnY + 3.15, wpPnZ);
  pnW8Crimson.push(wpPnR);
  addCyl(pnW8Brick, 0.85, 0.58, 0.45, 5, wpPnX - 2.5, wpPnY + 0.18, wpPnZ - 3.5);
  addCyl(pnW8Brick, 0.85, 0.58, 0.45, 5, wpPnX + 2.5, wpPnY + 0.18, wpPnZ - 3.5);
  // [2671][2672] Western Upper-Slope Cham Sculpture Gallery Pavilion (-26, -12) with max(getHeight) + deep stone retaining skirt
  const sgPnX = -26.0;
  const sgPnZ = -12.0;
  const sgPnY = Math.max(relY(sgPnX - 2.8, sgPnZ - 2.2), relY(sgPnX + 2.8, sgPnZ + 2.2));
  addBox(pnW8Granite, 6.4, 3.6, 5.2, sgPnX, sgPnY - 1.7, sgPnZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW8Brick, 0.12, 0.14, 3.0, 4, sgPnX + ox, sgPnY + 1.45, sgPnZ + oz);
    }
  }
  const sgPnR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  sgPnR.translate(sgPnX, sgPnY + 2.92, sgPnZ);
  pnW8Crimson.push(sgPnR);
  addBox(pnW8Sandstone, 1.4, 1.85, 0.42, sgPnX, sgPnY + 0.92, sgPnZ); // Ancient Apsara relief plinth
  // [2673–2694] North-East Linga-Yoni Shrine, Mandapa Lion Plinths, Waterfront Benches & Outer Mid-Slope Urns
  addBox(pnW8Brick, 2.2, 0.75, 2.2, 8.5, 0.95, 14.5);
  addBox(pnW8Sandstone, 1.4, 0.85, 1.4, 8.5, 1.72, 14.5);
  for (const side of [-1, 1]) {
    addBox(pnW8Sandstone, 1.2, 1.25, 1.2, side * 13.5, mandapaTopY + 0.62, mandapaZ);
    addBox(pnW8Granite, 2.0, 0.46, 0.58, side * 30.0, lowerGateY + 0.23, -47.5);
    addCyl(pnW8Bronze, 0.10, 0.14, 2.2, 4, stgX + side * 4.8, relY(stgX + side * 4.8, stgZ + 2.5) + 1.05, stgZ + 2.5);
    addBox(pnW8Sandstone, 0.85, 0.65, 1.4, 0, 1.15, side * 6.2);
    addCyl(pnW8Sandstone, 0.16, 0.22, 2.8, 4, side * 8.5, relY(side * 8.5, -32.0) + 1.35, -32.0);
    addBox(pnW8Sandstone, 0.72, 0.65, 0.72, side * 26.0, relY(side * 26.0, -22.0) + 0.32, -22.0);
    const flCone8 = new THREE.ConeGeometry(0.55, 0.72, 5);
    flCone8.translate(side * 26.0, relY(side * 26.0, -22.0) + 0.95, -22.0);
    pnW8Flora.push(colorizeGeometry(flCone8, side > 0 ? '#d93278' : '#f0c422'));
    addCyl(pnW8Bronze, 0.28, 0.22, 0.62, 5, 8.5 + side * 2.8, 0.95, 14.5);
  }
  addBox(pnW8Sandstone, 1.4, 0.85, 1.4, -7.2, 0.95, 4.5); // South Tower east pedestal
  addCyl(pnW8Bronze, 0.38, 0.28, 0.78, 5, nwX - 4.8, 0.95, nwZ); // NW Tower west censer
  addCyl(pnW8Gold, 0.24, 0.24, 1.45, 5, 16.5, 1.45, -12.5); // Upper SE oil-lamp stand

  // ==========================================================================
  // WAVE 9 REAL-PHOTO VISUAL QC UPGRADES (3069–3094) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pnW9Brick: THREE.BufferGeometry[] = [];
  const pnW9Granite: THREE.BufferGeometry[] = [];
  const pnW9Sandstone: THREE.BufferGeometry[] = [];
  const pnW9Gold: THREE.BufferGeometry[] = [];
  const pnW9Crimson: THREE.BufferGeometry[] = [];
  const pnW9Bronze: THREE.BufferGeometry[] = [];
  const pnW9Flora: THREE.BufferGeometry[] = [];

  // [3069][3070] Cái River Far-East Cham Boat-Landing Wharf Pavilion (+30, -50) & 2 Coracles
  const wp9PnX = 30.0;
  const wp9PnZ = -50.0;
  const wp9PnY = relY(wp9PnX, wp9PnZ);
  addBox(pnW9Granite, 6.4, 0.28, 4.2, wp9PnX, wp9PnY + 0.35, wp9PnZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW9Granite, 0.14, 0.16, 2.6, 4, wp9PnX + ox, wp9PnY - 0.9, wp9PnZ - 1.8);
    addCyl(pnW9Brick, 0.12, 0.14, 2.9, 4, wp9PnX + ox, wp9PnY + 1.75, wp9PnZ);
  }
  const wp9PnR = createHippedRoofGeometry(6.8, 4.6, 3.4, 0.5, 1.25);
  wp9PnR.translate(wp9PnX, wp9PnY + 3.15, wp9PnZ);
  pnW9Crimson.push(wp9PnR);
  addCyl(pnW9Brick, 0.85, 0.58, 0.45, 5, wp9PnX - 2.5, wp9PnY + 0.18, wp9PnZ - 3.5);
  addCyl(pnW9Brick, 0.85, 0.58, 0.45, 5, wp9PnX + 2.5, wp9PnY + 0.18, wp9PnZ - 3.5);
  // [3071][3072] Eastern Upper-Slope Cham Pottery & Textile Gallery Pavilion (+26, -12) with max(getHeight) + deep stone retaining skirt
  const sg9PnX = 26.0;
  const sg9PnZ = -12.0;
  const sg9PnY = Math.max(relY(sg9PnX - 2.8, sg9PnZ - 2.2), relY(sg9PnX + 2.8, sg9PnZ + 2.2));
  addBox(pnW9Granite, 6.4, 3.6, 5.2, sg9PnX, sg9PnY - 1.7, sg9PnZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW9Brick, 0.12, 0.14, 3.0, 4, sg9PnX + ox, sg9PnY + 1.45, sg9PnZ + oz);
    }
  }
  const sg9PnR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  sg9PnR.translate(sg9PnX, sg9PnY + 2.92, sg9PnZ);
  pnW9Crimson.push(sg9PnR);
  addBox(pnW9Sandstone, 1.4, 1.85, 0.42, sg9PnX, sg9PnY + 0.92, sg9PnZ); // Ancient Bàu Trúc pottery plinth
  // [3073–3094] North-West Yoni Shrine, Mandapa Makara Plinths, Waterfront Benches & Outer Mid-Slope Urns
  addBox(pnW9Brick, 2.2, 0.75, 2.2, -8.5, 0.95, 14.5);
  addBox(pnW9Sandstone, 1.4, 0.85, 1.4, -8.5, 1.72, 14.5);
  for (const side of [-1, 1]) {
    addBox(pnW9Sandstone, 1.2, 1.25, 1.2, side * 16.5, mandapaTopY + 0.62, mandapaZ);
    addBox(pnW9Granite, 2.0, 0.46, 0.58, side * 36.0, lowerGateY + 0.23, -47.5);
    addCyl(pnW9Bronze, 0.10, 0.14, 2.2, 4, stgX + side * 4.8, relY(stgX + side * 4.8, stgZ - 2.5) + 1.05, stgZ - 2.5);
    addBox(pnW9Sandstone, 1.4, 0.65, 0.85, side * 6.2, 1.15, 0);
    addCyl(pnW9Sandstone, 0.16, 0.22, 2.8, 4, side * 8.5, relY(side * 8.5, -38.0) + 1.35, -38.0);
    addBox(pnW9Sandstone, 0.72, 0.65, 0.72, side * 30.0, relY(side * 30.0, -22.0) + 0.32, -22.0);
    const flCone9 = new THREE.ConeGeometry(0.55, 0.72, 5);
    flCone9.translate(side * 30.0, relY(side * 30.0, -22.0) + 0.95, -22.0);
    pnW9Flora.push(colorizeGeometry(flCone9, side > 0 ? '#f0c422' : '#d93278'));
    addCyl(pnW9Bronze, 0.28, 0.22, 0.62, 5, -8.5 + side * 2.8, 0.95, 14.5);
    addBox(pnW9Sandstone, 0.65, 1.35, 0.28, side * 22.0, relY(side * 22.0, -28.0) + 0.68, -28.0);
  }
  addBox(pnW9Sandstone, 1.4, 0.85, 1.4, -12.2, 0.95, 4.5); // South Tower west pedestal
  addCyl(pnW9Bronze, 0.38, 0.28, 0.78, 5, nwX + 4.8, 0.95, nwZ); // NW Tower east censer
  addCyl(pnW9Gold, 0.24, 0.24, 1.45, 5, -16.5, 1.45, -12.5); // Upper SW oil-lamp stand
  addBox(pnW9Granite, 3.6, 0.32, 0.65, 0, mandapaTopY + 0.16, mandapaZ + 6.5); // Mandapa north shoe-rack curb

  // ==========================================================================
  // WAVE 10 REAL-PHOTO VISUAL QC UPGRADES (3469–3494) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pnW10Brick: THREE.BufferGeometry[] = [];
  const pnW10Granite: THREE.BufferGeometry[] = [];
  const pnW10Sandstone: THREE.BufferGeometry[] = [];
  const pnW10Gold: THREE.BufferGeometry[] = [];
  const pnW10Crimson: THREE.BufferGeometry[] = [];
  const pnW10Bronze: THREE.BufferGeometry[] = [];
  const pnW10Flora: THREE.BufferGeometry[] = [];

  // [3469][3470][3487] Cái River Far-East Cham Fisherman Wharf Pavilion (+40, -50) & 2 Coracles
  const wp10PnX = 40.0;
  const wp10PnZ = -50.0;
  const wp10PnY = relY(wp10PnX, wp10PnZ);
  addBox(pnW10Granite, 6.4, 0.28, 4.2, wp10PnX, wp10PnY + 0.35, wp10PnZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW10Granite, 0.14, 0.16, 2.6, 4, wp10PnX + ox, wp10PnY - 0.9, wp10PnZ - 1.8);
    addCyl(pnW10Brick, 0.12, 0.14, 2.9, 4, wp10PnX + ox, wp10PnY + 1.75, wp10PnZ); // [3487]
  }
  const wp10PnR = createHippedRoofGeometry(6.8, 4.6, 3.4, 0.5, 1.25);
  wp10PnR.translate(wp10PnX, wp10PnY + 3.15, wp10PnZ);
  pnW10Crimson.push(wp10PnR);
  addCyl(pnW10Brick, 0.85, 0.58, 0.45, 5, wp10PnX - 2.5, wp10PnY + 0.18, wp10PnZ - 3.5); // [3470]
  addCyl(pnW10Brick, 0.85, 0.58, 0.45, 5, wp10PnX + 2.5, wp10PnY + 0.18, wp10PnZ - 3.5);
  // [3471][3472][3488] Eastern Upper-Slope Cham Music & Dance Pavilion (+34, -12) on max(relY) + 3.6m deep granite retaining skirt
  const sg10PnX = 34.0;
  const sg10PnZ = -12.0;
  const sg10PnY = Math.max(relY(sg10PnX - 2.8, sg10PnZ - 2.2), relY(sg10PnX + 2.8, sg10PnZ + 2.2));
  addBox(pnW10Granite, 6.4, 3.6, 5.2, sg10PnX, sg10PnY - 1.7, sg10PnZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW10Brick, 0.12, 0.14, 3.0, 4, sg10PnX + ox, sg10PnY + 1.45, sg10PnZ + oz); // [3488]
    }
  }
  const sg10PnR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  sg10PnR.translate(sg10PnX, sg10PnY + 2.92, sg10PnZ);
  pnW10Crimson.push(sg10PnR);
  addBox(pnW10Sandstone, 1.4, 1.85, 0.42, sg10PnX, sg10PnY + 0.92, sg10PnZ); // [3472] Cham Ginan drum & Saranai plinth
  // [3473–3494] NE Yoni Shrine, Mandapa Guardian Plinths, Waterfront Benches, Mid-Slope Urns, Lower-Gate Basins & Upper-Terrace Tripod
  addBox(pnW10Brick, 2.2, 0.75, 2.2, 14.5, 0.95, 14.5); // [3473] NE Yoni brick shrine
  addBox(pnW10Sandstone, 1.4, 0.85, 1.4, 14.5, 1.72, 14.5);
  addCyl(pnW10Bronze, 0.42, 0.30, 0.55, 5, 14.5, 0.95, 17.0); // [3489] Ritual water-basin
  for (const side of [-1, 1]) {
    addBox(pnW10Sandstone, 1.2, 1.25, 1.2, side * 22.5, mandapaTopY + 0.62, mandapaZ); // [3474]
    addBox(pnW10Granite, 2.0, 0.46, 0.58, side * 44.0, lowerGateY + 0.23, -47.5); // [3475]
    addCyl(pnW10Bronze, 0.10, 0.14, 2.2, 4, stgX + side * 7.2, relY(stgX + side * 7.2, stgZ - 2.5) + 1.05, stgZ - 2.5); // [3476]
    addBox(pnW10Sandstone, 1.4, 0.65, 0.85, side * 10.2, 1.15, 0); // [3477]
    addCyl(pnW10Sandstone, 0.16, 0.22, 2.8, 4, side * 12.5, relY(side * 12.5, -38.0) + 1.35, -38.0); // [3478]
    addBox(pnW10Sandstone, 0.72, 0.65, 0.72, side * 36.0, relY(side * 36.0, -22.0) + 0.32, -22.0); // [3479]
    const flCone10 = new THREE.ConeGeometry(0.55, 0.72, 5);
    flCone10.translate(side * 36.0, relY(side * 36.0, -22.0) + 0.95, -22.0);
    pnW10Flora.push(colorizeGeometry(flCone10, side > 0 ? '#f0c422' : '#d93278')); // [3480]
    addCyl(pnW10Bronze, 0.28, 0.22, 0.62, 5, 14.5 + side * 2.8, 0.95, 14.5); // [3481]
    addBox(pnW10Sandstone, 0.65, 1.35, 0.28, side * 28.0, relY(side * 28.0, -28.0) + 0.68, -28.0); // [3482]
    addCyl(pnW10Sandstone, 0.55, 0.38, 0.52, 5, side * 15.5, lowerGateY + 0.26, -42.0); // [3492][3493] Lower-Gate lotus basins
  }
  addBox(pnW10Sandstone, 1.4, 0.85, 1.4, 12.2, 0.95, 4.5); // [3483] South Tower east offering pedestal
  addCyl(pnW10Bronze, 0.38, 0.28, 0.78, 5, nwX - 4.8, 0.95, nwZ); // [3484] NW Tower west censer
  addCyl(pnW10Gold, 0.24, 0.24, 1.45, 5, 18.2, 1.45, -12.5); // [3485] Upper-Terrace SE gilded oil-lamp stand
  addBox(pnW10Granite, 3.6, 0.32, 0.65, 0, mandapaTopY + 0.16, mandapaZ - 6.5); // [3486] Mandapa south shoe-rack curb
  addBox(pnW10Granite, 2.4, 0.35, 1.8, 30.0, relY(30.0, -16.0) + 0.12, -16.0); // [3490] East-Slope stair landing
  addBox(pnW10Granite, 2.0, 0.46, 0.58, -34.0, relY(-34.0, -28.0) + 0.23, -28.0); // [3491] West-Slope granite bench
  addCyl(pnW10Bronze, 0.42, 0.32, 0.85, 5, 0, 1.10, 16.5); // [3494] Upper-Terrace North-Center bronze incense tripod

  // ==========================================================================
  // WAVE 11 REAL-PHOTO VISUAL QC UPGRADES (3869–3894) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pnW11Brick: THREE.BufferGeometry[] = [];
  const pnW11Granite: THREE.BufferGeometry[] = [];
  const pnW11Sandstone: THREE.BufferGeometry[] = [];
  const pnW11Gold: THREE.BufferGeometry[] = [];
  const pnW11Crimson: THREE.BufferGeometry[] = [];
  const pnW11Bronze: THREE.BufferGeometry[] = [];
  const pnW11Flora: THREE.BufferGeometry[] = [];

  // [3869][3870][3887] Cái River Far-East Cham Boat-Landing Pavilion (+50, -50) & 2 Coracles
  const wp11PnX = 50.0;
  const wp11PnZ = -50.0;
  const wp11PnY = relY(wp11PnX, wp11PnZ);
  addBox(pnW11Granite, 6.4, 0.28, 4.2, wp11PnX, wp11PnY + 0.35, wp11PnZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW11Granite, 0.14, 0.16, 2.6, 4, wp11PnX + ox, wp11PnY - 0.9, wp11PnZ - 1.8);
    addCyl(pnW11Brick, 0.12, 0.14, 2.9, 4, wp11PnX + ox, wp11PnY + 1.75, wp11PnZ);
  }
  const wp11PnR = createHippedRoofGeometry(6.8, 4.6, 3.4, 0.5, 1.25);
  wp11PnR.translate(wp11PnX, wp11PnY + 3.15, wp11PnZ);
  pnW11Crimson.push(wp11PnR);
  addCyl(pnW11Brick, 0.85, 0.58, 0.45, 5, wp11PnX - 2.5, wp11PnY + 0.18, wp11PnZ - 3.5);
  addCyl(pnW11Brick, 0.85, 0.58, 0.45, 5, wp11PnX + 2.5, wp11PnY + 0.18, wp11PnZ - 3.5);
  // [3871][3872][3888] Eastern Upper-Slope Cham Brocade Weaving Pavilion (+42, -12) on max(relY) + 3.6m deep granite retaining skirt
  const sg11PnX = 42.0;
  const sg11PnZ = -12.0;
  const sg11PnY = Math.max(relY(sg11PnX - 2.8, sg11PnZ - 2.2), relY(sg11PnX + 2.8, sg11PnZ + 2.2));
  addBox(pnW11Granite, 6.4, 3.6, 5.2, sg11PnX, sg11PnY - 1.7, sg11PnZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW11Brick, 0.12, 0.14, 3.0, 4, sg11PnX + ox, sg11PnY + 1.45, sg11PnZ + oz);
    }
  }
  const sg11PnR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  sg11PnR.translate(sg11PnX, sg11PnY + 2.92, sg11PnZ);
  pnW11Crimson.push(sg11PnR);
  addBox(pnW11Sandstone, 1.4, 1.85, 0.42, sg11PnX, sg11PnY + 0.92, sg11PnZ);
  // [3873–3894] NW Yoni Shrine, Mandapa Guardian Plinths, Waterfront Benches, Mid-Slope Urns, Lower-Gate Basins & Upper-Terrace Tripod
  addBox(pnW11Brick, 2.2, 0.75, 2.2, -14.5, 0.95, 14.5);
  addBox(pnW11Sandstone, 1.4, 0.85, 1.4, -14.5, 1.72, 14.5);
  addCyl(pnW11Bronze, 0.42, 0.30, 0.55, 5, -14.5, 0.95, 17.0);
  for (const side of [-1, 1]) {
    addBox(pnW11Sandstone, 1.2, 1.25, 1.2, side * 26.5, mandapaTopY + 0.62, mandapaZ);
    addBox(pnW11Granite, 2.0, 0.46, 0.58, side * 52.0, lowerGateY + 0.23, -47.5);
    addCyl(pnW11Bronze, 0.10, 0.14, 2.2, 4, stgX + side * 10.2, relY(stgX + side * 10.2, stgZ - 2.5) + 1.05, stgZ - 2.5);
    addBox(pnW11Sandstone, 1.4, 0.65, 0.85, side * 14.2, 1.15, 0);
    addCyl(pnW11Sandstone, 0.16, 0.22, 2.8, 4, side * 16.5, relY(side * 16.5, -38.0) + 1.35, -38.0);
    addBox(pnW11Sandstone, 0.72, 0.65, 0.72, side * 42.0, relY(side * 42.0, -22.0) + 0.32, -22.0);
    const flCone11 = new THREE.ConeGeometry(0.55, 0.72, 5);
    flCone11.translate(side * 42.0, relY(side * 42.0, -22.0) + 0.95, -22.0);
    pnW11Flora.push(colorizeGeometry(flCone11, side > 0 ? '#f0c422' : '#d93278'));
    addCyl(pnW11Bronze, 0.28, 0.22, 0.62, 5, -14.5 + side * 2.8, 0.95, 14.5);
    addBox(pnW11Sandstone, 0.65, 1.35, 0.28, side * 34.0, relY(side * 34.0, -28.0) + 0.68, -28.0);
    addCyl(pnW11Sandstone, 0.55, 0.38, 0.52, 5, side * 19.5, lowerGateY + 0.26, -42.0);
  }
  addBox(pnW11Sandstone, 1.4, 0.85, 1.4, 16.2, 0.95, 4.5);
  addCyl(pnW11Bronze, 0.38, 0.28, 0.78, 5, nwX - 7.8, 0.95, nwZ);
  addCyl(pnW11Gold, 0.24, 0.24, 1.45, 5, -18.2, 1.45, -12.5);
  addBox(pnW11Granite, 3.6, 0.32, 0.65, 0, mandapaTopY + 0.16, mandapaZ + 6.5);
  addBox(pnW11Granite, 2.4, 0.35, 1.8, 36.0, relY(36.0, -16.0) + 0.12, -16.0);
  addBox(pnW11Granite, 2.0, 0.46, 0.58, -40.0, relY(-40.0, -28.0) + 0.23, -28.0);
  addCyl(pnW11Bronze, 0.42, 0.32, 0.85, 5, 0, 1.10, 20.5);

  // ==========================================================================
  // WAVE 12 REAL-PHOTO VISUAL QC UPGRADES (4269–4294) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pnW12Brick: THREE.BufferGeometry[] = [];
  const pnW12Granite: THREE.BufferGeometry[] = [];
  const pnW12Sandstone: THREE.BufferGeometry[] = [];
  const pnW12Gold: THREE.BufferGeometry[] = [];
  const pnW12Crimson: THREE.BufferGeometry[] = [];
  const pnW12Bronze: THREE.BufferGeometry[] = [];
  const pnW12Flora: THREE.BufferGeometry[] = [];

  // [4269–4271] Cái River Far-East Cham Boat-Landing Pavilion #2 (+58, -50) & 2 Coracles
  const wp12PnX = 58.0;
  const wp12PnZ = -50.0;
  const wp12PnY = relY(wp12PnX, wp12PnZ);
  addBox(pnW12Granite, 6.4, 0.28, 4.2, wp12PnX, wp12PnY + 0.35, wp12PnZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW12Granite, 0.14, 0.16, 2.6, 4, wp12PnX + ox, wp12PnY - 0.9, wp12PnZ - 1.8);
    addCyl(pnW12Brick, 0.12, 0.14, 2.9, 4, wp12PnX + ox, wp12PnY + 1.75, wp12PnZ);
  }
  const wp12PnR = createHippedRoofGeometry(6.8, 4.6, 3.4, 0.5, 1.25);
  wp12PnR.translate(wp12PnX, wp12PnY + 3.15, wp12PnZ);
  pnW12Crimson.push(wp12PnR);
  addCyl(pnW12Brick, 0.85, 0.58, 0.45, 5, wp12PnX - 2.5, wp12PnY + 0.18, wp12PnZ - 3.5);
  addCyl(pnW12Brick, 0.85, 0.58, 0.45, 5, wp12PnX + 2.5, wp12PnY + 0.18, wp12PnZ - 3.5);
  // [4272–4274] Eastern Upper-Slope Cham Pottery Workshop Pavilion (+50, -12) on max(relY) + 3.6m deep granite retaining skirt
  const sg12PnX = 50.0;
  const sg12PnZ = -12.0;
  const sg12PnY = Math.max(relY(sg12PnX - 2.8, sg12PnZ - 2.2), relY(sg12PnX + 2.8, sg12PnZ + 2.2));
  addBox(pnW12Granite, 6.4, 3.6, 5.2, sg12PnX, sg12PnY - 1.7, sg12PnZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW12Brick, 0.12, 0.14, 3.0, 4, sg12PnX + ox, sg12PnY + 1.45, sg12PnZ + oz);
    }
  }
  const sg12PnR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  sg12PnR.translate(sg12PnX, sg12PnY + 2.92, sg12PnZ);
  pnW12Crimson.push(sg12PnR);
  addBox(pnW12Sandstone, 1.4, 1.85, 0.42, sg12PnX, sg12PnY + 0.92, sg12PnZ);
  // [4275–4294] NW Yoni Shrine #2, Mandapa Guardian Plinths, Waterfront Benches, Mid-Slope Urns, Lower-Gate Basins & Upper-Terrace Tripod
  addBox(pnW12Brick, 2.2, 0.75, 2.2, -18.5, 0.95, 18.5);
  addBox(pnW12Sandstone, 1.4, 0.85, 1.4, -18.5, 1.72, 18.5);
  addCyl(pnW12Bronze, 0.42, 0.30, 0.55, 5, -18.5, 0.95, 21.0);
  for (const side of [-1, 1]) {
    addBox(pnW12Sandstone, 1.2, 1.25, 1.2, side * 30.5, mandapaTopY + 0.62, mandapaZ);
    addBox(pnW12Granite, 2.0, 0.46, 0.58, side * 58.0, lowerGateY + 0.23, -47.5);
    addCyl(pnW12Bronze, 0.10, 0.14, 2.2, 4, stgX + side * 13.2, relY(stgX + side * 13.2, stgZ - 2.5) + 1.05, stgZ - 2.5);
    addBox(pnW12Sandstone, 1.4, 0.65, 0.85, side * 18.2, 1.15, 0);
    addCyl(pnW12Sandstone, 0.16, 0.22, 2.8, 4, side * 20.5, relY(side * 20.5, -38.0) + 1.35, -38.0);
    addBox(pnW12Sandstone, 0.72, 0.65, 0.72, side * 48.0, relY(side * 48.0, -22.0) + 0.32, -22.0);
    const flCone12 = new THREE.ConeGeometry(0.55, 0.72, 5);
    flCone12.translate(side * 48.0, relY(side * 48.0, -22.0) + 0.95, -22.0);
    pnW12Flora.push(colorizeGeometry(flCone12, side > 0 ? '#f0c422' : '#d93278'));
    addCyl(pnW12Bronze, 0.28, 0.22, 0.62, 5, -18.5 + side * 2.8, 0.95, 18.5);
    addBox(pnW12Sandstone, 0.65, 1.35, 0.28, side * 40.0, relY(side * 40.0, -28.0) + 0.68, -28.0);
    addCyl(pnW12Sandstone, 0.55, 0.38, 0.52, 5, side * 23.5, lowerGateY + 0.26, -42.0);
  }
  addBox(pnW12Sandstone, 1.4, 0.85, 1.4, 20.2, 0.95, 4.5);
  addCyl(pnW12Bronze, 0.38, 0.28, 0.78, 5, nwX - 10.8, 0.95, nwZ);
  addCyl(pnW12Gold, 0.24, 0.24, 1.45, 5, -22.2, 1.45, -12.5);
  addBox(pnW12Granite, 3.6, 0.32, 0.65, 0, mandapaTopY + 0.16, mandapaZ + 8.5);
  addBox(pnW12Granite, 2.4, 0.35, 1.8, 42.0, relY(42.0, -16.0) + 0.12, -16.0);
  addBox(pnW12Granite, 2.0, 0.46, 0.58, -46.0, relY(-46.0, -28.0) + 0.23, -28.0);
  addCyl(pnW12Bronze, 0.42, 0.32, 0.85, 5, 0, 1.10, 24.5);

  // ==========================================================================
  // WAVE 13 REAL-PHOTO VISUAL QC UPGRADES (4669–4694) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pnW13Brick: THREE.BufferGeometry[] = [];
  const pnW13Granite: THREE.BufferGeometry[] = [];
  const pnW13Sandstone: THREE.BufferGeometry[] = [];
  const pnW13Gold: THREE.BufferGeometry[] = [];
  const pnW13Crimson: THREE.BufferGeometry[] = [];
  const pnW13Bronze: THREE.BufferGeometry[] = [];
  const pnW13Flora: THREE.BufferGeometry[] = [];

  // [4669–4671] Cái River Far-East Cham Boat-Landing Pavilion #3 (+68, -50) & 2 Coracles
  const wp13PnX = 68.0;
  const wp13PnZ = -50.0;
  const wp13PnY = relY(wp13PnX, wp13PnZ);
  addBox(pnW13Granite, 6.4, 0.28, 4.2, wp13PnX, wp13PnY + 0.35, wp13PnZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW13Granite, 0.14, 0.16, 2.6, 4, wp13PnX + ox, wp13PnY - 0.9, wp13PnZ - 1.8);
    addCyl(pnW13Brick, 0.12, 0.14, 2.9, 4, wp13PnX + ox, wp13PnY + 1.75, wp13PnZ);
  }
  const wp13PnR = createHippedRoofGeometry(6.8, 4.6, 3.4, 0.5, 1.25);
  wp13PnR.translate(wp13PnX, wp13PnY + 3.15, wp13PnZ);
  pnW13Crimson.push(wp13PnR);
  addCyl(pnW13Brick, 0.85, 0.58, 0.45, 5, wp13PnX - 2.5, wp13PnY + 0.18, wp13PnZ - 3.5);
  addCyl(pnW13Brick, 0.85, 0.58, 0.45, 5, wp13PnX + 2.5, wp13PnY + 0.18, wp13PnZ - 3.5);
  // [4672–4674] Eastern Upper-Slope Cham Brocade-Weaving Pavilion (+58, -12) on max(relY) + 3.6m deep granite retaining skirt
  const sg13PnX = 58.0;
  const sg13PnZ = -12.0;
  const sg13PnY = Math.max(relY(sg13PnX - 2.8, sg13PnZ - 2.2), relY(sg13PnX + 2.8, sg13PnZ + 2.2));
  addBox(pnW13Granite, 6.4, 3.6, 5.2, sg13PnX, sg13PnY - 1.7, sg13PnZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW13Brick, 0.12, 0.14, 3.0, 4, sg13PnX + ox, sg13PnY + 1.45, sg13PnZ + oz);
    }
  }
  const sg13PnR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  sg13PnR.translate(sg13PnX, sg13PnY + 2.92, sg13PnZ);
  pnW13Crimson.push(sg13PnR);
  addBox(pnW13Sandstone, 1.4, 1.85, 0.42, sg13PnX, sg13PnY + 0.92, sg13PnZ);
  // [4675–4694] NW Yoni Shrine #3, Mandapa Guardian Plinths, Waterfront Benches, Mid-Slope Urns, Lower-Gate Basins & Upper-Terrace Tripod
  addBox(pnW13Brick, 2.2, 0.75, 2.2, -22.5, 0.95, 18.5);
  addBox(pnW13Sandstone, 1.4, 0.85, 1.4, -22.5, 1.72, 18.5);
  addCyl(pnW13Bronze, 0.42, 0.30, 0.55, 5, -22.5, 0.95, 21.0);
  for (const side of [-1, 1]) {
    addBox(pnW13Sandstone, 1.2, 1.25, 1.2, side * 34.5, mandapaTopY + 0.62, mandapaZ);
    addBox(pnW13Granite, 2.0, 0.46, 0.58, side * 66.0, lowerGateY + 0.23, -47.5);
    addCyl(pnW13Bronze, 0.10, 0.14, 2.2, 4, stgX + side * 16.2, relY(stgX + side * 16.2, stgZ - 2.5) + 1.05, stgZ - 2.5);
    addBox(pnW13Sandstone, 1.4, 0.65, 0.85, side * 21.2, 1.15, 0);
    addCyl(pnW13Sandstone, 0.16, 0.22, 2.8, 4, side * 24.5, relY(side * 24.5, -38.0) + 1.35, -38.0);
    addBox(pnW13Sandstone, 0.72, 0.65, 0.72, side * 54.0, relY(side * 54.0, -22.0) + 0.32, -22.0);
    const flCone13 = new THREE.ConeGeometry(0.55, 0.72, 5);
    flCone13.translate(side * 54.0, relY(side * 54.0, -22.0) + 0.95, -22.0);
    pnW13Flora.push(colorizeGeometry(flCone13, side > 0 ? '#f0c422' : '#d93278'));
    addCyl(pnW13Bronze, 0.28, 0.22, 0.62, 5, -22.5 + side * 2.8, 0.95, 18.5);
    addBox(pnW13Sandstone, 0.65, 1.35, 0.28, side * 46.0, relY(side * 46.0, -28.0) + 0.68, -28.0);
    addCyl(pnW13Sandstone, 0.55, 0.38, 0.52, 5, side * 27.5, lowerGateY + 0.26, -42.0);
  }
  addBox(pnW13Sandstone, 1.4, 0.85, 1.4, 23.2, 0.95, 4.5);
  addCyl(pnW13Bronze, 0.38, 0.28, 0.78, 5, nwX - 13.8, 0.95, nwZ);
  addCyl(pnW13Gold, 0.24, 0.24, 1.45, 5, -25.2, 1.45, -12.5);
  addBox(pnW13Granite, 3.6, 0.32, 0.65, 0, mandapaTopY + 0.16, mandapaZ + 10.5);
  addBox(pnW13Granite, 2.4, 0.35, 1.8, 48.0, relY(48.0, -16.0) + 0.12, -16.0);
  addBox(pnW13Granite, 2.0, 0.46, 0.58, -52.0, relY(-52.0, -28.0) + 0.23, -28.0);
  addCyl(pnW13Bronze, 0.42, 0.32, 0.85, 5, 0, 1.10, 27.5);

  // Weathered grey-brown mossy sandstone (ctx.materials.stone) for Durga tympanum & Chăm carvings (ref 66)
  group.add(
    poBrickMesh,
    makeMergedMesh('PoNagarGraniteTerracesAndSteps', graniteParts, ctx.materials.granite),
    makeMergedMesh('PoNagarSandstoneReliefs', sandstoneParts, ctx.materials.stone),
    makeMergedMesh('PoNagarGoddessBlackStone', blackStoneParts, blackStoneMat),
    makeMergedMesh('PoNagarGoldAccents', goldParts, ctx.materials.gold),
    makeMergedMesh('PoNagarCrimsonOfferings', crimsonParts, ctx.materials.crimsonLacquer),
    makeMergedMesh('PoNagarBronzeCensers', bronzeParts, ctx.materials.bronze),
    makeMergedMesh('PoNagarMortiseHoles', voidParts, ctx.materials.darkVoid, false, false),
    makeMergedMesh('PoNagarFrangipaniTrees', floraParts, poFloraMat),
    makeMergedMesh(
      'PoNagarSanctuaryLamps',
      lampCoreParts,
      ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
      false,
      false
    ),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave2Brick', pnW2Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave2Granite', pnW2Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave2Sandstone', pnW2Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave2Gold', pnW2Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave2Crimson', pnW2Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave2Bronze', pnW2Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave2Flora', pnW2Flora, poFloraMat, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave3Brick', pnW3Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave3Granite', pnW3Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave3Sandstone', pnW3Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave3Gold', pnW3Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave3Crimson', pnW3Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave3Bronze', pnW3Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave3Flora', pnW3Flora, poFloraMat, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave4Brick', pnW4Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave4Granite', pnW4Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave4Sandstone', pnW4Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave4Gold', pnW4Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave4Crimson', pnW4Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave4Bronze', pnW4Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave4Flora', pnW4Flora, poFloraMat, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave5Brick', pnW5Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave5Granite', pnW5Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave5Sandstone', pnW5Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave5Gold', pnW5Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave5Crimson', pnW5Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave5Bronze', pnW5Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave5Flora', pnW5Flora, poFloraMat, false, false),
    // Wave 6 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave6Brick', pnW6Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave6Granite', pnW6Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave6Sandstone', pnW6Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave6Gold', pnW6Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave6Crimson', pnW6Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave6Bronze', pnW6Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave6Flora', pnW6Flora, poFloraMat, false, false),
    // Wave 7 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave7Brick', pnW7Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave7Granite', pnW7Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave7Sandstone', pnW7Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave7Gold', pnW7Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave7Crimson', pnW7Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave7Bronze', pnW7Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave7Flora', pnW7Flora, poFloraMat, false, false),
    // Wave 8 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave8Brick', pnW8Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave8Granite', pnW8Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave8Sandstone', pnW8Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave8Gold', pnW8Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave8Crimson', pnW8Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave8Bronze', pnW8Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave8Flora', pnW8Flora, poFloraMat, false, false),
    // Wave 9 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave9Brick', pnW9Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave9Granite', pnW9Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave9Sandstone', pnW9Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave9Gold', pnW9Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave9Crimson', pnW9Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave9Bronze', pnW9Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave9Flora', pnW9Flora, poFloraMat, false, false),
    // Wave 10 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave10Brick', pnW10Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave10Granite', pnW10Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave10Sandstone', pnW10Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave10Gold', pnW10Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave10Crimson', pnW10Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave10Bronze', pnW10Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave10Flora', pnW10Flora, poFloraMat, false, false),
    // Wave 11 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave11Brick', pnW11Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave11Granite', pnW11Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave11Sandstone', pnW11Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave11Gold', pnW11Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave11Crimson', pnW11Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave11Bronze', pnW11Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave11Flora', pnW11Flora, poFloraMat, false, false),
    // Wave 12 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave12Brick', pnW12Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave12Granite', pnW12Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave12Sandstone', pnW12Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave12Gold', pnW12Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave12Crimson', pnW12Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave12Bronze', pnW12Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave12Flora', pnW12Flora, poFloraMat, false, false),
    // Wave 13 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave13Brick', pnW13Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave13Granite', pnW13Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave13Sandstone', pnW13Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave13Gold', pnW13Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave13Crimson', pnW13Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave13Bronze', pnW13Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave13Flora', pnW13Flora, poFloraMat, false, false)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — Cham Brick Towers & Mandapa
  // ==========================================================================
  const pnW18Sandstone: THREE.BufferGeometry[] = [];
  const pnW18Granite: THREE.BufferGeometry[] = [];
  const pnW18Brick: THREE.BufferGeometry[] = [];
  // 1. 2nd & 3rd tier sandstone corner flame-pinnacles (antefixes) on 23m Main Kalan
  for (const [tierY, halfSpan, cR, cH] of [
    [14.55, 3.15, 0.28, 0.72],
    [18.15, 2.35, 0.24, 0.62]
  ] as Array<[number, number, number, number]>) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pnW18Sandstone.push(new THREE.ConeGeometry(cR, cH, 4).translate(sx * halfSpan, tierY, 1.5 + sz * halfSpan));
      }
    }
  }
  // 2. Sandstone 1st-tier cornice bands & corner antefixes on West (15m) & East (11.5m) Cham towers
  addBox(pnW18Sandstone, 5.85, 0.22, 5.85, -11.2, 6.85, -0.5);
  addBox(pnW18Sandstone, 4.82, 0.20, 4.82, 10.8, 5.45, 0.8);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pnW18Sandstone.push(new THREE.ConeGeometry(0.24, 0.62, 4).translate(-11.2 + sx * 2.65, 7.26, -0.5 + sz * 2.65));
      pnW18Sandstone.push(new THREE.ConeGeometry(0.20, 0.52, 4).translate(10.8 + sx * 2.18, 5.80, 0.8 + sz * 2.18));
    }
  }
  // 3. East Tower Somasutra spout & NW Boat-Roof Tower stepped brick altar sill
  addBox(pnW18Sandstone, 0.30, 0.16, 0.48, 10.8 + 0.64, 1.18, -2.05);
  addBox(pnW18Brick, 2.4, 0.36, 0.75, nwX, 0.92, nwZ - 2.42);
  // 4. Mandapa central ceremonial granite aisle threshold sills & East Cham inscription stele
  for (const szOff of [-7.8, 0.0, 7.8]) {
    addBox(pnW18Granite, 3.4, 0.10, 0.85, 0, mandapaTopY + 0.32, mandapaZ + szOff);
  }
  addBox(pnW18Sandstone, 1.35, 0.32, 0.65, 5.2, mandapaTopY + 0.42, mandapaZ - 7.4);
  addBox(pnW18Sandstone, 1.05, 1.85, 0.26, 5.2, mandapaTopY + 1.48, mandapaZ - 7.4);
  group.add(
    makeMergedMesh('PoNagarWave18Sandstone', pnW18Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave18Granite', pnW18Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave18Brick', pnW18Brick, poNagarBrickMat, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Lower Stone Stair Handrails & Cham Pottery Table
  // ==========================================================================
  const w23PnSandstone: THREE.BufferGeometry[] = [];
  const w23PnBrick: THREE.BufferGeometry[] = [];
  const w23PnBronze: THREE.BufferGeometry[] = [];
  const w23PnCrimson: THREE.BufferGeometry[] = [];
  // 1. Lower stone stairway molded sandstone coping handrails, carved Naga/Makara crest finials & central pilgrim assist rail
  const w23LoMidZ = (startZ1 + endZ1) * 0.5;
  const w23LoMidY = (startY1 + mandapaTopY) * 0.5;
  const w23LoLen = Math.hypot(endZ1 - startZ1, mandapaTopY - startY1);
  const w23LoPitch = Math.atan2(mandapaTopY - startY1, endZ1 - startZ1);
  for (const w23Sx of [-3.4, 3.4]) {
    // Sloped molded sandstone coping cap along top of both lower stair cheek walls
    addBox(w23PnSandstone, 0.78, 0.16, w23LoLen + 0.72, w23Sx, w23LoMidY + 1.24, w23LoMidZ, 0, -w23LoPitch, 0);
    // Stepped carved sandstone Naga crest finials crowning bottom & top newel piers
    addBox(w23PnSandstone, 0.62, 0.32, 0.72, w23Sx, startY1 + 1.30, startZ1 - 0.6);
    addBox(w23PnSandstone, 0.40, 0.36, 0.44, w23Sx, startY1 + 1.62, startZ1 - 0.65);
    addBox(w23PnSandstone, 0.76, 0.96, 0.76, w23Sx, mandapaTopY + 0.48, endZ1 + 0.15);
    addBox(w23PnSandstone, 0.56, 0.30, 0.56, w23Sx, mandapaTopY + 1.10, endZ1 + 0.15);
  }
  // Central bronze pilgrim assist handrail along lower stone steps (4 grounded stanchions + sloped rail)
  for (let w23St = 0; w23St < 4; w23St++) {
    const w23T = w23St / 3;
    const w23Sz = THREE.MathUtils.lerp(startZ1 + 0.5, endZ1 - 0.4, w23T);
    const w23Sy = THREE.MathUtils.lerp(startY1, mandapaTopY, w23T);
    addCyl(w23PnBronze, 0.035, 0.045, 0.96, 6, 0, w23Sy + 0.48, w23Sz);
  }
  addBox(w23PnBronze, 0.07, 0.07, w23LoLen - 0.6, 0, w23LoMidY + 0.96, w23LoMidZ, 0, -w23LoPitch, 0);
  // 2. Cham Bàu Trúc Pottery Display Table inside west Mandapa craft pavilion (clear of existing pots & columns!)
  const w23PtX = -9.85;
  const w23PtZ = mandapaZ - 0.45;
  addBox(w23PnSandstone, 0.62, 0.09, 1.56, w23PtX, mandapaTopY + 0.80, w23PtZ);
  addBox(w23PnCrimson, 0.54, 0.03, 1.44, w23PtX, mandapaTopY + 0.86, w23PtZ);
  for (const w23Lx of [-0.24, 0.24]) {
    for (const w23Lz of [-0.66, 0.66]) {
      addBox(w23PnSandstone, 0.09, 0.54, 0.09, w23PtX + w23Lx, mandapaTopY + 0.52, w23PtZ + w23Lz);
    }
  }
  // 4 Hand-coiled Cham unglazed terracotta vessels resting cleanly on display table top (mandapaTopY + 0.875)
  addCyl(w23PnBrick, 0.10, 0.16, 0.34, 6, w23PtX, mandapaTopY + 1.04, w23PtZ - 0.50);
  addCyl(w23PnBrick, 0.14, 0.09, 0.10, 6, w23PtX, mandapaTopY + 1.24, w23PtZ - 0.50);
  addCyl(w23PnBrick, 0.15, 0.12, 0.26, 6, w23PtX, mandapaTopY + 1.00, w23PtZ - 0.14);
  addCyl(w23PnSandstone, 0.17, 0.11, 0.16, 6, w23PtX, mandapaTopY + 0.95, w23PtZ + 0.22);
  addCyl(w23PnBrick, 0.08, 0.13, 0.38, 6, w23PtX, mandapaTopY + 1.06, w23PtZ + 0.54);
  group.add(
    makeMergedMesh('PoNagarWave23Sandstone', w23PnSandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave23Brick', w23PnBrick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave23Bronze', w23PnBronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave23Crimson', w23PnCrimson, ctx.materials.crimsonLacquer, false, true)
  );
  tagMotifIds(group, [
    'HV-C09', 'HV-C10', 'HV-F01', 'HV-F03', 'HV-F04', 'HV-F06', 'HV-F08',
    'HV-F09', 'HV-F10', 'HV-F11', 'HV-NEW-MN-05', 'HV-NEW-MN-06', 'HV-NEW-MN-07', 'HV-NEW-MN-08'
  ]);

  ctx.scene.add(group);
  // Add missing exclusion circle for Mandapa & lower stairs at (250, 255)!
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 34.0 }, { x: 250, z: 255, r: 24.0 });
}

// ============================================================================
// 6. Chợ nổi Cái Răng — Cần Thơ (-72, 365)
//    28 animated Mekong merchant boats spanning 125m, hollow cargo holds,
//    6 produce cây bẹo varieties, long-tail motors, sculpted Hủ Tiếu sampans,
//    readable wharf archway + pitched roof, & 8 riverside wooden stilt shophouses
// ============================================================================
function createDuckweedTexture(renderer?: THREE.WebGLRenderer): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const rand = mulberry32(77315);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = noise2D(x * 0.28, y * 0.28, 19.3) * 0.5 + 0.5;
      const speck = rand();
      const cluster = n * 0.65 + speck * 0.35;
      // Vibrant lime-emerald fine duckweed leaves with subtle organic depth (ref 34 & 100)
      const r = Math.round(THREE.MathUtils.lerp(116, 206, cluster));
      const g = Math.round(THREE.MathUtils.lerp(178, 242, cluster));
      const b = Math.round(THREE.MathUtils.lerp(56, 118, cluster));
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (renderer?.capabilities?.getMaxAnisotropy) {
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  tex.needsUpdate = true;
  return tex;
}

function createXuongBaLaSampanGeometry(seed: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const len = 5.4;
  const beam = 1.05;
  const hullH = 0.48;

  const hullGeo = new THREE.BoxGeometry(beam, hullH, len, 6, 3, 12);
  const pos = hullGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const tz = Math.max(-1, Math.min(1, z / (len * 0.5)));
    const ty = Math.max(0, Math.min(1, (y + hullH * 0.5) / hullH));
    const planW = Math.pow(Math.max(0.06, 1.0 - Math.pow(Math.abs(tz), 1.9)), 0.6);
    const flare = 0.42 + 0.58 * Math.pow(ty, 0.55);
    const sheerLift = 0.28 * Math.pow(Math.abs(tz), 2.2);
    x *= planW * flare;
    y += sheerLift - 0.14;
    pos.setXYZ(i, x, y, z);
  }
  hullGeo.computeVertexNormals();
  parts.push(colorizeGeometry(hullGeo, '#5b3921'));

  // Gunwale trim & 3 wooden thwarts
  addColoredBox(parts, '#7b5231', beam * 0.72, 0.05, 0.24, 0, 0.14, -0.85);
  addColoredBox(parts, '#7b5231', beam * 0.84, 0.05, 0.24, 0, 0.14, 0.0);
  addColoredBox(parts, '#7b5231', beam * 0.72, 0.05, 0.24, 0, 0.14, 0.85);

  // FIX TS-05: Seated Mekong boatwoman wearing traditional áo bà ba & conical nón lá actively rowing each Trà Sư xuồng ba lá (ref 34!)
  const áoColor = seed % 2 === 0 ? '#5c3468' : '#2a6b54';
  const rowerTorso = new THREE.CylinderGeometry(0.14, 0.19, 0.62, 6);
  rowerTorso.rotateX(0.12);
  rowerTorso.translate(0.0, 0.48, -0.78);
  parts.push(colorizeGeometry(rowerTorso, áoColor));
  const rowerHead = new THREE.SphereGeometry(0.12, 6, 5);
  rowerHead.translate(0.0, 0.86, -0.76);
  parts.push(colorizeGeometry(rowerHead, '#dfb48e'));
  const nonLa = new THREE.ConeGeometry(0.30, 0.18, 10);
  nonLa.translate(0.0, 0.99, -0.76);
  parts.push(colorizeGeometry(nonLa, '#dec98a'));
  // Angled wooden rowing oar dipping into the emerald duckweed channel
  addColoredCylinder(parts, '#b9935a', 0.024, 0.026, 2.35, 5, 0.42, 0.42, -0.58, 0.25, 0.62, -0.45);
  addColoredBox(parts, '#9c733d', 0.14, 0.03, 0.46, 0.82, 0.04, -0.25, 0.35);

  // Woven basket of pink lotus / emerald greens at bow
  const basket = new THREE.CylinderGeometry(0.24, 0.18, 0.22, 8);
  basket.translate(-0.08, 0.24, 0.45);
  parts.push(colorizeGeometry(basket, '#c49b56'));

  if (seed % 2 === 0) {
    const lotus = new THREE.SphereGeometry(0.11, 7, 6);
    lotus.translate(-0.08, 0.37, 0.45);
    parts.push(colorizeGeometry(lotus, '#df6e8c'));
  }

  return mergeNormalized(parts);
}

// ============================================================================
// 7. Rừng tràm Trà Sư — An Giang (-245, 395)
//    88m emerald/mossy duckweed mat (y = 0.028m), 55m bamboo footbridge, 220+ 13-17m tràm trees
// ============================================================================
function buildTraSuMelaleucaForest(ctx: VietnamBuilderContext): JunkBoatMotion[] {
  const cx = -245;
  const cz = 395;

  const group = new THREE.Group();
  group.name = 'TraSuMelaleucaForestComplex';

  const channelZ = (wx: number) => cz + 5.4 * Math.sin((wx - cx) * 0.055);
  const bridgeZ = (wx: number) => cz + 0.42 * (cx - wx) * 0.42 + 4.2 * Math.sin((wx - cx) * 0.085);

  // 1. Expanded 116m × 94m Emerald Duckweed Carpet (`bèo cám`) at y = 0.028m
  const segX = 84;
  const segZ = 68;
  const spanX = 116.0;
  const spanZ = 94.0;
  const duckPositions: number[] = [];
  const duckColors: number[] = [];
  const duckNormals: number[] = [];
  const duckUvs: number[] = [];

  const c1 = new THREE.Color('#74b838');
  const c2 = new THREE.Color('#a6d654');
  const c3 = new THREE.Color('#427c28');
  const tmpCol = new THREE.Color();

  for (let ix = 0; ix < segX; ix++) {
    for (let iz = 0; iz < segZ; iz++) {
      const u0 = ix / segX;
      const u1 = (ix + 1) / segX;
      const v0 = iz / segZ;
      const v1 = (iz + 1) / segZ;

      const x0 = cx - spanX * 0.5 + u0 * spanX;
      const x1 = cx - spanX * 0.5 + u1 * spanX;
      const z0 = cz - spanZ * 0.5 + v0 * spanZ;
      const z1 = cz - spanZ * 0.5 + v1 * spanZ;

      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      const ellipseR = Math.hypot((mx - cx) / 56.0, (mz - cz) / 45.5);
      if (ellipseR > 1.0) continue;

      const n = noise2D(mx * 0.24, mz * 0.24, 31.7) * 0.5 + 0.5;
      const n2 = noise2D(mx * 0.65, mz * 0.65, 11.2) * 0.5 + 0.5;

      // Softer organic meandering boat-channel margin (ref 100_tra_su_cau_tre_rung_tram.jpg)
      const distChan = Math.abs(mz - channelZ(mx));
      const chanMargin = 2.85 + 0.85 * n2;
      if (distChan < chanMargin) continue;
      if (distChan < chanMargin + 1.1 && n < 0.42) continue;

      if (ellipseR > 0.86 && n < 0.36) continue;

      tmpCol.copy(c1).lerp(c2, clampVal(n * 0.72 + n2 * 0.35));
      if (distChan < chanMargin + 1.8) tmpCol.lerp(c3, 0.38);

      const yMat = 0.028;
      const verts: Array<[number, number, number, number, number]> = [
        [x0, yMat, z0, u0, v0],
        [x0, yMat, z1, u0, v1],
        [x1, yMat, z0, u1, v0],
        [x1, yMat, z0, u1, v0],
        [x0, yMat, z1, u0, v1],
        [x1, yMat, z1, u1, v1]
      ];
      for (const [vx, vy, vz, vu, vv] of verts) {
        duckPositions.push(vx, vy, vz);
        duckNormals.push(0, 1, 0);
        duckUvs.push(vu, vv);
        duckColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }
  }

  const duckGeo = new THREE.BufferGeometry();
  duckGeo.setAttribute('position', new THREE.Float32BufferAttribute(duckPositions, 3));
  duckGeo.setAttribute('normal', new THREE.Float32BufferAttribute(duckNormals, 3));
  duckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(duckUvs, 2));
  duckGeo.setAttribute('color', new THREE.Float32BufferAttribute(duckColors, 3));

  const duckweedTex = createDuckweedTexture(ctx.renderer);
  ctx.extraTextures.push(duckweedTex);

  const duckweedMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: duckweedTex,
    roughness: 0.84,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  ctx.extraMaterials.push(duckweedMat);

  const duckMesh = new THREE.Mesh(duckGeo, duckweedMat);
  duckMesh.name = 'TraSuDuckweedCarpet';
  duckMesh.receiveShadow = true;
  group.add(duckMesh);

  // 2. Two Traditional *Xuồng Ba Lá* Wooden Sampans in the Open Boat Canal
  const sampanMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.05
  });
  ctx.extraMaterials.push(sampanMat);

  const traSuBoats: JunkBoatMotion[] = [];
  const sampanSpecs: Array<{ x: number; zOff: number; yaw: number; seed: number }> = [
    { x: cx + 10.5, zOff: -1.1, yaw: 1.52, seed: 1 },
    { x: cx - 7.5, zOff: 1.2, yaw: -1.48, seed: 2 },
    { x: cx + 28.0, zOff: 0.9, yaw: 1.44, seed: 3 },
    { x: cx - 26.5, zOff: -0.9, yaw: -1.55, seed: 4 }
  ];
  for (let i = 0; i < sampanSpecs.length; i++) {
    const sp = sampanSpecs[i];
    const bz = channelZ(sp.x) + sp.zOff;
    const boatGroup = new THREE.Group();
    boatGroup.name = `TraSuSampan_${i + 1}`;
    boatGroup.position.set(sp.x, 0.02, bz);
    boatGroup.rotation.y = sp.yaw;

    const sampanMesh = new THREE.Mesh(createXuongBaLaSampanGeometry(sp.seed), sampanMat);
    sampanMesh.castShadow = true;
    sampanMesh.receiveShadow = true;
    boatGroup.add(sampanMesh);

    group.add(boatGroup);
    traSuBoats.push({
      group: boatGroup,
      centerX: sp.x,
      centerZ: bz,
      radiusX: 0.45,
      radiusZ: 0.25,
      speed: 0.22 + i * 0.05,
      phase: i * 1.4
    });
  }

  // 3. Winding Elevated 86m Long Bamboo Footbridge (*Cầu Tre Vạn Bước*) with Woven X-Brace Railings, 2 Rest Pavilions & Entrance Gate
  const bridgeParts: THREE.BufferGeometry[] = [];
  const bridgeStartX = cx + 41.0;
  const bridgeEndX = cx - 41.0;
  const bridgeSteps = 92;

  for (let i = 0; i < bridgeSteps; i++) {
    const t0 = i / bridgeSteps;
    const t1 = (i + 1) / bridgeSteps;
    const x0 = THREE.MathUtils.lerp(bridgeStartX, bridgeEndX, t0);
    const x1 = THREE.MathUtils.lerp(bridgeStartX, bridgeEndX, t1);
    const z0 = bridgeZ(x0);
    const z1 = bridgeZ(x1);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const segLen = Math.hypot(x1 - x0, z1 - z0);

    const distChan = Math.abs(mz - channelZ(mx));
    const archLift = 0.85 * Math.exp(-Math.pow(distChan / 5.5, 2.0));
    const deckY = 1.05 + archLift;

    addColoredBox(bridgeParts, '#c4a462', 2.2, 0.14, segLen * 1.06, mx, deckY, mz, yaw);
    for (const side of [-1.02, 1.02]) {
      const rx = mx + Math.cos(yaw) * side;
      const rz = mz - Math.sin(yaw) * side;
      addColoredBox(bridgeParts, '#d1b574', 0.10, 0.10, segLen * 1.08, rx, deckY + 1.05, rz, yaw);
      // Woven X-brace bamboo railing struts
      addColoredCylinder(bridgeParts, '#b89852', 0.032, 0.032, Math.hypot(segLen, 1.0), 5, rx, deckY + 0.52, rz, yaw, 0.68, 0);
      addColoredCylinder(bridgeParts, '#b89852', 0.032, 0.032, Math.hypot(segLen, 1.0), 5, rx, deckY + 0.52, rz, yaw, -0.68, 0);
      if (i % 3 === 0) {
        addColoredCylinder(bridgeParts, '#6a4c2d', 0.08, 0.10, deckY + 1.65, 6, rx, (deckY - 1.25) * 0.5, rz);
        addColoredCylinder(bridgeParts, '#bfa05c', 0.05, 0.06, 1.1, 6, rx, deckY + 0.55, rz);
      }
    }
  }
  // [121][123][128][130] 2 Thatched Hexagonal Rest Pavilions (*Chòi nghỉ chân*) + Red Lanterns, Benches & East Entry Steps
  const pavThatchParts: THREE.BufferGeometry[] = [];
  for (const pavX of [cx - 18.0, cx + 18.0]) {
    const pavZ = bridgeZ(pavX);
    addColoredCylinder(bridgeParts, '#c4a462', 2.8, 2.8, 0.18, 6, pavX, 1.18, pavZ);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      addColoredCylinder(bridgeParts, '#8f6b3e', 0.09, 0.11, 4.4, 6, pavX + Math.cos(a) * 2.4, 0.95, pavZ + Math.sin(a) * 2.4);
    }
    const pavRoof = new THREE.ConeGeometry(3.45, 1.92, 6);
    pavRoof.translate(pavX, 4.08, pavZ);
    pavThatchParts.push(pavRoof);
    addColoredBox(bridgeParts, '#9e743f', 1.8, 0.42, 0.48, pavX, 1.46, pavZ - 1.4);
    addColoredSphere(pavThatchParts, '#d93228', 0.22, 6, 5, pavX, 3.15, pavZ);
  }
  // [131][132][133][134][135][138][139][140] Bến Xuồng Boat-Landing Pier, 2 Tắc Ráng Tour Boats, Bird-Watching Hide & Channel Markers
  const pierTsX = cx + 22.0;
  const pierTsZ = channelZ(pierTsX) - 3.6;
  addColoredBox(bridgeParts, '#8f6b3e', 7.5, 0.22, 3.2, pierTsX, 0.85, pierTsZ);
  for (const px of [-3.2, 0, 3.2]) {
    addColoredCylinder(bridgeParts, '#6a4c2d', 0.11, 0.13, 2.2, 6, pierTsX + px, 0.15, pierTsZ + 1.2);
  }
  // 2 Tắc Ráng tour boats moored at Bến Xuồng
  for (const bxOff of [-2.2, 2.2]) {
    addColoredBox(bridgeParts, '#5c3b22', 0.95, 0.36, 5.4, pierTsX + bxOff, 0.16, pierTsZ + 3.2, 0.15);
    addColoredCylinder(bridgeParts, '#9aa4ad', 0.025, 0.025, 1.9, 5, pierTsX + bxOff - 0.2, 0.38, pierTsZ + 5.8, 0.15, Math.PI * 0.42, 0);
  }
  // Wooden Bird-Watching Hide (Chòi ngắm chim) grounded on 4 wetland stilts
  const hideX = cx - 4.0;
  const hideZ = cz + 18.0;
  for (const hxOff of [-1.4, 1.4]) {
    for (const hzOff of [-1.2, 1.2]) {
      addColoredCylinder(bridgeParts, '#6a4c2d', 0.10, 0.12, 2.1, 6, hideX + hxOff, -0.25, hideZ + hzOff);
    }
  }
  addColoredBox(bridgeParts, '#7a5832', 3.2, 2.4, 2.8, hideX, 1.8, hideZ);
  const hideRoof = new THREE.ConeGeometry(2.6, 1.35, 4);
  hideRoof.rotateY(Math.PI * 0.25);
  hideRoof.translate(hideX, 3.65, hideZ);
  pavThatchParts.push(hideRoof);
  for (let m = 0; m < 8; m++) {
    const mx = cx - 32 + m * 9.0;
    addColoredCylinder(bridgeParts, '#b89852', 0.04, 0.05, 1.65, 5, mx, 0.45, channelZ(mx) + 2.6);
  }
  // Arched Bamboo Entrance Gate & Readable "RỪNG TRÀM TRÀ SƯ" Plaque at East Entry
  const gateX = bridgeStartX + 1.5;
  const gateZ = bridgeZ(bridgeStartX);
  for (const sz of [-1.45, 1.45]) {
    addColoredCylinder(bridgeParts, '#b89852', 0.12, 0.14, 4.4, 6, gateX, 2.2, gateZ + sz);
  }
  const gateRoof = new THREE.ConeGeometry(2.45, 1.15, 4);
  gateRoof.rotateY(Math.PI * 0.25);
  gateRoof.translate(gateX, 4.65, gateZ);
  pavThatchParts.push(gateRoof);
  const traSuSign = createSignagePlaqueMesh(
    { text: 'RỪNG TRÀM TRÀ SƯ', subText: 'CẦU TRE VẠN BƯỚC', width: 4.4, height: 0.9, style: 'market' },
    ctx
  );
  traSuSign.rotation.y = Math.PI * 0.5;
  traSuSign.position.set(gateX, 3.85, gateZ);
  group.add(traSuSign);

  // 3b. Iconic 23m-Tall Observation Tower (*Đài Quan Sát*) with X-Bracing Struts rising above Melaleuca canopy at (cx - 16, cz - 22)
  const obsX = cx - 16.0;
  const obsZ = cz - 22.0;
  const towerSteelParts: THREE.BufferGeometry[] = [];
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-2.4, 2.4]) {
      // Phase 1 Fix: Extended steel corner legs to h=21.6 (top 20.8m) so obsRoof at 20.6m seats flush with 0.0m air gap!
      addCyl(towerSteelParts, 0.14, 0.22, 21.6, 7, obsX + ox, 10.0, obsZ + oz);
    }
  }
  const braceDiag = Math.hypot(4.8, 4.0);
  const braceTilt = Math.atan2(4.8, 4.0);
  for (let tier = 0; tier < 5; tier++) {
    const ty = 3.2 + tier * 4.0;
    addBox(towerSteelParts, 5.1, 0.22, 5.1, obsX, ty, obsZ);
    // Crossed diagonal steel X-bracing struts on all 4 bay faces!
    const bayMidY = ty - 2.0;
    for (const side of [-2.4, 2.4]) {
      for (const diagSign of [-1, 1]) {
        addCyl(towerSteelParts, 0.055, 0.055, braceDiag, 5, obsX, bayMidY, obsZ + side, 0, 0, diagSign * braceTilt);
        addCyl(towerSteelParts, 0.055, 0.055, braceDiag, 5, obsX + side, bayMidY, obsZ, 0, diagSign * braceTilt, 0);
      }
    }
    if (tier === 4) {
      // [122][137] Top observation deck + safety rails + brass binoculars + ground rest benches at y = 19.2m
      for (const s of [-2.5, 2.5]) {
        addBox(towerSteelParts, 5.2, 0.12, 0.12, obsX, ty + 1.15, obsZ + s);
        addBox(towerSteelParts, 0.12, 0.12, 5.2, obsX + s, ty + 1.15, obsZ);
      }
      addCyl(towerSteelParts, 0.85, 0.95, 19.2, 8, obsX, 9.4, obsZ); // central spiral staircase core
      addCyl(towerSteelParts, 0.06, 0.08, 1.25, 6, obsX + 1.8, ty + 0.65, obsZ + 1.8);
      addBox(towerSteelParts, 0.22, 0.14, 0.36, obsX + 1.8, ty + 1.32, obsZ + 1.8);
      addBox(towerSteelParts, 2.0, 0.45, 0.55, obsX - 1.2, 0.45, obsZ + 2.8);
    }
  }
  // FIX TS-04: Eco-park green corrugated steel hipped roof (flat non-pagoda eaves, #2e573e)
  const obsRoof = createVietnameseCurvedRoofGeometry(6.8, 6.8, 0.6, 0.6, 2.2, 0.02);
  obsRoof.translate(obsX, 20.6, obsZ);
  const obsRoofMat = new THREE.MeshStandardMaterial({ color: '#2e573e', roughness: 0.46, metalness: 0.38 });
  const obsTowerMat = new THREE.MeshStandardMaterial({ color: '#465866', metalness: 0.65, roughness: 0.38 });
  ctx.extraMaterials.push(obsRoofMat, obsTowerMat);
  group.add(
    new THREE.Mesh(mergeNormalized(towerSteelParts), obsTowerMat),
    new THREE.Mesh(obsRoof, obsRoofMat)
  );

  // FIX TS-03: Apply woven bamboo PBR texture to Cầu Tre Vạn Bước & fibrous thatch to rest pavilions!
  const bridgeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: ctx.pbr.bambooWeave?.map,
    normalMap: ctx.pbr.bambooWeave?.normalMap,
    roughnessMap: ctx.pbr.bambooWeave?.roughnessMap,
    roughness: 0.80,
    metalness: 0.04
  });
  ctx.extraMaterials.push(bridgeMat);
  group.add(
    makeMergedMesh('TraSuBambooFootbridge', bridgeParts, bridgeMat),
    makeMergedMesh('TraSuPavilionThatchRoofs', pavThatchParts, ctx.materials.thatchFiber ?? bridgeMat)
  );

  // 4. Dense Instanced 13–17m Tall Organic Melaleuca (*cây tràm*) Trunks & Crowns (openEnded 4-sided cylinders for high density within triangle budget!)
  const trunkParts: THREE.BufferGeometry[] = [];
  const lowerStem = new THREE.CylinderGeometry(0.16, 0.24, 2.8, 4, 1, true);
  lowerStem.translate(0, 1.4, 0);
  const midStem = new THREE.CylinderGeometry(0.13, 0.16, 5.4, 4, 1, true);
  midStem.rotateZ(0.065);
  midStem.translate(-0.18, 5.4, 0.06);
  const upperStem = new THREE.CylinderGeometry(0.09, 0.13, 5.8, 4, 1, true);
  upperStem.rotateZ(-0.07);
  upperStem.rotateX(0.04);
  upperStem.translate(-0.16, 10.7, 0.12);
  const forkA = new THREE.CylinderGeometry(0.06, 0.11, 5.2, 3, 1, true);
  forkA.rotateZ(0.29);
  forkA.translate(-0.82, 10.6, 0.25);
  const forkB = new THREE.CylinderGeometry(0.055, 0.105, 4.9, 3, 1, true);
  forkB.rotateZ(-0.26);
  forkB.rotateX(0.20);
  forkB.translate(0.58, 10.9, -0.32);
  trunkParts.push(lowerStem, midStem, upperStem, forkA, forkB);

  const trunkGeo = mergeNormalized(trunkParts);
  // FIX TS-01: Authentic mossy grey-brown Melaleuca paperbark gradient (#242d1b wet base -> #696448 moss-bark -> #8f8872 weathered upper, NO bright birch-white!)
  const tPos = trunkGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const mossBaseCol = new THREE.Color('#242d1b');
  const midBarkCol = new THREE.Color('#5f623d');
  const paleBarkCol = new THREE.Color('#8f8872');
  const gradCol = new THREE.Color();
  for (let i = 0; i < tPos.count; i++) {
    const py = tPos.getY(i);
    if (py < 1.8) {
      gradCol.copy(mossBaseCol).lerp(midBarkCol, clampVal(py / 1.8));
    } else if (py < 4.5) {
      gradCol.copy(midBarkCol).lerp(paleBarkCol, clampVal((py - 1.8) / 2.7));
    } else {
      gradCol.copy(paleBarkCol);
    }
    tColors[i * 3] = gradCol.r;
    tColors[i * 3 + 1] = gradCol.g;
    tColors[i * 3 + 2] = gradCol.b;
  }
  trunkGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));

  const canopyParts: THREE.BufferGeometry[] = [];
  const cardOffsets: Array<[number, number, number, number]> = [
    [0, 13.0, 0, 5.6],
    [-1.15, 11.7, 0.55, 4.4],
    [1.15, 11.9, -0.55, 4.4]
  ];
  for (const [ox, oy, oz, sz] of cardOffsets) {
    for (let k = 0; k < 2; k++) {
      const card = new THREE.PlaneGeometry(sz, sz * 0.88);
      card.rotateY((k / 2) * Math.PI + 0.4);
      card.translate(ox, oy, oz);
      canopyParts.push(card);
    }
  }
  const canopyGeo = mergeNormalized(canopyParts);

  const melaleucaBarkMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: ctx.pbr.bark.normalMap,
    roughness: 0.90
  });

  const windUniforms = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: 2.0 }
  };
  ctx.foliageWindUniforms.push(windUniforms);

  const melaleucaLeafMat = new THREE.MeshStandardMaterial({
    color: '#3f8432',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.4,
    roughness: 0.74,
    side: THREE.DoubleSide
  });
  melaleucaLeafMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindSpeed = windUniforms.uWindSpeed;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uWindSpeed;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float swayH = clamp((position.y - 8.5) / 6.0, 0.0, 1.0);
         vec3 instOrigin = vec3(0.0);
         #ifdef USE_INSTANCING
         instOrigin = vec3(instanceMatrix[3].xyz);
         #endif
         float ph = dot(instOrigin.xz, vec2(0.14, 0.12)) - uTime * (uWindSpeed * 0.85);
         transformed.x += sin(ph) * 0.35 * swayH;
         transformed.z += cos(ph * 0.8) * 0.28 * swayH;`
      );
  };

  ctx.extraMaterials.push(melaleucaBarkMat, melaleucaLeafMat);

  // FIX TS-01: Dense immersive Trà Sư Melaleuca forest (480 closely spaced trees + narrower 3.8m intimate boat canal — ref 34, 100!)
  const maxTrees = 480;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, melaleucaBarkMat, maxTrees);
  trunkInst.name = 'TraSuMelaleucaTrunks';
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  trunkInst.frustumCulled = false;

  const canopyInst = new THREE.InstancedMesh(canopyGeo, melaleucaLeafMat, maxTrees);
  canopyInst.name = 'TraSuMelaleucaCanopies';
  canopyInst.castShadow = true;
  canopyInst.frustumCulled = false;

  const rand = mulberry32(92146);
  const dummy = new THREE.Matrix4();
  const col = new THREE.Color();
  let treeIdx = 0;
  // Record actual placed Melaleuca crown coordinates so ALL 20 egret nests anchor directly onto real tree crowns!
  const placedTreeCrowns: Array<{ wx: number; wz: number; crownY: number }> = [];

  for (let attempt = 0; attempt < 4800 && treeIdx < maxTrees; attempt++) {
    const rx = (rand() * 2 - 1) * 56.0;
    const rz = (rand() * 2 - 1) * 45.5;
    if (Math.hypot(rx / 56.0, rz / 45.5) > 0.96) continue;

    const wx = cx + rx;
    const wz = cz + rz;

    // Keep narrow 3.8m intimate boat canal, bamboo footbridge, pavilions, Observation Tower, Bird Hide, Lotus Pond & Arrival Clearings unobstructed (Phase 1 Fix!)
    if (Math.abs(wz - channelZ(wx)) < 3.8) continue;
    if (Math.abs(wz - bridgeZ(wx)) < 3.5) continue;
    if (Math.hypot(wx - obsX, wz - obsZ) < 6.5) continue;
    if (Math.hypot(wx - hideX, wz - hideZ) < 5.5) continue;
    if (Math.hypot(wx - (cx - 10.0), wz - (channelZ(cx - 10.0) + 4.2)) < 5.5) continue;
    if (Math.hypot(wx - (cx + 16.0), wz - (channelZ(cx + 16.0) - 7.5)) < 6.8) continue;
    if (Math.hypot(wx - (cx + 30.0), wz - (cz + 18.0)) < 6.0) continue;
    if (Math.hypot(wx - (gateX + 8.0), wz - gateZ) < 12.0) continue;
    if (rx > 16.0 && Math.abs(wz - channelZ(wx)) < 8.5) continue;

    const wy = ctx.getHeight(wx, wz);
    const baseY = Math.min(-0.1, wy - 0.2);
    const sc = 0.92 + rand() * 0.30; // ~13-17m tall!
    const syScale = sc * (0.94 + rand() * 0.22);
    const leanX = (rand() - 0.5) * 0.16;
    const leanZ = (rand() - 0.5) * 0.16;

    dummy.compose(
      new THREE.Vector3(wx, baseY, wz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(leanX, rand() * Math.PI * 2, leanZ)),
      new THREE.Vector3(sc, syScale, sc)
    );
    trunkInst.setMatrixAt(treeIdx, dummy);
    canopyInst.setMatrixAt(treeIdx, dummy);

    placedTreeCrowns.push({
      wx: wx + Math.sin(leanZ) * 12.2 * syScale,
      wz: wz - Math.sin(leanX) * 12.2 * syScale,
      crownY: baseY + 12.6 * syScale
    });

    col.setHSL(0.28 + (rand() - 0.5) * 0.04, 0.52, 0.38 + rand() * 0.14);
    canopyInst.setColorAt(treeIdx, col);
    treeIdx++;
  }

  trunkInst.count = treeIdx;
  canopyInst.count = treeIdx;
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;

  // [124][125][126][136] Floating Purple Water Hyacinth (*Lục Bình*), Blooming Lotus, Tall Reeds & Flying White Egrets
  const wildlifeParts: THREE.BufferGeometry[] = [];
  const randWild = mulberry32(99512);
  for (let i = 0; i < 36; i++) {
    const hx = cx + (randWild() - 0.5) * 92;
    const hz = channelZ(hx) + (randWild() > 0.5 ? 1 : -1) * (2.6 + randWild() * 2.0);
    addColoredSphere(wildlifeParts, '#3a8832', 0.42, 6, 5, hx, 0.08, hz, 1.2, 0.45, 1.2);
    addColoredSphere(wildlifeParts, '#9a5de8', 0.18, 6, 5, hx, 0.28, hz);
    if (i % 3 === 0) {
      addColoredCylinder(wildlifeParts, '#2d752a', 0.36, 0.36, 0.04, 7, hx + 0.8, 0.06, hz);
      addColoredSphere(wildlifeParts, '#ec6d94', 0.14, 5, 4, hx + 0.8, 0.16, hz);
    }
    if (i % 4 === 0) {
      addColoredCylinder(wildlifeParts, '#5c7c32', 0.03, 0.05, 1.45, 4, hx - 0.7, 0.72, hz);
    }
  }
  for (let fe = 0; fe < 6; fe++) {
    const fx = cx - 22 + fe * 9.0;
    const fz = cz - 8 + (fe % 2) * 14.0;
    const fy = 16.5 + (fe % 3) * 1.6;
    addColoredSphere(wildlifeParts, '#f8f8f4', 0.20, 6, 4, fx, fy, fz, 0.8, 0.6, 1.6);
    addColoredBox(wildlifeParts, '#f8f8f4', 1.45, 0.05, 0.32, fx, fy + 0.06, fz, 0.2);
  }
  const nestCount = Math.min(20, placedTreeCrowns.length);
  const nestStride = Math.max(1, Math.floor(placedTreeCrowns.length / Math.max(1, nestCount)));
  for (let e = 0; e < nestCount; e++) {
    const crown = placedTreeCrowns[(e * nestStride + 3) % placedTreeCrowns.length];
    const ex = crown.wx;
    const ez = crown.wz;
    const ey = crown.crownY;
    const eYaw = randWild() * Math.PI * 2;
    // Woven twig nest nestled directly inside real Melaleuca crown fork
    addColoredCylinder(wildlifeParts, '#6b4c28', 0.52, 0.34, 0.24, 8, ex, ey - 0.12, ez);
    // Perched white egret: sculpted oval body, slender S-neck, head & golden beak
    addColoredSphere(wildlifeParts, '#f8f8f4', 0.22, 7, 5, ex, ey + 0.16, ez, 0.85, 0.72, 1.45);
    addColoredCylinder(wildlifeParts, '#f8f8f4', 0.045, 0.06, 0.38, 6, ex + Math.sin(eYaw) * 0.16, ey + 0.40, ez + Math.cos(eYaw) * 0.16);
    addColoredSphere(wildlifeParts, '#f8f8f4', 0.085, 6, 5, ex + Math.sin(eYaw) * 0.18, ey + 0.60, ez + Math.cos(eYaw) * 0.18);
    addColoredCone(wildlifeParts, '#e09128', 0.045, 0.24, 5, ex + Math.sin(eYaw) * 0.34, ey + 0.58, ez + Math.cos(eYaw) * 0.34, eYaw, Math.PI * 0.48, 0);
  }
  const wildlifeMat =
    ctx.materialLib?.getOrCreateStandard({ vertexColors: true, roughness: 0.78, metalness: 0.04 }) ??
    ctx.materials.stone;
  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (321–340) — Low-Poly, castShadow=false
  // ==========================================================================
  const tsW2Bamboo: THREE.BufferGeometry[] = [];
  const tsW2Thatch: THREE.BufferGeometry[] = [];
  const tsW2Steel: THREE.BufferGeometry[] = [];
  const tsW2Wild: THREE.BufferGeometry[] = [];

  // [321] 3 Iconic Woven-Bamboo Tunnel Arches (Cổng Vòm Tre Vạn Bước) along 86m footbridge
  for (const ax of [cx - 28.0, cx, cx + 28.0]) {
    const az = bridgeZ(ax);
    const ay = 1.15 + 0.85 * Math.exp(-Math.pow(Math.abs(az - channelZ(ax)) / 5.5, 2.0));
    for (const side of [-1.15, 1.15]) {
      addColoredCylinder(tsW2Bamboo, '#c4a462', 0.08, 0.10, 2.9, 5, ax, ay + 1.45, az + side);
    }
    addColoredBox(tsW2Bamboo, '#d1b574', 0.22, 0.18, 2.6, ax, ay + 2.95, az);
    addColoredBox(tsW2Bamboo, '#b89852', 0.22, 0.14, 1.8, ax, ay + 3.22, az);
  }
  // [322][330] Floating Wooden Lotus-Viewing Dock (Bến Sen Trà Sư) with pilings extending up to handrail & Expanded Lotus Lagoon clusters
  const lotX = cx - 10.0;
  const lotZ = channelZ(lotX) + 4.2;
  addColoredBox(tsW2Bamboo, '#8f6b3e', 5.2, 0.20, 3.6, lotX, 0.72, lotZ);
  for (const ox of [-2.4, 2.4]) {
    addColoredCylinder(tsW2Bamboo, '#6a4c2d', 0.09, 0.11, 2.9, 5, lotX + ox, 0.25, lotZ + 1.6);
  }
  addColoredBox(tsW2Bamboo, '#c4a462', 5.2, 0.08, 0.08, lotX, 1.65, lotZ + 1.65);
  for (let l = 0; l < 6; l++) {
    const la = (l / 6) * Math.PI * 2;
    const lx = lotX + Math.cos(la) * 3.8;
    const lz = lotZ + 2.4 + Math.sin(la) * 2.2;
    addColoredCylinder(tsW2Wild, '#2d752a', 0.42, 0.42, 0.04, 6, lx, 0.06, lz);
    addColoredCone(tsW2Wild, l % 2 === 0 ? '#ee6e96' : '#f7f2ea', 0.16, 0.22, 5, lx, 0.18, lz);
  }
  // [323] Heart-shaped Bamboo Photo Frame on scenic bridge bend
  const pfX = cx + 8.0;
  const pfZ = bridgeZ(pfX) - 1.3;
  addColoredBox(tsW2Bamboo, '#d8b468', 2.2, 0.14, 0.14, pfX, 3.45, pfZ);
  addColoredBox(tsW2Bamboo, '#d8b468', 0.14, 2.2, 0.14, pfX - 1.05, 2.35, pfZ);
  addColoredBox(tsW2Bamboo, '#d8b468', 0.14, 2.2, 0.14, pfX + 1.05, 2.35, pfZ);
  // [324][325][335] Thatched Bến Xuồng Ticket & Waiting Pavilion, water-gauge marker & bamboo mooring cleats
  addColoredBox(tsW2Bamboo, '#9e743f', 2.2, 0.92, 1.1, pierTsX - 1.8, 1.38, pierTsZ - 0.6);
  const bqRoof = new THREE.ConeGeometry(3.4, 1.45, 4);
  bqRoof.rotateY(Math.PI * 0.25);
  bqRoof.translate(pierTsX, 3.45, pierTsZ - 0.4);
  tsW2Thatch.push(bqRoof);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW2Bamboo, '#8f6b3e', 0.08, 0.10, 2.6, 5, pierTsX + ox, 2.1, pierTsZ - 0.4);
  }
  addColoredBox(tsW2Wild, '#f2efe6', 0.14, 1.8, 0.14, pierTsX + 4.1, 0.9, pierTsZ + 1.2); // water gauge
  addColoredCylinder(tsW2Bamboo, '#c8a662', 0.18, 0.20, 0.18, 6, pierTsX - 2.6, 1.02, pierTsZ + 1.3); // rope coil
  // [326] Floating wooden duckweed-skimming maintenance raft moored near canal bend
  addColoredBox(tsW2Bamboo, '#7a5630', 2.4, 0.18, 3.6, cx - 22.0, 0.12, channelZ(cx - 22.0) - 2.4, 0.35);
  // [327][328] Observation Tower ground-level eco-park info boards, covered rest kiosk & intermediate deck benches
  addBox(tsW2Steel, 2.2, 1.4, 0.14, obsX + 2.6, 1.4, obsZ + 2.8);
  addBox(tsW2Steel, 1.8, 0.42, 0.48, obsX, 11.4, obsZ + 2.1);
  addBox(tsW2Steel, 1.2, 0.35, 0.12, obsX - 1.8, 19.8, obsZ - 2.45);
  // [329][332][336] Traditional fish-trap (Lờ/Lợp) display, perched wetland storks & bird-species boards at bird hide
  addColoredCylinder(tsW2Bamboo, '#c4a462', 0.22, 0.28, 1.15, 6, hideX + 2.4, 0.45, hideZ - 1.2, 0.4, Math.PI * 0.5, 0);
  addColoredBox(tsW2Bamboo, '#d8c598', 1.4, 0.72, 0.08, hideX, 2.1, hideZ - 1.45);
  for (let st = 0; st < 3; st++) {
    addColoredCylinder(tsW2Wild, '#f4f4ee', 0.10, 0.14, 0.55, 5, hideX - 2.6 - st * 1.1, 0.48, hideZ + 1.2);
  }
  // [331] Hanging bamboo lanterns & Nón Lá garland on East Entrance Gate
  for (const lz of [-0.9, 0.0, 0.9]) {
    addColoredCone(tsW2Bamboo, '#dec98a', 0.26, 0.16, 6, gateX, 3.35, gateZ + lz);
  }
  // [333][334][338] Melaleuca honey tasting eco-stall, raised timber walkway spur & grounded 4-post bamboo arrival pergola
  addColoredBox(tsW2Bamboo, '#9c723e', 2.4, 0.88, 1.2, gateX + 4.8, 0.52, gateZ - 2.8);
  addColoredCylinder(tsW2Wild, '#e8a822', 0.12, 0.12, 0.26, 5, gateX + 4.4, 1.10, gateZ - 2.8);
  addColoredBox(tsW2Bamboo, '#8f6b3e', 1.8, 0.16, 14.0, obsX + 4.5, 0.85, obsZ + 10.5, 0.42);
  addColoredBox(tsW2Bamboo, '#c4a462', 3.4, 0.12, 3.4, gateX + 4.8, 2.65, gateZ);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addColoredCylinder(tsW2Bamboo, '#8f6b3e', 0.07, 0.09, 2.85, 5, gateX + 4.8 + ox, 1.22, gateZ + oz);
    }
  }
  // [337][339][340] Mossy fallen-log bridges, solar canal beacons & woven bamboo waste bins + rest stools
  addColoredCylinder(tsW2Bamboo, '#5c4228', 0.22, 0.26, 4.2, 5, cx + 12.0, 0.18, cz + 14.0, 0.6, Math.PI * 0.5, 0);
  for (const bxM of [cx + 34.0, cx + 42.0]) {
    addColoredCylinder(tsW2Wild, '#d83828', 0.12, 0.16, 1.2, 5, bxM, 0.55, channelZ(bxM) + 2.8);
  }
  for (const pavX of [cx - 18.0, cx + 18.0]) {
    const pavZ = bridgeZ(pavX);
    addColoredCylinder(tsW2Bamboo, '#8a6838', 0.22, 0.18, 0.52, 6, pavX + 1.5, 1.52, pavZ + 1.2);
    addColoredBox(tsW2Bamboo, '#9e743f', 0.45, 0.42, 0.45, pavX - 1.2, 1.48, pavZ + 1.0);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (695–720) — Low-Poly, castShadow=false
  // ==========================================================================
  const tsW3Bamboo: THREE.BufferGeometry[] = [];
  const tsW3Thatch: THREE.BufferGeometry[] = [];
  const tsW3Steel: THREE.BufferGeometry[] = [];
  const tsW3Wild: THREE.BufferGeometry[] = [];

  // [695][696][697] Observation Tower Timber Access Bridge on grounded stilts, 4 cardinal brass binoculars & apex finial
  const brStartX = cx - 12.0;
  const brStartZ = bridgeZ(brStartX);
  const brMidX = (obsX + brStartX) * 0.5;
  const brMidZ = (obsZ + brStartZ) * 0.5;
  const brLen = Math.hypot(obsX - brStartX, obsZ - brStartZ) + 0.6;
  const brYaw = Math.atan2(obsX - brStartX, obsZ - brStartZ);
  addColoredBox(tsW3Bamboo, '#9b7440', 1.65, 0.16, brLen, brMidX, 1.12, brMidZ, brYaw);
  for (let p = -2; p <= 2; p++) {
    const px = brMidX + Math.sin(brYaw) * p * (brLen * 0.2);
    const pz = brMidZ + Math.cos(brYaw) * p * (brLen * 0.2);
    addColoredCylinder(tsW3Bamboo, '#6e4e2a', 0.08, 0.10, 2.8, 5, px - Math.cos(brYaw) * 0.72, -0.2, pz + Math.sin(brYaw) * 0.72);
    addColoredCylinder(tsW3Bamboo, '#6e4e2a', 0.08, 0.10, 2.8, 5, px + Math.cos(brYaw) * 0.72, -0.2, pz - Math.sin(brYaw) * 0.72);
  }
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2;
    addBox(tsW3Steel, 0.22, 0.16, 0.42, obsX + Math.sin(ba) * 2.2, 20.4, obsZ + Math.cos(ba) * 2.2, ba);
  }
  addBox(tsW3Steel, 0.10, 1.85, 0.10, obsX, 23.65, obsZ); // flush lightning finial seated into obsRoof peak (22.8m)
  // [698][699] Expanded Water-Lily & Lotus Pond (Ao Súng & Sen) ringed by low-water timber boardwalk & purple/pink water-lilies
  const lpX = cx + 16.0;
  const lpZ = channelZ(lpX) - 7.5;
  for (let seg = 0; seg < 6; seg++) {
    const a = (seg / 6) * Math.PI * 2;
    const sxP = lpX + Math.cos(a) * 5.2;
    const szP = lpZ + Math.sin(a) * 4.2;
    addColoredBox(tsW3Bamboo, '#8e683a', 3.4, 0.16, 1.2, sxP, 0.65, szP, -a + Math.PI * 0.5);
    addColoredCylinder(tsW3Bamboo, '#6a4b2a', 0.08, 0.10, 2.2, 5, sxP, -0.4, szP);
    // Floating purple/pink water-lily pads & blossoms inside pond
    addColoredCylinder(tsW3Wild, '#2a7228', 0.46, 0.46, 0.04, 6, lpX + Math.cos(a) * 2.6, 0.05, lpZ + Math.sin(a) * 2.1);
    addColoredCone(tsW3Wild, seg % 2 === 0 ? '#d84e9a' : '#f4eef2', 0.16, 0.24, 5, lpX + Math.cos(a) * 2.6, 0.18, lpZ + Math.sin(a) * 2.1);
  }
  // [700][701] 12 Elevated Melaleuca Canopy Bird Nests (Tổ Cò Trắng) anchored directly onto placed Melaleuca tree crowns!
  for (let n = 0; n < 12; n++) {
    const cr = placedTreeCrowns[(n * 19 + 7) % Math.max(1, placedTreeCrowns.length)];
    if (!cr) continue;
    addColoredCylinder(tsW3Bamboo, '#6b4d2a', 0.45, 0.28, 0.22, 6, cr.wx, cr.crownY - 0.12, cr.wz); // woven twig nest bowl
    addColoredCylinder(tsW3Wild, '#f6f6f0', 0.09, 0.14, 0.48, 5, cr.wx, cr.crownY + 0.22, cr.wz); // perched white egret
  }
  // [702][703][704] Mid-span hexagonal resting deck on Cầu Tre (Phase 1 Fix: shifted to cx + 33.0 clear of Core Rest Pavilion #1!), 2 additional woven-rattan tunnel arches & eco-plaques
  const midX = cx + 33.0;
  const midZ = bridgeZ(midX);
  addColoredCylinder(tsW3Bamboo, '#96703d', 2.4, 2.4, 0.22, 6, midX, 1.35, midZ);
  for (let k = 0; k < 6; k++) {
    const ka = (k / 6) * Math.PI * 2;
    addColoredCylinder(tsW3Bamboo, '#75532c', 0.07, 0.09, 4.6, 5, midX + Math.cos(ka) * 2.1, 1.4, midZ + Math.sin(ka) * 2.1);
  }
  const midRoof = new THREE.ConeGeometry(2.8, 1.35, 6);
  midRoof.translate(midX, 4.35, midZ);
  tsW3Thatch.push(midRoof);
  for (const ax of [cx - 36.0, cx - 6.0]) {
    const az = bridgeZ(ax);
    addColoredCylinder(tsW3Bamboo, '#c8a662', 0.07, 0.09, 2.9, 5, ax, 2.5, az - 1.15);
    addColoredCylinder(tsW3Bamboo, '#c8a662', 0.07, 0.09, 2.9, 5, ax, 2.5, az + 1.15);
    addColoredBox(tsW3Bamboo, '#d4b46e', 0.20, 0.16, 2.5, ax, 3.95, az);
  }
  // [705] Pigeon House (Nhà Bồ Câu Trà Sư) tiered wooden dovecote pavilion on grounded stilts near East entrance
  const pgX = gateX + 8.5;
  const pgZ = gateZ + 4.5;
  addColoredCylinder(tsW3Bamboo, '#7a5830', 0.14, 0.18, 3.2, 6, pgX, 1.4, pgZ);
  addColoredBox(tsW3Wild, '#f4f0e4', 1.65, 1.35, 1.65, pgX, 3.55, pgZ);
  const pgRoof = new THREE.ConeGeometry(1.55, 0.95, 4);
  pgRoof.rotateY(Math.PI * 0.25);
  pgRoof.translate(pgX, 4.68, pgZ);
  tsW3Thatch.push(pgRoof);
  // [706–720] Tắc Ráng engine-boat shelter, oar rack, Lotus Tea floating kiosk, 2 hand-paddled sampans, honey beehives, sluice gate, duckweed boom, arrival totem, essential-oil stall & picnic gazebo
  // Tắc Ráng boat shelter at Bến Xuồng
  for (const ox of [-3.2, 3.2]) {
    addColoredCylinder(tsW3Bamboo, '#6e4e2a', 0.10, 0.12, 4.2, 5, pierTsX + ox, 1.1, pierTsZ + 3.4);
  }
  addColoredBox(tsW3Bamboo, '#8e683a', 6.8, 0.16, 3.2, pierTsX, 3.15, pierTsZ + 3.4);
  // Floating Lotus Tea kiosk beside Bến Sen
  addColoredBox(tsW3Bamboo, '#8a6438', 3.4, 0.26, 2.6, lotX + 4.8, 0.16, lotZ);
  addColoredBox(tsW3Bamboo, '#c4a462', 3.2, 0.14, 2.4, lotX + 4.8, 2.15, lotZ);
  for (const ox of [-1.4, 1.4]) {
    addColoredCylinder(tsW3Bamboo, '#70502c', 0.05, 0.06, 2.0, 5, lotX + 4.8 + ox, 1.15, lotZ);
  }
  // 2 Additional Hand-Paddled Xuồng Ba Lá tourist sampans along duckweed canal
  for (const [sx, syaw] of [[cx - 4.0, 0.22], [cx + 24.0, -0.30]]) {
    const sz = channelZ(sx);
    addColoredBox(tsW3Bamboo, '#7a5228', 1.15, 0.36, 4.2, sx, 0.16, sz, syaw);
    addColoredCone(tsW3Wild, '#e8a828', 0.95, 0.35, 6, sx, 1.65, sz);
    addColoredCylinder(tsW3Bamboo, '#6a4822', 0.03, 0.04, 1.45, 5, sx, 0.85, sz);
  }
  // Melaleuca honey wooden beehive boxes & essential-oil distillation stall near East Gate
  for (let bh = 0; bh < 3; bh++) {
    addColoredBox(tsW3Bamboo, '#b88e48', 0.65, 0.55, 0.52, gateX + 6.5 + bh * 0.95, 0.68, gateZ - 4.2);
  }
  // Wetland timber water-level sluice gate
  addColoredBox(tsW3Bamboo, '#6e4e2a', 0.24, 2.4, 3.2, cx + 32.0, 0.9, channelZ(cx + 32.0) - 4.2);
  // Eco-Park Picnic Gazebo on grounded stilts at arrival clearing
  const pzX = gateX + 9.2;
  const pzZ = gateZ - 6.8;
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW3Bamboo, '#7a5830', 0.08, 0.10, 2.8, 5, pzX + ox, 1.25, pzZ + oz);
    }
  }
  const gzRoof = new THREE.ConeGeometry(2.8, 1.25, 4);
  gzRoof.rotateY(Math.PI * 0.25);
  gzRoof.translate(pzX, 3.25, pzZ);
  tsW3Thatch.push(gzRoof);
  addColoredBox(tsW3Bamboo, '#96703d', 1.8, 0.72, 0.95, pzX, 0.36, pzZ);

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1095–1120) — Low-Poly, castShadow=false
  // ==========================================================================
  const tsW4Bamboo: THREE.BufferGeometry[] = [];
  const tsW4Thatch: THREE.BufferGeometry[] = [];
  const tsW4Steel: THREE.BufferGeometry[] = [];
  const tsW4Wild: THREE.BufferGeometry[] = [];

  // [1095] Trà Sư Eco-Tourism Reception Pier & Ticket House at far East arrival clearing (gateX + 14.5, gateZ + 1.5)
  const rcX = gateX + 14.5;
  const rcZ = gateZ + 1.5;
  addColoredBox(tsW4Bamboo, '#8f6b3e', 6.4, 0.22, 5.2, rcX, 0.85, rcZ);
  for (const ox of [-2.8, 2.8]) {
    for (const oz of [-2.2, 2.2]) {
      addColoredCylinder(tsW4Bamboo, '#6a4c2d', 0.09, 0.11, 4.4, 5, rcX + ox, 1.45, rcZ + oz);
    }
  }
  const rcR = createHippedRoofGeometry(7.2, 6.0, 2.2, 0.5, 1.45);
  rcR.translate(rcX, 3.60, rcZ);
  tsW4Thatch.push(rcR);
  addColoredBox(tsW4Bamboo, '#9e743f', 2.4, 0.92, 1.0, rcX, 1.42, rcZ);
  // [1096] Cầu Tre Western Terminus Viewing Gazebo (cx - 43, bridgeZ(cx - 43))
  const wtTsX = cx - 43.0;
  const wtTsZ = bridgeZ(wtTsX);
  addColoredCylinder(tsW4Bamboo, '#c4a462', 2.6, 2.6, 0.20, 6, wtTsX, 1.15, wtTsZ);
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    addColoredCylinder(tsW4Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 5, wtTsX + Math.cos(a) * 2.2, 1.15, wtTsZ + Math.sin(a) * 2.2);
  }
  const wtTsR = new THREE.ConeGeometry(3.2, 1.55, 6);
  wtTsR.translate(wtTsX, 4.02, wtTsZ);
  tsW4Thatch.push(wtTsR);
  // [1097] Wetland Wildlife Research Floating Station (cx + 30, cz + 18) & [1098] Melaleuca Essential-Oil Distillery Hut (gateX + 13.5, gateZ - 8.5)
  const rsX = cx + 30.0;
  const rsZ = cz + 18.0;
  addColoredBox(tsW4Bamboo, '#7a5832', 5.8, 0.28, 4.6, rsX, 0.18, rsZ);
  addColoredBox(tsW4Bamboo, '#9c7442', 4.2, 2.2, 3.2, rsX, 1.42, rsZ);
  addBox(tsW4Steel, 4.8, 0.18, 3.8, rsX, 2.58, rsZ); // flush solar roof
  const dsX = gateX + 13.5;
  const dsZ = gateZ - 8.5;
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addColoredCylinder(tsW4Bamboo, '#7a5830', 0.08, 0.10, 2.8, 5, dsX + ox, 1.25, dsZ + oz);
    }
  }
  const dsR = createHippedRoofGeometry(4.4, 3.6, 1.0, 0.4, 1.15);
  dsR.translate(dsX, 2.60, dsZ);
  tsW4Thatch.push(dsR);
  addColoredCylinder(tsW4Wild, '#b8682c', 0.48, 0.52, 1.1, 6, dsX, 0.55, dsZ); // copper essential-oil still
  // [1099–1120] Lotus-Seed Harvest Sampans, Heron Perches, Directional Totems, Vó Kéo Cá Lift-Net, Bicycle Rack & West Canal Marker Arch
  addColoredBox(tsW4Bamboo, '#7a5228', 1.1, 0.34, 4.0, lpX - 4.5, 0.16, lpZ - 4.5, 0.42);
  for (let hp = 0; hp < 6; hp++) {
    const hpx = cx - 26.0 + hp * 11.0;
    const hpz = cz + (hp % 2 === 0 ? 15.0 : -15.0);
    addColoredCylinder(tsW4Bamboo, '#6e4e2a', 0.05, 0.07, 2.4, 5, hpx, 0.85, hpz);
    addColoredCylinder(tsW4Wild, '#f8f8f4', 0.08, 0.12, 0.45, 5, hpx, 2.25, hpz);
  }
  // Traditional Mekong Vó Kéo Cá lift-net frame & West canal bamboo marker arch
  addColoredCylinder(tsW4Bamboo, '#b89852', 0.05, 0.06, 3.4, 5, cx - 28.0, 1.5, channelZ(cx - 28.0) + 4.2, 0, 0.35, 0);
  addColoredBox(tsW4Bamboo, '#c4a462', 2.6, 0.06, 2.6, cx - 28.0, 0.85, channelZ(cx - 28.0) + 2.8);
  const waX = cx - 42.0;
  const waZ = channelZ(waX);
  addColoredCylinder(tsW4Bamboo, '#b89852', 0.10, 0.12, 4.2, 5, waX, 1.8, waZ - 3.6);
  addColoredCylinder(tsW4Bamboo, '#b89852', 0.10, 0.12, 4.2, 5, waX, 1.8, waZ + 3.6);
  addColoredBox(tsW4Bamboo, '#d1b574', 0.24, 0.45, 7.6, waX, 3.95, waZ);

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1495–1520) — Low-Poly, castShadow=false
  // ==========================================================================
  const tsW5Bamboo: THREE.BufferGeometry[] = [];
  const tsW5Thatch: THREE.BufferGeometry[] = [];
  const tsW5Steel: THREE.BufferGeometry[] = [];
  const tsW5Wild: THREE.BufferGeometry[] = [];

  // [1495][1496] Secondary Curved Bamboo Wetland Footbridge Spur (cx - 10..+8, cz + 22) & Floating Chòi Sen Lotus-Tea Pavilion (cx - 12, cz + 22)
  addColoredBox(tsW5Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz + 22.0);
  for (let bp = -9; bp <= 9; bp += 6) {
    addColoredCylinder(tsW5Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 5, cx + bp, 0.0, cz + 22.0);
  }
  const csX = cx - 12.0;
  const csZ = cz + 22.0;
  addColoredCylinder(tsW5Bamboo, '#c4a462', 2.8, 2.8, 0.20, 6, csX, 1.15, csZ);
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    addColoredCylinder(tsW5Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 5, csX + Math.cos(a) * 2.3, 1.15, csZ + Math.sin(a) * 2.3);
  }
  const csR = new THREE.ConeGeometry(3.4, 1.60, 6);
  csR.translate(csX, 4.02, csZ);
  tsW5Thatch.push(csR);
  addColoredBox(tsW5Bamboo, '#9e743f', 1.4, 0.65, 1.4, csX, 1.55, csZ); // lotus tea table
  // [1497][1498] Elevated Bird-Watching Hide #2 (cx - 34, cz - 14) + Access Walkway Spur
  const bh2X = cx - 34.0;
  const bh2Z = cz - 14.0;
  addColoredBox(tsW5Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh2X, 2.6, bh2Z);
  addColoredBox(tsW5Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh2X, 3.45, bh2Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW5Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 5, bh2X + ox, 1.9, bh2Z + oz);
    }
  }
  const bh2R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh2R.translate(bh2X, 5.05, bh2Z);
  tsW5Thatch.push(bh2R);
  addColoredBox(tsW5Bamboo, '#b89852', 4.6, 0.16, 1.4, cx - 30.0, 1.85, cz - 12.0, 0, 0.25, 0);
  // [1499][1500][1501] Melaleuca Beekeeping Apiary Shed (gateX + 8.5, gateZ - 13.5) & Sampan Maintenance Slipway (pierTsX - 8.5, pierTsZ - 2)
  for (const [hx, hz] of [[gateX + 8.5, gateZ - 13.5], [pierTsX - 8.5, pierTsZ - 2.0], [gateX + 12.0, gateZ + 9.5]]) {
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addColoredCylinder(tsW5Bamboo, '#7a5830', 0.08, 0.10, 3.0, 5, hx + ox, 1.35, hz + oz);
      }
    }
    const hR = createHippedRoofGeometry(4.4, 3.6, 1.2, 0.4, 1.15);
    hR.translate(hx, 2.75, hz);
    tsW5Thatch.push(hR);
  }
  for (let hv = 0; hv < 4; hv++) {
    addColoredBox(tsW5Bamboo, '#d4b462', 0.58, 0.65, 0.58, gateX + 7.2 + hv * 0.85, 0.35, gateZ - 13.5); // beehive boxes
  }
  addColoredBox(tsW5Bamboo, '#7a5228', 1.1, 0.34, 4.0, pierTsX - 8.5, 0.58, pierTsZ - 2.0, 0.12); // overturned sampan
  // [1502–1520] Stork Nesting Platforms, Water-Lily Clusters, Reception Sampans, Mid-Span Rest Alcove & Solar Lantern Posts
  for (let sp = 0; sp < 6; sp++) {
    const spx = cx - 28.0 + sp * 12.0;
    const spz = cz + (sp % 2 === 0 ? 24.0 : -22.0);
    addColoredCylinder(tsW5Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 5, spx, 1.35, spz);
    addColoredCylinder(tsW5Bamboo, '#b89852', 0.65, 0.55, 0.14, 6, spx, 3.08, spz);
    addColoredCylinder(tsW5Wild, '#f8f8f4', 0.10, 0.14, 0.42, 5, spx, 3.35, spz);
  }
  for (let sb = 0; sb < 3; sb++) {
    addColoredBox(tsW5Bamboo, '#7a5228', 1.05, 0.32, 3.8, gateX + 12.5 + sb * 2.0, 0.16, gateZ + 5.8); // eco-tour sampans
  }
  for (let wl = 0; wl < 4; wl++) {
    addColoredCylinder(tsW5Wild, wl % 2 === 0 ? '#e8588c' : '#3a8c3c', 0.45, 0.45, 0.12, 6, csX - 3.2 + wl * 2.2, 0.10, csZ + 3.8);
  }
  addBox(tsW5Steel, 0.08, 2.8, 0.08, cx + 33.8, 2.6, cz + 18.0); // research solar weather mast

  // ==========================================================================
  // WAVE 6 REAL-PHOTO VISUAL QC UPGRADES (1895–1920) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const tsW6Bamboo: THREE.BufferGeometry[] = [];
  const tsW6Thatch: THREE.BufferGeometry[] = [];
  const tsW6Steel: THREE.BufferGeometry[] = [];
  const tsW6Wild: THREE.BufferGeometry[] = [];

  // [1895][1896] Northern Curved Bamboo Footbridge Spur (cx - 10..+8, cz - 24) & Floating Chòi Tràm Honey Pavilion (cx + 12, cz - 24)
  addColoredBox(tsW6Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz - 24.0);
  for (let bp = -9; bp <= 9; bp += 6) {
    addColoredCylinder(tsW6Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, cx + bp, 0.0, cz - 24.0);
  }
  const ctX = cx + 12.0;
  const ctZ = cz - 24.0;
  addColoredCylinder(tsW6Bamboo, '#c4a462', 2.8, 2.8, 0.20, 5, ctX, 1.15, ctZ);
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    addColoredCylinder(tsW6Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 4, ctX + Math.cos(a) * 2.3, 1.15, ctZ + Math.sin(a) * 2.3);
  }
  const ctR = new THREE.ConeGeometry(3.4, 1.60, 5);
  ctR.translate(ctX, 4.02, ctZ);
  tsW6Thatch.push(ctR);
  addColoredBox(tsW6Bamboo, '#9e743f', 1.4, 0.65, 1.4, ctX, 1.55, ctZ); // honey tasting table
  // [1897][1898] Elevated Bird-Watching Hide #3 (cx + 36, cz - 14) + Access Walkway Spur
  const bh3X = cx + 36.0;
  const bh3Z = cz - 14.0;
  addColoredBox(tsW6Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh3X, 2.6, bh3Z);
  addColoredBox(tsW6Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh3X, 3.45, bh3Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW6Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 4, bh3X + ox, 1.9, bh3Z + oz);
    }
  }
  const bh3R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh3R.translate(bh3X, 5.05, bh3Z);
  tsW6Thatch.push(bh3R);
  addColoredBox(tsW6Bamboo, '#b89852', 4.6, 0.16, 1.4, cx + 31.5, 1.85, cz - 12.0, 0, -0.25, 0);
  // [1899–1901] Eco-Tourism Kayak & Rowing Dock (gateX + 18, gateZ + 10), 2 Sampans & Melaleuca Nursery Seedling Beds (gateX + 4, gateZ - 16)
  addColoredBox(tsW6Bamboo, '#9e743f', 5.2, 0.22, 3.8, gateX + 18.0, 0.85, gateZ + 10.0);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW6Bamboo, '#6a4c2d', 0.10, 0.12, 2.8, 4, gateX + 18.0 + ox, -0.35, gateZ + 10.0);
  }
  for (const sx of [gateX + 16.5, gateX + 19.5]) {
    addColoredBox(tsW6Bamboo, '#7a5228', 1.05, 0.32, 3.8, sx, 0.16, gateZ + 12.5); // moored rowing sampans
  }
  addColoredBox(tsW6Bamboo, '#8f6b3e', 4.8, 0.42, 2.8, gateX + 4.0, 0.42, gateZ - 16.0); // nursery bed frame
  addColoredBox(tsW6Wild, '#2f7a2e', 4.2, 0.38, 2.2, gateX + 4.0, 0.82, gateZ - 16.0); // young Melaleuca saplings
  // [1902–1920] 4 Stork Nesting Poles, Lotus Beds, Research Skiff, Bến Xuồng Life-Jacket Booth & Wetland Lanterns
  for (let sp = 0; sp < 4; sp++) {
    const spx = cx - 26.0 + sp * 18.0;
    const spz = cz + (sp % 2 === 0 ? 26.0 : -26.0);
    addColoredCylinder(tsW6Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 4, spx, 1.35, spz);
    addColoredCylinder(tsW6Bamboo, '#b89852', 0.62, 0.52, 0.14, 5, spx, 3.08, spz);
    addColoredCylinder(tsW6Wild, '#f8f8f4', 0.10, 0.14, 0.42, 4, spx, 3.35, spz);
  }
  for (let wl = 0; wl < 4; wl++) {
    addColoredCylinder(tsW6Wild, wl % 2 === 0 ? '#e8588c' : '#3a8c3c', 0.45, 0.45, 0.12, 5, ctX - 3.2 + wl * 2.2, 0.10, ctZ - 3.8);
  }
  addColoredBox(tsW6Bamboo, '#7a5228', 1.1, 0.34, 3.8, cx + 37.5, 0.16, cz + 18.0); // research water-sampling skiff
  addColoredBox(tsW6Bamboo, '#8f6b3e', 2.4, 2.0, 2.0, pierTsX + 6.5, 1.0, pierTsZ + 2.5); // life-jacket booth
  addBox(tsW6Steel, 0.14, 2.4, 0.14, cx - 4.0, 1.2, cz - 22.5); // KM 02 marker post

  // ==========================================================================
  // WAVE 7 REAL-PHOTO VISUAL QC UPGRADES (2295–2320) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const tsW7Bamboo: THREE.BufferGeometry[] = [];
  const tsW7Thatch: THREE.BufferGeometry[] = [];
  const tsW7Steel: THREE.BufferGeometry[] = [];
  const tsW7Wild: THREE.BufferGeometry[] = [];

  // [2295][2296] Southern Curved Bamboo Footbridge Spur (cx - 10..+8, cz + 26) & Floating Chòi Chim Pavilion (cx - 14, cz + 26)
  addColoredBox(tsW7Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz + 26.0);
  for (let bp = -9; bp <= 9; bp += 6) {
    addColoredCylinder(tsW7Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, cx + bp, 0.0, cz + 26.0);
  }
  const ccTsX = cx - 14.0;
  const ccTsZ = cz + 26.0;
  addColoredCylinder(tsW7Bamboo, '#c4a462', 2.8, 2.8, 0.20, 5, ccTsX, 1.15, ccTsZ);
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    addColoredCylinder(tsW7Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 4, ccTsX + Math.cos(a) * 2.3, 1.15, ccTsZ + Math.sin(a) * 2.3);
  }
  const ccTsR = new THREE.ConeGeometry(3.4, 1.60, 5);
  ccTsR.translate(ccTsX, 4.02, ccTsZ);
  tsW7Thatch.push(ccTsR);
  addColoredBox(tsW7Bamboo, '#9e743f', 1.8, 0.46, 0.60, ccTsX, 1.48, ccTsZ);
  // [2297][2298] Elevated Bird-Watching Hide #4 (cx - 36, cz - 14) + Access Walkway Spur
  const bh4X = cx - 36.0;
  const bh4Z = cz - 14.0;
  addColoredBox(tsW7Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh4X, 2.6, bh4Z);
  addColoredBox(tsW7Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh4X, 3.45, bh4Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW7Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 4, bh4X + ox, 1.9, bh4Z + oz);
    }
  }
  const bh4R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh4R.translate(bh4X, 5.05, bh4Z);
  tsW7Thatch.push(bh4R);
  addColoredBox(tsW7Bamboo, '#b89852', 4.6, 0.16, 1.4, cx - 31.5, 1.85, cz - 12.0, 0, 0.25, 0);
  // [2299–2301] Electric-Boat Charging Dock (gateX + 24, gateZ + 4), 2 Sampans & Melaleuca Honey Kiosk (gateX - 6, gateZ - 16)
  addColoredBox(tsW7Bamboo, '#9e743f', 5.2, 0.22, 3.8, gateX + 24.0, 0.85, gateZ + 4.0);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW7Bamboo, '#6a4c2d', 0.10, 0.12, 2.8, 4, gateX + 24.0 + ox, -0.35, gateZ + 4.0);
  }
  for (const sx of [gateX + 22.5, gateX + 25.5]) {
    addColoredBox(tsW7Bamboo, '#7a5228', 1.05, 0.32, 3.8, sx, 0.16, gateZ + 6.5);
  }
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addColoredCylinder(tsW7Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, gateX - 6.0 + ox, 1.25, gateZ - 16.0 + oz);
    }
  }
  const hkTsR = createHippedRoofGeometry(4.4, 3.6, 1.0, 0.4, 1.15);
  hkTsR.translate(gateX - 6.0, 2.60, gateZ - 16.0);
  tsW7Thatch.push(hkTsR);
  addColoredBox(tsW7Bamboo, '#8f6b3e', 4.8, 0.42, 2.8, gateX + 10.0, 0.42, gateZ - 16.0); // Nursery bed #2
  addColoredBox(tsW7Wild, '#2f7a2e', 4.2, 0.38, 2.2, gateX + 10.0, 0.82, gateZ - 16.0);
  // [2302–2320] 4 Egret Nesting Poles, Water-Lily Beds, Marsh Blind #2 & KM 03 Marker Post
  for (let sp = 0; sp < 4; sp++) {
    const spx = cx - 24.0 + sp * 16.0;
    const spz = cz + (sp % 2 === 0 ? 32.0 : -32.0);
    addColoredCylinder(tsW7Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 4, spx, 1.35, spz);
    addColoredCylinder(tsW7Bamboo, '#b89852', 0.62, 0.52, 0.14, 5, spx, 3.08, spz);
    addColoredCylinder(tsW7Wild, '#f8f8f4', 0.10, 0.14, 0.42, 4, spx, 3.35, spz);
  }
  for (let wl = 0; wl < 4; wl++) {
    addColoredCylinder(tsW7Wild, wl % 2 === 0 ? '#e8588c' : '#f4f4ee', 0.45, 0.45, 0.12, 5, ccTsX - 3.2 + wl * 2.2, 0.10, ccTsZ + 3.8);
  }
  addColoredBox(tsW7Bamboo, '#7a5228', 2.4, 1.8, 2.0, cx + 26.0, 0.90, cz + 22.0); // Marsh-bird blind #2
  addBox(tsW7Steel, 0.14, 2.4, 0.14, cx + 4.0, 1.2, cz + 24.5); // KM 03 marker post

  // ==========================================================================
  // WAVE 8 REAL-PHOTO VISUAL QC UPGRADES (2695–2720) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const tsW8Bamboo: THREE.BufferGeometry[] = [];
  const tsW8Thatch: THREE.BufferGeometry[] = [];
  const tsW8Steel: THREE.BufferGeometry[] = [];
  const tsW8Wild: THREE.BufferGeometry[] = [];

  // [2695][2696] Northern Curved Bamboo Footbridge Spur (cx - 10..+8, cz - 30) & Floating Chòi Sen Pavilion (cx + 18, cz + 26)
  addColoredBox(tsW8Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz - 30.0);
  for (let bp8 = -9; bp8 <= 9; bp8 += 6) {
    addColoredCylinder(tsW8Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, cx + bp8, 0.0, cz - 30.0);
  }
  const csTsX = cx + 18.0;
  const csTsZ = cz + 26.0;
  addColoredCylinder(tsW8Bamboo, '#c4a462', 2.8, 2.8, 0.20, 5, csTsX, 1.15, csTsZ);
  for (let p8 = 0; p8 < 5; p8++) {
    const a8 = (p8 / 5) * Math.PI * 2;
    addColoredCylinder(tsW8Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 4, csTsX + Math.cos(a8) * 2.3, 1.15, csTsZ + Math.sin(a8) * 2.3);
  }
  const csTsR = new THREE.ConeGeometry(3.4, 1.60, 5);
  csTsR.translate(csTsX, 4.02, csTsZ);
  tsW8Thatch.push(csTsR);
  addColoredBox(tsW8Bamboo, '#9e743f', 1.8, 0.46, 0.60, csTsX, 1.48, csTsZ);
  // [2697][2698] Elevated Bird-Watching Hide #5 (cx + 38, cz - 14) + Access Walkway Spur
  const bh5X = cx + 38.0;
  const bh5Z = cz - 14.0;
  addColoredBox(tsW8Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh5X, 2.6, bh5Z);
  addColoredBox(tsW8Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh5X, 3.45, bh5Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW8Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 4, bh5X + ox, 1.9, bh5Z + oz);
    }
  }
  const bh5R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh5R.translate(bh5X, 5.05, bh5Z);
  tsW8Thatch.push(bh5R);
  addColoredBox(tsW8Bamboo, '#b89852', 4.6, 0.16, 1.4, cx + 33.5, 1.85, cz - 12.0, 0, -0.25, 0);
  // [2699–2701] West Electric-Boat Dock #2 (gateX - 24, gateZ + 4), 2 Sampans & Herbal-Tea Kiosk (gateX + 6, gateZ - 16)
  addColoredBox(tsW8Bamboo, '#9e743f', 5.2, 0.22, 3.8, gateX - 24.0, 0.85, gateZ + 4.0);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW8Bamboo, '#6a4c2d', 0.10, 0.12, 2.8, 4, gateX - 24.0 + ox, -0.35, gateZ + 4.0);
  }
  for (const sx8 of [gateX - 25.5, gateX - 22.5]) {
    addColoredBox(tsW8Bamboo, '#7a5228', 1.05, 0.32, 3.8, sx8, 0.16, gateZ + 6.5);
  }
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addColoredCylinder(tsW8Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, gateX + 6.0 + ox, 1.25, gateZ - 16.0 + oz);
    }
  }
  const tkTsR = createHippedRoofGeometry(4.4, 3.6, 1.0, 0.4, 1.15);
  tkTsR.translate(gateX + 6.0, 2.60, gateZ - 16.0);
  tsW8Thatch.push(tkTsR);
  addColoredBox(tsW8Bamboo, '#8f6b3e', 4.8, 0.42, 2.8, gateX - 14.0, 0.42, gateZ - 16.0); // Nursery bed #3
  addColoredBox(tsW8Wild, '#2f7a2e', 4.2, 0.38, 2.2, gateX - 14.0, 0.82, gateZ - 16.0);
  // [2702–2720] 4 Egret Nesting Poles, Lotus Beds, Marsh Blind #3 & KM 04 Marker Post
  for (let sp8 = 0; sp8 < 4; sp8++) {
    const spx8 = cx - 28.0 + sp8 * 18.0;
    const spz8 = cz + (sp8 % 2 === 0 ? 36.0 : -36.0);
    addColoredCylinder(tsW8Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 4, spx8, 1.35, spz8);
    addColoredCylinder(tsW8Bamboo, '#b89852', 0.62, 0.52, 0.14, 5, spx8, 3.08, spz8);
    addColoredCylinder(tsW8Wild, '#f8f8f4', 0.10, 0.14, 0.42, 4, spx8, 3.35, spz8);
  }
  for (let wl8 = 0; wl8 < 4; wl8++) {
    addColoredCylinder(tsW8Wild, wl8 % 2 === 0 ? '#e8588c' : '#f4f4ee', 0.45, 0.45, 0.12, 5, csTsX - 3.2 + wl8 * 2.2, 0.10, csTsZ + 3.8);
  }
  addColoredBox(tsW8Bamboo, '#7a5228', 2.4, 1.8, 2.0, cx - 28.0, 0.90, cz + 22.0); // Marsh-bird blind #3
  addBox(tsW8Steel, 0.14, 2.4, 0.14, cx - 4.0, 1.2, cz - 28.5); // KM 04 marker post

  // ==========================================================================
  // WAVE 9 REAL-PHOTO VISUAL QC UPGRADES (3095–3120) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const tsW9Bamboo: THREE.BufferGeometry[] = [];
  const tsW9Thatch: THREE.BufferGeometry[] = [];
  const tsW9Steel: THREE.BufferGeometry[] = [];
  const tsW9Wild: THREE.BufferGeometry[] = [];

  // [3095][3096] Southern Outer Curved Bamboo Footbridge Spur (cx - 10..+8, cz + 36) & Floating Chòi Trà Sen Pavilion (cx - 18, cz + 28)
  addColoredBox(tsW9Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz + 36.0);
  for (let bp9 = -9; bp9 <= 9; bp9 += 6) {
    addColoredCylinder(tsW9Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, cx + bp9, 0.0, cz + 36.0);
  }
  const ctTsX = cx - 18.0;
  const ctTsZ = cz + 28.0;
  addColoredCylinder(tsW9Bamboo, '#c4a462', 2.8, 2.8, 0.20, 5, ctTsX, 1.15, ctTsZ);
  for (let p9 = 0; p9 < 5; p9++) {
    const a9 = (p9 / 5) * Math.PI * 2;
    addColoredCylinder(tsW9Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 4, ctTsX + Math.cos(a9) * 2.3, 1.15, ctTsZ + Math.sin(a9) * 2.3);
  }
  const ctTsR = new THREE.ConeGeometry(3.4, 1.60, 5);
  ctTsR.translate(ctTsX, 4.02, ctTsZ);
  tsW9Thatch.push(ctTsR);
  addColoredBox(tsW9Bamboo, '#9e743f', 1.8, 0.46, 0.60, ctTsX, 1.48, ctTsZ);
  // [3097][3098] Elevated Bird-Watching Hide #6 (cx - 38, cz - 14) + Access Walkway Spur
  const bh6X = cx - 38.0;
  const bh6Z = cz - 14.0;
  addColoredBox(tsW9Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh6X, 2.6, bh6Z);
  addColoredBox(tsW9Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh6X, 3.45, bh6Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW9Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 4, bh6X + ox, 1.9, bh6Z + oz);
    }
  }
  const bh6R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh6R.translate(bh6X, 5.05, bh6Z);
  tsW9Thatch.push(bh6R);
  addColoredBox(tsW9Bamboo, '#b89852', 4.6, 0.16, 1.4, cx - 33.5, 1.85, cz - 12.0, 0, 0.25, 0);
  // [3099–3101] East Electric-Boat Dock #3 (gateX + 24, gateZ + 4), 2 Sampans & Raw-Honey Kiosk (gateX - 6, gateZ - 16)
  addColoredBox(tsW9Bamboo, '#9e743f', 5.2, 0.22, 3.8, gateX + 24.0, 0.85, gateZ + 4.0);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW9Bamboo, '#6a4c2d', 0.10, 0.12, 2.8, 4, gateX + 24.0 + ox, -0.35, gateZ + 4.0);
  }
  for (const sx9 of [gateX + 22.5, gateX + 25.5]) {
    addColoredBox(tsW9Bamboo, '#7a5228', 1.05, 0.32, 3.8, sx9, 0.16, gateZ + 6.5);
  }
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addColoredCylinder(tsW9Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, gateX - 6.0 + ox, 1.25, gateZ - 16.0 + oz);
    }
  }
  const hk9TsR = createHippedRoofGeometry(4.4, 3.6, 1.0, 0.4, 1.15);
  hk9TsR.translate(gateX - 6.0, 2.60, gateZ - 16.0);
  tsW9Thatch.push(hk9TsR);
  addColoredBox(tsW9Bamboo, '#8f6b3e', 4.8, 0.42, 2.8, gateX + 14.0, 0.42, gateZ - 16.0); // Nursery bed #4
  addColoredBox(tsW9Wild, '#2f7a2e', 4.2, 0.38, 2.2, gateX + 14.0, 0.82, gateZ - 16.0);
  // [3102–3120] 4 Egret Nesting Poles, Lotus Beds, Marsh Blind #4, Fish Weir #3 & KM 05 Marker Post
  for (let sp9 = 0; sp9 < 4; sp9++) {
    const spx9 = cx - 32.0 + sp9 * 20.0;
    const spz9 = cz + (sp9 % 2 === 0 ? 40.0 : -40.0);
    addColoredCylinder(tsW9Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 4, spx9, 1.35, spz9);
    addColoredCylinder(tsW9Bamboo, '#b89852', 0.62, 0.52, 0.14, 5, spx9, 3.08, spz9);
    addColoredCylinder(tsW9Wild, '#f8f8f4', 0.10, 0.14, 0.42, 4, spx9, 3.35, spz9);
  }
  for (let wl9 = 0; wl9 < 4; wl9++) {
    addColoredCylinder(tsW9Wild, wl9 % 2 === 0 ? '#e8588c' : '#f4f4ee', 0.45, 0.45, 0.12, 5, ctTsX - 3.2 + wl9 * 2.2, 0.10, ctTsZ + 3.8);
  }
  addColoredBox(tsW9Bamboo, '#7a5228', 2.4, 1.8, 2.0, cx + 28.0, 0.90, cz + 22.0); // Marsh-bird blind #4
  addColoredBox(tsW9Bamboo, '#b89852', 0.18, 1.2, 6.4, cx - 40.0, 0.60, cz + 4.0); // Fish-weir fence #3
  addBox(tsW9Steel, 0.14, 2.4, 0.14, cx + 4.0, 1.2, cz + 34.5); // KM 05 marker post
  addBox(tsW9Steel, 0.12, 2.8, 0.12, cx + 34.0, 1.4, cz + 22.0); // Rainfall-gauge mast #3

  // ==========================================================================
  // WAVE 10 REAL-PHOTO VISUAL QC UPGRADES (3495–3520) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const tsW10Bamboo: THREE.BufferGeometry[] = [];
  const tsW10Thatch: THREE.BufferGeometry[] = [];
  const tsW10Steel: THREE.BufferGeometry[] = [];
  const tsW10Wild: THREE.BufferGeometry[] = [];

  // [3495][3496][3512][3513] Northern Outer Bamboo Footbridge Spur (cx - 1, cz - 36) & Floating Chòi Quan Sát Đầm Sen (cx + 22, cz + 28)
  addColoredBox(tsW10Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz - 36.0);
  for (let bp10 = -9; bp10 <= 9; bp10 += 6) {
    addColoredCylinder(tsW10Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, cx + bp10, 0.0, cz - 36.0);
    addColoredCylinder(tsW10Bamboo, '#b89852', 0.05, 0.06, 1.1, 4, cx + bp10, 1.70, cz - 36.7); // [3513] Handrail stanchions
  }
  const ctTs10X = cx + 22.0;
  const ctTs10Z = cz + 28.0;
  addColoredCylinder(tsW10Bamboo, '#c4a462', 2.8, 2.8, 0.20, 5, ctTs10X, 1.15, ctTs10Z);
  for (let p10 = 0; p10 < 5; p10++) {
    const a10 = (p10 / 5) * Math.PI * 2;
    addColoredCylinder(tsW10Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 4, ctTs10X + Math.cos(a10) * 2.3, 1.15, ctTs10Z + Math.sin(a10) * 2.3);
  }
  const ctTs10R = new THREE.ConeGeometry(3.4, 1.60, 5);
  ctTs10R.translate(ctTs10X, 4.02, ctTs10Z);
  tsW10Thatch.push(ctTs10R);
  addColoredBox(tsW10Bamboo, '#9e743f', 1.8, 0.46, 0.60, ctTs10X, 1.48, ctTs10Z); // [3512] Bamboo rest bench
  // [3497][3498][3516] Elevated Bird-Watching Hide #7 (cx + 38, cz - 14), Walkway Spur & Weather-Vane Pole
  const bh7X = cx + 38.0;
  const bh7Z = cz - 14.0;
  addColoredBox(tsW10Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh7X, 2.6, bh7Z);
  addColoredBox(tsW10Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh7X, 3.45, bh7Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW10Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 4, bh7X + ox, 1.9, bh7Z + oz);
    }
  }
  const bh7R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh7R.translate(bh7X, 5.05, bh7Z);
  tsW10Thatch.push(bh7R);
  addColoredBox(tsW10Bamboo, '#b89852', 4.6, 0.16, 1.4, cx + 33.5, 1.85, cz - 12.0, 0, -0.25, 0); // [3498]
  addBox(tsW10Steel, 0.10, 3.2, 0.10, cx + 42.0, 1.6, cz - 14.0); // [3516] Weather-vane pole
  // [3499–3502][3514][3515][3518] West Dock #4 (gateX - 24, gateZ + 4), 2 Sampans, Duckweed Raft, Cajuput-Oil Kiosk & Nursery Bed #5
  addColoredBox(tsW10Bamboo, '#9e743f', 5.2, 0.22, 3.8, gateX - 24.0, 0.85, gateZ + 4.0);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW10Bamboo, '#6a4c2d', 0.10, 0.12, 2.8, 4, gateX - 24.0 + ox, -0.35, gateZ + 4.0);
    addColoredCylinder(tsW10Bamboo, '#8f6b3e', 0.08, 0.10, 1.6, 4, gateX - 24.0 + ox, 1.15, gateZ + 5.7); // [3518] Mooring posts
  }
  for (const sx10 of [gateX - 22.5, gateX - 25.5]) {
    addColoredBox(tsW10Bamboo, '#7a5228', 1.05, 0.32, 3.8, sx10, 0.16, gateZ + 6.5); // [3500]
  }
  addColoredBox(tsW10Bamboo, '#b89852', 1.6, 0.14, 2.8, gateX - 28.5, 0.12, gateZ + 4.0); // [3515] Duckweed-skimmer raft
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addColoredCylinder(tsW10Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, gateX + 6.0 + ox, 1.25, gateZ - 16.0 + oz); // [3501]
    }
  }
  const hk10TsR = createHippedRoofGeometry(4.4, 3.6, 1.0, 0.4, 1.15);
  hk10TsR.translate(gateX + 6.0, 2.60, gateZ - 16.0);
  tsW10Thatch.push(hk10TsR);
  addColoredBox(tsW10Bamboo, '#7a5228', 2.0, 0.85, 0.72, gateX + 6.0, 0.42, gateZ - 16.0); // [3514] Kiosk counter
  addColoredBox(tsW10Bamboo, '#8f6b3e', 4.8, 0.42, 2.8, gateX - 14.0, 0.42, gateZ - 16.0); // [3502] Nursery bed #5
  addColoredBox(tsW10Wild, '#2f7a2e', 4.2, 0.38, 2.2, gateX - 14.0, 0.82, gateZ - 16.0);
  // [3503–3511][3517][3519][3520] 4 Egret Nesting Poles, Water-Lily Clusters, Marsh Blind #5, Fish Weir #4, KM 06, Rainfall Mast #4 & Lotus Cluster
  for (let sp10 = 0; sp10 < 4; sp10++) {
    const spx10 = cx - 32.0 + sp10 * 20.0;
    const spz10 = cz + (sp10 % 2 === 0 ? 46.0 : -46.0);
    addColoredCylinder(tsW10Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 4, spx10, 1.35, spz10);
    addColoredCylinder(tsW10Bamboo, '#b89852', 0.62, 0.52, 0.14, 5, spx10, 3.08, spz10);
    addColoredCylinder(tsW10Wild, '#f8f8f4', 0.10, 0.14, 0.42, 4, spx10, 3.35, spz10);
  }
  for (let wl10 = 0; wl10 < 4; wl10++) {
    addColoredCylinder(tsW10Wild, wl10 % 2 === 0 ? '#e8588c' : '#f4f4ee', 0.45, 0.45, 0.12, 5, ctTs10X - 3.2 + wl10 * 2.2, 0.10, ctTs10Z + 3.8); // [3507]
  }
  addColoredBox(tsW10Bamboo, '#7a5228', 2.4, 1.8, 2.0, cx - 32.0, 0.90, cz + 26.0); // [3508] Marsh-bird blind #5
  addColoredBox(tsW10Bamboo, '#b89852', 0.18, 1.2, 6.4, cx + 40.0, 0.60, cz + 4.0); // [3509] Fish-weir fence #4
  addBox(tsW10Steel, 0.14, 2.4, 0.14, cx - 4.0, 1.2, cz - 34.5); // [3510] KM 06 marker post
  addBox(tsW10Steel, 0.12, 2.8, 0.12, cx - 34.0, 1.4, cz + 22.0); // [3511] Rainfall-gauge mast #4
  addColoredCylinder(tsW10Bamboo, '#b89852', 0.52, 0.42, 0.14, 5, cx + 6.0, 1.65, cz - 38.0); // [3517] Bird-feeder tray
  addColoredBox(tsW10Bamboo, '#7a5228', 0.14, 2.2, 0.65, cx - 9.0, 1.1, cz - 34.5); // [3519] Directional signpost
  addColoredCylinder(tsW10Wild, '#e8588c', 0.65, 0.65, 0.14, 5, cx + 2.0, 0.10, cz - 39.0); // [3520] Floating pink lotus cluster

  // ==========================================================================
  // WAVE 11 REAL-PHOTO VISUAL QC UPGRADES (3895–3920) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const tsW11Bamboo: THREE.BufferGeometry[] = [];
  const tsW11Thatch: THREE.BufferGeometry[] = [];
  const tsW11Steel: THREE.BufferGeometry[] = [];
  const tsW11Wild: THREE.BufferGeometry[] = [];

  // [3895][3896][3912][3913] Northern Outer Bamboo Footbridge Spur #2 (cx - 1, cz - 44) & Floating Chòi Quan Sát Chim Nước (cx + 30, cz + 28)
  addColoredBox(tsW11Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz - 44.0);
  for (let bp11 = -9; bp11 <= 9; bp11 += 6) {
    addColoredCylinder(tsW11Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, cx + bp11, 0.0, cz - 44.0);
    addColoredCylinder(tsW11Bamboo, '#b89852', 0.05, 0.06, 1.1, 4, cx + bp11, 1.70, cz - 44.7);
  }
  const ctTs11X = cx + 30.0;
  const ctTs11Z = cz + 28.0;
  addColoredCylinder(tsW11Bamboo, '#c4a462', 2.8, 2.8, 0.20, 5, ctTs11X, 1.15, ctTs11Z);
  for (let p11 = 0; p11 < 5; p11++) {
    const a11 = (p11 / 5) * Math.PI * 2;
    addColoredCylinder(tsW11Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 4, ctTs11X + Math.cos(a11) * 2.3, 1.15, ctTs11Z + Math.sin(a11) * 2.3);
  }
  const ctTs11R = new THREE.ConeGeometry(3.4, 1.60, 5);
  ctTs11R.translate(ctTs11X, 4.02, ctTs11Z);
  tsW11Thatch.push(ctTs11R);
  addColoredBox(tsW11Bamboo, '#9e743f', 1.8, 0.46, 0.60, ctTs11X, 1.48, ctTs11Z);
  // [3897][3898][3916] Elevated Bird-Watching Hide #8 (cx + 46, cz - 14), Walkway Spur & Weather-Vane Pole
  const bh8X = cx + 46.0;
  const bh8Z = cz - 14.0;
  addColoredBox(tsW11Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh8X, 2.6, bh8Z);
  addColoredBox(tsW11Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh8X, 3.45, bh8Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW11Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 4, bh8X + ox, 1.9, bh8Z + oz);
    }
  }
  const bh8R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh8R.translate(bh8X, 5.05, bh8Z);
  tsW11Thatch.push(bh8R);
  addColoredBox(tsW11Bamboo, '#b89852', 4.6, 0.16, 1.4, cx + 41.5, 1.85, cz - 12.0, 0, -0.25, 0);
  addBox(tsW11Steel, 0.10, 3.2, 0.10, cx + 50.0, 1.6, cz - 14.0);
  // [3899–3902][3914][3915][3918] West Dock #5 (gateX - 32, gateZ + 4), 2 Sampans, Duckweed Raft, Lotus-Honey Kiosk & Nursery Bed #6
  addColoredBox(tsW11Bamboo, '#9e743f', 5.2, 0.22, 3.8, gateX - 32.0, 0.85, gateZ + 4.0);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW11Bamboo, '#6a4c2d', 0.10, 0.12, 2.8, 4, gateX - 32.0 + ox, -0.35, gateZ + 4.0);
    addColoredCylinder(tsW11Bamboo, '#8f6b3e', 0.08, 0.10, 1.6, 4, gateX - 32.0 + ox, 1.15, gateZ + 5.7);
  }
  for (const sx11 of [gateX - 30.5, gateX - 33.5]) {
    addColoredBox(tsW11Bamboo, '#7a5228', 1.05, 0.32, 3.8, sx11, 0.16, gateZ + 6.5);
  }
  addColoredBox(tsW11Bamboo, '#b89852', 1.6, 0.14, 2.8, gateX - 36.5, 0.12, gateZ + 4.0);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addColoredCylinder(tsW11Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, gateX + 14.0 + ox, 1.25, gateZ - 16.0 + oz);
    }
  }
  const hk11TsR = createHippedRoofGeometry(4.4, 3.6, 1.0, 0.4, 1.15);
  hk11TsR.translate(gateX + 14.0, 2.60, gateZ - 16.0);
  tsW11Thatch.push(hk11TsR);
  addColoredBox(tsW11Bamboo, '#7a5228', 2.0, 0.85, 0.72, gateX + 14.0, 0.42, gateZ - 16.0);
  addColoredBox(tsW11Bamboo, '#8f6b3e', 4.8, 0.42, 2.8, gateX - 22.0, 0.42, gateZ - 16.0);
  addColoredBox(tsW11Wild, '#2f7a2e', 4.2, 0.38, 2.2, gateX - 22.0, 0.82, gateZ - 16.0);
  // [3903–3911][3917][3919][3920] 4 Egret Nesting Poles, Water-Lily Clusters, Marsh Blind #6, Fish Weir #5, KM 07, Rainfall Mast #5 & Lotus Cluster
  for (let sp11 = 0; sp11 < 4; sp11++) {
    const spx11 = cx - 32.0 + sp11 * 20.0;
    const spz11 = cz + (sp11 % 2 === 0 ? 52.0 : -52.0);
    addColoredCylinder(tsW11Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 4, spx11, 1.35, spz11);
    addColoredCylinder(tsW11Bamboo, '#b89852', 0.62, 0.52, 0.14, 5, spx11, 3.08, spz11);
    addColoredCylinder(tsW11Wild, '#f8f8f4', 0.10, 0.14, 0.42, 4, spx11, 3.35, spz11);
  }
  for (let wl11 = 0; wl11 < 4; wl11++) {
    addColoredCylinder(tsW11Wild, wl11 % 2 === 0 ? '#e8588c' : '#f4f4ee', 0.45, 0.45, 0.12, 5, ctTs11X - 3.2 + wl11 * 2.2, 0.10, ctTs11Z + 3.8);
  }
  addColoredBox(tsW11Bamboo, '#7a5228', 2.4, 1.8, 2.0, cx - 40.0, 0.90, cz + 26.0);
  addColoredBox(tsW11Bamboo, '#b89852', 0.18, 1.2, 6.4, cx + 48.0, 0.60, cz + 4.0);
  addBox(tsW11Steel, 0.14, 2.4, 0.14, cx - 4.0, 1.2, cz - 42.5);
  addBox(tsW11Steel, 0.12, 2.8, 0.12, cx - 42.0, 1.4, cz + 22.0);
  addColoredCylinder(tsW11Bamboo, '#b89852', 0.52, 0.42, 0.14, 5, cx + 6.0, 1.65, cz - 46.0);
  addColoredBox(tsW11Bamboo, '#7a5228', 0.14, 2.2, 0.65, cx - 9.0, 1.1, cz - 42.5);
  addColoredCylinder(tsW11Wild, '#e8588c', 0.65, 0.65, 0.14, 5, cx + 2.0, 0.10, cz - 47.0);

  // ==========================================================================
  // WAVE 12 REAL-PHOTO VISUAL QC UPGRADES (4295–4320) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const tsW12Bamboo: THREE.BufferGeometry[] = [];
  const tsW12Thatch: THREE.BufferGeometry[] = [];
  const tsW12Steel: THREE.BufferGeometry[] = [];
  const tsW12Wild: THREE.BufferGeometry[] = [];

  // [4295–4300] Northern Outer Bamboo Footbridge Spur #3 (cx - 1, cz - 52) & Floating Chòi Quan Sát Cò Trắng (cx + 38, cz + 28)
  addColoredBox(tsW12Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz - 52.0);
  for (let bp12 = -9; bp12 <= 9; bp12 += 6) {
    addColoredCylinder(tsW12Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, cx + bp12, 0.0, cz - 52.0);
    addColoredCylinder(tsW12Bamboo, '#b89852', 0.05, 0.06, 1.1, 4, cx + bp12, 1.70, cz - 52.7);
  }
  const ctTs12X = cx + 38.0;
  const ctTs12Z = cz + 28.0;
  addColoredCylinder(tsW12Bamboo, '#c4a462', 2.8, 2.8, 0.20, 5, ctTs12X, 1.15, ctTs12Z);
  for (let p12 = 0; p12 < 5; p12++) {
    const a12 = (p12 / 5) * Math.PI * 2;
    addColoredCylinder(tsW12Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 4, ctTs12X + Math.cos(a12) * 2.3, 1.15, ctTs12Z + Math.sin(a12) * 2.3);
  }
  const ctTs12R = new THREE.ConeGeometry(3.4, 1.60, 5);
  ctTs12R.translate(ctTs12X, 4.02, ctTs12Z);
  tsW12Thatch.push(ctTs12R);
  addColoredBox(tsW12Bamboo, '#9e743f', 1.8, 0.46, 0.60, ctTs12X, 1.48, ctTs12Z);
  // [4301–4303] Elevated Bird-Watching Hide #9 (cx + 54, cz - 14), Walkway Spur & Weather-Vane Pole
  const bh9X = cx + 54.0;
  const bh9Z = cz - 14.0;
  addColoredBox(tsW12Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh9X, 2.6, bh9Z);
  addColoredBox(tsW12Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh9X, 3.45, bh9Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW12Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 4, bh9X + ox, 1.9, bh9Z + oz);
    }
  }
  const bh9R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh9R.translate(bh9X, 5.05, bh9Z);
  tsW12Thatch.push(bh9R);
  addColoredBox(tsW12Bamboo, '#b89852', 4.6, 0.16, 1.4, cx + 49.5, 1.85, cz - 12.0, 0, -0.25, 0);
  addBox(tsW12Steel, 0.10, 3.2, 0.10, cx + 58.0, 1.6, cz - 14.0);
  // [4304–4309] West Dock #6 (gateX - 40, gateZ + 4), 2 Sampans, Duckweed Raft, Melaleuca-Oil Kiosk & Nursery Bed #7
  addColoredBox(tsW12Bamboo, '#9e743f', 5.2, 0.22, 3.8, gateX - 40.0, 0.85, gateZ + 4.0);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW12Bamboo, '#6a4c2d', 0.10, 0.12, 2.8, 4, gateX - 40.0 + ox, -0.35, gateZ + 4.0);
    addColoredCylinder(tsW12Bamboo, '#8f6b3e', 0.08, 0.10, 1.6, 4, gateX - 40.0 + ox, 1.15, gateZ + 5.7);
  }
  for (const sx12 of [gateX - 38.5, gateX - 41.5]) {
    addColoredBox(tsW12Bamboo, '#7a5228', 1.05, 0.32, 3.8, sx12, 0.16, gateZ + 6.5);
  }
  addColoredBox(tsW12Bamboo, '#b89852', 1.6, 0.14, 2.8, gateX - 44.5, 0.12, gateZ + 4.0);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addColoredCylinder(tsW12Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, gateX + 22.0 + ox, 1.25, gateZ - 16.0 + oz);
    }
  }
  const hk12TsR = createHippedRoofGeometry(4.4, 3.6, 1.0, 0.4, 1.15);
  hk12TsR.translate(gateX + 22.0, 2.60, gateZ - 16.0);
  tsW12Thatch.push(hk12TsR);
  addColoredBox(tsW12Bamboo, '#7a5228', 2.0, 0.85, 0.72, gateX + 22.0, 0.42, gateZ - 16.0);
  addColoredBox(tsW12Bamboo, '#8f6b3e', 4.8, 0.42, 2.8, gateX - 30.0, 0.42, gateZ - 16.0);
  addColoredBox(tsW12Wild, '#2f7a2e', 4.2, 0.38, 2.2, gateX - 30.0, 0.82, gateZ - 16.0);
  // [4310–4320] 4 Egret Nesting Poles, Water-Lily Clusters, Marsh Blind #7, Fish Weir #6, KM 08, Rainfall Mast #6 & Lotus Cluster
  for (let sp12 = 0; sp12 < 4; sp12++) {
    const spx12 = cx - 32.0 + sp12 * 20.0;
    const spz12 = cz + (sp12 % 2 === 0 ? 58.0 : -58.0);
    addColoredCylinder(tsW12Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 4, spx12, 1.35, spz12);
    addColoredCylinder(tsW12Bamboo, '#b89852', 0.62, 0.52, 0.14, 5, spx12, 3.08, spz12);
    addColoredCylinder(tsW12Wild, '#f8f8f4', 0.10, 0.14, 0.42, 4, spx12, 3.35, spz12);
  }
  for (let wl12 = 0; wl12 < 4; wl12++) {
    addColoredCylinder(tsW12Wild, wl12 % 2 === 0 ? '#e8588c' : '#f4f4ee', 0.45, 0.45, 0.12, 5, ctTs12X - 3.2 + wl12 * 2.2, 0.10, ctTs12Z + 3.8);
  }
  addColoredBox(tsW12Bamboo, '#7a5228', 2.4, 1.8, 2.0, cx - 48.0, 0.90, cz + 26.0);
  addColoredBox(tsW12Bamboo, '#b89852', 0.18, 1.2, 6.4, cx + 56.0, 0.60, cz + 4.0);
  addBox(tsW12Steel, 0.14, 2.4, 0.14, cx - 4.0, 1.2, cz - 50.5);
  addBox(tsW12Steel, 0.12, 2.8, 0.12, cx - 50.0, 1.4, cz + 22.0);
  addColoredCylinder(tsW12Bamboo, '#b89852', 0.52, 0.42, 0.14, 5, cx + 6.0, 1.65, cz - 54.0);
  addColoredBox(tsW12Bamboo, '#7a5228', 0.14, 2.2, 0.65, cx - 9.0, 1.1, cz - 50.5);
  addColoredCylinder(tsW12Wild, '#e8588c', 0.65, 0.65, 0.14, 5, cx + 2.0, 0.10, cz - 55.0);

  // ==========================================================================
  // WAVE 13 REAL-PHOTO VISUAL QC UPGRADES (4695–4720) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const tsW13Bamboo: THREE.BufferGeometry[] = [];
  const tsW13Thatch: THREE.BufferGeometry[] = [];
  const tsW13Steel: THREE.BufferGeometry[] = [];
  const tsW13Wild: THREE.BufferGeometry[] = [];

  // [4695–4700] Northern Outer Bamboo Footbridge Spur #4 (cx - 1, cz - 60) & Floating Chòi Quan Sát Cò Trắng #2 (cx + 46, cz + 28)
  addColoredBox(tsW13Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz - 60.0);
  for (let bp13 = -9; bp13 <= 9; bp13 += 6) {
    addColoredCylinder(tsW13Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, cx + bp13, 0.0, cz - 60.0);
    addColoredCylinder(tsW13Bamboo, '#b89852', 0.05, 0.06, 1.1, 4, cx + bp13, 1.70, cz - 60.7);
  }
  const ctTs13X = cx + 46.0;
  const ctTs13Z = cz + 28.0;
  addColoredCylinder(tsW13Bamboo, '#c4a462', 2.8, 2.8, 0.20, 5, ctTs13X, 1.15, ctTs13Z);
  for (let p13 = 0; p13 < 5; p13++) {
    const a13 = (p13 / 5) * Math.PI * 2;
    addColoredCylinder(tsW13Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 4, ctTs13X + Math.cos(a13) * 2.3, 1.15, ctTs13Z + Math.sin(a13) * 2.3);
  }
  const ctTs13R = new THREE.ConeGeometry(3.4, 1.60, 5);
  ctTs13R.translate(ctTs13X, 4.02, ctTs13Z);
  tsW13Thatch.push(ctTs13R);
  addColoredBox(tsW13Bamboo, '#9e743f', 1.8, 0.46, 0.60, ctTs13X, 1.48, ctTs13Z);
  // [4701–4703] Elevated Bird-Watching Hide #10 (cx + 62, cz - 14), Walkway Spur & Weather-Vane Pole
  const bh10X = cx + 62.0;
  const bh10Z = cz - 14.0;
  addColoredBox(tsW13Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh10X, 2.6, bh10Z);
  addColoredBox(tsW13Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh10X, 3.45, bh10Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW13Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 4, bh10X + ox, 1.9, bh10Z + oz);
    }
  }
  const bh10R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh10R.translate(bh10X, 5.05, bh10Z);
  tsW13Thatch.push(bh10R);
  addColoredBox(tsW13Bamboo, '#b89852', 4.6, 0.16, 1.4, cx + 57.5, 1.85, cz - 12.0, 0, -0.25, 0);
  addBox(tsW13Steel, 0.10, 3.2, 0.10, cx + 66.0, 1.6, cz - 14.0);
  // [4704–4709] West Dock #7 (gateX - 48, gateZ + 4), 2 Sampans, Duckweed Raft, Melaleuca-Honey Kiosk #2 & Nursery Bed #8
  addColoredBox(tsW13Bamboo, '#9e743f', 5.2, 0.22, 3.8, gateX - 48.0, 0.85, gateZ + 4.0);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW13Bamboo, '#6a4c2d', 0.10, 0.12, 2.8, 4, gateX - 48.0 + ox, -0.35, gateZ + 4.0);
    addColoredCylinder(tsW13Bamboo, '#8f6b3e', 0.08, 0.10, 1.6, 4, gateX - 48.0 + ox, 1.15, gateZ + 5.7);
  }
  for (const sx13 of [gateX - 46.5, gateX - 49.5]) {
    addColoredBox(tsW13Bamboo, '#7a5228', 1.05, 0.32, 3.8, sx13, 0.16, gateZ + 6.5);
  }
  addColoredBox(tsW13Bamboo, '#b89852', 1.6, 0.14, 2.8, gateX - 52.5, 0.12, gateZ + 4.0);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addColoredCylinder(tsW13Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 4, gateX + 30.0 + ox, 1.25, gateZ - 16.0 + oz);
    }
  }
  const hk13TsR = createHippedRoofGeometry(4.4, 3.6, 1.0, 0.4, 1.15);
  hk13TsR.translate(gateX + 30.0, 2.60, gateZ - 16.0);
  tsW13Thatch.push(hk13TsR);
  addColoredBox(tsW13Bamboo, '#7a5228', 2.0, 0.85, 0.72, gateX + 30.0, 0.42, gateZ - 16.0);
  addColoredBox(tsW13Bamboo, '#8f6b3e', 4.8, 0.42, 2.8, gateX - 38.0, 0.42, gateZ - 16.0);
  addColoredBox(tsW13Wild, '#2f7a2e', 4.2, 0.38, 2.2, gateX - 38.0, 0.82, gateZ - 16.0);
  // [4710–4720] 4 Egret Nesting Poles, Water-Lily Clusters, Marsh Blind #8, Fish Weir #7, KM 09, Rainfall Mast #7 & Lotus Cluster
  for (let sp13 = 0; sp13 < 4; sp13++) {
    const spx13 = cx - 32.0 + sp13 * 20.0;
    const spz13 = cz + (sp13 % 2 === 0 ? 64.0 : -64.0);
    addColoredCylinder(tsW13Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 4, spx13, 1.35, spz13);
    addColoredCylinder(tsW13Bamboo, '#b89852', 0.62, 0.52, 0.14, 5, spx13, 3.08, spz13);
    addColoredCylinder(tsW13Wild, '#f8f8f4', 0.10, 0.14, 0.42, 4, spx13, 3.35, spz13);
  }
  for (let wl13 = 0; wl13 < 4; wl13++) {
    addColoredCylinder(tsW13Wild, wl13 % 2 === 0 ? '#e8588c' : '#f4f4ee', 0.45, 0.45, 0.12, 5, ctTs13X - 3.2 + wl13 * 2.2, 0.10, ctTs13Z + 3.8);
  }
  addColoredBox(tsW13Bamboo, '#7a5228', 2.4, 1.8, 2.0, cx - 56.0, 0.90, cz + 26.0);
  addColoredBox(tsW13Bamboo, '#b89852', 0.18, 1.2, 6.4, cx + 64.0, 0.60, cz + 4.0);
  addBox(tsW13Steel, 0.14, 2.4, 0.14, cx - 4.0, 1.2, cz - 58.5);
  addBox(tsW13Steel, 0.12, 2.8, 0.12, cx - 58.0, 1.4, cz + 22.0);
  addColoredCylinder(tsW13Bamboo, '#b89852', 0.52, 0.42, 0.14, 5, cx + 6.0, 1.65, cz - 62.0);
  addColoredBox(tsW13Bamboo, '#7a5228', 0.14, 2.2, 0.65, cx - 9.0, 1.1, cz - 58.5);
  addColoredCylinder(tsW13Wild, '#e8588c', 0.65, 0.65, 0.14, 5, cx + 2.0, 0.10, cz - 63.0);

  group.add(
    new THREE.Mesh(mergeNormalized(wildlifeParts), wildlifeMat),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave2Bamboo', tsW2Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave2Thatch', tsW2Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave2Steel', tsW2Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave2Wildlife', tsW2Wild, wildlifeMat, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave3Bamboo', tsW3Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave3Thatch', tsW3Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave3Steel', tsW3Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave3Wildlife', tsW3Wild, wildlifeMat, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave4Bamboo', tsW4Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave4Thatch', tsW4Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave4Steel', tsW4Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave4Wildlife', tsW4Wild, wildlifeMat, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave5Bamboo', tsW5Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave5Thatch', tsW5Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave5Steel', tsW5Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave5Wildlife', tsW5Wild, wildlifeMat, false, false),
    // Wave 6 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave6Bamboo', tsW6Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave6Thatch', tsW6Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave6Steel', tsW6Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave6Wildlife', tsW6Wild, wildlifeMat, false, false),
    // Wave 7 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave7Bamboo', tsW7Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave7Thatch', tsW7Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave7Steel', tsW7Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave7Wildlife', tsW7Wild, wildlifeMat, false, false),
    // Wave 8 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave8Bamboo', tsW8Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave8Thatch', tsW8Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave8Steel', tsW8Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave8Wildlife', tsW8Wild, wildlifeMat, false, false),
    // Wave 9 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave9Bamboo', tsW9Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave9Thatch', tsW9Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave9Steel', tsW9Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave9Wildlife', tsW9Wild, wildlifeMat, false, false),
    // Wave 10 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave10Bamboo', tsW10Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave10Thatch', tsW10Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave10Steel', tsW10Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave10Wildlife', tsW10Wild, wildlifeMat, false, false),
    // Wave 11 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave11Bamboo', tsW11Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave11Thatch', tsW11Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave11Steel', tsW11Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave11Wildlife', tsW11Wild, wildlifeMat, false, false),
    // Wave 12 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave12Bamboo', tsW12Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave12Thatch', tsW12Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave12Steel', tsW12Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave12Wildlife', tsW12Wild, wildlifeMat, false, false),
    // Wave 13 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave13Bamboo', tsW13Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave13Thatch', tsW13Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave13Steel', tsW13Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave13Wildlife', tsW13Wild, wildlifeMat, false, false)
  );

  group.add(trunkInst, canopyInst);
  tagMotifIds(group, ['HV-C04', 'HV-C06', 'HV-NEW-MN-11']);
  ctx.scene.add(group);
  return traSuBoats;
}

// ============================================================================
// 8. Mũi Cà Mau (0, 485)
//    Mangrove boardwalk (z = 445..502), 19m Km 2436 / GPS 0001 stela, 18m Con Tàu prow & sail
// ============================================================================
function buildMuiCaMau(ctx: VietnamBuilderContext): void {
  const cx = 0;
  const cz = 485;
  const yBase = ctx.getHeight(cx, cz);

  const group = new THREE.Group();
  group.name = 'MuiCaMauComplex';

  const woodParts: THREE.BufferGeometry[] = [];
  const graniteParts: THREE.BufferGeometry[] = [];
  const shipParts: THREE.BufferGeometry[] = [];

  // 1. Elevated Coastal Concrete/Timber Mangrove Boardwalk (z = 445..502, pilings to y = -3.0m)
  const deckY = 1.85;
  addBox(woodParts, 8.2, 0.28, 36.0, 0, deckY, 463.0);
  // Broad southern viewing terrace at cape tip (z = 480..502)
  addBox(woodParts, 22.0, 0.32, 22.0, 0, deckY, 491.0);

  // Smooth north approach ramp meeting embankment ground at z = 443..445
  const rampGroundY = ctx.getHeight(0, 442.5);
  const rampMidY = (deckY + rampGroundY) * 0.5;
  const rampPitch = Math.atan2(deckY - rampGroundY, 3.0);
  addBox(woodParts, 8.2, 0.32, 3.4, 0, rampMidY, 444.0, 0, -rampPitch, 0);
  addBox(woodParts, 8.0, 1.8, 2.0, 0, rampGroundY - 0.3, 442.8);

  // Deep pilings grounded down to y = -3.0m (4.85m long)
  for (let pz = 446; pz <= 501; pz += 4.5) {
    const xs = pz >= 480 ? [-10.2, -4.0, 4.0, 10.2] : [-3.8, 3.8];
    for (const px of xs) {
      addCyl(woodParts, 0.18, 0.22, deckY + 3.0, 8, px, (deckY - 3.0) * 0.5, pz);
    }
  }

  // Boardwalk & 22×22m Viewing Terrace complete connected safety railings (Fixes Bug B15!)
  addBox(woodParts, 0.14, 0.12, 35.0, -3.95, deckY + 1.05, 462.5);
  addBox(woodParts, 0.14, 0.12, 35.0, 3.95, deckY + 1.05, 462.5);
  for (let pz = 446; pz <= 501; pz += 3.5) {
    const rx = pz >= 480 ? 10.8 : 3.95;
    addBox(woodParts, 0.16, 1.15, 0.16, -rx, deckY + 0.58, pz);
    addBox(woodParts, 0.16, 1.15, 0.16, rx, deckY + 0.58, pz);
  }
  for (const hOff of [0.55, 1.08]) {
    addBox(woodParts, 0.14, 0.10, 22.0, -10.8, deckY + hOff, 491.0);
    addBox(woodParts, 0.14, 0.10, 22.0, 10.8, deckY + hOff, 491.0);
    addBox(woodParts, 21.8, 0.10, 0.14, 0, deckY + hOff, 501.8);
    addBox(woodParts, 6.8, 0.10, 0.14, -7.4, deckY + hOff, 480.2);
    addBox(woodParts, 6.8, 0.10, 0.14, 7.4, deckY + hOff, 480.2);
  }

  // 2. FIX CM-03: Authentic Flat Beveled 4-Point Granite Compass-Star Plinth (ExtrudeGeometry — NO spiky horizontal cones!) + GPS 0001 Stele
  const gpsZ = 465.0;
  addCyl(graniteParts, 4.8, 5.1, 0.36, 16, 0, deckY + 0.18, gpsZ);
  const starShape = new THREE.Shape();
  const rOuter = 3.85;
  const rInner = 1.25;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? rOuter : rInner;
    const sx = Math.sin(a) * rad;
    const sy = Math.cos(a) * rad;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();
  const starPlinth = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2
  });
  starPlinth.rotateX(-Math.PI * 0.5);
  starPlinth.translate(0, deckY + 0.36, gpsZ);
  graniteParts.push(starPlinth);
  // Crisp tapered granite GPS 0001 stele rising cleanly from compass-star center
  addCyl(graniteParts, 0.78, 1.02, 2.75, 4, 0, deckY + 2.15, gpsZ, Math.PI * 0.25, 0, 0);
  addCyl(graniteParts, 0.08, 0.80, 0.58, 4, 0, deckY + 3.80, gpsZ, Math.PI * 0.25, 0, 0);

  const gpsSign = createSignagePlaqueMesh(
    { text: 'GPS 0001 — KM 2436', subText: 'MŨI CÀ MAU — CỰC NAM', width: 2.2, height: 0.95, style: 'stone' },
    ctx
  );
  gpsSign.rotation.y = Math.PI;
  gpsSign.position.set(0, deckY + 1.85, gpsZ - 0.78);
  group.add(gpsSign);

  // Km 2436 — Điểm cuối Đường Hồ Chí Minh stone milestone beside GPS 0001
  addBox(graniteParts, 0.92, 1.65, 0.36, -3.1, deckY + 0.95, gpsZ - 0.4);
  const kmSign = createSignagePlaqueMesh(
    { text: 'KM 2436', subText: 'ĐƯỜNG HỒ CHÍ MINH', width: 1.05, height: 0.68, style: 'stone', motifSeed: 2436 },
    ctx
  );
  kmSign.rotation.y = Math.PI;
  kmSign.position.set(-3.1, deckY + 1.15, gpsZ - 0.60);
  group.add(kmSign);

  // [146][147][154] Boardwalk viewing benches, solar coastal lampposts & mangrove Cầu Khỉ spur trail
  for (let bz = 450; bz <= 474; bz += 8) {
    for (const side of [-1, 1]) {
      addBox(woodParts, 0.55, 0.44, 1.8, side * 3.3, deckY + 0.22, bz);
      addCyl(graniteParts, 0.05, 0.07, 3.2, 6, side * 3.85, deckY + 1.6, bz);
      addColoredBox(shipParts, '#234a78', 0.45, 0.05, 0.35, side * 3.85, deckY + 3.25, bz);
    }
  }
  // Mangrove Cầu Khỉ observation spur trail branching west into Cây Đước roots
  for (let sp = 0; sp < 5; sp++) {
    addBox(woodParts, 2.2, 0.14, 1.2, -5.0 - sp * 2.2, deckY - 0.1, 458.0);
    addCyl(woodParts, 0.10, 0.12, 3.8, 6, -5.0 - sp * 2.2, 0.1, 458.0);
  }
  // [141][148] GPS 0001 corner granite bollards & Km 2436 protective curb
  for (const bxS of [-4.2, 4.2]) {
    for (const bzS of [-4.2, 4.2]) {
      addCyl(graniteParts, 0.16, 0.20, 0.85, 6, bxS, deckY + 0.42, gpsZ + bzS);
    }
  }
  addBox(graniteParts, 1.45, 0.24, 0.85, -3.1, deckY + 0.12, gpsZ - 0.4);

  // [143][144] Cột Cờ Hà Nội tại Mũi Cà Mau entrance stairs & bronze relief panels (36m-tall at (20, 474))
  addBox(graniteParts, 4.4, 1.1, 2.2, 20.0, ctx.getHeight(20.0, 474.0) + 0.55, 467.8);
  addColoredBox(shipParts, '#7a5228', 2.4, 1.2, 0.14, 20.0, ctx.getHeight(20.0, 474.0) + 1.6, 468.25);
  const fcx = 20.0;
  const fcz = 474.0;
  const fcy = ctx.getHeight(fcx, fcz);
  const brickFlagParts: THREE.BufferGeometry[] = [];
  const flagVoidParts: THREE.BufferGeometry[] = [];
  const tierSpecs: Array<[number, number, number]> = [
    [11.4, 3.2, fcy + 1.1],
    [8.2, 2.8, fcy + 4.1],
    [5.4, 2.4, fcy + 6.7]
  ];
  for (let t = 0; t < tierSpecs.length; t++) {
    const [tw, th, ty] = tierSpecs[t];
    addBox(brickFlagParts, tw, th, tw, fcx, ty, fcz);
    // Low brick parapet framing each stepped terrace deck
    const topY = ty + th * 0.5 + 0.32;
    const half = tw * 0.5 - 0.16;
    for (const s of [-1, 1]) {
      addBox(brickFlagParts, tw, 0.62, 0.30, fcx, topY, fcz + s * half);
      addBox(brickFlagParts, 0.30, 0.62, tw, fcx + s * half, topY, fcz);
    }
    // Arched masonry portal on cardinal front/side faces of each base tier!
    const archW = Math.max(1.4, tw * 0.24);
    const archH = th * 0.72;
    const portalWall = createArchedWallGeometry(archW + 1.2, th * 0.88, 0.45, archW, archH);
    portalWall.translate(fcx, ty - th * 0.48, fcz - tw * 0.5 - 0.18);
    brickFlagParts.push(portalWall);
    addBox(flagVoidParts, archW * 0.86, archH * 0.84, 0.42, fcx, ty - th * 0.48 + archH * 0.42, fcz - tw * 0.5 - 0.04);
  }
  // Octagonal brick shaft + rosette ventilation windows + top octagonal watch-lantern!
  addCyl(brickFlagParts, 1.85, 2.55, 16.5, 8, fcx, fcy + 16.1, fcz);
  for (let rv = 0; rv < 5; rv++) {
    const ry = fcy + 10.2 + rv * 2.65;
    const ra = rv * (Math.PI * 0.5);
    const rDist = THREE.MathUtils.lerp(2.35, 1.90, rv / 4);
    const rx = fcx + Math.cos(ra) * rDist;
    const rz = fcz + Math.sin(ra) * rDist;
    const ring = new THREE.TorusGeometry(0.32, 0.07, 5, 8);
    ring.rotateY(-ra + Math.PI * 0.5);
    ring.translate(rx, ry, rz);
    graniteParts.push(ring);
    const hole = new THREE.CylinderGeometry(0.26, 0.26, 0.35, 8);
    hole.rotateZ(Math.PI * 0.5);
    hole.rotateY(-ra);
    hole.translate(rx, ry, rz);
    flagVoidParts.push(hole);
  }
  addCyl(brickFlagParts, 2.35, 2.35, 1.8, 8, fcx, fcy + 25.1, fcz);
  addCyl(graniteParts, 0.14, 0.22, 10.2, 8, fcx, fcy + 31.0, fcz);
  const cmFlagMaterial = ctx.sharedShaders
    ? ctx.sharedShaders.getWavingFlag({ waveScale: 0.45, showStar: true }).material
    : (() => {
      const res = createWavingSilkFlagMaterial({ waveScale: 0.45, showStar: true });
      ctx.extraMaterials.push(res.material);
      ctx.foliageWindUniforms.push(res.uniforms);
      return res.material;
    })();
  const cmFlagGeo = new THREE.PlaneGeometry(5.2, 3.4, 14, 6);
  cmFlagGeo.translate(2.6, 0, 0);
  const cmFlagMesh = new THREE.Mesh(cmFlagGeo, cmFlagMaterial);
  cmFlagMesh.position.set(fcx, fcy + 34.4, fcz);
  group.add(cmFlagMesh);

  const cmFlagBrickMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(brickFlagParts), 2.2),
    ctx.materials.weatheredImperialBrick ?? ctx.materials.chamBrick
  );
  cmFlagBrickMesh.name = 'MuiCaMauHanoiFlagTower';
  cmFlagBrickMesh.castShadow = true;
  cmFlagBrickMesh.receiveShadow = true;
  group.add(
    cmFlagBrickMesh,
    makeMergedMesh('MuiCaMauFlagTowerVoids', flagVoidParts, ctx.materials.darkVoid, false, false)
  );

  // 3. Iconic 18m-Long Con Tàu Mũi Cà Mau Prow & Sculpted White Concrete Sail Monument at (0, 491) (ref 35 & 101)
  const shipZ = 491.0;
  // FIX CM-05: Bright granite paving plaza & red-brick-curbed manicured tropical garden beds flanking Con Tàu Mũi Cà Mau (ref 35 & 101!)
  addBox(graniteParts, 20.5, 0.16, 20.5, 0, deckY + 0.08, shipZ);
  for (const sx of [-7.6, 7.6]) {
    addColoredBox(shipParts, '#a44634', 2.4, 0.38, 13.5, sx, deckY + 0.28, shipZ);
    addColoredBox(shipParts, '#387832', 2.0, 0.52, 13.0, sx, deckY + 0.56, shipZ);
    for (let fl = -2; fl <= 2; fl++) {
      addColoredSphere(shipParts, fl % 2 === 0 ? '#e64242' : '#f2c230', 0.36, 5, 4, sx, deckY + 0.92, shipZ + fl * 2.4);
    }
  }
  // Deep masonry pedestal with sky-blue wave trim grounded to y = -2.0m & boarding steps on North stern
  addColoredBox(shipParts, '#c6bfb0', 9.2, 4.0, 17.5, 0, 0.0, shipZ);
  addColoredBox(shipParts, '#5fa8c9', 9.6, 0.58, 18.0, 0, 2.08, shipZ);
  for (let st = 0; st < 5; st++) {
    addColoredBox(shipParts, '#cfc8b8', 3.6, 0.45, 0.75, 0, deckY + 0.35 + st * 0.42, shipZ - 9.8 + st * 0.75);
  }

  // Burnt Terracotta-Orange (#a85a3b) 18.0m-long sculptural ship hull & sweeping prow pointing +Z south
  const hullGeo = new THREE.BoxGeometry(7.6, 3.8, 18.0, 8, 4, 16);
  const hPos = hullGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    const z = hPos.getZ(i);
    const tz = Math.max(-1, Math.min(1, z / 9.0));
    const ty = Math.max(0, Math.min(1, (y + 1.9) / 3.8));
    const prowTaper = tz > 0 ? Math.max(0.05, 1.0 - Math.pow(tz, 1.45)) : 0.82 + 0.18 * (1.0 + tz);
    const flare = 0.55 + 0.45 * ty;
    const prowLift = tz > 0 ? 3.2 * Math.pow(tz, 2.05) : 0.0;
    x *= prowTaper * flare;
    y += prowLift + deckY + 2.1;
    hPos.setXYZ(i, x, y, z + shipZ);
  }
  hullGeo.computeVertexNormals();
  shipParts.push(colorizeGeometry(hullGeo, '#a85a3b'));

  // Sky-Blue (#5fa8c9) Sculpted Gunwale Rim & Sweeping Wave Trim along both sides of hull!
  const gunwaleGeo = new THREE.BoxGeometry(7.85, 0.38, 18.1, 4, 2, 16);
  const gPos = gunwaleGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    let x = gPos.getX(i);
    let y = gPos.getY(i);
    const z = gPos.getZ(i);
    const tz = Math.max(-1, Math.min(1, z / 9.0));
    const prowTaper = tz > 0 ? Math.max(0.05, 1.0 - Math.pow(tz, 1.45)) : 0.82 + 0.18 * (1.0 + tz);
    const prowLift = tz > 0 ? 3.2 * Math.pow(tz, 2.05) : 0.0;
    x *= prowTaper;
    y += prowLift + deckY + 4.05;
    gPos.setXYZ(i, x, y, z + shipZ);
  }
  gunwaleGeo.computeVertexNormals();
  shipParts.push(colorizeGeometry(gunwaleGeo, '#5fa8c9'));

  // [142][149][150] Sculpted anchor, ship's wheel & wave-deflector coping on Con Tàu Mũi Cà Mau
  addBox(graniteParts, 0.45, 1.15, 0.22, -2.2, deckY + 3.4, shipZ + 6.2); // starboard anchor
  addBox(graniteParts, 0.95, 0.22, 0.22, -2.2, deckY + 2.9, shipZ + 6.2);
  addColoredCylinder(shipParts, '#d4a638', 0.45, 0.45, 0.12, 8, 0, deckY + 5.2, shipZ - 3.6, 0, Math.PI * 0.5, 0); // helm wheel

  // [151][152][153][159][160] Giant Terracotta Ca Mau Mud Crab Monument, Đền Thờ Lạc Long Quân, Đất Mũi Stilt Restaurant & Hòn Khoai Finder
  // Giant sculpted Ca Mau Crab (*Biểu tượng Cua Cà Mau*) on east plaza (15.5, 492) — granite pier grounded to seabed (-2.5m) + walkway link!
  const crabX = 15.5;
  const crabZ = 492.0;
  addBox(graniteParts, 5.2, deckY + 2.8, 5.2, crabX, (deckY + 0.55 - 2.25) * 0.5, crabZ);
  addBox(woodParts, 4.2, 0.28, 3.6, 12.2, deckY, crabZ);
  addColoredSphere(shipParts, '#c43e22', 1.55, 10, 6, crabX, deckY + 1.35, crabZ, 1.25, 0.55, 0.95);
  for (const side of [-1, 1]) {
    addColoredSphere(shipParts, '#d64c2a', 0.58, 7, 5, crabX + side * 1.65, deckY + 1.65, crabZ - 1.15, 1.3, 0.75, 0.85);
    for (let leg = 0; leg < 3; leg++) {
      addColoredCylinder(shipParts, '#b8381e', 0.10, 0.14, 1.45, 5, crabX + side * 1.75, deckY + 0.95, crabZ - 0.15 + leg * 0.55, 0, 0, side * 0.65);
    }
  }
  // Đền Thờ Lạc Long Quân & Tượng Mẹ Âu Cơ curved-roof coastal pavilion (-16.5, 492) — grounded deep to seabed (-2.5m) + walkway link!
  const llqX = -16.5;
  const llqZ = 492.0;
  addBox(graniteParts, 7.2, deckY + 2.9, 6.6, llqX, (deckY + 0.65 - 2.25) * 0.5, llqZ);
  addBox(woodParts, 4.4, 0.28, 3.8, -12.4, deckY, llqZ);
  for (const px of [-2.4, 2.4]) {
    for (const pz of [-2.2, 2.2]) {
      addColoredCylinder(shipParts, '#9c241c', 0.16, 0.18, 3.2, 7, llqX + px, deckY + 2.2, llqZ + pz);
    }
  }
  const llqRoof = createVietnameseCurvedRoofGeometry(7.6, 7.0, 2.4, 0.5, 1.85, 0.34);
  llqRoof.translate(llqX, deckY + 3.8, llqZ);
  shipParts.push(colorizeGeometry(llqRoof, '#a83628'));
  // Đất Mũi stilt-house seafood restaurant (*nhà hàng thủy tạ*) at (-16.5, 474) with 6 full-height timber stilts from seabed (-2.5m) to roof eaves!
  addBox(woodParts, 8.6, 0.24, 6.8, -16.5, deckY + 0.1, 474.0);
  for (const rxOff of [-3.8, 0, 3.8]) {
    for (const rzOff of [-2.9, 2.9]) {
      addCyl(woodParts, 0.14, 0.18, deckY + 5.4, 6, -16.5 + rxOff, (deckY + 2.9 - 2.5) * 0.5, 474.0 + rzOff);
    }
  }
  const restCmRoof = createHippedRoofGeometry(9.4, 7.6, 6.8, 0.4, 1.6);
  restCmRoof.translate(-16.5, deckY + 2.8, 474.0);
  shipParts.push(colorizeGeometry(restCmRoof, '#2b6a8a'));
  // Hòn Khoai granite direction-finder plinth at south terrace edge
  addCyl(graniteParts, 0.48, 0.55, 1.15, 8, 6.5, deckY + 0.58, 500.5);

  // Authentic Sharp Swept Triangular White Concrete Sail Monument (#f2ede2) with Deep Concave Cutout Arch at Stern Foot!
  const sailShape = new THREE.Shape();
  sailShape.moveTo(-4.8, 0);
  sailShape.quadraticCurveTo(-3.4, 8.6, 0.2, 16.8); // sharp swept leading edge to high apex
  sailShape.lineTo(1.2, 15.8);
  sailShape.quadraticCurveTo(3.8, 8.4, 4.9, 1.8); // sweeping trailing edge toward stern
  // Deep concave cutout arch at the stern foot (ref 101_mui_ca_mau_con_tau_gps0001.jpg)
  sailShape.quadraticCurveTo(2.4, 3.6, 0.4, 0.0);
  sailShape.closePath();

  const sailGeo = new THREE.ExtrudeGeometry(sailShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 2
  });
  sailGeo.translate(0, 0, -0.36);
  sailGeo.rotateY(Math.PI * 0.5);
  sailGeo.translate(0, deckY + 4.4, shipZ - 0.6);
  shipParts.push(colorizeGeometry(sailGeo, '#f2ede2'));

  // 4 Shortened Raised Horizontal White Relief Tabs toward trailing edge of concrete sail (NEVER cutting across "MŨI CÀ MAU" text — ref 35, 101!)
  const ribSpecs: Array<[number, number, number]> = [
    [deckY + 7.4, 1.85, shipZ - 2.15],
    [deckY + 10.2, 1.65, shipZ - 2.05],
    [deckY + 13.0, 1.40, shipZ - 1.95],
    [deckY + 15.8, 1.15, shipZ - 1.85]
  ];
  for (const [ry, rLen, rz] of ribSpecs) {
    addColoredBox(shipParts, '#fbf8f0', 0.96, 0.24, rLen, 0, ry, rz);
  }

  // Waving Vietnam Flag atop Sail Peak + Readable Red "MŨI CÀ MAU" Plaques Facing Outward on BOTH Sides of Sail!
  const sailPeakFlagMat = ctx.sharedShaders
    ? ctx.sharedShaders.getWavingFlag({ waveScale: 0.25, showStar: true }).material
    : (() => {
      const res = createWavingSilkFlagMaterial({ waveScale: 0.25, showStar: true });
      ctx.extraMaterials.push(res.material);
      ctx.foliageWindUniforms.push(res.uniforms);
      return res.material;
    })();
  const spFlagGeo = new THREE.PlaneGeometry(3.0, 2.0, 10, 4);
  spFlagGeo.translate(1.5, 0, 0);
  const spFlagMesh = new THREE.Mesh(spFlagGeo, sailPeakFlagMat);
  spFlagMesh.position.set(0, deckY + 22.0, shipZ - 0.6);
  group.add(spFlagMesh);

  // FIXED P0: Mount red "MŨI CÀ MAU" lettering correctly facing OUTWARD on BOTH West (-X) and East (+X) sail faces!
  for (const sx of [-1, 1]) {
    const conTauSign = createSignagePlaqueMesh(
      {
        text: 'MŨI CÀ MAU',
        subText: '8°37\'30" Bắc 104°43\' Đông',
        width: 4.3,
        height: 1.55,
        style: 'stone',
        bgColor: '#f2ede2',
        textColor: '#b82018',
        borderColor: '#f2ede2',
        motifSeed: 1010
      },
      ctx
    );
    conTauSign.name = sx < 0 ? 'MuiCaMauSailSignWest' : 'MuiCaMauSailSignEast';
    conTauSign.rotation.y = sx < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    conTauSign.position.set(sx * 0.48, deckY + 11.6, shipZ - 0.5);
    group.add(conTauSign);
  }

  // 4. 64 Arching-Root Coastal Mangrove Trees (*Cây Đước*) + Dark Tidal Mudflats & Pneumatophore Breathing Roots (*Rễ Thở*)!
  const mangBarkParts: THREE.BufferGeometry[] = [];
  const mangLeafParts: THREE.BufferGeometry[] = [];
  const randMang = mulberry32(44109);
  let mangCount = 0;
  for (let a = 0; a < 220 && mangCount < 64; a++) {
    const side = a % 2 === 0 ? -1 : 1;
    const mx = side * (6.8 + randMang() * 24.0);
    const mz = 445.0 + randMang() * 58.0;
    // Phase 1 Fix: Keep ALL buildings, museums, restaurants, watchtower, pavilions & monuments cleanly clear of mangroves!
    if (Math.hypot(mx - fcx, mz - fcz) < 11.0) continue;
    if (Math.hypot(mx, mz - 491.0) < 13.0) continue;
    if (Math.hypot(mx - 11.5, mz - 452.0) < 8.5) continue; // Ecology Museum
    if (Math.hypot(mx + 16.5, mz - 463.5) < 6.5) continue; // Watchtower
    if (Math.hypot(mx + 16.5, mz - 474.0) < 8.0) continue; // Stilt Restaurant #1
    if (Math.hypot(mx + 27.2, mz - 474.0) < 7.5) continue; // Stilt Restaurant #2
    if (Math.hypot(mx + 16.5, mz - 492.0) < 8.0) continue; // Đền Lạc Long Quân
    if (Math.hypot(mx - 15.5, mz - 492.0) < 7.5) continue; // Ca Mau Mud Crab
    if (Math.hypot(mx + 5.6, mz - 456.0) < 5.5) continue; // Rest Pavilion W
    if (Math.hypot(mx - 5.6, mz - 476.0) < 5.5) continue; // Rest Pavilion E
    if (Math.hypot(mx - 31.7, mz - 480.0) < 5.5) continue; // Oyster Watch-Hut
    if (Math.hypot(mx + 32.0, mz - 484.0) < 6.5) continue; // Dried-Shrimp Pier
    if (Math.hypot(mx - (fcx + 10.0), mz - (fcz + 4.0)) < 6.0) continue; // Drum Pavilion
    const m = createMangroveTreeParts(mx, 0.25, mz, 0.85 + randMang() * 0.45, 300 + a);
    mangBarkParts.push(...m.barkParts);
    mangLeafParts.push(...m.leafParts);
    // Dark alluvial tidal mudflat mound + spiky pneumatophore breathing roots (*rễ thở*) poking through mud (ref 102)
    if (mangCount % 2 === 0) {
      const mud = new THREE.CylinderGeometry(1.75 + randMang() * 0.9, 2.35 + randMang() * 1.1, 0.36, 9);
      mud.translate(mx, -0.04, mz);
      shipParts.push(colorizeGeometry(mud, '#463d34'));
      for (let br = 0; br < 6; br++) {
        const ba = (br / 6) * Math.PI * 2 + randMang() * 0.5;
        const bd = 0.85 + randMang() * 1.15;
        addCyl(mangBarkParts, 0.018, 0.036, 0.55 + randMang() * 0.35, 5, mx + Math.cos(ba) * bd, 0.24, mz + Math.sin(ba) * bd);
      }
    }
    mangCount++;
  }
  // [155][156][157] Offshore coastal tetrapod wave-breakers, crab-trap stakes & 2 additional thatched-canopy Vỏ Lãi boats
  for (let s = -4; s <= 4; s++) {
    addBox(graniteParts, 4.8, 1.35, 1.2, s * 6.2, 0.45, 512.0 + Math.abs(s) * 0.6);
    addCyl(graniteParts, 0.25, 0.42, 0.95, 4, s * 6.2 + 1.8, 0.62, 513.4);
  }
  for (const [tx, tz] of [[-13, 466], [-11, 468], [13, 464], [15, 467]]) {
    addCyl(woodParts, 0.04, 0.05, 1.8, 4, tx, 0.5, tz);
  }
  for (const [vx, vz, vyaw] of [
    [-22.0, 518.0, 0.32],
    [24.0, 516.0, -0.38]
  ]) {
    const vlLen = 8.4;
    const vlBeam = 1.45;
    const vlHull = new THREE.BoxGeometry(vlBeam, 0.52, vlLen, 4, 2, 12);
    const vp = vlHull.attributes.position;
    for (let i = 0; i < vp.count; i++) {
      let x = vp.getX(i);
      let y = vp.getY(i);
      const z = vp.getZ(i);
      const tz = z / (vlLen * 0.5);
      const planW = Math.pow(Math.max(0.05, 1.0 - Math.pow(Math.abs(tz), 1.75)), 0.62);
      const sheer = 0.32 * Math.pow(Math.abs(tz), 2.1);
      x *= planW;
      y += sheer + 0.16;
      vp.setXYZ(i, x, y, z);
    }
    vlHull.computeVertexNormals();
    vlHull.rotateY(vyaw);
    vlHull.translate(vx, 0.04, vz);
    shipParts.push(colorizeGeometry(vlHull, '#2972a6'));
    // Wooden gunwale benches & long-tail motor shaft on each Vỏ Lãi
    addColoredBox(shipParts, '#7a4d28', 0.95, 0.08, 0.32, vx, 0.46, vz, vyaw);
    addColoredCylinder(shipParts, '#b8bec4', 0.028, 0.028, 2.6, 5, vx - Math.sin(vyaw) * 4.5, 0.36, vz - Math.cos(vyaw) * 4.5, vyaw, Math.PI * 0.5 + 0.22, 0);
  }
  const mangLeafMat = new THREE.MeshStandardMaterial({ color: '#2b6a2c', roughness: 0.62 });
  ctx.extraMaterials.push(mangLeafMat);
  group.add(
    makeMergedMesh('MuiCaMauMangroveRootsAndTrunks', mangBarkParts, ctx.materials.bark),
    makeMergedMesh('MuiCaMauMangroveCanopies', mangLeafParts, mangLeafMat)
  );

  const conTauMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.64,
    metalness: 0.08
  });
  ctx.extraMaterials.push(conTauMat);

  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (341–360) — Low-Poly, castShadow=false
  // ==========================================================================
  const cmW2Wood: THREE.BufferGeometry[] = [];
  const cmW2Granite: THREE.BufferGeometry[] = [];
  const cmW2Ship: THREE.BufferGeometry[] = [];

  // [341] Mũi Cà Mau Mangrove Ecology Museum (Nhà Trưng Bày Sinh Thái Rừng Ngập Mặn) flanking boardwalk entry
  const musX = 11.5;
  const musZ = 452.0;
  addBox(cmW2Wood, 9.2, 0.26, 7.2, musX, deckY, musZ);
  for (const ox of [-4.0, 4.0]) {
    for (const oz of [-3.0, 3.0]) {
      addCyl(cmW2Wood, 0.16, 0.18, 4.2, 6, musX + ox, 0.1, musZ + oz);
    }
  }
  addColoredBox(cmW2Ship, '#e6dfd0', 8.2, 3.2, 6.2, musX, deckY + 1.72, musZ);
  addColoredBox(cmW2Ship, '#243a4d', 6.4, 1.6, 0.18, musX - 4.15, deckY + 1.85, musZ);
  const musRoof = createHippedRoofGeometry(10.2, 8.2, 6.4, 0.6, 1.85);
  musRoof.translate(musX, deckY + 3.32, musZ);
  cmW2Ship.push(colorizeGeometry(musRoof, '#2b6a8a'));

  // [342] Coastal Wooden Mangrove Watchtower (Đài Quan Sát Đất Mũi — Phase 1 Fix: moved to (-16.5, 463.5) clear of Spur Viewing Platform!)
  const wtX = -16.5;
  const wtZ = 463.5;
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(cmW2Wood, 0.14, 0.18, 15.6, 6, wtX + ox, 6.0, wtZ + oz);
    }
  }
  for (const ty of [4.2, 8.2, 12.2]) {
    addBox(cmW2Wood, 4.2, 0.22, 4.2, wtX, ty, wtZ);
  }
  const cmWtRoof = createHippedRoofGeometry(5.2, 5.2, 0.4, 0.4, 1.55);
  cmWtRoof.translate(wtX, 13.8, wtZ);
  cmW2Ship.push(colorizeGeometry(cmWtRoof, '#9c3628'));

  // [343] GPS 0001 Monument perimeter bronze chain-railings linking 4 corner bollards
  for (const s of [-4.2, 4.2]) {
    addColoredBox(cmW2Ship, '#8c6828', 8.4, 0.06, 0.06, 0, deckY + 0.68, gpsZ + s);
    addColoredBox(cmW2Ship, '#8c6828', 0.06, 0.06, 8.4, s, deckY + 0.68, gpsZ);
  }
  // [344] Hanoi Flag Tower bronze plaque gallery & ceremonial red-carpet entrance steps
  addColoredBox(cmW2Ship, '#a8241e', 2.4, 0.06, 2.6, fcx, fcy + 1.14, 467.8);
  for (const sx of [-3.2, 3.2]) {
    addColoredBox(cmW2Ship, '#7a5228', 1.4, 0.85, 0.12, fcx + sx, fcy + 1.4, 468.25);
  }
  // [345][346] Đền Thờ Lạc Long Quân interior altar + bronze drums & Monumental Tượng Mẹ Âu Cơ sculpture
  addBox(cmW2Wood, 2.4, 0.92, 0.95, llqX, deckY + 1.12, llqZ + 1.2);
  addColoredCylinder(cmW2Ship, '#7a5426', 0.36, 0.36, 0.55, 6, llqX - 1.8, deckY + 0.95, llqZ + 0.8);
  addColoredCylinder(cmW2Ship, '#7a5426', 0.36, 0.36, 0.55, 6, llqX + 1.8, deckY + 0.95, llqZ + 0.8);
  // Tượng Mẹ Âu Cơ granite-pedestal sculpture beside Đền Thờ Lạc Long Quân (foundation grounded to seabed!)
  addBox(cmW2Granite, 2.4, deckY + 3.6, 2.4, llqX, (deckY + 1.35 - 2.25) * 0.5, llqZ - 5.2);
  addCyl(cmW2Granite, 0.42, 0.62, 2.65, 6, llqX, deckY + 2.68, llqZ - 5.2);
  // [347] Ca Mau Mud Crab Monument perimeter stone bench ring & bilingual info plaque
  for (const side of [-3.2, 3.2]) {
    addBox(cmW2Granite, 0.55, 0.45, 2.2, crabX + side, deckY + 0.24, crabZ);
  }
  addBox(cmW2Granite, 1.1, 1.05, 0.28, crabX, deckY + 0.52, crabZ - 3.2);
  // [348][349][358] Stilt-House Seafood Restaurant tables/stools, live-crab holding cages & mudflat boat-landing steps
  for (const tx of [-18.5, -14.5]) {
    addBox(cmW2Wood, 1.5, 0.76, 1.0, tx, deckY + 0.58, 474.0);
    addColoredBox(cmW2Ship, '#2678b5', 0.38, 0.42, 0.38, tx, deckY + 0.40, 475.1);
  }
  addBox(cmW2Wood, 1.4, 0.65, 1.4, -20.5, 0.35, 474.0); // crab holding cage
  addBox(cmW2Wood, 1.6, 0.18, 3.2, -16.5, 1.1, 479.0, 0, 0.38, 0); // boat-landing steps
  // [350] Mangrove ecology spur trail end viewing platform (grounded on 4 pilings)
  addBox(cmW2Wood, 3.6, 0.20, 3.6, -16.5, deckY - 0.1, 458.0);
  addBox(cmW2Wood, 0.12, 0.95, 3.6, -18.2, deckY + 0.42, 458.0);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cmW2Wood, 0.10, 0.12, deckY + 2.0, 5, -16.5 + ox, (deckY - 2.1) * 0.5, 458.0 + oz);
    }
  }
  // [351][352] Seaward concrete embankment breakwater promenade & tidal-gauge wind-vane mast
  addBox(cmW2Granite, 26.0, 0.45, 2.6, 0, 1.25, 510.2);
  addCyl(cmW2Granite, 0.08, 0.12, 6.2, 5, 26.0, 3.4, 512.0);
  addColoredBox(cmW2Ship, '#e64232', 0.95, 0.18, 0.08, 26.0, 6.3, 512.0);
  // [353][354] Con Tàu Mũi Cà Mau gangway handrails, life-ring buoys & bow-wave white foam crest
  for (const sx of [-1.85, 1.85]) {
    addBox(cmW2Wood, 0.10, 0.85, 3.6, sx, deckY + 1.45, shipZ - 8.2);
    addColoredCylinder(cmW2Ship, '#e85a24', 0.32, 0.32, 0.12, 6, sx * 1.9, deckY + 3.8, shipZ - 2.0, 0, 0, Math.PI * 0.5);
  }
  addColoredCone(cmW2Ship, '#f4f6f8', 2.4, 1.2, 6, 0, deckY + 1.8, shipZ + 9.2);
  // [355] Southern viewing terrace brass coastal binoculars overlooking Hòn Khoai Island
  for (const bxB of [-4.5, 4.5]) {
    addCyl(cmW2Granite, 0.07, 0.10, 1.35, 5, bxB, deckY + 0.68, 501.2);
    addColoredBox(cmW2Ship, '#d4a638', 0.26, 0.16, 0.42, bxB, deckY + 1.42, 501.2);
  }
  // [356] Traditional Cà Mau Đáy Hàng Khơi tidal stake-net fishing rig in western mudflat
  for (const ox of [-26.0, -22.0]) {
    addCyl(cmW2Wood, 0.06, 0.08, 3.4, 5, ox, 1.4, 488.0);
  }
  addBox(cmW2Wood, 4.2, 0.08, 0.08, -24.0, 2.8, 488.0);
  // [357] Boardwalk Entry Welcome Archway at z = 444
  for (const sx of [-4.1, 4.1]) {
    addCyl(cmW2Wood, 0.18, 0.22, 4.8, 6, sx, deckY + 2.2, 445.2);
  }
  addColoredBox(cmW2Ship, '#b82820', 8.8, 0.85, 0.32, 0, deckY + 4.45, 445.2);
  // [359][360] Granite coastal km marker, solar weather station & coastal flower planter boxes near Flag Tower
  addBox(cmW2Granite, 0.72, 1.15, 0.32, fcx - 8.5, fcy + 0.58, 468.0);
  addCyl(cmW2Granite, 0.05, 0.07, 2.6, 5, fcx + 8.5, fcy + 1.3, 468.0);
  addColoredBox(cmW2Ship, '#234a78', 0.65, 0.06, 0.45, fcx + 8.5, fcy + 2.65, 468.0);
  for (const sx of [-4.2, 4.2]) {
    addBox(cmW2Granite, 1.8, 0.48, 0.85, fcx + sx, fcy + 0.24, 464.5);
    addColoredCone(cmW2Ship, '#d83878', 0.45, 0.55, 5, fcx + sx, fcy + 0.72, 464.5);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (721–746) — Low-Poly, castShadow=false
  // ==========================================================================
  const cmW3Wood: THREE.BufferGeometry[] = [];
  const cmW3Granite: THREE.BufferGeometry[] = [];
  const cmW3Ship: THREE.BufferGeometry[] = [];

  // [721] 2 Elevated Mangrove Boardwalk Rest Pavilions (Chòi Nghỉ Rừng Đước) with pilings grounded to -2.0m seabed
  for (const [px, pz] of [[-5.6, 456.0], [5.6, 476.0]]) {
    addBox(cmW3Wood, 4.4, 0.22, 4.4, px, deckY, pz);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addCyl(cmW3Wood, 0.10, 0.12, deckY + 5.0, 5, px + ox, (deckY + 3.0 - 2.0) * 0.5, pz + oz);
      }
    }
    const pvR = createHippedRoofGeometry(5.2, 5.2, 0.6, 0.6, 1.35);
    pvR.translate(px, deckY + 3.0, pz);
    cmW3Ship.push(colorizeGeometry(pvR, '#9e3b2a'));
    addBox(cmW3Wood, 2.2, 0.45, 0.52, px, deckY + 0.34, pz);
  }
  // [722][723][724] Tidal Oyster & Blood-Cockle Farm (Bãi Nuôi Hàu & Sò Huyết) + Watch-Hut on tall stilts + Harvest Vỏ Lãi skiff
  const oyX = 24.5;
  const oyZ = 478.0;
  for (let gx = 0; gx < 4; gx++) {
    for (let gz = 0; gz < 4; gz++) {
      const sxO = oyX - 4.5 + gx * 3.0;
      const szO = oyZ - 4.5 + gz * 3.0;
      addCyl(cmW3Wood, 0.05, 0.07, 2.8, 5, sxO, 0.2, szO); // grounded bamboo oyster stake
    }
    addBox(cmW3Wood, 9.6, 0.08, 0.08, oyX, 1.25, oyZ - 4.5 + gx * 3.0);
  }
  // Oyster farm watch-hut (Chòi Canh Hàu) on 4 tall grounded pilings
  const ohX = oyX + 7.2;
  const ohZ = oyZ + 2.0;
  for (const ox of [-1.4, 1.4]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(cmW3Wood, 0.09, 0.11, 6.2, 5, ohX + ox, 1.3, ohZ + oz);
    }
  }
  addBox(cmW3Wood, 3.2, 0.18, 3.2, ohX, 2.2, ohZ);
  const ohR = createHippedRoofGeometry(3.8, 3.8, 0.5, 0.5, 1.1);
  ohR.translate(ohX, 4.35, ohZ);
  cmW3Ship.push(colorizeGeometry(ohR, '#2c6b8e'));
  // Moored oyster harvest Vỏ Lãi skiff
  addColoredBox(cmW3Ship, '#266c9e', 1.15, 0.38, 5.2, oyX - 6.5, 0.18, oyZ + 4.5, 0.35);
  // [725][726][727][728][729][744][745] GPS 0001 cardinal plaques, Km 2436 step-ring, Con Tàu promenade & captain's wheel, Flag Tower lanterns, Southernmost Stone Marker & Archway finial
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2;
    addColoredBox(cmW3Ship, '#c4962c', 0.85, 0.12, 0.45, Math.sin(ca) * 3.6, deckY + 0.08, gpsZ + Math.cos(ca) * 3.6, ca);
  }
  addCyl(cmW3Granite, 2.6, 2.8, 0.28, 8, 0, deckY + 0.14, gpsZ - 9.5); // Km 2436 step-ring
  addBox(cmW3Wood, 0.65, 1.15, 0.45, 0, deckY + 4.2, shipZ + 1.5); // Con Tàu captain's wheel pedestal
  addColoredCylinder(cmW3Ship, '#d4a638', 0.42, 0.42, 0.08, 6, 0, deckY + 4.85, shipZ + 1.2, 0, Math.PI * 0.5, 0);
  // Southernmost Land-Point Stone Marker ("ĐIỂM CỰC NAM TỔ QUỐC")
  addBox(cmW3Granite, 2.4, 2.2, 0.55, -8.5, deckY + 1.1, 500.5);
  addColoredBox(cmW3Ship, '#c82820', 1.9, 1.15, 0.60, -8.5, deckY + 1.25, 500.5);
  // Welcome Archway gilded roof-crest finial seated flush on top beam
  addColoredCone(cmW3Ship, '#d8a828', 0.35, 0.65, 5, 0, deckY + 5.15, 445.2);
  // [730][731][732][733][734][735][736][737][738][739][740][741][742][743][746] Đền Lạc Long Quân Tam Quan gate, incense tripod, Crab deck extension, 2nd Stilt Seafood Pavilion, Drying-shrimp racks, Watchtower cross-bracing, Western Beacon Tower & Pier lanterns
  for (const sx of [-2.4, 2.4]) {
    addCyl(cmW3Wood, 0.14, 0.16, deckY + 5.2, 5, llqX + sx, (deckY + 3.2 - 2.0) * 0.5, llqZ - 8.2);
  }
  addColoredBox(cmW3Ship, '#a8261e', 5.8, 0.65, 0.36, llqX, deckY + 3.35, llqZ - 8.2);
  addColoredCylinder(cmW3Ship, '#8c6428', 0.38, 0.32, 0.72, 6, llqX, deckY + 0.65, llqZ - 2.4); // bronze incense tripod
  // Second Đất Mũi Stilt Seafood Pavilion + drying-shrimp bamboo racks (Phase 1 Fix: shifted west to -27.2 clear of First Restaurant!)
  const sfX = -27.2;
  const sfZ = 474.0;
  addBox(cmW3Wood, 6.4, 0.22, 5.4, sfX, deckY, sfZ);
  for (const ox of [-2.8, 2.8]) {
    for (const oz of [-2.3, 2.3]) {
      addCyl(cmW3Wood, 0.12, 0.14, deckY + 5.2, 5, sfX + ox, (deckY + 3.2 - 2.0) * 0.5, sfZ + oz);
    }
  }
  const sfR = createHippedRoofGeometry(7.2, 6.2, 1.4, 0.6, 1.45);
  sfR.translate(sfX, deckY + 3.2, sfZ);
  cmW3Ship.push(colorizeGeometry(sfR, '#9e3826'));
  addColoredBox(cmW3Ship, '#e07a52', 2.4, 0.08, 1.4, sfX + 4.4, deckY + 0.85, sfZ + 1.5); // drying-shrimp rack
  // Red-and-white coastal navigation beacon on western breakwater spur
  addCyl(cmW3Granite, 0.85, 1.15, 2.4, 6, -24.0, 0.8, 511.5);
  addColoredCylinder(cmW3Ship, '#d43228', 0.38, 0.52, 4.8, 6, -24.0, 4.4, 511.5);
  addColoredCylinder(cmW3Ship, '#f4f4ee', 0.32, 0.38, 2.2, 6, -24.0, 7.9, 511.5);
  // Mangrove Ecology Museum entrance porch & Watchtower top binoculars
  addBox(cmW3Wood, 3.2, 0.22, 2.4, musX - 5.6, deckY, musZ);
  addColoredBox(cmW3Ship, '#d4a638', 0.28, 0.18, 0.45, wtX, 13.1, wtZ + 1.9);

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1121–1146) — Low-Poly, castShadow=false
  // ==========================================================================
  const cmW4Wood: THREE.BufferGeometry[] = [];
  const cmW4Granite: THREE.BufferGeometry[] = [];
  const cmW4Ship: THREE.BufferGeometry[] = [];

  // [1121] Đất Mũi East Mangrove Eco-Walkway Loop (x = 18..28, z = 456..466) on deep seabed pilings
  addBox(cmW4Wood, 10.5, 0.20, 2.0, 22.0, deckY, 456.0);
  addBox(cmW4Wood, 2.0, 0.20, 12.0, 27.2, deckY, 461.5);
  for (const [px, pz] of [[18.0, 456.0], [27.2, 456.0], [27.2, 462.0], [27.2, 467.0]]) {
    addCyl(cmW4Wood, 0.12, 0.14, deckY + 2.4, 5, px, (deckY - 2.4) * 0.5, pz);
  }
  // [1122] Traditional Cà Mau Dried-Shrimp (Tôm Khô) Drying Pier (-32, 484) with grounded stilts & 4 crimson trays
  const dsCmX = -32.0;
  const dsCmZ = 484.0;
  addBox(cmW4Wood, 7.6, 0.22, 5.4, dsCmX, deckY, dsCmZ);
  for (const ox of [-3.4, 3.4]) {
    for (const oz of [-2.4, 2.4]) {
      addCyl(cmW4Wood, 0.12, 0.14, deckY + 2.4, 5, dsCmX + ox, (deckY - 2.4) * 0.5, dsCmZ + oz);
    }
  }
  for (let tr = 0; tr < 4; tr++) {
    addColoredBox(cmW4Ship, '#e05c38', 1.4, 0.08, 2.0, dsCmX - 2.4 + tr * 1.6, deckY + 0.85, dsCmZ);
  }
  // [1123] Hòn Khoai Offshore Lookout Deck (14, 508) & [1124][1125] Cột Cờ Hà Nội Drum Pavilion & Ceremonial Cannons
  addBox(cmW4Granite, 5.4, 2.2, 4.2, 14.0, 0.8, 508.0);
  addBox(cmW4Wood, 5.4, 0.85, 0.16, 14.0, 2.35, 510.0);
  const dpX = fcx + 10.0;
  const dpZ = fcz + 4.0;
  const dpY = ctx.getHeight(dpX, dpZ);
  addBox(cmW4Granite, 4.6, 0.52, 4.6, dpX, dpY + 0.26, dpZ);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.8, 1.8]) {
      addColoredCylinder(cmW4Ship, '#9c241c', 0.14, 0.16, 3.4, 5, dpX + ox, dpY + 2.05, dpZ + oz);
    }
  }
  const dpR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
  dpR.translate(dpX, dpY + 3.70, dpZ);
  cmW4Ship.push(colorizeGeometry(dpR, '#a83628'));
  addColoredCylinder(cmW4Ship, '#b82820', 0.58, 0.58, 1.05, 6, dpX, dpY + 1.65, dpZ, 0, Math.PI * 0.5, 0);
  for (const sx of [-5.5, 5.5]) {
    addBox(cmW4Granite, 1.6, 0.65, 1.2, fcx + sx, fcy + 0.32, fcz - 7.5);
    addColoredCylinder(cmW4Ship, '#5a4426', 0.14, 0.22, 2.2, 6, fcx + sx, fcy + 0.92, fcz - 7.5, 0, Math.PI * 0.5, 0);
  }
  // [1126–1146] Con Tàu Floodlights, Mangrove Nursery Beds (-12, 448), Stilt Restaurant Link, Ba Khía Kiosk (10.5, 445) & East Tidal Beacon (30, 514)
  addBox(cmW4Wood, 4.8, 0.22, 2.4, -21.8, deckY, 474.0); // link bridge between stilt restaurants
  addBox(cmW4Wood, 5.2, 0.45, 3.2, -12.0, 0.45, 448.0); // mangrove nursery bed
  addColoredBox(cmW4Ship, '#2f7a2e', 4.6, 0.42, 2.6, -12.0, 0.85, 448.0);
  // Souvenir & Ba Khía Kiosk (10.5, 445) on grounded stilts
  addBox(cmW4Wood, 4.4, 0.22, 3.6, 10.5, deckY, 445.0);
  for (const ox of [-1.9, 1.9]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cmW4Wood, 0.09, 0.11, deckY + 4.6, 5, 10.5 + ox, (deckY + 2.8 - 1.8) * 0.5, 445.0 + oz);
    }
  }
  const bkR = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bkR.translate(10.5, deckY + 2.75, 445.0);
  cmW4Ship.push(colorizeGeometry(bkR, '#2b6a8a'));
  // East Tidal-Depth Marker Tower (30, 514) & North Boardwalk Twin Flagpoles
  addCyl(cmW4Granite, 0.85, 1.15, 2.2, 6, 30.0, 0.7, 514.0);
  addColoredCylinder(cmW4Ship, '#d43228', 0.32, 0.45, 4.6, 6, 30.0, 4.1, 514.0);
  for (const sx of [-5.5, 5.5]) {
    addCyl(cmW4Granite, 0.06, 0.09, 6.2, 5, sx, deckY + 3.0, 443.5);
    addColoredBox(cmW4Ship, '#c82820', 1.4, 0.75, 0.08, sx + 0.7, deckY + 5.6, 443.5);
  }

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1521–1546) — Low-Poly, castShadow=false
  // ==========================================================================
  const cmW5Wood: THREE.BufferGeometry[] = [];
  const cmW5Granite: THREE.BufferGeometry[] = [];
  const cmW5Ship: THREE.BufferGeometry[] = [];

  // [1521][1522] Mangrove Boardwalk Rain-Shelter Gazebos #1 (-26, 460) & #2 (27.2, 462) on deep seabed pilings
  for (const [gx, gz] of [[-26.0, 460.0], [27.2, 462.0]]) {
    addBox(cmW5Wood, 4.6, 0.22, 4.6, gx, deckY, gz);
    for (const ox of [-1.9, 1.9]) {
      for (const oz of [-1.9, 1.9]) {
        addCyl(cmW5Wood, 0.10, 0.12, deckY + 5.0, 5, gx + ox, (deckY + 2.8 - 2.2) * 0.5, gz + oz);
      }
    }
    const gR = createHippedRoofGeometry(5.4, 5.4, 1.2, 1.2, 1.35);
    gR.translate(gx, deckY + 2.75, gz);
    cmW5Ship.push(colorizeGeometry(gR, '#a83628'));
    addBox(cmW5Wood, 2.6, 0.45, 0.55, gx, deckY + 0.25, gz);
  }
  // [1523–1525] Đất Mũi Coastal Seafood-Landing Pier (-38, 474), Crab Cages & Moored Coastal Fishing Boat (-42.5, 476)
  addBox(cmW5Wood, 6.8, 0.22, 5.2, -38.0, deckY, 474.0);
  for (const ox of [-3.0, 3.0]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW5Wood, 0.12, 0.14, deckY + 2.4, 5, -38.0 + ox, (deckY - 2.4) * 0.5, 474.0 + oz);
    }
  }
  for (let cg = 0; cg < 4; cg++) {
    addColoredBox(cmW5Ship, '#c4a462', 0.95, 0.45, 0.95, -39.5 + cg * 1.1, 0.18, 477.5); // mud-crab cages
  }
  addColoredBox(cmW5Ship, '#1e5e9c', 2.4, 0.85, 7.6, -42.5, 0.42, 476.0, 0.12); // fishing boat hull
  addColoredBox(cmW5Ship, '#f0ece0', 1.6, 1.25, 2.2, -42.5, 1.42, 476.0, 0.12); // wheelhouse
  // [1526][1527] Cột Cờ Hà Nội Ceremonial Incense Pavilion (fcx - 10, fcz + 4) & Western Compass-Rose Stone Terrace (-14, 508)
  const ipCmX = fcx - 10.0;
  const ipCmZ = fcz + 4.0;
  const ipCmY = ctx.getHeight(ipCmX, ipCmZ);
  addBox(cmW5Granite, 4.6, 0.52, 4.6, ipCmX, ipCmY + 0.26, ipCmZ);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.8, 1.8]) {
      addColoredCylinder(cmW5Ship, '#9c241c', 0.14, 0.16, 3.4, 5, ipCmX + ox, ipCmY + 2.05, ipCmZ + oz);
    }
  }
  const ipCmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
  ipCmR.translate(ipCmX, ipCmY + 3.70, ipCmZ);
  cmW5Ship.push(colorizeGeometry(ipCmR, '#a83628'));
  addColoredCylinder(cmW5Ship, '#5a4426', 0.42, 0.34, 0.78, 6, ipCmX, ipCmY + 0.85, ipCmZ); // bronze censer
  addBox(cmW5Granite, 5.4, 2.2, 4.2, -14.0, 0.8, 508.0); // Western compass terrace
  addBox(cmW5Wood, 5.4, 0.85, 0.16, -14.0, 2.35, 510.0);
  // [1528–1546] Coastal Armor Blocks, Solar Lamp Posts, Mangrove Nursery Bed #2, Oyster Sorting Shed, Kayaks & Western Tidal Buoy
  for (let tb = 0; tb < 6; tb++) {
    addCyl(cmW5Granite, 0.65, 0.95, 1.1, 5, -20.0 + tb * 8.0, 0.45, 513.5); // coastal erosion armor blocks
  }
  for (const [lx, lz] of [[-4.5, 450.0], [4.5, 450.0], [-4.5, 458.0], [4.5, 458.0], [27.2, 456.0], [27.2, 466.0]]) {
    addCyl(cmW5Wood, 0.05, 0.07, 3.4, 5, lx, deckY + 1.65, lz);
    addColoredBox(cmW5Ship, '#ffe89a', 0.24, 0.22, 0.24, lx, deckY + 3.40, lz);
  }
  addBox(cmW5Wood, 5.2, 0.45, 3.2, -18.0, 0.45, 448.0); // mangrove nursery bed #2
  addColoredBox(cmW5Ship, '#2f7a2e', 4.6, 0.42, 2.6, -18.0, 0.85, 448.0);
  addBox(cmW5Wood, 4.8, 0.24, 3.8, oyX + 6.5, 0.22, oyZ + 11.5); // oyster floating sorting deck
  addColoredBox(cmW5Ship, '#d43228', 0.85, 0.35, 3.2, -18.0, 0.24, 456.0); // kayak #1
  addColoredBox(cmW5Ship, '#f0c422', 0.85, 0.35, 3.2, -16.5, 0.24, 456.0); // kayak #2
  addColoredCylinder(cmW5Ship, '#2e8b42', 0.32, 0.42, 1.4, 6, -36.0, 0.65, 510.0); // western green channel buoy

  // ==========================================================================
  // WAVE 6 REAL-PHOTO VISUAL QC UPGRADES (1921–1946) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cmW6Wood: THREE.BufferGeometry[] = [];
  const cmW6Granite: THREE.BufferGeometry[] = [];
  const cmW6Ship: THREE.BufferGeometry[] = [];

  // [1921–1924] Far-East Mangrove Eco-Boardwalk Viewing Pavilion (34, 474) & Far-West Oyster-Harvest Pier (-34, 456)
  addBox(cmW6Wood, 5.2, 0.22, 5.2, 34.0, deckY, 474.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW6Wood, 0.10, 0.12, deckY + 5.0, 4, 34.0 + ox, (deckY + 2.8 - 2.2) * 0.5, 474.0 + oz);
    }
  }
  const evCmR = createHippedRoofGeometry(6.0, 6.0, 1.2, 1.2, 1.45);
  evCmR.translate(34.0, deckY + 2.75, 474.0);
  cmW6Ship.push(colorizeGeometry(evCmR, '#a83628'));
  addBox(cmW6Wood, 2.6, 0.45, 0.55, 34.0, deckY + 0.25, 474.0);
  // Far-West Oyster-Harvest Pier (-34, 456) + Moored Oyster Skiff (-38.5, 458)
  addBox(cmW6Wood, 6.2, 0.22, 4.8, -34.0, deckY, 456.0);
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cmW6Wood, 0.12, 0.14, deckY + 2.4, 4, -34.0 + ox, (deckY - 2.4) * 0.5, 456.0 + oz);
    }
  }
  addColoredBox(cmW6Ship, '#1e5e9c', 2.0, 0.72, 6.4, -38.5, 0.36, 458.0, -0.14); // oyster skiff
  // [1925][1926] Cột Cờ Hà Nội East Ceremonial Bell Pavilion (fcx + 12, fcz + 4)
  const bpCmX = fcx + 12.0;
  const bpCmZ = fcz + 4.0;
  const bpCmY = ctx.getHeight(bpCmX, bpCmZ);
  addBox(cmW6Granite, 4.6, 0.52, 4.6, bpCmX, bpCmY + 0.26, bpCmZ);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.8, 1.8]) {
      addColoredCylinder(cmW6Ship, '#9c241c', 0.14, 0.16, 3.4, 4, bpCmX + ox, bpCmY + 2.05, bpCmZ + oz);
    }
  }
  const bpCmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
  bpCmR.translate(bpCmX, bpCmY + 3.70, bpCmZ);
  cmW6Ship.push(colorizeGeometry(bpCmR, '#a83628'));
  addColoredCylinder(cmW6Ship, '#5a4426', 0.36, 0.48, 0.92, 5, bpCmX, bpCmY + 2.15, bpCmZ); // ceremonial bronze bell
  // [1927–1946] Breakwater Bollards, Outer Armor Blocks, Solar Lamps, Mangrove Nursery Bed #3, Drying Canopy & East Red Buoy
  for (const sx of [-22.0, 22.0]) {
    addBox(cmW6Granite, 0.85, 1.15, 0.85, sx, 1.65, 508.5); // breakwater compass bollards
  }
  for (const ax of [-24.0, -12.0, 12.0, 24.0]) {
    addCyl(cmW6Granite, 0.65, 0.95, 1.1, 4, ax, 0.45, 515.5); // outer seaward armor blocks
  }
  for (const [lx, lz] of [[-26.0, 456.0], [-26.0, 468.0], [-34.0, 456.0], [-34.0, 468.0]]) {
    addCyl(cmW6Wood, 0.05, 0.07, 3.4, 4, lx, deckY + 1.65, lz);
    addColoredBox(cmW6Ship, '#ffe89a', 0.24, 0.22, 0.24, lx, deckY + 3.40, lz);
  }
  addBox(cmW6Wood, 5.2, 0.45, 3.2, 18.0, 0.45, 448.0); // mangrove nursery bed #3
  addColoredBox(cmW6Ship, '#2f7a2e', 4.6, 0.42, 2.6, 18.0, 0.85, 448.0);
  addBox(cmW6Granite, 1.2, 1.35, 0.45, 6.5, deckY + 0.68, gpsZ); // GPS 0001 bilingual plinth
  addBox(cmW6Wood, 3.6, 0.18, 2.4, -34.0, deckY + 2.4, 482.0); // dried-fish drying-rack canopy
  addColoredCylinder(cmW6Ship, '#c82820', 0.32, 0.42, 1.4, 5, 36.0, 0.65, 510.0); // eastern red channel buoy
  for (const sx of [-5.2, 5.2]) {
    addBox(cmW6Wood, 0.45, 2.8, 0.45, sx, deckY + 1.35, 444.5); // arrival welcome sign pylons
  }

  // ==========================================================================
  // WAVE 7 REAL-PHOTO VISUAL QC UPGRADES (2321–2346) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cmW7Wood: THREE.BufferGeometry[] = [];
  const cmW7Granite: THREE.BufferGeometry[] = [];
  const cmW7Ship: THREE.BufferGeometry[] = [];

  // [2321–2324] Far-West Mangrove Eco-Boardwalk Viewing Pavilion (-34, 474) & Far-East Crab-Landing Pier (+34, 456)
  addBox(cmW7Wood, 5.2, 0.22, 5.2, -34.0, deckY, 474.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW7Wood, 0.10, 0.12, deckY + 5.0, 4, -34.0 + ox, (deckY + 2.8 - 2.2) * 0.5, 474.0 + oz);
    }
  }
  const wvCmR = createHippedRoofGeometry(6.0, 6.0, 1.2, 1.2, 1.45);
  wvCmR.translate(-34.0, deckY + 2.75, 474.0);
  cmW7Ship.push(colorizeGeometry(wvCmR, '#a83628'));
  addBox(cmW7Wood, 2.6, 0.45, 0.55, -34.0, deckY + 0.25, 474.0);
  // Far-East Mud-Crab Landing Pier (+34, 456) + Moored Crab Skiff (+38.5, 458)
  addBox(cmW7Wood, 6.2, 0.22, 4.8, 34.0, deckY, 456.0);
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cmW7Wood, 0.12, 0.14, deckY + 2.4, 4, 34.0 + ox, (deckY - 2.4) * 0.5, 456.0 + oz);
    }
  }
  addColoredBox(cmW7Ship, '#1e5e9c', 2.0, 0.72, 6.4, 38.5, 0.36, 458.0, 0.14);
  // [2325][2326] Cột Cờ Hà Nội West Ceremonial Drum Pavilion (fcx - 12, fcz + 4)
  const dpCmX = fcx - 12.0;
  const dpCmZ = fcz + 4.0;
  const dpCmY = ctx.getHeight(dpCmX, dpCmZ);
  addBox(cmW7Granite, 4.6, 0.52, 4.6, dpCmX, dpCmY + 0.26, dpCmZ);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.8, 1.8]) {
      addColoredCylinder(cmW7Ship, '#9c241c', 0.14, 0.16, 3.4, 4, dpCmX + ox, dpCmY + 2.05, dpCmZ + oz);
    }
  }
  const dpCmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
  dpCmR.translate(dpCmX, dpCmY + 3.70, dpCmZ);
  cmW7Ship.push(colorizeGeometry(dpCmR, '#a83628'));
  addColoredCylinder(cmW7Ship, '#7a4a24', 0.48, 0.48, 0.85, 5, dpCmX, dpCmY + 2.05, dpCmZ, 0, Math.PI * 0.5, 0);
  // [2327–2346] Seaward Compass Plinth, Outer Armor Blocks, East Solar Lamps, Mangrove Nursery Bed #4, Drying Canopy & West Green Buoy
  addBox(cmW7Granite, 1.6, 1.15, 1.6, 0, 1.65, 511.5);
  for (const ax of [-30.0, -18.0, 18.0, 30.0]) {
    addCyl(cmW7Granite, 0.65, 0.95, 1.1, 4, ax, 0.45, 516.5);
  }
  for (const [lx, lz] of [[26.0, 456.0], [26.0, 468.0], [34.0, 456.0], [34.0, 468.0]]) {
    addCyl(cmW7Wood, 0.05, 0.07, 3.4, 4, lx, deckY + 1.65, lz);
    addColoredBox(cmW7Ship, '#ffe89a', 0.24, 0.22, 0.24, lx, deckY + 3.40, lz);
  }
  addBox(cmW7Wood, 5.2, 0.45, 3.2, -18.0, 0.45, 448.0); // Nursery bed #4
  addColoredBox(cmW7Ship, '#2f7a2e', 4.6, 0.42, 2.6, -18.0, 0.85, 448.0);
  addBox(cmW7Granite, 1.2, 1.35, 0.45, -6.5, deckY + 0.68, gpsZ); // GPS 0001 West distance plinth
  addBox(cmW7Wood, 3.6, 0.18, 2.4, 34.0, deckY + 2.4, 482.0); // East seafood drying canopy
  addColoredCylinder(cmW7Ship, '#248c3c', 0.32, 0.42, 1.4, 5, -36.0, 0.65, 510.0); // Western green channel buoy
  for (const sx of [-8.5, 8.5]) {
    addBox(cmW7Wood, 2.2, 0.46, 0.56, sx, deckY + 0.23, 444.5); // Arrival rest benches
  }

  // ==========================================================================
  // WAVE 8 REAL-PHOTO VISUAL QC UPGRADES (2721–2746) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cmW8Wood: THREE.BufferGeometry[] = [];
  const cmW8Granite: THREE.BufferGeometry[] = [];
  const cmW8Ship: THREE.BufferGeometry[] = [];

  // [2721–2724] Far-East Mangrove Eco-Boardwalk Viewing Pavilion (+34, 474) & Far-West Oyster-Landing Pier (-34, 464)
  addBox(cmW8Wood, 5.2, 0.22, 5.2, 34.0, deckY, 474.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW8Wood, 0.10, 0.12, deckY + 5.0, 4, 34.0 + ox, (deckY + 2.8 - 2.2) * 0.5, 474.0 + oz);
    }
  }
  const ev8CmR = createHippedRoofGeometry(6.0, 6.0, 1.2, 1.2, 1.45);
  ev8CmR.translate(34.0, deckY + 2.75, 474.0);
  cmW8Ship.push(colorizeGeometry(ev8CmR, '#a83628'));
  addBox(cmW8Wood, 2.6, 0.45, 0.55, 34.0, deckY + 0.25, 474.0);
  // Far-West Oyster-Landing Pier (-34, 464) + Moored Oyster Skiff (-38.5, 466)
  addBox(cmW8Wood, 6.2, 0.22, 4.8, -34.0, deckY, 464.0);
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cmW8Wood, 0.12, 0.14, deckY + 2.4, 4, -34.0 + ox, (deckY - 2.4) * 0.5, 464.0 + oz);
    }
  }
  addColoredBox(cmW8Ship, '#1e5e9c', 2.0, 0.72, 6.4, -38.5, 0.36, 466.0, -0.14);
  // [2725][2726] Cột Cờ Hà Nội South-East & South-West Heritage Stele Pavilions (fcx ± 12, fcz - 6)
  for (const side of [-1, 1]) {
    const spCmX = fcx + side * 12.0;
    const spCmZ = fcz - 6.0;
    const spCmY = ctx.getHeight(spCmX, spCmZ);
    addBox(cmW8Granite, 4.6, 0.52, 4.6, spCmX, spCmY + 0.26, spCmZ);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addColoredCylinder(cmW8Ship, '#9c241c', 0.14, 0.16, 3.4, 4, spCmX + ox, spCmY + 2.05, spCmZ + oz);
      }
    }
    const spCmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
    spCmR.translate(spCmX, spCmY + 3.70, spCmZ);
    cmW8Ship.push(colorizeGeometry(spCmR, '#a83628'));
    addBox(cmW8Granite, 1.1, 1.65, 0.36, spCmX, spCmY + 1.35, spCmZ);
    addBox(cmW8Granite, 1.4, 1.15, 1.4, side * 18.0, 1.65, 511.5); // Seaward tide-gauge plinths
    addBox(cmW8Wood, 2.2, 0.46, 0.56, side * 14.5, deckY + 0.23, 444.5); // Outer arrival rest benches
  }
  // [2728–2746] Far-Outer Armor Blocks, West Solar Lamps, Mangrove Nursery Bed #5, Drying Canopy & East Red Buoy
  for (const ax8 of [-38.0, -12.0, 12.0, 38.0]) {
    addCyl(cmW8Granite, 0.65, 0.95, 1.1, 4, ax8, 0.45, 518.5);
  }
  for (const [lx8, lz8] of [[-26.0, 456.0], [-26.0, 468.0], [-34.0, 456.0], [-34.0, 468.0]]) {
    addCyl(cmW8Wood, 0.05, 0.07, 3.4, 4, lx8, deckY + 1.65, lz8);
    addColoredBox(cmW8Ship, '#ffe89a', 0.24, 0.22, 0.24, lx8, deckY + 3.40, lz8);
  }
  addBox(cmW8Wood, 5.2, 0.45, 3.2, 18.0, 0.45, 444.0); // Nursery bed #5
  addColoredBox(cmW8Ship, '#2f7a2e', 4.6, 0.42, 2.6, 18.0, 0.85, 444.0);
  addBox(cmW8Granite, 1.2, 1.35, 0.45, 6.5, deckY + 0.68, gpsZ); // GPS 0001 East distance plinth
  addBox(cmW8Wood, 3.6, 0.18, 2.4, -34.0, deckY + 2.4, 482.0); // West seafood drying canopy
  addColoredCylinder(cmW8Ship, '#c83428', 0.32, 0.42, 1.4, 5, 36.0, 0.65, 510.0); // Eastern red channel buoy

  // ==========================================================================
  // WAVE 9 REAL-PHOTO VISUAL QC UPGRADES (3121–3146) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cmW9Wood: THREE.BufferGeometry[] = [];
  const cmW9Granite: THREE.BufferGeometry[] = [];
  const cmW9Ship: THREE.BufferGeometry[] = [];

  // [3121–3124] Far-West Mangrove Eco-Boardwalk Viewing Pavilion (-34, 474) & Far-East Crab-Landing Pier (+34, 464)
  addBox(cmW9Wood, 5.2, 0.22, 5.2, -34.0, deckY, 474.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW9Wood, 0.10, 0.12, deckY + 5.0, 4, -34.0 + ox, (deckY + 2.8 - 2.2) * 0.5, 474.0 + oz);
    }
  }
  const wv9CmR = createHippedRoofGeometry(6.0, 6.0, 1.2, 1.2, 1.45);
  wv9CmR.translate(-34.0, deckY + 2.75, 474.0);
  cmW9Ship.push(colorizeGeometry(wv9CmR, '#a83628'));
  addBox(cmW9Wood, 2.6, 0.45, 0.55, -34.0, deckY + 0.25, 474.0);
  // Far-East Crab-Landing Pier (+34, 464) + Moored Crab Skiff (+38.5, 466)
  addBox(cmW9Wood, 6.2, 0.22, 4.8, 34.0, deckY, 464.0);
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cmW9Wood, 0.12, 0.14, deckY + 2.4, 4, 34.0 + ox, (deckY - 2.4) * 0.5, 464.0 + oz);
    }
  }
  addColoredBox(cmW9Ship, '#1e5e9c', 2.0, 0.72, 6.4, 38.5, 0.36, 466.0, 0.14);
  // [3125][3126] Cột Cờ Hà Nội North-East & North-West Heritage Stele Pavilions (fcx ± 12, fcz + 8)
  for (const side of [-1, 1]) {
    const sp9CmX = fcx + side * 12.0;
    const sp9CmZ = fcz + 8.0;
    const sp9CmY = ctx.getHeight(sp9CmX, sp9CmZ);
    addBox(cmW9Granite, 4.6, 0.52, 4.6, sp9CmX, sp9CmY + 0.26, sp9CmZ);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addColoredCylinder(cmW9Ship, '#9c241c', 0.14, 0.16, 3.4, 4, sp9CmX + ox, sp9CmY + 2.05, sp9CmZ + oz);
      }
    }
    const sp9CmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
    sp9CmR.translate(sp9CmX, sp9CmY + 3.70, sp9CmZ);
    cmW9Ship.push(colorizeGeometry(sp9CmR, '#a83628'));
    addBox(cmW9Granite, 1.1, 1.65, 0.36, sp9CmX, sp9CmY + 1.35, sp9CmZ);
    addBox(cmW9Granite, 1.4, 1.15, 1.4, side * 26.0, 1.65, 511.5); // Far-outer tide-gauge plinths
    addBox(cmW9Wood, 2.2, 0.46, 0.56, side * 20.5, deckY + 0.23, 444.5); // Far-outer arrival rest benches
  }
  // [3128–3146] Far-Outer Armor Blocks, East Solar Lamps, Mangrove Nursery Bed #6, Drying Canopy & West Green Buoy
  for (const ax9 of [-32.0, -10.0, 10.0, 32.0]) {
    addCyl(cmW9Granite, 0.65, 0.95, 1.1, 4, ax9, 0.45, 522.0);
  }
  for (const [lx9, lz9] of [[26.0, 456.0], [26.0, 468.0], [34.0, 456.0], [34.0, 468.0]]) {
    addCyl(cmW9Wood, 0.05, 0.07, 3.4, 4, lx9, deckY + 1.65, lz9);
    addColoredBox(cmW9Ship, '#ffe89a', 0.24, 0.22, 0.24, lx9, deckY + 3.40, lz9);
  }
  addBox(cmW9Wood, 5.2, 0.45, 3.2, -18.0, 0.45, 444.0); // Nursery bed #6
  addColoredBox(cmW9Ship, '#2f7a2e', 4.6, 0.42, 2.6, -18.0, 0.85, 444.0);
  addBox(cmW9Granite, 1.2, 1.35, 0.45, -6.5, deckY + 0.68, gpsZ); // GPS 0001 West distance plinth
  addBox(cmW9Wood, 3.6, 0.18, 2.4, 34.0, deckY + 2.4, 482.0); // East seafood drying canopy
  addColoredCylinder(cmW9Ship, '#2c8a42', 0.32, 0.42, 1.4, 5, -36.0, 0.65, 510.0); // Western green channel buoy
  addCyl(cmW9Granite, 0.12, 0.16, 1.35, 4, 14.0, 1.65, 509.2); // Eastern compass telescope stand

  // ==========================================================================
  // WAVE 10 REAL-PHOTO VISUAL QC UPGRADES (3521–3546) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cmW10Wood: THREE.BufferGeometry[] = [];
  const cmW10Granite: THREE.BufferGeometry[] = [];
  const cmW10Ship: THREE.BufferGeometry[] = [];

  // [3521][3535][3536][3544] Far-East Mangrove Viewing Pavilion (+42, 474), Bench, Link Bridge & Life-Ring Post
  addBox(cmW10Wood, 5.2, 0.22, 5.2, 42.0, deckY, 474.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW10Wood, 0.10, 0.12, deckY + 5.0, 4, 42.0 + ox, (deckY + 2.8 - 2.2) * 0.5, 474.0 + oz);
    }
  }
  const wv10CmR = createHippedRoofGeometry(6.0, 6.0, 1.2, 1.2, 1.45);
  wv10CmR.translate(42.0, deckY + 2.75, 474.0);
  cmW10Ship.push(colorizeGeometry(wv10CmR, '#a83628'));
  addBox(cmW10Wood, 2.6, 0.45, 0.55, 42.0, deckY + 0.25, 474.0); // [3535]
  addBox(cmW10Wood, 6.8, 0.20, 2.2, 36.0, deckY, 474.0); // [3536] Link boardwalk bridge
  addColoredCylinder(cmW10Ship, '#c83428', 0.08, 0.10, 1.45, 4, 44.5, deckY + 0.72, 474.0); // [3544] Life-ring post
  // [3522][3523][3537][3538][3543] Far-West Shrimp-Trap Pier (-42, 464), Moored Skiff, Link Bridge, Traps & Life-Ring Post
  addBox(cmW10Wood, 6.2, 0.22, 4.8, -42.0, deckY, 464.0);
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cmW10Wood, 0.12, 0.14, deckY + 2.4, 4, -42.0 + ox, (deckY - 2.4) * 0.5, 464.0 + oz);
    }
  }
  addColoredBox(cmW10Ship, '#1e5e9c', 2.0, 0.72, 6.4, -46.5, 0.36, 466.0, -0.14); // [3523]
  addBox(cmW10Wood, 6.8, 0.20, 2.2, -36.0, deckY, 464.0); // [3537]
  addBox(cmW10Wood, 1.6, 0.75, 1.2, -42.0, deckY + 0.48, 462.5); // [3538] Stacked bamboo shrimp-traps
  addColoredCylinder(cmW10Ship, '#c83428', 0.08, 0.10, 1.45, 4, -44.5, deckY + 0.72, 466.5); // [3543]
  // [3524–3527][3540–3542] Cột Cờ Hà Nội Far-Outer Stele Pavilions (fcx ± 20, fcz + 8), Tide Plinths, Benches, Bollards & Wind Gauges
  for (const side of [-1, 1]) {
    const sp10CmX = fcx + side * 20.0;
    const sp10CmZ = fcz + 8.0;
    const sp10CmY = ctx.getHeight(sp10CmX, sp10CmZ);
    addBox(cmW10Granite, 4.6, 0.52, 4.6, sp10CmX, sp10CmY + 0.26, sp10CmZ);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addColoredCylinder(cmW10Ship, '#9c241c', 0.14, 0.16, 3.4, 4, sp10CmX + ox, sp10CmY + 2.05, sp10CmZ + oz);
      }
    }
    const sp10CmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
    sp10CmR.translate(sp10CmX, sp10CmY + 3.70, sp10CmZ);
    cmW10Ship.push(colorizeGeometry(sp10CmR, '#a83628'));
    addBox(cmW10Granite, 1.1, 1.65, 0.36, sp10CmX, sp10CmY + 1.35, sp10CmZ);
    addCyl(cmW10Granite, 0.14, 0.18, 0.95, 4, fcx + side * 24.0, sp10CmY + 0.45, fcz + 8.0); // [3540]
    addBox(cmW10Granite, 1.4, 1.15, 1.4, side * 34.0, 1.65, 511.5); // [3526]
    addBox(cmW10Wood, 2.2, 0.46, 0.56, side * 28.5, deckY + 0.23, 444.5); // [3527]
    addCyl(cmW10Wood, 0.06, 0.08, 2.6, 4, side * 28.0, 2.45, 509.5); // [3541][3542] Wind-gauge posts
  }
  // [3528–3534][3539][3545][3546] Armor Blocks, West Solar Lamps, Nursery Bed #7, GPS Plinths, Drying Canopy, Buoy & Wayfinding Monolith
  for (const ax10 of [-38.0, -14.0, 14.0, 38.0]) {
    addCyl(cmW10Granite, 0.65, 0.95, 1.1, 4, ax10, 0.45, 526.0); // [3528]
  }
  for (const [lx10, lz10] of [[-26.0, 456.0], [-26.0, 468.0], [-34.0, 456.0], [-34.0, 468.0]]) {
    addCyl(cmW10Wood, 0.05, 0.07, 3.4, 4, lx10, deckY + 1.65, lz10); // [3529]
    addColoredBox(cmW10Ship, '#ffe89a', 0.24, 0.22, 0.24, lx10, deckY + 3.40, lz10);
  }
  addBox(cmW10Wood, 5.2, 0.45, 3.2, 22.0, 0.45, 444.0); // [3530] Nursery bed #7
  addColoredBox(cmW10Ship, '#2f7a2e', 4.6, 0.42, 2.6, 22.0, 0.85, 444.0);
  addBox(cmW10Granite, 1.2, 1.35, 0.45, 8.5, deckY + 0.68, gpsZ); // [3531] GPS 0001 East distance plinth
  addBox(cmW10Granite, 1.0, 1.20, 0.32, 10.5, deckY + 0.60, gpsZ); // [3539] Bilingual cape-ecology plaque
  addBox(cmW10Wood, 3.6, 0.18, 2.4, -38.5, deckY + 2.4, 482.0); // [3532] West dried-shrimp canopy
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.0, 1.0]) {
      addCyl(cmW10Wood, 0.07, 0.09, 2.55, 4, -38.5 + ox, deckY + 1.12, 482.0 + oz);
    }
  }
  addBox(cmW10Wood, 2.4, 0.72, 1.4, -38.5, deckY + 0.36, 482.0); // [3545] Seafood-drying mat table
  addColoredCylinder(cmW10Ship, '#c83428', 0.32, 0.42, 1.4, 5, 38.0, 0.65, 510.0); // [3533] Eastern red channel buoy
  addCyl(cmW10Granite, 0.12, 0.16, 1.35, 4, -14.0, 1.65, 509.2); // [3534] Western compass telescope stand
  addBox(cmW10Granite, 1.1, 2.2, 0.45, 24.0, deckY + 1.1, 448.0); // [3546] East arrival-plaza wayfinding monolith

  // ==========================================================================
  // WAVE 11 REAL-PHOTO VISUAL QC UPGRADES (3921–3946) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cmW11Wood: THREE.BufferGeometry[] = [];
  const cmW11Granite: THREE.BufferGeometry[] = [];
  const cmW11Ship: THREE.BufferGeometry[] = [];

  // [3921][3935][3936][3944] Far-East Mangrove Viewing Pavilion #2 (+50, 474), Bench, Link Bridge & Life-Ring Post
  addBox(cmW11Wood, 5.2, 0.22, 5.2, 50.0, deckY, 474.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW11Wood, 0.10, 0.12, deckY + 5.0, 4, 50.0 + ox, (deckY + 2.8 - 2.2) * 0.5, 474.0 + oz);
    }
  }
  const wv11CmR = createHippedRoofGeometry(6.0, 6.0, 1.2, 1.2, 1.45);
  wv11CmR.translate(50.0, deckY + 2.75, 474.0);
  cmW11Ship.push(colorizeGeometry(wv11CmR, '#a83628'));
  addBox(cmW11Wood, 2.6, 0.45, 0.55, 50.0, deckY + 0.25, 474.0);
  addBox(cmW11Wood, 6.8, 0.20, 2.2, 46.0, deckY, 474.0);
  addColoredCylinder(cmW11Ship, '#c83428', 0.08, 0.10, 1.45, 4, 52.5, deckY + 0.72, 474.0);
  // [3922][3923][3937][3938][3943] Far-West Crab-Trap Pier (-50, 464), Moored Boat, Link Bridge, Traps & Life-Ring Post
  addBox(cmW11Wood, 6.2, 0.22, 4.8, -50.0, deckY, 464.0);
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cmW11Wood, 0.12, 0.14, deckY + 2.4, 4, -50.0 + ox, (deckY - 2.4) * 0.5, 464.0 + oz);
    }
  }
  addColoredBox(cmW11Ship, '#1e5e9c', 2.0, 0.72, 6.4, -54.5, 0.36, 466.0, -0.14);
  addBox(cmW11Wood, 6.8, 0.20, 2.2, -46.0, deckY, 464.0);
  addBox(cmW11Wood, 1.6, 0.75, 1.2, -50.0, deckY + 0.48, 462.5);
  addColoredCylinder(cmW11Ship, '#c83428', 0.08, 0.10, 1.45, 4, -52.5, deckY + 0.72, 466.5);
  // [3924–3927][3940–3942] Cột Cờ Hà Nội Far-Outer Stele Pavilions (fcx ± 28, fcz + 8), Tide Plinths, Benches, Bollards & Wind Gauges
  for (const side of [-1, 1]) {
    const sp11CmX = fcx + side * 28.0;
    const sp11CmZ = fcz + 8.0;
    const sp11CmY = ctx.getHeight(sp11CmX, sp11CmZ);
    addBox(cmW11Granite, 4.6, 0.52, 4.6, sp11CmX, sp11CmY + 0.26, sp11CmZ);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addColoredCylinder(cmW11Ship, '#9c241c', 0.14, 0.16, 3.4, 4, sp11CmX + ox, sp11CmY + 2.05, sp11CmZ + oz);
      }
    }
    const sp11CmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
    sp11CmR.translate(sp11CmX, sp11CmY + 3.70, sp11CmZ);
    cmW11Ship.push(colorizeGeometry(sp11CmR, '#a83628'));
    addBox(cmW11Granite, 1.1, 1.65, 0.36, sp11CmX, sp11CmY + 1.35, sp11CmZ);
    addCyl(cmW11Granite, 0.14, 0.18, 0.95, 4, fcx + side * 32.0, sp11CmY + 0.45, fcz + 8.0);
    addBox(cmW11Granite, 1.4, 1.15, 1.4, side * 42.0, 1.65, 511.5);
    addBox(cmW11Wood, 2.2, 0.46, 0.56, side * 34.5, deckY + 0.23, 444.5);
    addCyl(cmW11Wood, 0.06, 0.08, 2.6, 4, side * 34.0, 2.45, 509.5);
  }
  // [3928–3934][3939][3945][3946] Armor Blocks, Far-West Solar Lamps, Nursery Bed #8, GPS Plinths, Drying Canopy, Buoy & Wayfinding Monolith
  for (const ax11 of [-38.0, -14.0, 14.0, 38.0]) {
    addCyl(cmW11Granite, 0.65, 0.95, 1.1, 4, ax11, 0.45, 532.0);
  }
  for (const [lx11, lz11] of [[-42.0, 456.0], [-42.0, 468.0], [-48.0, 456.0], [-48.0, 468.0]]) {
    addCyl(cmW11Wood, 0.05, 0.07, 3.4, 4, lx11, deckY + 1.65, lz11);
    addColoredBox(cmW11Ship, '#ffe89a', 0.24, 0.22, 0.24, lx11, deckY + 3.40, lz11);
  }
  addBox(cmW11Wood, 5.2, 0.45, 3.2, 30.0, 0.45, 444.0);
  addColoredBox(cmW11Ship, '#2f7a2e', 4.6, 0.42, 2.6, 30.0, 0.85, 444.0);
  addBox(cmW11Granite, 1.2, 1.35, 0.45, 12.5, deckY + 0.68, gpsZ);
  addBox(cmW11Granite, 1.0, 1.20, 0.32, 14.5, deckY + 0.60, gpsZ);
  addBox(cmW11Wood, 3.6, 0.18, 2.4, -46.5, deckY + 2.4, 482.0);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.0, 1.0]) {
      addCyl(cmW11Wood, 0.07, 0.09, 2.55, 4, -46.5 + ox, deckY + 1.12, 482.0 + oz);
    }
  }
  addBox(cmW11Wood, 2.4, 0.72, 1.4, -46.5, deckY + 0.36, 482.0);
  addColoredCylinder(cmW11Ship, '#c83428', 0.32, 0.42, 1.4, 5, 46.0, 0.65, 510.0);
  addCyl(cmW11Granite, 0.12, 0.16, 1.35, 4, -20.0, 1.65, 509.2);
  addBox(cmW11Granite, 1.1, 2.2, 0.45, 30.0, deckY + 1.1, 448.0);

  // ==========================================================================
  // WAVE 12 REAL-PHOTO VISUAL QC UPGRADES (4321–4346) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cmW12Wood: THREE.BufferGeometry[] = [];
  const cmW12Granite: THREE.BufferGeometry[] = [];
  const cmW12Ship: THREE.BufferGeometry[] = [];

  // [4321–4324] Far-East Mangrove Viewing Pavilion #3 (+58, 474), Bench, Link Bridge & Life-Ring Post
  addBox(cmW12Wood, 5.2, 0.22, 5.2, 58.0, deckY, 474.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW12Wood, 0.10, 0.12, deckY + 5.0, 4, 58.0 + ox, (deckY + 2.8 - 2.2) * 0.5, 474.0 + oz);
    }
  }
  const wv12CmR = createHippedRoofGeometry(6.0, 6.0, 1.2, 1.2, 1.45);
  wv12CmR.translate(58.0, deckY + 2.75, 474.0);
  cmW12Ship.push(colorizeGeometry(wv12CmR, '#a83628'));
  addBox(cmW12Wood, 2.6, 0.45, 0.55, 58.0, deckY + 0.25, 474.0);
  addBox(cmW12Wood, 6.8, 0.20, 2.2, 54.0, deckY, 474.0);
  addColoredCylinder(cmW12Ship, '#c83428', 0.08, 0.10, 1.45, 4, 60.5, deckY + 0.72, 474.0);
  // [4325–4329] Far-West Crab-Trap Pier #2 (-58, 464), Moored Boat, Link Bridge, Traps & Life-Ring Post
  addBox(cmW12Wood, 6.2, 0.22, 4.8, -58.0, deckY, 464.0);
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cmW12Wood, 0.12, 0.14, deckY + 2.4, 4, -58.0 + ox, (deckY - 2.4) * 0.5, 464.0 + oz);
    }
  }
  addColoredBox(cmW12Ship, '#1e5e9c', 2.0, 0.72, 6.4, -62.5, 0.36, 466.0, -0.14);
  addBox(cmW12Wood, 6.8, 0.20, 2.2, -54.0, deckY, 464.0);
  addBox(cmW12Wood, 1.6, 0.75, 1.2, -58.0, deckY + 0.48, 462.5);
  addColoredCylinder(cmW12Ship, '#c83428', 0.08, 0.10, 1.45, 4, -60.5, deckY + 0.72, 466.5);
  // [4330–4336] Cột Cờ Hà Nội Far-Outer Stele Pavilions (fcx ± 36, fcz + 8), Tide Plinths, Benches, Bollards & Wind Gauges
  for (const side of [-1, 1]) {
    const sp12CmX = fcx + side * 36.0;
    const sp12CmZ = fcz + 8.0;
    const sp12CmY = ctx.getHeight(sp12CmX, sp12CmZ);
    addBox(cmW12Granite, 4.6, 0.52, 4.6, sp12CmX, sp12CmY + 0.26, sp12CmZ);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addColoredCylinder(cmW12Ship, '#9c241c', 0.14, 0.16, 3.4, 4, sp12CmX + ox, sp12CmY + 2.05, sp12CmZ + oz);
      }
    }
    const sp12CmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
    sp12CmR.translate(sp12CmX, sp12CmY + 3.70, sp12CmZ);
    cmW12Ship.push(colorizeGeometry(sp12CmR, '#a83628'));
    addBox(cmW12Granite, 1.1, 1.65, 0.36, sp12CmX, sp12CmY + 1.35, sp12CmZ);
    addCyl(cmW12Granite, 0.14, 0.18, 0.95, 4, fcx + side * 40.0, sp12CmY + 0.45, fcz + 8.0);
    addBox(cmW12Granite, 1.4, 1.15, 1.4, side * 48.0, 1.65, 511.5);
    addBox(cmW12Wood, 2.2, 0.46, 0.56, side * 40.5, deckY + 0.23, 444.5);
    addCyl(cmW12Wood, 0.06, 0.08, 2.6, 4, side * 40.0, 2.45, 509.5);
  }
  // [4337–4346] Armor Blocks, Far-West Solar Lamps, Nursery Bed #9, GPS Plinths, Drying Canopy #2, Buoy & Wayfinding Monolith
  for (const ax12 of [-38.0, -14.0, 14.0, 38.0]) {
    addCyl(cmW12Granite, 0.65, 0.95, 1.1, 4, ax12, 0.45, 538.0);
  }
  for (const [lx12, lz12] of [[-52.0, 456.0], [-52.0, 468.0], [-58.0, 456.0], [-58.0, 468.0]]) {
    addCyl(cmW12Wood, 0.05, 0.07, 3.4, 4, lx12, deckY + 1.65, lz12);
    addColoredBox(cmW12Ship, '#ffe89a', 0.24, 0.22, 0.24, lx12, deckY + 3.40, lz12);
  }
  addBox(cmW12Wood, 5.2, 0.45, 3.2, 38.0, 0.45, 444.0);
  addColoredBox(cmW12Ship, '#2f7a2e', 4.6, 0.42, 2.6, 38.0, 0.85, 444.0);
  addBox(cmW12Granite, 1.2, 1.35, 0.45, 16.5, deckY + 0.68, gpsZ);
  addBox(cmW12Granite, 1.0, 1.20, 0.32, 18.5, deckY + 0.60, gpsZ);
  addBox(cmW12Wood, 3.6, 0.18, 2.4, -54.5, deckY + 2.4, 482.0);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.0, 1.0]) {
      addCyl(cmW12Wood, 0.07, 0.09, 2.55, 4, -54.5 + ox, deckY + 1.12, 482.0 + oz);
    }
  }
  addBox(cmW12Wood, 2.4, 0.72, 1.4, -54.5, deckY + 0.36, 482.0);
  addColoredCylinder(cmW12Ship, '#c83428', 0.32, 0.42, 1.4, 5, 54.0, 0.65, 510.0);
  addCyl(cmW12Granite, 0.12, 0.16, 1.35, 4, -26.0, 1.65, 509.2);
  addBox(cmW12Granite, 1.1, 2.2, 0.45, 36.0, deckY + 1.1, 448.0);

  // ==========================================================================
  // WAVE 13 REAL-PHOTO VISUAL QC UPGRADES (4721–4746) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cmW13Wood: THREE.BufferGeometry[] = [];
  const cmW13Granite: THREE.BufferGeometry[] = [];
  const cmW13Ship: THREE.BufferGeometry[] = [];

  // [4721–4724] Far-East Mangrove Viewing Pavilion #4 (+66, 474), Bench, Link Bridge & Life-Ring Post
  addBox(cmW13Wood, 5.2, 0.22, 5.2, 66.0, deckY, 474.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW13Wood, 0.10, 0.12, deckY + 5.0, 4, 66.0 + ox, (deckY + 2.8 - 2.2) * 0.5, 474.0 + oz);
    }
  }
  const wv13CmR = createHippedRoofGeometry(6.0, 6.0, 1.2, 1.2, 1.45);
  wv13CmR.translate(66.0, deckY + 2.75, 474.0);
  cmW13Ship.push(colorizeGeometry(wv13CmR, '#a83628'));
  addBox(cmW13Wood, 2.6, 0.45, 0.55, 66.0, deckY + 0.25, 474.0);
  addBox(cmW13Wood, 6.8, 0.20, 2.2, 62.0, deckY, 474.0);
  addColoredCylinder(cmW13Ship, '#c83428', 0.08, 0.10, 1.45, 4, 68.5, deckY + 0.72, 474.0);
  // [4725–4729] Far-West Crab-Trap Pier #3 (-66, 464), Moored Boat, Link Bridge, Traps & Life-Ring Post
  addBox(cmW13Wood, 6.2, 0.22, 4.8, -66.0, deckY, 464.0);
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cmW13Wood, 0.12, 0.14, deckY + 2.4, 4, -66.0 + ox, (deckY - 2.4) * 0.5, 464.0 + oz);
    }
  }
  addColoredBox(cmW13Ship, '#1e5e9c', 2.0, 0.72, 6.4, -70.5, 0.36, 466.0, -0.14);
  addBox(cmW13Wood, 6.8, 0.20, 2.2, -62.0, deckY, 464.0);
  addBox(cmW13Wood, 1.6, 0.75, 1.2, -66.0, deckY + 0.48, 462.5);
  addColoredCylinder(cmW13Ship, '#c83428', 0.08, 0.10, 1.45, 4, -68.5, deckY + 0.72, 466.5);
  // [4730–4736] Cột Cờ Hà Nội Far-Outer Stele Pavilions #2 (fcx ± 44, fcz + 8), Tide Plinths, Benches, Bollards & Wind Gauges
  for (const side of [-1, 1]) {
    const sp13CmX = fcx + side * 44.0;
    const sp13CmZ = fcz + 8.0;
    const sp13CmY = ctx.getHeight(sp13CmX, sp13CmZ);
    addBox(cmW13Granite, 4.6, 0.52, 4.6, sp13CmX, sp13CmY + 0.26, sp13CmZ);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addColoredCylinder(cmW13Ship, '#9c241c', 0.14, 0.16, 3.4, 4, sp13CmX + ox, sp13CmY + 2.05, sp13CmZ + oz);
      }
    }
    const sp13CmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
    sp13CmR.translate(sp13CmX, sp13CmY + 3.70, sp13CmZ);
    cmW13Ship.push(colorizeGeometry(sp13CmR, '#a83628'));
    addBox(cmW13Granite, 1.1, 1.65, 0.36, sp13CmX, sp13CmY + 1.35, sp13CmZ);
    addCyl(cmW13Granite, 0.14, 0.18, 0.95, 4, fcx + side * 48.0, sp13CmY + 0.45, fcz + 8.0);
    addBox(cmW13Granite, 1.4, 1.15, 1.4, side * 54.0, 1.65, 511.5);
    addBox(cmW13Wood, 2.2, 0.46, 0.56, side * 46.5, deckY + 0.23, 444.5);
    addCyl(cmW13Wood, 0.06, 0.08, 2.6, 4, side * 46.0, 2.45, 509.5);
  }
  // [4737–4746] Armor Blocks, Far-West Solar Lamps, Nursery Bed #10, GPS Plinths, Drying Canopy #3, Buoy & Wayfinding Monolith
  for (const ax13 of [-38.0, -14.0, 14.0, 38.0]) {
    addCyl(cmW13Granite, 0.65, 0.95, 1.1, 4, ax13, 0.45, 542.0);
  }
  for (const [lx13, lz13] of [[-62.0, 456.0], [-62.0, 468.0], [-68.0, 456.0], [-68.0, 468.0]]) {
    addCyl(cmW13Wood, 0.05, 0.07, 3.4, 4, lx13, deckY + 1.65, lz13);
    addColoredBox(cmW13Ship, '#ffe89a', 0.24, 0.22, 0.24, lx13, deckY + 3.40, lz13);
  }
  addBox(cmW13Wood, 5.2, 0.45, 3.2, 46.0, 0.45, 444.0);
  addColoredBox(cmW13Ship, '#2f7a2e', 4.6, 0.42, 2.6, 46.0, 0.85, 444.0);
  addBox(cmW13Granite, 1.2, 1.35, 0.45, 20.5, deckY + 0.68, gpsZ);
  addBox(cmW13Granite, 1.0, 1.20, 0.32, 22.5, deckY + 0.60, gpsZ);
  addBox(cmW13Wood, 3.6, 0.18, 2.4, -62.5, deckY + 2.4, 482.0);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.0, 1.0]) {
      addCyl(cmW13Wood, 0.07, 0.09, 2.55, 4, -62.5 + ox, deckY + 1.12, 482.0 + oz);
    }
  }
  addBox(cmW13Wood, 2.4, 0.72, 1.4, -62.5, deckY + 0.36, 482.0);
  addColoredCylinder(cmW13Ship, '#c83428', 0.32, 0.42, 1.4, 5, 62.0, 0.65, 510.0);
  addCyl(cmW13Granite, 0.12, 0.16, 1.35, 4, -32.0, 1.65, 509.2);
  addBox(cmW13Granite, 1.1, 2.2, 0.45, 42.0, deckY + 1.1, 448.0);

  group.add(
    makeMergedMesh('MuiCaMauMangroveBoardwalk', woodParts, ctx.materials.darkWood),
    makeMergedMesh('MuiCaMauGPS0001Granite', graniteParts, ctx.materials.granite),
    makeMergedMesh('MuiCaMauConTauSculpture', shipParts, conTauMat),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave2Wood', cmW2Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave2Granite', cmW2Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave2Sculpture', cmW2Ship, conTauMat, false, true),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave3Wood', cmW3Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave3Granite', cmW3Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave3Sculpture', cmW3Ship, conTauMat, false, true),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave4Wood', cmW4Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave4Granite', cmW4Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave4Sculpture', cmW4Ship, conTauMat, false, true),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave5Wood', cmW5Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave5Granite', cmW5Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave5Sculpture', cmW5Ship, conTauMat, false, true),
    // Wave 6 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave6Wood', cmW6Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave6Granite', cmW6Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave6Sculpture', cmW6Ship, conTauMat, false, true),
    // Wave 7 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave7Wood', cmW7Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave7Granite', cmW7Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave7Sculpture', cmW7Ship, conTauMat, false, true),
    // Wave 8 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave8Wood', cmW8Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave8Granite', cmW8Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave8Sculpture', cmW8Ship, conTauMat, false, true),
    // Wave 9 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave9Wood', cmW9Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave9Granite', cmW9Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave9Sculpture', cmW9Ship, conTauMat, false, true),
    // Wave 10 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave10Wood', cmW10Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave10Granite', cmW10Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave10Sculpture', cmW10Ship, conTauMat, false, true),
    // Wave 11 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave11Wood', cmW11Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave11Granite', cmW11Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave11Sculpture', cmW11Ship, conTauMat, false, true),
    // Wave 12 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave12Wood', cmW12Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave12Granite', cmW12Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave12Sculpture', cmW12Ship, conTauMat, false, true),
    // Wave 13 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave13Wood', cmW13Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave13Granite', cmW13Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave13Sculpture', cmW13Ship, conTauMat, false, true)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — GPS 0001, Con Tàu & Cột Cờ Hà Nội
  // ==========================================================================
  const cmW18Bronze: THREE.BufferGeometry[] = [];
  const cmW18Granite: THREE.BufferGeometry[] = [];
  const cmW18Ship: THREE.BufferGeometry[] = [];
  const cmW18Wood: THREE.BufferGeometry[] = [];
  // 1. GPS 0001: 4 bronze cardinal compass-point markers on star plinth tips + bronze spire cap collar
  for (const [dx, dz] of [[0, -2.75], [0, 2.75], [-2.75, 0], [2.75, 0]]) {
    addBox(cmW18Bronze, 0.42, 0.08, 0.42, dx, deckY + 0.86, gpsZ + dz);
  }
  addBox(cmW18Bronze, 0.26, 0.14, 0.26, 0, deckY + 4.10, gpsZ);
  // 2. Con Tàu Mũi Cà Mau: stylized wave-crest fins hugging prow pedestal & stern boarding-step handrails
  for (const side of [-1, 1]) {
    addColoredBox(cmW18Ship, '#e6f0f5', 0.36, 0.95, 2.4, side * 4.85, 1.35, shipZ + 5.8, side * 0.18);
    addColoredBox(cmW18Ship, '#5fa8c9', 0.32, 0.78, 2.1, side * 4.45, 1.45, shipZ + 8.0, side * 0.28);
    addBox(cmW18Wood, 0.10, 0.92, 0.10, side * 1.85, deckY + 0.85, shipZ - 9.8);
    addBox(cmW18Wood, 0.10, 0.92, 0.10, side * 1.85, deckY + 2.45, shipZ - 6.8);
    addBox(cmW18Wood, 0.10, 0.10, 3.45, side * 1.85, deckY + 2.08, shipZ - 8.3, 0, -0.48, 0);
  }
  // 3. Cột Cờ Hà Nội tại Mũi Cà Mau: stone terrace corner coping piers, portal lintels & watch-lantern coping ring
  for (const [halfC, pierY] of [[5.54, fcy + 3.42], [3.94, fcy + 6.22]] as Array<[number, number]>) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(cmW18Granite, 0.56, 0.78, 0.56, fcx + sx * halfC, pierY, fcz + sz * halfC);
      }
    }
  }
  addCyl(cmW18Granite, 2.48, 2.48, 0.28, 8, fcx, fcy + 26.08, fcz);
  for (const [tw, th, ty] of tierSpecs) {
    addBox(cmW18Granite, Math.max(1.8, tw * 0.30), 0.32, 0.52, fcx, ty + th * 0.34, fcz - tw * 0.5 - 0.18);
  }
  group.add(
    makeMergedMesh('MuiCaMauWave18Bronze', cmW18Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('MuiCaMauWave18Granite', cmW18Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave18Sculpture', cmW18Ship, conTauMat, false, true),
    makeMergedMesh('MuiCaMauWave18Wood', cmW18Wood, ctx.materials.darkWood, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Mangrove Boardwalk Benches & GPS-0001 Info Stand
  // ==========================================================================
  const w23CmWood: THREE.BufferGeometry[] = [];
  const w23CmGranite: THREE.BufferGeometry[] = [];
  const w23CmShip: THREE.BufferGeometry[] = [];
  // 1. Slatted timber backrests, stanchions & armrests upgrading the mangrove boardwalk resting benches
  for (const w23Bz of [450, 458, 474]) {
    for (const w23Side of [-1, 1]) {
      for (const w23Dz of [-0.72, 0.72]) {
        addBox(w23CmWood, 0.08, 0.56, 0.08, w23Side * 3.55, deckY + 0.68, w23Bz + w23Dz);
        addBox(w23CmWood, 0.54, 0.07, 0.08, w23Side * 3.30, deckY + 0.64, w23Bz + w23Dz * 1.18);
      }
      addBox(w23CmWood, 0.07, 0.14, 1.76, w23Side * 3.55, deckY + 0.72, w23Bz);
      addBox(w23CmWood, 0.07, 0.14, 1.76, w23Side * 3.55, deckY + 0.90, w23Bz);
    }
  }
  // 2. Two dedicated slatted resting benches on the broad viewing terrace overlooking the mangroves (x = ±9.85, z = 482.5)
  for (const w23Side of [-1, 1]) {
    const w23Bx = w23Side * 9.85;
    const w23BzT = 482.5;
    const w23BaseY = deckY + 0.16;
    addBox(w23CmWood, 0.52, 0.08, 1.85, w23Bx, w23BaseY + 0.44, w23BzT);
    for (const w23Lz of [-0.75, 0.75]) {
      addBox(w23CmWood, 0.46, 0.44, 0.09, w23Bx, w23BaseY + 0.22, w23BzT + w23Lz);
      addBox(w23CmWood, 0.08, 0.52, 0.08, w23Bx + w23Side * 0.23, w23BaseY + 0.68, w23BzT + w23Lz);
    }
    addBox(w23CmWood, 0.07, 0.14, 1.82, w23Bx + w23Side * 0.23, w23BaseY + 0.74, w23BzT);
    addBox(w23CmWood, 0.07, 0.14, 1.82, w23Bx + w23Side * 0.23, w23BaseY + 0.92, w23BzT);
  }
  // 3. GPS-0001 Visitor Info Stand (Bảng Thông Tin Mốc Tọa Độ Quốc Gia) on east boardwalk approach (x = 3.15, z = 460.35)
  const w23InfoX = 3.15;
  const w23InfoZ = gpsZ - 4.65;
  for (const w23Ox of [-0.62, 0.62]) {
    addBox(w23CmGranite, 0.28, 0.22, 0.28, w23InfoX + w23Ox, deckY + 0.25, w23InfoZ);
    addCyl(w23CmWood, 0.055, 0.065, 1.92, 6, w23InfoX + w23Ox, deckY + 1.24, w23InfoZ);
  }
  addBox(w23CmWood, 1.38, 0.88, 0.10, w23InfoX, deckY + 1.52, w23InfoZ);
  addColoredBox(w23CmShip, '#f2ede2', 1.24, 0.74, 0.12, w23InfoX, deckY + 1.52, w23InfoZ);
  addColoredBox(w23CmShip, '#a8241e', 1.26, 0.14, 0.13, w23InfoX, deckY + 1.82, w23InfoZ);
  addColoredBox(w23CmShip, '#2b6a8a', 0.56, 0.42, 0.13, w23InfoX - 0.28, deckY + 1.46, w23InfoZ);
  addColoredBox(w23CmShip, '#a83628', 1.58, 0.10, 0.56, w23InfoX, deckY + 2.18, w23InfoZ, 0, -0.18, 0);
  group.add(
    makeMergedMesh('MuiCaMauWave23Wood', w23CmWood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave23Granite', w23CmGranite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave23Sculpture', w23CmShip, conTauMat, false, true)
  );
  // P1 Đất Mũi Cà Mau Motif Upgrades (`MN-083`..`MN-090`): Key-fret (`HV-D01`) & wave crest (`HV-D06`) seated cleanly around GPS 0001 plinth (gpsZ = 465.0)
  const cmMotifMesh = new THREE.Mesh(
    mergeNormalized([
      ...createMotifBandParts('hoi_van', cx - 3.8, gpsZ + 4.2, cx + 3.8, gpsZ + 4.2, deckY + 0.26, 0.16, 0.05),
      ...createMotifBandParts('song_nuoc', cx - 3.8, gpsZ - 4.2, cx + 3.8, gpsZ - 4.2, deckY + 0.26, 0.15, 0.05),
      ...createLotusPetalRingParts(cx, deckY + 0.78, gpsZ, 1.35, 10, 1, true)
    ]),
    ctx.materials.granite
  );
  cmMotifMesh.castShadow = false;
  group.add(cmMotifMesh);
  tagMotifIds(group, [
    'HV-C01', 'HV-C13', 'HV-D01', 'HV-D06', 'HV-I04', 'HV-NEW-MN-12'
  ]);

  void yBase;
  ctx.scene.add(group);
  ctx.exclusionCircles.push({ x: cx, z: 475, r: 34.0 });
}

// ============================================================================
// 9. Phú Quốc — Đảo Ngọc (-335, 515)
//    60m Sunset Pier (z = 472..412), 3 thatched beach pavilions, 10–14m coconut palms
// ============================================================================
function buildPhuQuocIsland(ctx: VietnamBuilderContext): void {
  const cx = -335;
  const cz = 515;

  const group = new THREE.Group();
  group.name = 'PhuQuocIslandComplex';

  const woodParts: THREE.BufferGeometry[] = [];
  const lanternParts: THREE.BufferGeometry[] = [];
  const lanternCoreParts: THREE.BufferGeometry[] = [];
  const lightPoolParts: THREE.BufferGeometry[] = [];
  const boulderParts: THREE.BufferGeometry[] = [];
  const organicParts: THREE.BufferGeometry[] = [];

  // 1. 24m Long Wooden Sunset Pier (*Cầu cảng Hoàng hôn*) extending z = 472 .. 448 in the Southern Sea
  const pierX = -335;
  const pierDeckY = 1.65;
  addBox(woodParts, 4.4, 0.24, 24.0, pierX, pierDeckY, 460.0);
  // Sunset viewing deck head at z = 450
  addBox(woodParts, 9.6, 0.28, 7.6, pierX, pierDeckY, 450.0);
  // Beach entry ramp meeting sand at z = 472..476
  const beachY = ctx.getHeight(pierX, 476.0);
  const rampPitch = Math.atan2(pierDeckY - beachY, 4.5);
  addBox(woodParts, 4.4, 0.24, 5.2, pierX, (pierDeckY + beachY) * 0.5, 474.2, 0, -rampPitch, 0);

  // Deep timber pilings down into seabed (y = -3.0m)
  for (let pz = 448.0; pz <= 472.0; pz += 4.8) {
    const halfW = pz < 454.0 ? 4.3 : 1.95;
    for (const sx of [-halfW, halfW]) {
      addCyl(woodParts, 0.16, 0.20, pierDeckY + 3.0, 8, pierX + sx, (pierDeckY - 3.0) * 0.5, pz);
    }
  }
  // Pier railings & warm glowing Sunset Lanterns along the pier
  for (const sx of [-2.05, 2.05]) {
    addBox(woodParts, 0.12, 0.12, 22.0, pierX + sx, pierDeckY + 1.0, 461.0);
    for (let pz = 450.0; pz <= 470.0; pz += 5.0) {
      const isLanternPost = pz <= 466.0;
      const postH = isLanternPost ? 2.85 : 1.05;
      addBox(woodParts, 0.14, postH, 0.14, pierX + sx, pierDeckY + postH * 0.5, pz);
      if (isLanternPost) {
        addBox(woodParts, 0.45, 0.10, 0.10, pierX + sx * 0.88, pierDeckY + 2.8, pz);
        const lx = pierX + sx * 0.78;
        const ly = pierDeckY + 2.42;
        const lantern = createRibbedLanternShellGeometry(0.28, 0.64, 8, 6);
        lantern.translate(lx, ly, pz);
        lanternParts.push(lantern);

        const cap = createLanternCapGeometry(0.28, 0.64);
        cap.translate(lx, ly, pz);
        woodParts.push(cap);

        const core = createLanternCoreGeometry(0.28, 0.64);
        core.translate(lx, ly, pz);
        lanternCoreParts.push(core);

        const pool = new THREE.CircleGeometry(1.9, 8);
        pool.rotateX(-Math.PI * 0.5);
        pool.translate(lx, pierDeckY + 0.14, pz);
        lightPoolParts.push(pool);
      }
    }
  }

  // [161][162] Pier T-head safety perimeter railings + Cầu Hôn (Kiss Bridge) inspired sunset viewing arch & mooring cleats (z = 446.4..453.6)
  addBox(woodParts, 9.6, 0.12, 0.12, pierX, pierDeckY + 1.0, 446.4);
  const kissArch = new THREE.TorusGeometry(1.65, 0.12, 5, 10, Math.PI);
  kissArch.translate(pierX, pierDeckY + 1.15, 446.6);
  organicParts.push(colorizeGeometry(kissArch, '#d84e3a'));
  for (const sx of [-4.65, 4.65]) {
    addBox(woodParts, 0.12, 0.12, 7.6, pierX + sx, pierDeckY + 1.0, 450.0);
    addBox(woodParts, 2.7, 0.12, 0.12, pierX + sx * 0.72, pierDeckY + 1.0, 453.6);
    addBox(woodParts, 0.14, 1.05, 0.14, pierX + sx, pierDeckY + 0.52, 446.4);
    addBox(woodParts, 0.14, 1.05, 0.14, pierX + sx, pierDeckY + 0.52, 453.6);
    const ring = new THREE.TorusGeometry(0.28, 0.07, 5, 10);
    ring.translate(pierX + sx * 0.92, pierDeckY + 0.85, 450.0);
    organicParts.push(colorizeGeometry(ring, '#e85a24'));
  }

  // 2. Three Grounded Thatched Beach Resort Pavilions Furnished with Sun Loungers, Coconuts & Waterfront Beach Swing!
  const pavilions: Array<[number, number, number]> = [
    [-351.0, 477.5, 0.30],
    [-319.0, 478.0, -0.28],
    [-364.0, 489.0, 0.55]
  ];
  for (const [px, pz, pyaw] of pavilions) {
    const py = ctx.getHeight(px, pz);
    for (const ox of [-2.4, 2.4]) {
      for (const oz of [-2.2, 2.2]) {
        const post = new THREE.CylinderGeometry(0.14, 0.17, 6.2, 8);
        post.translate(ox, 0.75, oz);
        post.rotateY(pyaw);
        post.translate(px, py, pz);
        woodParts.push(post);
      }
    }
    addBox(woodParts, 5.8, 2.6, 5.4, px, py - 0.9, pz, pyaw);
    // Sun loungers + white cushions + low table with green coconuts
    for (const lxOff of [-1.25, 1.25]) {
      const lFrame = new THREE.BoxGeometry(0.95, 0.22, 2.2);
      lFrame.translate(lxOff, 0.52, 0);
      lFrame.rotateY(pyaw);
      lFrame.translate(px, py, pz);
      woodParts.push(lFrame);
      const cushion = new THREE.BoxGeometry(0.86, 0.12, 2.0);
      cushion.translate(lxOff, 0.68, 0);
      cushion.rotateY(pyaw);
      cushion.translate(px, py, pz);
      organicParts.push(colorizeGeometry(cushion, '#f5f2ea'));
    }
    const coco = new THREE.SphereGeometry(0.14, 7, 5);
    coco.translate(px, py + 0.72, pz);
    organicParts.push(colorizeGeometry(coco, '#4f8c30'));

    const thatch = createVietnameseCurvedRoofGeometry(7.6, 7.0, 0.4, 0.4, 2.6, 0.28);
    thatch.rotateY(pyaw);
    thatch.translate(px, py + 3.6, pz);
    organicParts.push(colorizeGeometry(thatch, '#c49b52'));
  }
  // FIX PQ-05: Beachfront dark-red tin-roofed seafood pavilion & 6 colorful beach umbrellas with loungers along Phú Quốc Bãi Sao (ref 36!)
  const restX = -318.0;
  const restZ = 492.0;
  const restY = ctx.getHeight(restX, restZ);
  for (const ox of [-5.2, 0, 5.2]) {
    for (const oz of [-2.4, 2.4]) {
      addCyl(woodParts, 0.10, 0.12, 3.0, 6, restX + ox, restY + 1.5, restZ + oz);
    }
  }
  const restRoof = createHippedRoofGeometry(12.2, 6.2, 10.2, 0.4, 1.55);
  restRoof.translate(restX, restY + 3.0, restZ);
  organicParts.push(colorizeGeometry(restRoof, '#7d221c'));
  const umbCols = ['#d92e2e', '#1e74b8', '#e6a822', '#269458', '#d92e2e', '#1e74b8'];
  for (let u = 0; u < 6; u++) {
    const ux = -352.0 + u * 6.8;
    const uz = 478.0 + (u % 2) * 2.2;
    const uy = ctx.getHeight(ux, uz);
    addColoredCylinder(organicParts, '#d4d0c5', 0.03, 0.035, 2.15, 5, ux, uy + 1.05, uz);
    const canopy = new THREE.ConeGeometry(1.18, 0.42, 7);
    canopy.translate(ux, uy + 2.18, uz);
    organicParts.push(colorizeGeometry(canopy, umbCols[u]));
    addColoredBox(organicParts, '#ebe6da', 0.72, 0.24, 1.75, ux + 0.55, uy + 0.22, uz + 0.3);
  }
  // Woven beach hammock slung between 2 sturdy wooden posts & waterfront timber swing with 2 vertical ropes at (-344, 470)
  const hamY = ctx.getHeight(-356, 472);
  for (const hxPost of [-357.75, -354.25]) {
    addCyl(woodParts, 0.10, 0.13, 2.35, 7, hxPost, hamY + 0.95, 472.5);
  }
  const hammock = new THREE.CylinderGeometry(0.42, 0.42, 3.2, 8, 1, true, 0, Math.PI);
  hammock.rotateZ(Math.PI * 0.5);
  hammock.translate(-356.0, hamY + 1.15, 472.5);
  organicParts.push(colorizeGeometry(hammock, '#e8dcc0'));
  for (const sx of [-345.2, -342.8]) {
    addCyl(woodParts, 0.09, 0.11, 3.2, 6, sx, 1.4, 469.5);
  }
  addCyl(woodParts, 0.08, 0.08, 2.8, 6, -344.0, 2.95, 469.5, 0, 0, Math.PI * 0.5);
  // 2 Vertical braided hanging ropes connecting crossbar (y=2.95) down to wooden swing seat (y=0.95)!
  for (const rx of [-344.52, -343.48]) {
    addColoredCylinder(organicParts, '#cbb682', 0.024, 0.024, 2.02, 5, rx, 1.95, 469.5);
  }
  addBox(woodParts, 1.25, 0.10, 0.45, -344.0, 0.95, 469.5);

  // 2b. Authentic Mũi Dinh Cậu Cape Shrine & Dương Đông Lighthouse on NW Granite Headland (-372, 476) (ref 103)
  const dcX = -372.0;
  const dcZ = 476.0;
  // FIXED P0: Lower dcRock top cleanly below dcDeckY = 4.95m so it NEVER clips through Miếu Dinh Cậu!
  const dcRock = createSculptedRockGeometry(905, 8.2, 2.45, 7.6, 2);
  dcRock.translate(dcX, 1.35, dcZ);
  boulderParts.push(dcRock);
  // Iconic sea-stack crag jutting off the western headland tip
  const seaStack = createSculptedRockGeometry(909, 3.2, 3.6, 2.9, 2);
  seaStack.translate(dcX - 8.5, 1.95, dcZ - 4.2);
  boulderParts.push(seaStack);

  const dcDeckY = 4.95;
  const dcStoneParts: THREE.BufferGeometry[] = [];
  // White/weathered-concrete shrine terrace deck supported on 2-STORY EXPOSED GRID COLUMNS & MID-HEIGHT TIE-BEAMS (PQ-02 — ref 103!)
  addColoredBox(organicParts, '#f2efe6', 9.4, 0.48, 8.6, dcX, dcDeckY, dcZ);
  for (const cxOff of [-4.2, -1.4, 1.4, 4.2]) {
    for (const czOff of [-3.8, 0.0, 3.8]) {
      addColoredBox(organicParts, '#c7bbb0', 0.46, 3.9, 0.46, dcX + cxOff, dcDeckY - 2.15, dcZ + czOff);
    }
    // Top & mid-height longitudinal concrete tie-beams
    addColoredBox(organicParts, '#c7bbb0', 0.38, 0.42, 8.0, dcX + cxOff, dcDeckY - 0.45, dcZ);
    addColoredBox(organicParts, '#c7bbb0', 0.38, 0.42, 8.0, dcX + cxOff, dcDeckY - 2.20, dcZ);
  }
  for (const czOff of [-3.8, 3.8]) {
    // Top & mid-height transverse concrete tie-beams forming the iconic 2-story open concrete grid frame!
    addColoredBox(organicParts, '#c7bbb0', 8.8, 0.42, 0.38, dcX, dcDeckY - 0.45, dcZ + czOff);
    addColoredBox(organicParts, '#c7bbb0', 8.8, 0.42, 0.38, dcX, dcDeckY - 2.20, dcZ + czOff);
  }
  // White baluster railing ('con_tien') with bright red top rail framing the Dinh Cậu terrace!
  const balRailingParts: THREE.BufferGeometry[] = [
    ...createPiercedBalustradeParts(dcX - 4.5, dcZ - 4.1, dcX + 4.5, dcZ - 4.1, dcDeckY + 0.24, 0.92, 'con_tien'),
    ...createPiercedBalustradeParts(dcX - 4.5, dcZ + 4.1, dcX + 4.5, dcZ + 4.1, dcDeckY + 0.24, 0.92, 'con_tien'),
    ...createPiercedBalustradeParts(dcX - 4.5, dcZ - 4.1, dcX - 4.5, dcZ + 4.1, dcDeckY + 0.24, 0.92, 'con_tien'),
    ...createPiercedBalustradeParts(dcX + 4.5, dcZ - 4.1, dcX + 4.5, dcZ - 1.2, dcDeckY + 0.24, 0.92, 'con_tien')
  ];
  for (const bp of balRailingParts) {
    organicParts.push(colorizeGeometry(bp, '#f4f2eb'));
  }
  // Bright red top cap rail along Dinh Cậu balustrade
  addColoredBox(organicParts, '#c42822', 9.2, 0.12, 0.18, dcX, dcDeckY + 1.20, dcZ - 4.1);
  addColoredBox(organicParts, '#c42822', 9.2, 0.12, 0.18, dcX, dcDeckY + 1.20, dcZ + 4.1);
  addColoredBox(organicParts, '#c42822', 0.18, 0.12, 8.35, dcX - 4.5, dcDeckY + 1.20, dcZ);
  addColoredBox(organicParts, '#c42822', 0.18, 0.12, 3.05, dcX + 4.5, dcDeckY + 1.20, dcZ - 2.65);

  // FIX PQ-04: Beveled Trapezoidal Sloped Concrete Breakwater Causeway (*Con đê chắn sóng bê tông vát*) leading straight into Dinh Cậu!
  const trapShape = new THREE.Shape();
  trapShape.moveTo(-2.7, 0);
  trapShape.lineTo(2.7, 0);
  trapShape.lineTo(1.75, 1.85);
  trapShape.lineTo(-1.75, 1.85);
  trapShape.closePath();
  const causewayGeo = new THREE.ExtrudeGeometry(trapShape, { depth: 17.5, bevelEnabled: false });
  causewayGeo.rotateY(Math.PI * 0.5 - 0.34);
  causewayGeo.translate(dcX + 4.4, 0.10, dcZ + 1.8);
  dcStoneParts.push(causewayGeo);
  // Low concrete curb parapet edges along both sides of causeway promenade
  for (let st = 0; st < 14; st++) {
    addBox(dcStoneParts, 2.8, 0.35, 0.72, dcX + 5.0 + st * 0.50, dcDeckY - st * 0.28, dcZ + 1.8);
  }
  // Seaward Stone Breakwater Arm (*Đê chắn sóng cảng Dương Đông*) extending West-Northwest with Red-and-White Navigation Beacon
  addBox(dcStoneParts, 22.0, 1.65, 3.4, dcX - 15.5, 0.95, dcZ - 5.5, 0.25);
  addCyl(dcStoneParts, 2.4, 2.9, 1.9, 8, dcX - 25.8, 1.05, dcZ - 8.2);
  addColoredCylinder(organicParts, '#d62828', 0.52, 0.65, 3.6, 8, dcX - 25.8, 3.6, dcZ - 8.2);
  addColoredCylinder(organicParts, '#f4f4f0', 0.68, 0.68, 0.25, 8, dcX - 25.8, 5.45, dcZ - 8.2);
  lanternCoreParts.push(new THREE.SphereGeometry(0.28, 7, 6).translate(dcX - 25.8, 5.82, dcZ - 8.2));

  // Authentic Red-and-White Trimmed Miếu Dinh Cậu Shrine + Twin Gold Dragon Porch Columns + Incense Censer + Stepped Stone Approach
  for (const sx of [-2.2, 2.2]) {
    for (const sz of [-1.8, 1.8]) {
      organicParts.push(
        colorizeGeometry(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 8).translate(dcX + sx, dcDeckY + 1.65, dcZ + sz), '#c89b32')
      );
    }
    // Dragon relief spiral ring wrapping front porch columns
    const dragonWrap = new THREE.TorusGeometry(0.22, 0.045, 5, 10);
    dragonWrap.rotateX(Math.PI * 0.42);
    dragonWrap.translate(dcX + 2.2, dcDeckY + 1.85, dcZ + (sx > 0 ? 1.8 : -1.8));
    organicParts.push(colorizeGeometry(dragonWrap, '#e5b838'));
  }
  addColoredCylinder(organicParts, '#8c867a', 0.28, 0.34, 0.72, 8, dcX + 3.35, dcDeckY + 0.62, dcZ);
  // Incense sticks & fruit offering tray at Miếu Dinh Cậu censer + stone guardrail posts along the rock-cut stairs
  for (const incZ of [-0.08, 0, 0.08]) {
    addColoredCylinder(organicParts, '#d92820', 0.015, 0.015, 0.36, 4, dcX + 3.35, dcDeckY + 1.12, dcZ + incZ);
  }
  addColoredSphere(organicParts, '#e6b828', 0.14, 5, 4, dcX + 2.85, dcDeckY + 0.36, dcZ);
  for (let st = 0; st < 7; st++) {
    addBox(dcStoneParts, 3.2, 0.36, 0.75, dcX + 4.8 + st * 0.58, dcDeckY - st * 0.30, dcZ + 1.45);
    if (st % 2 === 0) {
      addBox(dcStoneParts, 0.22, 0.75, 0.22, dcX + 4.8 + st * 0.58, dcDeckY - st * 0.30 + 0.45, dcZ + 0.15);
      addBox(dcStoneParts, 0.22, 0.75, 0.22, dcX + 4.8 + st * 0.58, dcDeckY - st * 0.30 + 0.45, dcZ + 2.75);
    }
  }
  const dcShrineWall = colorizeGeometry(new THREE.BoxGeometry(4.8, 2.8, 3.6).translate(dcX - 0.3, dcDeckY + 1.65, dcZ), '#f5f1e6');
  const dcRoof = createHueImperialHipRoofGeometry(6.5, 5.3, 2.6, 1.2, 1.65, 0.16);
  dcRoof.translate(dcX, dcDeckY + 3.05, dcZ);
  organicParts.push(dcShrineWall, colorizeGeometry(dcRoof, '#b82820'));
  const dcFinial = createRoofFinialSetParts(dcX, dcDeckY + 4.68, dcZ, 2.6, 0, 0.55, true);
  for (const fp of [...dcFinial.mainParts, ...dcFinial.goldParts]) {
    organicParts.push(colorizeGeometry(fp, '#e5b838'));
  }
  // White molded trim fascia skirting the red shrine roof eaves
  addColoredBox(organicParts, '#f5f4ef', 6.55, 0.14, 5.35, dcX, dcDeckY + 3.06, dcZ);
  // Iconic Slender Octagonal White-and-Red Cupola Pavilion (*Tháp nóc bát giác*, r=0.62m — PQ-03!) crowning Miếu Dinh Cậu!
  addColoredCylinder(organicParts, '#f5f3ec', 0.58, 0.62, 1.05, 8, dcX, dcDeckY + 5.05, dcZ);
  addColoredCylinder(organicParts, '#b82820', 0.12, 0.72, 0.95, 8, dcX, dcDeckY + 6.00, dcZ);
  addColoredCylinder(organicParts, '#f5f3ec', 0.76, 0.76, 0.10, 8, dcX, dcDeckY + 5.56, dcZ);
  addColoredSphere(organicParts, '#2d7a4f', 0.18, 7, 5, dcX, dcDeckY + 6.58, dcZ);

  const dcSign = createSignagePlaqueMesh({ text: 'MIẾU DINH CẬU', subText: 'PHÚ QUỐC', width: 2.6, height: 0.65, style: 'royal' }, ctx);
  dcSign.rotation.y = Math.PI * 0.5;
  dcSign.position.set(dcX + 2.35, dcDeckY + 2.85, dcZ);
  group.add(dcSign);

  // Authentic Dương Đông Lighthouse: 5 Alternating Deep Maritime-Blue (#3988b0) & White (#eff1f2) Bands (PQ-02 — ref 103!)
  const lhX = dcX - 4.0;
  const lhZ = dcZ - 2.3;
  for (let band = 0; band < 5; band++) {
    const rTop = 1.04 - band * 0.03;
    const rBot = 1.07 - band * 0.03;
    const seg = new THREE.CylinderGeometry(rTop, rBot, 2.65, 10);
    seg.translate(lhX, dcDeckY + 1.32 + band * 2.65, lhZ);
    organicParts.push(colorizeGeometry(seg, band % 2 === 0 ? '#eff1f2' : '#3988b0'));
  }
  const lhDeckY = dcDeckY + 13.45;
  const lhGallery = new THREE.CylinderGeometry(1.36, 1.12, 0.42, 10).translate(lhX, lhDeckY, lhZ);
  organicParts.push(colorizeGeometry(lhGallery, '#f4f4f0'));
  // Black iron gallery railing encircling the top lighthouse deck
  const railRing = new THREE.TorusGeometry(1.30, 0.04, 5, 10);
  railRing.rotateX(Math.PI * 0.5);
  railRing.translate(lhX, lhDeckY + 0.92, lhZ);
  organicParts.push(colorizeGeometry(railRing, '#1e2226'));
  for (let p = 0; p < 10; p++) {
    const a = (p / 10) * Math.PI * 2;
    addColoredCylinder(organicParts, '#1e2226', 0.03, 0.03, 0.88, 5, lhX + Math.cos(a) * 1.28, lhDeckY + 0.52, lhZ + Math.sin(a) * 1.28);
  }
  // Flat-roofed cylindrical lantern room + slender lightning rod + solar beacon panels & wind anemometer vane!
  lanternCoreParts.push(new THREE.CylinderGeometry(0.68, 0.68, 1.25, 8).translate(lhX, lhDeckY + 0.85, lhZ));
  addColoredCylinder(organicParts, '#f4f4f0', 0.82, 0.82, 0.24, 10, lhX, lhDeckY + 1.58, lhZ);
  addColoredCylinder(organicParts, '#2a2e33', 0.025, 0.045, 2.2, 6, lhX, lhDeckY + 2.80, lhZ);
  addColoredBox(organicParts, '#1c3b64', 0.58, 0.06, 0.42, lhX + 0.95, lhDeckY + 1.05, lhZ, 0.35);
  addColoredBox(organicParts, '#d4a638', 0.48, 0.06, 0.04, lhX, lhDeckY + 3.45, lhZ);

  // Red-and-Gold Entrance Arch Gate (*Cổng Tam Quan Miếu Dinh Cậu*) at the foot of the rock-cut stairs + 3 Phú Quốc Fish-Sauce Wooden Vats (*Nhà Thùng Nước Mắm*)
  const gateFootX = dcX + 8.6;
  const gateFootZ = dcZ + 1.45;
  const gateFootY = dcDeckY - 2.1;
  for (const gzOff of [-1.45, 1.45]) {
    addColoredCylinder(organicParts, '#b82820', 0.16, 0.18, 3.2, 7, gateFootX, gateFootY + 1.6, gateFootZ + gzOff);
  }
  addColoredBox(organicParts, '#e5b838', 0.38, 0.34, 3.4, gateFootX, gateFootY + 3.25, gateFootZ);
  const dcGateRoof = createVietnameseCurvedRoofGeometry(1.4, 3.9, 0.6, 2.2, 0.85, 0.22);
  dcGateRoof.translate(gateFootX, gateFootY + 3.42, gateFootZ);
  organicParts.push(colorizeGeometry(dcGateRoof, '#b82820'));

  // 3 Iconic Braided-Hooped Phú Quốc Fish-Sauce Wooden Vats (*Thùng Gỗ Bời Lời Ủ Nước Mắm Phú Quốc*) on coastal terrace (-356, 488)
  const vatBaseY = ctx.getHeight(-356, 488);
  for (let vIdx = 0; vIdx < 3; vIdx++) {
    const vx = -358.5 + vIdx * 2.4;
    const vz = 488.0;
    addColoredCylinder(organicParts, '#6b3e22', 0.92, 0.84, 2.15, 10, vx, vatBaseY + 1.08, vz);
    for (const hoopY of [0.45, 1.08, 1.72]) {
      const vHoop = new THREE.TorusGeometry(0.90, 0.045, 5, 10);
      vHoop.rotateX(Math.PI * 0.5);
      vHoop.translate(vx, vatBaseY + hoopY, vz);
      organicParts.push(colorizeGeometry(vHoop, '#c89e52'));
    }
  }

  // [171][172][173][174][175][177][180] Phú Quốc Night Market Stalls, Pepper Farm (Vườn Tiêu), Fish-Sauce Shed, Beach Bar & Swim Raft
  // Nhà Thùng Nước Mắm (Fish-Sauce Barrel House) open-sided timber shed sheltering the 3 giant vats
  for (const vxPost of [-359.5, -356.1, -352.7]) {
    for (const vzPost of [486.4, 489.6]) {
      addCyl(woodParts, 0.10, 0.12, 3.4, 6, vxPost, vatBaseY + 1.7, vzPost);
    }
  }
  const vatShedRoof = createHippedRoofGeometry(8.6, 4.4, 6.8, 0.4, 1.35);
  vatShedRoof.translate(-356.1, vatBaseY + 3.4, 488.0);
  organicParts.push(colorizeGeometry(vatShedRoof, '#7d221c'));

  // Vườn Tiêu Phú Quốc (Phu Quoc Pepper Farm) — 12 tall cylindrical green peppercorn vine poles on inland slope
  for (let pr = 0; pr < 3; pr++) {
    for (let pc = 0; pc < 4; pc++) {
      const ptx = -346.0 + pc * 2.2;
      const ptz = 502.0 + pr * 2.4;
      const pty = ctx.getHeight(ptx, ptz);
      addColoredCylinder(organicParts, '#2d6e26', 0.28, 0.34, 2.85, 7, ptx, pty + 1.42, ptz);
    }
  }
  // Chợ Đêm Phú Quốc (Night Market) coastal stalls behind Bãi Sao (with grounded corner posts supporting canopies!) + Beach Bar & Surfboards + Swim Platform
  for (let nm = 0; nm < 4; nm++) {
    const nmx = -345.0 + nm * 5.2;
    const nmz = 493.5;
    const nmy = ctx.getHeight(nmx, nmz);
    addBox(woodParts, 2.8, 0.92, 1.4, nmx, nmy + 0.46, nmz);
    for (const sxP of [-1.35, 1.35]) {
      addCyl(woodParts, 0.04, 0.05, 2.25, 5, nmx + sxP, nmy + 1.12, nmz);
    }
    addColoredBox(organicParts, nm % 2 === 0 ? '#d93829' : '#2678b5', 3.2, 0.12, 1.8, nmx, nmy + 2.25, nmz);
    lanternCoreParts.push(new THREE.SphereGeometry(0.11, 5, 4).translate(nmx, nmy + 2.12, nmz));
  }
  addColoredBox(organicParts, '#e64228', 0.48, 1.85, 0.12, -329.0, beachY + 0.92, 474.0, 0.25); // surfboard
  addColoredBox(organicParts, '#1e88c4', 0.48, 1.85, 0.12, -328.2, beachY + 0.92, 474.2, 0.18);
  addBox(woodParts, 4.2, 0.24, 4.2, -326.0, 0.16, 444.0); // floating swim platform raft

  group.add(makeMergedMesh('PhuQuocDinhCauStone', dcStoneParts, ctx.materials.stone));

  // 2c. 3 Sculpted Pointed-Prow Blue-and-Red Phú Quốc Fishing Boats with Cabins & Squid-Fishing Booms + 3 Basket Boats!
  for (const [bx, bz, byaw] of [
    [-324.0, 460.0, 0.12],
    [-346.0, 456.0, -0.15],
    [-320.0, 452.0, 0.25]
  ]) {
    const fLen = 9.2;
    const fBeam = 2.75;
    const fHull = new THREE.BoxGeometry(fBeam, 1.18, fLen, 6, 3, 12);
    const fp = fHull.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      let x = fp.getX(i);
      let y = fp.getY(i);
      const z = fp.getZ(i);
      const tz = z / (fLen * 0.5);
      const ty = (y + 0.59) / 1.18;
      const planW = tz > 0 ? Math.pow(Math.max(0.06, 1.0 - Math.pow(tz, 1.65)), 0.55) : 0.78 + 0.22 * (1.0 + tz);
      const sheer = 0.52 * Math.pow(Math.abs(tz), 2.1) + (tz > 0 ? 0.36 * tz * tz : 0);
      x *= planW * (0.52 + 0.48 * ty);
      y += sheer + 0.16;
      fp.setXYZ(i, x, y, z);
    }
    fHull.computeVertexNormals();
    fHull.rotateY(byaw);
    fHull.translate(bx, 0.05, bz);
    organicParts.push(colorizeGeometry(fHull, '#1f5e9c'));
    // Red upper gunwale & wheelhouse cabin with dark glazed pilot windows
    addColoredBox(organicParts, '#b83227', 1.85, 1.38, 3.25, bx, 1.28, bz - 0.5, byaw);
    addColoredBox(organicParts, '#f2efe6', 1.98, 0.16, 3.55, bx, 2.02, bz - 0.5, byaw);
    addColoredBox(organicParts, '#1c242b', 1.52, 0.52, 0.12, bx + Math.sin(byaw) * 1.15, 1.48, bz - 0.5 + Math.cos(byaw) * 1.15, byaw);
    // Outrigger squid-fishing lamp booms (*cần câu mực*) extending port & starboard + glowing lamp row, boat eyes & lifebuoy
    addColoredCylinder(organicParts, '#cfd4da', 0.035, 0.045, 3.8, 6, bx, 2.75, bz - 0.4, byaw);
    addColoredCylinder(organicParts, '#cfd4da', 0.025, 0.025, 5.4, 5, bx, 3.85, bz - 0.4, byaw, 0, Math.PI * 0.5);
    for (const side of [-1, 1]) {
      const eyeX = bx + Math.sin(byaw) * 3.1 + Math.cos(byaw) * side * 0.52;
      const eyeZ = bz + Math.cos(byaw) * 3.1 - Math.sin(byaw) * side * 0.52;
      addColoredSphere(organicParts, '#e63228', 0.16, 6, 4, eyeX, 0.92, eyeZ);
      for (const bOff of [-2.0, -1.2, 1.2, 2.0]) {
        const bulb = new THREE.SphereGeometry(0.12, 5, 4);
        bulb.translate(bx + Math.cos(byaw) * bOff, 3.68, bz - 0.4 - Math.sin(byaw) * bOff);
        lanternCoreParts.push(bulb);
      }
    }
    const buoy = new THREE.TorusGeometry(0.28, 0.075, 5, 10);
    buoy.rotateY(byaw + Math.PI * 0.5);
    buoy.translate(bx + Math.cos(byaw) * 0.98, 1.48, bz - 0.5 - Math.sin(byaw) * 0.98);
    organicParts.push(colorizeGeometry(buoy, '#e8681c'));
    // Bow anchor winch, coiled mooring rope, cabin radar mast & stern net reel on Phú Quốc squid boats
    addColoredCylinder(organicParts, '#3a4046', 0.18, 0.18, 0.55, 6, bx + Math.sin(byaw) * 2.4, 0.95, bz + Math.cos(byaw) * 2.4, 0, byaw, Math.PI * 0.5);
    addColoredCylinder(organicParts, '#d8c394', 0.28, 0.32, 0.16, 7, bx + Math.sin(byaw) * 1.85, 0.84, bz + Math.cos(byaw) * 1.85);
    addColoredCylinder(organicParts, '#dde2e6', 0.025, 0.035, 1.45, 5, bx, 2.78, bz - 0.5);
    addColoredBox(organicParts, '#eef2f5', 0.65, 0.08, 0.14, bx, 3.48, bz - 0.5, byaw + 0.4);
  }
  for (const [tx, tz] of [
    [-326.0, 474.0],
    [-323.5, 475.5],
    [-346.5, 473.5]
  ]) {
    const ty = ctx.getHeight(tx, tz);
    const thung = new THREE.CylinderGeometry(0.95, 0.65, 0.48, 8);
    thung.translate(tx, ty + 0.24, tz);
    const thungRim = new THREE.TorusGeometry(0.95, 0.055, 5, 8);
    thungRim.rotateX(Math.PI * 0.5);
    thungRim.translate(tx, ty + 0.48, tz);
    const paddle = new THREE.BoxGeometry(0.14, 0.04, 1.65);
    paddle.rotateY(0.45);
    paddle.translate(tx + 0.15, ty + 0.52, tz);
    organicParts.push(
      colorizeGeometry(thung, '#8b6331'),
      colorizeGeometry(thungRim, '#b5894c'),
      colorizeGeometry(paddle, '#6e4b26')
    );
  }

  // 3. 10–14m Tall Smooth Curved Coconut Palms (*dừa biển nghiêng bãi cát*) — Phase 1 Fix: relocated 3 palms clear of Lifeguard Tower, Pearl Gallery & Pepper Hut!
  const rand = mulberry32(124188);
  const palmSpecs: Array<[number, number, number, number]> = [
    [-358, 474, -0.35, -0.55],
    [-354, 471, -0.25, -0.62],
    [-345, 471, -0.15, -0.58],
    [-325, 471, 0.18, -0.60],
    [-310, 473, 0.35, -0.52],
    [-308, 479, 0.55, -0.35],
    [-364, 480, -0.55, -0.25],
    [-371, 492, -0.60, 0.05],
    [-301, 491, 0.58, 0.08],
    [-366, 505, -0.45, 0.35],
    [-304, 506, 0.42, 0.35],
    [-356, 524, -0.40, 0.45],
    [-314, 525, 0.40, 0.45],
    [-335, 536, 0.05, 0.55],
    [-342, 488, -0.20, -0.30],
    [-334, 484, 0.18, -0.28],
    [-355, 499, -0.30, -0.12],
    [-320, 499, 0.28, -0.15],
    [-339, 508, -0.12, 0.15],
    [-330, 512, 0.15, 0.20]
  ];
  for (let p = 0; p < palmSpecs.length; p++) {
    const [px, pz, leanX, leanZ] = palmSpecs[p];
    const py = ctx.getHeight(px, pz) - 0.65;
    const palmH = 10.2 + rand() * 3.8; // 10-14m tall!

    const p0 = new THREE.Vector3(px, py, pz);
    const p1 = new THREE.Vector3(px + leanX * 0.9, py + palmH * 0.34, pz + leanZ * 0.9);
    const p2 = new THREE.Vector3(px + leanX * 2.5, py + palmH * 0.68, pz + leanZ * 2.5);
    const p3 = new THREE.Vector3(px + leanX * 4.4, py + palmH * 0.96, pz + leanZ * 4.4);
    const palmCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    const trunkGeo = createSmoothTaperedTubeGeometry(
      palmCurve,
      10,
      6,
      (t) => THREE.MathUtils.lerp(0.38, 0.16, t) * (1.0 + 0.05 * Math.sin(t * Math.PI * 14.0))
    );
    organicParts.push(colorizeGeometry(trunkGeo, p % 2 === 0 ? '#8a7054' : '#7b6248'));

    const curX = p3.x;
    const curY = p3.y;
    const curZ = p3.z;

    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2;
      const nut = new THREE.SphereGeometry(0.24, 6, 4);
      nut.translate(curX + Math.cos(ca) * 0.34, curY - 0.25, curZ + Math.sin(ca) * 0.34);
      organicParts.push(colorizeGeometry(nut, c % 2 === 0 ? '#5c8c2a' : '#6a4822'));
    }

    const numFronds = 9;
    for (let f = 0; f < numFronds; f++) {
      const ang = (f / numFronds) * Math.PI * 2 + p * 0.4;
      const frondLen = 4.0 + rand() * 1.0;
      const frondGeo = new THREE.PlaneGeometry(1.22, frondLen, 1, 4);
      const fPos = frondGeo.attributes.position;
      for (let vi = 0; vi < fPos.count; vi++) {
        const fx = fPos.getX(vi);
        const fy = fPos.getY(vi);
        const ft = (fy + frondLen * 0.5) / frondLen;
        const archY = Math.sin(ft * Math.PI * 0.65) * 1.25 - Math.pow(ft, 2.0) * 1.95;
        const archZ = ft * frondLen;
        const taperW = Math.sin(ft * Math.PI) * 1.18 + 0.14;
        fPos.setXYZ(vi, fx * taperW, archY, archZ);
      }
      frondGeo.computeVertexNormals();
      frondGeo.rotateY(ang);
      frondGeo.translate(curX, curY, curZ);
      organicParts.push(colorizeGeometry(frondGeo, f % 2 === 0 ? '#368a30' : '#4ea63c'));
    }
  }

  // 3b. Hòn Thơm Sea-Crossing Cable Car (*Cáp Treo Hòn Thơm*) & White-Sand Shallow Turquoise Coral Sandbar!
  const htBaseX = -296.0;
  const htBaseZ = 516.0;
  const htBaseY = ctx.getHeight(htBaseX, htBaseZ);
  // Iconic soaring white-concrete coastal A-frame cable car pylon (26m tall) on SE headland
  addColoredBox(organicParts, '#dcdad2', 5.4, 2.2, 4.4, htBaseX, htBaseY + 0.8, htBaseZ);
  addColoredCylinder(organicParts, '#eceae2', 0.52, 0.95, 24.5, 8, htBaseX - 1.4, htBaseY + 13.0, htBaseZ, 0, 0, -0.07);
  addColoredCylinder(organicParts, '#eceae2', 0.52, 0.95, 24.5, 8, htBaseX + 1.4, htBaseY + 13.0, htBaseZ, 0, 0, 0.07);
  addColoredBox(organicParts, '#c42e28', 6.8, 0.65, 1.15, htBaseX, htBaseY + 24.8, htBaseZ);
  addColoredBox(organicParts, '#eceae2', 3.6, 0.55, 0.85, htBaseX, htBaseY + 15.2, htBaseZ);
  for (const braceY of [htBaseY + 6.5, htBaseY + 11.2, htBaseY + 20.0]) {
    addColoredBox(organicParts, '#eceae2', 4.2, 0.42, 0.68, htBaseX, braceY, htBaseZ);
  }
  // Offshore secondary cable tower rising from rocky shoal at (-282, 456) + pulley wheels
  const htSeaX = -282.0;
  const htSeaZ = 456.0;
  addColoredCylinder(organicParts, '#c9c6be', 1.8, 2.4, 3.8, 8, htSeaX, 0.8, htSeaZ);
  addColoredCylinder(organicParts, '#eceae2', 0.48, 0.82, 22.0, 8, htSeaX, 12.6, htSeaZ);
  addColoredBox(organicParts, '#c42e28', 6.4, 0.58, 1.05, htSeaX, 23.4, htSeaZ);
  for (const cOff of [-2.4, 2.4]) {
    const pw = new THREE.CylinderGeometry(0.45, 0.45, 0.22, 8);
    pw.rotateZ(Math.PI * 0.5);
    pw.translate(htSeaX + cOff, 23.5, htSeaZ);
    organicParts.push(colorizeGeometry(pw, '#3b4248'));
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(htBaseX + cOff, htBaseY + 24.8, htBaseZ),
      new THREE.Vector3((htBaseX + htSeaX) * 0.5 + cOff, (htBaseY + 24.8 + 23.4) * 0.5 - 2.6, (htBaseZ + htSeaZ) * 0.5),
      new THREE.Vector3(htSeaX + cOff, 23.4, htSeaZ)
    ]);
    organicParts.push(colorizeGeometry(createSmoothTaperedTubeGeometry(cableCurve, 18, 4, () => 0.065), '#464e56'));
    const gPt = cableCurve.getPoint(cOff < 0 ? 0.36 : 0.64);
    addColoredCylinder(organicParts, '#464e56', 0.06, 0.06, 2.4, 5, gPt.x, gPt.y - 1.2, gPt.z);
    addColoredBox(organicParts, '#464e56', 0.48, 0.28, 0.32, gPt.x, gPt.y, gPt.z);
    addColoredBox(organicParts, cOff < 0 ? '#d93228' : '#1b72b5', 2.4, 1.85, 3.4, gPt.x, gPt.y - 3.1, gPt.z);
    addColoredBox(organicParts, '#9ad8ee', 2.48, 0.72, 2.6, gPt.x, gPt.y - 2.95, gPt.z);
  }
  // Curved white-sand & shallow turquoise coral sandbar shelf framing Bãi Sao beach cove
  const sandShelf = new THREE.CylinderGeometry(36.0, 40.0, 0.35, 16);
  sandShelf.scale(1.15, 1.0, 0.52);
  sandShelf.translate(-335.0, -0.02, 474.0);
  organicParts.push(colorizeGeometry(sandShelf, '#e6d8b4'));
  // Lush emerald coastal jungle backdrop domes behind Phú Quốc crescent hills
  const pqHillSpots: Array<[number, number, number]> = [
    [-358, 526, 7.5],
    [-335, 540, 8.8],
    [-312, 530, 7.8],
    [-374, 512, 6.8]
  ];
  for (let h = 0; h < pqHillSpots.length; h++) {
    const [hx, hz, hr] = pqHillSpots[h];
    const hy = ctx.getHeight(hx, hz);
    const canopy = createSculptedRockGeometry(960 + h * 13, hr, hr * 0.56, hr * 0.92, 1);
    canopy.translate(hx, hy + hr * 0.32, hz);
    organicParts.push(colorizeGeometry(canopy, h % 2 === 0 ? '#28642d' : '#357834'));
  }

  // 4. Granite Cove Boulders along beach points (DELETED duplicate boulder at [-372, 476] clipping Dinh Cậu!)
  const boulderCoords: Array<[number, number, number, number, number]> = [
    [-378, 486, 3.6, 2.4, 3.2],
    [-366, 470, 2.8, 1.9, 2.6],
    [-298, 478, 4.2, 2.7, 3.6],
    [-292, 488, 3.4, 2.2, 3.0],
    [-304, 471, 2.6, 1.8, 2.4],
    [-360, 464, 3.5, 2.2, 3.1]
  ];
  for (let i = 0; i < boulderCoords.length; i++) {
    const [bx, bz, rx, ry, rz] = boulderCoords[i];
    const by = ctx.getHeight(bx, bz);
    const rock = createSculptedRockGeometry(820 + i * 19, rx, ry, rz, 2);
    rock.translate(bx, by + ry * 0.1, bz);
    boulderParts.push(rock);
  }

  const phuQuocOrganicMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide
  });
  const pierPoolMat = ctx.sharedShaders
    ? ctx.sharedShaders.warmLightPool.material
    : (() => {
      const res = createWarmLightPoolMaterial();
      ctx.extraMaterials.push(res.material);
      ctx.animatedUniforms?.push(res.uniforms);
      return res.material;
    })();
  ctx.extraMaterials.push(phuQuocOrganicMat);

  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (361–380) — Low-Poly, castShadow=false
  // ==========================================================================
  const pqW2Wood: THREE.BufferGeometry[] = [];
  const pqW2Stone: THREE.BufferGeometry[] = [];
  const pqW2Org: THREE.BufferGeometry[] = [];
  const pqW2Glow: THREE.BufferGeometry[] = [];

  // [361][362] Miếu Dinh Cậu interior gilded altar + red silk curtains & sacred headland ancient shade tree (Phase 1 Fix: shifted outward clear of shrine roof!)
  addColoredBox(pqW2Org, '#d8a428', 0.95, 0.92, 1.8, dcX + 1.4, dcDeckY + 0.72, dcZ);
  addColoredBox(pqW2Org, '#b82018', 0.12, 1.85, 2.2, dcX + 2.12, dcDeckY + 1.85, dcZ);
  addCyl(pqW2Wood, 0.22, 0.32, 3.4, 6, dcX - 4.0, dcDeckY + 1.7, dcZ + 3.6);
  addColoredCone(pqW2Org, '#2d6e2c', 1.6, 1.8, 6, dcX - 4.0, dcDeckY + 3.9, dcZ + 3.6);
  // [363][364] Dương Đông Lighthouse exterior iron maintenance ladder + steel hatch & Lighthouse Keeper's White Cottage
  addColoredBox(pqW2Org, '#262b30', 0.45, 12.6, 0.14, lhX + 1.12, dcDeckY + 6.5, lhZ);
  addColoredBox(pqW2Org, '#3a424a', 0.65, 1.35, 0.16, lhX, dcDeckY + 0.72, lhZ + 1.12);
  const kcX = dcX + 2.8;
  const kcZ = dcZ + 9.2;
  const kcY = ctx.getHeight(kcX, kcZ);
  addColoredBox(pqW2Org, '#f4f1e8', 5.2, 2.8, 3.8, kcX, kcY + 1.4, kcZ);
  const kcRoof = createHippedRoofGeometry(5.8, 4.4, 3.4, 0.4, 1.25);
  kcRoof.translate(kcX, kcY + 2.8, kcZ);
  pqW2Org.push(colorizeGeometry(kcRoof, '#b82c22'));
  // [365] 2 Additional Offshore Phú Quốc Squid-Fishing Fleet Trawlers anchored off Dinh Cậu breakwater
  for (const [fx, fz, fyaw] of [[-386.0, 456.0, 0.35], [-368.0, 448.0, -0.22]]) {
    addColoredBox(pqW2Org, '#1f5e9c', 2.4, 1.05, 8.2, fx, 0.52, fz, fyaw);
    addColoredBox(pqW2Org, '#b83227', 1.65, 1.25, 2.8, fx, 1.55, fz - 0.4, fyaw);
    addColoredCylinder(pqW2Org, '#cfd4da', 0.03, 0.04, 3.4, 5, fx, 2.6, fz - 0.4, fyaw);
    addColoredCylinder(pqW2Org, '#cfd4da', 0.025, 0.025, 4.8, 5, fx, 3.6, fz - 0.4, fyaw, 0, Math.PI * 0.5);
    pqW2Glow.push(new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(fx - 1.5, 3.5, fz - 0.4));
    pqW2Glow.push(new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(fx + 1.5, 3.5, fz - 0.4));
  }
  // [366] Dương Đông Breakwater concrete fish-unloading jetty with blue fish crates & ice boxes
  addBox(pqW2Stone, 5.4, 0.55, 2.8, dcX - 14.0, 1.85, dcZ - 3.6, 0.25);
  for (let cr = 0; cr < 3; cr++) {
    addColoredBox(pqW2Org, cr % 2 === 0 ? '#1e74b8' : '#e8e6de', 0.72, 0.45, 0.55, dcX - 15.2 + cr * 1.1, 2.35, dcZ - 3.6);
  }
  // [367] Hòn Thơm Cable Car Base Station Mediterranean-style arched arcade & ticket booth
  addColoredBox(pqW2Org, '#e8cfa6', 9.2, 3.6, 4.2, htBaseX, htBaseY + 1.8, htBaseZ + 4.8);
  addColoredBox(pqW2Org, '#b83828', 9.8, 0.45, 4.8, htBaseX, htBaseY + 3.78, htBaseZ + 4.8);
  for (let a = -1; a <= 1; a++) {
    addColoredBox(pqW2Org, '#2a343d', 1.8, 2.4, 0.22, htBaseX + a * 2.8, htBaseY + 1.2, htBaseZ + 2.65);
  }
  // [368] Bãi Sao wooden kayak & paddleboard rental rack with colorful kayaks
  const kyY = ctx.getHeight(-322.0, 474.5);
  addBox(pqW2Wood, 2.6, 1.45, 0.45, -322.0, kyY + 0.72, 474.5);
  addColoredBox(pqW2Org, '#f2b824', 0.65, 0.26, 3.2, -322.6, kyY + 0.42, 474.2, 0.15);
  addColoredBox(pqW2Org, '#229668', 0.65, 0.26, 3.2, -321.4, kyY + 0.92, 474.2, 0.15);
  // [369] Phú Quốc Night Market glowing entrance archway & pearl-jewelry display cases
  const nmArchY = ctx.getHeight(-337.0, 490.2);
  addCyl(pqW2Wood, 0.14, 0.16, 3.6, 6, -340.5, nmArchY + 1.8, 490.2);
  addCyl(pqW2Wood, 0.14, 0.16, 3.6, 6, -333.5, nmArchY + 1.8, 490.2);
  addColoredBox(pqW2Org, '#d93829', 7.6, 0.68, 0.26, -337.0, nmArchY + 3.65, 490.2);
  pqW2Glow.push(
    new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(-339.0, nmArchY + 3.25, 490.2),
    new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(-335.0, nmArchY + 3.25, 490.2)
  );
  // [370] Phú Quốc Pepper Farm wooden harvest ladder & sun-drying peppercorn mats
  const pfY = ctx.getHeight(-344.0, 500.0);
  addBox(pqW2Wood, 0.55, 2.6, 0.10, -346.5, pfY + 1.25, 501.4, 0, -0.25, 0);
  addColoredBox(pqW2Org, '#4a3522', 2.4, 0.06, 1.8, -341.0, pfY + 0.05, 500.2);
  // [371] Fish-Sauce Barrel House wooden catwalk ladder & clay bottling jars
  addBox(pqW2Wood, 0.55, 2.2, 0.10, -354.5, vatBaseY + 1.1, 486.8, 0, 0.28, 0);
  for (let jr = 0; jr < 3; jr++) {
    addColoredCylinder(pqW2Org, '#8c4e28', 0.20, 0.16, 0.45, 6, -352.0, vatBaseY + 0.24, 487.2 + jr * 0.7);
  }
  // [372] Bãi Sao beachfront seafood pavilion dining tables, chairs & charcoal grill counter
  for (const tx of [-321.5, -314.5]) {
    addBox(pqW2Wood, 1.6, 0.78, 1.1, tx, restY + 0.42, restZ);
  }
  addColoredBox(pqW2Org, '#42484f', 1.4, 0.85, 0.72, restX, restY + 0.44, restZ - 1.6);
  // [373][379] Sunset Pier timber benches, coiled hawsers & T-Head photo bench under Cầu Hôn arch
  for (const pz of [456.0, 464.0]) {
    addBox(pqW2Wood, 0.52, 0.45, 1.8, pierX - 1.55, pierDeckY + 0.35, pz);
  }
  addBox(pqW2Wood, 2.2, 0.48, 0.58, pierX, pierDeckY + 0.36, 447.6);
  // [374] Floating swim-platform boarding ladder & beach umbrella
  addBox(pqW2Wood, 0.62, 1.1, 0.12, -326.0, 0.12, 446.2);
  addColoredCylinder(pqW2Org, '#d4d0c5', 0.03, 0.03, 2.1, 5, -326.0, 1.25, 444.0);
  addColoredCone(pqW2Org, '#e6a822', 1.15, 0.42, 6, -326.0, 2.35, 444.0);
  // [375][376] Coral-reef conservation signboard & Dinh Cậu breakwater iron safety chain bollards
  addBox(pqW2Wood, 1.4, 1.2, 0.12, -330.0, beachY + 0.95, 471.5);
  for (let b = 0; b < 4; b++) {
    addColoredCylinder(pqW2Org, '#2a2e33', 0.07, 0.09, 0.78, 5, dcX + 7.2 + b * 3.2, 2.2, dcZ + 2.6 + b * 0.9);
  }
  // [377][378][380] Coconut-drink beach kiosk (with 2 roof support posts!), additional Thuyền Thúng basket boat & hibiscus stone planters at Dinh Cậu gate
  const ckY = ctx.getHeight(-348.0, 472.5);
  addBox(pqW2Wood, 2.2, 0.92, 1.2, -348.0, ckY + 0.46, 472.5);
  addCyl(pqW2Wood, 0.05, 0.06, 2.15, 5, -349.0, ckY + 1.08, 472.5);
  addCyl(pqW2Wood, 0.05, 0.06, 2.15, 5, -347.0, ckY + 1.08, 472.5);
  addColoredCone(pqW2Org, '#c49b52', 1.75, 0.88, 5, -348.0, ckY + 2.45, 472.5);
  addColoredCylinder(pqW2Org, '#8b6331', 0.92, 0.62, 0.46, 8, -350.5, ctx.getHeight(-350.5, 473.0) + 0.24, 473.0);
  for (const gz of [-2.2, 2.2]) {
    addBox(pqW2Stone, 0.72, 0.55, 0.72, gateFootX + 0.8, gateFootY + 0.28, gateFootZ + gz);
    addColoredCone(pqW2Org, '#d93268', 0.42, 0.52, 5, gateFootX + 0.8, gateFootY + 0.78, gateFootZ + gz);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (747–773) — Low-Poly, castShadow=false
  // ==========================================================================
  const pqW3Wood: THREE.BufferGeometry[] = [];
  const pqW3Stone: THREE.BufferGeometry[] = [];
  const pqW3Org: THREE.BufferGeometry[] = [];
  const pqW3Glow: THREE.BufferGeometry[] = [];

  // [747][748][749][750][773] PHÚ QUỐC SUNSET TOWN (THỊ TRẤN HOÀNG HÔN) — Mediterranean Venetian Clock Tower, Pastel Shophouses, Waterfront Promenade & Café Terrace (with max-corner slope sampling & deep stone retaining skirts!)
  const stX = -304.0;
  const stZ = 486.0;
  const stY = Math.max(
    ctx.getHeight(stX - 2.2, stZ - 2.2),
    ctx.getHeight(stX + 2.2, stZ - 2.2),
    ctx.getHeight(stX - 2.2, stZ + 2.2),
    ctx.getHeight(stX + 2.2, stZ + 2.2)
  );
  // Deep stone retaining skirt grounding Clock Tower cleanly into sloped coastal headland
  addBox(pqW3Stone, 5.2, 4.0, 5.2, stX, stY - 1.9, stZ);
  // Iconic terracotta-brick Venetian Clock Tower (Tháp Đồng Hồ Central Village)
  addColoredBox(pqW3Org, '#b84b34', 4.2, 14.5, 4.2, stX, stY + 7.25, stZ);
  addColoredBox(pqW3Org, '#e8dac2', 4.6, 0.55, 4.6, stX, stY + 14.6, stZ); // cornice molding
  addColoredBox(pqW3Org, '#f2eadc', 3.6, 3.2, 3.6, stX, stY + 16.4, stZ); // arched belfry gallery
  const stSpire = new THREE.ConeGeometry(2.6, 4.2, 4);
  stSpire.rotateY(Math.PI * 0.25);
  stSpire.translate(stX, stY + 20.05, stZ);
  pqW3Org.push(colorizeGeometry(stSpire, '#2b6e68')); // patinated copper spire
  // 4 Clock dials & glowing belfry lamp
  for (let cf = 0; cf < 4; cf++) {
    const a = (cf / 4) * Math.PI * 2;
    addColoredCylinder(pqW3Org, '#f7f4ea', 1.1, 1.1, 0.14, 8, stX + Math.sin(a) * 2.15, stY + 12.2, stZ + Math.cos(a) * 2.15, a, Math.PI * 0.5, 0);
  }
  pqW3Glow.push(new THREE.BoxGeometry(0.65, 0.65, 0.65).translate(stX, stY + 16.5, stZ));
  // [748][749][750][773] 3 Pastel Mediterranean Stepped Villas (with max-corner slope sampling & deep stone retaining skirts!), Waterfront Promenade & Gelato Café Umbrellas
  const villaCols = ['#e6b87a', '#d97a5e', '#efe3cc'];
  for (let v = 0; v < 3; v++) {
    const vx = stX + 7.2 + v * 6.4;
    const vz = stZ - 1.8 + (v % 2) * 2.2;
    const vy = Math.max(
      ctx.getHeight(vx - 2.8, vz - 2.4),
      ctx.getHeight(vx + 2.8, vz - 2.4),
      ctx.getHeight(vx - 2.8, vz + 2.4),
      ctx.getHeight(vx + 2.8, vz + 2.4)
    );
    const vh = 5.4 + (v % 2) * 1.4;
    addBox(pqW3Stone, 6.2, 4.0, 5.4, vx, vy - 1.9, vz); // deep stone retaining skirt
    addColoredBox(pqW3Org, villaCols[v], 5.6, vh, 4.8, vx, vy + vh * 0.5, vz);
    const vRoof = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.5);
    vRoof.translate(vx, vy + vh, vz);
    pqW3Org.push(colorizeGeometry(vRoof, '#b83c28'));
    addColoredCone(pqW3Org, '#d93268', 0.45, 0.55, 5, vx, vy + 0.65, vz - 3.2); // bougainvillea planter
  }
  addBox(pqW3Stone, 24.0, 3.4, 3.2, stX + 10.0, stY - 1.2, stZ - 5.2); // Mediterranean waterfront promenade skirt
  addColoredBox(pqW3Org, '#e8a828', 1.6, 0.25, 1.6, stX - 4.2, stY + 2.3, stZ - 4.2); // gelato terrace parasol
  addCyl(pqW3Wood, 0.04, 0.05, 2.4, 5, stX - 4.2, stY + 1.1, stZ - 4.2);

  // [751][752][753] PHÚ QUỐC PEARL GALLERY (CƠ SỞ NUÔI CẤY NGỌC TRAI — Phase 1 Fix: shifted to (-328.5, 484.5) clear of Seafood Pavilion!) & Offshore Pearl-Oyster Cultivation Rafts
  const pgX = -328.5;
  const pgZ = 484.5;
  const pgY = Math.max(
    ctx.getHeight(pgX - 3.9, pgZ - 2.7),
    ctx.getHeight(pgX + 3.9, pgZ - 2.7),
    ctx.getHeight(pgX - 3.9, pgZ + 2.7),
    ctx.getHeight(pgX + 3.9, pgZ + 2.7)
  );
  addBox(pqW3Stone, 8.6, 3.4, 6.2, pgX, pgY - 1.6, pgZ); // retaining skirt
  addColoredBox(pqW3Org, '#f4f2eb', 7.8, 3.4, 5.4, pgX, pgY + 1.7, pgZ);
  const pgRoof = createHippedRoofGeometry(8.8, 6.4, 4.4, 0.6, 1.45);
  pgRoof.translate(pgX, pgY + 3.4, pgZ);
  pqW3Org.push(colorizeGeometry(pgRoof, '#24668c'));
  // Illuminated pearl-jewelry showcase counter & sculpted pearl shell
  addColoredBox(pqW3Org, '#d8c8a8', 3.4, 1.05, 0.95, pgX, pgY + 0.52, pgZ - 3.2);
  pqW3Glow.push(new THREE.BoxGeometry(0.45, 0.45, 0.45).translate(pgX, pgY + 1.35, pgZ - 3.2));
  // 2 Offshore Floating Pearl-Oyster Cultivation Rafts anchored in turquoise bay
  for (const [rx, rz] of [[-314.0, 444.0], [-302.0, 452.0]]) {
    addBox(pqW3Wood, 4.4, 0.18, 3.6, rx, 0.12, rz);
    for (const ox of [-2.0, 2.0]) {
      for (const oz of [-1.6, 1.6]) {
        addColoredCylinder(pqW3Org, '#f2f2ee', 0.24, 0.24, 0.36, 6, rx + ox, 0.12, rz + oz); // white buoy floats
      }
    }
  }

  // [754][755][756][771] DƯƠNG ĐÔNG FISHING HARBOR Extension, Ice/Weighing Shed, Squid-Drying Racks & Night Squid Boat
  const hbX = dcX - 18.0;
  const hbZ = dcZ - 8.5;
  addBox(pqW3Stone, 7.2, 2.6, 3.6, hbX, 0.5, hbZ); // grounded concrete harbor pier
  for (const ox of [-2.8, 2.8]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(pqW3Wood, 0.08, 0.10, 3.0, 5, hbX + ox, 3.2, hbZ + oz);
    }
  }
  addColoredBox(pqW3Org, '#2268a4', 6.8, 0.20, 3.4, hbX, 4.7, hbZ); // corrugated blue ice-weighing shed roof
  // Squid-drying bamboo racks (Giàn Phơi Mực Một Nắng) along harbor seawall
  for (let sq = 0; sq < 2; sq++) {
    addBox(pqW3Wood, 2.4, 0.08, 1.2, dcX - 10.0 - sq * 3.0, 2.55, dcZ - 2.2);
    addCyl(pqW3Wood, 0.04, 0.05, 1.2, 5, dcX - 10.0 - sq * 3.0, 1.95, dcZ - 2.2);
  }
  // Night squid-fishing boat with glowing squid-lamp booms
  addColoredBox(pqW3Org, '#1d5894', 2.4, 1.0, 7.8, hbX - 6.8, 0.50, hbZ - 6.5, 0.25);
  pqW3Glow.push(
    new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(hbX - 8.8, 3.2, hbZ - 6.5),
    new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(hbX - 4.8, 3.2, hbZ - 6.5)
  );

  // [757][758][759][760] Miếu Dinh Cậu & Keeper's Cottage Sloped Headland Stone Retaining Skirts, Bronze Lư Hương & Hòn Thơm Bell-Gable
  addBox(pqW3Stone, 12.5, 3.8, 11.5, dcX, dcDeckY - 1.9, dcZ); // Miếu Dinh Cậu deep stone retaining skirt
  addBox(pqW3Stone, 6.2, 2.8, 4.8, kcX, kcY - 1.3, kcZ); // Lighthouse Keeper's Cottage stone retaining skirt
  addColoredCylinder(pqW3Org, '#8c6428', 0.42, 0.34, 0.75, 6, dcX + 3.2, dcDeckY + 0.55, dcZ); // bronze Lư Hương
  addColoredBox(pqW3Org, '#e8cfa6', 4.6, 2.2, 0.55, htBaseX, htBaseY + 4.8, htBaseZ + 2.8); // Hòn Thơm Mediterranean bell-gable
  // [761–770][772] Kiss Bridge deck bollards, Bãi Sao palm swing, sun-loungers, Lifeguard Tower, Night Market carts & string-lights, Pepper tasting hut & Sim-Wine casks, Fish-Sauce walkway
  for (const pz of [452.0, 460.0, 468.0]) {
    pqW3Glow.push(new THREE.BoxGeometry(0.16, 0.24, 0.16).translate(pierX + 1.65, pierDeckY + 0.45, pz));
  }
  // Bãi Sao Lifeguard Watch-Tower (Chòi Cứu Hộ) on 4 grounded timber stilts
  const lgX = -314.0;
  const lgZ = 472.0;
  const lgY = ctx.getHeight(lgX, lgZ);
  for (const ox of [-1.0, 1.0]) {
    for (const oz of [-1.0, 1.0]) {
      addCyl(pqW3Wood, 0.08, 0.10, 4.4, 5, lgX + ox, lgY + 2.0, lgZ + oz);
    }
  }
  addColoredBox(pqW3Org, '#f4f4ee', 2.4, 1.4, 2.4, lgX, lgY + 3.4, lgZ);
  addColoredBox(pqW3Org, '#1e68a8', 2.8, 0.24, 2.8, lgX, lgY + 4.25, lgZ);
  // Bãi Sao wooden sun-loungers & striped beach parasols
  for (const lx of [-332.0, -328.5]) {
    const ly = ctx.getHeight(lx, 471.0);
    addBox(pqW3Wood, 0.85, 0.32, 2.0, lx, ly + 0.16, 471.0);
    addCyl(pqW3Wood, 0.03, 0.04, 2.1, 5, lx + 0.75, ly + 1.0, 471.0);
    addColoredCone(pqW3Org, '#e65a32', 1.1, 0.38, 6, lx + 0.75, ly + 2.1, 471.0);
  }
  // Phú Quốc Pepper Farm tasting hut & Sim-Wine wooden casks
  const ptX = -346.0;
  const ptZ = 496.5;
  const ptY = ctx.getHeight(ptX, ptZ);
  for (const ox of [-1.4, 1.4]) {
    for (const oz of [-1.2, 1.2]) {
      addCyl(pqW3Wood, 0.07, 0.09, 2.5, 5, ptX + ox, ptY + 1.15, ptZ + oz);
    }
  }
  addColoredCone(pqW3Org, '#c49b52', 2.2, 1.05, 4, ptX, ptY + 2.85, ptZ, Math.PI * 0.25);
  addCyl(pqW3Wood, 0.36, 0.32, 0.78, 6, ptX + 2.4, ptY + 0.39, ptZ); // Sim-Wine oak cask
  // Fish-Sauce Barrel House overhead catwalk walkway
  addBox(pqW3Wood, 7.2, 0.16, 1.1, -356.0, vatBaseY + 2.25, 487.8);

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1147–1173) — Low-Poly, castShadow=false
  // ==========================================================================
  const pqW4Wood: THREE.BufferGeometry[] = [];
  const pqW4Stone: THREE.BufferGeometry[] = [];
  const pqW4Org: THREE.BufferGeometry[] = [];
  const pqW4Glow: THREE.BufferGeometry[] = [];

  // [1147][1148][1149] Sunset Town Piazza Fountain & Roman Archway, Pastel Villa #4 & Waterfront Gelato Pergola (max-corner + retaining skirts!)
  const arX = stX + 14.0;
  const arZ = stZ - 9.0;
  const arY = Math.max(ctx.getHeight(arX - 3.0, arZ - 1.5), ctx.getHeight(arX + 3.0, arZ + 1.5));
  addBox(pqW4Stone, 6.8, 3.6, 3.4, arX, arY - 1.7, arZ);
  addColoredBox(pqW4Org, '#efe3cc', 1.4, 4.6, 1.6, arX - 2.2, arY + 2.3, arZ);
  addColoredBox(pqW4Org, '#efe3cc', 1.4, 4.6, 1.6, arX + 2.2, arY + 2.3, arZ);
  addColoredBox(pqW4Org, '#efe3cc', 6.0, 1.2, 1.8, arX, arY + 5.1, arZ);
  // Sunset Town Pastel Villa #4 (stX + 26.5, stZ - 1.5)
  const v4X = stX + 26.5;
  const v4Z = stZ - 1.5;
  const v4Y = Math.max(ctx.getHeight(v4X - 2.8, v4Z - 2.4), ctx.getHeight(v4X + 2.8, v4Z + 2.4));
  addBox(pqW4Stone, 6.2, 4.0, 5.4, v4X, v4Y - 1.9, v4Z);
  addColoredBox(pqW4Org, '#e8c48e', 5.6, 5.8, 4.8, v4X, v4Y + 2.9, v4Z);
  const v4R = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.5);
  v4R.translate(v4X, v4Y + 5.8, v4Z);
  pqW4Org.push(colorizeGeometry(v4R, '#b83c28'));
  // [1150] Kiss Bridge (Cầu Hôn) Twin Sculpted Sunset Pier Arms curving off western bay (pierX - 20, 444)
  for (const side of [-1, 1]) {
    addBox(pqW4Stone, 7.6, 0.36, 2.2, pierX - 20.0 + side * 4.4, 2.2, 444.0, side * 0.18);
    addCyl(pqW4Stone, 0.32, 0.42, 4.6, 6, pierX - 20.0 + side * 5.8, -0.1, 444.0);
  }
  // [1151][1152] Sim-Wine (Rượu Sim) Vineyard Pergola & Tasting Bar (-356, 504) + 6 purple Cây Sim shrub rows
  const swX = -356.0;
  const swZ = 504.0;
  const swY = Math.max(ctx.getHeight(swX - 2.8, swZ - 2.0), ctx.getHeight(swX + 2.8, swZ + 2.0));
  addBox(pqW4Stone, 6.2, 3.0, 4.6, swX, swY - 1.4, swZ);
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-1.6, 1.6]) {
      addCyl(pqW4Wood, 0.09, 0.11, 3.0, 5, swX + ox, swY + 1.4, swZ + oz);
    }
  }
  addBox(pqW4Wood, 5.6, 0.18, 4.0, swX, swY + 2.92, swZ);
  addCyl(pqW4Wood, 0.36, 0.32, 0.78, 6, swX - 1.2, swY + 0.40, swZ);
  for (let sr = 0; sr < 6; sr++) {
    addColoredCone(pqW4Org, '#8a388e', 0.55, 0.75, 5, -362.0 + sr * 2.0, ctx.getHeight(-362.0 + sr * 2.0, 509.0) + 0.42, 509.0);
  }
  // [1153–1173] Keepers' Boathouse (dcX - 2, dcZ + 14), Pearl-Diving Boat, Bãi Sao Hammock Cabana & Volleyball Net, Sunset Pier Welcome Arch & Jet-Skis
  const bhX = dcX - 2.0;
  const bhZ = dcZ + 14.0;
  const bhY = Math.max(ctx.getHeight(bhX - 2.4, bhZ - 1.8), ctx.getHeight(bhX + 2.4, bhZ + 1.8));
  addBox(pqW4Stone, 5.4, 3.2, 4.2, bhX, bhY - 1.5, bhZ);
  addColoredBox(pqW4Org, '#f2efe6', 4.8, 2.6, 3.6, bhX, bhY + 1.3, bhZ);
  const bhR = createHippedRoofGeometry(5.4, 4.2, 2.8, 0.4, 1.2);
  bhR.translate(bhX, bhY + 2.6, bhZ);
  pqW4Org.push(colorizeGeometry(bhR, '#b82c22'));
  // Pearl-diving boat (-308, 444), Sunset Pier Welcome Arch (pierX, 472.5), Jet-ski pontoon (pierX + 7.5, 456) & Bãi Sao Volleyball Net (-325, 478)
  addColoredBox(pqW4Org, '#1e5e9c', 2.0, 0.75, 6.2, -308.0, 0.36, 444.0, 0.25);
  addCyl(pqW4Wood, 0.14, 0.16, 4.2, 5, pierX - 2.2, pierDeckY + 2.0, 472.5);
  addCyl(pqW4Wood, 0.14, 0.16, 4.2, 5, pierX + 2.2, pierDeckY + 2.0, 472.5);
  addColoredBox(pqW4Org, '#d84e3a', 5.0, 0.58, 0.24, pierX, pierDeckY + 4.05, 472.5);
  addBox(pqW4Wood, 4.2, 0.20, 3.4, pierX + 7.5, 0.16, 456.0);
  addColoredBox(pqW4Org, '#e63828', 0.95, 0.48, 2.2, pierX + 6.8, 0.48, 458.5);
  addColoredBox(pqW4Org, '#f0c422', 0.95, 0.48, 2.2, pierX + 8.2, 0.48, 458.5);
  const vbY = ctx.getHeight(-325.0, 478.0);
  addCyl(pqW4Wood, 0.05, 0.06, 2.4, 5, -327.5, vbY + 1.15, 478.0);
  addCyl(pqW4Wood, 0.05, 0.06, 2.4, 5, -322.5, vbY + 1.15, 478.0);
  addColoredBox(pqW4Org, '#f4f4ee', 5.0, 0.85, 0.06, -325.0, vbY + 1.85, 478.0);
  // Sunset Town promenade lamps
  for (let sl = 0; sl < 5; sl++) {
    const lx = stX + sl * 6.0;
    addCyl(pqW4Wood, 0.05, 0.08, 3.6, 5, lx, stY + 1.8, stZ - 5.2);
    pqW4Glow.push(new THREE.BoxGeometry(0.22, 0.26, 0.22).translate(lx, stY + 3.72, stZ - 5.2));
  }

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1547–1573) — Low-Poly, castShadow=false
  // ==========================================================================
  const pqW5Wood: THREE.BufferGeometry[] = [];
  const pqW5Stone: THREE.BufferGeometry[] = [];
  const pqW5Org: THREE.BufferGeometry[] = [];
  const pqW5Glow: THREE.BufferGeometry[] = [];

  // [1547–1553] Sunset Town Pastel Villas #5 & #6 (max-corner + deep stone skirts!), Terraced Alley Archway, Piazza Fountain & Kiss Bridge Lantern Pylons
  for (const [vx, vz, vCol] of [[stX + 33.0, stZ - 1.5, '#e69b7a'], [stX - 7.0, stZ - 1.5, '#f0d486']] as const) {
    const vy = Math.max(ctx.getHeight(vx - 2.8, vz - 2.4), ctx.getHeight(vx + 2.8, vz + 2.4));
    addBox(pqW5Stone, 6.2, 4.0, 5.4, vx, vy - 1.9, vz);
    addColoredBox(pqW5Org, vCol, 5.6, 5.6, 4.8, vx, vy + 2.8, vz);
    const vR = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR.translate(vx, vy + 5.6, vz);
    pqW5Org.push(colorizeGeometry(vR, '#b83c28'));
    addColoredBox(pqW5Org, '#d83870', 1.8, 0.42, 0.45, vx, vy + 3.6, vz - 2.55); // Juliet balcony bougainvillea
  }
  // Mediterranean Terraced Alleyway Archway (stX + 20, stZ - 3.5) + Piazza Stone Fountain (stX + 14, stZ - 13.5) + Bistro Terrace
  const alY = Math.max(ctx.getHeight(stX + 18.0, stZ - 3.5), ctx.getHeight(stX + 22.0, stZ - 3.5));
  addBox(pqW5Stone, 4.8, 3.2, 3.2, stX + 20.0, alY - 1.5, stZ - 3.5);
  addColoredBox(pqW5Org, '#efe3cc', 4.2, 0.85, 2.2, stX + 20.0, alY + 3.6, stZ - 3.5);
  addCyl(pqW5Stone, 2.2, 2.4, 0.55, 8, stX + 14.0, ctx.getHeight(stX + 14.0, stZ - 13.5) + 0.28, stZ - 13.5); // Piazza fountain
  addCyl(pqW5Stone, 0.65, 0.45, 1.25, 6, stX + 14.0, ctx.getHeight(stX + 14.0, stZ - 13.5) + 0.95, stZ - 13.5);
  for (const side of [-1, 1]) {
    addCyl(pqW5Stone, 0.16, 0.22, 3.2, 5, pierX - 20.0 + side * 1.2, 3.8, 444.0); // Kiss Bridge lantern pylons
    pqW5Glow.push(new THREE.BoxGeometry(0.32, 0.36, 0.32).translate(pierX - 20.0 + side * 1.2, 5.5, 444.0));
  }
  // [1554–1561] Dương Đông Harbor Fishing Trawlers #1 & #2, Net-Mending Jetty, Offshore Pearl-Farm Grading Pier, Bãi Sao Rope Swing & Cabana #2
  for (const [bx, bz, rot] of [[-368.0, 452.0, 0.18], [-376.0, 458.0, -0.22]] as const) {
    addColoredBox(pqW5Org, '#1e5e9c', 2.6, 0.95, 8.2, bx, 0.42, bz, rot);
    addColoredBox(pqW5Org, '#d8382c', 2.7, 0.28, 8.3, bx, 0.98, bz, rot);
    addColoredBox(pqW5Org, '#f2efe6', 1.8, 1.45, 2.4, bx, 1.65, bz, rot);
  }
  addBox(pqW5Wood, 5.6, 0.22, 3.6, hbX - 8.5, 1.05, hbZ - 6.0); // net-mending jetty
  for (const ox of [-2.4, 2.4]) {
    addCyl(pqW5Wood, 0.12, 0.14, 3.2, 5, hbX - 8.5 + ox, -0.4, hbZ - 6.0);
  }
  // Offshore Pearl-Farm Grading Pier (-302, 446) + 6 Pearl Buoy Lines
  addBox(pqW5Wood, 5.2, 0.24, 4.4, -302.0, 0.22, 446.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW5Wood, 0.08, 0.10, 2.6, 5, -302.0 + ox, 1.45, 446.0 + oz);
    }
  }
  const pfR = createHippedRoofGeometry(5.8, 5.0, 1.4, 0.4, 1.25);
  pfR.translate(-302.0, 2.72, 446.0);
  pqW5Org.push(colorizeGeometry(pfR, '#c4a462'));
  for (let pb = 0; pb < 6; pb++) {
    addColoredSphere(pqW5Org, '#f4f4ee', 0.28, 5, 4, -312.0 + pb * 3.2, 0.15, 438.0);
  }
  // Bãi Sao Palm Rope Swing (-318, 472), Beachfront Cabana #2 (-336, 476), Beach Bar Hut (-314, 482) & Night-Market Arch (-338, 493)
  const swPqY = ctx.getHeight(-318.0, 472.0);
  addCyl(pqW5Wood, 0.10, 0.14, 3.6, 5, -319.4, swPqY + 1.65, 472.0);
  addCyl(pqW5Wood, 0.10, 0.14, 3.6, 5, -316.6, swPqY + 1.65, 472.0);
  addBox(pqW5Wood, 3.2, 0.14, 0.14, -318.0, swPqY + 3.45, 472.0);
  for (const [cx0, cz0] of [[-336.0, 476.0], [-314.0, 482.0]]) {
    const cy0 = ctx.getHeight(cx0, cz0);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW5Wood, 0.08, 0.10, 2.8, 5, cx0 + ox, cy0 + 1.25, cz0 + oz);
      }
    }
    const cR = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR.translate(cx0, cy0 + 2.60, cz0);
    pqW5Org.push(colorizeGeometry(cR, '#c4a462'));
  }
  // Night-Market Lantern Archway (-338, 493) & Giant Fish-Sauce Barrel Monument (-348, 494.5)
  const nmY = ctx.getHeight(-338.0, 493.0);
  addCyl(pqW5Wood, 0.12, 0.14, 4.0, 5, -340.5, nmY + 1.85, 493.0);
  addCyl(pqW5Wood, 0.12, 0.14, 4.0, 5, -335.5, nmY + 1.85, 493.0);
  addColoredBox(pqW5Org, '#c82820', 5.6, 0.55, 0.24, -338.0, nmY + 3.85, 493.0);
  pqW5Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(-338.0, nmY + 3.45, 493.0));
  addCyl(pqW5Wood, 1.15, 1.05, 2.2, 8, -348.0, ctx.getHeight(-348.0, 494.5) + 1.1, 494.5); // giant Chượp barrel monument

  // ==========================================================================
  // WAVE 6 REAL-PHOTO VISUAL QC UPGRADES (1947–1973) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pqW6Wood: THREE.BufferGeometry[] = [];
  const pqW6Stone: THREE.BufferGeometry[] = [];
  const pqW6Org: THREE.BufferGeometry[] = [];
  const pqW6Glow: THREE.BufferGeometry[] = [];

  // [1947–1952] Sunset Town Pastel Villas #7 & #8 (max-corner + deep stone skirts!), West Archway Gate, Gelato Kiosk & Piazza Lamps
  for (const [vx, vz, vCol] of [[stX + 41.0, stZ - 1.5, '#d9a4b8'], [stX - 15.0, stZ - 1.5, '#8eb8d8']] as const) {
    const vy = Math.max(ctx.getHeight(vx - 2.8, vz - 2.4), ctx.getHeight(vx + 2.8, vz + 2.4));
    addBox(pqW6Stone, 6.2, 4.0, 5.4, vx, vy - 1.9, vz);
    addColoredBox(pqW6Org, vCol, 5.6, 5.6, 4.8, vx, vy + 2.8, vz);
    const vR = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR.translate(vx, vy + 5.6, vz);
    pqW6Org.push(colorizeGeometry(vR, '#b83c28'));
    addColoredBox(pqW6Org, '#d83870', 1.8, 0.42, 0.45, vx, vy + 3.6, vz - 2.55); // Juliet balcony bougainvillea
  }
  const wgY = Math.max(ctx.getHeight(stX - 4.0, stZ - 8.5), ctx.getHeight(stX, stZ - 8.5));
  addBox(pqW6Stone, 4.8, 3.4, 3.0, stX - 2.0, wgY - 1.6, stZ - 8.5); // West Archway deep skirt
  addColoredBox(pqW6Org, '#efe3cc', 4.4, 0.95, 2.2, stX - 2.0, wgY + 3.6, stZ - 8.5); // West Archway lintel
  const gkY = ctx.getHeight(stX + 6.0, stZ - 11.5);
  addColoredBox(pqW6Org, '#f4e6cc', 2.8, 2.2, 2.2, stX + 6.0, gkY + 1.1, stZ - 11.5); // Gelato & espresso kiosk
  addColoredBox(pqW6Org, '#c8382c', 3.4, 0.18, 2.8, stX + 6.0, gkY + 2.25, stZ - 11.5);
  for (const lx of [stX + 10.0, stX + 18.0]) {
    const ly = ctx.getHeight(lx, stZ - 13.5);
    addCyl(pqW6Stone, 0.08, 0.12, 3.8, 4, lx, ly + 1.85, stZ - 13.5);
    pqW6Glow.push(new THREE.BoxGeometry(0.28, 0.32, 0.28).translate(lx, ly + 3.85, stZ - 13.5));
  }
  // [1953–1962] Dương Đông Trawler #3, Ice-Supply Wharf, Offshore Pearl Gazebo #2, Bãi Sao Cabana #3, Kayak Rack & Night Market #2
  addColoredBox(pqW6Org, '#1e5e9c', 2.6, 0.95, 8.2, -384.0, 0.42, 450.0, 0.14);
  addColoredBox(pqW6Org, '#d8382c', 2.7, 0.28, 8.3, -384.0, 0.98, 450.0, 0.14);
  addColoredBox(pqW6Org, '#f2efe6', 1.8, 1.45, 2.4, -384.0, 1.65, 450.0, 0.14);
  addBox(pqW6Wood, 5.4, 0.22, 3.6, hbX - 16.0, 1.05, hbZ - 6.0); // Ice-supply wharf
  for (const ox of [-2.2, 2.2]) {
    addCyl(pqW6Wood, 0.12, 0.14, 3.2, 4, hbX - 16.0 + ox, -0.4, hbZ - 6.0);
  }
  // Offshore Pearl-Farm Floating Viewing Gazebo #2 (-292, 446) + 4 low-poly cylinder buoy drums
  addBox(pqW6Wood, 5.0, 0.24, 4.4, -292.0, 0.22, 446.0);
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW6Wood, 0.08, 0.10, 2.6, 4, -292.0 + ox, 1.45, 446.0 + oz);
    }
  }
  const pf2R = createHippedRoofGeometry(5.6, 5.0, 1.4, 0.4, 1.25);
  pf2R.translate(-292.0, 2.72, 446.0);
  pqW6Org.push(colorizeGeometry(pf2R, '#c4a462'));
  for (let pb = 0; pb < 4; pb++) {
    addColoredCylinder(pqW6Org, '#f4f4ee', 0.28, 0.28, 0.42, 5, -298.0 + pb * 4.0, 0.18, 438.0);
  }
  // Bãi Sao Cabana #3 (-306, 476), Kayak Rack (-326, 472) & Night Market Pavilion #2 (-322, 493)
  for (const [cx0, cz0, rCol] of [[-306.0, 476.0, '#c4a462'], [-322.0, 493.0, '#c82820']] as const) {
    const cy0 = ctx.getHeight(cx0, cz0);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW6Wood, 0.08, 0.10, 2.8, 4, cx0 + ox, cy0 + 1.25, cz0 + oz);
      }
    }
    const cR = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR.translate(cx0, cy0 + 2.60, cz0);
    pqW6Org.push(colorizeGeometry(cR, rCol));
  }
  const krY = ctx.getHeight(-326.0, 472.0);
  addColoredBox(pqW6Org, '#e84828', 0.82, 0.32, 3.0, -326.8, krY + 0.35, 472.0);
  addColoredBox(pqW6Org, '#2288cc', 0.82, 0.32, 3.0, -325.2, krY + 0.35, 472.0);
  // [1963–1973] Sunset Pier Lantern Bollards, Dinh Cậu Seawall Bench & Offshore Marine-Sanctuary Buoy (-388, 440)
  for (const sx of [-3.2, 3.2]) {
    for (const pz of [464.0, 456.0]) {
      addCyl(pqW6Stone, 0.12, 0.14, 1.15, 4, pierX + sx, 1.95, pz);
      pqW6Glow.push(new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(pierX + sx, 2.62, pz));
    }
  }
  addBox(pqW6Stone, 2.2, 0.48, 0.62, dcX + 5.5, ctx.getHeight(dcX + 5.5, dcZ - 4.0) + 0.24, dcZ - 4.0);
  addColoredCylinder(pqW6Org, '#d8382c', 0.32, 0.42, 1.4, 5, -388.0, 0.65, 440.0);
  pqW6Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(-388.0, 1.52, 440.0));

  // ==========================================================================
  // WAVE 7 REAL-PHOTO VISUAL QC UPGRADES (2347–2373) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pqW7Wood: THREE.BufferGeometry[] = [];
  const pqW7Stone: THREE.BufferGeometry[] = [];
  const pqW7Org: THREE.BufferGeometry[] = [];
  const pqW7Glow: THREE.BufferGeometry[] = [];

  // [2347–2352] Sunset Town Pastel Villas #9 & #10 (max-corner + deep stone skirts!), East Archway Gate, Vui-Fest Kiosk & Piazza Lamps
  for (const [vx, vz, vCol] of [[stX + 49.0, stZ - 1.5, '#e8b482'], [stX - 23.0, stZ - 1.5, '#9ec4a8']] as const) {
    const vy = Math.max(ctx.getHeight(vx - 2.8, vz - 2.4), ctx.getHeight(vx + 2.8, vz + 2.4));
    addBox(pqW7Stone, 6.2, 4.0, 5.4, vx, vy - 1.9, vz);
    addColoredBox(pqW7Org, vCol, 5.6, 5.6, 4.8, vx, vy + 2.8, vz);
    const vR7 = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR7.translate(vx, vy + 5.6, vz);
    pqW7Org.push(colorizeGeometry(vR7, '#b83c28'));
    addColoredBox(pqW7Org, '#d83870', 1.8, 0.42, 0.45, vx, vy + 3.6, vz - 2.55);
  }
  const egY = Math.max(ctx.getHeight(stX + 24.0, stZ - 8.5), ctx.getHeight(stX + 28.0, stZ - 8.5));
  addBox(pqW7Stone, 4.8, 3.4, 3.0, stX + 26.0, egY - 1.6, stZ - 8.5);
  addColoredBox(pqW7Org, '#efe3cc', 4.4, 0.95, 2.2, stX + 26.0, egY + 3.6, stZ - 8.5);
  const vkY = ctx.getHeight(stX - 6.0, stZ - 11.5);
  addColoredBox(pqW7Org, '#f4e6cc', 2.8, 2.2, 2.2, stX - 6.0, vkY + 1.1, stZ - 11.5);
  addColoredBox(pqW7Org, '#c8382c', 3.4, 0.18, 2.8, stX - 6.0, vkY + 2.25, stZ - 11.5);
  for (const lx of [stX - 10.0, stX + 24.0]) {
    const ly = ctx.getHeight(lx, stZ - 13.5);
    addCyl(pqW7Stone, 0.08, 0.12, 3.8, 4, lx, ly + 1.85, stZ - 13.5);
    pqW7Glow.push(new THREE.BoxGeometry(0.28, 0.32, 0.28).translate(lx, ly + 3.85, stZ - 13.5));
  }
  // [2353–2362] Dương Đông Trawler #4, Net-Mending Wharf, Offshore Pearl Gazebo #3, Bãi Sao Cabana #4, Swing-Arch & Night Market #3
  addColoredBox(pqW7Org, '#2284a8', 2.6, 0.95, 8.2, -394.0, 0.42, 454.0, -0.14);
  addColoredBox(pqW7Org, '#d8382c', 2.7, 0.28, 8.3, -394.0, 0.98, 454.0, -0.14);
  addColoredBox(pqW7Org, '#f2efe6', 1.8, 1.45, 2.4, -394.0, 1.65, 454.0, -0.14);
  addBox(pqW7Wood, 5.4, 0.22, 3.6, hbX + 16.0, 1.05, hbZ - 6.0);
  for (const ox of [-2.2, 2.2]) {
    addCyl(pqW7Wood, 0.12, 0.14, 3.2, 4, hbX + 16.0 + ox, -0.4, hbZ - 6.0);
  }
  addBox(pqW7Wood, 5.0, 0.24, 4.4, -280.0, 0.22, 450.0);
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW7Wood, 0.08, 0.10, 2.6, 4, -280.0 + ox, 1.45, 450.0 + oz);
    }
  }
  const pf3R = createHippedRoofGeometry(5.6, 5.0, 1.4, 0.4, 1.25);
  pf3R.translate(-280.0, 2.72, 450.0);
  pqW7Org.push(colorizeGeometry(pf3R, '#c4a462'));
  for (let pb = 0; pb < 4; pb++) {
    addColoredCylinder(pqW7Org, '#f4f4ee', 0.28, 0.28, 0.42, 5, -286.0 + pb * 4.0, 0.18, 442.0);
  }
  for (const [cx0, cz0, rCol] of [[-296.0, 476.0, '#c4a462'], [-314.0, 493.0, '#c82820']] as const) {
    const cy0 = ctx.getHeight(cx0, cz0);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW7Wood, 0.08, 0.10, 2.8, 4, cx0 + ox, cy0 + 1.25, cz0 + oz);
      }
    }
    const cR7 = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR7.translate(cx0, cy0 + 2.60, cz0);
    pqW7Org.push(colorizeGeometry(cR7, rCol));
  }
  const sw7Y = ctx.getHeight(-316.0, 468.0);
  addCyl(pqW7Wood, 0.08, 0.10, 3.4, 4, -317.6, sw7Y + 1.55, 468.0); // Bãi Sao swing-arch
  addCyl(pqW7Wood, 0.08, 0.10, 3.4, 4, -314.4, sw7Y + 1.55, 468.0);
  addBox(pqW7Wood, 3.6, 0.18, 0.22, -316.0, sw7Y + 3.25, 468.0);
  // [2363–2373] Kiss Bridge Solar Beacons, Dinh Cậu West Altar & Offshore East Green Buoy (-282, 434)
  for (const sx of [-3.2, 3.2]) {
    for (const pz of [458.0, 450.0]) {
      addCyl(pqW7Stone, 0.12, 0.14, 1.15, 4, pierX - 20.0 + sx, 1.95, pz);
      pqW7Glow.push(new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(pierX - 20.0 + sx, 2.62, pz));
    }
  }
  addBox(pqW7Stone, 2.2, 0.48, 0.62, dcX - 5.5, ctx.getHeight(dcX - 5.5, dcZ - 4.0) + 0.24, dcZ - 4.0);
  addColoredCylinder(pqW7Org, '#248c3c', 0.32, 0.42, 1.4, 5, -282.0, 0.65, 434.0);
  pqW7Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(-282.0, 1.52, 434.0));

  // ==========================================================================
  // WAVE 8 REAL-PHOTO VISUAL QC UPGRADES (2747–2773) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pqW8Wood: THREE.BufferGeometry[] = [];
  const pqW8Stone: THREE.BufferGeometry[] = [];
  const pqW8Org: THREE.BufferGeometry[] = [];
  const pqW8Glow: THREE.BufferGeometry[] = [];

  // [2747–2752] Sunset Town Pastel Villas #11 & #12 (max-corner + deep stone skirts!), West Archway Gate, Gelato Kiosk & Piazza Lamps
  for (const [vx8, vz8, vCol8] of [[stX + 58.0, stZ - 1.5, '#e89ea4'], [stX - 32.0, stZ - 1.5, '#e8ce8a']] as const) {
    const vy8 = Math.max(ctx.getHeight(vx8 - 2.8, vz8 - 2.4), ctx.getHeight(vx8 + 2.8, vz8 + 2.4));
    addBox(pqW8Stone, 6.2, 4.0, 5.4, vx8, vy8 - 1.9, vz8);
    addColoredBox(pqW8Org, vCol8, 5.6, 5.6, 4.8, vx8, vy8 + 2.8, vz8);
    const vR8 = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR8.translate(vx8, vy8 + 5.6, vz8);
    pqW8Org.push(colorizeGeometry(vR8, '#b83c28'));
    addColoredBox(pqW8Org, '#d83870', 1.8, 0.42, 0.45, vx8, vy8 + 3.6, vz8 - 2.55);
  }
  const wg8Y = Math.max(ctx.getHeight(stX - 20.0, stZ - 8.5), ctx.getHeight(stX - 16.0, stZ - 8.5));
  addBox(pqW8Stone, 4.8, 3.4, 3.0, stX - 18.0, wg8Y - 1.6, stZ - 8.5);
  addColoredBox(pqW8Org, '#efe3cc', 4.4, 0.95, 2.2, stX - 18.0, wg8Y + 3.6, stZ - 8.5);
  const gk8Y = ctx.getHeight(stX + 10.0, stZ - 11.5);
  addColoredBox(pqW8Org, '#f4e6cc', 2.8, 2.2, 2.2, stX + 10.0, gk8Y + 1.1, stZ - 11.5);
  addColoredBox(pqW8Org, '#c8382c', 3.4, 0.18, 2.8, stX + 10.0, gk8Y + 2.25, stZ - 11.5);
  for (const lx8 of [stX - 20.0, stX + 34.0]) {
    const ly8 = ctx.getHeight(lx8, stZ - 13.5);
    addCyl(pqW8Stone, 0.08, 0.12, 3.8, 4, lx8, ly8 + 1.85, stZ - 13.5);
    pqW8Glow.push(new THREE.BoxGeometry(0.28, 0.32, 0.28).translate(lx8, ly8 + 3.85, stZ - 13.5));
  }
  // [2753–2762] Dương Đông Trawler #5, Ice-Loading Wharf, Offshore Pearl Gazebo #4, Bãi Sao Cabana #5, Arch #2 & Night Market #4
  addColoredBox(pqW8Org, '#1e6e94', 2.6, 0.95, 8.2, -404.0, 0.42, 454.0, 0.14);
  addColoredBox(pqW8Org, '#d8382c', 2.7, 0.28, 8.3, -404.0, 0.98, 454.0, 0.14);
  addColoredBox(pqW8Org, '#f2efe6', 1.8, 1.45, 2.4, -404.0, 1.65, 454.0, 0.14);
  addBox(pqW8Wood, 5.4, 0.22, 3.6, hbX - 16.0, 1.05, hbZ - 6.0);
  for (const ox of [-2.2, 2.2]) {
    addCyl(pqW8Wood, 0.12, 0.14, 3.2, 4, hbX - 16.0 + ox, -0.4, hbZ - 6.0);
  }
  addBox(pqW8Wood, 5.0, 0.24, 4.4, -268.0, 0.22, 450.0);
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW8Wood, 0.08, 0.10, 2.6, 4, -268.0 + ox, 1.45, 450.0 + oz);
    }
  }
  const pf4R = createHippedRoofGeometry(5.6, 5.0, 1.4, 0.4, 1.25);
  pf4R.translate(-268.0, 2.72, 450.0);
  pqW8Org.push(colorizeGeometry(pf4R, '#c4a462'));
  for (let pb8 = 0; pb8 < 4; pb8++) {
    addColoredCylinder(pqW8Org, '#f4f4ee', 0.28, 0.28, 0.42, 5, -274.0 + pb8 * 4.0, 0.18, 442.0);
  }
  for (const [cx8, cz8, rCol8] of [[-286.0, 476.0, '#c4a462'], [-304.0, 493.0, '#c82820']] as const) {
    const cy8 = ctx.getHeight(cx8, cz8);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW8Wood, 0.08, 0.10, 2.8, 4, cx8 + ox, cy8 + 1.25, cz8 + oz);
      }
    }
    const cR8 = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR8.translate(cx8, cy8 + 2.60, cz8);
    pqW8Org.push(colorizeGeometry(cR8, rCol8));
  }
  const sw8Y = ctx.getHeight(-306.0, 468.0);
  addCyl(pqW8Wood, 0.08, 0.10, 3.4, 4, -307.6, sw8Y + 1.55, 468.0); // Bãi Sao coastal-arch #2
  addCyl(pqW8Wood, 0.08, 0.10, 3.4, 4, -304.4, sw8Y + 1.55, 468.0);
  addBox(pqW8Wood, 3.6, 0.18, 0.22, -306.0, sw8Y + 3.25, 468.0);
  // [2763–2773] Kiss Bridge Landward Beacons, Dinh Cậu East Altar & Offshore West Red Buoy (-406, 434)
  for (const sx of [-3.2, 3.2]) {
    for (const pz8 of [466.0, 474.0]) {
      addCyl(pqW8Stone, 0.12, 0.14, 1.15, 4, pierX - 20.0 + sx, 1.95, pz8);
      pqW8Glow.push(new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(pierX - 20.0 + sx, 2.62, pz8));
    }
  }
  addBox(pqW8Stone, 2.2, 0.48, 0.62, dcX + 5.5, ctx.getHeight(dcX + 5.5, dcZ - 4.0) + 0.24, dcZ - 4.0);
  addColoredCylinder(pqW8Org, '#c83428', 0.32, 0.42, 1.4, 5, -406.0, 0.65, 434.0);
  pqW8Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(-406.0, 1.52, 434.0));

  // ==========================================================================
  // WAVE 9 REAL-PHOTO VISUAL QC UPGRADES (3147–3173) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pqW9Wood: THREE.BufferGeometry[] = [];
  const pqW9Stone: THREE.BufferGeometry[] = [];
  const pqW9Org: THREE.BufferGeometry[] = [];
  const pqW9Glow: THREE.BufferGeometry[] = [];

  // [3147–3152] Sunset Town Pastel Villas #13 & #14 (max-corner + deep stone skirts!), East Archway Gate, Limoncello Kiosk & Piazza Lamps
  for (const [vx9, vz9, vCol9] of [[stX + 66.0, stZ - 1.5, '#d8b4d0'], [stX - 40.0, stZ - 1.5, '#8cb8d8']] as const) {
    const vy9 = Math.max(ctx.getHeight(vx9 - 2.8, vz9 - 2.4), ctx.getHeight(vx9 + 2.8, vz9 + 2.4));
    addBox(pqW9Stone, 6.2, 4.0, 5.4, vx9, vy9 - 1.9, vz9);
    addColoredBox(pqW9Org, vCol9, 5.6, 5.6, 4.8, vx9, vy9 + 2.8, vz9);
    const vR9 = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR9.translate(vx9, vy9 + 5.6, vz9);
    pqW9Org.push(colorizeGeometry(vR9, '#b83c28'));
    addColoredBox(pqW9Org, '#d83870', 1.8, 0.42, 0.45, vx9, vy9 + 3.6, vz9 - 2.55);
  }
  const eg9Y = Math.max(ctx.getHeight(stX + 24.0, stZ - 8.5), ctx.getHeight(stX + 28.0, stZ - 8.5));
  addBox(pqW9Stone, 4.8, 3.4, 3.0, stX + 26.0, eg9Y - 1.6, stZ - 8.5);
  addColoredBox(pqW9Org, '#efe3cc', 4.4, 0.95, 2.2, stX + 26.0, eg9Y + 3.6, stZ - 8.5);
  const lk9Y = ctx.getHeight(stX - 10.0, stZ - 11.5);
  addColoredBox(pqW9Org, '#f4e6cc', 2.8, 2.2, 2.2, stX - 10.0, lk9Y + 1.1, stZ - 11.5);
  addColoredBox(pqW9Org, '#c8382c', 3.4, 0.18, 2.8, stX - 10.0, lk9Y + 2.25, stZ - 11.5);
  for (const lx9 of [stX - 28.0, stX + 42.0]) {
    const ly9 = ctx.getHeight(lx9, stZ - 13.5);
    addCyl(pqW9Stone, 0.08, 0.12, 3.8, 4, lx9, ly9 + 1.85, stZ - 13.5);
    pqW9Glow.push(new THREE.BoxGeometry(0.28, 0.32, 0.28).translate(lx9, ly9 + 3.85, stZ - 13.5));
  }
  // [3153–3162] Dương Đông Trawler #6, Net-Mending Wharf, Offshore Pearl Gazebo #5, Bãi Sao Cabana #6, Arch #3 & Night Market #5
  addColoredBox(pqW9Org, '#1e6e94', 2.6, 0.95, 8.2, -414.0, 0.42, 454.0, -0.14);
  addColoredBox(pqW9Org, '#d8382c', 2.7, 0.28, 8.3, -414.0, 0.98, 454.0, -0.14);
  addColoredBox(pqW9Org, '#f2efe6', 1.8, 1.45, 2.4, -414.0, 1.65, 454.0, -0.14);
  addBox(pqW9Wood, 5.4, 0.22, 3.6, hbX + 16.0, 1.05, hbZ - 6.0);
  for (const ox of [-2.2, 2.2]) {
    addCyl(pqW9Wood, 0.12, 0.14, 3.2, 4, hbX + 16.0 + ox, -0.4, hbZ - 6.0);
  }
  addBox(pqW9Wood, 5.0, 0.24, 4.4, -256.0, 0.22, 450.0);
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW9Wood, 0.08, 0.10, 2.6, 4, -256.0 + ox, 1.45, 450.0 + oz);
    }
  }
  const pf5R = createHippedRoofGeometry(5.6, 5.0, 1.4, 0.4, 1.25);
  pf5R.translate(-256.0, 2.72, 450.0);
  pqW9Org.push(colorizeGeometry(pf5R, '#c4a462'));
  for (let pb9 = 0; pb9 < 4; pb9++) {
    addColoredCylinder(pqW9Org, '#f4f4ee', 0.28, 0.28, 0.42, 5, -262.0 + pb9 * 4.0, 0.18, 442.0);
  }
  for (const [cx9, cz9, rCol9] of [[-274.0, 476.0, '#c4a462'], [-294.0, 493.0, '#c82820'], [-354.0, 474.0, '#c4a462']] as const) {
    const cy9 = ctx.getHeight(cx9, cz9);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW9Wood, 0.08, 0.10, 2.8, 4, cx9 + ox, cy9 + 1.25, cz9 + oz);
      }
    }
    const cR9 = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR9.translate(cx9, cy9 + 2.60, cz9);
    pqW9Org.push(colorizeGeometry(cR9, rCol9));
  }
  const sw9Y = ctx.getHeight(-296.0, 468.0);
  addCyl(pqW9Wood, 0.08, 0.10, 3.4, 4, -297.6, sw9Y + 1.55, 468.0); // Bãi Sao coastal-arch #3
  addCyl(pqW9Wood, 0.08, 0.10, 3.4, 4, -294.4, sw9Y + 1.55, 468.0);
  addBox(pqW9Wood, 3.6, 0.18, 0.22, -296.0, sw9Y + 3.25, 468.0);
  // [3163–3173] Kiss Bridge Seaward Beacons, Dinh Cậu West Altar & Offshore East Green Buoy (-260, 434)
  for (const sx of [-3.2, 3.2]) {
    for (const pz9 of [452.0, 460.0]) {
      addCyl(pqW9Stone, 0.12, 0.14, 1.15, 4, pierX - 20.0 + sx, 1.95, pz9);
      pqW9Glow.push(new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(pierX - 20.0 + sx, 2.62, pz9));
    }
  }
  addBox(pqW9Stone, 2.2, 0.48, 0.62, dcX - 5.5, ctx.getHeight(dcX - 5.5, dcZ - 4.0) + 0.24, dcZ - 4.0);
  for (const ux9 of [-278.0, -268.0]) {
    const uy9 = ctx.getHeight(ux9, 470.0);
    addCyl(pqW9Wood, 0.05, 0.06, 2.4, 4, ux9, uy9 + 1.15, 470.0);
    const um9 = new THREE.ConeGeometry(1.35, 0.45, 5);
    um9.translate(ux9, uy9 + 2.45, 470.0);
    pqW9Org.push(colorizeGeometry(um9, '#c4a462'));
  }
  addColoredCylinder(pqW9Org, '#2c8a42', 0.32, 0.42, 1.4, 5, -260.0, 0.65, 434.0);
  pqW9Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(-260.0, 1.52, 434.0));

  // ==========================================================================
  // WAVE 10 REAL-PHOTO VISUAL QC UPGRADES (3547–3573) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pqW10Wood: THREE.BufferGeometry[] = [];
  const pqW10Stone: THREE.BufferGeometry[] = [];
  const pqW10Org: THREE.BufferGeometry[] = [];
  const pqW10Glow: THREE.BufferGeometry[] = [];

  // [3547–3551][3564][3565][3570][3571] Sunset Town Pastel Villas #15/#16 (max-corner + 4.0m skirts), West Archway Gate, Gelato Kiosk & Piazza Lamps/Bollards
  for (const [vx10, vz10, vCol10] of [[stX + 74.0, stZ - 1.5, '#f0d29c'], [stX - 48.0, stZ - 1.5, '#b6d8b4']] as const) {
    const vy10 = Math.max(ctx.getHeight(vx10 - 2.8, vz10 - 2.4), ctx.getHeight(vx10 + 2.8, vz10 + 2.4));
    addBox(pqW10Stone, 6.2, 4.0, 5.4, vx10, vy10 - 1.9, vz10);
    addColoredBox(pqW10Org, vCol10, 5.6, 5.6, 4.8, vx10, vy10 + 2.8, vz10);
    const vR10 = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR10.translate(vx10, vy10 + 5.6, vz10);
    pqW10Org.push(colorizeGeometry(vR10, '#b83c28'));
    addColoredBox(pqW10Org, '#d83870', 1.8, 0.42, 0.45, vx10, vy10 + 3.6, vz10 - 2.55);
  }
  const wg10Y = Math.max(ctx.getHeight(stX - 28.0, stZ - 8.5), ctx.getHeight(stX - 24.0, stZ - 8.5));
  addBox(pqW10Stone, 4.8, 3.4, 3.0, stX - 26.0, wg10Y - 1.6, stZ - 8.5); // [3549] West Mediterranean Archway Gate
  addColoredBox(pqW10Org, '#efe3cc', 4.4, 0.95, 2.2, stX - 26.0, wg10Y + 3.6, stZ - 8.5);
  for (const ox of [-1.8, 1.8]) {
    addColoredBox(pqW10Org, '#efe3cc', 0.65, 3.7, 1.6, stX - 26.0 + ox, wg10Y + 1.75, stZ - 8.5);
  }
  addBox(pqW10Stone, 3.2, 0.55, 2.4, stX - 32.0, ctx.getHeight(stX - 32.0, stZ - 10.5) + 0.12, stZ - 10.5); // [3565] West terraced stone steps
  const gk10Y = ctx.getHeight(stX + 12.0, stZ - 11.5);
  addColoredBox(pqW10Org, '#f4e6cc', 2.8, 2.2, 2.2, stX + 12.0, gk10Y + 1.1, stZ - 11.5); // [3550] Artisan Gelato Kiosk
  addColoredBox(pqW10Org, '#c8382c', 3.4, 0.18, 2.8, stX + 12.0, gk10Y + 2.25, stZ - 11.5);
  addBox(pqW10Wood, 2.0, 0.46, 0.56, stX + 16.0, ctx.getHeight(stX + 16.0, stZ - 12.5) + 0.23, stZ - 12.5); // [3564] Café bench
  for (const lx10 of [stX - 36.0, stX + 50.0]) {
    const ly10 = ctx.getHeight(lx10, stZ - 13.5);
    addCyl(pqW10Stone, 0.08, 0.12, 3.8, 4, lx10, ly10 + 1.85, stZ - 13.5); // [3551]
    pqW10Glow.push(new THREE.BoxGeometry(0.28, 0.32, 0.28).translate(lx10, ly10 + 3.85, stZ - 13.5));
  }
  for (const bx10 of [stX + 56.0, stX - 42.0]) {
    const by10 = ctx.getHeight(bx10, stZ - 13.5);
    for (const ox of [-1.2, 1.2]) {
      addCyl(pqW10Stone, 0.10, 0.12, 1.05, 4, bx10 + ox, by10 + 0.45, stZ - 13.5); // [3570][3571]
      pqW10Glow.push(new THREE.BoxGeometry(0.20, 0.20, 0.20).translate(bx10 + ox, by10 + 1.05, stZ - 13.5));
    }
  }
  // [3552–3559][3566–3569] Trawler #7, West Wharf #2, Pearl Gazebo #6, Buoys, Cabana #7, Stall #6, Pepper Hut & Photo-Arch #4
  addColoredBox(pqW10Org, '#1e6e94', 2.6, 0.95, 8.2, -426.0, 0.42, 454.0, -0.14); // [3552]
  addColoredBox(pqW10Org, '#d8382c', 2.7, 0.28, 8.3, -426.0, 0.98, 454.0, -0.14);
  addColoredBox(pqW10Org, '#f2efe6', 1.8, 1.45, 2.4, -426.0, 1.65, 454.0, -0.14);
  addBox(pqW10Wood, 5.4, 0.22, 3.6, hbX - 16.0, 1.05, hbZ - 6.0); // [3553]
  for (const ox of [-2.2, 2.2]) {
    addCyl(pqW10Wood, 0.12, 0.14, 3.2, 4, hbX - 16.0 + ox, -0.4, hbZ - 6.0);
  }
  addBox(pqW10Wood, 1.6, 0.72, 1.1, hbX - 16.0, 1.52, hbZ - 6.0); // [3569] Fish-crate stack
  addBox(pqW10Wood, 5.0, 0.24, 4.4, -246.0, 0.22, 450.0); // [3554] Pearl-Farm Gazebo #6
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW10Wood, 0.08, 0.10, 2.6, 4, -246.0 + ox, 1.45, 450.0 + oz);
    }
  }
  const pf6R = createHippedRoofGeometry(5.6, 5.0, 1.4, 0.4, 1.25);
  pf6R.translate(-246.0, 2.72, 450.0);
  pqW10Org.push(colorizeGeometry(pf6R, '#c4a462'));
  for (let pb10 = 0; pb10 < 4; pb10++) {
    addColoredCylinder(pqW10Org, '#f4f4ee', 0.28, 0.28, 0.42, 5, -252.0 + pb10 * 4.0, 0.18, 442.0); // [3555]
  }
  for (const [cx10, cz10, rCol10] of [[-266.0, 476.0, '#c4a462'], [-302.0, 493.0, '#c82820'], [-362.0, 474.0, '#c4a462']] as const) {
    const cy10 = ctx.getHeight(cx10, cz10);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW10Wood, 0.08, 0.10, 2.8, 4, cx10 + ox, cy10 + 1.25, cz10 + oz);
      }
    }
    const cR10 = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR10.translate(cx10, cy10 + 2.60, cz10);
    pqW10Org.push(colorizeGeometry(cR10, rCol10));
    addBox(pqW10Wood, 1.8, 0.65, 0.90, cx10, cy10 + 0.32, cz10); // [3566–3568] Beach loungers / seafood table / pepper counter
  }
  const sw10Y = ctx.getHeight(-304.0, 468.0);
  addCyl(pqW10Wood, 0.08, 0.10, 3.4, 4, -305.6, sw10Y + 1.55, 468.0); // [3559] Bãi Sao Photo-Arch #4
  addCyl(pqW10Wood, 0.08, 0.10, 3.4, 4, -302.4, sw10Y + 1.55, 468.0);
  addBox(pqW10Wood, 3.6, 0.18, 0.22, -304.0, sw10Y + 3.25, 468.0);
  // [3560–3563][3572][3573] Kiss Bridge Seaward Bollards, Dinh Cậu East Altar & Burner, Umbrellas, Lifeguard Flag & West Red Buoy
  for (const sx of [-3.2, 3.2]) {
    for (const pz10 of [452.0, 460.0]) {
      addCyl(pqW10Stone, 0.12, 0.14, 1.15, 4, pierX - 28.0 + sx, 1.95, pz10); // [3560]
      pqW10Glow.push(new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(pierX - 28.0 + sx, 2.62, pz10));
    }
  }
  addBox(pqW10Stone, 2.2, 0.48, 0.62, dcX + 5.5, ctx.getHeight(dcX + 5.5, dcZ - 4.0) + 0.24, dcZ - 4.0); // [3561]
  addCyl(pqW10Stone, 0.35, 0.28, 0.85, 5, dcX + 7.5, ctx.getHeight(dcX + 7.5, dcZ - 4.0) + 0.42, dcZ - 4.0); // [3573]
  for (const ux10 of [-262.0, -254.0]) {
    const uy10 = ctx.getHeight(ux10, 470.0);
    addCyl(pqW10Wood, 0.05, 0.06, 2.4, 4, ux10, uy10 + 1.15, 470.0); // [3562]
    const um10 = new THREE.ConeGeometry(1.35, 0.45, 5);
    um10.translate(ux10, uy10 + 2.45, 470.0);
    pqW10Org.push(colorizeGeometry(um10, '#c4a462'));
  }
  const lf10Y = ctx.getHeight(-270.0, 468.0);
  addCyl(pqW10Wood, 0.05, 0.06, 3.6, 4, -270.0, lf10Y + 1.65, 468.0); // [3572] Lifeguard-flag pole
  addColoredBox(pqW10Org, '#d8382c', 0.85, 0.45, 0.06, -269.55, lf10Y + 3.20, 468.0);
  addColoredCylinder(pqW10Org, '#c83428', 0.32, 0.42, 1.4, 5, -432.0, 0.65, 434.0); // [3563] Offshore West red buoy
  pqW10Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(-432.0, 1.52, 434.0));

  // ==========================================================================
  // WAVE 11 REAL-PHOTO VISUAL QC UPGRADES (3947–3973) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pqW11Wood: THREE.BufferGeometry[] = [];
  const pqW11Stone: THREE.BufferGeometry[] = [];
  const pqW11Org: THREE.BufferGeometry[] = [];
  const pqW11Glow: THREE.BufferGeometry[] = [];

  // [3947–3951][3964][3965][3970][3971] Sunset Town Pastel Villas #17/#18 (max-corner + 4.0m skirts), West Archway #2, Espresso Kiosk & Piazza Lamps/Bollards
  for (const [vx11, vz11, vCol11] of [[stX + 82.0, stZ - 1.5, '#f4c89a'], [stX - 56.0, stZ - 1.5, '#b8d4e8']] as const) {
    const vy11 = Math.max(ctx.getHeight(vx11 - 2.8, vz11 - 2.4), ctx.getHeight(vx11 + 2.8, vz11 + 2.4));
    addBox(pqW11Stone, 6.2, 4.0, 5.4, vx11, vy11 - 1.9, vz11);
    addColoredBox(pqW11Org, vCol11, 5.6, 5.6, 4.8, vx11, vy11 + 2.8, vz11);
    const vR11 = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR11.translate(vx11, vy11 + 5.6, vz11);
    pqW11Org.push(colorizeGeometry(vR11, '#b83c28'));
    addColoredBox(pqW11Org, '#d83870', 1.8, 0.42, 0.45, vx11, vy11 + 3.6, vz11 - 2.55);
  }
  const wg11Y = Math.max(ctx.getHeight(stX - 36.0, stZ - 8.5), ctx.getHeight(stX - 32.0, stZ - 8.5));
  addBox(pqW11Stone, 4.8, 3.4, 3.0, stX - 34.0, wg11Y - 1.6, stZ - 8.5);
  addColoredBox(pqW11Org, '#efe3cc', 4.4, 0.95, 2.2, stX - 34.0, wg11Y + 3.6, stZ - 8.5);
  for (const ox of [-1.8, 1.8]) {
    addColoredBox(pqW11Org, '#efe3cc', 0.65, 3.7, 1.6, stX - 34.0 + ox, wg11Y + 1.75, stZ - 8.5);
  }
  addBox(pqW11Stone, 3.2, 0.55, 2.4, stX - 40.0, ctx.getHeight(stX - 40.0, stZ - 10.5) + 0.12, stZ - 10.5);
  const gk11Y = ctx.getHeight(stX + 20.0, stZ - 11.5);
  addColoredBox(pqW11Org, '#f4e6cc', 2.8, 2.2, 2.2, stX + 20.0, gk11Y + 1.1, stZ - 11.5);
  addColoredBox(pqW11Org, '#c8382c', 3.4, 0.18, 2.8, stX + 20.0, gk11Y + 2.25, stZ - 11.5);
  addBox(pqW11Wood, 2.0, 0.46, 0.56, stX + 24.0, ctx.getHeight(stX + 24.0, stZ - 12.5) + 0.23, stZ - 12.5);
  for (const lx11 of [stX - 44.0, stX + 58.0]) {
    const ly11 = ctx.getHeight(lx11, stZ - 13.5);
    addCyl(pqW11Stone, 0.08, 0.12, 3.8, 4, lx11, ly11 + 1.85, stZ - 13.5);
    pqW11Glow.push(new THREE.BoxGeometry(0.28, 0.32, 0.28).translate(lx11, ly11 + 3.85, stZ - 13.5));
  }
  for (const bx11 of [stX + 64.0, stX - 50.0]) {
    const by11 = ctx.getHeight(bx11, stZ - 13.5);
    for (const ox of [-1.2, 1.2]) {
      addCyl(pqW11Stone, 0.10, 0.12, 1.05, 4, bx11 + ox, by11 + 0.45, stZ - 13.5);
      pqW11Glow.push(new THREE.BoxGeometry(0.20, 0.20, 0.20).translate(bx11 + ox, by11 + 1.05, stZ - 13.5));
    }
  }
  // [3952–3959][3966–3969] Trawler #8, West Wharf #3, Pearl Gazebo #7, Buoys, Cabana #8, Stall #7, Pepper Hut #2 & Photo-Arch #5
  addColoredBox(pqW11Org, '#1e6e94', 2.6, 0.95, 8.2, -436.0, 0.42, 454.0, -0.14);
  addColoredBox(pqW11Org, '#d8382c', 2.7, 0.28, 8.3, -436.0, 0.98, 454.0, -0.14);
  addColoredBox(pqW11Org, '#f2efe6', 1.8, 1.45, 2.4, -436.0, 1.65, 454.0, -0.14);
  addBox(pqW11Wood, 5.4, 0.22, 3.6, hbX - 24.0, 1.05, hbZ - 6.0);
  for (const ox of [-2.2, 2.2]) {
    addCyl(pqW11Wood, 0.12, 0.14, 3.2, 4, hbX - 24.0 + ox, -0.4, hbZ - 6.0);
  }
  addBox(pqW11Wood, 1.6, 0.72, 1.1, hbX - 24.0, 1.52, hbZ - 6.0);
  addBox(pqW11Wood, 5.0, 0.24, 4.4, -238.0, 0.22, 450.0);
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW11Wood, 0.08, 0.10, 2.6, 4, -238.0 + ox, 1.45, 450.0 + oz);
    }
  }
  const pf7R = createHippedRoofGeometry(5.6, 5.0, 1.4, 0.4, 1.25);
  pf7R.translate(-238.0, 2.72, 450.0);
  pqW11Org.push(colorizeGeometry(pf7R, '#c4a462'));
  for (let pb11 = 0; pb11 < 4; pb11++) {
    addColoredCylinder(pqW11Org, '#f4f4ee', 0.28, 0.28, 0.42, 5, -244.0 + pb11 * 4.0, 0.18, 442.0);
  }
  for (const [cx11, cz11, rCol11] of [[-258.0, 476.0, '#c4a462'], [-310.0, 493.0, '#c82820'], [-370.0, 474.0, '#c4a462']] as const) {
    const cy11 = ctx.getHeight(cx11, cz11);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW11Wood, 0.08, 0.10, 2.8, 4, cx11 + ox, cy11 + 1.25, cz11 + oz);
      }
    }
    const cR11 = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR11.translate(cx11, cy11 + 2.60, cz11);
    pqW11Org.push(colorizeGeometry(cR11, rCol11));
    addBox(pqW11Wood, 1.8, 0.65, 0.90, cx11, cy11 + 0.32, cz11);
  }
  const sw11Y = ctx.getHeight(-312.0, 468.0);
  addCyl(pqW11Wood, 0.08, 0.10, 3.4, 4, -313.6, sw11Y + 1.55, 468.0);
  addCyl(pqW11Wood, 0.08, 0.10, 3.4, 4, -310.4, sw11Y + 1.55, 468.0);
  addBox(pqW11Wood, 3.6, 0.18, 0.22, -312.0, sw11Y + 3.25, 468.0);
  // [3960–3963][3972][3973] Kiss Bridge Bollards, Dinh Cậu Far-East Altar & Burner, Umbrellas, Lifeguard Flag & West Red Buoy
  for (const sx of [-3.2, 3.2]) {
    for (const pz11 of [452.0, 460.0]) {
      addCyl(pqW11Stone, 0.12, 0.14, 1.15, 4, pierX - 36.0 + sx, 1.95, pz11);
      pqW11Glow.push(new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(pierX - 36.0 + sx, 2.62, pz11));
    }
  }
  addBox(pqW11Stone, 2.2, 0.48, 0.62, dcX + 9.5, ctx.getHeight(dcX + 9.5, dcZ - 4.0) + 0.24, dcZ - 4.0);
  addCyl(pqW11Stone, 0.35, 0.28, 0.85, 5, dcX + 11.5, ctx.getHeight(dcX + 11.5, dcZ - 4.0) + 0.42, dcZ - 4.0);
  for (const ux11 of [-246.0, -238.0]) {
    const uy11 = ctx.getHeight(ux11, 470.0);
    addCyl(pqW11Wood, 0.05, 0.06, 2.4, 4, ux11, uy11 + 1.15, 470.0);
    const um11 = new THREE.ConeGeometry(1.35, 0.45, 5);
    um11.translate(ux11, uy11 + 2.45, 470.0);
    pqW11Org.push(colorizeGeometry(um11, '#c4a462'));
  }
  const lf11Y = ctx.getHeight(-278.0, 468.0);
  addCyl(pqW11Wood, 0.05, 0.06, 3.6, 4, -278.0, lf11Y + 1.65, 468.0);
  addColoredBox(pqW11Org, '#d8382c', 0.85, 0.45, 0.06, -277.55, lf11Y + 3.20, 468.0);
  addColoredCylinder(pqW11Org, '#c83428', 0.32, 0.42, 1.4, 5, -442.0, 0.65, 434.0);
  pqW11Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(-442.0, 1.52, 434.0));

  // ==========================================================================
  // WAVE 12 REAL-PHOTO VISUAL QC UPGRADES (4347–4373) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pqW12Wood: THREE.BufferGeometry[] = [];
  const pqW12Stone: THREE.BufferGeometry[] = [];
  const pqW12Org: THREE.BufferGeometry[] = [];
  const pqW12Glow: THREE.BufferGeometry[] = [];

  // [4347–4354] Sunset Town Pastel Villas #19/#20 (max-corner + 4.0m skirts), West Archway #3, Gelato Kiosk #2 & Piazza Lamps/Bollards
  for (const [vx12, vz12, vCol12] of [[stX + 90.0, stZ - 1.5, '#f4c89a'], [stX - 64.0, stZ - 1.5, '#b8d4e8']] as const) {
    const vy12 = Math.max(ctx.getHeight(vx12 - 2.8, vz12 - 2.4), ctx.getHeight(vx12 + 2.8, vz12 + 2.4));
    addBox(pqW12Stone, 6.2, 4.0, 5.4, vx12, vy12 - 1.9, vz12);
    addColoredBox(pqW12Org, vCol12, 5.6, 5.6, 4.8, vx12, vy12 + 2.8, vz12);
    const vR12 = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR12.translate(vx12, vy12 + 5.6, vz12);
    pqW12Org.push(colorizeGeometry(vR12, '#b83c28'));
    addColoredBox(pqW12Org, '#d83870', 1.8, 0.42, 0.45, vx12, vy12 + 3.6, vz12 - 2.55);
  }
  const wg12Y = Math.max(ctx.getHeight(stX - 44.0, stZ - 8.5), ctx.getHeight(stX - 40.0, stZ - 8.5));
  addBox(pqW12Stone, 4.8, 3.4, 3.0, stX - 42.0, wg12Y - 1.6, stZ - 8.5);
  addColoredBox(pqW12Org, '#efe3cc', 4.4, 0.95, 2.2, stX - 42.0, wg12Y + 3.6, stZ - 8.5);
  for (const ox of [-1.8, 1.8]) {
    addColoredBox(pqW12Org, '#efe3cc', 0.65, 3.7, 1.6, stX - 42.0 + ox, wg12Y + 1.75, stZ - 8.5);
  }
  addBox(pqW12Stone, 3.2, 0.55, 2.4, stX - 48.0, ctx.getHeight(stX - 48.0, stZ - 10.5) + 0.12, stZ - 10.5);
  const gk12Y = ctx.getHeight(stX + 28.0, stZ - 11.5);
  addColoredBox(pqW12Org, '#f4e6cc', 2.8, 2.2, 2.2, stX + 28.0, gk12Y + 1.1, stZ - 11.5);
  addColoredBox(pqW12Org, '#c8382c', 3.4, 0.18, 2.8, stX + 28.0, gk12Y + 2.25, stZ - 11.5);
  addBox(pqW12Wood, 2.0, 0.46, 0.56, stX + 32.0, ctx.getHeight(stX + 32.0, stZ - 12.5) + 0.23, stZ - 12.5);
  for (const lx12 of [stX - 52.0, stX + 66.0]) {
    const ly12 = ctx.getHeight(lx12, stZ - 13.5);
    addCyl(pqW12Stone, 0.08, 0.12, 3.8, 4, lx12, ly12 + 1.85, stZ - 13.5);
    pqW12Glow.push(new THREE.BoxGeometry(0.28, 0.32, 0.28).translate(lx12, ly12 + 3.85, stZ - 13.5));
  }
  for (const bx12 of [stX + 72.0, stX - 58.0]) {
    const by12 = ctx.getHeight(bx12, stZ - 13.5);
    for (const ox of [-1.2, 1.2]) {
      addCyl(pqW12Stone, 0.10, 0.12, 1.05, 4, bx12 + ox, by12 + 0.45, stZ - 13.5);
      pqW12Glow.push(new THREE.BoxGeometry(0.20, 0.20, 0.20).translate(bx12 + ox, by12 + 1.05, stZ - 13.5));
    }
  }
  // [4355–4362] Trawler #9, West Wharf #4, Pearl Gazebo #8, Buoys, Cabana #9, Stall #8, Pepper Hut #3 & Photo-Arch #6
  addColoredBox(pqW12Org, '#1e6e94', 2.6, 0.95, 8.2, -448.0, 0.42, 454.0, -0.14);
  addColoredBox(pqW12Org, '#d8382c', 2.7, 0.28, 8.3, -448.0, 0.98, 454.0, -0.14);
  addColoredBox(pqW12Org, '#f2efe6', 1.8, 1.45, 2.4, -448.0, 1.65, 454.0, -0.14);
  addBox(pqW12Wood, 5.4, 0.22, 3.6, hbX - 32.0, 1.05, hbZ - 6.0);
  for (const ox of [-2.2, 2.2]) {
    addCyl(pqW12Wood, 0.12, 0.14, 3.2, 4, hbX - 32.0 + ox, -0.4, hbZ - 6.0);
  }
  addBox(pqW12Wood, 1.6, 0.72, 1.1, hbX - 32.0, 1.52, hbZ - 6.0);
  addBox(pqW12Wood, 5.0, 0.24, 4.4, -226.0, 0.22, 450.0);
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW12Wood, 0.08, 0.10, 2.6, 4, -226.0 + ox, 1.45, 450.0 + oz);
    }
  }
  const pf8R = createHippedRoofGeometry(5.6, 5.0, 1.4, 0.4, 1.25);
  pf8R.translate(-226.0, 2.72, 450.0);
  pqW12Org.push(colorizeGeometry(pf8R, '#c4a462'));
  for (let pb12 = 0; pb12 < 4; pb12++) {
    addColoredCylinder(pqW12Org, '#f4f4ee', 0.28, 0.28, 0.42, 5, -232.0 + pb12 * 4.0, 0.18, 442.0);
  }
  for (const [cx12, cz12, rCol12] of [[-250.0, 476.0, '#c4a462'], [-318.0, 493.0, '#c82820'], [-378.0, 474.0, '#c4a462']] as const) {
    const cy12 = ctx.getHeight(cx12, cz12);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW12Wood, 0.08, 0.10, 2.8, 4, cx12 + ox, cy12 + 1.25, cz12 + oz);
      }
    }
    const cR12 = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR12.translate(cx12, cy12 + 2.60, cz12);
    pqW12Org.push(colorizeGeometry(cR12, rCol12));
    addBox(pqW12Wood, 1.8, 0.65, 0.90, cx12, cy12 + 0.32, cz12);
  }
  const sw12Y = ctx.getHeight(-320.0, 468.0);
  addCyl(pqW12Wood, 0.08, 0.10, 3.4, 4, -321.6, sw12Y + 1.55, 468.0);
  addCyl(pqW12Wood, 0.08, 0.10, 3.4, 4, -318.4, sw12Y + 1.55, 468.0);
  addBox(pqW12Wood, 3.6, 0.18, 0.22, -320.0, sw12Y + 3.25, 468.0);
  // [4363–4373] Kiss Bridge Bollards, Dinh Cậu Far-East Altar & Burner, Umbrellas, Lifeguard Flag & West Red Buoy
  for (const sx of [-3.2, 3.2]) {
    for (const pz12 of [452.0, 460.0]) {
      addCyl(pqW12Stone, 0.12, 0.14, 1.15, 4, pierX - 44.0 + sx, 1.95, pz12);
      pqW12Glow.push(new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(pierX - 44.0 + sx, 2.62, pz12));
    }
  }
  addBox(pqW12Stone, 2.2, 0.48, 0.62, dcX + 13.5, ctx.getHeight(dcX + 13.5, dcZ - 4.0) + 0.24, dcZ - 4.0);
  addCyl(pqW12Stone, 0.35, 0.28, 0.85, 5, dcX + 15.5, ctx.getHeight(dcX + 15.5, dcZ - 4.0) + 0.42, dcZ - 4.0);
  for (const ux12 of [-230.0, -222.0]) {
    const uy12 = ctx.getHeight(ux12, 470.0);
    addCyl(pqW12Wood, 0.05, 0.06, 2.4, 4, ux12, uy12 + 1.15, 470.0);
    const um12 = new THREE.ConeGeometry(1.35, 0.45, 5);
    um12.translate(ux12, uy12 + 2.45, 470.0);
    pqW12Org.push(colorizeGeometry(um12, '#c4a462'));
  }
  const lf12Y = ctx.getHeight(-286.0, 468.0);
  addCyl(pqW12Wood, 0.05, 0.06, 3.6, 4, -286.0, lf12Y + 1.65, 468.0);
  addColoredBox(pqW12Org, '#d8382c', 0.85, 0.45, 0.06, -285.55, lf12Y + 3.20, 468.0);
  addColoredCylinder(pqW12Org, '#c83428', 0.32, 0.42, 1.4, 5, -454.0, 0.65, 434.0);
  pqW12Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(-454.0, 1.52, 434.0));

  // ==========================================================================
  // WAVE 13 REAL-PHOTO VISUAL QC UPGRADES (4747–4773) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const pqW13Wood: THREE.BufferGeometry[] = [];
  const pqW13Stone: THREE.BufferGeometry[] = [];
  const pqW13Org: THREE.BufferGeometry[] = [];
  const pqW13Glow: THREE.BufferGeometry[] = [];

  // [4747–4754] Sunset Town Pastel Villas #21/#22 (max-corner + 4.0m skirts), West Archway #4, Gelato Kiosk #3 & Piazza Lamps/Bollards
  for (const [vx13, vz13, vCol13] of [[stX + 98.0, stZ - 1.5, '#f6d0a8'], [stX - 72.0, stZ - 1.5, '#c2cce8']] as const) {
    const vy13 = Math.max(ctx.getHeight(vx13 - 2.8, vz13 - 2.4), ctx.getHeight(vx13 + 2.8, vz13 + 2.4));
    addBox(pqW13Stone, 6.2, 4.0, 5.4, vx13, vy13 - 1.9, vz13);
    addColoredBox(pqW13Org, vCol13, 5.6, 5.6, 4.8, vx13, vy13 + 2.8, vz13);
    const vR13 = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR13.translate(vx13, vy13 + 5.6, vz13);
    pqW13Org.push(colorizeGeometry(vR13, '#b83c28'));
    addColoredBox(pqW13Org, '#d83870', 1.8, 0.42, 0.45, vx13, vy13 + 3.6, vz13 - 2.55);
  }
  const wg13Y = Math.max(ctx.getHeight(stX - 52.0, stZ - 8.5), ctx.getHeight(stX - 48.0, stZ - 8.5));
  addBox(pqW13Stone, 4.8, 3.4, 3.0, stX - 50.0, wg13Y - 1.6, stZ - 8.5);
  addColoredBox(pqW13Org, '#efe3cc', 4.4, 0.95, 2.2, stX - 50.0, wg13Y + 3.6, stZ - 8.5);
  for (const ox of [-1.8, 1.8]) {
    addColoredBox(pqW13Org, '#efe3cc', 0.65, 3.7, 1.6, stX - 50.0 + ox, wg13Y + 1.75, stZ - 8.5);
  }
  addBox(pqW13Stone, 3.2, 0.55, 2.4, stX - 56.0, ctx.getHeight(stX - 56.0, stZ - 10.5) + 0.12, stZ - 10.5);
  const gk13Y = ctx.getHeight(stX + 36.0, stZ - 11.5);
  addColoredBox(pqW13Org, '#f4e6cc', 2.8, 2.2, 2.2, stX + 36.0, gk13Y + 1.1, stZ - 11.5);
  addColoredBox(pqW13Org, '#c8382c', 3.4, 0.18, 2.8, stX + 36.0, gk13Y + 2.25, stZ - 11.5);
  addBox(pqW13Wood, 2.0, 0.46, 0.56, stX + 40.0, ctx.getHeight(stX + 40.0, stZ - 12.5) + 0.23, stZ - 12.5);
  for (const lx13 of [stX - 60.0, stX + 74.0]) {
    const ly13 = ctx.getHeight(lx13, stZ - 13.5);
    addCyl(pqW13Stone, 0.08, 0.12, 3.8, 4, lx13, ly13 + 1.85, stZ - 13.5);
    pqW13Glow.push(new THREE.BoxGeometry(0.28, 0.32, 0.28).translate(lx13, ly13 + 3.85, stZ - 13.5));
  }
  for (const bx13 of [stX + 80.0, stX - 66.0]) {
    const by13 = ctx.getHeight(bx13, stZ - 13.5);
    for (const ox of [-1.2, 1.2]) {
      addCyl(pqW13Stone, 0.10, 0.12, 1.05, 4, bx13 + ox, by13 + 0.45, stZ - 13.5);
      pqW13Glow.push(new THREE.BoxGeometry(0.20, 0.20, 0.20).translate(bx13 + ox, by13 + 1.05, stZ - 13.5));
    }
  }
  // [4755–4762] Trawler #10, West Wharf #5, Pearl Gazebo #9, Buoys, Cabana #10, Stall #9, Pepper Hut #4 & Photo-Arch #7
  addColoredBox(pqW13Org, '#1e6e94', 2.6, 0.95, 8.2, -458.0, 0.42, 454.0, -0.14);
  addColoredBox(pqW13Org, '#d8382c', 2.7, 0.28, 8.3, -458.0, 0.98, 454.0, -0.14);
  addColoredBox(pqW13Org, '#f2efe6', 1.8, 1.45, 2.4, -458.0, 1.65, 454.0, -0.14);
  addBox(pqW13Wood, 5.4, 0.22, 3.6, hbX - 40.0, 1.05, hbZ - 6.0);
  for (const ox of [-2.2, 2.2]) {
    addCyl(pqW13Wood, 0.12, 0.14, 3.2, 4, hbX - 40.0 + ox, -0.4, hbZ - 6.0);
  }
  addBox(pqW13Wood, 1.6, 0.72, 1.1, hbX - 40.0, 1.52, hbZ - 6.0);
  addBox(pqW13Wood, 5.0, 0.24, 4.4, -218.0, 0.22, 450.0);
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW13Wood, 0.08, 0.10, 2.6, 4, -218.0 + ox, 1.45, 450.0 + oz);
    }
  }
  const pf9R = createHippedRoofGeometry(5.6, 5.0, 1.4, 0.4, 1.25);
  pf9R.translate(-218.0, 2.72, 450.0);
  pqW13Org.push(colorizeGeometry(pf9R, '#c4a462'));
  for (let pb13 = 0; pb13 < 4; pb13++) {
    addColoredCylinder(pqW13Org, '#f4f4ee', 0.28, 0.28, 0.42, 5, -224.0 + pb13 * 4.0, 0.18, 442.0);
  }
  for (const [cx13, cz13, rCol13] of [[-242.0, 476.0, '#c4a462'], [-326.0, 493.0, '#c82820'], [-386.0, 474.0, '#c4a462']] as const) {
    const cy13 = ctx.getHeight(cx13, cz13);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW13Wood, 0.08, 0.10, 2.8, 4, cx13 + ox, cy13 + 1.25, cz13 + oz);
      }
    }
    const cR13 = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR13.translate(cx13, cy13 + 2.60, cz13);
    pqW13Org.push(colorizeGeometry(cR13, rCol13));
    addBox(pqW13Wood, 1.8, 0.65, 0.90, cx13, cy13 + 0.32, cz13);
  }
  const sw13Y = ctx.getHeight(-328.0, 468.0);
  addCyl(pqW13Wood, 0.08, 0.10, 3.4, 4, -329.6, sw13Y + 1.55, 468.0);
  addCyl(pqW13Wood, 0.08, 0.10, 3.4, 4, -326.4, sw13Y + 1.55, 468.0);
  addBox(pqW13Wood, 3.6, 0.18, 0.22, -328.0, sw13Y + 3.25, 468.0);
  // [4763–4773] Kiss Bridge Bollards, Dinh Cậu Far-East Altar & Burner, Umbrellas, Lifeguard Flag & West Red Buoy
  for (const sx of [-3.2, 3.2]) {
    for (const pz13 of [452.0, 460.0]) {
      addCyl(pqW13Stone, 0.12, 0.14, 1.15, 4, pierX - 52.0 + sx, 1.95, pz13);
      pqW13Glow.push(new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(pierX - 52.0 + sx, 2.62, pz13));
    }
  }
  addBox(pqW13Stone, 2.2, 0.48, 0.62, dcX + 17.5, ctx.getHeight(dcX + 17.5, dcZ - 4.0) + 0.24, dcZ - 4.0);
  addCyl(pqW13Stone, 0.35, 0.28, 0.85, 5, dcX + 19.5, ctx.getHeight(dcX + 19.5, dcZ - 4.0) + 0.42, dcZ - 4.0);
  for (const ux13 of [-214.0, -206.0]) {
    const uy13 = ctx.getHeight(ux13, 470.0);
    addCyl(pqW13Wood, 0.05, 0.06, 2.4, 4, ux13, uy13 + 1.15, 470.0);
    const um13 = new THREE.ConeGeometry(1.35, 0.45, 5);
    um13.translate(ux13, uy13 + 2.45, 470.0);
    pqW13Org.push(colorizeGeometry(um13, '#c4a462'));
  }
  const lf13Y = ctx.getHeight(-294.0, 468.0);
  addCyl(pqW13Wood, 0.05, 0.06, 3.6, 4, -294.0, lf13Y + 1.65, 468.0);
  addColoredBox(pqW13Org, '#d8382c', 0.85, 0.45, 0.06, -293.55, lf13Y + 3.20, 468.0);
  addColoredCylinder(pqW13Org, '#c83428', 0.32, 0.42, 1.4, 5, -464.0, 0.65, 434.0);
  pqW13Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(-464.0, 1.52, 434.0));

  group.add(
    makeMergedMesh('PhuQuocSunsetPierAndPosts', woodParts, ctx.materials.darkWood),
    makeMergedMesh('PhuQuocPierLanterns', lanternParts, ctx.materials.lanternSilk, false, false),
    makeMergedMesh(
      'PhuQuocPierLanternCores',
      lanternCoreParts,
      ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
      false,
      false
    ),
    makeMergedMesh('PhuQuocPierLightPools', lightPoolParts, pierPoolMat, false, false),
    makeMergedMesh('PhuQuocShoreBoulders', boulderParts, ctx.materials.granite),
    makeMergedMesh('PhuQuocPalmsAndThatch', organicParts, phuQuocOrganicMat),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave2Wood', pqW2Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave2Stone', pqW2Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave2Organic', pqW2Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave2Glow', pqW2Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave3Wood', pqW3Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave3Stone', pqW3Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave3Organic', pqW3Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave3Glow', pqW3Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave4Wood', pqW4Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave4Stone', pqW4Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave4Organic', pqW4Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave4Glow', pqW4Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave5Wood', pqW5Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave5Stone', pqW5Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave5Organic', pqW5Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave5Glow', pqW5Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 6 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave6Wood', pqW6Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave6Stone', pqW6Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave6Organic', pqW6Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave6Glow', pqW6Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 7 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave7Wood', pqW7Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave7Stone', pqW7Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave7Organic', pqW7Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave7Glow', pqW7Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 8 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave8Wood', pqW8Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave8Stone', pqW8Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave8Organic', pqW8Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave8Glow', pqW8Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 9 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave9Wood', pqW9Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave9Stone', pqW9Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave9Organic', pqW9Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave9Glow', pqW9Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 10 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave10Wood', pqW10Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave10Stone', pqW10Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave10Organic', pqW10Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave10Glow', pqW10Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 11 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave11Wood', pqW11Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave11Stone', pqW11Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave11Organic', pqW11Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave11Glow', pqW11Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 12 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave12Wood', pqW12Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave12Stone', pqW12Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave12Organic', pqW12Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave12Glow', pqW12Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 13 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave13Wood', pqW13Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave13Stone', pqW13Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave13Organic', pqW13Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave13Glow', pqW13Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — Dinh Cậu & Nhà Thùng Nước Mắm
  // ==========================================================================
  const pqW18Wood: THREE.BufferGeometry[] = [];
  const pqW18Stone: THREE.BufferGeometry[] = [];
  const pqW18Org: THREE.BufferGeometry[] = [];
  // 1. Miếu Dinh Cậu recessed crimson-framed double sanctuary doorway + gold door-ring bosses on +X facade
  addColoredBox(pqW18Org, '#9e221b', 0.12, 2.05, 1.48, dcX + 2.12, dcDeckY + 1.32, dcZ);
  addColoredBox(pqW18Org, '#e5b838', 0.16, 0.18, 0.18, dcX + 2.16, dcDeckY + 1.32, dcZ - 0.24);
  addColoredBox(pqW18Org, '#e5b838', 0.16, 0.18, 0.18, dcX + 2.16, dcDeckY + 1.32, dcZ + 0.24);
  // 2. Dương Đông Lighthouse vertical dark-steel maintenance ladder on landward +X shaft face
  for (const lzOff of [-0.22, 0.22]) {
    addColoredBox(pqW18Org, '#1e2226', 0.05, 12.2, 0.05, lhX + 1.08, dcDeckY + 7.2, lhZ + lzOff);
  }
  for (let rg = 0; rg < 5; rg++) {
    addColoredBox(pqW18Org, '#1e2226', 0.05, 0.05, 0.46, lhX + 1.08, dcDeckY + 2.4 + rg * 2.4, lhZ);
  }
  // 3. Nhà Thùng Nước Mắm: vat wooden covers + stone fermentation weights, bottom drainage spigots (lù), collection crocks & inspection catwalk
  for (let vIdx = 0; vIdx < 3; vIdx++) {
    const vx = -358.5 + vIdx * 2.4;
    const vz = 488.0;
    addCyl(pqW18Wood, 0.88, 0.88, 0.08, 6, vx, vatBaseY + 2.19, vz);
    addBox(pqW18Stone, 0.48, 0.22, 0.48, vx, vatBaseY + 2.34, vz);
    addBox(pqW18Wood, 0.10, 0.10, 0.36, vx, vatBaseY + 0.36, vz - 0.96);
    addColoredCylinder(pqW18Org, '#9a4e2c', 0.24, 0.18, 0.42, 6, vx, vatBaseY + 0.21, vz - 1.22);
  }
  // Barrel-master raised wooden inspection catwalk & side ladder along rear of the 3 vats
  addBox(pqW18Wood, 6.8, 0.12, 0.78, -356.1, vatBaseY + 1.45, 489.25);
  for (const cxW of [-359.0, -353.2]) {
    addBox(pqW18Wood, 0.12, 1.45, 0.12, cxW, vatBaseY + 0.72, 489.55);
  }
  addBox(pqW18Wood, 0.08, 1.65, 0.08, -352.4, vatBaseY + 0.78, 489.05, 0, 0, -0.32);
  addBox(pqW18Wood, 0.08, 1.65, 0.08, -352.4, vatBaseY + 0.78, 489.45, 0, 0, -0.32);
  group.add(
    makeMergedMesh('PhuQuocWave18Wood', pqW18Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave18Stone', pqW18Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave18Organic', pqW18Org, phuQuocOrganicMat, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Wooden Waterfront Seafood Stall (Bè Hải Sản Phú Quốc)
  // ==========================================================================
  const w23PqWood: THREE.BufferGeometry[] = [];
  const w23PqOrg: THREE.BufferGeometry[] = [];
  const w23PqGlow: THREE.BufferGeometry[] = [];
  const w23SfX = -326.0;
  const w23SfZ = 468.5;
  const w23SfDeckY = 1.25;
  // Stilt timber deck grounded on 6 deep pilings into seabed (-2.6m) + beach access gangway
  addBox(w23PqWood, 4.6, 0.20, 3.6, w23SfX, w23SfDeckY, w23SfZ);
  for (const w23Ox of [-2.05, 0, 2.05]) {
    for (const w23Oz of [-1.55, 1.55]) {
      addCyl(w23PqWood, 0.11, 0.14, w23SfDeckY + 2.6, 6, w23SfX + w23Ox, (w23SfDeckY - 2.6) * 0.5, w23SfZ + w23Oz);
    }
  }
  const w23SfBeachY = ctx.getHeight(w23SfX, 473.0);
  const w23SfPitch = Math.atan2(w23SfDeckY - w23SfBeachY, 2.8);
  addBox(w23PqWood, 1.55, 0.16, 2.9, w23SfX, (w23SfDeckY + w23SfBeachY) * 0.5, 471.6, 0, -w23SfPitch, 0);
  // 4 corner timber shelter posts + flush hipped palm-thatch roof (seated at w23SfDeckY + 2.50 -> 0.0m air gap)
  for (const w23Ox of [-2.05, 2.05]) {
    for (const w23Oz of [-1.55, 1.55]) {
      addCyl(w23PqWood, 0.09, 0.11, 2.55, 6, w23SfX + w23Ox, w23SfDeckY + 1.28, w23SfZ + w23Oz);
    }
  }
  const w23SfRoof = createHippedRoofGeometry(5.4, 4.4, 2.2, 0.4, 1.25);
  w23SfRoof.translate(w23SfX, w23SfDeckY + 2.50, w23SfZ);
  w23PqOrg.push(colorizeGeometry(w23SfRoof, '#c49b52'));
  // Wooden seafood counter, 3 live-crab/squid aerated tubs, charcoal BBQ grill, dining table & warm eaves bulbs
  addBox(w23PqWood, 2.85, 0.86, 0.74, w23SfX - 0.55, w23SfDeckY + 0.52, w23SfZ - 1.05);
  for (let w23Tub = 0; w23Tub < 3; w23Tub++) {
    addColoredCylinder(
      w23PqOrg,
      w23Tub % 2 === 0 ? '#1e74b8' : '#e8e6de',
      0.32,
      0.26,
      0.24,
      6,
      w23SfX - 1.45 + w23Tub * 0.88,
      w23SfDeckY + 1.07,
      w23SfZ - 1.05
    );
  }
  // Charcoal seafood grill box + glowing ember bed on east side of counter
  addColoredBox(w23PqOrg, '#3c4248', 0.92, 0.82, 0.56, w23SfX + 1.45, w23SfDeckY + 0.50, w23SfZ - 1.05);
  addColoredBox(w23PqOrg, '#d94c24', 0.76, 0.08, 0.42, w23SfX + 1.45, w23SfDeckY + 0.94, w23SfZ - 1.05);
  // Waterfront wooden dining table + 2 stools
  addBox(w23PqWood, 1.55, 0.72, 0.92, w23SfX + 0.35, w23SfDeckY + 0.46, w23SfZ + 0.68);
  for (const w23Stx of [-0.45, 0.45]) {
    addBox(w23PqWood, 0.38, 0.42, 0.38, w23SfX + 0.35 + w23Stx, w23SfDeckY + 0.31, w23SfZ + 1.32);
  }
  // 2 warm coastal eaves bulbs hanging under front thatch eaves
  for (const w23Lx of [-1.1, 1.1]) {
    w23PqGlow.push(new THREE.BoxGeometry(0.14, 0.16, 0.14).translate(w23SfX + w23Lx, w23SfDeckY + 2.32, w23SfZ - 1.55));
  }
  group.add(
    makeMergedMesh('PhuQuocWave23Wood', w23PqWood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave23Organic', w23PqOrg, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave23Glow', w23PqGlow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false)
  );
  // P1 Phú Quốc Mũi Dinh Cậu Motif Upgrades (`MN-091`..`MN-095`): Mounted directly on Miếu Dinh Cậu front porch & terrace!
  const pqMotifGold = new THREE.Mesh(
    mergeNormalized(createCuaVongParts(dcX + 2.18, dcDeckY + 2.65, dcZ, 2.4, 0.62, Math.PI * 0.5, 'long_phung')),
    ctx.materials.gold
  );
  pqMotifGold.castShadow = false;
  const pqMotifStone = new THREE.Mesh(
    mergeNormalized([
      ...createAncientStoneLanternParts(dcX + 3.6, dcDeckY + 0.24, dcZ - 2.8, 0.9),
      ...createAncientStoneLanternParts(dcX + 3.6, dcDeckY + 0.24, dcZ + 2.8, 0.9)
    ]),
    ctx.materials.granite
  );
  pqMotifStone.castShadow = false;
  group.add(pqMotifGold, pqMotifStone);
  tagMotifIds(group, [
    'HV-A04', 'HV-C03', 'HV-D06', 'HV-D12', 'HV-I01', 'HV-NEW-MB-12', 'HV-NEW-MN-01'
  ]);

  ctx.scene.add(group);
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 48.0 });
}

// ============================================================================
// 10. Côn Đảo (335, 510)
//     20m-tall coastal granite boulder arches, Cầu Tàu 914 colonial pier portico, 18m Hàng Dương Obelisk
// ============================================================================
function buildConDaoIsland(ctx: VietnamBuilderContext): void {
  const cx = 335;
  const cz = 510;

  const group = new THREE.Group();
  group.name = 'ConDaoIslandComplex';

  const graniteParts: THREE.BufferGeometry[] = [];
  const ochreParts: THREE.BufferGeometry[] = [];
  const whiteParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];

  const colonialStoneMat = ctx.materials.ochreSand ?? ctx.materials.yellowOchrePlaster;

  // 1. Coastal granite boulders sunken firmly into shore slopes (fictional 20m boulder arch removed — ref 37, 104, 105!)
  const rockCluster: Array<[number, number, number, number, number]> = [
    [292, 476, 5.4, 4.0, 4.8],
    [297, 488, 6.0, 4.5, 5.2],
    [364, 470, 5.8, 4.2, 5.0],
    [374, 484, 6.4, 4.8, 5.5],
    [378, 502, 5.6, 4.0, 4.8],
    [289, 465, 3.8, 2.6, 3.4],
    [354, 462, 4.0, 2.8, 3.6]
  ];
  for (let i = 0; i < rockCluster.length; i++) {
    const [rxp, rzp, rx, ry, rz] = rockCluster[i];
    const ryp = ctx.getHeight(rxp, rzp);
    const boulder = createSculptedRockGeometry(410 + i * 29, rx, ry, rz, 2);
    boulder.translate(rxp, ryp - ry * 0.25, rzp);
    graniteParts.push(boulder);
  }

  // 2. Historic Weathered Cream-Stone Cầu Tàu 914 & Arched Colonial Pier Portico
  const pierX = 335.0;
  const pierDeckY = 1.85;
  // Stone pier extending from landward gatehouse (z = 466) out over turquoise cove (z = 426)
  addBox(stoneParts, 6.4, 0.7, 40.0, pierX, pierDeckY - 0.25, 446.0);
  addBox(stoneParts, 10.5, 0.8, 7.6, pierX, pierDeckY - 0.25, 427.5);

  // Arched masonry stone piers grounded down into seabed (y = -3.0m) + embossed granite coping blocks & iron mooring rings
  for (let pz = 428.0; pz <= 464.0; pz += 6.0) {
    addBox(stoneParts, 6.0, 5.0, 2.0, pierX, pierDeckY - 2.6, pz);
    for (const sx of [-3.15, 3.15]) {
      addBox(graniteParts, 0.42, 0.55, 1.8, pierX + sx, pierDeckY - 0.15, pz);
    }
  }
  // Low stone parapet curbs along Cầu Tàu 914
  addBox(stoneParts, 0.45, 0.85, 36.0, pierX - 2.95, pierDeckY + 0.42, 446.0);
  addBox(stoneParts, 0.45, 0.85, 36.0, pierX + 2.95, pierDeckY + 0.42, 446.0);

  // Arched Colonial Pier Portico + Expanded 36m French-Colonial Arcade Quarter + Cầu Tàu 914 Plaques, Bollards & Boats
  const portZ = 466.0;
  const portBaseY = ctx.getHeight(pierX, portZ);
  const porticoDeckY = Math.max(portBaseY, pierDeckY);
  const porticoBaseH = Math.max(2.0, porticoDeckY - pierDeckY + 2.2);
  addBox(stoneParts, 36.0, porticoBaseH, 9.2, pierX, porticoDeckY - porticoBaseH * 0.5 + 0.1, portZ);

  for (let s = 0; s < 5; s++) {
    const t = s / 4;
    const sy = THREE.MathUtils.lerp(pierDeckY, porticoDeckY, t);
    const sz = THREE.MathUtils.lerp(459.0, 462.4, t);
    addBox(stoneParts, 6.0, Math.max(0.6, sy - pierDeckY + 0.5), 0.9, pierX, (sy + pierDeckY) * 0.5, sz);
  }

  const ironLampParts: THREE.BufferGeometry[] = [];
  const candleGlowParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];

  // Arched Colonial Pier Portico + Closed French-Colonial Arcade Wings with Recessed Rear Walls,
  // French Green Louvered Shutters, Barred Prison Windows, White Cornices & Sloped Red-Tile Veranda Roofs (ref 105)!
  const porticoWall = createArchedWallGeometry(16.0, 7.6, 3.2, 5.4, 6.0);
  porticoWall.translate(pierX, porticoDeckY, portZ);
  ochreParts.push(porticoWall);
  addBox(whiteParts, 16.6, 0.36, 3.6, pierX, porticoDeckY + 7.65, portZ);
  for (const sx of [-1, 1]) {
    addBox(ochreParts, 3.0, 7.6, 3.8, pierX + sx * 6.4, porticoDeckY + 3.8, portZ);
    addBox(whiteParts, 3.5, 0.45, 4.3, pierX + sx * 6.4, porticoDeckY + 7.72, portZ);
    // Recessed solid rear & side closure walls for each colonial arcade wing (NO hollow see-through boxes!)
    addBox(ochreParts, 9.2, 6.4, 0.75, pierX + sx * 12.7, porticoDeckY + 3.2, portZ + 2.35);
    addBox(ochreParts, 0.65, 6.4, 4.4, pierX + sx * 17.2, porticoDeckY + 3.2, portZ + 0.4);
    // Flanking French-colonial arched arcade bays with green louvered shutters & iron barred windows
    for (let b = 0; b < 2; b++) {
      const wx = pierX + sx * (10.5 + b * 4.4);
      const archBay = createArchedWallGeometry(4.4, 6.4, 0.95, 2.4, 4.6);
      archBay.translate(wx, porticoDeckY, portZ - 1.35);
      ochreParts.push(archBay);
      // Crisp white molded cornice above each bay
      addBox(whiteParts, 4.65, 0.38, 4.85, wx, porticoDeckY + 6.52, portZ + 0.4);
      // Recessed dark window/doorway opening + French green louvered timber shutters on rear wall!
      addBox(voidParts, 1.55, 2.85, 0.32, wx, porticoDeckY + 2.55, portZ + 1.92);
      for (const shSide of [-0.95, 0.95]) {
        addColoredBox(leafParts, '#2b6646', 0.68, 2.75, 0.12, wx + shSide, porticoDeckY + 2.55, portZ + 1.88);
      }
      // Dark iron colonial prison window bars inside each recessed opening
      for (let bar = -2; bar <= 2; bar++) {
        addCyl(ironLampParts, 0.025, 0.025, 2.75, 5, wx + bar * 0.28, porticoDeckY + 2.55, portZ + 1.82);
      }
      // Square white colonial veranda column standing along front edge
      addBox(whiteParts, 0.48, 4.4, 0.48, wx + sx * 2.1, porticoDeckY + 2.2, portZ - 3.15);
    }
    addBox(whiteParts, 0.48, 4.4, 0.48, pierX + sx * 8.4, porticoDeckY + 2.2, portZ - 3.15);
    addBox(whiteParts, 9.4, 0.34, 0.46, pierX + sx * 12.7, porticoDeckY + 4.45, portZ - 3.15);
    // Sloped Red-Tile Veranda Lean-To Roof projecting over the colonial front veranda!
    const verRoof = new THREE.BoxGeometry(9.6, 0.16, 2.55);
    verRoof.rotateX(0.32);
    verRoof.translate(pierX + sx * 12.7, porticoDeckY + 4.88, portZ - 2.35);
    roofParts.push(verRoof);

    const wingRoof = createHippedRoofGeometry(9.8, 5.4, 6.4, 0.4, 2.2);
    wingRoof.translate(pierX + sx * 12.7, porticoDeckY + 6.72, portZ + 0.4);
    roofParts.push(wingRoof);
  }
  const porticoRoof = createHippedRoofGeometry(17.8, 6.4, 10.2, 0.6, 3.1);
  porticoRoof.translate(pierX, porticoDeckY + 7.75, portZ);
  roofParts.push(porticoRoof);

  // Readable "DI TÍCH LỊCH SỬ CẦU TÀU 914" Stele Plaque + Twin Historic Stone Gate Obelisks + Cast-Iron Mooring Bollards + Pedestal-Anchored Lamps
  for (const sx of [-3.35, 3.35]) {
    addBox(graniteParts, 1.15, 2.65, 1.15, pierX + sx, porticoDeckY + 1.32, 461.2);
    addBox(whiteParts, 1.32, 0.24, 1.32, pierX + sx, porticoDeckY + 2.75, 461.2);
    addCyl(goldParts, 0.18, 0.28, 0.45, 6, pierX + sx, porticoDeckY + 3.08, 461.2);
  }
  const cdPierSign = createSignagePlaqueMesh(
    { text: 'CẦU TÀU 914', subText: 'DI TÍCH LỊCH SỬ CÔN ĐẢO', width: 3.8, height: 0.95, style: 'stone' },
    ctx
  );
  cdPierSign.rotation.y = Math.PI;
  cdPierSign.position.set(pierX + 4.4, porticoDeckY + 1.65, 461.5);
  group.add(cdPierSign);
  // [183][184] Carved Stone Memorial Monument of 914 Prisoners (*Bia Tưởng Niệm 914 Chiến Sĩ*) + Stacked Historic Stone Blocks + Portico Clock
  addBox(graniteParts, 1.85, 0.42, 1.45, pierX - 4.4, porticoDeckY + 0.21, 461.5);
  addBox(graniteParts, 1.35, 2.15, 0.48, pierX - 4.4, porticoDeckY + 1.48, 461.5);
  const wreathRing = new THREE.TorusGeometry(0.42, 0.09, 5, 8);
  wreathRing.translate(pierX - 4.4, porticoDeckY + 1.55, 461.22);
  goldParts.push(wreathRing);
  addCyl(bronzeParts, 0.22, 0.18, 0.34, 8, pierX - 4.4, porticoDeckY + 0.58, 460.6);
  addBox(graniteParts, 0.85, 0.55, 0.75, pierX - 6.0, porticoDeckY + 0.28, 461.5);
  addBox(graniteParts, 0.75, 0.45, 0.65, pierX - 5.9, porticoDeckY + 0.78, 461.5);
  addCyl(whiteParts, 0.65, 0.65, 0.18, 8, pierX, porticoDeckY + 6.75, portZ - 1.65, 0, Math.PI * 0.5, 0);

  // 2b. FIX CD-02: Historic Côn Đảo Prison Complex (*Trại Giam Côn Đảo*, 32m × 20m at (306, 488) — ref 105_cau_tau_914_con_dao.jpg!)
  // Central gravel yard flanked by low mossy solitary cellblock (left) & 2-story white-columned prison wing with red-tile veranda roof (right)
  const prisX = 306.0;
  const prisZ = 488.0;
  const prisY = Math.max(ctx.getHeight(prisX, prisZ), 1.4);
  addBox(stoneParts, 19.5, 2.2, 33.0, prisX, prisY - 1.0, prisZ); // gravel yard foundation
  // Left wing: low mossy ochre solitary cellblock (32m long × 3.4m tall) with 8 iron-barred cell doors
  addBox(ochreParts, 4.6, 3.4, 31.5, prisX - 7.4, prisY + 1.7, prisZ);
  addBox(roofParts, 5.2, 0.32, 32.0, prisX - 7.4, prisY + 3.55, prisZ);
  for (let c = 0; c < 8; c++) {
    const czCell = prisZ - 13.0 + c * 3.7;
    addBox(voidParts, 0.24, 2.2, 1.25, prisX - 5.08, prisY + 1.18, czCell);
    addBox(stoneParts, 0.55, 0.22, 1.45, prisX - 4.85, prisY + 0.12, czCell);
    for (let br = -2; br <= 2; br++) {
      addCyl(ironLampParts, 0.02, 0.02, 2.15, 4, prisX - 5.02, prisY + 1.18, czCell + br * 0.22);
    }
  }
  // Right wing: 2-story white colonial prison block (32m long × 7.0m tall) with 10 square veranda columns + sloped terracotta tile veranda roof
  addBox(whiteParts, 5.2, 7.0, 31.5, prisX + 7.8, prisY + 3.5, prisZ);
  const prisMainRoof = createHippedRoofGeometry(6.4, 32.6, 1.6, 26.5, 2.2);
  prisMainRoof.translate(prisX + 7.8, prisY + 7.05, prisZ);
  roofParts.push(prisMainRoof);
  // Veranda colonnade (10 square white columns) + sloped red-tile veranda canopy along yard edge
  for (let col = 0; col < 10; col++) {
    const czCol = prisZ - 14.4 + col * 3.2;
    addBox(whiteParts, 0.44, 3.3, 0.44, prisX + 3.6, prisY + 1.65, czCol);
    if (col < 8) {
      // Upper floor barred square prison windows
      addBox(voidParts, 0.24, 1.25, 1.25, prisX + 5.18, prisY + 5.25, czCol + 1.6);
    }
  }
  const prisVerRoof = new THREE.BoxGeometry(2.35, 0.16, 31.8);
  prisVerRoof.rotateZ(0.28);
  prisVerRoof.translate(prisX + 4.35, prisY + 3.65, prisZ);
  roofParts.push(prisVerRoof);
  // [181][182][188] Rear stone perimeter enclosure wall + Prison Yard Water Well, Watchtower (*Tháp Canh*) & "Chuồng Cọp" Tiger Cages Catwalk
  addBox(stoneParts, 19.6, 3.2, 0.65, prisX, prisY + 1.6, prisZ + 16.0);
  // Central stone water well in prison yard
  addCyl(stoneParts, 0.85, 0.95, 0.82, 10, prisX, prisY + 0.41, prisZ - 2.0);
  // Corner prison watchtower (*Tháp Canh*) at NW corner
  addBox(ochreParts, 2.4, 7.8, 2.4, prisX - 8.6, prisY + 3.9, prisZ - 14.8);
  const wtRoof = createHippedRoofGeometry(3.2, 3.2, 0.4, 0.4, 1.15);
  wtRoof.translate(prisX - 8.6, prisY + 7.8, prisZ - 14.8);
  roofParts.push(wtRoof);
  // "Chuồng Cọp" (Tiger Cages) open-air iron-grate overhead catwalk & cell partitions
  for (let tc = 0; tc < 4; tc++) {
    const tcZ = prisZ + 4.5 + tc * 2.2;
    addBox(stoneParts, 3.8, 2.4, 0.22, prisX - 1.5, prisY + 1.2, tcZ);
    for (let bar = -3; bar <= 3; bar++) {
      addCyl(ironLampParts, 0.02, 0.02, 2.1, 4, prisX - 1.5 + bar * 0.45, prisY + 2.45, tcZ - 1.1, 0, Math.PI * 0.5, 0);
    }
  }

  for (let pz = 428; pz <= 456; pz += 7.0) {
    for (const sx of [-2.85, 2.85]) {
      addCyl(ironLampParts, 0.14, 0.19, 0.72, 8, pierX + sx, pierDeckY + 0.42, pz);
      // Wrought-iron mooring ring bolted into outer stone pier face
      const mRing = new THREE.TorusGeometry(0.18, 0.035, 5, 8);
      mRing.rotateY(Math.PI * 0.5);
      mRing.translate(pierX + (sx > 0 ? 3.25 : -3.25), pierDeckY - 0.35, pz);
      ironLampParts.push(mRing);
    }
    if (pz === 435 || pz === 449) {
      // Anchor all 4 pier streetlamps solidly on corner stone pedestals integrated with pier parapet!
      for (const lxOff of [-2.95, 2.95]) {
        addBox(stoneParts, 0.78, 0.98, 0.78, pierX + lxOff, pierDeckY + 0.49, pz);
        addBox(stoneParts, 0.88, 0.14, 0.88, pierX + lxOff, pierDeckY + 1.02, pz);
        addHeritageStreetlampParts(ironLampParts, candleGlowParts, pierX + lxOff, pierDeckY + 1.08, pz, 3.55, false);
      }
    }
  }
  // 2 Sculpted Tapered Curved Wooden Boats moored beside Cầu Tàu 914 (replacing boxy blocks!)
  for (const [bx, bz, byaw] of [
    [pierX - 7.8, 438.0, 0.15],
    [pierX + 8.4, 444.0, -0.22]
  ]) {
    const bLen = 8.6;
    const bBeam = 2.55;
    const bHull = new THREE.BoxGeometry(bBeam, 1.05, bLen, 6, 3, 12);
    const bp = bHull.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      let x = bp.getX(i);
      let y = bp.getY(i);
      const z = bp.getZ(i);
      const tz = z / (bLen * 0.5);
      const ty = (y + 0.525) / 1.05;
      const planW = tz > 0 ? Math.pow(Math.max(0.06, 1.0 - Math.pow(tz, 1.65)), 0.55) : 0.78 + 0.22 * (1.0 + tz);
      const sheer = 0.44 * Math.pow(Math.abs(tz), 2.1) + (tz > 0 ? 0.30 * tz * tz : 0);
      x *= planW * (0.50 + 0.50 * ty);
      y += sheer + 0.16;
      bp.setXYZ(i, x, y, z);
    }
    bHull.computeVertexNormals();
    bHull.rotateY(byaw);
    bHull.translate(bx, 0.04, bz);
    woodParts.push(bHull);
    // Wooden pilot cabin & white cabin roof cap
    addBox(woodParts, 1.75, 1.12, 2.85, bx, 1.15, bz - 0.35, byaw);
    addBox(whiteParts, 1.92, 0.14, 3.15, bx, 1.78, bz - 0.35, byaw);
  }

  // 3. Hàng Dương 21.6m Memorial Obelisk, Bronze Reliefs, Authentic 4-Pillar Tứ Trụ + Pure-White 3-Arch Tam Quan Gate at (335, 510)
  const memY = ctx.getHeight(cx, cz);
  addCyl(stoneParts, 11.2, 12.6, 4.2, 8, cx, memY - 1.5, cz);
  addCyl(stoneParts, 7.6, 8.4, 1.1, 8, cx, memY + 0.95, cz);

  for (let s = 0; s < 6; s++) {
    addBox(stoneParts, 6.4, 0.75, 1.1, cx, memY - 0.2 + s * 0.3, cz - 12.2 + s * 1.0);
  }

  // [185][191][192][200] Bronze relief panels on Obelisk base, Đền Thờ Côn Đảo Pavilion, Stone Lantern Avenue & Flower Urns
  addBox(graniteParts, 4.6, 2.8, 4.6, cx, memY + 2.8, cz);
  addBox(bronzeParts, 4.78, 1.35, 4.78, cx, memY + 3.1, cz);
  // Đền Thờ Côn Đảo curved-roof memorial temple flanking Hàng Dương (+X east side)
  const dtX = cx + 22.0;
  const dtZ = cz + 6.0;
  const dtY = ctx.getHeight(dtX, dtZ);
  addBox(graniteParts, 7.6, 0.75, 6.4, dtX, dtY + 0.38, dtZ);
  for (const px of [-2.8, 2.8]) {
    for (const pz of [-2.2, 2.2]) {
      addBox(whiteParts, 0.38, 3.4, 0.38, dtX + px, dtY + 2.45, dtZ + pz);
    }
  }
  const dtRoof = createVietnameseCurvedRoofGeometry(8.8, 7.4, 2.8, 0.6, 2.1, 0.38);
  dtRoof.translate(dtX, dtY + 4.15, dtZ);
  roofParts.push(dtRoof);
  // Carved stone lantern avenue & terracotta flower urns along Hàng Dương central approach
  for (const lz of [cz - 18.0, cz - 12.0, cz - 6.0]) {
    for (const lxS of [-3.4, 3.4]) {
      graniteParts.push(...createAncientStoneLanternParts(cx + lxS, memY + 0.1, lz, 0.72));
    }
  }
  const obShaft = new THREE.CylinderGeometry(0.88, 1.75, 14.8, 4);
  obShaft.rotateY(Math.PI * 0.25);
  obShaft.translate(cx, memY + 11.4, cz);
  graniteParts.push(obShaft);

  const obPyramid = new THREE.ConeGeometry(1.22, 2.8, 4);
  obPyramid.rotateY(Math.PI * 0.25);
  obPyramid.translate(cx, memY + 20.1, cz);
  graniteParts.push(obPyramid);
  addCyl(goldParts, 0.14, 0.24, 1.4, 8, cx, memY + 21.8, cz);
  goldParts.push(new THREE.SphereGeometry(0.38, 10, 8).translate(cx, memY + 22.65, cz));

  const memPlaque = createSignagePlaqueMesh(
    { text: 'ĐÀI TƯỞNG NIỆM', subText: 'NGHĨA TRANG HÀNG DƯƠNG', width: 3.4, height: 1.05, style: 'bronze', motifSeed: 1042 },
    ctx
  );
  memPlaque.rotation.y = Math.PI;
  memPlaque.position.set(cx, memY + 3.1, cz - 2.46);
  group.add(memPlaque);

  // Authentic Hàng Dương Cemetery Gate (ref 104_nghia_trang_hang_duong.jpg):
  // (a) 4 Freestanding Grey Granite *Tứ Trụ* Obelisk Pillars standing in front of the Tam Quan Gate (z = tqZ - 3.8):
  //     2 taller inner pillars (x = ±2.8, H=6.8m) crowned with sculpted lotus buds,
  //     2 shorter outer pillars (x = ±6.4, H=4.9m) crowned with sculpted guardian *Nghê*!
  const tqZ = cz - 16.5;
  const tqY = ctx.getHeight(cx, tqZ);
  const tuTruZ = tqZ - 3.8;
  const tuTruY = ctx.getHeight(cx, tuTruZ);
  const tuTruSpecs: Array<{ ox: number; h: number; isInner: boolean }> = [
    { ox: -6.4, h: 4.9, isInner: false },
    { ox: -2.8, h: 6.8, isInner: true },
    { ox: 2.8, h: 6.8, isInner: true },
    { ox: 6.4, h: 4.9, isInner: false }
  ];
  for (const tp of tuTruSpecs) {
    const px = cx + tp.ox;
    addBox(graniteParts, 1.38, 0.72, 1.38, px, tuTruY + 0.36, tuTruZ);
    addBox(graniteParts, 0.92, tp.h, 0.92, px, tuTruY + 0.72 + tp.h * 0.5, tuTruZ);
    addBox(graniteParts, 1.24, 0.32, 1.24, px, tuTruY + 0.72 + tp.h + 0.16, tuTruZ);
    if (tp.isInner) {
      // Sculpted granite lotus-bud finial crowning the 2 tall inner pillars
      addCyl(graniteParts, 0.44, 0.32, 0.36, 8, px, tuTruY + 0.72 + tp.h + 0.50, tuTruZ);
      addCyl(graniteParts, 0.04, 0.34, 0.95, 8, px, tuTruY + 0.72 + tp.h + 1.15, tuTruZ);
    } else {
      // Sculpted granite guardian *Nghê* crowning the 2 outer pillars
      graniteParts.push(...createGuardianBeastParts(px, tuTruY + 0.72 + tp.h + 0.32, tuTruZ, Math.PI, 0.68, 'nghe'));
    }
  }

  // (b) Pure-White 3-Arch Tam Quan Gate with Molded Cornices, Dark Wooden Arch Doors,
  //     2-Tier Red Terracotta Roofs & White *Lưỡng Long Chầu Nguyệt*!
  const centerBay = createArchedWallGeometry(6.6, 6.4, 1.8, 3.8, 5.0);
  centerBay.translate(cx, tqY, tqZ);
  whiteParts.push(centerBay);
  addBox(whiteParts, 7.2, 0.42, 2.25, cx, tqY + 6.45, tqZ);
  // Dark wooden arched double gate doors partially opened inside center arch
  for (const ds of [-1, 1]) {
    addBox(woodParts, 1.55, 4.1, 0.18, cx + ds * 1.65, tqY + 2.05, tqZ + 0.65, ds * 0.55);
  }
  // 2-Tier Red Terracotta Curved Roofs over Central Tam Quan Bay (true wide-ridge hip roof so tqFinial seats with 0.0m air gap!)
  const tqRoofLo = createVietnameseCurvedRoofGeometry(8.6, 3.8, 5.2, 1.8, 1.75, 0.34);
  tqRoofLo.translate(cx, tqY + 6.62, tqZ);
  addBox(whiteParts, 4.8, 1.15, 1.55, cx, tqY + 8.65, tqZ);
  const tqRoofHi = createHueImperialHipRoofGeometry(6.4, 3.0, 3.6, 0.45, 1.55, 0.32);
  tqRoofHi.translate(cx, tqY + 9.18, tqZ);
  roofParts.push(tqRoofLo, tqRoofHi);
  // White *Lưỡng Long Chầu Nguyệt* rooftop ridge ornament crowning Tam Quan!
  const tqFinial = createRoofFinialSetParts(cx, tqY + 10.70, tqZ, 3.6, 0, 0.62, true);
  whiteParts.push(...tqFinial.mainParts, ...tqFinial.goldParts);

  // Flanking Pure-White Arched Side Bays upgraded to 2-Tier Red Terracotta Curved Roofs + White Ridge Ornaments (NO red wooden plaque — ref 104!)
  for (const sx of [-1, 1]) {
    const sbx = cx + sx * 5.3;
    const sideBay = createArchedWallGeometry(4.0, 4.7, 1.5, 2.2, 3.6);
    sideBay.translate(sbx, tqY, tqZ);
    whiteParts.push(sideBay);
    addBox(whiteParts, 4.45, 0.34, 1.85, sbx, tqY + 4.75, tqZ);
    addBox(woodParts, 1.95, 3.15, 0.16, sbx, tqY + 1.58, tqZ + 0.12);
    // Lower tier red terracotta roof
    const sideRoofLo = createVietnameseCurvedRoofGeometry(5.2, 2.8, 3.2, 1.3, 1.25, 0.28);
    sideRoofLo.translate(sbx, tqY + 4.92, tqZ);
    // White clerestory drum between lower and upper side roofs
    addBox(whiteParts, 3.0, 0.86, 1.25, sbx, tqY + 6.45, tqZ);
    // Upper tier red terracotta roof (wide-ridge hip roof so sideFinial seats with 0.0m air gap!)
    const sideRoofHi = createHueImperialHipRoofGeometry(4.2, 2.3, 2.4, 0.36, 1.15, 0.26);
    sideRoofHi.translate(sbx, tqY + 6.84, tqZ);
    roofParts.push(sideRoofLo, sideRoofHi);
    const sideFinial = createRoofFinialSetParts(sbx, tqY + 7.97, tqZ, 2.4, 0, 0.44, true);
    whiteParts.push(...sideFinial.mainParts, ...sideFinial.goldParts);
  }

  // Coastal Casuarina (*Phi Lao*) Grove lining Côn Đảo's bay shoreline (ref 37_con_dao_vinh_con_son.jpg)
  const randPhiLao = mulberry32(37104);
  for (let p = 0; p < 24; p++) {
    const tFrac = p / 23;
    const px = THREE.MathUtils.lerp(292.0, 378.0, tFrac) + (randPhiLao() - 0.5) * 4.5;
    const pz = 468.0 + Math.sin(tFrac * Math.PI) * 8.0 + (randPhiLao() - 0.5) * 5.0;
    if (Math.abs(px - pierX) < 19.0) continue; // Phase 1 Fix: clear of Cầu Tàu 914 Arcade!
    if (Math.hypot(px - (pierX - 28.0), pz - (portZ - 2.0)) < 11.0) continue; // clear of Governor's Palace
    if (Math.hypot(px - (pierX + 24.5), pz - (portZ - 1.5)) < 8.5) continue; // clear of Customs House
    if (Math.hypot(px - 368.5, pz - 464.5) < 6.0) continue; // clear of Sea-Turtle Hatchery
    if (px > 292.0 && px < 320.0 && pz > 469.0 && pz < 508.0) continue; // clear of Phú Hải Prison
    const py = ctx.getHeight(px, pz);
    if (py < 0.25) continue;
    const ph = 10.5 + randPhiLao() * 5.0;
    addCyl(woodParts, 0.12, 0.22, ph * 0.72, 6, px, py + ph * 0.36, pz);
    for (let cTier = 0; cTier < 3; cTier++) {
      const cr = (2.1 - cTier * 0.42) * (0.9 + randPhiLao() * 0.2);
      const ch = 3.2 - cTier * 0.4;
      const cone = new THREE.ConeGeometry(cr, ch, 7);
      cone.translate(px, py + ph * 0.52 + cTier * 1.9, pz);
      leafParts.push(colorizeGeometry(cone, cTier % 2 === 0 ? '#4a6b42' : '#3d5c37'));
    }
  }

  const cdUrn = createBronzeIncenseTripodParts(cx, memY + 1.5, cz - 7.5, 0.95);
  stoneParts.push(...cdUrn.limestoneParts);
  bronzeParts.push(...cdUrn.bronzeParts);
  goldParts.push(...cdUrn.goldParts);
  const cdSmoke = createIncenseSmokeSystem(
    [{ x: cx, y: cdUrn.smokeY, z: cz - 7.5, scale: 0.85 }],
    ctx.sharedShaders?.incenseSmoke
  );
  if (!ctx.sharedShaders) {
    ctx.extraMaterials.push(cdSmoke.mesh.material as THREE.Material);
    ctx.animatedUniforms?.push(cdSmoke.uniforms);
  }
  group.add(cdSmoke.mesh);

  // FIX CD-04: Solemn Hàng Dương Martyrs' Cemetery — 96 orderly instanced granite tombs & headstones
  // arranged in 6 neat rows flanking the central paved avenue (ref 104_nghia_trang_hang_duong.jpg)!
  addBox(stoneParts, 5.6, 0.22, 22.0, cx, memY + 0.10, cz - 14.0);
  const tombBaseGeo = new THREE.BoxGeometry(1.18, 0.36, 1.92);
  tombBaseGeo.translate(0, 0.18, 0);
  const tombSteleGeo = new THREE.BoxGeometry(0.76, 0.68, 0.14);
  tombSteleGeo.translate(0, 0.62, -0.78);
  const tombUnitGeo = mergeNormalized([tombBaseGeo, tombSteleGeo]);
  const tombInst = new THREE.InstancedMesh(tombUnitGeo, ctx.materials.granite, 96);
  tombInst.name = 'ConDaoHangDuongTombs';
  tombInst.receiveShadow = true;
  const tombDummy = new THREE.Matrix4();
  let tIdx = 0;
  for (const side of [-1, 1]) {
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 8; col++) {
        const gx = cx + side * (11.8 + col * 2.35);
        const gz = cz - 11.5 + row * 3.45;
        const gy = ctx.getHeight(gx, gz);
        tombDummy.makeTranslation(gx, gy, gz);
        tombInst.setMatrixAt(tIdx++, tombDummy);
        if (row < 3 && col < 3) {
          candleGlowParts.push(new THREE.SphereGeometry(0.10, 5, 4).translate(gx, gy + 0.48, gz));
        }
      }
    }
  }
  tombInst.count = tIdx;
  tombInst.instanceMatrix.needsUpdate = true;
  group.add(tombInst);

  // Sacred Heroine Võ Thị Sáu Memorial Shrine Table along Hàng Dương Central Avenue (white *hoa lê ki ma* blossom branch, conical nón lá, stone censer & vigil candles)
  const vtsX = cx - 4.8;
  const vtsZ = cz - 9.2;
  const vtsY = ctx.getHeight(vtsX, vtsZ);
  addBox(graniteParts, 1.85, 0.45, 2.65, vtsX, vtsY + 0.22, vtsZ);
  addBox(whiteParts, 1.15, 1.35, 0.24, vtsX, vtsY + 1.05, vtsZ - 1.05);
  addBox(stoneParts, 1.25, 0.65, 0.75, vtsX, vtsY + 0.32, vtsZ + 1.85);
  addCyl(bronzeParts, 0.18, 0.15, 0.24, 8, vtsX, vtsY + 0.76, vtsZ + 1.85);
  goldParts.push(new THREE.ConeGeometry(0.28, 0.18, 8).translate(vtsX - 0.38, vtsY + 0.74, vtsZ + 1.85));
  for (let lk = 0; lk < 4; lk++) {
    whiteParts.push(new THREE.SphereGeometry(0.09, 5, 4).translate(vtsX + 0.32 + lk * 0.08, vtsY + 0.72, vtsZ + 1.82));
  }
  // [187][193][194][195][197][198] White Hoa Lê Ki Ma Blossom Tree at Võ Thị Sáu Shrine, Waterfront Promenade, Secondary Fishing Pier & Benches
  candleGlowParts.push(
    new THREE.SphereGeometry(0.11, 5, 4).translate(vtsX - 0.45, vtsY + 0.75, vtsZ + 2.08),
    new THREE.SphereGeometry(0.11, 5, 4).translate(vtsX + 0.45, vtsY + 0.75, vtsZ + 2.08)
  );
  addCyl(woodParts, 0.12, 0.16, 2.8, 6, vtsX - 1.8, vtsY + 1.4, vtsZ);
  const lkCrown = createSculptedRockGeometry(91488, 1.45, 0.95, 1.45, 1);
  lkCrown.translate(vtsX - 1.8, vtsY + 3.1, vtsZ);
  leafParts.push(colorizeGeometry(lkCrown, '#e9ebe6'));
  // Secondary timber fishing pier & 2 blue-hulled Côn Đảo wooden boats in eastern cove (358, 444)
  addBox(woodParts, 3.6, 0.22, 16.0, 358.0, 1.45, 448.0);
  for (let pz = 442; pz <= 454; pz += 4) {
    for (const sx of [-1.5, 1.5]) {
      addCyl(woodParts, 0.12, 0.15, 4.2, 6, 358.0 + sx, -0.4, pz);
    }
  }
  // Coastal stone promenade balustrade & benches under Cây Bàng Cổ Thụ
  addBox(stoneParts, 34.0, 0.65, 0.35, 354.0, 1.65, 468.0);
  for (const bxS of [321.0, 352.0]) {
    const byS = ctx.getHeight(bxS, 474.0);
    addBox(woodParts, 1.85, 0.44, 0.55, bxS, byS + 0.22, 476.5);
  }
  // Wooden directional signpost at Cầu Tàu 914 landward plaza
  addCyl(woodParts, 0.06, 0.08, 2.1, 6, pierX + 7.5, porticoDeckY + 1.05, 462.5);
  addBox(woodParts, 1.15, 0.28, 0.08, pierX + 7.9, porticoDeckY + 1.85, 462.5, 0.2);

  const randCd = mulberry32(91418);
  // 4. Historic Ancient Côn Đảo *Cây Bàng Cổ Thụ* (Heritage Coastal Tropical Almond Trees) with gnarled spreading boughs
  //    & warm russet/emerald seasonal foliage shading Cầu Tàu 914 & Hàng Dương avenue + Côn Đảo Headland White Lighthouse!
  // Phase 1 Fix: Relocated Banyan #2 from [354, 516] -> [346, 524] (clear of Đền Thờ Côn Đảo!)
  const heritageBangCoords: Array<[number, number, number]> = [
    [321, 474, 0.85],
    [352, 476, 0.88],
    [346, 524, 0.86]
  ];
  for (let b = 0; b < heritageBangCoords.length; b++) {
    const [bx, bz, bs] = heritageBangCoords[b];
    const by = ctx.getHeight(bx, bz);
    const bang = createRealisticAncientBanyanParts(bx, by, bz, bs, 91450 + b * 73, {
      boughCount: 4,
      propRootCount: 2,
      danglingRootCount: 0,
      canopyDensity: 0.7,
      getHeight: ctx.getHeight
    });
    woodParts.push(...bang.barkParts);
    leafParts.push(...bang.canopyParts);
  }
  for (let t = 0; t < 10; t++) {
    const ta = (t / 10) * Math.PI * 2 + 0.35;
    const tr = 28.0 + randCd() * 14.0;
    const tx = cx + Math.cos(ta) * tr;
    const tz = cz + Math.sin(ta) * tr;
    if (Math.abs(tx - pierX) < 18.0 && tz < 478.0) continue;
    if (Math.hypot(tx - dtX, tz - dtZ) < 10.0) continue; // Phase 1 Fix: clear of Đền Thờ Côn Đảo
    if (Math.hypot(tx - 374.0, tz - 484.0) < 11.0) continue; // clear of Hòn Bảy Cạnh Lighthouse
    if (tx > 284.0 && tx < 322.0 && tz > 468.0 && tz < 508.0) continue; // clear of Prison & Museum
    const ty = ctx.getHeight(tx, tz);
    addCyl(woodParts, 0.36, 0.58, 7.2, 8, tx, ty + 3.4, tz);
    for (let tier = 0; tier < 3; tier++) {
      const cPad = createSculptedRockGeometry(9200 + t * 17 + tier, 3.8 - tier * 0.7, 0.85, 3.8 - tier * 0.7, 1);
      cPad.translate(tx, ty + 6.4 + tier * 1.45, tz);
      leafParts.push(colorizeGeometry(cPad, tier === 2 && t % 3 === 0 ? '#a85124' : tier % 2 === 0 ? '#2e6b2d' : '#3a7d34'));
    }
  }

  // Iconic Hòn Bảy Cạnh / Côn Đảo White Colonial Lighthouse perched on Eastern Granite Headland (374, 484)
  // Complete with black iron gallery railing, vertical arched tower windows, brass Fresnel lens ribs & weathered courtyard wall!
  const cdLhX = 374.0;
  const cdLhZ = 484.0;
  const cdLhY = ctx.getHeight(cdLhX, cdLhZ) + 2.8;
  addBox(stoneParts, 5.2, 2.2, 5.2, cdLhX, cdLhY + 0.9, cdLhZ);
  addBox(stoneParts, 8.8, 1.4, 0.55, cdLhX - 2.0, cdLhY + 0.7, cdLhZ - 2.4);
  // Retaining stone foundation under keeper's cottage extending down into coastal boulder slope
  addBox(stoneParts, 5.0, 3.6, 4.2, cdLhX - 3.6, cdLhY - 1.5, cdLhZ + 1.2);
  addBox(ochreParts, 4.6, 2.8, 3.8, cdLhX - 3.6, cdLhY + 1.6, cdLhZ + 1.2);
  const lhKeeperRoof = createHippedRoofGeometry(5.2, 4.4, 2.6, 0.4, 1.35);
  lhKeeperRoof.translate(cdLhX - 3.6, cdLhY + 3.0, cdLhZ + 1.2);
  roofParts.push(lhKeeperRoof);
  addCyl(whiteParts, 1.15, 1.55, 11.8, 10, cdLhX, cdLhY + 7.8, cdLhZ);
  addCyl(whiteParts, 1.65, 1.45, 0.42, 10, cdLhX, cdLhY + 13.8, cdLhZ);
  // 3 vertical arched window recesses along white lighthouse tower shaft
  for (let w = 0; w < 3; w++) {
    addBox(voidParts, 0.42, 0.95, 0.24, cdLhX, cdLhY + 4.2 + w * 3.2, cdLhZ - 1.32);
  }
  // Black iron gallery railing encircling the lighthouse watch deck
  const cdRailRing = new THREE.TorusGeometry(1.56, 0.045, 5, 10);
  cdRailRing.rotateX(Math.PI * 0.5);
  cdRailRing.translate(cdLhX, cdLhY + 14.85, cdLhZ);
  ironLampParts.push(cdRailRing);
  for (let p = 0; p < 8; p++) {
    const pa = (p / 8) * Math.PI * 2;
    addCyl(ironLampParts, 0.03, 0.035, 0.92, 5, cdLhX + Math.cos(pa) * 1.54, cdLhY + 14.42, cdLhZ + Math.sin(pa) * 1.54);
  }
  candleGlowParts.push(new THREE.CylinderGeometry(0.76, 0.76, 1.35, 10).translate(cdLhX, cdLhY + 14.7, cdLhZ));
  for (let fr = 0; fr < 4; fr++) {
    addCyl(goldParts, 0.025, 0.025, 1.38, 4, cdLhX + Math.cos((fr / 4) * Math.PI * 2) * 0.80, cdLhY + 14.7, cdLhZ + Math.sin((fr / 4) * Math.PI * 2) * 0.80);
  }
  const lhDome = new THREE.ConeGeometry(1.12, 1.25, 10);
  lhDome.translate(cdLhX, cdLhY + 16.0, cdLhZ);
  roofParts.push(lhDome);
  // Lush verdant granite island hill backdrop behind Côn Đảo cove
  for (const [hx, hz, hr] of [[304, 536, 9.5], [338, 544, 10.5], [368, 530, 9.2]]) {
    const hy = ctx.getHeight(hx, hz);
    const hillBush = createSculptedRockGeometry(9400 + Math.round(hx), hr, hr * 0.52, hr * 0.88, 1);
    hillBush.translate(hx, hy + hr * 0.28, hz);
    leafParts.push(colorizeGeometry(hillBush, '#265c29'));
  }

  const ironMat = new THREE.MeshStandardMaterial({ color: '#2b2f35', metalness: 0.72, roughness: 0.42 });
  const bangLeafMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8
  });
  ctx.extraMaterials.push(ironMat, bangLeafMat);

  // P1 Côn Đảo Colonial Louver Shutters (`HV-H05`) mounted flush on Prison east wall & Hàng Dương Stone Lanterns (`HV-NEW-MB-12`)
  const cdBaseY = ctx.getHeight(cx, cz);
  woodParts.push(
    ...createLouverShutterParts(prisX + 10.42, prisY + 4.8, prisZ - 3.5, 0.72, 2.2, Math.PI * 0.5, 7),
    ...createLouverShutterParts(prisX + 10.42, prisY + 4.8, prisZ + 3.5, 0.72, 2.2, Math.PI * 0.5, 7)
  );
  graniteParts.push(
    ...createAncientStoneLanternParts(cx - 6.2, cdBaseY + 0.3, cz + 8.5, 0.95),
    ...createAncientStoneLanternParts(cx + 6.2, cdBaseY + 0.3, cz + 8.5, 0.95)
  );
  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (381–400) — Low-Poly, castShadow=false
  // ==========================================================================
  const cdW2Granite: THREE.BufferGeometry[] = [];
  const cdW2Ochre: THREE.BufferGeometry[] = [];
  const cdW2White: THREE.BufferGeometry[] = [];
  const cdW2Roof: THREE.BufferGeometry[] = [];
  const cdW2Stone: THREE.BufferGeometry[] = [];
  const cdW2Iron: THREE.BufferGeometry[] = [];
  const cdW2Glow: THREE.BufferGeometry[] = [];
  const cdW2Bronze: THREE.BufferGeometry[] = [];
  const cdW2Gold: THREE.BufferGeometry[] = [];
  const cdW2Wood: THREE.BufferGeometry[] = [];
  const cdW2Leaf: THREE.BufferGeometry[] = [];

  // [381] Cầu Tàu 914 Memorial Bronze Relief Wall & Granite Offering Altar
  addBox(cdW2Granite, 3.6, 1.85, 0.36, pierX - 4.4, porticoDeckY + 0.92, 463.2);
  addBox(cdW2Bronze, 2.8, 1.15, 0.10, pierX - 4.4, porticoDeckY + 1.05, 462.98);
  addBox(cdW2Granite, 1.6, 0.78, 0.72, pierX - 4.4, porticoDeckY + 0.39, 459.4);
  // [382] Bến Đầm / Côn Sơn Coastal Breakwater Red-and-White Beacon Lighthouse on western granite shoal (290, 458)
  const bdX = 290.0;
  const bdZ = 458.0;
  addCyl(cdW2Stone, 2.4, 3.0, 2.2, 6, bdX, 0.8, bdZ);
  addCyl(cdW2White, 0.68, 0.88, 3.2, 6, bdX, 3.5, bdZ);
  addCyl(cdW2Roof, 0.58, 0.68, 3.0, 6, bdX, 6.6, bdZ);
  addCyl(cdW2White, 0.52, 0.58, 2.4, 6, bdX, 9.3, bdZ);
  cdW2Glow.push(new THREE.CylinderGeometry(0.38, 0.38, 0.85, 6).translate(bdX, 10.95, bdZ));
  // [383] Côn Đảo Prison (Trại Giam Phú Hải) Iconic Yellow-Ochre Arched Main Entrance Archway
  const paX = prisX;
  const paZ = prisZ - 16.5;
  const paWall = createArchedWallGeometry(9.6, 5.8, 1.4, 3.8, 4.4);
  paWall.translate(paX, prisY, paZ);
  cdW2Ochre.push(paWall);
  addBox(cdW2White, 10.2, 0.38, 1.75, paX, prisY + 5.9, paZ);
  addBox(cdW2Roof, 10.6, 0.32, 2.0, paX, prisY + 6.22, paZ);
  for (let b = -3; b <= 3; b++) {
    addCyl(cdW2Iron, 0.025, 0.025, 3.8, 4, paX + b * 0.52, prisY + 1.9, paZ);
  }
  // [384][385] Côn Đảo Prison Chuồng Cọp overhead guard catwalk & yard sentry box + iron bell post
  addBox(cdW2Stone, 1.35, 0.14, 9.2, prisX - 1.5, prisY + 2.62, prisZ + 7.8);
  addBox(cdW2Iron, 0.06, 0.85, 9.2, prisX - 2.15, prisY + 3.05, prisZ + 7.8);
  addBox(cdW2Iron, 0.06, 0.85, 9.2, prisX - 0.85, prisY + 3.05, prisZ + 7.8);
  addBox(cdW2Wood, 1.4, 2.4, 1.4, prisX + 3.8, prisY + 1.2, paZ + 2.2);
  addCyl(cdW2Iron, 0.05, 0.06, 2.4, 5, prisX - 3.8, prisY + 1.2, paZ + 2.2);
  addCyl(cdW2Bronze, 0.16, 0.24, 0.36, 6, prisX - 3.8, prisY + 2.1, paZ + 2.2);
  // [386][387] Hòn Bảy Cạnh Lighthouse cliffside carved granite steps, solar-panel array & rainwater cistern
  for (let st = 0; st < 6; st++) {
    addBox(cdW2Granite, 2.2, 0.35, 0.72, cdLhX - 6.8 + st * 0.72, cdLhY - 2.2 + st * 0.42, cdLhZ - 4.2 + st * 0.35);
  }
  addBox(cdW2Iron, 2.2, 0.08, 1.4, cdLhX + 3.4, cdLhY + 1.15, cdLhZ + 2.2, 0, 0.35, 0);
  addCyl(cdW2Stone, 0.95, 0.95, 1.35, 6, cdLhX - 6.4, cdLhY + 0.68, cdLhZ + 1.2);
  // [388][389] Cầu Tàu 914 portico museum display boards/benches & boat timber gangways + net racks
  for (const sx of [-2.4, 2.4]) {
    addBox(cdW2Wood, 0.14, 1.45, 1.8, pierX + sx, porticoDeckY + 1.6, portZ);
    addBox(cdW2Wood, 1.6, 0.46, 0.52, pierX + sx * 1.4, porticoDeckY + 0.24, portZ - 1.2);
  }
  addBox(cdW2Wood, 4.4, 0.12, 0.65, pierX - 5.2, pierDeckY - 0.15, 438.0, 0, 0, -0.22);
  addBox(cdW2Wood, 4.4, 0.12, 0.65, pierX + 5.6, pierDeckY - 0.15, 444.0, 0, 0, 0.22);
  // [390] Secondary Eastern Cove Fishing Pier 2 blue-hulled Côn Đảo wooden fishing boats (358, 444)
  for (const [bx, bz, byaw] of [[353.5, 444.0, 0.18], [362.5, 448.0, -0.15]]) {
    addColoredBox(cdW2Leaf, '#1e5b96', 2.2, 0.92, 7.6, bx, 0.46, bz, byaw);
    addBox(cdW2Wood, 1.45, 1.05, 2.4, bx, 1.42, bz - 0.3, byaw);
    addBox(cdW2White, 1.62, 0.14, 2.6, bx, 2.0, bz - 0.3, byaw);
  }
  // [391] Colonial Yellow-Ochre Waterfront Customs House east of Cầu Tàu 914 arcade
  const chX = pierX + 24.5;
  const chZ = portZ - 1.5;
  const chY = Math.max(
    ctx.getHeight(chX - 4.3, chZ - 3.1),
    ctx.getHeight(chX + 4.3, chZ - 3.1),
    ctx.getHeight(chX - 4.3, chZ + 3.1),
    ctx.getHeight(chX + 4.3, chZ + 3.1)
  );
  addBox(cdW2Ochre, 8.6, 5.2, 6.2, chX, chY + 2.6, chZ);
  const chRoof = createHippedRoofGeometry(9.6, 7.2, 5.6, 0.5, 1.95);
  chRoof.translate(chX, chY + 5.2, chZ);
  cdW2Roof.push(chRoof);
  for (const wx of [-2.4, 2.4]) {
    addColoredBox(cdW2Leaf, '#2b6646', 1.2, 2.0, 0.16, chX + wx, chY + 2.4, chZ - 3.16);
  }
  // [392] Hàng Dương Cemetery Tam Quan wrought-iron perimeter gate grilles & stone wall wings
  for (const side of [-1, 1]) {
    addBox(cdW2Stone, 12.0, 1.25, 0.48, cx + side * 13.4, tqY + 0.62, tqZ);
    for (let g = 0; g < 6; g++) {
      addCyl(cdW2Iron, 0.025, 0.025, 1.4, 4, cx + side * (8.4 + g * 1.9), tqY + 1.85, tqZ);
    }
  }
  // [393] Hàng Dương Obelisk 4-corner carved granite flower urns & bronze wreath stands
  for (const sx of [-3.4, 3.4]) {
    for (const sz of [-3.4, 3.4]) {
      addCyl(cdW2Granite, 0.38, 0.28, 0.72, 6, cx + sx, memY + 1.85, cz + sz);
    }
  }
  addCyl(cdW2Bronze, 0.42, 0.42, 0.10, 6, cx - 2.6, memY + 1.95, cz - 4.2, 0, Math.PI * 0.5, 0);
  // [394] Đền Thờ Côn Đảo interior lacquered altar, incense tripod & golden Hoành Phi plaque
  addBox(cdW2Wood, 3.2, 1.05, 1.1, dtX, dtY + 1.28, dtZ + 1.2);
  addCyl(cdW2Bronze, 0.26, 0.22, 0.36, 6, dtX, dtY + 1.95, dtZ + 1.0);
  addBox(cdW2Gold, 2.6, 0.58, 0.10, dtX, dtY + 3.45, dtZ + 1.1);
  // [395] Heroine Võ Thị Sáu Shrine white marble offering bench & additional vigil candle racks
  addBox(cdW2White, 1.8, 0.45, 0.52, vtsX + 1.8, vtsY + 0.24, vtsZ + 0.6);
  addBox(cdW2Iron, 1.2, 0.72, 0.32, vtsX - 1.2, vtsY + 0.36, vtsZ + 1.85);
  cdW2Glow.push(
    new THREE.BoxGeometry(0.10, 0.10, 0.10).translate(vtsX - 1.4, vtsY + 0.78, vtsZ + 1.85),
    new THREE.BoxGeometry(0.10, 0.10, 0.10).translate(vtsX - 1.0, vtsY + 0.78, vtsZ + 1.85)
  );
  // [396] Ancient Cây Bàng Cổ Thụ circular granite tree-wells
  for (const [bx, bz] of heritageBangCoords) {
    const by = ctx.getHeight(bx, bz);
    addCyl(cdW2Granite, 1.65, 1.75, 0.48, 8, bx, by + 0.24, bz);
  }
  // [397] Hàng Dương Cemetery granite rest benches & incense-lighting tables along tomb rows
  for (const side of [-1, 1]) {
    addBox(cdW2Granite, 0.55, 0.45, 2.0, cx + side * 8.2, memY + 0.24, cz - 8.0);
    addBox(cdW2Granite, 1.2, 0.78, 0.65, cx + side * 8.2, memY + 0.40, cz - 3.5);
  }
  // [398] Colonial 2-Story Prison Wing shuttered roof dormer vents & iron rainwater downspouts
  for (const dz of [-8.0, 0.0, 8.0]) {
    addBox(cdW2White, 1.2, 1.05, 1.4, prisX + 6.2, prisY + 7.65, prisZ + dz);
    addCyl(cdW2Iron, 0.05, 0.05, 6.8, 5, prisX + 5.15, prisY + 3.4, prisZ + dz);
  }
  // [399][400] Western bay curve Phi Lao windbreak + stone seawall coping & Hàng Dương marigold/chrysanthemum urns
  addBox(cdW2Stone, 18.0, 0.55, 0.48, 298.0, 1.45, 467.5);
  for (const px of [289.0, 294.0, 300.0]) {
    const py = ctx.getHeight(px, 470.5);
    addCyl(cdW2Wood, 0.12, 0.18, 6.5, 5, px, py + 3.2, 470.5);
    addColoredCone(cdW2Leaf, '#3d5c37', 1.8, 3.6, 5, px, py + 6.8, 470.5);
  }
  for (const lz of [cz - 15.0, cz - 9.0, cz - 3.0]) {
    for (const sx of [-2.4, 2.4]) {
      addCyl(cdW2Roof, 0.24, 0.18, 0.38, 6, cx + sx, memY + 0.22, lz);
      addColoredCone(cdW2Leaf, lz % 2 === 0 ? '#f0c428' : '#f4f4ee', 0.26, 0.32, 5, cx + sx, memY + 0.52, lz);
    }
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (774–800) — Low-Poly, castShadow=false
  // ==========================================================================
  const cdW3Granite: THREE.BufferGeometry[] = [];
  const cdW3Ochre: THREE.BufferGeometry[] = [];
  const cdW3White: THREE.BufferGeometry[] = [];
  const cdW3Roof: THREE.BufferGeometry[] = [];
  const cdW3Stone: THREE.BufferGeometry[] = [];
  const cdW3Iron: THREE.BufferGeometry[] = [];
  const cdW3Glow: THREE.BufferGeometry[] = [];
  const cdW3Bronze: THREE.BufferGeometry[] = [];
  const cdW3Gold: THREE.BufferGeometry[] = [];
  const cdW3Wood: THREE.BufferGeometry[] = [];
  const cdW3Leaf: THREE.BufferGeometry[] = [];

  // [774][775][776][777][778] FRENCH GOVERNOR'S PALACE (DINH CHÚA ĐẢO — Phase 1 Fix: shifted west to pierX - 28.0 clear of West Arcade Wing!)
  const gpX = pierX - 28.0;
  const gpZ = portZ - 2.0;
  const gpY = Math.max(
    ctx.getHeight(gpX - 7.1, gpZ - 4.6),
    ctx.getHeight(gpX + 7.1, gpZ - 4.6),
    ctx.getHeight(gpX - 7.1, gpZ + 4.6),
    ctx.getHeight(gpX + 7.1, gpZ + 4.6)
  );
  // Deep stone retaining skirt grounding Governor's Palace cleanly into sloped coastal terrain
  addBox(cdW3Stone, 15.4, 4.0, 10.8, gpX, gpY - 1.9, gpZ);
  // 2-story yellow-ochre colonial mansion + white cornice + red-tile hipped roof
  addBox(cdW3Ochre, 14.2, 7.2, 9.2, gpX, gpY + 3.6, gpZ);
  addBox(cdW3White, 14.8, 0.42, 9.8, gpX, gpY + 7.35, gpZ);
  addBox(cdW3White, 14.6, 0.32, 9.6, gpX, gpY + 3.65, gpZ); // mid-story belt course
  const gpRoof = createHippedRoofGeometry(15.6, 10.6, 9.2, 0.6, 2.4);
  gpRoof.translate(gpX, gpY + 7.55, gpZ);
  cdW3Roof.push(gpRoof);
  // Front arched veranda columns & green louvered shutters
  for (let col = -2; col <= 2; col++) {
    addCyl(cdW3White, 0.16, 0.18, 7.2, 6, gpX + col * 3.1, gpY + 3.6, gpZ - 4.8);
    addColoredBox(cdW3Leaf, '#285e3c', 1.2, 1.85, 0.16, gpX + col * 3.1, gpY + 5.4, gpZ - 4.65);
  }
  // [775] Grand twin entrance staircase ascending to upper veranda
  for (const sx of [-1.8, 1.8]) {
    addBox(cdW3White, 2.2, 0.45, 3.6, gpX + sx, gpY + 1.8, gpZ - 6.6, 0, 0.35, 0);
  }
  // [776][777][778] Front lawn heritage bronze naval cannon on granite pedestal, colonial gate piers & heritage plaque
  addBox(cdW3Granite, 2.4, 0.85, 1.6, gpX, gpY + 0.42, gpZ - 7.8);
  addCyl(cdW3Bronze, 0.16, 0.24, 2.4, 6, gpX, gpY + 1.15, gpZ - 7.8, 0, Math.PI * 0.5, 0);
  for (const sx of [-3.4, 3.4]) {
    addBox(cdW3White, 0.95, 2.8, 0.95, gpX + sx, gpY + 1.4, gpZ - 9.8);
  }
  addBox(cdW3Gold, 1.2, 0.65, 0.08, gpX + 4.4, gpY + 1.25, gpZ - 9.8);

  // [779][780][781][782] HISTORIC PIER 914 (CẦU TÀU 914) Memorial Stele Courtyard, Timber Fender Piles, Portico Finials & Waterfront Cannon/Anchor
  addBox(cdW3Granite, 6.2, 0.28, 4.8, pierX - 4.4, porticoDeckY + 0.12, 461.0);
  for (const pz of [432.0, 440.0, 448.0, 456.0]) {
    for (const sx of [-4.6, 4.6]) {
      addCyl(cdW3Wood, 0.14, 0.16, pierDeckY + 2.8, 5, pierX + sx, (pierDeckY - 2.2) * 0.5, pz);
      addCyl(cdW3Iron, 0.12, 0.16, 0.52, 5, pierX + sx * 0.88, pierDeckY + 0.36, pz);
    }
  }
  // Portico roof-ridge terracotta finials seated flush on ridge (porticoDeckY + 10.85m) & waterfront anchor display
  cdW3Roof.push(
    new THREE.ConeGeometry(0.24, 0.55, 4).translate(pierX - 4.8, porticoDeckY + 11.08, portZ),
    new THREE.ConeGeometry(0.24, 0.55, 4).translate(pierX + 4.8, porticoDeckY + 11.08, portZ)
  );
  addBox(cdW3Granite, 1.8, 0.65, 1.2, pierX + 5.2, porticoDeckY + 0.32, 460.5);
  addCyl(cdW3Iron, 0.14, 0.18, 1.8, 5, pierX + 5.2, porticoDeckY + 0.85, 460.5, 0, Math.PI * 0.5, 0);

  // [783][784][785][786][787][788] HÀNG DƯƠNG CEMETERY Monumental Memorial Plaza, Bas-Relief Walls, Võ Thị Sáu Marble Canopy, Vigil Lanterns & Đền Thờ Twin Steles
  addBox(cdW3Granite, 14.0, 0.32, 12.0, cx, memY + 0.16, cz);
  for (const sx of [-5.8, 5.8]) {
    addBox(cdW3Granite, 0.65, 2.6, 6.4, cx + sx, memY + 1.45, cz + 2.5); // Memorial bas-relief flank walls
    addBox(cdW3Bronze, 0.70, 1.65, 5.2, cx + sx, memY + 1.55, cz + 2.5);
    addCyl(cdW3Iron, 0.06, 0.08, 7.6, 5, cx + sx, memY + 3.8, cz - 5.5); // granite flagstaffs
    // Đền Thờ Côn Đảo twin flanking stone stele pavilions (Nhà Bia) with 4 grounded corner columns supporting roof!
    const sbX = dtX + sx * 1.35;
    const sbZ = dtZ - 4.2;
    addBox(cdW3Granite, 2.4, 0.42, 2.4, sbX, dtY + 0.21, sbZ);
    addBox(cdW3Granite, 0.95, 1.85, 0.28, sbX, dtY + 1.35, sbZ);
    for (const px of [-1.05, 1.05]) {
      for (const pz of [-1.05, 1.05]) {
        addCyl(cdW3White, 0.08, 0.10, 2.35, 5, sbX + px, dtY + 1.42, sbZ + pz);
      }
    }
    const stR = createHippedRoofGeometry(2.8, 2.8, 0.5, 0.5, 0.95);
    stR.translate(sbX, dtY + 2.6, sbZ);
    cdW3Roof.push(stR);
  }
  // Heroine Võ Thị Sáu Shrine marble lotus canopy roof, 2 grounded columns & white-flower offering urns
  for (const ox of [-1.5, 1.5]) {
    addCyl(cdW3White, 0.12, 0.14, 2.8, 6, vtsX + ox, vtsY + 1.35, vtsZ - 1.2);
    addCyl(cdW3White, 0.22, 0.18, 0.42, 6, vtsX + ox, vtsY + 0.28, vtsZ + 1.4);
  }
  addBox(cdW3White, 3.6, 0.22, 1.8, vtsX, vtsY + 2.75, vtsZ - 1.2); // marble lotus canopy lintel roof
  // Illuminated Midnight-Vigil Stone Lanterns lining Hàng Dương central avenue
  for (let vz = tqZ + 4.0; vz < cz - 8.0; vz += 6.5) {
    for (const sx of [-3.4, 3.4]) {
      addCyl(cdW3Granite, 0.16, 0.22, 1.45, 5, cx + sx, memY + 0.72, vz);
      cdW3Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(cx + sx, memY + 1.58, vz));
    }
  }

  // [789–800] TRẠI GIAM PHÚ HẢI Rice-Milling Cellar & Watchtower, Côn Đảo Museum, Hòn Bảy Cạnh Retaining Skirt & Turtle Hatchery, Customs House Skirt, Promenade Lamps & Seawall Stairs
  // Phú Hải Prison NE Stone Watchtower (Phase 1 Fix: moved from duplicate NW corner to NE corner prisX + 10.8!)
  const pwX = prisX + 10.8;
  const pwZ = prisZ - 14.5;
  addBox(cdW3Stone, 3.8, 2.4, 3.8, pwX, prisY - 1.0, pwZ); // retaining skirt
  addBox(cdW3Ochre, 3.2, 6.4, 3.2, pwX, prisY + 3.2, pwZ);
  const pwR = createHippedRoofGeometry(4.0, 4.0, 0.6, 0.6, 1.35);
  pwR.translate(pwX, prisY + 6.4, pwZ);
  cdW3Roof.push(pwR);
  // Chuồng Cọp overhead iron grate bars
  for (let gb = -3; gb <= 3; gb++) {
    addBox(cdW3Iron, 2.8, 0.06, 0.06, prisX - 1.5, prisY + 2.55, prisZ + 7.8 + gb * 1.2);
  }
  // Hòn Bảy Cạnh Lighthouse headland deep stone retaining skirt & Sea-Turtle Conservation Hatchery on eastern cove beach (Phase 1 Fix: moved to (368.5, 464.5) clear of East Arcade Wing!)
  addBox(cdW3Stone, 11.2, 3.6, 11.2, cdLhX, cdLhY - 1.7, cdLhZ); // headland retaining skirt
  addBox(cdW3Stone, 9.6, 2.6, 7.2, chX, chY - 1.2, chZ); // Customs House stone retaining skirt
  // Sea-Turtle Hatchery shaded bamboo enclosure on eastern cove beach
  const thX = 368.5;
  const thZ = 464.5;
  const thY = ctx.getHeight(thX, thZ);
  addBox(cdW3Wood, 4.6, 0.85, 3.6, thX, thY + 0.42, thZ);
  addBox(cdW3Wood, 5.0, 0.12, 4.0, thX, thY + 2.15, thZ);
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.6, 1.6]) {
      addCyl(cdW3Wood, 0.06, 0.08, 2.3, 5, thX + ox, thY + 1.05, thZ + oz);
    }
  }
  // Tôn Đức Thắng Waterfront Promenade colonial streetlamps & granite sea-benches
  for (const px of [pierX - 14.0, pierX + 14.0, pierX + 34.0]) {
    const py = ctx.getHeight(px, portZ - 3.5);
    addCyl(cdW3Iron, 0.06, 0.09, 4.2, 5, px, py + 2.0, portZ - 3.5);
    cdW3Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(px, py + 4.25, portZ - 3.5));
    addBox(cdW3Granite, 1.8, 0.46, 0.55, px + 1.6, py + 0.23, portZ - 3.5);
  }
  // Bến Đầm Breakwater Lighthouse stone riprap base & Ancient Cây Bàng brass heritage plaques
  addCyl(cdW3Stone, 3.6, 4.4, 1.4, 6, bdX, 0.2, bdZ);
  for (const [bx, bz] of heritageBangCoords.slice(0, 3)) {
    const by = ctx.getHeight(bx, bz);
    addBox(cdW3Granite, 0.65, 0.85, 0.28, bx + 2.0, by + 0.42, bz);
    addBox(cdW3Gold, 0.52, 0.42, 0.06, bx + 2.0, by + 0.52, bz - 0.16);
  }

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1174–1200) — Low-Poly, castShadow=false
  // ==========================================================================
  const cdW4Granite: THREE.BufferGeometry[] = [];
  const cdW4Ochre: THREE.BufferGeometry[] = [];
  const cdW4White: THREE.BufferGeometry[] = [];
  const cdW4Roof: THREE.BufferGeometry[] = [];
  const cdW4Stone: THREE.BufferGeometry[] = [];
  const cdW4Iron: THREE.BufferGeometry[] = [];
  const cdW4Glow: THREE.BufferGeometry[] = [];
  const cdW4Bronze: THREE.BufferGeometry[] = [];
  const cdW4Gold: THREE.BufferGeometry[] = [];
  const cdW4Wood: THREE.BufferGeometry[] = [];
  const cdW4Leaf: THREE.BufferGeometry[] = [];

  // [1174][1175] Côn Đảo Museum (Bảo Tàng Côn Đảo) Colonial Exhibition Wing (290, 492) with max-corner + deep stone retaining skirt
  const muX = 290.0;
  const muZ = 492.0;
  const muY = Math.max(ctx.getHeight(muX - 4.5, muZ - 6.0), ctx.getHeight(muX + 4.5, muZ + 6.0));
  addBox(cdW4Stone, 10.2, 3.8, 13.2, muX, muY - 1.8, muZ);
  addBox(cdW4Ochre, 9.2, 5.6, 12.2, muX, muY + 2.8, muZ);
  addBox(cdW4White, 9.8, 0.36, 12.8, muX, muY + 5.72, muZ);
  const muR = createHippedRoofGeometry(10.4, 13.4, 3.6, 8.2, 2.1);
  muR.translate(muX, muY + 5.88, muZ);
  cdW4Roof.push(muR);
  addBox(cdW4Granite, 2.2, 0.52, 4.6, muX + 5.4, muY + 0.26, muZ);
  addBox(cdW4Gold, 0.14, 0.85, 2.4, muX + 4.72, muY + 4.2, muZ);
  // [1176][1177] Hàng Dương Cemetery Ceremonial Bell & Drum Pavilions (cx ± 13.5, tqZ - 5.0)
  for (const side of [-1, 1]) {
    const bdPavX = cx + side * 13.5;
    const bdPavZ = tqZ - 5.0;
    const bdPavY = ctx.getHeight(bdPavX, bdPavZ);
    addBox(cdW4Granite, 4.4, 0.52, 4.4, bdPavX, bdPavY + 0.26, bdPavZ);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW4White, 0.14, 0.16, 3.4, 5, bdPavX + ox, bdPavY + 2.05, bdPavZ + oz);
      }
    }
    const bdPavR = createHippedRoofGeometry(5.2, 5.2, 0.8, 0.8, 1.55);
    bdPavR.translate(bdPavX, bdPavY + 3.70, bdPavZ);
    cdW4Roof.push(bdPavR);
    if (side < 0) addCyl(cdW4Bronze, 0.38, 0.55, 1.2, 6, bdPavX, bdPavY + 2.1, bdPavZ);
    else addCyl(cdW4Roof, 0.55, 0.55, 0.95, 6, bdPavX, bdPavY + 1.65, bdPavZ, 0, Math.PI * 0.5, 0);
  }
  // [1178] Côn Sơn Bay Colonial Waterfront Bandstand Gazebo (pierX + 36, 466) with stone retaining skirt
  const bsX = pierX + 36.0;
  const bsZ = 466.0;
  const bsY = Math.max(ctx.getHeight(bsX - 2.6, bsZ - 2.6), ctx.getHeight(bsX + 2.6, bsZ + 2.6));
  addCyl(cdW4Stone, 3.2, 3.6, 3.2, 8, bsX, bsY - 1.4, bsZ);
  for (let k = 0; k < 6; k++) {
    const ka = (k / 6) * Math.PI * 2;
    addCyl(cdW4White, 0.10, 0.12, 3.2, 5, bsX + Math.cos(ka) * 2.5, bsY + 1.75, bsZ + Math.sin(ka) * 2.5);
  }
  const bsR = new THREE.ConeGeometry(3.4, 1.65, 6);
  bsR.translate(bsX, bsY + 4.15, bsZ);
  cdW4Roof.push(bsR);
  // [1179–1200] Phú Hải Rice-Milling Shed, Governor's Rear Porch & Fountain, Cầu Tàu 914 Anchor Promenade, Turtle Deck, Rear Martyrs Wall & Glass-Bottom Boat
  // Rice-milling courtyard shed (prisX + 1.5, prisZ - 9.5)
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(cdW4Wood, 0.08, 0.10, 2.8, 5, prisX + 1.5 + ox, prisY + 1.3, prisZ - 9.5 + oz);
    }
  }
  addBox(cdW4Roof, 4.2, 0.18, 3.4, prisX + 1.5, prisY + 2.75, prisZ - 9.5);
  addCyl(cdW4Stone, 0.42, 0.48, 0.55, 6, prisX + 1.5, prisY + 0.30, prisZ - 9.5);
  // Governor's Palace rear carriage porch & front circular fountain
  addBox(cdW4White, 6.2, 0.24, 3.4, gpX, gpY + 3.45, gpZ + 6.4);
  for (const ox of [-2.8, 2.8]) {
    addCyl(cdW4White, 0.14, 0.16, 3.6, 5, gpX + ox, gpY + 1.65, gpZ + 7.8);
  }
  addCyl(cdW4Granite, 2.2, 2.4, 0.45, 8, gpX, gpY + 0.22, gpZ - 11.5);
  // Hàng Dương Rear Memorial Wall of Unknown Martyrs (cx, cz + 14.5) & twin urns
  const rwY = ctx.getHeight(cx, cz + 14.5);
  addBox(cdW4Granite, 14.0, 2.6, 0.58, cx, rwY + 1.3, cz + 14.5);
  addBox(cdW4Bronze, 11.6, 1.25, 0.12, cx, rwY + 1.45, cz + 14.16);
  for (const sx of [-5.5, 5.5]) {
    addCyl(cdW4Granite, 0.38, 0.28, 0.72, 6, cx + sx, rwY + 0.36, cz + 13.0);
  }
  // Sea-Turtle Observation Deck (thX + 5.2, thZ - 2.5), Customs House Front Porch (chX, chZ - 4.0) & Glass-Bottom Boat (368, 442)
  addBox(cdW4Wood, 3.6, 0.20, 3.2, thX + 5.2, thY + 1.2, thZ - 2.5);
  for (const ox of [-1.5, 1.5]) {
    addCyl(cdW4Wood, 0.08, 0.10, 2.6, 5, thX + 5.2 + ox, thY + 0.1, thZ - 3.8);
  }
  addBox(cdW4White, 7.6, 0.22, 2.4, chX, chY + 3.1, chZ - 4.0);
  for (const ox of [-3.4, 0, 3.4]) {
    addCyl(cdW4White, 0.12, 0.14, 3.25, 5, chX + ox, chY + 1.50, chZ - 4.9);
  }
  addColoredBox(cdW4Leaf, '#1f6ea8', 2.0, 0.72, 6.2, 368.0, 0.36, 442.0, -0.25);
  addBox(cdW4White, 1.8, 0.14, 4.2, 368.0, 1.75, 442.0, -0.25);
  // Bến Đầm solar beacon & Cầu Tàu 914 heritage anchor plinth
  addCyl(cdW4Stone, 0.32, 0.42, 2.2, 6, bdX + 4.5, 1.1, bdZ + 2.0);
  cdW4Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(bdX + 4.5, 2.35, bdZ + 2.0));

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1574–1600) — Low-Poly, castShadow=false
  // ==========================================================================
  const cdW5Granite: THREE.BufferGeometry[] = [];
  const cdW5Ochre: THREE.BufferGeometry[] = [];
  const cdW5White: THREE.BufferGeometry[] = [];
  const cdW5Roof: THREE.BufferGeometry[] = [];
  const cdW5Stone: THREE.BufferGeometry[] = [];
  const cdW5Iron: THREE.BufferGeometry[] = [];
  const cdW5Glow: THREE.BufferGeometry[] = [];
  const cdW5Bronze: THREE.BufferGeometry[] = [];
  const cdW5Gold: THREE.BufferGeometry[] = [];
  const cdW5Wood: THREE.BufferGeometry[] = [];
  const cdW5Leaf: THREE.BufferGeometry[] = [];

  // [1574][1575] Tôn Đức Thắng Colonial Waterfront Arcade Pavilion (pierX - 24, 466) with max-corner + deep stone skirt & promenade benches
  const apX = pierX - 24.0;
  const apZ = 466.0;
  const apY = Math.max(ctx.getHeight(apX - 3.6, apZ - 2.4), ctx.getHeight(apX + 3.6, apZ + 2.4));
  addBox(cdW5Stone, 8.0, 3.6, 5.4, apX, apY - 1.7, apZ);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW5Ochre, 0.16, 0.18, 3.6, 5, apX + ox, apY + 1.65, apZ + oz);
    }
  }
  const apR = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  apR.translate(apX, apY + 3.45, apZ);
  cdW5Roof.push(apR);
  for (const bx0 of [pierX - 16.0, pierX - 8.0, pierX + 16.0, pierX + 28.0]) {
    addBox(cdW5Wood, 2.2, 0.46, 0.56, bx0, ctx.getHeight(bx0, 462.5) + 0.23, 462.5);
  }
  // [1576–1579] Pier 914 Stone-Hauling Cart Exhibit, Memorial Stele Canopy (pierX + 10.5, 456), Seaward Bollards & Eastern Boat Float
  const scX = pierX + 10.5;
  const scZ = 456.0;
  const scY = ctx.getHeight(scX, scZ);
  addBox(cdW5Granite, 4.2, 0.42, 4.2, scX, scY + 0.21, scZ);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.6, 1.6]) {
      addCyl(cdW5Ochre, 0.12, 0.14, 3.2, 5, scX + ox, scY + 1.85, scZ + oz);
    }
  }
  const scR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.35);
  scR.translate(scX, scY + 3.40, scZ);
  cdW5Roof.push(scR);
  addBox(cdW5Bronze, 1.1, 1.6, 0.22, scX, scY + 1.2, scZ);
  // Stone-hauling cart exhibit (pierX - 6.5, 456) + eastern fishing float (pierX + 6.5, 434)
  addBox(cdW5Granite, 2.4, 0.42, 3.2, pierX - 6.5, ctx.getHeight(pierX - 6.5, 456.0) + 0.21, 456.0);
  addBox(cdW5Wood, 1.5, 0.55, 2.2, pierX - 6.5, ctx.getHeight(pierX - 6.5, 456.0) + 0.72, 456.0);
  addBox(cdW5Stone, 1.0, 0.65, 1.2, pierX - 6.5, ctx.getHeight(pierX - 6.5, 456.0) + 1.25, 456.0);
  addBox(cdW5Wood, 3.6, 0.24, 5.4, pierX + 6.5, 0.22, 434.0);
  for (const sx of [-3.2, 3.2]) {
    addCyl(cdW5Iron, 0.18, 0.22, 0.75, 6, pierX + sx, 1.55, 428.0);
    addCyl(cdW5Iron, 0.18, 0.22, 0.75, 6, pierX + sx, 1.55, 436.0);
  }
  // [1580–1586] Hàng Dương Vigil-Candle Corridor, Bronze Flower-Urn Plinths, Võ Thị Sáu Incense Canopy & Đền Thờ Twin Stele Pavilions
  for (let vc = 0; vc < 3; vc++) {
    const vz = tqZ + 4.0 + vc * 5.0;
    for (const sx of [-7.5, 7.5]) {
      const vy = ctx.getHeight(cx + sx, vz);
      addBox(cdW5Granite, 0.65, 1.25, 0.65, cx + sx, vy + 0.62, vz);
      cdW5Glow.push(new THREE.BoxGeometry(0.28, 0.34, 0.28).translate(cx + sx, vy + 1.42, vz));
    }
  }
  for (const sx of [-4.8, 4.8]) {
    addBox(cdW5Granite, 1.0, 0.85, 1.0, cx + sx, ctx.getHeight(cx + sx, cz - 4.5) + 0.42, cz - 4.5);
    addCyl(cdW5Bronze, 0.36, 0.26, 0.68, 6, cx + sx, ctx.getHeight(cx + sx, cz - 4.5) + 1.18, cz - 4.5);
  }
  // Võ Thị Sáu Shrine incense-shelter canopy (vtsX, vtsZ + 3.8)
  const vsY = ctx.getHeight(vtsX, vtsZ + 3.8);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.2, 1.2]) {
      addCyl(cdW5White, 0.10, 0.12, 2.8, 5, vtsX + ox, vsY + 1.30, vtsZ + 3.8 + oz);
    }
  }
  const vsR = createHippedRoofGeometry(3.8, 3.2, 0.8, 0.4, 1.05);
  vsR.translate(vtsX, vsY + 2.65, vtsZ + 3.8);
  cdW5Roof.push(vsR);
  // Đền Thờ Côn Đảo twin stele pavilions (dtX ± 9.5, dtZ - 2.5)
  for (const side of [-1, 1]) {
    const spX = dtX + side * 9.5;
    const spZ = dtZ - 2.5;
    const spY = ctx.getHeight(spX, spZ);
    addBox(cdW5Granite, 3.2, 0.36, 3.2, spX, spY + 0.18, spZ);
    for (const ox of [-1.2, 1.2]) {
      for (const oz of [-1.2, 1.2]) {
        addCyl(cdW5White, 0.10, 0.12, 2.8, 5, spX + ox, spY + 1.55, spZ + oz);
      }
    }
    const spR = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    spR.translate(spX, spY + 2.90, spZ);
    cdW5Roof.push(spR);
  }
  // [1587–1600] Phú Hải Guard-Barracks Veranda, Hòn Bảy Cạnh Coral-Reef Pier (352, 446), Seawall Lamps, Bến Đầm Ferry Canopy & Channel Buoy
  addBox(cdW5Roof, 3.2, 0.20, 8.6, prisX - 10.5, prisY + 3.1, prisZ - 6.0);
  for (const oz of [-3.8, 0, 3.8]) {
    addCyl(cdW5Ochre, 0.12, 0.14, 3.25, 5, prisX - 11.8, prisY + 1.50, prisZ - 6.0 + oz);
  }
  addBox(cdW5Wood, 3.2, 0.22, 10.5, 352.0, 0.95, 446.0); // Hòn Bảy Cạnh coral-reef eco-mooring pier
  for (const oz of [-4.5, 0, 4.5]) {
    addCyl(cdW5Wood, 0.10, 0.12, 3.0, 5, 352.0, -0.35, 446.0 + oz);
  }
  for (const lx of [pierX - 18.0, pierX - 10.0, pierX + 14.0, pierX + 26.0]) {
    const ly = ctx.getHeight(lx, 462.0);
    addCyl(cdW5Iron, 0.06, 0.09, 3.8, 5, lx, ly + 1.85, 462.0);
    cdW5Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx, ly + 3.85, 462.0));
  }
  // Bến Đầm Ferry Waiting Canopy (bdX - 4.5, bdZ + 4.5) & Offshore Channel Buoy (pierX - 14, 420)
  const fcCdY = ctx.getHeight(bdX - 4.5, bdZ + 4.5);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(cdW5White, 0.10, 0.12, 3.0, 5, bdX - 4.5 + ox, fcCdY + 1.35, bdZ + 4.5 + oz);
    }
  }
  const fcCdR = createHippedRoofGeometry(5.2, 3.6, 1.8, 0.4, 1.15);
  fcCdR.translate(bdX - 4.5, fcCdY + 2.80, bdZ + 4.5);
  cdW5Roof.push(fcCdR);
  addCyl(cdW5Roof, 0.35, 0.48, 1.5, 6, pierX - 14.0, 0.65, 420.0); // offshore red-and-white channel buoy
  cdW5Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX - 14.0, 1.55, 420.0));

  // ==========================================================================
  // WAVE 6 REAL-PHOTO VISUAL QC UPGRADES (1974–2000) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cdW6Granite: THREE.BufferGeometry[] = [];
  const cdW6Ochre: THREE.BufferGeometry[] = [];
  const cdW6White: THREE.BufferGeometry[] = [];
  const cdW6Roof: THREE.BufferGeometry[] = [];
  const cdW6Stone: THREE.BufferGeometry[] = [];
  const cdW6Iron: THREE.BufferGeometry[] = [];
  const cdW6Glow: THREE.BufferGeometry[] = [];
  const cdW6Bronze: THREE.BufferGeometry[] = [];
  const cdW6Gold: THREE.BufferGeometry[] = [];
  const cdW6Wood: THREE.BufferGeometry[] = [];
  const cdW6Leaf: THREE.BufferGeometry[] = [];

  // [1974–1977] Tôn Đức Thắng East Colonial Waterfront Arcade Pavilion #2 (pierX + 46, 466) with max-corner + deep stone skirt, West Boat Float & Bell-Tower Arch
  const ap2X = pierX + 46.0;
  const ap2Z = 466.0;
  const ap2Y = Math.max(ctx.getHeight(ap2X - 3.6, ap2Z - 2.4), ctx.getHeight(ap2X + 3.6, ap2Z + 2.4));
  addBox(cdW6Stone, 8.0, 3.6, 5.4, ap2X, ap2Y - 1.7, ap2Z);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW6Ochre, 0.16, 0.18, 3.6, 4, ap2X + ox, ap2Y + 1.65, ap2Z + oz);
    }
  }
  const ap2R = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  ap2R.translate(ap2X, ap2Y + 3.45, ap2Z);
  cdW6Roof.push(ap2R);
  addBox(cdW6Wood, 2.6, 0.46, 0.56, ap2X, ap2Y + 0.23, ap2Z);
  // Pier 914 West Landing Float (pierX - 7.5, 434) + Moored Boat + Bell-Tower Arch (pierX - 12, 456)
  addBox(cdW6Wood, 3.6, 0.24, 5.4, pierX - 7.5, 0.22, 434.0);
  addBox(cdW6Wood, 1.6, 0.55, 4.8, pierX - 10.2, 0.28, 434.0);
  const btCdX = pierX - 12.0;
  const btCdZ = 456.0;
  const btCdY = ctx.getHeight(btCdX, btCdZ);
  addBox(cdW6Granite, 4.0, 0.42, 4.0, btCdX, btCdY + 0.21, btCdZ);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cdW6Ochre, 0.12, 0.14, 3.2, 4, btCdX + ox, btCdY + 1.85, btCdZ + oz);
    }
  }
  const btCdR = createHippedRoofGeometry(4.6, 4.6, 0.8, 0.8, 1.35);
  btCdR.translate(btCdX, btCdY + 3.40, btCdZ);
  cdW6Roof.push(btCdR);
  addCyl(cdW6Bronze, 0.26, 0.34, 0.65, 5, btCdX, btCdY + 2.35, btCdZ); // bronze harbor bell
  // [1978–1985] Hàng Dương East & West Solemn Rest Pavilions (cx ± 18, tqZ + 10), Martyrs' Wall Vigil Lanterns & Đền Thờ Censer
  for (const side of [-1, 1]) {
    const rpX = cx + side * 18.0;
    const rpZ = tqZ + 10.0;
    const rpY = ctx.getHeight(rpX, rpZ);
    addBox(cdW6Granite, 4.2, 0.38, 4.2, rpX, rpY + 0.19, rpZ);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW6White, 0.10, 0.12, 2.9, 4, rpX + ox, rpY + 1.60, rpZ + oz);
      }
    }
    const rpR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.25);
    rpR.translate(rpX, rpY + 3.00, rpZ);
    cdW6Roof.push(rpR);
    addBox(cdW6Granite, 2.2, 0.46, 0.56, rpX, rpY + 0.60, rpZ);
    // Martyrs' Wall vigil-lantern plinths & Võ Thị Sáu white-marble urns
    const mwy = ctx.getHeight(cx + side * 8.5, cz + 12.2);
    addBox(cdW6Granite, 0.68, 1.25, 0.68, cx + side * 8.5, mwy + 0.62, cz + 12.2);
    cdW6Glow.push(new THREE.BoxGeometry(0.28, 0.34, 0.28).translate(cx + side * 8.5, mwy + 1.42, cz + 12.2));
    addCyl(cdW6White, 0.34, 0.24, 0.72, 5, vtsX + side * 3.2, ctx.getHeight(vtsX + side * 3.2, vtsZ + 3.8) + 0.36, vtsZ + 3.8);
    addBox(cdW6Granite, 0.55, 1.05, 0.55, pierX + side * 4.8, ctx.getHeight(pierX + side * 4.8, 458.5) + 0.52, 458.5);
  }
  addCyl(cdW6Bronze, 0.45, 0.34, 0.85, 5, dtX, ctx.getHeight(dtX, dtZ - 8.5) + 0.42, dtZ - 8.5); // Đền Thờ axial censer
  // [1986–2000] Phú Hải East Guardhouse Veranda, Hòn Bảy Cạnh Turtle Gazebo (346, 456), Bến Đầm Cargo Jetty, Seawall Lamps & East Buoy
  addBox(cdW6Roof, 3.2, 0.20, 8.6, prisX + 10.5, prisY + 3.1, prisZ - 6.0);
  for (const oz of [-3.8, 0, 3.8]) {
    addCyl(cdW6Ochre, 0.12, 0.14, 3.25, 4, prisX + 11.8, prisY + 1.50, prisZ - 6.0 + oz);
  }
  const tgY = ctx.getHeight(346.0, 456.0);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(cdW6Wood, 0.08, 0.10, 2.9, 4, 346.0 + ox, tgY + 1.30, 456.0 + oz);
    }
  }
  const tgR = createHippedRoofGeometry(4.0, 3.6, 0.8, 0.4, 1.10);
  tgR.translate(346.0, tgY + 2.70, 456.0);
  cdW6Roof.push(tgR);
  addBox(cdW6Wood, 1.4, 0.42, 4.2, 349.5, 0.20, 442.0); // coral-reef patrol skiff
  // Bến Đầm Cargo-Crane Jetty (bdX + 6.5, bdZ + 4.5) + Coastal Supply Vessel
  addBox(cdW6Wood, 4.2, 0.24, 6.4, bdX + 6.5, 1.05, bdZ + 4.5);
  addCyl(cdW6Iron, 0.10, 0.14, 3.6, 4, bdX + 6.5, 2.85, bdZ + 4.5); // crane mast
  addBox(cdW6Iron, 0.14, 0.14, 3.2, bdX + 6.5, 4.35, bdZ + 5.8, 0, -0.35, 0); // derrick boom
  addBox(cdW6Wood, 2.4, 0.85, 7.2, bdX + 10.5, 0.42, bdZ + 6.5); // moored supply vessel
  for (const lx of [pierX - 28.0, pierX + 38.0]) {
    const ly = ctx.getHeight(lx, 462.0);
    addCyl(cdW6Iron, 0.06, 0.09, 3.8, 4, lx, ly + 1.85, 462.0);
    cdW6Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx, ly + 3.85, 462.0));
  }
  addCyl(cdW6Gold, 0.35, 0.48, 1.5, 5, pierX + 18.0, 0.65, 420.0); // offshore eastern channel buoy
  cdW6Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX + 18.0, 1.55, 420.0));
  cdW6Leaf.push(new THREE.ConeGeometry(0.55, 0.68, 5).translate(pierX + 32.0, ctx.getHeight(pierX + 32.0, 466.0) + 0.95, 466.0));

  // ==========================================================================
  // WAVE 7 REAL-PHOTO VISUAL QC UPGRADES (2374–2400) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cdW7Granite: THREE.BufferGeometry[] = [];
  const cdW7Ochre: THREE.BufferGeometry[] = [];
  const cdW7White: THREE.BufferGeometry[] = [];
  const cdW7Roof: THREE.BufferGeometry[] = [];
  const cdW7Stone: THREE.BufferGeometry[] = [];
  const cdW7Iron: THREE.BufferGeometry[] = [];
  const cdW7Glow: THREE.BufferGeometry[] = [];
  const cdW7Bronze: THREE.BufferGeometry[] = [];
  const cdW7Gold: THREE.BufferGeometry[] = [];
  const cdW7Wood: THREE.BufferGeometry[] = [];
  const cdW7Leaf: THREE.BufferGeometry[] = [];

  // [2374–2377] Tôn Đức Thắng West Arcade Pavilion #3 (pierX - 38, 466) with max-corner + deep stone skirt, Ferry Float & Lantern-Tower Arch
  const ap3X = pierX - 38.0;
  const ap3Z = 466.0;
  const ap3Y = Math.max(ctx.getHeight(ap3X - 3.6, ap3Z - 2.4), ctx.getHeight(ap3X + 3.6, ap3Z + 2.4));
  addBox(cdW7Stone, 8.0, 3.6, 5.4, ap3X, ap3Y - 1.7, ap3Z);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW7Ochre, 0.16, 0.18, 3.6, 4, ap3X + ox, ap3Y + 1.65, ap3Z + oz);
    }
  }
  const ap3R = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  ap3R.translate(ap3X, ap3Y + 3.45, ap3Z);
  cdW7Roof.push(ap3R);
  addBox(cdW7Wood, 2.6, 0.46, 0.56, ap3X, ap3Y + 0.23, ap3Z);
  addBox(cdW7Wood, 3.6, 0.24, 5.4, pierX + 8.5, 0.22, 424.0); // Outer ferry-landing float
  addBox(cdW7Wood, 1.8, 0.58, 5.2, pierX + 11.5, 0.28, 424.0); // Moored passenger boat
  const ltCdX = pierX + 18.0;
  const ltCdZ = 456.0;
  const ltCdY = ctx.getHeight(ltCdX, ltCdZ);
  addBox(cdW7Granite, 4.0, 0.42, 4.0, ltCdX, ltCdY + 0.21, ltCdZ);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cdW7Ochre, 0.12, 0.14, 3.2, 4, ltCdX + ox, ltCdY + 1.85, ltCdZ + oz);
    }
  }
  const ltCdR = createHippedRoofGeometry(4.6, 4.6, 0.8, 0.8, 1.35);
  ltCdR.translate(ltCdX, ltCdY + 3.40, ltCdZ);
  cdW7Roof.push(ltCdR);
  cdW7Glow.push(new THREE.BoxGeometry(0.32, 0.36, 0.32).translate(ltCdX, ltCdY + 2.45, ltCdZ));
  // [2378–2387] Hàng Dương North Vigil Pavilions (cx ± 18, cz + 6), Obelisk Wreath Altar, Governor's Garden Gazebos & Đền Thờ Lamps
  for (const side of [-1, 1]) {
    const vpCdX = cx + side * 18.0;
    const vpCdZ = cz + 6.0;
    const vpCdY = ctx.getHeight(vpCdX, vpCdZ);
    addBox(cdW7Granite, 4.2, 0.38, 4.2, vpCdX, vpCdY + 0.19, vpCdZ);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW7White, 0.10, 0.12, 2.9, 4, vpCdX + ox, vpCdY + 1.60, vpCdZ + oz);
      }
    }
    const vpCdR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.25);
    vpCdR.translate(vpCdX, vpCdY + 3.00, vpCdZ);
    cdW7Roof.push(vpCdR);
    addBox(cdW7Granite, 2.2, 0.46, 0.56, vpCdX, vpCdY + 0.60, vpCdZ);
    // Governor's Palace East/West Garden Gazebos (gpX ± 14.5, gpZ - 6)
    const ggX = gpX + side * 14.5;
    const ggZ = gpZ - 6.0;
    const ggY = ctx.getHeight(ggX, ggZ);
    for (const ox of [-1.4, 1.4]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(cdW7White, 0.10, 0.12, 2.9, 4, ggX + ox, ggY + 1.35, ggZ + oz);
      }
    }
    const ggR = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    ggR.translate(ggX, ggY + 2.75, ggZ);
    cdW7Roof.push(ggR);
    addCyl(cdW7Bronze, 0.12, 0.16, 2.6, 4, dtX + side * 5.5, ctx.getHeight(dtX + side * 5.5, dtZ - 8.5) + 1.25, dtZ - 8.5);
    addCyl(cdW7Bronze, 0.34, 0.24, 0.72, 5, cx + side * 7.5, ctx.getHeight(cx + side * 7.5, tqZ - 2.5) + 0.36, tqZ - 2.5);
  }
  addBox(cdW7Granite, 2.6, 0.72, 1.2, cx, ctx.getHeight(cx, cz - 8.5) + 0.36, cz - 8.5); // Obelisk wreath altar
  addBox(cdW7Granite, 4.8, 1.85, 0.45, vtsX, ctx.getHeight(vtsX, vtsZ - 4.2) + 0.92, vtsZ - 4.2); // Võ Thị Sáu screen wall
  // [2388–2400] Hòn Bảy Cạnh Info Kiosk (340, 458), Bến Đầm Fuel Jetty, Outer Seawall Lamps & Far-West Buoy
  const ikY = ctx.getHeight(340.0, 458.0);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(cdW7Wood, 0.08, 0.10, 2.8, 4, 340.0 + ox, ikY + 1.25, 458.0 + oz);
    }
  }
  const ikR = createHippedRoofGeometry(3.8, 3.4, 0.8, 0.4, 1.05);
  ikR.translate(340.0, ikY + 2.60, 458.0);
  cdW7Roof.push(ikR);
  addBox(cdW7Wood, 4.2, 0.24, 6.4, bdX - 10.5, 1.05, bdZ + 4.5); // Bến Đầm fuel-supply jetty
  addBox(cdW7Wood, 2.2, 0.82, 6.8, bdX - 14.5, 0.42, bdZ + 6.5); // Moored fishing boat
  for (const lx of [pierX - 36.0, pierX + 48.0]) {
    const ly = ctx.getHeight(lx, 462.0);
    addCyl(cdW7Iron, 0.06, 0.09, 3.8, 4, lx, ly + 1.85, 462.0);
    cdW7Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx, ly + 3.85, 462.0));
  }
  for (const bx7 of [pierX - 32.0, pierX + 42.0]) {
    addBox(cdW7Wood, 2.2, 0.46, 0.56, bx7, ctx.getHeight(bx7, 462.5) + 0.23, 462.5);
  }
  addCyl(cdW7Roof, 0.35, 0.48, 1.5, 5, pierX - 28.0, 0.65, 420.0); // Offshore far-west beacon buoy
  cdW7Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX - 28.0, 1.55, 420.0));
  cdW7Gold.push(new THREE.BoxGeometry(1.2, 0.65, 0.45).translate(298.0, ctx.getHeight(298.0, 486.0) + 0.55, 486.0));
  cdW7Leaf.push(new THREE.ConeGeometry(0.55, 0.68, 5).translate(pierX + 30.0, ctx.getHeight(pierX + 30.0, 466.0) + 0.95, 466.0));

  // ==========================================================================
  // WAVE 8 REAL-PHOTO VISUAL QC UPGRADES (2774–2800) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cdW8Granite: THREE.BufferGeometry[] = [];
  const cdW8Ochre: THREE.BufferGeometry[] = [];
  const cdW8White: THREE.BufferGeometry[] = [];
  const cdW8Roof: THREE.BufferGeometry[] = [];
  const cdW8Stone: THREE.BufferGeometry[] = [];
  const cdW8Iron: THREE.BufferGeometry[] = [];
  const cdW8Glow: THREE.BufferGeometry[] = [];
  const cdW8Bronze: THREE.BufferGeometry[] = [];
  const cdW8Gold: THREE.BufferGeometry[] = [];
  const cdW8Wood: THREE.BufferGeometry[] = [];
  const cdW8Leaf: THREE.BufferGeometry[] = [];

  // [2774–2777] Tôn Đức Thắng Far-East Arcade Pavilion #4 (pierX + 58, 466) with max-corner + deep stone skirt, West Ferry Float & Clock Arch
  const ap4X = pierX + 58.0;
  const ap4Z = 466.0;
  const ap4Y = Math.max(ctx.getHeight(ap4X - 3.6, ap4Z - 2.4), ctx.getHeight(ap4X + 3.6, ap4Z + 2.4));
  addBox(cdW8Stone, 8.0, 3.6, 5.4, ap4X, ap4Y - 1.7, ap4Z);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW8Ochre, 0.16, 0.18, 3.6, 4, ap4X + ox, ap4Y + 1.65, ap4Z + oz);
    }
  }
  const ap4R = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  ap4R.translate(ap4X, ap4Y + 3.45, ap4Z);
  cdW8Roof.push(ap4R);
  addBox(cdW8Wood, 2.6, 0.46, 0.56, ap4X, ap4Y + 0.23, ap4Z);
  addBox(cdW8Wood, 3.6, 0.24, 5.4, pierX - 8.5, 0.22, 424.0); // Outer west ferry-landing float
  addBox(cdW8Wood, 1.8, 0.58, 5.2, pierX - 11.5, 0.28, 424.0); // Moored passenger boat
  const ctCdX = pierX - 24.0;
  const ctCdZ = 456.0;
  const ctCdY = ctx.getHeight(ctCdX, ctCdZ);
  addBox(cdW8Granite, 4.0, 0.42, 4.0, ctCdX, ctCdY + 0.21, ctCdZ);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cdW8Ochre, 0.12, 0.14, 3.2, 4, ctCdX + ox, ctCdY + 1.85, ctCdZ + oz);
    }
  }
  const ctCdR = createHippedRoofGeometry(4.6, 4.6, 0.8, 0.8, 1.35);
  ctCdR.translate(ctCdX, ctCdY + 3.40, ctCdZ);
  cdW8Roof.push(ctCdR);
  cdW8Glow.push(new THREE.BoxGeometry(0.32, 0.36, 0.32).translate(ctCdX, ctCdY + 2.45, ctCdZ));
  // [2778–2787] Hàng Dương South Vigil Pavilions (cx ± 24, tqZ + 14), Obelisk Rear Plinth, Governor's North Gazebos & Đền Thờ Censers
  for (const side of [-1, 1]) {
    const svCdX = cx + side * 24.0;
    const svCdZ = tqZ + 14.0;
    const svCdY = ctx.getHeight(svCdX, svCdZ);
    addBox(cdW8Granite, 4.2, 0.38, 4.2, svCdX, svCdY + 0.19, svCdZ);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW8White, 0.10, 0.12, 2.9, 4, svCdX + ox, svCdY + 1.60, svCdZ + oz);
      }
    }
    const svCdR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.25);
    svCdR.translate(svCdX, svCdY + 3.00, svCdZ);
    cdW8Roof.push(svCdR);
    addBox(cdW8Granite, 2.2, 0.46, 0.56, svCdX, svCdY + 0.60, svCdZ);
    // Governor's Palace North-West/East Garden Gazebos (gpX ± 14.5, gpZ + 8)
    const gg8X = gpX + side * 14.5;
    const gg8Z = gpZ + 8.0;
    const gg8Y = ctx.getHeight(gg8X, gg8Z);
    for (const ox of [-1.4, 1.4]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(cdW8White, 0.10, 0.12, 2.9, 4, gg8X + ox, gg8Y + 1.35, gg8Z + oz);
      }
    }
    const gg8R = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    gg8R.translate(gg8X, gg8Y + 2.75, gg8Z);
    cdW8Roof.push(gg8R);
    addCyl(cdW8Bronze, 0.34, 0.24, 0.72, 5, dtX + side * 7.5, ctx.getHeight(dtX + side * 7.5, dtZ - 6.5) + 0.36, dtZ - 6.5);
    addCyl(cdW8Bronze, 0.34, 0.24, 0.72, 5, cx + side * 7.5, ctx.getHeight(cx + side * 7.5, tqZ + 2.5) + 0.36, tqZ + 2.5);
  }
  addBox(cdW8Granite, 2.6, 0.72, 1.2, cx, ctx.getHeight(cx, cz + 9.5) + 0.36, cz + 9.5); // Obelisk rear floral plinth
  // [2788–2800] Hòn Bảy Cạnh Coral-Reef Kiosk (334, 458), Bến Đầm Ice Jetty, Outer Seawall Lamps & Far-East Buoy
  const cr8Y = ctx.getHeight(334.0, 458.0);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(cdW8Wood, 0.08, 0.10, 2.8, 4, 334.0 + ox, cr8Y + 1.25, 458.0 + oz);
    }
  }
  const cr8R = createHippedRoofGeometry(3.8, 3.4, 0.8, 0.4, 1.05);
  cr8R.translate(334.0, cr8Y + 2.60, 458.0);
  cdW8Roof.push(cr8R);
  addBox(cdW8Wood, 4.2, 0.24, 6.4, bdX + 14.5, 1.05, bdZ + 4.5); // Bến Đầm ice-supply jetty
  addBox(cdW8Wood, 2.2, 0.82, 6.8, bdX + 18.5, 0.42, bdZ + 6.5); // Moored fishing boat
  for (const lx8 of [pierX - 46.0, pierX + 58.0]) {
    const ly8 = ctx.getHeight(lx8, 462.0);
    addCyl(cdW8Iron, 0.06, 0.09, 3.8, 4, lx8, ly8 + 1.85, 462.0);
    cdW8Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx8, ly8 + 3.85, 462.0));
  }
  for (const bx8 of [pierX - 42.0, pierX + 52.0]) {
    addBox(cdW8Wood, 2.2, 0.46, 0.56, bx8, ctx.getHeight(bx8, 462.5) + 0.23, 462.5);
  }
  addCyl(cdW8Gold, 0.35, 0.48, 1.5, 5, pierX + 32.0, 0.65, 420.0); // Offshore far-east beacon buoy
  cdW8Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX + 32.0, 1.55, 420.0));
  cdW8Gold.push(new THREE.BoxGeometry(1.2, 0.65, 0.45).translate(306.0, ctx.getHeight(306.0, 486.0) + 0.55, 486.0));
  cdW8Leaf.push(new THREE.ConeGeometry(0.55, 0.68, 5).translate(pierX + 36.0, ctx.getHeight(pierX + 36.0, 466.0) + 0.95, 466.0));

  // ==========================================================================
  // WAVE 9 REAL-PHOTO VISUAL QC UPGRADES (3174–3200) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cdW9Granite: THREE.BufferGeometry[] = [];
  const cdW9Ochre: THREE.BufferGeometry[] = [];
  const cdW9White: THREE.BufferGeometry[] = [];
  const cdW9Roof: THREE.BufferGeometry[] = [];
  const cdW9Stone: THREE.BufferGeometry[] = [];
  const cdW9Iron: THREE.BufferGeometry[] = [];
  const cdW9Glow: THREE.BufferGeometry[] = [];
  const cdW9Bronze: THREE.BufferGeometry[] = [];
  const cdW9Gold: THREE.BufferGeometry[] = [];
  const cdW9Wood: THREE.BufferGeometry[] = [];
  const cdW9Leaf: THREE.BufferGeometry[] = [];

  // [3174–3177] Tôn Đức Thắng Far-West Arcade Pavilion #5 (pierX - 54, 466) with max-corner + deep stone skirt, East Ferry Float & Bell Arch
  const ap5X = pierX - 54.0;
  const ap5Z = 466.0;
  const ap5Y = Math.max(ctx.getHeight(ap5X - 3.6, ap5Z - 2.4), ctx.getHeight(ap5X + 3.6, ap5Z + 2.4));
  addBox(cdW9Stone, 8.0, 3.6, 5.4, ap5X, ap5Y - 1.7, ap5Z);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW9Ochre, 0.16, 0.18, 3.6, 4, ap5X + ox, ap5Y + 1.65, ap5Z + oz);
    }
  }
  const ap5R = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  ap5R.translate(ap5X, ap5Y + 3.45, ap5Z);
  cdW9Roof.push(ap5R);
  addBox(cdW9Wood, 2.6, 0.46, 0.56, ap5X, ap5Y + 0.23, ap5Z);
  addBox(cdW9Wood, 3.6, 0.24, 5.4, pierX + 8.5, 0.22, 424.0); // Outer east ferry-landing float
  addBox(cdW9Wood, 1.8, 0.58, 5.2, pierX + 11.5, 0.28, 424.0); // Moored passenger boat
  const baCdX = pierX + 24.0;
  const baCdZ = 456.0;
  const baCdY = ctx.getHeight(baCdX, baCdZ);
  addBox(cdW9Granite, 4.0, 0.42, 4.0, baCdX, baCdY + 0.21, baCdZ);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cdW9Ochre, 0.12, 0.14, 3.2, 4, baCdX + ox, baCdY + 1.85, baCdZ + oz);
    }
  }
  const baCdR = createHippedRoofGeometry(4.6, 4.6, 0.8, 0.8, 1.35);
  baCdR.translate(baCdX, baCdY + 3.40, baCdZ);
  cdW9Roof.push(baCdR);
  cdW9Glow.push(new THREE.BoxGeometry(0.32, 0.36, 0.32).translate(baCdX, baCdY + 2.45, baCdZ));
  // [3178–3187] Hàng Dương North Vigil Pavilions (cx ± 24, tqZ + 38), Obelisk Front Plinth, Governor's South Gazebos & Đền Thờ Lanterns
  for (const side of [-1, 1]) {
    const nvCdX = cx + side * 24.0;
    const nvCdZ = tqZ + 38.0;
    const nvCdY = ctx.getHeight(nvCdX, nvCdZ);
    addBox(cdW9Granite, 4.2, 0.38, 4.2, nvCdX, nvCdY + 0.19, nvCdZ);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW9White, 0.10, 0.12, 2.9, 4, nvCdX + ox, nvCdY + 1.60, nvCdZ + oz);
      }
    }
    const nvCdR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.25);
    nvCdR.translate(nvCdX, nvCdY + 3.00, nvCdZ);
    cdW9Roof.push(nvCdR);
    addBox(cdW9Granite, 2.2, 0.46, 0.56, nvCdX, nvCdY + 0.60, nvCdZ);
    // Governor's Palace South-West/East Garden Gazebos (gpX ± 14.5, gpZ - 8)
    const gg9X = gpX + side * 14.5;
    const gg9Z = gpZ - 8.0;
    const gg9Y = ctx.getHeight(gg9X, gg9Z);
    for (const ox of [-1.4, 1.4]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(cdW9White, 0.10, 0.12, 2.9, 4, gg9X + ox, gg9Y + 1.35, gg9Z + oz);
      }
    }
    const gg9R = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    gg9R.translate(gg9X, gg9Y + 2.75, gg9Z);
    cdW9Roof.push(gg9R);
    addCyl(cdW9Granite, 0.22, 0.28, 1.85, 4, dtX + side * 9.5, ctx.getHeight(dtX + side * 9.5, dtZ - 6.5) + 0.92, dtZ - 6.5);
    addCyl(cdW9Bronze, 0.34, 0.24, 0.72, 5, cx + side * 9.5, ctx.getHeight(cx + side * 9.5, tqZ - 2.5) + 0.36, tqZ - 2.5);
  }
  addBox(cdW9Granite, 2.6, 0.72, 1.2, cx, ctx.getHeight(cx, cz - 9.5) + 0.36, cz - 9.5); // Obelisk front floral plinth
  // [3188–3200] Hòn Bảy Cạnh Sea-Turtle Conservation Kiosk (344, 458), Bến Đầm Fuel Jetty, Outer Seawall Lamps & Far-West Buoy
  const tc9Y = ctx.getHeight(344.0, 458.0);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(cdW9Wood, 0.08, 0.10, 2.8, 4, 344.0 + ox, tc9Y + 1.25, 458.0 + oz);
    }
  }
  const tc9R = createHippedRoofGeometry(3.8, 3.4, 0.8, 0.4, 1.05);
  tc9R.translate(344.0, tc9Y + 2.60, 458.0);
  cdW9Roof.push(tc9R);
  addBox(cdW9Wood, 4.2, 0.24, 6.4, bdX - 14.5, 1.05, bdZ + 4.5); // Bến Đầm fuel-supply jetty
  addBox(cdW9Wood, 2.2, 0.82, 6.8, bdX - 18.5, 0.42, bdZ + 6.5); // Moored fishing boat
  for (const lx9 of [pierX - 54.0, pierX + 64.0]) {
    const ly9 = ctx.getHeight(lx9, 462.0);
    addCyl(cdW9Iron, 0.06, 0.09, 3.8, 4, lx9, ly9 + 1.85, 462.0);
    cdW9Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx9, ly9 + 3.85, 462.0));
  }
  for (const bx9 of [pierX - 50.0, pierX + 60.0]) {
    addBox(cdW9Wood, 2.2, 0.46, 0.56, bx9, ctx.getHeight(bx9, 462.5) + 0.23, 462.5);
  }
  addCyl(cdW9Gold, 0.35, 0.48, 1.5, 5, pierX - 32.0, 0.65, 420.0); // Offshore far-west beacon buoy
  cdW9Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX - 32.0, 1.55, 420.0));
  cdW9Gold.push(new THREE.BoxGeometry(1.4, 0.65, 0.55).translate(294.0, ctx.getHeight(294.0, 486.0) + 0.55, 486.0));
  cdW9Leaf.push(new THREE.ConeGeometry(0.55, 0.68, 5).translate(pierX + 24.0, ctx.getHeight(pierX + 24.0, 466.0) + 0.95, 466.0));

  // ==========================================================================
  // WAVE 10 REAL-PHOTO VISUAL QC UPGRADES (3574–3600) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cdW10Granite: THREE.BufferGeometry[] = [];
  const cdW10Ochre: THREE.BufferGeometry[] = [];
  const cdW10White: THREE.BufferGeometry[] = [];
  const cdW10Roof: THREE.BufferGeometry[] = [];
  const cdW10Stone: THREE.BufferGeometry[] = [];
  const cdW10Iron: THREE.BufferGeometry[] = [];
  const cdW10Glow: THREE.BufferGeometry[] = [];
  const cdW10Bronze: THREE.BufferGeometry[] = [];
  const cdW10Gold: THREE.BufferGeometry[] = [];
  const cdW10Wood: THREE.BufferGeometry[] = [];
  const cdW10Leaf: THREE.BufferGeometry[] = [];

  // [3574–3577][3596] Tôn Đức Thắng Far-East Arcade Pavilion #6 (pierX + 68, 466) on max(getHeight) + 3.6m skirt, Pier 914 North Float & West Lantern Arch
  const ap6X = pierX + 68.0;
  const ap6Z = 466.0;
  const ap6Y = Math.max(ctx.getHeight(ap6X - 3.6, ap6Z - 2.4), ctx.getHeight(ap6X + 3.6, ap6Z + 2.4));
  addBox(cdW10Stone, 8.0, 3.6, 5.4, ap6X, ap6Y - 1.7, ap6Z);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW10Ochre, 0.16, 0.18, 3.6, 4, ap6X + ox, ap6Y + 1.65, ap6Z + oz);
    }
  }
  const ap6R = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  ap6R.translate(ap6X, ap6Y + 3.45, ap6Z);
  cdW10Roof.push(ap6R);
  addBox(cdW10Wood, 2.6, 0.46, 0.56, ap6X, ap6Y + 0.23, ap6Z);
  addBox(cdW10Wood, 3.6, 0.24, 5.4, pierX + 8.5, 0.22, 416.0); // [3575] Outer-North ferry-landing float
  addBox(cdW10Wood, 1.8, 0.58, 5.2, pierX + 11.5, 0.28, 416.0); // [3576] Moored passenger ferry boat
  for (const bx10 of [pierX - 4.0, pierX + 4.0]) {
    addCyl(cdW10Iron, 0.14, 0.18, 0.65, 4, bx10, 1.15, 418.0); // [3596] Pier 914 outer mooring bollards
  }
  const laCdX = pierX - 34.0;
  const laCdZ = 456.0;
  const laCdY = ctx.getHeight(laCdX, laCdZ);
  addBox(cdW10Granite, 4.0, 0.42, 4.0, laCdX, laCdY + 0.21, laCdZ); // [3577] Far-West Colonial Lantern Arch
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cdW10Ochre, 0.12, 0.14, 3.2, 4, laCdX + ox, laCdY + 1.85, laCdZ + oz);
    }
  }
  const laCdR = createHippedRoofGeometry(4.6, 4.6, 0.8, 0.8, 1.35);
  laCdR.translate(laCdX, laCdY + 3.40, laCdZ);
  cdW10Roof.push(laCdR);
  cdW10Glow.push(new THREE.BoxGeometry(0.32, 0.36, 0.32).translate(laCdX, laCdY + 2.45, laCdZ));
  // [3578–3585][3597–3600] Hàng Dương Far-Outer Vigil Pavilions, Governor's Far-Outer Gazebos & Benches, Đền Thờ Lanterns, Censers, Plinths & Võ Thị Sáu Tables
  for (const side of [-1, 1]) {
    const fvCdX = cx + side * 32.0;
    const fvCdZ = tqZ + 26.0;
    const fvCdY = ctx.getHeight(fvCdX, fvCdZ);
    addBox(cdW10Granite, 4.2, 0.38, 4.2, fvCdX, fvCdY + 0.19, fvCdZ); // [3578][3579]
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW10White, 0.10, 0.12, 2.9, 4, fvCdX + ox, fvCdY + 1.60, fvCdZ + oz);
      }
    }
    const fvCdR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.25);
    fvCdR.translate(fvCdX, fvCdY + 3.00, fvCdZ);
    cdW10Roof.push(fvCdR);
    addBox(cdW10Granite, 2.2, 0.46, 0.56, fvCdX, fvCdY + 0.60, fvCdZ);

    const gg10X = gpX + side * 22.0;
    const gg10Z = gpZ;
    const gg10Y = ctx.getHeight(gg10X, gg10Z);
    for (const ox of [-1.4, 1.4]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(cdW10White, 0.10, 0.12, 2.9, 4, gg10X + ox, gg10Y + 1.35, gg10Z + oz); // [3580][3581]
      }
    }
    const gg10R = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    gg10R.translate(gg10X, gg10Y + 2.75, gg10Z);
    cdW10Roof.push(gg10R);
    addBox(cdW10Granite, 2.0, 0.46, 0.56, gg10X, ctx.getHeight(gg10X, gpZ - 4.0) + 0.23, gpZ - 4.0); // [3599][3600]
    addCyl(cdW10Granite, 0.22, 0.28, 1.85, 4, dtX + side * 11.5, ctx.getHeight(dtX + side * 11.5, dtZ - 6.5) + 0.92, dtZ - 6.5); // [3582]
    addCyl(cdW10Bronze, 0.34, 0.24, 0.72, 5, cx + side * 11.5, ctx.getHeight(cx + side * 11.5, tqZ + 2.5) + 0.36, tqZ + 2.5); // [3583]
    addBox(cdW10Granite, 2.2, 0.72, 1.1, cx + side * 9.5, ctx.getHeight(cx + side * 9.5, cz) + 0.36, cz); // [3584][3585]
    addBox(cdW10Granite, 1.4, 0.72, 0.85, vtsX + side * 4.5, ctx.getHeight(vtsX + side * 4.5, vtsZ) + 0.36, vtsZ); // [3597][3598]
  }
  // [3586–3595] Hòn Bảy Cạnh Mangrove-Research Kiosk, Bến Đầm Outer-East Jetty & Boat, Seawall Lamps/Benches, Golden Buoy, Plaque & Shrub
  const mk10Y = ctx.getHeight(352.0, 458.0);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(cdW10Wood, 0.08, 0.10, 2.8, 4, 352.0 + ox, mk10Y + 1.25, 458.0 + oz); // [3586]
    }
  }
  const mk10R = createHippedRoofGeometry(3.8, 3.4, 0.8, 0.4, 1.05);
  mk10R.translate(352.0, mk10Y + 2.60, 458.0);
  cdW10Roof.push(mk10R);
  addBox(cdW10Wood, 4.2, 0.24, 6.4, bdX + 22.0, 1.05, bdZ + 4.5); // [3587] Bến Đầm Outer-East Supply Jetty
  addBox(cdW10Wood, 2.2, 0.82, 6.8, bdX + 26.0, 0.42, bdZ + 6.5); // [3588] Moored wooden fishing boat
  for (const lx10 of [pierX - 62.0, pierX + 72.0]) {
    const ly10 = ctx.getHeight(lx10, 462.0);
    addCyl(cdW10Iron, 0.06, 0.09, 3.8, 4, lx10, ly10 + 1.85, 462.0); // [3589][3590]
    cdW10Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx10, ly10 + 3.85, 462.0));
  }
  for (const bx10 of [pierX - 58.0, pierX + 68.0]) {
    addBox(cdW10Wood, 2.2, 0.46, 0.56, bx10, ctx.getHeight(bx10, 462.5) + 0.23, 462.5); // [3591][3592]
  }
  addCyl(cdW10Gold, 0.35, 0.48, 1.5, 5, pierX + 42.0, 0.65, 420.0); // [3593] Offshore Far-East golden beacon buoy
  cdW10Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX + 42.0, 1.55, 420.0));
  cdW10Bronze.push(new THREE.BoxGeometry(1.4, 0.65, 0.55).translate(312.0, ctx.getHeight(312.0, 486.0) + 0.55, 486.0)); // [3594] Marine-Park bronze plaque
  cdW10Leaf.push(new THREE.ConeGeometry(0.55, 0.68, 5).translate(pierX + 44.0, ctx.getHeight(pierX + 44.0, 466.0) + 0.95, 466.0)); // [3595] Sea-almond shrub

  // ==========================================================================
  // WAVE 11 REAL-PHOTO VISUAL QC UPGRADES (3974–4000) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cdW11Granite: THREE.BufferGeometry[] = [];
  const cdW11Ochre: THREE.BufferGeometry[] = [];
  const cdW11White: THREE.BufferGeometry[] = [];
  const cdW11Roof: THREE.BufferGeometry[] = [];
  const cdW11Stone: THREE.BufferGeometry[] = [];
  const cdW11Iron: THREE.BufferGeometry[] = [];
  const cdW11Glow: THREE.BufferGeometry[] = [];
  const cdW11Bronze: THREE.BufferGeometry[] = [];
  const cdW11Gold: THREE.BufferGeometry[] = [];
  const cdW11Wood: THREE.BufferGeometry[] = [];
  const cdW11Leaf: THREE.BufferGeometry[] = [];

  // [3974–3977][3996] Tôn Đức Thắng Far-East Arcade Pavilion #7 (pierX + 78, 466) on max(getHeight) + 3.6m skirt, Pier 914 NW Float & West Lantern Arch #2
  const ap7X = pierX + 78.0;
  const ap7Z = 466.0;
  const ap7Y = Math.max(ctx.getHeight(ap7X - 3.6, ap7Z - 2.4), ctx.getHeight(ap7X + 3.6, ap7Z + 2.4));
  addBox(cdW11Stone, 8.0, 3.6, 5.4, ap7X, ap7Y - 1.7, ap7Z);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW11Ochre, 0.16, 0.18, 3.6, 4, ap7X + ox, ap7Y + 1.65, ap7Z + oz);
    }
  }
  const ap7R = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  ap7R.translate(ap7X, ap7Y + 3.45, ap7Z);
  cdW11Roof.push(ap7R);
  addBox(cdW11Wood, 2.6, 0.46, 0.56, ap7X, ap7Y + 0.23, ap7Z);
  addBox(cdW11Wood, 3.6, 0.24, 5.4, pierX - 8.5, 0.22, 416.0);
  addBox(cdW11Wood, 1.8, 0.58, 5.2, pierX - 11.5, 0.28, 416.0);
  for (const bx11 of [pierX - 4.0, pierX + 4.0]) {
    addCyl(cdW11Iron, 0.14, 0.18, 0.65, 4, bx11, 1.15, 412.0);
  }
  const la11CdX = pierX - 44.0;
  const la11CdZ = 456.0;
  const la11CdY = ctx.getHeight(la11CdX, la11CdZ);
  addBox(cdW11Granite, 4.0, 0.42, 4.0, la11CdX, la11CdY + 0.21, la11CdZ);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cdW11Ochre, 0.12, 0.14, 3.2, 4, la11CdX + ox, la11CdY + 1.85, la11CdZ + oz);
    }
  }
  const la11CdR = createHippedRoofGeometry(4.6, 4.6, 0.8, 0.8, 1.35);
  la11CdR.translate(la11CdX, la11CdY + 3.40, la11CdZ);
  cdW11Roof.push(la11CdR);
  cdW11Glow.push(new THREE.BoxGeometry(0.32, 0.36, 0.32).translate(la11CdX, la11CdY + 2.45, la11CdZ));
  // [3978–3985][3997–4000] Hàng Dương Far-Outer Vigil Pavilions #2, Governor's Far-Outer Gazebos #2, Đền Thờ Lanterns, Censers, Plinths & Võ Thị Sáu Tables
  for (const side of [-1, 1]) {
    const fv11CdX = cx + side * 40.0;
    const fv11CdZ = tqZ + 26.0;
    const fv11CdY = ctx.getHeight(fv11CdX, fv11CdZ);
    addBox(cdW11Granite, 4.2, 0.38, 4.2, fv11CdX, fv11CdY + 0.19, fv11CdZ);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW11White, 0.10, 0.12, 2.9, 4, fv11CdX + ox, fv11CdY + 1.60, fv11CdZ + oz);
      }
    }
    const fv11CdR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.25);
    fv11CdR.translate(fv11CdX, fv11CdY + 3.00, fv11CdZ);
    cdW11Roof.push(fv11CdR);
    addBox(cdW11Granite, 2.2, 0.46, 0.56, fv11CdX, fv11CdY + 0.60, fv11CdZ);

    const gg11X = gpX + side * 28.0;
    const gg11Z = gpZ;
    const gg11Y = ctx.getHeight(gg11X, gg11Z);
    for (const ox of [-1.4, 1.4]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(cdW11White, 0.10, 0.12, 2.9, 4, gg11X + ox, gg11Y + 1.35, gg11Z + oz);
      }
    }
    const gg11R = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    gg11R.translate(gg11X, gg11Y + 2.75, gg11Z);
    cdW11Roof.push(gg11R);
    addBox(cdW11Granite, 2.0, 0.46, 0.56, gg11X, ctx.getHeight(gg11X, gpZ - 4.0) + 0.23, gpZ - 4.0);
    addCyl(cdW11Granite, 0.22, 0.28, 1.85, 4, dtX + side * 15.5, ctx.getHeight(dtX + side * 15.5, dtZ - 6.5) + 0.92, dtZ - 6.5);
    addCyl(cdW11Bronze, 0.34, 0.24, 0.72, 5, cx + side * 15.5, ctx.getHeight(cx + side * 15.5, tqZ + 2.5) + 0.36, tqZ + 2.5);
    addBox(cdW11Granite, 2.2, 0.72, 1.1, cx + side * 13.5, ctx.getHeight(cx + side * 13.5, cz) + 0.36, cz);
    addBox(cdW11Granite, 1.4, 0.72, 0.85, vtsX + side * 7.5, ctx.getHeight(vtsX + side * 7.5, vtsZ) + 0.36, vtsZ);
  }
  // [3986–3995] Hòn Bảy Cạnh Coral-Research Kiosk, Bến Đầm Outer-East Jetty #2 & Boat, Seawall Lamps/Benches, Golden Buoy, Plaque & Shrub
  const mk11Y = ctx.getHeight(358.0, 458.0);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(cdW11Wood, 0.08, 0.10, 2.8, 4, 358.0 + ox, mk11Y + 1.25, 458.0 + oz);
    }
  }
  const mk11R = createHippedRoofGeometry(3.8, 3.4, 0.8, 0.4, 1.05);
  mk11R.translate(358.0, mk11Y + 2.60, 458.0);
  cdW11Roof.push(mk11R);
  addBox(cdW11Wood, 4.2, 0.24, 6.4, bdX + 30.0, 1.05, bdZ + 4.5);
  addBox(cdW11Wood, 2.2, 0.82, 6.8, bdX + 34.0, 0.42, bdZ + 6.5);
  for (const lx11 of [pierX - 72.0, pierX + 82.0]) {
    const ly11 = ctx.getHeight(lx11, 462.0);
    addCyl(cdW11Iron, 0.06, 0.09, 3.8, 4, lx11, ly11 + 1.85, 462.0);
    cdW11Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx11, ly11 + 3.85, 462.0));
  }
  for (const bx11 of [pierX - 68.0, pierX + 78.0]) {
    addBox(cdW11Wood, 2.2, 0.46, 0.56, bx11, ctx.getHeight(bx11, 462.5) + 0.23, 462.5);
  }
  addCyl(cdW11Gold, 0.35, 0.48, 1.5, 5, pierX + 52.0, 0.65, 420.0);
  cdW11Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX + 52.0, 1.55, 420.0));
  cdW11Bronze.push(new THREE.BoxGeometry(1.4, 0.65, 0.55).translate(320.0, ctx.getHeight(320.0, 486.0) + 0.55, 486.0));
  cdW11Leaf.push(new THREE.ConeGeometry(0.55, 0.68, 5).translate(pierX + 52.0, ctx.getHeight(pierX + 52.0, 466.0) + 0.95, 466.0));

  // ==========================================================================
  // WAVE 12 REAL-PHOTO VISUAL QC UPGRADES (4374–4400) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cdW12Granite: THREE.BufferGeometry[] = [];
  const cdW12Ochre: THREE.BufferGeometry[] = [];
  const cdW12White: THREE.BufferGeometry[] = [];
  const cdW12Roof: THREE.BufferGeometry[] = [];
  const cdW12Stone: THREE.BufferGeometry[] = [];
  const cdW12Iron: THREE.BufferGeometry[] = [];
  const cdW12Glow: THREE.BufferGeometry[] = [];
  const cdW12Bronze: THREE.BufferGeometry[] = [];
  const cdW12Gold: THREE.BufferGeometry[] = [];
  const cdW12Wood: THREE.BufferGeometry[] = [];
  const cdW12Leaf: THREE.BufferGeometry[] = [];

  // [4374–4378] Tôn Đức Thắng Far-East Arcade Pavilion #8 (pierX + 88, 466) on max(getHeight) + 3.6m skirt, Pier 914 Outer-West Float & West Lantern Arch #3
  const ap8X = pierX + 88.0;
  const ap8Z = 466.0;
  const ap8Y = Math.max(ctx.getHeight(ap8X - 3.6, ap8Z - 2.4), ctx.getHeight(ap8X + 3.6, ap8Z + 2.4));
  addBox(cdW12Stone, 8.0, 3.6, 5.4, ap8X, ap8Y - 1.7, ap8Z);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW12Ochre, 0.16, 0.18, 3.6, 4, ap8X + ox, ap8Y + 1.65, ap8Z + oz);
    }
  }
  const ap8R = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  ap8R.translate(ap8X, ap8Y + 3.45, ap8Z);
  cdW12Roof.push(ap8R);
  addBox(cdW12Wood, 2.6, 0.46, 0.56, ap8X, ap8Y + 0.23, ap8Z);
  addBox(cdW12Wood, 3.6, 0.24, 5.4, pierX - 8.5, 0.22, 408.0);
  addBox(cdW12Wood, 1.8, 0.58, 5.2, pierX - 11.5, 0.28, 408.0);
  for (const bx12 of [pierX - 4.0, pierX + 4.0]) {
    addCyl(cdW12Iron, 0.14, 0.18, 0.65, 4, bx12, 1.15, 406.0);
  }
  const la12CdX = pierX - 54.0;
  const la12CdZ = 456.0;
  const la12CdY = ctx.getHeight(la12CdX, la12CdZ);
  addBox(cdW12Granite, 4.0, 0.42, 4.0, la12CdX, la12CdY + 0.21, la12CdZ);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cdW12Ochre, 0.12, 0.14, 3.2, 4, la12CdX + ox, la12CdY + 1.85, la12CdZ + oz);
    }
  }
  const la12CdR = createHippedRoofGeometry(4.6, 4.6, 0.8, 0.8, 1.35);
  la12CdR.translate(la12CdX, la12CdY + 3.40, la12CdZ);
  cdW12Roof.push(la12CdR);
  cdW12Glow.push(new THREE.BoxGeometry(0.32, 0.36, 0.32).translate(la12CdX, la12CdY + 2.45, la12CdZ));
  // [4379–4388] Hàng Dương Far-Outer Vigil Pavilions #3, Governor's Far-Outer Gazebos #3, Đền Thờ Lanterns, Censers, Plinths & Võ Thị Sáu Tables
  for (const side of [-1, 1]) {
    const fv12CdX = cx + side * 48.0;
    const fv12CdZ = tqZ + 26.0;
    const fv12CdY = ctx.getHeight(fv12CdX, fv12CdZ);
    addBox(cdW12Granite, 4.2, 0.38, 4.2, fv12CdX, fv12CdY + 0.19, fv12CdZ);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW12White, 0.10, 0.12, 2.9, 4, fv12CdX + ox, fv12CdY + 1.60, fv12CdZ + oz);
      }
    }
    const fv12CdR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.25);
    fv12CdR.translate(fv12CdX, fv12CdY + 3.00, fv12CdZ);
    cdW12Roof.push(fv12CdR);
    addBox(cdW12Granite, 2.2, 0.46, 0.56, fv12CdX, fv12CdY + 0.60, fv12CdZ);

    const gg12X = gpX + side * 34.0;
    const gg12Z = gpZ;
    const gg12Y = ctx.getHeight(gg12X, gg12Z);
    for (const ox of [-1.4, 1.4]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(cdW12White, 0.10, 0.12, 2.9, 4, gg12X + ox, gg12Y + 1.35, gg12Z + oz);
      }
    }
    const gg12R = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    gg12R.translate(gg12X, gg12Y + 2.75, gg12Z);
    cdW12Roof.push(gg12R);
    addBox(cdW12Granite, 2.0, 0.46, 0.56, gg12X, ctx.getHeight(gg12X, gpZ - 4.0) + 0.23, gpZ - 4.0);
    addCyl(cdW12Granite, 0.22, 0.28, 1.85, 4, dtX + side * 19.5, ctx.getHeight(dtX + side * 19.5, dtZ - 6.5) + 0.92, dtZ - 6.5);
    addCyl(cdW12Bronze, 0.34, 0.24, 0.72, 5, cx + side * 19.5, ctx.getHeight(cx + side * 19.5, tqZ + 2.5) + 0.36, tqZ + 2.5);
    addBox(cdW12Granite, 2.2, 0.72, 1.1, cx + side * 17.5, ctx.getHeight(cx + side * 17.5, cz) + 0.36, cz);
    addBox(cdW12Granite, 1.4, 0.72, 0.85, vtsX + side * 10.5, ctx.getHeight(vtsX + side * 10.5, vtsZ) + 0.36, vtsZ);
  }
  // [4389–4400] Hòn Bảy Cạnh Seagrass-Research Kiosk, Bến Đầm Outer-East Jetty #3 & Boat, Seawall Lamps/Benches, Golden Buoy, Plaque & Shrub
  const mk12Y = ctx.getHeight(366.0, 458.0);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(cdW12Wood, 0.08, 0.10, 2.8, 4, 366.0 + ox, mk12Y + 1.25, 458.0 + oz);
    }
  }
  const mk12R = createHippedRoofGeometry(3.8, 3.4, 0.8, 0.4, 1.05);
  mk12R.translate(366.0, mk12Y + 2.60, 458.0);
  cdW12Roof.push(mk12R);
  addBox(cdW12Wood, 4.2, 0.24, 6.4, bdX + 38.0, 1.05, bdZ + 4.5);
  addBox(cdW12Wood, 2.2, 0.82, 6.8, bdX + 42.0, 0.42, bdZ + 6.5);
  for (const lx12 of [pierX - 82.0, pierX + 92.0]) {
    const ly12 = ctx.getHeight(lx12, 462.0);
    addCyl(cdW12Iron, 0.06, 0.09, 3.8, 4, lx12, ly12 + 1.85, 462.0);
    cdW12Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx12, ly12 + 3.85, 462.0));
  }
  for (const bx12 of [pierX - 78.0, pierX + 88.0]) {
    addBox(cdW12Wood, 2.2, 0.46, 0.56, bx12, ctx.getHeight(bx12, 462.5) + 0.23, 462.5);
  }
  addCyl(cdW12Gold, 0.35, 0.48, 1.5, 5, pierX + 62.0, 0.65, 420.0);
  cdW12Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX + 62.0, 1.55, 420.0));
  cdW12Bronze.push(new THREE.BoxGeometry(1.4, 0.65, 0.55).translate(328.0, ctx.getHeight(328.0, 486.0) + 0.55, 486.0));
  cdW12Leaf.push(new THREE.ConeGeometry(0.55, 0.68, 5).translate(pierX + 60.0, ctx.getHeight(pierX + 60.0, 466.0) + 0.95, 466.0));

  // ==========================================================================
  // WAVE 13 REAL-PHOTO VISUAL QC UPGRADES (4774–4800) — Ultra-Lean, castShadow=false
  // ==========================================================================
  const cdW13Granite: THREE.BufferGeometry[] = [];
  const cdW13Ochre: THREE.BufferGeometry[] = [];
  const cdW13White: THREE.BufferGeometry[] = [];
  const cdW13Roof: THREE.BufferGeometry[] = [];
  const cdW13Stone: THREE.BufferGeometry[] = [];
  const cdW13Iron: THREE.BufferGeometry[] = [];
  const cdW13Glow: THREE.BufferGeometry[] = [];
  const cdW13Bronze: THREE.BufferGeometry[] = [];
  const cdW13Gold: THREE.BufferGeometry[] = [];
  const cdW13Wood: THREE.BufferGeometry[] = [];
  const cdW13Leaf: THREE.BufferGeometry[] = [];

  // [4774–4778] Tôn Đức Thắng Far-East Arcade Pavilion #9 (pierX + 98, 466) on max(getHeight) + 3.6m skirt, Pier 914 Outer-West Float #2 & West Lantern Arch #4
  const ap9X = pierX + 98.0;
  const ap9Z = 466.0;
  const ap9Y = Math.max(ctx.getHeight(ap9X - 3.6, ap9Z - 2.4), ctx.getHeight(ap9X + 3.6, ap9Z + 2.4));
  addBox(cdW13Stone, 8.0, 3.6, 5.4, ap9X, ap9Y - 1.7, ap9Z);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW13Ochre, 0.16, 0.18, 3.6, 4, ap9X + ox, ap9Y + 1.65, ap9Z + oz);
    }
  }
  const ap9R = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  ap9R.translate(ap9X, ap9Y + 3.45, ap9Z);
  cdW13Roof.push(ap9R);
  addBox(cdW13Wood, 2.6, 0.46, 0.56, ap9X, ap9Y + 0.23, ap9Z);
  addBox(cdW13Wood, 3.6, 0.24, 5.4, pierX - 8.5, 0.22, 400.0);
  addBox(cdW13Wood, 1.8, 0.58, 5.2, pierX - 11.5, 0.28, 400.0);
  for (const bx13 of [pierX - 4.0, pierX + 4.0]) {
    addCyl(cdW13Iron, 0.14, 0.18, 0.65, 4, bx13, 1.15, 400.0);
  }
  const la13CdX = pierX - 64.0;
  const la13CdZ = 456.0;
  const la13CdY = ctx.getHeight(la13CdX, la13CdZ);
  addBox(cdW13Granite, 4.0, 0.42, 4.0, la13CdX, la13CdY + 0.21, la13CdZ);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cdW13Ochre, 0.12, 0.14, 3.2, 4, la13CdX + ox, la13CdY + 1.85, la13CdZ + oz);
    }
  }
  const la13CdR = createHippedRoofGeometry(4.6, 4.6, 0.8, 0.8, 1.35);
  la13CdR.translate(la13CdX, la13CdY + 3.40, la13CdZ);
  cdW13Roof.push(la13CdR);
  cdW13Glow.push(new THREE.BoxGeometry(0.32, 0.36, 0.32).translate(la13CdX, la13CdY + 2.45, la13CdZ));
  // [4779–4788] Hàng Dương Far-Outer Vigil Pavilions #4, Governor's Far-Outer Gazebos #4, Đền Thờ Lanterns, Censers, Plinths & Võ Thị Sáu Tables
  for (const side of [-1, 1]) {
    const fv13CdX = cx + side * 56.0;
    const fv13CdZ = tqZ + 26.0;
    const fv13CdY = ctx.getHeight(fv13CdX, fv13CdZ);
    addBox(cdW13Granite, 4.2, 0.38, 4.2, fv13CdX, fv13CdY + 0.19, fv13CdZ);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW13White, 0.10, 0.12, 2.9, 4, fv13CdX + ox, fv13CdY + 1.60, fv13CdZ + oz);
      }
    }
    const fv13CdR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.25);
    fv13CdR.translate(fv13CdX, fv13CdY + 3.00, fv13CdZ);
    cdW13Roof.push(fv13CdR);
    addBox(cdW13Granite, 2.2, 0.46, 0.56, fv13CdX, fv13CdY + 0.60, fv13CdZ);

    const gg13X = gpX + side * 40.0;
    const gg13Z = gpZ;
    const gg13Y = ctx.getHeight(gg13X, gg13Z);
    for (const ox of [-1.4, 1.4]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(cdW13White, 0.10, 0.12, 2.9, 4, gg13X + ox, gg13Y + 1.35, gg13Z + oz);
      }
    }
    const gg13R = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    gg13R.translate(gg13X, gg13Y + 2.75, gg13Z);
    cdW13Roof.push(gg13R);
    addBox(cdW13Granite, 2.0, 0.46, 0.56, gg13X, ctx.getHeight(gg13X, gpZ - 4.0) + 0.23, gpZ - 4.0);
    addCyl(cdW13Granite, 0.22, 0.28, 1.85, 4, dtX + side * 23.5, ctx.getHeight(dtX + side * 23.5, dtZ - 6.5) + 0.92, dtZ - 6.5);
    addCyl(cdW13Bronze, 0.34, 0.24, 0.72, 5, cx + side * 23.5, ctx.getHeight(cx + side * 23.5, tqZ + 2.5) + 0.36, tqZ + 2.5);
    addBox(cdW13Granite, 2.2, 0.72, 1.1, cx + side * 21.5, ctx.getHeight(cx + side * 21.5, cz) + 0.36, cz);
    addBox(cdW13Granite, 1.4, 0.72, 0.85, vtsX + side * 13.5, ctx.getHeight(vtsX + side * 13.5, vtsZ) + 0.36, vtsZ);
  }
  // [4789–4800] Hòn Bảy Cạnh Dugong-Conservation Kiosk, Bến Đầm Outer-East Jetty #4 & Boat, Seawall Lamps/Benches, Golden Buoy, Plaque & Shrub
  const mk13Y = ctx.getHeight(374.0, 458.0);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(cdW13Wood, 0.08, 0.10, 2.8, 4, 374.0 + ox, mk13Y + 1.25, 458.0 + oz);
    }
  }
  const mk13R = createHippedRoofGeometry(3.8, 3.4, 0.8, 0.4, 1.05);
  mk13R.translate(374.0, mk13Y + 2.60, 458.0);
  cdW13Roof.push(mk13R);
  addBox(cdW13Wood, 4.2, 0.24, 6.4, bdX + 46.0, 1.05, bdZ + 4.5);
  addBox(cdW13Wood, 2.2, 0.82, 6.8, bdX + 50.0, 0.42, bdZ + 6.5);
  for (const lx13 of [pierX - 92.0, pierX + 102.0]) {
    const ly13 = ctx.getHeight(lx13, 462.0);
    addCyl(cdW13Iron, 0.06, 0.09, 3.8, 4, lx13, ly13 + 1.85, 462.0);
    cdW13Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx13, ly13 + 3.85, 462.0));
  }
  for (const bx13 of [pierX - 88.0, pierX + 98.0]) {
    addBox(cdW13Wood, 2.2, 0.46, 0.56, bx13, ctx.getHeight(bx13, 462.5) + 0.23, 462.5);
  }
  addCyl(cdW13Gold, 0.35, 0.48, 1.5, 5, pierX + 72.0, 0.65, 420.0);
  cdW13Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX + 72.0, 1.55, 420.0));
  cdW13Bronze.push(new THREE.BoxGeometry(1.4, 0.65, 0.55).translate(336.0, ctx.getHeight(336.0, 486.0) + 0.55, 486.0));
  cdW13Leaf.push(new THREE.ConeGeometry(0.55, 0.68, 5).translate(pierX + 68.0, ctx.getHeight(pierX + 68.0, 466.0) + 0.95, 466.0));

  group.add(
    makeMergedMesh('ConDaoGraniteArchesAndObelisk', graniteParts, ctx.materials.granite),
    makeMergedMesh('ConDaoColonialPortico', ochreParts, colonialStoneMat),
    makeMergedMesh('ConDaoTamQuanPureWhite', whiteParts, ctx.materials.whitePlaster),
    makeMergedMesh('ConDaoPorticoRoof', roofParts, ctx.materials.terracottaRoof),
    makeMergedMesh('ConDaoHistoricStonePier', stoneParts, ctx.materials.stone),
    makeMergedMesh('ConDaoWindowVoids', voidParts, ctx.materials.darkVoid, false, false),
    makeMergedMesh('ConDaoPierBollardsAndLamps', ironLampParts, ironMat),
    makeMergedMesh('ConDaoVigilCandlesAndGlobes', candleGlowParts, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoMemorialBronzes', bronzeParts, ctx.materials.bronze),
    makeMergedMesh('ConDaoMemorialGold', goldParts, ctx.materials.gold),
    makeMergedMesh('ConDaoBoatsAndTrunks', woodParts, ctx.materials.darkWood),
    makeMergedMesh('ConDaoAncientSeaAlmonds', leafParts, bangLeafMat),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave2Granite', cdW2Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave2Ochre', cdW2Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave2White', cdW2White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave2Roof', cdW2Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave2Stone', cdW2Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave2Iron', cdW2Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave2Glow', cdW2Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave2Bronze', cdW2Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave2Gold', cdW2Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave2Wood', cdW2Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave2Leaf', cdW2Leaf, bangLeafMat, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave3Granite', cdW3Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave3Ochre', cdW3Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave3White', cdW3White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave3Roof', cdW3Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave3Stone', cdW3Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave3Iron', cdW3Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave3Glow', cdW3Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave3Bronze', cdW3Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave3Gold', cdW3Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave3Wood', cdW3Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave3Leaf', cdW3Leaf, bangLeafMat, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave4Granite', cdW4Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave4Ochre', cdW4Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave4White', cdW4White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave4Roof', cdW4Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave4Stone', cdW4Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave4Iron', cdW4Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave4Glow', cdW4Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave4Bronze', cdW4Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave4Gold', cdW4Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave4Wood', cdW4Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave4Leaf', cdW4Leaf, bangLeafMat, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave5Granite', cdW5Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave5Ochre', cdW5Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave5White', cdW5White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave5Roof', cdW5Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave5Stone', cdW5Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave5Iron', cdW5Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave5Glow', cdW5Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave5Bronze', cdW5Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave5Gold', cdW5Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave5Wood', cdW5Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave5Leaf', cdW5Leaf, bangLeafMat, false, false),
    // Wave 6 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave6Granite', cdW6Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave6Ochre', cdW6Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave6White', cdW6White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave6Roof', cdW6Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave6Stone', cdW6Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave6Iron', cdW6Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave6Glow', cdW6Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave6Bronze', cdW6Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave6Gold', cdW6Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave6Wood', cdW6Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave6Leaf', cdW6Leaf, bangLeafMat, false, false),
    // Wave 7 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave7Granite', cdW7Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave7Ochre', cdW7Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave7White', cdW7White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave7Roof', cdW7Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave7Stone', cdW7Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave7Iron', cdW7Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave7Glow', cdW7Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave7Bronze', cdW7Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave7Gold', cdW7Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave7Wood', cdW7Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave7Leaf', cdW7Leaf, bangLeafMat, false, false),
    // Wave 8 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave8Granite', cdW8Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave8Ochre', cdW8Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave8White', cdW8White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave8Roof', cdW8Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave8Stone', cdW8Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave8Iron', cdW8Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave8Glow', cdW8Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave8Bronze', cdW8Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave8Gold', cdW8Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave8Wood', cdW8Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave8Leaf', cdW8Leaf, bangLeafMat, false, false),
    // Wave 9 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave9Granite', cdW9Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave9Ochre', cdW9Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave9White', cdW9White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave9Roof', cdW9Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave9Stone', cdW9Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave9Iron', cdW9Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave9Glow', cdW9Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave9Bronze', cdW9Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave9Gold', cdW9Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave9Wood', cdW9Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave9Leaf', cdW9Leaf, bangLeafMat, false, false),
    // Wave 10 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave10Granite', cdW10Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave10Ochre', cdW10Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave10White', cdW10White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave10Roof', cdW10Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave10Stone', cdW10Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave10Iron', cdW10Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave10Glow', cdW10Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave10Bronze', cdW10Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave10Gold', cdW10Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave10Wood', cdW10Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave10Leaf', cdW10Leaf, bangLeafMat, false, false),
    // Wave 11 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave11Granite', cdW11Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave11Ochre', cdW11Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave11White', cdW11White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave11Roof', cdW11Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave11Stone', cdW11Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave11Iron', cdW11Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave11Glow', cdW11Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave11Bronze', cdW11Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave11Gold', cdW11Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave11Wood', cdW11Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave11Leaf', cdW11Leaf, bangLeafMat, false, false),
    // Wave 12 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave12Granite', cdW12Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave12Ochre', cdW12Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave12White', cdW12White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave12Roof', cdW12Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave12Stone', cdW12Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave12Iron', cdW12Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave12Glow', cdW12Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave12Bronze', cdW12Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave12Gold', cdW12Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave12Wood', cdW12Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave12Leaf', cdW12Leaf, bangLeafMat, false, false),
    // Wave 13 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave13Granite', cdW13Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave13Ochre', cdW13Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave13White', cdW13White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave13Roof', cdW13Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave13Stone', cdW13Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave13Iron', cdW13Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave13Glow', cdW13Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave13Bronze', cdW13Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave13Gold', cdW13Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave13Wood', cdW13Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave13Leaf', cdW13Leaf, bangLeafMat, false, false)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — Cầu Tàu 914, Nhà Tù & Hàng Dương
  // ==========================================================================
  const cdW18Wood: THREE.BufferGeometry[] = [];
  const cdW18Stone: THREE.BufferGeometry[] = [];
  const cdW18Granite: THREE.BufferGeometry[] = [];
  const cdW18Bronze: THREE.BufferGeometry[] = [];
  const cdW18Iron: THREE.BufferGeometry[] = [];
  // 1. Cầu Tàu 914: 6 weathered timber fender pilings along pier T-head + carved portico arch keystone
  for (const sx of [-5.38, 5.38]) {
    for (const fz of [425.0, 427.5, 430.0]) {
      addCyl(cdW18Wood, 0.16, 0.18, pierDeckY + 2.8, 6, pierX + sx, (pierDeckY - 2.4) * 0.5, fz);
    }
  }
  addBox(cdW18Stone, 0.72, 0.58, 0.32, pierX, porticoDeckY + 6.18, portZ - 1.62);
  addBox(cdW18Stone, 6.2, 0.24, 0.28, pierX, porticoDeckY + 6.52, portZ - 1.60);
  // 2. Nhà Tù Côn Đảo: French Tiger Cages (Chuồng Cọp) overhead wooden guard catwalk & rear wall security fence
  addBox(cdW18Wood, 1.15, 0.12, 7.6, prisX - 1.5, prisY + 2.58, prisZ + 7.8);
  for (const gz of [4.5, 7.8, 11.1]) {
    addBox(cdW18Iron, 0.06, 0.95, 0.06, prisX - 0.95, prisY + 3.08, prisZ + gz);
  }
  addBox(cdW18Iron, 0.06, 0.06, 7.2, prisX - 0.95, prisY + 3.52, prisZ + 7.8);
  for (let fp = -2; fp <= 2; fp++) {
    addBox(cdW18Iron, 0.08, 0.85, 0.08, prisX + fp * 4.4, prisY + 3.55, prisZ + 16.0);
  }
  addBox(cdW18Iron, 18.0, 0.06, 0.06, prisX, prisY + 3.92, prisZ + 16.0);
  // 3. Nghĩa Trang Hàng Dương: Obelisk step granite cheek-walls, bronze wreath stands & Võ Thị Sáu shrine granite curb
  for (const side of [-1, 1]) {
    addBox(cdW18Granite, 0.42, 0.95, 5.8, cx + side * 3.45, memY + 0.72, cz - 9.7, 0, -0.26, 0);
    addCyl(cdW18Bronze, 0.34, 0.24, 0.78, 6, cx + side * 4.8, memY + 0.45, cz - 13.5);
  }
  addBox(cdW18Granite, 2.35, 0.24, 0.22, vtsX, vtsY + 0.12, vtsZ - 1.48);
  addBox(cdW18Granite, 0.22, 0.24, 3.15, vtsX - 1.12, vtsY + 0.12, vtsZ);
  addBox(cdW18Granite, 0.22, 0.24, 3.15, vtsX + 1.12, vtsY + 0.12, vtsZ);
  group.add(
    makeMergedMesh('ConDaoWave18Wood', cdW18Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave18Stone', cdW18Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave18Granite', cdW18Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave18Bronze', cdW18Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave18Iron', cdW18Iron, ironMat, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Côn Đảo Harbor Stone Mooring Bollards
  // ==========================================================================
  const w23CdGranite: THREE.BufferGeometry[] = [];
  const w23CdWood: THREE.BufferGeometry[] = [];
  const w23CdIron: THREE.BufferGeometry[] = [];
  // 6 hand-hewn granite harbor mooring bollards on Cầu Tàu 914 T-head corners & seaward quay + 2 at eastern fishing pier
  const w23BollardCoords: Array<[number, number, number]> = [
    [pierX - 4.65, pierDeckY + 0.15, 424.3],
    [pierX + 4.65, pierDeckY + 0.15, 424.3],
    [pierX - 4.65, pierDeckY + 0.15, 430.6],
    [pierX + 4.65, pierDeckY + 0.15, 430.6],
    [pierX - 1.85, pierDeckY + 0.15, 424.3],
    [pierX + 1.85, pierDeckY + 0.15, 424.3],
    [358.0 - 1.45, 1.56, 440.8],
    [358.0 + 1.45, 1.56, 440.8]
  ];
  for (const [w23Bx, w23By, w23Bz] of w23BollardCoords) {
    // Stepped square granite base plinth seated flush on quay deck
    addBox(w23CdGranite, 0.62, 0.16, 0.62, w23Bx, w23By + 0.08, w23Bz);
    // Tapered 6-sided weathered granite bollard drum + flared mushroom crown cap
    addCyl(w23CdGranite, 0.21, 0.25, 0.64, 6, w23Bx, w23By + 0.48, w23Bz);
    addCyl(w23CdGranite, 0.26, 0.20, 0.15, 6, w23Bx, w23By + 0.87, w23Bz);
    // Coiled hemp mooring hawser collar wrapped around bollard waist + iron cross-pin cleat
    addCyl(w23CdWood, 0.27, 0.27, 0.16, 6, w23Bx, w23By + 0.42, w23Bz);
    addBox(w23CdIron, 0.62, 0.06, 0.06, w23Bx, w23By + 0.66, w23Bz);
  }
  group.add(
    makeMergedMesh('ConDaoWave23Granite', w23CdGranite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave23Wood', w23CdWood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave23Iron', w23CdIron, ironMat, false, true)
  );
  tagMotifIds(group, [
    'HV-H04', 'HV-H05', 'HV-I04', 'HV-NEW-MB-12', 'HV-NEW-MN-12'
  ]);

  ctx.scene.add(group);
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 48.0 });
}

// ============================================================================
// Master Entry Point: All 10 Southern Vietnam & Islands Landmarks
// ============================================================================
export function buildVietnamSouthLandmarks(
  ctx: VietnamBuilderContext
): { southernBoats: JunkBoatMotion[] } {
  buildBenThanhMarketComplex(ctx);
  buildIndependencePalace(ctx);
  buildNotreDameSaigon(ctx);
  buildCuChiTunnels(ctx);
  buildPoNagarNhaTrang(ctx);
  const southernBoats = buildCaiRangFloatingMarketComplex(ctx);
  southernBoats.push(...buildTraSuMelaleucaForest(ctx));
  buildMuiCaMau(ctx);
  buildPhuQuocIsland(ctx);
  buildConDaoIsland(ctx);

  return { southernBoats };
}
