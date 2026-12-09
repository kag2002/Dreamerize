import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAngelSunburstMaterial } from '../../shaders/paradiseShader';

export interface AngelInstanceEntry {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  sunburst: THREE.Mesh;
  haloGroup: THREE.Group;
  baseY: number;
  phase: number;
  isMonument: boolean;
}

export const OUTER_ANGEL_ISLAND_CENTERS: ReadonlyArray<{ x: number; y: number; z: number }> = [
  { x: -64.0, y: 4.2, z: -58.0 },
  { x: -34.0, y: 5.8, z: -94.0 },
  { x: 32.0, y: 6.4, z: -96.0 },
  { x: 68.0, y: 4.5, z: -56.0 },
  { x: -98.0, y: 4.8, z: 16.0 },
  { x: 96.0, y: 4.6, z: 22.0 }
];

export interface LifelikeAngelCircleHandle {
  group: THREE.Group;
  entries: AngelInstanceEntry[];
  update: (elapsedTime: number) => void;
}

function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  const keep = new Set(['position', 'normal', 'uv']);
  for (const name of Object.keys(g.attributes)) {
    if (!keep.has(name)) g.deleteAttribute(name);
  }
  geo.dispose();
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) return new THREE.BufferGeometry();
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge classical angel geometries');
  return merged;
}

/**
 * Applies clean box-planar UVs for fine alabaster/marble micro-relief shading.
 */
function applyPlanarUVs(geo: THREE.BufferGeometry, tileScale = 0.75): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  if (!pos || !norm) return geo;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = px * tileScale;
      uvs[i * 2 + 1] = pz * tileScale;
    } else if (nx >= nz) {
      uvs[i * 2] = pz * tileScale;
      uvs[i * 2 + 1] = py * tileScale;
    } else {
      uvs[i * 2] = px * tileScale;
      uvs[i * 2 + 1] = py * tileScale;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Sculpted classical Greco-Roman / Renaissance alabaster head with serene carved brow ridge,
 * straight classical nose, contoured cheekbones, parted lips, and laurel-crowned chignon curls.
 */
function buildClassicalSculptedHeadParts(
  alabasterParts: THREE.BufferGeometry[],
  bronzeParts: THREE.BufferGeometry[],
  headYaw = 0,
  headPitch = 0,
  headRoll = 0
): void {
  const head = new THREE.SphereGeometry(0.24, 32, 24);
  const pos = head.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= 0.82;
    y *= 1.15;
    z *= 0.96;

    // Tapered classical jawline and firm chin
    if (y < 0) {
      const lowerT = Math.min(1, -y / 0.27);
      x *= 1.0 - lowerT * lowerT * 0.34;
      if (z > 0) {
        z += Math.exp(-Math.pow((y + 0.22) * 16.0, 2.0)) * Math.exp(-x * x * 110.0) * 0.024;
      }
    }

    if (z > 0.11) {
      // Soft sculpted eye socket hollows & classical brow arch
      const eyeL = Math.hypot((x + 0.074) * 1.1, (y - 0.02) * 1.4);
      const eyeR = Math.hypot((x - 0.074) * 1.1, (y - 0.02) * 1.4);
      const eyeHollow = Math.exp(-eyeL * eyeL * 380.0) + Math.exp(-eyeR * eyeR * 380.0);
      z -= eyeHollow * 0.018;

      const browBand = Math.exp(-Math.pow((y - 0.055) * 28.0, 2.0)) * Math.exp(-x * x * 42.0);
      z += browBand * 0.014;

      // Classical straight Grecian nose bridge & tip
      const noseX = Math.exp(-x * x * 780.0);
      const noseY = Math.exp(-Math.pow((y + 0.015) * 16.0, 2.0));
      const noseTip = Math.exp(-x * x * 640.0) * Math.exp(-Math.pow((y + 0.056) * 28.0, 2.0));
      z += noseX * noseY * 0.036 + noseTip * 0.022;

      // Sculpted cheekbones & classical lips
      const cheekL = Math.hypot(x + 0.105, y + 0.042);
      const cheekR = Math.hypot(x - 0.105, y + 0.042);
      z += (Math.exp(-cheekL * cheekL * 180.0) + Math.exp(-cheekR * cheekR * 180.0)) * 0.016;

      const lipW = Math.exp(-x * x * 280.0);
      const upperLip = Math.exp(-Math.pow((y + 0.112) * 52.0, 2.0));
      const lowerLip = Math.exp(-Math.pow((y + 0.136) * 44.0, 2.0));
      z += lipW * (upperLip * 0.018 + lowerLip * 0.020);
    }

    pos.setXYZ(i, x, y, z);
  }
  head.computeVertexNormals();

  // Group transform around neck pivot (0, 1.46, 0.01)
  const pivotMat = new THREE.Matrix4().makeTranslation(0, 1.48, 0.02);
  const rotMat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(headPitch, headYaw, headRoll, 'YXZ'));
  const headXform = new THREE.Matrix4().multiplyMatrices(pivotMat, rotMat);

  head.applyMatrix4(headXform);
  alabasterParts.push(normalizeForMerge(head));

  // Carved classical swept curls & Greek chignon bun
  const crown = new THREE.SphereGeometry(0.246, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58);
  crown.scale(0.86, 1.12, 1.02);
  crown.rotateX(-0.20);
  crown.translate(0, 0.03, -0.02);
  crown.applyMatrix4(headXform);
  alabasterParts.push(normalizeForMerge(crown));

  const chignon = new THREE.SphereGeometry(0.11, 16, 12);
  chignon.scale(0.95, 0.90, 0.88);
  chignon.translate(0, -0.02, -0.22);
  chignon.applyMatrix4(headXform);
  alabasterParts.push(normalizeForMerge(chignon));

  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const ang = -Math.PI * 0.44 + t * Math.PI * 1.88;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    if (sa > 0.52) continue;
    const curl = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 0.16, 0.16, sa * 0.16 - 0.02),
      new THREE.Vector3(ca * 0.22, -0.02, sa * 0.21 - 0.06),
      new THREE.Vector3(ca * 0.14, -0.14, -0.20)
    ]);
    const strand = new THREE.TubeGeometry(curl, 10, 0.032, 8, false);
    strand.applyMatrix4(headXform);
    alabasterParts.push(normalizeForMerge(strand));
  }

  // Gilded-bronze laurel diadem resting on sculpted curls
  const diadem = new THREE.TorusGeometry(0.205, 0.015, 10, 32, Math.PI * 1.18);
  diadem.rotateX(Math.PI * 0.45);
  diadem.rotateZ(-Math.PI * 0.09);
  diadem.translate(0, 0.15, 0.03);
  diadem.applyMatrix4(headXform);
  bronzeParts.push(normalizeForMerge(diadem));
}

