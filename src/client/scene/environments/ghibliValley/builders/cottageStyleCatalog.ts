import * as THREE from 'three';
import {
  applyVerticalAoColor,
  createGableRoofGeometry,
  type CottageSpec,
} from '../GhibliValleyScene';

export type CottageBucketKey =
  | 'wall'
  | 'terracotta'
  | 'teal'
  | 'slate'
  | 'emerald'
  | 'cedar'
  | 'stone'
  | 'wood'
  | 'glass'
  | 'glow'
  | 'interior'
  | 'shutter'
  | 'iron'
  | 'canvas'
  | 'straw'
  | 'flowers';

export type AddPartFn = (
  bucket: CottageBucketKey,
  geo: THREE.BufferGeometry,
  localPos: [number, number, number],
  parentMat: THREE.Matrix4,
  localRot?: [number, number, number],
  vertexHexColor?: string
) => void;

export type AddFramedWindowFn = (
  localPos: [number, number, number],
  winW: number,
  winH: number,
  face: 'front' | 'back' | 'left' | 'right',
  parentMat: THREE.Matrix4,
  withShutters?: boolean
) => void;

/**
 * Steep-sided gambrel/mansard roof inspired by *Whisper of the Heart* (User's Image 2).
 * Lower skirt rises steeply from (+/-w/2, 0) to (+/-w*0.33, h*0.64), then upper slope meets (0, h).
 */
