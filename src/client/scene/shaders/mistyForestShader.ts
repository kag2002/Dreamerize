import * as THREE from 'three';

function resolveSunDir(sunDirection?: [number, number, number] | THREE.Vector3): THREE.Vector3 {
  if (sunDirection instanceof THREE.Vector3) {
    return sunDirection.clone().normalize();
  }
  if (Array.isArray(sunDirection)) {
    return new THREE.Vector3(sunDirection[0], sunDirection[1], sunDirection[2]).normalize();
  }
  return new THREE.Vector3(58, 30, -54).normalize();
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0;
}

function getSafeAnisotropy(renderer?: THREE.WebGLRenderer): number {
  if (!renderer) return 4;
  try {
    const cap = (renderer as unknown as { capabilities?: { getMaxAnisotropy?: () => number } }).capabilities;
    if (cap && typeof cap.getMaxAnisotropy === 'function') {
      return Math.min(8, Math.max(1, cap.getMaxAnisotropy()));
    }
  } catch {
    // Ignore in headless mock renderers
  }
  return 4;
}

function initTextureSafe(renderer: THREE.WebGLRenderer | undefined, tex: THREE.Texture): void {
  if (!renderer) return;
  const r = renderer as unknown as { initTexture?: (t: THREE.Texture) => void };
  if (typeof r.initTexture === 'function') {
    try {
      r.initTexture(tex);
    } catch {
      // Ignore in mock renderers
    }
  }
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
  const n00 = hash2i(px0, py0, seed);
  const n10 = hash2i(px1, py0, seed);
  const n01 = hash2i(px0, py1, seed);
  const n11 = hash2i(px1, py1, seed);
  const a = n00 + (n10 - n00) * sx;
  const b = n01 + (n11 - n01) * sx;
  return a + (b - a) * sy;
}

function tileFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += amp * tileNoise(u, v, period, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

function tileNoiseAniso(
  u: number,
  v: number,
  periodX: number,
  periodY: number,
  seed: number
): number {
  const x = u * periodX;
  const y = v * periodY;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const px0 = ((x0 % periodX) + periodX) % periodX;
  const py0 = ((y0 % periodY) + periodY) % periodY;
  const px1 = (px0 + 1) % periodX;
  const py1 = (py0 + 1) % periodY;
  const n00 = hash2i(px0, py0, seed);
  const n10 = hash2i(px1, py0, seed);
  const n01 = hash2i(px0, py1, seed);
  const n11 = hash2i(px1, py1, seed);
  const a = n00 + (n10 - n00) * sx;
  const b = n01 + (n11 - n01) * sx;
  return a + (b - a) * sy;
}

function tileFbmAniso(
  u: number,
  v: number,
  basePeriodX: number,
  basePeriodY: number,
  octaves: number,
  seed: number
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = basePeriodX;
  let py = basePeriodY;
  for (let o = 0; o < octaves; o++) {
    sum += amp * tileNoiseAniso(u, v, px, py, seed + o * 131);
    norm += amp;
    amp *= 0.5;
    px *= 2;
    py *= 2;
  }
  return sum / norm;
}

/**
 * Generates a seamless 512x512 plated/scaly old-growth conifer bark PBR texture set
 * (irregular interlocking bark plates, deep rough umber fissures, horizontal plate checks,
 * fibrous vertical grain, and subtle sage-olive lichen flecks — zero wavy plank stripes).
 */
export function createPineBarkPbrTextures(options: {
  size?: number;
  seed?: number;
  renderer?: THREE.WebGLRenderer;
  repeatX?: number;
  repeatY?: number;
  normalStrength?: number;
} = {}): {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
} {
  const size = options.size ?? 512;
  const seed = options.seed ?? 6421;
  const repeatX = options.repeatX ?? 2;
  const repeatY = options.repeatY ?? 2;
  const normalStrength = options.normalStrength ?? 3.8;
  const anisotropy = getSafeAnisotropy(options.renderer);

  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);

  // Tileable cellular Voronoi plate field with anisotropic vertical elongation (2.6:1)
  const cols = 10;
  const rows = 5;
  const plateLookup = (u: number, v: number, warpU: number, warpV: number, s: number) => {
    const px = (((u + warpU) % 1) + 1) % 1 * cols;
    const py = (((v + warpV) % 1) + 1) % 1 * rows;
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const fx = px - ix;
    const fy = py - iy;
    let d1 = 99;
    let d2 = 99;
    let cellId = 0;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const cx = ((ix + ox) % cols + cols) % cols;
        const cy = ((iy + oy) % rows + rows) % rows;
        const jx = ox + 0.18 + 0.64 * hash2i(cx, cy, s + 11);
        const jy = oy + 0.18 + 0.64 * hash2i(cx, cy, s + 73);
        const dx = (jx - fx) * 1.15;
        const dy = (jy - fy) * 0.72;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
          cellId = hash2i(cx, cy, s + 199);
        } else if (dist < d2) {
          d2 = dist;
        }
      }
    }
    return { edge: d2 - d1, cellId };
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warpU = (tileFbmAniso(u, v, 8, 4, 3, seed + 17) - 0.5) * 0.055;
      const warpV = (tileFbmAniso(u + 0.37, v + 0.19, 6, 4, 3, seed + 43) - 0.5) * 0.045;

      const primary = plateLookup(u, v, warpU, warpV, seed + 101);
      const subScale = plateLookup(u * 2.0, v * 2.0, warpU * 1.4, warpV * 1.4, seed + 307);

      const fiberGrain = tileFbmAniso(u + warpU * 0.35, v, 48, 8, 3, seed + 149);
      const microPits = tileNoiseAniso(u, v, 96, 32, seed + 283);
      const macroVar = tileFbm(u, v, 4, 3, seed + 409);

      // Irregular chunky bark plates separated by deep dark fissures & secondary flaking cracks
      const mainCrevice = clamp01(1.0 - primary.edge / 0.16);
      const subCrack = clamp01(1.0 - subScale.edge / 0.11) * 0.45;
      const crevice = clamp01(mainCrevice * 0.86 + subCrack * 0.52);

      const plateStep = 0.72 + primary.cellId * 0.36;
      const h = clamp01(
        (0.62 + (plateStep - 0.85) * 0.28 + (fiberGrain - 0.5) * 0.22 + (microPits - 0.5) * 0.10) *
          (1.0 - crevice * 0.72)
      );

      // Rich weathered Douglas fir / cedar bark: dark umber-espresso fissures -> warm russet-cinnamon & grey-brown scaly plates
      const weatheredSilver = primary.cellId > 0.64 ? (primary.cellId - 0.64) * 1.2 : 0.0;
      const tone = (0.72 + macroVar * 0.34 + (fiberGrain - 0.5) * 0.24 + (microPits - 0.5) * 0.14) * plateStep;
      let r = (104 + weatheredSilver * 28) * tone * (1.0 - crevice * 0.76) + 22 * crevice;
      let g = (72 + weatheredSilver * 24) * tone * (1.0 - crevice * 0.78) + 15 * crevice;
      let b = (52 + weatheredSilver * 22) * tone * (1.0 - crevice * 0.80) + 12 * crevice;

      // Subtle forest moss & pale sage lichen flecks clinging to bark plate edges & crevices
      const lichenField = tileFbm(u, v, 12, 3, seed + 509);
      const lichen = clamp01((lichenField - 0.56) * 2.8) * (0.30 + 0.70 * crevice);
      r = r * (1.0 - lichen * 0.45) + 64 * lichen * 0.45;
      g = g * (1.0 - lichen * 0.45) + 92 * lichen * 0.45;
      b = b * (1.0 - lichen * 0.45) + 46 * lichen * 0.45;

      const pIdx = y * size + x;
      const cIdx = pIdx * 4;
      albedo[cIdx] = clampByte(r);
      albedo[cIdx + 1] = clampByte(g);
      albedo[cIdx + 2] = clampByte(b);
      albedo[cIdx + 3] = 255;

      height[pIdx] = h;
      const rVal = clampByte(clamp01(0.84 + crevice * 0.12 + (1.0 - fiberGrain) * 0.06) * 255);
      roughData[cIdx] = rVal;
      roughData[cIdx + 1] = rVal;
      roughData[cIdx + 2] = rVal;
      roughData[cIdx + 3] = 255;

      const aVal = clampByte(clamp01(0.24 + 0.76 * (1.0 - crevice * 0.88)) * 255);
      aoData[cIdx] = aVal;
      aoData[cIdx + 1] = aVal;
      aoData[cIdx + 2] = aVal;
      aoData[cIdx + 3] = 255;
    }
  }

  const normData = new Uint8Array(size * size * 4);
  const mask = size - 1;
  const sampleH = (xx: number, yy: number) => height[((yy & mask) * size) + (xx & mask)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);
      let nx = -((tr + 2 * r + br) - (tl + 2 * l + bl)) * normalStrength;
      let ny = -((bl + 2 * b + br) - (tl + 2 * t + tr)) * normalStrength;
      let nz = 1.0;
      const inv = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const idx = (y * size + x) * 4;
      normData[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      normData[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      normData[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      normData[idx + 3] = 255;
    }
  }

  const makeTex = (buf: Uint8Array, isColor: boolean) => {
    const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = anisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    initTextureSafe(options.renderer, tex);
    return tex;
  };

  return {
    map: makeTex(albedo, true),
    normalMap: makeTex(normData, false),
    roughnessMap: makeTex(roughData, false),
    aoMap: makeTex(aoData, false)
  };
}

/**
 * Generates a seamless 512x512 fine-grained weathered cedar & spruce plank PBR texture set
 * (straight fine wood fibers, subtle plank seams, silvered patina — zero coarse wavy zebra bands).
 */
export function createWeatheredCedarPbrTextures(options: {
  size?: number;
  seed?: number;
  renderer?: THREE.WebGLRenderer;
  repeatX?: number;
  repeatY?: number;
  normalStrength?: number;
} = {}): {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
} {
  const size = options.size ?? 512;
  const seed = options.seed ?? 9143;
  const repeatX = options.repeatX ?? 2;
  const repeatY = options.repeatY ?? 2;
  const normalStrength = options.normalStrength ?? 1.85;
  const anisotropy = getSafeAnisotropy(options.renderer);

  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);

  const plankCols = 4;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const pIdxCol = Math.floor(u * plankCols) % plankCols;
      const uInPlank = (u * plankCols) - Math.floor(u * plankCols);
      const seamDist = Math.min(uInPlank, 1.0 - uInPlank);
      const seamGroove = clamp01(1.0 - seamDist / 0.032);

      const plankTint = 0.88 + hash2i(pIdxCol, 0, seed + 19) * 0.22;
      const fineWarp = (tileFbmAniso(u, v, 8, 2, 2, seed + 31) - 0.5) * 0.012;
      const grainA = tileFbmAniso(u + fineWarp, v, 64, 4, 3, seed + 71);
      const grainB = tileNoiseAniso(u + fineWarp * 0.5, v, 128, 12, seed + 127);
      const weatherMottle = tileFbm(u, v, 6, 3, seed + 241);

      const h = clamp01((0.46 + (grainA - 0.5) * 0.34 + (grainB - 0.5) * 0.16) * (1.0 - seamGroove * 0.65));

      const tone = (0.78 + grainA * 0.28 + (grainB - 0.5) * 0.14) * plankTint * (1.0 - seamGroove * 0.52);
      const silvering = clamp01((weatherMottle - 0.48) * 1.8) * 0.26;
      const r = (108 * (1.0 - silvering) + 124 * silvering) * tone;
      const g = (82 * (1.0 - silvering) + 114 * silvering) * tone;
      const b = (60 * (1.0 - silvering) + 102 * silvering) * tone;

      const pIdx = y * size + x;
      const cIdx = pIdx * 4;
      albedo[cIdx] = clampByte(r);
      albedo[cIdx + 1] = clampByte(g);
      albedo[cIdx + 2] = clampByte(b);
      albedo[cIdx + 3] = 255;

      height[pIdx] = h;
      const rVal = clampByte(clamp01(0.76 + seamGroove * 0.16 + (1.0 - grainA) * 0.10) * 255);
      roughData[cIdx] = rVal;
      roughData[cIdx + 1] = rVal;
      roughData[cIdx + 2] = rVal;
      roughData[cIdx + 3] = 255;

      const aVal = clampByte(clamp01((0.68 + 0.32 * grainA) * (1.0 - seamGroove * 0.55)) * 255);
      aoData[cIdx] = aVal;
      aoData[cIdx + 1] = aVal;
      aoData[cIdx + 2] = aVal;
      aoData[cIdx + 3] = 255;
    }
  }

  const normData = new Uint8Array(size * size * 4);
  const mask = size - 1;
  const sampleH = (xx: number, yy: number) => height[((yy & mask) * size) + (xx & mask)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);
      let nx = -((tr + 2 * r + br) - (tl + 2 * l + bl)) * normalStrength;
      let ny = -((bl + 2 * b + br) - (tl + 2 * t + tr)) * normalStrength;
      let nz = 1.0;
      const inv = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const idx = (y * size + x) * 4;
      normData[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      normData[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      normData[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      normData[idx + 3] = 255;
    }
  }

  const makeTex = (buf: Uint8Array, isColor: boolean) => {
    const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = anisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    initTextureSafe(options.renderer, tex);
    return tex;
  };

  return {
    map: makeTex(albedo, true),
    normalMap: makeTex(normData, false),
    roughnessMap: makeTex(roughData, false),
    aoMap: makeTex(aoData, false)
  };
}

/**
 * Generates a seamless 512x512 crisp fractured mountain granite / river-boulder PBR texture set
 * (angular mineral grain, dark diaclase cleavage fractures, quartz/biotite flecks, zero wavy horizontal stripes).
 */