/**
 * Builds flowing classical draped chiton & contrapposto marble robes with deep carved folds.
 */
function buildClassicalDrapedBodyParts(
  alabasterParts: THREE.BufferGeometry[],
  bronzeParts: THREE.BufferGeometry[],
  stanceShiftX: number
): void {
  // Stepped classical plinth / carved cloud-scroll base directly under the statue robe
  const plinthA = new THREE.CylinderGeometry(0.72, 0.78, 0.14, 32);
  plinthA.translate(0, -1.78, 0);
  alabasterParts.push(normalizeForMerge(plinthA));

  const plinthMold = new THREE.TorusGeometry(0.73, 0.045, 10, 32);
  plinthMold.rotateX(Math.PI * 0.5);
  plinthMold.translate(0, -1.70, 0);
  alabasterParts.push(normalizeForMerge(plinthMold));

  // Flowing pleated classical marble chiton gown with sculpted contrapposto sweep
  const gownProfile = [
    new THREE.Vector2(0.0, -1.68),
    new THREE.Vector2(0.68, -1.68),
    new THREE.Vector2(0.60, -1.24),
    new THREE.Vector2(0.49, -0.68),
    new THREE.Vector2(0.37, -0.12),
    new THREE.Vector2(0.26, 0.42),
    new THREE.Vector2(0.23, 0.66),
    new THREE.Vector2(0.31, 0.94),
    new THREE.Vector2(0.29, 1.12),
    new THREE.Vector2(0.16, 1.22),
    new THREE.Vector2(0.0, 1.20)
  ];
  const gown = new THREE.LatheGeometry(gownProfile, 48);
  const gPos = gown.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    let x = gPos.getX(i);
    const y = gPos.getY(i);
    let z = gPos.getZ(i);
    const ang = Math.atan2(z, x);

    if (y > 0.32) {
      x *= 1.15;
      z *= 0.78;
    }

    const foldStrength = Math.max(0, Math.min(1, (0.76 - y) / 2.2));
    const folds =
      (Math.sin(ang * 13.0 + y * 1.1) * 0.042 +
        Math.cos(ang * 21.0 - y * 1.3) * 0.020) *
      foldStrength;
    const swayX = Math.pow(foldStrength, 1.5) * stanceShiftX * 0.14;
    const hemSweep = Math.pow(foldStrength, 1.8) * 0.22;
    const rad = Math.hypot(x, z);
    if (rad > 0.02) {
      x += (x / rad) * folds + swayX;
      z += (z / rad) * folds - hemSweep;
    }
    gPos.setXYZ(i, x, y, z);
  }
  gown.computeVertexNormals();
  alabasterParts.push(normalizeForMerge(gown));

  // Diagonal draped classical himation mantle sash across chest & hip
  const mantleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.28, 1.14, 0.08),
    new THREE.Vector3(-0.08, 0.92, 0.24),
    new THREE.Vector3(0.22, 0.66, 0.20),
    new THREE.Vector3(0.36, 0.10, 0.12),
    new THREE.Vector3(0.44, -0.78, -0.04)
  ]);
  const mantle = new THREE.TubeGeometry(mantleCurve, 22, 0.085, 12, false);
  mantle.scale(1.15, 0.95, 0.65);
  alabasterParts.push(normalizeForMerge(mantle));

  // Neck & classical collarbone
  const neck = new THREE.CylinderGeometry(0.095, 0.125, 0.26, 20);
  neck.translate(0, 1.24, 0.01);
  alabasterParts.push(normalizeForMerge(neck));

  const clavicle = new THREE.SphereGeometry(0.21, 18, 12);
  clavicle.scale(1.42, 0.44, 0.72);
  clavicle.translate(0, 1.13, 0.02);
  alabasterParts.push(normalizeForMerge(clavicle));

  // Tarnished gilded-bronze waist girdle & shoulder fibula clasp
  const sash = new THREE.TorusGeometry(0.255, 0.028, 10, 32);
  sash.scale(1.14, 1.0, 0.82);
  sash.rotateX(Math.PI * 0.5);
  sash.translate(0, 0.66, 0.0);
  bronzeParts.push(normalizeForMerge(sash));

  const brooch = new THREE.CylinderGeometry(0.052, 0.052, 0.028, 16);
  brooch.rotateX(Math.PI * 0.5);
  brooch.translate(-0.24, 1.12, 0.12);
  bronzeParts.push(normalizeForMerge(brooch));
}

/**
 * Builds sculpted classical arms/hands/props for 3 distinct asymmetrical statue poses:
 * 0 = Serene Prayer, 1 = Celestial Orb Herald (arm raised holding bronze sphere), 2 = Lyre Musician / Blessing
 */
