import * as THREE from 'three';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';
import {
  SignageAtlasLike,
  VietnamBuilderContext,
  createSculptedRockGeometry,
  mulberry32
} from './vietnamGeometryHelpers';

/**
 * Shared high-detail Vietnamese architectural motifs, sculpted figures, signage plaques,
 * ceremonial bronzes, traditional watercraft, historical vehicles, and regional flora.
 * Every geometry builder returns BufferGeometry parts ready for `mergeNormalized` to keep draw calls low.
 */

export interface SignagePlaqueOptions {
  text: string;
  subText?: string;
  bgColor?: string;
  borderColor?: string;
  textColor?: string;
  width?: number;
  height?: number;
  depth?: number;
  style?:
  | 'royal'
  | 'market'
  | 'stone'
  | 'bronze'
  | 'lacquer_mural'
  | 'ceramic_relief'
  | 'nhat_thi_nhat_hoa'
  | 'han_nom_stele'
  | 'stone_relief'
  | 'cu_chi_welcome'
  | 'blue_plaque';
  motifSeed?: number;
}

/**
 * Generates a crisp Canvas-based Vietnamese signage / calligraphy / mural texture (Node/Vitest safe).
 */
function drawSignageToCanvas(
  ctx2d: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  opts: SignagePlaqueOptions
): void {
  const style = opts.style ?? 'royal';
  const bg =
    opts.bgColor ??
    (style === 'market'
      ? '#1a5e3c'
      : style === 'stone' || style === 'han_nom_stele' || style === 'stone_relief'
        ? '#6f6c64'
        : style === 'bronze'
          ? '#4b3b24'
          : style === 'lacquer_mural'
            ? '#3c1210'
            : style === 'ceramic_relief'
              ? '#184e4a'
              : style === 'nhat_thi_nhat_hoa'
                ? '#7e1a16'
                : style === 'cu_chi_welcome'
                  ? '#5c2c16'
                  : style === 'blue_plaque'
                    ? '#16457a'
                    : '#7d1614');
  const border =
    opts.borderColor ??
    (style === 'stone' || style === 'han_nom_stele' || style === 'stone_relief'
      ? '#b8b2a4'
      : style === 'blue_plaque'
        ? '#e8eef5'
        : style === 'ceramic_relief'
          ? '#e8c254'
          : '#e6b83e');
  const fg =
    opts.textColor ??
    (style === 'stone' || style === 'han_nom_stele' || style === 'stone_relief'
      ? '#e2ddd0'
      : style === 'blue_plaque'
        ? '#ffffff'
        : style === 'cu_chi_welcome'
          ? '#f8e6b4'
          : style === 'market'
            ? '#f8e391'
            : '#f7d15c');

  ctx2d.save();
  ctx2d.translate(originX, originY);
  ctx2d.beginPath();
  ctx2d.rect(0, 0, 512, 256);
  ctx2d.clip();

  ctx2d.fillStyle = bg;
  ctx2d.fillRect(0, 0, 512, 256);

  // Subtle heritage texture grain
  const rand = mulberry32(opts.motifSeed ?? 101);
  ctx2d.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 180; i++) {
    ctx2d.fillRect(rand() * 512, rand() * 256, 3 + rand() * 14, 1 + rand() * 2);
  }

  if (style === 'lacquer_mural') {
    // Traditional Vietnamese lacquer landscape (golden hills, pagoda, river, pine)
    const grad = ctx2d.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#5a1612');
    grad.addColorStop(0.55, '#8c2b16');
    grad.addColorStop(1, '#26100e');
    ctx2d.fillStyle = grad;
    ctx2d.fillRect(0, 0, 512, 256);

    // Sun & clouds
    ctx2d.fillStyle = '#f2c14e';
    ctx2d.beginPath();
    ctx2d.arc(380, 74, 34, 0, Math.PI * 2);
    ctx2d.fill();

    // Golden karst mountains
    ctx2d.fillStyle = '#c88e2b';
    ctx2d.beginPath();
    ctx2d.moveTo(0, 185);
    ctx2d.quadraticCurveTo(85, 95, 165, 168);
    ctx2d.quadraticCurveTo(255, 72, 340, 162);
    ctx2d.quadraticCurveTo(435, 108, 512, 175);
    ctx2d.lineTo(512, 256);
    ctx2d.lineTo(0, 256);
    ctx2d.closePath();
    ctx2d.fill();

    // River reflection ribbons
    ctx2d.strokeStyle = '#f5d26b';
    ctx2d.lineWidth = 3;
    for (let r = 0; r < 6; r++) {
      ctx2d.beginPath();
      ctx2d.moveTo(40 + r * 32, 198 + r * 8);
      ctx2d.quadraticCurveTo(250, 188 + r * 8, 460 - r * 24, 202 + r * 8);
      ctx2d.stroke();
    }
  } else if (style === 'ceramic_relief') {
    // 4 distinct Biên Hòa glazed ceramic reliefs (Bến Thành South: Ox & Duck, East: Coffee & Rice, West: Lotus & Fish, North: Banana & Stingray)
    const grad = ctx2d.createRadialGradient(256, 128, 12, 256, 128, 230);
    grad.addColorStop(0, '#286c5e');
    grad.addColorStop(1, '#10343a');
    ctx2d.fillStyle = grad;
    ctx2d.fillRect(0, 0, 512, 256);
    const variant = Math.abs(Math.floor(opts.motifSeed ?? 0)) % 4;
    ctx2d.strokeStyle = '#e5bd53';
    ctx2d.lineWidth = 5;
    ctx2d.strokeRect(26, 26, 460, 204);
    if (variant === 0) {
      // Cửa Nam: Sculpted Ox Head & Swimming Duck
      ctx2d.fillStyle = '#d9a44a';
      ctx2d.beginPath();
      ctx2d.ellipse(185, 118, 56, 46, 0, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.strokeStyle = '#f2deb0';
      ctx2d.lineWidth = 10;
      ctx2d.beginPath();
      ctx2d.arc(185, 86, 56, Math.PI * 1.12, Math.PI * 1.88);
      ctx2d.stroke();
      ctx2d.fillStyle = '#e8cf78';
      ctx2d.beginPath();
      ctx2d.ellipse(342, 138, 46, 26, -0.1, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.beginPath();
      ctx2d.arc(384, 108, 16, 0, Math.PI * 2);
      ctx2d.fill();
    } else if (variant === 1) {
      // Cửa Đông: Golden Rice Sheaves & Coffee Branch
      ctx2d.strokeStyle = '#f2c85b';
      ctx2d.lineWidth = 6;
      for (let i = -3; i <= 3; i++) {
        ctx2d.beginPath();
        ctx2d.moveTo(160, 204);
        ctx2d.quadraticCurveTo(160 + i * 16, 120, 160 + i * 32, 66 + Math.abs(i) * 8);
        ctx2d.stroke();
      }
      ctx2d.fillStyle = '#d64531';
      for (let b = 0; b < 8; b++) {
        ctx2d.beginPath();
        ctx2d.arc(312 + (b % 4) * 28, 92 + Math.floor(b / 4) * 34, 11, 0, Math.PI * 2);
        ctx2d.fill();
      }
    } else if (variant === 2) {
      // Cửa Tây: Blooming Lotus & Carp Fish
      ctx2d.fillStyle = '#f08aa8';
      for (let i = -3; i <= 3; i++) {
        ctx2d.beginPath();
        ctx2d.ellipse(168 + i * 24, 128 + Math.abs(i) * 6, 16, 44 - Math.abs(i) * 4, i * 0.24, 0, Math.PI * 2);
        ctx2d.fill();
      }
      ctx2d.fillStyle = '#e6b94c';
      ctx2d.beginPath();
      ctx2d.ellipse(355, 132, 62, 28, -0.15, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.beginPath();
      ctx2d.moveTo(410, 126);
      ctx2d.lineTo(446, 98);
      ctx2d.lineTo(446, 158);
      ctx2d.closePath();
      ctx2d.fill();
    } else {
      // Cửa Bắc: Banana Bunch & Stingray
      ctx2d.fillStyle = '#e8c43d';
      for (let b = -2; b <= 2; b++) {
        ctx2d.beginPath();
        ctx2d.ellipse(158 + b * 22, 126 + Math.abs(b) * 8, 12, 46, b * 0.22, 0, Math.PI * 2);
        ctx2d.fill();
      }
      ctx2d.fillStyle = '#7bb8c4';
      ctx2d.beginPath();
      ctx2d.moveTo(350, 74);
      ctx2d.quadraticCurveTo(426, 122, 350, 168);
      ctx2d.quadraticCurveTo(278, 122, 350, 74);
      ctx2d.fill();
      ctx2d.strokeStyle = '#7bb8c4';
      ctx2d.lineWidth = 5;
      ctx2d.beginPath();
      ctx2d.moveTo(350, 168);
      ctx2d.lineTo(385, 212);
      ctx2d.stroke();
    }
  } else if (style === 'nhat_thi_nhat_hoa') {
    // Huế Imperial Enamel Frieze (*Cổ diêm Nhất Thi Nhất Họa* - 12 crisp jewel-like square Pháp Lam panels)
    ctx2d.fillStyle = '#6f1112';
    ctx2d.fillRect(0, 0, 512, 256);
    const cols = 12;
    const cellW = 496 / cols;
    const glyphs = ['太', '和', '瑞', '氣', '萬', '壽', '無', '疆'];
    const enamelBgs = ['#1a6d5c', '#1e4e8c', '#9c201c', '#207268'];
    for (let c = 0; c < cols; c++) {
      const px = 8 + c * cellW;
      const isPoem = c % 2 === 0;
      ctx2d.fillStyle = isPoem ? '#f4ebd2' : enamelBgs[(c >> 1) % enamelBgs.length];
      ctx2d.fillRect(px + 2, 24, cellW - 4, 208);
      ctx2d.strokeStyle = '#ecc042';
      ctx2d.lineWidth = 3;
      ctx2d.strokeRect(px + 2, 24, cellW - 4, 208);
      if (isPoem) {
        ctx2d.fillStyle = '#241812';
        ctx2d.font = 'bold 17px "SimSun", Georgia, serif';
        ctx2d.textAlign = 'center';
        ctx2d.textBaseline = 'middle';
        for (let col = 0; col < 2; col++) {
          for (let row = 0; row < 5; row++) {
            const g = glyphs[(c + col * 3 + row) % glyphs.length];
            ctx2d.fillText(g, px + 11 + col * 16, 48 + row * 38);
          }
        }
      } else {
        // Ornate Pháp Lam cloisonné floral/dragon enamel medallion
        const mx = px + cellW * 0.5;
        ctx2d.fillStyle = '#f2c444';
        ctx2d.beginPath();
        ctx2d.ellipse(mx, 128, cellW * 0.34, 62, 0, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.fillStyle = '#d84e58';
        ctx2d.beginPath();
        ctx2d.arc(mx, 108, 11, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.fillStyle = '#f8e284';
        ctx2d.beginPath();
        ctx2d.arc(mx, 108, 5, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.strokeStyle = '#6fe0b2';
        ctx2d.lineWidth = 3;
        ctx2d.beginPath();
        ctx2d.moveTo(px + 7, 184);
        ctx2d.quadraticCurveTo(mx, 146, px + cellW - 7, 178);
        ctx2d.stroke();
      }
    }
  } else if (style === 'han_nom_stele') {
    // Incised stone stele calligraphy columns + arched dragon-cloud forehead
    ctx2d.fillStyle = '#5f615d';
    ctx2d.fillRect(0, 0, 512, 256);
    ctx2d.strokeStyle = '#9aa097';
    ctx2d.lineWidth = 6;
    ctx2d.strokeRect(20, 18, 472, 220);
    ctx2d.fillStyle = '#c8c4b8';
    for (let col = 0; col < 14; col++) {
      for (let row = 0; row < 7; row++) {
        if (rand() > 0.14) {
          ctx2d.fillRect(42 + col * 31, 38 + row * 26, 14, 15);
        }
      }
    }
  } else if (style === 'stone_relief') {
    // Lũng Cú green-stone historical bas-relief panel
    ctx2d.fillStyle = '#606b66';
    ctx2d.fillRect(0, 0, 512, 256);
    ctx2d.fillStyle = '#8b968e';
    for (let k = 0; k < 5; k++) {
      ctx2d.beginPath();
      ctx2d.arc(92 + k * 82, 112 + (k % 2) * 14, 24, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.fillRect(72 + k * 82, 138, 40, 74);
    }
  } else if (style === 'cu_chi_welcome') {
    // Iconic varnished red-brown wood Củ Chi welcome board
    const g = ctx2d.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#6c341a');
    g.addColorStop(1, '#471f0e');
    ctx2d.fillStyle = g;
    ctx2d.fillRect(0, 0, 512, 256);
    ctx2d.strokeStyle = '#f2ca52';
    ctx2d.lineWidth = 8;
    ctx2d.strokeRect(14, 14, 484, 228);
  }

  // Ornamental double border + corner cloud scrolls
  if (style !== 'nhat_thi_nhat_hoa' && style !== 'han_nom_stele' && style !== 'stone_relief') {
    ctx2d.strokeStyle = border;
    ctx2d.lineWidth = 10;
    ctx2d.strokeRect(10, 10, 492, 236);
    ctx2d.lineWidth = 3;
    ctx2d.strokeRect(22, 22, 468, 212);

    for (const [cx, cy] of [
      [32, 32],
      [480, 32],
      [32, 224],
      [480, 224]
    ]) {
      ctx2d.fillStyle = border;
      ctx2d.fillRect(cx - 8, cy - 8, 16, 16);
    }
  }

  if (opts.text || opts.subText) {
    ctx2d.fillStyle = fg;
    ctx2d.textAlign = 'center';
    ctx2d.textBaseline = 'middle';
    if (opts.text) {
      const fontSize =
        opts.text.length <= 6
          ? 108
          : opts.text.length > 22
            ? 32
            : opts.text.length > 16
              ? 38
              : opts.text.length > 11
                ? 48
                : 60;
      ctx2d.font = `bold ${fontSize}px "KaiTi", "STKaiti", Georgia, "Times New Roman", serif`;
      ctx2d.fillText(opts.text, 256, opts.subText ? 104 : 130, 444);
    }
    if (opts.subText) {
      ctx2d.font = 'bold 25px Georgia, "Times New Roman", serif';
      ctx2d.fillText(opts.subText, 256, opts.text ? 168 : 206, 434);
    }
  }

  ctx2d.restore();
}

/**
 * Generates a crisp Canvas-based Vietnamese signage / calligraphy / mural texture (Node/Vitest safe).
 */
export function createVietnamSignageTexture(
  opts: SignagePlaqueOptions,
  extraTextures?: THREE.Texture[]
): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx2d = canvas.getContext('2d');
  if (!ctx2d) return null;

  drawSignageToCanvas(ctx2d, 0, 0, opts);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  if (extraTextures) extraTextures.push(tex);
  return tex;
}

interface AtlasSheet {
  canvas: HTMLCanvasElement;
  ctx2d: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  nextSlot: number;
}

interface AtlasSlotRect {
  sheetIndex: number;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

/**
 * Packs up to 32 Vietnamese signage plaques per 2048×2048 CanvasTexture sheet (4×8 cells of 512×256)
 * so dozens of plaques share a handful of textures and materials instead of creating 1 texture + 1 material each.
 */
export class SignageAtlas implements SignageAtlasLike {
  private static readonly COLS = 4;
  private static readonly ROWS = 8;
  private static readonly CELL_W = 512;
  private static readonly CELL_H = 256;
  private static readonly CAPACITY = 32;

  private readonly sheets: AtlasSheet[] = [];
  private readonly slotCache = new Map<string, AtlasSlotRect>();
  private readonly matCache = new Map<string, THREE.MeshStandardMaterial>();
  private reusedMaterials = 0;

  private allocateSlot(opts: SignagePlaqueOptions): AtlasSlotRect | null {
    if (typeof document === 'undefined') return null;
    const style = opts.style ?? 'royal';
    const key = [
      style,
      opts.text ?? '',
      opts.subText ?? '',
      opts.bgColor ?? '',
      opts.borderColor ?? '',
      opts.textColor ?? '',
      opts.motifSeed ?? 101
    ].join('|');

    const cached = this.slotCache.get(key);
    if (cached) return cached;

    let sheetIdx = this.sheets.length - 1;
    let sheet = sheetIdx >= 0 ? this.sheets[sheetIdx] : undefined;
    if (!sheet || sheet.nextSlot >= SignageAtlas.CAPACITY) {
      const mobile = isMobileOrTabletDevice();
      const scale = mobile
        ? 0.5
        : typeof window !== 'undefined' && (window.devicePixelRatio ?? 1) >= 1
          ? 2
          : 1;
      const canvas = document.createElement('canvas');
      canvas.width = SignageAtlas.COLS * SignageAtlas.CELL_W * scale;
      canvas.height = SignageAtlas.ROWS * SignageAtlas.CELL_H * scale;
      const ctx2d = canvas.getContext('2d');
      if (!ctx2d) return null;
      if (scale !== 1) ctx2d.scale(scale, scale);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = mobile ? 4 : 16;
      sheet = { canvas, ctx2d, texture, nextSlot: 0 };
      this.sheets.push(sheet);
      sheetIdx = this.sheets.length - 1;
    }

    const slot = sheet.nextSlot++;
    const col = slot % SignageAtlas.COLS;
    const row = Math.floor(slot / SignageAtlas.COLS);
    drawSignageToCanvas(sheet.ctx2d, col * SignageAtlas.CELL_W, row * SignageAtlas.CELL_H, opts);
    sheet.texture.needsUpdate = true;

    const padU = 2 / sheet.canvas.width;
    const padV = 2 / sheet.canvas.height;
    const u0 = col / SignageAtlas.COLS + padU;
    const u1 = (col + 1) / SignageAtlas.COLS - padU;
    const v1 = 1.0 - row / SignageAtlas.ROWS - padV;
    const v0 = 1.0 - (row + 1) / SignageAtlas.ROWS + padV;

    const rect: AtlasSlotRect = { sheetIndex: sheetIdx, u0, v0, u1, v1 };
    this.slotCache.set(key, rect);
    return rect;
  }

  public getStats(): {
    sheets: number;
    cachedPlaques: number;
    materials: number;
    reusedMaterials: number;
  } {
    return {
      sheets: this.sheets.length,
      cachedPlaques: this.slotCache.size,
      materials: this.matCache.size,
      reusedMaterials: this.reusedMaterials
    };
  }

  public createPlaqueMesh(opts: SignagePlaqueOptions): THREE.Mesh {
    const w = opts.width ?? 3.2;
    const h = opts.height ?? 1.0;
    const d = opts.depth ?? 0.14;
    const style = opts.style ?? 'royal';
    const roughness = style === 'bronze' ? 0.38 : style === 'stone' ? 0.78 : 0.42;
    const metalness = style === 'bronze' || style === 'royal' ? 0.32 : 0.08;

    const geo = new THREE.BoxGeometry(w, h, d);
    const rect = this.allocateSlot(opts);
    let mat: THREE.MeshStandardMaterial;

    if (rect) {
      const uv = geo.attributes.uv;
      const du = rect.u1 - rect.u0;
      const dv = rect.v1 - rect.v0;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, rect.u0 + uv.getX(i) * du, rect.v0 + uv.getY(i) * dv);
      }
      uv.needsUpdate = true;

      const matKey = `atlas|${rect.sheetIndex}|${roughness.toFixed(2)}|${metalness.toFixed(2)}`;
      const existing = this.matCache.get(matKey);
      if (existing) {
        mat = existing;
        this.reusedMaterials++;
      } else {
        mat = new THREE.MeshStandardMaterial({
          color: '#ffffff',
          map: this.sheets[rect.sheetIndex].texture,
          roughness,
          metalness
        });
        mat.userData.sharedProtected = true;
        this.matCache.set(matKey, mat);
      }
    } else {
      const fallbackBg = opts.bgColor ?? '#8b1a16';
      const matKey = `fallback|${fallbackBg}|${roughness.toFixed(2)}|${metalness.toFixed(2)}`;
      const existing = this.matCache.get(matKey);
      if (existing) {
        mat = existing;
        this.reusedMaterials++;
      } else {
        mat = new THREE.MeshStandardMaterial({
          color: fallbackBg,
          map: null,
          roughness,
          metalness
        });
        mat.userData.sharedProtected = true;
        this.matCache.set(matKey, mat);
      }
    }

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    return mesh;
  }

  public dispose(): void {
    for (const mat of this.matCache.values()) {
      mat.dispose();
    }
    this.matCache.clear();
    for (const sheet of this.sheets) {
      sheet.texture.dispose();
    }
    this.sheets.length = 0;
    this.slotCache.clear();
    this.reusedMaterials = 0;
  }
}

/**
 * Creates a framed 3D plaque / signboard mesh with crisp Canvas calligraphy texture,
 * packed into `ctx.signageAtlas` when provided or tracked cleanly for deterministic GPU disposal.
 */
export function createSignagePlaqueMesh(
  opts: SignagePlaqueOptions,
  ctx?: Pick<VietnamBuilderContext, 'extraTextures' | 'extraMaterials' | 'signageAtlas'>
): THREE.Mesh {
  if (ctx?.signageAtlas) {
    return ctx.signageAtlas.createPlaqueMesh(opts);
  }
  const w = opts.width ?? 3.2;
  const h = opts.height ?? 1.0;
  const d = opts.depth ?? 0.14;
  const tex = createVietnamSignageTexture(opts, ctx?.extraTextures);
  const mat = new THREE.MeshStandardMaterial({
    color: tex ? '#ffffff' : opts.bgColor ?? '#8b1a16',
    map: tex,
    roughness: opts.style === 'bronze' ? 0.38 : opts.style === 'stone' ? 0.78 : 0.42,
    metalness: opts.style === 'bronze' || opts.style === 'royal' ? 0.32 : 0.08
  });
  if (ctx?.extraMaterials) ctx.extraMaterials.push(mat);
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Helper to transform a list of geometries by rotation Y and translation.
 */
function transformParts(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.BufferGeometry[] {
  for (const g of parts) {
    if (rotY !== 0) g.rotateY(rotY);
    g.translate(x, y, z);
  }
  return parts;
}

/**
 * Builds a connected, historically styled Vietnamese balustrade between p0 and p1 at base elevation y.
 * Fixes missing spindles / disconnected posts across Khuê Văn Các, Chùa Một Cột, Lũng Cú, Mũi Cà Mau, Huế.
 */
export function createPiercedBalustradeParts(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  height = 0.92,
  style:
    | 'con_tien'
    | 'chu_van'
    | 'lotus_stone'
    | 'bamboo_x'
    | 'gold_pipe'
    | 'hoa_chanh_ceramic'
    | 'hue_moat_panel'
    | 'hue_terracotta_lattice' = 'con_tien'
): THREE.BufferGeometry[] {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.25) return [];

  const rotY = Math.atan2(dx, dz);
  const parts: THREE.BufferGeometry[] = [];

  const railW = style === 'gold_pipe' ? 0.06 : style === 'bamboo_x' ? 0.08 : style === 'hoa_chanh_ceramic' ? 0.18 : 0.14;
  const topRail = new THREE.BoxGeometry(railW * 1.15, railW * 0.85, len);
  topRail.translate(0, height - railW * 0.42, len * 0.5);
  parts.push(topRail);

  const botRail = new THREE.BoxGeometry(railW * 1.25, railW * 0.95, len);
  botRail.translate(0, railW * 0.5, len * 0.5);
  parts.push(botRail);

  const spacing =
    style === 'con_tien'
      ? 0.58
      : style === 'gold_pipe'
        ? 0.95
        : style === 'bamboo_x'
          ? 0.9
          : style === 'hue_moat_panel'
            ? 2.35
            : style === 'hue_terracotta_lattice'
              ? 1.55
              : style === 'hoa_chanh_ceramic'
                ? 1.15
                : 0.85;
  const count = Math.max(2, Math.floor(len / spacing));
  const step = len / count;

  // Shared vase-shaped turned Vietnamese baluster profile (*con tiện bầu thắt eo*)
  const spH = Math.max(0.25, height - railW * 1.3);
  const vaseProf =
    style === 'con_tien'
      ? [
        new THREE.Vector2(0.036, 0),
        new THREE.Vector2(0.048, spH * 0.44),
        new THREE.Vector2(0.022, spH * 0.78),
        new THREE.Vector2(0.034, spH)
      ]
      : null;

  for (let i = 0; i <= count; i++) {
    const pz = i * step;
    if (style === 'con_tien' && vaseProf) {
      const sp = new THREE.LatheGeometry(vaseProf, 4);
      sp.translate(0, railW * 0.65, pz);
      parts.push(sp);
      if (i % 4 === 0 || i === count) {
        const post = new THREE.BoxGeometry(0.14, height + 0.10, 0.14);
        post.translate(0, (height + 0.10) * 0.5, pz);
        parts.push(post);
      }
    } else if (style === 'chu_van') {
      // Complete 4-arm interlocked Huế *chữ Vạn 卍* fretwork panel
      const post = new THREE.BoxGeometry(0.15, height + 0.06, 0.15);
      post.translate(0, (height + 0.06) * 0.5, pz);
      parts.push(post);
      if (i < count) {
        const midZ = pz + step * 0.5;
        const innerH = height - railW * 2.0;
        const armSpan = step * 0.72;
        const vBar = new THREE.BoxGeometry(0.07, innerH, 0.07);
        vBar.translate(0, height * 0.5, midZ);
        const hBar = new THREE.BoxGeometry(0.07, 0.07, armSpan);
        hBar.translate(0, height * 0.5, midZ);
        // All 4 swastika hooks (top-right, bottom-left, left-up, right-down)
        const hTop = new THREE.BoxGeometry(0.07, 0.07, armSpan * 0.45);
        hTop.translate(0, height * 0.5 + innerH * 0.46, midZ + armSpan * 0.22);
        const hBot = new THREE.BoxGeometry(0.07, 0.07, armSpan * 0.45);
        hBot.translate(0, height * 0.5 - innerH * 0.46, midZ - armSpan * 0.22);
        const vLeft = new THREE.BoxGeometry(0.07, innerH * 0.46, 0.07);
        vLeft.translate(0, height * 0.5 + innerH * 0.23, midZ - armSpan * 0.46);
        const vRight = new THREE.BoxGeometry(0.07, innerH * 0.46, 0.07);
        vRight.translate(0, height * 0.5 - innerH * 0.23, midZ + armSpan * 0.46);
        parts.push(vBar, hBar, hTop, hBot, vLeft, vRight);
      }
    } else if (style === 'hoa_chanh_ceramic') {
      // Stepped-cap masonry pillar + pierced 4-petal *gạch thông gió hoa chanh* panel (Văn Miếu, Chùa Một Cột, Ngọ Môn)
      const post = new THREE.BoxGeometry(0.24, height + 0.14, 0.24);
      post.translate(0, (height + 0.14) * 0.5, pz);
      const cap1 = new THREE.BoxGeometry(0.28, 0.06, 0.28);
      cap1.translate(0, height + 0.14, pz);
      const cap2 = new THREE.BoxGeometry(0.18, 0.06, 0.18);
      cap2.translate(0, height + 0.20, pz);
      parts.push(post, cap1, cap2);
      if (i < count) {
        const midZ = pz + step * 0.5;
        const innerH = height - railW * 2.0;
        // Pierced diamond + cross floral vent tile frame
        const ring = new THREE.TorusGeometry(Math.min(innerH, step * 0.72) * 0.34, 0.045, 5, 8);
        ring.rotateY(Math.PI * 0.5);
        ring.translate(0, height * 0.5, midZ);
        const diag1 = new THREE.BoxGeometry(0.08, innerH * 0.82, 0.06);
        diag1.rotateX(Math.PI * 0.25);
        diag1.translate(0, height * 0.5, midZ);
        const diag2 = new THREE.BoxGeometry(0.08, innerH * 0.82, 0.06);
        diag2.rotateX(-Math.PI * 0.25);
        diag2.translate(0, height * 0.5, midZ);
        parts.push(ring, diag1, diag2);
      }
    } else if (style === 'hue_moat_panel') {
      // Photo 2 Authentic Kim Thủy Moat & Bridge Recessed-Panel Stone Balustrade (`Ô Hộc Đá Cổ`) - ZERO wagon wheels! (NM-18)
      const post = new THREE.BoxGeometry(0.32, height + 0.14, 0.32);
      post.translate(0, (height + 0.14) * 0.5, pz);
      const cap1 = new THREE.BoxGeometry(0.38, 0.08, 0.38);
      cap1.translate(0, height + 0.14, pz);
      const lotusBud = new THREE.BoxGeometry(0.16, 0.16, 0.16);
      lotusBud.rotateY(Math.PI * 0.25);
      lotusBud.translate(0, height + 0.24, pz);
      parts.push(post, cap1, lotusBud);
      if (i < count) {
        const midZ = pz + step * 0.5;
        const innerH = height - railW * 2.1;
        const bayW = step - 0.34;
        // Molded horizontal recessed panel border (`ô hộc`) with delicate pierced geometric slots
        const topFrame = new THREE.BoxGeometry(0.16, 0.09, bayW);
        topFrame.translate(0, height - railW - 0.06, midZ);
        const botFrame = new THREE.BoxGeometry(0.16, 0.09, bayW);
        botFrame.translate(0, railW + 0.06, midZ);
        const midBack = new THREE.BoxGeometry(0.08, innerH * 0.72, bayW * 0.94);
        midBack.translate(0, height * 0.5, midZ);
        const hSlotBar = new THREE.BoxGeometry(0.15, 0.06, bayW * 0.86);
        hSlotBar.translate(0, height * 0.5, midZ);
        parts.push(topFrame, botFrame, midBack, hSlotBar);
        for (const sOff of [-0.36, 0, 0.36]) {
          const vRib = new THREE.BoxGeometry(0.14, innerH * 0.82, 0.07);
          vRib.translate(0, height * 0.5, midZ + sOff * bayW);
          parts.push(vRib);
        }
      }
    } else if (style === 'hue_terracotta_lattice') {
      // Photo 2 Upper Bastion Dense Weathered Terracotta Pierced Lattice (`Gạch Hoa Chanh`, 2×5 grid) - NM-11!
      const post = new THREE.BoxGeometry(0.24, height + 0.10, 0.24);
      post.translate(0, (height + 0.10) * 0.5, pz);
      const cap = new THREE.BoxGeometry(0.28, 0.07, 0.28);
      cap.translate(0, height + 0.12, pz);
      parts.push(post, cap);
      if (i < count) {
        const bayW = step - 0.26;
        const innerH = height - railW * 2.0;
        const cols = 3;
        const rows = 2;
        const cw = bayW / cols;
        const ch = innerH / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cz = pz + 0.13 + (c + 0.5) * cw;
            const cy = railW + (r + 0.5) * ch;
            const d1 = new THREE.BoxGeometry(0.09, ch * 0.88, 0.045);
            d1.rotateX(Math.PI * 0.25);
            d1.translate(0, cy, cz);
            const d2 = new THREE.BoxGeometry(0.09, ch * 0.88, 0.045);
            d2.rotateX(-Math.PI * 0.25);
            d2.translate(0, cy, cz);
            parts.push(d1, d2);
          }
        }
        const midRail = new THREE.BoxGeometry(0.11, 0.05, bayW);
        midRail.translate(0, height * 0.5, pz + step * 0.5);
        parts.push(midRail);
      }
    } else if (style === 'bamboo_x') {
      const post = new THREE.CylinderGeometry(0.045, 0.052, height + 0.08, 6);
      post.translate(0, (height + 0.08) * 0.5, pz);
      parts.push(post);
      if (i < count) {
        const diagLen = Math.hypot(step, height - 0.16);
        const tilt = Math.atan2(step, height - 0.16);
        const d1 = new THREE.CylinderGeometry(0.028, 0.028, diagLen, 5);
        d1.rotateX(tilt);
        d1.translate(0, height * 0.5, pz + step * 0.5);
        const d2 = new THREE.CylinderGeometry(0.028, 0.028, diagLen, 5);
        d2.rotateX(-tilt);
        d2.translate(0, height * 0.5, pz + step * 0.5);
        parts.push(d1, d2);
      }
    } else if (style === 'gold_pipe') {
      const post = new THREE.CylinderGeometry(0.032, 0.036, height, 6);
      post.translate(0, height * 0.5, pz);
      parts.push(post);
    } else {
      // lotus_stone: carved stone pillars + recessed octagonal-flower pierced relief panel
      const post = new THREE.BoxGeometry(0.20, height + 0.12, 0.20);
      post.translate(0, (height + 0.12) * 0.5, pz);
      parts.push(post);
      if (i < count) {
        const midZ = pz + step * 0.5;
        const innerH = height - railW * 2.0;
        const oct = new THREE.TorusGeometry(Math.min(innerH, step * 0.72) * 0.36, 0.05, 5, 8);
        oct.rotateY(Math.PI * 0.5);
        oct.translate(0, height * 0.5, midZ);
        const vRib = new THREE.BoxGeometry(0.07, innerH * 0.84, 0.06);
        vRib.translate(0, height * 0.5, midZ);
        const hRib = new THREE.BoxGeometry(0.07, 0.06, step * 0.74);
        hRib.translate(0, height * 0.5, midZ);
        parts.push(oct, vRib, hRib);
      }
    }
  }

  if (style === 'gold_pipe') {
    for (const frac of [0.30, 0.55, 0.78]) {
      const cable = new THREE.CylinderGeometry(0.018, 0.018, len, 6);
      cable.rotateX(Math.PI * 0.5);
      cable.translate(0, height * frac, len * 0.5);
      parts.push(cable);
    }
  }

  return transformParts(parts, x0, y, z0, rotY);
}

/**
 * Builds an ornate Vietnamese *Lưỡng Long Chầu Nguyệt* (twin dragons flanking flaming pearl)
 * + *Kìm Nóc* corner ridge finials resting atop a curved roof ridge.
 */
export function createRoofFinialSetParts(
  cx: number,
  ridgeY: number,
  cz: number,
  ridgeLen: number,
  rotY = 0,
  scale = 1.0,
  includePhoenixCorners = false
): { mainParts: THREE.BufferGeometry[]; goldParts: THREE.BufferGeometry[] } {
  const mainParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const s = scale;

  // Integrated ridge saddle / mounting plinth (*đế bờ nóc*) clamping solidly into roof ridge tiles (-0.28*s .. +0.08*s)
  const saddleSpan = Math.max(1.1 * s, ridgeLen * 0.96);
  const saddleLower = new THREE.BoxGeometry(saddleSpan, 0.28 * s, 0.30 * s);
  saddleLower.translate(0, -0.14 * s, 0);
  const saddleCap = new THREE.BoxGeometry(saddleSpan * 0.96, 0.11 * s, 0.21 * s);
  saddleCap.translate(0, 0.025 * s, 0);
  mainParts.push(saddleLower, saddleCap);

  // Central flaming pearl (*Mặt Nguyệt / Hỏa Châu*) seated directly onto the ridge saddle plinth
  const ped = new THREE.CylinderGeometry(0.18 * s, 0.28 * s, 0.28 * s, 6);
  ped.translate(0, -0.02 * s, 0);
  const pedCollar = new THREE.TorusGeometry(0.18 * s, 0.038 * s, 4, 7);
  pedCollar.rotateX(Math.PI * 0.5);
  pedCollar.translate(0, 0.11 * s, 0);
  goldParts.push(ped, pedCollar);

  const orbY = 0.30 * s;
  const orb = new THREE.SphereGeometry(0.22 * s, 6, 5);
  orb.translate(0, orbY, 0);
  goldParts.push(orb);

  const halo = new THREE.TorusGeometry(0.32 * s, 0.042 * s, 4, 9);
  halo.translate(0, orbY, 0);
  const outerHalo = new THREE.TorusGeometry(0.41 * s, 0.026 * s, 4, 8, Math.PI * 1.35);
  outerHalo.rotateZ(-Math.PI * 0.175);
  outerHalo.translate(0, orbY, 0);
  goldParts.push(halo, outerHalo);

  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 1.35 - Math.PI * 0.175;
    const isApex = i === 3;
    const flame = new THREE.ConeGeometry((isApex ? 0.068 : 0.048) * s, (isApex ? 0.25 : 0.18) * s, 4);
    flame.rotateZ(a - Math.PI * 0.5);
    flame.translate(Math.cos(a) * 0.41 * s, orbY + Math.sin(a) * 0.41 * s, 0);
    goldParts.push(flame);
  }

  // Twin sculpted curving dragons (*Lưỡng Long Chầu Nguyệt*) seated flush along the ridge saddle
  const halfReach = Math.min(ridgeLen * 0.44, 2.8 * s);
  for (const side of [-1, 1]) {
    const cloudScroll = new THREE.TorusGeometry(0.13 * s, 0.030 * s, 4, 6, Math.PI * 1.4);
    cloudScroll.translate(side * 0.26 * s, 0.09 * s, 0);
    const innerScroll = new THREE.TorusGeometry(0.10 * s, 0.024 * s, 4, 6, Math.PI * 1.5);
    innerScroll.rotateZ(side * 0.65);
    innerScroll.translate(side * 0.15 * s, 0.06 * s, 0);
    goldParts.push(cloudScroll, innerScroll);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.46 * s, 0.34 * s, 0),
      new THREE.Vector3(side * (0.48 * s + halfReach * 0.24), 0.56 * s, 0),
      new THREE.Vector3(side * (0.48 * s + halfReach * 0.52), 0.10 * s, 0),
      new THREE.Vector3(side * (0.48 * s + halfReach * 0.78), 0.38 * s, 0),
      new THREE.Vector3(side * (0.48 * s + halfReach), 0.04 * s, 0)
    ]);
    const body = createSmoothTaperedTubeGeometry(
      curve,
      9,
      4,
      (t) => 0.106 * s * (0.78 + 0.32 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5)) * (1.0 - 0.80 * Math.pow(t, 1.55)),
      (t, theta) => {
        const upFactor = Math.max(0, Math.sin(theta));
        const crestWave = 0.5 + 0.5 * Math.sin(t * Math.PI * 10.0);
        return 1.0 + Math.pow(upFactor, 5.0) * (0.36 + 0.22 * crestWave) * (1.0 - t * 0.65);
      }
    );
    mainParts.push(body);

    // Smooth lofted dragon head + open curved jaws + tapered swept mane & curved antlers
    const headCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.54 * s, 0.36 * s, 0),
      new THREE.Vector3(side * 0.41 * s, 0.40 * s, 0),
      new THREE.Vector3(side * 0.26 * s, 0.39 * s, 0)
    ]);
    goldParts.push(
      createSmoothTaperedTubeGeometry(headCurve, 4, 4, (t) => (0.122 - t * 0.052) * s)
    );
    const jawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.48 * s, 0.28 * s, 0),
      new THREE.Vector3(side * 0.32 * s, 0.24 * s, 0)
    ]);
    goldParts.push(
      createSmoothTaperedTubeGeometry(jawCurve, 3, 4, (t) => (0.065 - t * 0.030) * s)
    );
    const maneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.50 * s, 0.42 * s, 0),
      new THREE.Vector3(side * 0.62 * s, 0.56 * s, 0),
      new THREE.Vector3(side * 0.74 * s, 0.52 * s, 0)
    ]);
    goldParts.push(
      createSmoothTaperedTubeGeometry(maneCurve, 4, 4, (t) => (0.068 * (1.0 - t * 0.78)) * s)
    );
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.46 * s, 0.44 * s, 0),
      new THREE.Vector3(side * 0.58 * s, 0.60 * s, 0),
      new THREE.Vector3(side * 0.70 * s, 0.68 * s, 0)
    ]);
    goldParts.push(
      createSmoothTaperedTubeGeometry(hornCurve, 4, 4, (t) => (0.034 * (1.0 - t * 0.80)) * s)
    );

    // Front and rear curved clawed legs gripping directly into the ridge saddle
    for (const legT of [0.22, 0.62]) {
      const lPt = curve.getPoint(legT);
      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(lPt.x, lPt.y, 0),
        new THREE.Vector3(lPt.x - side * 0.05 * s, Math.max(0.02 * s, lPt.y * 0.45), 0.05 * s),
        new THREE.Vector3(lPt.x - side * 0.02 * s, -0.06 * s, 0)
      ]);
      goldParts.push(
        createSmoothTaperedTubeGeometry(legCurve, 3, 4, (t) => (0.050 - t * 0.014) * s)
      );
    }

    // *Kìm Nóc* (sculpted S-curved dragon-fish Makara biting directly into the corner ridge saddle)
    const endX = side * (ridgeLen * 0.48);
    const cornerPlinth = new THREE.BoxGeometry(0.36 * s, 0.34 * s, 0.32 * s);
    cornerPlinth.translate(endX, -0.11 * s, 0);
    mainParts.push(cornerPlinth);

    const kimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(endX - side * 0.06 * s, -0.06 * s, 0),
      new THREE.Vector3(endX + side * 0.04 * s, 0.22 * s, 0),
      new THREE.Vector3(endX + side * 0.14 * s, 0.44 * s, 0),
      new THREE.Vector3(endX + side * 0.05 * s, 0.58 * s, 0)
    ]);
    const kimBody = createSmoothTaperedTubeGeometry(kimCurve, 6, 5, (t) => (0.162 - t * 0.092) * s);
    const kimTailA = new THREE.ConeGeometry(0.082 * s, 0.28 * s, 5);
    kimTailA.rotateZ(-side * 0.72);
    kimTailA.translate(endX + side * 0.13 * s, 0.64 * s, 0);
    const kimTailB = new THREE.ConeGeometry(0.072 * s, 0.24 * s, 5);
    kimTailB.rotateZ(side * 0.38);
    kimTailB.translate(endX - side * 0.04 * s, 0.62 * s, 0);
    const kimScroll = new THREE.TorusGeometry(0.11 * s, 0.030 * s, 5, 8, Math.PI * 1.35);
    kimScroll.translate(endX - side * 0.07 * s, 0.24 * s, 0);
    goldParts.push(kimBody, kimTailA, kimTailB, kimScroll);

    if (includePhoenixCorners) {
      const phSaddle = new THREE.BoxGeometry(0.28 * s, 0.28 * s, 0.24 * s);
      phSaddle.translate(endX + side * 0.22 * s, -0.10 * s, 0);
      mainParts.push(phSaddle);
      const phBody = new THREE.ConeGeometry(0.105 * s, 0.42 * s, 6);
      phBody.rotateZ(side * 0.55);
      phBody.translate(endX + side * 0.24 * s, 0.18 * s, 0);
      const phTail = new THREE.ConeGeometry(0.068 * s, 0.30 * s, 5);
      phTail.rotateZ(side * 0.82);
      phTail.translate(endX + side * 0.38 * s, 0.34 * s, 0);
      goldParts.push(phBody, phTail);
    }
  }

  transformParts(mainParts, cx, ridgeY, cz, rotY);
  transformParts(goldParts, cx, ridgeY, cz, rotY);
  return { mainParts, goldParts };
}