export function createRiverGranitePbrTextures(options: {
  size?: number;
  seed?: number;
  renderer?: THREE.WebGLRenderer;
  repeatX?: number;
  repeatY?: number;
  normalStrength?: number;
} = {}): {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
} {
  const size = options.size ?? 512;
  const seed = options.seed ?? 8123;
  const repeatX = options.repeatX ?? 4;
  const repeatY = options.repeatY ?? 4;
  const normalStrength = options.normalStrength ?? 4.2;
  const anisotropy = getSafeAnisotropy(options.renderer);

  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warpU = (tileFbm(u, v, 5, 3, seed + 11) - 0.5) * 0.14;
      const warpV = (tileFbm(u + 0.41, v + 0.23, 5, 3, seed + 47) - 0.5) * 0.14;

      const macro = tileFbm(u + warpU * 0.4, v + warpV * 0.4, 6, 4, seed + 19);
      const midCrag = tileFbm(u * 1.3 + warpU, v * 1.3 - warpV, 10, 3, seed + 101);
      const ridgeA = 1.0 - Math.abs(tileFbm(u + warpU, v + warpV, 8, 3, seed + 211) * 2.0 - 1.0);
      const ridgeB = 1.0 - Math.abs(tileFbm(u + 0.5 - warpV, v + 0.3 + warpU, 14, 3, seed + 313) * 2.0 - 1.0);
      const speck = tileFbm(u, v, 44, 3, seed + 193);
      const crystal = tileNoise(u, v, 128, seed + 317);

      // Organic irregular granite diaclase fractures (no uniform polygon cell grid!)
      const crack = clamp01(Math.pow(ridgeA, 6.0) * 0.85 + Math.pow(ridgeB, 7.0) * 0.55);
      const cleavage = ridgeA * ridgeA * 0.35 + midCrag * 0.35;

      const h = clamp01(
        0.38 +
          macro * 0.24 +
          cleavage * 0.22 +
          (speck - 0.5) * 0.18 +
          (crystal - 0.5) * 0.10 -
          crack * 0.46
      );

      // Authentic weathered alpine granite: dark charcoal crevices, cool slate-grey faces, quartz/biotite speckle
      const quartz = crystal > 0.74 ? (crystal - 0.74) * 2.2 : 0;
      const biotite = crystal < 0.24 ? (0.24 - crystal) * 2.0 : 0;
      const tone = 0.70 + macro * 0.26 + (midCrag - 0.5) * 0.18 + (speck - 0.5) * 0.20 - crack * 0.52;

      const r = clamp01((94 * tone + quartz * 42 - biotite * 34) / 255) * 255;
      const g = clamp01((96 * tone + quartz * 41 - biotite * 33) / 255) * 255;
      const b = clamp01((93 * tone + quartz * 38 - biotite * 30) / 255) * 255;

      const pIdx = y * size + x;
      const cIdx = pIdx * 4;
      albedo[cIdx] = clampByte(r);
      albedo[cIdx + 1] = clampByte(g);
      albedo[cIdx + 2] = clampByte(b);
      albedo[cIdx + 3] = 255;

      height[pIdx] = h;
      const rVal = clampByte(clamp01(0.66 + crack * 0.26 + (1.0 - speck) * 0.16 - quartz * 0.14) * 255);
      roughData[cIdx] = rVal;
      roughData[cIdx + 1] = rVal;
      roughData[cIdx + 2] = rVal;
      roughData[cIdx + 3] = 255;

      const aVal = clampByte(clamp01((0.36 + 0.64 * (1.0 - crack * 0.85)) * (0.76 + 0.24 * macro)) * 255);
      aoData[cIdx] = aVal;
      aoData[cIdx + 1] = aVal;
      aoData[cIdx + 2] = aVal;
      aoData[cIdx + 3] = 255;
    }
  }

  const normData = new Uint8Array(size * size * 4);
  const mask = size - 1;
  const sampleH = (xx: number, yy: number) => height[((yy & mask) * size) + (xx & mask)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);
      let nx = -((tr + 2 * r + br) - (tl + 2 * l + bl)) * normalStrength;
      let ny = -((bl + 2 * b + br) - (tl + 2 * t + tr)) * normalStrength;
      let nz = 1.0;
      const inv = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const idx = (y * size + x) * 4;
      normData[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      normData[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      normData[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      normData[idx + 3] = 255;
    }
  }

  const makeTex = (buf: Uint8Array, isColor: boolean) => {
    const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = anisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    initTextureSafe(options.renderer, tex);
    return tex;
  };

  return {
    map: makeTex(albedo, true),
    normalMap: makeTex(normData, false),
    roughnessMap: makeTex(roughData, false),
    aoMap: makeTex(aoData, false)
  };
}

/**
 * Analytical woodland stepping-stone trail centerline x = trailX(z),
 * winding from the spawn clearing (-4, 14) to the Rustic Footbridge (z = -6)
 * and continuing across the far mossy glade.
 */
export function getMistyTrailCenterX(z: number): number {
  // Smooth blend from spawn (-4 at z=14) -> west bridge bank (~ -2.6 at z=-6) -> far glade
  const streamX = Math.sin(z * 0.055) * 8.0;
  const westApproach = -4.2 + Math.sin((z - 14.0) * 0.14) * 1.1;
  if (z >= -2.5) {
    const t = clamp01((z + 2.5) / 8.0);
    const bridgeWest = Math.sin(-6.0 * 0.055) * 8.0 - 4.8;
    return bridgeWest * (1.0 - t) + westApproach * t;
  }
  if (z <= -9.5) {
    const bridgeEast = Math.sin(-6.0 * 0.055) * 8.0 + 4.8;
    const t = clamp01((-9.5 - z) / 14.0);
    return bridgeEast + Math.sin(t * 1.4) * 2.4;
  }
  return streamX;
}

/**
 * Generates a crisp 512x512 alpha-cutout wispy botanical conifer needle-spray bough texture
 * with slender woody branchlets, fine individual 1.5px spruce/cedar needles with natural sky-gap
 * negative space (zero opaque spade polygons), dark interior core -> sunlit outer needle tips.
 */
export function createConiferBoughAtlasTexture(
  renderer?: THREE.WebGLRenderer,
  size = 512
): THREE.Texture {
  const anisotropy = getSafeAnisotropy(renderer);

  if (typeof document === 'undefined') {
    const s = 64;
    const data = new Uint8Array(s * s * 4);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = x / s - 0.5;
        const v = y / s;
        const width = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.44;
        const needleGap = Math.sin(u * 48.0 + v * 16.0) * 0.5 + 0.5;
        const inside = Math.abs(u) < width * (0.65 + 0.35 * needleGap) && v > 0.04 && v < 0.96 && needleGap > 0.28;
        const idx = (y * s + x) * 4;
        const tipT = clamp01(1.0 - v);
        data[idx] = clampByte(20 + tipT * 42);
        data[idx + 1] = clampByte(56 + tipT * 62);
        data[idx + 2] = clampByte(24 + tipT * 18);
        data[idx + 3] = inside ? 255 : 0;
      }
    }
    const tex = new THREE.DataTexture(data, s, s, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    initTextureSafe(renderer, tex);
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let seed = 41723;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Draw fine individual conifer needles radiating along slender woody twigs (leaving airy negative space)
  const drawNeedleShoot = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    needleCount: number,
    needleLen: number,
    coreDarkness: number,
    tipWarmth: number
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const baseAngle = Math.atan2(dy, dx);

    // Slender woody twig spine
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineWidth = Math.max(1.1, size * 0.0044);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#332014';
    ctx.stroke();

    for (let i = 0; i < needleCount; i++) {
      const t = i / Math.max(1, needleCount - 1);
      const sx = x0 + dx * t + (rand() - 0.5) * size * 0.006;
      const sy = y0 + dy * t + (rand() - 0.5) * size * 0.006;
      const side = i % 2 === 0 ? 1 : -1;
      // Forward-swept Douglas fir / cedar needle spray angles
      const splay = (0.24 + rand() * 0.54) * side;
      const ang = baseAngle + splay + (rand() - 0.5) * 0.16;
      const taper = 0.62 + 0.46 * Math.sin(t * Math.PI * 0.86 + 0.16);
      const len = needleLen * taper * (0.72 + rand() * 0.56);

      const ex = sx + Math.cos(ang) * len;
      const ey = sy + Math.sin(ang) * len;
      const mx = sx + Math.cos(ang) * len * 0.55;
      const my = sy + Math.sin(ang) * len * 0.55 - len * 0.035;

      const outerT = clamp01(t * 0.68 + (1.0 - Math.abs(splay) * 0.28) * 0.32);
      const rBase = clampByte((14 + rand() * 8) * coreDarkness);
      const gBase = clampByte((38 + rand() * 12) * coreDarkness);
      const bBase = clampByte((15 + rand() * 7) * coreDarkness);
      const rTip = clampByte(44 + outerT * 56 * tipWarmth + rand() * 16);
      const gTip = clampByte(88 + outerT * 52 * tipWarmth + rand() * 16);
      const bTip = clampByte(24 + outerT * 14 + rand() * 8);

      const grad = ctx.createLinearGradient(sx, sy, ex, ey);
      grad.addColorStop(0.0, `rgb(${rBase}, ${gBase}, ${bBase})`);
      grad.addColorStop(
        0.55,
        `rgb(${clampByte((rBase + rTip) * 0.5)}, ${clampByte((gBase + gTip) * 0.5)}, ${clampByte((bBase + bTip) * 0.5)})`
      );
      grad.addColorStop(1.0, `rgb(${rTip}, ${gTip}, ${bTip})`);

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.lineWidth = Math.max(1.2, size * (0.0028 + rand() * 0.0018));
      ctx.strokeStyle = grad;
      ctx.stroke();
    }
  };

  // Wispy multi-branched conifer needle sprays with airy gaps between lateral twiglets
  const shoots: Array<[number, number, number, number, number, number, number, number]> = [
    // Central spine & lower dark interior sprays
    [0.50, 0.99, 0.50, 0.06, 155, 0.072, 0.62, 0.78],
    [0.50, 0.92, 0.14, 0.78, 96, 0.068, 0.60, 0.76],
    [0.50, 0.91, 0.86, 0.76, 96, 0.068, 0.60, 0.76],
    [0.50, 0.80, 0.08, 0.54, 98, 0.068, 0.68, 0.84],
    [0.50, 0.79, 0.92, 0.53, 98, 0.068, 0.68, 0.84],
    // Mid-tier radiating conifer branchlets
    [0.50, 0.84, 0.22, 0.62, 86, 0.066, 0.74, 0.90],
    [0.50, 0.82, 0.78, 0.61, 86, 0.066, 0.74, 0.90],
    [0.50, 0.65, 0.12, 0.34, 90, 0.065, 0.82, 0.96],
    [0.50, 0.63, 0.88, 0.33, 90, 0.065, 0.82, 0.96],
    [0.50, 0.47, 0.20, 0.17, 78, 0.060, 0.88, 1.00],
    [0.50, 0.46, 0.80, 0.16, 78, 0.060, 0.88, 1.00],
    [0.50, 0.31, 0.32, 0.08, 64, 0.054, 0.94, 1.06],
    [0.50, 0.30, 0.68, 0.08, 64, 0.054, 0.94, 1.06],
    // Secondary forked outer twiglets for delicate wispy silhouette against sky
    [0.32, 0.83, 0.08, 0.90, 68, 0.060, 0.70, 0.86],
    [0.68, 0.82, 0.92, 0.89, 68, 0.060, 0.70, 0.86],
    [0.28, 0.65, 0.04, 0.66, 70, 0.058, 0.78, 0.92],
    [0.72, 0.64, 0.96, 0.65, 70, 0.058, 0.78, 0.92],
    [0.30, 0.47, 0.09, 0.41, 62, 0.056, 0.86, 1.00],
    [0.70, 0.46, 0.91, 0.40, 62, 0.056, 0.86, 1.00],
    [0.37, 0.27, 0.20, 0.17, 54, 0.050, 0.94, 1.08],
    [0.63, 0.26, 0.80, 0.16, 54, 0.050, 0.94, 1.08],
    // Sunlit upper leader & outer feather tips
    [0.50, 0.88, 0.50, 0.02, 130, 0.068, 0.92, 1.15],
    [0.50, 0.68, 0.24, 0.38, 74, 0.060, 0.92, 1.10],
    [0.50, 0.66, 0.76, 0.37, 74, 0.060, 0.92, 1.10],
    [0.50, 0.50, 0.34, 0.21, 66, 0.054, 0.96, 1.14],
    [0.50, 0.49, 0.66, 0.20, 66, 0.054, 0.96, 1.14]
  ];

  for (const [x0, y0, x1, y1, cnt, len, coreDark, tipWarm] of shoots) {
    drawNeedleShoot(x0 * size, y0 * size, x1 * size, y1 * size, cnt, len * size, coreDark, tipWarm);
  }

  // RGB color-bleed into alpha=0 pixels so mipmaps never create dark halos
  const imgData = ctx.getImageData(0, 0, size, size);
  const px = imgData.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 24) {
      px[i] = 24;
      px[i + 1] = 58;
      px[i + 2] = 22;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  initTextureSafe(renderer, tex);
  return tex;
}

/**
 * Generates a 512x512 alpha-tested lush woodland understory rhododendron / huckleberry leaf cluster texture.
 */
export function createUnderstoryShrubAtlasTexture(
  renderer?: THREE.WebGLRenderer,
  size = 512
): THREE.Texture {
  const anisotropy = getSafeAnisotropy(renderer);

  if (typeof document === 'undefined') {
    const s = 64;
    const data = new Uint8Array(s * s * 4);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = x / s - 0.5;
        const v = y / s - 0.5;
        const inside = u * u + v * v < 0.2;
        const idx = (y * s + x) * 4;
        data[idx] = 26;
        data[idx + 1] = 74;
        data[idx + 2] = 30;
        data[idx + 3] = inside ? 255 : 0;
      }
    }
    const tex = new THREE.DataTexture(data, s, s, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    initTextureSafe(renderer, tex);
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let seed = 88317;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Woody stems radiating from bottom center
  for (let s = 0; s < 5; s++) {
    const ang = -Math.PI * 0.5 + (s - 2) * 0.34;
    const len = size * (0.58 + rand() * 0.24);
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.96);
    ctx.quadraticCurveTo(
      size * 0.5 + Math.cos(ang) * len * 0.45,
      size * 0.96 + Math.sin(ang) * len * 0.55,
      size * 0.5 + Math.cos(ang) * len,
      size * 0.96 + Math.sin(ang) * len
    );
    ctx.lineWidth = size * 0.012;
    ctx.strokeStyle = '#332417';
    ctx.stroke();
  }

  // Overlapping ovate evergreen rhododendron leaves (dark shadowed base -> glossy sunlit tips)
  const leafCount = 58;
  for (let i = 0; i < leafCount; i++) {
    const layerT = i / leafCount;
    const ang = -Math.PI * 0.5 + (rand() - 0.5) * 1.95;
    const rad = size * (0.14 + Math.pow(rand(), 0.72) * 0.44);
    const cx = size * 0.5 + Math.cos(ang) * rad;
    const cy = size * 0.88 + Math.sin(ang) * rad * 1.15;
    const leafRot = ang + (rand() - 0.5) * 0.65;
    const lLen = size * (0.11 + rand() * 0.08);
    const lWid = lLen * (0.36 + rand() * 0.14);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(leafRot);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(lLen * 0.32, -lWid, lLen * 0.76, -lWid * 0.75, lLen, 0);
    ctx.bezierCurveTo(lLen * 0.76, lWid * 0.75, lLen * 0.32, lWid, 0, 0);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 0, lLen, 0);
    const dark = 0.62 + layerT * 0.42;
    grad.addColorStop(0.0, `rgb(${clampByte(16 * dark)}, ${clampByte(48 * dark)}, ${clampByte(20 * dark)})`);
    grad.addColorStop(0.65, `rgb(${clampByte(30 * dark)}, ${clampByte(82 * dark)}, ${clampByte(30 * dark)})`);
    grad.addColorStop(1.0, `rgb(${clampByte(54 * dark)}, ${clampByte(118 * dark)}, ${clampByte(40 * dark)})`);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(lLen * 0.08, 0);
    ctx.lineTo(lLen * 0.88, 0);
    ctx.lineWidth = Math.max(1.0, size * 0.0025);
    ctx.strokeStyle = `rgba(92, 148, 62, ${0.42 * dark})`;
    ctx.stroke();

    ctx.restore();
  }

  const imgData = ctx.getImageData(0, 0, size, size);
  const px = imgData.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 20) {
      px[i] = 24;
      px[i + 1] = 64;
      px[i + 2] = 26;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  initTextureSafe(renderer, tex);
  return tex;
}

/**
 * Generates a crisp 512x512 alpha-tested pinnate botanical fern frond texture.
 */