function buildPoseArmsAndAttributes(
  poseIndex: number,
  alabasterParts: THREE.BufferGeometry[],
  bronzeParts: THREE.BufferGeometry[]
): void {
  const addArmTube = (pts: THREE.Vector3[], r0: number, r1: number) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 14, r0, 12, false);
    const pos = tube.attributes.position;
    // Gentle taper along forearm
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, (1.12 - y) / 0.55));
      if (r1 < r0) {
        const s = 1.0 - t * (1.0 - r1 / r0) * 0.35;
        pos.setX(i, pos.getX(i));
        void s;
      }
    }
    alabasterParts.push(normalizeForMerge(tube));
  };

  if (poseIndex === 0) {
    // Pose 0: Classical Praying / Contemplative Sanctuary Guardian
    for (const side of [-1, 1]) {
      addArmTube(
        [
          new THREE.Vector3(side * 0.28, 1.08, 0.0),
          new THREE.Vector3(side * 0.30, 0.78, 0.16),
          new THREE.Vector3(side * 0.14, 0.75, 0.35),
          new THREE.Vector3(side * 0.04, 0.85, 0.42)
        ],
        0.068,
        0.048
      );
      const palm = new THREE.SphereGeometry(0.058, 12, 10);
      palm.scale(0.45, 1.4, 1.05);
      palm.rotateX(-0.24);
      palm.translate(side * 0.022, 0.90, 0.44);
      alabasterParts.push(normalizeForMerge(palm));
    }
  } else if (poseIndex === 1) {
    // Pose 1: Celestial Herald — right arm lifted gracefully holding a gilded-bronze celestial orb, left hand at heart
    addArmTube(
      [
        new THREE.Vector3(0.28, 1.08, 0.0),
        new THREE.Vector3(0.40, 1.18, 0.16),
        new THREE.Vector3(0.44, 1.44, 0.30),
        new THREE.Vector3(0.38, 1.62, 0.36)
      ],
      0.065,
      0.046
    );
    const rightHand = new THREE.SphereGeometry(0.062, 12, 10);
    rightHand.scale(0.9, 0.75, 0.9);
    rightHand.translate(0.38, 1.65, 0.37);
    alabasterParts.push(normalizeForMerge(rightHand));

    // Gilded-bronze armillary celestial orb lifted in right hand
    const orbCore = new THREE.SphereGeometry(0.11, 18, 14);
    orbCore.translate(0.38, 1.79, 0.37);
    bronzeParts.push(normalizeForMerge(orbCore));

    const orbRingA = new THREE.TorusGeometry(0.16, 0.014, 8, 28);
    orbRingA.rotateY(0.45);
    orbRingA.translate(0.38, 1.79, 0.37);
    bronzeParts.push(normalizeForMerge(orbRingA));

    const orbRingB = new THREE.TorusGeometry(0.16, 0.014, 8, 28);
    orbRingB.rotateX(Math.PI * 0.45);
    orbRingB.translate(0.38, 1.79, 0.37);
    bronzeParts.push(normalizeForMerge(orbRingB));

    // Left hand resting serenely over draped mantle at heart
    addArmTube(
      [
        new THREE.Vector3(-0.28, 1.08, 0.0),
        new THREE.Vector3(-0.30, 0.84, 0.14),
        new THREE.Vector3(-0.10, 0.88, 0.30)
      ],
      0.066,
      0.048
    );
    const leftHand = new THREE.SphereGeometry(0.056, 12, 10);
    leftHand.scale(0.85, 0.65, 1.15);
    leftHand.translate(-0.07, 0.89, 0.31);
    alabasterParts.push(normalizeForMerge(leftHand));
  } else {
    // Pose 2: Celestial Musician / Guardian — cradling sculpted gilded-bronze harp/lyre on left, blessing hand on right
    addArmTube(
      [
        new THREE.Vector3(-0.28, 1.08, 0.0),
        new THREE.Vector3(-0.36, 0.82, 0.14),
        new THREE.Vector3(-0.26, 0.88, 0.34)
      ],
      0.066,
      0.048
    );
    addArmTube(
      [
        new THREE.Vector3(0.28, 1.08, 0.0),
        new THREE.Vector3(0.36, 0.88, 0.18),
        new THREE.Vector3(0.18, 0.98, 0.38)
      ],
      0.065,
      0.048
    );

    // Sculpted gilded-bronze classical lyre / celestial harp
    const lyreX = -0.18;
    const lyreY = 1.02;
    const lyreZ = 0.40;
    const lyreSoundbox = new THREE.CylinderGeometry(0.08, 0.05, 0.14, 16);
    lyreSoundbox.scale(1.4, 1.0, 0.75);
    lyreSoundbox.translate(lyreX, lyreY - 0.16, lyreZ);
    bronzeParts.push(normalizeForMerge(lyreSoundbox));

    for (const hs of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(lyreX + hs * 0.07, lyreY - 0.10, lyreZ),
        new THREE.Vector3(lyreX + hs * 0.17, lyreY + 0.08, lyreZ + 0.02),
        new THREE.Vector3(lyreX + hs * 0.12, lyreY + 0.26, lyreZ + 0.02)
      ]);
      bronzeParts.push(normalizeForMerge(new THREE.TubeGeometry(hornCurve, 12, 0.016, 8, false)));
    }
    const crossbar = new THREE.CylinderGeometry(0.015, 0.015, 0.30, 8);
    crossbar.rotateZ(Math.PI * 0.5);
    crossbar.translate(lyreX, lyreY + 0.25, lyreZ + 0.02);
    bronzeParts.push(normalizeForMerge(crossbar));

    for (let st = -2; st <= 2; st++) {
      const str = new THREE.CylinderGeometry(0.004, 0.004, 0.36, 6);
      str.translate(lyreX + st * 0.036, lyreY + 0.06, lyreZ + 0.015);
      bronzeParts.push(normalizeForMerge(str));
    }
  }
}

/**
 * Builds a single smooth, sculpted 3D rounded-tip beveled feather blade (ZERO triangular sawtooth edges!).
 */