/**
 * Builds a high-detail Lê Dynasty / Imperial carved stone dragon balustrade (*Rồng đá Điện Kính Thiên / Đền Hùng / Huế*).
 */
export function createCarvedDragonBalustradeParts(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  scale = 1.0
): THREE.BufferGeometry[] {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const horizLen = Math.max(0.5, Math.hypot(dx, dz));
  const rotY = Math.atan2(dx, dz);
  const s = scale;
  const parts: THREE.BufferGeometry[] = [];

  // Continuous monolithic sloped carved curb wall with raised cloud/lotus side relief panels
  const curbShape = new THREE.Shape();
  curbShape.moveTo(0, -0.22 * s);
  curbShape.lineTo(horizLen, dy - 0.22 * s);
  curbShape.lineTo(horizLen, dy + 0.56 * s);
  curbShape.lineTo(0, 0.56 * s);
  curbShape.closePath();
  const curbWall = new THREE.ExtrudeGeometry(curbShape, { depth: 0.44 * s, bevelEnabled: false });
  curbWall.rotateY(-Math.PI * 0.5);
  curbWall.translate(0.22 * s, 0, 0);
  parts.push(curbWall);

  // Raised carved S-scroll cloud-and-lotus relief medallions along both flanks of the sloped curb
  for (let i = 1; i <= 2; i++) {
    const t = i / 3;
    const my = dy * t + 0.20 * s;
    const mz = horizLen * t;
    for (const sx of [-1, 1]) {
      const ring = new THREE.TorusGeometry(0.115 * s, 0.028 * s, 3, 5, Math.PI * 1.45);
      ring.rotateY(Math.PI * 0.5);
      ring.rotateZ(sx * 0.4);
      ring.translate(sx * 0.22 * s, my, mz);
      const boss = new THREE.CylinderGeometry(0.065 * s, 0.065 * s, 0.055 * s, 4);
      boss.rotateZ(Math.PI * 0.5);
      boss.translate(sx * 0.23 * s, my, mz);
      parts.push(ring, boss);
    }
  }

  // Smooth continuous tapered undulating dragon spine with integrated dorsal ridge crest (ZERO kinked/segmented look!)
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const undulY = Math.sin(t * Math.PI * 5.0) * 0.16 * s * (1.0 - t * 0.35);
    const undulX = Math.sin(t * Math.PI * 2.5) * 0.065 * s * (1.0 - t * 0.35);
    pts.push(new THREE.Vector3(undulX, dy * t + 0.64 * s + undulY, horizLen * t));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const spine = createSmoothTaperedTubeGeometry(
    curve,
    10,
    4,
    (t) => 0.245 * s * (0.92 + 0.14 * Math.sin(Math.min(1, t * 2.4) * Math.PI)) * (1.0 - 0.78 * Math.pow(t, 1.5)),
    (t, theta) => {
      const upFactor = Math.max(0, Math.sin(theta));
      const finWave = 0.5 + 0.5 * Math.sin(t * Math.PI * 16.0);
      return 1.0 + Math.pow(upFactor, 5.0) * (0.36 + 0.22 * finWave) * (1.0 - t * 0.6);
    }
  );
  parts.push(spine);

  // Smooth lofted Lê-dynasty organic dragon head flowing directly from neck at base (z ≈ 0, facing -Z)
  const headY = 0.74 * s;
  const headLoftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, headY - 0.06 * s, 0.06 * s),
    new THREE.Vector3(0, headY + 0.04 * s, -0.22 * s),
    new THREE.Vector3(0, headY - 0.01 * s, -0.52 * s),
    new THREE.Vector3(0, headY + 0.08 * s, -0.74 * s)
  ]);
  parts.push(
    createSmoothTaperedTubeGeometry(headLoftCurve, 5, 5, (t) => {
      const bulge = Math.sin(t * Math.PI);
      return (0.25 + 0.11 * bulge - t * 0.11) * s;
    })
  );
  const lowerJawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, headY - 0.16 * s, -0.14 * s),
    new THREE.Vector3(0, headY - 0.24 * s, -0.46 * s),
    new THREE.Vector3(0, headY - 0.20 * s, -0.68 * s)
  ]);
  parts.push(
    createSmoothTaperedTubeGeometry(lowerJawCurve, 3, 3, (t) => (0.165 - t * 0.075) * s)
  );
  const pearl = new THREE.SphereGeometry(0.11 * s, 5, 4);
  pearl.translate(0, headY - 0.10 * s, -0.76 * s);
  parts.push(pearl);

  // Swept tapered cloud-wave mane ribbons behind head + curved forked horns + spiraled whiskers
  for (const sx of [-1, 1]) {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.16 * s, headY + 0.20 * s, -0.04 * s),
      new THREE.Vector3(sx * 0.24 * s, headY + 0.42 * s, 0.20 * s),
      new THREE.Vector3(sx * 0.20 * s, headY + 0.58 * s, 0.50 * s)
    ]);
    parts.push(createSmoothTaperedTubeGeometry(hornCurve, 3, 3, (t) => (0.056 * (1.0 - t * 0.72)) * s));

    // Thick swept tapered cloud-flame mane behind cheek
    const maneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.26 * s, headY + 0.06 * s, -0.04 * s),
      new THREE.Vector3(sx * 0.34 * s, headY + 0.22 * s, 0.34 * s),
      new THREE.Vector3(sx * 0.24 * s, headY + 0.12 * s, 0.72 * s)
    ]);
    parts.push(createSmoothTaperedTubeGeometry(maneCurve, 3, 3, (t) => (0.095 * (1.0 - t * 0.76)) * s));

    // Continuous curved whisker
    const whiskCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.18 * s, headY - 0.05 * s, -0.58 * s),
      new THREE.Vector3(sx * 0.34 * s, headY - 0.08 * s, -0.70 * s),
      new THREE.Vector3(sx * 0.38 * s, headY - 0.16 * s, -0.44 * s),
      new THREE.Vector3(sx * 0.26 * s, headY - 0.10 * s, -0.26 * s)
    ]);
    parts.push(createSmoothTaperedTubeGeometry(whiskCurve, 3, 3, (t) => (0.028 * (1.0 - t * 0.62)) * s));

    const eye = new THREE.SphereGeometry(0.068 * s, 4, 3);
    eye.translate(sx * 0.24 * s, headY + 0.09 * s, -0.34 * s);

    // Front & rear muscular curved clawed dragon legs gripping the sloped stone balustrade
    const frontLegCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.16 * s, 0.58 * s, 0.24 * s),
      new THREE.Vector3(sx * 0.29 * s, 0.36 * s, 0.26 * s),
      new THREE.Vector3(sx * 0.24 * s, 0.12 * s, 0.16 * s)
    ]);
    parts.push(createSmoothTaperedTubeGeometry(frontLegCurve, 3, 3, (t) => (0.092 - t * 0.024) * s));
    for (let c = -1; c <= 1; c++) {
      const talon = new THREE.ConeGeometry(0.026 * s, 0.13 * s, 3);
      talon.rotateX(-Math.PI * 0.48);
      talon.rotateY(c * 0.38);
      talon.translate(sx * (0.24 + c * 0.04) * s, 0.10 * s, 0.08 * s);
      parts.push(talon);
    }

    const rearT = 0.68;
    const rearY = dy * rearT + 0.36 * s;
    const rearZ = horizLen * rearT;
    const rearLegCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.15 * s, rearY + 0.26 * s, rearZ),
      new THREE.Vector3(sx * 0.28 * s, rearY, rearZ + 0.04 * s),
      new THREE.Vector3(sx * 0.23 * s, rearY - 0.22 * s, rearZ - 0.06 * s)
    ]);
    parts.push(createSmoothTaperedTubeGeometry(rearLegCurve, 3, 3, (t) => (0.084 - t * 0.022) * s));
    for (let c = -1; c <= 1; c++) {
      const talonR = new THREE.ConeGeometry(0.024 * s, 0.12 * s, 3);
      talonR.rotateX(-Math.PI * 0.48);
      talonR.rotateY(c * 0.36);
      talonR.translate(sx * (0.23 + c * 0.035) * s, rearY - 0.23 * s, rearZ - 0.14 * s);
      parts.push(talonR);
    }
    parts.push(eye);
  }

  // Spiraled cloud-flame tail crest & stepped lotus-petal tail collar at the upper landing (z = horizLen)
  const tailCurl = new THREE.TorusGeometry(0.18 * s, 0.055 * s, 4, 7, Math.PI * 1.35);
  tailCurl.rotateY(Math.PI * 0.5);
  tailCurl.translate(0, dy + 0.78 * s, horizLen - 0.08 * s);
  const tailCollar = new THREE.CylinderGeometry(0.16 * s, 0.22 * s, 0.14 * s, 6);
  tailCollar.translate(0, dy + 0.54 * s, horizLen - 0.08 * s);
  parts.push(tailCurl, tailCollar);

  return transformParts(parts, x0, y0, z0, rotY);
}

/**
 * Builds a monumental monolithic Nguyễn-Dynasty carved Thanh-stone dragon balustrade (`Thành Bậc Rồng Đá Điện Thái Hòa`)
 * with an arched cloud-wave cheek silhouette, deeply carved flank cloud-volute reliefs, chunky sculpted dragon head
 * resting directly over a carved stone pearl orb & swirling cloud pedestal (Photo 6 exact silhouette! - EX-14, EX-15).
 */