export function createGambrelRoofGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const kw = w * 0.33;
  const kh = h * 0.64;
  const hd = d * 0.5;

  const positions: number[] = [];
  const uvs: number[] = [];

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    e: [number, number, number],
    uScale: number,
    vScale: number
  ) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...e);
    uvs.push(0, 0, uScale, 0, uScale, vScale, 0, 0, uScale, vScale, 0, vScale);
  };
  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    u1: number,
    v1: number,
    u2: number,
    v2: number,
    u3: number,
    v3: number
  ) => {
    positions.push(...a, ...b, ...c);
    uvs.push(u1, v1, u2, v2, u3, v3);
  };

  const uD = d / 2.2;
  const vLow = Math.hypot(hw - kw, kh) / 2.0;
  const vHigh = Math.hypot(kw, h - kh) / 2.0;

  // Left slopes (-X)
  pushQuad([-hw, 0, hd], [-hw, 0, -hd], [-kw, kh, -hd], [-kw, kh, hd], uD, vLow);
  pushQuad([-kw, kh, hd], [-kw, kh, -hd], [0, h, -hd], [0, h, hd], uD, vHigh);
  // Right slopes (+X)
  pushQuad([hw, 0, -hd], [hw, 0, hd], [kw, kh, hd], [kw, kh, -hd], uD, vLow);
  pushQuad([kw, kh, -hd], [kw, kh, hd], [0, h, hd], [0, h, -hd], uD, vHigh);

  // Front gable end (+Z) and back gable end (-Z)
  for (const [z, flip] of [[hd, false], [-hd, true]] as const) {
    const tri = (p1: [number, number, number], p2: [number, number, number], p3: [number, number, number]) => {
      if (flip) pushTri(p1, p3, p2, p1[0] / 2.2, p1[1] / 2.0, p3[0] / 2.2, p3[1] / 2.0, p2[0] / 2.2, p2[1] / 2.0);
      else pushTri(p1, p2, p3, p1[0] / 2.2, p1[1] / 2.0, p2[0] / 2.2, p2[1] / 2.0, p3[0] / 2.2, p3[1] / 2.0);
    };
    tri([-hw, 0, z], [hw, 0, z], [kw, kh, z]);
    tri([-hw, 0, z], [kw, kh, z], [-kw, kh, z]);
    tri([-kw, kh, z], [kw, kh, z], [0, h, z]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds timber bargeboard trim hugging both lower steep & upper gentle segments of a gambrel roof.
 */
export function addGambrelBargeboards(
  w: number,
  h: number,
  d: number,
  roofBaseY: number,
  cMat: THREE.Matrix4,
  addPart: AddPartFn
): void {
  const hw = w * 0.5;
  const kw = w * 0.33;
  const kh = h * 0.64;
  const hd = d * 0.5;
  const lowLen = Math.hypot(hw - kw, kh);
  const lowAng = Math.atan2(kh, hw - kw);
  const highLen = Math.hypot(kw, h - kh);
  const highAng = Math.atan2(h - kh, kw);

  // Ridge beam capping gambrel apex
  addPart('wood', new THREE.BoxGeometry(0.18, 0.16, d + 0.14), [0, roofBaseY + h + 0.04, 0], cMat);

  for (const sz of [-1, 1]) {
    const zPos = sz * (hd + 0.02);
    for (const sx of [-1, 1]) {
      // Lower steep bargeboard
      addPart(
        'wood',
        new THREE.BoxGeometry(lowLen + 0.08, 0.14, 0.09),
        [sx * (hw + kw) * 0.5, roofBaseY + kh * 0.5, zPos],
        cMat,
        [0, 0, -sx * lowAng]
      );
      // Upper gentle bargeboard
      addPart(
        'wood',
        new THREE.BoxGeometry(highLen + 0.08, 0.13, 0.09),
        [sx * kw * 0.5, roofBaseY + (kh + h) * 0.5, zPos],
        cMat,
        [0, 0, -sx * highAng]
      );
    }
  }
}

/**
 * Adds unmistakable architectural silhouette details for each of the 5 Studio Ghibli cottage styles.
 * Note: in `villageAndBakery.ts` local space, `-Z` is the FRONT entrance facade.
 */
export function addGhibliCottageStyleAccents(
  c: CottageSpec,
  cMat: THREE.Matrix4,
  roofBucket: CottageBucketKey,
  addPart: AddPartFn,
  addFramedWindow: AddFramedWindowFn
): void {
  const hw = c.w * 0.5;
  const hd = c.d * 0.5;
  const frontZ = -hd;

  switch (c.archStyle) {
    case 'whisper-hilltop': {
      // Overhanging timber veranda on angled wooden support stilts & knee-braces (-Z front)
      const deckW = c.w + 0.36;
      const deckD = 1.48;
      const deckZ = frontZ - deckD * 0.5;
      const deckY = 1.98;
      addPart('wood', new THREE.BoxGeometry(deckW, 0.14, deckD), [0, deckY, deckZ], cMat);
      addPart('wood', new THREE.BoxGeometry(deckW, 0.09, 0.10), [0, deckY + 0.78, frontZ - deckD + 0.05], cMat);
      for (let bx = -deckW * 0.48; bx <= deckW * 0.48 + 0.01; bx += 0.38) {
        addPart('wood', new THREE.BoxGeometry(0.06, 0.78, 0.06), [bx, deckY + 0.39, frontZ - deckD + 0.05], cMat);
      }
      // Corner timber stilts & diagonal braces down to stone footings
      for (const sx of [-1, 1]) {
        const px = sx * (deckW * 0.46);
        const pz = frontZ - deckD + 0.14;
        addPart('stone', new THREE.BoxGeometry(0.28, 0.34, 0.28), [px, 0.08, pz], cMat);
        addPart('wood', new THREE.BoxGeometry(0.14, deckY + 1.15, 0.14), [px, (deckY + 1.15) * 0.5 + 0.1, pz], cMat);
        // Diagonal knee brace
        addPart('wood', new THREE.BoxGeometry(0.10, 0.85, 0.10), [px, deckY - 0.32, pz + 0.30], cMat, [-0.62, 0, 0]);
      }
      // Roofed lean-to veranda overhang along front eave
      addPart(
        'slate',
        new THREE.BoxGeometry(deckW + 0.24, 0.10, deckD + 0.32),
        [0, deckY + 1.28, deckZ + 0.05],
        cMat,
        [0.24, 0, 0]
      );
      // Extra steep right-side roof dormer with glowing window
      const sdWall = applyVerticalAoColor(new THREE.BoxGeometry(0.95, 0.92, 0.96), -0.46, 0.46, 0.8, 1.0);
      addPart('wall', sdWall, [hw * 0.45, c.h + 0.98, 0.0], cMat, undefined, c.wallTint);
      addPart('slate', createGableRoofGeometry(1.18, 0.62, 1.18), [hw * 0.45, c.h + 1.44, 0.0], cMat, [0, Math.PI * 0.5, 0]);
      addFramedWindow([hw * 0.45 + 0.48, c.h + 0.94, 0.0], 0.48, 0.52, 'right', cMat, false);
      break;
    }

    case 'howl-meadow-stone': {
      // Extended raised stone terrace deck projecting right (+X) with dark under-arch culvert footing
      const tW = 2.4;
      const tD = c.d + 0.3;
      const tx = hw + tW * 0.5 - 0.05;
      addPart('stone', new THREE.BoxGeometry(tW, 1.38, tD), [tx, -0.02, -0.1], cMat);
      addPart('stone', new THREE.BoxGeometry(tW + 0.14, 0.14, tD + 0.14), [tx, 0.68, -0.1], cMat);
      // Dark arched under-culvert recess on front face (-Z) of the stone terrace
      addPart('interior', new THREE.CylinderGeometry(0.55, 0.55, 0.25, 10), [tx, 0.08, -tD * 0.5 - 0.08], cMat, [Math.PI * 0.5, 0, 0]);
      // Wrought-iron handrail along outer terrace edges
      const railY = 1.44;
      addPart('iron', new THREE.BoxGeometry(tW, 0.045, 0.045), [tx, railY, -tD * 0.5 - 0.06], cMat);
      addPart('iron', new THREE.BoxGeometry(0.045, 0.045, tD), [tx + tW * 0.5 - 0.04, railY, -0.1], cMat);
      for (const [rx, rz] of [
        [tx - tW * 0.42, -tD * 0.5 - 0.06],
        [tx + tW * 0.46, -tD * 0.5 - 0.06],
        [tx + tW * 0.46, 0.0],
        [tx + tW * 0.46, tD * 0.42],
      ]) {
        addPart('iron', new THREE.BoxGeometry(0.05, 0.78, 0.05), [rx, 1.06, rz], cMat);
      }
      // Cozy rustic timber bench against the front stone wall
      addPart('wood', new THREE.BoxGeometry(1.18, 0.08, 0.36), [0.85, 0.52, frontZ - 0.36], cMat);
      for (const lx of [0.40, 1.30]) {
        addPart('wood', new THREE.BoxGeometry(0.08, 0.48, 0.30), [lx, 0.26, frontZ - 0.36], cMat);
      }
      break;
    }

    case 'totoro-hybrid': {
      // Attached sage-mint Western study wing projecting right (+X) with terracotta gable roof
      const wingW = 2.65;
      const wingH = c.h + 0.35;
      const wingD = c.d * 0.84;
      const wingX = hw + wingW * 0.5 - 0.15;
      addPart('stone', new THREE.BoxGeometry(wingW + 0.28, 1.25, wingD + 0.28), [wingX, -0.22, -0.12], cMat);
      const wingWall = applyVerticalAoColor(new THREE.BoxGeometry(wingW, wingH, wingD, 1, 3, 1), -wingH * 0.5, wingH * 0.5, 0.58, 1.0);
      addPart('wall', wingWall, [wingX, wingH * 0.5 + 0.35, -0.12], cMat, undefined, c.wallTint ?? '#b6d0ba');
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addPart('wood', new THREE.BoxGeometry(0.14, wingH, 0.14), [wingX + sx * wingW * 0.5, wingH * 0.5 + 0.35, -0.12 + sz * wingD * 0.5], cMat);
        }
      }
      addPart('terracotta', createGableRoofGeometry(wingW + 0.72, 1.52, wingD + 0.76), [wingX, wingH + 0.32, -0.12], cMat);
      addFramedWindow([wingX, 1.72, -0.12 - wingD * 0.5 - 0.03], 0.92, 1.15, 'front', cMat, true);
      addFramedWindow([wingX + wingW * 0.5 + 0.03, 1.72, -0.12], 0.88, 1.12, 'right', cMat, true);

      // L-shaped Japanese wooden engawa porch & lean-to eave roof along front (-Z)
      const porchD = 1.12;
      addPart('wood', new THREE.BoxGeometry(c.w + 0.2, 0.14, porchD), [0, 0.42, frontZ - porchD * 0.5], cMat);
      addPart('cedar', new THREE.BoxGeometry(c.w + 0.45, 0.12, porchD + 0.35), [0, 2.38, frontZ - porchD * 0.5 - 0.04], cMat, [0.22, 0, 0]);
      for (const px of [-hw + 0.15, 0.15, hw - 0.15]) {
        addPart('wood', new THREE.BoxGeometry(0.10, 1.98, 0.10), [px, 1.38, frontZ - porchD + 0.12], cMat);
      }
      break;
    }

    case 'koriko-timbered': {
      // Overhanging jettied upper floor supported by angled timber corbels
      const jetH = 1.55;
      const jetY = c.h - 0.35;
      const jetWall = applyVerticalAoColor(new THREE.BoxGeometry(c.w + 0.44, jetH, c.d + 0.44, 1, 2, 1), -jetH * 0.5, jetH * 0.5, 0.72, 1.0);
      addPart('wall', jetWall, [0, jetY, 0], cMat, undefined, c.wallTint ?? '#efd79e');
      addPart('wood', new THREE.BoxGeometry(c.w + 0.56, 0.16, c.d + 0.56), [0, jetY - jetH * 0.5, 0], cMat);
      // Corbel brackets under front jetty
      for (let cx = -hw + 0.25; cx <= hw - 0.24; cx += 0.92) {
        addPart('wood', new THREE.BoxGeometry(0.12, 0.38, 0.28), [cx, jetY - jetH * 0.5 - 0.18, frontZ - 0.08], cMat, [-0.55, 0, 0]);
      }
      // Decorative diagonal half-timbered (fachwerk) cross-braces on front & side facades
      for (const sx of [-1, 1]) {
        addPart('wood', new THREE.BoxGeometry(0.10, 1.48, 0.09), [sx * (hw - 0.35), jetY, frontZ - 0.23], cMat, [0, 0, sx * 0.52]);
        addPart('wood', new THREE.BoxGeometry(0.10, 1.48, 0.09), [sx * (hw - 0.35), jetY, frontZ - 0.23], cMat, [0, 0, -sx * 0.52]);
        addPart('wood', new THREE.BoxGeometry(0.09, 1.45, 0.10), [sx * (hw + 0.23), jetY, 0], cMat, [0.52, 0, 0]);
      }
      // Upper-floor casement windows mounted flush on the overhanging jettied facade
      addFramedWindow([-0.82, jetY, frontZ - 0.25], 0.78, 0.72, 'front', cMat, true);
      addFramedWindow([0.82, jetY, frontZ - 0.25], 0.78, 0.72, 'front', cMat, true);
      addFramedWindow([0.0, jetY, hd + 0.25], 0.78, 0.72, 'back', cMat, false);
      // Striped canvas shopfront awning above front window
      addPart('canvas', new THREE.BoxGeometry(1.55, 0.08, 0.78), [0.85, 2.08, frontZ - 0.42], cMat, [0.42, 0, 0]);
      for (const ribX of [0.35, 0.85, 1.35]) {
        addPart('terracotta', new THREE.BoxGeometry(0.12, 0.10, 0.80), [ribX, 2.09, frontZ - 0.42], cMat, [0.42, 0, 0]);
      }
      // Projecting wrought-iron shop sign
      addPart('iron', new THREE.BoxGeometry(0.05, 0.05, 0.72), [-hw - 0.36, 2.25, frontZ + 0.2], cMat, [0, Math.PI * 0.5, 0]);
      addPart('wood', new THREE.BoxGeometry(0.06, 0.44, 0.52), [-hw - 0.56, 1.96, frontZ + 0.2], cMat, [0, Math.PI * 0.5, 0]);
      break;
    }

    case 'ponyo-coastal': {
      // Attached octagonal corner turret on front-right corner (+X, -Z) with emerald conical roof
      const tx = hw - 0.12;
      const tz = frontZ + 0.18;
      const turH = c.h + 1.55;
      addPart('stone', new THREE.CylinderGeometry(1.12, 1.18, 1.35, 8), [tx, -0.25, tz], cMat);
      const turWall = applyVerticalAoColor(new THREE.CylinderGeometry(1.06, 1.06, turH, 8), -turH * 0.5, turH * 0.5, 0.65, 1.0);
      addPart('wall', turWall, [tx, turH * 0.5 + 0.35, tz], cMat, undefined, c.wallTint ?? '#f6f4ec');
      addPart('wood', new THREE.CylinderGeometry(1.14, 1.14, 0.14, 8), [tx, turH + 0.32, tz], cMat);
      addPart('emerald', new THREE.ConeGeometry(1.42, 1.72, 8), [tx, turH + 1.18, tz], cMat);
      addPart('iron', new THREE.CylinderGeometry(0.03, 0.08, 0.75, 6), [tx, turH + 2.32, tz], cMat);
      addPart('glow', new THREE.BoxGeometry(0.42, 0.54, 0.04), [tx, turH - 0.58, tz - 1.07], cMat);
      addPart('wood', new THREE.BoxGeometry(0.52, 0.64, 0.06), [tx, turH - 0.58, tz - 1.04], cMat);

      // Clean white-trimmed coastal veranda railing along front left & hanging lantern
      addPart('wall', new THREE.BoxGeometry(1.9, 0.09, 0.10), [-0.95, 1.08, frontZ - 0.85], cMat, undefined, '#f6f4ec');
      for (const rx of [-1.75, -1.22, -0.68, -0.15]) {
        addPart('wall', new THREE.BoxGeometry(0.08, 0.85, 0.08), [rx, 0.68, frontZ - 0.85], cMat, undefined, '#f6f4ec');
      }
      addPart('iron', new THREE.BoxGeometry(0.04, 0.04, 0.42), [-0.75, 2.04, frontZ - 0.25], cMat);
      addPart('glow', new THREE.BoxGeometry(0.18, 0.24, 0.18), [-0.75, 1.88, frontZ - 0.44], cMat);
      break;
    }

    default:
      void roofBucket;
      break;
  }
}