export function createFernFrondAtlasTexture(
  renderer?: THREE.WebGLRenderer,
  size = 512
): THREE.Texture {
  const anisotropy = getSafeAnisotropy(renderer);

  if (typeof document === 'undefined') {
    const s = 64;
    const data = new Uint8Array(s * s * 4);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = Math.abs(x / s - 0.5) * 2.0;
        const v = y / s;
        const taper = Math.sin(Math.pow(v, 0.7) * Math.PI);
        const inside = u < taper * 0.9 && v > 0.03;
        const idx = (y * s + x) * 4;
        data[idx] = 52;
        data[idx + 1] = 116;
        data[idx + 2] = 40;
        data[idx + 3] = inside ? 255 : 0;
      }
    }
    const tex = new THREE.DataTexture(data, s, s, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    initTextureSafe(renderer, tex);
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Central rachis stem (bottom y=size*0.97 -> top y=size*0.03)
  const stemGrad = ctx.createLinearGradient(0, size * 0.97, 0, size * 0.03);
  stemGrad.addColorStop(0.0, '#2c3d16');
  stemGrad.addColorStop(0.5, '#3d5520');
  stemGrad.addColorStop(1.0, '#526f2a');
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.97);
  ctx.lineTo(size * 0.5, size * 0.03);
  ctx.lineWidth = Math.max(2.5, size * 0.013);
  ctx.lineCap = 'round';
  ctx.strokeStyle = stemGrad;
  ctx.stroke();

  const pairs = 20;
  for (let i = 0; i < pairs; i++) {
    const t = (i + 0.6) / (pairs + 0.5); // 0 at base -> 1 at apex
    const yBase = size * (0.94 - t * 0.89);
    const envelope = Math.sin(Math.pow(t, 0.65) * Math.PI) * (0.42 + 0.58 * (1 - t * 0.42));
    const pinnaLen = size * 0.43 * envelope;
    const pinnaWidth = size * (0.014 * (1 - t * 0.45) + 0.0055);

    for (const side of [-1, 1]) {
      const yAnchor = yBase + (side > 0 ? -size * 0.011 : 0);
      // Fan outward and slightly upward toward frond apex (-Y in Canvas2D)
      const tilt = side * (1.22 - t * 0.42);

      ctx.save();
      ctx.translate(size * 0.5, yAnchor);
      ctx.rotate(tilt);

      // Tapered serrated pinna leaflet pointing along -Y in rotated frame
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const lobes = 5;
      for (let k = 1; k <= lobes; k++) {
        const kt = k / lobes;
        const w = pinnaWidth * Math.sin(kt * Math.PI * 0.90 + 0.14) * (1.0 + 0.18 * Math.sin(kt * lobes * Math.PI * 2));
        ctx.lineTo(-w, -pinnaLen * kt);
      }
      ctx.lineTo(0, -pinnaLen * 1.04);
      for (let k = lobes; k >= 1; k--) {
        const kt = k / lobes;
        const w = pinnaWidth * Math.sin(kt * Math.PI * 0.90 + 0.14) * (1.0 + 0.18 * Math.sin(kt * lobes * Math.PI * 2 + 0.8));
        ctx.lineTo(w, -pinnaLen * kt);
      }
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, 0, 0, -pinnaLen);
      const gR = clampByte(18 + t * 18);
      const gG = clampByte(42 + t * 24);
      const gB = clampByte(16 + t * 10);
      const tR = clampByte(40 + t * 24);
      const tG = clampByte(66 + t * 22);
      const tB = clampByte(22 + t * 12);
      grad.addColorStop(0.0, `rgb(${gR}, ${gG}, ${gB})`);
      grad.addColorStop(1.0, `rgb(${tR}, ${tG}, ${tB})`);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle central leaflet vein
      ctx.beginPath();
      ctx.moveTo(0, -pinnaLen * 0.05);
      ctx.lineTo(0, -pinnaLen * 0.90);
      ctx.lineWidth = Math.max(0.9, size * 0.0025);
      ctx.strokeStyle = `rgba(${clampByte(tR * 1.08)}, ${clampByte(tG * 1.05)}, ${clampByte(tB * 1.05)}, 0.48)`;
      ctx.stroke();

      ctx.restore();
    }
  }

  // Color-bleed RGB into alpha=0 pixels
  const imgData = ctx.getImageData(0, 0, size, size);
  const px = imgData.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 20) {
      px[i] = 32;
      px[i + 1] = 64;
      px[i + 2] = 22;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  initTextureSafe(renderer, tex);
  return tex;
}

/**
 * Generates a tileable 256x256 organic micro-detail DataTexture encoding pine needle litter,
 * damp earth grit, splatted trail pebbles, and moss tuft fibers.
 */
export function createForestFloorDetailTexture(
  renderer?: THREE.WebGLRenderer,
  size = 256
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const fbmA = tileFbm(u, v, 8, 3, 1901);
      const fbmB = tileFbm(u + 0.31, v + 0.67, 16, 3, 2837);
      const needleScatter = tileNoise(u + fbmA * 0.08, v * 0.65 + fbmB * 0.08, 40, 3917);
      const mossTuft = tileFbm(u, v, 12, 3, 5113);
      const pebbleSeed = tileNoise(u + fbmB * 0.05, v - fbmA * 0.05, 32, 6421);
      const grit = tileNoise(u, v, 72, 7211);

      const needleMask = clamp01(needleScatter * 0.58 + fbmB * 0.42);
      const mossMask = clamp01(mossTuft * 0.68 + grit * 0.32);
      const pebbleBump = clamp01((pebbleSeed - 0.56) * 2.4);
      const bump = clamp01(0.24 + fbmA * 0.28 + fbmB * 0.22 + grit * 0.16 + pebbleBump * 0.22);

      data[idx] = clampByte(needleMask * 255);
      data[idx + 1] = clampByte(mossMask * 255);
      data[idx + 2] = clampByte(clamp01(grit * 0.65 + pebbleBump * 0.45) * 255);
      data[idx + 3] = clampByte(bump * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  initTextureSafe(renderer, tex);
  return tex;
}

/**
 * Upgraded Mountain Brook & Waterfall Plunge Pool shader:
 * - Smooth anisotropic downstream capillary ripples (zero repetitive oval specular blobs)
 * - Authentic Beer-Lambert depth absorption over refracted stony riverbed cobbles
 * - Realistic Fresnel alpine sky + dark pine canopy reflections & crisp shoreline wet-darkening/foam
 */
export function createForestWaterMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  horizonColor: string | THREE.Color;
  skyTopColor: string | THREE.Color;
  streamBoulders: THREE.Vector4[];
  riverIsland: THREE.Vector4;
}>): THREE.ShaderMaterial {
  const boulderSlots: THREE.Vector4[] = [];
  const provided = customUniforms?.streamBoulders ?? [];
  for (let i = 0; i < 16; i++) {
    boulderSlots.push(
      i < provided.length ? provided[i].clone() : new THREE.Vector4(9999, 9999, 0.0, 0.0)
    );
  }

  const custom = {
    uTime: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
    uSkyTopColor: {
      value: customUniforms?.skyTopColor instanceof THREE.Color
        ? customUniforms.skyTopColor
        : new THREE.Color(customUniforms?.skyTopColor ?? '#1b4f7d')
    },
    uHorizonColor: {
      value: customUniforms?.horizonColor instanceof THREE.Color
        ? customUniforms.horizonColor
        : new THREE.Color(customUniforms?.horizonColor ?? '#d6c6a8')
    },
    uRiverIsland: {
      value: customUniforms?.riverIsland
        ? customUniforms.riverIsland.clone()
        : new THREE.Vector4(9999, 9999, 1.0, 1.0)
    }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);
  uniforms.uStreamBoulders = { value: boulderSlots };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 p = position;
        float bankMask = 1.0 - smoothstep(0.52, 1.0, abs(uv.x - 0.5) * 2.0);
        p.y += (sin(p.x * 1.4 + p.z * 0.65 + uTime * 2.1) * 0.014
              + cos(p.z * 1.05 - uTime * 1.85) * 0.012) * (0.30 + 0.70 * bankMask);
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uSunDirection;
      uniform vec3 uSkyTopColor;
      uniform vec3 uHorizonColor;
      uniform vec4 uRiverIsland;
      uniform vec4 uStreamBoulders[16];
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float wHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
          mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float wFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * wNoise(p);
          p = p * 2.07 + vec2(7.3, 13.1);
          a *= 0.5;
        }
        return v;
      }

      // Smooth multi-directional capillary ripples stretched subtly along downstream flow (no blocky grid cells)
      float waterHeight(vec2 xz, float t) {
        vec2 flowUv1 = vec2(xz.x * 1.65 + xz.y * 0.45, xz.y * 0.72 - t * 0.95);
        vec2 flowUv2 = vec2(xz.x * 3.10 - xz.y * 0.85, xz.y * 1.45 - t * 1.45);
        vec2 flowUv3 = vec2(xz.x * 6.40 + xz.y * 1.90, xz.y * 3.10 - t * 2.05);
        float w1 = wFbm(flowUv1);
        float w2 = wNoise(flowUv2);
        float w3 = wNoise(flowUv3);
        return w1 * 0.46 + w2 * 0.34 + w3 * 0.20;
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float camDist = length(cameraPosition - vWorldPos);
        float nearAtten = 1.0 - smoothstep(18.0, 95.0, camDist);

        // Smooth analytical capillary ripple normal (subtle tilt prevents white oval specular blobs)
        float eps = 0.075;
        float hC = waterHeight(xz, uTime);
        float hX = waterHeight(xz + vec2(eps, 0.0), uTime);
        float hZ = waterHeight(xz + vec2(0.0, eps), uTime);
        float nStrength = mix(0.08, 0.22, nearAtten);
        vec3 N = normalize(vec3((hC - hX) / eps * nStrength, 1.0, (hC - hZ) / eps * nStrength));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDirection);

        float NdotV = max(dot(N, V), 0.001);
        float fresnel = 0.024 + 0.976 * pow(1.0 - NdotV, 4.8);

        float bankFactor = abs(vUv.x - 0.5) * 2.0;

        // Stony riverbed refraction look-up perturbed smoothly by ripple normal
        vec2 refractXz = xz + N.xz * 0.24;
        float bedStonesA = wNoise(refractXz * 3.8);
        float bedStonesB = wNoise(refractXz * 8.4 + vec2(3.7, 1.9));
        float pebbleCells = smoothstep(0.32, 0.78, bedStonesA * 0.55 + bedStonesB * 0.45);
        float bedCaustic = smoothstep(0.64, 0.92, wNoise(refractXz * 3.2 + vec2(uTime * 0.18, -uTime * 0.36)));
        vec3 pebbleDark = vec3(0.015, 0.024, 0.020);
        vec3 pebbleWarm = vec3(0.056, 0.048, 0.036);
        vec3 stonyBed = mix(pebbleDark, pebbleWarm, pebbleCells);
        stonyBed += vec3(0.05, 0.075, 0.048) * bedCaustic * nearAtten * 0.42;

        // Beer-Lambert depth absorption: shallow clear amber-olive banks -> deep cool emerald-teal channel
        float channelDepth = mix(1.38, 0.12, smoothstep(0.24, 0.88, bankFactor)) + (hC - 0.5) * 0.14;
        vec3 absorb = exp(-max(channelDepth, 0.06) * vec3(2.35, 1.05, 0.92));
        vec3 deepVolumeCol = vec3(0.010, 0.056, 0.062);
        vec3 refractedCol = mix(deepVolumeCol, stonyBed, clamp(absorb, 0.0, 1.0));
        vec3 col = refractedCol;

        // Glassy Fresnel reflection of cool alpine sky, golden morning horizon & dark pine canopy silhouettes
        vec3 reflDir = reflect(-V, N);
        float canopyAngle = clamp(reflDir.y, 0.0, 1.0);
        float bankCanopyMask = smoothstep(0.04, 0.34, canopyAngle) * (1.0 - smoothstep(0.45, 0.90, bankFactor) * 0.45);
        vec3 pineCanopyRefl = vec3(0.012, 0.034, 0.022);
        vec3 horizonRefl = mix(vec3(0.38, 0.56, 0.64), uHorizonColor * 0.68, pow(max(dot(normalize(vec2(reflDir.x, reflDir.z)), normalize(vec2(L.x, L.z))), 0.0), 2.2));
        vec3 skyReflect = mix(horizonRefl, uSkyTopColor * 0.68, clamp(canopyAngle * 1.45, 0.0, 1.0));
        vec3 envRefl = mix(pineCanopyRefl, skyReflect, bankCanopyMask);
        float bankReflDamp = 1.0 - smoothstep(0.48, 0.92, bankFactor) * 0.58;
        col = mix(col, envRefl, clamp(fresnel * 0.82 * bankReflDamp, 0.0, 0.82));

        // Subtle lacy whitewater foam collars around in-stream boulders & island (zero harsh white blotches)
        float boulderFoam = 0.0;
        for (int i = 0; i < 16; i++) {
          vec4 b = uStreamBoulders[i];
          if (b.w > 0.5) {
            vec2 diff = xz - b.xy;
            float dsFactor = diff.y > 0.0 ? 0.36 : 1.25;
            vec2 wDiff = vec2(diff.x * 1.15, diff.y * dsFactor);
            float d = length(wDiff);
            float collar = (1.0 - smoothstep(b.z * 0.85, b.z * 1.55, d)) * smoothstep(b.z * 0.55, b.z * 0.86, d);
            float churn = smoothstep(0.46, 0.82, wNoise(xz * 6.5 + vec2(0.0, -uTime * 2.2)));
            boulderFoam = max(boulderFoam, collar * churn * 0.58);
          }
        }

        vec2 islDiff = (xz - uRiverIsland.xy) / max(uRiverIsland.zw, vec2(0.5));
        float islDist = length(islDiff);
        float islCollar = (1.0 - smoothstep(0.92, 1.32, islDist)) * smoothstep(0.76, 0.96, islDist);
        float islChurn = smoothstep(0.44, 0.80, wNoise(xz * 5.2 + vec2(0.0, -uTime * 1.9)));
        boulderFoam = max(boulderFoam, islCollar * islChurn * 0.65);

        float foamNoise = wFbm(xz * 2.6 + vec2(0.0, -uTime * 1.25));
        float foamNoise2 = wNoise(xz * 6.2 - vec2(uTime * 0.4, uTime * 2.1));
        vec2 plungeOrigin = vec2(sin(-137.5 * 0.055) * 8.0, -135.2);
        vec2 dpPlunge = xz - plungeOrigin;
        float plungeR2 = dot(vec2(dpPlunge.x * 1.15, dpPlunge.y * 0.85), vec2(dpPlunge.x * 1.15, dpPlunge.y * 0.85));
        float plungeZone = exp(-plungeR2 / 18.0) * (1.0 - smoothstep(0.28, 0.58, bankFactor));
        float plungeEddy = smoothstep(0.46, 0.84, foamNoise * 0.58 + foamNoise2 * 0.42);
        float plungeFoam = plungeZone * (0.28 + 0.72 * plungeEddy);
        float shoreWisp = smoothstep(0.68, 0.86, bankFactor) * (1.0 - smoothstep(0.86, 0.98, bankFactor)) * smoothstep(0.56, 0.84, foamNoise) * 0.36;
        float midRiffle = smoothstep(0.78, 0.94, hC * 0.55 + foamNoise * 0.45) * (1.0 - smoothstep(0.38, 0.74, bankFactor)) * 0.28;
        float foam = clamp(
          max(max(boulderFoam, shoreWisp), plungeFoam * 0.72 + midRiffle),
          0.0,
          0.84
        );
        col = mix(col, vec3(0.90, 0.96, 0.98), foam * 0.72);

        // Pinpoint golden morning sun glints (smooth high-exponent Fresnel sparkle, zero blocky noise tiles)
        vec3 H = normalize(L + V);
        float sunSpec = pow(max(dot(N, H), 0.0), 420.0) * 1.25;
        float glintFbm = wFbm(xz * 3.8 + vec2(uTime * 0.45, -uTime * 0.85));
        float glintMask = smoothstep(0.68, 0.86, glintFbm) * pow(max(dot(N, H), 0.0), 36.0) * nearAtten;
        col += vec3(1.12, 0.94, 0.68) * (sunSpec + glintMask * 0.55) * (1.0 - foam * 0.7);

        float bankEdgeNoise = (foamNoise - 0.5) * 0.14;
        float shoreAlpha = 1.0 - smoothstep(0.40, 0.64, bankFactor + bankEdgeNoise);
        float northFade = smoothstep(-136.6, -133.2, vWorldPos.z + (foamNoise - 0.5) * 1.8);
        float alpha = (0.86 + foam * 0.12) * shoreAlpha * northFade;
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    fog: true
  });
}

export interface PineTrunkWindUniforms {
  uTime: { value: number };
  uWindSpeed: { value: number };
  uWindStrength: { value: number };
  uAudioBass: { value: number };
}