export function createHueNguyenDragonBalustradeParts(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  scale = 1.0
): THREE.BufferGeometry[] {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const horizLen = Math.max(0.5, Math.hypot(dx, dz));
  const rotY = Math.atan2(dx, dz);
  const s = scale;
  const parts: THREE.BufferGeometry[] = [];

  // 1. Monolithic arched cloud-wave stone cheek wall (`Thành Bậc Nguyên Khối`)
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-0.34 * s, -0.10 * s);
  wallShape.lineTo(horizLen + 0.14 * s, dy - 0.10 * s);
  wallShape.lineTo(horizLen + 0.14 * s, dy + 0.62 * s);
  // Iconic Nguyễn-dynasty bold undulating cloud-back silhouette curving smoothly down to the dragon head
  wallShape.bezierCurveTo(
    horizLen * 0.72,
    dy + 0.76 * s,
    horizLen * 0.36,
    dy * 0.45 + 0.92 * s,
    -0.06 * s,
    0.84 * s
  );
  wallShape.quadraticCurveTo(-0.36 * s, 0.72 * s, -0.34 * s, -0.10 * s);
  wallShape.closePath();
  const curbWall = new THREE.ExtrudeGeometry(wallShape, {
    depth: 0.48 * s,
    bevelEnabled: false,
    curveSegments: 4
  });
  curbWall.rotateY(-Math.PI * 0.5);
  curbWall.translate(0.24 * s, 0, 0);
  parts.push(curbWall);

  // Stepped solid stone footing plinth anchoring the balustrade cleanly onto the flags
  const foot = new THREE.BoxGeometry(0.62 * s, 0.14 * s, horizLen + 0.62 * s);
  foot.translate(0, 0.02 * s, horizLen * 0.5 - 0.08 * s);
  parts.push(foot);

  // 2. Deeply carved scrolling cloud-volute & scale flank bas-reliefs on both sides
  for (let i = 0; i < 3; i++) {
    const t = (i + 0.7) / 3.6;
    const my = dy * t + 0.34 * s;
    const mz = horizLen * t;
    for (const sx of [-1, 1]) {
      const volute = new THREE.TorusGeometry(0.14 * s, 0.038 * s, 4, 5, Math.PI * 1.5);
      volute.rotateY(Math.PI * 0.5);
      volute.rotateZ(sx * 0.5 + i * 0.3);
      volute.translate(sx * 0.25 * s, my, mz);
      parts.push(volute);
    }
  }

  // 3. Undulating scaled monolithic dragon spine hugging the top crest of the cheek wall
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const archH = Math.sin(t * Math.PI) * 0.18 * s;
    const waveY = Math.sin(t * Math.PI * 4.0) * 0.09 * s;
    pts.push(new THREE.Vector3(0, dy * t + 0.66 * s + archH + waveY, horizLen * t));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  parts.push(
    createSmoothTaperedTubeGeometry(
      curve,
      14,
      6,
      (t) => 0.24 * s * (1.0 - 0.45 * Math.pow(t, 1.4)),
      (t, theta) => {
        const up = Math.max(0, Math.sin(theta));
        const crest = 0.5 + 0.5 * Math.sin(t * Math.PI * 12.0);
        return 1.0 + Math.pow(up, 4.0) * (0.28 + 0.20 * crest);
      }
    )
  );

  // 4. Monumental Sculpted Frontal Nguyễn Stone Dragon Head resting directly atop Carved Pearl Orb (`Châu Báu`)
  const headY = 0.68 * s;
  const cranium = new THREE.SphereGeometry(0.28 * s, 8, 6);
  cranium.scale(0.95, 0.96, 1.32);
  cranium.translate(0, headY + 0.06 * s, -0.18 * s);
  const snout = new THREE.SphereGeometry(0.22 * s, 7, 5);
  snout.scale(1.05, 0.78, 1.15);
  snout.translate(0, headY - 0.04 * s, -0.44 * s);
  const jaw = new THREE.BoxGeometry(0.32 * s, 0.12 * s, 0.36 * s);
  jaw.translate(0, headY - 0.20 * s, -0.34 * s);
  const orb = new THREE.SphereGeometry(0.20 * s, 8, 6);
  orb.translate(0, 0.24 * s, -0.36 * s);
  const orbPedestal = new THREE.CylinderGeometry(0.22 * s, 0.28 * s, 0.12 * s, 8);
  orbPedestal.translate(0, 0.06 * s, -0.36 * s);
  parts.push(cranium, snout, jaw, orb, orbPedestal);

  for (const sx of [-1, 1]) {
    const brow = new THREE.TorusGeometry(0.12 * s, 0.045 * s, 4, 6, Math.PI);
    brow.rotateY(Math.PI * 0.5);
    brow.translate(sx * 0.20 * s, headY + 0.16 * s, -0.22 * s);
    const maneCurl = new THREE.TorusGeometry(0.15 * s, 0.055 * s, 4, 7, Math.PI * 1.4);
    maneCurl.rotateY(Math.PI * 0.5);
    maneCurl.translate(sx * 0.24 * s, headY + 0.02 * s, 0.06 * s);
    const eye = new THREE.SphereGeometry(0.065 * s, 5, 4);
    eye.translate(sx * 0.22 * s, headY + 0.06 * s, -0.32 * s);
    parts.push(brow, maneCurl, eye);
  }

  return transformParts(parts, x0, y0, z0, rotY);
}

/**
 * Builds a carved stone tortoise bearing a Doctor's Stele (*Rùa đá & Bia Tiến sĩ Văn Miếu*)
 * with hexagonal carapace ribs, head, 4 legs, tail, and arched-forehead stele frame.
 */
export function createCarvedTurtleSteleParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  scale = 1.0
): THREE.BufferGeometry[] {
  const s = scale;
  const parts: THREE.BufferGeometry[] = [];

  // Low rectangular stone pad
  const pad = new THREE.BoxGeometry(1.18 * s, 0.14 * s, 1.48 * s);
  pad.translate(0, 0.07 * s, 0);
  parts.push(pad);

  // FIX KVC-06: Authentic flat monolithic Văn Miếu tortoise (scaleY = 0.46) with carved hexagonal scute ridges & rounded head (ref 47!)
  const shellDome = new THREE.SphereGeometry(0.62 * s, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.54);
  shellDome.scale(0.94, 0.46, 1.24);
  shellDome.translate(0, 0.16 * s, 0);
  const shellRim = new THREE.CylinderGeometry(0.56 * s, 0.62 * s, 0.12 * s, 6);
  shellRim.scale(0.94, 1.0, 1.24);
  shellRim.translate(0, 0.18 * s, 0);
  parts.push(shellDome, shellRim);

  // 4 broad splayed webbed feet gripping the stone pad (GPU-lean sculpted boxes matching real Văn Miếu tortoise silhouette)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.BoxGeometry(0.28 * s, 0.16 * s, 0.34 * s);
      leg.translate(sx * 0.46 * s, 0.18 * s, sz * 0.44 * s);
      parts.push(leg);
    }
  }
  // Rounded head nestled closely under front shell rim (authentic Văn Miếu silhouette)
  const head = new THREE.SphereGeometry(0.17 * s, 5, 4);
  head.scale(0.98, 0.84, 1.26);
  head.translate(0, 0.30 * s, 0.72 * s);
  const tail = new THREE.ConeGeometry(0.055 * s, 0.16 * s, 4);
  tail.rotateX(-Math.PI * 0.45);
  tail.translate(0, 0.19 * s, -0.72 * s);
  parts.push(head, tail);

  // Upright stele slab with arched dragon-cloud forehead (*trán bia lưỡng long chầu nguyệt*)
  const steleW = 0.74 * s;
  const steleH = 1.28 * s;
  const steleD = 0.18 * s;
  const slab = new THREE.BoxGeometry(steleW, steleH, steleD);
  slab.translate(0, 0.50 * s + steleH * 0.5, 0);
  const crown = new THREE.CylinderGeometry(steleW * 0.5, steleW * 0.5, steleD * 1.12, 6, 1, false, 0, Math.PI);
  crown.rotateZ(Math.PI * 0.5);
  crown.rotateY(Math.PI * 0.5);
  crown.translate(0, 0.50 * s + steleH, 0);
  // Sculpted forehead sun orb & twin relief borders
  const sunOrb = new THREE.CylinderGeometry(0.095 * s, 0.095 * s, 0.08 * s, 6);
  sunOrb.rotateX(Math.PI * 0.5);
  sunOrb.translate(0, 0.50 * s + steleH + 0.12 * s, steleD * 0.56);
  parts.push(sunOrb);
  for (const sx of [-1, 1]) {
    const border = new THREE.BoxGeometry(0.075 * s, steleH * 0.94, steleD * 1.20);
    border.translate(sx * (steleW * 0.46), 0.50 * s + steleH * 0.5, 0);
    parts.push(border);
  }
  parts.push(slab, crown);

  return transformParts(parts, cx, y, cz, rotY);
}

/**
 * Builds sculpted Vietnamese guardian beasts & wooden shrine statues:
 * - 'nghe' / 'kylan': Seated mythical guardian beast on carved pedestal (Đền Hùng, Ngọ Môn, Đường Lâm)
 * - 'dog' / 'monkey': Sacred wooden guardians of Chùa Cầu Hội An
 * - 'dvarapala': Chăm Pa temple gate guardian holding club (Mỹ Sơn)
 */
export function createGuardianBeastParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  scale = 1.0,
  type: 'nghe' | 'kylan' | 'dog' | 'monkey' | 'dvarapala' = 'nghe'
): THREE.BufferGeometry[] {
  const s = scale;
  const parts: THREE.BufferGeometry[] = [];

  // Carved stepped stone plinth extending -0.12*s downward so statue NEVER floats on sloped ground
  const baseSkirt = new THREE.BoxGeometry(0.84 * s, 0.22 * s, 0.94 * s);
  baseSkirt.translate(0, -0.01 * s, 0);
  const baseCap = new THREE.BoxGeometry(0.72 * s, 0.12 * s, 0.82 * s);
  baseCap.translate(0, 0.14 * s, 0);
  parts.push(baseSkirt, baseCap);

  if (type === 'dvarapala') {
    const torso = new THREE.CylinderGeometry(0.24 * s, 0.28 * s, 0.62 * s, 8);
    torso.translate(0, 0.64 * s, 0);
    const legs = new THREE.BoxGeometry(0.46 * s, 0.24 * s, 0.36 * s);
    legs.translate(0, 0.28 * s, 0);
    const head = new THREE.SphereGeometry(0.18 * s, 8, 7);
    head.translate(0, 1.08 * s, 0);
    const crown = new THREE.ConeGeometry(0.16 * s, 0.32 * s, 6);
    crown.translate(0, 1.34 * s, 0);
    const club = new THREE.CylinderGeometry(0.06 * s, 0.09 * s, 0.92 * s, 7);
    club.translate(0.28 * s, 0.64 * s, 0.14 * s);
    const lArm = new THREE.CylinderGeometry(0.065 * s, 0.075 * s, 0.42 * s, 6);
    lArm.rotateZ(0.45);
    lArm.translate(-0.26 * s, 0.72 * s, 0.08 * s);
    parts.push(torso, legs, head, crown, club, lArm);
  } else if (type === 'monkey') {
    // Distinct hunched seated Sacred Monkey (*Tượng Khỉ / Thân*) with round ears, peach in paws & curled tail
    const haunch = new THREE.SphereGeometry(0.22 * s, 7, 5);
    haunch.scale(1.0, 0.95, 1.15);
    haunch.translate(0, 0.34 * s, -0.06 * s);
    const chest = new THREE.CylinderGeometry(0.16 * s, 0.20 * s, 0.40 * s, 7);
    chest.rotateX(0.42);
    chest.translate(0, 0.56 * s, 0.08 * s);
    const head = new THREE.SphereGeometry(0.155 * s, 8, 6);
    head.translate(0, 0.84 * s, 0.16 * s);
    const muzzle = new THREE.SphereGeometry(0.08 * s, 6, 5);
    muzzle.scale(1.0, 0.85, 1.15);
    muzzle.translate(0, 0.79 * s, 0.28 * s);
    const peach = new THREE.SphereGeometry(0.085 * s, 6, 5);
    peach.translate(0, 0.56 * s, 0.28 * s);
    parts.push(haunch, chest, head, muzzle, peach);
    for (const sx of [-1, 1]) {
      const rEar = new THREE.SphereGeometry(0.048 * s, 5, 4);
      rEar.translate(sx * 0.155 * s, 0.86 * s, 0.15 * s);
      const arm = new THREE.CylinderGeometry(0.045 * s, 0.052 * s, 0.34 * s, 5);
      arm.rotateX(-0.65);
      arm.rotateZ(sx * 0.28);
      arm.translate(sx * 0.12 * s, 0.58 * s, 0.20 * s);
      parts.push(rEar, arm);
    }
    const mTail = new THREE.TorusGeometry(0.18 * s, 0.028 * s, 5, 8, Math.PI * 1.15);
    mTail.rotateY(Math.PI * 0.5);
    mTail.translate(0, 0.46 * s, -0.24 * s);
    parts.push(mTail);
  } else if (type === 'nghe' || type === 'kylan') {
    // Refined Vietnamese *Nghê / Kỳ Lân / Sư Tử Đá*: muscular arched chest, seated haunches,
    // sculpted flame-scroll mane, expressive snout & upturned tail scroll
    const haunch = new THREE.SphereGeometry(0.24 * s, 7, 5);
    haunch.scale(1.12, 0.88, 1.24);
    haunch.translate(0, 0.37 * s, -0.11 * s);

    // Muscular arched chest & spine
    const chestCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.34 * s, -0.10 * s),
      new THREE.Vector3(0, 0.54 * s, 0.06 * s),
      new THREE.Vector3(0, 0.76 * s, 0.15 * s)
    ]);
    const chest = createSmoothTaperedTubeGeometry(chestCurve, 6, 6, (t) => (0.21 + 0.03 * Math.sin(t * Math.PI) - t * 0.045) * s);
    parts.push(haunch, chest);

    // Tucked rear thighs, sturdy front legs & gripping stone paws
    for (const sx of [-1, 1]) {
      const thigh = new THREE.SphereGeometry(0.13 * s, 6, 4);
      thigh.scale(0.82, 1.15, 1.25);
      thigh.translate(sx * 0.20 * s, 0.34 * s, -0.06 * s);

      const fLeg = new THREE.CylinderGeometry(0.056 * s, 0.064 * s, 0.44 * s, 6);
      fLeg.rotateX(-0.08);
      fLeg.translate(sx * 0.15 * s, 0.39 * s, 0.22 * s);

      const paw = new THREE.SphereGeometry(0.075 * s, 5, 4);
      paw.scale(1.0, 0.62, 1.35);
      paw.translate(sx * 0.15 * s, 0.21 * s, 0.28 * s);
      parts.push(thigh, fLeg, paw);
    }

    // Brocade pearl / orb (*cầu gấm*) tucked beneath forepaws
    const orb = new THREE.SphereGeometry(0.095 * s, 6, 5);
    orb.translate(0, 0.27 * s, 0.29 * s);
    parts.push(orb);

    // Sculpted flame-scroll mane collar & radiating flame tufts
    const mane = new THREE.TorusGeometry(0.18 * s, 0.056 * s, 5, 9);
    mane.rotateX(Math.PI * 0.42);
    mane.translate(0, 0.77 * s, 0.14 * s);
    parts.push(mane);
    for (let m = 0; m < 5; m++) {
      const ma = -1.35 + (m / 4) * 2.7;
      const tuft = new THREE.ConeGeometry(0.052 * s, 0.15 * s, 4);
      tuft.rotateZ(-ma * 0.72);
      tuft.rotateX(-0.35);
      tuft.translate(Math.sin(ma) * 0.21 * s, 0.76 * s + Math.cos(ma) * 0.08 * s, 0.07 * s);
      parts.push(tuft);
    }

    // Expressive Nghê / Kỳ Lân head, flared snout, brow ridge, swept ears & forehead horn/crest
    const head = new THREE.SphereGeometry(0.175 * s, 8, 6);
    head.scale(1.02, 0.98, 1.06);
    head.translate(0, 0.90 * s, 0.18 * s);
    const snout = new THREE.SphereGeometry(0.115 * s, 6, 5);
    snout.scale(1.18, 0.78, 1.08);
    snout.translate(0, 0.85 * s, 0.31 * s);
    const lowerJaw = new THREE.BoxGeometry(0.13 * s, 0.055 * s, 0.14 * s);
    lowerJaw.rotateX(0.22);
    lowerJaw.translate(0, 0.77 * s, 0.29 * s);
    const brow = new THREE.BoxGeometry(0.24 * s, 0.055 * s, 0.08 * s);
    brow.translate(0, 0.96 * s, 0.30 * s);
    const horn = new THREE.ConeGeometry(0.048 * s, 0.18 * s, 5);
    horn.rotateX(-0.48);
    horn.translate(0, 1.07 * s, 0.16 * s);
    parts.push(head, snout, lowerJaw, brow, horn);

    for (const sx of [-1, 1]) {
      const ear = new THREE.ConeGeometry(0.052 * s, 0.15 * s, 5);
      ear.rotateZ(-sx * 0.42);
      ear.rotateX(-0.25);
      ear.translate(sx * 0.15 * s, 1.03 * s, 0.13 * s);
      parts.push(ear);
    }

    // Upturned S-scroll flame tail sweeping up the spine
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.34 * s, -0.28 * s),
      new THREE.Vector3(0, 0.50 * s, -0.39 * s),
      new THREE.Vector3(0, 0.72 * s, -0.31 * s),
      new THREE.Vector3(0, 0.84 * s, -0.18 * s)
    ]);
    const tail = createSmoothTaperedTubeGeometry(tailCurve, 6, 4, (t) => (0.062 * (1.0 - t * 0.55) + 0.018 * Math.sin(t * Math.PI)) * s);
    parts.push(tail);
  } else {
    // Sacred wooden Guardian Dog (*Tượng Chó / Tuất* - Chùa Cầu Hội An)
    const haunch = new THREE.SphereGeometry(0.23 * s, 7, 5);
    haunch.scale(1.0, 0.92, 1.24);
    haunch.translate(0, 0.36 * s, -0.10 * s);
    const chest = new THREE.CylinderGeometry(0.17 * s, 0.21 * s, 0.44 * s, 7);
    chest.rotateX(0.28);
    chest.translate(0, 0.58 * s, 0.08 * s);
    parts.push(haunch, chest);

    for (const sx of [-1, 1]) {
      const fLeg = new THREE.CylinderGeometry(0.052 * s, 0.062 * s, 0.42 * s, 6);
      fLeg.translate(sx * 0.14 * s, 0.36 * s, 0.24 * s);
      parts.push(fLeg);
    }

    const head = new THREE.SphereGeometry(0.165 * s, 8, 6);
    head.translate(0, 0.88 * s, 0.18 * s);
    const snout = new THREE.BoxGeometry(0.14 * s, 0.11 * s, 0.22 * s);
    snout.translate(0, 0.84 * s, 0.35 * s);
    parts.push(head, snout);

    for (const sx of [-1, 1]) {
      const ear = new THREE.ConeGeometry(0.052 * s, 0.14 * s, 5);
      ear.rotateZ(-sx * 0.35);
      ear.translate(sx * 0.14 * s, 1.02 * s, 0.14 * s);
      parts.push(ear);
    }
  }

  return transformParts(parts, cx, y, cz, rotY);
}

/**
 * Builds sculpted sacred statues (Amitabha Buddha, Quan Âm, Goddess Po Nagar, Virgin Mary)
 * with multi-whorl pointed lotus thrones, layered draped robes, mudra arms, and aureole halos.
 */
export function createSculptedDeityParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  scale = 1.0,
  type: 'amitabha' | 'quanam' | 'ponagar' | 'virgin_mary' = 'amitabha',
  options?: { skipHalo?: boolean; simpleQuanAm?: boolean }
): { bodyParts: THREE.BufferGeometry[]; accentParts: THREE.BufferGeometry[] } {
  const s = scale;
  const skipHalo = options?.skipHalo ?? (type === 'virgin_mary');
  const simpleQuanAm = options?.simpleQuanAm ?? false;
  const bodyParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  // Deterministic subtle pose & robe-fold variation derived from world position (cx, cz)
  const posSeed = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453);
  const mudraVariant = Math.floor(posSeed) % 3;
  const sashDir = Math.floor(posSeed * 7) % 2 === 0 ? 1 : -1;

  if (type === 'virgin_mary') {
    // Grounded circular plinth extending -0.12*s below y
    const plinth = new THREE.CylinderGeometry(0.50 * s, 0.56 * s, 0.20 * s, 12);
    plinth.translate(0, -0.02 * s, 0);
    bodyParts.push(plinth);

    // Standing Our Lady of Peace (*Đức Mẹ Hòa Bình*) with draped robe & globe held in hands
    const robeProfile = [
      new THREE.Vector2(0.46 * s, 0.04 * s),
      new THREE.Vector2(0.42 * s, 0.55 * s),
      new THREE.Vector2(0.34 * s, 1.15 * s),
      new THREE.Vector2(0.30 * s, 1.65 * s),
      new THREE.Vector2(0.36 * s, 2.04 * s),
      new THREE.Vector2(0.24 * s, 2.38 * s),
      new THREE.Vector2(0.11 * s, 2.48 * s)
    ];
    const robe = new THREE.LatheGeometry(robeProfile, 14);
    bodyParts.push(robe);

    const veil = new THREE.CylinderGeometry(0.18 * s, 0.36 * s, 1.15 * s, 10, 1, false, Math.PI * 0.25, Math.PI * 1.5);
    veil.translate(0, 2.24 * s, -0.04 * s);
    const head = new THREE.SphereGeometry(0.175 * s, 10, 8);
    head.scale(0.92, 1.08, 0.96);
    head.translate(0, 2.66 * s, 0.02 * s);
    bodyParts.push(veil, head);

    for (const sx of [-1, 1]) {
      const arm = new THREE.CylinderGeometry(0.062 * s, 0.072 * s, 0.58 * s, 6);
      arm.rotateZ(-sx * 0.42);
      arm.rotateX(0.55);
      arm.translate(sx * 0.20 * s, 1.98 * s, 0.24 * s);
      bodyParts.push(arm);
    }

    const globe = new THREE.SphereGeometry(0.19 * s, 9, 7);
    globe.translate(0, 1.82 * s, 0.36 * s);
    bodyParts.push(globe);

    const miniCrossV = new THREE.BoxGeometry(0.03 * s, 0.18 * s, 0.03 * s);
    miniCrossV.translate(0, 2.08 * s, 0.36 * s);
    const miniCrossH = new THREE.BoxGeometry(0.12 * s, 0.03 * s, 0.03 * s);
    miniCrossH.translate(0, 2.12 * s, 0.36 * s);
    accentParts.push(miniCrossV, miniCrossH);
    if (!skipHalo) {
      const halo = new THREE.TorusGeometry(0.29 * s, 0.022 * s, 6, 16);
      halo.translate(0, 2.70 * s, -0.10 * s);
      accentParts.push(halo);
    }
  } else {
    // Double-tier lotus pedestal (*Tòa sen hai tầng*: downturned lower petals + upturned upper petals)
    // Grounded stepped octagonal dais extending -0.12*s below y
    const dais = new THREE.CylinderGeometry(1.02 * s, 1.16 * s, 0.34 * s, 8);
    dais.translate(0, 0.05 * s, 0);
    const waist = new THREE.CylinderGeometry(0.76 * s, 0.88 * s, 0.18 * s, 10);
    waist.translate(0, 0.29 * s, 0);
    const lotusSeat = new THREE.CylinderGeometry(0.92 * s, 0.78 * s, 0.22 * s, 12);
    lotusSeat.translate(0, 0.47 * s, 0);
    bodyParts.push(dais, waist, lotusSeat);

    // Tier 0: Downturned lotus petals (*cánh sen úp*), Tier 1: Upturned outer petals (*cánh sen ngửa*), Tier 2: Inner rim petals
    const ringConfigs = [
      { n: 10, rad: 0.98 * s, py: 0.25 * s, tiltX: -0.52, isAccent: false },
      { n: 10, rad: 0.94 * s, py: 0.46 * s, tiltX: 0.36, isAccent: false },
      { n: 8, rad: 0.82 * s, py: 0.54 * s, tiltX: 0.16, isAccent: true }
    ];
    for (let rIdx = 0; rIdx < ringConfigs.length; rIdx++) {
      const rc = ringConfigs[rIdx];
      for (let i = 0; i < rc.n; i++) {
        const a = (i / rc.n) * Math.PI * 2 + rIdx * 0.24;
        const p = new THREE.SphereGeometry(0.175 * s, 5, 4);
        p.scale(0.92, 1.42, 0.40);
        p.rotateX(rc.tiltX);
        p.rotateY(a);
        p.translate(Math.sin(a) * rc.rad, rc.py, Math.cos(a) * rc.rad);
        (rc.isAccent ? accentParts : bodyParts).push(p);
      }
    }

    const seatY = 0.58 * s;
    // Crossed lotus-position knees + cascading front robe hem (*vạt áo cà sa*)
    const knees = new THREE.CylinderGeometry(0.76 * s, 0.88 * s, 0.42 * s, 12);
    knees.scale(1.14, 1.0, 0.84);
    knees.translate(0, seatY + 0.21 * s, 0.04 * s);
    const robeApron = new THREE.ConeGeometry(0.36 * s, 0.32 * s, 5);
    robeApron.scale(1.25, 1.0, 0.35);
    robeApron.rotateX(Math.PI + 0.22);
    robeApron.translate(0, seatY + 0.04 * s, 0.64 * s);
    bodyParts.push(knees, robeApron);

    // Sculpted draped torso (*Áo cà sa*) with contoured waist, chest, shoulders & neck column
    const torsoProfile = [
      new THREE.Vector2(0.56 * s, 0.0),
      new THREE.Vector2(0.46 * s, 0.36 * s),
      new THREE.Vector2(0.52 * s, 0.82 * s),
      new THREE.Vector2(0.48 * s, 1.10 * s),
      new THREE.Vector2(0.24 * s, 1.24 * s),
      new THREE.Vector2(0.15 * s, 1.38 * s)
    ];
    const torso = new THREE.LatheGeometry(torsoProfile, 12);
    torso.scale(1.10, 1.0, 0.80);
    torso.translate(0, seatY + 0.38 * s, 0);
    bodyParts.push(torso);

    // Draped diagonal *cà sa* robe sash fold + subtle collar hem
    const sash = new THREE.TorusGeometry(0.45 * s, 0.062 * s, 5, 12, Math.PI * 1.15);
    sash.rotateZ(sashDir * 0.58);
    sash.translate(sashDir * 0.02 * s, seatY + 1.00 * s, 0.16 * s);
    const collarFold = new THREE.TorusGeometry(0.24 * s, 0.036 * s, 5, 10, Math.PI * 1.2);
    collarFold.rotateX(Math.PI * 0.56);
    collarFold.translate(0, seatY + 1.48 * s, 0.08 * s);
    bodyParts.push(sash, collarFold);

    // Contoured shoulders + varied mudra arms (Dhyana / Abhaya-Varada / Chest Vitarka)
    const activeMudra = type === 'ponagar' ? 0 : mudraVariant;
    for (const sx of [-1, 1]) {
      const shoulder = new THREE.SphereGeometry(0.15 * s, 6, 5);
      shoulder.scale(1.15, 0.92, 0.95);
      shoulder.translate(sx * 0.49 * s, seatY + 1.32 * s, 0.02 * s);
      bodyParts.push(shoulder);

      const upperArm = new THREE.CylinderGeometry(0.115 * s, 0.135 * s, 0.58 * s, 7);
      upperArm.rotateZ(sx * 0.22);
      upperArm.translate(sx * 0.52 * s, seatY + 0.98 * s, 0.06 * s);
      bodyParts.push(upperArm);

      if (activeMudra === 1 && sx === 1) {
        // Right forearm raised in Abhaya blessing mudra
        const raisedArm = new THREE.CylinderGeometry(0.088 * s, 0.105 * s, 0.48 * s, 6);
        raisedArm.rotateZ(-0.22);
        raisedArm.rotateX(-0.35);
        raisedArm.translate(0.38 * s, seatY + 0.94 * s, 0.28 * s);
        const palm = new THREE.SphereGeometry(0.085 * s, 5, 4);
        palm.scale(0.85, 1.25, 0.48);
        palm.translate(0.34 * s, seatY + 1.18 * s, 0.36 * s);
        bodyParts.push(raisedArm, palm);
      } else if (activeMudra === 2) {
        // Both forearms angled inward toward chest in Vitarka / Anjali mudra
        const chestArm = new THREE.CylinderGeometry(0.092 * s, 0.105 * s, 0.48 * s, 6);
        chestArm.rotateZ(sx * 0.92);
        chestArm.rotateX(-0.24);
        chestArm.translate(sx * 0.24 * s, seatY + 0.88 * s, 0.32 * s);
        bodyParts.push(chestArm);
      } else {
        // Classic Dhyana meditation mudra resting in lap
        const foreArm = new THREE.CylinderGeometry(0.095 * s, 0.108 * s, 0.50 * s, 6);
        foreArm.rotateZ(Math.PI * 0.44 * sx);
        foreArm.translate(sx * 0.24 * s, seatY + 0.62 * s, 0.30 * s);
        bodyParts.push(foreArm);
      }
    }

    if (activeMudra === 1 && type === 'quanam') {
      // Nectar vial (*bình cam lồ*) cradled in left hand
      const vial = new THREE.CylinderGeometry(0.045 * s, 0.082 * s, 0.22 * s, 6);
      vial.translate(-0.18 * s, seatY + 0.72 * s, 0.36 * s);
      accentParts.push(vial);
    }

    // Serene tapered head, subtle brow/nose relief, elongated earlobes & usnisha / Mukuta crown
    const headY = seatY + 1.84 * s;
    const head = new THREE.SphereGeometry(0.27 * s, 10, 8);
    head.scale(0.90, 1.12, 0.94);
    head.translate(0, headY, 0.04 * s);
    const nose = new THREE.ConeGeometry(0.032 * s, 0.095 * s, 5);
    nose.rotateX(0.32);
    nose.translate(0, headY - 0.01 * s, 0.29 * s);
    bodyParts.push(head, nose);

    for (const sx of [-1, 1]) {
      const ear = new THREE.SphereGeometry(0.052 * s, 5, 4);
      ear.scale(0.52, 2.05, 0.70);
      ear.translate(sx * 0.25 * s, headY - 0.07 * s, 0.02 * s);
      bodyParts.push(ear);
    }

    if (type === 'ponagar') {
      const crown = new THREE.ConeGeometry(0.20 * s, 0.54 * s, 8);
      crown.translate(0, headY + 0.44 * s, 0.02 * s);
      accentParts.push(crown);
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const ang = -0.55 + k * 0.36;
          const arm = new THREE.CylinderGeometry(0.048 * s, 0.058 * s, 0.62 * s, 6);
          arm.rotateZ(sx * (1.15 - k * 0.22));
          arm.translate(sx * (0.58 + k * 0.06) * s, seatY + 0.85 * s + ang * 0.55 * s, -0.05 * s);
          bodyParts.push(arm);
        }
      }
    } else {
      const ushnisha = new THREE.SphereGeometry(0.125 * s, 7, 5);
      ushnisha.translate(0, headY + 0.28 * s, 0.02 * s);
      const topJewel = new THREE.ConeGeometry(0.055 * s, 0.11 * s, 5);
      topJewel.translate(0, headY + 0.41 * s, 0.02 * s);
      bodyParts.push(ushnisha);
      accentParts.push(topJewel);
      if (type === 'quanam' && !simpleQuanAm) {
        for (let k = 0; k < 8; k++) {
          const a = -1.25 + (k / 7) * 2.5;
          const arm = new THREE.CylinderGeometry(0.040 * s, 0.048 * s, 0.68 * s, 5);
          arm.rotateZ(a);
          arm.translate(-Math.sin(a) * 0.58 * s, seatY + 1.10 * s + Math.cos(a) * 0.38 * s, -0.10 * s);
          accentParts.push(arm);
        }
      }
    }

    // Carved flaming Bodhi-leaf aureole/halo (*Lá đề hào quang*) anchored behind the shoulders
    if (!skipHalo) {
      const haloMount = new THREE.BoxGeometry(0.14 * s, 0.42 * s, 0.22 * s);
      haloMount.translate(0, seatY + 1.38 * s, -0.18 * s);
      const halo = new THREE.TorusGeometry(0.64 * s, 0.042 * s, 6, 18);
      halo.scale(0.88, 1.18, 1.0);
      halo.translate(0, headY - 0.04 * s, -0.24 * s);
      const innerHalo = new THREE.TorusGeometry(0.42 * s, 0.024 * s, 5, 14);
      innerHalo.translate(0, headY + 0.02 * s, -0.23 * s);
      accentParts.push(haloMount, halo, innerHalo);
      // 5 carved flame-crest tips crowning the upper Bodhi-leaf aureole
      for (let f = 0; f < 5; f++) {
        const fa = (f / 4) * Math.PI * 0.85 + Math.PI * 0.075;
        const isApex = f === 2;
        const tip = new THREE.ConeGeometry((isApex ? 0.075 : 0.052) * s, (isApex ? 0.28 : 0.18) * s, 4);
        tip.rotateZ(fa - Math.PI * 0.5);
        tip.translate(
          Math.cos(fa) * 0.60 * s,
          headY - 0.04 * s + Math.sin(fa) * 0.78 * s,
          -0.24 * s
        );
        accentParts.push(tip);
      }
    }
  }

  transformParts(bodyParts, cx, y, cz, rotY);
  transformParts(accentParts, cx, y, cz, rotY);
  return { bodyParts, accentParts };
}

