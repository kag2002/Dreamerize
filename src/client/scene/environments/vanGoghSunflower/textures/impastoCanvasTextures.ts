import * as THREE from 'three';
import {
  LANDMARKS,
  WORLD_TERRAIN_RADIUS,
  createSeededRng,
  getCanalDistance,
  getPathDistance,
} from '../sunflowerTerrain';

export interface ImpastoTextureBundle {
  /** Dedicated architectural impasto brushstroke maps (repeat = 1x1, NEVER mutated by terrain!) */
  brushAlbedo: THREE.Texture;
  brushNormal: THREE.Texture;
  brushRoughness: THREE.Texture;
  /** Dedicated terrain brushstroke maps (high-repeat tiled across 500m valley) */
  terrainBrushAlbedo: THREE.Texture;
  terrainBrushNormal: THREE.Texture;
  terrainBrushRoughness: THREE.Texture;
  cypressFoliage: THREE.Texture;
  oliveFoliage: THREE.Texture;
  easelPainting: THREE.Texture;
  pollenGlow: THREE.Texture;
  contactShadow: THREE.Texture;
  pathMask: THREE.DataTexture;
  dispose: () => void;
}

function makeFallbackTexture(
  r: number,
  g: number,
  b: number,
  a: number,
  isColor: boolean,
  repeatWrap = false,
): THREE.DataTexture {
  const data = new Uint8Array([r, g, b, a]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeatWrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function tryCreateCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

/** Draw a bold, tactile oil-paint palette-knife stroke with bristle ridges and espresso-umber under-edge */
function drawImpastoStroke(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
  color: string,
  highlight: string,
  shadow: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Thick cast ridge shadow under the oil dab
  ctx.fillStyle = shadow;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(-length * 0.5 + 1.8, -width * 0.5 + 2.2, length, width, width * 0.38);
  } else {
    ctx.rect(-length * 0.5 + 1.8, -width * 0.5 + 2.2, length, width);
  }
  ctx.fill();

  // Main body of oil stroke
  ctx.fillStyle = color;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(-length * 0.5, -width * 0.5, length, width, width * 0.38);
  } else {
    ctx.rect(-length * 0.5, -width * 0.5, length, width);
  }
  ctx.fill();

  // Bristle highlight grooves along top edge
  ctx.strokeStyle = highlight;
  ctx.lineWidth = Math.max(1.1, width * 0.18);
  ctx.globalAlpha = 0.62;
  ctx.beginPath();
  ctx.moveTo(-length * 0.44, -width * 0.24);
  ctx.lineTo(length * 0.44, -width * 0.18);
  ctx.stroke();

  // Mid-bristle furrow
  ctx.strokeStyle = shadow;
  ctx.lineWidth = Math.max(0.8, width * 0.11);
  ctx.globalAlpha = 0.44;
  ctx.beginPath();
  ctx.moveTo(-length * 0.4, width * 0.05);
  ctx.lineTo(length * 0.4, width * 0.08);
  ctx.moveTo(-length * 0.36, width * 0.28);
  ctx.lineTo(length * 0.36, width * 0.3);
  ctx.stroke();

  ctx.restore();
}

/**
 * Generate BOLD, chunky, museum-grade tileable Van Gogh impasto oil-paint albedo,
 * deep Sobel normal, and matte pigment roughness maps.
 */
export function createArchitecturalImpastoMaps(
  maxAnisotropy: number,
  seed = 1337,
  repeatCount = 1,
): {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  roughness: THREE.Texture;
} {
  return buildImpastoBrushMaps(maxAnisotropy, seed, repeatCount);
}

