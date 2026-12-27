import { clamp01, lerp, smoothstep } from '../framework/math';
import * as THREE from 'three';

export interface SimplePbrMapSet {
  map: THREE.DataTexture;
  bumpMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
}

export interface FullPbrMapSet {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
}

export interface WindChimeTexturePack {
  furinIron: SimplePbrMapSet;
  yellowCeramicMap: THREE.DataTexture;
  sunGlowSprite: THREE.DataTexture;
  tanzakuPink: THREE.DataTexture;
  tanzakuBlack: THREE.DataTexture;
  tanzakuNight: THREE.DataTexture;
  sakuraBlossomSpray: THREE.DataTexture;
  sakuraBark: FullPbrMapSet;
  wagasaRed: SimplePbrMapSet;
  wagasaGold: SimplePbrMapSet;
  lacquerWood: FullPbrMapSet;
  contactShadowDisc: THREE.DataTexture;
  bambooCulm: SimplePbrMapSet;
  bambooLeafSpray: THREE.DataTexture;
  charredBamboo: SimplePbrMapSet;
  bronzePagoda: SimplePbrMapSet;
  marbledAmberOrb: THREE.DataTexture;
  lotusPad: SimplePbrMapSet;
  lotusPetal: THREE.DataTexture;
}


function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0;
}



function hash2i(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tileNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const px0 = ((x0 % period) + period) % period;
  const py0 = ((y0 % period) + period) % period;
  const px1 = (px0 + 1) % period;
  const py1 = (py0 + 1) % period;
  return lerp(
    lerp(hash2i(px0, py0, seed), hash2i(px1, py0, seed), sx),
    lerp(hash2i(px0, py1, seed), hash2i(px1, py1, seed), sx),
    sy,
  );
}

function makeDataTexture(
  data: Uint8Array,
  width: number,
  height: number,
  colorSpace: THREE.ColorSpace,
  repeatX = 1,
  repeatY = 1,
  alphaTestCutoff = false,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.colorSpace = colorSpace;
  tex.wrapS = alphaTestCutoff ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = alphaTestCutoff ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function makePbrTriple(
  size: number,
  gen: (u: number, v: number) => [number, number, number, number, number], // r, g, b, height(0..1), rough(0..1)
  repeatX = 1,
  repeatY = 1,
): SimplePbrMapSet {
  const n = size * size * 4;
  const col = new Uint8Array(n);
  const bmp = new Uint8Array(n);
  const rgh = new Uint8Array(n);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const [r, g, b, h, ro] = gen(u, v);
      const idx = (y * size + x) * 4;
      col[idx] = clampByte(r);
      col[idx + 1] = clampByte(g);
      col[idx + 2] = clampByte(b);
      col[idx + 3] = 255;

      const hb = clampByte(h * 255);
      bmp[idx] = hb;
      bmp[idx + 1] = hb;
      bmp[idx + 2] = hb;
      bmp[idx + 3] = 255;

      const rb = clampByte(ro * 255);
      rgh[idx] = rb;
      rgh[idx + 1] = rb;
      rgh[idx + 2] = rb;
      rgh[idx + 3] = 255;
    }
  }
  return {
    map: makeDataTexture(col, size, size, THREE.SRGBColorSpace, repeatX, repeatY),
    bumpMap: makeDataTexture(bmp, size, size, THREE.NoColorSpace, repeatX, repeatY),
    roughnessMap: makeDataTexture(rgh, size, size, THREE.NoColorSpace, repeatX, repeatY),
  };
}

function makeFullPbrTriple(
  size: number,
  gen: (u: number, v: number) => [number, number, number, number, number], // r, g, b, height(0..1), rough(0..1)
  normalStrength = 3.2,
  repeatX = 1,
  repeatY = 1,
): FullPbrMapSet {
  const n = size * size * 4;
  const col = new Uint8Array(n);
  const rgh = new Uint8Array(n);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const [r, g, b, h, ro] = gen(u, v);
      const pIdx = y * size + x;
      heights[pIdx] = h;
      const idx = pIdx * 4;
      col[idx] = clampByte(r);
      col[idx + 1] = clampByte(g);
      col[idx + 2] = clampByte(b);
      col[idx + 3] = 255;

      const rb = clampByte(ro * 255);
      rgh[idx] = rb;
      rgh[idx + 1] = rb;
      rgh[idx + 2] = rb;
      rgh[idx + 3] = 255;
    }
  }
  const norm = new Uint8Array(n);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * normalStrength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * normalStrength;
      const len = Math.hypot(dx, dy, 1.0);
      const nx = -dx / len;
      const ny = -dy / len;
      const nz = 1.0 / len;
      const idx = (y * size + x) * 4;
      norm[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      norm[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      norm[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      norm[idx + 3] = 255;
    }
  }
  return {
    map: makeDataTexture(col, size, size, THREE.SRGBColorSpace, repeatX, repeatY),
    normalMap: makeDataTexture(norm, size, size, THREE.NoColorSpace, repeatX, repeatY),
    roughnessMap: makeDataTexture(rgh, size, size, THREE.NoColorSpace, repeatX, repeatY),
  };
}