/**
 * Injects Tier-1 harmonic trunk flex + subtle Tier-2 limb-tip bounce onto a PBR pine trunk material,
 * synchronized in world space with `createConiferBoughMaterial`.
 */
export function applyPineTrunkWindShader(
  material: THREE.MeshStandardMaterial,
  uniforms: PineTrunkWindUniforms,
  cacheKey = 'misty-pine-trunk-wind-v1'
): void {
  const prevCompile = Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile')
    ? material.onBeforeCompile.bind(material)
    : null;
  const prevCacheKey = Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey')
    ? material.customProgramCacheKey.bind(material)
    : null;

  material.customProgramCacheKey = () =>
    prevCacheKey ? `${prevCacheKey()}|${cacheKey}` : cacheKey;

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindSpeed = uniforms.uWindSpeed;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uAudioBass = uniforms.uAudioBass;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindSpeed;
        uniform float uWindStrength;
        uniform float uAudioBass;
        attribute vec4 aTreeData;
        attribute float aLimbFlex;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 trunkLocal = vec4(transformed, 1.0);
        #ifdef USE_BATCHING
          trunkLocal = batchingMatrix * trunkLocal;
        #endif
        #ifdef USE_INSTANCING
          trunkLocal = instanceMatrix * trunkLocal;
        #endif
        vec4 trunkWorld = modelMatrix * trunkLocal;
        float tHNorm = clamp(position.y / 10.5, 0.0, 1.0);
        float tW1 = sin(uTime * (0.72 + uWindSpeed * 0.42) + aTreeData.w);
        float tW2 = cos(uTime * (0.46 + uWindSpeed * 0.24) + aTreeData.w * 1.37);
        float tAmp = (tHNorm * tHNorm) * 0.30 * uWindStrength * (1.0 + uAudioBass * 0.25) * (0.72 + 0.28 * aTreeData.z);
        trunkWorld.x += (tW1 * 0.82 + tW2 * 0.30) * tAmp;
        trunkWorld.z += (tW2 * 0.56 - tW1 * 0.22) * tAmp;
        float lWave = sin(uTime * (1.85 + uWindSpeed * 0.82) + aTreeData.w * 0.7 + position.x * 1.7 + position.z * 1.3);
        trunkWorld.y += lWave * 0.038 * uWindStrength * aLimbFlex * aLimbFlex;
        vec4 mvPosition = viewMatrix * trunkWorld;
        gl_Position = projectionMatrix * mvPosition;`
      );
  };
}

export interface ConiferBoughMaterialHandle {
  material: THREE.MeshStandardMaterial;
  depthMaterial: THREE.MeshDepthMaterial;
  uniforms: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uWindStrength: { value: number };
    uAudioBass: { value: number };
    uAudioTreble: { value: number };
    uSunDirection: { value: THREE.Vector3 };
  };
}

/**
 * Alpha-tested Conifer Bough Card PBR material (`MeshStandardMaterial` + `onBeforeCompile`)
 * with 3-tier harmonic wind sway (trunk flex + bough bounce + needle flutter),
 * dark interior core -> warm sunlit outer needle tips, backlit SSS translucency,
 * and synchronized shadow-casting depth material.
 */
export function createConiferBoughMaterial(
  coniferAtlas: THREE.Texture,
  customUniforms?: Partial<{
    windSpeed: number;
    windStrength: number;
    sunDirection: [number, number, number] | THREE.Vector3;
  }>
): ConiferBoughMaterialHandle {
  const uniforms = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: customUniforms?.windSpeed ?? 1.8 },
    uWindStrength: { value: customUniforms?.windStrength ?? 0.55 },
    uAudioBass: { value: 0.0 },
    uAudioTreble: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) }
  };

  const material = new THREE.MeshStandardMaterial({
    map: coniferAtlas,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.0
  });

  const windCommonDecl = /* glsl */ `
    uniform float uTime;
    uniform float uWindSpeed;
    uniform float uWindStrength;
    uniform float uAudioBass;
    uniform float uAudioTreble;
    attribute vec4 aTreeData;
    attribute vec4 aBoughData;
  `;

  const apply3TierSwayChunk = /* glsl */ `
    vec4 boughLocal = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      boughLocal = batchingMatrix * boughLocal;
    #endif
    #ifdef USE_INSTANCING
      boughLocal = instanceMatrix * boughLocal;
    #endif
    vec4 boughWorld = modelMatrix * boughLocal;

    #ifdef USE_UV
      vec2 bUv = uv;
    #else
      vec2 bUv = vec2(0.5, 0.5);
    #endif

    float bFlex = clamp(bUv.y, 0.0, 1.0);
    // Tier 1: Whole-tree trunk flex synchronized exactly with InstancedPineTrunks
    float bHNorm = clamp(aBoughData.x + bFlex * 0.05, 0.0, 1.0);
    float tW1 = sin(uTime * (0.72 + uWindSpeed * 0.42) + aTreeData.w);
    float tW2 = cos(uTime * (0.46 + uWindSpeed * 0.24) + aTreeData.w * 1.37);
    float tAmp = (bHNorm * bHNorm) * 0.30 * uWindStrength * (1.0 + uAudioBass * 0.25) * (0.72 + 0.28 * aTreeData.z);
    boughWorld.x += (tW1 * 0.82 + tW2 * 0.30) * tAmp;
    boughWorld.z += (tW2 * 0.56 - tW1 * 0.22) * tAmp;

    // Tier 2: Radial whorled bough bounce (vertical & lateral spring)
    float bWave = sin(uTime * (1.85 + uWindSpeed * 0.82) + aBoughData.w + aTreeData.w * 0.7);
    float bAmp = (0.036 + 0.058 * aBoughData.y) * uWindStrength * bFlex * bFlex;
    boughWorld.y += bWave * bAmp * 0.75;
    boughWorld.x += cos(uTime * (1.45 + uWindSpeed * 0.65) + aBoughData.w) * bAmp * 0.38;
    boughWorld.z += bWave * bAmp * 0.32;

    // Tier 3: High-frequency needle-tip flutter
    float nEdge = clamp(abs(bUv.x - 0.5) * 2.0, 0.0, 1.0);
    float nMask = smoothstep(0.28, 1.0, bFlex) * (0.40 + 0.60 * nEdge);
    float nFlut = sin(uTime * (4.6 + uWindSpeed * 2.05) + boughWorld.x * 2.9 + boughWorld.z * 2.5 + aBoughData.w * 2.1);
    boughWorld.xyz += vec3(nFlut * 0.52, cos(nFlut * 1.65) * 0.38, -nFlut * 0.42) * (0.020 * uWindStrength * (1.0 + uAudioTreble * 0.45) * nMask);

    vec4 mvPosition = viewMatrix * boughWorld;
    gl_Position = projectionMatrix * mvPosition;
  `;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindSpeed = uniforms.uWindSpeed;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uAudioBass = uniforms.uAudioBass;
    shader.uniforms.uAudioTreble = uniforms.uAudioTreble;
    shader.uniforms.uSunDirection = uniforms.uSunDirection;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${windCommonDecl}
        varying vec3 vBoughWorldPos;
        varying vec3 vBoughWorldNormal;
        varying float vTipMask;
        varying float vCoreReach;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        #ifdef USE_INSTANCING
          vec3 rawBoughWNorm = normalize((modelMatrix * instanceMatrix * vec4(objectNormal, 0.0)).xyz);
          vec3 boughWorldTmp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vec3 rawBoughWNorm = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);
          vec3 boughWorldTmp = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif
        // Spherical crown normal blending so conifer crowns shade cohesively as lush 3D volumes
        vec3 crownAxis = vec3(boughWorldTmp.x - aTreeData.x, (aBoughData.x - 0.45) * 4.5, boughWorldTmp.z - aTreeData.y);
        vec3 sphereNorm = length(crownAxis) > 0.01 ? normalize(crownAxis) : vec3(0.0, 1.0, 0.0);
        vBoughWorldNormal = normalize(mix(rawBoughWNorm, sphereNorm, 0.58));`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTipMask = clamp(uv.y, 0.0, 1.0);
        vCoreReach = clamp(aBoughData.y, 0.0, 1.0);`
      )
      .replace(
        '#include <project_vertex>',
        `${apply3TierSwayChunk}
        vBoughWorldPos = boughWorld.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDirection;
        varying vec3 vBoughWorldPos;
        varying vec3 vBoughWorldNormal;
        varying float vTipMask;
        varying float vCoreReach;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Rich shaded interior crown core -> spherical crown sun contrast -> deep spruce-emerald sunlit needle tips
        float radialLit = clamp(vTipMask * 0.64 + vCoreReach * 0.36, 0.0, 1.0);
        float coreOcc = mix(0.42, 1.12, smoothstep(0.04, 0.82, radialLit));
        float sphereSun = clamp(dot(normalize(vBoughWorldNormal), normalize(uSunDirection)) * 0.48 + 0.52, 0.34, 1.12);
        vec3 tipWarmth = mix(vec3(0.58, 0.94, 0.68), vec3(0.70, 1.16, 0.54), pow(vTipMask, 1.35));
        diffuseColor.rgb *= coreOcc * sphereSun * tipWarmth;`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 bViewDir = normalize(cameraPosition - vBoughWorldPos);
        vec3 bSunDir = normalize(uSunDirection);
        float bBacklit = pow(clamp(dot(bViewDir, -bSunDir), 0.0, 1.0), 2.1);
        float bTopSun = clamp(dot(normalize(vBoughWorldNormal), bSunDir) * 0.5 + 0.5, 0.0, 1.0);
        float bRim = pow(1.0 - abs(dot(normalize(vBoughWorldNormal), bViewDir)), 2.8) * clamp(dot(bSunDir, -bViewDir) * 0.5 + 0.5, 0.0, 1.0);
        // Subtle green-emerald needle SSS translucency + crisp golden sun rim on sunlit tips (never washing trees beige)
        outgoingLight += diffuseColor.rgb * (bBacklit * 0.55 + bTopSun * 0.22) * (0.28 + 0.72 * vTipMask) * vec3(0.46, 0.84, 0.32);
        outgoingLight += vec3(0.92, 0.84, 0.44) * bRim * (0.25 + 0.75 * vTipMask) * 0.11;
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => 'misty-conifer-bough-v6';

  const depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: coniferAtlas,
    alphaTest: 0.42,
    side: THREE.DoubleSide
  });
  depthMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindSpeed = uniforms.uWindSpeed;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uAudioBass = uniforms.uAudioBass;
    shader.uniforms.uAudioTreble = uniforms.uAudioTreble;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${windCommonDecl}`)
      .replace('#include <project_vertex>', apply3TierSwayChunk);
  };
  depthMaterial.customProgramCacheKey = () => 'misty-conifer-bough-depth-v2';

  return { material, depthMaterial, uniforms };
}

/**
 * Legacy/fallback sculpted pine canopy shader (kept exported for compatibility;
 * linear-RGB calibrated and fog-compliant).
 */
export function createPineCanopyMaterial(customUniforms?: Partial<{
  windSpeed: number;
  windStrength: number;
  sunDirection: [number, number, number] | THREE.Vector3;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: customUniforms?.windSpeed ?? 1.8 },
    uWindStrength: { value: customUniforms?.windStrength ?? 0.55 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uWindSpeed;
      uniform float uWindStrength;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec2 vUv;

      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      void main() {
        vUv = uv;
        vLocalPos = position;
        #ifdef USE_INSTANCING_COLOR
        vInstanceColor = instanceColor;
        #endif

        vec4 localPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
        vec4 worldPos = instanceMatrix * localPos;
        vec3 basePos = instanceMatrix[3].xyz;
        vec3 worldNormal = (instanceMatrix * vec4(normal, 0.0)).xyz;
        #else
        vec4 worldPos = modelMatrix * localPos;
        vec3 basePos = modelMatrix[3].xyz;
        vec3 worldNormal = (modelMatrix * vec4(normal, 0.0)).xyz;
        #endif

        float hFlex = clamp((position.y - 1.4) / 9.8, 0.0, 1.0);
        hFlex = hFlex * hFlex;
        float sway = sin(uTime * uWindSpeed + basePos.x * 0.14 + basePos.z * 0.11) * uWindStrength * hFlex * 0.40;
        float boughFlutter = sin(uTime * (uWindSpeed * 1.9) + worldPos.x * 0.72 + worldPos.z * 0.61) * uWindStrength * uv.x * (0.045 + 0.075 * hFlex);
        worldPos.x += sway + boughFlutter;
        worldPos.z += sway * 0.48 + boughFlutter * 0.5;
        worldPos.y += cos(uTime * uWindSpeed * 1.6 + worldPos.x * 0.45) * uWindStrength * uv.x * 0.028;

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(worldNormal);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec2 vUv;

      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      float pHash(vec3 p) {
        p = fract(p * vec3(127.1, 311.7, 74.7));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float pNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(pHash(i), pHash(i + vec3(1.0, 0.0, 0.0)), u.x),
            mix(pHash(i + vec3(0.0, 1.0, 0.0)), pHash(i + vec3(1.0, 1.0, 0.0)), u.x),
            u.y
          ),
          mix(
            mix(pHash(i + vec3(0.0, 0.0, 1.0)), pHash(i + vec3(1.0, 0.0, 1.0)), u.x),
            mix(pHash(i + vec3(0.0, 1.0, 1.0)), pHash(i + vec3(1.0, 1.0, 1.0)), u.x),
            u.y
          ),
          u.z
        );
      }

      void main() {
        vec3 baseN = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float nCluster = pNoise(vWorldPos * 3.2 + vLocalPos * 2.1);
        float nNeedle = pNoise(vWorldPos * 9.5 + vLocalPos * 5.0);
        float nMicro = pNoise(vWorldPos * 21.0);
        float needlePattern = nCluster * 0.44 + nNeedle * 0.36 + nMicro * 0.20;

        vec3 microJitter = vec3(nNeedle - 0.5, (nMicro - 0.5) * 0.7, nCluster - 0.5);
        vec3 N = normalize(baseN + microJitter * 0.62);

        float NdotL = clamp(dot(N, L) * 0.58 + 0.42, 0.0, 1.0);
        float tipExposure = clamp(vUv.x, 0.0, 1.0);
        float heightExposure = clamp(vUv.y, 0.0, 1.0);

        float underShade = smoothstep(-0.65, 0.35, baseN.y);
        float ao = mix(0.20, 1.0, smoothstep(0.08, 0.90, tipExposure))
                 * mix(0.48, 1.0, smoothstep(0.0, 0.85, heightExposure))
                 * mix(0.38, 1.0, underShade);

        vec3 deepShadowPine = vec3(0.015, 0.048, 0.032);
        vec3 midSpruceCol = vec3(0.032, 0.115, 0.055);
        vec3 sunlitNeedleCol = vec3(0.095, 0.22, 0.075);

        #ifdef USE_INSTANCING_COLOR
        deepShadowPine *= vInstanceColor;
        midSpruceCol *= vInstanceColor;
        sunlitNeedleCol *= vInstanceColor;
        #endif

        float sunMix = smoothstep(0.28, 0.88, NdotL * 0.65 + tipExposure * 0.28 + heightExposure * 0.20);
        vec3 col = mix(deepShadowPine, midSpruceCol, clamp(ao * 0.72 + needlePattern * 0.40, 0.0, 1.0));
        col = mix(col, sunlitNeedleCol, sunMix * (0.40 + 0.60 * tipExposure));
        col *= 0.70 + 0.58 * needlePattern;

        float backLight = pow(clamp(dot(-V, L), 0.0, 1.0), 2.3);
        float sss = backLight * (0.22 + 0.78 * tipExposure) * (0.45 + 0.55 * heightExposure);
        col += vec3(0.24, 0.38, 0.10) * sss * 0.55;

        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        col += vec3(0.20, 0.34, 0.30) * rim * 0.16;

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

export function createPineBarkMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
}>): THREE.ShaderMaterial {
  const custom = {
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 localPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
        vec4 worldPos = instanceMatrix * localPos;
        vec3 worldNormal = (instanceMatrix * vec4(normal, 0.0)).xyz;
        #else
        vec4 worldPos = modelMatrix * localPos;
        vec3 worldNormal = (modelMatrix * vec4(normal, 0.0)).xyz;
        #endif

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(worldNormal);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;

      float bkHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.19);
        return fract(p.x * p.y);
      }

      float bkNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(bkHash(i), bkHash(i + vec2(1.0, 0.0)), u.x),
          mix(bkHash(i + vec2(0.0, 1.0)), bkHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 baseN = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);

        float ang = atan(vLocalPos.z, vLocalPos.x);
        float furrow = bkNoise(vec2(ang * 4.5, vLocalPos.y * 2.2));
        float plate = bkNoise(vec2(ang * 9.0 + furrow, vLocalPos.y * 5.0));

        vec3 N = normalize(baseN + vec3((plate - 0.5) * 0.35, 0.0, (furrow - 0.5) * 0.35));
        float NdotL = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);

        vec3 darkCrevice = vec3(0.055, 0.032, 0.020);
        vec3 warmBark = vec3(0.165, 0.095, 0.055);
        vec3 barkCol = mix(darkCrevice, warmBark, furrow * 0.65 + plate * 0.35);

        float mossUp = (1.0 - smoothstep(0.0, 1.45, vLocalPos.y + (furrow - 0.5) * 0.65));
        vec3 mossCol = vec3(0.035, 0.105, 0.032);
        vec3 albedo = mix(barkCol, mossCol, clamp(mossUp * 0.78, 0.0, 1.0));

        vec3 col = albedo * (0.48 + 0.62 * NdotL);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