function createSolidRoundedFeatherGeo(length: number, width: number, thickness: number, side: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-hw * 0.85, length * 0.18, -hw, length * 0.58, -hw * 0.72, length * 0.86);
  shape.bezierCurveTo(-hw * 0.45, length * 0.99, hw * 0.45, length * 0.99, hw * 0.72, length * 0.86);
  shape.bezierCurveTo(hw, length * 0.58, hw * 0.85, length * 0.18, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.55,
    bevelSize: hw * 0.16,
    bevelSegments: 2,
    curveSegments: 8
  });
  geo.translate(0, 0, -thickness * 0.5);

  // Sculpt graceful outward wing-sweep camber & gentle cup along feather length
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const fx = pos.getX(i);
    const fy = pos.getY(i);
    const fz = pos.getZ(i);
    const t = Math.max(0, Math.min(1, fy / Math.max(length, 0.01)));
    const sweepX = side * Math.pow(t, 1.65) * length * 0.12;
    const archZ = Math.sin(t * Math.PI) * length * 0.06 - (fx * fx) * 0.18;
    pos.setXYZ(i, fx + sweepX, fy, fz + archZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a graceful, smooth, 3-tier sculpted 3D classical marble angel wing
 * with rounded overlapping plumes following a continuous swan-arch envelope
 * (NO jagged sawtooth cutout edges!) plus a gilded-bronze leading-edge crest.
 */
function buildSculptedClassicalWingParts(
  side: number,
  alabasterParts: THREE.BufferGeometry[],
  bronzeParts: THREE.BufferGeometry[]
): void {
  // 1. Continuous sculpted upper wing arch bone sweeping gracefully upward & backward
  const archPts = [
    new THREE.Vector3(side * 0.15, 1.10, -0.14),
    new THREE.Vector3(side * 0.46, 1.56, -0.30),
    new THREE.Vector3(side * 0.84, 1.82, -0.50),
    new THREE.Vector3(side * 1.14, 1.52, -0.66),
    new THREE.Vector3(side * 1.22, 0.96, -0.74)
  ];
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archBone = new THREE.TubeGeometry(archCurve, 18, 0.064, 10, false);
  archBone.scale(1.0, 1.0, 0.72);
  alabasterParts.push(normalizeForMerge(archBone));

  // Gilded-bronze delicate wing shoulder crest filigree
  const bronzeCrest = new THREE.TubeGeometry(archCurve, 18, 0.021, 8, false);
  bronzeCrest.translate(0, 0.052, 0.02);
  bronzeParts.push(normalizeForMerge(bronzeCrest));

  // 2. Tier 1: 15 wide overlapping rounded-tip primary flight feathers draped gracefully downward & back
  const primaryCount = 15;
  for (let i = 0; i < primaryCount; i++) {
    const t = i / (primaryCount - 1); // 0 = outer sweeping tip, 1 = lower inner primary near waist
    const anchor = archCurve.getPointAt(Math.max(0.06, 0.96 - t * 0.88));

    // Smooth continuous bell envelope (no jagged steps!)
    const len = 1.46 - t * 0.66 + Math.sin(t * Math.PI) * 0.28;
    const width = 0.27 + (1.0 - t) * 0.05;
    const feather = createSolidRoundedFeatherGeo(len, width, 0.022, side);

    // Swept gracefully downward & backward along the classical folded archangel curve
    const tiltZ = side * (-2.62 + t * 0.48);
    feather.rotateZ(tiltZ);
    feather.rotateY(side * (-0.36 - (1.0 - t) * 0.22));
    feather.rotateX(0.14 + t * 0.08);
    feather.translate(anchor.x, anchor.y - 0.02, anchor.z - t * 0.012);
    alabasterParts.push(normalizeForMerge(feather));
  }

  // 3. Tier 2: 12 sculpted overlapping secondary coverts
  const secCount = 12;
  for (let i = 0; i < secCount; i++) {
    const t = i / (secCount - 1);
    const anchor = archCurve.getPointAt(Math.max(0.08, 0.90 - t * 0.82));
    const len = 0.96 - t * 0.36 + Math.sin(t * Math.PI) * 0.16;
    const feather = createSolidRoundedFeatherGeo(len, 0.26, 0.024, side);
    feather.rotateZ(side * (-2.66 + t * 0.44));
    feather.rotateY(side * (-0.32 - (1.0 - t) * 0.18));
    feather.rotateX(0.12 + t * 0.06);
    feather.translate(anchor.x, anchor.y + 0.01, anchor.z + 0.024);
    alabasterParts.push(normalizeForMerge(feather));
  }

  // 4. Tier 3: 9 plump shoulder tertiaries seamlessly blending wing into marble back
  const tertCount = 9;
  for (let i = 0; i < tertCount; i++) {
    const t = i / (tertCount - 1);
    const anchor = archCurve.getPointAt(Math.max(0.05, 0.72 - t * 0.67));
    const len = 0.58 - t * 0.18;
    const feather = createSolidRoundedFeatherGeo(len, 0.25, 0.026, side);
    feather.rotateZ(side * (-2.70 + t * 0.40));
    feather.rotateY(side * -0.26);
    feather.rotateX(0.10);
    feather.translate(anchor.x, anchor.y + 0.03, anchor.z + 0.044);
    alabasterParts.push(normalizeForMerge(feather));
  }
}

interface PoseGeoPair {
  alabasterBody: THREE.BufferGeometry;
  bronzeBody: THREE.BufferGeometry;
  leftWingAlabaster: THREE.BufferGeometry;
  leftWingBronze: THREE.BufferGeometry;
  rightWingAlabaster: THREE.BufferGeometry;
  rightWingBronze: THREE.BufferGeometry;
}

function buildPoseVariantGeo(poseIndex: number): PoseGeoPair {
  const alabasterParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];

  const headYaw = poseIndex === 0 ? 0.06 : poseIndex === 1 ? -0.16 : 0.14;
  const headPitch = poseIndex === 0 ? -0.08 : poseIndex === 1 ? -0.18 : 0.06;
  const headRoll = poseIndex === 0 ? 0.02 : poseIndex === 1 ? 0.06 : -0.07;
  const stanceShift = poseIndex === 0 ? 0.0 : poseIndex === 1 ? 0.35 : -0.35;

  buildClassicalDrapedBodyParts(alabasterParts, bronzeParts, stanceShift);
  buildClassicalSculptedHeadParts(alabasterParts, bronzeParts, headYaw, headPitch, headRoll);
  buildPoseArmsAndAttributes(poseIndex, alabasterParts, bronzeParts);

  const lWingA: THREE.BufferGeometry[] = [];
  const lWingB: THREE.BufferGeometry[] = [];
  buildSculptedClassicalWingParts(-1, lWingA, lWingB);

  const rWingA: THREE.BufferGeometry[] = [];
  const rWingB: THREE.BufferGeometry[] = [];
  buildSculptedClassicalWingParts(1, rWingA, rWingB);

  return {
    alabasterBody: applyPlanarUVs(mergeParts(alabasterParts), 0.72),
    bronzeBody: mergeParts(bronzeParts),
    leftWingAlabaster: applyPlanarUVs(mergeParts(lWingA), 0.72),
    leftWingBronze: mergeParts(lWingB),
    rightWingAlabaster: applyPlanarUVs(mergeParts(rWingA), 0.72),
    rightWingBronze: mergeParts(rWingB)
  };
}

/**
 * Builds sculpted classical Carrara alabaster & tarnished gilded-bronze celestial angel statues
 * with smooth layered 3D multi-feather wings, varied asymmetrical poses, and stepped marble pedestals
 * placed thoughtfully on courtyard terraces and varied distant monument plinths.
 */