/**
 * Builds sculpted timber lotus-bracket truss (*Hệ đấu củng / bệ sen* for Chùa Một Cột & historic halls).
 */
export function createTimberBracketSetParts(
  cx: number,
  y: number,
  cz: number,
  reach = 2.25,
  arms = 12
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2;
    // 3 stepped corbelled *đấu củng* tiers + slanted main diagonal bracket
    for (let tier = 0; tier < 3; tier++) {
      const tLen = reach * (0.42 + tier * 0.26);
      const b = new THREE.BoxGeometry(0.16, 0.14, tLen);
      b.translate(0, 0.25 + tier * 0.24, tLen * 0.5);
      b.rotateY(a);
      parts.push(b);
    }
    const strut = new THREE.BoxGeometry(0.14, 0.18, reach * 1.12);
    strut.rotateX(-0.48);
    strut.translate(0, 0.45, reach * 0.52);
    strut.rotateY(a);
    parts.push(strut);
  }
  return transformParts(parts, cx, y, cz, 0);
}

/**
 * Builds octagonal Hội An Door Eyes (*Mắt cửa Hội An*) mounted in pairs above ancient wooden doorways.
 */
export function createHoiAnDoorEyesParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  spacing = 1.05,
  radius = 0.16
): { woodParts: THREE.BufferGeometry[]; goldParts: THREE.BufferGeometry[] } {
  // FIX HA-05: Carved 8-petal Bát Quái spiral door-eye boss + draped pleated swallowtail silk ribbons beneath each eye (ref 55!)
  const woodParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  for (const sx of [-0.5, 0.5]) {
    const ox = sx * spacing;
    const frame = new THREE.CylinderGeometry(radius, radius * 1.12, 0.08, 8);
    frame.rotateX(Math.PI * 0.5);
    frame.translate(ox, 0, 0.04);
    woodParts.push(frame);

    const boss = new THREE.SphereGeometry(radius * 0.44, 8, 5);
    boss.scale(1.0, 1.0, 0.52);
    boss.translate(ox, 0, 0.09);
    goldParts.push(boss);

    const ring = new THREE.TorusGeometry(radius * 0.78, radius * 0.11, 5, 8);
    ring.translate(ox, 0, 0.08);
    goldParts.push(ring);

    // 4 Radial yin-yang spiral spoke ribs radiating around center boss
    for (let r = 0; r < 4; r++) {
      const spoke = new THREE.BoxGeometry(radius * 1.35, radius * 0.11, 0.03);
      spoke.rotateZ((r / 4) * Math.PI);
      spoke.translate(ox, 0, 0.088);
      goldParts.push(spoke);
    }
    // Draped pleated swallowtail red-gold silk ribbon pair hanging under door eye
    for (const rs of [-1, 1]) {
      const ribbon = new THREE.BoxGeometry(radius * 0.34, radius * 1.65, 0.025);
      ribbon.rotateZ(rs * 0.22);
      ribbon.translate(ox + rs * radius * 0.36, -radius * 1.25, 0.065);
      goldParts.push(ribbon);
    }
  }
  transformParts(woodParts, cx, y, cz, rotY);
  transformParts(goldParts, cx, y, cz, rotY);
  return { woodParts, goldParts };
}

/**
 * Builds a traditional Huế bronze dynastic urn (*Cửu Đỉnh / Vạc Đồng*) with 3 curved legs,
 * relief-banded belly, twin upright loop handles, and stone plinth.
 */
export function createImperialUrnParts(
  cx: number,
  y: number,
  cz: number,
  scale = 1.0
): { stoneParts: THREE.BufferGeometry[]; bronzeParts: THREE.BufferGeometry[] } {
  const s = scale;
  const stoneParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];

  const plinth = new THREE.BoxGeometry(1.45 * s, 0.22 * s, 1.45 * s);
  plinth.translate(0, 0.11 * s, 0);
  stoneParts.push(plinth);

  // FIX CD-02: 3 slender graceful S-curved cabriole legs (*Chân quỳ Cửu Đỉnh*) rising 0.92*s
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 0.46 * s, 0.22 * s, sa * 0.46 * s),
      new THREE.Vector3(ca * 0.56 * s, 0.56 * s, sa * 0.56 * s),
      new THREE.Vector3(ca * 0.42 * s, 0.88 * s, sa * 0.42 * s),
      new THREE.Vector3(ca * 0.38 * s, 1.02 * s, sa * 0.38 * s)
    ]);
    bronzeParts.push(new THREE.TubeGeometry(legCurve, 10, 0.068 * s, 7, false));
  }

  // Deep wide cauldron body with hollow interior mouth & 3-tier embossed relief panels (17 dynastic relief plaques)
  const prof = [
    new THREE.Vector2(0.02 * s, 0.78 * s),
    new THREE.Vector2(0.46 * s, 0.84 * s),
    new THREE.Vector2(0.76 * s, 1.18 * s),
    new THREE.Vector2(0.78 * s, 1.48 * s),
    new THREE.Vector2(0.56 * s, 1.72 * s),
    new THREE.Vector2(0.70 * s, 1.84 * s),
    new THREE.Vector2(0.62 * s, 1.86 * s),
    new THREE.Vector2(0.52 * s, 1.72 * s),
    new THREE.Vector2(0.48 * s, 1.12 * s),
    new THREE.Vector2(0.02 * s, 1.02 * s)
  ];
  bronzeParts.push(new THREE.LatheGeometry(prof, 20));

  for (const [ry, rad, nPlaq] of [
    [1.08, 0.73, 6],
    [1.30, 0.78, 6],
    [1.52, 0.72, 5]
  ]) {
    const band = new THREE.TorusGeometry(rad * s, 0.026 * s, 6, 20);
    band.rotateX(Math.PI * 0.5);
    band.translate(0, ry * s, 0);
    bronzeParts.push(band);
    for (let k = 0; k < nPlaq; k++) {
      const a = (k / nPlaq) * Math.PI * 2;
      const plaque = new THREE.BoxGeometry(0.22 * s, 0.16 * s, 0.05 * s);
      plaque.rotateY(-a + Math.PI * 0.5);
      plaque.translate(Math.cos(a) * rad * s, ry * s, Math.sin(a) * rad * s);
      bronzeParts.push(plaque);
    }
  }

  // FIX CD-01: Twin upright arched handles (*quai đỉnh*) seated SOLIDLY atop the cauldron rim (ZERO floating!)
  // Parallel to X at z = ±0.48*s so all 4 handle feet land squarely inside the Ø0.56..0.70*s rim!
  for (const sz of [-1, 1]) {
    const h = new THREE.TorusGeometry(0.24 * s, 0.046 * s, 7, 12, Math.PI);
    h.translate(0, 1.83 * s, sz * 0.50 * s);
    bronzeParts.push(h);
  }

  transformParts(stoneParts, cx, y, cz, 0);
  transformParts(bronzeParts, cx, y, cz, 0);
  return { stoneParts, bronzeParts };
}

/**
 * Builds a ceremonial bronze crane standing atop a tortoise (*Hạc chầu quy*) for temples & altars.
 */
export function createBronzeCraneOnTortoiseParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  scale = 1.0
): THREE.BufferGeometry[] {
  const s = scale;
  const parts: THREE.BufferGeometry[] = [];

  const turtle = new THREE.SphereGeometry(0.24 * s, 8, 6);
  turtle.scale(1.0, 0.55, 1.35);
  turtle.translate(0, 0.13 * s, 0);
  parts.push(turtle);

  for (const sx of [-0.06, 0.06]) {
    const leg = new THREE.CylinderGeometry(0.018 * s, 0.022 * s, 0.64 * s, 6);
    leg.translate(sx * s, 0.54 * s, 0);
    parts.push(leg);
  }

  const body = new THREE.SphereGeometry(0.18 * s, 9, 7);
  body.scale(0.85, 0.95, 1.55);
  body.rotateX(-0.25);
  body.translate(0, 0.96 * s, -0.02 * s);
  parts.push(body);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.06 * s, 0.14 * s),
    new THREE.Vector3(0, 1.38 * s, 0.22 * s),
    new THREE.Vector3(0, 1.62 * s, 0.12 * s),
    new THREE.Vector3(0, 1.72 * s, 0.24 * s)
  ]);
  parts.push(new THREE.TubeGeometry(neckCurve, 10, 0.032 * s, 6, false));

  const beak = new THREE.ConeGeometry(0.026 * s, 0.22 * s, 5);
  beak.rotateX(Math.PI * 0.52);
  beak.translate(0, 1.71 * s, 0.36 * s);
  parts.push(beak);

  return transformParts(parts, cx, y, cz, rotY);
}

/**
 * Builds a traditional Vietnamese bronze temple bell (*Đại Hồng Chung*) with dragon loop & sound bosses.
 */
export function createBronzeBellParts(
  cx: number,
  y: number,
  cz: number,
  scale = 1.0
): THREE.BufferGeometry[] {
  const s = scale;
  const parts: THREE.BufferGeometry[] = [];
  const profile = [
    new THREE.Vector2(0.02 * s, 1.25 * s),
    new THREE.Vector2(0.32 * s, 1.18 * s),
    new THREE.Vector2(0.38 * s, 0.85 * s),
    new THREE.Vector2(0.44 * s, 0.35 * s),
    new THREE.Vector2(0.56 * s, 0.04 * s),
    new THREE.Vector2(0.50 * s, 0.0),
    new THREE.Vector2(0.44 * s, 0.08 * s)
  ];
  parts.push(new THREE.LatheGeometry(profile, 16));

  // Dragon suspension loop (*quai chuông*)
  const loop = new THREE.TorusGeometry(0.14 * s, 0.045 * s, 6, 12, Math.PI);
  loop.translate(0, 1.22 * s, 0);
  parts.push(loop);

  // 4 striking sound bosses (*núm chuông*)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const boss = new THREE.SphereGeometry(0.075 * s, 7, 5);
    boss.translate(Math.cos(a) * 0.44 * s, 0.36 * s, Math.sin(a) * 0.44 * s);
    parts.push(boss);
  }
  return transformParts(parts, cx, y, cz, 0);
}

/**
 * Builds a full 3D hourglass Đông Sơn Ngọc Lũ (Heger I) Bronze Drum with 4 paired double-braided strap handles
 * & cast relief waist ribs (HV01-4: `hasFrogs = false` by default per historical Ngọc Lũ I canon).
 */
export function createDongSonDrum3DParts(
  cx: number,
  y: number,
  cz: number,
  radius = 1.0,
  hasFrogs = false
): THREE.BufferGeometry[] {
  const r = radius;
  const h = radius * 1.56;
  const parts: THREE.BufferGeometry[] = [];
  const prof = [
    new THREE.Vector2(r * 0.96, 0),
    new THREE.Vector2(r * 0.90, h * 0.24),
    new THREE.Vector2(r * 0.76, h * 0.52),
    new THREE.Vector2(r * 1.04, h * 0.78),
    new THREE.Vector2(r * 0.98, h * 0.97),
    new THREE.Vector2(r * 0.98, h),
    new THREE.Vector2(0.02 * r, h)
  ];
  parts.push(new THREE.LatheGeometry(prof, 28));

  // 4 cast horizontal waist relief ribs
  for (const bandY of [0.22, 0.48, 0.76, 0.90]) {
    const rb = bandY > 0.65 ? r * 1.03 : r * 0.88;
    const rib = new THREE.TorusGeometry(rb, r * 0.022, 5, 24);
    rib.rotateX(Math.PI * 0.5);
    rib.translate(0, h * bandY, 0);
    parts.push(rib);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    if (hasFrogs) {
      const fx = Math.cos(a) * r * 0.84;
      const fz = Math.sin(a) * r * 0.84;
      const fParts: THREE.BufferGeometry[] = [];
      const fBody = new THREE.SphereGeometry(r * 0.088, 7, 5);
      fBody.scale(1.0, 0.72, 1.42);
      fBody.translate(0, r * 0.052, 0);
      const fHead = new THREE.SphereGeometry(r * 0.058, 6, 5);
      fHead.translate(0, r * 0.078, r * 0.11);
      fParts.push(fBody, fHead);
      for (const sx of [-1, 1]) {
        const fLeg = new THREE.CylinderGeometry(r * 0.022, r * 0.026, r * 0.10, 5);
        fLeg.rotateX(0.42);
        fLeg.translate(sx * r * 0.075, r * 0.036, -r * 0.04);
        const fEye = new THREE.SphereGeometry(r * 0.018, 5, 4);
        fEye.translate(sx * r * 0.035, r * 0.115, r * 0.13);
        fParts.push(fLeg, fEye);
      }
      transformParts(fParts, fx, h, fz, a + Math.PI * 0.5);
      parts.push(...fParts);
    }

    // 4 Authentic paired double-braided bronze loop handles (*quai kép tết thừng*) on the drum shoulder
    const ha = a + Math.PI * 0.25;
    for (const pairOff of [-0.07, 0.07]) {
      const pah = ha + pairOff;
      const handle = new THREE.TorusGeometry(r * 0.16, r * 0.026, 6, 10, Math.PI);
      handle.rotateZ(-Math.PI * 0.5);
      handle.rotateY(pah);
      handle.translate(Math.cos(pah) * r * 0.97, h * 0.74, Math.sin(pah) * r * 0.97);
      parts.push(handle);
    }
  }
  return transformParts(parts, cx, y, cz, 0);
}

/**
 * Builds a detailed Chăm Pa leaf-arch sandstone tympanum (dancing 4-armed Durga on buffalo head or Kala-Makara).
 */
export function createChamReliefTympanumParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  scale = 1.0,
  type: 'durga' | 'kala_makara' = 'durga'
): THREE.BufferGeometry[] {
  const s = scale;
  const parts: THREE.BufferGeometry[] = [];

  // Pointed leaf-arch outer flame molding (*Vòm lá đề*)
  const shape = new THREE.Shape();
  shape.moveTo(-1.15 * s, 0);
  shape.quadraticCurveTo(-1.12 * s, 1.15 * s, 0, 1.95 * s);
  shape.quadraticCurveTo(1.12 * s, 1.15 * s, 1.15 * s, 0);
  shape.closePath();

  const slab = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28 * s,
    bevelEnabled: true,
    bevelThickness: 0.04 * s,
    bevelSize: 0.04 * s,
    bevelSegments: 2,
    curveSegments: 14
  });
  slab.translate(0, 0, -0.14 * s);
  parts.push(slab);

  // FIX PN-02: Removed ahistorical outer row of 11 round rim beads; sculpt clean leaf-arch relief frame + reclining horizontal buffalo base (ref 66!)
  if (type === 'durga') {
    // Sculpted horizontal reclining buffalo body + raised head & horns beneath dancing 4-armed Durga
    const buffaloBody = new THREE.CylinderGeometry(0.18 * s, 0.21 * s, 0.88 * s, 8);
    buffaloBody.rotateZ(Math.PI * 0.5);
    buffaloBody.scale(1.0, 0.82, 0.72);
    buffaloBody.translate(-0.04 * s, 0.22 * s, 0.18 * s);
    const buffaloHead = new THREE.SphereGeometry(0.19 * s, 8, 6);
    buffaloHead.scale(1.15, 0.82, 0.75);
    buffaloHead.translate(0.44 * s, 0.34 * s, 0.20 * s);
    parts.push(buffaloBody, buffaloHead);
    for (const sx of [-1, 1]) {
      const horn = new THREE.TorusGeometry(0.15 * s, 0.032 * s, 5, 8, Math.PI * 0.75);
      horn.rotateZ(sx * 0.55);
      horn.translate(0.44 * s + sx * 0.16 * s, 0.44 * s, 0.20 * s);
      // Bent dancing thighs & calves
      const thigh = new THREE.CylinderGeometry(0.055 * s, 0.065 * s, 0.30 * s, 6);
      thigh.rotateZ(sx * 0.75);
      thigh.translate(sx * 0.18 * s, 0.56 * s, 0.20 * s);
      const calf = new THREE.CylinderGeometry(0.048 * s, 0.055 * s, 0.28 * s, 6);
      calf.rotateZ(-sx * 0.35);
      calf.translate(sx * 0.22 * s, 0.38 * s, 0.20 * s);
      parts.push(horn, thigh, calf);
    }
    const body = new THREE.CylinderGeometry(0.13 * s, 0.15 * s, 0.48 * s, 8);
    body.translate(0, 0.88 * s, 0.20 * s);
    const head = new THREE.SphereGeometry(0.14 * s, 8, 6);
    head.translate(0, 1.24 * s, 0.20 * s);
    const crown = new THREE.ConeGeometry(0.11 * s, 0.30 * s, 6);
    crown.translate(0, 1.50 * s, 0.20 * s);
    parts.push(body, head, crown);
    for (const sx of [-1, 1]) {
      for (const aOff of [0.35, 1.05]) {
        const arm = new THREE.CylinderGeometry(0.042 * s, 0.048 * s, 0.52 * s, 6);
        arm.rotateZ(sx * aOff);
        arm.translate(sx * 0.34 * s, 0.94 * s + (aOff > 0.7 ? 0.18 * s : -0.06 * s), 0.22 * s);
        parts.push(arm);
      }
      // 2 kneeling flanking musicians
      const mus = new THREE.CylinderGeometry(0.10 * s, 0.13 * s, 0.40 * s, 6);
      mus.translate(sx * 0.68 * s, 0.36 * s, 0.18 * s);
      const musHead = new THREE.SphereGeometry(0.09 * s, 6, 5);
      musHead.translate(sx * 0.68 * s, 0.62 * s, 0.18 * s);
      parts.push(mus, musHead);
    }
  } else {
    // FIX MS-05: Sculpted Kala-Makara guardian mask with brow ridge, bulging eyes, fangs, nose crest & curling Makara floral garlands (ref 41 & 86!)
    const mask = new THREE.SphereGeometry(0.36 * s, 8, 6);
    mask.scale(1.28, 0.92, 0.52);
    mask.translate(0, 0.92 * s, 0.18 * s);
    const brow = new THREE.BoxGeometry(0.82 * s, 0.12 * s, 0.16 * s);
    brow.translate(0, 1.16 * s, 0.24 * s);
    const nose = new THREE.ConeGeometry(0.11 * s, 0.28 * s, 4);
    nose.translate(0, 0.92 * s, 0.30 * s);
    const crownCrest = new THREE.ConeGeometry(0.24 * s, 0.42 * s, 5);
    crownCrest.translate(0, 1.44 * s, 0.20 * s);
    parts.push(mask, brow, nose, crownCrest);
    for (const sx of [-1, 1]) {
      const eye = new THREE.SphereGeometry(0.10 * s, 6, 5);
      eye.translate(sx * 0.22 * s, 1.02 * s, 0.29 * s);
      const fang = new THREE.ConeGeometry(0.05 * s, 0.20 * s, 4);
      fang.rotateX(Math.PI);
      fang.translate(sx * 0.22 * s, 0.66 * s, 0.26 * s);
      const scroll = new THREE.TorusGeometry(0.28 * s, 0.072 * s, 5, 10, Math.PI * 1.4);
      scroll.rotateZ(sx * 0.35);
      scroll.translate(sx * 0.56 * s, 0.44 * s, 0.18 * s);
      const cheekVolute = new THREE.TorusGeometry(0.16 * s, 0.048 * s, 5, 8);
      cheekVolute.translate(sx * 0.44 * s, 0.94 * s, 0.20 * s);
      parts.push(eye, fang, scroll, cheekVolute);
    }
  }

  return transformParts(parts, cx, y, cz, rotY);
}

/**
 * Builds a historical armored tank (T-54B #843 / Type-59 #390 at Dinh Độc Lập, M41 at Củ Chi, M24 at ĐBP).
 */
export function createHistoricalTankParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  scale = 1.0
): { armorParts: THREE.BufferGeometry[]; darkParts: THREE.BufferGeometry[] } {
  const s = scale;
  const armorParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];

  // Sloped hull + fenders
  const hull = new THREE.BoxGeometry(3.1 * s, 0.96 * s, 5.8 * s);
  hull.translate(0, 1.08 * s, 0);
  const glacis = new THREE.BoxGeometry(3.05 * s, 0.72 * s, 1.15 * s);
  glacis.rotateX(0.55);
  glacis.translate(0, 1.04 * s, 2.95 * s);
  armorParts.push(hull, glacis);

  // Twin tracks + 5 roadwheels per side
  for (const sx of [-1, 1]) {
    const track = new THREE.BoxGeometry(0.56 * s, 0.88 * s, 5.95 * s);
    track.translate(sx * 1.48 * s, 0.52 * s, 0);
    darkParts.push(track);
    for (let w = 0; w < 5; w++) {
      const wheel = new THREE.CylinderGeometry(0.38 * s, 0.38 * s, 0.62 * s, 10);
      wheel.rotateZ(Math.PI * 0.5);
      wheel.translate(sx * 1.48 * s, 0.44 * s, -2.2 * s + w * 1.1 * s);
      darkParts.push(wheel);
    }
    // Rear external cylindrical fuel drums
    const drum = new THREE.CylinderGeometry(0.24 * s, 0.24 * s, 0.92 * s, 8);
    drum.rotateZ(Math.PI * 0.5);
    drum.translate(sx * 0.78 * s, 1.38 * s, -2.92 * s);
    armorParts.push(drum);
  }

  // Cast dome turret + commander cupola + 100mm main cannon
  const turret = new THREE.SphereGeometry(1.38 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  turret.scale(1.0, 0.76, 1.18);
  turret.translate(0, 1.48 * s, 0.28 * s);
  const cupola = new THREE.CylinderGeometry(0.38 * s, 0.44 * s, 0.28 * s, 10);
  cupola.translate(-0.42 * s, 2.38 * s, -0.05 * s);
  const mantlet = new THREE.BoxGeometry(0.76 * s, 0.48 * s, 0.52 * s);
  mantlet.translate(0, 1.92 * s, 1.72 * s);
  const barrel = new THREE.CylinderGeometry(0.085 * s, 0.115 * s, 4.9 * s, 10);
  barrel.rotateX(Math.PI * 0.5 - 0.08);
  barrel.translate(0, 2.12 * s, 4.05 * s);
  const boreEvac = new THREE.CylinderGeometry(0.145 * s, 0.145 * s, 0.62 * s, 10);
  boreEvac.rotateX(Math.PI * 0.5 - 0.08);
  boreEvac.translate(0, 2.28 * s, 5.82 * s);
  armorParts.push(turret, cupola, mantlet, barrel, boreEvac);

  transformParts(armorParts, cx, y, cz, rotY);
  transformParts(darkParts, cx, y, cz, rotY);
  return { armorParts, darkParts };
}

/**
 * Builds the iconic rooftop UH-1 Iroquois (Huey) Helicopter parked atop Dinh Độc Lập.
 */
