import * as THREE from 'three';
import type { ResourceScope } from '../../framework/ResourceScope';
import { clamp01, mulberry32 } from '../../framework/math';
import { SELECTIVE_BLOOM_CONFIG } from './lighting/AtmosphereSetup';
import {
  createInteractiveBridgeMaterial,
  createProceduralNoiseRoughnessMap,
  type InteractiveBridgeUniforms,
} from './materials/LacquerMaterials';

/**
 * Centralized LookDev configuration for Mother-of-Pearl & Gilded Lacquer art direction.
 * Exposed live to the in-viewer Quick Tuning Panel so artists can dial optical response in real time.
 */
export interface LookDevSettings {
  /** Multiplier for thin-film mother-of-pearl iridescence & facet shimmer (0.0 - 1.8) */
  iridescenceIntensity: number;
  /** Multiplier for 24K antique gold-leaf reflectance, emissive warmth & burnished ridges (0.4 - 1.8) */
  goldLeafBrightness: number;
  /** Exponential night lacquer fog density (0.001 - 0.015) */
  fogDensity: number;
  /** Clearcoat gloss factor across lacquer and inlaid shell surfaces (0.2 - 1.0) */
  clearcoatGloss: number;
  /** Selective HDR bloom intensity for lantern cores, hoa dang & gold dust (0.0 - 1.2) */
  bloomStrength: number;
}

export const LOOKDEV_DEFAULT_CONFIG: LookDevSettings = {
  iridescenceIntensity: 1.0,
  goldLeafBrightness: 1.05,
  fogDensity: 0.0046,
  clearcoatGloss: 1.0,
  bloomStrength: SELECTIVE_BLOOM_CONFIG.strength,
};

/**
 * Authentic Vietnamese Lacquer (Son Ta) & Antique Gilding palette constants.
 * Pure flat #000000 is strictly avoided in favor of warm deep lacquer blacks.
 */
export const LACQUER_PALETTE = {
  denThenDark: 0x0e0907,
  denThenWarm: 0x1a110d,
  canhGianDeep: 0x3d1a0e,
  canhGianWarm: 0x592412,
  sonSonDeep: 0x851e16,
  sonSonBright: 0xa8281c,
  vangQuyDeep: 0xd4a843,
  vangQuyBright: 0xe8c36a,
  bacThepMuted: 0xc7c2b8,
  bacThepBright: 0xdfd9cc,
  horizonUmber: 0x261512,
  horizonGlow: 0x4f2718,
} as const;

export interface InlayMaterialSuite {
  // 10-15% Hero Accents: Mother-of-Pearl / Nacre Inlay
  nacreIridescent: THREE.MeshPhysicalMaterial;
  nacreFlameRed: THREE.MeshPhysicalMaterial;
  nacreJadeEmerald: THREE.MeshPhysicalMaterial;
  nacreSilverMoon: THREE.MeshPhysicalMaterial;

  // 60-65% Deep Lacquer Base (Den Then & Canh Gian)
  rosewoodPolished: THREE.MeshPhysicalMaterial;
  mahoganyDark: THREE.MeshPhysicalMaterial;
  rosewoodInlaidPath: THREE.MeshPhysicalMaterial;
  darkStonePlinth: THREE.MeshPhysicalMaterial;

  // 25-30% Son Son Thep Vang / Bac
  vermilionLacquer: THREE.MeshPhysicalMaterial;
  goldLeaf24K: THREE.MeshPhysicalMaterial;
  silverHoangKim: THREE.MeshPhysicalMaterial;
  hoanhPhiPlaque: THREE.MeshPhysicalMaterial;
  ancientBronze: THREE.MeshStandardMaterial;

  // Emissive Lanterns & Mirror Lacquer Water
  lanternAmberGlow: THREE.MeshStandardMaterial;
  silverLanternGlow: THREE.MeshStandardMaterial;
  mirrorWater: THREE.MeshPhysicalMaterial;

  // Burnished "Mai Ra" Lacquer Terrain Material
  lacquerTerrain: THREE.MeshPhysicalMaterial;

  // Live LookDev control methods
  updateUniforms: (elapsed: number, focusPos?: THREE.Vector3) => void;
  applyLookDevSettings: (settings: Partial<LookDevSettings>) => LookDevSettings;
  getLookDevSettings: () => LookDevSettings;
}

interface SharedShaderUniforms {
  uTime: { value: number };
  uIridescenceIntensity: { value: number };
  uGoldBrightness: { value: number };
}

/**
 * Builds a custom Lacquer Gallery PMREM studio environment.
 * Combines warm amber gallery softboxes, golden overhead light strips, a soft celadon-ivory
 * cool rim strip (which activates jade-violet thin-film iridescence), and deep obsidian walls
 * for rich dark-lacquer contrast.
 */
export function createLacquerGalleryEnvironment(
  renderer: THREE.WebGLRenderer,
  scope: ResourceScope,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0706);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const addPanel = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposableGeos.push(geo);
    disposableMats.push(mat);
  };

  // Warm antique-gold gallery key softbox (upper front-right)
  addPanel(14, 7, 0xffd58f, 3.2, [10, 12, 12], [0, 0, 0]);
  // Secondary golden museum ceiling light strip for crisp clearcoat highlights
  addPanel(20, 3.2, 0xf2c56d, 2.2, [0, 15, -4], [0, 0, 0]);
  // Cool celadon-ivory rim softbox (opposite side, sparks violet/emerald nacre interference)
  addPanel(12, 6, 0x9fd7e8, 2.1, [-13, 9, -11], [0, 0, 0]);
  // Subtle warm vermilion bounce panel low along the horizon
  addPanel(18, 4, 0x8f2e1c, 0.9, [0, -3, 14], [0, 1, 0]);
  // Subtle silver moon reflection accent high west
  addPanel(8, 8, 0xd8e6ff, 1.9, [-12, 13, 6], [0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.045);

  for (const g of disposableGeos) g.dispose();
  for (const m of disposableMats) m.dispose();
  pmrem.dispose();

  return scope.trackTexture(rt.texture);
}

/**
 * Procedural organic mother-of-pearl thickness map driving MeshPhysicalMaterial.iridescenceThicknessMap
 * and subtle multi-layer shell swirl variation.
 */
