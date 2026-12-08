import * as THREE from 'three';
import { PbrTextureSet } from '../textures/pbrTextures';

function resolveSunDir(sunDirection?: [number, number, number] | THREE.Vector3): THREE.Vector3 {
  if (sunDirection instanceof THREE.Vector3) {
    return sunDirection.clone().normalize();
  }
  if (Array.isArray(sunDirection)) {
    return new THREE.Vector3(sunDirection[0], sunDirection[1], sunDirection[2]).normalize();
  }
  return new THREE.Vector3(38, 44, -90).normalize();
}

function toColor(val: string | THREE.Color | undefined, fallback: string): THREE.Color {
  if (val instanceof THREE.Color) return val.clone();
  return new THREE.Color(val ?? fallback);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0;
}

function smoothstepJS(e0: number, e1: number, x: number): number {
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

  const n00 = hash2i(px0, py0, seed);
  const n10 = hash2i(px1, py0, seed);
  const n01 = hash2i(px0, py1, seed);
  const n11 = hash2i(px1, py1, seed);

  return lerp(lerp(n00, n10, sx), lerp(n01, n11, sx), sy);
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

function getSafeAnisotropy(renderer?: THREE.WebGLRenderer): number {
  if (!renderer) return 4;
  try {
    const cap = (renderer as unknown as { capabilities?: { getMaxAnisotropy?: () => number } }).capabilities;
    if (cap && typeof cap.getMaxAnisotropy === 'function') {
      return Math.min(8, Math.max(1, cap.getMaxAnisotropy()));
    }
  } catch {
    // Safe fallback for mock renderers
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
      // Safe fallback for headless mock renderers
    }
  }
}

function finalizeDataTexture(
  data: Uint8Array,
  size: number,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  renderer?: THREE.WebGLRenderer
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  initTextureSafe(renderer, tex);
  return tex;
}

function buildSobelNormalTexture(
  heightfield: Float32Array,
  size: number,
  strength: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  renderer?: THREE.WebGLRenderer
): THREE.DataTexture {
  const normalData = new Uint8Array(size * size * 4);
  const mask = size - 1;
  const isPow2 = (size & mask) === 0;

  const sampleH = (x: number, y: number): number => {
    const wx = isPow2 ? x & mask : ((x % size) + size) % size;
    const wy = isPow2 ? y & mask : ((y % size) + size) % size;
    return heightfield[wy * size + wx];
  };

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

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      normalData[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      normalData[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      normalData[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      normalData[idx + 3] = 255;
    }
  }

  return finalizeDataTexture(normalData, size, false, repeatX, repeatY, anisotropy, renderer);
}

function buildGrayscaleTexture(
  values: Float32Array,
  size: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  renderer?: THREE.WebGLRenderer
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const b = clampByte(values[i] * 255);
    const idx = i * 4;
    data[idx] = b;
    data[idx + 1] = b;
    data[idx + 2] = b;
    data[idx + 3] = 255;
  }
  return finalizeDataTexture(data, size, false, repeatX, repeatY, anisotropy, renderer);
}

/**
 * Generates a sharpened veined Carrara / Ivory marble PBR texture set (`map`, `normalMap`, `roughnessMap`, `aoMap`)
 * with crisp high-frequency calcite grain, sharp mineral fractures, and fine architectural mortar seams.
 * Seamlessly tileable across columns, entablature, dome ribs, balustrades, pool coping, and sanctuary courtyards.
 */
export function createCarraraMarblePbrTextures(
  renderer?: THREE.WebGLRenderer,
  options?: { size?: number; seed?: number; repeatX?: number; repeatY?: number; mortarGrid?: number }
): PbrTextureSet {
  const size = options?.size ?? 512;
  const seed = options?.seed ?? 7721;
  const repeatX = options?.repeatX ?? 1;
  const repeatY = options?.repeatY ?? 1;
  const mortarGrid = options?.mortarGrid ?? 4;
  const anisotropy = getSafeAnisotropy(renderer);

  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      // Multi-scale domain-warped Carrara mineral flow with sharp crystalline fractures
      const warpX = tileFbm(u, v, 4, 4, seed + 17) - 0.5;
      const warpY = tileFbm(u, v, 4, 4, seed + 53) - 0.5;
      const fineWarp = tileFbm(u, v, 16, 3, seed + 89) - 0.5;
      const uW = (u + warpX * 0.22 + fineWarp * 0.04 + 1.0) % 1.0;
      const vW = (v + warpY * 0.22 - fineWarp * 0.04 + 1.0) % 1.0;

      const cloud = tileFbm(uW, vW, 4, 4, seed + 109);
      const fineCrystal = tileFbm(u, v, 24, 3, seed + 223);
      const microGrain = tileNoise(u, v, 96, seed + 347);
      const ultraGrain = tileNoise(u, v, 192, seed + 461);

      // Sharp integer-periodic mineral veins + crisp secondary calcite hairline fractures
      const phase1 = (u * 2.0 + v * 1.0) * Math.PI * 2.0 + warpX * 7.8 + cloud * 4.2 + fineWarp * 1.6;
      const primaryVein = Math.pow(Math.max(0.0, 1.0 - Math.abs(Math.sin(phase1))), 7.5);

      const phase2 = (u * 2.0 - v * 3.0) * Math.PI * 2.0 + warpY * 6.4 + fineCrystal * 3.4;
      const secondaryVein = Math.pow(Math.max(0.0, 1.0 - Math.abs(Math.sin(phase2))), 10.5);

      const hairlinePhase = (u * 5.0 + v * 4.0) * Math.PI * 2.0 + fineWarp * 8.5;
      const hairlineVein = Math.pow(Math.max(0.0, 1.0 - Math.abs(Math.sin(hairlinePhase))), 18.0);

      const goldPhase = (u * 3.0 + v * 2.0) * Math.PI * 2.0 + warpX * 5.2 - warpY * 4.1;
      const goldThread = Math.pow(Math.max(0.0, 1.0 - Math.abs(Math.sin(goldPhase))), 18.0);

      // Crisp running-bond architectural Carrara marble block mortar seams (subtle bevels)
      const tileRow = Math.floor(v * mortarGrid);
      const uShifted = (u * mortarGrid * 0.5 + (tileRow % 2) * 0.5) % 1.0;
      const vBlock = (v * mortarGrid) % 1.0;
      const edgeU = Math.min(uShifted, 1.0 - uShifted);
      const edgeV = Math.min(vBlock, 1.0 - vBlock);
      const distSeam = Math.min(edgeU * 2.0, edgeV);
      const seamGroove = mortarGrid > 0 ? 1.0 - smoothstepJS(0.008, 0.032, distSeam) : 0.0;
      const seamBevel = mortarGrid > 0 ? 1.0 - smoothstepJS(0.020, 0.068, distSeam) : 0.0;

      // Subtle per-block tone variation so tiled marble reads as real cut stonework
      const blockCol = Math.floor(((u * mortarGrid * 0.5 + (tileRow % 2) * 0.5) % (mortarGrid * 0.5)) + 0.001);
      const blockVar = (hash2i(blockCol, tileRow % mortarGrid, seed + 503) - 0.5) * 0.055;

      // Honed ivory-travertine Carrara stone calibrated strictly below AgX/bloom blowout threshold
      const mineralShade = 0.91 + blockVar + (cloud - 0.5) * 0.09 + (fineCrystal - 0.5) * 0.08 + (microGrain - 0.5) * 0.05;
      let r = 196 * mineralShade;
      let g = 191 * mineralShade;
      let b = 183 * mineralShade;

      // Crisp slate-taupe primary & hairline Carrara mineral veins
      const veinStrength = clamp01(primaryVein * 0.78 + secondaryVein * 0.56 + hairlineVein * 0.45);
      r = lerp(r, 94, veinStrength * 0.74);
      g = lerp(g, 99, veinStrength * 0.72);
      b = lerp(b, 112, veinStrength * 0.66);

      // Rich warm golden mineral inclusions (Calacatta Gold accent)
      r = lerp(r, 188, goldThread * 0.78);
      g = lerp(g, 142, goldThread * 0.70);
      b = lerp(b, 56, goldThread * 0.78);

      // Recessed dusty mortar seam
      r = lerp(r, 118, seamGroove * 0.78);
      g = lerp(g, 114, seamGroove * 0.78);
      b = lerp(b, 108, seamGroove * 0.78);

      const pIdx = y * size + x;
      const cIdx = pIdx * 4;
      albedo[cIdx] = clampByte(r);
      albedo[cIdx + 1] = clampByte(g);
      albedo[cIdx + 2] = clampByte(b);
      albedo[cIdx + 3] = 255;

      // Crisp mineral & bevel mortar relief for sharp close-up Sobel normals
      const h = clamp01(
        0.74 +
          (fineCrystal - 0.5) * 0.14 +
          (microGrain - 0.5) * 0.08 +
          (ultraGrain - 0.5) * 0.05 -
          veinStrength * 0.22 -
          goldThread * 0.08 -
          seamBevel * 0.18 -
          seamGroove * 0.38
      );
      height[pIdx] = h;
      rough[pIdx] = clamp01(
        0.44 +
          veinStrength * 0.22 +
          (1.0 - fineCrystal) * 0.14 +
          (1.0 - microGrain) * 0.06 -
          goldThread * 0.18 +
          seamGroove * 0.38
      );
      ao[pIdx] = clamp01(0.84 + 0.16 * h - veinStrength * 0.14 - seamGroove * 0.36);
    }
  }

  return {
    map: finalizeDataTexture(albedo, size, true, repeatX, repeatY, anisotropy, renderer),
    normalMap: buildSobelNormalTexture(height, size, 2.85, repeatX, repeatY, anisotropy, renderer),
    roughnessMap: buildGrayscaleTexture(rough, size, repeatX, repeatY, anisotropy, renderer),
    aoMap: buildGrayscaleTexture(ao, size, repeatX, repeatY, anisotropy, renderer)
  };
}

/**
 * Generates a tileable tarnished & anisotropic brushed gilded-bronze PBR texture set
 * (`map`, `normalMap`, `roughnessMap`, `aoMap`) with average roughness ~0.22 and warm patina crevices.
 */
export function createGildedBronzePbrTextures(
  renderer?: THREE.WebGLRenderer,
  options?: { size?: number; seed?: number; repeatX?: number; repeatY?: number }
): PbrTextureSet {
  const size = options?.size ?? 512;
  const seed = options?.seed ?? 9143;
  const repeatX = options?.repeatX ?? 2;
  const repeatY = options?.repeatY ?? 2;
  const anisotropy = getSafeAnisotropy(renderer);

  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      // Anisotropic fine circumferential metal brushing along u + hammered antique patina
      const brushA = tileNoise(u * 0.25, v, 64, seed + 13);
      const brushB = tileNoise(u * 0.125, v, 192, seed + 41);
      const patina = tileFbm(u, v, 6, 4, seed + 97);
      const pits = smoothstepJS(0.68, 0.88, tileFbm(u, v, 14, 3, seed + 163));
      const grain = tileNoise(u, v, 48, seed + 229);

      const brushed = brushA * 0.55 + brushB * 0.45;
      const tarnishMask = clamp01(pits * 0.72 + (1.0 - patina) * 0.28);

      // Rich antique burnished gold-bronze -> warm darkened bronze tarnish in crevices
      let r = lerp(224, 182, (1.0 - brushed) * 0.45);
      let g = lerp(176, 134, (1.0 - brushed) * 0.50);
      let b = lerp(82, 54, (1.0 - brushed) * 0.52);

      r = lerp(r, 98, tarnishMask * 0.68);
      g = lerp(g, 72, tarnishMask * 0.68);
      b = lerp(b, 34, tarnishMask * 0.65);

      const pIdx = y * size + x;
      const cIdx = pIdx * 4;
      albedo[cIdx] = clampByte(r);
      albedo[cIdx + 1] = clampByte(g);
      albedo[cIdx + 2] = clampByte(b);
      albedo[cIdx + 3] = 255;

      const h = clamp01(0.62 + (brushed - 0.5) * 0.24 + (grain - 0.5) * 0.12 - tarnishMask * 0.34);
      height[pIdx] = h;
      // Calibrated around roughness ~0.22 (0.16 on burnished crests, 0.36 in tarnished recesses)
      rough[pIdx] = clamp01(0.17 + (1.0 - brushed) * 0.08 + tarnishMask * 0.17);
      ao[pIdx] = clamp01(0.86 + 0.14 * h - tarnishMask * 0.32);
    }
  }

  return {
    map: finalizeDataTexture(albedo, size, true, repeatX, repeatY, anisotropy, renderer),
    normalMap: buildSobelNormalTexture(height, size, 2.2, repeatX, repeatY, anisotropy, renderer),
    roughnessMap: buildGrayscaleTexture(rough, size, repeatX, repeatY, anisotropy, renderer),
    aoMap: buildGrayscaleTexture(ao, size, repeatX, repeatY, anisotropy, renderer)
  };
}

/**
 * Generates a crisp alpha-tested Mediterranean Olive / Cypress & Blossom Sprig foliage atlas
 * for sculpted garden trees, bushes, and cascading wisteria/sakura pergola vines.
 */
export function createMediterraneanFoliageAtlasTexture(
  renderer?: THREE.WebGLRenderer,
  size = 512
): THREE.Texture {
  const anisotropy = getSafeAnisotropy(renderer);

  if (typeof document === 'undefined') {
    const fallbackSize = 64;
    const data = new Uint8Array(fallbackSize * fallbackSize * 4);
    for (let y = 0; y < fallbackSize; y++) {
      for (let x = 0; x < fallbackSize; x++) {
        const dx = (x / fallbackSize - 0.5) * 2;
        const dy = (y / fallbackSize - 0.5) * 2;
        const inside = dx * dx + dy * dy < 0.72;
        const idx = (y * fallbackSize + x) * 4;
        data[idx] = 88;
        data[idx + 1] = 136;
        data[idx + 2] = 74;
        data[idx + 3] = inside ? 255 : 0;
      }
    }
    const tex = new THREE.DataTexture(data, fallbackSize, fallbackSize, THREE.RGBAFormat);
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

  const drawOliveLeaf = (cx: number, cy: number, angle: number, length: number, width: number, bright: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-width * 0.7, -length * 0.32, -width * 0.55, -length * 0.75, 0, -length);
    ctx.bezierCurveTo(width * 0.55, -length * 0.75, width * 0.7, -length * 0.32, 0, 0);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 0, 0, -length);
    grad.addColorStop(0.0, `rgb(${clampByte(54 * bright)}, ${clampByte(92 * bright)}, ${clampByte(48 * bright)})`);
    grad.addColorStop(0.6, `rgb(${clampByte(96 * bright)}, ${clampByte(138 * bright)}, ${clampByte(82 * bright)})`);
    grad.addColorStop(1.0, `rgb(${clampByte(142 * bright)}, ${clampByte(174 * bright)}, ${clampByte(122 * bright)})`);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -length * 0.08);
    ctx.lineTo(0, -length * 0.90);
    ctx.lineWidth = Math.max(1.0, width * 0.08);
    ctx.strokeStyle = 'rgba(188, 212, 166, 0.72)';
    ctx.stroke();
    ctx.restore();
  };

  // Forked woody olive twigs
  ctx.strokeStyle = '#534334';
  ctx.lineCap = 'round';
  ctx.lineWidth = size * 0.014;
  ctx.beginPath();
  ctx.moveTo(size * 0.50, size * 0.95);
  ctx.quadraticCurveTo(size * 0.48, size * 0.60, size * 0.51, size * 0.18);
  ctx.moveTo(size * 0.49, size * 0.74);
  ctx.quadraticCurveTo(size * 0.30, size * 0.60, size * 0.15, size * 0.42);
  ctx.moveTo(size * 0.50, size * 0.64);
  ctx.quadraticCurveTo(size * 0.70, size * 0.52, size * 0.85, size * 0.36);
  ctx.moveTo(size * 0.49, size * 0.42);
  ctx.lineTo(size * 0.28, size * 0.24);
  ctx.moveTo(size * 0.50, size * 0.38);
  ctx.lineTo(size * 0.72, size * 0.22);
  ctx.stroke();

  const leaves: Array<[number, number, number, number, number, number]> = [
    [0.50, 0.82, -0.55, 0.17, 0.055, 0.85],
    [0.50, 0.78, 0.58, 0.17, 0.055, 0.88],
    [0.34, 0.62, -1.05, 0.18, 0.058, 0.92],
    [0.24, 0.52, -0.72, 0.17, 0.055, 0.96],
    [0.16, 0.42, -1.25, 0.16, 0.052, 1.00],
    [0.66, 0.54, 1.02, 0.18, 0.058, 0.92],
    [0.76, 0.45, 0.70, 0.17, 0.055, 0.98],
    [0.84, 0.36, 1.20, 0.16, 0.052, 1.02],
    [0.49, 0.46, -0.42, 0.18, 0.056, 0.95],
    [0.51, 0.42, 0.48, 0.18, 0.056, 0.97],
    [0.34, 0.30, -0.78, 0.18, 0.056, 1.02],
    [0.28, 0.24, -0.30, 0.17, 0.052, 1.05],
    [0.66, 0.28, 0.76, 0.18, 0.056, 1.02],
    [0.72, 0.22, 0.32, 0.17, 0.052, 1.06],
    [0.51, 0.20, 0.04, 0.19, 0.058, 1.08],
    [0.44, 0.26, -0.22, 0.16, 0.050, 1.02],
    [0.58, 0.25, 0.24, 0.16, 0.050, 1.04]
  ];
  for (const [lx, ly, ang, len, wid, br] of leaves) {
    drawOliveLeaf(lx * size, ly * size, ang, len * size, wid * size, br);
  }

  // Subtle tiny ivory-cream blossom specks tucked on branch tips
  const buds: Array<[number, number]> = [[0.18, 0.40], [0.82, 0.34], [0.51, 0.14], [0.30, 0.24], [0.70, 0.22]];
  for (const [bx, by] of buds) {
    ctx.fillStyle = '#fff5dc';
    ctx.beginPath();
    ctx.arc(bx * size, by * size, size * 0.018, 0, Math.PI * 2);
    ctx.fill();
  }

  const imgData = ctx.getImageData(0, 0, size, size);
  const px = imgData.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 20) {
      px[i] = 74;
      px[i + 1] = 112;
      px[i + 2] = 66;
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
 * Generates a 512x512 lush celestial moss, clover, and meadow turf PBR texture set
 * (`map`, `normalMap`, `roughnessMap`, `aoMap`) with scattered sakura petal flecks.
 */
export function createCelestialTurfPbrTextures(
  renderer?: THREE.WebGLRenderer,
  options?: { size?: number; seed?: number; repeatX?: number; repeatY?: number }
): PbrTextureSet {
  const size = options?.size ?? 512;
  const seed = options?.seed ?? 3319;
  const repeatX = options?.repeatX ?? 1;
  const repeatY = options?.repeatY ?? 1;
  const anisotropy = getSafeAnisotropy(renderer);

  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      const macroMoss = tileFbm(u, v, 4, 4, seed + 11);
      const bladeTuft = tileFbm(u, v, 24, 3, seed + 47);
      const microGrain = tileNoise(u, v, 64, seed + 91);
      const cloverCluster = smoothstepJS(0.60, 0.80, tileFbm(u, v, 10, 3, seed + 173));
      const petalMask = smoothstepJS(0.81, 0.90, tileFbm(u, v, 14, 2, seed + 257));

      const turfH = clamp01(0.28 + bladeTuft * 0.45 + microGrain * 0.16 + cloverCluster * 0.15);

      // Rich natural botanical olive-moss shadow -> sunlit spring sage-meadow (calibrated, zero neon emerald!)
      let r = lerp(54, 94, turfH) * (0.86 + macroMoss * 0.26);
      let g = lerp(74, 118, turfH) * (0.88 + macroMoss * 0.22);
      let b = lerp(38, 56, turfH) * (0.88 + macroMoss * 0.18);

      // Soft botanical clover highlights
      r = lerp(r, 108, cloverCluster * 0.42);
      g = lerp(g, 134, cloverCluster * 0.42);
      b = lerp(b, 64, cloverCluster * 0.34);

      // Delicate fallen sakura petal flecks nestled in moss
      r = lerp(r, 238, petalMask * 0.72);
      g = lerp(g, 174, petalMask * 0.72);
      b = lerp(b, 198, petalMask * 0.72);

      const pIdx = y * size + x;
      const cIdx = pIdx * 4;
      albedo[cIdx] = clampByte(r);
      albedo[cIdx + 1] = clampByte(g);
      albedo[cIdx + 2] = clampByte(b);
      albedo[cIdx + 3] = 255;

      height[pIdx] = turfH;
      rough[pIdx] = clamp01(0.82 + (1.0 - turfH) * 0.12 - petalMask * 0.10);
      ao[pIdx] = clamp01(0.58 + 0.42 * turfH);
    }
  }

  return {
    map: finalizeDataTexture(albedo, size, true, repeatX, repeatY, anisotropy, renderer),
    normalMap: buildSobelNormalTexture(height, size, 2.2, repeatX, repeatY, anisotropy, renderer),
    roughnessMap: buildGrayscaleTexture(rough, size, repeatX, repeatY, anisotropy, renderer),
    aoMap: buildGrayscaleTexture(ao, size, repeatX, repeatY, anisotropy, renderer)
  };
}

