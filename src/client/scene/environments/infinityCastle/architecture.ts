import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CastleTextureSet } from './textures';

/**
 * Deterministic PRNG so the Infinity Castle layout is rich, well-composed, and
 * guaranteed never to obstruct the cinematic camera spline.
 */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -9.5 * t);
}

export type BiwaShiftMode =
  | 'VORTEX_TWIST'
  | 'GRAVITY_INVERT'
  | 'CHASM_SPLIT'
  | 'CASCADE_ELEVATOR'
  | 'LABYRINTH_SHUFFLE';

const BIWA_SHIFT_MODES: readonly BiwaShiftMode[] = [
  'VORTEX_TWIST',
  'GRAVITY_INVERT',
  'CHASM_SPLIT',
  'CASCADE_ELEVATOR',
  'LABYRINTH_SHUFFLE',
];

interface SectorState {
  id: number;
  pivot: THREE.Vector3;
  startOffset: THREE.Vector3;
  targetOffset: THREE.Vector3;
  currentOffset: THREE.Vector3;
  startQuat: THREE.Quaternion;
  targetQuat: THREE.Quaternion;
  currentQuat: THREE.Quaternion;
  progress: number;
  duration: number;
  delay: number;
  isMoving: boolean;
  matrix: THREE.Matrix4;
  dirty: boolean;
}

interface InstanceRecord {
  sectorId: number;
  localMatrix: THREE.Matrix4;
}

interface SlidingDoorRecord {
  sectorId: number;
  baseMatrix: THREE.Matrix4;
  slideAxis: THREE.Vector3;
  slideAmount: number;
  openProgress: number;
  targetOpen: number;
  coreIndex: number;
}

interface LanternRecord {
  sectorId: number;
  basePosition: THREE.Vector3;
  baseQuat: THREE.Quaternion;
  scale: THREE.Vector3;
  swayPhase: number;
  swaySpeed: number;
  swayAmp: number;
}

interface InstancedBatch {
  mesh: THREE.InstancedMesh;
  records: InstanceRecord[];
}

// Reusable zero-GC math scratchpads
const _matA = new THREE.Matrix4();
const _matB = new THREE.Matrix4();
const _matPivotInv = new THREE.Matrix4();
const _matPivot = new THREE.Matrix4();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();
const _eulerA = new THREE.Euler();
const _scaleOne = new THREE.Vector3(1, 1, 1);

/**
 * Helper to ensure all geometries merged have compatible non-indexed attributes
 */
function safeMerge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = geos.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g.clone();
    if (!nonIdx.attributes.normal) {
      nonIdx.computeVertexNormals();
    }
    if (!nonIdx.attributes.uv) {
      const count = nonIdx.attributes.position.count;
      nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes like tangent/color if mismatched
    Object.keys(nonIdx.attributes).forEach((key) => {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        nonIdx.deleteAttribute(key);
      }
    });
    return nonIdx;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  geos.forEach((g) => g.dispose());
  if (!merged) {
    throw new Error('Failed to merge procedural castle geometry');
  }
  return merged;
}

/**
 * Builds a composite Japanese wooden staircase flight (steps + sloped stringers + handrails + posts)
 */
function buildStaircaseGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stepCount = 16;
  const totalLen = 18.0;
  const totalRise = 11.5;
  const width = 2.5;
  const stepDepth = totalLen / stepCount;
  const stepRise = totalRise / stepCount;

  // Individual stepped treads
  for (let i = 0; i < stepCount; i++) {
    const tread = new THREE.BoxGeometry(width, 0.24, stepDepth * 1.15);
    tread.translate(0, (i + 0.5) * stepRise - totalRise * 0.5, (i + 0.5) * stepDepth - totalLen * 0.5);
    parts.push(tread);
  }

  // Two heavy diagonal timber stringers + handrails
  const slopeLen = Math.hypot(totalLen, totalRise);
  const slopeAngle = Math.atan2(totalRise, totalLen);

  for (const side of [-1, 1]) {
    const stringer = new THREE.BoxGeometry(0.28, 0.72, slopeLen);
    stringer.rotateX(-slopeAngle);
    stringer.translate(side * (width * 0.5 + 0.08), -0.15, 0);
    parts.push(stringer);

    const rail = new THREE.BoxGeometry(0.16, 0.16, slopeLen);
    rail.rotateX(-slopeAngle);
    rail.translate(side * (width * 0.5 + 0.08), 1.32, 0);
    parts.push(rail);

    const midRail = new THREE.BoxGeometry(0.1, 0.1, slopeLen);
    midRail.rotateX(-slopeAngle);
    midRail.translate(side * (width * 0.5 + 0.08), 0.76, 0);
    parts.push(midRail);

    // Baluster posts along the flight
    for (let p = 0; p <= 4; p++) {
      const frac = p / 4 - 0.5;
      const post = new THREE.BoxGeometry(0.16, 1.65, 0.16);
      post.translate(side * (width * 0.5 + 0.08), frac * totalRise + 0.65, frac * totalLen);
      parts.push(post);
    }
  }

  // Structural underside spine beam
  const spine = new THREE.BoxGeometry(width * 0.72, 0.45, slopeLen);
  spine.rotateX(-slopeAngle);
  spine.translate(0, -0.45, 0);
  parts.push(spine);

  return safeMerge(parts);
}

/**
 * Builds an ornate Japanese Kōran / Kumiko balcony railing segment with upturned handrail ends & Giboshi finials
 */
function buildRailingGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const length = 8.0;
  const height = 1.28;

  // Top kōran handrail extending slightly past corner posts + lower horizontal rails
  const topRail = new THREE.BoxGeometry(length + 0.52, 0.16, 0.2);
  topRail.translate(0, height, 0);
  parts.push(topRail);

  const midRail = new THREE.BoxGeometry(length, 0.09, 0.12);
  midRail.translate(0, height * 0.62, 0);
  parts.push(midRail);

  const subRail = new THREE.BoxGeometry(length, 0.07, 0.1);
  subRail.translate(0, height * 0.34, 0);
  parts.push(subRail);

  const botRail = new THREE.BoxGeometry(length, 0.15, 0.18);
  botRail.translate(0, 0.14, 0);
  parts.push(botRail);

  // Corner newel posts with Giboshi lotus-bud finials + intermediate kumiko balusters (LOD-optimized)
  const posts = 7;
  for (let i = 0; i < posts; i++) {
    const x = -length * 0.5 + (i / (posts - 1)) * length;
    const isMajor = i === 0 || i === posts - 1 || i === 3;
    const w = isMajor ? 0.2 : 0.08;
    const h = isMajor ? height + 0.22 : height;
    const post = new THREE.BoxGeometry(w, h, w);
    post.translate(x, h * 0.5, 0);
    parts.push(post);

    if (isMajor) {
      // Sculpted Giboshi (擬宝珠) neck collar & tapered lotus-bud finial cap
      const neck = new THREE.CylinderGeometry(0.11, 0.13, 0.1, 5);
      neck.translate(x, h + 0.05, 0);
      parts.push(neck);
      const bud = new THREE.ConeGeometry(0.13, 0.26, 5);
      bud.translate(x, h + 0.22, 0);
      parts.push(bud);
    }
  }

  return safeMerge(parts);
}

/**
 * Builds an authentic curved Japanese Irimoya Kawara roof eave with stepped Masugumi brackets,
 * projecting Taruki rafters, ridge beam, and sculpted Onigawara horn finials
 */
function buildKawaraRoofGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const width = 11.5;

  // Curved concave pagoda slope extruded along X
  const shape = new THREE.Shape();
  shape.moveTo(-5.0, 0.08);
  shape.quadraticCurveTo(-2.15, 0.52, 0, 2.48);
  shape.quadraticCurveTo(2.15, 0.52, 5.0, 0.08);
  shape.lineTo(5.0, -0.32);
  shape.quadraticCurveTo(2.05, 0.14, 0, 1.92);
  shape.quadraticCurveTo(-2.05, 0.14, -5.0, -0.32);
  shape.closePath();

  const roofSlope = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
    curveSegments: 4,
  });
  roofSlope.rotateY(Math.PI * 0.5);
  roofSlope.translate(-width * 0.5, 0, 0);
  parts.push(roofSlope);

  // Under-eave Taruki rafters & stepped Masugumi (斗組) support brackets along both eaves
  const rafterCount = 5;
  for (let r = 0; r < rafterCount; r++) {
    const rx = -width * 0.45 + (r / (rafterCount - 1)) * (width * 0.9);
    const rafter = new THREE.BoxGeometry(0.18, 0.22, 9.6);
    rafter.translate(rx, -0.18, 0);
    parts.push(rafter);
  }
  for (const sz of [-1, 1]) {
    const purlin = new THREE.BoxGeometry(width + 0.3, 0.26, 0.3);
    purlin.translate(0, -0.34, sz * 3.85);
    parts.push(purlin);
  }

  // Prominent ridge beam (mune) with sculpted Onigawara demon-tile horn finials
  const ridge = new THREE.BoxGeometry(width + 0.95, 0.46, 0.52);
  ridge.translate(0, 2.52, 0);
  parts.push(ridge);

  for (const side of [-1, 1]) {
    const baseTile = new THREE.BoxGeometry(0.52, 0.88, 0.68);
    baseTile.translate(side * (width * 0.5 + 0.44), 2.72, 0);
    parts.push(baseTile);
    const horn = new THREE.ConeGeometry(0.28, 0.68, 4);
    horn.rotateZ(-side * 0.28);
    horn.translate(side * (width * 0.5 + 0.62), 3.22, 0);
    parts.push(horn);
  }

  return safeMerge(parts);
}

/**
 * Builds diagonal cantilevered Hōzue timber brace struts supporting overhanging corridors & pavilions
 */
function buildCantileverBracketGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    // Diagonal timber strut bracing the overhanging terrace back to the tower wall
    const strut = new THREE.BoxGeometry(0.32, 0.32, 5.2);
    strut.rotateX(0.68);
    strut.translate(sx * 3.2, -1.65, 1.55);
    parts.push(strut);
    // Horizontal corbel beam under deck
    const corbel = new THREE.BoxGeometry(0.36, 0.38, 4.4);
    corbel.translate(sx * 3.2, -0.25, 1.6);
    parts.push(corbel);
  }
  const tieBeam = new THREE.BoxGeometry(7.2, 0.28, 0.3);
  tieBeam.translate(0, -1.45, 1.55);
  parts.push(tieBeam);
  return safeMerge(parts);
}

/**
 * Builds a traditional 3-panel split Japanese Noren hanging cloth curtain
 */
function buildNorenCurtainGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rod = new THREE.CylinderGeometry(0.055, 0.055, 4.4, 6);
  rod.rotateZ(Math.PI * 0.5);
  rod.translate(0, 0.05, 0);
  parts.push(rod);
  for (let p = -1; p <= 1; p++) {
    const panel = new THREE.BoxGeometry(1.24, 1.85, 0.06);
    panel.translate(p * 1.36, -0.92, 0);
    parts.push(panel);
  }
  return safeMerge(parts);
}

/**
 * Builds gilded Kazarikanagu / Shachihoko gold-leaf roof ridge & corner finial pair
 */
function buildGoldOrnamentGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Gilded ridge crest bar + twin upturned golden Shachihoko finials at roof ends
  const crest = new THREE.BoxGeometry(11.6, 0.16, 0.22);
  crest.translate(0, 2.8, 0);
  parts.push(crest);
  for (const side of [-1, 1]) {
    const finial = new THREE.ConeGeometry(0.24, 0.92, 6);
    finial.rotateZ(-side * 0.35);
    finial.translate(side * 6.08, 3.28, 0);
    parts.push(finial);
    const orb = new THREE.OctahedronGeometry(0.28, 0);
    orb.translate(side * 5.75, 2.95, 0);
    parts.push(orb);
  }
  return safeMerge(parts);
}

/**
 * Builds a composite hanging Chochin paper lantern (cord + lacquer caps + ovoid paper body)
 */
function buildChochinGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const segs = 6;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = (t - 0.5) * 1.45;
    const r = 0.18 + Math.sin(t * Math.PI) * 0.34;
    pts.push(new THREE.Vector2(r, y));
  }
  const body = new THREE.LatheGeometry(pts, 8);
  const cord = new THREE.CylinderGeometry(0.025, 0.025, 1.6, 4);
  cord.translate(0, 1.5, 0);
  const capTop = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 6);
  capTop.translate(0, 0.74, 0);
  const capBot = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 6);
  capBot.translate(0, -0.74, 0);

  return safeMerge([body, cord, capTop, capBot]);
}

/**
 * Builds a traditional Japanese floor Andon square lantern (frame + glowing core)
 * Seen lining balconies and tatami platforms in Images 1 & 2.
 */
function buildAndonFrameGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const s = 0.52;
  const h = 1.05;
  const t = 0.06;

  // Base & cap
  const base = new THREE.BoxGeometry(s + 0.12, 0.1, s + 0.12);
  base.translate(0, 0.05, 0);
  parts.push(base);

  const cap = new THREE.BoxGeometry(s + 0.1, 0.08, s + 0.1);
  cap.translate(0, h, 0);
  parts.push(cap);

  // 4 corner cedar posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.BoxGeometry(t, h, t);
      p.translate(sx * (s * 0.5), h * 0.5, sz * (s * 0.5));
      parts.push(p);
    }
  }
  return safeMerge(parts);
}

/**
 * Builds Nakime's procedural multi-part 3D Japanese Biwa lute (hero centerpiece on the tatami stage)
 */
function buildBiwaInstrument(woodMat: THREE.Material): THREE.Group {
  const biwa = new THREE.Group();

  // Pear-shaped sculpted soundboard body
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.32, 0.12),
    new THREE.Vector2(0.46, 0.42),
    new THREE.Vector2(0.42, 0.85),
    new THREE.Vector2(0.26, 1.32),
    new THREE.Vector2(0.11, 1.65),
    new THREE.Vector2(0.08, 2.05),
    new THREE.Vector2(0.02, 2.15),
  ];
  const bodyGeo = new THREE.LatheGeometry(pts, 18);
  bodyGeo.scale(1.0, 1.0, 0.36);

  const lacquerMat = new THREE.MeshStandardMaterial({
    color: 0xb66e2c,
    roughness: 0.32,
    metalness: 0.12,
    emissive: 0x3b1804,
    emissiveIntensity: 0.4,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, lacquerMat);
  biwa.add(bodyMesh);

  // Decorative dark bachi-men pickguard across waist
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x22100a,
    roughness: 0.45,
    metalness: 0.2,
  });
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.34), guardMat);
  guard.position.set(0, 0.65, 0.02);
  biwa.add(guard);

  // Curved bent-back pegbox (ebio) + 4 tuning pegs (tenju)
  const pegbox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.12), woodMat);
  pegbox.position.set(0, 2.22, -0.14);
  pegbox.rotation.x = -0.72;
  biwa.add(pegbox);

  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.36, 8), guardMat);
    peg.rotation.z = Math.PI * 0.5;
    peg.position.set(side * 0.16, 2.14 + Math.floor(i / 2) * 0.14, -0.14);
    biwa.add(peg);
  }

  // Raised wooden frets + bridge + 4 silk strings
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
  for (let s = 0; s < 4; s++) {
    const sx = (s - 1.5) * 0.045;
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.72, 4), stringMat);
    str.position.set(sx, 1.24, 0.16);
    biwa.add(str);
  }

  // Standing subtly upright leaning on a low lacquer display stand
  biwa.rotation.x = -0.12;
  biwa.rotation.y = 0.25;
  return biwa;
}

/**
 * Builds the iconic Nakime Tatami Platform Stage inspired by Reference Image 2
 */