export function createAlpineRidgeMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  mistColor: string | THREE.Color;
  horizonColor: string | THREE.Color;
  snowLine: number;
  treeLine: number;
}>): THREE.ShaderMaterial {
  const custom = {
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
    uMistColor: {
      value: customUniforms?.mistColor instanceof THREE.Color
        ? customUniforms.mistColor
        : new THREE.Color(customUniforms?.mistColor ?? '#cce5df')
    },
    uHorizonColor: {
      value: customUniforms?.horizonColor instanceof THREE.Color
        ? customUniforms.horizonColor
        : new THREE.Color(customUniforms?.horizonColor ?? '#e6f2ec')
    },
    uSnowLine: { value: customUniforms?.snowLine ?? 36.0 },
    uTreeLine: { value: customUniforms?.treeLine ?? 24.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        #ifdef USE_FOG
        vFogDepth *= mix(0.85, 0.22, smoothstep(14.0, 54.0, worldPos.y));
        #endif
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;
      uniform vec3 uMistColor;
      uniform vec3 uHorizonColor;
      uniform float uSnowLine;
      uniform float uTreeLine;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      float aHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 31.17);
        return fract(p.x * p.y);
      }

      float aNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(aHash(i), aHash(i + vec2(1.0, 0.0)), u.x),
          mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float aFbm(vec2 p) {
        float val = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 5; i++) {
          val += amp * aNoise(p);
          p = p * 2.07 + vec2(13.1, 7.7);
          amp *= 0.5;
        }
        return val;
      }

      float aTriFbm(vec3 wp, vec3 wn, float sc) {
        vec3 w = pow(abs(wn), vec3(4.0));
        w /= max(w.x + w.y + w.z, 1e-4);
        return aFbm(wp.yz * sc) * w.x + aFbm(wp.xz * sc) * w.y + aFbm(wp.xy * sc) * w.z;
      }

      float aTriRidged(vec3 wp, vec3 wn, float sc) {
        vec3 w = pow(abs(wn), vec3(4.0));
        w /= max(w.x + w.y + w.z, 1e-4);
        float rx = 1.0 - abs(aFbm(wp.yz * sc) * 2.0 - 1.0);
        float ry = 1.0 - abs(aFbm(wp.xz * sc) * 2.0 - 1.0);
        float rz = 1.0 - abs(aFbm(wp.xy * sc) * 2.0 - 1.0);
        return rx * rx * w.x + ry * ry * w.y + rz * rz * w.z;
      }

      void main() {
        vec3 baseN = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // True triplanar multi-octave crag, glacial couloir & granite fracture relief (zero vertical stretch!)
        float nMacro = aFbm(vWorldPos.xz * 0.030);
        float nCrag = aTriRidged(vWorldPos, baseN, 0.075);
        float nArete = aTriRidged(vWorldPos + vec3(17.3, 4.1, -9.2), baseN, 0.18);
        float nStrata = aTriFbm(vec3(vWorldPos.x, vWorldPos.y * 1.45, vWorldPos.z), baseN, 0.12);
        float nDetail = aTriFbm(vWorldPos, baseN, 0.36);
        float nMicro = aTriFbm(vWorldPos, baseN, 0.92);

        // Crisp finite-difference triplanar normal perturbation for sharp fractured granite ridges & gullies
        float eps = 0.45;
        float hC = nCrag * 0.50 + nArete * 0.32 + nDetail * 0.18;
        float hX = aTriRidged(vWorldPos + vec3(eps, 0.0, 0.0), baseN, 0.075) * 0.50 + aTriRidged(vWorldPos + vec3(eps + 17.3, 4.1, -9.2), baseN, 0.18) * 0.32 + aTriFbm(vWorldPos + vec3(eps, 0.0, 0.0), baseN, 0.36) * 0.18;
        float hY = aTriRidged(vWorldPos + vec3(0.0, eps, 0.0), baseN, 0.075) * 0.50 + aTriRidged(vWorldPos + vec3(17.3, eps + 4.1, -9.2), baseN, 0.18) * 0.32 + aTriFbm(vWorldPos + vec3(0.0, eps, 0.0), baseN, 0.36) * 0.18;
        float hZ = aTriRidged(vWorldPos + vec3(0.0, 0.0, eps), baseN, 0.075) * 0.50 + aTriRidged(vWorldPos + vec3(17.3, 4.1, eps - 9.2), baseN, 0.18) * 0.32 + aTriFbm(vWorldPos + vec3(0.0, 0.0, eps), baseN, 0.36) * 0.18;
        vec3 cragGrad = vec3(hC - hX, hC - hY, hC - hZ) * 2.35;
        vec3 N = normalize(baseN + cragGrad);

        float slope = 1.0 - clamp(N.y, 0.0, 1.0);
        float elev = vWorldPos.y;

        // 1. Crisp fractured alpine granite & dark slate rock buttresses
        vec3 darkSlate = vec3(0.022, 0.030, 0.044);
        vec3 midGranite = vec3(0.086, 0.090, 0.096);
        vec3 warmCliff = vec3(0.138, 0.122, 0.106);
        vec3 rockCol = mix(darkSlate, midGranite, clamp(nStrata * 0.62 + nCrag * 0.38, 0.0, 1.0));
        rockCol = mix(rockCol, warmCliff, smoothstep(0.42, 0.82, nDetail) * 0.48);
        rockCol *= 0.68 + 0.58 * nMicro;

        // 2. Dense deep-emerald conifer foothill forest & multi-frequency pine-spire treeline silhouettes
        float azim = atan(vWorldPos.z, vWorldPos.x);
        float spireA = aNoise(vec2(azim * 130.0, 1.0)) * 5.2;
        float spireB = aNoise(vec2(azim * 260.0 + 11.4, 2.5)) * 2.8;
        float treeSpire = spireA + spireB;
        float forestHeightMask = 1.0 - smoothstep(uTreeLine - 2.0, uTreeLine + 3.2, elev + (nMacro - 0.5) * 5.5 - treeSpire);
        float forestSlopeMask = 1.0 - smoothstep(0.46, 0.74, slope);
        float forestMask = forestHeightMask * forestSlopeMask;
        float canopyCell = aNoise(vWorldPos.xz * 0.82 + nMacro * 2.5);
        float canopyCrown = aNoise(vWorldPos.xz * 1.95 - vec2(1.4, 3.1));
        vec3 forestDark = vec3(0.007, 0.022, 0.013);
        vec3 forestLit = vec3(0.022, 0.056, 0.024);
        vec3 forestTip = vec3(0.040, 0.074, 0.028);
        vec3 forestCol = mix(forestDark, forestLit, smoothstep(0.30, 0.72, canopyCell));
        forestCol = mix(forestCol, forestTip, smoothstep(0.62, 0.90, canopyCrown) * 0.55);

        vec3 albedo = mix(rockCol, forestCol, forestMask);

        // 3. Crisp snowfields clinging to alpine ledges & couloirs with sharp exposed dark granite arêtes
        float snowNoise = (nMacro - 0.5) * 7.5 + (nCrag - 0.5) * 6.0 + (nDetail - 0.5) * 3.5;
        float snowElev = smoothstep(uSnowLine - 2.2, uSnowLine + 3.2, elev + snowNoise);
        float snowSlope = smoothstep(0.30, 0.54, N.y + (nDetail - 0.5) * 0.22);
        float rockRibBreak = 1.0 - smoothstep(0.48, 0.78, nArete * 0.65 + nCrag * 0.35);
        float snowMask = clamp(snowElev * snowSlope * (0.42 + 0.78 * rockRibBreak), 0.0, 1.0);
        vec3 snowCol = mix(vec3(0.54, 0.66, 0.82), vec3(0.96, 0.98, 1.0), smoothstep(0.25, 0.78, nMicro));

        float NdotL = max(dot(N, L), 0.0);
        float wrapDiff = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);
        vec3 sunLight = vec3(1.30, 0.96, 0.62) * pow(NdotL, 0.92) * 1.24;
        vec3 skyAmbient = mix(vec3(0.055, 0.11, 0.20), vec3(0.18, 0.26, 0.38), wrapDiff) * 0.50;

        float ridgeRim = pow(1.0 - max(dot(N, V), 0.0), 2.5) * max(dot(L, V) * -0.5 + 0.5, 0.26) * smoothstep(20.0, 56.0, elev);
        vec3 litRock = albedo * (skyAmbient + sunLight) + vec3(1.02, 0.76, 0.44) * ridgeRim * 0.22;
        vec3 litSnow = snowCol * mix(vec3(0.20, 0.31, 0.50), vec3(1.16, 1.02, 0.86), smoothstep(0.06, 0.64, NdotL));

        vec3 col = mix(litRock, litSnow, snowMask);

        // Soft atmospheric sky-haze blending over distant ridges + valley mist in foothill folds
        // so distant mountain silhouettes recede gently into misty sky depth without harsh snow walls
        float camDist = length(cameraPosition - vWorldPos);
        float distAtmos = smoothstep(145.0, 395.0, camDist);
        float mistNoise = aFbm(vWorldPos.xz * 0.026);
        float valleyMist = exp(-max(elev - 6.0, 0.0) * 0.14) * (0.55 + 0.45 * mistNoise);
        vec3 mistHue = mix(uMistColor, uHorizonColor, 0.38);
        vec3 skyHazeHue = mix(vec3(0.48, 0.66, 0.76), uHorizonColor * 0.92, 0.45);
        col = mix(col, mistHue, clamp(valleyMist * 0.54, 0.0, 0.58));
        col = mix(col, skyHazeHue, distAtmos * (0.42 + 0.36 * smoothstep(26.0, 68.0, elev)));

        float horizonBlend = smoothstep(0.0, 0.06, vUv.y);
        col = mix(mistHue, col, horizonBlend);

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

export interface ValleyTerrainMaterialHandle {
  material: THREE.MeshStandardMaterial;
  uniforms: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uSunDirection: { value: THREE.Vector3 };
    uDetailTex: { value: THREE.DataTexture | null };
  };
}

/**
 * Upgraded Forest Floor PBR Terrain material (`MeshStandardMaterial` + `onBeforeCompile`):
 * - Receives real 2048x2048 PCFSoftShadowMap dappled shadows from pine boughs & footbridge
 * - Damp forest humus earth, lush velvet moss beds, russet pine needle litter
 * - Winding cobblestone stepping-stone trail & wet slate stream bank reflections
 * - World-space micro-detail from 256x256 DataTexture
 */