export function createUH1HelicopterParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  scale = 1.0
): { bodyParts: THREE.BufferGeometry[]; darkParts: THREE.BufferGeometry[] } {
  const s = scale;
  const bodyParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];

  // Main cabin + rounded nose + engine cowling
  const cabin = new THREE.BoxGeometry(2.3 * s, 1.55 * s, 4.4 * s);
  cabin.translate(0, 1.48 * s, 0.35 * s);
  const nose = new THREE.SphereGeometry(1.18 * s, 10, 8);
  nose.scale(0.96, 0.66, 1.38);
  nose.translate(0, 1.34 * s, 2.45 * s);
  const cowl = new THREE.BoxGeometry(1.15 * s, 0.68 * s, 2.2 * s);
  cowl.translate(0, 2.52 * s, -0.35 * s);
  bodyParts.push(cabin, nose, cowl);

  // Tapered tail boom + vertical fin + horizontal stabilizers
  const boom = new THREE.CylinderGeometry(0.24 * s, 0.58 * s, 6.2 * s, 8);
  boom.rotateX(Math.PI * 0.5);
  boom.translate(0, 1.72 * s, -4.65 * s);
  const fin = new THREE.BoxGeometry(0.14 * s, 1.75 * s, 0.95 * s);
  fin.rotateX(-0.32);
  fin.translate(0, 2.55 * s, -7.45 * s);
  const stab = new THREE.BoxGeometry(2.6 * s, 0.12 * s, 0.62 * s);
  stab.translate(0, 1.76 * s, -5.65 * s);
  bodyParts.push(boom, fin, stab);

  // Landing skids + boarding steps + side cabin windows + cockpit glass + main & tail rotors
  for (const sx of [-1, 1]) {
    const skid = new THREE.CylinderGeometry(0.065 * s, 0.065 * s, 4.6 * s, 7);
    skid.rotateX(Math.PI * 0.5);
    skid.translate(sx * 1.18 * s, 0.12 * s, 0.55 * s);
    // Side iron boarding step bar attached to landing skid
    const stepBar = new THREE.BoxGeometry(0.24 * s, 0.05 * s, 1.35 * s);
    stepBar.translate(sx * 1.24 * s, 0.42 * s, 0.85 * s);
    // Dark side cabin door windows (front pilot & rear sliding door windows)
    const sideWin1 = new THREE.BoxGeometry(0.08 * s, 0.68 * s, 1.05 * s);
    sideWin1.translate(sx * 1.16 * s, 1.66 * s, 1.45 * s);
    const sideWin2 = new THREE.BoxGeometry(0.08 * s, 0.72 * s, 1.32 * s);
    sideWin2.translate(sx * 1.16 * s, 1.64 * s, -0.25 * s);
    for (const sz of [-0.9, 1.5]) {
      const strut = new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.95 * s, 6);
      strut.rotateZ(sx * 0.25);
      strut.translate(sx * 1.04 * s, 0.52 * s, sz * s);
      darkParts.push(strut);
    }
    darkParts.push(skid, stepBar, sideWin1, sideWin2);
  }

  const windshield = new THREE.BoxGeometry(2.15 * s, 0.88 * s, 1.25 * s);
  windshield.rotateX(0.36);
  windshield.translate(0, 1.62 * s, 2.55 * s);
  const mast = new THREE.CylinderGeometry(0.11 * s, 0.14 * s, 0.85 * s, 8);
  mast.translate(0, 3.22 * s, 0.25 * s);
  const mainRotor = new THREE.BoxGeometry(11.6 * s, 0.06 * s, 0.42 * s);
  mainRotor.rotateY(0.42);
  mainRotor.translate(0, 3.60 * s, 0.25 * s);
  const tailRotor = new THREE.BoxGeometry(0.08 * s, 2.2 * s, 0.18 * s);
  tailRotor.translate(-0.22 * s, 3.15 * s, -7.65 * s);
  darkParts.push(windshield, mast, mainRotor, tailRotor);

  transformParts(bodyParts, cx, y, cz, rotY);
  transformParts(darkParts, cx, y, cz, rotY);
  return { bodyParts, darkParts };
}

/**
 * Builds a vintage open-top Langbiang mountain Jeep (Đà Lạt).
 */
export function createVintageJeepParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0
): { bodyParts: THREE.BufferGeometry[]; darkParts: THREE.BufferGeometry[] } {
  const bodyParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];

  const chassis = new THREE.BoxGeometry(1.68, 0.68, 3.55);
  chassis.translate(0, 0.82, 0);
  const hood = new THREE.BoxGeometry(1.42, 0.42, 1.35);
  hood.translate(0, 1.22, 1.02);
  const windshield = new THREE.BoxGeometry(1.56, 0.62, 0.08);
  windshield.rotateX(-0.18);
  windshield.translate(0, 1.68, 0.36);
  bodyParts.push(chassis, hood, windshield);

  // Roll-bar hoops & seats
  for (const rz of [-0.55, -1.45]) {
    const bar = new THREE.TorusGeometry(0.76, 0.04, 6, 12, Math.PI);
    bar.translate(0, 1.25, rz);
    darkParts.push(bar);
  }
  for (const sx of [-0.88, 0.88]) {
    for (const sz of [-1.12, 1.12]) {
      const wheel = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 10);
      wheel.rotateZ(Math.PI * 0.5);
      wheel.translate(sx, 0.38, sz);
      darkParts.push(wheel);
    }
  }
  const spare = new THREE.CylinderGeometry(0.35, 0.35, 0.22, 10);
  spare.rotateX(Math.PI * 0.5);
  spare.translate(0, 0.92, -1.86);
  darkParts.push(spare);

  transformParts(bodyParts, cx, y, cz, rotY);
  transformParts(darkParts, cx, y, cz, rotY);
  return { bodyParts, darkParts };
}

/**
 * Builds a coastal mangrove (*Cây Đước Cà Mau - Rhizophora*) with arching stilt roots
 * plunging into tidal mudflats and a dense glossy emerald canopy.
 */
export function createMangroveTreeParts(
  cx: number,
  y: number,
  cz: number,
  scale = 1.0,
  seed = 1
): { barkParts: THREE.BufferGeometry[]; leafParts: THREE.BufferGeometry[] } {
  const rand = mulberry32(seed);
  const s = scale;
  const barkParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];

  const trunkH = (4.6 + rand() * 3.4) * s;
  const rootTopY = 1.8 * s;

  // FIX CM-02: 7 branching stilt roots (*rễ nơm phân nhánh bậc 2*) + 4 upright breathing pneumatophores (*rễ thở*) in tidal mud (budget-tuned - ref 102!)
  const rootCount = 7;
  for (let i = 0; i < rootCount; i++) {
    const a = (i / rootCount) * Math.PI * 2 + rand() * 0.28;
    const reach = (1.35 + rand() * 0.95) * s;
    const ry = rootTopY * (0.50 + rand() * 0.52);
    const midX = Math.cos(a) * reach * 0.62;
    const midY = ry * 0.58;
    const midZ = Math.sin(a) * reach * 0.62;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.14 * s, ry, Math.sin(a) * 0.14 * s),
      new THREE.Vector3(midX, midY, midZ),
      new THREE.Vector3(Math.cos(a) * reach, -0.75 * s, Math.sin(a) * reach)
    ]);
    barkParts.push(new THREE.TubeGeometry(curve, 3, 0.048 * s, 3, false));
    // Secondary forked prop root branching outward from mid-arch down into mud
    if (i % 2 === 0) {
      const forkAng = a + (rand() > 0.5 ? 0.26 : -0.26);
      const forkReach = reach * 1.24;
      const forkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(midX, midY, midZ),
        new THREE.Vector3(Math.cos(forkAng) * forkReach * 0.85, midY * 0.45, Math.sin(forkAng) * forkReach * 0.85),
        new THREE.Vector3(Math.cos(forkAng) * forkReach, -0.75 * s, Math.sin(forkAng) * forkReach)
      ]);
      barkParts.push(new THREE.TubeGeometry(forkCurve, 2, 0.032 * s, 3, false));
    }
  }
  // 4 upright breathing pneumatophore spikes (*rễ thở*) emerging from mudflat around base
  for (let p = 0; p < 4; p++) {
    const pa = (p / 4) * Math.PI * 2 + rand() * 0.4;
    const pr = (0.75 + rand() * 1.65) * s;
    const ph = (0.28 + rand() * 0.26) * s;
    const spike = new THREE.CylinderGeometry(0.014 * s, 0.022 * s, ph, 3, 1, true);
    spike.translate(Math.cos(pa) * pr, ph * 0.45 - 0.08 * s, Math.sin(pa) * pr);
    barkParts.push(spike);
  }

  // Main trunk + 3 spreading upper limbs
  const trunk = new THREE.CylinderGeometry(0.11 * s, 0.18 * s, trunkH, 5, 1, true);
  trunk.translate(0, rootTopY * 0.4 + trunkH * 0.5, 0);
  barkParts.push(trunk);

  const crownY = rootTopY * 0.4 + trunkH;
  const mangPalette = ['#1d5526', '#2a6f31', '#38833a', '#16461f'];
  const upAxis = new THREE.Vector3(0, 1, 0);
  const tmpDir = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpMat = new THREE.Matrix4();
  const paintMangLeaf = (g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry => {
    const c = new THREE.Color(hex);
    const cnt = g.attributes.position.count;
    const cols = new Float32Array(cnt * 3);
    for (let vi = 0; vi < cnt; vi++) {
      cols[vi * 3] = c.r;
      cols[vi * 3 + 1] = c.g;
      cols[vi * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  };
  const addMangSpray = (sx: number, sy: number, sz: number, szM: number, hex: string): void => {
    for (let k = 0; k < 2; k++) {
      const card = new THREE.PlaneGeometry(szM, szM * 0.84);
      card.rotateX((rand() - 0.5) * 0.36);
      card.rotateY(k * Math.PI * 0.5 + rand() * 0.8);
      card.translate(sx, sy, sz);
      leafParts.push(paintMangLeaf(card, hex));
    }
  };
  // 4 quaternion-aligned spreading mangrove boughs + botanical leafAtlas emerald sprays (replaces chunky rock-blob canopies!)
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + rand() * 0.6;
    const rOut = (1.35 + rand() * 0.85) * s;
    const bStartY = crownY - 0.85 * s;
    const bEndX = Math.cos(a) * rOut;
    const bEndY = crownY + (0.25 + rand() * 0.55) * s;
    const bEndZ = Math.sin(a) * rOut;
    tmpDir.set(bEndX, bEndY - bStartY, bEndZ);
    const bLen = tmpDir.length();
    tmpDir.normalize();
    tmpQuat.setFromUnitVectors(upAxis, tmpDir);
    const bough = new THREE.CylinderGeometry(0.04 * s, 0.08 * s, bLen, 4);
    tmpMat.compose(
      new THREE.Vector3(bEndX * 0.5, (bStartY + bEndY) * 0.5, bEndZ * 0.5),
      tmpQuat,
      new THREE.Vector3(1, 1, 1)
    );
    bough.applyMatrix4(tmpMat);
    barkParts.push(bough);
    const colHex = mangPalette[Math.floor(rand() * mangPalette.length)];
    addMangSpray(bEndX, bEndY + 0.35 * s, bEndZ, (2.6 + rand() * 0.9) * s, colHex);
  }
  addMangSpray(0, crownY + 1.05 * s, 0, (3.2 + rand() * 0.7) * s, mangPalette[Math.floor(rand() * mangPalette.length)]);

  transformParts(barkParts, cx, y, cz, 0);
  transformParts(leafParts, cx, y, cz, 0);
  return { barkParts, leafParts };
}

/**
 * Builds a highland Đà Lạt 3-needle umbrella pine (*Thông Ba Lá - Pinus kesiya*)
 * with tall slender trunk and spreading flat umbrella canopy clusters instead of Christmas-tree cones.
 */
export function createUmbrellaPineParts(
  cx: number,
  y: number,
  cz: number,
  height = 16.0,
  seed = 1
): { barkParts: THREE.BufferGeometry[]; leafParts: THREE.BufferGeometry[] } {
  const rand = mulberry32(seed);
  const barkParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];

  const trunk = new THREE.CylinderGeometry(0.16, 0.36, height * 0.92, 7);
  trunk.translate(0, height * 0.44, 0);
  barkParts.push(trunk);

  // 4-5 high lateral branches with broad flattened umbrella foliage pads
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand() * 0.5;
    const bh = height * (0.68 + i * 0.065);
    const reach = 1.9 + rand() * 1.4;
    const limb = new THREE.CylinderGeometry(0.06, 0.11, reach, 5);
    limb.rotateZ(-1.15);
    limb.rotateY(a);
    limb.translate(Math.cos(a) * reach * 0.45, bh, Math.sin(a) * reach * 0.45);
    barkParts.push(limb);

    const pad = createSculptedRockGeometry(seed + i * 23, 2.3 + rand() * 0.7, 0.78 + rand() * 0.25, 2.2 + rand() * 0.7, 1);
    pad.translate(Math.cos(a) * reach * 0.85, bh + 0.55, Math.sin(a) * reach * 0.85);
    leafParts.push(pad);
  }
  const crown = createSculptedRockGeometry(seed + 131, 3.1, 1.05, 3.0, 1);
  crown.translate(0, height * 0.96, 0);
  leafParts.push(crown);

  transformParts(barkParts, cx, y, cz, 0);
  transformParts(leafParts, cx, y, cz, 0);
  return { barkParts, leafParts };
}

/**
 * Builds a monumental 32-petal sculpted multi-whorl pink lotus bloom (for Đại Liên Hoa Đài).
 */
export function createMonumentalLotusParts(
  cx: number,
  y: number,
  cz: number,
  scale = 1.0
): { petalParts: THREE.BufferGeometry[]; coreParts: THREE.BufferGeometry[] } {
  const s = scale;
  const petalParts: THREE.BufferGeometry[] = [];
  const coreParts: THREE.BufferGeometry[] = [];

  // 3 concentric whorls (12 outer + 12 mid + 8 inner = 32 sculpted pointed lotus petals)
  const whorls = [
    { count: 12, tilt: 1.08, rOff: 1.35 * s, yOff: 0.45 * s, w: 0.92 * s, h: 2.85 * s, phase: 0 },
    { count: 12, tilt: 0.68, rOff: 0.98 * s, yOff: 0.85 * s, w: 0.78 * s, h: 2.55 * s, phase: Math.PI / 12 },
    { count: 8, tilt: 0.34, rOff: 0.58 * s, yOff: 1.20 * s, w: 0.62 * s, h: 2.15 * s, phase: Math.PI / 8 }
  ];

  for (const wh of whorls) {
    for (let i = 0; i < wh.count; i++) {
      const a = wh.phase + (i / wh.count) * Math.PI * 2;
      // Pointed cupped lotus petal (8x6 segments for smooth monumental 10m scale within budget)
      const petal = new THREE.SphereGeometry(1.0, 8, 6);
      const pos = petal.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        let vx = pos.getX(v);
        const vy = pos.getY(v);
        let vz = pos.getZ(v);
        // Taper tip to a graceful lotus point when vy > 0
        const tipTaper = vy > 0 ? 1.0 - 0.68 * Math.pow(vy, 1.5) : 1.0;
        const cup = -0.22 * (1.0 - vx * vx);
        vx *= wh.w * tipTaper;
        vz = vz * 0.22 * wh.w + cup * wh.w;
        pos.setXYZ(v, vx, (vy + 1.0) * 0.5 * wh.h, vz);
      }
      petal.computeVertexNormals();
      petal.rotateX(wh.tilt);
      petal.rotateY(a);
      petal.translate(Math.sin(a) * wh.rOff, wh.yOff, Math.cos(a) * wh.rOff);
      petalParts.push(petal);
    }
  }

  // FIX HV02-5: Sculpted flat lotus receptacle (*gương sen*) with 7 recessed seed sockets & 24 delicate anther-tipped golden stamens (ref 45 & 05!)
  const pod = new THREE.CylinderGeometry(0.98 * s, 0.44 * s, 0.90 * s, 14);
  pod.translate(0, 1.32 * s, 0);
  coreParts.push(pod);
  const podRim = new THREE.TorusGeometry(0.95 * s, 0.065 * s, 5, 16);
  podRim.rotateX(Math.PI * 0.5);
  podRim.translate(0, 1.77 * s, 0);
  coreParts.push(podRim);
  const centerSeed = new THREE.SphereGeometry(0.14 * s, 6, 4);
  centerSeed.scale(1.0, 0.55, 1.0);
  centerSeed.translate(0, 1.79 * s, 0);
  coreParts.push(centerSeed);
  for (let sd = 0; sd < 6; sd++) {
    const sa = (sd / 6) * Math.PI * 2;
    const seed = new THREE.SphereGeometry(0.13 * s, 6, 4);
    seed.scale(1.0, 0.55, 1.0);
    seed.translate(Math.sin(sa) * 0.46 * s, 1.78 * s, Math.cos(sa) * 0.46 * s);
    coreParts.push(seed);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const tilt = 0.24 + (i % 2) * 0.14;
    const st = new THREE.CylinderGeometry(0.018 * s, 0.014 * s, 0.88 * s, 4);
    st.rotateX(tilt);
    st.rotateY(a);
    st.translate(Math.sin(a) * 0.94 * s, 1.62 * s, Math.cos(a) * 0.94 * s);
    const anther = new THREE.SphereGeometry(0.055 * s, 5, 4);
    anther.translate(
      Math.sin(a) * (0.94 + Math.sin(tilt) * 0.44) * s,
      (1.62 + Math.cos(tilt) * 0.44) * s,
      Math.cos(a) * (0.94 + Math.sin(tilt) * 0.44) * s
    );
    coreParts.push(st, anther);
  }

  transformParts(petalParts, cx, y, cz, 0);
  transformParts(coreParts, cx, y, cz, 0);
  return { petalParts, coreParts };
}

/**
 * Builds Chùa Một Cột's authentic square orthogonal dark-ironwood cantilever truss
 * (*Hệ vì kèo trực giao 8 thanh chống chéo + cột treo đứng + dầm gánh vuông* - ref `50_he_vi_keo_chua_mot_cot.jpg`).
 */
export function createOrthogonalOnePillarTrussParts(
  cx: number,
  y: number,
  cz: number,
  span = 3.6,
  rise = 1.55
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const half = span * 0.5;
  const clampOff = 0.62; // Clamps both sides of the Ø1.24m smooth stone pillar in a `#` grid (ref 50)

  // 1. Two parallel pairs of heavy ironwood main collar beams clamping the stone pillar (`#` shape) at lower & upper levels
  for (const hOff of [rise * 0.42, rise]) {
    for (const side of [-1, 1]) {
      const bX = new THREE.BoxGeometry(span + 0.45, 0.22, 0.22);
      bX.translate(0, hOff, side * clampOff);
      const bZ = new THREE.BoxGeometry(0.22, 0.22, span + 0.45);
      bZ.translate(side * clampOff, hOff, 0);
      parts.push(bX, bZ);
    }
  }

  // 2. Outer perimeter floor ring girders supporting the Liên Hoa Đài balcony
  for (const side of [-1, 1]) {
    const gX = new THREE.BoxGeometry(span + 0.35, 0.20, 0.20);
    gX.translate(0, rise, side * half);
    const gZ = new THREE.BoxGeometry(0.20, 0.20, span + 0.35);
    gZ.translate(side * half, rise, 0);
    parts.push(gX, gZ);
  }

  // 3. FIX CMC-01: 8 Orthogonal Diagonal Struts arranged in 4 PARALLEL PAIRS at ±0.62m (NO 45° diagonals!)
  //    plus 8 full-height vertical hanging posts (*cột lửng*) connecting the deck down to the lower `#` beams!
  const strutLen = Math.hypot(half - clampOff * 0.65, rise * 0.88);
  const strutPitch = Math.atan2(half - clampOff * 0.65, rise * 0.88);
  for (const dir of [-1, 1]) {
    for (const pairOff of [-clampOff, clampOff]) {
      // Pair along X (sloping in X-Y plane, offset at z = ±0.62m)
      const sX = new THREE.BoxGeometry(0.18, strutLen, 0.18);
      sX.rotateZ(-dir * strutPitch);
      sX.translate(dir * (clampOff * 0.45 + half * 0.45), rise * 0.48, pairOff);
      parts.push(sX);

      // Pair along Z (sloping in Z-Y plane, offset at x = ±0.62m)
      const sZ = new THREE.BoxGeometry(0.18, strutLen, 0.18);
      sZ.rotateX(dir * strutPitch);
      sZ.translate(pairOff, rise * 0.48, dir * (clampOff * 0.45 + half * 0.45));
      parts.push(sZ);

      // Full-height vertical hanging drop-posts (*cột lửng*) connecting upper floor beam solidly down to lower `#` beam
      const dropH = rise * 0.68;
      const dX = new THREE.BoxGeometry(0.15, dropH, 0.15);
      dX.translate(dir * (half - 0.18), rise - dropH * 0.5, pairOff);
      const dZ = new THREE.BoxGeometry(0.15, dropH, 0.15);
      dZ.translate(pairOff, rise - dropH * 0.5, dir * (half - 0.18));
      parts.push(dX, dZ);
    }
  }
  return transformParts(parts, cx, y, cz, 0);
}

/**
 * Builds an angular-turret historical tank (M24 Chaffee at Điện Biên Phủ or M41 Walker Bulldog at Củ Chi)
 * distinct from the cast-dome T-54B/Type-59 tanks at Dinh Độc Lập.
 */
export function createAngularTankParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  scale = 1.0,
  damagedTilt = 0.08
): { armorParts: THREE.BufferGeometry[]; darkParts: THREE.BufferGeometry[] } {
  const s = scale;
  const armorParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];

  const hull = new THREE.BoxGeometry(2.75 * s, 0.92 * s, 4.95 * s);
  hull.translate(0, 1.02 * s, 0);
  const glacis = new THREE.BoxGeometry(2.70 * s, 0.68 * s, 1.05 * s);
  glacis.rotateX(0.62);
  glacis.translate(0, 1.00 * s, 2.52 * s);
  armorParts.push(hull, glacis);

  for (const sx of [-1, 1]) {
    const track = new THREE.BoxGeometry(0.48 * s, 0.82 * s, 5.15 * s);
    track.translate(sx * 1.32 * s, 0.48 * s, 0);
    darkParts.push(track);
    for (let w = 0; w < 5; w++) {
      const wheel = new THREE.CylinderGeometry(0.34 * s, 0.34 * s, 0.54 * s, 9);
      wheel.rotateZ(Math.PI * 0.5);
      wheel.translate(sx * 1.32 * s, 0.40 * s, -1.9 * s + w * 0.95 * s);
      darkParts.push(wheel);
    }
  }

  // Welded angular slab turret (M24/M41) + shorter 75/76mm gun
  const turret = new THREE.CylinderGeometry(0.95 * s, 1.24 * s, 0.76 * s, 6);
  turret.rotateY(Math.PI / 6);
  turret.translate(0, 1.82 * s, 0.18 * s);
  const bustle = new THREE.BoxGeometry(1.52 * s, 0.56 * s, 0.96 * s);
  bustle.translate(0, 1.84 * s, -0.82 * s);
  const barrel = new THREE.CylinderGeometry(0.075 * s, 0.095 * s, 3.65 * s, 8);
  barrel.rotateX(Math.PI * 0.5 + damagedTilt);
  barrel.translate(0, 1.86 * s - damagedTilt * 1.2 * s, 2.95 * s);
  armorParts.push(turret, bustle, barrel);

  transformParts(armorParts, cx, y, cz, rotY);
  transformParts(darkParts, cx, y, cz, rotY);
  return { armorParts, darkParts };
}

/**
 * Builds an authentic Langbiang Đà Lạt UAZ-469 soft-top mountain jeep
 * with front brush-guard bullbar, recessed round headlights, and black canvas canopy (ref `88_thung_lung_tinh_yeu_langbiang.jpg`).
 */
export function createUAZ469JeepParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0
): {
  bodyParts: THREE.BufferGeometry[];
  darkParts: THREE.BufferGeometry[];
  lightParts: THREE.BufferGeometry[];
} {
  const bodyParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const lightParts: THREE.BufferGeometry[] = [];

  // Lower body tub + stepped hood + front wheel fenders
  const tub = new THREE.BoxGeometry(1.78, 0.72, 3.92);
  tub.translate(0, 0.86, 0);
  const hood = new THREE.BoxGeometry(1.44, 0.44, 1.38);
  hood.translate(0, 1.30, 1.22);
  const grille = new THREE.BoxGeometry(1.56, 0.52, 0.14);
  grille.translate(0, 1.12, 1.94);
  const windFrame = new THREE.BoxGeometry(1.68, 0.62, 0.10);
  windFrame.rotateX(-0.18);
  windFrame.translate(0, 1.78, 0.48);
  bodyParts.push(tub, hood, grille, windFrame);

  // Black canvas soft-top canopy + roof bars + front tubular bullbar
  const canopy = new THREE.BoxGeometry(1.66, 0.82, 2.38);
  canopy.translate(0, 1.86, -0.78);
  const roofCap = new THREE.BoxGeometry(1.54, 0.16, 2.32);
  roofCap.translate(0, 2.30, -0.78);
  const bullH1 = new THREE.CylinderGeometry(0.032, 0.032, 1.66, 6);
  bullH1.rotateZ(Math.PI * 0.5);
  bullH1.translate(0, 1.32, 2.12);
  const bullH2 = new THREE.CylinderGeometry(0.032, 0.032, 1.66, 6);
  bullH2.rotateZ(Math.PI * 0.5);
  bullH2.translate(0, 0.78, 2.12);
  darkParts.push(canopy, roofCap, bullH1, bullH2);
  for (const sx of [-0.76, -0.32, 0.32, 0.76]) {
    const bv = new THREE.CylinderGeometry(0.028, 0.028, 0.62, 6);
    bv.translate(sx, 1.05, 2.12);
    darkParts.push(bv);
  }
  for (const sx of [-0.90, 0.90]) {
    for (const sz of [-1.22, 1.22]) {
      const wheel = new THREE.CylinderGeometry(0.41, 0.41, 0.28, 12);
      wheel.rotateZ(Math.PI * 0.5);
      wheel.translate(sx, 0.41, sz);
      darkParts.push(wheel);
    }
  }
  const spare = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 10);
  spare.rotateX(Math.PI * 0.5);
  spare.translate(0, 0.98, -2.06);
  darkParts.push(spare);

  // Twin recessed round headlights
  for (const sx of [-0.56, 0.56]) {
    const lamp = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10);
    lamp.rotateX(Math.PI * 0.5);
    lamp.translate(sx, 1.14, 2.02);
    lightParts.push(lamp);
  }

  transformParts(bodyParts, cx, y, cz, rotY);
  transformParts(darkParts, cx, y, cz, rotY);
  transformParts(lightParts, cx, y, cz, rotY);
  return { bodyParts, darkParts, lightParts };
}

/**
 * Builds angular cubist Tây Nguyên *Tượng Nhà Mồ* folk funerary woodcarvings
 * (seated mourner resting chin on hands, standing couple, serrated totem - ref `90_tuong_nha_mo_tay_nguyen.jpg`).
 */
