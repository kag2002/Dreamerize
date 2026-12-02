import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createAngelAuraMaterial,
  createAngelSunburstMaterial
} from '../shaders/paradiseShader';

export interface AngelInstanceEntry {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  sunburst: THREE.Mesh;
  haloGroup: THREE.Group;
  baseY: number;
  phase: number;
}

export interface LifelikeAngelCircleHandle {
  group: THREE.Group;
  entries: AngelInstanceEntry[];
  update: (elapsedTime: number) => void;
}

function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  const keep = new Set(['position', 'normal', 'uv']);
  for (const name of Object.keys(g.attributes)) {
    if (!keep.has(name)) g.deleteAttribute(name);
  }
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge angel geometries');
  return merged;
}

/**
 * Procedural 1024x1024 lifelike classical Renaissance portrait face texture:
 * warm porcelain skin with natural blush, sculpted nose-bridge/cheek shading,
 * crisp arched eyebrows, clear dark-espresso closed upper eyelashes, and sculpted rose-peach lips.
 * Mapped onto a SphereGeometry whose front (+Z) sits at u = 0.25.
 */
function createLifelikeFaceTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base warm porcelain-ivory human skin gradient with gentle sculptural lighting
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, '#efd0b8');
  baseGrad.addColorStop(0.42, '#fae2ce');
  baseGrad.addColorStop(0.68, '#f5d2ba');
  baseGrad.addColorStop(1.0, '#dfb092');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle organic skin micro-variation
  for (let i = 0; i < 1200; i++) {
    const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const ry = ((Math.sin(i * 78.233) * 19341.123) % 1 + 1) % 1;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 245, 236, 0.09)' : 'rgba(195, 132, 106, 0.06)';
    ctx.beginPath();
    ctx.arc(rx * w, ry * h, 2.5 + (i % 6), 0, Math.PI * 2);
    ctx.fill();
  }

  // Front of Three.js SphereGeometry (+Z) is at u = 0.25 -> x = 256
  const cx = w * 0.25;
  const cy = h * 0.50;

  // Sculpted cheekbone & jawline contour shading for true 3D portrait realism
  for (const side of [-1, 1]) {
    const jawShadow = ctx.createRadialGradient(cx + side * 96, cy + 56, 10, cx + side * 96, cy + 56, 78);
    jawShadow.addColorStop(0, 'rgba(176, 114, 90, 0.28)');
    jawShadow.addColorStop(1, 'rgba(176, 114, 90, 0.0)');
    ctx.fillStyle = jawShadow;
    ctx.beginPath();
    ctx.arc(cx + side * 96, cy + 56, 78, 0, Math.PI * 2);
    ctx.fill();

    // Warm rosy cheek blush
    const bx = cx + side * 66;
    const by = cy + 36;
    const blush = ctx.createRadialGradient(bx, by, 6, bx, by, 54);
    blush.addColorStop(0, 'rgba(232, 128, 116, 0.34)');
    blush.addColorStop(1, 'rgba(232, 128, 116, 0.0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(bx, by, 54, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted nose bridge highlight + subtle side shadows & delicate nostril shadow
  const noseSideGrad = ctx.createRadialGradient(cx, cy + 18, 6, cx, cy + 18, 44);
  noseSideGrad.addColorStop(0, 'rgba(255, 250, 244, 0.46)');
  noseSideGrad.addColorStop(0.55, 'rgba(182, 124, 98, 0.22)');
  noseSideGrad.addColorStop(1, 'rgba(182, 124, 98, 0.0)');
  ctx.fillStyle = noseSideGrad;
  ctx.fillRect(cx - 30, cy - 34, 60, 82);

  // Subtle shadow under nose tip
  ctx.fillStyle = 'rgba(162, 102, 82, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 44, 18, 6.0, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    const ex = cx + side * 52;
    const ey = cy - 14;

    // Soft rose-taupe upper eyelid shading
    const lidGrad = ctx.createRadialGradient(ex, ey - 5, 3, ex, ey - 5, 32);
    lidGrad.addColorStop(0, 'rgba(176, 114, 96, 0.34)');
    lidGrad.addColorStop(1, 'rgba(176, 114, 96, 0.0)');
    ctx.fillStyle = lidGrad;
    ctx.beginPath();
    ctx.arc(ex, ey - 5, 32, 0, Math.PI * 2);
    ctx.fill();

    // Crisp eyelid crease arc
    ctx.strokeStyle = 'rgba(148, 88, 70, 0.50)';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(ex, ey + 6, 30, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Delicately arched natural chestnut-gold eyebrow (true human anatomical scale)
    ctx.strokeStyle = '#6b4528';
    ctx.lineWidth = 6.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - side * 30, ey - 30);
    ctx.quadraticCurveTo(ex + side * 3, ey - 46, ex + side * 32, ey - 24);
    ctx.stroke();

    // Crisp serene closed upper eyelashes (dark espresso graceful downward arc)
    ctx.strokeStyle = '#2a160c';
    ctx.lineWidth = 6.4;
    ctx.beginPath();
    ctx.moveTo(ex - 27, ey + 3);
    ctx.quadraticCurveTo(ex, ey + 19, ex + 27, ey + 3);
    ctx.stroke();

    // Lush individual curved eyelash tips
    ctx.lineWidth = 2.8;
    for (let l = -4; l <= 4; l++) {
      const lx = ex + l * 6.0;
      ctx.beginPath();
      ctx.moveTo(lx, ey + 9);
      ctx.lineTo(lx + l * 1.4, ey + 20.0);
      ctx.stroke();
    }
  }

  // Sculpted natural rose-peach lips (true human anatomical proportions)
  const lipY = cy + 84;
  ctx.fillStyle = '#cc6e68';
  ctx.beginPath();
  ctx.moveTo(cx - 34, lipY);
  ctx.quadraticCurveTo(cx - 13, lipY - 16, cx, lipY - 7.5);
  ctx.quadraticCurveTo(cx + 13, lipY - 16, cx + 34, lipY);
  ctx.quadraticCurveTo(cx, lipY + 7, cx - 34, lipY);
  ctx.fill();

  ctx.fillStyle = '#db847c';
  ctx.beginPath();
  ctx.moveTo(cx - 32, lipY + 2);
  ctx.quadraticCurveTo(cx, lipY + 25, cx + 32, lipY + 2);
  ctx.quadraticCurveTo(cx, lipY + 5, cx - 32, lipY + 2);
  ctx.fill();

  // Crisp lip parting line
  ctx.strokeStyle = 'rgba(116, 48, 44, 0.74)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx - 32, lipY + 2);
  ctx.quadraticCurveTo(cx, lipY + 6.0, cx + 32, lipY + 2);
  ctx.stroke();

  // Soft lower lip gloss highlight
  ctx.fillStyle = 'rgba(255, 240, 232, 0.58)';
  ctx.beginPath();
  ctx.ellipse(cx, lipY + 12, 15, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.premultiplyAlpha = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural 512x512 Renaissance pleated silk drapery & gilded trim texture.
 */
function createSilkDraperyTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, w, h);

  // Crisp vertical Renaissance silk fold highlights & soft cool-azure/warm-cream shadow troughs
  for (let x = 0; x < w; x++) {
    const u = (x / w) * Math.PI * 2;
    const fold = Math.sin(u * 16.0) * 0.55 + Math.cos(u * 28.0) * 0.25;
    const shade = Math.max(0, Math.min(1, 0.5 + fold * 0.45));
    const r = Math.round(226 + shade * 29);
    const g = Math.round(228 + shade * 27);
    const b = Math.round(240 + shade * 15);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, 0, 1, h);
  }

  // Ornate gilded gold embroidery bands at neckline & lower hem
  const goldGrad = ctx.createLinearGradient(0, 0, w, 0);
  goldGrad.addColorStop(0, '#e5b84c');
  goldGrad.addColorStop(0.5, '#fff0b2');
  goldGrad.addColorStop(1, '#e5b84c');
  ctx.fillStyle = goldGrad;
  ctx.fillRect(0, h - 22, w, 12);
  ctx.fillRect(0, 12, w, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural 512x512 luminous pure sunlit-white feathered plume texture with crisp barbs & golden quill.
 */
function createSeraphFeatherTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Pure white RGB fill first so alpha-cutout bilinear filtering NEVER bleeds black/dark-grey fringes!
  ctx.fillStyle = 'rgba(255, 254, 248, 0.01)';
  ctx.fillRect(0, 0, w, h);

  // Pure sunlit snow-white plume with soft pearlescent-blue base shading (eliminates flat grey cardboard!)
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0.0, 'rgba(226, 236, 252, 0.98)');
  grad.addColorStop(0.32, 'rgba(248, 250, 255, 0.99)');
  grad.addColorStop(0.75, 'rgba(255, 254, 250, 1.0)');
  grad.addColorStop(0.95, 'rgba(255, 252, 240, 0.88)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.bezierCurveTo(w * 0.05, h * 0.78, w * 0.03, h * 0.22, w * 0.5, 4);
  ctx.bezierCurveTo(w * 0.97, h * 0.22, w * 0.95, h * 0.78, w * 0.5, h);
  ctx.fill();

  // Crisp delicate silky feather barbs radiating diagonally with sunlit contrast
  for (let y = 20; y < h - 18; y += 5) {
    const t = y / h;
    const halfW = Math.sin(t * Math.PI) * (w * 0.45);
    ctx.strokeStyle = y % 10 === 0 ? 'rgba(182, 202, 234, 0.42)' : 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, y);
    ctx.lineTo(w * 0.5 - halfW, y - 22);
    ctx.moveTo(w * 0.5, y);
    ctx.lineTo(w * 0.5 + halfW, y - 22);
    ctx.stroke();
  }

  // Radiant ivory-gold central rachis quill
  const quillGrad = ctx.createLinearGradient(0, h, 0, 0);
  quillGrad.addColorStop(0, 'rgba(255, 242, 204, 0.95)');
  quillGrad.addColorStop(1, 'rgba(255, 255, 255, 0.75)');
  ctx.strokeStyle = quillGrad;
  ctx.lineWidth = 7.0;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.lineTo(w * 0.5, 14);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.premultiplyAlpha = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sculpt a lifelike anatomical human head with forehead, brow ridge, nose bridge,
 * cheekbones, sculpted lips, oval jawline/chin, and ears.
 */