export function createValleyTerrainMaterial(customUniforms?: Partial<{
  windSpeed: number;
  sunDirection: [number, number, number] | THREE.Vector3;
  detailTex: THREE.DataTexture;
}>): ValleyTerrainMaterialHandle {
  const uniforms = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: customUniforms?.windSpeed ?? 1.8 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
    uDetailTex: { value: customUniforms?.detailTex ?? null }
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.0
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindSpeed = uniforms.uWindSpeed;
    shader.uniforms.uSunDirection = uniforms.uSunDirection;
    shader.uniforms.uDetailTex = uniforms.uDetailTex;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        vTerrainWorldNormal = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindSpeed;
        uniform vec3 uSunDirection;
        uniform sampler2D uDetailTex;
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;

        float tHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 19.19);
          return fract(p.x * p.y);
        }

        float tNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(tHash(i), tHash(i + vec2(1.0, 0.0)), u.x),
            mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float tFbm(vec2 p) {
          float val = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 4; i++) {
            val += amp * tNoise(p);
            p = p * 2.09 + vec2(5.2, 11.4);
            amp *= 0.5;
          }
          return val;
        }

        float mistyTrailX(float z) {
          float westApproach = -4.2 + sin((z - 14.0) * 0.14) * 1.1;
          float bridgeWest = sin(-6.0 * 0.055) * 8.0 - 4.8;
          float bridgeEast = sin(-6.0 * 0.055) * 8.0 + 4.8;
          if (z >= -2.5) {
            float t = clamp((z + 2.5) / 8.0, 0.0, 1.0);
            return mix(bridgeWest, westApproach, t);
          }
          float tEast = clamp((-9.5 - z) / 14.0, 0.0, 1.0);
          return bridgeEast + sin(tEast * 1.4) * 2.4;
        }

        float distToSeg2D(vec2 p, vec2 a, vec2 b) {
          vec2 pa = p - a;
          vec2 ba = b - a;
          float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
          return length(pa - ba * h);
        }

        float getTrailMaskAt(vec2 xz, float nMid) {
          float trailX = mistyTrailX(xz.y);
          float distTrail = abs(xz.x - trailX + (nMid - 0.5) * 0.45);
          float mainTrailMask = (1.0 - smoothstep(0.45, 1.38, distTrail)) * smoothstep(-26.0, -21.0, xz.y) * (1.0 - smoothstep(15.5, 22.0, xz.y));
          float dShrineTrail = distToSeg2D(xz, vec2(-8.2, -5.6), vec2(-14.6, -12.4)) + (nMid - 0.5) * 0.36;
          float dCabinTrailA = distToSeg2D(xz, vec2(3.0, -6.5), vec2(14.5, -10.5)) + (nMid - 0.5) * 0.36;
          float dCabinTrailB = distToSeg2D(xz, vec2(14.5, -10.5), vec2(24.6, -14.8)) + (nMid - 0.5) * 0.36;
          float branchTrailMask = max(
            1.0 - smoothstep(0.45, 1.32, dShrineTrail),
            1.0 - smoothstep(0.45, 1.32, min(dCabinTrailA, dCabinTrailB))
          );
          return max(mainTrailMask, branchTrailMask);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 wp = vTerrainWorldPos;
        float streamCenterX = sin(wp.z * 0.055) * 8.0;
        float distStream = abs(wp.x - streamCenterX);

        float nMacro = tFbm(wp.xz * 0.075);
        float nMid = tFbm(wp.xz * 0.34);
        float nMicro = tNoise(wp.xz * 2.4);
        float nFineSoil = tNoise(wp.xz * 7.2);
        float nFineClover = tNoise(wp.xz * 15.5);
        float nRootlet = 1.0 - abs(tNoise(wp.xz * 4.8 + vec2(nMid * 1.4, -nMacro * 1.2)) * 2.0 - 1.0);

        vec2 warpUv = vec2(nMid * 0.28, -nMacro * 0.28);
        vec4 detailA = texture2D(uDetailTex, wp.xz * 0.32 + warpUv);
        vec4 detailB = texture2D(uDetailTex, wp.xz * 0.96 + vec2(0.37, 0.61) - warpUv * 0.5);
        float needleStroke = detailA.r * 0.55 + detailB.r * 0.45;
        float mossTuft = detailA.g * 0.5 + detailB.g * 0.5;
        float microGrit = detailB.b * 0.58 + nFineSoil * 0.42;

        // 1. Deep woodland velvet moss beds & forest-floor clover/bryophyte micro-variation
        vec3 deepMoss = vec3(0.010, 0.042, 0.015);
        vec3 sunlitMoss = vec3(0.028, 0.078, 0.020);
        vec3 mossCol = mix(deepMoss, sunlitMoss, clamp(nMacro * 0.46 + mossTuft * 0.36 + nFineClover * 0.26, 0.0, 1.0));
        mossCol *= 0.74 + 0.46 * nFineSoil;

        // 2. Layered pine-needle litter, damp forest humus, fallen twiglets & woodland pebble grit
        vec3 dampHumus = vec3(0.020, 0.014, 0.008);
        vec3 pineNeedles = vec3(0.064, 0.038, 0.017);
        vec3 pebbleSplat = vec3(0.062, 0.058, 0.052);
        vec3 litterCol = mix(dampHumus, pineNeedles, clamp(needleStroke * 0.72 + nMid * 0.30, 0.0, 1.0));
        float pebbleMask = smoothstep(0.56, 0.84, detailB.b * 0.62 + nMicro * 0.38) * smoothstep(0.36, 0.72, nMid);
        litterCol = mix(litterCol, pebbleSplat, pebbleMask * 0.52);
        litterCol *= 0.74 + 0.48 * nFineSoil;

        // Mosaic woodland floor: rich moss beds interwoven with pine-needle duff even in outer plains
        float forestRadial = smoothstep(4.6, 11.0, distStream);
        float outerMosaic = tFbm(wp.xz * 0.24 + vec2(3.1, 7.4));
        float litterPatch = smoothstep(0.34, 0.70, nMacro * 0.50 + outerMosaic * 0.34 + nMid * 0.16) * forestRadial;
        vec3 groundCol = mix(mossCol, litterCol, litterPatch * 0.68);

        // 3. Tactile woodland trail with splatted river pebbles, scattered pine needles & exposed surface rootlets
        float trailMask = getTrailMaskAt(wp.xz, nMid) * smoothstep(3.2, 4.6, distStream);
        float trailPebble = smoothstep(0.58, 0.84, detailB.b * 0.65 + nFineSoil * 0.35);
        float trailNeedle = smoothstep(0.52, 0.82, needleStroke) * smoothstep(0.25, 0.75, nMid);
        float trailRoot = smoothstep(0.84, 0.96, nRootlet) * smoothstep(0.45, 0.80, nMacro);
        vec3 wornEarth = mix(vec3(0.016, 0.012, 0.009), vec3(0.044, 0.036, 0.027), microGrit);
        wornEarth = mix(wornEarth, vec3(0.072, 0.068, 0.060), trailPebble * 0.55);
        wornEarth = mix(wornEarth, vec3(0.058, 0.036, 0.016), trailNeedle * 0.48);
        wornEarth = mix(wornEarth, vec3(0.038, 0.025, 0.014), trailRoot * 0.55);
        // Subtle mossy edge creep along path borders
        float pathBorder = smoothstep(0.15, 0.55, trailMask) * (1.0 - smoothstep(0.55, 0.92, trailMask));
        wornEarth = mix(wornEarth, deepMoss * 1.15, pathBorder * 0.45);
        groundCol = mix(groundCol, wornEarth, trailMask * 0.92);

        // Gravel/stone rest pad around the entry lantern & wooden viewing bench (-1.75, 11.45)
        float dEntryPad = length((wp.xz - vec2(-1.75, 11.45)) * vec2(0.84, 1.02));
        float entryPadMask = 1.0 - smoothstep(1.35, 2.05, dEntryPad + (nMicro - 0.5) * 0.25);
        vec3 gravelPad = mix(vec3(0.048, 0.046, 0.042), vec3(0.082, 0.078, 0.070), trailPebble);
        groundCol = mix(groundCol, gravelPad, entryPadMask * 0.88);

        // Deep moss & dark humus contact skirt blending the Torii Shrine terrace & Cabin piers into the knoll
        float dShrinePad = length((wp.xz - vec2(-18.0, -15.0)) * vec2(0.85, 1.0));
        float shrineSkirt = (1.0 - smoothstep(2.8, 6.8, dShrinePad)) * smoothstep(1.4, 3.6, dShrinePad);
        groundCol = mix(groundCol, mix(deepMoss, dampHumus, 0.35), shrineSkirt * 0.78);

        // 4. Darkened damp riverbank mud & wet slate pebbles
        float bankMix = 1.0 - smoothstep(2.2, 5.8, distStream + (nMid - 0.5) * 1.5);
        vec3 dampPebble = mix(vec3(0.015, 0.017, 0.015), vec3(0.032, 0.030, 0.025), microGrit);
        vec3 wetBankMud = vec3(0.009, 0.012, 0.010);
        float wetness = 1.0 - smoothstep(2.0, 5.0, distStream + (nMicro - 0.5) * 0.8);
        vec3 shoreCol = mix(dampPebble, wetBankMud, wetness * 0.92);
        groundCol = mix(groundCol, shoreCol, bankMix * 0.96);

        // Subtle animated canopy dapple highlights complementing real PCFSoftShadowMap
        vec2 dappleUv = wp.xz * 0.085 + vec2(uTime * 0.025 * uWindSpeed, uTime * 0.015 * uWindSpeed);
        float sunDapple = smoothstep(0.42, 0.72, tFbm(dappleUv));
        groundCol *= (0.78 + 0.42 * detailA.a) * (0.90 + 0.20 * sunDapple);

        diffuseColor.rgb = groundCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rStreamX = sin(vTerrainWorldPos.z * 0.055) * 8.0;
        float rDistStream = abs(vTerrainWorldPos.x - rStreamX);
        float rWet = 1.0 - smoothstep(2.2, 5.4, rDistStream);
        float rTrail = 1.0 - smoothstep(0.6, 1.6, abs(vTerrainWorldPos.x - mistyTrailX(vTerrainWorldPos.z)));
        roughnessFactor = mix(0.92, 0.38, max(rWet * 0.90, rTrail * 0.32));`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec4 dNormA = texture2D(uDetailTex, vTerrainWorldPos.xz * 0.48);
        vec4 dNormB = texture2D(uDetailTex, vTerrainWorldPos.xz * 1.45);
        float nMidNorm = tFbm(vTerrainWorldPos.xz * 0.34);
        float trailReliefBoost = 1.0 + getTrailMaskAt(vTerrainWorldPos.xz, nMidNorm) * 1.15;
        vec3 worldPerturb = vec3(
          (dNormA.r - 0.5) * 0.46 + (dNormB.b - 0.5) * 0.38,
          0.0,
          (dNormA.g - 0.5) * 0.46 + (dNormB.a - 0.5) * 0.38
        ) * trailReliefBoost;
        normal = normalize(normal + (viewMatrix * vec4(worldPerturb, 0.0)).xyz);`
      );
  };
  material.customProgramCacheKey = () => 'misty-forest-terrain-pbr-v3';

  return { material, uniforms };
}

export interface FernMaterialHandle {
  material: THREE.MeshStandardMaterial;
  uniforms: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uWindStrength: { value: number };
    uSunDirection: { value: THREE.Vector3 };
  };
}

/**
 * Alpha-tested Botanical Fern Frond PBR material (`MeshStandardMaterial` + `onBeforeCompile`)
 * using pinnate fern frond atlas, wind sway, backlit SSS translucency, and shadow reception.
 */
export function createFernMaterial(customUniforms?: Partial<{
  windSpeed: number;
  windStrength: number;
  sunDirection: [number, number, number] | THREE.Vector3;
  fernAtlas: THREE.Texture;
}>): FernMaterialHandle {
  const uniforms = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: customUniforms?.windSpeed ?? 1.8 },
    uWindStrength: { value: customUniforms?.windStrength ?? 0.55 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) }
  };

  const material = new THREE.MeshStandardMaterial({
    map: customUniforms?.fernAtlas ?? null,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.58,
    metalness: 0.0
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindSpeed = uniforms.uWindSpeed;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uSunDirection = uniforms.uSunDirection;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindSpeed;
        uniform float uWindStrength;
        varying vec3 vFernWorldPos;
        varying vec3 vFernWorldNormal;
        varying vec2 vFernUv;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        #ifdef USE_INSTANCING
          vFernWorldNormal = normalize((modelMatrix * instanceMatrix * vec4(objectNormal, 0.0)).xyz);
        #else
          vFernWorldNormal = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);
        #endif`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFernUv = uv;
        float flex = uv.y * uv.y;
        #ifdef USE_INSTANCING
          vec3 fBase = vec3(instanceMatrix[3].xyz);
        #else
          vec3 fBase = vec3(0.0);
        #endif
        float fPhase = fBase.x * 0.45 + fBase.z * 0.35 + uTime * (uWindSpeed * 1.25);
        float fSway = sin(fPhase) * 0.11 * uWindStrength * flex;
        transformed.x += fSway;
        transformed.z += cos(fPhase * 0.85) * 0.08 * uWindStrength * flex;
        transformed.y -= abs(fSway) * 0.22 * flex;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          vFernWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vFernWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDirection;
        varying vec3 vFernWorldPos;
        varying vec3 vFernWorldNormal;
        varying vec2 vFernUv;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // Strong root contact AO & desaturated woodland olive shading so ferns stay grounded in moss
        float rootAo = mix(0.20, 1.0, smoothstep(0.0, 0.48, vFernUv.y));
        float topFacing = mix(0.72, 1.0, clamp(normalize(vFernWorldNormal).y * 0.5 + 0.5, 0.0, 1.0));
        diffuseColor.rgb *= rootAo * topFacing * vec3(0.88, 0.86, 0.80);`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 fV = normalize(cameraPosition - vFernWorldPos);
        vec3 fL = normalize(uSunDirection);
        float fSss = pow(clamp(dot(fV, -fL), 0.0, 1.0), 2.4) * (0.28 + 0.72 * vFernUv.y);
        float fTopSun = clamp(dot(normalize(vFernWorldNormal), fL) * 0.5 + 0.5, 0.0, 1.0);
        outgoingLight += diffuseColor.rgb * (fSss * vec3(0.42, 0.54, 0.18) + fTopSun * 0.06 * vec3(0.46, 0.58, 0.26));
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => 'misty-fern-pbr-v2';

  return { material, uniforms };
}

export function createMossyBoulderMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
}>): THREE.ShaderMaterial {
  const custom = {
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalY;

      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      void main() {
        vLocalY = position.y;
        #ifdef USE_INSTANCING_COLOR
        vInstanceColor = instanceColor;
        #endif

        vec4 localPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
        vec4 worldPos = instanceMatrix * localPos;
        vec3 worldNormal = (instanceMatrix * vec4(normal, 0.0)).xyz;
        #else
        vec4 worldPos = modelMatrix * localPos;
        vec3 worldNormal = (modelMatrix * vec4(normal, 0.0)).xyz;
        #endif

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(worldNormal);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalY;

      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      float bHash(vec3 p) {
        p = fract(p * vec3(127.1, 311.7, 74.7));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float bNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(bHash(i), bHash(i + vec3(1.0, 0.0, 0.0)), u.x),
            mix(bHash(i + vec3(0.0, 1.0, 0.0)), bHash(i + vec3(1.0, 1.0, 0.0)), u.x),
            u.y
          ),
          mix(
            mix(bHash(i + vec3(0.0, 0.0, 1.0)), bHash(i + vec3(1.0, 0.0, 1.0)), u.x),
            mix(bHash(i + vec3(0.0, 1.0, 1.0)), bHash(i + vec3(1.0, 1.0, 1.0)), u.x),
            u.y
          ),
          u.z
        );
      }

      void main() {
        vec3 baseN = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float nRock = bNoise(vWorldPos * 2.4);
        float nFine = bNoise(vWorldPos * 7.8);
        float nCrack = bNoise(vWorldPos * 15.0);
        vec3 N = normalize(baseN + vec3(nFine - 0.5, (nRock - 0.5) * 0.45, nCrack - 0.5) * 0.42);

        vec3 darkStone = vec3(0.055, 0.065, 0.072);
        vec3 granite = vec3(0.18, 0.18, 0.165);
        vec3 stoneCol = mix(darkStone, granite, nRock * 0.65 + nFine * 0.35);
        stoneCol *= 0.85 + 0.30 * nCrack;

        #ifdef USE_INSTANCING_COLOR
        stoneCol *= vInstanceColor;
        #endif

        float mossMask = smoothstep(0.28, 0.64, N.y + (nRock - 0.5) * 0.38);
        vec3 mossCol = mix(vec3(0.03, 0.095, 0.028), vec3(0.08, 0.185, 0.045), nFine);

        float wetMask = 1.0 - smoothstep(-0.15, 0.25, vLocalY + (nRock - 0.5) * 0.12);
        vec3 albedo = mix(stoneCol, mossCol, mossMask * (1.0 - wetMask * 0.65));
        albedo = mix(albedo, albedo * 0.52, wetMask * 0.75);

        float NdotL = clamp(dot(N, L) * 0.65 + 0.35, 0.0, 1.0);
        vec3 col = albedo * (0.45 + 0.68 * NdotL);

        float wetSpec = pow(max(dot(reflect(-V, N), L), 0.0), 32.0) * wetMask;
        col += vec3(0.90, 0.95, 0.92) * wetSpec * 0.45;

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

/**
 * Enhances a Granite Cliff MeshStandardMaterial (built with non-Voronoi `createGraniteCliffPbrTextures`)
 * with world-space triplanar slate & granite strata ledges, wet dark vertical seepage streaks beside
 * the waterfall chute, upward-facing ledge moss, and zero Voronoi cellular artifacts.
 */
export function applyWaterfallCliffStrataShader(
  mat: THREE.MeshStandardMaterial,
  options: {
    waterfallCenterX: number;
    waterfallZ: number;
    cascadeHalfWidth?: number;
    cacheKey?: string;
  }
): void {
  const wfX = options.waterfallCenterX;
  const wfZ = options.waterfallZ;
  const halfW = options.cascadeHalfWidth ?? 4.2;
  const cacheKey = options.cacheKey ?? 'misty-waterfall-strata-v2';

  const prevCompile = Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile')
    ? mat.onBeforeCompile.bind(mat)
    : null;
  const prevCacheKey = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey')
    ? mat.customProgramCacheKey.bind(mat)
    : null;

  mat.customProgramCacheKey = () => (prevCacheKey ? `${prevCacheKey()}|${cacheKey}` : cacheKey);

  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.uniforms.uWfCenter = { value: new THREE.Vector3(wfX, wfZ, halfW) };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCliffWorldPos;
        varying vec3 vCliffWorldNormal;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        vCliffWorldNormal = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vCliffWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uWfCenter;
        varying vec3 vCliffWorldPos;
        varying vec3 vCliffWorldNormal;

        float cfHash2(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 19.31);
          return fract(p.x * p.y);
        }

        float cfNoise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(cfHash2(i), cfHash2(i + vec2(1.0, 0.0)), u.x),
            mix(cfHash2(i + vec2(0.0, 1.0)), cfHash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float cfFbm2(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * cfNoise2(p);
            p = p * 2.07 + vec2(7.3, 13.7);
            a *= 0.5;
          }
          return v;
        }

        float cfTriFbm(vec3 wp, vec3 wn, float sc) {
          vec3 w = pow(abs(wn), vec3(4.0));
          w /= max(w.x + w.y + w.z, 1e-4);
          return cfFbm2(wp.yz * sc) * w.x + cfFbm2(wp.xz * sc) * w.y + cfFbm2(wp.xy * sc) * w.z;
        }

        float cfTriRidged(vec3 wp, vec3 wn, float sc) {
          vec3 w = pow(abs(wn), vec3(4.0));
          w /= max(w.x + w.y + w.z, 1e-4);
          float rx = 1.0 - abs(cfFbm2(wp.yz * sc) * 2.0 - 1.0);
          float ry = 1.0 - abs(cfFbm2(wp.xz * sc) * 2.0 - 1.0);
          float rz = 1.0 - abs(cfFbm2(wp.xy * sc) * 2.0 - 1.0);
          return rx * rx * w.x + ry * ry * w.y + rz * rz * w.z;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 cw = vCliffWorldPos;
        vec3 cN = normalize(vCliffWorldNormal);

        // 100% world-space triplanar alpine granite fractures & mineral grain (eliminates UV corrugated horizontal stripes)
        float cragMacro = cfTriRidged(cw, cN, 0.085);
        float cragMid = cfTriRidged(cw + vec3(5.3, -2.7, 3.1), cN, 0.21);
        float triCrag = cfTriFbm(cw, cN, 0.18);
        float triGrain = cfTriFbm(cw, cN, 0.72);
        float triFine = cfTriFbm(cw + vec3(11.1, 4.7, -8.3), cN, 1.85);
        float crackMask = smoothstep(0.62, 0.92, cragMacro * 0.56 + cragMid * 0.44);
        vec3 baseTexSubtle = mix(vec3(0.46), diffuseColor.rgb, 0.14);
        vec3 slateShade = mix(vec3(0.20, 0.23, 0.26), vec3(0.56, 0.54, 0.49), triCrag * 0.55 + triGrain * 0.28 + triFine * 0.17);
        diffuseColor.rgb = baseTexSubtle * slateShade * 1.65 * (1.0 - crackMask * 0.52);

        // Wet dark obsidian-slate vertical seepage streaks inside & flanking the waterfall chute
        float dxWf = abs(cw.x - uWfCenter.x);
        float dzWf = abs(cw.z - uWfCenter.y);
        float inChuteWet = (1.0 - smoothstep(uWfCenter.z * 0.65, uWfCenter.z * 1.45, dxWf)) * (1.0 - smoothstep(2.0, 26.0, dzWf));
        float flankBand = (1.0 - smoothstep(uWfCenter.z * 0.55, uWfCenter.z * 2.8, dxWf)) * (1.0 - smoothstep(1.5, 28.0, dzWf));
        float streakField = cfFbm2(vec2(cw.x * 0.95, cw.y * 0.09)) * 0.65 + cfNoise2(vec2(cw.x * 2.4, cw.y * 0.18)) * 0.35;
        float seepageStreak = smoothstep(0.32, 0.66, streakField) * flankBand * (1.0 - smoothstep(14.0, 48.0, cw.y));
        float lowerSplash = (1.0 - smoothstep(0.0, 10.5, dxWf - uWfCenter.z * 0.4)) * (1.0 - smoothstep(15.0, 24.0, cw.y)) * (1.0 - smoothstep(1.5, 22.0, dzWf));
        float cliffWetness = clamp(max(inChuteWet * 0.92, max(seepageStreak, lowerSplash * 0.92)), 0.0, 1.0);
        diffuseColor.rgb *= mix(1.0, 0.26, cliffWetness);

        // Lush upward-facing shelf moss clinging to horizontal granite ledges (suppressed inside waterfall core)
        float coreClear = smoothstep(uWfCenter.z * 0.85, uWfCenter.z * 1.65, dxWf);
        float shelfUp = smoothstep(0.26, 0.70, cN.y + (cfNoise2(cw.xz * 0.42) - 0.5) * 0.28);
        float ledgeMossMask = clamp(shelfUp * smoothstep(0.34, 0.72, cfFbm2(cw.xz * 0.32)) * (0.20 + 0.80 * coreClear), 0.0, 0.88);
        vec3 shelfMossCol = mix(vec3(0.020, 0.072, 0.018), vec3(0.052, 0.122, 0.028), cfNoise2(cw.xz * 1.4));
        diffuseColor.rgb = mix(diffuseColor.rgb, shelfMossCol, ledgeMossMask);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 nCw = vCliffWorldPos;
        vec3 nCn = normalize(vCliffWorldNormal);
        float nEps = 0.22;
        float nC0 = cfTriRidged(nCw, nCn, 0.22) * 0.62 + cfTriFbm(nCw, nCn, 0.55) * 0.38;
        float nCx = cfTriRidged(nCw + vec3(nEps, 0.0, 0.0), nCn, 0.22) * 0.62 + cfTriFbm(nCw + vec3(nEps, 0.0, 0.0), nCn, 0.55) * 0.38;
        float nCy = cfTriRidged(nCw + vec3(0.0, nEps, 0.0), nCn, 0.22) * 0.62 + cfTriFbm(nCw + vec3(0.0, nEps, 0.0), nCn, 0.55) * 0.38;
        float nCz = cfTriRidged(nCw + vec3(0.0, 0.0, nEps), nCn, 0.22) * 0.62 + cfTriFbm(nCw + vec3(0.0, 0.0, nEps), nCn, 0.55) * 0.38;
        vec3 triRockGrad = vec3(nC0 - nCx, nC0 - nCy, nC0 - nCz) * 2.0;
        normal = normalize(normal + (viewMatrix * vec4(triRockGrad, 0.0)).xyz);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rDxWf = abs(vCliffWorldPos.x - uWfCenter.x);
        float rDzWf = abs(vCliffWorldPos.z - uWfCenter.y);
        float rChute = (1.0 - smoothstep(uWfCenter.z * 0.65, uWfCenter.z * 1.45, rDxWf)) * (1.0 - smoothstep(2.0, 26.0, rDzWf));
        float rFlank = (1.0 - smoothstep(uWfCenter.z * 0.85, uWfCenter.z * 2.65, rDxWf)) * (1.0 - smoothstep(2.0, 26.0, rDzWf));
        float rStreak = smoothstep(0.40, 0.70, cfFbm2(vec2(vCliffWorldPos.x * 1.15, vCliffWorldPos.y * 0.09))) * rFlank;
        float rSplash = (1.0 - smoothstep(0.0, 9.0, rDxWf - uWfCenter.z * 0.5)) * (1.0 - smoothstep(15.0, 24.0, vCliffWorldPos.y)) * (1.0 - smoothstep(2.0, 20.0, rDzWf));
        float rWet = clamp(max(rChute * 0.95, max(rStreak, rSplash * 0.85)), 0.0, 1.0);
        roughnessFactor = mix(roughnessFactor, 0.14, rWet);`
      );
  };
}