function buildImpastoBrushMaps(maxAnisotropy: number, seed: number, repeatCount: number): {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  roughness: THREE.Texture;
} {
  const size = 512;
  const hPair = tryCreateCanvas(size, size);
  const aPair = tryCreateCanvas(size, size);
  const nPair = tryCreateCanvas(size, size);
  const rPair = tryCreateCanvas(size, size);

  if (!hPair || !aPair || !nPair || !rPair) {
    const a = makeFallbackTexture(232, 224, 206, 255, true, true);
    const n = makeFallbackTexture(128, 128, 255, 255, false, true);
    const r = makeFallbackTexture(220, 220, 220, 255, false, true);
    a.repeat.set(repeatCount, repeatCount);
    n.repeat.set(repeatCount, repeatCount);
    r.repeat.set(repeatCount, repeatCount);
    return { albedo: a, normal: n, roughness: r };
  }

  const rng = createSeededRng(seed);
  const { ctx: hCtx } = hPair;
  const { canvas: albedoCanvas, ctx: aCtx } = aPair;
  const { canvas: normalCanvas, ctx: nCtx } = nPair;
  const { canvas: roughCanvas, ctx: rCtx } = rPair;

  hCtx.fillStyle = '#707070';
  hCtx.fillRect(0, 0, size, size);

  aCtx.fillStyle = '#ddd4c0';
  aCtx.fillRect(0, 0, size, size);

  // Tactile woven linen canvas base grid
  aCtx.strokeStyle = 'rgba(72, 58, 42, 0.16)';
  hCtx.strokeStyle = 'rgba(225, 225, 225, 0.2)';
  aCtx.lineWidth = 1;
  hCtx.lineWidth = 1;
  for (let i = 0; i < size; i += 4) {
    aCtx.beginPath();
    aCtx.moveTo(i, 0);
    aCtx.lineTo(i, size);
    aCtx.moveTo(0, i);
    aCtx.lineTo(size, i);
    aCtx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i, size);
    hCtx.moveTo(0, i);
    hCtx.lineTo(size, i);
    hCtx.stroke();
  }

  // Bold expressive Van Gogh vertical & swirling palette-knife strokes with strong tonal contrast (seamless 9-tile wrap)
  const strokeCount = 560;
  for (let i = 0; i < strokeCount; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const u = (cx / size) * Math.PI * 2;
    const v = (cy / size) * Math.PI * 2;
    const flowAngle =
      Math.PI * 0.5 +
      0.32 * Math.sin(u + Math.cos(v)) +
      0.24 * Math.cos(v * 2.0 - u) +
      (rng() - 0.5) * 0.36;
    const len = 34 + rng() * 52;
    const wid = 9 + rng() * 14;

    // Deliberately wider luminance spread (165..252) so brushstrokes READ clearly on architectural facades!
    const shade = Math.floor(168 + rng() * 84);
    const warmShift = (rng() - 0.42) * 26;
    const warmR = Math.max(0, Math.min(255, Math.round(shade + warmShift * 0.6 + 8)));
    const warmG = Math.max(0, Math.min(255, Math.round(shade + warmShift * 0.25 + 2)));
    const warmB = Math.max(0, Math.min(255, Math.round(shade - warmShift * 0.55 - 8)));
    const mainCol = `rgb(${warmR},${warmG},${warmB})`;
    const hiCol = `rgb(${Math.min(255, warmR + 34)},${Math.min(255, warmG + 30)},${Math.min(255, warmB + 20)})`;
    const loCol = `rgb(${Math.max(0, warmR - 68)},${Math.max(0, warmG - 70)},${Math.max(0, warmB - 72)})`;

    const hVal = Math.floor(72 + rng() * 170);
    const hMain = `rgb(${hVal},${hVal},${hVal})`;
    const hHi = `rgb(${Math.min(255, hVal + 55)},${Math.min(255, hVal + 55)},${Math.min(255, hVal + 55)})`;
    const hLo = `rgb(${Math.max(0, hVal - 64)},${Math.max(0, hVal - 64)},${Math.max(0, hVal - 64)})`;

    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const px = cx + ox * size;
        const py = cy + oy * size;
        if (px < -len || px > size + len || py < -len || py > size + len) continue;
        drawImpastoStroke(aCtx, px, py, len, wid, flowAngle, mainCol, hiCol, loCol);
        drawImpastoStroke(hCtx, px, py, len, wid, flowAngle, hMain, hHi, hLo);
      }
    }
  }

  const hData = hCtx.getImageData(0, 0, size, size).data;
  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const sampleH = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return hData[(wy * size + wx) * 4] / 255;
  };

  // Deep sculptural impasto relief normal strength
  const strength = 4.6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const c = sampleH(x, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      // Matte oil-pigment roughness [0.76, 0.94] (slight oily ridge sheen on highest paint peaks)
      const roughVal = Math.round((0.76 + (1.0 - c) * 0.18) * 255);
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(repeatCount, repeatCount);
  albedo.anisotropy = maxAnisotropy;

  const normal = new THREE.CanvasTexture(normalCanvas);
  normal.colorSpace = THREE.NoColorSpace;
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(repeatCount, repeatCount);
  normal.anisotropy = maxAnisotropy;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(repeatCount, repeatCount);
  roughness.anisotropy = maxAnisotropy;

  return { albedo, normal, roughness };
}