function buildSculptedHumanHeadGeo(): THREE.BufferGeometry {
  const head = new THREE.SphereGeometry(0.30, 36, 28);
  const pos = head.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Cranial oval proportion (slightly taller, narrower temples)
    x *= 0.84;
    y *= 1.14;
    z *= 0.96;

    // Graceful tapered jawline & sculpted chin (lower half narrows organically)
    if (y < 0) {
      const lowerT = Math.min(1, -y / 0.34);
      const jawNarrow = 1.0 - lowerT * lowerT * 0.36;
      x *= jawNarrow;
      if (z > 0) {
        z += Math.exp(-Math.pow((y + 0.28) * 14.0, 2.0)) * Math.exp(-x * x * 90.0) * 0.032; // chin projection
      }
    }

    // Subtle orbital eye socket hollows (front face, z > 0.14)
    if (z > 0.14) {
      const eyeL = Math.hypot((x + 0.092) * 1.1, (y - 0.025) * 1.4);
      const eyeR = Math.hypot((x - 0.092) * 1.1, (y - 0.025) * 1.4);
      const eyeHollow = Math.exp(-eyeL * eyeL * 320.0) + Math.exp(-eyeR * eyeR * 320.0);
      z -= eyeHollow * 0.024;

      // Sculpted nose bridge & tip
      const noseX = Math.exp(-x * x * 620.0);
      const noseY = Math.exp(-Math.pow((y + 0.025) * 14.0, 2.0));
      const noseTip = Math.exp(-x * x * 520.0) * Math.exp(-Math.pow((y + 0.072) * 24.0, 2.0));
      z += noseX * noseY * 0.044 + noseTip * 0.028;

      // Soft cheekbones
      const cheekL = Math.hypot(x + 0.135, y + 0.055);
      const cheekR = Math.hypot(x - 0.135, y + 0.055);
      z += (Math.exp(-cheekL * cheekL * 140.0) + Math.exp(-cheekR * cheekR * 140.0)) * 0.022;

      // Sculpted upper & lower lips
      const lipW = Math.exp(-x * x * 240.0);
      const upperLip = Math.exp(-Math.pow((y + 0.142) * 44.0, 2.0));
      const lowerLip = Math.exp(-Math.pow((y + 0.172) * 38.0, 2.0));
      z += lipW * (upperLip * 0.022 + lowerLip * 0.025);
    }

    pos.setXYZ(i, x, y, z);
  }

  head.computeVertexNormals();
  head.translate(0, 1.50, 0.02);
  return normalizeForMerge(head);
}