function createTanzakuStrip(
  size: number,
  bgTop: [number, number, number],
  bgBot: [number, number, number],
  floralTint: [number, number, number],
  seed: number,
): THREE.DataTexture {
  const w = Math.max(32, Math.floor(size * 0.5));
  const h = size;
  const buf = new Uint8Array(w * h * 4);
  const blossoms: Array<{ x: number; y: number; r: number }> = [];
  for (let k = 0; k < 22; k++) {
    blossoms.push({
      x: hash2i(k, 1, seed),
      y: hash2i(k, 2, seed),
      r: 0.055 + hash2i(k, 3, seed) * 0.05,
    });
  }

  for (let py = 0; py < h; py++) {
    const v = py / h;
    for (let px = 0; px < w; px++) {
      const u = px / w;
      let r = lerp(bgBot[0], bgTop[0], v);
      let g = lerp(bgBot[1], bgTop[1], v);
      let b = lerp(bgBot[2], bgTop[2], v);

      // Paper fiber grain
      const fiber = (tileNoise(u, v, 24, seed) - 0.5) * 12;
      r += fiber;
      g += fiber;
      b += fiber;

      // Printed falling sakura blossoms
      for (const fl of blossoms) {
        const dx = u - fl.x;
        const dy = (v - fl.y) * (h / w);
        const dist = Math.hypot(dx, dy);
        if (dist < fl.r) {
          const ang = Math.atan2(dy, dx);
          const petalShape = 0.62 + 0.38 * Math.cos(ang * 5.0 + seed);
          if (dist < fl.r * petalShape) {
            const coreT = 1.0 - smoothstep(0, fl.r * 0.36, dist);
            r = lerp(floralTint[0], 138, coreT);
            g = lerp(floralTint[1], 22, coreT);
            b = lerp(floralTint[2], 52, coreT);
          }
        }
      }

      // Snow-capped Mt. Fuji motif on deep blue Tanzaku (seed === 47, Ref Image 1)
      if (seed === 47 && v < 0.42) {
        const mtnSlope = Math.abs(u - 0.5) * 1.45;
        const crestY = 0.34 - mtnSlope * 0.65;
        if (v < crestY) {
          const snow = v > crestY - 0.085 + Math.sin(u * 28.0) * 0.018;
          if (snow) {
            r = 246;
            g = 248;
            b = 255;
          } else {
            r = lerp(24, 54, v * 2.5);
            g = lerp(52, 92, v * 2.5);
            b = lerp(110, 165, v * 2.5);
          }
        }
      }

      // Delicate calligraphy accent stroke down pink/gold strips
      if (seed === 11 && Math.abs(u - 0.52 + Math.sin(v * 24.0) * 0.04) < 0.025 && v > 0.25 && v < 0.78) {
        const inkBreak = Math.sin(v * 68.0);
        if (inkBreak > -0.25) {
          r = lerp(r, 95, 0.55);
          g = lerp(g, 38, 0.55);
          b = lerp(b, 55, 0.55);
        }
      }

      const idx = (py * w + px) * 4;
      buf[idx] = clampByte(r);
      buf[idx + 1] = clampByte(g);
      buf[idx + 2] = clampByte(b);
      buf[idx + 3] = 255;
    }
  }
  return makeDataTexture(buf, w, h, THREE.SRGBColorSpace, 1, 1, true);
}

/**
 * Generates high-detail 512x512 alpha-cutout cherry blossom spray texture:
 * gnarled dark-brown woody twigs, unopened deep-rose buds, and layered crisp 5-petal
 * notched sakura flowers with rose-pink hearts, soft blush-pink petals, cream-white tips,
 * and luminous golden-amber stamen dots.
 */