export function createNhaMoFolkStatueParts(
  cx: number,
  y: number,
  cz: number,
  rotY = 0,
  variant: 0 | 1 | 2 = 0
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  // Tapered rough-hewn wooden palisade pedestal rooted solidly into the ground (y = -0.22 .. 1.06)
  const post = new THREE.CylinderGeometry(0.135, 0.175, 1.28, 7);
  post.translate(0, 0.42, 0);
  const collarNotch = new THREE.CylinderGeometry(0.155, 0.145, 0.08, 7);
  collarNotch.translate(0, 1.04, 0);
  parts.push(post, collarNotch);

  if (variant === 0) {
    // Classic seated mourner (*Tượng người ôm mặt khóc*) with adze-chiseled brow/nose & chin-rest pose
    const seat = new THREE.CylinderGeometry(0.15, 0.16, 0.22, 6);
    seat.scale(1.12, 1.0, 1.05);
    seat.translate(0, 1.15, -0.02);
    const torso = new THREE.CylinderGeometry(0.14, 0.115, 0.46, 6);
    torso.scale(1.15, 1.0, 0.78);
    torso.rotateX(0.14);
    torso.translate(0, 1.44, -0.04);
    const head = new THREE.CylinderGeometry(0.115, 0.105, 0.28, 6);
    head.scale(1.0, 1.0, 1.08);
    head.translate(0, 1.80, 0.02);
    const crownCap = new THREE.ConeGeometry(0.115, 0.09, 6);
    crownCap.translate(0, 1.98, 0.02);
    const brow = new THREE.BoxGeometry(0.22, 0.055, 0.075);
    brow.rotateX(-0.18);
    brow.translate(0, 1.88, 0.12);
    const nose = new THREE.ConeGeometry(0.032, 0.11, 4);
    nose.rotateX(0.28);
    nose.translate(0, 1.79, 0.135);
    parts.push(seat, torso, head, crownCap, brow, nose);
    for (const sx of [-1, 1]) {
      const knee = new THREE.CylinderGeometry(0.048, 0.055, 0.28, 5);
      knee.rotateX(-0.22);
      knee.translate(sx * 0.105, 1.24, 0.12);
      const upperArm = new THREE.CylinderGeometry(0.036, 0.042, 0.26, 5);
      upperArm.rotateX(0.42);
      upperArm.translate(sx * 0.125, 1.48, 0.05);
      const foreArm = new THREE.CylinderGeometry(0.032, 0.038, 0.26, 5);
      foreArm.rotateX(-0.24);
      foreArm.rotateZ(-sx * 0.22);
      foreArm.translate(sx * 0.095, 1.56, 0.12);
      parts.push(knee, upperArm, foreArm);
    }
  } else if (variant === 1) {
    // Standing ancestral guardian holding traditional Tây Nguyên hand-drum (*Tượng ôm trống H'gơr*)
    for (const sx of [-1, 1]) {
      const leg = new THREE.CylinderGeometry(0.052, 0.058, 0.38, 5);
      leg.translate(sx * 0.075, 1.24, 0);
      parts.push(leg);
    }
    const torso = new THREE.CylinderGeometry(0.15, 0.12, 0.46, 6);
    torso.scale(1.15, 1.0, 0.78);
    torso.translate(0, 1.62, 0);
    const head = new THREE.CylinderGeometry(0.108, 0.098, 0.26, 6);
    head.translate(0, 1.98, 0.01);
    const brow = new THREE.BoxGeometry(0.20, 0.05, 0.065);
    brow.translate(0, 2.05, 0.10);
    const nose = new THREE.ConeGeometry(0.028, 0.095, 4);
    nose.rotateX(0.26);
    nose.translate(0, 1.97, 0.115);
    const topknot = new THREE.SphereGeometry(0.055, 5, 4);
    topknot.translate(0, 2.14, -0.01);
    // Ceremonial waist drum (*trống H'gơr*) cradled by bent arms
    const drum = new THREE.CylinderGeometry(0.085, 0.085, 0.22, 7);
    drum.rotateZ(Math.PI * 0.5);
    drum.translate(0, 1.56, 0.16);
    parts.push(torso, head, brow, nose, topknot, drum);
    for (const sx of [-1, 1]) {
      const arm = new THREE.CylinderGeometry(0.036, 0.042, 0.34, 5);
      arm.rotateX(0.65);
      arm.rotateZ(sx * 0.35);
      arm.translate(sx * 0.13, 1.64, 0.09);
      parts.push(arm);
    }
  } else {
    // Carved Tây Nguyên funerary totem (*Tượng chim / kỳ đà nhà mồ*) with dorsal spines & hornbill finial
    const shaft = new THREE.CylinderGeometry(0.095, 0.135, 0.94, 6);
    shaft.scale(0.88, 1.0, 1.15);
    shaft.rotateX(0.12);
    shaft.translate(0, 1.50, 0);
    parts.push(shaft);
    for (let k = 0; k < 5; k++) {
      const tooth = new THREE.ConeGeometry(0.052, 0.13, 4);
      tooth.rotateX(Math.PI * 0.5);
      tooth.translate(0, 1.18 + k * 0.16, 0.135);
      parts.push(tooth);
    }
    const birdHead = new THREE.SphereGeometry(0.105, 6, 5);
    birdHead.translate(0, 2.02, 0.05);
    const beak = new THREE.ConeGeometry(0.052, 0.26, 4);
    beak.rotateX(Math.PI * 0.45);
    beak.translate(0, 2.02, 0.21);
    parts.push(birdHead, beak);
  }
  return transformParts(parts, cx, y, cz, rotY);
}

// ============================================================================
// Smooth Parallel-Transport Tapered Tube, Seamless Sculpted Dragon & Ancient Banyan Builders
// ============================================================================

/**
 * Sweeps a twist-free parallel-transport (Bishop) frame along any 3D curve to produce
 * a 100% seamless, variable-radius, optionally profiled mesh with closed tapered tips.
 * Eliminates all Frenet-frame twist flips and segmented cylinder seams.
 */