/**
 * Generates a crisp 512x512 alpha-tested botanical cherry blossom (sakura) & spring leaf cluster atlas.
 * Uses a clean DataTexture fallback in headless Node environments where `document` is absent.
 */
export function createSakuraBlossomAtlasTexture(
  renderer?: THREE.WebGLRenderer,
  size = 512
): THREE.Texture {
  const anisotropy = getSafeAnisotropy(renderer);

  if (typeof document === 'undefined') {
    const fallbackSize = 64;
    const data = new Uint8Array(fallbackSize * fallbackSize * 4);
    for (let y = 0; y < fallbackSize; y++) {
      for (let x = 0; x < fallbackSize; x++) {
        const dx = (x / fallbackSize - 0.5) * 2;
        const dy = (y / fallbackSize - 0.5) * 2;
        const inside = dx * dx + dy * dy < 0.72;
        const idx = (y * fallbackSize + x) * 4;
        data[idx] = 248;
        data[idx + 1] = 188;
        data[idx + 2] = 212;
        data[idx + 3] = inside ? 255 : 0;
      }
    }
    const tex = new THREE.DataTexture(data, fallbackSize, fallbackSize, THREE.RGBAFormat);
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

  const drawSakuraLeaf = (cx: number, cy: number, angle: number, length: number, width: number, bright: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-width * 0.65, -length * 0.45, 0, -length);
    ctx.quadraticCurveTo(width * 0.65, -length * 0.45, 0, 0);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 0, 0, -length);
    grad.addColorStop(0.0, `rgb(${clampByte(76 * bright)}, ${clampByte(126 * bright)}, ${clampByte(56 * bright)})`);
    grad.addColorStop(0.7, `rgb(${clampByte(124 * bright)}, ${clampByte(178 * bright)}, ${clampByte(82 * bright)})`);
    grad.addColorStop(1.0, `rgb(${clampByte(154 * bright)}, ${clampByte(198 * bright)}, ${clampByte(104 * bright)})`);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -length * 0.06);
    ctx.lineTo(0, -length * 0.90);
    ctx.lineWidth = Math.max(1.1, width * 0.06);
    ctx.strokeStyle = `rgba(182, 224, 134, 0.72)`;
    ctx.stroke();
    ctx.restore();
  };

  const drawBlossom = (cx: number, cy: number, radius: number, rot: number, pinkness: number, bright: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p * Math.PI * 2) / 5);

      // Authentic notched sakura petal silhouette
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.48, -radius * 0.34, -radius * 0.54, -radius * 0.88, -radius * 0.14, -radius * 0.98);
      ctx.lineTo(0, -radius * 0.85); // characteristic sakura petal notch
      ctx.lineTo(radius * 0.14, -radius * 0.98);
      ctx.bezierCurveTo(radius * 0.54, -radius * 0.88, radius * 0.48, -radius * 0.34, 0, 0);
      ctx.closePath();

      const grad = ctx.createRadialGradient(0, -radius * 0.12, radius * 0.05, 0, -radius * 0.5, radius * 0.95);
      const innerR = clampByte(lerp(245, 226, pinkness) * bright);
      const innerG = clampByte(lerp(168, 118, pinkness) * bright);
      const innerB = clampByte(lerp(194, 152, pinkness) * bright);
      const outerR = clampByte(lerp(255, 252, pinkness) * bright);
      const outerG = clampByte(lerp(244, 212, pinkness) * bright);
      const outerB = clampByte(lerp(248, 228, pinkness) * bright);

      grad.addColorStop(0.0, `rgb(${innerR}, ${innerG}, ${innerB})`);
      grad.addColorStop(0.58, `rgb(${clampByte(lerp(innerR, outerR, 0.65))}, ${clampByte(lerp(innerG, outerG, 0.65))}, ${clampByte(lerp(innerB, outerB, 0.65))})`);
      grad.addColorStop(1.0, `rgb(${outerR}, ${outerG}, ${outerB})`);

      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = Math.max(0.8, radius * 0.025);
      ctx.strokeStyle = `rgba(210, 128, 156, 0.42)`;
      ctx.stroke();
      ctx.restore();
    }

    // Crimson corolla eye & golden anthers
    const centerGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.24);
    centerGrad.addColorStop(0.0, 'rgba(186, 46, 86, 0.95)');
    centerGrad.addColorStop(1.0, 'rgba(232, 118, 148, 0.0)');
    ctx.fillStyle = centerGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();

    for (let s = 0; s < 10; s++) {
      const sa = (s / 10) * Math.PI * 2 + 0.2;
      const sr = radius * (0.14 + (s % 2) * 0.07);
      const sx = Math.cos(sa) * sr;
      const sy = Math.sin(sa) * sr;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(sx, sy);
      ctx.lineWidth = Math.max(0.7, radius * 0.02);
      ctx.strokeStyle = 'rgba(246, 204, 154, 0.85)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.1, radius * 0.036), 0, Math.PI * 2);
      ctx.fillStyle = '#ffd468';
      ctx.fill();
    }

    ctx.restore();
  };

  // Prominent forked silver-cherry woody twigs with visible sky gaps between 3 airy blossom sub-clusters
  const drawBranchStroke = (wScale: number, col: string) => {
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.016 * wScale;
    ctx.beginPath();
    // Main ascending cherry bough stem
    ctx.moveTo(size * 0.50, size * 0.94);
    ctx.quadraticCurveTo(size * 0.48, size * 0.64, size * 0.51, size * 0.24);
    // Left sweeping lateral bough fork (leaving open sky gap between left & center clusters)
    ctx.moveTo(size * 0.49, size * 0.72);
    ctx.quadraticCurveTo(size * 0.31, size * 0.62, size * 0.16, size * 0.46);
    ctx.moveTo(size * 0.28, size * 0.58);
    ctx.lineTo(size * 0.22, size * 0.36);
    // Right sweeping lateral bough fork (leaving open sky gap between right & center clusters)
    ctx.moveTo(size * 0.50, size * 0.66);
    ctx.quadraticCurveTo(size * 0.69, size * 0.56, size * 0.84, size * 0.42);
    ctx.moveTo(size * 0.71, size * 0.53);
    ctx.lineTo(size * 0.78, size * 0.32);
    ctx.stroke();
  };
  drawBranchStroke(1.0, '#4a3032');
  drawBranchStroke(0.45, '#7c5658');

  // Tender young spring leaves tucked near the 3 distinct bough forks
  const leaves: Array<[number, number, number, number, number, number]> = [
    [0.22, 0.56, -0.92, 0.16, 0.08, 0.88],
    [0.78, 0.52, 0.88, 0.16, 0.08, 0.90],
    [0.16, 0.40, -1.18, 0.14, 0.07, 0.94],
    [0.84, 0.38, 1.12, 0.14, 0.07, 0.94],
    [0.50, 0.28, 0.08, 0.16, 0.08, 1.0]
  ];
  for (const [lx, ly, ang, len, wid, br] of leaves) {
    drawSakuraLeaf(lx * size, ly * size, ang, len * size, wid * size, br);
  }

  // Back shadowed blossoms grouped into 3 distinct airy bough clusters (left sprig, right sprig, upper crown)
  // leaving clear open sky gaps & exposed dark cherry branches at (0.36, 0.54) and (0.64, 0.52)
  const backBlossoms: Array<[number, number, number, number, number, number]> = [
    // Left sprig cluster
    [0.18, 0.52, 0.095, 0.2, 0.82, 0.86],
    [0.26, 0.38, 0.090, 1.4, 0.85, 0.88],
    // Right sprig cluster
    [0.82, 0.48, 0.095, 0.9, 0.76, 0.86],
    [0.74, 0.34, 0.090, 2.1, 0.78, 0.88],
    // Upper crown sprig cluster
    [0.44, 0.24, 0.096, 1.1, 0.72, 0.90],
    [0.58, 0.24, 0.096, 2.4, 0.70, 0.90],
    // Lower stem accent blossom
    [0.50, 0.78, 0.088, 0.5, 0.88, 0.85]
  ];
  for (const [bx, by, rad, rot, pk, br] of backBlossoms) {
    drawBlossom(bx * size, by * size, rad * size, rot, pk, br);
  }

  // Front sunlit blossoms (3 airy, separated botanical clusters with open sky gaps between them)
  const frontBlossoms: Array<[number, number, number, number, number, number]> = [
    // Left bough cluster
    [0.16, 0.44, 0.105, 0.75, 0.58, 0.99],
    [0.24, 0.46, 0.096, 2.25, 0.48, 0.98],
    [0.20, 0.34, 0.088, 1.15, 0.62, 0.97],
    // Right bough cluster
    [0.84, 0.40, 0.105, 1.35, 0.48, 0.99],
    [0.76, 0.42, 0.096, 0.55, 0.56, 0.98],
    [0.80, 0.30, 0.088, 2.05, 0.60, 0.97],
    // Top center bough cluster
    [0.50, 0.20, 0.112, 0.42, 0.38, 1.02],
    [0.42, 0.18, 0.094, 1.85, 0.52, 1.00],
    [0.58, 0.18, 0.094, 0.92, 0.44, 1.01],
    // Delicate lower fork accent
    [0.49, 0.68, 0.092, 1.65, 0.54, 0.96]
  ];
  for (const [bx, by, rad, rot, pk, br] of frontBlossoms) {
    drawBlossom(bx * size, by * size, rad * size, rot, pk, br);
  }

  // Color-bleed RGB into alpha < 20 pixels to eliminate dark mipmap borders
  const imgData = ctx.getImageData(0, 0, size, size);
  const px = imgData.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 20) {
      px[i] = 236;
      px[i + 1] = 178;
      px[i + 2] = 198;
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
 * Legacy helper retained for compatibility — delegates to 512x512 Carrara & Detail textures.
 */
export function createPearlescentMarbleTextures(renderer?: THREE.WebGLRenderer): {
  marbleMap: THREE.DataTexture;
  detailMap: THREE.DataTexture;
} {
  const set = createCarraraMarblePbrTextures(renderer, { size: 512 });
  return {
    marbleMap: set.map,
    detailMap: set.aoMap
  };
}

/**
 * 1. Luminous Golden-Rose-Azure Celestial Sky Dome with Solar Aura & Multi-Octave Cirrus
 */
export function createParadiseSkyMaterial(customUniforms?: Partial<{
  topColor: string | THREE.Color;
  bottomColor: string | THREE.Color;
  horizonColor: string | THREE.Color;
  sunDirection: [number, number, number] | THREE.Vector3;
  sunGlow: number;
  cloudSpeed: number;
  swirlSpeed: number;
}>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uTopColor: { value: toColor(customUniforms?.topColor, '#1e64c8') },
      uBottomColor: { value: toColor(customUniforms?.bottomColor, '#d495b8') },
      uHorizonColor: { value: toColor(customUniforms?.horizonColor, '#f6d4a6') },
      uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
      uSunGlow: { value: customUniforms?.sunGlow ?? 0.85 },
      uCloudSpeed: { value: customUniforms?.cloudSpeed ?? 0.45 },
      uSwirlSpeed: { value: customUniforms?.swirlSpeed ?? 0.5 },
      uBassEnergy: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = position;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDirection;
      uniform float uSunGlow;
      uniform float uCloudSpeed;
      uniform float uSwirlSpeed;
      uniform float uBassEnergy;

      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.17));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
              mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
              mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise3(p);
          p = p * 2.04 + vec3(11.3, 7.1, 17.9);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDirection);

        float h = clamp(dir.y, -0.35, 1.0);
        float upperT = smoothstep(-0.02, 0.18, h);
        float zenithT = smoothstep(0.08, 0.52, h);

        float sunCos = max(dot(dir, sunDir), 0.0);
        // Cool cerulean-lavender horizon away from sun, warm golden-apricot atmospheric glow toward sun (zero muddy tan!)
        vec3 mistyAlpineHorizon = mix(vec3(0.46, 0.58, 0.78), uHorizonColor * 0.68, 0.45);
        vec3 sunWarmHorizon = mix(mistyAlpineHorizon, vec3(0.95, 0.72, 0.46), pow(sunCos, 2.2) * 0.78);
        vec3 roseMid = mix(vec3(0.48, 0.52, 0.76), uBottomColor * 0.58, 0.55);
        vec3 azureZenith = uTopColor * 0.88;

        vec3 sky = mix(sunWarmHorizon, roseMid, upperT);
        sky = mix(sky, azureZenith, zenithT);

        // Warm golden-hour atmospheric scatter near solar azimuth
        float sunAzimuthScatter = pow(sunCos, 3.6) * (1.0 - smoothstep(-0.06, 0.50, dir.y));
        sky += vec3(0.36, 0.21, 0.08) * sunAzimuthScatter;

        // Luminous horizon cloud-mist veil (cool cerulean-pearl transitioning into warm apricot near sun)
        float horizonBand = exp(-abs(dir.y - 0.025) * 13.0);
        float hCloud = fbm3(vec3(dir.x * 5.2 + uTime * 0.008, dir.y * 12.0, dir.z * 5.2));
        vec3 pearlVeil = mix(vec3(0.62, 0.72, 0.88), vec3(0.96, 0.80, 0.60), pow(sunCos, 2.0));
        sky = mix(sky, pearlVeil, horizonBand * smoothstep(0.30, 0.78, hCloud) * 0.48);

        // Below horizon smoothly matches deep cerulean-mist cloud sea shadows (zero sandy-tan floor!)
        if (dir.y < 0.0) {
          float belowT = (1.0 - smoothstep(-0.35, 0.0, dir.y));
          vec3 cloudMistBelow = mix(vec3(0.44, 0.55, 0.74), vec3(0.76, 0.66, 0.62), pow(sunCos, 2.2) * 0.55);
          sky = mix(sunWarmHorizon, cloudMistBelow, belowT);
        }

        // "Your Name" (Kimi no Na wa) Cosmic Violet Dimensional Rift & Forked Comet Ribbon
        if (dir.y > 0.03) {
          // Diagonal sky plane coordinates sweeping dramatically across the upper-front sky (z < 0)
          float riftCoord = dir.x * 0.62 + dir.y * 1.15 - 0.34;
          float riftWarp = (fbm3(dir * 5.6 + vec3(uTime * 0.02, -uTime * 0.012, 0.0)) - 0.5) * 0.11;
          float riftDist = abs(riftCoord + riftWarp);
          float riftSpan = (1.0 - smoothstep(-0.45, 0.25, dir.z)) * smoothstep(0.05, 0.22, dir.y) * (1.0 - smoothstep(0.42, 0.95, dir.y));

          // Wide luminous amethyst-violet nebula aura around the dimensional tear
          float violetNebula = exp(-riftDist * 6.8) * riftSpan;
          // Razor-sharp glowing magenta-cyan core fissure
          float riftCore = exp(-riftDist * 38.0) * riftSpan;
          float crackNoise = fbm3(dir * 20.0 + vec3(uTime * 0.05, uTime * 0.03, -uTime * 0.02));
          float riftShimmer = 0.76 + 0.24 * sin(uTime * 2.2 + crackNoise * 12.0);

          // Secondary forked comet split tail (Makoto Shinkai Tiamat signature split!)
          float forkCoord = dir.x * 0.78 + dir.y * 0.88 - 0.26;
          float forkDist = abs(forkCoord + riftWarp * 0.65);
          float forkMask = exp(-forkDist * 28.0) * smoothstep(0.08, 0.30, dir.y) * (1.0 - smoothstep(-0.40, 0.25, dir.x)) * riftSpan;

          // Radiant comet nucleus star right along the violet rift
          vec3 cometDir = normalize(vec3(0.10, 0.30, -0.94));
          float cometAng = acos(clamp(dot(dir, cometDir), -1.0, 1.0));
          float cometCore = exp(-cometAng * cometAng * 3200.0) * 1.95;
          float cometHalo = exp(-cometAng * 20.0) * 0.65;

          sky += vec3(0.46, 0.16, 0.85) * violetNebula * 0.78;
          sky += vec3(0.92, 0.44, 0.98) * riftCore * 0.95 * riftShimmer;
          sky += vec3(0.44, 0.88, 1.0) * (riftCore * 0.58 + forkMask * 0.78) * riftShimmer;
          sky += vec3(0.96, 0.84, 1.0) * cometCore + vec3(0.72, 0.42, 1.0) * cometHalo;

          // Crisp twinkling celestial stars sparkling across upper sky & clustered near the violet rift
          vec3 starCell = floor(dir * 165.0);
          vec3 starFrac = fract(dir * 165.0) - 0.5;
          float starSeed = hash31(starCell);
          float starDensity = mix(0.986, 0.968, clamp(violetNebula * 1.6, 0.0, 1.0));
          if (starSeed > starDensity) {
            float dStar = length(starFrac);
            float twinkle = 0.52 + 0.48 * sin(uTime * (2.6 + fract(starSeed * 37.0) * 4.2) + starSeed * 62.8);
            float starVis = (1.0 - smoothstep(0.01, 0.16, dStar)) * smoothstep(0.10, 0.36, dir.y);
            vec3 starCol = mix(vec3(0.82, 0.92, 1.0), vec3(1.0, 0.88, 0.98), fract(starSeed * 19.0));
            sky += starCol * starVis * twinkle * (0.95 + violetNebula * 1.2);
          }
        }

        // High-altitude iridescent pearl cirrus ribbons in 3D sphere coords (100% seam-free)
        if (dir.y > 0.02) {
          float drift = uTime * 0.018 * max(uCloudSpeed, 0.05);
          vec3 cCoord = dir * 3.6 + vec3(drift, -drift * 0.25, drift * 0.6);
          float wispA = fbm3(cCoord);
          float wispB = fbm3(cCoord * 2.35 - vec3(drift * 0.6, 0.0, drift * 0.4));
          float cirrus = smoothstep(0.48, 0.82, wispA * 0.62 + wispB * 0.38);
          float altFade = smoothstep(0.02, 0.20, dir.y) * (1.0 - smoothstep(0.52, 0.99, dir.y));
          vec3 cirrusCol = mix(vec3(0.56, 0.56, 0.66), vec3(0.84, 0.70, 0.54), pow(sunCos, 2.0));
          sky = mix(sky, cirrusCol, cirrus * altFade * 0.42);
        }

        // Radial solar tangent frame for delicate sky god-ray streaks
        vec3 worldUp = abs(sunDir.y) > 0.98 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        vec3 sunRight = normalize(cross(worldUp, sunDir));
        vec3 sunUp = cross(sunDir, sunRight);
        vec2 sunPlane = vec2(dot(dir, sunRight), dot(dir, sunUp));
        float rayAngle = atan(sunPlane.y, sunPlane.x);

        float rayWave1 = sin(rayAngle * 14.0 + uTime * 0.18 * uSwirlSpeed) * 0.5 + 0.5;
        float rayWave2 = sin(rayAngle * 23.0 - uTime * 0.14 * uSwirlSpeed + 1.4) * 0.5 + 0.5;
        float rayNoise = fbm3(vec3(sunPlane * 4.5, uTime * 0.04));
        float skyRays = pow(rayWave1 * 0.55 + rayWave2 * 0.45, 2.4) * (0.55 + 0.45 * rayNoise) * exp(- acos(clamp(sunCos, 0.0, 1.0)) * 5.2);

        float sunAngle = acos(clamp(dot(dir, sunDir), -1.0, 1.0));
        // 22-degree atmospheric ice-crystal halo + subtle horizontal parhelia sundogs
        float halo22 = exp(-pow((sunAngle - 0.384) * 15.0, 2.0)) * 0.16;
        float sundogMask = exp(-pow(sunPlane.y * 12.0, 2.0)) * exp(-pow((abs(sunPlane.x) - 0.384) * 18.0, 2.0));
        vec3 haloTint = mix(vec3(0.95, 0.64, 0.42), vec3(0.52, 0.80, 1.0), smoothstep(0.32, 0.45, sunAngle));

        // Multi-exponential Mie atmospheric solar corona (replaces flat hard-edged disc)
        float glowBoost = max(0.2, uSunGlow) * (1.0 + uBassEnergy * 0.18);
        float solarCore = exp(-sunAngle * sunAngle * 4200.0) * 2.25 * glowBoost;
        float innerCorona = exp(-sunAngle * 24.0) * 0.78 * glowBoost;
        float mieAureole = exp(-sunAngle * 6.2) * 0.34 * glowBoost;
        float wideScatter = exp(-sunAngle * 2.2) * 0.12 * glowBoost;

        sky += vec3(1.0, 0.94, 0.78) * solarCore;
        sky += vec3(1.0, 0.86, 0.58) * (innerCorona + skyRays * 0.28 * glowBoost);
        sky += vec3(0.98, 0.74, 0.48) * (mieAureole + wideScatter);
        sky += haloTint * (halo22 + sundogMask * 0.24) * glowBoost;

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false
  });
}