function createSakuraBlossomClusterTexture(size: number): THREE.DataTexture {
  const texSize = Math.max(size, 512);
  const buf = new Uint8Array(texSize * texSize * 4);
  const seed = 1091;

  // Painterly dark-brown woody twigs radiating organically inside the spray mask
  const twigs: Array<{ x0: number; y0: number; x1: number; y1: number; w: number }> = [
    { x0: 0.18, y0: 0.72, x1: 0.78, y1: 0.28, w: 0.016 },
    { x0: 0.42, y0: 0.54, x1: 0.28, y1: 0.24, w: 0.011 },
    { x0: 0.56, y0: 0.44, x1: 0.80, y1: 0.58, w: 0.011 },
    { x0: 0.34, y0: 0.60, x1: 0.58, y1: 0.76, w: 0.010 },
  ];

  // Unopened rose-pink cherry buds tucked along twigs
  const buds: Array<{ x: number; y: number; rx: number; ry: number; rot: number }> = [];
  for (let b = 0; b < 18; b++) {
    const a = b * 2.39996 + hash2i(b, 3, seed) * 0.4;
    const rad = 0.14 + Math.sqrt(b / 18) * 0.28;
    buds.push({
      x: 0.5 + Math.cos(a) * rad,
      y: 0.5 + Math.sin(a) * rad,
      rx: 0.026 + hash2i(b, 5, seed) * 0.012,
      ry: 0.016 + hash2i(b, 6, seed) * 0.008,
      rot: a + (hash2i(b, 9, seed) - 0.5) * 0.6,
    });
  }

  // 48 layered 5-petal sakura blossoms
  const flowers: Array<{ x: number; y: number; rad: number; rot: number; pink: number; depth: number }> = [];
  for (let i = 0; i < 48; i++) {
    const a = i * 2.39996 + hash2i(i, 7, seed) * 0.35;
    const rad = Math.sqrt(i / 48) * 0.36;
    flowers.push({
      x: 0.5 + Math.cos(a) * rad,
      y: 0.5 + Math.sin(a) * rad,
      rad: 0.076 + hash2i(i, 11, seed) * 0.050,
      rot: hash2i(i, 13, seed) * Math.PI * 2,
      pink: hash2i(i, 15, seed),
      depth: 0.78 + (i / 48) * 0.24,
    });
  }

  for (let py = 0; py < texSize; py++) {
    const v = py / texSize;
    for (let px = 0; px < texSize; px++) {
      const u = px / texSize;
      let r = 0;
      let g = 0;
      let b = 0;
      let alpha = 0;

      // 1. Gnarled woody twigs behind blossoms
      for (const tw of twigs) {
        const vx = tw.x1 - tw.x0;
        const vy = tw.y1 - tw.y0;
        const len2 = vx * vx + vy * vy;
        const proj = clamp01(((u - tw.x0) * vx + (v - tw.y0) * vy) / Math.max(0.0001, len2));
        const cx = tw.x0 + vx * proj;
        const cy = tw.y0 + vy * proj;
        const d = Math.hypot(u - cx, v - cy);
        const wHere = tw.w * lerp(1.15, 0.45, proj);
        if (d <= wHere) {
          const shade = 1.0 - d / wHere;
          r = lerp(64, 108, shade);
          g = lerp(38, 66, shade);
          b = lerp(32, 54, shade);
          alpha = Math.max(alpha, clampByte(smoothstep(wHere, wHere * 0.62, d) * 255));
        }
      }

      // 2. Unopened rose-pink cherry buds
      for (const bd of buds) {
        const dx = u - bd.x;
        const dy = v - bd.y;
        if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) continue;
        const ca = Math.cos(bd.rot);
        const sa = Math.sin(bd.rot);
        const lx = dx * ca + dy * sa;
        const ly = -dx * sa + dy * ca;
        const q = (lx * lx) / (bd.rx * bd.rx) + (ly * ly) / (bd.ry * bd.ry);
        if (q <= 1.0) {
          const tip = clamp01(lx / bd.rx * 0.5 + 0.5);
          r = lerp(196, 248, tip);
          g = lerp(68, 152, tip);
          b = lerp(108, 184, tip);
          alpha = Math.max(alpha, clampByte(smoothstep(1.0, 0.58, q) * 245));
        }
      }

      // 3. Layer crisp 5-petal notched cherry blossoms (rose heart -> sakura pink -> cream-white tip + golden stamens)
      for (const fl of flowers) {
        const dx = u - fl.x;
        const dy = v - fl.y;
        const dist = Math.hypot(dx, dy);
        if (dist > fl.rad * 1.05) continue;

        const ang = Math.atan2(dy, dx) + fl.rot;
        const lobe = Math.abs(Math.cos(ang * 2.5));
        const notch = 1.0 - 0.18 * Math.exp(-Math.pow(Math.sin(ang * 5.0), 2.0) * 16.0);
        const petalRadius = fl.rad * (0.34 + 0.66 * Math.pow(lobe, 0.60)) * notch;
        if (dist <= petalRadius) {
          const edgeShade = smoothstep(petalRadius, petalRadius * 0.80, dist);
          const radialT = clamp01(dist / petalRadius);
          const coreT = 1.0 - smoothstep(0, fl.rad * 0.30, dist);
          const crease = Math.abs(Math.sin(ang * 2.5)) * 0.08;
          // Painterly sakura gradient: warm rose-pink inner -> luminous blush -> creamy pearl tip
          const midR = lerp(252, 248, fl.pink);
          const midG = lerp(206, 172, fl.pink);
          const midB = lerp(222, 198, fl.pink);
          const tipR = 255;
          const tipG = lerp(246, 232, fl.pink);
          const tipB = lerp(250, 240, fl.pink);
          const petalR = lerp(midR, tipR, smoothstep(0.35, 0.95, radialT));
          const petalG = lerp(midG, tipG, smoothstep(0.35, 0.95, radialT));
          const petalB = lerp(midB, tipB, smoothstep(0.35, 0.95, radialT));

          r = lerp(petalR * (1.0 - crease), 192, coreT) * fl.depth;
          g = lerp(petalG * (1.0 - crease), 58, coreT) * fl.depth;
          b = lerp(petalB * (1.0 - crease), 104, coreT) * fl.depth;

          // Golden-amber stamen filaments & pollen dots around the rose heart
          if (coreT > 0.16 && coreT < 0.78 && Math.sin(ang * 10.0) > 0.52) {
            const dotTip = smoothstep(0.45, 0.18, coreT);
            r = lerp(252, 246, dotTip);
            g = lerp(214, 184, dotTip);
            b = lerp(112, 62, dotTip);
          }
          alpha = Math.max(alpha, clampByte(edgeShade * 255));
        }
      }

      const idx = (py * texSize + px) * 4;
      buf[idx] = clampByte(r);
      buf[idx + 1] = clampByte(g);
      buf[idx + 2] = clampByte(b);
      buf[idx + 3] = alpha;
    }
  }
  return makeDataTexture(buf, texSize, texSize, THREE.SRGBColorSpace, 1, 1, true);
}