export function createSmoothTaperedTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusFn: (t: number) => number,
  profileScaleFn?: (t: number, theta: number) => number
): THREE.BufferGeometry {
  const segs = Math.max(2, Math.floor(tubularSegments));
  const radSegs = Math.max(3, Math.floor(radialSegments));
  const pts = curve.getSpacedPoints(segs);
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(segs, i + 1)];
    const tan = new THREE.Vector3().subVectors(next, prev);
    if (tan.lengthSq() < 1e-10) {
      tan.set(0, 1, 0);
    } else {
      tan.normalize();
    }
    tangents.push(tan);
  }

  // Twist-free Bishop parallel transport frame initialized with world-up reference
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const refUp = Math.abs(tangents[0].y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const b0 = new THREE.Vector3().crossVectors(tangents[0], refUp).normalize();
  const n0 = new THREE.Vector3().crossVectors(b0, tangents[0]).normalize();
  normals.push(n0);
  binormals.push(b0);

  const rotAxis = new THREE.Vector3();
  const stepQuat = new THREE.Quaternion();
  for (let i = 1; i <= segs; i++) {
    const prevT = tangents[i - 1];
    const curT = tangents[i];
    const prevN = normals[i - 1].clone();
    const dot = THREE.MathUtils.clamp(prevT.dot(curT), -1, 1);
    if (dot < 0.99999) {
      rotAxis.crossVectors(prevT, curT);
      if (rotAxis.lengthSq() > 1e-10) {
        rotAxis.normalize();
        stepQuat.setFromAxisAngle(rotAxis, Math.acos(dot));
        prevN.applyQuaternion(stepQuat);
      }
    }
    // Re-orthogonalize against curT
    prevN.addScaledVector(curT, -prevN.dot(curT));
    if (prevN.lengthSq() < 1e-10) {
      prevN.set(0, 1, 0).addScaledVector(curT, -curT.y);
    }
    prevN.normalize();
    const curB = new THREE.Vector3().crossVectors(curT, prevN).normalize();
    normals.push(prevN);
    binormals.push(curB);
  }

  const ringCols = radSegs + 1;
  const ringVerts = (segs + 1) * ringCols;
  const positions = new Float32Array((ringVerts + 2) * 3);
  const uvs = new Float32Array((ringVerts + 2) * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = pts[i];
    const N = normals[i];
    const B = binormals[i];
    const baseR = Math.max(0.002, radiusFn(t));

    for (let j = 0; j <= radSegs; j++) {
      const vFrac = j / radSegs;
      const theta = vFrac * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const prof = profileScaleFn ? profileScaleFn(t, theta) : 1.0;
      const r = baseR * prof;

      const vx = center.x + (B.x * cosT + N.x * sinT) * r;
      const vy = center.y + (B.y * cosT + N.y * sinT) * r;
      const vz = center.z + (B.z * cosT + N.z * sinT) * r;

      const idx = i * ringCols + j;
      positions[idx * 3] = vx;
      positions[idx * 3 + 1] = vy;
      positions[idx * 3 + 2] = vz;
      uvs[idx * 2] = t;
      uvs[idx * 2 + 1] = vFrac;
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * ringCols + j;
      const b = (i + 1) * ringCols + j;
      const c = (i + 1) * ringCols + (j + 1);
      const d = i * ringCols + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  // Closed end caps so tapered ends never show hollow tubes
  const startCapIdx = ringVerts;
  const endCapIdx = ringVerts + 1;
  positions[startCapIdx * 3] = pts[0].x;
  positions[startCapIdx * 3 + 1] = pts[0].y;
  positions[startCapIdx * 3 + 2] = pts[0].z;
  uvs[startCapIdx * 2] = 0;
  uvs[startCapIdx * 2 + 1] = 0.5;

  positions[endCapIdx * 3] = pts[segs].x;
  positions[endCapIdx * 3 + 1] = pts[segs].y;
  positions[endCapIdx * 3 + 2] = pts[segs].z;
  uvs[endCapIdx * 2] = 1;
  uvs[endCapIdx * 2 + 1] = 0.5;

  for (let j = 0; j < radSegs; j++) {
    indices.push(startCapIdx, j, j + 1);
    const lastRing = segs * ringCols;
    indices.push(endCapIdx, lastRing + j + 1, lastRing + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a seamless, organic, continuously undulating Vietnamese Imperial Dragon
 * (body tapering smoothly from neck -> chest -> waist -> whip tail with integrated flowing dorsal ridge,
 * plus sculpted lofted head, open jaws, antlers, whiskers, cloud mane & 4 curved clawed legs).
 */
export function createSmoothDragonParts(
  curve: THREE.CatmullRomCurve3,
  opts: {
    baseRadius: number;
    tubularSegments?: number;
    radialSegments?: number;
    headAt?: 'start' | 'end' | 'none';
    includeLegs?: boolean;
    dorsalCrestHeight?: number;
    crestWaveCount?: number;
  }
): {
  bodyParts: THREE.BufferGeometry[];
  accentParts: THREE.BufferGeometry[];
  maneParts: THREE.BufferGeometry[];
  eyePositions: THREE.Vector3[];
  headOrigin?: THREE.Vector3;
  headForward?: THREE.Vector3;
} {
  const baseR = opts.baseRadius;
  const segs = opts.tubularSegments ?? 72;
  const radSegs = opts.radialSegments ?? 12;
  const headAt = opts.headAt ?? 'end';
  const crestH = opts.dorsalCrestHeight ?? 0.44;
  const crestWaves = opts.crestWaveCount ?? 22;

  const bodyParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];
  const maneParts: THREE.BufferGeometry[] = [];
  const eyePositions: THREE.Vector3[] = [];

  // Re-orient parametric u so u=0 is always near the head and u=1 is always the whip tail tip
  const toHeadParam = (t: number) => (headAt === 'end' ? 1.0 - t : t);

  // 1. Continuous anatomical tapered body with integrated undulating dorsal spine crest & soft ventral keel
  const bodyGeo = createSmoothTaperedTubeGeometry(
    curve,
    segs,
    radSegs,
    (t) => {
      const u = toHeadParam(t);
      const neckEase = THREE.MathUtils.smoothstep(u, 0.0, 0.10);
      const chestSwell = 0.84 + 0.24 * Math.sin(Math.min(1, u * 2.1) * Math.PI * 0.5) * neckEase;
      const tailTaper = 1.0 - 0.90 * Math.pow(u, 1.65);
      // Very subtle organic breathing/scale-rib modulation (smooth, NOT blocky rings!)
      const rib = 1.0 + 0.025 * Math.sin(u * Math.PI * 36.0);
      return Math.max(baseR * 0.07, baseR * chestSwell * tailTaper * rib);
    },
    (t, theta) => {
      const u = toHeadParam(t);
      const sinT = Math.sin(theta);
      // Integrated smooth dorsal flame-ridge crest rising along top spine
      const topRidge = Math.pow(Math.max(0, sinT), 6.0);
      const waveCrest = 0.55 + 0.45 * Math.sin(u * Math.PI * crestWaves * 2.0);
      const dorsalBoost = topRidge * crestH * waveCrest * (1.0 - u * 0.65);
      // 2D Tactile overlapping diamond-scale relief & segmented ventral belly plates (0 extra triangles!)
      const scaleDiamond = 0.022 * Math.sin(u * Math.PI * 56.0) * Math.cos(theta * 6.0);
      const bellyPlates = sinT < -0.25 ? 0.028 * Math.sin(u * Math.PI * 44.0) : 0.0;
      const bellyFlat = Math.pow(Math.max(0, -sinT), 3.0) * -0.10;
      return 1.0 + dorsalBoost + scaleDiamond + bellyPlates + bellyFlat;
    }
  );
  bodyParts.push(bodyGeo);

  // Flowing continuous gilded dorsal ribbon ridge smoothly hugging the dragon's spine
  const crestPts: THREE.Vector3[] = [];
  const crestSamples = Math.min(48, Math.max(18, Math.floor(segs * 0.65)));
  for (let i = 1; i < crestSamples; i++) {
    const t = i / crestSamples;
    const u = toHeadParam(t);
    const p = curve.getPoint(t);
    const localR = baseR * (1.0 - 0.85 * Math.pow(u, 1.6));
    const wave = Math.sin(u * Math.PI * crestWaves * 2.0) * 0.22 * localR;
    crestPts.push(new THREE.Vector3(p.x, p.y + localR * (1.08 + crestH * 0.65) + wave, p.z));
  }
  if (crestPts.length >= 4) {
    const crestCurve = new THREE.CatmullRomCurve3(crestPts);
    accentParts.push(
      createSmoothTaperedTubeGeometry(
        crestCurve,
        crestSamples,
        6,
        (t) => {
          const u = toHeadParam(t);
          return Math.max(baseR * 0.04, baseR * 0.18 * (1.0 - u * 0.78) * (0.72 + 0.28 * Math.sin(u * Math.PI * crestWaves * 2.0)));
        }
      )
    );
  }

  // Multi-Plume Cloud-Flame Tail Fan (*Đuôi Rồng Xòe Vân Mây*) fanning out gracefully from the whip tail tip
  const tTail = headAt === 'end' ? 0.0 : 1.0;
  const tailOrigin = curve.getPoint(tTail);
  const tailTan = curve.getTangent(tTail).normalize();
  const tailBack = headAt === 'end' ? tailTan.clone().negate() : tailTan.clone();
  const tailRight = new THREE.Vector3().crossVectors(tailBack, new THREE.Vector3(0, 1, 0));
  if (tailRight.lengthSq() < 1e-4) tailRight.set(1, 0, 0);
  tailRight.normalize();
  for (let f = -1; f <= 1; f++) {
    const plumeMid = tailOrigin
      .clone()
      .addScaledVector(tailBack, baseR * 1.15)
      .addScaledVector(tailRight, f * baseR * 0.55)
      .add(new THREE.Vector3(0, baseR * (0.35 + Math.abs(f) * 0.18), 0));
    const plumeTip = tailOrigin
      .clone()
      .addScaledVector(tailBack, baseR * 2.35)
      .addScaledVector(tailRight, f * baseR * 1.05)
      .add(new THREE.Vector3(0, baseR * (0.85 - Math.abs(f) * 0.22), 0));
    accentParts.push(
      createSmoothTaperedTubeGeometry(
        new THREE.CatmullRomCurve3([tailOrigin.clone(), plumeMid, plumeTip]),
        5,
        4,
        (t) => baseR * (0.20 * (1.0 - t * 0.85))
      )
    );
  }

  // 2. Four continuous curved muscular legs with elbow cloud-flame spurs, tapered forearms & 4 curved talons
  if (opts.includeLegs) {
    const legSpecs: Array<[number, number]> = [
      [0.24, -1],
      [0.38, 1],
      [0.64, -1],
      [0.76, 1]
    ];
    for (const [uPos, side] of legSpecs) {
      const t = headAt === 'end' ? 1.0 - uPos : uPos;
      const pt = curve.getPoint(THREE.MathUtils.clamp(t, 0.08, 0.92));
      const tan = curve.getTangent(THREE.MathUtils.clamp(t, 0.08, 0.92)).normalize();
      const fwd = headAt === 'end' ? tan.clone() : tan.clone().negate();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
      if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
      right.normalize();

      const shoulder = pt.clone().addScaledVector(right, side * baseR * 0.72).add(new THREE.Vector3(0, -baseR * 0.25, 0));
      const elbow = shoulder
        .clone()
        .addScaledVector(right, side * baseR * 1.45)
        .addScaledVector(fwd, baseR * 0.45)
        .add(new THREE.Vector3(0, -baseR * 0.95, 0));
      const wrist = elbow
        .clone()
        .addScaledVector(right, side * baseR * 0.65)
        .addScaledVector(fwd, baseR * 1.15)
        .add(new THREE.Vector3(0, -baseR * 1.05, 0));

      const legCurve = new THREE.CatmullRomCurve3([shoulder, elbow, wrist]);
      bodyParts.push(
        createSmoothTaperedTubeGeometry(legCurve, 12, 7, (lt) => baseR * (0.42 - lt * 0.16))
      );

      // Swept S-curved Elbow Cloud-Flame Spur (*Lông khuỷu chân rồng xoắn mây*)
      const spurMid = elbow
        .clone()
        .addScaledVector(fwd, -baseR * 0.85)
        .addScaledVector(right, side * baseR * 0.45)
        .add(new THREE.Vector3(0, baseR * 0.42, 0));
      const spurTip = elbow
        .clone()
        .addScaledVector(fwd, -baseR * 1.75)
        .addScaledVector(right, side * baseR * 0.22)
        .add(new THREE.Vector3(0, baseR * 0.78, 0));
      maneParts.push(
        createSmoothTaperedTubeGeometry(
          new THREE.CatmullRomCurve3([elbow.clone(), spurMid, spurTip]),
          5,
          4,
          (st) => baseR * 0.16 * (1.0 - st * 0.82)
        )
      );

      // Sculpted Shoulder / Hip Cloud-Scroll Armor Rosette (*Vân mây xoắn bả vai & hông rồng*)
      const shoulderScroll = new THREE.TorusGeometry(baseR * 0.34, baseR * 0.065, 5, 10, Math.PI * 1.45);
      shoulderScroll.rotateY(side * Math.PI * 0.42);
      shoulderScroll.translate(shoulder.x, shoulder.y + baseR * 0.12, shoulder.z);
      const shoulderBoss = new THREE.SphereGeometry(baseR * 0.13, 6, 4);
      shoulderBoss.translate(shoulder.x + right.x * side * baseR * 0.08, shoulder.y + baseR * 0.12, shoulder.z + right.z * side * baseR * 0.08);
      accentParts.push(shoulderScroll, shoulderBoss);

      // 3 forward curved golden talons + 1 rear opposing dewclaw talon fanning out from each wrist
      for (let c = -1; c <= 1; c++) {
        const clawDir = fwd
          .clone()
          .addScaledVector(right, c * 0.42 + side * 0.15)
          .normalize();
        const clawMid = wrist.clone().addScaledVector(clawDir, baseR * 0.45).add(new THREE.Vector3(0, -baseR * 0.18, 0));
        const clawTip = wrist.clone().addScaledVector(clawDir, baseR * 0.85).add(new THREE.Vector3(0, -baseR * 0.48, 0));
        accentParts.push(
          createSmoothTaperedTubeGeometry(
            new THREE.CatmullRomCurve3([wrist.clone(), clawMid, clawTip]),
            6,
            5,
            (ct) => baseR * 0.12 * (1.0 - ct * 0.82)
          )
        );
      }
      const dewMid = wrist.clone().addScaledVector(fwd, -baseR * 0.36).add(new THREE.Vector3(0, -baseR * 0.10, 0));
      const dewTip = wrist.clone().addScaledVector(fwd, -baseR * 0.64).add(new THREE.Vector3(0, -baseR * 0.32, 0));
      accentParts.push(
        createSmoothTaperedTubeGeometry(
          new THREE.CatmullRomCurve3([wrist.clone(), dewMid, dewTip]),
          4,
          4,
          (ct) => baseR * 0.095 * (1.0 - ct * 0.80)
        )
      );
    }
  }

  // 3. Sculpted Continuous Lofted Dragon Head, Open Jaws, Curved Antlers, Whiskers & Silk Cloud Mane
  let headOrigin: THREE.Vector3 | undefined;
  let headForward: THREE.Vector3 | undefined;
  if (headAt !== 'none') {
    const tHead = headAt === 'end' ? 1.0 : 0.0;
    const pHead = curve.getPoint(tHead);
    const rawTan = curve.getTangent(tHead).normalize();
    const fwd = headAt === 'end' ? rawTan.clone() : rawTan.clone().negate();
    // Level the head gaze slightly forward & proud
    fwd.y = THREE.MathUtils.clamp(fwd.y * 0.45, -0.25, 0.35);
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1);
    fwd.normalize();

    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();

    headOrigin = pHead.clone();
    headForward = fwd.clone();
    const s = baseR;

    const ptLocal = (rx: number, uy: number, fz: number) =>
      pHead
        .clone()
        .addScaledVector(right, rx * s)
        .addScaledVector(up, uy * s)
        .addScaledVector(fwd, fz * s);

    // Seamless lofted upper cranium -> sculpted brow -> flared snout -> upturned Lý-dynasty nose crest
    const skullCurve = new THREE.CatmullRomCurve3([
      ptLocal(0, -0.12, -0.45),
      ptLocal(0, 0.22, 0.25),
      ptLocal(0, 0.08, 1.35),
      ptLocal(0, 0.02, 2.35),
      ptLocal(0, 0.36, 2.75)
    ]);
    bodyParts.push(
      createSmoothTaperedTubeGeometry(
        skullCurve,
        18,
        10,
        (t) => s * (0.95 + 0.36 * Math.sin(Math.min(1, t * 1.45) * Math.PI) - t * 0.56),
        (t, theta) => {
          const wide = Math.abs(Math.cos(theta)) * 0.16;
          const brow = Math.max(0, Math.sin(theta)) * (t > 0.15 && t < 0.55 ? 0.18 : 0.05);
          return 1.0 + wide + brow;
        }
      )
    );

    // Sculpted open lower jaw + chin beard curve
    const jawCurve = new THREE.CatmullRomCurve3([
      ptLocal(0, -0.42, 0.05),
      ptLocal(0, -0.82, 1.05),
      ptLocal(0, -0.78, 2.15),
      ptLocal(0, -0.58, 2.45)
    ]);
    bodyParts.push(
      createSmoothTaperedTubeGeometry(jawCurve, 12, 8, (t) => s * (0.68 - t * 0.42))
    );

    // Curled S-shaped Dragon Tongue (*Lưỡi Rồng Uốn*) inside open jaw
    const tongueCurve = new THREE.CatmullRomCurve3([
      ptLocal(0, -0.45, 0.85),
      ptLocal(0, -0.32, 1.45),
      ptLocal(0, -0.42, 1.85),
      ptLocal(0, -0.26, 2.25)
    ]);
    bodyParts.push(
      createSmoothTaperedTubeGeometry(tongueCurve, 6, 4, (t) => s * (0.14 * (1.0 - t * 0.72)))
    );

    // Imperial Forehead "Chữ Vương (王)" Golden Relief Crest & Cranial Flame-Crest Fin (*Mào Lửa Đỉnh Đầu Rồng*)
    for (const [barW, barZ, barY] of [
      [0.52, 1.05, 0.56],
      [0.42, 1.22, 0.52],
      [0.48, 1.38, 0.48]
    ]) {
      const fBar = ptLocal(0, barY, barZ);
      const barGeo = new THREE.BoxGeometry(barW * s, 0.055 * s, 0.075 * s);
      barGeo.translate(fBar.x, fBar.y, fBar.z);
      accentParts.push(barGeo);
    }
    const vCenterPos = ptLocal(0, 0.53, 1.22);
    const vCenterBar = new THREE.BoxGeometry(0.065 * s, 0.06 * s, 0.38 * s);
    vCenterBar.translate(vCenterPos.x, vCenterPos.y, vCenterPos.z);
    accentParts.push(vCenterBar);

    const cranialCrestCurve = new THREE.CatmullRomCurve3([
      ptLocal(0, 0.58, 0.82),
      ptLocal(0, 1.28, 0.05),
      ptLocal(0, 1.68, -0.95),
      ptLocal(0, 1.32, -1.75)
    ]);
    accentParts.push(
      createSmoothTaperedTubeGeometry(cranialCrestCurve, 8, 5, (t) => s * (0.18 * (1.0 - t * 0.78)))
    );

    // 3-Strand Flowing Under-Chin Dragon Beard (*Râu Cằm Rồng 3 Dải Uốn Lượn*)
    for (let cb = -1; cb <= 1; cb++) {
      const chinBeardCurve = new THREE.CatmullRomCurve3([
        ptLocal(cb * 0.16, -0.76, 2.22),
        ptLocal(cb * 0.28, -1.32, 1.95),
        ptLocal(cb * 0.36, -1.85, 1.28)
      ]);
      maneParts.push(
        createSmoothTaperedTubeGeometry(chinBeardCurve, 6, 4, (t) => s * (0.085 * (1.0 - t * 0.80)))
      );
    }

    // Flowing cheek brow ridges, branched deer antlers, nostrils, cheek gill-scrolls, teeth & multi-strand cloud mane
    for (const side of [-1, 1]) {
      // Flared sculpted nostrils (*lỗ mũi rồng loe*)
      const nostrilPos = ptLocal(side * 0.28, 0.26, 2.55);
      const nostril = new THREE.TorusGeometry(0.11 * s, 0.032 * s, 5, 8);
      nostril.rotateY(side * 0.45);
      nostril.translate(nostrilPos.x, nostrilPos.y, nostrilPos.z);
      bodyParts.push(nostril);

      // Spiral cheek gill-scrolls (*mang rồng xoắn ốc*) + Bodhi-leaf Ear Fin (*tai rồng hình lá đề*)
      const gillPos = ptLocal(side * 0.96, -0.05, 0.25);
      const gill = new THREE.TorusGeometry(0.22 * s, 0.045 * s, 5, 10, Math.PI * 1.4);
      gill.rotateY(side * Math.PI * 0.45);
      gill.translate(gillPos.x, gillPos.y, gillPos.z);
      const earPos = ptLocal(side * 0.88, 0.48, -0.25);
      const earFin = new THREE.ConeGeometry(0.18 * s, 0.58 * s, 4);
      earFin.scale(0.45, 1.0, 1.0);
      earFin.rotateX(-0.65);
      earFin.rotateZ(-side * 0.42);
      earFin.translate(earPos.x, earPos.y, earPos.z);
      bodyParts.push(gill, earFin);

      // Side jaw teeth along upper & lower mouth
      for (const tz of [1.25, 1.65]) {
        const upTooth = ptLocal(side * 0.42, -0.24, tz);
        const ut = new THREE.ConeGeometry(0.065 * s, 0.26 * s, 4);
        ut.rotateX(Math.PI);
        ut.translate(upTooth.x, upTooth.y, upTooth.z);
        const loTooth = ptLocal(side * 0.36, -0.58, tz - 0.1);
        const lt = new THREE.ConeGeometry(0.055 * s, 0.22 * s, 4);
        lt.translate(loTooth.x, loTooth.y, loTooth.z);
        maneParts.push(ut, lt);
      }

      const browCurve = new THREE.CatmullRomCurve3([
        ptLocal(side * 0.35, 0.52, 1.45),
        ptLocal(side * 0.96, 0.72, 0.75),
        ptLocal(side * 1.15, 0.44, -0.35)
      ]);
      bodyParts.push(
        createSmoothTaperedTubeGeometry(browCurve, 10, 6, (t) => s * (0.24 * (1.0 - t * 0.45)))
      );

      // Swept tapered S-curved antlers (*sừng hươu*)
      const antlerCurve = new THREE.CatmullRomCurve3([
        ptLocal(side * 0.58, 0.75, -0.15),
        ptLocal(side * 1.08, 1.85, -0.95),
        ptLocal(side * 1.38, 2.85, -1.85)
      ]);
      maneParts.push(
        createSmoothTaperedTubeGeometry(antlerCurve, 12, 6, (t) => s * 0.17 * (1.0 - t * 0.78))
      );
      // Secondary antler tine fork
      const tineCurve = new THREE.CatmullRomCurve3([
        ptLocal(side * 0.98, 1.55, -0.75),
        ptLocal(side * 1.42, 2.05, -0.55)
      ]);
      maneParts.push(
        createSmoothTaperedTubeGeometry(tineCurve, 6, 5, (t) => s * 0.10 * (1.0 - t * 0.80))
      );

      // 3 layered flowing tapered silk mane ribbons trailing smoothly behind neck
      for (let m = 0; m < 3; m++) {
        const maneCurve = new THREE.CatmullRomCurve3([
          ptLocal(side * (0.78 + m * 0.16), 0.54 - m * 0.42, -0.45),
          ptLocal(side * (1.42 + m * 0.28), 0.75 - m * 0.54, -1.55),
          ptLocal(side * (1.12 + m * 0.24), 0.15 - m * 0.68, -2.75)
        ]);
        maneParts.push(
          createSmoothTaperedTubeGeometry(maneCurve, 12, 6, (t) => s * (0.16 - m * 0.025) * (1.0 - t * 0.80))
        );
      }

      // Long flowing S-curled golden whiskers (*râu rồng*)
      const whiskerCurve = new THREE.CatmullRomCurve3([
        ptLocal(side * 0.68, -0.18, 2.05),
        ptLocal(side * 2.15, -0.05, 2.55),
        ptLocal(side * 3.35, -0.95, 1.65),
        ptLocal(side * 4.15, -0.35, 0.45)
      ]);
      accentParts.push(
        createSmoothTaperedTubeGeometry(whiskerCurve, 16, 6, (t) => s * 0.095 * (1.0 - t * 0.76))
      );

      // Ivory fangs
      const fangPos = ptLocal(side * 0.48, -0.42, 2.05);
      const fang = new THREE.ConeGeometry(0.11 * s, 0.48 * s, 5);
      fang.rotateX(Math.PI);
      fang.translate(fangPos.x, fangPos.y, fangPos.z);
      maneParts.push(fang);

      eyePositions.push(ptLocal(side * 0.92, 0.34, 0.78));
    }
  }

  return { bodyParts, accentParts, maneParts, eyePositions, headOrigin, headForward };
}

/**
 * Builds a lifelike ancient Vietnamese Banyan tree (*Cây Đa Cổ Thụ*) with:
 * - Gnarled fluted multi-fusion buttress trunk & sinuous ground-gripping surface roots
 * - Spreading curved tapered primary & secondary boughs (zero straight sticks!)
 * - Both anchored pillar prop roots (*rễ trụ chống đất*) and curtains of curved aerial roots (*rễ khí sinh*)
 * - Lush multi-tone 3D layered dome canopy clusters (vertex-colored for 1 draw call)
 */
export function createRealisticAncientBanyanParts(
  cx: number,
  baseY: number,
  cz: number,
  scale = 1.0,
  seed = 40404,
  opts?: {
    boughCount?: number;
    propRootCount?: number;
    danglingRootCount?: number;
    canopyDensity?: number;
    getHeight?: (x: number, z: number) => number;
  }
): {
  barkParts: THREE.BufferGeometry[];
  canopyParts: THREE.BufferGeometry[];
  canopyCenters: Array<[number, number, number, number]>;
} {
  // Deterministic position-mixed seed & 4 distinct botanical archetypes derived from (cx, cz, seed):
  // 0: Cây Đa Cổng Làng (wide buttressed umbrella, 6-8 anchored prop roots)
  // 1: Cây Đa Giếng Nước (gracefully leaning gnarled multi-stem trunk + aerial root curtain)
  // 2: Cây Đa Đền Cổ (cathedral multi-columnar fused trunk with arched root hollows + stepped crown)
  // 3: Cây Đa Đồi Đá (windswept twisted low-branching trunk, claw surface roots, layered wind pads)
  const posHash = Math.abs(Math.round(cx * 37.13 + cz * 91.71 + seed * 13)) % 2147483647;
  const mixedSeed = ((seed ^ Math.imul(posHash, 2654435761)) >>> 0) || 40404;
  const rand = mulberry32(mixedSeed);
  const archetype = Math.abs(Math.round(cx * 7.3 + cz * 11.9 + seed * 3)) % 4;

  const barkParts: THREE.BufferGeometry[] = [];
  const canopyParts: THREE.BufferGeometry[] = [];
  const canopyCenters: Array<[number, number, number, number]> = [];
  const s = scale;
  const boughCount = opts?.boughCount ?? (archetype === 2 ? 7 : archetype === 3 ? 5 : 6);
  const propRootCount = opts?.propRootCount ?? (archetype === 0 ? 7 : archetype === 2 ? 8 : archetype === 1 ? 5 : 4);
  const danglingRootCount = opts?.danglingRootCount ?? (archetype === 1 ? 22 : archetype === 3 ? 8 : 14);
  const canopyDensity = opts?.canopyDensity ?? 1.0;
  const sampleY = (x: number, z: number) => (opts?.getHeight ? opts.getHeight(x, z) : baseY);

  const paintGeo = (g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry => {
    const c = new THREE.Color(hex);
    const cnt = g.attributes.position.count;
    const cols = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  };

  // Dominant orientation angle for leaning / windswept archetypes
  const dirAng = rand() * Math.PI * 2;
  const dirX = Math.cos(dirAng);
  const dirZ = Math.sin(dirAng);

  // 1. Archetype-Specific Gnarled Fluted Trunk & Multi-Columnar / Multi-Stem Architecture
  const trunkH =
    archetype === 2
      ? 7.6 * s
      : archetype === 3
        ? 4.6 * s
        : archetype === 1
          ? 5.8 * s
          : 6.3 * s;

  const trunkLean = archetype === 1 ? 2.35 * s : archetype === 3 ? 1.55 * s : 0.35 * s;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(cx, baseY - 0.55 * s, cz),
    new THREE.Vector3(
      cx + dirX * trunkLean * 0.32 + (rand() - 0.5) * 0.42 * s,
      baseY + trunkH * 0.34,
      cz + dirZ * trunkLean * 0.32 + (rand() - 0.5) * 0.42 * s
    ),
    new THREE.Vector3(
      cx + dirX * trunkLean * 0.72 + (rand() - 0.5) * 0.48 * s,
      baseY + trunkH * 0.70,
      cz + dirZ * trunkLean * 0.72 + (rand() - 0.5) * 0.48 * s
    ),
    new THREE.Vector3(
      cx + dirX * trunkLean + (rand() - 0.5) * 0.30 * s,
      baseY + trunkH,
      cz + dirZ * trunkLean + (rand() - 0.5) * 0.30 * s
    )
  ]);

  const flutePhase = rand() * Math.PI * 2;
  const baseTrunkRadius = archetype === 2 ? 1.08 : archetype === 0 ? 1.02 : archetype === 3 ? 0.82 : 0.88;
  const rootFlareScale = archetype === 0 ? 1.32 : archetype === 2 ? 1.25 : 1.08;
  const twistRate = archetype === 3 ? 2.1 : 0.9;
  const trunkGeo = createSmoothTaperedTubeGeometry(
    trunkCurve,
    7,
    6,
    (t) => {
      const rootFlare = Math.pow(1.0 - t, 2.7) * rootFlareScale;
      const crownFlare = Math.pow(Math.max(0, t - 0.74) / 0.26, 1.8) * 0.22;
      return (baseTrunkRadius + rootFlare + crownFlare) * s;
    },
    (t, theta) => {
      const twist = theta + t * twistRate + flutePhase;
      const fluteAmt = (1.0 - t * 0.58) * (archetype === 0 ? 0.30 : 0.24);
      const braidedTendon = fluteAmt * 0.26 * Math.sin(twist * 11.0 - t * 5.0);
      return 1.0 + fluteAmt * Math.sin(twist * 5.0) + fluteAmt * 0.42 * Math.cos(twist * 9.0) + braidedTendon;
    }
  );
  barkParts.push(trunkGeo);

  // Archetype 1 (*Cây Đa Giếng Nước*): Secondary diverging leaning companion stem
  if (archetype === 1) {
    const stem2Ang = dirAng + 0.68;
    const stem2Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + Math.cos(stem2Ang) * 0.35 * s, baseY - 0.4 * s, cz + Math.sin(stem2Ang) * 0.35 * s),
      new THREE.Vector3(cx + Math.cos(stem2Ang) * 1.15 * s, baseY + trunkH * 0.42, cz + Math.sin(stem2Ang) * 1.15 * s),
      new THREE.Vector3(cx + Math.cos(stem2Ang) * 2.45 * s, baseY + trunkH * 0.82, cz + Math.sin(stem2Ang) * 2.45 * s)
    ]);
    barkParts.push(createSmoothTaperedTubeGeometry(stem2Curve, 6, 5, (t) => (0.52 * (1.0 - t * 0.42)) * s));
  }

  // Archetype 2 (*Cây Đa Đền Cổ*): 3 fused cathedral columnar root-arches creating dramatic arched hollows
  if (archetype === 2) {
    for (let col = 0; col < 3; col++) {
      const ca = (col / 3) * Math.PI * 2 + flutePhase * 0.5;
      const ax = cx + Math.cos(ca) * 1.95 * s;
      const az = cz + Math.sin(ca) * 1.95 * s;
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx + Math.cos(ca) * 0.65 * s, baseY + trunkH * 0.56, cz + Math.sin(ca) * 0.65 * s),
        new THREE.Vector3(cx + Math.cos(ca) * 1.65 * s, baseY + trunkH * 0.34, cz + Math.sin(ca) * 1.65 * s),
        new THREE.Vector3(ax, sampleY(ax, az) + 0.85 * s, az),
        new THREE.Vector3(ax + Math.cos(ca) * 0.35 * s, sampleY(ax, az) - 0.42 * s, az + Math.sin(ca) * 0.35 * s)
      ]);
      barkParts.push(
        createSmoothTaperedTubeGeometry(archCurve, 6, 5, (t) => (0.38 + 0.14 * Math.pow(t, 2.0)) * s)
      );
    }
  }

  // Sinuous surface buttress roots gripping the earth around the trunk base
  const surfRootCount = archetype === 3 ? 7 : archetype === 0 ? 7 : 5;
  for (let r = 0; r < surfRootCount; r++) {
    const ra = (r / surfRootCount) * Math.PI * 2 + (rand() - 0.5) * 0.42;
    const reach = (archetype === 3 ? 3.8 + rand() * 1.8 : 2.7 + rand() * 1.7) * s;
    const rx1 = cx + Math.cos(ra) * 0.95 * s;
    const rz1 = cz + Math.sin(ra) * 0.95 * s;
    const rx2 = cx + Math.cos(ra + 0.14) * reach * 0.58;
    const rz2 = cz + Math.sin(ra + 0.14) * reach * 0.58;
    const rx3 = cx + Math.cos(ra - 0.10) * reach;
    const rz3 = cz + Math.sin(ra - 0.10) * reach;
    const archLift = archetype === 3 ? 0.55 * s : 0.22 * s;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + Math.cos(ra) * 0.52 * s, baseY + 1.80 * s, cz + Math.sin(ra) * 0.52 * s),
      new THREE.Vector3(rx1, sampleY(rx1, rz1) + (archetype === 3 ? 0.92 : 0.62) * s, rz1),
      new THREE.Vector3(rx2, sampleY(rx2, rz2) + archLift, rz2),
      new THREE.Vector3(rx3, sampleY(rx3, rz3) - 0.35 * s, rz3)
    ]);
    barkParts.push(
      createSmoothTaperedTubeGeometry(rootCurve, 4, 3, (t) => (0.40 * (1.0 - t * 0.76)) * s)
    );
    if (r % 2 === 0) {
      const mossPatch = new THREE.IcosahedronGeometry(0.34 * s, 0);
      mossPatch.scale(1.45, 0.34, 1.15);
      mossPatch.translate(rx1, sampleY(rx1, rz1) + 0.16 * s, rz1);
      canopyParts.push(paintGeo(mossPatch, '#355e27'));
    }
  }

  // Subtle ancient bark burls along the lower multi-fusion trunk
  for (let bl = 0; bl < 3; bl++) {
    const ba = (bl / 3) * Math.PI * 2 + flutePhase;
    const burl = new THREE.IcosahedronGeometry((0.26 + (bl % 2) * 0.08) * s, 0);
    burl.scale(1.15, 0.80, 0.75);
    burl.translate(cx + Math.cos(ba) * 0.92 * s, baseY + (1.3 + bl * 0.95) * s, cz + Math.sin(ba) * 0.92 * s);
    barkParts.push(burl);
  }

  // 2. Archetype-Sculpted Spreading Curved Primary Boughs + Forked Secondary Limbs
  const crownOrigin = trunkCurve.getPoint(0.92);
  const boughCurves: THREE.CatmullRomCurve3[] = [];
  for (let b = 0; b < boughCount; b++) {
    // Concentrate bough angles asymmetrically for leaning (Style 1) & windswept (Style 3) archetypes
    let ba: number;
    if (archetype === 3) {
      // Windswept: most boughs swept downwind around dirAng
      const spread = ((b / Math.max(1, boughCount - 1)) - 0.5) * 2.5;
      ba = dirAng + spread + (rand() - 0.5) * 0.25;
    } else if (archetype === 1) {
      // Leaning over well: biased toward dirAng with counter-balance back bough
      ba = b === 0 ? dirAng + Math.PI + (rand() - 0.5) * 0.4 : dirAng + (((b - 1) / Math.max(1, boughCount - 2)) - 0.5) * 2.4;
    } else {
      ba = (b / boughCount) * Math.PI * 2 + (rand() - 0.5) * 0.42;
    }

    const isUpperTier = archetype === 2 && b % 2 === 1;
    const reachBase =
      archetype === 0
        ? 7.4 + rand() * 3.2
        : archetype === 1
          ? 6.4 + rand() * 3.4
          : archetype === 2
            ? isUpperTier
              ? 5.2 + rand() * 2.2
              : 7.2 + rand() * 2.8
            : 5.8 + rand() * 2.8;
    const reach = reachBase * s;
    const midLift = (isUpperTier ? 2.8 : archetype === 3 ? 0.65 : 1.45) * s + rand() * 1.1 * s;
    const endLift = (isUpperTier ? 4.2 : archetype === 3 ? 0.95 : archetype === 0 ? 1.85 : 2.15) * s + rand() * 1.2 * s;
    const bend = (rand() - 0.5) * 0.52;

    const p0 = crownOrigin.clone().add(new THREE.Vector3(Math.cos(ba) * 0.35 * s, (isUpperTier ? 0.2 : -0.55) * s, Math.sin(ba) * 0.35 * s));
    const p1 = new THREE.Vector3(
      crownOrigin.x + Math.cos(ba + bend * 0.4) * reach * 0.38,
      crownOrigin.y + midLift,
      crownOrigin.z + Math.sin(ba + bend * 0.4) * reach * 0.38
    );
    const p2 = new THREE.Vector3(
      crownOrigin.x + Math.cos(ba + bend) * reach * 0.72,
      crownOrigin.y + midLift * 0.88 + 0.42 * s,
      crownOrigin.z + Math.sin(ba + bend) * reach * 0.72
    );
    const p3 = new THREE.Vector3(
      crownOrigin.x + Math.cos(ba + bend * 0.7) * reach,
      crownOrigin.y + endLift,
      crownOrigin.z + Math.sin(ba + bend * 0.7) * reach
    );

    const bCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    boughCurves.push(bCurve);
    barkParts.push(
      createSmoothTaperedTubeGeometry(bCurve, 5, 4, (t) => (0.44 * (1.0 - t * 0.72)) * s)
    );

    // Forked secondary branches spreading asymmetrically
    for (const fSide of [-1, 1]) {
      const fBase = bCurve.getPoint(0.50 + (fSide > 0 ? 0.14 : 0));
      const fa = ba + fSide * (0.42 + rand() * 0.30);
      const fLen = (2.6 + rand() * 1.7) * s;
      const fMid = new THREE.Vector3(
        fBase.x + Math.cos(fa) * fLen * 0.52,
        fBase.y + (archetype === 3 ? 0.35 : 0.62 + rand() * 0.52) * s,
        fBase.z + Math.sin(fa) * fLen * 0.52
      );
      const fTip = new THREE.Vector3(
        fBase.x + Math.cos(fa) * fLen,
        fBase.y + (archetype === 3 ? 0.65 : 1.15 + rand() * 0.85) * s,
        fBase.z + Math.sin(fa) * fLen
      );
      barkParts.push(
        createSmoothTaperedTubeGeometry(
          new THREE.CatmullRomCurve3([fBase, fMid, fTip]),
          3,
          3,
          (t) => (0.19 * (1.0 - t * 0.76)) * s
        )
      );
      canopyCenters.push([fTip.x, fTip.y + 0.45 * s, fTip.z, (2.4 + rand() * 1.0) * s]);
    }

    canopyCenters.push([p2.x, p2.y + 0.85 * s, p2.z, (3.0 + rand() * 0.9) * s]);
    canopyCenters.push([p3.x, p3.y + 0.60 * s, p3.z, (3.2 + rand() * 1.1) * s]);
  }

  // Crown apex pad(s): wide asymmetric umbrella for Style 0, stepped cathedral spire for Style 2
  canopyCenters.push([
    crownOrigin.x + dirX * (archetype === 1 || archetype === 3 ? 1.2 * s : 0),
    crownOrigin.y + (archetype === 2 ? 4.4 : archetype === 3 ? 2.1 : 3.0) * s,
    crownOrigin.z + dirZ * (archetype === 1 || archetype === 3 ? 1.2 * s : 0),
    (archetype === 0 ? 4.8 : 4.1) * s
  ]);
  if (archetype === 2) {
    canopyCenters.push([crownOrigin.x - dirX * 1.4 * s, crownOrigin.y + 5.6 * s, crownOrigin.z - dirZ * 1.4 * s, 3.2 * s]);
  }

  // 3a. Anchored Pillar Prop Roots (*rễ trụ chống đất*) curving organically from boughs into earth (y - 0.35*s)
  for (let p = 0; p < propRootCount; p++) {
    const bCurve = boughCurves[p % boughCurves.length];
    const tAttach = 0.34 + rand() * 0.44;
    const topPt = bCurve.getPoint(tAttach);
    const groundX = topPt.x + (rand() - 0.5) * 1.25 * s;
    const groundZ = topPt.z + (rand() - 0.5) * 1.25 * s;
    const groundY = sampleY(groundX, groundZ) - 0.35 * s;
    const mid1 = new THREE.Vector3(
      THREE.MathUtils.lerp(topPt.x, groundX, 0.35) + (rand() - 0.5) * 0.50 * s,
      THREE.MathUtils.lerp(topPt.y, groundY, 0.35),
      THREE.MathUtils.lerp(topPt.z, groundZ, 0.35) + (rand() - 0.5) * 0.50 * s
    );
    const mid2 = new THREE.Vector3(
      THREE.MathUtils.lerp(topPt.x, groundX, 0.72) + (rand() - 0.5) * 0.42 * s,
      THREE.MathUtils.lerp(topPt.y, groundY, 0.72),
      THREE.MathUtils.lerp(topPt.z, groundZ, 0.72) + (rand() - 0.5) * 0.42 * s
    );
    const pCurve = new THREE.CatmullRomCurve3([topPt, mid1, mid2, new THREE.Vector3(groundX, groundY, groundZ)]);
    const baseThick = (0.11 + rand() * 0.08) * s;
    barkParts.push(
      createSmoothTaperedTubeGeometry(pCurve, 4, 3, (t) => {
        const topFlare = Math.pow(1.0 - t, 3.0) * 0.65;
        const botFlare = Math.pow(t, 3.0) * 0.85;
        return baseThick * (1.0 + topFlare + botFlare);
      })
    );
    for (const rtSide of [-1, 1]) {
      const toeAng = p * 1.1 + rtSide * 1.25;
      const toe = new THREE.ConeGeometry(baseThick * 0.68, 0.72 * s, 4);
      toe.rotateX(1.18);
      toe.rotateY(toeAng);
      toe.translate(groundX + Math.sin(toeAng) * 0.26 * s, groundY + 0.36 * s, groundZ + Math.cos(toeAng) * 0.26 * s);
      barkParts.push(toe);
    }
  }

  // 3b. Dangling Curved Aerial Root Curtains (*rễ khí sinh buông rủ*) swaying beneath boughs
  for (let d = 0; d < danglingRootCount; d++) {
    const bCurve = boughCurves[d % boughCurves.length];
    const tAttach = 0.22 + rand() * 0.68;
    const topPt = bCurve.getPoint(tAttach).add(
      new THREE.Vector3((rand() - 0.5) * 1.1 * s, -0.15 * s, (rand() - 0.5) * 1.1 * s)
    );
    const dropLen = (archetype === 1 ? 3.2 + rand() * 4.4 : 2.2 + rand() * 3.8) * s;
    const swayX = (rand() - 0.5) * 0.60 * s;
    const swayZ = (rand() - 0.5) * 0.60 * s;
    const dCurve = new THREE.CatmullRomCurve3([
      topPt,
      new THREE.Vector3(topPt.x + swayX * 0.45, topPt.y - dropLen * 0.48, topPt.z + swayZ * 0.45),
      new THREE.Vector3(topPt.x - swayX * 0.25, topPt.y - dropLen, topPt.z + swayZ * 0.85)
    ]);
    barkParts.push(
      createSmoothTaperedTubeGeometry(dCurve, 2, 3, (t) => (0.040 * (1.0 - t * 0.62)) * s)
    );
  }

  // 4. Organic Multi-Lobe Asymmetric Flattened Canopy Pads (NO uniform round lollipop spheres!)
  const shadePalette = ['#1b3f1a', '#285722', '#356c2a', '#498532', '#5f9a3b'];
  const subPerCenter = Math.max(2, Math.round(2.1 * canopyDensity));
  const flatY = archetype === 3 ? 0.38 : archetype === 0 ? 0.44 : 0.48;
  for (let cIdx = 0; cIdx < canopyCenters.length; cIdx++) {
    const [kx, ky, kz, kr] = canopyCenters[cIdx];
    const outAng = Math.atan2(kz - crownOrigin.z, kx - crownOrigin.x);
    for (let k = 0; k < subPerCenter; k++) {
      const ang = outAng + (k - (subPerCenter - 1) * 0.5) * 1.25 + (rand() - 0.5) * 0.75;
      const offR = k === 0 ? kr * 0.14 : kr * (0.42 + rand() * 0.38);
      const liftY = (k === 0 ? 0.24 : (rand() - 0.42) * 0.68) * kr * 0.36;
      const puffR = kr * (k === 0 ? 0.68 + rand() * 0.18 : 0.48 + rand() * 0.26);
      // IcosahedronGeometry(r, 0) = 20 tris (vs Dodecahedron 36 tris) -> richer multi-lobe pads at lower tri budget!
      const puff = new THREE.IcosahedronGeometry(puffR, 0);
      const stretchX = 1.18 + rand() * 0.46;
      const stretchZ = 0.96 + rand() * 0.38;
      const stretchY = flatY + rand() * 0.14;
      const pAttr = puff.attributes.position;
      for (let vi = 0; vi < pAttr.count; vi++) {
        const vx = pAttr.getX(vi);
        const vy = pAttr.getY(vi);
        const vz = pAttr.getZ(vi);
        // Flatten underside slightly more than crown top for natural tropical broadleaf pad profile
        const underFlatten = vy < 0 ? 0.72 : 1.08;
        const lobe = 0.80 + 0.34 * Math.sin(vx * 2.3 + vz * 1.8 + cIdx * 1.7 + k) * Math.cos(vy * 2.1 + mixedSeed);
        pAttr.setXYZ(vi, vx * lobe * stretchX, vy * lobe * stretchY * underFlatten, vz * lobe * stretchZ);
      }
      puff.rotateY(ang);
      // Subtle organic pad tilt away from trunk / into wind
      puff.rotateZ((rand() - 0.5) * 0.24 + (archetype === 3 ? 0.14 : 0));
      puff.rotateX((rand() - 0.5) * 0.22);
      puff.computeVertexNormals();
      puff.translate(kx + Math.cos(ang) * offR, ky + liftY, kz + Math.sin(ang) * offR);
      const toneIdx = Math.min(
        shadePalette.length - 1,
        Math.max(0, Math.floor(((liftY / Math.max(0.5, kr * 0.4)) + 0.72) * 2.3 + (rand() - 0.28)))
      );
      canopyParts.push(paintGeo(puff, shadePalette[toneIdx]));
    }
  }

  return { barkParts, canopyParts, canopyCenters };
}

/**
 * Attaches standardized motif IDs (`HV-*`) onto an Object3D's `userData.motifIds`
 * (deduplicated) so `MultiAngleQcAgent` can verify motif coverage & required motifs.
 */
export function tagMotifIds(obj: THREE.Object3D, motifIds: readonly string[]): void {
  const existing = Array.isArray(obj.userData?.motifIds) ? (obj.userData.motifIds as string[]) : [];
  const merged = new Set<string>(existing);
  for (const id of motifIds) {
    if (id) merged.add(id);
  }
  obj.userData.motifIds = Array.from(merged);
}

/**
 * P0 Motif Helper (`HV-D01`, `HV-C07`, `HV-D06`, `HV-C10`):
 * Sweeps a 3D architectural relief motif band along a horizontal segment from (x0, z0) to (x1, z1) at elevation y.
 * Uses lean low-poly extruded relief ribs (depth >= 2.5cm) merged directly into existing material buckets.
 */