function createOrganicIridescenceThicknessMap(
  scope: ResourceScope,
  renderer: THREE.WebGLRenderer | undefined,
  seed: number,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  if (ctx) {
    ctx.fillStyle = '#828282';
    ctx.fillRect(0, 0, size, size);

    // Organic flowing nacre growth bands (similar to real abalone inner shell layers)
    for (let i = 0; i < 65; i++) {
      const y = rng() * size;
      const amp = 8 + rng() * 22;
      const freq = 0.015 + rng() * 0.035;
      const phase = rng() * Math.PI * 2;
      const shade = Math.floor(60 + rng() * 160);

      ctx.strokeStyle = `rgb(${shade}, ${shade}, ${shade})`;
      ctx.globalAlpha = 0.28 + rng() * 0.35;
      ctx.lineWidth = 4 + rng() * 14;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 6) {
        const wy = y + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (renderer) tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/**
 * Procedural 2-layer traditional lacquer wood & mottling maps (color, roughness, bump).
 * Captures subtle hand-rubbed multi-coat mottle (mài nhiều lớp) underneath a glossy clearcoat.
 */
function createLacquerWoodTextures(
  scope: ResourceScope,
  renderer: THREE.WebGLRenderer | undefined,
  options: {
    baseHex: string;
    grainHex: string;
    highlightHex: string;
    seed: number;
    inlaidVines?: boolean;
    gildedVeins?: boolean;
  },
): {
  map: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') {
    return { map: null, bumpMap: null, roughnessMap: null };
  }

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const rng = mulberry32(options.seed);

  if (ctx && bCtx && rCtx) {
    ctx.fillStyle = options.baseHex;
    ctx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Base under-coat roughness (~0.42) so the clearcoat creates optical depth
    rCtx.fillStyle = '#6c6c6c';
    rCtx.fillRect(0, 0, size, size);

    // Subtle hand-rubbed lacquer mottle patches
    for (let m = 0; m < 40; m++) {
      const mx = rng() * size;
      const my = rng() * size;
      const mr = 16 + rng() * 44;
      const grad = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
      grad.addColorStop(0, options.highlightHex);
      grad.addColorStop(1, 'rgba(14, 9, 7, 0)');
      ctx.globalAlpha = 0.14 + rng() * 0.12;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();

      const rShade = Math.floor(92 + rng() * 44); // 0.36 - 0.53
      const rGrad = rCtx.createRadialGradient(mx, my, 2, mx, my, mr);
      rGrad.addColorStop(0, `rgb(${rShade}, ${rShade}, ${rShade})`);
      rGrad.addColorStop(1, 'rgba(108, 108, 108, 0)');
      rCtx.globalAlpha = 0.45;
      rCtx.fillStyle = rGrad;
      rCtx.beginPath();
      rCtx.arc(mx, my, mr, 0, Math.PI * 2);
      rCtx.fill();
    }

    // Fine wood / brushed lacquer grain lines
    for (let i = 0; i < 110; i++) {
      const y = rng() * size;
      const thickness = 0.7 + rng() * 2.6;
      const amp = 2 + rng() * 5.5;
      const freq = 0.02 + rng() * 0.03;
      const phase = rng() * Math.PI * 2;

      ctx.strokeStyle =
        options.gildedVeins && i % 15 === 0
          ? '#c4963b'
          : i % 3 === 0
            ? options.highlightHex
            : options.grainHex;
      ctx.globalAlpha = options.gildedVeins && i % 15 === 0 ? 0.24 : 0.2 + rng() * 0.22;
      ctx.lineWidth = thickness;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) {
        const wy = y + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      bCtx.strokeStyle = i % 2 === 0 ? '#969696' : '#6a6a6a';
      bCtx.globalAlpha = 0.22;
      bCtx.lineWidth = thickness;
      bCtx.beginPath();
      for (let x = 0; x <= size; x += 8) {
        const wy = y + Math.sin(x * freq + phase) * amp;
        if (x === 0) bCtx.moveTo(x, wy);
        else bCtx.lineTo(x, wy);
      }
      bCtx.stroke();
    }

    ctx.globalAlpha = 1;
    bCtx.globalAlpha = 1;
    rCtx.globalAlpha = 1;

    if (options.inlaidVines) {
      // Restrained museum-grade antique gold hairline border + delicate pearl-lotus vine scroll
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(14, 0, size - 28, size);

      ctx.strokeStyle = '#8b6826';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(20, 0, size - 40, size);

      ctx.strokeStyle = '#6fb8a6';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let y = 0; y <= size; y += 4) {
        const vx = size * 0.5 + Math.sin((y / size) * Math.PI * 4) * 26;
        if (y === 0) ctx.moveTo(vx, y);
        else ctx.lineTo(vx, y);
      }
      ctx.stroke();

      for (let k = 0; k < 8; k++) {
        const py = (k + 0.5) * (size / 8);
        const px = size * 0.5 + Math.sin((py / size) * Math.PI * 4) * 26;
        const grad = ctx.createRadialGradient(px, py, 1, px, py, 8);
        grad.addColorStop(0, '#f3dca0');
        grad.addColorStop(0.5, k % 2 === 0 ? '#b7d8cb' : '#c998b8');
        grad.addColorStop(1, 'rgba(14, 9, 7, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  const map = scope.trackTexture(new THREE.CanvasTexture(colorCanvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = scope.trackTexture(new THREE.CanvasTexture(bumpCanvas));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  const roughnessMap = scope.trackTexture(new THREE.CanvasTexture(roughCanvas));
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  return { map, bumpMap, roughnessMap };
}

/**
 * Procedural Antique Gold / Silver Leaf PBR Texture Pack:
 * - Square leaf overlap seams (lưới lá vàng quỳ vuông mờ)
 * - Micro-wrinkle hammered bump map
 * - Varying roughness map (0.18 - 0.42)
 * - Metalness map (0.88 - 0.96 on leaf, drops to 0.08 on rubbed cinnabar lacquer cracks)
 */
function createGoldLeafPBRMaps(
  scope: ResourceScope,
  renderer: THREE.WebGLRenderer | undefined,
  options: {
    baseHex: string;
    warmHex: string;
    undercoatHex: string;
    seed: number;
  },
): {
  map: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
  metalnessMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') {
    return { map: null, bumpMap: null, roughnessMap: null, metalnessMap: null };
  }

  const size = 256;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  const mCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = mCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = mCanvas.height = size;

  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  const mCtx = mCanvas.getContext('2d');

  const rng = mulberry32(options.seed);

  if (cCtx && bCtx && rCtx && mCtx) {
    cCtx.fillStyle = options.baseHex;
    cCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Base roughness ~0.27 (#45)
    rCtx.fillStyle = '#484848';
    rCtx.fillRect(0, 0, size, size);

    // Base metalness ~0.92 (#eb)
    mCtx.fillStyle = '#ebebeB';
    mCtx.fillRect(0, 0, size, size);

    // Individual square leaf tonal shifts (64x64 leaf squares)
    const leafSize = 64;
    for (let gy = 0; gy < size; gy += leafSize) {
      for (let gx = 0; gx < size; gx += leafSize) {
        cCtx.fillStyle = rng() > 0.5 ? options.warmHex : options.baseHex;
        cCtx.globalAlpha = 0.16 + rng() * 0.16;
        cCtx.fillRect(gx, gy, leafSize, leafSize);

        const rVal = Math.floor(48 + rng() * 52); // 0.19 - 0.39
        rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
        rCtx.globalAlpha = 0.65;
        rCtx.fillRect(gx, gy, leafSize, leafSize);
      }
    }
    cCtx.globalAlpha = 1;
    rCtx.globalAlpha = 1;

    // Micro-wrinkles & subtle hammered dimples
    for (let i = 0; i < 360; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 3 + rng() * 11;
      const shade = Math.floor(108 + rng() * 44);
      const grad = bCtx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgb(${shade + 16}, ${shade + 16}, ${shade + 16})`);
      grad.addColorStop(1, `rgba(${shade - 12}, ${shade - 12}, ${shade - 12}, 0)`);
      bCtx.fillStyle = grad;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();

      const rSpot = Math.floor(50 + rng() * 58); // 0.20 - 0.42
      rCtx.fillStyle = `rgba(${rSpot}, ${rSpot}, ${rSpot}, 0.28)`;
      rCtx.beginPath();
      rCtx.arc(x, y, r, 0, Math.PI * 2);
      rCtx.fill();
    }

    // Fine crease / foil-wrinkle strokes
    for (let w = 0; w < 55; w++) {
      const x0 = rng() * size;
      const y0 = rng() * size;
      const len = 8 + rng() * 24;
      const ang = rng() * Math.PI * 2;
      bCtx.strokeStyle = w % 2 === 0 ? 'rgba(180,180,180,0.3)' : 'rgba(85,85,85,0.32)';
      bCtx.lineWidth = 0.8 + rng() * 1.0;
      bCtx.beginPath();
      bCtx.moveTo(x0, y0);
      bCtx.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
      bCtx.stroke();
    }

    // Square leaf seams where tiny hints of vermilion/lacquer undercoat peek through (non-metal)
    for (let p = 0; p < size; p += leafSize) {
      cCtx.strokeStyle = options.undercoatHex;
      cCtx.globalAlpha = 0.28;
      cCtx.lineWidth = 1.4;
      cCtx.beginPath();
      cCtx.moveTo(p, 0);
      cCtx.lineTo(p, size);
      cCtx.moveTo(0, p);
      cCtx.lineTo(size, p);
      cCtx.stroke();

      bCtx.strokeStyle = 'rgba(65, 65, 65, 0.55)';
      bCtx.lineWidth = 1.6;
      bCtx.beginPath();
      bCtx.moveTo(p, 0);
      bCtx.lineTo(p, size);
      bCtx.moveTo(0, p);
      bCtx.lineTo(size, p);
      bCtx.stroke();

      // Higher roughness & lower metalness along leaf seam overlaps
      rCtx.strokeStyle = '#929292';
      rCtx.lineWidth = 1.8;
      rCtx.beginPath();
      rCtx.moveTo(p, 0);
      rCtx.lineTo(p, size);
      rCtx.moveTo(0, p);
      rCtx.lineTo(size, p);
      rCtx.stroke();

      mCtx.strokeStyle = '#242424';
      mCtx.lineWidth = 1.6;
      mCtx.beginPath();
      mCtx.moveTo(p, 0);
      mCtx.lineTo(p, size);
      mCtx.moveTo(0, p);
      mCtx.lineTo(size, p);
      mCtx.stroke();
    }
    cCtx.globalAlpha = 1;

    // Subtle rubbed burnish specks revealing tiny non-metallic lacquer undercoat
    for (let s = 0; s < 35; s++) {
      const sx = rng() * size;
      const sy = rng() * size;
      const sr = 1.5 + rng() * 3.5;
      cCtx.fillStyle = options.undercoatHex;
      cCtx.globalAlpha = 0.35;
      cCtx.beginPath();
      cCtx.arc(sx, sy, sr, 0, Math.PI * 2);
      cCtx.fill();

      mCtx.fillStyle = '#1a1a1a';
      mCtx.beginPath();
      mCtx.arc(sx, sy, sr, 0, Math.PI * 2);
      mCtx.fill();
    }
    cCtx.globalAlpha = 1;
  }

  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  const setupTex = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
    const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.anisotropy = maxAniso;
    return tex;
  };

  return {
    map: setupTex(cCanvas, true),
    bumpMap: setupTex(bCanvas, false),
    roughnessMap: setupTex(rCanvas, false),
    metalnessMap: setupTex(mCanvas, false),
  };
}

function createCalligraphyPlaqueTexture(
  scope: ResourceScope,
  renderer: THREE.WebGLRenderer | undefined,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 512, 192);
    bg.addColorStop(0, '#5a120d');
    bg.addColorStop(0.5, '#851e16');
    bg.addColorStop(1, '#4f0f0b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 192);

    ctx.strokeStyle = '#d9ae4c';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 488, 168);
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, 468, 148);

    const corners: Array<[number, number]> = [
      [34, 34],
      [478, 34],
      [34, 158],
      [478, 158],
    ];
    ctx.fillStyle = '#e8c36a';
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#efd07e';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const centers = [110, 206, 306, 402];
    for (let i = 0; i < centers.length; i++) {
      const cx = centers[i];
      const cy = 96;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy - 30);
      ctx.lineTo(cx + 26, cy - 26);
      ctx.moveTo(cx, cy - 36);
      ctx.lineTo(cx, cy + 36);
      ctx.moveTo(cx - 24, cy + 2);
      ctx.quadraticCurveTo(cx, cy - 12, cx + 26, cy + 4);
      ctx.moveTo(cx - 22, cy + 28);
      ctx.quadraticCurveTo(cx, cy + 16, cx + 24, cy + 32);
      if (i % 2 === 0) {
        ctx.moveTo(cx - 18, cy - 12);
        ctx.lineTo(cx - 18, cy + 16);
        ctx.moveTo(cx + 18, cy - 12);
        ctx.lineTo(cx + 18, cy + 16);
      }
      ctx.stroke();
    }
  }

  const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  if (renderer) tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/**
 * Museum-Grade Mother-of-Pearl (Nacre Inlay) GLSL Shader:
 * - True Voronoi organic shell mosaic facets (mảnh ghép vỏ trai đa hướng vân)
 * - Per-facet anisotropic normal tilt & optical phase offset so tiles sparkle alternately on camera orbit
 * - View-angle thin-film interference (dot(N, V)) smoothly shifting across emerald jade, twilight violet,
 *   soft pearl rose, and luminous ivory silver (NO flat toy rainbow!)
 * - Crisp recessed dark lacquer seams (rãnh khảm sơn ta) with elevated roughness
 */
function attachMotherOfPearlShader(
  material: THREE.MeshPhysicalMaterial,
  sharedUniforms: SharedShaderUniforms,
  options: {
    phaseOffset: number;
    mosaicScale: number;
    tintStrength: number;
    emissiveLift: number;
    silverBias?: number;
    roseBias?: number;
  },
): void {
  const silverBias = options.silverBias ?? 0.0;
  const roseBias = options.roseBias ?? 0.0;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uIridescenceIntensity = sharedUniforms.uIridescenceIntensity;
    shader.uniforms.uPhaseOffset = { value: options.phaseOffset };
    shader.uniforms.uMosaicScale = { value: options.mosaicScale };
    shader.uniforms.uTintStrength = { value: options.tintStrength };
    shader.uniforms.uEmissiveLift = { value: options.emissiveLift };
    shader.uniforms.uSilverBias = { value: silverBias };
    shader.uniforms.uRoseBias = { value: roseBias };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vNacreWorldPos;
        varying vec3 vNacreWorldNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 nacreWp = modelMatrix * vec4(transformed, 1.0);
        vNacreWorldPos = nacreWp.xyz;
        vNacreWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uIridescenceIntensity;
        uniform float uPhaseOffset;
        uniform float uMosaicScale;
        uniform float uTintStrength;
        uniform float uEmissiveLift;
        uniform float uSilverBias;
        uniform float uRoseBias;
        varying vec3 vNacreWorldPos;
        varying vec3 vNacreWorldNormal;

        vec2 nacreHash22(vec2 p) {
          p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
          return fract(sin(p) * 43758.5453123);
        }

        // Voronoi cellular shell-mosaic lookup:
        // returns vec3(cellIdHash, edgeDistance, grainAngle)
        vec3 nacreVoronoi(vec2 x) {
          vec2 n = floor(x);
          vec2 f = fract(x);
          float md = 8.0;
          float md2 = 8.0;
          vec2 bestId = vec2(0.0);
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 o = nacreHash22(n + g);
              vec2 r = g + (0.18 + 0.64 * o) - f;
              float d = dot(r, r);
              if (d < md) {
                md2 = md;
                md = d;
                bestId = n + g;
              } else if (d < md2) {
                md2 = d;
              }
            }
          }
          float edge = sqrt(md2) - sqrt(md);
          vec2 h = nacreHash22(bestId);
          return vec3(h.x, edge, h.y * 6.28318);
        }

        // Authentic refined museum abalone thin-film spectrum:
        // emerald jade -> twilight lavender-blue -> soft rose nacre -> luminous ivory silver
        vec3 nacreThinFilm(float t, float roseBias) {
          vec3 jade     = vec3(0.22, 0.72, 0.62);
          vec3 lavender = vec3(0.46, 0.44, 0.78);
          vec3 rosePearl = mix(vec3(0.84, 0.60, 0.66), vec3(0.88, 0.34, 0.28), roseBias);
          vec3 ivory    = vec3(0.90, 0.89, 0.82);

          float x = fract(t) * 4.0;
          if (x < 1.0) return mix(jade, lavender, smoothstep(0.0, 1.0, x));
          if (x < 2.0) return mix(lavender, rosePearl, smoothstep(0.0, 1.0, x - 1.0));
          if (x < 3.0) return mix(rosePearl, ivory, smoothstep(0.0, 1.0, x - 2.0));
          return mix(ivory, jade, smoothstep(0.0, 1.0, x - 3.0));
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 nViewDir = normalize(cameraPosition - vNacreWorldPos);
        vec3 nNorm = normalize(vNacreWorldNormal);

        // Triplanar-style flow coordinates for organic shell inlay tiles
        vec2 nacreUv = (vNacreWorldPos.xz * 0.85 + vec2(vNacreWorldPos.y * 0.92, -vNacreWorldPos.y * 0.58)) * uMosaicScale;
        vec3 vor = nacreVoronoi(nacreUv);
        float tileId = vor.x;
        float edgeDist = vor.y;
        float grainAng = vor.z;

        // Per-facet normal tilt + directional nacre grain swirl (alternating sparkle on camera rotate)
        vec3 facetTilt = normalize(nNorm + vec3(cos(grainAng) * 0.24, sin(grainAng * 1.3) * 0.16, sin(grainAng) * 0.24));
        float facetNdotV = clamp(abs(dot(facetTilt, nViewDir)), 0.0, 1.0);
        float fresnel = pow(1.0 - facetNdotV, 1.25);

        // Subtle fine nacre fiber lines along each tile's unique grain orientation
        vec2 gDir = vec2(cos(grainAng), sin(grainAng));
        float fiber = 0.9 + 0.1 * sin(dot(nacreUv, gDir) * 24.0 + tileId * 12.0);

        // Hairline glossy black Son Ta lacquer seam + delicate antique-gold rim (chi vang) between cut shell tiles
        float seamMask = smoothstep(0.014, 0.042, edgeDist);
        float goldRim = smoothstep(0.022, 0.036, edgeDist) * (1.0 - smoothstep(0.042, 0.068, edgeDist));
        vec3 lacquerSeamCol = vec3(0.03, 0.018, 0.016);
        vec3 goldSeamCol = vec3(0.84, 0.66, 0.28);

        float opticalPhase = fresnel * 1.48 + tileId * 0.62 + uPhaseOffset + sin(uTime * 0.28 + tileId * 6.283) * 0.035;
        vec3 iridCol = nacreThinFilm(opticalPhase, uRoseBias) * fiber;
        iridCol = mix(iridCol, vec3(0.88, 0.90, 0.87), uSilverBias * (0.45 + 0.35 * facetNdotV));

        // Facet specular glint when camera catches tile tilt angle
        float facetFlash = pow(facetNdotV, 2.8) * (0.55 + 0.45 * sin(tileId * 19.3 + uTime * 0.6));
        iridCol *= (0.82 + 0.42 * facetFlash);

        vec3 basePearl = mix(vec3(0.14, 0.13, 0.14), iridCol, clamp(uTintStrength * uIridescenceIntensity, 0.0, 1.0));
        vec3 tileCol = mix(lacquerSeamCol, basePearl, seamMask);
        diffuseColor.rgb = mix(tileCol, goldSeamCol, goldRim * 0.42);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        vec2 nacreRoughUv = (vNacreWorldPos.xz * 0.85 + vec2(vNacreWorldPos.y * 0.92, -vNacreWorldPos.y * 0.58)) * uMosaicScale;
        float seamRoughMask = smoothstep(0.014, 0.042, nacreVoronoi(nacreRoughUv).y);
        roughnessFactor = mix(0.42, roughnessFactor, seamRoughMask);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 eViewDir = normalize(cameraPosition - vNacreWorldPos);
        vec3 eNorm = normalize(vNacreWorldNormal);
        vec2 eUv = (vNacreWorldPos.xz * 0.85 + vec2(vNacreWorldPos.y * 0.92, -vNacreWorldPos.y * 0.58)) * uMosaicScale;
        vec3 eVor = nacreVoronoi(eUv);
        vec3 eTilt = normalize(eNorm + vec3(cos(eVor.z) * 0.24, sin(eVor.z * 1.3) * 0.16, sin(eVor.z) * 0.24));
        float eNdotV = clamp(abs(dot(eTilt, eViewDir)), 0.0, 1.0);
        float eFresnel = pow(1.0 - eNdotV, 1.35);
        float eSeam = smoothstep(0.04, 0.10, eVor.y);
        vec3 eIrid = nacreThinFilm(eFresnel * 1.35 + eVor.x * 0.55 + uPhaseOffset + sin(uTime * 0.28 + eVor.x * 6.283) * 0.03, uRoseBias);
        eIrid = mix(eIrid, vec3(0.88, 0.90, 0.94), uSilverBias * 0.62);
        totalEmissiveRadiance += eIrid * eSeam * (uEmissiveLift * uIridescenceIntensity * (0.28 + 0.95 * eFresnel));`,
      );
  };

  material.customProgramCacheKey = () =>
    `lacquer_nacre_voronoi_v3_${options.phaseOffset}_${options.mosaicScale}_${silverBias}_${roseBias}`;
}

/**
 * Mirror Lacquer Water Shader:
 * Deep black-lacquer mirror pond (65% calm dark breathing room) traversed by slow
 * undulating mother-of-pearl wave ribbons (jade-lavender-ivory iridescence) edged with
 * delicate 24K antique gold wave outlines (điểm chỉ vàng mảnh).
 */
function attachMirrorWaterShader(
  material: THREE.MeshPhysicalMaterial,
  sharedUniforms: SharedShaderUniforms,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uIridescenceIntensity = sharedUniforms.uIridescenceIntensity;
    shader.uniforms.uGoldBrightness = sharedUniforms.uGoldBrightness;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vWaterWorldPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wPos = modelMatrix * vec4(transformed, 1.0);
        float ripple = sin(wPos.x * 0.45 + uTime * 0.65) * cos(wPos.z * 0.42 - uTime * 0.55) * 0.022;
        transformed.y += ripple;
        vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uIridescenceIntensity;
        uniform float uGoldBrightness;
        varying vec3 vWaterWorldPos;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 wp = vWaterWorldPos.xz - vec2(0.0, 6.0);
        float distC = length(wp);
        float flow = sin(wp.x * 0.34 + cos(wp.y * 0.28 + uTime * 0.22) * 1.45 - uTime * 0.28)
                   + 0.55 * sin(distC * 0.85 - uTime * 0.45);
        // Sculpted lacquer-painting wave crest bands + crisp horizontal inlaid silver-pearl moon-shimmer ripples
        float ribbonMask = smoothstep(0.72, 1.02, abs(flow));
        float goldEdge = smoothstep(0.60, 0.72, abs(flow)) * (1.0 - smoothstep(0.76, 0.90, abs(flow)));

        float moonCorridor = exp(-wp.x * wp.x * 0.014) * (1.0 - smoothstep(2.5, 18.0, distC));
        float horizWave = sin(wp.y * 4.4 + sin(wp.x * 0.55 + uTime * 0.55) * 1.15 - uTime * 0.42);
        float shimmerLine = smoothstep(0.78, 0.96, horizWave) * (0.28 + 0.72 * moonCorridor);

        vec3 wView = normalize(cameraPosition - vWaterWorldPos);
        float wFres = pow(1.0 - clamp(abs(wView.y), 0.0, 1.0), 1.6);
        vec3 nacreWave = mix(
          vec3(0.22, 0.60, 0.56),
          vec3(0.66, 0.62, 0.80),
          0.5 + 0.5 * sin(wp.x * 0.22 + wp.y * 0.18 + wFres * 3.8 + uTime * 0.25)
        );
        nacreWave = mix(nacreWave, vec3(0.88, 0.87, 0.80), wFres * 0.45);
        vec3 silverRipple = mix(vec3(0.74, 0.84, 0.86), vec3(0.94, 0.91, 0.84), wFres * 0.65);
        vec3 goldLine = vec3(0.86, 0.68, 0.28) * uGoldBrightness;

        vec3 lacquerMirror = vec3(0.032, 0.022, 0.021);
        vec3 col = mix(lacquerMirror, nacreWave, ribbonMask * 0.40 * uIridescenceIntensity);
        col = mix(col, silverRipple, shimmerLine * 0.56 * uIridescenceIntensity);
        col = mix(col, goldLine, goldEdge * 0.56);
        diffuseColor.rgb = col;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec2 ewp = vWaterWorldPos.xz - vec2(0.0, 6.0);
        float eDist = length(ewp);
        float eFlow = sin(ewp.x * 0.34 + cos(ewp.y * 0.28 + uTime * 0.22) * 1.45 - uTime * 0.28)
                    + 0.55 * sin(eDist * 0.85 - uTime * 0.45);
        float eRibbon = smoothstep(0.74, 1.05, abs(eFlow));
        float eGold = smoothstep(0.62, 0.74, abs(eFlow)) * (1.0 - smoothstep(0.77, 0.90, abs(eFlow)));
        float eMoonCorridor = exp(-ewp.x * ewp.x * 0.014) * (1.0 - smoothstep(2.5, 18.0, eDist));
        float eShimmer = smoothstep(0.80, 0.97, sin(ewp.y * 4.4 + sin(ewp.x * 0.55 + uTime * 0.55) * 1.15 - uTime * 0.42))
                       * (0.25 + 0.75 * eMoonCorridor);

        vec3 eView = normalize(cameraPosition - vWaterWorldPos);
        float eFres = pow(1.0 - clamp(abs(eView.y), 0.0, 1.0), 1.8);
        vec3 ePearl = mix(vec3(0.18, 0.52, 0.50), vec3(0.62, 0.56, 0.78), 0.5 + 0.5 * sin(ewp.x * 0.25 + eFres * 4.0));
        vec3 eSilver = vec3(0.78, 0.86, 0.90);
        vec3 eGoldCol = vec3(0.92, 0.72, 0.30) * uGoldBrightness;

        totalEmissiveRadiance += ePearl * eRibbon * (0.12 + 0.20 * eFres) * uIridescenceIntensity
                               + eSilver * eShimmer * (0.18 + 0.24 * eFres) * uIridescenceIntensity
                               + eGoldCol * eGold * 0.22;`,
      );
  };

  material.customProgramCacheKey = () => 'lacquer_mirror_water_v4';
}

/**
 * Burnished "Mài Rà" Lacquer Landscape Shader for SanctuaryTerrain:
 * - Lowlands & distant peaks: ~65% deep glossy Đen Then (#0c0706) & dark Rosewood (#24110b)
 * - Subtle burnished crimson-mahogany mid-slopes (never overly bright rusty orange)
 * - Fine topographic antique gold contour filigree (vân đồng mức sơn thủy sơn mài)
 * - Delicate misty silver-pearl ridge silhouettes on distant mountains matching Chuôn Ngọ plaques
 * - Sparse high-frequency Kim Nhũ (sprinkled gold dust) glinting at grazing light angles
 */
function attachMaiRaTerrainShader(
  material: THREE.MeshPhysicalMaterial,
  sharedUniforms: SharedShaderUniforms,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGoldBrightness = sharedUniforms.uGoldBrightness;
    shader.uniforms.uIridescenceIntensity = sharedUniforms.uIridescenceIntensity;
    shader.uniforms.uTime = sharedUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLacWorldPos;
        varying vec3 vLacWorldNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 lacWp = modelMatrix * vec4(transformed, 1.0);
        vLacWorldPos = lacWp.xyz;
        vLacWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uGoldBrightness;
        uniform float uIridescenceIntensity;
        uniform float uTime;
        varying vec3 vLacWorldPos;
        varying vec3 vLacWorldNormal;

        float lacHash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 wn = normalize(vLacWorldNormal);
        float slope = 1.0 - clamp(wn.y, 0.0, 1.0);
        float elev = vLacWorldPos.y;
        vec3 tView = normalize(cameraPosition - vLacWorldPos);
        float tFres = pow(1.0 - clamp(abs(dot(wn, tView)), 0.0, 1.0), 1.8);

        // Authentic deep dark-rosewood & ebony lacquer Son Ta palette (Chuon Ngo plaque ground)
        vec3 denThen    = vec3(0.028, 0.018, 0.018);
        vec3 canhGian   = vec3(0.105, 0.046, 0.030);
        vec3 sonSon     = vec3(0.32, 0.072, 0.052);
        vec3 vangQuy    = vec3(0.86, 0.68, 0.28) * uGoldBrightness;
        float camDist   = length(cameraPosition - vLacWorldPos);
        float nearFade  = 1.0 - smoothstep(42.0, 145.0, camDist);

        // Multi-scale rubbed lacquer mottle + subtle crushed-eggshell (vo trung) micro-grain
        float mottle = 0.5 + 0.5 * sin(vLacWorldPos.x * 0.14 + cos(vLacWorldPos.z * 0.12) * 1.6);
        float microGrain = lacHash21(floor(vLacWorldPos.xz * 2.4)) * 0.06 * nearFade;
        vec3 baseCol = mix(denThen, canhGian, smoothstep(0.22, 0.88, mottle) * 0.46 + smoothstep(0.8, 5.2, elev) * 0.26);
        baseCol += vec3(0.035, 0.026, 0.020) * microGrain;

        // Restrained crimson-mahogany undertone along sunlit mid-slopes (prevents rusty orange cast)
        float sunCatch = clamp(dot(wn, normalize(vec3(0.65, 0.55, 0.52))), 0.0, 1.0);
        float vermilionMask = smoothstep(1.8, 5.8, elev) * (0.35 + 0.65 * sunCatch) * (1.0 - smoothstep(6.8, 12.0, elev));
        baseCol = mix(baseCol, sonSon, clamp(vermilionMask * 0.26, 0.0, 0.26));

        // Anti-aliased (fwidth) & distance-faded topographic antique-gold contour filigree
        float contourFreq = 0.36;
        float contourWave = abs(fract(elev * contourFreq) - 0.5);
        float contourAA = max(fwidth(elev * contourFreq), 0.012);
        float contourFade = 1.0 - smoothstep(65.0, 185.0, camDist);
        float contourLine = (1.0 - smoothstep(0.008, 0.008 + contourAA * 2.2, contourWave))
                          * smoothstep(0.85, 2.8, elev) * contourFade;
        float ridgeGold = smoothstep(5.5, 13.5, elev) * smoothstep(0.22, 0.50, slope) * (0.35 + 0.65 * sunCatch);
        float goldMask = clamp(contourLine * 0.34 + ridgeGold * 0.42, 0.0, 0.62);
        baseCol = mix(baseCol, vangQuy, goldMask);

        // Iridescent mother-of-pearl (xa cu ngu sac) mountain-ridge mist on distant peaks
        float nacrePhase = vLacWorldPos.x * 0.025 + vLacWorldPos.z * 0.02 + tFres * 3.2;
        vec3 nacreRidge = mix(
          vec3(0.22, 0.56, 0.58),
          vec3(0.62, 0.54, 0.76),
          0.5 + 0.5 * sin(nacrePhase)
        );
        nacreRidge = mix(nacreRidge, vec3(0.84, 0.80, 0.72), tFres * 0.45);
        float peakMist = smoothstep(4.2, 12.5, elev) * (0.28 + 0.72 * tFres) * (0.45 + 0.55 * smoothstep(0.12, 0.42, slope));
        baseCol = mix(baseCol, nacreRidge, clamp(peakMist * 0.36 * uIridescenceIntensity, 0.0, 0.40));

        // Sparse Kim Nhu (sprinkled antique gold dust) — smoothly faded at distance to prevent pixel speckling
        vec2 dustCell = floor(vLacWorldPos.xz * 5.5);
        float dustRand = lacHash21(dustCell);
        float viewGlint = pow(clamp(dot(reflect(-tView, wn), normalize(vec3(0.45, 0.75, 0.48))), 0.0, 1.0), 10.0);
        float dustMask = step(0.985, dustRand) * smoothstep(0.2, 3.8, elev) * (0.30 + 1.25 * viewGlint) * nearFade;
        baseCol = mix(baseCol, vangQuy * 1.22, clamp(dustMask, 0.0, 0.80));

        // Blend subtly with terrain vertex biome hint while keeping dark obsidian lacquer unity
        diffuseColor.rgb = mix(baseCol, baseCol * (0.78 + diffuseColor.rgb * 1.25), 0.16);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float mElev = vLacWorldPos.y;
        float mSlope = 1.0 - clamp(normalize(vLacWorldNormal).y, 0.0, 1.0);
        float mContour = (1.0 - smoothstep(0.010, 0.032, abs(fract(mElev * 0.42) - 0.5))) * smoothstep(0.65, 2.4, mElev);
        float mRidge = smoothstep(5.5, 13.5, mElev) * smoothstep(0.22, 0.50, mSlope);
        metalnessFactor = clamp(0.04 + (mContour * 0.36 + mRidge * 0.48), 0.04, 0.72);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float eElev = vLacWorldPos.y;
        float eSlope = 1.0 - clamp(normalize(vLacWorldNormal).y, 0.0, 1.0);
        float eCamDist = length(cameraPosition - vLacWorldPos);
        float eNearFade = 1.0 - smoothstep(42.0, 145.0, eCamDist);
        float eContourFade = 1.0 - smoothstep(65.0, 185.0, eCamDist);
        float eContourAA = max(fwidth(eElev * 0.36), 0.012);
        float eContour = (1.0 - smoothstep(0.008, 0.008 + eContourAA * 2.2, abs(fract(eElev * 0.36) - 0.5)))
                       * smoothstep(0.85, 2.8, eElev) * eContourFade;
        vec2 eDustCell = floor(vLacWorldPos.xz * 5.5);
        float eDust = step(0.986, lacHash21(eDustCell)) * smoothstep(0.25, 4.0, eElev) * eNearFade;
        float eRidgeSilver = smoothstep(5.2, 13.0, eElev) * smoothstep(0.18, 0.46, eSlope);
        totalEmissiveRadiance += vec3(0.78, 0.56, 0.20) * (eContour * 0.08 + eDust * 0.16) * uGoldBrightness
                               + vec3(0.38, 0.58, 0.64) * eRidgeSilver * 0.10 * uIridescenceIntensity;`,
      );
  };

  material.customProgramCacheKey = () => 'lacquer_mai_ra_terrain_v4';
}

export function createInlayMaterialSuite(
  scope: ResourceScope,
  renderer?: THREE.WebGLRenderer,
  initialSettings?: Partial<LookDevSettings>,
): InlayMaterialSuite {
  const currentSettings: LookDevSettings = {
    ...LOOKDEV_DEFAULT_CONFIG,
    ...initialSettings,
  };

  const sharedUniforms: SharedShaderUniforms = {
    uTime: { value: 0 },
    uIridescenceIntensity: { value: currentSettings.iridescenceIntensity },
    uGoldBrightness: { value: currentSettings.goldLeafBrightness },
  };

  const bridgeUniforms: InteractiveBridgeUniforms = {
    uTime: sharedUniforms.uTime,
    uFocusPos: { value: new THREE.Vector3(0, 0, 51) },
    uGoldBrightness: sharedUniforms.uGoldBrightness,
  };

  // Procedural textures (100% self-contained, zero external texture dependency)
  const thicknessMap = createOrganicIridescenceThicknessMap(scope, renderer, 551);
  const fineLacquerRoughMap = createProceduralNoiseRoughnessMap(scope, renderer, 619);

  const rosewoodTex = createLacquerWoodTextures(scope, renderer, {
    baseHex: '#100b0a',
    grainHex: '#0b0706',
    highlightHex: '#35170c',
    seed: 101,
    gildedVeins: true,
  });

  const mahoganyTex = createLacquerWoodTextures(scope, renderer, {
    baseHex: '#25110a',
    grainHex: '#120906',
    highlightHex: '#522111',
    seed: 202,
    gildedVeins: true,
  });

  const goldMaps = createGoldLeafPBRMaps(scope, renderer, {
    baseHex: '#d4a843',
    warmHex: '#e8c36a',
    undercoatHex: '#851e16',
    seed: 404,
  });

  const silverMaps = createGoldLeafPBRMaps(scope, renderer, {
    baseHex: '#c7c2b8',
    warmHex: '#dfd9cc',
    undercoatHex: '#3d1a0e',
    seed: 409,
  });

  const plaqueTex = createCalligraphyPlaqueTexture(scope, renderer);

  // =========================================================================
  // 10-15% HERO ACCENTS: MOTHER-OF-PEARL / NACRE INLAY (Upgraded Thin-Film Iridescence)
  // =========================================================================
  const nacreIridescent = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8ddd8,
      roughness: 0.15,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      iridescence: 1.0,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [180, 520],
      ...(thicknessMap ? { iridescenceThicknessMap: thicknessMap } : {}),
    }),
  );
  attachMotherOfPearlShader(nacreIridescent, sharedUniforms, {
    phaseOffset: 0.12,
    mosaicScale: 3.1,
    tintStrength: 0.92,
    emissiveLift: 0.24,
  });

  const nacreFlameRed = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xdec8c2,
      roughness: 0.15,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      iridescence: 1.0,
      iridescenceIOR: 1.46,
      iridescenceThicknessRange: [180, 520],
      ...(thicknessMap ? { iridescenceThicknessMap: thicknessMap } : {}),
    }),
  );
  attachMotherOfPearlShader(nacreFlameRed, sharedUniforms, {
    phaseOffset: 0.52,
    mosaicScale: 3.5,
    tintStrength: 0.92,
    emissiveLift: 0.26,
    roseBias: 0.65,
  });

  const nacreJadeEmerald = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xc2dcd4,
      roughness: 0.15,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      iridescence: 1.0,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [180, 520],
      ...(thicknessMap ? { iridescenceThicknessMap: thicknessMap } : {}),
    }),
  );
  attachMotherOfPearlShader(nacreJadeEmerald, sharedUniforms, {
    phaseOffset: 0.02,
    mosaicScale: 2.9,
    tintStrength: 0.88,
    emissiveLift: 0.22,
  });

  const nacreSilverMoon = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xe4e2da,
      roughness: 0.15,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.09,
      iridescence: 1.0,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [180, 520],
      ...(thicknessMap ? { iridescenceThicknessMap: thicknessMap } : {}),
    }),
  );
  attachMotherOfPearlShader(nacreSilverMoon, sharedUniforms, {
    phaseOffset: 0.65,
    mosaicScale: 0.72,
    tintStrength: 0.74,
    emissiveLift: 0.56,
    silverBias: 0.72,
  });

  // =========================================================================
  // 60-65% DEEP LACQUER BASE (Glossy Clearcoat + Subtle Hand-Rubbed Roughness)
  // =========================================================================
  const rosewoodPolished = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: rosewoodTex.map ? 0xffffff : 0x100b0a,
      ...(rosewoodTex.map ? { map: rosewoodTex.map } : {}),
      ...(rosewoodTex.bumpMap ? { bumpMap: rosewoodTex.bumpMap } : {}),
      ...(fineLacquerRoughMap
        ? { roughnessMap: fineLacquerRoughMap }
        : rosewoodTex.roughnessMap
          ? { roughnessMap: rosewoodTex.roughnessMap }
          : {}),
      bumpScale: 0.012,
      roughness: 0.3,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.14,
    }),
  );

  const mahoganyDark = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: mahoganyTex.map ? 0xffffff : LACQUER_PALETTE.canhGianDeep,
      ...(mahoganyTex.map ? { map: mahoganyTex.map } : {}),
      ...(mahoganyTex.bumpMap ? { bumpMap: mahoganyTex.bumpMap } : {}),
      ...(mahoganyTex.roughnessMap ? { roughnessMap: mahoganyTex.roughnessMap } : {}),
      bumpScale: 0.015,
      roughness: 0.32,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.15,
    }),
  );

  // Interactive Gilded Lacquer Bridge Material (replaces crude zigzag squiggle)
  const rosewoodInlaidPath = createInteractiveBridgeMaterial(scope, renderer, bridgeUniforms);

  const darkStonePlinth = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x160f0d,
      ...(rosewoodTex.bumpMap ? { bumpMap: rosewoodTex.bumpMap } : {}),
      ...(fineLacquerRoughMap ? { roughnessMap: fineLacquerRoughMap } : {}),
      bumpScale: 0.014,
      roughness: 0.42,
      metalness: 0.12,
      clearcoat: 0.78,
      clearcoatRoughness: 0.18,
    }),
  );

  // =========================================================================
  // 25-30% SON SON THEP VANG / BAC (Vermilion Lacquer & Square-Seam Gold/Silver Leaf)
  // =========================================================================
  const vermilionLacquer = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: LACQUER_PALETTE.sonSonDeep,
      ...(fineLacquerRoughMap ? { roughnessMap: fineLacquerRoughMap } : {}),
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.14,
    }),
  );

  const goldLeaf24K = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: goldMaps.map ? 0xffffff : LACQUER_PALETTE.vangQuyDeep,
      ...(goldMaps.map ? { map: goldMaps.map } : {}),
      ...(goldMaps.bumpMap ? { bumpMap: goldMaps.bumpMap } : {}),
      ...(goldMaps.roughnessMap ? { roughnessMap: goldMaps.roughnessMap } : {}),
      ...(goldMaps.metalnessMap ? { metalnessMap: goldMaps.metalnessMap } : {}),
      bumpScale: 0.018,
      roughness: 0.92, // modulated by roughnessMap (0.19 - 0.42)
      metalness: 0.94, // modulated by metalnessMap (0.92 on gold, 0.08 on rubbed seams)
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
      emissive: new THREE.Color(0x3a2508),
      emissiveIntensity: 0.2,
    }),
  );

  const silverHoangKim = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: silverMaps.map ? 0xffffff : LACQUER_PALETTE.bacThepMuted,
      ...(silverMaps.map ? { map: silverMaps.map } : {}),
      ...(silverMaps.bumpMap ? { bumpMap: silverMaps.bumpMap } : {}),
      ...(silverMaps.roughnessMap ? { roughnessMap: silverMaps.roughnessMap } : {}),
      ...(silverMaps.metalnessMap ? { metalnessMap: silverMaps.metalnessMap } : {}),
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.9,
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
      emissive: new THREE.Color(0x1a1a1d),
      emissiveIntensity: 0.16,
    }),
  );

  // Restrained emissive on Hoanh Phi plaque so gilded calligraphy stays razor-sharp with zero blowout
  const hoanhPhiPlaque = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: plaqueTex ? 0xffffff : LACQUER_PALETTE.sonSonDeep,
      ...(plaqueTex ? { map: plaqueTex } : {}),
      roughness: 0.34,
      metalness: 0.24,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
      emissive: new THREE.Color(0x2c1406),
      emissiveIntensity: 0.16,
    }),
  );

  const ancientBronze = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x5c4630,
      ...(goldMaps.bumpMap ? { bumpMap: goldMaps.bumpMap } : {}),
      bumpScale: 0.018,
      roughness: 0.42,
      metalness: 0.78,
    }),
  );

  const lanternAmberGlow = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xffd78a,
      emissive: new THREE.Color(0xff9f34),
      emissiveIntensity: 1.6,
      roughness: 0.3,
      metalness: 0.0,
    }),
  );

  const silverLanternGlow = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xebe8df,
      emissive: new THREE.Color(0xa6c5d8),
      emissiveIntensity: 1.3,
      roughness: 0.28,
      metalness: 0.05,
    }),
  );

  // Mirror Lacquer Pond Water
  const mirrorWater = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0807,
      roughness: 0.07,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 0.65,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [240, 520],
      transparent: true,
      opacity: 0.97,
    }),
  );
  attachMirrorWaterShader(mirrorWater, sharedUniforms);

  // Burnished "Mai Ra" Lacquer Terrain Material
  const lacquerTerrain = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      ...(rosewoodTex.bumpMap ? { bumpMap: rosewoodTex.bumpMap } : {}),
      ...(fineLacquerRoughMap ? { roughnessMap: fineLacquerRoughMap } : {}),
      bumpScale: 0.012,
      roughness: 0.62,
      metalness: 0.10,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
    }),
  );
  attachMaiRaTerrainShader(lacquerTerrain, sharedUniforms);

  const clearcoatTargets: Array<{ mat: THREE.MeshPhysicalMaterial; baseClearcoat: number; baseRough: number }> = [
    { mat: nacreIridescent, baseClearcoat: 1.0, baseRough: 0.07 },
    { mat: nacreFlameRed, baseClearcoat: 1.0, baseRough: 0.07 },
    { mat: nacreJadeEmerald, baseClearcoat: 1.0, baseRough: 0.08 },
    { mat: nacreSilverMoon, baseClearcoat: 1.0, baseRough: 0.06 },
    { mat: rosewoodPolished, baseClearcoat: 1.0, baseRough: 0.09 },
    { mat: mahoganyDark, baseClearcoat: 1.0, baseRough: 0.11 },
    { mat: rosewoodInlaidPath, baseClearcoat: 1.0, baseRough: 0.08 },
    { mat: vermilionLacquer, baseClearcoat: 1.0, baseRough: 0.08 },
    { mat: hoanhPhiPlaque, baseClearcoat: 1.0, baseRough: 0.08 },
    { mat: mirrorWater, baseClearcoat: 1.0, baseRough: 0.05 },
    { mat: lacquerTerrain, baseClearcoat: 0.45, baseRough: 0.28 },
  ];

  const nacreMaterials = [nacreIridescent, nacreFlameRed, nacreJadeEmerald, nacreSilverMoon];

  const applyLookDevSettings = (partial: Partial<LookDevSettings>): LookDevSettings => {
    if (partial.iridescenceIntensity !== undefined) {
      currentSettings.iridescenceIntensity = Math.max(0, Math.min(1.8, partial.iridescenceIntensity));
    }
    if (partial.goldLeafBrightness !== undefined) {
      currentSettings.goldLeafBrightness = Math.max(0.4, Math.min(1.8, partial.goldLeafBrightness));
    }
    if (partial.fogDensity !== undefined) {
      currentSettings.fogDensity = Math.max(0.001, Math.min(0.015, partial.fogDensity));
    }
    if (partial.clearcoatGloss !== undefined) {
      currentSettings.clearcoatGloss = Math.max(0.15, Math.min(1.0, partial.clearcoatGloss));
    }
    if (partial.bloomStrength !== undefined) {
      currentSettings.bloomStrength = Math.max(0, Math.min(1.2, partial.bloomStrength));
    }

    sharedUniforms.uIridescenceIntensity.value = currentSettings.iridescenceIntensity;
    sharedUniforms.uGoldBrightness.value = currentSettings.goldLeafBrightness;

    // Update physical iridescence strength on nacre materials
    const physIrid = clamp01(currentSettings.iridescenceIntensity);
    for (const m of nacreMaterials) {
      m.iridescence = physIrid;
    }
    mirrorWater.iridescence = physIrid * 0.65;

    // Update antique gold leaf brightness & warm specular lift (restrained on plaques)
    goldLeaf24K.emissiveIntensity = 0.2 * currentSettings.goldLeafBrightness;
    silverHoangKim.emissiveIntensity = 0.16 * currentSettings.goldLeafBrightness;
    hoanhPhiPlaque.emissiveIntensity = 0.16 * currentSettings.goldLeafBrightness;

    // Update clearcoat optical gloss layer across lacquer & nacre suite
    const gloss = currentSettings.clearcoatGloss;
    for (const item of clearcoatTargets) {
      item.mat.clearcoat = item.baseClearcoat * gloss;
      item.mat.clearcoatRoughness = Math.min(0.48, item.baseRough + (1.0 - gloss) * 0.28);
    }

    return { ...currentSettings };
  };

  applyLookDevSettings(currentSettings);

  return {
    nacreIridescent,
    nacreFlameRed,
    nacreJadeEmerald,
    nacreSilverMoon,
    rosewoodPolished,
    mahoganyDark,
    rosewoodInlaidPath,
    darkStonePlinth,
    vermilionLacquer,
    goldLeaf24K,
    silverHoangKim,
    hoanhPhiPlaque,
    ancientBronze,
    lanternAmberGlow,
    silverLanternGlow,
    mirrorWater,
    lacquerTerrain,
    updateUniforms(elapsed: number, focusPos?: THREE.Vector3) {
      sharedUniforms.uTime.value = elapsed;
      if (focusPos) {
        bridgeUniforms.uFocusPos.value.copy(focusPos);
      }
    },
    applyLookDevSettings,
    getLookDevSettings() {
      return { ...currentSettings };
    },
  };
}