/**
 * Build flowing classical Greco-Roman / Renaissance pleated silk gown with deep drapery folds.
 */
function buildDrapedSilkGownGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Flowing pleated skirt & fitted bodice (Lathe + vertex-sculpted vertical silk folds!)
  const gownProfile = [
    new THREE.Vector2(0.0, -1.72),
    new THREE.Vector2(0.86, -1.72),
    new THREE.Vector2(0.76, -1.25),
    new THREE.Vector2(0.62, -0.68),
    new THREE.Vector2(0.46, -0.10),
    new THREE.Vector2(0.32, 0.42),
    new THREE.Vector2(0.29, 0.66), // waist
    new THREE.Vector2(0.38, 0.94), // bust
    new THREE.Vector2(0.36, 1.12), // upper chest / shoulders
    new THREE.Vector2(0.20, 1.22), // neckline
    new THREE.Vector2(0.0, 1.20)
  ];
  const gown = new THREE.LatheGeometry(gownProfile, 44);
  const gPos = gown.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    let x = gPos.getX(i);
    const y = gPos.getY(i);
    let z = gPos.getZ(i);
    const ang = Math.atan2(z, x);

    // Natural anatomical chest/waist ellipse (wider across shoulders, slightly flatter front-to-back)
    if (y > 0.35) {
      x *= 1.18;
      z *= 0.78;
    }

    // Deep sculpted sinusoidal Renaissance silk drapery folds below the waist
    const foldStrength = Math.max(0, Math.min(1, (0.72 - y) / 2.2));
    const folds =
      (Math.sin(ang * 14.0 + y * 0.8) * 0.048 +
        Math.cos(ang * 22.0 - y * 1.1) * 0.022) *
      foldStrength;
    // Gentle backward wind sweep at the bottom hem
    const hemSweep = Math.pow(foldStrength, 1.8) * 0.24;
    const rad = Math.hypot(x, z);
    if (rad > 0.02) {
      x += (x / rad) * folds;
      z += (z / rad) * folds - hemSweep;
    }
    gPos.setXYZ(i, x, y, z);
  }
  gown.computeVertexNormals();
  parts.push(normalizeForMerge(gown));

  // Slender anatomical classical Renaissance sleeves (zero puffy marshmallow shoulders!)
  for (const side of [-1, 1]) {
    const sleeveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.30, 1.08, 0.0),
      new THREE.Vector3(side * 0.36, 0.84, 0.14),
      new THREE.Vector3(side * 0.24, 0.72, 0.34)
    ]);
    const sleeve = new THREE.TubeGeometry(sleeveCurve, 14, 0.082, 12, false);
    const sPos = sleeve.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const sy = sPos.getY(i);
      const sz = sPos.getZ(i);
      if (sy < 0.88) {
        sPos.setY(i, sy - Math.max(0, sz) * 0.16);
      }
    }
    sleeve.computeVertexNormals();
    parts.push(normalizeForMerge(sleeve));
  }

  return mergeParts(parts);
}

