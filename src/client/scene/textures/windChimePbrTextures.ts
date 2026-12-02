import * as THREE from 'three';

export interface SimplePbrMapSet {
  map: THREE.DataTexture;
  bumpMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
}

export interface WindChimeTexturePack {
  furinIron: SimplePbrMapSet;
  tanzakuPink: THREE.DataTexture;
  tanzakuBlack: THREE.DataTexture;
  tanzakuNight: THREE.DataTexture;
  sakuraBlossomSpray: THREE.DataTexture;
  bambooCulm: SimplePbrMapSet;
  bambooLeafSpray: THREE.DataTexture;
  charredBamboo: SimplePbrMapSet;
  bronzePagoda: SimplePbrMapSet;
  marbledAmberOrb: THREE.DataTexture;
  lotusPad: SimplePbrMapSet;
  lotusPetal: THREE.DataTexture;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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
          const petalShape = 0.65 + 0.35 * Math.cos(ang * 5.0 + seed);
          if (dist < fl.r * petalShape) {
            const coreT = 1.0 - smoothstep(0, fl.r * 0.28, dist);
            r = lerp(floralTint[0], 175, coreT);
            g = lerp(floralTint[1], 45, coreT);
            b = lerp(floralTint[2], 70, coreT);
          }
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
 * Generates high-detail alpha-cutout cherry blossom spray texture (Ref Image 1):
 * woody dark-brown branching twigs, clusters of 5-petal white & blush pink blossoms
 * with crimson centers and unopened pink buds.
 */
function createSakuraBlossomClusterTexture(size: number): THREE.DataTexture {
  const buf = new Uint8Array(size * size * 4);
  const seed = 1091;

  // Define 18 flower clusters along 3 organic branching twigs
  const flowers: Array<{ x: number; y: number; rad: number; rot: number; pink: number }> = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + hash2i(i, 7, seed) * 0.5;
    const rad = 0.08 + hash2i(i, 9, seed) * 0.33;
    flowers.push({
      x: 0.5 + Math.cos(a) * rad,
      y: 0.5 + Math.sin(a) * rad,
      rad: 0.085 + hash2i(i, 11, seed) * 0.055,
      rot: hash2i(i, 13, seed) * Math.PI * 2,
      pink: hash2i(i, 15, seed),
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

      // Subtle twig veins radiating from (0.5, 0.12) upward
      const dxTwig = u - 0.5;
      const twigCenter1 = 0.5 + Math.sin(v * 5.0) * 0.08;
      const twigCenter2 = 0.5 - (v - 0.25) * 0.55;
      const twigCenter3 = 0.5 + (v - 0.3) * 0.55;
      if (
        (v > 0.1 && v < 0.85 && Math.abs(u - twigCenter1) < 0.014) ||
        (v > 0.25 && v < 0.8 && Math.abs(u - twigCenter2) < 0.011) ||
        (v > 0.3 && v < 0.82 && Math.abs(u - twigCenter3) < 0.011)
      ) {
        r = 76;
        g = 48;
        b = 38;
        alpha = 255;
      }

      // Layer cherry blossoms over twigs
      for (const fl of flowers) {
        const dx = u - fl.x;
        const dy = v - fl.y;
        const dist = Math.hypot(dx, dy);
        if (dist > fl.rad * 1.05) continue;

        const ang = Math.atan2(dy, dx) + fl.rot;
        // 5 rounded petals with gentle notch
        const petalWave = Math.abs(Math.cos(ang * 2.5));
        const petalRadius = fl.rad * (0.48 + 0.52 * Math.pow(petalWave, 0.55));
        if (dist <= petalRadius) {
          const edgeShade = smoothstep(petalRadius, petalRadius * 0.72, dist);
          const coreT = 1.0 - smoothstep(0, fl.rad * 0.24, dist);
          const baseR = lerp(255, 255, fl.pink);
          const baseG = lerp(244, 206, fl.pink);
          const baseB = lerp(248, 224, fl.pink);

          r = lerp(baseR * 0.94, 152, coreT);
          g = lerp(baseG * 0.94, 34, coreT);
          b = lerp(baseB * 0.94, 58, coreT);
          // Stamen highlight dots near center
          if (coreT > 0.2 && coreT < 0.75 && Math.sin(ang * 10.0) > 0.6) {
            r = 250;
            g = 218;
            b = 140;
          }
          alpha = Math.max(alpha, clampByte(edgeShade * 255));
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
          const sunTip = smoothstep(0.4, 1.0, t) * bl.hue;
          r = lerp(32, 118, sunTip) + midRib * 18;
          g = lerp(96, 178, sunTip) + midRib * 24;
          b = lerp(38, 52, sunTip) + midRib * 8;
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
      const swirl =
        Math.sin((u * 4.5 + Math.cos(v * 3.8)) * Math.PI) * 0.5 +
        tileNoise(u, v, 8, 502) * 0.5;
      const r = lerp(218, 250, clamp01(swirl));
      const g = lerp(92, 198, clamp01(swirl * 1.1 - 0.1));
      const b = lerp(24, 96, clamp01(swirl * swirl));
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

  // 2. Printed Tanzaku strips (Ref Image 1)
  const tanzakuPink = createTanzakuStrip(size, [252, 224, 234], [244, 188, 208], [255, 248, 250], 11);
  const tanzakuBlack = createTanzakuStrip(size, [32, 26, 30], [18, 16, 20], [248, 172, 198], 29);
  const tanzakuNight = createTanzakuStrip(size, [24, 52, 118], [16, 26, 62], [250, 232, 242], 47);

  // 3. Botanical alpha-cutout cherry blossom sprays
  const sakuraBlossomSpray = createSakuraBlossomClusterTexture(size);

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

  // 7. Antique golden-bronze ribbed pagoda tile canopy (Ref Image 2)
  const bronzePagoda = makePbrTriple(size, (u, v) => {
    const ribs = 0.5 + 0.5 * Math.cos(u * Math.PI * 20.0);
    const ridge = 0.5 + 0.5 * Math.cos(v * Math.PI * 16.0);
    const patina = tileNoise(u, v, 14, 909);
    const h = ribs * 0.5 + ridge * 0.3 + patina * 0.2;
    const r = lerp(155, 224, h);
    const g = lerp(126, 188, h);
    const b = lerp(62, 102, h);
    return [r, g, b, h, 0.26 + patina * 0.22];
  }, 2, 2);

  // 8. Marbled amber orb
  const marbledAmberOrb = createMarbledAmberOrbTexture(Math.max(64, Math.floor(size * 0.5)));

  // 9. Radially veined giant lotus pad + rose lotus petal
  const lotusPad = makePbrTriple(size, (u, v) => {
    const dx = u - 0.5;
    const dy = v - 0.5;
    const rad = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const veins = Math.pow(Math.abs(Math.sin(ang * 12.0)), 14.0) * smoothstep(0.06, 0.45, rad);
    const blotch = tileNoise(u, v, 10, 412);
    const r = lerp(36, 98, veins) + blotch * 14;
    const g = lerp(112, 168, veins) + blotch * 20;
    const b = lerp(48, 72, veins) + blotch * 10;
    return [r, g, b, 0.4 + veins * 0.45, 0.48 - veins * 0.1];
  });
  const lotusPetal = createLotusPetalTexture(Math.max(64, Math.floor(size * 0.5)));

  return {
    furinIron,
    tanzakuPink,
    tanzakuBlack,
    tanzakuNight,
    sakuraBlossomSpray,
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

export function disposeWindChimeTexturePack(pack: WindChimeTexturePack | null): void {
  if (!pack) return;
  disposeTriple(pack.furinIron);
  pack.tanzakuPink.dispose();
  pack.tanzakuBlack.dispose();
  pack.tanzakuNight.dispose();
  pack.sakuraBlossomSpray.dispose();
  disposeTriple(pack.bambooCulm);
  pack.bambooLeafSpray.dispose();
  disposeTriple(pack.charredBamboo);
  disposeTriple(pack.bronzePagoda);
  pack.marbledAmberOrb.dispose();
  disposeTriple(pack.lotusPad);
  pack.lotusPetal.dispose();
}