export function createWaterfallMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  layerMode: number;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uBassEnergy: { value: 0.0 },
    uLayerMode: { value: customUniforms?.layerMode ?? 0.0 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uLayerMode;
      uniform vec3 uSunDirection;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float wfHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float wfNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wfHash(i), wfHash(i + vec2(1.0, 0.0)), u.x),
          mix(wfHash(i + vec2(0.0, 1.0)), wfHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float wfCascadeField(vec2 uvShifted, float tShift) {
        vec2 flow1 = vec2(uvShifted.x * 11.0, uvShifted.y * 3.4 + tShift * 2.2);
        vec2 flow2 = vec2(uvShifted.x * 23.0 + 3.1, uvShifted.y * 6.2 + tShift * 3.4);
        vec2 flow3 = vec2(uvShifted.x * 44.0 - 1.7, uvShifted.y * 10.8 + tShift * 4.7);
        return wfNoise(flow1) * 0.45 + wfNoise(flow2) * 0.34 + wfNoise(flow3) * 0.21;
      }

      void main() {
        float speedBoost = 1.0 + uBassEnergy * 0.28 + uLayerMode * 0.24;
        float tShift = uTime * speedBoost;
        float braidWave = sin(vUv.y * 7.5 + vUv.x * 6.0 + uLayerMode * 1.4) * 0.032;
        float xShifted = vUv.x + braidWave;

        float cascade = wfCascadeField(vec2(xShifted, vUv.y), tShift);
        float fineStreak = wfNoise(vec2(xShifted * 52.0 - 2.1, vUv.y * 13.0 + tShift * 5.2));

        // Analytical water-streak normal perturbation for crisp sunlight & sky reflections
        float eps = 0.012;
        float cX = wfCascadeField(vec2(xShifted + eps, vUv.y), tShift);
        float cY = wfCascadeField(vec2(xShifted, vUv.y + eps), tShift);
        vec3 baseN = normalize(vWorldNormal);
        vec3 waterN = normalize(baseN + vec3((cascade - cX) * 5.5, (cascade - cY) * 2.6, 0.25));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDirection);
        float NdotL = clamp(dot(waterN, L), 0.0, 1.0);
        float fresnel = pow(1.0 - max(dot(waterN, V), 0.0), 3.4);

        // Two natural rock-ledge splash bursts matching the stepped cliff spillway (vUv.y ~ 0.64 and ~ 0.30)
        float shelf1 = exp(-pow((vUv.y - 0.64) * 12.0, 2.0));
        float shelf2 = exp(-pow((vUv.y - 0.30) * 11.0, 2.0));
        float shelfBurst = (shelf1 + shelf2) * (0.48 + 0.52 * fineStreak);

        // Braided water cores separated by dark rock glints (2 distinct braided channels)
        float braid1 = exp(-pow((xShifted - 0.34) * 5.2, 2.0));
        float braid2 = exp(-pow((xShifted - 0.64) * 5.2, 2.0));
        float braidDensity = clamp(0.44 + (braid1 + braid2) * 0.66, 0.38, 1.15);

        // Organic feathered edges (fully dissolved well before vUv.x = 0 or 1 so zero straight plane cuts show)
        float edgeJitter = (cascade - 0.5) * 0.30 + (fineStreak - 0.5) * 0.12;
        float edgeDist = abs(vUv.x - 0.5) * 2.0 + edgeJitter;
        float edgeFade = 1.0 - smoothstep(0.32, 0.86, edgeDist);
        float topFade = smoothstep(1.0, 0.88 + 0.06 * cascade, vUv.y);
        float bottomFade = smoothstep(0.0, 0.11 + 0.05 * fineStreak, vUv.y);
        float crestFoam = smoothstep(0.84, 0.98, vUv.y);
        float plungeSplash = 1.0 - smoothstep(0.0, 0.16, vUv.y);

        // Deep glacier-teal water core contrasting against bright sunlit aerated whitewater foam
        vec3 tealShadow = vec3(0.03, 0.20, 0.27);
        vec3 tealLit = vec3(0.11, 0.42, 0.49);
        vec3 skyWater = mix(tealShadow, tealLit, 0.30 + 0.70 * NdotL);
        skyWater += vec3(0.32, 0.52, 0.64) * fresnel * 0.52;

        vec3 foamShadow = vec3(0.58, 0.72, 0.78);
        vec3 foamLit = vec3(0.95, 0.99, 1.00);
        vec3 whiteFoam = mix(foamShadow, foamLit, 0.40 + 0.60 * NdotL);

        float foamDriver = cascade * braidDensity + crestFoam * 0.42 + plungeSplash * 0.54 + shelfBurst * 0.58;
        float foamMask = smoothstep(0.52 - uLayerMode * 0.05, 0.90, foamDriver);
        vec3 col = mix(skyWater, whiteFoam, foamMask);

        float sunRim = clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0);
        float sparkle = pow(fineStreak, 4.4) * (0.55 + 0.65 * NdotL + 0.35 * sunRim);
        col += vec3(1.10, 0.96, 0.76) * sparkle * 0.72;

        float ribbonGap = mix(0.22, 1.0, smoothstep(0.28, 0.78, cascade * braidDensity + shelfBurst * 0.4));
        float veilFocus = uLayerMode > 0.5
          ? clamp(0.32 + shelfBurst * 0.72 + plungeSplash * 0.85, 0.22, 1.0) * 0.26
          : 0.90;
        float alpha = clamp(
          (0.30 + 0.62 * foamMask) * edgeFade * ribbonGap * (0.28 + 0.72 * topFade) * bottomFade * veilFocus,
          0.0,
          uLayerMode > 0.5 ? 0.28 : 0.84
        );
        if (alpha < 0.015) discard;

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true
  });
}

/**
 * Turbulent plunge-pool foam & boiling spray mist surface at the waterfall impact basin.
 */
export function createWaterfallPlungeFoamMaterial(customUniforms?: Partial<{
  mistColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 },
      uMistColor: {
        value: customUniforms?.mistColor instanceof THREE.Color
          ? customUniforms.mistColor
          : new THREE.Color(customUniforms?.mistColor ?? '#eef6f8')
      }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uBassEnergy;
      uniform vec3 uMistColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float pfHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 31.17);
        return fract(p.x * p.y);
      }

      float pfNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(pfHash(i), pfHash(i + vec2(1.0, 0.0)), u.x),
          mix(pfHash(i + vec2(0.0, 1.0)), pfHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        if (r > 0.98) discard;

        float angle = atan(centered.y, centered.x);
        float churnSpeed = 1.0 + uBassEnergy * 0.35;
        vec2 radialUv = vec2(cos(angle) * 2.2, sin(angle) * 2.2) * (0.4 + r * 1.4);
        float radialFlow = pfNoise(radialUv * 2.4 - vec2(cos(angle), sin(angle)) * uTime * 1.35 * churnSpeed) * 0.50
                         + pfNoise(vUv * 7.5 + vec2(0.0, -uTime * 1.65 * churnSpeed)) * 0.32
                         + pfNoise(vUv * 15.0 + vec2(sin(angle), -uTime * 2.6 * churnSpeed)) * 0.18;

        // Concentric outward boiling splash concentrated right under the cascade impact (no Dalmatian polka-dots)
        float rWarped = r + (radialFlow - 0.5) * 0.28;
        float outerFeather = 1.0 - smoothstep(0.22, 0.72, rWarped);
        float coreFoam = exp(-rWarped * rWarped * 7.5);
        float foamDensity = clamp(coreFoam * 0.90 + outerFeather * smoothstep(0.38, 0.80, radialFlow) * 0.45, 0.0, 0.95);
        float alpha = clamp(foamDensity * outerFeather, 0.0, 0.84);
        if (alpha < 0.015) discard;

        vec3 aeratedAqua = vec3(0.08, 0.36, 0.44);
        vec3 col = mix(aeratedAqua, uMistColor, smoothstep(0.24, 0.76, coreFoam + radialFlow * 0.36));
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
    fog: true
  });
}

/**
 * Rising animated waterfall mist & spray particle shader (`THREE.Points` with `aParticleData`).
 */