function buildNakimeHeroStage(
  textures: CastleTextureSet,
  woodMat: THREE.MeshStandardMaterial,
  tatamiMat: THREE.MeshStandardMaterial,
  shojiTallMat: THREE.MeshStandardMaterial,
  shojiFineMat: THREE.MeshStandardMaterial,
  railingGeo: THREE.BufferGeometry,
  stairGeo: THREE.BufferGeometry,
  andonFrameGeo: THREE.BufferGeometry,
  andonGlowMat: THREE.MeshBasicMaterial,
): THREE.Group {
  const stage = new THREE.Group();
  // Placed proudly at the rim of the central chasm so camera sweeps around it
  stage.position.set(0, -4, 24);
  stage.rotation.y = Math.PI; // Faces back toward the central abyss & camera loop

  const stageW = 16.5;
  const stageD = 12.0;

  // 1. Golden illuminated Tatami Deck + dark cedar edge fascia
  const deckGeo = new THREE.BoxGeometry(stageW, 0.7, stageD);
  const deck = new THREE.Mesh(deckGeo, tatamiMat);
  deck.position.set(0, 0, 0);
  stage.add(deck);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(stageW + 0.7, 0.95, stageD + 0.7), woodMat);
  trim.position.set(0, -0.45, 0);
  stage.add(trim);

  // Heavy support stilts plunging downward into the abyss
  for (const sx of [-7.5, -2.5, 2.5, 7.5]) {
    for (const sz of [-5.2, 5.2]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 36, 0.65), woodMat);
      pillar.position.set(sx, -18.5, sz);
      stage.add(pillar);
    }
  }

  // 2. Iconic Sumi-e Gold-Leaf Fusuma Screen Wall behind the Tatami Deck (Image 2)
  const fusumaMat = new THREE.MeshStandardMaterial({
    map: textures.fusumaMap,
    emissive: new THREE.Color(0xffbe62),
    emissiveMap: textures.fusumaEmissive,
    emissiveIntensity: 0.95,
    roughness: 0.65,
    metalness: 0.05,
  });
  const fusumaWall = new THREE.Mesh(new THREE.BoxGeometry(stageW - 0.6, 6.8, 0.55), fusumaMat);
  fusumaWall.position.set(0, 3.7, -stageD * 0.5 + 0.4);
  stage.add(fusumaWall);

  // Structural framing pillars around the Fusuma mural
  for (const px of [-stageW * 0.5, stageW * 0.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, 22, 0.75), woodMat);
    col.position.set(px, 11, -stageD * 0.5 + 0.4);
    stage.add(col);
  }

  // 3. Upper Multi-Story Glowing Shoji Pavilion Towering Above Nakime's Stage (Image 2)
  const midPavilion = new THREE.Mesh(new THREE.BoxGeometry(stageW + 1.2, 6.2, 8.8), shojiTallMat);
  midPavilion.position.set(0, 10.6, -stageD * 0.5 - 2.6);
  stage.add(midPavilion);

  const upperPavilion = new THREE.Mesh(new THREE.BoxGeometry(stageW + 2.4, 5.8, 9.6), shojiFineMat);
  upperPavilion.position.set(0, 17.0, -stageD * 0.5 - 2.8);
  stage.add(upperPavilion);

  // Horizontal cedar cornices between floors
  for (const cy of [7.3, 13.9, 20.1]) {
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(stageW + 3.4, 0.65, 10.6), woodMat);
    cornice.position.set(0, cy, -stageD * 0.5 - 2.8);
    stage.add(cornice);
  }

  // 4. Ornate Geometric Railings wrapping the platform
  const railLeft = new THREE.Mesh(railingGeo, woodMat);
  railLeft.scale.set(stageD / 8, 1, 1);
  railLeft.rotation.y = Math.PI * 0.5;
  railLeft.position.set(-stageW * 0.5, 0.35, 0);
  stage.add(railLeft);

  const railRight = new THREE.Mesh(railingGeo, woodMat);
  railRight.scale.set(stageD / 8, 1, 1);
  railRight.rotation.y = Math.PI * 0.5;
  railRight.position.set(stageW * 0.5, 0.35, 0);
  stage.add(railRight);

  // Front railings with open central stair landing gap
  const railFrontL = new THREE.Mesh(railingGeo, woodMat);
  railFrontL.scale.set(0.7, 1, 1);
  railFrontL.position.set(-stageW * 0.5 + 2.9, 0.35, stageD * 0.5);
  stage.add(railFrontL);

  const railFrontR = new THREE.Mesh(railingGeo, woodMat);
  railFrontR.scale.set(0.7, 1, 1);
  railFrontR.position.set(stageW * 0.5 - 2.9, 0.35, stageD * 0.5);
  stage.add(railFrontR);

  // 5. Flanking Grand Staircases Descending Into the Abyss (Image 2)
  const frontStair = new THREE.Mesh(stairGeo, woodMat);
  frontStair.scale.set(1.35, 1.0, 1.15);
  frontStair.position.set(0, -6.0, stageD * 0.5 + 9.5);
  frontStair.rotation.y = Math.PI;
  stage.add(frontStair);

  const rightStair = new THREE.Mesh(stairGeo, woodMat);
  rightStair.scale.set(1.15, 1.0, 1.25);
  rightStair.position.set(stageW * 0.5 + 9.8, -5.8, 2.2);
  rightStair.rotation.y = -Math.PI * 0.5;
  stage.add(rightStair);

  // 6. Four Warm Corner Andon Floor Lanterns on the Tatami Deck
  const andonCoreGeo = new THREE.BoxGeometry(0.42, 0.88, 0.42);
  const corners: Array<[number, number]> = [
    [-stageW * 0.5 + 0.9, stageD * 0.5 - 0.9],
    [stageW * 0.5 - 0.9, stageD * 0.5 - 0.9],
    [-stageW * 0.5 + 0.9, -stageD * 0.5 + 1.4],
    [stageW * 0.5 - 0.9, -stageD * 0.5 + 1.4],
  ];
  for (const [cx, cz] of corners) {
    const frame = new THREE.Mesh(andonFrameGeo, woodMat);
    frame.position.set(cx, 0.35, cz);
    stage.add(frame);

    const glow = new THREE.Mesh(andonCoreGeo, andonGlowMat);
    glow.position.set(cx, 0.82, cz);
    stage.add(glow);
  }

  // 7. Nakime's Biwa resting solo in the middle of the golden tatami stage
  const biwa = buildBiwaInstrument(woodMat);
  biwa.position.set(0, 0.4, -0.6);
  biwa.scale.setScalar(1.35);
  stage.add(biwa);

  // Warm dedicated spotlight pool illuminating the golden tatami & Fusuma art
  const stageLight = new THREE.PointLight(0xffcb74, 95, 42, 1.5);
  stageLight.position.set(0, 5.5, 1.5);
  stage.add(stageLight);

  return stage;
}

export class InfinityCastleArchitecture {
  public readonly group = new THREE.Group();
  private sectors: SectorState[] = [];
  private batches: InstancedBatch[] = [];

  private slidingDoorMesh!: THREE.InstancedMesh;
  private slidingCoreMesh!: THREE.InstancedMesh;
  private slidingDoors: SlidingDoorRecord[] = [];

  private chochinMesh!: THREE.InstancedMesh;
  private lanterns: LanternRecord[] = [];

  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  constructor(textures: CastleTextureSet) {
    this.buildAll(textures);
  }