export function createMotifBandParts(
  kind: 'hoi_van' | 'cuc_day' | 'song_nuoc' | 'day_la_cham',
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  height = 0.14,
  depth = 0.045
): THREE.BufferGeometry[] {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.25) return [];
  const yaw = Math.atan2(dx, dz);
  const parts: THREE.BufferGeometry[] = [];
  const step = Math.max(0.32, Math.min(0.62, height * 2.8));
  const count = Math.max(2, Math.min(28, Math.floor(len / step)));
  const unit = len / count;

  const placeBox = (lx: number, ly: number, lz: number, w: number, h: number, d: number, rotX = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotX !== 0) g.rotateX(rotX);
    g.translate(lx, ly, lz);
    g.rotateY(yaw);
    g.translate(x0, y, z0);
    parts.push(g);
  };

  // Top & bottom recessed molding rails
  placeBox(0, height * 0.44, len * 0.5, depth, height * 0.16, len);
  placeBox(0, -height * 0.44, len * 0.5, depth, height * 0.16, len);

  for (let i = 0; i < count; i++) {
    const cz = (i + 0.5) * unit;
    if (kind === 'hoi_van') {
      // Key-fret interlocking "Công" motif (`HV-D01`)
      placeBox(0, 0, cz - unit * 0.22, depth * 1.15, height * 0.62, unit * 0.16);
      placeBox(0, height * 0.18, cz + unit * 0.04, depth * 1.15, height * 0.18, unit * 0.56);
      placeBox(0, -height * 0.18, cz + unit * 0.22, depth * 1.15, height * 0.18, unit * 0.34);
    } else if (kind === 'cuc_day') {
      // Sinusoidal scrolling chrysanthemum vine (`HV-C07`)
      const waveY = (i % 2 === 0 ? 1 : -1) * height * 0.16;
      const flower = new THREE.CylinderGeometry(height * 0.28, height * 0.24, depth * 1.2, 6);
      flower.rotateZ(Math.PI * 0.5);
      flower.translate(0, waveY, cz);
      flower.rotateY(yaw);
      flower.translate(x0, y, z0);
      parts.push(flower);
      placeBox(0, -waveY * 0.5, cz + unit * 0.42, depth * 0.85, height * 0.12, unit * 0.48, (i % 2 === 0 ? 0.38 : -0.38));
    } else if (kind === 'song_nuoc') {
      // Layered scalloped wave crest (*thủy ba* - `HV-D06`)
      placeBox(0, -height * 0.08, cz, depth * 1.15, height * 0.42, unit * 0.72, 0.32);
      placeBox(0, height * 0.16, cz + unit * 0.18, depth * 1.25, height * 0.26, unit * 0.44, -0.42);
    } else {
      // Chăm Pa acanthus scroll band (`HV-C10`)
      const scroll = new THREE.TorusGeometry(height * 0.28, depth * 0.38, 4, 7, Math.PI * 1.35);
      scroll.rotateY(Math.PI * 0.5);
      scroll.translate(0, 0, cz);
      scroll.rotateY(yaw);
      scroll.translate(x0, y, z0);
      parts.push(scroll);
    }
  }
  return parts;
}

/**
 * P0 Motif Helper (`HV-D02` Chữ Thọ tròn 團壽 & `HV-D03` Chữ Thọ dài 長壽):
 * Sculpted geometric longevity medallion with >= 3cm relief depth.
 */
export function createShouCharacterParts(
  x: number,
  y: number,
  z: number,
  radius = 0.24,
  kind: 'tron' | 'dai' = 'tron',
  yaw = 0
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const depth = Math.max(0.032, radius * 0.14);
  const stroke = Math.max(0.024, radius * 0.12);
  const addBar = (bx: number, by: number, bw: number, bh: number) => {
    const g = new THREE.BoxGeometry(bw, bh, depth);
    g.translate(bx, by, 0);
    if (yaw !== 0) g.rotateY(yaw);
    g.translate(x, y, z);
    parts.push(g);
  };

  if (kind === 'tron') {
    const ring = new THREE.TorusGeometry(radius, stroke * 0.55, 5, 12);
    if (yaw !== 0) ring.rotateY(yaw);
    ring.translate(x, y, z);
    parts.push(ring);
    addBar(0, 0, stroke, radius * 1.65);
    addBar(0, radius * 0.36, radius * 1.15, stroke);
    addBar(0, -radius * 0.36, radius * 1.15, stroke);
    addBar(-radius * 0.42, 0, stroke, radius * 0.85);
    addBar(radius * 0.42, 0, stroke, radius * 0.85);
  } else {
    const h = radius * 2.2;
    const w = radius * 0.95;
    addBar(0, h * 0.48, w, stroke);
    addBar(0, -h * 0.48, w, stroke);
    addBar(-w * 0.48, 0, stroke, h);
    addBar(w * 0.48, 0, stroke, h);
    addBar(0, 0, stroke, h * 0.88);
    addBar(0, h * 0.22, w * 0.72, stroke);
    addBar(0, -h * 0.22, w * 0.72, stroke);
  }
  return parts;
}

/**
 * P0 Motif Helper (`HV-C01` Cánh sen đế / Tòa sen & `HV-C02` Chân tảng hoa sen 16 cánh):
 * Generates sculpted rings of pointed overlapping lotus petals with crisp silhouette depth.
 */
export function createLotusPetalRingParts(
  x: number,
  y: number,
  z: number,
  radius = 0.42,
  petals = 12,
  tiers = 1,
  upward = false
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const pCount = Math.max(6, Math.min(16, petals));
  const tCount = Math.max(1, Math.min(3, tiers));
  for (let t = 0; t < tCount; t++) {
    const r = radius * (1.0 - t * 0.14);
    const tierY = y + t * radius * (upward ? 0.24 : -0.14);
    const petalW = (Math.PI * 2 * r) / pCount * 0.68;
    const petalH = radius * (upward ? 0.42 : 0.28);
    for (let i = 0; i < pCount; i++) {
      const ang = ((i + (t % 2) * 0.5) / pCount) * Math.PI * 2;
      const p = new THREE.ConeGeometry(petalW * 0.52, petalH, 4);
      p.scale(1.0, 1.0, 0.42);
      p.rotateX(upward ? 0.48 : Math.PI - 0.52);
      p.rotateY(ang);
      p.translate(x + Math.sin(ang) * r, tierY, z + Math.cos(ang) * r);
      parts.push(p);
    }
  }
  return parts;
}

/**
 * P1 Motif Helper (`HV-B01` Phượng hoàng múa, `HV-B02` Phượng ngậm thư & `HV-NEW-MB-01` Tứ phượng giao đầu):
 * Sculpted perched phoenix finial or 4-way converging pillar-top phoenix cluster.
 */
export function createPhoenixFinialParts(
  x: number,
  y: number,
  z: number,
  yaw = 0,
  scale = 1.0,
  kind: 'single' | 'quad_pillar' = 'single'
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const buildOne = (rotY: number, radOff: number) => {
    // Perched phoenix body seated directly onto the ridge saddle / pillar collar (no hovering gap!)
    const body = new THREE.SphereGeometry(0.17 * scale, 6, 5);
    body.scale(0.85, 0.96, 1.42);
    body.translate(0, 0.14 * scale, radOff);
    body.rotateY(rotY);
    body.translate(x, y, z);
    parts.push(body);

    const neck = new THREE.CylinderGeometry(0.048 * scale, 0.075 * scale, 0.32 * scale, 5);
    neck.rotateX(0.32);
    neck.translate(0, 0.32 * scale, radOff + 0.13 * scale);
    neck.rotateY(rotY);
    neck.translate(x, y, z);
    parts.push(neck);

    const head = new THREE.ConeGeometry(0.068 * scale, 0.17 * scale, 5);
    head.rotateX(Math.PI * 0.5);
    head.translate(0, 0.44 * scale, radOff + 0.23 * scale);
    head.rotateY(rotY);
    head.translate(x, y, z);
    parts.push(head);

    for (const side of [-1, 1]) {
      const wing = new THREE.BoxGeometry(0.25 * scale, 0.048 * scale, 0.40 * scale);
      wing.rotateZ(side * 0.52);
      wing.rotateY(side * 0.22);
      wing.translate(side * 0.19 * scale, 0.22 * scale, radOff - 0.02 * scale);
      wing.rotateY(rotY);
      wing.translate(x, y, z);
      parts.push(wing);
    }

    const tail = new THREE.ConeGeometry(0.105 * scale, 0.54 * scale, 4);
    tail.rotateX(-0.55);
    tail.translate(0, 0.40 * scale, radOff - 0.23 * scale);
    tail.rotateY(rotY);
    tail.translate(x, y, z);
    parts.push(tail);
  };

  if (kind === 'quad_pillar') {
    // Integrated stepped pillar-cap mounting plinth extending -0.28*scale below y
    const capPlinth = new THREE.CylinderGeometry(0.36 * scale, 0.42 * scale, 0.34 * scale, 8);
    capPlinth.translate(x, y - 0.11 * scale, z);
    const lotusSeat = new THREE.CylinderGeometry(0.22 * scale, 0.30 * scale, 0.12 * scale, 8);
    lotusSeat.translate(x, y + 0.08 * scale, z);
    parts.push(capPlinth, lotusSeat);

    for (let k = 0; k < 4; k++) {
      buildOne(yaw + k * Math.PI * 0.5, 0.24 * scale);
    }
    const crown = new THREE.SphereGeometry(0.135 * scale, 6, 5);
    crown.translate(x, y + 0.58 * scale, z);
    parts.push(crown);
  } else {
    // Integrated ridge saddle / mounting plinth (*đế bờ nóc*) extending -0.26*scale below y
    const saddle = new THREE.BoxGeometry(0.34 * scale, 0.32 * scale, 0.46 * scale);
    saddle.translate(0, -0.10 * scale, 0);
    saddle.rotateY(yaw);
    saddle.translate(x, y, z);
    const seatCollar = new THREE.CylinderGeometry(0.15 * scale, 0.21 * scale, 0.09 * scale, 6);
    seatCollar.translate(x, y + 0.06 * scale, z);
    parts.push(saddle, seatCollar);
    buildOne(yaw, 0);
  }
  return parts;
}

/**
 * P1 Motif Helper (`HV-D12` Cửa võng chạm lộng & `HV-A05` Long hóa):
 * Carved arched open-work sanctuary valance spanning between two temple/palace columns.
 */
export function createCuaVongParts(
  x: number,
  y: number,
  z: number,
  width = 3.2,
  height = 0.85,
  yaw = 0,
  style: 'long_phung' | 'hoa_la' = 'long_phung'
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const addBar = (bx: number, by: number, bw: number, bh: number, bd = 0.08, rotZ = 0) => {
    const g = new THREE.BoxGeometry(bw, bh, bd);
    if (rotZ !== 0) g.rotateZ(rotZ);
    g.translate(bx, by, 0);
    if (yaw !== 0) g.rotateY(yaw);
    g.translate(x, y, z);
    parts.push(g);
  };
  // Top gilded lintel beam + stepped flanking aprons (*yếm cửa võng*)
  addBar(0, height * 0.42, width, height * 0.18, 0.11);
  for (const side of [-1, 1]) {
    addBar(side * width * 0.43, -height * 0.08, width * 0.14, height * 0.88, 0.09);
    addBar(side * width * 0.28, height * 0.10, width * 0.22, height * 0.36, 0.08, side * 0.22);
    // Drop lotus bud pendants (*quả đào / búp sen*)
    const drop = new THREE.ConeGeometry(0.065, 0.22, 5);
    drop.rotateX(Math.PI);
    drop.translate(side * width * 0.36, -height * 0.56, 0);
    if (yaw !== 0) drop.rotateY(yaw);
    drop.translate(x, y, z);
    parts.push(drop);
  }
  // Central arched filigree crest (sun medallion for long_phung or lotus flower for hoa_la)
  const arch = new THREE.TorusGeometry(width * 0.26, 0.045, 5, 10, Math.PI);
  arch.rotateZ(Math.PI);
  arch.translate(0, height * 0.34, 0);
  if (yaw !== 0) arch.rotateY(yaw);
  arch.translate(x, y, z);
  parts.push(arch);
  const centerMed = new THREE.CylinderGeometry(
    style === 'long_phung' ? 0.16 : 0.13,
    style === 'long_phung' ? 0.16 : 0.13,
    0.09,
    8
  );
  centerMed.rotateX(Math.PI * 0.5);
  centerMed.translate(0, height * 0.16, 0.02);
  if (yaw !== 0) centerMed.rotateY(yaw);
  centerMed.translate(x, y, z);
  parts.push(centerMed);
  return parts;
}

/**
 * P1 Motif Helper (`HV-D11` Cửa sổ Mặt Trời 8 tia - Khuê Văn Các):
 * Double concentric circular timber frame with 8 turned radial sun-ray spokes.
 */
export function createSunWindowParts(
  x: number,
  y: number,
  z: number,
  radius = 0.58,
  yaw = 0
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const outer = new THREE.TorusGeometry(radius, radius * 0.10, 6, 16);
  const inner = new THREE.TorusGeometry(radius * 0.56, radius * 0.065, 5, 14);
  for (const ring of [outer, inner]) {
    if (yaw !== 0) ring.rotateY(yaw);
    ring.translate(x, y, z);
    parts.push(ring);
  }
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const spokeLen = radius * 0.44;
    const spoke = new THREE.CylinderGeometry(radius * 0.042, radius * 0.055, spokeLen, 5);
    spoke.translate(0, radius * 0.56 + spokeLen * 0.5, 0);
    spoke.rotateZ(ang);
    if (yaw !== 0) spoke.rotateY(yaw);
    spoke.translate(x, y, z);
    parts.push(spoke);
  }
  return parts;
}

/**
 * P1 Motif Helper (`HV-D14` Đinh đồng bán cầu cửa thành - Ngọ Môn / Đoan Môn):
 * Matrix of raised hemispherical bronze door studs (relief >= 3cm).
 */
export function createDoorStudGridParts(
  x: number,
  y: number,
  z: number,
  width = 1.6,
  height = 2.4,
  rows = 5,
  cols = 5,
  yaw = 0
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const studR = Math.min(0.055, (width / Math.max(2, cols)) * 0.22);
  for (let r = 0; r < rows; r++) {
    const ly = ((r + 0.5) / rows - 0.5) * height * 0.82;
    for (let c = 0; c < cols; c++) {
      const lx = ((c + 0.5) / cols - 0.5) * width * 0.82;
      const stud = new THREE.SphereGeometry(studR, 5, 4, 0, Math.PI * 2, 0, Math.PI * 0.55);
      stud.rotateX(Math.PI * 0.5);
      stud.translate(lx, ly, 0.02);
      if (yaw !== 0) stud.rotateY(yaw);
      stud.translate(x, y, z);
      parts.push(stud);
    }
  }
  return parts;
}

/**
 * P1 Motif Helper (`HV-C08`, `HV-E05`, `HV-F06`, `HV-J06`, `HV-NEW-MB-10`):
 * Sculpted bas-relief architectural panel with recessed frame and raised 3D motif clusters.
 */
export function createBasReliefPanelParts(
  x: number,
  y: number,
  z: number,
  width = 1.2,
  height = 0.85,
  yaw = 0,
  motif: 'tu_quy' | 'cuu_dinh' | 'apsara' | 'bien_hoa' | 'lich_su' = 'tu_quy'
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const addRel = (geo: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
    geo.translate(lx, ly, lz);
    if (yaw !== 0) geo.rotateY(yaw);
    geo.translate(x, y, z);
    parts.push(geo);
  };
  // Stepped perimeter border frame (relief 4cm)
  addRel(new THREE.BoxGeometry(width, 0.06, 0.06), 0, height * 0.47, 0.02);
  addRel(new THREE.BoxGeometry(width, 0.06, 0.06), 0, -height * 0.47, 0.02);
  addRel(new THREE.BoxGeometry(0.06, height, 0.06), -width * 0.47, 0, 0.02);
  addRel(new THREE.BoxGeometry(0.06, height, 0.06), width * 0.47, 0, 0.02);

  if (motif === 'tu_quy') {
    // 4-season botanical medallions (Mai–Lan–Cúc–Trúc)
    for (let k = 0; k < 4; k++) {
      const lx = ((k + 0.5) / 4 - 0.5) * width * 0.84;
      addRel(new THREE.CylinderGeometry(width * 0.06, width * 0.04, height * 0.56, 5), lx, 0, 0.035);
      addRel(new THREE.SphereGeometry(width * 0.075, 5, 4), lx, height * 0.16, 0.045);
    }
  } else if (motif === 'apsara') {
    // Dancing Chăm Pa Apsara silhouette with lotus crown & curved arms
    addRel(new THREE.CylinderGeometry(width * 0.12, width * 0.15, height * 0.46, 6), 0, -height * 0.06, 0.045);
    addRel(new THREE.ConeGeometry(width * 0.11, height * 0.26, 6), 0, height * 0.28, 0.05);
    for (const s of [-1, 1]) {
      const arm = new THREE.BoxGeometry(width * 0.24, height * 0.07, 0.05);
      arm.rotateZ(s * 0.52);
      addRel(arm, s * width * 0.18, height * 0.10, 0.045);
    }
  } else {
    // Layered mountain / wave / figure relief cluster (Cửu Đỉnh, Biên Hòa ceramic, Historical relief)
    const cols = motif === 'lich_su' ? 5 : 3;
    for (let c = 0; c < cols; c++) {
      const lx = ((c + 0.5) / cols - 0.5) * width * 0.78;
      const rh = height * (0.36 + 0.24 * Math.sin(c * 1.4 + 0.6));
      addRel(new THREE.BoxGeometry((width * 0.62) / cols, rh, 0.06), lx, -height * 0.08, 0.04);
      addRel(new THREE.SphereGeometry(Math.min(width, height) * 0.09, 5, 4), lx, rh * 0.46, 0.055);
    }
  }
  return parts;
}

/**
 * P2 Motif Helper (`HV-H05` Cửa chớp lá sách nghiêng 30° - Hội An / Hoàng Thành / Côn Đảo):
 * Framed colonial/heritage louvered timber shutter with angled slats.
 */
export function createLouverShutterParts(
  x: number,
  y: number,
  z: number,
  width = 0.62,
  height = 2.1,
  yaw = 0,
  louverCount = 8
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const addPart = (w: number, h: number, d: number, lx: number, ly: number, rotX = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotX !== 0) g.rotateX(rotX);
    g.translate(lx, ly, 0);
    if (yaw !== 0) g.rotateY(yaw);
    g.translate(x, y, z);
    parts.push(g);
  };
  addPart(0.06, height, 0.07, -width * 0.46, 0);
  addPart(0.06, height, 0.07, width * 0.46, 0);
  addPart(width, 0.08, 0.07, 0, height * 0.46);
  addPart(width, 0.08, 0.07, 0, -height * 0.46);
  const n = Math.max(4, Math.min(12, louverCount));
  for (let i = 0; i < n; i++) {
    const ly = ((i + 0.5) / n - 0.5) * height * 0.84;
    addPart(width * 0.86, 0.032, 0.075, 0, ly, 0.52);
  }
  return parts;
}

/**
 * P2 Motif Helper (`HV-C15` Rèm hoa đá đốt trúc Brise-Soleil - Dinh Độc Lập):
 * Row of sculpted tapered 5-node bamboo-joint concrete mullions with raised nodal rings.
 */
export function createBambooBriseSoleilParts(
  x: number,
  y: number,
  z: number,
  spanWidth = 18.0,
  height = 3.1,
  count = 14,
  yaw = 0
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const n = Math.max(2, count);
  for (let i = 0; i < n; i++) {
    const lx = ((i + 0.5) / n - 0.5) * spanWidth;
    const shaft = new THREE.CylinderGeometry(0.065, 0.072, height, 6);
    shaft.translate(lx, 0, 0);
    if (yaw !== 0) shaft.rotateY(yaw);
    shaft.translate(x, y, z);
    parts.push(shaft);
    // 4 raised bamboo-joint nodal rings along the 5 segments
    for (let k = 1; k <= 4; k++) {
      const ny = (k / 5 - 0.5) * height;
      const node = new THREE.CylinderGeometry(0.098, 0.098, 0.075, 6);
      node.translate(lx, ny, 0);
      if (yaw !== 0) node.rotateY(yaw);
      node.translate(x, y, z);
      parts.push(node);
    }
  }
  return parts;
}

/**
 * P2 Motif Helper (`HV-NEW-MB-06` Khau Cút đầu hồi nhà sàn Thái Tây Bắc):
 * Crossed carved wooden X-horns crowning traditional Thái stilt-house gable ridges.
 */
export function createKhauCutGableParts(
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  yaw = 0
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const horn = new THREE.BoxGeometry(0.09 * scale, 1.15 * scale, 0.06 * scale);
    horn.rotateZ(side * 0.44);
    horn.translate(side * 0.14 * scale, 0.48 * scale, 0);
    if (yaw !== 0) horn.rotateY(yaw);
    horn.translate(x, y, z);
    parts.push(horn);
    const tip = new THREE.ConeGeometry(0.075 * scale, 0.24 * scale, 4);
    tip.rotateZ(side * 0.44);
    tip.translate(side * 0.36 * scale, 0.96 * scale, 0);
    if (yaw !== 0) tip.rotateY(yaw);
    tip.translate(x, y, z);
    parts.push(tip);
  }
  return parts;
}

/**
 * P2 Motif Helper (`HV-NEW-MB-12` Đèn đá sân vườn cổ Bắc Bộ):
 * Traditional mossy blue-stone garden lantern with lotus plinth, carved 4-window chamber & upturned roof.
 */
export function createAncientStoneLanternParts(
  x: number,
  y: number,
  z: number,
  scale = 1.0
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const base = new THREE.CylinderGeometry(0.24 * scale, 0.32 * scale, 0.24 * scale, 6);
  base.translate(x, y + 0.12 * scale, z);
  const shaft = new THREE.CylinderGeometry(0.11 * scale, 0.14 * scale, 0.85 * scale, 6);
  shaft.translate(x, y + 0.66 * scale, z);
  const tray = new THREE.BoxGeometry(0.46 * scale, 0.10 * scale, 0.46 * scale);
  tray.translate(x, y + 1.14 * scale, z);
  parts.push(base, shaft, tray);
  for (const sx of [-0.15, 0.15]) {
    for (const sz of [-0.15, 0.15]) {
      const post = new THREE.BoxGeometry(0.06 * scale, 0.38 * scale, 0.06 * scale);
      post.translate(x + sx * scale, y + 1.38 * scale, z + sz * scale);
      parts.push(post);
    }
  }
  const cap = new THREE.ConeGeometry(0.42 * scale, 0.30 * scale, 4);
  cap.rotateY(Math.PI * 0.25);
  cap.translate(x, y + 1.72 * scale, z);
  const bud = new THREE.SphereGeometry(0.07 * scale, 5, 4);
  bud.translate(x, y + 1.90 * scale, z);
  parts.push(cap, bud);
  return parts;
}

/**
 * P2 Motif Helper (`HV-NEW-MN-01` Mắt thuyền Nam Bộ - Chợ Nổi Cái Răng / Phú Quốc):
 * Almond-shaped 3-layer raised bow eye emblem (white sclera + crimson rim + dark pupil).
 */
export function createBoatEyeParts(
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  yaw = 0
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const addLayer = (rx: number, ry: number, depth: number, zOff: number) => {
    const g = new THREE.CylinderGeometry(rx, rx, depth, 8);
    g.scale(1.0, 1.0, ry / Math.max(0.01, rx));
    g.rotateX(Math.PI * 0.5);
    g.translate(0, 0, zOff);
    if (yaw !== 0) g.rotateY(yaw);
    g.translate(x, y, z);
    parts.push(g);
  };
  addLayer(0.24 * scale, 0.13 * scale, 0.024, 0.01);
  addLayer(0.11 * scale, 0.09 * scale, 0.028, 0.022);
  return parts;
}

/**
 * P2 Motif Helper (`HV-NEW-MT-10` Họa tiết Art Deco giật cấp bậc thang - Đà Lạt 1930s):
 * Symmetrical stepped Streamline Moderne / Art Deco vertical relief medallion.
 */
export function createArtDecoReliefParts(
  x: number,
  y: number,
  z: number,
  width = 1.8,
  height = 1.2,
  yaw = 0
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (let tier = 0; tier < 3; tier++) {
    const tw = width * (1.0 - tier * 0.24);
    const th = height * (0.36 + tier * 0.26);
    const g = new THREE.BoxGeometry(tw, th, 0.05 + tier * 0.02);
    g.translate(0, 0, tier * 0.02);
    if (yaw !== 0) g.rotateY(yaw);
    g.translate(x, y, z);
    parts.push(g);
  }
  return parts;
}

/**
 * P2 Procedural Texture / Normal-Atlas Helper (`HV-G01`, `HV-NEW-MB-07`, `HV-H06`, `HV-J01`, `HV-J07`):
 * Generates a tileable 256×256 procedural CanvasTexture for ultra-fine (<2cm) surface motifs.
 */
export function createMotifReliefTexture(
  kind: 'tho_cam_tn' | 'tho_cam_tb' | 'gach_bong_3d' | 'kham_sanh_su' | 'kham_xa_cu'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (kind === 'gach_bong_3d') {
    // 3D tumbling-block diamond floor tiles (`HV-H06` - Nhà Thờ Đức Bà)
    ctx.fillStyle = '#e5dcc8';
    ctx.fillRect(0, 0, 256, 256);
    const s = 64;
    for (let y = 0; y < 256; y += s) {
      for (let x = 0; x < 256; x += s) {
        ctx.fillStyle = '#b74d3a';
        ctx.beginPath();
        ctx.moveTo(x + s * 0.5, y);
        ctx.lineTo(x + s, y + s * 0.35);
        ctx.lineTo(x + s * 0.5, y + s * 0.7);
        ctx.lineTo(x, y + s * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2f2d2a';
        ctx.fillRect(x, y + s * 0.7, s * 0.5, s * 0.3);
      }
    }
  } else if (kind === 'tho_cam_tn' || kind === 'tho_cam_tb') {
    // Diamond & sawtooth geometric brocade bands (`HV-G01` / `HV-NEW-MB-07`)
    ctx.fillStyle = kind === 'tho_cam_tn' ? '#1c1917' : '#1b2b4a';
    ctx.fillRect(0, 0, 256, 256);
    const colors = kind === 'tho_cam_tn' ? ['#b82020', '#e8b931', '#f3ede0'] : ['#d94040', '#f4d35e', '#76c7c0'];
    for (let row = 0; row < 4; row++) {
      const cy = row * 64 + 32;
      ctx.strokeStyle = colors[row % colors.length];
      ctx.lineWidth = 4;
      for (let col = 0; col < 4; col++) {
        const cx = col * 64 + 32;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 22);
        ctx.lineTo(cx + 22, cy);
        ctx.lineTo(cx, cy + 22);
        ctx.lineTo(cx - 22, cy);
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else {
    // Porcelain mosaic (`HV-J01`) or mother-of-pearl inlay (`HV-J07`)
    ctx.fillStyle = kind === 'kham_sanh_su' ? '#d8cfb8' : '#24150d';
    ctx.fillRect(0, 0, 256, 256);
    const palette =
      kind === 'kham_sanh_su'
        ? ['#22589c', '#2f8a6e', '#d6a438', '#f2efe8']
        : ['#d4e6eb', '#e8d8e6', '#c5e6d8', '#f2ecd8'];
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = palette[i % palette.length];
      const rx = ((i * 53) % 236) + 10;
      const ry = ((i * 97) % 236) + 10;
      ctx.fillRect(rx, ry, 14, 10);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