/**
 * Generates alpha-cutout feathery pointed emerald bamboo leaf clusters (Ref Image 4).
 */
function createBambooLeafSprayTexture(size: number): THREE.DataTexture {
  const buf = new Uint8Array(size * size * 4);
  const seed = 4077;
  const blades: Array<{ cx: number; cy: number; angle: number; len: number; wid: number; hue: number }> = [];
  for (let i = 0; i < 36; i++) {
    blades.push({
      cx: 0.22 + hash2i(i, 1, seed) * 0.56,
      cy: 0.22 + hash2i(i, 2, seed) * 0.56,
      angle: (hash2i(i, 3, seed) - 0.5) * 2.4,
      len: 0.14 + hash2i(i, 4, seed) * 0.16,
      wid: 0.022 + hash2i(i, 5, seed) * 0.012,
      hue: hash2i(i, 6, seed),
    });
  }

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      let r = 0;
      let g = 0;
      let b = 0;
      let alpha = 0;

      for (const bl of blades) {
        const dx = u - bl.cx;
        const dy = v - bl.cy;
        const ca = Math.cos(bl.angle);
        const sa = Math.sin(bl.angle);
        const lx = dx * ca + dy * sa;
        const ly = -dx * sa + dy * ca;
        const t = lx / bl.len + 0.5;
        if (t < 0 || t > 1) continue;
        // Lanceolate bamboo leaf profile: tapers sharply at both ends
        const halfW = bl.wid * Math.sin(t * Math.PI) * (1.0 - t * 0.25);
        if (Math.abs(ly) <= halfW) {
          const midRib = 1.0 - smoothstep(0, halfW * 0.28, Math.abs(ly));
          const sunTip = smoothstep(0.32, 1.0, t) * bl.hue;
          const depthShade = 0.72 + 0.34 * bl.hue;
          r = (lerp(24, 128, sunTip) + midRib * 18) * depthShade;
          g = (lerp(82, 174, sunTip) + midRib * 24) * depthShade;
          b = (lerp(30, 50, sunTip) + midRib * 8) * depthShade;
          alpha = 255;
        }
      }

      const idx = (py * size + px) * 4;
      buf[idx] = clampByte(r);
      buf[idx + 1] = clampByte(g);
      buf[idx + 2] = clampByte(b);
      buf[idx + 3] = alpha;
    }
  }
  return makeDataTexture(buf, size, size, THREE.SRGBColorSpace, 1, 1, true);
}