/** Generate alphaTest painterly impasto brushstroke foliage card textures for Cypress & Olive trees */
function buildFoliageStrokeCard(kind: 'cypress' | 'olive', maxAnisotropy: number): THREE.Texture {
  const size = 512;
  const pair = tryCreateCanvas(size, size);
  if (!pair) {
    return kind === 'cypress'
      ? makeFallbackTexture(24, 58, 34, 255, true)
      : makeFallbackTexture(102, 130, 88, 255, true);
  }
  const { canvas, ctx } = pair;
  ctx.clearRect(0, 0, size, size);

  const rng = createSeededRng(kind === 'cypress' ? 188802 : 188803);

  const cypressPalette = [
    ['#0d2218', '#1a3824', '#06120c'],
    ['#163422', '#264d32', '#0b1e14'],
    ['#183a30', '#2d5c46', '#0e241e'],
    ['#244622', '#44682b', '#142a14'],
    ['#315224', '#658534', '#1b3114'],
  ];

  const olivePalette = [
    ['#3c5632', '#5b784a', '#26381e'],
    ['#547046', '#7b986a', '#374a2c'],
    ['#6e8a5e', '#9ab488', '#4a603c'],
    ['#88a278', '#b8cca6', '#5e7450'],
    ['#4d6634', '#7a924e', '#324420'],
  ];

  const palette = kind === 'cypress' ? cypressPalette : olivePalette;
  const count = kind === 'cypress' ? 250 : 220;

  for (let i = 0; i < count; i++) {
    const t = i / count;
    let cx: number;
    let cy: number;
    let angle: number;
    let len: number;
    let wid: number;

    if (kind === 'cypress') {
      const radial = Math.pow(rng(), 0.65);
      const theta = rng() * Math.PI * 2;
      cx = size * 0.5 + Math.cos(theta) * radial * size * 0.36;
      cy = size * 0.54 + Math.sin(theta) * radial * size * 0.4;
      const normY = cy / size;
      cx = size * 0.5 + (cx - size * 0.5) * (0.45 + normY * 0.72);
      const swirl = (cx - size * 0.5) * -0.0024;
      angle = -Math.PI * 0.5 + swirl + (rng() - 0.5) * 0.52;
      len = 36 + rng() * 52;
      wid = 11 + rng() * 16;
    } else {
      const radial = Math.pow(rng(), 0.58);
      const theta = rng() * Math.PI * 2;
      cx = size * 0.5 + Math.cos(theta) * radial * size * 0.42;
      cy = size * 0.5 + Math.sin(theta) * radial * size * 0.36;
      angle = theta + Math.PI * 0.5 + (rng() - 0.5) * 0.75;
      len = 28 + rng() * 44;
      wid = 10 + rng() * 14;
    }

    const palIdx = Math.min(palette.length - 1, Math.floor((t * 0.7 + rng() * 0.45) * palette.length));
    const [col, hi, lo] = palette[palIdx];
    drawImpastoStroke(ctx, cx, cy, len, wid, angle, col, hi, lo);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Procedural miniature Van Gogh oil painting placed on the foreground wooden easel */
function buildEaselPaintingTexture(maxAnisotropy: number): THREE.Texture {
  const w = 512;
  const h = 384;
  const pair = tryCreateCanvas(w, h);
  if (!pair) {
    return makeFallbackTexture(248, 212, 68, 255, true);
  }
  const { canvas, ctx } = pair;
  const rng = createSeededRng(188804);

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.64);
  skyGrad.addColorStop(0, '#4f9296');
  skyGrad.addColorStop(0.32, '#f9d836');
  skyGrad.addColorStop(0.75, '#f6b218');
  skyGrad.addColorStop(1, '#e88812');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.65);

  for (let i = 0; i < 190; i++) {
    const x = rng() * w;
    const y = rng() * h * 0.56;
    const isUpper = y < h * 0.28;
    const a = isUpper ? Math.sin(x * 0.025 + y * 0.022) * 1.1 : (rng() - 0.5) * 0.18;
    const upperCols = ['#3c828c', '#6fb2aa', '#f8df4e', '#d6881c', '#2b5e82'];
    const lowerCols = ['#ffda28', '#f5a812', '#fff29c', '#e68814'];
    const cols = isUpper ? upperCols : lowerCols;
    const c = cols[Math.floor(rng() * cols.length)];
    drawImpastoStroke(ctx, x, y, 22 + rng() * 32, 6 + rng() * 6, a, c, '#fff8c8', '#7a4a12');
  }

  ctx.fillStyle = '#fff9c8';
  ctx.beginPath();
  ctx.arc(w * 0.25, h * 0.48, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#507236';
  ctx.fillRect(w * 0.52, h * 0.42, 130, 86);
  ctx.fillStyle = '#4e9694';
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.43);
  ctx.lineTo(w * 0.57, h * 0.34);
  ctx.lineTo(w * 0.74, h * 0.34);
  ctx.lineTo(w * 0.79, h * 0.43);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#607a3e';
  ctx.fillRect(w * 0.75, h * 0.24, 42, 128);
  ctx.fillStyle = '#523e24';
  ctx.beginPath();
  ctx.moveTo(w * 0.74, h * 0.24);
  ctx.lineTo(w * 0.79, h * 0.02);
  ctx.lineTo(w * 0.84, h * 0.24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#24160c';
  ctx.lineWidth = 4;
  ctx.strokeRect(w * 0.52, h * 0.42, 130, 86);
  ctx.strokeRect(w * 0.75, h * 0.24, 42, 128);

  ctx.fillStyle = '#2e4418';
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  for (let i = 0; i < 68; i++) {
    const f = i / 68;
    const y = h * 0.63 + f * h * 0.36;
    const x = rng() * w;
    const r = 10 + f * 24;
    for (let p = 0; p < 12; p++) {
      const ang = (p / 12) * Math.PI * 2 + rng() * 0.25;
      drawImpastoStroke(
        ctx,
        x + Math.cos(ang) * r * 0.78,
        y + Math.sin(ang) * r * 0.78,
        r * 0.95,
        r * 0.34,
        ang,
        p % 2 === 0 ? '#ffd41c' : '#f2a410',
        '#fff29c',
        '#8c4e0c',
      );
    }
    ctx.fillStyle = '#241006';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#241006';
  ctx.font = 'italic 600 18px Georgia, serif';
  ctx.fillText('Vincent', w - 82, h - 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildPollenGlowTexture(): THREE.Texture {
  const size = 64;
  const pair = tryCreateCanvas(size, size);
  if (!pair) {
    return makeFallbackTexture(255, 240, 160, 255, true);
  }
  const { canvas, ctx } = pair;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 249, 206, 1.0)');
  grad.addColorStop(0.35, 'rgba(252, 212, 62, 0.85)');
  grad.addColorStop(0.7, 'rgba(232, 163, 23, 0.25)');
  grad.addColorStop(1, 'rgba(232, 163, 23, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildContactShadowTexture(): THREE.Texture {
  const size = 128;
  const pair = tryCreateCanvas(size, size);
  if (!pair) {
    return makeFallbackTexture(26, 18, 10, 140, true);
  }
  const { canvas, ctx } = pair;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(24, 16, 8, 0.76)');
  grad.addColorStop(0.55, 'rgba(32, 22, 12, 0.38)');
  grad.addColorStop(1, 'rgba(32, 22, 12, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * RGBA Terrain Semantic Mask:
 * R = Dirt footpaths & courtyards
 * G = Path shoulder / wildflower edge
 * B = Courtyard cobblestone/gravel
 * A = Provençal Canal bed & water banks
 */
function buildPathMaskTexture(): THREE.DataTexture {
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  const extent = WORLD_TERRAIN_RADIUS;

  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  for (let py = 0; py < size; py++) {
    const v = py / (size - 1);
    const wz = (v * 2 - 1) * extent;
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const wx = (u * 2 - 1) * extent;

      const dPath = getPathDistance(wx, wz);
      const pathWeight = 1.0 - smooth(1.25, 2.75, dPath);
      const shoulderWeight = smooth(1.1, 2.1, dPath) * (1.0 - smooth(2.6, 5.2, dPath));

      const dChurch = Math.hypot(wx - LANDMARKS.church.x, wz - LANDMARKS.church.z);
      const dFarm = Math.hypot(wx - (LANDMARKS.farmhouse.x - 3.5), wz - (LANDMARKS.farmhouse.z + 2.2));
      const dEasel = Math.hypot(wx - LANDMARKS.easel.x, wz - LANDMARKS.easel.z);
      const dMill = Math.hypot(wx - LANDMARKS.windmill.x, wz - LANDMARKS.windmill.z);

      const courtChurch = 1.0 - smooth(4.5, 9.2, dChurch);
      const courtFarm = 1.0 - smooth(6.5, 12.2, dFarm);
      const courtEasel = 1.0 - smooth(2.6, 5.0, dEasel);
      const courtMill = 1.0 - smooth(4.0, 7.8, dMill);
      const courtWeight = Math.min(
        1.0,
        Math.max(courtChurch * 0.72, courtFarm, courtEasel * 0.85, courtMill * 0.85),
      );

      const dCanal = getCanalDistance(wx, wz);
      const canalWeight = 1.0 - smooth(3.0, 7.2, dCanal);

      const idx = (py * size + px) * 4;
      data[idx] = Math.round(Math.min(1, Math.max(pathWeight, courtWeight * 0.9)) * 255);
      data[idx + 1] = Math.round(shoulderWeight * 255);
      data[idx + 2] = Math.round(courtWeight * 255);
      data[idx + 3] = Math.round(canalWeight * 255);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createImpastoTextureBundle(maxAnisotropy: number): ImpastoTextureBundle {
  // Architectural impasto maps stay at 1x1 repeat so triplanar building UVs show bold, chunky oil brushstrokes!
  const archMaps = buildImpastoBrushMaps(maxAnisotropy, 188801, 1);
  // Dedicated terrain brushstroke maps tiled at 42x42 across the 500m valley!
  const terrainMaps = buildImpastoBrushMaps(maxAnisotropy, 188809, 42);

  const cypressFoliage = buildFoliageStrokeCard('cypress', maxAnisotropy);
  const oliveFoliage = buildFoliageStrokeCard('olive', maxAnisotropy);
  const easelPainting = buildEaselPaintingTexture(maxAnisotropy);
  const pollenGlow = buildPollenGlowTexture();
  const contactShadow = buildContactShadowTexture();
  const pathMask = buildPathMaskTexture();

  return {
    brushAlbedo: archMaps.albedo,
    brushNormal: archMaps.normal,
    brushRoughness: archMaps.roughness,
    terrainBrushAlbedo: terrainMaps.albedo,
    terrainBrushNormal: terrainMaps.normal,
    terrainBrushRoughness: terrainMaps.roughness,
    cypressFoliage,
    oliveFoliage,
    easelPainting,
    pollenGlow,
    contactShadow,
    pathMask,
    dispose() {
      archMaps.albedo.dispose();
      archMaps.normal.dispose();
      archMaps.roughness.dispose();
      terrainMaps.albedo.dispose();
      terrainMaps.normal.dispose();
      terrainMaps.roughness.dispose();
      cypressFoliage.dispose();
      oliveFoliage.dispose();
      easelPainting.dispose();
      pollenGlow.dispose();
      contactShadow.dispose();
      pathMask.dispose();
    },
  };
}