  private buildAll(textures: CastleTextureSet): void {
    const rand = mulberry32(20260808);

    // 1. Initialize 24 dynamic spatial sectors arranged vertically & radially
    const sectorCount = 24;
    for (let i = 0; i < sectorCount; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const tierY = (Math.floor(i / 8) - 1) * 65;
      const r = 46;
      const pivot = new THREE.Vector3(Math.cos(angle) * r, tierY, Math.sin(angle) * r);
      this.sectors.push({
        id: i,
        pivot,
        startOffset: new THREE.Vector3(),
        targetOffset: new THREE.Vector3(),
        currentOffset: new THREE.Vector3(),
        startQuat: new THREE.Quaternion(),
        targetQuat: new THREE.Quaternion(),
        currentQuat: new THREE.Quaternion(),
        progress: 1,
        duration: 0.85,
        delay: 0,
        isMoving: false,
        matrix: new THREE.Matrix4(),
        dirty: true,
      });
    }

    // 2. Shared PBR Materials calibrated for vibrant ufotable anime Infinity Castle contrast
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x4e291c,
      map: textures.woodMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.09,
      roughness: 0.76,
      metalness: 0.08,
    });

    const tatamiMat = new THREE.MeshStandardMaterial({
      color: 0xeac274,
      map: textures.tatamiMap,
      bumpMap: textures.tatamiBump,
      bumpScale: 0.04,
      emissive: new THREE.Color(0x784612),
      emissiveIntensity: 0.30,
      roughness: 0.84,
      metalness: 0.02,
    });

    const kawaraMat = new THREE.MeshStandardMaterial({
      color: 0x26202a,
      map: textures.kawaraMap,
      bumpMap: textures.kawaraBump,
      bumpScale: 0.16,
      roughness: 0.38,
      metalness: 0.42,
    });

    // Shoji materials use white emissive tint so per-instance setColorAt drives vibrant
    // honey-gold foreground vs blazing tangerine-vermilion background without harsh white glare
    const shojiFineMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.shojiFineMap,
      emissive: new THREE.Color(0xffb448),
      emissiveMap: textures.shojiFineEmissive,
      emissiveIntensity: 1.48,
      roughness: 0.72,
      metalness: 0.04,
    });

    const shojiTallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.shojiTallMap,
      emissive: new THREE.Color(0xff9c34),
      emissiveMap: textures.shojiTallEmissive,
      emissiveIntensity: 1.52,
      roughness: 0.55,
      metalness: 0.04,
    });

    const marumadoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.marumadoMap,
      emissive: new THREE.Color(0xffc254),
      emissiveMap: textures.marumadoEmissive,
      emissiveIntensity: 1.52,
      roughness: 0.62,
      metalness: 0.06,
    });

    const chochinMat = new THREE.MeshStandardMaterial({
      color: 0xffdca4,
      map: textures.chochinMap,
      emissive: new THREE.Color(0xff6218),
      emissiveMap: textures.chochinEmissive,
      emissiveIntensity: 2.25,
      roughness: 0.5,
      metalness: 0.0,
    });

    const goldOrnamentMat = new THREE.MeshStandardMaterial({
      color: 0xffd25a,
      emissive: new THREE.Color(0x8c5206),
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.86,
    });

    const norenMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodMap,
      emissive: new THREE.Color(0x4a1014),
      emissiveIntensity: 0.28,
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    const andonGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffebad,
    });

    const innerBlazeMat = new THREE.MeshBasicMaterial({
      color: 0xffe296,
    });

    this.disposableMaterials.push(
      woodMat,
      tatamiMat,
      kawaraMat,
      shojiFineMat,
      shojiTallMat,
      marumadoMat,
      chochinMat,
      goldOrnamentMat,
      norenMat,
      andonGlowMat,
      innerBlazeMat,
    );

    // 3. Shared Composite Procedural Geometries
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const stairGeo = buildStaircaseGeometry();
    const railingGeo = buildRailingGeometry();
    const roofGeo = buildKawaraRoofGeometry();
    const bracketGeo = buildCantileverBracketGeometry();
    const norenGeo = buildNorenCurtainGeometry();
    const goldOrnamentGeo = buildGoldOrnamentGeometry();
    const chochinGeo = buildChochinGeometry();
    const andonFrameGeo = buildAndonFrameGeometry();
    const andonCoreGeo = new THREE.BoxGeometry(0.42, 0.86, 0.42);
    andonCoreGeo.translate(0, 0.52, 0);

    this.disposableGeometries.push(
      boxGeo,
      stairGeo,
      railingGeo,
      roofGeo,
      bracketGeo,
      norenGeo,
      goldOrnamentGeo,
      chochinGeo,
      andonFrameGeo,
      andonCoreGeo,
    );

    // 4. Add Hero Nakime Tatami Platform Stage (Image 2 Focal Landmark)
    const nakimeStage = buildNakimeHeroStage(
      textures,
      woodMat,
      tatamiMat,
      shojiTallMat,
      shojiFineMat,
      railingGeo,
      stairGeo,
      andonFrameGeo,
      andonGlowMat,
    );
    this.group.add(nakimeStage);

    // 5. Collect procedural non-Euclidean architectural records across X, Y, Z
    interface ColoredRecord extends InstanceRecord {
      color?: THREE.Color;
    }

    const shojiFineRecs: ColoredRecord[] = [];
    const shojiTallRecs: ColoredRecord[] = [];
    const marumadoRecs: ColoredRecord[] = [];
    const woodRecs: ColoredRecord[] = [];
    const tatamiRecs: ColoredRecord[] = [];
    const stairRecs: ColoredRecord[] = [];
    const railingRecs: ColoredRecord[] = [];
    const roofRecs: ColoredRecord[] = [];
    const bracketRecs: ColoredRecord[] = [];
    const norenRecs: ColoredRecord[] = [];
    const goldOrnamentRecs: ColoredRecord[] = [];
    const andonFrameRecs: ColoredRecord[] = [];
    const andonCoreRecs: ColoredRecord[] = [];

    const pushRec = (
      arr: ColoredRecord[],
      sectorId: number,
      pos: THREE.Vector3,
      quat: THREE.Quaternion,
      scale: THREE.Vector3,
      color?: THREE.Color,
    ) => {
      const m = new THREE.Matrix4().compose(pos, quat, scale);
      arr.push({ sectorId, localMatrix: m, color });
    };

    // 6 Escher gravity orientations: Upright, Upside-Down, +X wall, -X wall, +Z wall, -Z wall
    const gravityQuats = [
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0)), // Floor (+Y)
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), // Inverted ceiling (-Y)
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI * 0.5)), // Sideways wall
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI * 0.5)), // Sideways wall
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.5, 0, 0)), // Vertical wall
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI * 0.5, 0, 0)), // Vertical wall
    ];

    const pickSector = (x: number, y: number, z: number): number => {
      const ang = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
      const octant = Math.floor((ang / (Math.PI * 2)) * 8) % 8;
      const tier = y < -38 ? 0 : y > 38 ? 2 : 1;
      return tier * 8 + octant;
    };

    // Helper: Vibrant ufotable anime palette spanning all 6 concentric castle rings (r = 24..295+)
    const pickRoomTint = (radius: number, rVal: number): THREE.Color => {
      if (rVal < 0.14) {
        // Dark unlit cedar silhouette for crisp anime chiaroscuro depth
        return new THREE.Color().setHSL(0.03, 0.58, 0.11);
      }
      if (radius < 68) {
        // Inner core rings: rich honey-gold & warm amber
        const h = 0.082 + rVal * 0.036;
        const l = 0.55 + rVal * 0.22;
        return new THREE.Color().setHSL(h, 0.94, l);
      }
      if (radius < 165) {
        // Mid citadel rings: vibrant saffron-tangerine & warm vermilion-gold
        const h = 0.046 + rVal * 0.042;
        const l = 0.45 + rVal * 0.22;
        return new THREE.Color().setHSL(h, 0.96, l);
      }
      // Deep outer fortress rings & horizon: fiery crimson-vermilion & molten orange
      const h = 0.015 + rVal * 0.036;
      const l = 0.35 + rVal * 0.21;
      return new THREE.Color().setHSL(h, 0.98, l);
    };

    // Keep the immediate front of Nakime's stage clear
    const isNearNakimeStage = (x: number, y: number, z: number) =>
      Math.abs(x) < 16 && y > -16 && y < 24 && z > 10 && z < 38;

    // A. 6 Massive Concentric Non-Euclidean Room Rings (r = 24..295 local = 72m..885m world, Y = -255..+255)
    const ringConfigs = [
      { radiusMin: 24, radiusMax: 48, count: 160, yRange: 135, escherChance: 0.42 },
      { radiusMin: 50, radiusMax: 88, count: 225, yRange: 165, escherChance: 0.55 },
      { radiusMin: 90, radiusMax: 136, count: 245, yRange: 190, escherChance: 0.56 },
      { radiusMin: 138, radiusMax: 188, count: 265, yRange: 215, escherChance: 0.58 },
      { radiusMin: 190, radiusMax: 242, count: 265, yRange: 235, escherChance: 0.56 },
      { radiusMin: 244, radiusMax: 295, count: 255, yRange: 255, escherChance: 0.54 },
    ];

    for (const cfg of ringConfigs) {
      for (let i = 0; i < cfg.count; i++) {
        const theta = rand() * Math.PI * 2;
        const radius = cfg.radiusMin + rand() * (cfg.radiusMax - cfg.radiusMin);
        const x = Math.cos(theta) * radius;
        const z = Math.sin(theta) * radius;
        const y = (rand() - 0.5) * 2 * cfg.yRange;

        if (isNearNakimeStage(x, y, z)) continue;

        const sectorId = pickSector(x, y, z);

        // Choose orientation: mix upright, upside-down ceilings, and 90° vertical wall rooms!
        let orientIdx = 0;
        const roll = rand();
        if (roll < cfg.escherChance) {
          orientIdx = 1 + Math.floor(rand() * 5);
        }
        const yaw = Math.floor(rand() * 4) * (Math.PI * 0.5) + (rand() - 0.5) * 0.08;
        const baseQ = gravityQuats[orientIdx]
          .clone()
          .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)));

        const w = 7 + rand() * 11;
        const h = 4.2 + rand() * 5.6;
        const d = 6 + rand() * 10;

        const roomPos = new THREE.Vector3(x, y, z);
        const tint = pickRoomTint(radius, rand());

        // Pick Shoji Fine Grid, Tall Shoji, or Circular Marumado hanging chamber
        const styleRoll = rand();
        if (styleRoll < 0.14 && radius < 74) {
          pushRec(marumadoRecs, sectorId, roomPos, baseQ, new THREE.Vector3(w * 0.72, h * 1.05, d * 0.65), tint);
        } else if (styleRoll < 0.56) {
          pushRec(shojiFineRecs, sectorId, roomPos, baseQ, new THREE.Vector3(w, h, d), tint);
        } else {
          pushRec(shojiTallRecs, sectorId, roomPos, baseQ, new THREE.Vector3(w, h, d), tint);
        }

        // Structural cedar cornice slab & tatami deck attached to the room
        const upDir = new THREE.Vector3(0, 1, 0).applyQuaternion(baseQ);
        const fwdDir = new THREE.Vector3(0, 0, 1).applyQuaternion(baseQ);

        const deckPos = roomPos.clone().addScaledVector(upDir, -h * 0.5 - 0.3);
        pushRec(woodRecs, sectorId, deckPos, baseQ, new THREE.Vector3(w + 1.4, 0.58, d + 1.4));

        // Exposed Tatami ceiling / deck terrace jutting outward (M.C. Escher inverted rooms!)
        if (rand() < 0.45) {
          const terracePos = roomPos
            .clone()
            .addScaledVector(upDir, -h * 0.5 + 0.08)
            .addScaledVector(fwdDir, d * 0.5 + 3.2);
          pushRec(tatamiRecs, sectorId, terracePos, baseQ, new THREE.Vector3(w * 0.95, 0.42, 6.2));

          // Railing along the tatami terrace edge
          const railPos = terracePos
            .clone()
            .addScaledVector(fwdDir, 3.0)
            .addScaledVector(upDir, 0.22);
          pushRec(railingRecs, sectorId, railPos, baseQ, new THREE.Vector3((w * 0.95) / 8, 1, 1));

          // Cantilevered diagonal Hōzue timber support brackets underneath the overhanging terrace
          if (bracketRecs.length < 480 && radius < 275) {
            const brPos = roomPos
              .clone()
              .addScaledVector(upDir, -h * 0.5 - 0.15)
              .addScaledVector(fwdDir, d * 0.5);
            pushRec(bracketRecs, sectorId, brPos, baseQ, new THREE.Vector3(Math.max(0.75, w / 9.2), 1, 1));
          }

          // Pair of glowing square Andon floor lanterns at the terrace corners (Images 1 & 2)
          if (andonFrameRecs.length < 520 && radius < 260) {
            const rightDir = new THREE.Vector3(1, 0, 0).applyQuaternion(baseQ);
            for (const s of [-1, 1]) {
              const lPos = railPos
                .clone()
                .addScaledVector(rightDir, s * (w * 0.42))
                .addScaledVector(fwdDir, -0.45);
              pushRec(andonFrameRecs, sectorId, lPos, baseQ, _scaleOne);
              pushRec(andonCoreRecs, sectorId, lPos, baseQ, _scaleOne);
            }
          }
        }

        // Curved Kawara Roof crowning selected upright & inverted pavilions (+ gilded Shachihoko ridge finials)
        if (rand() < 0.44 && roofRecs.length < 560) {
          const roofPos = roomPos.clone().addScaledVector(upDir, h * 0.5 + 0.1);
          const roofScale = new THREE.Vector3((w + 2.4) / 11.5, 0.95 + rand() * 0.35, (d + 2.6) / 9.4);
          pushRec(roofRecs, sectorId, roofPos, baseQ, roofScale);
          if (goldOrnamentRecs.length < 420 && radius < 285) {
            pushRec(goldOrnamentRecs, sectorId, roofPos, baseQ, roofScale);
          }
        }

        // Traditional Japanese 3-panel Noren curtains (vermilion-crimson, royal indigo, deep plum) under eaves
        if (orientIdx === 0 && rand() < 0.32 && norenRecs.length < 280 && radius < 240) {
          const norenPos = roomPos
            .clone()
            .addScaledVector(fwdDir, d * 0.5 + 0.52)
            .addScaledVector(upDir, h * 0.46);
          const norenPalette = [0xc81e1e, 0x1e3a8a, 0x7e1d4f, 0xb91c1c, 0x312e81];
          const norenCol = new THREE.Color(norenPalette[Math.floor(rand() * norenPalette.length)]);
          pushRec(norenRecs, sectorId, norenPos, baseQ, new THREE.Vector3(Math.max(0.75, w / 8.5), 1.0, 1.0), norenCol);
        }

        // Hanging Chochin Paper Lantern swaying under eaves (upright rooms only so gravity looks natural)
        if (orientIdx === 0 && rand() < 0.42 && this.lanterns.length < 360 && radius < 260) {
          const lanternPos = roomPos
            .clone()
            .addScaledVector(fwdDir, d * 0.5 + 1.2)
            .addScaledVector(upDir, h * 0.45 - 1.6);
          this.lanterns.push({
            sectorId,
            basePosition: lanternPos,
            baseQuat: baseQ.clone(),
            scale: new THREE.Vector3().setScalar(0.85 + rand() * 0.45),
            swayPhase: rand() * Math.PI * 2,
            swaySpeed: 1.1 + rand() * 0.9,
            swayAmp: 0.08 + rand() * 0.07,
          });
        }

        // Interactive Sliding Shoji Door Panels on select inner-chasm facades
        if (
          radius < 54 &&
          Math.abs(y) < 62 &&
          this.slidingDoors.length < 44 &&
          rand() < 0.32
        ) {
          const doorPos = roomPos.clone().addScaledVector(fwdDir, d * 0.5 + 0.25);
          const doorScale = new THREE.Vector3(w * 0.52, h * 0.84, 0.26);
          const baseMatrix = new THREE.Matrix4().compose(doorPos, baseQ, doorScale);
          const slideAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(baseQ).normalize();
          this.slidingDoors.push({
            sectorId,
            baseMatrix,
            slideAxis,
            slideAmount: w * 0.46 * (rand() < 0.5 ? 1 : -1),
            openProgress: 0,
            targetOpen: 0,
            coreIndex: this.slidingDoors.length,
          });
        }
      }
    }

    // B. Monumental Long Diagonal Staircases & Bridges Slashing Across All 6 Castle Rings
    for (let s = 0; s < 300; s++) {
      const theta = rand() * Math.PI * 2;
      const radius = 19 + rand() * 265;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      const y = (rand() - 0.5) * 380;

      if (isNearNakimeStage(x, y, z)) continue;

      const sectorId = pickSector(x, y, z);
      const tangentYaw = theta + (rand() < 0.5 ? Math.PI * 0.5 : -Math.PI * 0.5) + (rand() - 0.5) * 0.5;
      // 25% of staircases are upside-down or sideways Escher flights!
      const escherRoll = rand() < 0.22 ? Math.PI : rand() < 0.15 ? Math.PI * 0.5 : 0;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, tangentYaw, escherRoll));
      const lenScale = 1.2 + rand() * 1.65;
      pushRec(stairRecs, sectorId, new THREE.Vector3(x, y, z), q, new THREE.Vector3(1.0 + rand() * 0.35, 1.0, lenScale));
    }

    // C. Long Cantilevered Balcony Walkways (Engawa) & Towering Vertical Cedar Support Columns across all 6 rings
    for (let b = 0; b < 320; b++) {
      const theta = (b / 320) * Math.PI * 2 * 9 + rand() * 0.25;
      const radius = 20 + rand() * 260;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      const y = (rand() - 0.5) * 400;

      if (isNearNakimeStage(x, y, z)) continue;
      const sectorId = pickSector(x, y, z);

      // Horizontal cantilevered walkway bridge
      const yaw = theta + Math.PI * 0.5;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
      const bridgeLen = 16 + rand() * 28;
      pushRec(woodRecs, sectorId, new THREE.Vector3(x, y, z), q, new THREE.Vector3(bridgeLen, 0.55, 2.8));

      // Railing + glowing Andon lanterns spaced along the bridge (iconic golden light dots of Images 1 & 3!)
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
      const railPos = new THREE.Vector3(x, y + 0.28, z).addScaledVector(fwd, 1.3);
      pushRec(railingRecs, sectorId, railPos, q, new THREE.Vector3(bridgeLen / 8, 1, 1));

      if (andonFrameRecs.length < 760) {
        for (const frac of [-0.36, 0, 0.36]) {
          const lPos = new THREE.Vector3(x, y + 0.28, z)
            .addScaledVector(right, frac * bridgeLen)
            .addScaledVector(fwd, 0.95);
          pushRec(andonFrameRecs, sectorId, lPos, q, _scaleOne);
          pushRec(andonCoreRecs, sectorId, lPos, q, _scaleOne);
        }
      }
    }

    // D. Massive Infinite Vertical Megastructure Pillars Framing the Central & Outer Abyss
    for (let p = 0; p < 150; p++) {
      const theta = (p / 150) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const radius = 21 + (p % 6) * 42 + rand() * 22;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      const y = (rand() - 0.5) * 200;
      const sectorId = pickSector(x, y, z);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, theta, 0));
      const thickness = 1.0 + rand() * 1.4;
      const height = 110 + rand() * 170;
      pushRec(woodRecs, sectorId, new THREE.Vector3(x, y, z), q, new THREE.Vector3(thickness, height, thickness));
    }

    // E. Colossal Infinite Perimeter Megastructure Vista (sectorId = -1 static: never re-uploaded on Biwa shifts!)
    for (let i = 0; i < 180; i++) {
      const theta = (i / 180) * Math.PI * 2 + (rand() - 0.5) * 0.09;
      const radius = 302 + (i % 4) * 32 + rand() * 22;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      const y = (rand() - 0.5) * 560;
      const sectorId = -1;

      // Face inward toward the central chasm, mixing upright, inverted & sideways colossal fortresses
      const inwardYaw = Math.atan2(-x, -z) + (rand() - 0.5) * 0.25;
      const flipRoll = rand();
      const tiltQ =
        flipRoll < 0.25
          ? new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, inwardYaw, 0))
          : flipRoll < 0.42
            ? new THREE.Quaternion().setFromEuler(new THREE.Euler(0, inwardYaw, Math.PI * 0.5))
            : new THREE.Quaternion().setFromEuler(new THREE.Euler(0, inwardYaw, 0));

      const w = 24 + rand() * 32;
      const h = 18 + rand() * 34;
      const d = 16 + rand() * 20;
      const pos = new THREE.Vector3(x, y, z);
      const tint = pickRoomTint(radius, 0.22 + rand() * 0.78);

      if (i % 5 === 0) {
        pushRec(marumadoRecs, sectorId, pos, tiltQ, new THREE.Vector3(w * 0.85, h * 0.9, d * 0.75), tint);
      } else if (i % 2 === 0) {
        pushRec(shojiTallRecs, sectorId, pos, tiltQ, new THREE.Vector3(w, h, d), tint);
      } else {
        pushRec(shojiFineRecs, sectorId, pos, tiltQ, new THREE.Vector3(w, h, d), tint);
      }

      // Colossal curved Kawara roof & golden Shachihoko ridge finials silhouetting the outer perimeter
      const upDir = new THREE.Vector3(0, 1, 0).applyQuaternion(tiltQ);
      if (i % 2 === 0) {
        const rPos = pos.clone().addScaledVector(upDir, h * 0.5 + 0.3);
        const rScale = new THREE.Vector3((w + 5.5) / 11.5, 1.8 + rand() * 0.9, (d + 5.5) / 9.4);
        pushRec(roofRecs, sectorId, rPos, tiltQ, rScale);
        if (i % 4 === 0) {
          pushRec(goldOrnamentRecs, sectorId, rPos, tiltQ, rScale);
        }
      }
      // Heavy outer cedar deck slab beneath each colossal fortress block
      const deckPos = pos.clone().addScaledVector(upDir, -h * 0.5 - 0.6);
      pushRec(woodRecs, sectorId, deckPos, tiltQ, new THREE.Vector3(w + 4.0, 1.5, d + 4.0));
    }

    // 48 Towering Perimeter Megastructure Cedar Buttress Pillars stretching endlessly up & down
    for (let p = 0; p < 48; p++) {
      const theta = (p / 48) * Math.PI * 2;
      const radius = 300 + (p % 3) * 44;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      const sectorId = -1;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, theta, 0));
      const thick = 3.4 + (p % 3) * 1.4;
      pushRec(woodRecs, sectorId, new THREE.Vector3(x, 0, z), q, new THREE.Vector3(thick, 660, thick));
    }

    // 64 Sweeping Outer Sky-Bridges & Escher Staircase Viaducts spanning across the perimeter abyss
    for (let b = 0; b < 64; b++) {
      const theta = (b / 64) * Math.PI * 2 + rand() * 0.1;
      const radius = 296 + (b % 3) * 34;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      const y = (rand() - 0.5) * 460;
      const sectorId = -1;
      const yaw = theta + Math.PI * 0.5;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, b % 5 === 0 ? Math.PI : 0));
      const span = 38 + rand() * 48;
      pushRec(woodRecs, sectorId, new THREE.Vector3(x, y, z), q, new THREE.Vector3(span, 1.3, 5.0));
      if (b % 2 === 0) {
        const stairQ = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(0, yaw + (rand() - 0.5) * 0.5, b % 4 === 0 ? Math.PI : 0),
        );
        pushRec(stairRecs, sectorId, new THREE.Vector3(x, y + 8, z), stairQ, new THREE.Vector3(2.1, 2.1, 2.1));
      }
    }

    // Upper Celestial & Lower Abyssal Infinite Ceiling/Floor Palaces (y = ±275..±335)
    for (const sign of [-1, 1]) {
      for (let c = 0; c < 40; c++) {
        const ang = (c / 40) * Math.PI * 2 + rand() * 0.18;
        const r = 45 + (c % 5) * 58;
        const x = Math.cos(ang) * r;
        const z = Math.sin(ang) * r;
        const y = sign * (275 + (c % 3) * 28);
        const sectorId = -1;
        const q = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(sign > 0 ? Math.PI : 0, ang, 0),
        );
        const w = 26 + rand() * 24;
        const h = 16 + rand() * 16;
        const d = 22 + rand() * 20;
        const tint = pickRoomTint(180, 0.28 + rand() * 0.65);
        pushRec(c % 2 === 0 ? shojiTallRecs : shojiFineRecs, sectorId, new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d), tint);
      }
    }

    // 6. Create InstancedMeshes for every architectural batch
    const createBatch = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      recs: ColoredRecord[],
      useColors: boolean,
    ) => {
      if (recs.length === 0) return;
      const mesh = new THREE.InstancedMesh(geo, mat, recs.length);
      mesh.frustumCulled = false; // Sectors shift dynamically
      for (let i = 0; i < recs.length; i++) {
        mesh.setMatrixAt(i, recs[i].localMatrix);
        if (useColors && recs[i].color) {
          mesh.setColorAt(i, recs[i].color!);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.group.add(mesh);
      this.batches.push({ mesh, records: recs });
    };

    createBatch(boxGeo, shojiFineMat, shojiFineRecs, true);
    createBatch(boxGeo, shojiTallMat, shojiTallRecs, true);
    createBatch(boxGeo, marumadoMat, marumadoRecs, true);
    createBatch(boxGeo, woodMat, woodRecs, false);
    createBatch(boxGeo, tatamiMat, tatamiRecs, false);
    createBatch(stairGeo, woodMat, stairRecs, false);
    createBatch(railingGeo, woodMat, railingRecs, false);
    createBatch(roofGeo, kawaraMat, roofRecs, false);
    createBatch(bracketGeo, woodMat, bracketRecs, false);
    createBatch(norenGeo, norenMat, norenRecs, true);
    createBatch(goldOrnamentGeo, goldOrnamentMat, goldOrnamentRecs, false);
    createBatch(andonFrameGeo, woodMat, andonFrameRecs, false);
    createBatch(andonCoreGeo, andonGlowMat, andonCoreRecs, false);

    // 7. Create Interactive Sliding Shoji Doors + Glowing Interior Cores
    const doorCount = Math.max(1, this.slidingDoors.length);
    this.slidingDoorMesh = new THREE.InstancedMesh(boxGeo, shojiFineMat, doorCount);
    this.slidingDoorMesh.frustumCulled = false;
    this.slidingCoreMesh = new THREE.InstancedMesh(boxGeo, innerBlazeMat, doorCount);
    this.slidingCoreMesh.frustumCulled = false;

    for (let i = 0; i < this.slidingDoors.length; i++) {
      this.slidingDoorMesh.setMatrixAt(i, this.slidingDoors[i].baseMatrix);
      this.slidingDoorMesh.setColorAt(i, new THREE.Color(0xffca72));
      // Core sits recessed slightly behind the sliding door
      const coreM = this.slidingDoors[i].baseMatrix.clone();
      coreM.multiply(new THREE.Matrix4().makeScale(0.88, 0.88, 0.35));
      coreM.multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.4));
      this.slidingCoreMesh.setMatrixAt(i, coreM);
    }
    this.slidingDoorMesh.instanceMatrix.needsUpdate = true;
    if (this.slidingDoorMesh.instanceColor) this.slidingDoorMesh.instanceColor.needsUpdate = true;
    this.slidingCoreMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.slidingDoorMesh);
    this.group.add(this.slidingCoreMesh);

    // 8. Create Swaying Chochin Lantern InstancedMesh
    const lanternCount = Math.max(1, this.lanterns.length);
    this.chochinMesh = new THREE.InstancedMesh(chochinGeo, chochinMat, lanternCount);
    this.chochinMesh.frustumCulled = false;
    this.group.add(this.chochinMesh);

    // Compute initial transforms
    this.updateSectorMatrices();
    this.syncAllBatches(true);
    this.updateLanterns(0);
  }

  private biwaModeIndex = 0;
  private lastShiftMode: BiwaShiftMode = 'VORTEX_TWIST';
  private chasmExpanded = false;

  public getLastShiftMode(): BiwaShiftMode {
    return this.lastShiftMode;
  }

  /**
   * Triggers Nakime's 5-Mode Non-Euclidean "Biwa Shift":
   *   1. VORTEX_TWIST      — Helical counter-rotating Y twists + vertical surge
   *   2. GRAVITY_INVERT    — Escher 90°/180° X/Z gravity inversion flips
   *   3. CHASM_SPLIT       — Dramatic radial expansion/contraction opening the blazing chasm
   *   4. CASCADE_ELEVATOR  — Rapid staggered domino elevation waves (Ben! Ben! Ben!)
   *   5. LABYRINTH_SHUFFLE — Simultaneous lateral slide + twist + massive shoji door slam
   */
  public triggerBiwaShift(explicitMode?: BiwaShiftMode): THREE.Vector3[] {
    const mode = explicitMode ?? BIWA_SHIFT_MODES[this.biwaModeIndex % BIWA_SHIFT_MODES.length];
    this.biwaModeIndex += 1;
    this.lastShiftMode = mode;

    const epicenters: THREE.Vector3[] = [];
    const shiftCount =
      mode === 'CHASM_SPLIT' || mode === 'CASCADE_ELEVATOR'
        ? Math.min(this.sectors.length, 14)
        : Math.min(this.sectors.length, 10 + Math.floor(Math.random() * 4));

    const indices = this.sectors.map((s) => s.id);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }

    const chosen = indices.slice(0, shiftCount);
    if (mode === 'CHASM_SPLIT') {
      this.chasmExpanded = !this.chasmExpanded;
    }

    for (let k = 0; k < chosen.length; k++) {
      const s = this.sectors[chosen[k]];
      s.startOffset.copy(s.currentOffset);
      s.startQuat.copy(s.currentQuat);
      s.targetOffset.copy(s.currentOffset);
      s.targetQuat.copy(s.currentQuat);
      s.delay = 0;

      if (mode === 'VORTEX_TWIST') {
        const dir = k % 2 === 0 ? 1 : -1;
        const deltaY = dir * (14 + Math.random() * 18);
        s.targetOffset.set(
          THREE.MathUtils.clamp(s.currentOffset.x, -26, 26),
          THREE.MathUtils.clamp(s.currentOffset.y + deltaY, -38, 38),
          THREE.MathUtils.clamp(s.currentOffset.z, -26, 26),
        );
        _eulerA.set(0, dir * Math.PI * 0.5, 0);
        _quatA.setFromEuler(_eulerA);
        s.targetQuat.copy(s.currentQuat).multiply(_quatA).normalize();
        s.duration = 0.82 + Math.random() * 0.28;
      } else if (mode === 'GRAVITY_INVERT') {
        const flipX = k % 2 === 0;
        const angle = (Math.random() < 0.45 ? Math.PI : Math.PI * 0.5) * (Math.random() < 0.5 ? 1 : -1);
        _eulerA.set(flipX ? angle : 0, 0, !flipX ? angle : 0);
        _quatA.setFromEuler(_eulerA);
        s.targetQuat.copy(s.currentQuat).multiply(_quatA).normalize();
        const lift = (Math.random() - 0.5) * 14;
        s.targetOffset.y = THREE.MathUtils.clamp(s.currentOffset.y + lift, -36, 36);
        s.duration = 0.78 + Math.random() * 0.25;
      } else if (mode === 'CHASM_SPLIT') {
        const radial = Math.hypot(s.pivot.x, s.pivot.z) || 1;
        const nx = s.pivot.x / radial;
        const nz = s.pivot.z / radial;
        const push = this.chasmExpanded ? 22 + Math.random() * 12 : -(14 + Math.random() * 10);
        s.targetOffset.set(
          THREE.MathUtils.clamp(s.currentOffset.x + nx * push, -34, 34),
          THREE.MathUtils.clamp(s.currentOffset.y + (Math.random() - 0.5) * 10, -34, 34),
          THREE.MathUtils.clamp(s.currentOffset.z + nz * push, -34, 34),
        );
        s.duration = 0.92 + Math.random() * 0.22;
      } else if (mode === 'CASCADE_ELEVATOR') {
        const dir = k % 2 === 0 ? 1 : -1;
        const deltaY = dir * (18 + Math.random() * 18);
        s.targetOffset.set(
          s.currentOffset.x,
          THREE.MathUtils.clamp(s.currentOffset.y + deltaY, -40, 40),
          s.currentOffset.z,
        );
        s.delay = k * 0.065;
        s.duration = 0.64 + Math.random() * 0.18;
      } else {
        // LABYRINTH_SHUFFLE
        const axisX = Math.random() < 0.5;
        const delta = (Math.random() < 0.5 ? 1 : -1) * (14 + Math.random() * 16);
        s.targetOffset.set(
          axisX ? THREE.MathUtils.clamp(s.currentOffset.x + delta, -30, 30) : s.currentOffset.x,
          THREE.MathUtils.clamp(s.currentOffset.y + (Math.random() - 0.5) * 16, -36, 36),
          !axisX ? THREE.MathUtils.clamp(s.currentOffset.z + delta, -30, 30) : s.currentOffset.z,
        );
        if (Math.random() < 0.5) {
          const rotAxis = Math.floor(Math.random() * 3);
          const angle = (Math.random() < 0.5 ? 1 : -1) * Math.PI * 0.5;
          _eulerA.set(rotAxis === 0 ? angle : 0, rotAxis === 1 ? angle : 0, rotAxis === 2 ? angle : 0);
          _quatA.setFromEuler(_eulerA);
          s.targetQuat.copy(s.currentQuat).multiply(_quatA).normalize();
        }
        s.duration = 0.72 + Math.random() * 0.30;
      }

      s.progress = 0;
      s.isMoving = true;
      s.dirty = true;

      if (epicenters.length < 4) {
        epicenters.push(s.pivot.clone().add(s.currentOffset).multiplyScalar(0.55));
      }
    }

    // Pop sliding shoji doors open/shut (dramatic mass slam during LABYRINTH_SHUFFLE)
    const doorToggleChance = mode === 'LABYRINTH_SHUFFLE' ? 0.58 : 0.34;
    for (let i = 0; i < this.slidingDoors.length; i++) {
      const door = this.slidingDoors[i];
      if (Math.random() < doorToggleChance) {
        door.targetOpen = door.targetOpen > 0.5 ? 0 : 1;
      }
    }

    return epicenters;
  }

  private updateSectorMatrices(): boolean {
    let anyDirty = false;
    for (let i = 0; i < this.sectors.length; i++) {
      const s = this.sectors[i];
      if (!s.dirty) continue;
      anyDirty = true;

      // Transform around sector's local pivot: T(pivot + offset) * R(quat) * T(-pivot)
      _matPivotInv.makeTranslation(-s.pivot.x, -s.pivot.y, -s.pivot.z);
      _matA.makeRotationFromQuaternion(s.currentQuat);
      _matPivot.makeTranslation(
        s.pivot.x + s.currentOffset.x,
        s.pivot.y + s.currentOffset.y,
        s.pivot.z + s.currentOffset.z,
      );
      s.matrix.copy(_matPivot).multiply(_matA).multiply(_matPivotInv);
    }
    return anyDirty;
  }

  private syncAllBatches(forceAll = false): void {
    for (let b = 0; b < this.batches.length; b++) {
      const batch = this.batches[b];
      let meshChanged = false;
      for (let i = 0; i < batch.records.length; i++) {
        const rec = batch.records[i];
        if (rec.sectorId < 0) {
          if (forceAll) {
            batch.mesh.setMatrixAt(i, rec.localMatrix);
            meshChanged = true;
          }
          continue;
        }
        const s = this.sectors[rec.sectorId];
        if (!forceAll && !s.dirty) continue;
        _matA.copy(s.matrix).multiply(rec.localMatrix);
        batch.mesh.setMatrixAt(i, _matA);
        meshChanged = true;
      }
      if (meshChanged) {
        batch.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  private updateSlidingDoors(dt: number): void {
    let doorsDirty = false;
    let coresDirty = false;
    for (let i = 0; i < this.slidingDoors.length; i++) {
      const d = this.slidingDoors[i];
      const s = this.sectors[d.sectorId];
      const prev = d.openProgress;
      if (Math.abs(d.openProgress - d.targetOpen) > 0.001) {
        d.openProgress = THREE.MathUtils.damp(d.openProgress, d.targetOpen, 7.5, dt);
        doorsDirty = true;
      }
      if (s.dirty || Math.abs(d.openProgress - prev) > 0.0005) {
        // Compute sliding offset in local space
        _vecA.copy(d.slideAxis).multiplyScalar(d.slideAmount * d.openProgress);
        _matB.makeTranslation(_vecA.x, _vecA.y, _vecA.z);
        _matA.copy(s.matrix).multiply(_matB).multiply(d.baseMatrix);
        this.slidingDoorMesh.setMatrixAt(i, _matA);
        doorsDirty = true;
      }
      if (s.dirty) {
        _matB.makeScale(0.86, 0.86, 0.35);
        _matA.copy(s.matrix).multiply(d.baseMatrix).multiply(_matB);
        this.slidingCoreMesh.setMatrixAt(i, _matA);
        coresDirty = true;
      }
    }
    if (doorsDirty) this.slidingDoorMesh.instanceMatrix.needsUpdate = true;
    if (coresDirty) this.slidingCoreMesh.instanceMatrix.needsUpdate = true;
  }

  private updateLanterns(elapsed: number): void {
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const s = this.sectors[l.sectorId];
      const swayX = Math.sin(elapsed * l.swaySpeed + l.swayPhase) * l.swayAmp;
      const swayZ = Math.cos(elapsed * l.swaySpeed * 0.77 + l.swayPhase) * l.swayAmp * 0.8;
      _eulerA.set(swayX, 0, swayZ);
      _quatB.setFromEuler(_eulerA);
      _quatA.copy(l.baseQuat).multiply(_quatB);

      _matB.compose(l.basePosition, _quatA, l.scale);
      _matA.copy(s.matrix).multiply(_matB);
      this.chochinMesh.setMatrixAt(i, _matA);
    }
    this.chochinMesh.instanceMatrix.needsUpdate = true;
  }

  private lanternUpdateAccum = 0;

  public update(dt: number, elapsed: number): void {
    // Advance active Biwa sector shifts with punchy easeOutExpo
    let anyMoving = false;
    for (let i = 0; i < this.sectors.length; i++) {
      const s = this.sectors[i];
      if (!s.isMoving) {
        s.dirty = false;
        continue;
      }
      if (s.delay > 0) {
        s.delay = Math.max(0, s.delay - dt);
        continue;
      }
      anyMoving = true;
      s.progress = Math.min(1, s.progress + dt / s.duration);
      const eased = easeOutExpo(s.progress);

      s.currentOffset.lerpVectors(s.startOffset, s.targetOffset, eased);
      s.currentQuat.copy(s.startQuat).slerp(s.targetQuat, eased);
      s.dirty = true;

      if (s.progress >= 1) {
        s.isMoving = false;
      }
    }

    if (anyMoving) {
      this.updateSectorMatrices();
      this.syncAllBatches(false);
    }

    this.updateSlidingDoors(dt);

    // Throttle gentle lantern sway uploads to ~30Hz unless sectors are actively shifting
    this.lanternUpdateAccum += dt;
    if (anyMoving || this.lanternUpdateAccum >= 0.033) {
      this.lanternUpdateAccum = 0;
      this.updateLanterns(elapsed);
    }
  }

  public dispose(): void {
    this.batches.forEach((b) => b.mesh.dispose());
    this.slidingDoorMesh.dispose();
    this.slidingCoreMesh.dispose();
    this.chochinMesh.dispose();
    this.disposableGeometries.forEach((g) => g.dispose());
    this.disposableMaterials.forEach((m) => m.dispose());
  }
}