/**
 * Build sculpted neck, shoulders, articulated forearms, palms & 10 praying fingers!
 */
function buildBodyAndPrayingHandsGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Graceful human neck & upper collarbone/decollete
  const neck = new THREE.CylinderGeometry(0.105, 0.135, 0.28, 18);
  neck.translate(0, 1.24, 0.01);
  parts.push(normalizeForMerge(neck));

  const clavicle = new THREE.SphereGeometry(0.24, 16, 12);
  clavicle.scale(1.45, 0.48, 0.72);
  clavicle.translate(0, 1.13, 0.02);
  parts.push(normalizeForMerge(clavicle));

  // Delicate ears flanking the head
  for (const side of [-1, 1]) {
    const ear = new THREE.SphereGeometry(0.055, 10, 8);
    ear.scale(0.45, 1.25, 0.75);
    ear.translate(side * 0.248, 1.49, -0.01);
    parts.push(normalizeForMerge(ear));
  }

  // Articulated forearms, wrists, palms & 5 individual fingers per hand pressed in prayer!
  for (const side of [-1, 1]) {
    const forearmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.34, 0.76, 0.22),
      new THREE.Vector3(side * 0.20, 0.72, 0.38),
      new THREE.Vector3(side * 0.055, 0.80, 0.48)
    ]);
    const forearm = new THREE.TubeGeometry(forearmCurve, 12, 0.068, 10, false);
    parts.push(normalizeForMerge(forearm));

    // Sculpted palm pressed against the other palm
    const palm = new THREE.SphereGeometry(0.072, 12, 10);
    palm.scale(0.42, 1.35, 1.05);
    palm.rotateX(-0.22);
    palm.translate(side * 0.026, 0.88, 0.51);
    parts.push(normalizeForMerge(palm));

    // 5 articulated slender fingers pointing serenely upward in prayer
    for (let f = 0; f < 5; f++) {
      const fLen = f === 0 ? 0.085 : f === 2 ? 0.145 : f === 1 || f === 3 ? 0.132 : 0.105;
      const fZ = f === 0 ? 0.46 : 0.495 + (f - 2.5) * 0.024;
      const fY = f === 0 ? 0.90 : 0.97 + (f === 2 ? 0.012 : 0);
      const finger = new THREE.CapsuleGeometry(0.013, fLen, 4, 8);
      finger.rotateX(-0.22);
      finger.rotateZ(side * -0.06);
      finger.translate(side * 0.016, fY, fZ);
      parts.push(normalizeForMerge(finger));
    }
  }

  return mergeParts(parts);
}