/**
 * Generates marbled honey-amber & carnelian glass orb texture matching Ref Image 2.
 */
function createMarbledAmberOrbTexture(size: number): THREE.DataTexture {
  const buf = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const w1 = tileNoise(u, v, 4, 502);
      const w2 = tileNoise(u + w1 * 0.42, v - w1 * 0.32, 7, 709);
      const swirl = tileNoise(u + w2 * 0.48, v - w1 * 0.44, 5, 811);
      const creamVein = smoothstep(0.62, 0.86, swirl);
      const darkRim = smoothstep(0.0, 0.34, Math.abs(v - 0.5) * 2.0);
      let r = lerp(196, 244, w2);
      let g = lerp(74, 152, w2);
      let b = lerp(14, 52, w2);
      r = lerp(r, 252, creamVein * 0.58) * (1.0 - darkRim * 0.16);
      g = lerp(g, 222, creamVein * 0.58) * (1.0 - darkRim * 0.22);
      b = lerp(b, 168, creamVein * 0.58) * (1.0 - darkRim * 0.28);
      const idx = (py * size + px) * 4;
      buf[idx] = clampByte(r);
      buf[idx + 1] = clampByte(g);
      buf[idx + 2] = clampByte(b);
      buf[idx + 3] = 255;
    }
  }
  return makeDataTexture(buf, size, size, THREE.SRGBColorSpace, 1, 1);
}

function createLotusPetalTexture(size: number): THREE.DataTexture {
  const buf = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const vein = Math.pow(Math.abs(Math.sin((u - 0.5) * 28.0)), 12.0) * 0.08;
      const tipBlend = smoothstep(0.35, 0.96, v);
      const r = lerp(255, 244, tipBlend) - vein * 20;
      const g = lerp(245, 138, tipBlend) - vein * 26;
      const b = lerp(248, 178, tipBlend) - vein * 14;
      const idx = (py * size + px) * 4;
      buf[idx] = clampByte(r);
      buf[idx + 1] = clampByte(g);
      buf[idx + 2] = clampByte(b);
      buf[idx + 3] = 255;
    }
  }
  return makeDataTexture(buf, size, size, THREE.SRGBColorSpace, 1, 1, true);
}

