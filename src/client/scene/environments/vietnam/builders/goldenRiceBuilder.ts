import * as THREE from 'three';
import { clamp01, lerp, mulberry32, smoothstep } from '../../../framework/math';
import { mergeNormalized } from '../vietnamGeometryHelpers';

let cachedGoldenRiceTexture: THREE.DataTexture | null = null;

/**
 * Procedural 256x256 alpha-cutout botanical texture for ripening Vietnamese golden rice:
 * - Lower/left band (u in 0..0.42): slender arching rice leaf blade with central rib
 * - Right/upper band (u in 0.44..1.0): plump drooping golden grain panicle (bong lua triu hat)
 *   with overlapping rice grains, warm sunlit amber tips, and fine golden awns.
 */
export function getGoldenRicePanicleTexture(): THREE.DataTexture {
  if (cachedGoldenRiceTexture) return cachedGoldenRiceTexture;

  const size = 256;
  const buf = new Uint8Array(size * size * 4);
  const rand = mulberry32(202709);

  // Pre-generate individual plump rice grains along the drooping panicle spine
  const grains: Array<{
    cx: number;
    cy: number;
    rx: number;
    ry: number;
    ang: number;
    tone: number;
  }> = [];

  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const side = i % 2 === 0 ? -1 : 1;
    const spineX = 0.5 + Math.sin(t * Math.PI * 1.15) * 0.04;
    const spread = (0.045 + 0.125 * Math.sin(t * Math.PI)) * (0.72 + rand() * 0.52);
    const cx = spineX + side * spread;
    const cy = 0.08 + t * 0.84 + (rand() - 0.5) * 0.025;
    const rx = 0.046 + rand() * 0.022;
    const ry = 0.020 + rand() * 0.010;
    const ang = side * (0.42 + rand() * 0.45) - 0.18 * t;
    grains.push({ cx, cy, rx, ry, ang, tone: rand() });
  }

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      let r = 0;
      let g = 0;
      let b = 0;
      let alpha = 0;

      // Central slender golden-olive rachis stem
      const spineX = 0.5 + Math.sin(v * Math.PI * 1.15) * 0.04;
      const stemHalfW = lerp(0.030, 0.012, v);
      if (Math.abs(u - spineX) <= stemHalfW) {
        const stemShade = 1.0 - Math.abs(u - spineX) / Math.max(0.001, stemHalfW);
        r = lerp(142, 224, v) * (0.82 + 0.22 * stemShade);
        g = lerp(122, 178, v) * (0.82 + 0.22 * stemShade);
        b = lerp(34, 52, v);
        alpha = 255;
      }

      // Overlapping plump golden rice grains along the panicle
      for (const gr of grains) {
        const dx = u - gr.cx;
        const dy = v - gr.cy;
        if (Math.abs(dx) > 0.09 || Math.abs(dy) > 0.09) continue;
        const ca = Math.cos(gr.ang);
        const sa = Math.sin(gr.ang);
        const lx = dx * ca + dy * sa;
        const ly = -dx * sa + dy * ca;
        const q = (lx * lx) / (gr.rx * gr.rx) + (ly * ly) / (gr.ry * gr.ry);
        if (q <= 1.0) {
          const edge = smoothstep(1.0, 0.55, q);
          const ridge = 1.0 - smoothstep(0.0, 0.55, Math.abs(ly) / gr.ry);
          const sunTip = clamp01(gr.cy * 0.72 + gr.tone * 0.35);
          // Rich ochre-gold shadow -> luminous sunlit honey-gold grain tip
          r = lerp(196, 255, sunTip) * (0.86 + 0.16 * ridge);
          g = lerp(136, 222, sunTip) * (0.84 + 0.18 * ridge);
          b = lerp(26, 98, sunTip) * (0.82 + 0.18 * ridge);
          alpha = Math.max(alpha, Math.round(edge * 255));
        }
      }

      const idx = (py * size + px) * 4;
      buf[idx] = Math.min(255, Math.max(0, Math.round(r)));
      buf[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      buf[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      buf[idx + 3] = alpha;
    }
  }

  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedGoldenRiceTexture = tex;
  return tex;
}

/**
 * Builds a lush, rooted (y = -0.18 base) high-detail golden rice clump combining:
 * - 3 arching golden-amber culms with heavy drooping textured grain panicles
 * - 3 slender curved arching leaf blades framing the lower clump
 */