/**
 * 2. Shimmering Celestial Rainbow & Aurora Halo Arch
 */
export function createRainbowAuroraMaterial(customUniforms?: Partial<{
  radiance: number;
  swirlSpeed: number;
}>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uRadiance: { value: customUniforms?.radiance ?? 1.0 },
      uSwirlSpeed: { value: customUniforms?.swirlSpeed ?? 0.6 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRadiance;
      uniform float uSwirlSpeed;
      varying vec2 vUv;
      varying vec3 vWorldPos;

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

      vec3 spectralRainbow(float s) {
        // Physically ordered atmospheric spectral dispersion (violet -> indigo -> cyan -> green -> gold -> crimson)
        vec3 cViolet = vec3(0.52, 0.24, 0.92);
        vec3 cBlue   = vec3(0.18, 0.56, 0.98);
        vec3 cMint   = vec3(0.20, 0.84, 0.54);
        vec3 cGold   = vec3(0.98, 0.72, 0.16);
        vec3 cRose   = vec3(0.94, 0.24, 0.30);

        vec3 col = mix(cViolet, cBlue, smoothstep(0.06, 0.28, s));
        col = mix(col, cMint, smoothstep(0.28, 0.50, s));
        col = mix(col, cGold, smoothstep(0.50, 0.72, s));
        col = mix(col, cRose, smoothstep(0.72, 0.94, s));
        return col;
      }

      void main() {
        float t = clamp(vUv.y, 0.0, 1.0);
        float archFade = smoothstep(0.0, 0.20, vUv.x) * (1.0 - smoothstep(0.80, 1.0, vUv.x));

        // Primary optical bow (inner violet -> outer red) + delicate supernumerary inner glow
        float pCoord = clamp((t - 0.16) / 0.36, 0.0, 1.0);
        float primaryEnv = exp(-pow((t - 0.34) / 0.135, 2.0));
        float supernumerary = exp(-pow((t - 0.15) / 0.05, 2.0)) * (0.5 + 0.5 * sin(t * 95.0)) * 0.22;
        vec3 primaryCol = spectralRainbow(pCoord);

        // Inverted secondary optical bow outside Alexander's dark band (red inner -> violet outer)
        float sCoord = clamp(1.0 - (t - 0.64) / 0.30, 0.0, 1.0);
        float secondaryEnv = exp(-pow((t - 0.79) / 0.115, 2.0)) * 0.42;
        vec3 secondaryCol = spectralRainbow(sCoord);

        float speed = max(uSwirlSpeed, 0.1);
        float curtain1 = aNoise(vec2(vUv.x * 14.0 - uTime * 0.14 * speed, t * 2.4 + uTime * 0.05));
        float curtain2 = aNoise(vec2(vUv.x * 28.0 + uTime * 0.10 * speed, t * 3.8));
        float mistMod = 0.62 + 0.38 * (curtain1 * 0.65 + curtain2 * 0.35);
        float shimmer = 0.90 + 0.10 * sin(vUv.x * 22.0 - uTime * 0.80 * speed);

        vec3 atmosphericGlow = primaryCol * (primaryEnv + supernumerary) + secondaryCol * secondaryEnv;
        vec3 col = atmosphericGlow * (0.72 + 0.32 * mistMod) * uRadiance;

        float totalEnv = clamp(primaryEnv + supernumerary + secondaryEnv, 0.0, 1.0);
        float alpha = archFade * totalEnv * shimmer * (0.28 + 0.24 * mistMod);
        if (alpha < 0.004) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * 3. Volumetric Heavenly God-Rays Descending from the Sun
 */
export function createHeavenlyGodRayMaterial(customUniforms?: Partial<{
  radiance: number;
}>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uRadiance: { value: customUniforms?.radiance ?? 1.0 }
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
      uniform float uRadiance;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float facing = pow(max(abs(dot(N, V)), 0.0001), 3.0);
        float streak = 0.62 + 0.38 * sin(vUv.x * 18.849556 + uTime * 0.35 + vWorldPos.x * 0.12);
        float vertFade = smoothstep(0.0, 0.30, vUv.y) * (1.0 - smoothstep(0.14, 1.0, vUv.y));
        float shimmer = 0.84 + 0.16 * sin(uTime * 0.55 + vWorldPos.x * 0.14 + vWorldPos.z * 0.12);
        float camDist = length(cameraPosition - vWorldPos);
        float nearFade = smoothstep(10.0, 22.0, camDist);
        float farFade = (1.0 - smoothstep(40.0, 220.0, camDist));

        float alpha = facing * streak * vertFade * shimmer * nearFade * farFade * 0.125 * uRadiance;
        if (alpha < 0.002) discard;

        vec3 rayColor = mix(vec3(1.0, 0.82, 0.46), vec3(1.0, 0.95, 0.78), vUv.y);
        gl_FragColor = vec4(rayColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * 4. Infinite 360° Sea of Sunlit Multi-Octave FBM Volumetric Clouds beneath the Floating Sanctuary
 */
export function createCloudSeaMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  cloudSpeed: number;
  cloudTopColor: string | THREE.Color;
  cloudShadowColor: string | THREE.Color;
  horizonColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uCloudSpeed: { value: customUniforms?.cloudSpeed ?? 0.45 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
    uCloudTopColor: { value: toColor(customUniforms?.cloudTopColor, '#fffaf0') },
    uCloudShadowColor: { value: toColor(customUniforms?.cloudShadowColor, '#9eb2da') },
    uHorizonColor: { value: toColor(customUniforms?.horizonColor, '#f6d4a6') }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uCloudSpeed;

      varying vec3 vWorldPos;
      varying float vBillowHeight;

      float csHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float csNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(csHash(i), csHash(i + vec2(1.0, 0.0)), u.x),
          mix(csHash(i + vec2(0.0, 1.0)), csHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 p = position;
        vec2 drift = vec2(uTime * 0.72 * max(uCloudSpeed, 0.05), uTime * 0.24 * max(uCloudSpeed, 0.05));
        float r = length(p.xz);
        float outerTaper = 1.0 - smoothstep(190.0, 320.0, r);

        float billow1 = csNoise(p.xz * 0.020 - drift * 0.04);
        float billow2 = csNoise(p.xz * 0.048 + drift * 0.06);
        float billow3 = csNoise(p.xz * 0.095 - drift * 0.09);
        float h = billow1 * 0.56 + billow2 * 0.30 + billow3 * 0.14;
        float swell = (h - 0.36) * 6.4 * outerTaper;

        p.y += swell;
        vBillowHeight = clamp(h, 0.0, 1.0);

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
      uniform float uCloudSpeed;
      uniform vec3 uSunDirection;
      uniform vec3 uCloudTopColor;
      uniform vec3 uCloudShadowColor;
      uniform vec3 uHorizonColor;

      varying vec3 vWorldPos;
      varying float vBillowHeight;

      float cfHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 31.17);
        return fract(p.x * p.y);
      }

      vec2 cfHash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453123);
      }

      float cfNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(cfHash(i), cfHash(i + vec2(1.0, 0.0)), u.x),
          mix(cfHash(i + vec2(0.0, 1.0)), cfHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float cfWorley(vec2 p) {
        vec2 n = floor(p);
        vec2 f = fract(p);
        float md = 1.6;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = 0.5 + 0.42 * sin(cfHash2(n + g) * 6.2831);
            vec2 r = g + o - f;
            md = min(md, dot(r, r));
          }
        }
        return 1.0 - clamp(sqrt(md), 0.0, 1.0);
      }

      float cloudVolumetricDensity(vec2 xz, vec2 drift) {
        vec2 warp = vec2(
          cfNoise(xz * 0.015 + drift * 0.02),
          cfNoise(xz * 0.015 - drift * 0.02 + vec2(5.2, 1.3))
        );
        vec2 q = xz * 0.023 - drift * 0.032 + (warp - 0.5) * 0.85;
        float perlin = 0.0;
        float amp = 0.52;
        vec2 qp = q;
        for (int i = 0; i < 5; i++) {
          float n = cfNoise(qp);
          float billow = 1.0 - abs(n * 2.0 - 1.0);
          perlin += amp * mix(n, billow, 0.40);
          qp = qp * 2.04 + vec2(7.3, 13.1);
          amp *= 0.5;
        }
        float worleyA = cfWorley(q * 1.35 + vec2(uTime * 0.008, 0.0));
        float worleyB = cfWorley(q * 2.85 - vec2(0.0, uTime * 0.012));
        float cellular = worleyA * 0.65 + worleyB * 0.35;
        return clamp(mix(perlin, perlin * 0.55 + cellular * 0.55, 0.52), 0.0, 1.0);
      }

      float hgPhaseCloud(float cosTheta, float g) {
        float g2 = g * g;
        return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.004), 1.5));
      }

      void main() {
        vec2 drift = vec2(uTime * 0.72 * max(uCloudSpeed, 0.05), uTime * 0.24 * max(uCloudSpeed, 0.05));
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 viewDir = -V;

        // Multi-layer parallax volumetric marching beneath the undulating cloud sea surface
        vec2 sunStepXZ = L.xz * 2.4;
        float accumDensity = 0.0;
        float accumSunlit = 0.0;
        float transmittance = 1.0;

        float dCenter = cloudVolumetricDensity(vWorldPos.xz, drift);
        float dDx = cloudVolumetricDensity(vWorldPos.xz + vec2(2.0, 0.0), drift);
        float dDz = cloudVolumetricDensity(vWorldPos.xz + vec2(0.0, 2.0), drift);
        vec3 N = normalize(vec3((dCenter - dDx) * 3.4, 1.0, (dCenter - dDz) * 3.4));

        for (int layer = 0; layer < 4; layer++) {
          float lf = float(layer) / 3.0;
          vec2 sampleXZ = vWorldPos.xz + (viewDir.xz / max(abs(viewDir.y), 0.25)) * (lf * 7.5);
          float dLayer = cloudVolumetricDensity(sampleXZ + vec2(lf * 11.3, -lf * 7.7), drift * (1.0 - lf * 0.18));
          float dTowardSun = cloudVolumetricDensity(sampleXZ + sunStepXZ * (1.0 + lf * 0.6), drift);

          float layerMass = smoothstep(0.24, 0.84, dLayer * (1.0 - lf * 0.22));
          float sunShadow = exp(-max(0.0, dTowardSun - dLayer + 0.16) * 3.2);
          float stepAlpha = layerMass * (0.48 - lf * 0.08);
          accumSunlit += transmittance * stepAlpha * sunShadow * (1.0 - lf * 0.35);
          accumDensity += transmittance * stepAlpha;
          transmittance *= (1.0 - stepAlpha * 0.65);
        }

        float crest = smoothstep(0.28, 0.86, dCenter * 0.65 + vBillowHeight * 0.35);
        float NdotL = clamp(dot(N, L) * 0.60 + 0.42, 0.0, 1.0);
        float cosTheta = dot(viewDir, L);
        float hg = hgPhaseCloud(cosTheta, 0.56);
        float rimSilver = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.1) * (0.38 + 0.62 * NdotL);

        vec3 deepTroughCol = mix(vec3(0.24, 0.34, 0.58), uCloudShadowColor * 0.54, 0.55);
        vec3 midScatterCol = mix(uCloudShadowColor * 0.68, uCloudTopColor * 0.78, 0.52);
        vec3 sunlitCrestCol = uCloudTopColor * 0.90;
        vec3 warmSunsetRim = vec3(1.06, 0.78, 0.42);

        float litFactor = clamp(accumSunlit * 0.76 + crest * NdotL * 0.48, 0.0, 1.0);
        vec3 col = mix(deepTroughCol, midScatterCol, clamp(accumDensity * 1.15, 0.0, 1.0));
        col = mix(col, sunlitCrestCol, litFactor);
        col += warmSunsetRim * (hg * crest * 0.36 + rimSilver * 0.46 * (0.4 + 0.6 * crest));

        float radialDist = length(vWorldPos.xz);
        vec3 mistyHorizon = mix(vec3(0.56, 0.67, 0.85), uHorizonColor * 0.72, 0.45);
        float horizonBlend = smoothstep(180.0, 460.0, radialDist);
        col = mix(col, mistyHorizon, horizonBlend);

        float alpha = 1.0 - smoothstep(460.0, 610.0, radialDist);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: true,
    fog: true
  });
}

/**
 * 5. Seamless Volumetric FBM-Dissolved Cloud Sea Billow Mounds (ZERO hard sphere edges!)
 */
export function createCloudBillowMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  cloudSpeed: number;
  horizonColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uCloudSpeed: { value: customUniforms?.cloudSpeed ?? 0.45 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
    uHorizonColor: { value: toColor(customUniforms?.horizonColor, '#f6d4a6') }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uCloudSpeed;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalHeight;

      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      float cbHash(vec3 p) {
        p = fract(p * vec3(127.1, 311.7, 74.7));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float cbNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(cbHash(i), cbHash(i + vec3(1,0,0)), u.x),
              mix(cbHash(i + vec3(0,1,0)), cbHash(i + vec3(1,1,0)), u.x), u.y),
          mix(mix(cbHash(i + vec3(0,0,1)), cbHash(i + vec3(1,0,1)), u.x),
              mix(cbHash(i + vec3(0,1,1)), cbHash(i + vec3(1,1,1)), u.x), u.y),
          u.z
        );
      }

      void main() {
        #ifdef USE_INSTANCING_COLOR
        vInstanceColor = instanceColor;
        #endif

        vec3 p = position;
        float puff = cbNoise(position * 1.55 + vec3(uTime * 0.05 * max(uCloudSpeed, 0.05), 0.0, 0.0));
        float puff2 = cbNoise(position * 3.1 - vec3(0.0, uTime * 0.03, 0.0));
        p += normal * ((puff * 0.65 + puff2 * 0.35) - 0.38) * 0.52;
        vLocalHeight = clamp(position.y * 0.5 + 0.5, 0.0, 1.0);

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
      uniform float uTime;
      uniform float uCloudSpeed;
      uniform vec3 uSunDirection;
      uniform vec3 uHorizonColor;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalHeight;

      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      float cbfHash(vec3 p) {
        p = fract(p * vec3(127.1, 311.7, 74.7));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float cbfNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(cbfHash(i), cbfHash(i + vec3(1,0,0)), u.x),
              mix(cbfHash(i + vec3(0,1,0)), cbfHash(i + vec3(1,1,0)), u.x), u.y),
          mix(mix(cbfHash(i + vec3(0,0,1)), cbfHash(i + vec3(1,0,1)), u.x),
              mix(cbfHash(i + vec3(0,1,1)), cbfHash(i + vec3(1,1,1)), u.x), u.y),
          u.z
        );
      }

      float cbfFbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * cbfNoise(p);
          p = p * 2.06 + vec3(5.3, 9.1, 3.7);
          a *= 0.5;
        }
        return v;
      }

      float cbfWorley(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        float md = 1.5;
        for (int z = -1; z <= 1; z++) {
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec3 nb = vec3(float(x), float(y), float(z));
              vec3 pt = nb + 0.5 + 0.38 * (cbfHash(i + nb) - 0.5);
              vec3 df = pt - f;
              md = min(md, dot(df, df));
            }
          }
        }
        return 1.0 - clamp(sqrt(md), 0.0, 1.0);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Multi-octave 3D Perlin + Worley cauliflower density & Fresnel feathering -> ZERO hard sphere edges
        vec3 windOff = vec3(uTime * 0.22 * max(uCloudSpeed, 0.05), 0.0, uTime * 0.08);
        vec3 sampleP = vWorldPos * 0.13 - windOff;
        float perlin = cbfFbm(sampleP);
        float worley = cbfWorley(sampleP * 1.45);
        float wisp = mix(perlin, worley * 0.65 + perlin * 0.35, 0.45);

        float facing = abs(dot(N, V));
        float silhouetteFeather = smoothstep(0.14, 0.70, facing + (wisp - 0.44) * 0.60);
        float baseFade = smoothstep(0.05, 0.36, vLocalHeight);
        float alpha = clamp(silhouetteFeather * baseFade * smoothstep(0.22, 0.72, wisp + 0.16) * 0.90, 0.0, 0.92);
        if (alpha < 0.015) discard;

        float NdotL = clamp(dot(N, L) * 0.58 + 0.42, 0.0, 1.0);
        float cosTheta = dot(-V, L);
        float forward = pow(max(cosTheta, 0.0001), 4.2) * 0.62;
        float silverEdge = pow(max(1.0 - facing, 0.0), 1.55) * (0.35 + 0.65 * wisp);
        float beerScatter = exp(- (1.0 - vLocalHeight) * 1.45) * (0.55 + 0.45 * wisp);

        vec3 shadowCol = vec3(0.24, 0.29, 0.45);
        vec3 litPearl = vec3(0.76, 0.70, 0.68);
        vec3 col = mix(shadowCol, litPearl, clamp(NdotL * beerScatter * 1.25, 0.0, 1.0));
        col += vec3(1.04, 0.78, 0.40) * (forward * 0.55 + silverEdge * 0.48);

        #ifdef USE_INSTANCING_COLOR
        col *= vInstanceColor;
        #endif

        float radialDist = length(vWorldPos.xz);
        col = mix(col, uHorizonColor * 0.58, smoothstep(125.0, 195.0, radialDist));

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: true
  });
}