export function createWindChimeTexturePack(size = 256): WindChimeTexturePack {
  // 1. Nambu Tekki hammered & ribbed cast-iron Furin surface (Ref Image 1)
  const furinIron = makePbrTriple(size, (u, v) => {
    const ribs = 0.5 + 0.5 * Math.cos(u * Math.PI * 24.0);
    const dimple = tileNoise(u, v, 20, 77);
    const h = 0.35 + ribs * 0.4 + dimple * 0.25;
    const base = 205 + h * 45;
    return [base, base, base, h, 0.38 + (1.0 - ribs) * 0.22];
  });

  // 2. Printed Tanzaku strips with crisp cherry blossoms on ALL variants (Ref Image 1)
  const tanzakuPink = createTanzakuStrip(size, [252, 224, 232], [244, 198, 212], [222, 68, 114], 11);
  const tanzakuBlack = createTanzakuStrip(size, [28, 22, 26], [16, 14, 18], [250, 178, 204], 29);
  const tanzakuNight = createTanzakuStrip(size, [32, 72, 148], [18, 32, 78], [255, 228, 238], 47);

  // 3. Botanical alpha-cutout cherry blossom sprays
  const sakuraBlossomSpray = createSakuraBlossomClusterTexture(size);

  // 3b. Deeply furrowed Japanese Sakura Bark PBR (gnarled vertical ridges + characteristic horizontal lenticel bands)
  const sakuraBark = makeFullPbrTriple(
    size,
    (u, v) => {
      const warp = tileNoise(u, v, 5, 191) * 0.28 + tileNoise(u, v, 11, 277) * 0.14;
      const ridgeWave = Math.sin((u * 14.0 + warp * 4.5 + Math.sin(v * Math.PI * 4.0) * 0.65) * Math.PI);
      const deepFurrow = Math.pow(0.5 + 0.5 * ridgeWave, 0.72);
      const microGrain = tileNoise(u * 2.0, v * 0.6, 28, 349);
      const lenticelBand = Math.pow(0.5 + 0.5 * Math.cos((v * 26.0 + warp * 2.4) * Math.PI), 16.0);
      const lenticelBreak = smoothstep(0.32, 0.78, tileNoise(u, v * 3.0, 14, 419));
      const lenticel = lenticelBand * lenticelBreak * smoothstep(0.35, 0.72, deepFurrow);
      const lichen = smoothstep(0.72, 0.90, tileNoise(u, v, 9, 557)) * 0.42;

      const h = clamp01(0.18 + deepFurrow * 0.62 + microGrain * 0.14 + lenticel * 0.18);
      // Deep sepia-umber crevices -> warm cherry-mahogany bark ridges -> pale warm-silver lenticel striations
      let r = lerp(34, 92, h) + lenticel * 74;
      let g = lerp(22, 60, h) + lenticel * 52;
      let b = lerp(19, 50, h) + lenticel * 44;
      // Subtle sage-green bark lichen flecks
      r = lerp(r, 78, lichen);
      g = lerp(g, 98, lichen);
      b = lerp(b, 64, lichen);
      const rough = clamp01(0.95 - lenticel * 0.24 - h * 0.08);
      return [r, g, b, h, rough];
    },
    4.6,
    2,
    4,
  );

  // 3c. Oiled-washi Wagasa Umbrella Fabric PBR (radial bamboo rib pleats + woven fiber + painted edge band)
  const makeWagasaSet = (
    baseRgb: [number, number, number],
    edgeRgb: [number, number, number],
    seed: number,
  ): SimplePbrMapSet =>
    makePbrTriple(size, (u, v) => {
      // ConeGeometry wraps U around 0..1 circumferentially, V from 0 (rim) to 1 (apex)
      const spoke = Math.pow(0.5 + 0.5 * Math.cos(u * Math.PI * 36.0), 8.0);
      const ribShade = 0.5 + 0.5 * Math.cos(u * Math.PI * 36.0);
      const weave = (tileNoise(u * 4.0, v * 4.0, 24, seed) - 0.5) * 14.0;
      const ringBand =
        smoothstep(0.08, 0.11, v) * (1.0 - smoothstep(0.14, 0.17, v)) +
        smoothstep(0.82, 0.85, v) * (1.0 - smoothstep(0.88, 0.91, v));
      const outerBorder = 1.0 - smoothstep(0.05, 0.085, v);
      const tintMix = clamp01(outerBorder * 0.82 + ringBand * 0.65);

      let r = lerp(baseRgb[0], edgeRgb[0], tintMix) * (0.90 + 0.12 * ribShade) + weave;
      let g = lerp(baseRgb[1], edgeRgb[1], tintMix) * (0.90 + 0.12 * ribShade) + weave;
      let b = lerp(baseRgb[2], edgeRgb[2], tintMix) * (0.90 + 0.12 * ribShade) + weave;
      // Warm bamboo rib highlight underneath translucent oiled paper
      r += spoke * 18;
      g += spoke * 14;
      b += spoke * 8;
      const h = clamp01(0.45 + spoke * 0.42 + (weave / 28.0));
      const rough = clamp01(0.54 - spoke * 0.12 + outerBorder * 0.10);
      return [r, g, b, h, rough];
    });

  const wagasaRed = makeWagasaSet([188, 36, 30], [28, 20, 18], 601);
  const wagasaGold = makeWagasaSet([226, 174, 58], [136, 48, 26], 607);

  // 3d. Polished Japanese Cedar / Urushi Lacquer Wood PBR
  const lacquerWood = makeFullPbrTriple(
    size,
    (u, v) => {
      const grainWave = tileNoise(u * 0.4, v * 3.0, 14, 731);
      const ring = 0.5 + 0.5 * Math.sin((u * 18.0 + grainWave * 3.8) * Math.PI);
      const fineFiber = tileNoise(u * 4.0, v * 0.5, 32, 743);
      const h = clamp01(0.35 + ring * 0.42 + fineFiber * 0.23);
      const r = lerp(124, 178, h);
      const g = lerp(74, 118, h);
      const b = lerp(42, 76, h);
      const rough = clamp01(0.34 + (1.0 - ring) * 0.16);
      return [r, g, b, h, rough];
    },
    2.4,
    2,
    2,
  );

  // 3e. Soft Radial Contact AO Shadow Disc for grounding umbrellas, benches, lanterns & pillars
  const aoSize = 128;
  const aoBuf = new Uint8Array(aoSize * aoSize * 4);
  for (let py = 0; py < aoSize; py++) {
    const dy = (py / aoSize - 0.5) * 2.0;
    for (let px = 0; px < aoSize; px++) {
      const dx = (px / aoSize - 0.5) * 2.0;
      const dist = Math.hypot(dx, dy);
      const falloff = Math.exp(-dist * dist * 3.6) * smoothstep(1.0, 0.14, dist);
      const idx = (py * aoSize + px) * 4;
      aoBuf[idx] = 10;
      aoBuf[idx + 1] = 8;
      aoBuf[idx + 2] = 7;
      aoBuf[idx + 3] = clampByte(falloff * 188);
    }
  }
  const contactShadowDisc = makeDataTexture(aoBuf, aoSize, aoSize, THREE.SRGBColorSpace, 1, 1, true);

  // 4. Glossy segmented emerald bamboo culms with raised internode rings (Ref Image 4)
  const bambooCulm = makePbrTriple(size, (u, v) => {
    const segV = (v * 6.0) % 1.0;
    const nodeRing = Math.exp(-Math.pow((segV - 0.08) * 18.0, 2.0));
    const grain = tileNoise(u * 2.0, v * 0.25, 24, 303);
    const r = lerp(42 + grain * 18, 178, nodeRing * 0.72);
    const g = lerp(128 + grain * 34, 202, nodeRing * 0.75);
    const b = lerp(52 + grain * 18, 118, nodeRing * 0.65);
    const h = 0.45 + grain * 0.15 + nodeRing * 0.4;
    return [r, g, b, h, 0.32 + nodeRing * 0.28];
  }, 1, 3);

  // 5. Feathery bamboo leaf canopy spray
  const bambooLeafSpray = createBambooLeafSprayTexture(size);

  // 6. Glossy dark roasted/charred tubular bamboo (Ref Image 3)
  const charredBamboo = makePbrTriple(size, (u, v) => {
    const segV = (v * 2.0) % 1.0;
    const nodeRing = Math.exp(-Math.pow((segV - 0.12) * 14.0, 2.0));
    const grain = tileNoise(u * 3.0, v * 0.3, 28, 619);
    const r = lerp(62 + grain * 28, 38, nodeRing * 0.6);
    const g = lerp(38 + grain * 18, 22, nodeRing * 0.6);
    const b = lerp(22 + grain * 10, 12, nodeRing * 0.6);
    return [r, g, b, 0.4 + grain * 0.25 + nodeRing * 0.35, 0.24 + nodeRing * 0.2];
  });

  // 7. Gleaming Champagne Golden-Brass ribbed pagoda tile canopy (Ref Image 2 contrast vs blackened bronze dragon)
  const bronzePagoda = makePbrTriple(size, (u, v) => {
    const ribs = Math.pow(0.5 + 0.5 * Math.cos(u * Math.PI * 36.0), 1.5);
    const ridge = Math.pow(0.5 + 0.5 * Math.cos(v * Math.PI * 20.0), 1.25);
    const patina = tileNoise(u, v, 14, 909);
    const h = ribs * 0.66 + ridge * 0.22 + patina * 0.12;
    const r = lerp(148, 242, h);
    const g = lerp(118, 208, h);
    const b = lerp(44, 104, h);
    return [r, g, b, h, 0.22 + (1.0 - ribs) * 0.22];
  }, 2, 2);

  // 8. Marbled amber orb
  const marbledAmberOrb = createMarbledAmberOrbTexture(Math.max(64, Math.floor(size * 0.5)));

  // 9. Smooth radially veined giant lotus pad + rose lotus petal (soft organic veins, no hard polygon spokes)
  const lotusPad = makePbrTriple(size, (u, v) => {
    const dx = u - 0.5;
    const dy = v - 0.5;
    const rad = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const softVeins = Math.pow(0.5 + 0.5 * Math.sin(ang * 14.0 + Math.sin(rad * 12.0) * 0.4), 6.0) * smoothstep(0.08, 0.44, rad);
    const blotch = tileNoise(u, v, 8, 412);
    const edgeDark = smoothstep(0.38, 0.5, rad);
    const r = lerp(34, 78, softVeins * 0.6) + blotch * 12 - edgeDark * 12;
    const g = lerp(114, 156, softVeins * 0.65) + blotch * 16 - edgeDark * 18;
    const b = lerp(46, 66, softVeins * 0.5) + blotch * 8 - edgeDark * 10;
    return [r, g, b, 0.45 + softVeins * 0.3, 0.48 - softVeins * 0.08];
  });
  const lotusPetal = createLotusPetalTexture(Math.max(64, Math.floor(size * 0.5)));

  // Baked glazed yellow Furin diffuse with subtle cream-white shoulder floral brushstroke (flush surface!)
  const ySize = Math.max(64, Math.floor(size * 0.5));
  const yBuf = new Uint8Array(ySize * ySize * 4);
  for (let py = 0; py < ySize; py++) {
    const v = py / ySize;
    for (let px = 0; px < ySize; px++) {
      const u = px / ySize;
      const shoulder = Math.exp(-Math.pow((v - 0.68) * 11.0, 2.0)) * Math.exp(-Math.pow((u - 0.35) * 4.5, 2.0));
      const speck = (tileNoise(u, v, 18, 777) - 0.5) * 10;
      const idx = (py * ySize + px) * 4;
      yBuf[idx] = clampByte(lerp(242, 255, shoulder) + speck);
      yBuf[idx + 1] = clampByte(lerp(214, 248, shoulder) + speck);
      yBuf[idx + 2] = clampByte(lerp(72, 232, shoulder) + speck);
      yBuf[idx + 3] = 255;
    }
  }
  const yellowCeramicMap = makeDataTexture(yBuf, ySize, ySize, THREE.SRGBColorSpace, 1, 1);

  // Ultra-soft radial gaussian golden sunlight mist sprite (zero hard geometric edges)
  const gSize = 128;
  const gBuf = new Uint8Array(gSize * gSize * 4);
  for (let py = 0; py < gSize; py++) {
    const dy = (py / gSize - 0.5) * 2.0;
    for (let px = 0; px < gSize; px++) {
      const dx = (px / gSize - 0.5) * 2.0;
      const r2 = dx * dx + dy * dy;
      const falloff = Math.exp(-r2 * 5.8) * smoothstep(1.0, 0.25, Math.sqrt(r2));
      const idx = (py * gSize + px) * 4;
      gBuf[idx] = 255;
      gBuf[idx + 1] = 246;
      gBuf[idx + 2] = 200;
      gBuf[idx + 3] = clampByte(falloff * 185);
    }
  }
  const sunGlowSprite = makeDataTexture(gBuf, gSize, gSize, THREE.SRGBColorSpace, 1, 1);

  return {
    furinIron,
    yellowCeramicMap,
    sunGlowSprite,
    tanzakuPink,
    tanzakuBlack,
    tanzakuNight,
    sakuraBlossomSpray,
    sakuraBark,
    wagasaRed,
    wagasaGold,
    lacquerWood,
    contactShadowDisc,
    bambooCulm,
    bambooLeafSpray,
    charredBamboo,
    bronzePagoda,
    marbledAmberOrb,
    lotusPad,
    lotusPetal,
  };
}