export function buildLifelikePrayingAngelCircle(
  scene: THREE.Scene,
  fCx: number,
  fCz: number,
  polishedGoldMat: THREE.MeshStandardMaterial,
  extraMaterials: THREE.Material[],
  carraraMarbleMat?: THREE.MeshStandardMaterial,
  gildedBronzeMat?: THREE.MeshStandardMaterial,
  getHeight?: (x: number, z: number) => number,
  islandOptions?: {
    cliffMat?: THREE.Material;
    cloudPuffMat?: THREE.ShaderMaterial;
    goldenCrystalMat?: THREE.Material;
    hangingVineMat?: THREE.ShaderMaterial;
  }
): LifelikeAngelCircleHandle {
  // Classical carved Parian alabaster / Carrara marble (fog: true for natural aerial perspective!)
  const alabasterMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eee8de'),
    map: carraraMarbleMat?.map ?? null,
    normalMap: carraraMarbleMat?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: carraraMarbleMat?.roughnessMap ?? null,
    roughness: 0.42,
    metalness: 0.02,
    sheen: 0.38,
    sheenRoughness: 0.44,
    sheenColor: new THREE.Color('#ffe5bf'),
    clearcoat: 0.14,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.72,
    fog: true
  });

  // Rich tarnished gilded bronze for halos, diadems, lyres, orbs, and wing leading-edge crests
  const bronzeMat =
    gildedBronzeMat ??
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cc973e'),
      metalness: 0.90,
      roughness: 0.22,
      envMapIntensity: 1.45,
      fog: true
    });

  const pedestalMat =
    carraraMarbleMat ??
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dcd4c8'),
      roughness: 0.56,
      metalness: 0.04,
      fog: true
    });

  void polishedGoldMat;

  const softNimbusMat = createAngelSunburstMaterial();
  extraMaterials.push(alabasterMat, softNimbusMat);
  if (!gildedBronzeMat) extraMaterials.push(bronzeMat);
  if (!carraraMarbleMat) extraMaterials.push(pedestalMat);

  // Build 3 distinct asymmetrical classical pose variants once
  const poseVariants = [0, 1, 2].map((p) => buildPoseVariantGeo(p));

  // Sculpted classical filigree halo ring (solid tarnished gilded bronze, zero cartoon ring!)
  const haloRingGeo = new THREE.TorusGeometry(0.32, 0.020, 12, 48);
  haloRingGeo.rotateX(Math.PI * 0.44);
  const haloOuterGeo = new THREE.TorusGeometry(0.37, 0.011, 10, 48);
  haloOuterGeo.rotateX(Math.PI * 0.44);

  // Soft celestial nimbus behind distant monument statues only
  const nimbusGeo = new THREE.PlaneGeometry(7.2, 7.2, 1, 1);

  // Shared classical stepped marble pedestal for grounded & monument statues
  const buildPedestalGeo = (tall: boolean): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const hCol = tall ? 4.8 : 1.15;
    const baseStep = new THREE.BoxGeometry(2.15, 0.28, 2.15);
    baseStep.translate(0, 0.14, 0);
    parts.push(normalizeForMerge(baseStep));

    const midStep = new THREE.BoxGeometry(1.75, 0.22, 1.75);
    midStep.translate(0, 0.39, 0);
    parts.push(normalizeForMerge(midStep));

    const drum = new THREE.CylinderGeometry(0.76, 0.86, hCol, 48);
    drum.translate(0, 0.50 + hCol * 0.5, 0);
    parts.push(normalizeForMerge(drum));

    const capMolding = new THREE.CylinderGeometry(0.96, 0.78, 0.24, 48);
    capMolding.translate(0, 0.50 + hCol + 0.12, 0);
    parts.push(normalizeForMerge(capMolding));

    const topSlab = new THREE.BoxGeometry(1.66, 0.18, 1.66);
    topSlab.translate(0, 0.50 + hCol + 0.32, 0);
    parts.push(normalizeForMerge(topSlab));

    return applyPlanarUVs(mergeParts(parts), 0.55);
  };

  const lowPedestalGeo = buildPedestalGeo(false);
  const tallMonumentPillarGeo = buildPedestalGeo(false);

  // Sculpted floating craggy limestone-strata sanctuary island geometry for each outer monument angel
  // (layered horizontal rock strata shelves, fractured cliff buttresses, craggy underside roots — ZERO raw cones!)
  const createCraggyRockChunk = (
    rx: number,
    ry: number,
    rz: number,
    seed: number,
    taperBottom = 0.0
  ): THREE.BufferGeometry => {
    const geo = new THREE.SphereGeometry(1.0, 26, 20);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);

      // Stepped horizontal sedimentary strata shelves + angular cleavage fractures
      const strata = Math.sin(vy * 9.5 + seed) * 0.085 + Math.cos(vy * 18.5 - seed * 1.3) * 0.045;
      const ledge = Math.sin(vy * 13.0 + Math.cos(ang * 2.0 + seed) * 0.45) * 0.065;
      const cleftA = 1.0 - Math.abs(Math.sin(ang * 3.0 + vy * 1.15 + seed));
      const cleftB = 1.0 - Math.abs(Math.cos(ang * 5.0 - vy * 1.75 + seed * 1.7));
      const crag = 0.80 + 0.20 * Math.pow(cleftA, 1.3) + 0.08 * (cleftB * 2.0 - 1.0) + strata + ledge;

      let pinch = 1.0;
      if (taperBottom > 0 && vy < 0) {
        const dt = Math.min(1, Math.abs(vy));
        pinch = Math.max(0.14, 1.0 - Math.pow(dt, 0.95) * taperBottom);
        vy -= dt * taperBottom * 0.35;
      }

      vx *= rx * crag * pinch;
      vz *= rz * crag * pinch;
      vy = vy > 0.12 ? (0.12 + (vy - 0.12) * 0.42) * ry : vy * ry;
      pos.setXYZ(i, vx, vy, vz);
    }
    geo.computeVertexNormals();
    return applyPlanarUVs(geo, 0.22);
  };

  const buildAngelIslandKeelGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];

    // Main sculpted multi-tiered craggy limestone canyon core (NO smooth cone!)
    const mainBody = new THREE.SphereGeometry(5.9, 36, 28);
    const mPos = mainBody.attributes.position;
    for (let i = 0; i < mPos.count; i++) {
      let rx = mPos.getX(i);
      let ry = mPos.getY(i);
      let rz = mPos.getZ(i);
      const ang = Math.atan2(rz, rx);

      if (ry > 0) {
        const rimCrag = 0.94 + 0.10 * Math.sin(ang * 6.0) + 0.06 * Math.cos(ang * 11.0);
        ry = Math.min(0.18, ry * 0.08);
        rx *= rimCrag;
        rz *= rimCrag;
      } else {
        const depthT = Math.min(1, Math.abs(ry) / 5.9);
        const strataTier = Math.sin(depthT * Math.PI * 7.5) * 0.11 + Math.sin(depthT * Math.PI * 15.0) * 0.045;
        const buttress = 0.84 + 0.16 * Math.sin(ang * 5.0 + depthT * 2.4) + 0.09 * Math.cos(ang * 9.0 - depthT * 3.1) + strataTier;
        const taper = Math.max(0.16, Math.pow(1.0 - depthT * 0.84, 0.72));
        rx *= taper * buttress;
        rz *= taper * buttress;
        ry = -Math.pow(depthT, 1.04) * 14.2 + Math.sin(ang * 4.0 + depthT * 4.0) * 0.35 * depthT;
      }
      mPos.setXYZ(i, rx, ry, rz);
    }
    mainBody.computeVertexNormals();
    applyPlanarUVs(mainBody, 0.20);
    parts.push(normalizeForMerge(mainBody));

    // Overlapping fractured limestone overhang shelves & buttresses around the upper cliff rim
    for (let b = 0; b < 7; b++) {
      const ba = (b / 7) * Math.PI * 2 + 0.22;
      const shelf = createCraggyRockChunk(2.35 + (b % 2) * 0.45, 2.4 + (b % 3) * 0.6, 2.15, b * 4.7 + 1.1, 0.52);
      shelf.rotateY(-ba + 0.25);
      shelf.translate(Math.cos(ba) * 4.15, -1.6 - (b % 3) * 0.75, Math.sin(ba) * 4.15);
      parts.push(normalizeForMerge(shelf));
    }

    // Asymmetric gnarled craggy root spires plunging deep beneath the cliff strata
    for (let sp = 0; sp < 4; sp++) {
      const sa = (sp / 4) * Math.PI * 2 + 0.55;
      const dist = sp === 0 ? 0.6 : 2.35 + (sp % 2) * 0.65;
      const rootSpire = createCraggyRockChunk(
        1.45 - sp * 0.12,
        4.6 - sp * 0.35,
        1.35 - sp * 0.10,
        sp * 9.3 + 3.1,
        0.84
      );
      rootSpire.rotateZ((sp % 2 === 0 ? 1 : -1) * 0.08);
      rootSpire.translate(Math.cos(sa) * dist, -8.2 - (sp % 2) * 1.4, Math.sin(sa) * dist);
      parts.push(normalizeForMerge(rootSpire));
    }

    return mergeParts(parts);
  };

  // Sculpted glowing golden quartz crystal cluster for outer angel island undersides
  const buildGoldCrystalClusterGeo = (): THREE.BufferGeometry => {
    const cParts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      const h = k === 0 ? 1.85 : 1.05 + (k % 3) * 0.32;
      const r = k === 0 ? 0.28 : 0.18 + (k % 2) * 0.05;
      const shaft = applyPlanarUVs(new THREE.CylinderGeometry(r * 0.62, r, h, 6, 1), 0.5);
      shaft.translate(0, h * 0.5, 0);
      const tip = applyPlanarUVs(new THREE.ConeGeometry(r * 0.62, h * 0.35, 6, 1), 0.5);
      tip.translate(0, h + h * 0.175, 0);
      const shard = mergeParts([normalizeForMerge(shaft), normalizeForMerge(tip)]);
      const tilt = k === 0 ? 0.05 : 0.34 + (k % 2) * 0.18;
      shard.rotateX(Math.PI + Math.cos(a) * tilt);
      shard.rotateZ(Math.sin(a) * tilt);
      shard.translate(Math.cos(a) * (k === 0 ? 0 : 0.36), -0.1, Math.sin(a) * (k === 0 ? 0 : 0.36));
      cParts.push(normalizeForMerge(shard));
    }
    return mergeParts(cParts);
  };

  const buildAngelIslandDeckGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const deckBase = applyPlanarUVs(new THREE.CylinderGeometry(5.5, 5.9, 0.55, 36), 0.45);
    deckBase.translate(0, -0.22, 0);
    parts.push(normalizeForMerge(deckBase));

    const deckStep = applyPlanarUVs(new THREE.CylinderGeometry(4.4, 4.75, 0.36, 36), 0.5);
    deckStep.translate(0, 0.18, 0);
    parts.push(normalizeForMerge(deckStep));

    const rim = applyPlanarUVs(new THREE.TorusGeometry(5.35, 0.20, 10, 36), 0.55);
    rim.rotateX(Math.PI * 0.5);
    rim.translate(0, 0.06, 0);
    parts.push(normalizeForMerge(rim));

    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2;
      const pier = applyPlanarUVs(new THREE.BoxGeometry(0.55, 0.92, 0.55), 0.65);
      pier.rotateY(-ka);
      pier.translate(Math.cos(ka) * 5.05, 0.46, Math.sin(ka) * 5.05);
      parts.push(normalizeForMerge(pier));
    }
    return mergeParts(parts);
  };

  const angelIslandKeelGeo = buildAngelIslandKeelGeo();
  const angelIslandDeckGeo = buildAngelIslandDeckGeo();
  const islandCliffMat = islandOptions?.cliffMat ?? pedestalMat;
  const goldCrystalGeo = buildGoldCrystalClusterGeo();
  const goldCrystalMat =
    islandOptions?.goldenCrystalMat ??
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fde68a'),
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.62,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
      iridescence: 0.45,
      flatShading: true
    });
  if (!islandOptions?.goldenCrystalMat) extraMaterials.push(goldCrystalMat);

  const angelCircleGroup = new THREE.Group();
  angelCircleGroup.name = 'ClassicalCelestialStatues';
  const entries: AngelInstanceEntry[] = [];

  interface StatuePlacement {
    x: number;
    z: number;
    yOverride?: number;
    lookX: number;
    lookY: number;
    lookZ: number;
    scale: number;
    pose: number;
    asymWingTilt: number;
    isMonument: boolean;
    pedestalTopOffset: number;
  }

  const evalH = (x: number, z: number): number => (getHeight ? getHeight(x, z) : 0.0);

  // 8 Grounded Courtyard / Sanctuary Classical Statues + 6 Sculpted Cloud-Wreathed Floating Island Sanctuary Angels
  const placements: StatuePlacement[] = [
    // Flanking South Entry Forecourt Canal
    { x: -6.4, z: 20.4, lookX: 0, lookY: 2.2, lookZ: 14.0, scale: 1.48, pose: 1, asymWingTilt: 0.10, isMonument: false, pedestalTopOffset: 1.98 },
    { x: 6.4, z: 20.4, lookX: 0, lookY: 2.2, lookZ: 14.0, scale: 1.48, pose: 2, asymWingTilt: -0.09, isMonument: false, pedestalTopOffset: 1.98 },
    // Flanking Grand Fountain East & West Garden Approaches (asymmetrical!)
    { x: -13.2, z: 6.2, lookX: fCx, lookY: 2.8, lookZ: fCz, scale: 1.66, pose: 0, asymWingTilt: 0.06, isMonument: false, pedestalTopOffset: 1.98 },
    { x: 13.4, z: -2.2, lookX: fCx, lookY: 2.8, lookZ: fCz, scale: 1.70, pose: 1, asymWingTilt: -0.08, isMonument: false, pedestalTopOffset: 1.98 },
    // Flanking North Marble Rotunda Steps
    { x: -7.5, z: -11.4, lookX: 0, lookY: 2.6, lookZ: 2.0, scale: 1.76, pose: 2, asymWingTilt: 0.07, isMonument: false, pedestalTopOffset: 1.98 },
    { x: 7.5, z: -11.4, lookX: 0, lookY: 2.6, lookZ: 2.0, scale: 1.76, pose: 0, asymWingTilt: -0.07, isMonument: false, pedestalTopOffset: 1.98 },
    // Flanking West & East Bridge Portals
    { x: -31.8, z: -10.0, lookX: 0, lookY: 2.8, lookZ: -10.0, scale: 1.62, pose: 1, asymWingTilt: 0.09, isMonument: false, pedestalTopOffset: 1.98 },
    { x: 31.8, z: -10.0, lookX: 0, lookY: 2.8, lookZ: -10.0, scale: 1.62, pose: 2, asymWingTilt: -0.09, isMonument: false, pedestalTopOffset: 1.98 },

    // 6 Grounded Outer Celestial Island Shrine Angels (each standing atop a sculpted cloud-wreathed marble island!)
    { x: -64.0, yOverride: 4.2, z: -58.0, lookX: 0, lookY: 4.0, lookZ: 2.0, scale: 2.65, pose: 1, asymWingTilt: 0.10, isMonument: true, pedestalTopOffset: 1.98 },
    { x: -34.0, yOverride: 5.8, z: -94.0, lookX: 0, lookY: 5.0, lookZ: -14.0, scale: 2.85, pose: 0, asymWingTilt: -0.08, isMonument: true, pedestalTopOffset: 1.98 },
    { x: 32.0, yOverride: 6.4, z: -96.0, lookX: 0, lookY: 5.0, lookZ: -14.0, scale: 2.95, pose: 2, asymWingTilt: 0.10, isMonument: true, pedestalTopOffset: 1.98 },
    { x: 68.0, yOverride: 4.5, z: -56.0, lookX: 0, lookY: 4.0, lookZ: 2.0, scale: 2.70, pose: 1, asymWingTilt: -0.10, isMonument: true, pedestalTopOffset: 1.98 },
    { x: -98.0, yOverride: 4.8, z: 16.0, lookX: 0, lookY: 3.5, lookZ: 2.0, scale: 2.75, pose: 2, asymWingTilt: 0.09, isMonument: true, pedestalTopOffset: 1.98 },
    { x: 96.0, yOverride: 4.6, z: 22.0, lookX: 0, lookY: 3.5, lookZ: 2.0, scale: 2.65, pose: 0, asymWingTilt: -0.09, isMonument: true, pedestalTopOffset: 1.98 }
  ];

  const cloudWreathPositions: Array<{ x: number; y: number; z: number; sx: number; sy: number; seed: number }> = [];

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const variant = poseVariants[p.pose % poseVariants.length];

    const pedestalY = p.yOverride !== undefined ? p.yOverride : evalH(p.x, p.z) - 0.08;
    const pedGroup = new THREE.Group();
    pedGroup.name = `AngelStatuePedestal_${i + 1}`;
    pedGroup.position.set(p.x, pedestalY, p.z);

    if (p.isMonument) {
      const keelMesh = new THREE.Mesh(angelIslandKeelGeo, islandCliffMat);
      keelMesh.receiveShadow = true;
      pedGroup.add(keelMesh);

      const deckMesh = new THREE.Mesh(angelIslandDeckGeo, pedestalMat);
      deckMesh.receiveShadow = true;
      pedGroup.add(deckMesh);

      // Glowing golden crystal clusters anchored beneath the craggy cliff ledges
      for (let gc = 0; gc < 3; gc++) {
        const ga = (gc / 3) * Math.PI * 2 + i * 0.85;
        const gDist = 3.2 + (gc % 2) * 0.9;
        const crystalCluster = new THREE.Mesh(goldCrystalGeo, goldCrystalMat);
        crystalCluster.name = `AngelIslandGoldCrystal_${i + 1}_${gc + 1}`;
        crystalCluster.position.set(Math.cos(ga) * gDist, -2.6 - gc * 0.85, Math.sin(ga) * gDist);
        crystalCluster.rotation.y = ga;
        crystalCluster.scale.setScalar(0.85 + (gc % 2) * 0.3);
        pedGroup.add(crystalCluster);
      }

      // Lush trailing cloud wisps wreathing the craggy limestone cliff strata
      for (let c = 0; c < 12; c++) {
        const ca = (c / 12) * Math.PI * 2 + i * 0.45;
        const isLower = c >= 8;
        const rad = isLower ? 2.4 + (c % 2) * 1.4 : 4.8 + (c % 3) * 1.5;
        cloudWreathPositions.push({
          x: p.x + Math.cos(ca) * rad,
          y: pedestalY - (isLower ? 8.2 + (c % 2) * 1.6 : 3.2 + (c % 3) * 1.4),
          z: p.z + Math.sin(ca) * rad,
          sx: isLower ? 10.5 + (c % 2) * 2.5 : 8.2 + (c % 3) * 2.0,
          sy: isLower ? 4.8 : 3.8 + (c % 2) * 1.4,
          seed: i * 19.3 + c * 3.7
        });
      }
    }

    const pedMesh = new THREE.Mesh(p.isMonument ? tallMonumentPillarGeo : lowPedestalGeo, pedestalMat);
    pedMesh.castShadow = !p.isMonument;
    pedMesh.receiveShadow = true;
    const pedScale = p.isMonument ? 1.38 : 1.0;
    pedMesh.scale.setScalar(pedScale);
    if (p.isMonument) pedMesh.position.y = 0.34;
    pedGroup.add(pedMesh);
    angelCircleGroup.add(pedGroup);

    const pedBaseOffset = p.isMonument ? 0.34 : 0.0;
    const baseY = pedestalY + pedBaseOffset + p.pedestalTopOffset * pedScale + 1.82 * p.scale;
    const angelGroup = new THREE.Group();
    angelGroup.name = `ClassicalAngelStatue_${i + 1}`;
    angelGroup.position.set(p.x, baseY, p.z);
    angelGroup.lookAt(p.lookX, baseY * 0.72 + p.lookY * 0.28, p.lookZ);
    angelGroup.scale.setScalar(p.scale);

    const bodyMesh = new THREE.Mesh(variant.alabasterBody, alabasterMat);
    bodyMesh.castShadow = !p.isMonument;
    bodyMesh.receiveShadow = true;
    const bronzeMesh = new THREE.Mesh(variant.bronzeBody, bronzeMat);
    bronzeMesh.castShadow = !p.isMonument;
    angelGroup.add(bodyMesh, bronzeMesh);

    const haloGroup = new THREE.Group();
    const haloInner = new THREE.Mesh(haloRingGeo, bronzeMat);
    haloInner.position.set(0, 1.84, -0.05);
    const haloOuter = new THREE.Mesh(haloOuterGeo, bronzeMat);
    haloOuter.position.set(0, 1.84, -0.05);
    haloGroup.add(haloInner, haloOuter);
    angelGroup.add(haloGroup);

    // Subtle soft atmospheric nimbus ONLY behind distant monumental statues (never glaring additive blasts!)
    const sunburst = new THREE.Mesh(nimbusGeo, softNimbusMat);
    sunburst.position.set(0, 1.35, -0.85);
    sunburst.visible = p.isMonument;
    angelGroup.add(sunburst);

    const leftWing = new THREE.Group();
    leftWing.rotation.z = p.asymWingTilt * 0.45;
    leftWing.rotation.y = p.asymWingTilt * 0.35;
    const lwA = new THREE.Mesh(variant.leftWingAlabaster, alabasterMat);
    lwA.castShadow = !p.isMonument;
    lwA.receiveShadow = true;
    const lwB = new THREE.Mesh(variant.leftWingBronze, bronzeMat);
    leftWing.add(lwA, lwB);

    const rightWing = new THREE.Group();
    rightWing.rotation.z = p.asymWingTilt * 0.45;
    rightWing.rotation.y = -p.asymWingTilt * 0.35;
    const rwA = new THREE.Mesh(variant.rightWingAlabaster, alabasterMat);
    rwA.castShadow = !p.isMonument;
    rwA.receiveShadow = true;
    const rwB = new THREE.Mesh(variant.rightWingBronze, bronzeMat);
    rightWing.add(rwA, rwB);

    angelGroup.add(leftWing, rightWing);
    angelCircleGroup.add(angelGroup);

    entries.push({
      group: angelGroup,
      leftWing,
      rightWing,
      sunburst,
      haloGroup,
      baseY,
      phase: i * 0.65,
      isMonument: p.isMonument
    });
  }

  if (islandOptions?.cloudPuffMat && cloudWreathPositions.length > 0) {
    const wreathQuadGeo = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
    const wreathSeeds = new Float32Array(cloudWreathPositions.length);
    const wreathMesh = new THREE.InstancedMesh(wreathQuadGeo, islandOptions.cloudPuffMat, cloudWreathPositions.length);
    wreathMesh.name = 'AngelIslandCloudWreaths';
    wreathMesh.frustumCulled = false;
    const wMat = new THREE.Matrix4();
    const wPos = new THREE.Vector3();
    const wQuat = new THREE.Quaternion();
    const wScale = new THREE.Vector3();
    const wCol = new THREE.Color('#f7f4fb');
    for (let wi = 0; wi < cloudWreathPositions.length; wi++) {
      const cw = cloudWreathPositions[wi];
      wPos.set(cw.x, cw.y, cw.z);
      wScale.set(cw.sx, cw.sy, 1.0);
      wMat.compose(wPos, wQuat, wScale);
      wreathMesh.setMatrixAt(wi, wMat);
      wreathMesh.setColorAt(wi, wCol);
      wreathSeeds[wi] = cw.seed;
    }
    wreathQuadGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(wreathSeeds, 1));
    wreathMesh.instanceMatrix.needsUpdate = true;
    if (wreathMesh.instanceColor) wreathMesh.instanceColor.needsUpdate = true;
    angelCircleGroup.add(wreathMesh);
  }

  scene.add(angelCircleGroup);

  const update = (elapsedTime: number) => {
    softNimbusMat.uniforms.uTime.value = elapsedTime;

    for (let i = 0; i < entries.length; i++) {
      const a = entries[i];
      if (a.isMonument) {
        // Monumental statues remain grounded atop their sky-pillars while wings/halos subtly shimmer
        a.haloGroup.rotation.y = Math.sin(elapsedTime * 0.35 + a.phase) * 0.04;
      } else {
        a.haloGroup.rotation.y = Math.sin(elapsedTime * 0.25 + a.phase) * 0.025;
      }
    }
  };

  return {
    group: angelCircleGroup,
    entries,
    update
  };
}