/**
 * 6. Floating Sanctuary Walkable PBR Terrain Material (`MeshStandardMaterial` + `onBeforeCompile`):
 *    Receives PCFSoftShadowMap shadows & PMREM IBL while blending 512x512 Carrara Marble PBR
 *    courtyard/paths, golden radial filigree, sapphire pool bed, and 512x512 Celestial Moss/Clover Turf PBR!
 */
export function createParadiseGroundPbrMaterial(
  marbleSet: PbrTextureSet,
  turfSet: PbrTextureSet
): {
  material: THREE.MeshStandardMaterial;
  uniforms: { uTime: { value: number } };
} {
  const uniforms = {
    uTime: { value: 0.0 }
  };

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 1.0,
    metalness: 0.02,
    envMapIntensity: 0.42
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uMarbleMap = { value: marbleSet.map };
    shader.uniforms.uMarbleNormal = { value: marbleSet.normalMap };
    shader.uniforms.uMarbleRoughness = { value: marbleSet.roughnessMap };
    shader.uniforms.uTurfMap = { value: turfSet.map };
    shader.uniforms.uTurfNormal = { value: turfSet.normalMap };
    shader.uniforms.uTurfRoughness = { value: turfSet.roughnessMap };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGroundWorldPos;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vGroundWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform sampler2D uMarbleMap;
        uniform sampler2D uMarbleNormal;
        uniform sampler2D uMarbleRoughness;
        uniform sampler2D uTurfMap;
        uniform sampler2D uTurfNormal;
        uniform sampler2D uTurfRoughness;
        varying vec3 vGroundWorldPos;

        float pgDistToSegment(vec2 p, vec2 a, vec2 b) {
          vec2 pa = p - a;
          vec2 ba = b - a;
          float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
          return length(pa - ba * h);
        }

        float pgHash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float pgNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(pgHash21(i), pgHash21(i + vec2(1.0, 0.0)), u.x),
            mix(pgHash21(i + vec2(0.0, 1.0)), pgHash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float pgGoldenCaustic(vec2 xz, float t) {
          vec2 uvA = xz * 1.15 + vec2(t * 0.16, -t * 0.12);
          vec2 uvB = xz * 2.15 + vec2(-t * 0.14, t * 0.18);
          float n1 = pgNoise(uvA + vec2(pgNoise(uvB) * 0.8));
          float n2 = pgNoise(uvB * 1.35 - vec2(n1 * 0.7));
          float shimmer = smoothstep(0.46, 0.82, n1 * 0.55 + n2 * 0.45);
          return shimmer * 0.45;
        }

        void evalParadiseZones(
          vec2 xz,
          out float stoneMask,
          out float poolBedMask,
          out float filigreeMask,
          out float lapisInlayMask,
          out float borderBand,
          out float dTemple,
          out float dPool
        ) {
          dTemple = length(xz - vec2(0.0, -14.0));
          float daisMask = 1.0 - smoothstep(7.4, 9.6, dTemple);

          dPool = length(xz - vec2(0.0, 2.0));
          float courtyardMask = 1.0 - smoothstep(12.8, 15.2, dPool);

          // South Entry Forecourt Mosaic Medallion around spawn (0, 28.5) & South Viaduct landing
          float dSouthForecourt = length(xz - vec2(0.0, 28.5));
          float southForecourtMask = 1.0 - smoothstep(6.2, 7.8, dSouthForecourt);
          float southViaductWalk = 1.0 - smoothstep(2.4, 3.4, pgDistToSegment(xz, vec2(0.0, 28.5), vec2(0.0, 38.5)));

          // Central Mirror-Water Reflecting Canal & Flanking Stepped Travertine Borders (z in [9.8..34.8])
          float canalZMask = smoothstep(9.5, 10.2, xz.y) * (1.0 - smoothstep(34.2, 35.0, xz.y));
          float canalWaterMask = (1.0 - smoothstep(2.75, 3.15, abs(xz.x))) * canalZMask;
          float canalPromenade = (1.0 - smoothstep(4.9, 5.9, abs(xz.x))) * smoothstep(9.2, 10.0, xz.y) * (1.0 - smoothstep(34.8, 35.8, xz.y));

          // North-south temple processional axis & radial paths to SW/SE garden pavilions (±20.5, 18.0)
          float dNorthAxis = pgDistToSegment(xz, vec2(0.0, -39.0), vec2(0.0, -14.0));
          float northAxisMask = 1.0 - smoothstep(2.4, 3.3, dNorthAxis);

          float dSwPath = pgDistToSegment(xz, vec2(-5.2, 14.0), vec2(-20.5, 18.0));
          float dSePath = pgDistToSegment(xz, vec2(5.2, 14.0), vec2(20.5, 18.0));
          float dSwOuter = pgDistToSegment(xz, vec2(-20.5, 18.0), vec2(-32.5, 22.0));
          float dSeOuter = pgDistToSegment(xz, vec2(20.5, 18.0), vec2(32.5, 22.0));
          float dSwFore = pgDistToSegment(xz, vec2(-5.5, 26.5), vec2(-20.5, 18.0));
          float dSeFore = pgDistToSegment(xz, vec2(5.5, 26.5), vec2(20.5, 18.0));
          float southPavMasks = max(
            1.0 - smoothstep(5.4, 6.6, length(xz - vec2(-20.5, 18.0))),
            1.0 - smoothstep(5.4, 6.6, length(xz - vec2(20.5, 18.0)))
          );
          float southGardenWalks = max(
            max(1.0 - smoothstep(1.6, 2.5, min(dSwPath, dSePath)), 1.0 - smoothstep(1.5, 2.3, min(dSwOuter, dSeOuter))),
            max(1.0 - smoothstep(1.6, 2.5, min(dSwFore, dSeFore)), southPavMasks)
          );

          // Northern diagonal paths + 8-o'clock SW Blossom Garden Exedra Plaza + E/W Colonnade Wings & Bridges
          float dCliffPath = pgDistToSegment(xz, vec2(6.0, 1.5), vec2(31.5, -14.5));
          float cliffPathMask = 1.0 - smoothstep(1.8, 2.7, dCliffPath);
          float dBlossomPath = pgDistToSegment(xz, vec2(-5.5, 2.0), vec2(-23.0, 6.0));
          float dBlossomExedra = length(xz - vec2(-23.0, 6.0));
          float blossomPathMask = max(1.0 - smoothstep(1.8, 2.7, dBlossomPath), 1.0 - smoothstep(3.2, 4.3, dBlossomExedra));

          float dEastWing = pgDistToSegment(xz, vec2(8.0, -14.0), vec2(35.0, -10.0));
          float eastWingMask = 1.0 - smoothstep(2.4, 3.4, dEastWing);
          float dWestWing = pgDistToSegment(xz, vec2(-8.0, -14.0), vec2(-35.0, -10.0));
          float westWingMask = 1.0 - smoothstep(2.4, 3.4, dWestWing);

          float dEastPavilion = length(xz - vec2(48.0, -10.0));
          float dWestPavilion = length(xz - vec2(-48.0, -10.0));
          float dFarEastPav = length(xz - vec2(84.0, -10.0));
          float dFarWestPav = length(xz - vec2(-84.0, -10.0));
          float outerPavilionMask = max(
            max(1.0 - smoothstep(4.6, 6.0, dEastPavilion), 1.0 - smoothstep(4.6, 6.0, dWestPavilion)),
            max(1.0 - smoothstep(5.4, 6.8, dFarEastPav), 1.0 - smoothstep(5.4, 6.8, dFarWestPav))
          );

          float dBridgePath = min(
            pgDistToSegment(xz, vec2(33.5, -10.0), vec2(74.0, -10.0)),
            pgDistToSegment(xz, vec2(-33.5, -10.0), vec2(-74.0, -10.0))
          );
          float dNsBridges = min(
            pgDistToSegment(xz, vec2(0.0, 37.5), vec2(0.0, 70.0)),
            pgDistToSegment(xz, vec2(0.0, -38.0), vec2(0.0, -72.0))
          );
          float bridgeApproachMask = max(
            1.0 - smoothstep(2.1, 2.9, dBridgePath),
            1.0 - smoothstep(2.1, 2.9, dNsBridges)
          );

          float r = length(xz);
          float rimMask = smoothstep(34.6, 35.8, r) * (1.0 - smoothstep(37.2, 38.4, r));

          float innerPaths = max(max(daisMask, courtyardMask), max(southForecourtMask, max(southViaductWalk, max(canalPromenade, northAxisMask))));
          float gardenAndOuter = max(max(southGardenWalks, max(cliffPathMask, blossomPathMask)), max(max(eastWingMask, westWingMask), max(outerPavilionMask, max(bridgeApproachMask, rimMask))));
          stoneMask = clamp(max(innerPaths, gardenAndOuter), 0.0, 1.0);

          float dSouthPool = length(xz - vec2(0.0, 74.0));
          float dNorthPool = length(xz - vec2(0.0, -76.0));
          float mainPoolMask = 1.0 - smoothstep(7.9, 8.6, dPool);
          float southPoolMask = 1.0 - smoothstep(4.7, 5.4, dSouthPool);
          float northPoolMask = 1.0 - smoothstep(4.3, 5.0, dNorthPool);
          poolBedMask = clamp(max(max(mainPoolMask, canalWaterMask), max(southPoolMask, northPoolMask)), 0.0, 1.0);
          stoneMask = max(stoneMask, poolBedMask);

          // Geometric inlaid gilded-bronze mosaic rings & compass spokes
          float poolInlayRing = (1.0 - smoothstep(0.03, 0.16, abs(dPool - 9.4)))
                              + (1.0 - smoothstep(0.03, 0.18, abs(dPool - 12.2)))
                              + (1.0 - smoothstep(0.03, 0.20, abs(dPool - 14.6)));
          float southRings = (1.0 - smoothstep(0.03, 0.14, abs(dSouthForecourt - 3.6)))
                           + (1.0 - smoothstep(0.03, 0.16, abs(dSouthForecourt - 5.8)));
          float templeRings = (1.0 - smoothstep(0.03, 0.14, abs(dTemple - 5.2)))
                            + (1.0 - smoothstep(0.03, 0.16, abs(dTemple - 7.1)));
          float anglePool = atan(xz.y - 2.0, xz.x);
          float poolSpokes = smoothstep(0.982, 0.997, cos(anglePool * 12.0))
                           * smoothstep(9.0, 9.6, dPool)
                           * (1.0 - smoothstep(14.0, 14.8, dPool));
          float canalTrim = (1.0 - smoothstep(0.03, 0.14, abs(abs(xz.x) - 3.35))) * canalZMask
                          + (1.0 - smoothstep(0.03, 0.12, abs(abs(xz.x) - 4.75))) * canalZMask;
          float blossomExedraRing = (1.0 - smoothstep(0.03, 0.15, abs(dBlossomExedra - 2.95)));
          filigreeMask = clamp(poolInlayRing + southRings + templeRings + poolSpokes * 0.72 + canalTrim + blossomExedraRing, 0.0, 1.0) * (1.0 - poolBedMask);

          // Royal lapis-lazuli & honey-travertine geometric stone inlay bands inside stone plazas
          float lapisBand = (1.0 - smoothstep(0.08, 0.45, abs(dPool - 11.0)))
                          + (1.0 - smoothstep(0.08, 0.38, abs(dSouthForecourt - 4.7)))
                          + (1.0 - smoothstep(0.08, 0.35, abs(dTemple - 6.2)))
                          + (1.0 - smoothstep(0.08, 0.30, abs(dBlossomExedra - 2.1)))
                          + (1.0 - smoothstep(0.08, 0.32, abs(abs(xz.x) - 4.05))) * canalZMask;
          lapisInlayMask = clamp(lapisBand, 0.0, 1.0) * stoneMask * (1.0 - poolBedMask);

          borderBand = smoothstep(0.10, 0.45, stoneMask) * (1.0 - smoothstep(0.55, 0.92, stoneMask));
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 gxz = vGroundWorldPos.xz;
        float gStoneMask, gPoolBedMask, gFiligreeMask, gLapisMask, gBorderBand, gDTemple, gDPool;
        evalParadiseZones(gxz, gStoneMask, gPoolBedMask, gFiligreeMask, gLapisMask, gBorderBand, gDTemple, gDPool);

        // Tile sharpened Carrara marble PBR across stone courtyards, walkways, and canal curbs
        vec2 marbleUv = gxz * 0.36;
        vec3 marbleTex = texture2D(uMarbleMap, marbleUv).rgb;
        // Subtle warm honey-travertine & royal lapis geometric mosaic borders
        vec3 warmTravertine = marbleTex * vec3(1.04, 0.96, 0.84);
        vec3 royalLapis = mix(marbleTex * vec3(0.24, 0.34, 0.58), vec3(0.16, 0.25, 0.48), 0.45);
        vec3 stoneAlbedo = mix(marbleTex, warmTravertine, gBorderBand * 0.85);
        stoneAlbedo = mix(stoneAlbedo, royalLapis, gLapisMask * 0.75);

        // Rich natural botanical garden turf PBR (varied sage-olive & deep moss saturation, zero neon!)
        vec2 turfUv = gxz * 0.44;
        vec3 turfTex = texture2D(uTurfMap, turfUv).rgb;
        float turfMacro = 0.5 + 0.5 * sin(gxz.x * 0.16 + cos(gxz.y * 0.15) * 1.4);
        float turfShade = 0.84 + 0.22 * sin(gxz.x * 0.09 - gxz.y * 0.11);
        vec3 warmOlive = turfTex * vec3(1.06, 0.96, 0.78);
        vec3 deepMoss = turfTex * vec3(0.80, 0.86, 0.82);
        vec3 turfAlbedo = mix(deepMoss, warmOlive, turfMacro) * turfShade;

        // Steep cliff lip limestone transition near main island outer rim (r > 38.2)
        float rOuter = length(gxz);
        float outerCliffLip = smoothstep(38.0, 41.2, rOuter) * step(rOuter, 43.2);
        vec3 rimLimestone = marbleTex * vec3(0.76, 0.72, 0.64);

        // Natural moss patches in mortar seams, architectural contact AO, and wet-marble shoreline darkening
        float seamMossNoise = pgNoise(gxz * 0.48 + vec2(3.7, 8.2));
        float seamMossPatch = smoothstep(0.64, 0.86, seamMossNoise) * gStoneMask * (1.0 - gPoolBedMask) * (0.28 + 0.72 * gBorderBand);
        stoneAlbedo = mix(stoneAlbedo, vec3(0.16, 0.28, 0.14), seamMossPatch * 0.52);

        // Wet-marble shoreline band around central pool, reflecting canal, and N/S lotus pools
        float dSouthPoolW = length(gxz - vec2(0.0, 74.0));
        float dNorthPoolW = length(gxz - vec2(0.0, -76.0));
        float canalWet = smoothstep(2.70, 3.05, abs(gxz.x)) * (1.0 - smoothstep(3.35, 3.95, abs(gxz.x)))
                       * smoothstep(9.4, 10.2, gxz.y) * (1.0 - smoothstep(34.2, 35.0, gxz.y));
        float mainPoolWet = smoothstep(7.85, 8.25, gDPool) * (1.0 - smoothstep(8.75, 9.45, gDPool));
        float outerPoolWet = max(
          smoothstep(4.65, 5.05, dSouthPoolW) * (1.0 - smoothstep(5.45, 6.05, dSouthPoolW)),
          smoothstep(4.25, 4.65, dNorthPoolW) * (1.0 - smoothstep(5.05, 5.65, dNorthPoolW))
        );
        float wetMarbleMask = clamp(max(canalWet, max(mainPoolWet, outerPoolWet)), 0.0, 1.0);

        // Architectural contact AO around fountain coping, rotunda plinth, gazebos, canal curbs & colonnade bases
        float aoFountain = 1.0 - smoothstep(0.0, 0.95, abs(gDPool - 8.65));
        float aoTemple = 1.0 - smoothstep(0.0, 0.85, abs(gDTemple - 6.85));
        float aoCanalCurb = (1.0 - smoothstep(0.0, 0.55, abs(abs(gxz.x) - 3.22)))
                          * smoothstep(9.5, 10.2, gxz.y) * (1.0 - smoothstep(34.2, 35.0, gxz.y));
        float dSwGaz = length(gxz - vec2(-20.5, 18.0));
        float dSeGaz = length(gxz - vec2(20.5, 18.0));
        float aoGazebo = max(
          1.0 - smoothstep(0.0, 0.72, abs(dSwGaz - 3.85)),
          1.0 - smoothstep(0.0, 0.72, abs(dSeGaz - 3.85))
        );
        float contactAo = clamp(max(max(aoFountain, aoTemple), max(aoCanalCurb, aoGazebo)), 0.0, 1.0);

        vec3 landAlbedo = mix(turfAlbedo, stoneAlbedo, gStoneMask);
        landAlbedo = mix(landAlbedo, rimLimestone, outerCliffLip * 0.72);
        landAlbedo *= 1.0 - wetMarbleMask * 0.34;
        landAlbedo *= 1.0 - contactAo * 0.28;

        // Brushed gilded-bronze geometric mosaic rings & compass inlays
        vec3 bronzeInlay = vec3(0.84, 0.62, 0.24);
        landAlbedo = mix(landAlbedo, bronzeInlay, gFiligreeMask * 0.88);

        // Deep jewel sapphire-teal mosaic floor inside reflecting canal, central fountain & lotus pools
        float poolTile = smoothstep(0.88, 0.98, abs(sin(gxz.x * 3.14159)) * abs(sin(gxz.y * 3.14159)));
        float poolRings = smoothstep(0.92, 0.99, cos(gDPool * 3.8));
        vec3 poolMosaic = mix(
          vec3(0.025, 0.13, 0.22),
          vec3(0.065, 0.24, 0.34),
          0.5 + 0.5 * sin(gDPool * 4.2 - uTime * 1.2)
        );
        poolMosaic = mix(poolMosaic, vec3(0.58, 0.44, 0.18), max(poolRings * 0.42, (1.0 - poolTile) * 0.12));

        vec3 gAlbedo = mix(landAlbedo, poolMosaic, gPoolBedMask * 0.96);
        diffuseColor.rgb = gAlbedo;`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.02, 0.88, gFiligreeMask);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float mRough = texture2D(uMarbleRoughness, gxz * 0.36).r;
        float tRough = texture2D(uTurfRoughness, gxz * 0.44).r;
        float baseRough = mix(tRough, mRough, gStoneMask);
        baseRough = mix(baseRough, 0.15, wetMarbleMask * 0.82);
        roughnessFactor = clamp(mix(baseRough, 0.24, gFiligreeMask), 0.14, 0.96);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 mNorm = texture2D(uMarbleNormal, gxz * 0.36).xyz * 2.0 - 1.0;
        vec3 tNorm = texture2D(uTurfNormal, gxz * 0.44).xyz * 2.0 - 1.0;
        vec3 blendedTan = mix(tNorm, mNorm, gStoneMask);
        vec3 worldPerturb = vec3(blendedTan.x, 0.0, blendedTan.y) * 0.45 * (1.0 - gPoolBedMask);
        vec3 viewPerturb = (viewMatrix * vec4(worldPerturb, 0.0)).xyz;
        normal = normalize(normal + viewPerturb);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        reflectedLight.directSpecular *= mix(0.45, 0.92, gStoneMask + gFiligreeMask * 0.5);
        reflectedLight.indirectSpecular *= mix(0.32, 0.72, gStoneMask + gFiligreeMask * 0.5);`
      )
      .replace(
        '#include <opaque_fragment>',
        `// Subtle dappled underwater sunlight shimmer inside the reflecting canal & fountain basins
        if (gPoolBedMask > 0.005) {
          float basinCaustic = pgGoldenCaustic(gxz, uTime);
          float centerPulse = 0.88 + 0.12 * sin(gDPool * 2.8 - uTime * 1.8);
          outgoingLight += vec3(0.48, 0.72, 0.88) * basinCaustic * centerPulse * gPoolBedMask * 0.24;
        }
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => 'paradise-plaza-pbr-v8';

  return { material, uniforms };
}

/**
 * Enhances a `MeshStandardMaterial` (after `applyWorldSpaceWeathering`) with 3D world-space
 * horizontal travertine & ivory-gold limestone canyon strata shelves, sedimentary bedding planes,
 * vertical erosion flutes, and lush rim moss — ensuring floating island undersides and rock
 * buttresses read as authentic layered limestone canyon cliffs with ZERO Voronoi circles or UV swirls!
 */
export function applyLimestoneCanyonStrata(
  material: THREE.MeshStandardMaterial
): THREE.MeshStandardMaterial {
  const prevCompile = Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile')
    ? material.onBeforeCompile.bind(material)
    : null;
  const prevCacheKey = Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey')
    ? material.customProgramCacheKey.bind(material)
    : null;

  material.customProgramCacheKey = () =>
    prevCacheKey ? `${prevCacheKey()}|limestone-canyon-strata-v2` : 'limestone-canyon-strata-v2';

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.fragmentShader = shader.fragmentShader
      .replace(
        'diffuseColor.rgb = mix( diffuseColor.rgb, weatherMossShaded, weatherMossMask );',
        /* glsl */ `
        diffuseColor.rgb = mix( diffuseColor.rgb, weatherMossShaded, weatherMossMask );

        // 3D World-Space Horizontal Ivory-Gold Travertine & Fractured Limestone Canyon Strata
        vec3 lcPos = vWeatherWorldPos;
        vec3 lcNorm = normalize( vWeatherWorldNormal );
        float lcWarpA = weatherFbm3( lcPos * vec3( 0.085, 0.14, 0.085 ) );
        float lcWarpB = weatherFbm3( lcPos * vec3( 0.26, 0.44, 0.26 ) + vec3( 9.2, 4.7, 15.1 ) );
        float lcGrain = weatherNoise3( lcPos * vec3( 1.65, 2.85, 1.65 ) );
        float lcMicroGrain = weatherNoise3( lcPos * vec3( 5.2, 7.8, 5.2 ) );

        // Continuous horizontal sedimentary bedding elevation with natural tectonic tilt & fracture warp
        float strataY = lcPos.y * 1.75 + ( lcWarpA - 0.5 ) * 1.65 + ( lcWarpB - 0.5 ) * 0.52;
        float majorBed = sin( strataY * 3.14159265 );
        float mediumBed = sin( strataY * 9.424778 + lcWarpB * 2.4 );
        float fineLamina = sin( strataY * 22.0 + lcGrain * 1.9 );

        // Fractured vertical limestone cleavage fissures (breaks up horizontal banding organically)
        float fracCoord = lcPos.x * 0.42 - lcPos.z * 0.38 + ( lcWarpA - 0.5 ) * 3.2;
        float fracCoordB = lcPos.x * 0.31 + lcPos.z * 0.47 + ( lcWarpB - 0.5 ) * 2.4;
        float vertCrackA = 1.0 - smoothstep( 0.0, 0.14, abs( sin( fracCoord * 2.4 ) ) );
        float vertCrackB = 1.0 - smoothstep( 0.0, 0.11, abs( cos( fracCoordB * 3.7 ) ) );
        float fissureCrevice = clamp( vertCrackA * 0.65 + vertCrackB * 0.45, 0.0, 1.0 ) * smoothstep( 0.28, 0.72, lcWarpB );

        // Stepped horizontal travertine shelves & recessed dark bedding plane seams
        float shelfStep = fract( strataY * 0.82 );
        float shelfLedge = smoothstep( 0.06, 0.26, shelfStep ) * ( 1.0 - smoothstep( 0.80, 0.98, shelfStep ) );
        float beddingCrevice = 1.0 - smoothstep( 0.0, 0.16, abs( majorBed ) );
        float fineSeam = 1.0 - smoothstep( 0.0, 0.20, abs( mediumBed ) );

        // 100% world-space mineral palette (zero stretched UV swirls!)
        float triGrainA = weatherFbm3( lcPos * vec3( 0.52, 0.98, 0.52 ) + vec3( 4.3, 1.9, 8.7 ) );
        float triGrainB = weatherNoise3( lcPos * vec3( 3.1, 5.8, 3.1 ) );
        vec3 ivoryStrata = vec3( 0.82, 0.75, 0.62 );
        vec3 goldenTravertine = vec3( 0.69, 0.59, 0.45 );
        vec3 ochreSienna = vec3( 0.52, 0.43, 0.33 );
        vec3 coolSlateLimestone = vec3( 0.46, 0.46, 0.44 );
        vec3 deepSeamShadow = vec3( 0.19, 0.16, 0.12 );

        vec3 strataPalette = mix( ochreSienna, goldenTravertine, smoothstep( -0.58, 0.36, majorBed ) );
        strataPalette = mix( strataPalette, coolSlateLimestone, smoothstep( 0.44, 0.82, lcWarpA ) * 0.42 );
        strataPalette = mix( strataPalette, ivoryStrata, smoothstep( 0.20, 0.86, mediumBed * 0.62 + fineLamina * 0.38 ) );
        strataPalette *= 0.85 + 0.20 * shelfLedge + ( triGrainA - 0.5 ) * 0.18 + ( triGrainB - 0.5 ) * 0.10 + ( lcMicroGrain - 0.5 ) * 0.08;

        vec3 canyonRock = mix( strataPalette, deepSeamShadow, clamp( beddingCrevice * 0.58 + fineSeam * 0.28 + fissureCrevice * 0.55, 0.0, 0.82 ) );

        // Lush emerald moss & trailing ivy along upper island rim ledges (y > -3.2) and upward-facing shelves
        float rimMossZone = smoothstep( -3.4, -0.2, lcPos.y ) * smoothstep( 0.26, 0.74, lcWarpA * 0.58 + shelfLedge * 0.42 );
        float shelfTopMoss = smoothstep( 0.28, 0.80, lcNorm.y ) * smoothstep( -7.5, 1.5, lcPos.y ) * smoothstep( 0.36, 0.74, lcWarpB );
        float canyonMossMask = clamp( max( rimMossZone * 0.78, shelfTopMoss * 0.70 ), 0.0, 0.80 );
        vec3 lushRimMoss = mix( vec3( 0.14, 0.30, 0.12 ), vec3( 0.25, 0.45, 0.20 ), lcGrain );
        canyonRock = mix( canyonRock, lushRimMoss, canyonMossMask );

        diffuseColor.rgb = canyonRock;
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
        // Bypass UV-mapped normalMap on cliffs; use pure 3D world-space limestone strata + fracture normals (zero curved UV swirls!)
        float strataPhase = vWeatherWorldPos.y * 1.75 + ( weatherFbm3( vWeatherWorldPos * vec3( 0.085, 0.14, 0.085 ) ) - 0.5 ) * 1.65;
        float dStrataDy = cos( strataPhase * 3.14159265 ) * 0.42
                        + cos( strataPhase * 9.424778 ) * 0.26;
        float dCrackDx = cos( ( vWeatherWorldPos.x * 0.42 - vWeatherWorldPos.z * 0.38 ) * 2.4 ) * 0.26;
        float dCrackDz = sin( ( vWeatherWorldPos.x * 0.31 + vWeatherWorldPos.z * 0.47 ) * 3.7 ) * 0.24;
        vec3 strataViewN = ( viewMatrix * vec4( dCrackDx, dStrataDy, dCrackDz, 0.0 ) ).xyz;
        normal = normalize( normal + strataViewN );
        `
      );
  };

  material.needsUpdate = true;
  return material;
}

/**
 * Legacy ground ShaderMaterial retained for backwards compatibility if referenced externally.
 */
export function createParadiseGroundMaterial(
  marbleTex: THREE.Texture,
  detailTex: THREE.Texture,
  sunDirection?: [number, number, number] | THREE.Vector3
): THREE.ShaderMaterial {
  const custom: Record<string, THREE.IUniform> = {
    uTime: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);
  uniforms.uMarbleTex = { value: marbleTex };
  uniforms.uDetailTex = { value: detailTex };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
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
      uniform vec3 uSunDirection;
      uniform sampler2D uMarbleTex;
      uniform sampler2D uDetailTex;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 m = pow(max(texture2D(uMarbleTex, vWorldPos.xz * 0.16).rgb, vec3(0.001)), vec3(2.2)) * 0.44;
        float NdotL = clamp(dot(N, L), 0.0, 1.0);
        gl_FragColor = vec4(m * (0.45 + 0.65 * NdotL), 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

/**
 * 7. Floating Island Underside Cliff & Lush Moss-Capped Satellite Islets Shader
 */
export function createFloatingCliffMaterial(
  marbleTex: THREE.Texture,
  sunDirection?: [number, number, number] | THREE.Vector3,
  turfTex?: THREE.Texture
): THREE.ShaderMaterial {
  const custom: Record<string, THREE.IUniform> = {
    uTime: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);
  uniforms.uMarbleTex = { value: marbleTex };
  uniforms.uTurfTex = { value: turfTex ?? marbleTex };
  uniforms.uHasTurfTex = { value: turfTex ? 1.0 : 0.0 };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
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
      uniform vec3 uSunDirection;
      uniform sampler2D uMarbleTex;
      uniform sampler2D uTurfTex;
      uniform float uHasTurfTex;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float fcHash(vec3 p) {
        p = fract(p * vec3(127.1, 311.7, 74.7));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float fcNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(fcHash(i), fcHash(i + vec3(1,0,0)), u.x),
              mix(fcHash(i + vec3(0,1,0)), fcHash(i + vec3(1,1,0)), u.x), u.y),
          mix(mix(fcHash(i + vec3(0,0,1)), fcHash(i + vec3(1,0,1)), u.x),
              mix(fcHash(i + vec3(0,1,1)), fcHash(i + vec3(1,1,1)), u.x), u.y),
          u.z
        );
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);

        // Triplanar Carrara marble/travertine stone sampling
        vec3 mXZ = texture2D(uMarbleTex, vWorldPos.xz * 0.11).rgb;
        vec3 mXY = texture2D(uMarbleTex, vWorldPos.xy * 0.12).rgb;
        vec3 mYZ = texture2D(uMarbleTex, vWorldPos.zy * 0.12).rgb;
        vec3 blend = abs(N);
        blend = blend / max(blend.x + blend.y + blend.z, 0.001);
        vec3 stoneLinear = mXZ * blend.y + mXY * blend.z + mYZ * blend.x;

        float strata = fcNoise(vec3(vWorldPos.x * 0.18, vWorldPos.y * 0.55, vWorldPos.z * 0.18));
        stoneLinear *= mix(0.56, 1.05, strata);

        // Luminous turquoise-gold crystal veins deep on the floating island roots
        float veinSignal = fcNoise(vWorldPos * 0.34 + vec3(0.0, uTime * 0.03, 0.0));
        float crystalVein = smoothstep(0.76, 0.90, veinSignal) * (1.0 - smoothstep(-9.0, -1.5, vWorldPos.y));

        // Lush emerald moss/clover turf cap on upward-facing satellite islet tops & rim overhang
        vec3 turfCol = uHasTurfTex > 0.5
          ? texture2D(uTurfTex, vWorldPos.xz * 0.25).rgb
          : vec3(0.11, 0.32, 0.15);
        float topUpMask = smoothstep(0.35, 0.82, N.y) * smoothstep(-1.2, 1.2, vWorldPos.y);
        float rimMoss = smoothstep(-2.4, -0.1, vWorldPos.y) * smoothstep(0.28, 0.78, strata) * 0.65;
        float mossBlend = clamp(max(topUpMask, rimMoss), 0.0, 1.0);
        stoneLinear = mix(stoneLinear, turfCol, mossBlend);

        float NdotL = clamp(dot(N, L) * 0.65 + 0.35, 0.0, 1.0);
        float cloudBounce = clamp(-N.y * 0.6 + 0.4, 0.0, 1.0);
        vec3 bounceCol = vec3(0.46, 0.36, 0.30) * cloudBounce;

        vec3 col = stoneLinear * (vec3(0.26, 0.30, 0.42) + vec3(0.96, 0.86, 0.68) * NdotL * 0.76 + bounceCol);
        col += vec3(0.45, 0.88, 0.96) * crystalVein * 0.68;

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    side: THREE.DoubleSide,
    fog: true
  });
}

/**
 * 8. Classical Pearlescent Marble Architecture Material (Legacy ShaderMaterial fallback)
 */
export function createMarbleArchitectureMaterial(
  marbleTex: THREE.Texture,
  detailTex: THREE.Texture,
  sunDirection?: [number, number, number] | THREE.Vector3
): THREE.ShaderMaterial {
  const custom: Record<string, THREE.IUniform> = {
    uTime: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);
  uniforms.uMarbleTex = { value: marbleTex };
  uniforms.uDetailTex = { value: detailTex };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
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
      uniform vec3 uSunDirection;
      uniform sampler2D uMarbleTex;
      uniform sampler2D uDetailTex;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);

        vec3 mXZ = texture2D(uMarbleTex, vWorldPos.xz * 0.22).rgb;
        vec3 mXY = texture2D(uMarbleTex, vWorldPos.xy * 0.22).rgb;
        vec3 mYZ = texture2D(uMarbleTex, vWorldPos.zy * 0.22).rgb;
        vec3 w = abs(N);
        w = w / max(w.x + w.y + w.z, 0.001);
        vec3 marbleSrgb = mXZ * w.y + mXY * w.z + mYZ * w.x;

        vec3 dXY = texture2D(uDetailTex, vWorldPos.xy * 0.35).rgb;
        marbleSrgb *= mix(vec3(1.0), dXY * 1.03, 0.16);

        vec3 albedo = marbleSrgb * 0.72;

        float NdotL = clamp(dot(N, L), 0.0, 1.0);
        float wrapLight = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
        float skyHemi = N.y * 0.5 + 0.5;
        vec3 ambientFill = mix(vec3(0.24, 0.26, 0.36), vec3(0.32, 0.42, 0.58), skyHemi);
        float sss = pow(clamp(dot(-V, L) * 0.5 + 0.5, 0.0001, 1.0), 3.0) * 0.16;

        vec3 lit = albedo * (ambientFill * 0.82 + vec3(1.0, 0.91, 0.76) * (NdotL * 0.72 + wrapLight * 0.14));
        lit += vec3(0.96, 0.82, 0.66) * albedo * sss;

        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0001), 48.0);
        lit += vec3(1.0, 0.94, 0.82) * spec * 0.26;

        gl_FragColor = vec4(lit, 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

/**
 * 9. Burnished Celestial Gold Filigree Material (Legacy ShaderMaterial fallback)
 */
export function createCelestialGoldMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  emissiveBoost: number;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
    uEmissiveBoost: { value: customUniforms?.emissiveBoost ?? 0.08 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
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
      uniform vec3 uSunDirection;
      uniform float uEmissiveBoost;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(L + V);

        float NdotL = clamp(dot(N, L) * 0.65 + 0.35, 0.0, 1.0);
        float NdotV = max(dot(N, V), 0.0);
        float fresnel = pow(max(1.0 - NdotV, 0.0001), 3.0);
        float spec = pow(max(dot(N, H), 0.0001), 64.0);

        vec3 baseGold = vec3(0.76, 0.50, 0.14);
        vec3 brightGold = vec3(1.0, 0.82, 0.36);
        vec3 skyReflect = vec3(0.55, 0.72, 0.96);

        vec3 col = baseGold * (0.48 + 0.72 * NdotL);
        col += mix(brightGold, skyReflect, 0.28) * fresnel * 0.45;
        col += brightGold * spec * 1.15;
        col += vec3(0.95, 0.68, 0.24) * uEmissiveBoost;

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

/**
 * 10. Animated Glowing Celestial Floor Medallion
 */
export function createCelestialMedallionMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uRadiance: { value: 1.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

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
      uniform float uRadiance;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float lotus = sin(angle * 8.0 + uTime * 0.22) * 0.08 + cos(angle * 16.0 - uTime * 0.18) * 0.04;
        float ring1 = (1.0 - smoothstep(0.0, 0.05, abs(r - 0.84 - lotus * 0.4)));
        float ring2 = (1.0 - smoothstep(0.0, 0.045, abs(r - 0.54 + lotus * 0.5)));
        float star = (1.0 - smoothstep(0.0, 0.06, abs(r - 0.26 - abs(sin(angle * 4.0 - uTime * 0.28)) * 0.14)));
        float core = exp(-r * r * 14.0);

        float pulse = 0.85 + 0.15 * sin(uTime * 1.9);
        float glow = (ring1 * 0.85 + ring2 * 0.95 + star * 1.1 + core * 1.35) * pulse * uRadiance;

        vec3 marbleBase = vec3(0.46, 0.44, 0.45);
        vec3 goldGlow = vec3(1.0, 0.82, 0.36);
        vec3 aquaRune = vec3(0.54, 0.88, 0.98);
        vec3 col = marbleBase + mix(goldGlow, aquaRune, ring2 * 0.55) * glow * 0.82;

        float alpha = (1.0 - smoothstep(0.88, 1.0, r));
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    fog: true
  });
}

/**
 * 11. Crystal Reflecting Pool Water Shader:
 *     Micro-ripple normals, Schlick Fresnel reflections of golden temple & sky,
 *     diamond caustics on submerged marble bed, and coping-edge ripples.
 */
export function createCrystalWaterMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  skyTopColor: string | THREE.Color;
  horizonColor: string | THREE.Color;
  rectMode: boolean;
  reflectionTexture: THREE.Texture | null;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
    uSkyTopColor: { value: toColor(customUniforms?.skyTopColor, '#1e64c8') },
    uHorizonColor: { value: toColor(customUniforms?.horizonColor, '#b8cbe8') },
    uRectMode: { value: customUniforms?.rectMode ? 1.0 : 0.0 },
    tReflection: { value: customUniforms?.reflectionTexture ?? null },
    uHasReflection: { value: customUniforms?.reflectionTexture ? 1.0 : 0.0 },
    uTextureMatrix: { value: new THREE.Matrix4() }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uRectMode;
      uniform mat4 uTextureMatrix;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec4 vReflCoord;

      void main() {
        vUv = uv;
        vec3 p = position;
        float distCenter = uRectMode > 0.5
          ? max(abs(uv.x - 0.5), abs(uv.y - 0.5))
          : length(uv - 0.5);
        float ripple = sin(distCenter * 24.0 - uTime * 2.1) * 0.006 * (1.0 - smoothstep(0.28, 0.5, distCenter));
        float edgeWave = sin(distCenter * 44.0 + uTime * 1.7) * 0.003 * smoothstep(0.35, 0.49, distCenter);
        p.y += ripple + edgeWave;
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vWorldPos = worldPos.xyz;
        vReflCoord = uTextureMatrix * worldPos;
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
      uniform float uRectMode;
      uniform sampler2D tReflection;
      uniform float uHasReflection;

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec4 vReflCoord;

      float cwHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float cwNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(cwHash(i), cwHash(i + vec2(1.0, 0.0)), u.x),
          mix(cwHash(i + vec2(0.0, 1.0)), cwHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Multi-scale wind capillary ripples + concentric basin ripples
      float rippleHeight(vec2 xz, float r, vec2 centerDir) {
        float w1 = cwNoise(xz * 1.45 + vec2(uTime * 0.22, -uTime * 0.14));
        float w2 = cwNoise(xz * 3.4 - vec2(uTime * 0.16, uTime * 0.24));
        float w3 = cwNoise(xz * 7.8 + vec2(-uTime * 0.28, uTime * 0.16));
        float w4 = cwNoise(xz * 16.5 + vec2(uTime * 0.34, uTime * 0.22));
        float copingRipple = sin((1.0 - r) * 48.0 - uTime * 2.0) * smoothstep(0.78, 0.98, r) * 0.12;
        float centerRing = sin(r * 24.0 - uTime * 2.1) * (1.0 - smoothstep(0.0, 0.85, r)) * 0.10;
        return w1 * 0.38 + w2 * 0.30 + w3 * 0.20 + w4 * 0.12 + copingRipple + centerRing;
      }

      // Organic dappled FBM refracted light shimmer
      float diamondCaustic(vec2 uv) {
        vec2 p1 = uv * 1.45 + vec2(uTime * 0.14, -uTime * 0.10);
        vec2 p2 = uv * 2.65 + vec2(-uTime * 0.12, uTime * 0.15);
        float w1 = cwNoise(p1 + vec2(cwNoise(p2) * 0.75));
        float w2 = cwNoise(p2 * 1.4 - vec2(w1 * 0.65));
        float w3 = cwNoise(uv * 4.8 + vec2(uTime * 0.22, -uTime * 0.18));
        float shimmer = smoothstep(0.42, 0.84, w1 * 0.50 + w2 * 0.34 + w3 * 0.16);
        return shimmer * 0.45;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        vec2 uvCentered = vUv - 0.5;
        float r = uRectMode > 0.5
          ? max(abs(uvCentered.x), abs(uvCentered.y)) * 2.0
          : length(uvCentered) * 2.0;
        if (uRectMode < 0.5 && r > 1.0) discard;

        vec2 cDir = normalize(uvCentered + vec2(0.0001));
        float eps = 0.04;
        float hC = rippleHeight(p, r, cDir);
        float hX = rippleHeight(p + vec2(eps, 0.0), r, cDir);
        float hZ = rippleHeight(p + vec2(0.0, eps), r, cDir);

        // Mirror-calm reflecting canal & pool preserve sharp recognizable reflections while shimmering gently
        float normalAmp = uRectMode > 0.5 ? 0.36 : 0.78;
        vec3 N = normalize(vec3((hC - hX) * normalAmp, 1.0, (hC - hZ) * normalAmp));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDirection);
        vec3 R = reflect(-V, N);

        // True Schlick Fresnel for deep luminous mirror water (F0 = 0.025)
        float NdotV = max(dot(N, V), 0.0);
        float fresnel = 0.025 + 0.975 * pow(max(1.0 - NdotV, 0.0), 4.0);
        float reflMix = uRectMode > 0.5
          ? clamp(0.46 + fresnel * 0.50, 0.46, 0.96)
          : clamp(0.28 + fresnel * 0.66, 0.28, 0.93);

        // Rich procedural fallback reflection (golden sky, rainbow arc, marble dome, sakura & braziers)
        float skyH = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(uHorizonColor * 0.62, uSkyTopColor * 0.92, smoothstep(0.0, 0.44, skyH));
        float sunReflAlign = pow(max(dot(R, L), 0.0), 6.0);
        skyRefl += vec3(0.96, 0.66, 0.34) * sunReflAlign * 0.38;
        float rainbowBand = exp(-pow((R.y - 0.32) / 0.14, 2.0));
        vec3 rainbowSpectral = mix(vec3(0.48, 0.32, 0.86), vec3(0.92, 0.56, 0.24), clamp((R.y - 0.20) * 3.5, 0.0, 1.0));
        skyRefl += rainbowSpectral * rainbowBand * 0.28;

        vec3 toTemple = vec3(0.0, 4.5, -14.0) - vWorldPos;
        float templeDist = length(toTemple.xz);
        vec2 templeDirXZ = normalize(toTemple.xz);
        vec2 reflXZ = normalize(R.xz + vec2(0.0001));
        float alignXZ = max(dot(reflXZ, templeDirXZ), 0.0);
        float elevTemple = clamp(R.y, 0.0, 1.0);
        float inDomeProfile = smoothstep(0.84, 0.96, alignXZ) * smoothstep(0.01, 0.12, elevTemple) * (1.0 - smoothstep(0.20, 0.58, elevTemple));
        float columnStripes = 0.5 + 0.5 * cos((atan(reflXZ.x, -reflXZ.y) * 32.0));
        vec3 marbleReflCol = mix(vec3(0.86, 0.80, 0.74), vec3(1.0, 0.80, 0.36), smoothstep(0.18, 0.36, elevTemple));
        marbleReflCol *= 0.62 + 0.38 * columnStripes;
        float templeMask = inDomeProfile * clamp(22.0 / max(templeDist, 10.0), 0.35, 1.0);
        vec3 envRefl = mix(skyRefl, marbleReflCol, templeMask * 0.80);

        if (uRectMode > 0.5) {
          float borderBand = smoothstep(0.32, 0.86, abs(uvCentered.x) * 2.0);
          float sakuraDapple = 0.55 + 0.45 * cwNoise(vec2(p.x * 0.8, p.y * 0.6 + uTime * 0.12));
          envRefl = mix(envRefl, vec3(0.76, 0.46, 0.58), borderBand * sakuraDapple * 0.36);

          float brazierZ = abs(fract((p.y - 12.0) * 0.25 + 0.5) - 0.5) * 4.0;
          float fireCone = exp(-brazierZ * brazierZ * 2.6) * smoothstep(0.35, 0.94, abs(uvCentered.x) * 2.0);
          float fireFlicker = 0.78 + 0.22 * sin(uTime * 8.5 + p.y * 3.1) * cos(uTime * 5.3 + p.x * 4.0);
          float inCanalSpan = step(10.2, p.y) * step(p.y, 30.5);
          envRefl += vec3(1.18, 0.58, 0.14) * fireCone * fireFlicker * inCanalSpan * 0.52;
        } else {
          float sakuraFlank = smoothstep(0.35, 0.85, abs(reflXZ.x)) * smoothstep(0.02, 0.16, R.y) * (1.0 - smoothstep(0.16, 0.42, R.y));
          envRefl = mix(envRefl, vec3(0.84, 0.52, 0.64), sakuraFlank * 0.34);
        }

        // Live planar mirror reflection sampling (reflects sky, rainbow, marble colonnade, fountain & sakura!)
        if (uHasReflection > 0.5 && vReflCoord.w > 0.001) {
          vec2 distort = N.xz * (uRectMode > 0.5 ? 0.018 : 0.032);
          vec2 reflUv = (vReflCoord.xy / vReflCoord.w) + distort;
          vec2 clampedUv = clamp(reflUv, vec2(0.003), vec2(0.997));
          vec3 liveRefl = texture2D(tReflection, clampedUv).rgb;
          float uvValid = smoothstep(0.0, 0.04, reflUv.x) * (1.0 - smoothstep(0.96, 1.0, reflUv.x))
                        * smoothstep(0.0, 0.04, reflUv.y) * (1.0 - smoothstep(0.96, 1.0, reflUv.y));
          envRefl = mix(envRefl, liveRefl, 0.92 * uvValid);
        }

        // Crisp HDR sun specular glints + micro-sparkle
        float sunSpec = pow(max(dot(R, L), 0.0001), 180.0) * 1.85;
        float sunSoft = pow(max(dot(R, L), 0.0001), 28.0) * 0.18;

        // Deep luminous jewel-sapphire water absorption + underwater marble floor caustics
        vec3 refracted = refract(-V, N, 0.75);
        float depth = mix(0.52, 0.20, smoothstep(0.35, 0.98, r));
        vec2 floorXZ = p + refracted.xz * depth;
        float causticR = diamondCaustic(floorXZ + vec2(0.02, 0.0));
        float causticG = diamondCaustic(floorXZ);
        float causticB = diamondCaustic(floorXZ - vec2(0.02, 0.015));
        vec3 causticsRgb = vec3(causticR * 0.94, causticG * 1.02, causticB * 1.08);

        float floorR = length(floorXZ - vec2(0.0, 2.0));
        float mosaicRing = uRectMode > 0.5
          ? smoothstep(0.90, 0.99, abs(sin(floorXZ.x * 2.2)) * abs(sin(floorXZ.y * 2.2)))
          : smoothstep(0.90, 0.99, cos(floorR * 4.2)) * (1.0 - smoothstep(4.2, 5.2, floorR));
        vec3 deepAqua = vec3(0.014, 0.085, 0.155);
        vec3 shallowPearl = vec3(0.045, 0.19, 0.27);
        vec3 waterBody = mix(deepAqua, shallowPearl, smoothstep(0.42, 0.96, r) * 0.50 + hC * 0.12);
        waterBody = mix(waterBody, vec3(0.38, 0.30, 0.16), mosaicRing * 0.22 * (1.0 - r * 0.35));
        vec3 goldenCaustic = vec3(0.96, 0.76, 0.36) * (causticsRgb.r * 0.45 + causticsRgb.g * 0.55);
        vec3 aquaCaustic = vec3(0.28, 0.68, 0.84) * causticsRgb;
        waterBody += mix(aquaCaustic, goldenCaustic, 0.55) * 0.32;

        vec3 col = mix(waterBody, envRefl, reflMix);
        col += vec3(1.0, 0.88, 0.62) * (sunSpec + sunSoft);

        // Wet-marble shoreline meniscus darkening (clean natural contact shadow at water edge, zero milky rim!)
        float meniscus = smoothstep(0.88, 0.995, r);
        col = mix(col, col * 0.50, meniscus * 0.68);
        float edgeSparkle = smoothstep(0.94, 0.99, r) * pow(max(hC, 0.0), 3.0) * 0.14;
        col += vec3(0.72, 0.84, 0.94) * edgeSparkle;

        float edgeAlpha = uRectMode > 0.5
          ? (1.0 - smoothstep(0.94, 1.0, abs(uvCentered.x) * 2.0)) * (1.0 - smoothstep(0.96, 1.0, abs(uvCentered.y) * 2.0))
          : (1.0 - smoothstep(0.968, 1.0, r));
        float alpha = mix(0.84, 0.98, reflMix) * edgeAlpha;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    fog: true
  });
}

/**
 * 12. Cascading Heavenly Waterfall Shader (Multi-Octave Foam Normals + Fresnel Sky Reflections)
 */
export function createParadiseWaterfallMaterial(customUniforms?: Partial<{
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
      uniform vec3 uSunDirection;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float pwHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float pwNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(pwHash(i), pwHash(i + vec2(1.0, 0.0)), u.x),
          mix(pwHash(i + vec2(0.0, 1.0)), pwHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float pwFbm(vec2 p) {
        float sum = 0.0;
        float amp = 0.52;
        for (int i = 0; i < 4; i++) {
          sum += amp * pwNoise(p);
          p = p * 2.07 + vec2(7.3, 11.9);
          amp *= 0.5;
        }
        return sum;
      }

      void main() {
        // Multi-octave scrolling water heightfield for tangent-space normal perturbation & aerated foam
        vec2 warp = vec2(
          pwNoise(vec2(vUv.x * 5.0, vUv.y * 3.0 + uTime * 0.85)) - 0.5,
          pwNoise(vec2(vUv.x * 7.0 + 4.1, vUv.y * 4.0 + uTime * 1.15)) - 0.5
        ) * 0.22;
        float hC = pwFbm(vec2(vUv.x * 9.0 + warp.x, vUv.y * 5.5 + uTime * 1.95 + warp.y));
        float hU = pwFbm(vec2((vUv.x + 0.025) * 9.0 + warp.x, vUv.y * 5.5 + uTime * 1.95 + warp.y));
        float hV = pwFbm(vec2(vUv.x * 9.0 + warp.x, (vUv.y + 0.025) * 5.5 + uTime * 1.95 + warp.y));

        float fineStreak = pwFbm(vec2(vUv.x * 26.0 - warp.x * 2.0, vUv.y * 10.5 + uTime * 3.2));
        float cascade = hC * 0.62 + fineStreak * 0.38;

        // Perturbed world-space water normal for authentic Fresnel sky reflection + golden-hour specular glints
        vec3 baseN = normalize(vWorldNormal);
        vec3 upRef = abs(baseN.y) > 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        vec3 tanX = normalize(cross(upRef, baseN));
        vec3 tanY = cross(baseN, tanX);
        vec3 N = normalize(baseN + tanX * ((hC - hU) * 3.2) + tanY * ((hC - hV) * 2.6));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDirection);
        vec3 R = reflect(-V, N);
        float fresnel = 0.03 + 0.97 * pow(max(1.0 - abs(dot(N, V)), 0.0), 4.0);

        // Sky & golden sun reflection on liquid water sheet
        vec3 skyRefl = mix(vec3(0.68, 0.78, 0.92), vec3(0.24, 0.50, 0.88), clamp(R.y, 0.0, 1.0));
        float sunSpec = pow(max(dot(R, L), 0.0001), 64.0) * 1.35;

        // Organic FBM-feathered side edges & turbulent rock-split weir froth
        float edgeJitter = (hC - 0.5) * 0.28 + (fineStreak - 0.5) * 0.14;
        float sideFade = smoothstep(0.04, 0.28, vUv.x + edgeJitter) * (1.0 - smoothstep(0.72, 0.96, vUv.x + edgeJitter));
        float bottomDissolve = smoothstep(0.0, 0.36, vUv.y + (fineStreak - 0.5) * 0.12);
        float headFade = (1.0 - smoothstep(0.86, 1.0, vUv.y + (hC - 0.5) * 0.06));
        float weirTurbulence = exp(-pow((vUv.y - 0.72 + (hC - 0.5) * 0.08) * 9.0, 2.0)) * (0.35 + 0.65 * fineStreak);
        float mistPlume = 1.0 - smoothstep(0.04, 0.42, vUv.y);

        vec3 celestialAqua = mix(vec3(0.14, 0.48, 0.66), skyRefl, fresnel * 0.68);
        vec3 pearlFoam = vec3(0.98, 0.99, 1.02);
        float foamMask = smoothstep(0.36, 0.74, cascade + weirTurbulence * 0.48 + mistPlume * 0.55);

        vec3 col = mix(celestialAqua, pearlFoam, foamMask);
        col += vec3(1.0, 0.92, 0.72) * (sunSpec + smoothstep(0.68, 0.92, vUv.y) * 0.22);

        float alpha = clamp((0.54 + 0.44 * foamMask) * sideFade * (0.28 + 0.72 * bottomDissolve) * (0.34 + 0.66 * headFade), 0.0, 0.94);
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
 * 13. Photorealistic Silver-Cherry Bark PBR Material (`MeshStandardMaterial` + synchronized sway)
 */
export function createSakuraBarkMaterial(
  barkSet: PbrTextureSet,
  windSpeed: number,
  windStrength: number
): {
  material: THREE.MeshStandardMaterial;
  uniforms: { uTime: { value: number }; uWindSpeed: { value: number }; uWindStrength: { value: number } };
} {
  const uniforms = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: windSpeed },
    uWindStrength: { value: windStrength }
  };

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8a8a8'), // tints oak bark to silver-cherry mahogany bark
    map: barkSet.map,
    normalMap: barkSet.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: barkSet.roughnessMap,
    roughness: 0.92,
    aoMap: barkSet.aoMap,
    aoMapIntensity: 0.85,
    envMapIntensity: 0.65
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindSpeed = uniforms.uWindSpeed;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindSpeed;
        uniform float uWindStrength;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float bFlex = clamp(position.y / 6.0, 0.0, 1.0);
        bFlex *= bFlex;
        #ifdef USE_INSTANCING
          vec3 barkOrigin = instanceMatrix[3].xyz;
        #else
          vec3 barkOrigin = vec3(0.0);
        #endif
        float bSway = sin(uTime * uWindSpeed * 0.78 + barkOrigin.x * 0.21 + barkOrigin.z * 0.17) * uWindStrength * bFlex * 0.16;
        transformed.x += bSway;
        transformed.z += bSway * 0.55;`
      );
  };
  material.customProgramCacheKey = () => 'paradise-sakura-bark-v1';

  return { material, uniforms };
}