function disposeTriple(set: SimplePbrMapSet): void {
  set.map.dispose();
  set.bumpMap.dispose();
  set.roughnessMap.dispose();
}

function disposeFullTriple(set: FullPbrMapSet): void {
  set.map.dispose();
  set.normalMap.dispose();
  set.roughnessMap.dispose();
}

export function disposeWindChimeTexturePack(pack: WindChimeTexturePack | null): void {
  if (!pack) return;
  disposeTriple(pack.furinIron);
  pack.yellowCeramicMap.dispose();
  pack.sunGlowSprite.dispose();
  pack.tanzakuPink.dispose();
  pack.tanzakuBlack.dispose();
  pack.tanzakuNight.dispose();
  pack.sakuraBlossomSpray.dispose();
  disposeFullTriple(pack.sakuraBark);
  disposeTriple(pack.wagasaRed);
  disposeTriple(pack.wagasaGold);
  disposeFullTriple(pack.lacquerWood);
  pack.contactShadowDisc.dispose();
  disposeTriple(pack.bambooCulm);
  pack.bambooLeafSpray.dispose();
  disposeTriple(pack.charredBamboo);
  disposeTriple(pack.bronzePagoda);
  pack.marbledAmberOrb.dispose();
  disposeTriple(pack.lotusPad);
  pack.lotusPetal.dispose();
}