export function createHighDetailGoldenRiceClumpGeometry(seed = 881122): THREE.BufferGeometry {
  const rand = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];

  const makePanicleCulm = (
    ox: number,
    oz: number,
    height: number,
    droopDist: number,
    yaw: number,
    leanRad: number
  ) => {
    const w0 = 0.022;
    const w1 = 0.028;
    const w2 = 0.088; // wide textured golden grain panicle card
    const w3 = 0.072;
    const y0 = -0.18; // rooted below terrain so zero floating
    const y1 = height * 0.48;
    const y2 = height * 0.92;
    const y3 = height * 0.78;
    const y4 = height * 0.56; // heavy drooping tip
    const z1 = droopDist * 0.18;
    const z2 = droopDist * 0.58;
    const z3 = droopDist * 0.92;
    const z4 = droopDist * 1.12;

    const positions = new Float32Array([
      -w0, y0, 0.0,
      w0, y0, 0.0,
      -w1, y1, z1,
      w1, y1, z1,
      -w2, y2, z2,
      w2, y2, z2,
      -w3, y3, z3,
      w3, y3, z3,
      0.0, y4, z4,
    ]);
    const uvs = new Float32Array([
      0.44, 0.0, 0.56, 0.0,
      0.38, 0.25, 0.62, 0.25,
      0.06, 0.58, 0.94, 0.58,
      0.10, 0.84, 0.90, 0.84,
      0.50, 1.0,
    ]);
    // Linear RGB gradient calibrated to multiply cleanly with sRGB golden panicle texture
    const colors = new Float32Array([
      0.42, 0.52, 0.16,
      0.42, 0.52, 0.16,
      0.92, 0.84, 0.42,
      0.92, 0.84, 0.42,
      1.00, 0.98, 0.78,
      1.00, 0.98, 0.78,
      1.00, 0.95, 0.68,
      1.00, 0.95, 0.68,
      1.00, 0.92, 0.58,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setIndex([
      0, 1, 2, 1, 3, 2,
      2, 3, 4, 3, 5, 4,
      4, 5, 6, 5, 7, 6,
      6, 7, 8,
    ]);
    g.rotateX(leanRad);
    g.rotateY(yaw);
    g.translate(ox, 0, oz);
    g.computeVertexNormals();
    return g;
  };

  const makeArchingLeaf = (
    ox: number,
    oz: number,
    width: number,
    height: number,
    droopZ: number,
    yaw: number,
    leanRad: number
  ) => {
    const hw0 = width * 0.5;
    const hw1 = width * 0.34;
    const positions = new Float32Array([
      -hw0, -0.18, 0.0,
      hw0, -0.18, 0.0,
      -hw1, height * 0.76, droopZ * 0.58,
      hw1, height * 0.76, droopZ * 0.58,
      0.0, height * 0.62, droopZ,
    ]);
    // Map slender blade onto the solid central golden-olive spine of the texture
    const uvs = new Float32Array([
      0.47, 0.02, 0.53, 0.02,
      0.48, 0.48, 0.52, 0.48,
      0.50, 0.78,
    ]);
    const colors = new Float32Array([
      0.38, 0.50, 0.14,
      0.38, 0.50, 0.14,
      0.90, 0.82, 0.38,
      0.90, 0.82, 0.38,
      1.00, 0.94, 0.64,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    g.rotateX(leanRad);
    g.rotateY(yaw);
    g.translate(ox, 0, oz);
    g.computeVertexNormals();
    return g;
  };

  // 3 arching golden grain panicles arranged organically
  for (let c = 0; c < 3; c++) {
    const ang = (c / 3) * Math.PI * 2 + (rand() - 0.5) * 0.55;
    const rad = 0.06 + rand() * 0.18;
    const ox = Math.cos(ang) * rad;
    const oz = Math.sin(ang) * rad;
    const h = 0.84 + rand() * 0.26;
    const droop = 0.36 + rand() * 0.18;
    const lean = 0.10 + rand() * 0.16;
    parts.push(makePanicleCulm(ox, oz, h, droop, ang + (rand() - 0.5) * 0.45, lean));
  }

  // 3 slender arching leaf blades framing the base
  for (let b = 0; b < 3; b++) {
    const ang = ((b + 0.5) / 3) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const rad = 0.05 + rand() * 0.14;
    const ox = Math.cos(ang) * rad;
    const oz = Math.sin(ang) * rad;
    parts.push(
      makeArchingLeaf(
        ox,
        oz,
        0.065 + rand() * 0.025,
        0.64 + rand() * 0.22,
        0.34 + rand() * 0.16,
        ang,
        0.16 + rand() * 0.16
      )
    );
  }

  return mergeNormalized(parts);
}