/**
 * 14. Alpha-Tested Sakura Blossom & Leaf Cluster Card Material (`MeshStandardMaterial` + backlit SSS + wind flutter)
 */
export function createSakuraFoliageCardMaterial(
  atlasTex: THREE.Texture,
  sunDir: THREE.Vector3,
  windSpeed: number,
  windStrength: number
): {
  material: THREE.MeshStandardMaterial;
  depthMaterial: THREE.MeshDepthMaterial;
  uniforms: {
    uTime: { value: number };
    uWindSpeed: { value: number };
    uWindStrength: { value: number };
    uSunDirection: { value: THREE.Vector3 };
  };
} {
  const uniforms = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: windSpeed },
    uWindStrength: { value: windStrength },
    uSunDirection: { value: sunDir.clone().normalize() }
  };

  const material = new THREE.MeshStandardMaterial({
    map: atlasTex,
    alphaTest: 0.40,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.0,
    envMapIntensity: 0.68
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
        varying vec3 vSakuraWorldPos;
        varying vec3 vSakuraWorldNormal;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        #ifdef USE_INSTANCING
          vSakuraWorldNormal = normalize((modelMatrix * instanceMatrix * vec4(objectNormal, 0.0)).xyz);
        #else
          vSakuraWorldNormal = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);
        #endif`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float sMask = clamp(uv.y, 0.0, 1.0);
        #ifdef USE_INSTANCING
          vec3 sOrigin = vec3(instanceMatrix[3].xyz);
        #else
          vec3 sOrigin = vec3(0.0);
        #endif
        float sPhase = sOrigin.x * 0.65 + sOrigin.z * 0.55 + sOrigin.y * 0.42;
        float branchSway = sin(uTime * uWindSpeed * 0.78 + sOrigin.x * 0.21 + sOrigin.z * 0.17) * uWindStrength * 0.12;
        float leafFlutter = (sin(uTime * (1.4 + uWindSpeed * 0.65) + sPhase) * 0.068
                           + cos(uTime * (2.6 + uWindSpeed * 0.85) + sPhase * 1.7) * 0.028) * max(uWindStrength, 0.15);
        transformed.x += branchSway + leafFlutter * sMask;
        transformed.y += leafFlutter * 0.36 * sMask;
        transformed.z += branchSway * 0.55;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          vSakuraWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vSakuraWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDirection;
        varying vec3 vSakuraWorldPos;
        varying vec3 vSakuraWorldNormal;`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 sViewDir = normalize(cameraPosition - vSakuraWorldPos);
        vec3 sSunDir = normalize(uSunDirection);
        vec3 sNorm = normalize(vSakuraWorldNormal);
        // Pink-ivory backlit subsurface scattering (SSS) + golden sun-kissed crown + soft blush shadow bounce
        float sBacklit = pow(clamp(dot(sViewDir, -sSunDir), 0.0, 1.0), 2.0);
        float sTopSun = clamp(dot(sNorm, sSunDir) * 0.5 + 0.5, 0.0, 1.0);
        float sRim = pow(clamp(1.0 - abs(dot(sNorm, sViewDir)), 0.0, 1.0), 2.2);
        vec3 sunlitCream = vec3(1.22, 1.02, 0.94);
        vec3 blushBounce = vec3(1.12, 0.78, 0.92);
        outgoingLight += diffuseColor.rgb * (
          sunlitCream * (sBacklit * 0.68 + sTopSun * 0.28) +
          blushBounce * (sRim * 0.24 + (1.0 - sTopSun) * 0.14)
        );
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => 'paradise-sakura-foliage-v1';

  const depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: atlasTex,
    alphaTest: 0.40,
    side: THREE.DoubleSide
  });

  return { material, depthMaterial, uniforms };
}

/**
 * Legacy blossom bark & crown exports retained for compatibility.
 */
export function createBlossomBarkMaterial(customUniforms?: Partial<{
  windSpeed: number;
  windStrength: number;
  sunDirection: [number, number, number] | THREE.Vector3;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: customUniforms?.windSpeed ?? 1.6 },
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
      void main() {
        vec3 p = position;
        float hFlex = clamp(position.y / 6.0, 0.0, 1.0);
        hFlex *= hFlex;
        #ifdef USE_INSTANCING
        vec3 basePos = instanceMatrix[3].xyz;
        float sway = sin(uTime * uWindSpeed * 0.8 + basePos.x * 0.21 + basePos.z * 0.17) * uWindStrength * hFlex * 0.18;
        p.x += sway;
        vec4 worldPos = instanceMatrix * vec4(p, 1.0);
        vec3 worldNormal = (instanceMatrix * vec4(normal, 0.0)).xyz;
        #else
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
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
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        float NdotL = clamp(dot(N, L) * 0.65 + 0.35, 0.0, 1.0);
        gl_FragColor = vec4(vec3(0.24, 0.18, 0.17) * (0.48 + 0.72 * NdotL), 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

export function createBlossomCrownMaterial(customUniforms?: Partial<{
  windSpeed: number;
  windStrength: number;
  sunDirection: [number, number, number] | THREE.Vector3;
}>): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: customUniforms?.windSpeed ?? 1.6 },
    uWindStrength: { value: customUniforms?.windStrength ?? 0.55 },
    uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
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
      uniform vec3 uSunDirection;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        float NdotL = clamp(dot(normalize(vWorldNormal), normalize(uSunDirection)) * 0.6 + 0.4, 0.0, 1.0);
        gl_FragColor = vec4(vec3(0.84, 0.54, 0.66) * (0.45 + 0.65 * NdotL), 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

/**
 * 15. Soaring White Doves Material (InstancedMesh with harmonic wing flapping)
 */
export function createWhiteDoveMaterial(customUniforms?: Partial<{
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
      varying float vWingSpan;

      void main() {
        vec3 p = position;
        float span = abs(p.x);
        vWingSpan = span;

        #ifdef USE_INSTANCING
        vec3 basePos = instanceMatrix[3].xyz;
        float phase = basePos.x * 0.19 + basePos.z * 0.27;
        #else
        float phase = 0.0;
        #endif

        float glideCycle = sin(uTime * 0.55 + phase);
        float flapActive = smoothstep(-0.1, 0.65, glideCycle);
        float beat = sin(uTime * 7.8 + phase * 3.4) * flapActive;
        p.y += span * (beat * 0.36 + 0.10);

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
      varying float vWingSpan;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float NdotL = abs(dot(N, L)) * 0.45 + 0.55;
        float rim = pow(max(1.0 - abs(dot(N, V)), 0.0001), 2.5) * 0.45;

        vec3 bodyPearl = vec3(0.68, 0.70, 0.76);
        vec3 wingTipGlow = vec3(0.90, 0.86, 0.80);
        vec3 col = mix(bodyPearl, wingTipGlow, clamp(vWingSpan * 0.85, 0.0, 1.0)) * NdotL;
        col += vec3(1.0, 0.90, 0.68) * rim;

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    side: THREE.DoubleSide,
    fog: true
  });
}

/**
 * 16. Drifting Glowing Blossom Petals (Points with curved rotated petal SDF)
 */
export function createBlossomPetalsMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: 1.6 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uWindSpeed;

      attribute float aPhase;
      attribute float aSize;
      attribute vec3 aColor;

      varying vec3 vColor;
      varying float vRot;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vRot = aPhase * 3.14 + uTime * (0.9 + mod(aPhase, 1.0) * 0.6);

        vec3 p = position;
        float speed = max(uWindSpeed, 0.4);
        float cycle = fract(aPhase * 0.17 + uTime * 0.032 * speed);
        p.y = mix(11.5, 0.35, cycle) + sin(uTime * 1.4 + aPhase * 2.1) * 0.42;
        p.x += sin(uTime * 0.52 * speed + aPhase) * 2.4 + (cycle - 0.5) * 4.5;
        p.z += cos(uTime * 0.46 * speed + aPhase * 1.3) * 2.4 + (cycle - 0.5) * 2.2;

        float edgeFade = smoothstep(0.0, 0.14, cycle) * (1.0 - smoothstep(0.82, 1.0, cycle));
        vAlpha = edgeFade * 0.92;

        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * (185.0 / max(-mvPosition.z, 1.5)), 2.5, 16.0);
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 vColor;
      varying float vRot;
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float cs = cos(vRot);
        float sn = sin(vRot);
        vec2 rc = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);

        rc.x *= 1.65;
        rc.y += rc.x * rc.x * 0.42;
        float d = length(rc);
        if (d > 0.46) discard;

        float soft = (1.0 - smoothstep(0.16, 0.46, d));
        vec3 col = vColor * (0.86 + 0.24 * (1.0 - d * 2.0));
        gl_FragColor = vec4(col, soft * vAlpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: true
  });
}

/**
 * 17. Golden Light Motes & Celestial Fireflies
 */
export function createGoldenLightMotesMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uRadiance: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aPhase;
      attribute float aSize;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.72 + aPhase) * 0.75;
        p.x += cos(uTime * 0.48 + aPhase * 1.4) * 0.65;
        p.z += sin(uTime * 0.54 + aPhase * 0.9) * 0.65;

        vAlpha = 0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * 2.2 + aPhase * 2.7));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * (160.0 / max(-mvPosition.z, 1.5)), 2.2, 13.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRadiance;
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 9.0) * (1.0 - smoothstep(0.08, 0.5, d));
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.42) * (0.95 * uRadiance), glow * vAlpha * 0.72);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * 18. Waterfall & Fountain Mist Spray Plumes (FBM-dissolved aerated mist, zero solid orbs)
 */
export function createWaterfallSprayMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      attribute float aPhase;
      attribute float aSize;
      varying float vAlpha;
      varying float vPhase;

      void main() {
        vPhase = aPhase;
        float life = fract(aPhase + uTime * 0.32);
        vec3 p = position;
        p.y += life * 2.8;
        p.x += sin(life * 5.0 + aPhase * 12.0) * (0.35 + life * 0.85);
        p.z += cos(life * 4.5 + aPhase * 9.0) * (0.35 + life * 0.85);

        vAlpha = smoothstep(0.0, 0.22, life) * (1.0 - smoothstep(0.30, 1.0, life)) * 0.34;
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * (1.0 + life * 1.2) * (120.0 / max(-mvPosition.z, 2.5)), 4.0, 24.0);
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying float vAlpha;
      varying float vPhase;

      float wsHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float wsNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wsHash(i), wsHash(i + vec2(1.0, 0.0)), u.x),
          mix(wsHash(i + vec2(0.0, 1.0)), wsHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float wisp = wsNoise(gl_PointCoord * 5.5 + vec2(vPhase * 13.7, -uTime * 0.9));
        float radial = pow(max(1.0 - d * 2.0, 0.0001), 2.2);
        float mist = radial * smoothstep(0.24, 0.78, wisp);
        if (mist < 0.02) discard;
        gl_FragColor = vec4(vec3(0.88, 0.95, 1.0), mist * vAlpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: true
  });
}

/**
 * 19. Swirling Frothy Waterfall Plunge Mist Pool Shader
 */
export function createWaterfallMistPoolMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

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
        float r = length(uv - 0.5) * 2.0;
        p.y += sin(r * 10.0 - uTime * 2.4) * 0.14 * (1.0 - r * 0.5);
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
      varying vec2 vUv;
      varying vec3 vWorldPos;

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
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0) discard;

        float ang = atan(c.y, c.x);
        float swirl = mpNoise(vec2(r * 5.0 - uTime * 0.75, ang * 2.2 + uTime * 0.18));
        float rings = 0.5 + 0.5 * sin(r * 18.0 - uTime * 2.8 + swirl * 2.4);
        float radialFade = (1.0 - smoothstep(0.18, 1.0, r));
        float foam = smoothstep(0.28, 0.82, swirl * 0.62 + rings * 0.38);

        vec3 aquaMist = vec3(0.48, 0.84, 0.94);
        vec3 sunFoam = vec3(1.02, 0.99, 0.95);
        vec3 col = mix(aquaMist, sunFoam, foam);
        float alpha = radialFade * (0.34 + 0.48 * foam);
        if (alpha < 0.01) discard;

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
 * 20. Hanging Island Trailing Vines & Blossom Tendrils Material
 */
export function createHangingVineMaterial(
  windSpeed = 1.6,
  windStrength = 0.55,
  sunDirection?: [number, number, number] | THREE.Vector3
): THREE.ShaderMaterial {
  const custom: Record<string, THREE.IUniform> = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: windSpeed },
    uWindStrength: { value: windStrength },
    uSunDirection: { value: resolveSunDir(sunDirection) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uWindSpeed;
      uniform float uWindStrength;
      varying float vDropFrac;
      varying float vLeafZone;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      void main() {
        #ifdef USE_INSTANCING_COLOR
        vInstanceColor = instanceColor;
        #endif
        vec3 p = position;
        // local position hangs from y=0 down to y=-1.0
        float drop = clamp(-p.y, 0.0, 1.0);
        vDropFrac = drop;
        vLeafZone = uv.x;

        #ifdef USE_INSTANCING
        vec3 origin = instanceMatrix[3].xyz;
        #else
        vec3 origin = vec3(0.0);
        #endif

        float phase = origin.x * 0.27 + origin.z * 0.31;
        float sway = sin(uTime * uWindSpeed * 0.95 + phase + drop * 2.2) * uWindStrength * (drop * drop) * 0.34;
        float crossSway = cos(uTime * uWindSpeed * 0.72 + phase * 1.4 + drop * 1.7) * uWindStrength * (drop * drop) * 0.22;
        p.x += sway;
        p.z += crossSway;

        #ifdef USE_INSTANCING
        vec4 worldPos = instanceMatrix * vec4(p, 1.0);
        vec3 wn = (instanceMatrix * vec4(normal, 0.0)).xyz;
        #else
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vec3 wn = (modelMatrix * vec4(normal, 0.0)).xyz;
        #endif

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(wn);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;
      varying float vDropFrac;
      varying float vLeafZone;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotL = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
        float backlit = pow(clamp(dot(-V, L), 0.0, 1.0), 2.2) * 0.45;

        vec3 deepIvy = vec3(0.14, 0.34, 0.16);
        vec3 sunlitTip = vec3(0.42, 0.66, 0.28);
        vec3 blossomTip = vec3(0.98, 0.72, 0.82);

        vec3 baseCol = mix(deepIvy, sunlitTip, vDropFrac * 0.85);
        // Subtle cherry-pink blossom tips along trailing vine ends
        float budMask = smoothstep(0.68, 0.95, vLeafZone) * smoothstep(0.45, 0.90, vDropFrac);
        baseCol = mix(baseCol, blossomTip, budMask);

        #ifdef USE_INSTANCING_COLOR
        baseCol *= vInstanceColor;
        #endif

        vec3 col = baseCol * (0.45 + 0.70 * NdotL) + sunlitTip * backlit * vDropFrac;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    side: THREE.DoubleSide,
    fog: true
  });
}

/**
 * 21. Floating Sakura Petals Resting & Drifting on Fountain Water (`InstancedMesh`)
 */
export function createFloatingWaterPetalsMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      attribute float aPhase;
      varying float vPhase;
      varying vec3 vNormal;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      void main() {
        vPhase = aPhase;
        #ifdef USE_INSTANCING_COLOR
        vInstanceColor = instanceColor;
        #endif

        vec3 p = position;

        // Gentle circular water-eddy drift & subtle wave bob on basin surface
        float driftAngle = uTime * 0.14 + aPhase * 6.2831;
        float eddyR = 0.22;
        vec3 worldOffset = vec3(
          cos(driftAngle) * eddyR,
          sin(uTime * 1.9 + aPhase * 12.0) * 0.008,
          sin(driftAngle) * eddyR
        );

        #ifdef USE_INSTANCING
        vec4 worldPos = instanceMatrix * vec4(p, 1.0);
        worldPos.xyz += worldOffset;
        vNormal = normalize((instanceMatrix * vec4(normal, 0.0)).xyz);
        #else
        vec4 worldPos = modelMatrix * vec4(p, 1.0) + vec4(worldOffset, 0.0);
        vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        #endif

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying float vPhase;
      varying vec3 vNormal;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      void main() {
        vec3 col = vec3(0.98, 0.78, 0.86);
        #ifdef USE_INSTANCING_COLOR
        col *= vInstanceColor;
        #endif
        float topLit = 0.78 + 0.22 * abs(vNormal.y);
        gl_FragColor = vec4(col * topLit, 0.96);
        #include <fog_fragment>
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    fog: true
  });
}

/**
 * 16. "Your Name" (Kimi no Na wa) Animated Sparkling Shooting Stars & Comet Streaks
 */
export function createYourNameShootingStarsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSpeed;
      varying vec2 vUv;
      varying float vLife;
      varying float vPhase;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif
      uniform float uTime;

      void main() {
        vUv = uv;
        vPhase = aPhase;
        #ifdef USE_INSTANCING_COLOR
        vInstanceColor = instanceColor;
        #endif

        float cycle = fract(uTime * aSpeed + aPhase);
        vLife = cycle;
        // Glide forward along local -Z / +X streak axis over each meteor's lifetime
        vec3 p = position;
        p.x += (cycle - 0.5) * 84.0;
        p.y -= (cycle - 0.5) * 32.0;

        #ifdef USE_INSTANCING
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
        #else
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        #endif
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vLife;
      varying float vPhase;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      void main() {
        // Tapered streak: u = 1 is bright sparkling meteor head, u = 0 is fading comet tail
        float head = exp(-pow((vUv.x - 0.94) * 14.0, 2.0));
        float tail = pow(clamp(vUv.x, 0.0, 1.0), 2.4) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
        float radial = exp(-pow((vUv.y - 0.5) * 4.4, 2.0));
        float fadeEnv = smoothstep(0.0, 0.14, vLife) * (1.0 - smoothstep(0.72, 1.0, vLife));
        float sparkle = 0.72 + 0.28 * sin(uTime * 11.0 + vPhase * 40.0 + vUv.x * 16.0);

        vec3 baseCol = vec3(0.82, 0.68, 1.0);
        #ifdef USE_INSTANCING_COLOR
        baseCol = mix(baseCol, vInstanceColor, 0.75);
        #endif
        vec3 col = mix(baseCol, vec3(1.0, 0.98, 1.0), clamp(head * 1.4, 0.0, 1.0));
        float alpha = (tail * 0.78 + head * 1.35) * radial * fadeEnv * sparkle;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col * 1.45, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * 17. Intense Radiant Angel Aura & Shimmering Divine Veil (hào quang mạnh & chói lung linh)
 */
export function createAngelAuraMaterial(tint = '#fff5d6'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uTint: { value: new THREE.Color(tint) }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTint;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        // Intense HDR center-radiant divine glow fading smoothly to 0.0 at silhouette (zero hard bubble edge)
        float innerCore = pow(clamp(ndv, 0.0, 1.0), 4.2);
        float outerVeil = pow(clamp(ndv, 0.0, 1.0), 2.1);
        float pulse = 0.86 + 0.14 * sin(uTime * 2.2 + vUv.y * 6.0);
        float verticalSoft = smoothstep(0.04, 0.30, vUv.y) * (1.0 - smoothstep(0.62, 0.97, vUv.y));
        float shimmer = 0.82 + 0.18 * sin(vUv.x * 28.0 + uTime * 3.4) * cos(vUv.y * 18.0 - uTime * 2.5);
        float sparkle = pow(hash21(floor(vUv * 42.0) + floor(uTime * 4.0) * 0.17), 16.0) * 1.4;

        vec3 col = mix(uTint, vec3(1.0, 0.99, 0.94), innerCore) * (1.85 + innerCore * 1.65 + sparkle);
        float alpha = clamp((innerCore * 0.68 + outerVeil * 0.34) * verticalSoft * pulse * shimmer, 0.0, 0.95);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * 18. Animated Layered Misty Fountain Waterfall Sheets & Ribbons (Feathered Edges + Aerated Spray)
 */
export function createFountainWaterJetMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 }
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
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float fwHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float fwNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(fwHash(i), fwHash(i + vec2(1.0, 0.0)), u.x),
          mix(fwHash(i + vec2(0.0, 1.0)), fwHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fwFbm(vec2 p) {
        float s = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          s += a * fwNoise(p);
          p = p * 2.07 + vec2(7.3, 11.9);
          a *= 0.5;
        }
        return s;
      }

      void main() {
        // vUv.x across droplet stream width [0..1], vUv.y along water trajectory [0..1]
        float flowT = vUv.y;
        float latCenter = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
        float latFeather = pow(max(latCenter, 0.0), 1.85);

        float warp = (fwNoise(vec2(vUv.x * 7.0, flowT * 5.0 - uTime * 1.6)) - 0.5) * 0.18;
        // High-frequency vertical water filament breakup so streams read as cascading droplets & mist, not flat ribbons
        float filaments = 0.5 + 0.5 * sin((vUv.x + warp * 0.35) * 34.0 + sin(flowT * 8.0 - uTime * 3.6) * 1.4);
        float filamentMask = pow(filaments, 1.45);
        float streamA = fwFbm(vec2(vUv.x * 13.0 + warp, flowT * 6.0 - uTime * 3.1));
        float streamB = fwFbm(vec2(vUv.x * 28.0 - warp * 1.4, flowT * 11.0 - uTime * 4.8));
        float dropletBreakup = smoothstep(0.32, 0.80, streamA * 0.52 + streamB * 0.48) * (0.35 + 0.65 * filamentMask);

        float endDissolve = smoothstep(0.0, 0.10, flowT) * (1.0 - smoothstep(0.72, 1.0, flowT - (streamA - 0.5) * 0.18));
        float sparkle = pow(max(streamA * streamB * filamentMask, 0.0001), 2.4) * 1.65;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = 0.04 + 0.96 * pow(max(1.0 - abs(dot(N, V)), 0.0), 3.0);
        vec3 skyWater = mix(vec3(0.24, 0.56, 0.74), vec3(0.84, 0.93, 1.0), fresnel * 0.72);

        vec3 waterCol = mix(skyWater, vec3(0.95, 0.98, 1.02), dropletBreakup * 0.72);
        waterCol += vec3(1.0, 0.94, 0.80) * sparkle * 0.65;

        float alpha = (0.06 + dropletBreakup * 0.42 + sparkle * 0.16) * latFeather * endDissolve;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(waterCol, clamp(alpha, 0.0, 0.62));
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
 * 18b. Concentric Misty Fountain Splash Ring Shader
 */
export function createFountainSplashRingMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying vec2 vUv;

      float srHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float srNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(srHash(i), srHash(i + vec2(1.0, 0.0)), u.x),
          mix(srHash(i + vec2(0.0, 1.0)), srHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        // vUv.y is radial across ring [0..1], vUv.x is angular around ring [0..1]
        float radial = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265);
        float ripple = 0.5 + 0.5 * sin(vUv.y * 24.0 - uTime * 5.6);
        float foamA = srNoise(vec2(vUv.x * 42.0 + uTime * 0.35, vUv.y * 8.0 - uTime * 2.1));
        float foamB = srNoise(vec2(vUv.x * 84.0 - uTime * 0.25, vUv.y * 14.0 - uTime * 3.2));
        float foam = foamA * 0.6 + foamB * 0.4;
        float mask = pow(max(radial, 0.0), 1.7) * smoothstep(0.34, 0.82, foam * 0.64 + ripple * 0.36);
        if (mask < 0.015) discard;
        vec3 col = mix(vec3(0.66, 0.86, 0.96), vec3(0.98, 0.99, 1.0), foam);
        gl_FragColor = vec4(col, mask * 0.50);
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
 * 19. Photorealistic Volumetric FBM Cumulus Cloud Puff Billboard Material
 *     (True cauliflower cloud ridges, Beer-Lambert self-shadowing, Henyey-Greenstein silver-lining,
 *      zero hard polygon/sphere edges!)
 */
export function createPhotorealCloudPuffMaterial(
  sunDirection?: [number, number, number] | THREE.Vector3,
  horizonColor = '#b8cbe8'
): THREE.ShaderMaterial {
  const custom: Record<string, THREE.IUniform> = {
    uTime: { value: 0.0 },
    uSunDirection: { value: resolveSunDir(sunDirection) },
    uHorizonColor: { value: new THREE.Color(horizonColor) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute float aSeed;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vWorldPos;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstColor;
      #endif

      void main() {
        vUv = uv;
        vSeed = aSeed;
        #ifdef USE_INSTANCING_COLOR
        vInstColor = instanceColor;
        #endif

        // Extract instance world center & scale for clean camera-facing volumetric billboard
        #ifdef USE_INSTANCING
        vec3 instCenter = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float sx = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
        float sy = length(vec3(instanceMatrix[1][0], instanceMatrix[1][1], instanceMatrix[1][2]));
        #else
        vec3 instCenter = vec3(modelMatrix[3][0], modelMatrix[3][1], modelMatrix[3][2]);
        float sx = 1.0;
        float sy = 1.0;
        #endif

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 billUp = normalize(mix(camUp, vec3(0.0, 1.0, 0.0), 0.35));
        vec3 worldP = instCenter + camRight * position.x * sx + billUp * position.y * sy;
        vWorldPos = worldP;

        vec4 mvPosition = viewMatrix * vec4(worldP, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uSunDirection;
      uniform vec3 uHorizonColor;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vWorldPos;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstColor;
      #endif

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbmCumulus(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.07 + vec2(13.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 q = (vUv - 0.5) * 2.0;
        vec2 shaped = vec2(q.x * 0.92, q.y * 1.08 + 0.08);
        float radial = length(shaped);
        if (radial > 1.04) discard;

        float lobeC = exp(-dot(shaped - vec2(0.0, 0.05), shaped - vec2(0.0, 0.05)) * 2.6);
        float lobeL = exp(-dot(shaped - vec2(-0.36, -0.14), shaped - vec2(-0.36, -0.14)) * 3.8);
        float lobeR = exp(-dot(shaped - vec2(0.38, -0.10), shaped - vec2(0.38, -0.10)) * 3.6);
        float lobeTop = exp(-dot(shaped - vec2(0.05, 0.34), shaped - vec2(0.05, 0.34)) * 4.4);
        float baseMass = max(max(lobeC, lobeTop * 0.92), max(lobeL, lobeR) * 0.88);

        vec2 seedOff = vec2(vSeed * 37.3, vSeed * 19.1);
        vec2 drift = vec2(uTime * 0.015, uTime * 0.004);
        vec2 p = q * 2.45 + seedOff + drift;
        vec2 warp = vec2(fbmCumulus(p + vec2(1.7, 3.2)), fbmCumulus(p + vec2(5.2, 1.3)));
        float billow = fbmCumulus(p + warp * 0.85);
        float microWisp = fbmCumulus(p * 2.7 - warp * 0.5);

        float density = baseMass * 1.28 + (billow - 0.46) * 0.92 + (microWisp - 0.5) * 0.32;
        float edgeMask = (1.0 - smoothstep(0.46, 1.0, radial));
        float alpha = smoothstep(0.45, 0.60, density) * edgeMask;
        if (alpha < 0.02) discard;

        vec2 sunStep = vec2(0.18, 0.28);
        float billowSun = fbmCumulus(p + sunStep + warp * 0.85);
        float densitySun = baseMass * 1.14 + (billowSun - 0.46) * 0.92;
        float opticalDepth = clamp((densitySun - density) * 3.1 + (0.50 - q.y) * 1.08, 0.0, 2.0);
        float beer = exp(-opticalDepth * 1.95);
        float ridgeDetail = smoothstep(0.32, 0.72, billow) * smoothstep(-0.30, 0.68, q.y);

        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        float cosTheta = dot(viewDir, normalize(uSunDirection));
        float hg = 0.25 / pow(max(1.0 + 0.45 - 1.32 * cosTheta, 0.12), 1.5);
        float silverLining = smoothstep(0.10, 0.72, 1.0 - alpha) * smoothstep(-0.05, 0.65, q.y + 0.22) * (0.55 + hg * 0.65);

        // Golden-hour cumulus palette calibrated below bloom threshold with rich cerulean shadows
        vec3 sunlitTop = vec3(0.95, 0.92, 0.86);
        vec3 warmMid = vec3(0.76, 0.82, 0.91);
        vec3 deepShadow = vec3(0.31, 0.43, 0.68);

        float lightTerm = clamp(beer * 0.78 + ridgeDetail * 0.36 + smoothstep(-0.46, 0.60, q.y) * 0.32, 0.0, 1.0);
        vec3 cloudCol = mix(deepShadow, warmMid, smoothstep(0.05, 0.54, lightTerm));
        cloudCol = mix(cloudCol, sunlitTop, smoothstep(0.46, 0.92, lightTerm));
        cloudCol += vec3(0.98, 0.84, 0.62) * silverLining * 0.45;

        #ifdef USE_INSTANCING_COLOR
        cloudCol *= mix(vec3(1.0), vInstColor, 0.18);
        #endif

        gl_FragColor = vec4(cloudCol, alpha * 0.96);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide
  });
}

/**
 * 20. Soft Celestial Monument Nimbus Glow (subtle golden-hour atmospheric halo, zero harsh spike blasts)
 */
export function createAngelSunburstMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 }
    },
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
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float softCore = exp(-r * r * 7.5);
        float outerMist = exp(-r * 3.4) * (1.0 - smoothstep(0.28, 1.0, r));
        float pulse = 0.90 + 0.10 * sin(uTime * 1.8);

        vec3 colCore = vec3(1.0, 0.92, 0.72);
        vec3 colAmber = vec3(0.96, 0.76, 0.46);
        vec3 col = mix(colAmber, colCore, softCore);

        float alpha = clamp((softCore * 0.34 + outerMist * 0.18) * pulse, 0.0, 0.45);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * 21. Layered Turbulent Golden-Amber Marble Brazier Fire Shader (Animated FBM Tongues + Ember Sparks)
 */
export function createGoldenBrazierFlameMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        #ifdef USE_INSTANCING
        vSeed = instanceMatrix[3].x * 0.73 + instanceMatrix[3].z * 0.41;
        #else
        vSeed = 0.0;
        #endif
        p.x += sin(uTime * 7.2 + h * 5.2 + vSeed + position.z * 8.0) * 0.065 * h * h;
        p.z += cos(uTime * 6.1 + h * 4.4 + vSeed * 1.3 + position.x * 8.0) * 0.065 * h * h;
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        #ifdef USE_INSTANCING
        worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
        #endif
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;

      float bfHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.31);
        return fract(p.x * p.y);
      }

      float bfNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(bfHash(i), bfHash(i + vec2(1.0, 0.0)), u.x),
          mix(bfHash(i + vec2(0.0, 1.0)), bfHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float bfFbm(vec2 p) {
        float s = 0.0;
        float a = 0.54;
        for (int i = 0; i < 4; i++) {
          s += a * bfNoise(p);
          p = p * 2.12 + vec2(5.7, 9.3);
          a *= 0.5;
        }
        return s;
      }

      void main() {
        float h = clamp(vUv.y, 0.0, 1.0);
        // Smooth radial-safe UV envelope across curved/crossed flame plumes (zero sharp quad corners)
        float radX = abs(vUv.x - 0.5) * 2.0;
        float edgeMask = pow(max(1.0 - radX * radX, 0.0), 1.6);

        vec2 fCoord = vec2((vUv.x - 0.5) * 3.4 + vSeed, h * 3.0 - uTime * 3.8);
        float turbA = bfFbm(fCoord);
        float turbB = bfFbm(fCoord * 2.3 - vec2(sin(uTime * 1.5) * 0.3, uTime * 3.1));
        float fireNoise = turbA * 0.62 + turbB * 0.38;

        float flicker = 0.85 + 0.15 * sin(uTime * 11.0 + vSeed * 4.0 + h * 6.0);
        float widthEnv = (0.90 - pow(h, 0.78) * 0.72) * (0.68 + fireNoise * 0.58);
        float flameBody = smoothstep(widthEnv, widthEnv * 0.08, radX) * edgeMask;
        float baseFade = smoothstep(0.0, 0.14, h);
        float tipCarve = smoothstep(1.0, 0.24 + fireNoise * 0.42, h);
        float tongue = flameBody * baseFade * tipCarve;

        // Rising glowing ember sparks inside flame plume
        float spark = pow(max(bfNoise(vec2(vUv.x * 18.0 + vSeed, h * 15.0 - uTime * 6.2)), 0.0), 9.0)
                    * smoothstep(0.18, 0.65, h) * (1.0 - smoothstep(0.72, 1.0, h)) * edgeMask * 1.6;

        // Incandescent white-gold core -> fiery amber-orange -> deep ember-crimson outer wisps
        float heat = clamp((1.0 - radX * 0.85) * (1.0 - h * 0.62) * (0.58 + fireNoise * 0.58), 0.0, 1.0);
        vec3 outerCrimson = vec3(0.96, 0.16, 0.02);
        vec3 midAmber = vec3(1.36, 0.52, 0.06);
        vec3 innerGold = vec3(1.85, 1.24, 0.36);
        vec3 col = mix(outerCrimson, midAmber, smoothstep(0.12, 0.52, heat));
        col = mix(col, innerGold, smoothstep(0.52, 0.94, heat));
        col *= flicker;
        col += vec3(1.65, 0.90, 0.22) * spark;

        float alpha = clamp(tongue * 0.68 + spark * 0.45, 0.0, 0.84);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: true
  });
}

/**
 * 22. Deep Aerial-Perspective Distant Alpine & Citadel Horizon Silhouette Shader
 *     (Replaces bare sandy-tan horizon cutoff with layered misty alpine ridges & golden sunset rim!)
 */
export function createDistantHorizonSilhouetteMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  fogColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDirection: { value: resolveSunDir(customUniforms?.sunDirection) },
      uFogColor: { value: toColor(customUniforms?.fogColor, '#c8d8f0') }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vElevNorm;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        vElevNorm = clamp((worldPos.y + 12.0) / 56.0, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDirection;
      uniform vec3 uFogColor;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vElevNorm;

      void main() {
        vec3 L = normalize(uSunDirection);
        vec3 N = normalize(vWorldNormal);
        vec3 dir = normalize(vWorldPos);
        float sunAlign = max(dot(dir, L), 0.0);
        float NdotL = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);

        // Deep aerial perspective: cool cerulean-indigo mountain base -> misty lavender ridge -> warm golden rim
        vec3 ridgeShadow = vec3(0.34, 0.45, 0.68);
        vec3 ridgeMid = vec3(0.54, 0.64, 0.83);
        vec3 sunWarmRim = vec3(0.92, 0.75, 0.58);

        vec3 mountainCol = mix(ridgeShadow, ridgeMid, vElevNorm * 0.72 + NdotL * 0.28);
        mountainCol = mix(mountainCol, sunWarmRim, pow(sunAlign, 2.5) * (0.28 + 0.45 * vElevNorm));

        // Base blends cleanly into cloud sea haze; distant peaks soften into atmospheric horizon fog
        float baseHaze = smoothstep(0.0, 0.34, vElevNorm);
        vec3 col = mix(uFogColor * 0.88, mountainCol, baseHaze * 0.78);
        float alpha = smoothstep(0.02, 0.22, vElevNorm) * 0.88;
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide
  });
}

/**
 * 23. Rising Glowing Brazier Ember Sparks (`THREE.Points` with AdditiveBlending)
 */
export function createBrazierEmberSparksMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      attribute float aPhase;
      attribute float aSize;
      varying float vLife;
      varying float vPhase;

      void main() {
        vPhase = aPhase;
        float life = fract(aPhase + uTime * 0.45);
        vLife = life;
        vec3 p = position;
        p.y += life * 1.85;
        p.x += sin(life * 9.0 + aPhase * 18.0) * (0.08 + life * 0.24);
        p.z += cos(life * 8.0 + aPhase * 14.0) * (0.08 + life * 0.24);

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * (1.0 - life * 0.55) * (135.0 / max(-mvPosition.z, 1.2)), 1.5, 9.0);
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying float vLife;
      varying float vPhase;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float core = exp(-d * d * 18.0);
        float fade = smoothstep(0.0, 0.14, vLife) * (1.0 - smoothstep(0.35, 1.0, vLife));
        float twinkle = 0.65 + 0.35 * sin(uTime * 14.0 + vPhase * 42.0);
        vec3 col = mix(vec3(1.4, 0.42, 0.06), vec3(1.85, 1.22, 0.32), core);
        gl_FragColor = vec4(col, core * fade * twinkle * 0.92);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true
  });
}

/**
 * 24. Warm Golden Brazier Firelight Bounce Pools on Nearby Marble Tiles
 */
export function createBrazierBouncePoolMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING
        vSeed = instanceMatrix[3].x * 0.71 + instanceMatrix[3].z * 0.43;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
        vSeed = 0.0;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        #endif
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;

      void main() {
        float r = length(vUv - 0.5) * 2.0;
        if (r > 1.0) discard;
        float falloff = exp(-r * r * 3.8) * (1.0 - smoothstep(0.55, 1.0, r));
        float flicker = 0.86 + 0.14 * sin(uTime * 8.4 + vSeed * 5.0) * cos(uTime * 5.2 + vSeed * 3.1);
        vec3 bounceCol = mix(vec3(1.0, 0.46, 0.10), vec3(1.25, 0.78, 0.24), exp(-r * r * 6.0));
        gl_FragColor = vec4(bounceCol * flicker, falloff * 0.34);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true
  });
}

/**
 * 25. Parabolic Fountain Droplet Spray & Aerated Splash Particles (`THREE.Points`)
 */
export function createFountainDropletSprayMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      attribute float aPhase;
      attribute float aSize;
      attribute vec3 aVel;
      varying float vLife;
      varying float vPhase;

      void main() {
        vPhase = aPhase;
        float life = fract(aPhase + uTime * 0.62);
        vLife = life;
        vec3 p = position + aVel * life + vec3(0.0, -4.4 * life * life, 0.0);

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * (0.85 + life * 0.65) * (140.0 / max(-mvPosition.z, 1.5)), 2.2, 16.0);
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying float vLife;
      varying float vPhase;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float droplet = exp(-d * d * 12.0) * (1.0 - smoothstep(0.14, 0.5, d));
        float glint = 0.75 + 0.25 * sin(uTime * 10.0 + vPhase * 32.0);
        float fade = smoothstep(0.0, 0.10, vLife) * (1.0 - smoothstep(0.68, 1.0, vLife));
        vec3 col = mix(vec3(0.74, 0.90, 0.98), vec3(1.0, 0.98, 0.92), droplet * glint);
        gl_FragColor = vec4(col, droplet * fade * 0.62);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: true
  });
}