/**
 * Build flowing multi-strand golden-platinum hair (fitted crown + parted face-framing bangs + 16 wavy locks).
 */
function buildFlowingHairGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Fitted cranial hair crown
  const crown = new THREE.SphereGeometry(0.305, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62);
  crown.scale(0.88, 1.12, 1.02);
  crown.rotateX(-0.18);
  crown.translate(0, 1.54, -0.02);
  parts.push(normalizeForMerge(crown));

  // Slender layered face-framing wisps (replaces thick earmuff slabs with delicate natural hair locks!)
  for (const side of [-1, 1]) {
    for (let b = 0; b < 3; b++) {
      const spread = b * 0.032;
      const bangCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (0.015 + spread * 0.5), 1.80, 0.13 - spread * 0.4),
        new THREE.Vector3(side * (0.14 + spread), 1.66 - b * 0.02, 0.20 - spread * 0.5),
        new THREE.Vector3(side * (0.23 + spread * 0.8), 1.42, 0.12 - spread),
        new THREE.Vector3(side * (0.25 + spread * 0.6), 1.10 - b * 0.12, 0.02 - spread * 1.4)
      ]);
      parts.push(normalizeForMerge(new THREE.TubeGeometry(bangCurve, 14, 0.024 - b * 0.003, 8, false)));
    }
  }

  // 20 sleek cascading wavy golden hair strands flowing down shoulders and back
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const ang = -Math.PI * 0.42 + t * Math.PI * 1.84;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);
    if (sinA > 0.58) continue;
    const wave = (i % 2 === 0 ? 1 : -1) * 0.045;
    const lenDrop = 0.78 + Math.abs(Math.cos(t * Math.PI)) * 0.54;
    const lockCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cosA * 0.21, 1.75, sinA * 0.21 - 0.03),
      new THREE.Vector3(cosA * 0.27 + wave, 1.44, sinA * 0.26 - 0.06),
      new THREE.Vector3(cosA * 0.32 - wave, 1.08, sinA * 0.30 - 0.14),
      new THREE.Vector3(cosA * 0.36 + wave * 0.8, 1.08 - lenDrop * 0.55, sinA * 0.34 - 0.24)
    ]);
    parts.push(normalizeForMerge(new THREE.TubeGeometry(lockCurve, 14, 0.030, 8, false)));
  }

  return mergeParts(parts);
}

/**
 * Build ornate gilded waist sash, halo diadem, collar filigree & sacred double geometric halo rings.
 */
function buildAngelGoldDetailsGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Ornate gilded waist sash & twin flowing gold ribbons
  const sash = new THREE.TorusGeometry(0.31, 0.034, 10, 28);
  sash.scale(1.14, 1.0, 0.80);
  sash.rotateX(Math.PI * 0.5);
  sash.translate(0, 0.66, 0.0);
  parts.push(normalizeForMerge(sash));

  for (const side of [-1, 1]) {
    const ribbonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.06, 0.64, 0.26),
      new THREE.Vector3(side * 0.12, 0.24, 0.34),
      new THREE.Vector3(side * 0.16, -0.35, 0.36)
    ]);
    parts.push(normalizeForMerge(new THREE.TubeGeometry(ribbonCurve, 10, 0.022, 6, false)));
  }

  // Delicate golden tiara / laurel diadem resting on forehead hair
  const tiara = new THREE.TorusGeometry(0.24, 0.014, 8, 28, Math.PI * 1.15);
  tiara.rotateX(Math.PI * 0.46);
  tiara.rotateZ(-Math.PI * 0.075);
  tiara.translate(0, 1.71, 0.04);
  parts.push(normalizeForMerge(tiara));

  return mergeParts(parts);
}

/**
 * Build a lush, seamless, overlapping 3-tier seraphic swan wing (zero rigid comb gaps!).
 * Combines a curved anatomical feathered wing mantle with 28 wide overlapping curved plumes.
 */
function buildSeraphWingGeo(side: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const createCurvedFeather = (len: number, width: number, arch: number): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(width, len, 2, 6);
    g.translate(0, len * 0.5, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const fx = p.getX(i);
      const fy = p.getY(i);
      const t = Math.max(0, Math.min(1, fy / len));
      const cupZ = Math.sin(t * Math.PI) * arch - (fx * fx) * 0.28;
      // Organic gentle outward curve toward feather tip
      const curveX = side * Math.pow(t, 1.8) * 0.18;
      p.setXYZ(i, fx + curveX, fy, cupZ);
    }
    g.computeVertexNormals();
    return g;
  };

  // Tier 1: 16 wide overlapping primary flight feathers fanning seamlessly in a graceful swan curve
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const len = 2.55 - t * 0.85 + Math.sin(t * Math.PI) * 0.42;
    const width = 0.64 + (1.0 - t) * 0.16;
    const f = createCurvedFeather(len, width, 0.24);
    const fanZ = side * (-0.32 - t * 1.48);
    const sweepBack = -0.28 - (1.0 - t) * 0.20;
    f.rotateZ(fanZ);
    f.rotateY(side * sweepBack);
    f.rotateX(-0.08 + t * 0.14);
    f.translate(side * (0.28 + t * 0.22), 1.18 - t * 0.54, -0.26 - t * 0.05);
    parts.push(normalizeForMerge(f));
  }

  // Tier 2: 14 lush overlapping secondary covert feathers layering cleanly over Tier 1
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const len = 1.68 - t * 0.48;
    const width = 0.62;
    const f = createCurvedFeather(len, width, 0.18);
    f.rotateZ(side * (-0.38 - t * 1.38));
    f.rotateY(side * (-0.24 - (1.0 - t) * 0.14));
    f.rotateX(-0.06 + t * 0.10);
    f.translate(side * (0.24 + t * 0.16), 1.16 - t * 0.46, -0.21 - t * 0.04);
    parts.push(normalizeForMerge(f));
  }

  // Tier 3: 10 dense downy shoulder coverts joining seamlessly to the angel's back
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const len = 1.05 - t * 0.25;
    const width = 0.56;
    const f = createCurvedFeather(len, width, 0.14);
    f.rotateZ(side * (-0.46 - t * 1.25));
    f.rotateY(side * -0.20);
    f.translate(side * (0.18 + t * 0.12), 1.14 - t * 0.36, -0.16);
    parts.push(normalizeForMerge(f));
  }

  return mergeParts(parts);
}

/**
 * Build the Colossal 10x Circle of 24 Lifelike, Dazzling Praying Seraph Angels encircling the Heaven Sanctuary!
 */