export function createWaterfallMistParticlesMaterial(customUniforms?: Partial<{
  mistColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 },
      uMistColor: {
        value: customUniforms?.mistColor instanceof THREE.Color
          ? customUniforms.mistColor
          : new THREE.Color(customUniforms?.mistColor ?? '#e2f1f5')
      }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uBassEnergy;
      attribute vec4 aParticleData;
      varying float vAlpha;
      varying float vSeed;

      void main() {
        vSeed = aParticleData.x;
        float life = fract(aParticleData.x + uTime * aParticleData.y * (1.0 + uBassEnergy * 0.25));
        vec3 p = position;
        p.x += aParticleData.z * life + sin(uTime * 0.85 + aParticleData.x * 12.0) * 0.35 * life;
        p.y += life * 6.8;
        p.z += aParticleData.w * life + cos(uTime * 0.7 + aParticleData.x * 9.0) * 0.30 * life;

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float sizeScale = (14.0 + life * 32.0) * (1.0 + uBassEnergy * 0.18);
        float camDist = max(-mvPosition.z, 2.5);
        gl_PointSize = clamp(sizeScale * 8.5 / camDist, 4.0, 58.0);

        float distSoft = smoothstep(2.5, 9.5, camDist);
        float fadeIn = smoothstep(0.0, 0.22, life);
        float fadeOut = 1.0 - smoothstep(0.42, 1.0, life);
        vAlpha = fadeIn * fadeOut * distSoft * 0.22;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uMistColor;
      varying float vAlpha;
      varying float vSeed;

      float mpHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float mpNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mpHash(i), mpHash(i + vec2(1.0, 0.0)), u.x),
          mix(mpHash(i + vec2(0.0, 1.0)), mpHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float ang = vSeed * 6.283185;
        float c = cos(ang);
        float s = sin(ang);
        vec2 rd = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
        float r = length(d) * 2.0;
        if (r > 1.0) discard;

        float wisp = mpNoise(rd * 4.5 + vec2(vSeed * 11.3, vSeed * 5.7)) * 0.65
                   + mpNoise(rd * 9.2 - vec2(vSeed * 4.1, vSeed * 8.9)) * 0.35;
        float soft = pow(1.0 - r, 2.2) * smoothstep(0.22, 0.78, wisp);
        float alpha = soft * vAlpha;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uMistColor, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: true
  });
}

export function createSunbeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uIntensity: { value: 1.0 },
      uBassEnergy: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float camDist = length(cameraPosition - vWorldPos);

        // Soft volumetric crepuscular light shafts slanting through the canopy (smooth edge falloff, zero top-down seams)
        float facing = pow(abs(dot(N, V)), 2.25);
        float vertFade = smoothstep(0.0, 0.28, vUv.y) * exp(-vUv.y * 1.45) * 1.55;
        float ray1 = 0.62 + 0.38 * sin(vUv.x * 6.283185 + uTime * 0.20 + vWorldPos.x * 0.16);
        float ray2 = 0.68 + 0.32 * cos(vUv.x * 12.56637 - uTime * 0.30 + vWorldPos.z * 0.20);
        float ray3 = 0.78 + 0.22 * sin(vUv.x * 18.84955 + uTime * 0.15);
        float rays = clamp(ray1 * ray2 * ray3, 0.0, 1.0);

        float nearFade = smoothstep(4.5, 13.0, camDist);
        float distFade = (1.0 - smoothstep(30.0, 145.0, camDist));
        float topDownFade = (1.0 - smoothstep(0.18, 0.58, abs(V.y)));

        float alpha = facing * vertFade * rays * nearFade * distFade * topDownFade * 0.165 * uIntensity * (1.0 + uBassEnergy * 0.22);
        if (alpha < 0.001) discard;

        vec3 beamCol = vec3(1.18, 0.94, 0.56);
        gl_FragColor = vec4(beamCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

export function createBirdFlockMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vWingPos;

      void main() {
        vec3 p = position;
        float wingSpan = abs(p.x);
        vWingPos = wingSpan;

        #ifdef USE_INSTANCING
        vec3 basePos = instanceMatrix[3].xyz;
        float phase = basePos.x * 0.17 + basePos.z * 0.23;
        #else
        float phase = 0.0;
        #endif

        float glideCycle = sin(uTime * 0.42 + phase);
        float flapActive = smoothstep(0.15, 0.80, glideCycle);
        float wingBeat = sin(uTime * 7.2 + phase * 3.1) * flapActive;
        p.y += wingSpan * (wingBeat * 0.34 + 0.12);

        vec4 localPos = vec4(p, 1.0);
        #ifdef USE_INSTANCING
        vec4 worldPos = instanceMatrix * localPos;
        vec3 worldNormal = (instanceMatrix * vec4(normal, 0.0)).xyz;
        #else
        vec4 worldPos = modelMatrix * localPos;
        vec3 worldNormal = (modelMatrix * vec4(normal, 0.0)).xyz;
        #endif

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(worldNormal);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vWingPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotL = abs(dot(N, L)) * 0.55 + 0.45;
        float sunRim = pow(1.0 - abs(dot(N, V)), 2.0) * clamp(dot(L, -V) * 0.5 + 0.5, 0.0, 1.0);

        vec3 bodyCol = vec3(0.042, 0.048, 0.062);
        vec3 wingTipCol = vec3(0.155, 0.145, 0.132);
        vec3 col = mix(bodyCol, wingTipCol, clamp(vWingPos * 0.9, 0.0, 1.0)) * NdotL;
        col += vec3(0.52, 0.38, 0.22) * sunRim * 0.35;

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    side: THREE.DoubleSide,
    fog: true
  });
}

export function createValleyMistMaterial(customUniforms?: Partial<{
  mistColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uIntensity: { value: 1.0 },
      uMistColor: {
        value: customUniforms?.mistColor instanceof THREE.Color
          ? customUniforms.mistColor
          : new THREE.Color(customUniforms?.mistColor ?? '#72a4b4')
      }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uMistColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float mHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 31.17);
        return fract(p.x * p.y);
      }

      float mNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mHash(i), mHash(i + vec2(1.0, 0.0)), u.x),
          mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 uv = vUv;
        float drift = uTime * 0.036;
        float rise = uTime * 0.042;
        float n = mNoise(uv * 3.4 + vec2(drift, -rise)) * 0.56
                + mNoise(uv * 7.2 - vec2(drift * 0.75, rise * 0.85)) * 0.30
                + mNoise(uv * 14.0 + vec2(0.0, -rise * 1.2)) * 0.14;

        vec2 centered = (uv - 0.5) * 2.0;
        float r = length(centered);
        if (r > 1.0) discard;
        float radialFade = exp(-r * r * 3.2) * (1.0 - smoothstep(0.42, 0.98, r));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float isHoriz = smoothstep(0.55, 0.80, abs(N.y));
        float vertViewFade = smoothstep(0.22, 0.65, abs(dot(N, V))) * (1.0 - smoothstep(0.42, 0.76, abs(V.y)));
        float topDownSoften = mix(1.0, 0.42, smoothstep(0.52, 0.88, abs(V.y)));
        float viewFade = mix(vertViewFade, topDownSoften, isHoriz);

        float alpha = smoothstep(0.26, 0.82, n) * radialFade * viewFade * 0.25 * uIntensity;
        if (alpha < 0.004) discard;

        gl_FragColor = vec4(uMistColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/**
 * Drifting animated low-lying stream fog ribbon shader hugging the mountain brook & mossy banks
 * with downstream flow, golden-hour Mie forward scatter, and soft feathered edges.
 */
export function createStreamFogRibbonMaterial(customUniforms?: Partial<{
  mistColor: string | THREE.Color;
  sunDirection: [number, number, number] | THREE.Vector3;
}>): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uIntensity: { value: 1.0 },
      uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
      uMistColor: {
        value: customUniforms?.mistColor instanceof THREE.Color
          ? customUniforms.mistColor
          : new THREE.Color(customUniforms?.mistColor ?? '#74a8b8')
      }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 p = position;
        float edgeNorm = abs(uv.x - 0.5) * 2.0;
        p.y += sin(p.z * 0.14 - uTime * 0.55 + p.x * 0.25) * 0.14 * (1.0 - edgeNorm * 0.5);
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uSunDirection;
      uniform vec3 uMistColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float sfHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 31.17);
        return fract(p.x * p.y);
      }

      float sfNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(sfHash(i), sfHash(i + vec2(1.0, 0.0)), u.x),
          mix(sfHash(i + vec2(0.0, 1.0)), sfHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float sfFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * sfNoise(p);
          p = p * 2.04 + vec2(9.1, 5.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 flowA = vec2(vWorldPos.x * 0.16 + sin(uTime * 0.12) * 0.4, vWorldPos.z * 0.09 - uTime * 0.24);
        vec2 flowB = vec2(vWorldPos.x * 0.34 - uTime * 0.06, vWorldPos.z * 0.19 - uTime * 0.36);
        float wisp = sfFbm(flowA) * 0.62 + sfFbm(flowB) * 0.38;

        float acrossFade = 1.0 - smoothstep(0.08, 0.92, abs(vUv.x - 0.5) * 2.0);
        float lengthFade = smoothstep(0.0, 0.20, vUv.y) * (1.0 - smoothstep(0.80, 1.0, vUv.y));
        float camDist = length(cameraPosition - vWorldPos);
        float nearFade = smoothstep(3.2, 9.5, camDist);

        vec3 V = normalize(vWorldPos - cameraPosition);
        float topDownSoften = mix(1.0, 0.40, smoothstep(0.54, 0.88, abs(V.y)));
        float alpha = smoothstep(0.32, 0.82, wisp) * acrossFade * lengthFade * nearFade * topDownSoften * 0.26 * uIntensity;
        if (alpha < 0.004) discard;

        float sunForward = pow(max(dot(V, normalize(uSunDirection)), 0.0), 3.2);
        vec3 col = mix(uMistColor, vec3(0.96, 0.90, 0.76), sunForward * 0.42);

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true
  });
}

/**
 * Instanced Wild Forest Blossoms material with synchronized wind sway, vertex color stems/petals,
 * and gentle golden-hour petal translucency.
 */
export function createWildflowerMaterial(customUniforms?: Partial<{
  windSpeed: number;
  windStrength: number;
  sunDirection: [number, number, number] | THREE.Vector3;
  fadeStart: number;
  fadeEnd: number;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: customUniforms?.windSpeed ?? 1.8 },
    uWindStrength: { value: customUniforms?.windStrength ?? 0.55 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
    uFadeStart: { value: customUniforms?.fadeStart ?? 0.0 },
    uFadeEnd: { value: customUniforms?.fadeEnd ?? 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uWindSpeed;
      uniform float uWindStrength;
      uniform float uFadeStart;
      uniform float uFadeEnd;
      attribute float aPetalMask;

      varying vec3 vColor;
      varying float vPetalMask;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        #ifdef USE_COLOR
          vColor = color;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(vec3(1.0), instanceColor, aPetalMask);
        #endif
        vPetalMask = aPetalMask;

        vec4 localPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          vec3 basePos = instanceMatrix[3].xyz;
        #else
          vec3 basePos = modelMatrix[3].xyz;
        #endif

        float distScale = 1.0;
        if (uFadeEnd > 0.0) {
          float camDist = length(basePos.xz - cameraPosition.xz);
          distScale = 1.0 - smoothstep(uFadeStart, uFadeEnd, camDist);
          localPos.xyz *= distScale;
        }

        #ifdef USE_INSTANCING
          vec4 worldPos = instanceMatrix * localPos;
          vec3 worldNormal = (instanceMatrix * vec4(normal, 0.0)).xyz;
        #else
          vec4 worldPos = modelMatrix * localPos;
          vec3 worldNormal = (modelMatrix * vec4(normal, 0.0)).xyz;
        #endif

        float hFlex = clamp(position.y / 0.42, 0.0, 1.0);
        hFlex *= hFlex;
        float sway = sin(uTime * (uWindSpeed * 1.15) + basePos.x * 0.35 + basePos.z * 0.28) * 0.14 * uWindStrength * hFlex * distScale;
        float crossSway = cos(uTime * (uWindSpeed * 1.65) + basePos.z * 0.42) * 0.09 * uWindStrength * hFlex * distScale;
        worldPos.x += sway;
        worldPos.z += crossSway;
        worldPos.y -= (sway * sway + crossSway * crossSway) * 0.35;

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(worldNormal);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;
      varying vec3 vColor;
      varying float vPetalMask;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotL = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);
        float sss = pow(clamp(dot(V, -L), 0.0, 1.0), 2.0) * vPetalMask;
        vec3 col = vColor * (0.55 + 0.65 * NdotL) + vColor * sss * 0.48;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    side: THREE.DoubleSide,
    vertexColors: true,
    fog: true
  });
}

/**
 * Sleek iridescent Brook Trout material with subtle body/tail swim oscillation.
 */
export function createTroutMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        #ifdef USE_COLOR
          vColor = color;
        #else
          vColor = vec3(0.45, 0.55, 0.58);
        #endif
        vec3 p = position;
        float tailT = clamp((-p.z + 0.22) / 0.48, 0.0, 1.0);
        p.x += sin(uTime * 14.0 - p.z * 11.0) * 0.028 * tailT * tailT;

        vec4 localPos = vec4(p, 1.0);
        #ifdef USE_INSTANCING
          vec4 worldPos = instanceMatrix * localPos;
          vec3 worldNormal = (instanceMatrix * vec4(normal, 0.0)).xyz;
        #else
          vec4 worldPos = modelMatrix * localPos;
          vec3 worldNormal = (modelMatrix * vec4(normal, 0.0)).xyz;
        #endif
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(worldNormal);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(L + V);
        float NdotL = clamp(dot(N, L) * 0.60 + 0.35, 0.0, 1.0);
        float wetSpec = pow(max(dot(N, H), 0.0), 64.0) * 0.45;
        vec3 col = vColor * (0.32 + 0.55 * NdotL) + vec3(0.96, 0.90, 0.74) * wetSpec;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    vertexColors: true,
    fog: true
  });
}

/**
 * Expanding concentric water ripple rings on the stream surface synced with jumping trout.
 */
export function createTroutRippleMaterial(): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute float aRippleAge;
      varying vec2 vUv;
      varying float vAge;

      void main() {
        vUv = uv;
        vAge = aRippleAge;
        vec4 localPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          vec4 worldPos = instanceMatrix * localPos;
        #else
          vec4 worldPos = modelMatrix * localPos;
        #endif
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying float vAge;

      void main() {
        if (vAge <= 0.001 || vAge >= 1.0) discard;
        float r = length((vUv - 0.5) * 2.0);
        if (r > 1.0) discard;

        float ringRadius = 0.14 + vAge * 0.78;
        float ring1 = exp(-pow((r - ringRadius) * 18.0, 2.0));
        float ring2 = exp(-pow((r - max(0.05, ringRadius - 0.18)) * 22.0, 2.0)) * 0.65;
        float fade = (1.0 - smoothstep(0.32, 1.0, vAge)) * smoothstep(0.0, 0.10, vAge);
        float alpha = (ring1 + ring2) * fade * 0.28;
        if (alpha < 0.01) discard;

        vec3 col = vec3(0.76, 0.86, 0.88);
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true
  });
}

/**
 * Dual-mode softly drifting forest fireflies (chartreuse-amber pulse) & sunlit golden pollen motes.
 */
export function createForestMotesMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 },
      uTrebleEnergy: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uTrebleEnergy;
      attribute float aPhase;
      attribute float aKind;
      varying float vGlow;
      varying float vKind;

      void main() {
        vKind = aKind;
        vec3 p = position;
        float speed = mix(0.45, 0.78, aKind);
        p.x += sin(uTime * speed + aPhase) * (0.95 + aKind * 0.55);
        p.y += sin(uTime * (speed * 1.45) + aPhase * 1.4) * (0.38 + aKind * 0.25);
        p.z += cos(uTime * (speed * 0.9) + aPhase * 1.2) * (0.95 + aKind * 0.55);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float basePt = mix(22.0, 32.0, aKind) * (1.0 + uTrebleEnergy * 0.35 + uBassEnergy * 0.15);
        gl_PointSize = clamp(basePt / max(-mvPosition.z, 1.0), 2.0, 8.5);
        float pulse = aKind > 0.5
          ? pow(0.5 + 0.5 * sin(uTime * 2.4 + aPhase * 2.3), 1.8)
          : 0.55 + 0.45 * sin(uTime * 1.3 + aPhase * 1.7);
        vGlow = pulse * (1.0 + uTrebleEnergy * 0.45);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vGlow;
      varying float vKind;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float core = (1.0 - smoothstep(0.04, 0.5, d));
        float a = core * core * vGlow;
        vec3 pollenCol = vec3(1.12, 0.94, 0.52);
        vec3 fireflyCol = vec3(0.88, 1.18, 0.36);
        vec3 col = mix(pollenCol, fireflyCol, vKind);
        gl_FragColor = vec4(col, a * 0.88);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}