export function buildLifelikePrayingAngelCircle(
  scene: THREE.Scene,
  fCx: number,
  fCz: number,
  polishedGoldMat: THREE.MeshStandardMaterial,
  extraMaterials: THREE.Material[]
): LifelikeAngelCircleHandle {
  const faceTex = createLifelikeFaceTexture();
  const silkTex = createSilkDraperyTexture();
  const featherTex = createSeraphFeatherTexture();

  // Helper to inject warm golden-white Fresnel divine rim glow onto silk gown & seraph wings
  const applyDivineRimGlow = (mat: THREE.MeshPhysicalMaterial, key: string, strength: number) => {
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float divNdv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        float divRim = pow(clamp(1.0 - divNdv, 0.0, 1.0), 2.4);
        totalEmissiveRadiance += vec3(1.0, 0.92, 0.72) * divRim * ${strength.toFixed(2)};`
      );
    };
  };

  // Photorealistic PBR human skin (fog: false so anatomy stays razor-sharp at 10x scale!)
  const headSkinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    map: faceTex ?? undefined,
    roughness: 0.44,
    metalness: 0.02,
    sheen: 0.55,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color('#ffcab0'),
    clearcoat: 0.06,
    clearcoatRoughness: 0.65,
    emissive: new THREE.Color('#f7c6a8'),
    emissiveIntensity: 0.05,
    fog: false
  });

  const bodySkinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f3ceb4'),
    roughness: 0.46,
    metalness: 0.02,
    sheen: 0.50,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#ffcab0'),
    emissive: new THREE.Color('#f7c6a8'),
    emissiveIntensity: 0.05,
    fog: false
  });

  // Rich honey-champagne flowing angel hair with realistic specular contrast
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dfb05c'),
    roughness: 0.26,
    metalness: 0.28,
    sheen: 0.85,
    sheenColor: new THREE.Color('#fff2c4'),
    emissive: new THREE.Color('#b5822a'),
    emissiveIntensity: 0.06,
    fog: false
  });

  // Sculpted ivory-cream Renaissance pleated silk gown with textured vertical folds + divine rim glow!
  const gownMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    map: silkTex ?? undefined,
    roughness: 0.38,
    metalness: 0.03,
    sheen: 0.88,
    sheenRoughness: 0.32,
    sheenColor: new THREE.Color('#fff5dc'),
    emissive: new THREE.Color('#f7eedb'),
    emissiveIntensity: 0.22,
    fog: false
  });
  applyDivineRimGlow(gownMat, 'angel-gown-rim-v1', 0.95);

  // Crisp gold sash & tiara material (fog: false)
  const angelGoldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f4c44e'),
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.6,
    fog: false
  });
  void polishedGoldMat;

  // Pure sunlit snow-white backlit seraph swan feathers with golden Fresnel rim glow (ZERO matte grey cardboard!)
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    map: featherTex ?? undefined,
    alphaTest: 0.18,
    transparent: false,
    roughness: 0.28,
    metalness: 0.04,
    sheen: 0.95,
    sheenColor: new THREE.Color('#fff6e0'),
    emissive: new THREE.Color('#fff9ee'),
    emissiveIntensity: 0.56,
    side: THREE.DoubleSide,
    fog: false
  });
  applyDivineRimGlow(wingMat, 'angel-wing-rim-v1', 1.35);

  // Crisp thin blinding HDR golden crown halo (triggers true HDR bloom without washing out midtones!)
  const blindingHaloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffe894').multiplyScalar(2.4),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });

  const sunburstMat = createAngelSunburstMaterial();
  const angelAuraMat = createAngelAuraMaterial('#fff3c4'); // retained for uniform compatibility

  extraMaterials.push(
    headSkinMat,
    bodySkinMat,
    hairMat,
    gownMat,
    angelGoldMat,
    wingMat,
    blindingHaloMat,
    angelAuraMat,
    sunburstMat
  );

  // Shared high-detail geometries (built once, reused cleanly across all 16 colossal angels!)
  const headGeo = buildSculptedHumanHeadGeo();
  const bodyGeo = buildBodyAndPrayingHandsGeo();
  const hairGeo = buildFlowingHairGeo();
  const gownGeo = buildDrapedSilkGownGeo();
  const goldGeo = buildAngelGoldDetailsGeo();
  const leftWingGeo = buildSeraphWingGeo(-1);
  const rightWingGeo = buildSeraphWingGeo(1);

  const sunburstGeo = new THREE.PlaneGeometry(16.2, 16.2, 1, 1);

  // Crisp thin blinding HDR golden crown halo hovering delicately above the head
  const crownHaloInnerGeo = new THREE.TorusGeometry(0.38, 0.026, 10, 36);
  crownHaloInnerGeo.rotateX(Math.PI * 0.46);

  const angelCircleGroup = new THREE.Group();
  angelCircleGroup.name = 'CelestialPrayingAngelCircle';
  const entries: AngelInstanceEntry[] = [];

  // COLOSSAL 10x ANGEL CIRCLE: 16 majestic, well-spaced radiant seraphim spanning r = 152m..174m across the sky!
  // Zero front-washing fog/aura spheres — every face, flowing hair lock, silk pleat, praying hand & wing is razor-sharp!
  const angelCount = 16;
  for (let i = 0; i < angelCount; i++) {
    const ang = ((i + 0.5) / angelCount) * Math.PI * 2;
    const radius = 152.0 + (i % 3) * 11.0;
    const ax = fCx + Math.cos(ang) * radius;
    const az = fCz + Math.sin(ang) * radius;
    const baseY = 30.0 + (i % 3) * 6.5 + Math.sin(i * 1.9) * 2.5;

    const angelGroup = new THREE.Group();
    angelGroup.name = `ColossalPrayingAngel_${i + 1}`;
    angelGroup.position.set(ax, baseY, az);
    // Face STRICTLY inward toward the central Grand European Water Fountain!
    angelGroup.lookAt(fCx, 6.0, fCz);

    const scale = 10.2 + (i % 3) * 0.7;
    angelGroup.scale.setScalar(scale);

    angelGroup.add(new THREE.Mesh(gownGeo, gownMat));
    angelGroup.add(new THREE.Mesh(bodyGeo, bodySkinMat));
    angelGroup.add(new THREE.Mesh(headGeo, headSkinMat));
    angelGroup.add(new THREE.Mesh(hairGeo, hairMat));
    angelGroup.add(new THREE.Mesh(goldGeo, angelGoldMat));

    // Crisp thin glowing golden crown halo above head (no thick blurry cartoon rings!)
    const haloGroup = new THREE.Group();
    const crownInner = new THREE.Mesh(crownHaloInnerGeo, blindingHaloMat);
    crownInner.position.set(0, 1.94, -0.02);
    haloGroup.add(crownInner);
    angelGroup.add(haloGroup);

    // Dazzling HDR Sunburst & Volumetric God-Rays placed STRICTLY BEHIND the angel (never washes out the face!)
    const sunburst = new THREE.Mesh(sunburstGeo, sunburstMat);
    sunburst.position.set(0, 1.15, -0.92);
    angelGroup.add(sunburst);

    // Lush seamless 3-tier feathered swan/seraph wings
    const leftWing = new THREE.Group();
    leftWing.add(new THREE.Mesh(leftWingGeo, wingMat));
    const rightWing = new THREE.Group();
    rightWing.add(new THREE.Mesh(rightWingGeo, wingMat));
    angelGroup.add(leftWing, rightWing);

    angelCircleGroup.add(angelGroup);
    entries.push({
      group: angelGroup,
      leftWing,
      rightWing,
      sunburst,
      haloGroup,
      baseY,
      phase: i * 0.42
    });
  }

  scene.add(angelCircleGroup);

  const update = (elapsedTime: number) => {
    angelAuraMat.uniforms.uTime.value = elapsedTime;
    sunburstMat.uniforms.uTime.value = elapsedTime;

    for (let i = 0; i < entries.length; i++) {
      const a = entries[i];
      a.group.position.y = a.baseY + Math.sin(elapsedTime * 0.85 + a.phase) * 1.85;
      const wingBreath = Math.sin(elapsedTime * 1.25 + a.phase) * 0.10;
      a.leftWing.rotation.y = wingBreath;
      a.rightWing.rotation.y = -wingBreath;
      // Subtle majestic rotation of the sunburst rays
      a.sunburst.rotation.z = elapsedTime * 0.14 * (i % 2 === 0 ? 1 : -1) + a.phase;
    }
  };

  return {
    group: angelCircleGroup,
    entries,
    update
  };
}
