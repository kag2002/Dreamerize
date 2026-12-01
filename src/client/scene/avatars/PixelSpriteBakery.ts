import * as THREE from 'three';
import { getCharacterById, PIXEL_CHARACTERS } from '../../../shared/data/pixelCharacters';
import {
  ACCESSORY_OPTIONS,
  ActiveMicroEvent,
  CharacterId,
  CombineFormId,
  EmoteId,
  GlassesId,
  HatId,
  HeldId,
  LocomotionMode,
  StickerId,
} from '../../../shared/types/multiplayer';

export type PixelAnimFrame = 'idle0' | 'idle1' | 'walk0' | 'walk1' | 'action0' | 'action1';

export interface AvatarSpriteKeyParams {
  characterId: CharacterId;
  frame: PixelAnimFrame;
  locomotion?: LocomotionMode;
  hat?: HatId;
  glasses?: GlassesId;
  held?: HeldId;
  combinedForm?: CombineFormId | null;
}

interface CharacterAnchor {
  headTopRow: number;
  eyeRow: number;
  eyeCenterCol: number;
  handCol: number;
  handRow: number;
  feetRow: number;
}

const GRID_SIZE = 48;
const PX = 4;
const CANVAS_SIZE = GRID_SIZE * PX; // 192x192

const EMOTE_GRID = 24;
const EMOTE_PX = 4;
const EMOTE_CANVAS = EMOTE_GRID * EMOTE_PX; // 96x96

const CHARACTER_ANCHORS: Record<CharacterId, CharacterAnchor> = {
  'meo-huh': { headTopRow: 11, eyeRow: 18, eyeCenterCol: 23, handCol: 32, handRow: 29, feetRow: 40 },
  'shiba-wheelchair': { headTopRow: 10, eyeRow: 16, eyeCenterCol: 25, handCol: 31, handRow: 26, feetRow: 40 },
  'vit-cam-dao': { headTopRow: 10, eyeRow: 16, eyeCenterCol: 24, handCol: 33, handRow: 27, feetRow: 40 },
  'capybara-chill': { headTopRow: 11, eyeRow: 17, eyeCenterCol: 24, handCol: 34, handRow: 28, feetRow: 41 },
  'cheems-buff': { headTopRow: 8, eyeRow: 13, eyeCenterCol: 23, handCol: 36, handRow: 25, feetRow: 41 },
  'meo-bongo': { headTopRow: 9, eyeRow: 16, eyeCenterCol: 24, handCol: 34, handRow: 27, feetRow: 40 },
  'tieu-ky-lan': { headTopRow: 10, eyeRow: 18, eyeCenterCol: 24, handCol: 34, handRow: 29, feetRow: 40 },
  'tieu-thanh-long': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 32, handRow: 28, feetRow: 40 },
  'ho-ly-chin-duoi': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 32, handRow: 29, feetRow: 40 },
  'tieu-phuong-hoang': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 36, handRow: 26, feetRow: 40 },
  'meo-than-tai': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 34, handRow: 27, feetRow: 40 },
  'robot-thu-cung': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 34, handRow: 28, feetRow: 40 },
};

const avatarTextureCache = new Map<string, THREE.CanvasTexture>();
const stickerTextureCache = new Map<StickerId, THREE.CanvasTexture>();
const microEventTextureCache = new Map<string, THREE.CanvasTexture>();
const previewUrlCache = new Map<string, string>();
const emoteUrlCache = new Map<string, string>();

// ============================================================================
// Crisp Integer-Snapped Pixel Buffer Engine
// ============================================================================

class PixelBuffer {
  public readonly width: number;
  public readonly height: number;
  public readonly data: (string | null)[];

  constructor(width = GRID_SIZE, height = GRID_SIZE) {
    this.width = width;
    this.height = height;
    this.data = new Array<string | null>(width * height).fill(null);
  }

  public pset(x: number, y: number, color: string | null): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    this.data[iy * this.width + ix] = color;
  }

  public pget(x: number, y: number): string | null {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return null;
    return this.data[iy * this.width + ix];
  }

  public rect(x: number, y: number, w: number, h: number, color: string): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = x0 + Math.round(w);
    const y1 = y0 + Math.round(h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.pset(px, py, color);
      }
    }
  }

  public ellipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    if (rx <= 0 || ry <= 0) return;
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let py = y0; py <= y1; py++) {
      const dy = (py - cy) / ry;
      for (let px = x0; px <= x1; px++) {
        const dx = (px - cx) / rx;
        if (dx * dx + dy * dy <= 1.0) {
          this.pset(px, py, color);
        }
      }
    }
  }

  public circle(cx: number, cy: number, r: number, color: string): void {
    this.ellipse(cx, cy, r, r, color);
  }

  public ring(cx: number, cy: number, rOuter: number, rInner: number, color: string): void {
    const x0 = Math.floor(cx - rOuter);
    const x1 = Math.ceil(cx + rOuter);
    const y0 = Math.floor(cy - rOuter);
    const y1 = Math.ceil(cy + rOuter);
    const rOutSq = rOuter * rOuter;
    const rInSq = rInner * rInner;
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        const d2 = dx * dx + dy * dy;
        if (d2 <= rOutSq && d2 >= rInSq) {
          this.pset(px, py, color);
        }
      }
    }
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: string, thickness = 1): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const sx = ix0 < ix1 ? 1 : -1;
    const dy = -Math.abs(iy1 - iy0);
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;

    while (true) {
      if (thickness <= 1) {
        this.pset(ix0, iy0, color);
      } else {
        this.circle(ix0, iy0, (thickness - 1) * 0.65, color);
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ix0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  public tri(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string
  ): void {
    const minX = Math.floor(Math.min(x0, x1, x2));
    const maxX = Math.ceil(Math.max(x0, x1, x2));
    const minY = Math.floor(Math.min(y0, y1, y2));
    const maxY = Math.ceil(Math.max(y0, y1, y2));
    const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    if (Math.abs(area) < 0.001) return;
    const sign = area > 0 ? 1 : -1;

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const w0 = ((x1 - x0) * (py - y0) - (y1 - y0) * (px - x0)) * sign;
        const w1 = ((x2 - x1) * (py - y1) - (y2 - y1) * (px - x1)) * sign;
        const w2 = ((x0 - x2) * (py - y2) - (y0 - y2) * (px - x2)) * sign;
        if (w0 >= -0.25 && w1 >= -0.25 && w2 >= -0.25) {
          this.pset(px, py, color);
        }
      }
    }
  }

  public stamp(
    ox: number,
    oy: number,
    rows: readonly string[],
    palette: Record<string, string>
  ): void {
    const sx = Math.round(ox);
    const sy = Math.round(oy);
    for (let r = 0; r < rows.length; r++) {
      const line = rows[r];
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (col) this.pset(sx + c, sy + r, col);
      }
    }
  }

  /** Recolors only existing opaque pixels matching a predicate or within a region. */
  public tintIfOpaque(x: number, y: number, w: number, h: number, color: string): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = x0 + Math.round(w);
    const y1 = y0 + Math.round(h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        if (this.pget(px, py) !== null) {
          this.pset(px, py, color);
        }
      }
    }
  }

  /** Adds a crisp 1px dark outline around non-null pixels without overwriting interior pixels. */
  public addOutline(outlineColor: string, eightWay = false): void {
    const copy = this.data.slice();
    const dirs = eightWay
      ? [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]
      : [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ];

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (copy[y * this.width + x] !== null) continue;
        let touches = false;
        for (let i = 0; i < dirs.length; i++) {
          const nx = x + dirs[i][0];
          const ny = y + dirs[i][1];
          if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height) {
            if (copy[ny * this.width + nx] !== null) {
              touches = true;
              break;
            }
          }
        }
        if (touches) {
          this.data[y * this.width + x] = outlineColor;
        }
      }
    }
  }

  public composite(src: PixelBuffer, ox = 0, oy = 0): void {
    const ix = Math.round(ox);
    const iy = Math.round(oy);
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const col = src.data[y * src.width + x];
        if (col !== null) {
          this.pset(x + ix, y + iy, col);
        }
      }
    }
  }

  /** Run-length blits onto CanvasRenderingContext2D with exact integer pixel snapping. */
  public blit(ctx: CanvasRenderingContext2D, scale: number, pixelOffsetX = 0, pixelOffsetY = 0): void {
    const ox = Math.round(pixelOffsetX);
    const oy = Math.round(pixelOffsetY);
    for (let y = 0; y < this.height; y++) {
      let x = 0;
      while (x < this.width) {
        const color = this.data[y * this.width + x];
        if (color === null) {
          x++;
          continue;
        }
        let runEnd = x + 1;
        while (runEnd < this.width && this.data[y * this.width + runEnd] === color) {
          runEnd++;
        }
        ctx.fillStyle = color;
        ctx.fillRect((ox + x) * scale, (oy + y) * scale, (runEnd - x) * scale, scale);
        x = runEnd;
      }
    }
  }
}

function makePixelCanvas(size = CANVAS_SIZE): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function finalizePixelTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface FrameFlags {
  frame: PixelAnimFrame;
  isAlt: boolean;
  isWalk: boolean;
  isAction: boolean;
  bobY: number;
  stepShift: number;
}

function getFrameFlags(frame: PixelAnimFrame): FrameFlags {
  const isAlt = frame === 'idle1' || frame === 'walk1' || frame === 'action1';
  const isWalk = frame === 'walk0' || frame === 'walk1';
  const isAction = frame === 'action0' || frame === 'action1';
  const bobY = isWalk ? (isAlt ? -1 : 0) : isAction ? (isAlt ? -1 : 1) : isAlt ? -1 : 0;
  const stepShift = isWalk ? (isAlt ? 1 : -1) : 0;
  return { frame, isAlt, isWalk, isAction, bobY, stepShift };
}

// Shared mini pixel stamps (sparkle, music note, question mark)
const SPARKLE_4PT: readonly string[] = [
  '..W..',
  '..Y..',
  'WYYYW',
  '..Y..',
  '..W..',
];

const QUESTION_MARK_LG: readonly string[] = [
  '.KKKKK.',
  'KYYYYYK',
  'KYWWYYK',
  'KKKYYYK',
  '..KYYYK',
  '..KYYK.',
  '..KYYK.',
  '..KKKK.',
  '..KYYK.',
  '..KKKK.',
];

const MUSIC_NOTE_SINGLE: readonly string[] = [
  '..KKK.',
  '..KCCK',
  '..KCK.',
  'KKKCK.',
  'KCCCK.',
  'KCCCK.',
  '.KKK..',
];

const MUSIC_NOTE_DOUBLE: readonly string[] = [
  '..KKKKKK.',
  '..KCCCCCK',
  '..KCKKKCK',
  'KKKCK.KCK',
  'KCCCKKCCK',
  'KCCCKKCCK',
  '.KKK..KK.',
];

// ============================================================================
// 12 High-Resolution 48x48 Bespoke Pixel Character Renderers
// ============================================================================

type CharacterRenderer = (root: PixelBuffer, flags: FrameFlags) => void;

/**
 * 1. Mèo Huh? (`meo-huh`)
 * Chubby grey-brown tabby cat, forehead M-stripes, ringed tail, cream chest/muzzle,
 * huge golden-amber startled eyes with white shine dots, and floating golden `?` on action.
 */
const drawMeoHuh: CharacterRenderer = (root, f) => {
  const out = '#1c1917';
  const fur = '#a8a29e';
  const furHi = '#d6d3d1';
  const furSh = '#78716c';
  const stripe = '#57534e';
  const cream = '#fef3c7';
  const pink = '#fda4af';
  const nosePink = '#f472b6';

  const bodyBob = f.isAction ? 0 : f.bobY;
  const headTiltX = f.frame === 'action0' ? -1 : f.frame === 'action1' ? 1 : 0;
  const headBob = f.isAction ? -1 : f.bobY;

  // Tail behind body (ringed curving tabby tail)
  const tail = new PixelBuffer();
  const tailWag = f.isAlt ? -2 : 0;
  tail.line(31, 35, 36, 33 + tailWag, fur, 3);
  tail.line(36, 33 + tailWag, 39, 28 + tailWag, fur, 3);
  tail.line(39, 28 + tailWag, 37, 24 + tailWag, furHi, 2);
  // Tabby rings on tail
  tail.rect(33, 32 + Math.round(tailWag * 0.5), 2, 3, stripe);
  tail.rect(37, 29 + tailWag, 3, 2, stripe);
  tail.rect(36, 24 + tailWag, 3, 2, stripe);
  tail.addOutline(out);
  root.composite(tail, 0, bodyBob);

  // Chubby body
  const body = new PixelBuffer();
  body.ellipse(23, 32, 8.5, 7.2, fur);
  body.ellipse(21, 30, 5, 4.5, furHi);
  body.ellipse(26, 34, 5.5, 4.5, furSh);
  // Cream chest
  body.ellipse(23, 31, 4.5, 4.5, cream);
  // Tabby back/flank stripes
  body.rect(15, 29, 3, 1, stripe);
  body.rect(15, 32, 3, 1, stripe);
  body.rect(28, 29, 3, 1, stripe);
  body.rect(28, 32, 3, 1, stripe);
  // Paws
  const leftPawY = 38 + (f.isWalk && !f.isAlt ? -1 : 0);
  const rightPawY = 38 + (f.isWalk && f.isAlt ? -1 : 0);
  body.ellipse(18, leftPawY, 2.4, 1.8, fur);
  body.rect(17, leftPawY, 2, 2, cream);
  body.ellipse(28, rightPawY, 2.4, 1.8, fur);
  body.rect(27, rightPawY, 2, 2, cream);
  // Tiny front arms
  body.ellipse(17, 29, 1.8, 2.5, furHi);
  body.ellipse(29, 29, 1.8, 2.5, furSh);
  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Head + Ears
  const head = new PixelBuffer();
  head.ellipse(23, 19, 10, 7.8, fur);
  head.ellipse(20, 16, 6.5, 4.5, furHi);
  head.ellipse(26, 22, 6, 4, furSh);
  // Pointed cat ears
  const earPerk = f.isAction ? -1 : 0;
  head.tri(14, 15, 15, 8 + earPerk, 20, 12, fur);
  head.tri(32, 15, 31, 8 + earPerk, 26, 12, fur);
  head.addOutline(out);

  // Inner pink ears
  head.tri(15.5, 14, 16, 10 + earPerk, 18.5, 13, pink);
  head.tri(30.5, 14, 30, 10 + earPerk, 27.5, 13, pink);

  // Forehead tabby "M" mark + cheek stripes
  head.rect(20, 13, 1, 3, stripe);
  head.pset(21, 14, stripe);
  head.rect(22, 13, 2, 2, stripe);
  head.pset(24, 14, stripe);
  head.rect(25, 13, 1, 3, stripe);
  // Cheek stripes
  head.rect(14, 19, 2, 1, stripe);
  head.rect(14, 21, 2, 1, stripe);
  head.rect(30, 19, 2, 1, stripe);
  head.rect(30, 21, 2, 1, stripe);

  // Cream muzzle
  head.ellipse(23, 22.5, 4.2, 2.6, cream);

  // HUGE wide golden-amber startled eyes!
  const eyeRadius = f.isAction ? 3.2 : 2.9;
  for (const ex of [18.5, 27.5]) {
    head.circle(ex, 18.5, eyeRadius + 0.5, out);
    head.circle(ex, 18.5, eyeRadius, '#f59e0b');
    head.circle(ex - 0.5, 18, eyeRadius - 0.9, '#fbbf24');
    // Dilated pupil
    head.circle(ex + (f.isAction ? 0.3 : 0), 18.5, f.isAction ? 1.4 : 1.2, out);
    // Crisp white specular dots
    head.rect(Math.round(ex - 1.5), 17, 2, 1, '#ffffff');
    head.pset(Math.round(ex + 1), 19, '#ffffff');
  }

  // Tiny pink nose + startled 'o' / huh mouth
  head.rect(22, 21, 2, 1, nosePink);
  if (f.isAction) {
    head.rect(22, 23, 2, 2, out);
    head.pset(22, 23, '#fb7185');
  } else {
    head.pset(21, 23, out);
    head.pset(22, 24, out);
    head.pset(23, 24, out);
    head.pset(24, 23, out);
  }

  root.composite(head, headTiltX, headBob);

  // Action VFX: Bright golden floating `?` sign beside ear!
  if (f.isAction) {
    const qy = f.isAlt ? 4 : 6;
    root.stamp(34, qy, QUESTION_MARK_LG, {
      K: out,
      Y: '#fde047',
      W: '#ffffff',
    });
    if (f.isAlt) {
      root.stamp(8, 8, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    }
  }
};

/**
 * 2. Đua Xe Lăn (`shiba-wheelchair`)
 * Golden Shiba Inu with cool black sunglasses, knotted red headband + red scarf,
 * sleek metallic silver spoked wheelchair + rear exhaust pipes shooting animated flames!
 */
const drawShibaWheelchair: CharacterRenderer = (root, f) => {
  const out = '#1e1b18';
  const fur = '#f59e0b';
  const furHi = '#fbbf24';
  const furSh = '#d97706';
  const cream = '#fef3c7';
  const red = '#ef4444';
  const redDk = '#b91c1c';
  const silver = '#cbd5e1';
  const silverDk = '#64748b';
  const slate = '#334155';
  const tire = '#0f172a';

  const wheelieY = f.frame === 'action1' ? -1 : 0;
  const bob = f.isWalk ? f.bobY : 0;

  // Rear exhaust flames (roaring on walk/action, flickering on idle!)
  const flameLen = f.isAction ? (f.isAlt ? 11 : 9) : f.isWalk ? (f.isAlt ? 9 : 7) : f.isAlt ? 5 : 4;
  const flame = new PixelBuffer();
  for (const ey of [29, 32]) {
    // Exhaust pipe
    flame.rect(9, ey, 5, 2, silverDk);
    flame.rect(10, ey, 3, 1, silver);
    // Outer red/orange flame tongue
    flame.line(8, ey, 8 - flameLen, ey + (f.isAlt ? -1 : 1), '#ef4444', 2);
    flame.line(8, ey + 1, 9 - Math.round(flameLen * 0.8), ey + 1, '#f97316', 2);
    // Blazing yellow inner core
    flame.line(8, ey, 8 - Math.round(flameLen * 0.55), ey, '#fde047', 1);
    if (f.isAction) {
      flame.pset(7 - flameLen, ey - 1, '#fde047');
      flame.pset(6 - flameLen, ey + 2, '#f97316');
    }
  }
  root.composite(flame, 0, bob + wheelieY);

  // Wheelchair back frame & seat
  const chairBack = new PixelBuffer();
  // Push handle & backrest
  chairBack.line(13, 21, 15, 32, silver, 2);
  chairBack.rect(11, 20, 3, 2, tire);
  chairBack.rect(15, 24, 3, 9, slate);
  // Seat cushion
  chairBack.rect(16, 30, 14, 3, slate);
  chairBack.rect(17, 30, 12, 1, silverDk);
  // Front leg rest
  chairBack.line(29, 31, 33, 37, silver, 2);
  chairBack.rect(31, 37, 4, 1, silverDk);
  chairBack.addOutline(out);
  root.composite(chairBack, 0, bob + wheelieY);

  // Shiba character sitting in chair
  const shiba = new PixelBuffer();
  // Torso
  shiba.ellipse(23, 27, 6.5, 5.2, fur);
  shiba.ellipse(25, 28, 4, 4, cream);
  // Arm leaning on armrest
  shiba.line(23, 25, 29, 27, furHi, 2);
  shiba.ellipse(30, 27, 1.8, 1.5, cream);
  // Legs forward
  shiba.rect(25, 29, 6, 3, furSh);
  shiba.ellipse(31, 31, 1.8, 1.5, cream);

  // Head
  shiba.ellipse(23.5, 17, 8, 6.5, fur);
  shiba.ellipse(22, 15, 5.5, 4, furHi);
  // Cream shiba cheeks & muzzle
  shiba.ellipse(25.5, 19.5, 5.5, 3.5, cream);
  shiba.ellipse(29, 18.5, 2.8, 2.2, cream);
  // Pointed shiba ears
  shiba.tri(16, 14, 17, 8, 21, 12, fur);
  shiba.tri(25, 12, 28, 8, 30, 14, fur);
  shiba.addOutline(out);

  // Inner ears
  shiba.tri(17.5, 13, 18, 10, 19.5, 12.5, cream);
  shiba.tri(26.5, 12.5, 28, 10, 28.5, 13, cream);

  // Knotted RED headband + trailing ribbons
  shiba.rect(15, 13, 16, 2, red);
  shiba.rect(16, 13, 12, 1, '#f87171');
  shiba.rect(13, 12, 3, 2, redDk);
  const ribShift = f.isAlt ? -1 : 0;
  shiba.line(13, 13, 9, 11 + ribShift, red, 1);
  shiba.line(13, 14, 8, 15 - ribShift, redDk, 1);

  // Cool BLACK sunglasses with cyan/white diagonal glint
  shiba.rect(19, 15, 5, 3, '#0f172a');
  shiba.rect(24, 15, 2, 1, '#1e293b');
  shiba.rect(25, 15, 6, 3, '#0f172a');
  // Glint streaks
  shiba.pset(20, 16, '#38bdf8');
  shiba.pset(21, 15, '#ffffff');
  shiba.pset(26, 16, '#38bdf8');
  shiba.pset(27, 15, '#ffffff');

  // Nose & cool smirk
  shiba.rect(29, 18, 2, 1, out);
  shiba.pset(27, 20, out);
  shiba.pset(28, 20, out);
  shiba.pset(29, 19, out);

  // Red scarf around neck
  shiba.rect(17, 22, 12, 3, red);
  shiba.rect(18, 22, 9, 1, '#f87171');
  shiba.line(18, 24, 13, 27 + (f.isAlt ? -1 : 0), redDk, 2);

  root.composite(shiba, 0, bob + wheelieY);

  // Foreground wheelchair wheels & silver spokes
  const wheels = new PixelBuffer();
  // Front caster wheel
  const fy = 39 + wheelieY;
  wheels.circle(34, fy, 3.2, tire);
  wheels.circle(34, fy, 1.5, silver);
  wheels.pset(34, fy, slate);

  // Large rear spoked wheel
  const wx = 19;
  const wy = 34;
  wheels.ring(wx, wy, 7.2, 5.2, tire);
  wheels.ring(wx, wy, 5.5, 4.4, silver);
  // Rotating spokes
  if (f.isAlt) {
    wheels.line(wx - 4, wy - 3, wx + 4, wy + 3, silverDk, 1);
    wheels.line(wx - 4, wy + 3, wx + 4, wy - 3, silverDk, 1);
    wheels.line(wx - 5, wy, wx + 5, wy, silver, 1);
  } else {
    wheels.line(wx, wy - 5, wx, wy + 5, silver, 1);
    wheels.line(wx - 5, wy, wx + 5, wy, silverDk, 1);
    wheels.line(wx - 3, wy - 3, wx + 3, wy + 3, silverDk, 1);
  }
  wheels.circle(wx, wy, 1.6, silver);
  wheels.pset(wx, wy, '#f97316');

  // Armrest bar over arm
  wheels.rect(17, 27 + wheelieY, 13, 2, silver);
  wheels.rect(18, 27 + wheelieY, 10, 1, '#f8fafc');
  wheels.addOutline(out);
  root.composite(wheels, 0, bob);

  if (f.isAction) {
    root.stamp(37, 10, SPARKLE_4PT, { W: '#ffffff', Y: '#fb923c' });
  }
};

/**
 * 3. Vịt Cầm Dao (`vit-cam-dao`)
 * Chubby pure white duck, bright orange bill & webbed feet, fierce angled eyebrows,
 * crimson rage eyes on action, wing gripping large gleaming SILVER CHEF KNIFE!
 */
const drawVitCamDao: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const white = '#ffffff';
  const shade = '#e2e8f0';
  const deep = '#cbd5e1';
  const bill = '#f97316';
  const billHi = '#fb923c';
  const billGlow = '#fde047';

  const bob = f.bobY;

  // Webbed orange feet
  const feet = new PixelBuffer();
  const lx = 17 + f.stepShift;
  const rx = 25 - f.stepShift;
  feet.rect(lx, 36, 2, 3, bill);
  feet.rect(lx - 1, 39, 5, 2, bill);
  feet.rect(rx, 36, 2, 3, bill);
  feet.rect(rx - 1, 39, 5, 2, bill);
  feet.addOutline(out);
  root.composite(feet, 0, 0);

  // Chubby duck body + head
  const duck = new PixelBuffer();
  // Tail tuft
  duck.tri(11, 29, 16, 26, 16, 33, shade);
  // Plump oval torso
  duck.ellipse(22, 29, 8.8, 7.8, white);
  duck.ellipse(24, 32, 6.5, 4.5, shade);
  duck.ellipse(20, 26, 5, 4, white);
  // Head
  duck.ellipse(22, 16, 7.2, 6.4, white);
  duck.ellipse(24, 18, 5, 4, shade);
  // Head feather tuft
  duck.tri(19, 10, 21, 7, 23, 10, white);
  duck.tri(21, 10, 24, 8, 25, 11, shade);
  duck.addOutline(out);

  // Flat orange-yellow duck bill
  const billBuf = new PixelBuffer();
  billBuf.ellipse(28.5, 18.5, 4.2, 2.0, bill);
  billBuf.rect(25, 17, 6, 1, billHi);
  billBuf.pset(27, 17, billGlow);
  billBuf.addOutline(out);
  duck.composite(billBuf, 0, 0);

  // Fierce angled eyebrows & intense eye
  const eyeColor = f.isAction ? '#dc2626' : '#0f172a';
  duck.circle(23, 15, 1.8, eyeColor);
  if (f.isAction) {
    duck.pset(23, 15, '#fca5a5');
    duck.pset(22, 14, '#ffffff');
  } else {
    duck.pset(22, 14, '#ffffff');
  }
  // Fierce V-shaped brow!
  duck.line(20, 12, 25, 14, out, 1);
  duck.line(20, 11, 25, 13, out, 1);

  // Back left wing
  duck.ellipse(15, 28, 2.5, 4.2, deep);

  root.composite(duck, 0, bob);

  // Gleaming Silver Chef Knife + gripping wing
  const knife = new PixelBuffer();
  if (f.frame === 'action0') {
    // Raised high ready to chop!
    // Wing gripping handle
    knife.ellipse(30, 22, 3.2, 2.4, white);
    knife.rect(31, 18, 3, 5, '#78350f');
    knife.pset(32, 19, '#fbbf24');
    knife.pset(32, 21, '#fbbf24');
    // Broad gleaming blade pointing up-right
    knife.tri(31, 18, 34, 5, 40, 13, '#e2e8f0');
    knife.tri(32, 17, 34, 6, 37, 15, '#f8fafc');
    knife.line(31, 17, 34, 5, '#94a3b8', 1);
    knife.addOutline(out);
    // Red anger aura sparkle
    knife.stamp(13, 8, SPARKLE_4PT, { W: '#ffffff', Y: '#ef4444' });
  } else if (f.frame === 'action1') {
    // Slashing forward/down with crimson slash arc!
    knife.ellipse(30, 27, 3.2, 2.4, white);
    knife.rect(31, 25, 4, 2, '#78350f');
    knife.pset(32, 26, '#fbbf24');
    // Blade extended forward
    knife.tri(34, 24, 44, 24, 42, 30, '#e2e8f0');
    knife.line(34, 24, 44, 24, '#f8fafc', 1);
    knife.line(35, 29, 42, 29, '#94a3b8', 1);
    knife.addOutline(out);
    // Crimson slash glare arc
    knife.line(37, 13, 44, 21, '#ef4444', 2);
    knife.line(39, 15, 45, 23, '#fca5a5', 1);
  } else {
    // Idle / walk holding large upright chef knife
    const sway = f.isAlt ? 1 : 0;
    knife.ellipse(29, 27, 3.0, 2.4, white);
    knife.rect(31, 24 + sway, 3, 5, '#78350f');
    knife.pset(32, 25 + sway, '#fbbf24');
    knife.pset(32, 27 + sway, '#fbbf24');
    // Large silver chef blade
    knife.rect(31, 13 + sway, 5, 11, '#e2e8f0');
    knife.tri(31, 13 + sway, 31, 10 + sway, 36, 13 + sway, '#e2e8f0');
    knife.line(35, 13 + sway, 35, 23 + sway, '#f8fafc', 1);
    knife.line(31, 11 + sway, 31, 23 + sway, '#94a3b8', 1);
    knife.addOutline(out);
  }

  root.composite(knife, 0, bob);
};

/**
 * 4. Capybara Chill (`capybara-chill`)
 * Warm cocoa-brown zen capybara sitting inside slatted wooden onsen tub
 * with glowing cyan water & ripples, balancing orange tangerine + leaf on head!
 */
const drawCapybaraChill: CharacterRenderer = (root, f) => {
  const out = '#292524';
  const fur = '#a16207';
  const furHi = '#ca8a04';
  const furSh = '#713f12';
  const snout = '#78350f';
  const wood = '#b45309';
  const woodDk = '#78350f';
  const hoop = '#fde68a';
  const hoopSh = '#eab308';
  const water = '#38bdf8';
  const waterHi = '#bae6fd';
  const waterDk = '#0284c7';

  const capyBob = f.isAlt ? 1 : 0;
  const tangBounce = f.isAction ? (f.isAlt ? -2 : 0) : f.isAlt ? -1 : 0;

  // Back wooden tub rim + cyan bath water
  const tubBack = new PixelBuffer();
  tubBack.ellipse(24, 27, 14, 3.8, woodDk);
  tubBack.ellipse(24, 27, 12.5, 2.8, water);
  tubBack.addOutline(out);
  root.composite(tubBack, 0, 0);

  // Capybara emerging from the bath
  const capy = new PixelBuffer();
  capy.ellipse(24, 24, 8, 5.5, fur);
  // Head
  capy.ellipse(24, 17, 7.6, 5.4, fur);
  capy.ellipse(22, 15, 5, 3, furHi);
  // Rounded capybara ears
  capy.circle(18, 12, 2.0, furSh);
  capy.circle(30, 12, 2.0, furSh);
  capy.addOutline(out);

  // Snout shading
  capy.ellipse(24, 19.5, 4.2, 2.5, snout);
  // Calm nostrils & zen line mouth
  capy.pset(22, 19, '#451a03');
  capy.pset(26, 19, '#451a03');
  capy.line(23, 21, 25, 21, '#451a03', 1);
  // Peaceful half-closed horizontal eyes `--`
  capy.rect(18, 16, 3, 1, '#1c1917');
  capy.rect(27, 16, 3, 1, '#1c1917');
  // Rosy warm bath cheeks
  capy.rect(17, 18, 2, 1, '#fb923c');
  capy.rect(29, 18, 2, 1, '#fb923c');

  root.composite(capy, 0, capyBob);

  // Tangerine with green leaf balanced on top of head!
  const tang = new PixelBuffer();
  tang.ellipse(24, 9, 3.2, 2.6, '#f97316');
  tang.ellipse(23, 8, 1.6, 1.2, '#fb923c');
  tang.pset(22, 8, '#fde047');
  // Green leaf
  tang.tri(24, 6, 27, 4, 28, 6, '#22c55e');
  tang.pset(26, 5, '#4ade80');
  tang.addOutline(out);
  root.composite(tang, 0, capyBob + tangBounce);

  // Foreground cyan water ripples + slatted wooden onsen tub
  const tubFront = new PixelBuffer();
  // Water surface in front of chest
  tubFront.rect(12, 26, 24, 3, water);
  tubFront.rect(14, 26, 20, 1, waterDk);
  // Animated cyan/white water ripples
  const rShift = f.isAlt ? 2 : 0;
  tubFront.rect(14 + rShift, 27, 5, 1, waterHi);
  tubFront.rect(27 - rShift, 28, 6, 1, waterHi);
  tubFront.pset(23, 27, '#ffffff');

  // Wooden tub front wall
  tubFront.rect(10, 29, 28, 11, wood);
  tubFront.ellipse(24, 40, 14, 2.2, woodDk);
  // Vertical wooden stave lines
  for (let sx = 13; sx <= 35; sx += 4) {
    tubFront.rect(sx, 29, 1, 12, woodDk);
  }
  // Golden-cream metal hoops wrapping tub
  tubFront.rect(10, 31, 28, 2, hoop);
  tubFront.rect(10, 32, 28, 1, hoopSh);
  tubFront.rect(10, 37, 28, 2, hoop);
  tubFront.rect(10, 38, 28, 1, hoopSh);
  // Hoop rivets
  for (const rx of [13, 21, 27, 35]) {
    tubFront.pset(rx, 31, '#78350f');
    tubFront.pset(rx, 37, '#78350f');
  }
  tubFront.addOutline(out);
  root.composite(tubFront, 0, 0);

  // Rising steam puffs on action / idle1
  if (f.isAction || f.isAlt) {
    const steamOff = f.isAlt ? -2 : 0;
    const steamColor = '#f0f9ff';
    const steamShade = '#bae6fd';
    // Left steam curl
    root.circle(10, 18 + steamOff, 1.5, steamShade);
    root.circle(11, 14 + steamOff, 1.8, steamColor);
    if (f.isAction) {
      root.circle(9, 9 + steamOff, 2.0, steamColor);
    }
    // Right steam curl
    root.circle(38, 17 - steamOff, 1.5, steamShade);
    root.circle(37, 12 + steamOff, 1.8, steamColor);
    if (f.isAction) {
      root.circle(39, 8 + steamOff, 2.0, steamColor);
    }
  }
};

/**
 * 5. Cheems Cơ Bắp (`cheems-buff`)
 * Iconic golden Cheems head perched on a HUGE hilariously ripped muscular upper body
 * (pecs, 6-pack abs, bulging biceps), holding upright wooden BONK baseball bat!
 */
const drawCheemsBuff: CharacterRenderer = (root, f) => {
  const out = '#422006';
  const fur = '#eab308';
  const furHi = '#facc15';
  const muscle = '#ca8a04';
  const cream = '#fef9c3';
  const batWood = '#d97706';
  const batDk = '#92400e';
  const batHi = '#fde68a';

  const bob = f.bobY;

  // Tiny meme legs!
  const legs = new PixelBuffer();
  const lStep = f.isWalk ? (f.isAlt ? -1 : 1) : 0;
  legs.rect(17, 33, 4, 7 + lStep, fur);
  legs.rect(25, 33, 4, 7 - lStep, fur);
  legs.ellipse(18, 40 + lStep, 2.5, 1.4, cream);
  legs.ellipse(28, 40 - lStep, 2.5, 1.4, cream);
  legs.addOutline(out);
  root.composite(legs, 0, bob);

  // Huge ripped muscular torso & flexing arms
  const body = new PixelBuffer();
  // Broad V-taper torso
  body.tri(12, 18, 34, 18, 27, 34, fur);
  body.tri(12, 18, 27, 34, 19, 34, fur);
  body.ellipse(23, 21, 11.5, 5.2, furHi);
  // Left bulging bicep & forearm
  body.circle(10.5, 22, 4.2, furHi);
  body.circle(9.5, 27, 3.6, fur);
  body.circle(12, 29, 2.4, cream);
  // Right bulging bicep & forearm
  const rightArmLift = f.frame === 'action0' ? -3 : f.frame === 'action1' ? 2 : 0;
  body.circle(35.5, 22 + rightArmLift, 4.2, furHi);
  body.circle(36.5, 26 + rightArmLift, 3.5, fur);
  body.circle(36, 25 + rightArmLift, 2.4, cream);

  body.addOutline(out);

  // Sculpted pecs & 6-pack abs shading!
  body.line(15, 23, 22, 23, muscle, 1);
  body.line(24, 23, 31, 23, muscle, 1);
  body.line(23, 20, 23, 23, muscle, 1);
  // Highlight on top of pecs
  body.rect(16, 20, 5, 1, cream);
  body.rect(25, 20, 5, 1, cream);
  // 6-pack abs
  body.rect(20, 25, 2, 2, muscle);
  body.rect(24, 25, 2, 2, muscle);
  body.rect(20, 28, 2, 2, muscle);
  body.rect(24, 28, 2, 2, muscle);
  body.rect(20, 31, 2, 2, muscle);
  body.rect(24, 31, 2, 2, muscle);
  // Bicep vein/crease
  body.line(10, 21, 12, 24, muscle, 1);
  body.line(34, 21 + rightArmLift, 36, 24 + rightArmLift, muscle, 1);

  root.composite(body, 0, bob);

  // Iconic compact Cheems head on top of huge traps
  const head = new PixelBuffer();
  head.ellipse(23, 13, 6.2, 5.0, fur);
  head.ellipse(21, 11.5, 4, 3, furHi);
  // Small shiba ears
  head.tri(17, 10, 18, 6, 21, 9, fur);
  head.tri(25, 9, 28, 6, 29, 10, fur);
  head.addOutline(out);
  // Cream muzzle
  head.ellipse(24.5, 14.5, 3.8, 2.4, cream);
  // Squinted dark Cheems meme eyes
  head.rect(19, 11, 2, 1, '#1c1917');
  head.pset(20, 12, '#1c1917');
  head.rect(25, 11, 2, 1, '#1c1917');
  head.pset(26, 12, '#1c1917');
  // Tiny dark nose & smirk
  head.rect(25, 13, 2, 1, out);
  head.line(23, 15, 26, 15, out, 1);
  root.composite(head, 0, bob);

  // Wooden BONK Baseball Bat
  const bat = new PixelBuffer();
  if (f.frame === 'action0') {
    // Wound back behind right shoulder
    bat.line(36, 22, 28, 7, batWood, 3);
    bat.line(35, 20, 29, 8, batHi, 1);
    bat.line(37, 24, 39, 27, batDk, 2);
    bat.addOutline(out);
  } else if (f.frame === 'action1') {
    // Swung forward hard with golden BONK shockwave!
    bat.line(34, 26, 45, 21, batWood, 3);
    bat.line(35, 25, 44, 21, batHi, 1);
    bat.line(31, 27, 34, 26, batDk, 2);
    bat.addOutline(out);
    // Golden BONK shock glint
    bat.stamp(41, 14, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    bat.line(43, 18, 46, 16, '#fde047', 1);
    bat.line(44, 25, 47, 27, '#fde047', 1);
  } else {
    // Upright wooden bat held proudly
    const sway = f.isAlt ? -1 : 0;
    bat.line(37, 24, 39 + sway, 6, batWood, 3);
    bat.line(37, 22, 39 + sway, 7, batHi, 1);
    bat.rect(36, 24, 2, 4, batDk);
    bat.addOutline(out);
  }
  root.composite(bat, 0, bob);
};

/**
 * 6. Mèo Bongo (`meo-bongo`)
 * Plump white round cat with rosy cheeks behind a crisp desk,
 * alternating paws slamming a pair of wooden bongo drums + floating pixel musical notes!
 */
const drawMeoBongo: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const white = '#ffffff';
  const shade = '#e2e8f0';
  const cheek = '#fda4af';
  const drumShell = '#d97706';
  const drumRim = '#92400e';
  const drumHead = '#fef3c7';
  const deskTop = '#f8fafc';
  const deskFront = '#cbd5e1';

  const catBob = f.isAlt ? 1 : 0;

  // Cat head & plump shoulders behind desk
  const cat = new PixelBuffer();
  cat.ellipse(24, 25, 9.5, 6, white);
  cat.ellipse(24, 17, 9.2, 7.2, white);
  cat.ellipse(26, 20, 6.5, 4, shade);
  // Cat ears
  cat.tri(15, 14, 16, 8, 21, 11, white);
  cat.tri(33, 14, 32, 8, 27, 11, white);
  cat.addOutline(out);
  // Pink inner ears
  cat.tri(16.5, 13, 17, 10, 19.5, 12, cheek);
  cat.tri(31.5, 13, 31, 10, 28.5, 12, cheek);
  // Rosy cheeks
  cat.rect(16, 18, 3, 2, cheek);
  cat.rect(29, 18, 3, 2, cheek);
  // Cheerful eyes
  cat.circle(20, 16, 1.5, out);
  cat.circle(28, 16, 1.5, out);
  cat.pset(19, 15, '#ffffff');
  cat.pset(27, 15, '#ffffff');
  // Cute ':3' cat mouth
  cat.pset(22, 19, out);
  cat.pset(23, 20, out);
  cat.pset(24, 19, out);
  cat.pset(25, 20, out);
  cat.pset(26, 19, out);
  root.composite(cat, 0, catBob);

  // Crisp Desk
  const desk = new PixelBuffer();
  desk.rect(6, 29, 36, 4, deskTop);
  desk.rect(6, 33, 36, 7, deskFront);
  desk.rect(7, 33, 34, 1, '#94a3b8');
  desk.addOutline(out);
  root.composite(desk, 0, 0);

  // Pair of Wooden Bongo Drums on the desk
  const bongos = new PixelBuffer();
  const leftHit = f.isAlt;
  const rightHit = !f.isAlt;

  // Left bongo (slightly larger)
  const ly = leftHit ? 28 : 27;
  bongos.rect(10, ly, 9, 8, drumShell);
  bongos.rect(12, ly + 2, 2, 6, '#b45309');
  bongos.rect(16, ly + 2, 2, 6, '#b45309');
  bongos.rect(10, ly + 1, 9, 1, drumRim);
  bongos.ellipse(14.5, ly, 4.5, 2.0, drumHead);

  // Right bongo (slightly smaller)
  const ry = rightHit ? 28 : 27;
  bongos.rect(29, ry, 8, 8, drumShell);
  bongos.rect(31, ry + 2, 2, 6, '#b45309');
  bongos.rect(35, ry + 2, 1, 6, '#b45309');
  bongos.rect(29, ry + 1, 8, 1, drumRim);
  bongos.ellipse(33, ry, 4.0, 1.8, drumHead);

  bongos.addOutline(out);
  root.composite(bongos, 0, 0);

  // Alternating drumming paws!
  const paws = new PixelBuffer();
  const lpY = leftHit ? 26 : 21;
  const rpY = rightHit ? 26 : 21;

  // Left paw
  paws.line(18, 25, 14, lpY, white, 3);
  paws.circle(14, lpY, 2.2, white);
  // Right paw
  paws.line(30, 25, 34, rpY, white, 3);
  paws.circle(34, rpY, 2.2, white);
  paws.addOutline(out);
  // Pink paw pads when raised!
  if (!leftHit) paws.pset(14, lpY, cheek);
  if (!rightHit) paws.pset(34, rpY, cheek);
  root.composite(paws, 0, 0);

  // Impact burst on slammed drum
  if (leftHit) {
    root.pset(11, 24, '#facc15');
    root.pset(17, 24, '#facc15');
  } else {
    root.pset(30, 24, '#facc15');
    root.pset(36, 24, '#facc15');
  }

  // Floating colorful pixel musical notes!
  if (f.isAction || f.isWalk || f.isAlt) {
    const floatY = f.isAlt ? -1 : 0;
    root.stamp(6, 5 + floatY, MUSIC_NOTE_SINGLE, { K: out, C: '#f43f5e' });
    root.stamp(35, 4 - floatY, MUSIC_NOTE_DOUBLE, { K: out, C: '#38bdf8' });
    if (f.isAction) {
      root.stamp(21, 1 + floatY, MUSIC_NOTE_SINGLE, { K: out, C: '#facc15' });
    }
  }
};

/**
 * 7. Tiểu Kỳ Lân (`tieu-ky-lan`)
 * Mint-jade mythical chibi Qilin, two golden curved antlers + central horn,
 * curly lavender-mint cloud mane, sparkling violet anime eyes, scaly flank shimmer, golden hooves.
 */
const drawTieuKyLan: CharacterRenderer = (root, f) => {
  const out = '#064e3b';
  const jade = '#6ee7b7';
  const jadeHi = '#a7f3d0';
  const jadeSh = '#34d399';
  const belly = '#d1fae5';
  const gold = '#fde047';
  const goldSh = '#f59e0b';
  const mane1 = '#a78bfa';
  const mane2 = '#99f6e4';
  const mane3 = '#fbcfe8';

  const bob = f.bobY;

  // Fluffy curled tail behind
  const tail = new PixelBuffer();
  const wag = f.isAlt ? -2 : 0;
  tail.circle(13, 30 + wag, 3.0, mane1);
  tail.circle(11, 27 + wag, 2.5, mane2);
  tail.circle(14, 26 + wag, 2.0, mane3);
  tail.addOutline(out);
  root.composite(tail, 0, bob);

  // Body & golden hooves
  const body = new PixelBuffer();
  const lStep = f.isWalk ? (f.isAlt ? -2 : 1) : 0;
  const rStep = f.isWalk ? (f.isAlt ? 1 : -2) : 0;
  // Legs + golden hooves
  body.rect(18, 33, 3, 5 + lStep, jade);
  body.rect(18, 38 + lStep, 3, 2, gold);
  body.rect(27, 33, 3, 5 + rStep, jadeSh);
  body.rect(27, 38 + rStep, 3, 2, goldSh);
  // Chubby Qilin torso
  body.ellipse(24, 30, 7.5, 6.2, jade);
  body.ellipse(24, 31, 4.5, 4.5, belly);
  // Front hooves
  body.ellipse(17, 29, 2.0, 3.0, jadeHi);
  body.pset(17, 32, gold);
  body.ellipse(31, 29, 2.0, 3.0, jade);
  body.pset(31, 32, gold);
  body.addOutline(out);
  // Scaly flank shimmer
  body.pset(19, 28, gold);
  body.pset(20, 30, jadeSh);
  body.pset(28, 28, gold);
  body.pset(27, 30, jadeSh);
  root.composite(body, 0, bob);

  // Lush curly cloud mane around neck/head
  const mane = new PixelBuffer();
  for (const [mx, my, mc] of [
    [17, 22, mane1],
    [21, 23, mane2],
    [25, 23, mane3],
    [30, 22, mane1],
    [15, 19, mane2],
    [32, 19, mane2],
  ] as const) {
    mane.circle(mx, my, 2.8, mc);
  }
  mane.addOutline(out);
  root.composite(mane, 0, bob);

  // Head + golden antlers + central horn
  const head = new PixelBuffer();
  head.ellipse(24, 17, 8.2, 6.5, jade);
  head.ellipse(22, 15, 5.5, 4, jadeHi);
  // Ears
  head.tri(15, 15, 14, 10, 19, 13, jade);
  head.tri(33, 15, 34, 10, 29, 13, jade);
  // Two curved golden antlers
  head.line(19, 11, 17, 6, gold, 2);
  head.line(17, 8, 15, 7, goldSh, 1);
  head.line(29, 11, 31, 6, gold, 2);
  head.line(31, 8, 33, 7, goldSh, 1);
  // Central Qilin forehead horn
  head.tri(23, 12, 24, 7, 25, 12, gold);
  head.addOutline(out);

  // Big sparkling violet anime eyes!
  for (const ex of [20, 28]) {
    head.ellipse(ex, 17.5, 2.2, 2.5, '#4c1d95');
    head.ellipse(ex, 18, 1.8, 1.8, '#7c3aed');
    head.pset(ex - 1, 16, '#ffffff');
    head.pset(ex + 1, 19, '#e9d5ff');
  }
  // Cute snout & smile
  head.pset(23, 20, jadeSh);
  head.pset(25, 20, jadeSh);
  head.pset(24, 21, out);

  root.composite(head, 0, bob);

  if (f.isAction) {
    root.stamp(7, 8, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    root.stamp(36, 7, SPARKLE_4PT, { W: '#ffffff', Y: '#a78bfa' });
  }
};

/**
 * 8. Tiểu Thanh Long (`tieu-thanh-long`)
 * Sky-blue chibi Eastern baby dragon, golden horns, teal bat wings, spiky dorsal fins,
 * hugging a GLOWING IRIDESCENT PEARL ORB in both front paws!
 */
const drawTieuThanhLong: CharacterRenderer = (root, f) => {
  const out = '#1e3a8a';
  const sky = '#38bdf8';
  const skyHi = '#7dd3fc';
  const skySh = '#0284c7';
  const belly = '#bae6fd';
  const teal = '#2dd4bf';
  const tealDk = '#0d9488';
  const horn = '#fef08a';

  const bob = f.bobY;

  // Teal bat-like wings behind shoulders
  const wings = new PixelBuffer();
  const flap = f.isAction || f.isAlt ? -2 : 0;
  wings.tri(16, 25, 7, 17 + flap, 9, 27 + flap, teal);
  wings.tri(15, 27, 9, 26 + flap, 12, 30 + flap, tealDk);
  wings.tri(32, 25, 41, 17 + flap, 39, 27 + flap, teal);
  wings.tri(33, 27, 39, 26 + flap, 36, 30 + flap, tealDk);
  wings.addOutline(out);
  root.composite(wings, 0, bob);

  // Curved dragon tail + spiky teal dorsal fins
  const tail = new PixelBuffer();
  tail.line(18, 35, 11, 34, sky, 4);
  tail.line(11, 34, 9, 28, skyHi, 3);
  tail.tri(12, 31, 10, 29, 14, 30, teal);
  tail.tri(9, 28, 7, 25, 11, 26, teal);
  tail.addOutline(out);
  root.composite(tail, 0, bob);

  // Dragon body & segmented belly
  const body = new PixelBuffer();
  body.rect(18, 36, 4, 4, sky);
  body.rect(26, 36, 4, 4, skySh);
  body.ellipse(24, 30, 8, 7, sky);
  body.ellipse(24, 31, 5, 5.5, belly);
  body.addOutline(out);
  // Belly scale ridges
  body.line(21, 29, 27, 29, skySh, 1);
  body.line(21, 32, 27, 32, skySh, 1);
  body.line(21, 35, 27, 35, skySh, 1);
  root.composite(body, 0, bob);

  // Dragon Head + Golden Horns
  const head = new PixelBuffer();
  head.ellipse(24, 16, 8.2, 6.2, sky);
  head.ellipse(22, 14, 5.5, 4, skyHi);
  // Snout cheeks
  head.ellipse(24, 19, 6, 3, skyHi);
  // Golden branched horns
  head.line(19, 11, 16, 6, horn, 2);
  head.pset(18, 7, horn);
  head.line(29, 11, 32, 6, horn, 2);
  head.pset(30, 7, horn);
  // Teal cheek fins
  head.tri(15, 16, 12, 14, 15, 19, teal);
  head.tri(33, 16, 36, 14, 33, 19, teal);
  head.addOutline(out);
  // Eyes
  head.circle(20, 16, 1.8, '#0f172a');
  head.circle(28, 16, 1.8, '#0f172a');
  head.pset(19, 15, '#ffffff');
  head.pset(27, 15, '#ffffff');
  // Whiskers/nostrils
  head.pset(22, 19, out);
  head.pset(26, 19, out);
  root.composite(head, 0, bob);

  // Glowing Iridescent Pearl Orb hugged in both front paws!
  const orb = new PixelBuffer();
  const pulse = f.isAction && f.isAlt ? 0.6 : 0;
  orb.circle(24, 29, 4.4 + pulse, '#38bdf8');
  orb.circle(24, 29, 3.6, '#e0f2fe');
  orb.circle(23, 28, 2.0, '#ffffff');
  orb.pset(25, 31, '#a5f3fc');
  // Front paws hugging left & right of orb
  orb.ellipse(18.5, 29, 2.3, 2.0, skyHi);
  orb.ellipse(29.5, 29, 2.3, 2.0, sky);
  orb.addOutline(out);
  root.composite(orb, 0, bob);

  if (f.isAction) {
    root.stamp(22, 1, SPARKLE_4PT, { W: '#ffffff', Y: '#a5f3fc' });
    root.pset(17, 25, '#ffffff');
    root.pset(31, 25, '#ffffff');
  }
};

/**
 * 9. Hồ Ly Chín Đuôi (`ho-ly-chin-duoi`)
 * Snow-white mystical Kitsune fox, tall pink-tipped ears, smiling `^ ^` eyes,
 * red ribbon bow collar + golden bell, grand fan of NINE fluffy white-and-pink-tipped tails!
 */
const drawHoLyChinDuoi: CharacterRenderer = (root, f) => {
  const out = '#831843';
  const white = '#ffffff';
  const pinkSoft = '#ffe4e6';
  const pinkTip = '#f472b6';
  const red = '#ef4444';
  const gold = '#facc15';

  const bob = f.bobY;

  // Grand fan of NINE fluffy tails behind!
  const tails = new PixelBuffer();
  const spread = f.isAction ? 1.12 : 1.0;
  const sway = f.isAlt ? 1 : 0;
  const angles = [-1.25, -0.95, -0.65, -0.32, 0, 0.32, 0.65, 0.95, 1.25];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i] * spread;
    const len = i === 4 ? 17 : i % 2 === 0 ? 16 : 15;
    const tx = 24 + Math.sin(a) * len + (i % 2 === 0 ? sway : -sway);
    const ty = 31 - Math.cos(a) * len;
    tails.line(24, 31, tx, ty, i % 2 === 0 ? white : pinkSoft, 3);
    tails.circle(tx, ty, 2.4, pinkTip);
    tails.circle(tx - Math.sin(a) * 1.5, ty + Math.cos(a) * 1.5, 2.2, white);
  }
  tails.addOutline(out);
  root.composite(tails, 0, bob);

  // Graceful seated white fox body
  const body = new PixelBuffer();
  body.ellipse(24, 32, 6.2, 6.5, white);
  body.ellipse(24, 33, 4.2, 4.5, pinkSoft);
  // Front paws
  body.ellipse(20.5, 38, 2.2, 1.8, white);
  body.ellipse(27.5, 38, 2.2, 1.8, white);
  body.addOutline(out);
  // Red ribbon bow collar + golden bell
  body.rect(19, 24, 10, 2, red);
  body.tri(18, 23, 22, 25, 18, 27, red);
  body.tri(30, 23, 26, 25, 30, 27, red);
  body.circle(24, 26, 1.6, gold);
  body.pset(23, 25, '#ffffff');
  root.composite(body, 0, bob);

  // Kitsune Head + Tall Ears
  const head = new PixelBuffer();
  head.ellipse(24, 18, 7.6, 5.8, white);
  head.ellipse(25, 20, 5.5, 3.5, pinkSoft);
  // Tall pointed fox ears
  head.tri(16, 15, 16, 6, 21, 12, white);
  head.tri(32, 15, 32, 6, 27, 12, white);
  // Pink ear tips
  head.tri(16, 9, 16, 6, 18.5, 9, pinkTip);
  head.tri(32, 9, 32, 6, 29.5, 9, pinkTip);
  head.addOutline(out);
  // Inner ear pink
  head.tri(17.5, 14, 17.5, 10, 19.8, 13, '#fbcfe8');
  head.tri(30.5, 14, 30.5, 10, 28.2, 13, '#fbcfe8');

  // Happy smiling pink-lashed crescent eyes `^ ^`
  for (const ex of [20, 28]) {
    head.pset(ex - 1, 17, '#be185d');
    head.pset(ex, 16, '#be185d');
    head.pset(ex + 1, 17, '#be185d');
  }
  // Rosy blush & tiny pink nose
  head.rect(17, 18, 2, 1, '#fda4af');
  head.rect(29, 18, 2, 1, '#fda4af');
  head.rect(23, 19, 2, 1, '#fb7185');
  head.pset(24, 20, out);

  root.composite(head, 0, bob);

  if (f.isAction) {
    // Floating sakura petals
    root.rect(7, f.isAlt ? 11 : 13, 2, 2, pinkTip);
    root.rect(39, f.isAlt ? 14 : 11, 2, 2, '#fbcfe8');
    root.pset(13, 5, '#fbcfe8');
    root.pset(34, 6, pinkTip);
  }
};

/**
 * 10. Tiểu Phượng Hoàng (`tieu-phuong-hoang`)
 * Fiery orange-red chibi Phoenix, tall golden-tipped flame crown crest,
 * outstretched multi-layered flame wings (crimson, orange, gold), golden beak & talons!
 */
const drawTieuPhuongHoang: CharacterRenderer = (root, f) => {
  const out = '#7c2d12';
  const crimson = '#dc2626';
  const orange = '#f97316';
  const orangeDk = '#ea580c';
  const gold = '#fde047';
  const amber = '#fbbf24';

  const bob = f.bobY;

  // Flowing flame tail plumage behind
  const tail = new PixelBuffer();
  tail.tri(20, 34, 28, 34, 24, 42, crimson);
  tail.tri(21, 34, 27, 34, 24, 39, orange);
  tail.tri(22, 34, 26, 34, 24, 37, gold);
  tail.addOutline(out);
  root.composite(tail, 0, bob);

  // Multi-layered outstretched flame wings!
  const wings = new PixelBuffer();
  const wingLift = f.isAction ? -4 : f.isAlt ? -2 : 0;
  // Left wing (crimson outer -> orange mid -> gold inner)
  wings.tri(18, 25, 3, 15 + wingLift, 7, 29 + wingLift, crimson);
  wings.tri(18, 26, 7, 19 + wingLift, 11, 29 + wingLift, orange);
  wings.tri(18, 27, 11, 22 + wingLift, 15, 29 + wingLift, gold);
  // Right wing
  wings.tri(30, 25, 45, 15 + wingLift, 41, 29 + wingLift, crimson);
  wings.tri(30, 26, 41, 19 + wingLift, 37, 29 + wingLift, orange);
  wings.tri(30, 27, 37, 22 + wingLift, 33, 29 + wingLift, gold);
  wings.addOutline(out);
  root.composite(wings, 0, bob);

  // Phoenix body, golden chest, talons, head & flame crown crest
  const bird = new PixelBuffer();
  // Talons
  bird.rect(19, 36, 2, 3, amber);
  bird.rect(17, 39, 5, 1, amber);
  bird.rect(27, 36, 2, 3, amber);
  bird.rect(26, 39, 5, 1, amber);
  // Torso
  bird.ellipse(24, 29, 7.2, 6.8, orange);
  bird.ellipse(24, 30, 4.5, 5.0, gold);
  // Head
  bird.ellipse(24, 18, 7.0, 5.8, orange);
  bird.ellipse(24, 19, 5.5, 3.8, orangeDk);
  // Tall 3-plume flame crown crest!
  bird.tri(21, 13, 18, 6, 23, 12, crimson);
  bird.tri(22, 12, 24, 3, 26, 12, gold);
  bird.tri(25, 12, 30, 6, 27, 13, crimson);
  bird.pset(24, 4, '#ffffff');
  bird.addOutline(out);

  // Bold phoenix eyes & golden beak
  bird.circle(20, 17, 1.8, '#1e293b');
  bird.circle(28, 17, 1.8, '#1e293b');
  bird.pset(19, 16, '#ffffff');
  bird.pset(27, 16, '#ffffff');
  bird.tri(22, 19, 26, 19, 24, 22, gold);
  bird.pset(24, 22, amber);

  root.composite(bird, 0, bob);

  if (f.isAction) {
    root.stamp(6, 7, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    root.stamp(37, 7, SPARKLE_4PT, { W: '#ffffff', Y: '#f97316' });
  }
};

/**
 * 11. Mèo Thần Tài (`meo-than-tai`)
 * Cute Calico Maneki-Neko (cream-white with orange & dark chocolate patches),
 * red collar + big golden bell, white angel wings on back, waving raised lucky paw!
 */
const drawMeoThanTai: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const cream = '#fffbeb';
  const creamSh = '#fef3c7';
  const orange = '#f97316';
  const choco = '#57534e';
  const red = '#ef4444';
  const gold = '#fbbf24';
  const wingSky = '#e0f2fe';

  const bob = f.bobY;

  // Cute White Angel Wings behind shoulders
  const wings = new PixelBuffer();
  const flap = f.isAlt ? -2 : 0;
  wings.ellipse(11, 25 + flap, 5.2, 3.2, '#ffffff');
  wings.ellipse(10, 26 + flap, 4.0, 2.0, wingSky);
  wings.ellipse(37, 25 + flap, 5.2, 3.2, '#ffffff');
  wings.ellipse(38, 26 + flap, 4.0, 2.0, wingSky);
  wings.addOutline(out);
  root.composite(wings, 0, bob);

  // Plump Maneki-Neko body & raised waving paw
  const cat = new PixelBuffer();
  cat.ellipse(24, 31, 8.2, 7.2, cream);
  cat.ellipse(24, 33, 6.2, 4.5, creamSh);
  // Bottom seated paws
  cat.ellipse(19, 38, 2.6, 1.8, cream);
  cat.ellipse(29, 38, 2.6, 1.8, cream);
  // Left resting paw
  cat.ellipse(17, 30, 2.3, 3.0, cream);
  // Right raised waving lucky paw!
  const waveY = f.isAction ? (f.isAlt ? 16 : 19) : f.isAlt ? 18 : 20;
  cat.line(30, 28, 34, waveY, cream, 4);
  cat.circle(34, waveY, 2.6, cream);

  // Head + ears
  cat.ellipse(24, 18, 8.6, 6.6, cream);
  cat.tri(15, 15, 16, 8, 21, 12, orange);
  cat.tri(33, 15, 32, 8, 27, 12, choco);
  cat.addOutline(out);

  // Calico forehead patches!
  cat.ellipse(18, 14, 3.5, 2.2, orange);
  cat.ellipse(30, 14, 3.5, 2.2, choco);
  // Inner pink ears
  cat.tri(16.5, 14, 17, 10, 19, 13, '#fda4af');
  cat.tri(31.5, 14, 31, 10, 29, 13, '#fda4af');

  // Red collar & big golden bell
  cat.rect(18, 24, 12, 2, red);
  cat.circle(24, 26, 2.2, gold);
  cat.pset(23, 25, '#ffffff');
  cat.pset(24, 27, out);

  // Happy eyes, pink blush cheeks & `:3` mouth
  for (const ex of [20, 28]) {
    cat.circle(ex, 17, 1.4, out);
    cat.pset(ex - 1, 16, '#ffffff');
  }
  cat.rect(17, 19, 2, 1, '#fda4af');
  cat.rect(29, 19, 2, 1, '#fda4af');
  cat.pset(24, 18, '#fb7185');
  cat.pset(22, 20, out);
  cat.pset(24, 20, out);
  cat.pset(26, 20, out);
  // Pink paw pad on raised lucky paw
  cat.pset(34, waveY, '#fda4af');

  root.composite(cat, 0, bob);

  if (f.isAction) {
    root.stamp(35, 7, SPARKLE_4PT, { W: '#ffffff', Y: '#fbbf24' });
    root.stamp(8, 10, SPARKLE_4PT, { W: '#ffffff', Y: '#fbbf24' });
  }
};

/**
 * 12. Robot Thú Cưng (`robot-thu-cung`)
 * Sleek white-silver chibi robo-kitty, cat ears with cyan LED accents,
 * glossy dark navy face screen displaying glowing cyan `^w^` eyes, cyan heart chest core!
 */
const drawRobotThuCung: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const armor = '#e2e8f0';
  const armorHi = '#f8fafc';
  const armorSh = '#94a3b8';
  const joint = '#334155';
  const screen = '#0f172a';
  const cyan = '#22d3ee';
  const cyanHi = '#a5f3fc';

  const bob = f.bobY;

  // Metallic tail with glowing cyan tip
  const tail = new PixelBuffer();
  const tailY = f.isAlt ? -2 : 0;
  tail.line(31, 34, 37, 30 + tailY, armorSh, 2);
  tail.circle(38, 28 + tailY, 2.0, cyan);
  tail.addOutline(out);
  root.composite(tail, 0, bob);

  // Articulated robo-kitty torso & limbs
  const body = new PixelBuffer();
  const lStep = f.isWalk ? (f.isAlt ? -1 : 1) : 0;
  // Legs + joints
  body.rect(19, 34, 3, 2, joint);
  body.rect(18, 36 + lStep, 4, 4, armor);
  body.rect(26, 34, 3, 2, joint);
  body.rect(26, 36 - lStep, 4, 4, armorSh);
  // Rounded silver torso
  body.ellipse(24, 30, 7.2, 6.0, armor);
  body.ellipse(22, 28, 4.5, 3.5, armorHi);
  // Arms with dark joints
  body.rect(15, 26, 2, 2, joint);
  body.ellipse(14, 30, 2.0, 2.8, armorHi);
  body.rect(31, 26, 2, 2, joint);
  body.ellipse(34, 30, 2.0, 2.8, armor);
  body.addOutline(out);

  // Glowing cyan heart/chest reactor core!
  const coreColor = f.isAction && f.isAlt ? cyanHi : cyan;
  body.rect(22, 29, 2, 2, coreColor);
  body.rect(25, 29, 2, 2, coreColor);
  body.rect(22, 30, 5, 2, coreColor);
  body.rect(23, 32, 3, 1, coreColor);
  body.pset(24, 33, coreColor);
  body.pset(23, 30, '#ffffff');
  root.composite(body, 0, bob);

  // Sleek robo-kitty helmet + cat ears + cyan LED accents
  const head = new PixelBuffer();
  head.ellipse(24, 17, 9.2, 7.2, armor);
  head.ellipse(21, 14, 6.0, 4.0, armorHi);
  // Cat ears
  head.tri(15, 14, 15, 7, 20, 11, armor);
  head.tri(33, 14, 33, 7, 28, 11, armorSh);
  // Top antenna
  head.rect(23, 7, 2, 3, joint);
  head.circle(24, 6, 1.4, cyan);
  head.addOutline(out);

  // Cyan LED bars inside robo-ears
  head.line(16, 12, 17, 9, cyan, 1);
  head.line(32, 12, 31, 9, cyan, 1);

  // Glossy DARK NAVY FACE SCREEN
  head.ellipse(24, 17.5, 6.8, 4.4, screen);
  head.rect(18, 14, 12, 7, screen);
  // Subtle screen glass glint
  head.pset(19, 15, '#1e293b');
  head.pset(20, 14, '#334155');

  // Bright glowing CYAN PIXEL `^w^` EYES!
  const eyeC = f.isAction && f.isAlt ? '#ffffff' : cyan;
  // Left `^`
  head.pset(19, 17, eyeC);
  head.pset(20, 16, eyeC);
  head.pset(21, 17, eyeC);
  // Right `^`
  head.pset(27, 17, eyeC);
  head.pset(28, 16, eyeC);
  head.pset(29, 17, eyeC);
  // Center `w`
  head.pset(22, 18, cyanHi);
  head.pset(23, 19, cyanHi);
  head.pset(24, 18, cyanHi);
  head.pset(25, 19, cyanHi);
  head.pset(26, 18, cyanHi);

  root.composite(head, 0, bob);

  if (f.isAction) {
    // Holo scan pixels & sparkle
    root.line(11, f.isAlt ? 15 : 22, 13, f.isAlt ? 15 : 22, cyan, 1);
    root.line(35, f.isAlt ? 22 : 15, 37, f.isAlt ? 22 : 15, cyan, 1);
    root.stamp(35, 6, SPARKLE_4PT, { W: '#ffffff', Y: cyan });
  }
};

const CHARACTER_RENDERERS: Record<CharacterId, CharacterRenderer> = {
  'meo-huh': drawMeoHuh,
  'shiba-wheelchair': drawShibaWheelchair,
  'vit-cam-dao': drawVitCamDao,
  'capybara-chill': drawCapybaraChill,
  'cheems-buff': drawCheemsBuff,
  'meo-bongo': drawMeoBongo,
  'tieu-ky-lan': drawTieuKyLan,
  'tieu-thanh-long': drawTieuThanhLong,
  'ho-ly-chin-duoi': drawHoLyChinDuoi,
  'tieu-phuong-hoang': drawTieuPhuongHoang,
  'meo-than-tai': drawMeoThanTai,
  'robot-thu-cung': drawRobotThuCung,
};

// ============================================================================
// High-Resolution 48x48 Accessories, Locomotion Props & Combined Forms
// ============================================================================

function drawBackCombineAndLocomotion(
  root: PixelBuffer,
  locomotion: LocomotionMode,
  combinedForm: CombineFormId | null | undefined,
  anchor: CharacterAnchor
): void {
  if (combinedForm === 'dragon-lord') {
    const wings = new PixelBuffer();
    wings.tri(15, 22, 2, 11, 5, 27, '#581c87');
    wings.tri(14, 24, 5, 16, 9, 28, '#3b0764');
    wings.line(2, 11, 13, 21, '#dc2626', 1);
    wings.tri(33, 22, 46, 11, 43, 27, '#581c87');
    wings.tri(34, 24, 43, 16, 39, 28, '#3b0764');
    wings.line(46, 11, 35, 21, '#dc2626', 1);
    wings.addOutline('#0f172a');
    root.composite(wings, 0, 0);
  } else if (combinedForm === 'zen-capybara') {
    const aura = new PixelBuffer();
    const fy = anchor.feetRow - 2;
    aura.ellipse(24, fy, 17, 4, '#22c55e');
    aura.ellipse(24, fy - 1, 14, 3, '#86efac');
    // Lotus petals flanking
    aura.tri(9, fy, 5, fy - 6, 13, fy - 2, '#f472b6');
    aura.tri(39, fy, 43, fy - 6, 35, fy - 2, '#f472b6');
    aura.addOutline('#14532d');
    root.composite(aura, 0, 0);
  }

  if (locomotion === 'cloud') {
    const cloud = new PixelBuffer();
    const cy = anchor.feetRow;
    cloud.ellipse(15, cy, 6, 3.5, '#bae6fd');
    cloud.ellipse(24, cy - 1, 8, 4.2, '#e0f2fe');
    cloud.ellipse(33, cy, 6, 3.5, '#bae6fd');
    cloud.ellipse(24, cy + 2, 15, 2.2, '#7dd3fc');
    cloud.addOutline('#0369a1');
    root.composite(cloud, 0, 0);
  }
}

function drawFrontCombineOverlay(
  root: PixelBuffer,
  combinedForm: CombineFormId | null | undefined,
  anchor: CharacterAnchor
): void {
  if (!combinedForm) return;
  const layer = new PixelBuffer();

  if (combinedForm === 'loaf-cat') {
    // Giant toasted bread loaf wrapping the cat's torso & framing its face!
    const top = Math.min(24, anchor.feetRow - 13);
    layer.ellipse(24, top + 6, 12.5, 6.5, '#d97706');
    layer.rect(12, top + 5, 24, 8, '#b45309');
    layer.ellipse(24, top + 3, 11.5, 4.5, '#f59e0b');
    // Cream bread slice cut face framing front
    layer.ellipse(24, top + 8, 9.2, 4.2, '#fef3c7');
    layer.ellipse(24, top + 8, 7.5, 2.8, '#fde68a');
    // Toasted crust score marks
    layer.line(18, top + 1, 21, top + 3, '#92400e', 1);
    layer.line(26, top + 1, 29, top + 3, '#92400e', 1);
    layer.addOutline('#451a03');
  } else if (combinedForm === 'knight-duck') {
    const hy = anchor.headTopRow;
    const cx = anchor.eyeCenterCol;
    // Steel knight helmet + cyan plume
    layer.ellipse(cx, hy + 2, 9.5, 4.2, '#94a3b8');
    layer.rect(cx - 8, hy + 2, 16, 3, '#64748b');
    layer.rect(cx - 6, hy, 12, 2, '#cbd5e1');
    // Cyan crest plume
    layer.tri(cx - 2, hy - 1, cx + 1, hy - 6, cx + 6, hy - 1, '#38bdf8');
    layer.pset(cx + 1, hy - 4, '#bae6fd');
    layer.addOutline('#0f172a');
  } else if (combinedForm === 'zen-capybara') {
    const hy = anchor.headTopRow - 2;
    const cx = anchor.eyeCenterCol;
    // Floating blooming lotus blossom crown
    layer.rect(cx - 5, hy, 10, 2, '#22c55e');
    layer.tri(cx - 5, hy, cx - 7, hy - 4, cx - 2, hy, '#f472b6');
    layer.tri(cx + 5, hy, cx + 7, hy - 4, cx + 2, hy, '#f472b6');
    layer.tri(cx - 3, hy, cx, hy - 5, cx + 3, hy, '#fbcfe8');
    layer.pset(cx, hy - 2, '#fde047');
    layer.addOutline('#14532d');
  } else if (combinedForm === 'dragon-lord') {
    const hy = anchor.headTopRow - 1;
    const cx = anchor.eyeCenterCol;
    // Obsidian horned crown
    layer.rect(cx - 7, hy, 14, 3, '#3b0764');
    layer.tri(cx - 7, hy, cx - 9, hy - 6, cx - 4, hy, '#a855f7');
    layer.tri(cx + 7, hy, cx + 9, hy - 6, cx + 4, hy, '#a855f7');
    layer.rect(cx - 1, hy, 2, 2, '#f43f5e');
    layer.addOutline('#0f172a');
  }

  root.composite(layer, 0, 0);
}

function drawFrontLocomotion(
  root: PixelBuffer,
  locomotion: LocomotionMode,
  characterId: CharacterId,
  anchor: CharacterAnchor
): void {
  const fy = anchor.feetRow;
  const layer = new PixelBuffer();

  if (locomotion === 'skateboard') {
    // Sleek neon skateboard deck + trucks + cyan wheels
    layer.rect(10, fy, 28, 2, '#0f172a');
    layer.rect(12, fy, 24, 1, '#f97316');
    layer.line(10, fy, 8, fy - 2, '#38bdf8', 2);
    layer.line(38, fy, 40, fy - 2, '#38bdf8', 2);
    // Wheels
    layer.circle(15, fy + 3, 2.2, '#1e293b');
    layer.pset(15, fy + 3, '#22d3ee');
    layer.circle(33, fy + 3, 2.2, '#1e293b');
    layer.pset(33, fy + 3, '#22d3ee');
    layer.addOutline('#020617');
  } else if (locomotion === 'wheelchair') {
    if (characterId === 'shiba-wheelchair') {
      // Extra glowing turbo spokes highlight for the shiba chair
      root.pset(16, 31, '#fb923c');
      root.pset(22, 37, '#fb923c');
      root.pset(34, 39, '#fde047');
      return;
    }
    // Metallic silver spoked wheelchair around lower body
    layer.line(14, fy - 9, 16, fy - 2, '#64748b', 2);
    layer.rect(16, fy - 3, 16, 2, '#334155');
    layer.ring(17, fy, 5.2, 3.4, '#0f172a');
    layer.ring(17, fy, 3.6, 2.8, '#cbd5e1');
    layer.line(14, fy, 20, fy, '#94a3b8', 1);
    layer.line(17, fy - 3, 17, fy + 3, '#94a3b8', 1);
    layer.circle(33, fy + 2, 2.2, '#0f172a');
    layer.pset(33, fy + 2, '#cbd5e1');
    layer.addOutline('#0f172a');
  } else if (locomotion === 'cloud') {
    layer.ellipse(16, fy + 1, 5, 2, '#ffffff');
    layer.ellipse(24, fy + 1, 7, 2.2, '#ffffff');
    layer.ellipse(32, fy + 1, 5, 2, '#ffffff');
  }

  root.composite(layer, 0, 0);
}

function drawGlasses(root: PixelBuffer, glasses: GlassesId, anchor: CharacterAnchor): void {
  if (glasses === 'none') return;
  const layer = new PixelBuffer();
  const cx = Math.round(anchor.eyeCenterCol);
  const y0 = anchor.eyeRow;

  if (glasses === 'shades') {
    layer.rect(cx - 8, y0 - 1, 7, 4, '#09090b');
    layer.rect(cx - 1, y0, 2, 1, '#18181b');
    layer.rect(cx + 1, y0 - 1, 7, 4, '#09090b');
    // Gloss reflection
    layer.pset(cx - 6, y0, '#e2e8f0');
    layer.pset(cx - 5, y0 + 1, '#38bdf8');
    layer.pset(cx + 3, y0, '#e2e8f0');
    layer.pset(cx + 4, y0 + 1, '#38bdf8');
  } else if (glasses === 'pixel') {
    // Classic Deal-With-It stepped pixel shades
    layer.rect(cx - 9, y0 - 1, 18, 2, '#020617');
    layer.rect(cx - 8, y0 + 1, 6, 2, '#020617');
    layer.rect(cx + 2, y0 + 1, 6, 2, '#020617');
    layer.rect(cx - 6, y0, 2, 1, '#ffffff');
    layer.rect(cx + 4, y0, 2, 1, '#ffffff');
  }

  root.composite(layer, 0, 0);
}

function drawHat(root: PixelBuffer, hat: HatId, anchor: CharacterAnchor): void {
  if (hat === 'none') return;
  const layer = new PixelBuffer();
  const cx = Math.round(anchor.eyeCenterCol);
  const top = anchor.headTopRow;

  if (hat === 'party') {
    layer.tri(cx - 5, top, cx, top - 9, cx + 5, top, '#f43f5e');
    layer.rect(cx - 3, top - 3, 6, 1, '#fde047');
    layer.rect(cx - 2, top - 6, 4, 1, '#38bdf8');
    layer.circle(cx, top - 9, 1.5, '#ffffff');
    layer.addOutline('#1e293b');
  } else if (hat === 'crown') {
    layer.rect(cx - 6, top - 3, 12, 3, '#f59e0b');
    layer.tri(cx - 6, top - 3, cx - 6, top - 7, cx - 2, top - 3, '#fbbf24');
    layer.tri(cx - 2, top - 3, cx, top - 8, cx + 2, top - 3, '#fde047');
    layer.tri(cx + 2, top - 3, cx + 6, top - 7, cx + 6, top - 3, '#fbbf24');
    layer.addOutline('#451a03');
    layer.pset(cx, top - 2, '#ef4444');
    layer.pset(cx - 4, top - 2, '#38bdf8');
    layer.pset(cx + 4, top - 2, '#38bdf8');
  } else if (hat === 'wizard') {
    layer.ellipse(cx, top, 8.5, 1.5, '#312e81');
    layer.tri(cx - 5, top - 1, cx + 1, top - 9, cx + 5, top - 1, '#4338ca');
    layer.line(cx + 1, top - 9, cx + 5, top - 7, '#4f46e5', 2);
    layer.rect(cx - 5, top - 2, 10, 1, '#fbbf24');
    layer.addOutline('#0f172a');
  } else if (hat === 'tangerine') {
    layer.ellipse(cx, top - 3, 3.2, 2.5, '#f97316');
    layer.pset(cx - 1, top - 4, '#fde047');
    layer.tri(cx, top - 6, cx + 3, top - 8, cx + 4, top - 6, '#22c55e');
    layer.addOutline('#451a03');
  }

  root.composite(layer, 0, 0);
}

function drawHeldItem(root: PixelBuffer, held: HeldId, anchor: CharacterAnchor): void {
  if (held === 'none') return;
  const layer = new PixelBuffer();
  const hx = anchor.handCol;
  const hy = anchor.handRow;

  if (held === 'boba') {
    layer.rect(hx + 1, hy - 8, 2, 5, '#ec4899');
    layer.rect(hx - 2, hy - 4, 7, 8, '#fef3c7');
    layer.rect(hx - 2, hy + 1, 7, 3, '#d97706');
    layer.rect(hx - 3, hy - 5, 9, 2, '#f8fafc');
    layer.addOutline('#292524');
    // Tapioca pearls
    layer.pset(hx, hy + 2, '#1c1917');
    layer.pset(hx + 2, hy + 3, '#1c1917');
    layer.pset(hx + 4, hy + 2, '#1c1917');
  } else if (held === 'keyboard') {
    layer.rect(hx - 5, hy - 2, 12, 5, '#1e293b');
    layer.addOutline('#020617');
    layer.rect(hx - 4, hy - 1, 2, 1, '#38bdf8');
    layer.rect(hx - 1, hy - 1, 2, 1, '#f472b6');
    layer.rect(hx + 2, hy - 1, 2, 1, '#4ade80');
    layer.rect(hx + 5, hy - 1, 1, 1, '#facc15');
    layer.rect(hx - 3, hy + 1, 8, 1, '#cbd5e1');
  } else if (held === 'sword') {
    layer.rect(hx + 1, hy - 12, 3, 11, '#e2e8f0');
    layer.tri(hx + 1, hy - 12, hx + 2, hy - 15, hx + 3, hy - 12, '#ffffff');
    layer.line(hx + 2, hy - 11, hx + 2, hy - 2, '#94a3b8', 1);
    layer.rect(hx - 2, hy - 1, 9, 2, '#f59e0b');
    layer.rect(hx + 1, hy + 1, 3, 4, '#78350f');
    layer.addOutline('#0f172a');
  } else if (held === 'pencil') {
    layer.rect(hx + 1, hy - 11, 3, 9, '#facc15');
    layer.rect(hx + 1, hy - 13, 3, 2, '#f472b6');
    layer.rect(hx + 1, hy - 2, 3, 2, '#fed7aa');
    layer.pset(hx + 2, hy, '#1e293b');
    layer.addOutline('#1e293b');
  }

  root.composite(layer, 0, 0);
}

function renderAvatarToCanvas(
  ctx: CanvasRenderingContext2D,
  params: AvatarSpriteKeyParams,
  pixelOffsetX = 0,
  pixelOffsetY = 0
): void {
  const spec = getCharacterById(params.characterId);
  const anchor = CHARACTER_ANCHORS[spec.id] ?? CHARACTER_ANCHORS['meo-huh'];
  const locomotion = params.locomotion ?? 'walk';
  const hat = params.hat ?? 'none';
  const glasses = params.glasses ?? 'none';
  const held = params.held ?? 'none';
  const combinedForm = params.combinedForm ?? null;

  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.imageSmoothingEnabled = false;

  const buf = new PixelBuffer(GRID_SIZE, GRID_SIZE);
  const flags = getFrameFlags(params.frame);

  drawBackCombineAndLocomotion(buf, locomotion, combinedForm, anchor);
  const drawChar = CHARACTER_RENDERERS[spec.id] ?? drawMeoHuh;
  drawChar(buf, flags);
  drawFrontCombineOverlay(buf, combinedForm, anchor);
  drawFrontLocomotion(buf, locomotion, spec.id, anchor);
  drawGlasses(buf, glasses, anchor);
  drawHat(buf, hat, anchor);
  drawHeldItem(buf, held, anchor);

  buf.blit(ctx, PX, pixelOffsetX, pixelOffsetY);
}

// ============================================================================
// 12 Bespoke 24x24 Pixel Art Emotes (`96x96` PNG Data URLs)
// ============================================================================

function renderEmoteBuffer(emoteId: EmoteId, step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const bob = step === 1 ? -1 : 0;

  switch (emoteId) {
    case 'question': {
      const q = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Bold gold/amber `?`
      q.rect(8, 4 + bob, 8, 3, '#fde047');
      q.rect(7, 5 + bob, 3, 3, '#f59e0b');
      q.rect(14, 5 + bob, 3, 5, '#fde047');
      q.rect(11, 9 + bob, 4, 3, '#f59e0b');
      q.rect(10, 12 + bob, 3, 3, '#fde047');
      q.rect(10, 17 + bob, 3, 3, '#fde047');
      q.pset(9, 5 + bob, '#ffffff');
      q.pset(11, 17 + bob, '#ffffff');
      q.addOutline('#422006');
      // Cyan & white pixel sparkles
      q.pset(4, 6 - bob, '#38bdf8');
      q.pset(19, 12 + bob, '#38bdf8');
      q.pset(18, 4 - bob, '#ffffff');
      q.pset(5, 16 + bob, '#fde047');
      buf.composite(q, 0, 0);
      break;
    }

    case 'laugh': {
      const face = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      face.circle(12, 12 + bob, 8.2, '#facc15');
      face.circle(10, 10 + bob, 5.0, '#fde047');
      face.addOutline('#422006');
      // Squeezed `> <` laughing eyes
      face.pset(7, 9 + bob, '#1c1917');
      face.pset(8, 10 + bob, '#1c1917');
      face.pset(7, 11 + bob, '#1c1917');
      face.pset(17, 9 + bob, '#1c1917');
      face.pset(16, 10 + bob, '#1c1917');
      face.pset(17, 11 + bob, '#1c1917');
      // Big open laughing mouth
      face.rect(8, 13 + bob, 8, 4, '#7f1d1d');
      face.rect(9, 13 + bob, 6, 1, '#ffffff');
      face.rect(10, 15 + bob, 4, 2, '#ef4444');
      // Gushing cyan-blue tears left & right!
      face.line(6, 11 + bob, 2, 14 + bob, '#38bdf8', 2);
      face.pset(3, 13 + bob, '#bae6fd');
      face.line(18, 11 + bob, 22, 14 + bob, '#38bdf8', 2);
      face.pset(21, 13 + bob, '#bae6fd');
      buf.composite(face, 0, 0);
      break;
    }

    case 'thumbsup': {
      const hand = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Blue sleeve cuff
      hand.rect(4, 13 + bob, 4, 7, '#38bdf8');
      hand.rect(4, 13 + bob, 4, 2, '#7dd3fc');
      // Thumb pointing up
      hand.rect(10, 4 + bob, 4, 7, '#fde047');
      hand.rect(11, 5 + bob, 2, 4, '#fef9c3');
      // Palm & curled fingers
      hand.rect(8, 10 + bob, 11, 9, '#facc15');
      hand.rect(17, 10 + bob, 3, 2, '#f59e0b');
      hand.rect(17, 13 + bob, 3, 2, '#f59e0b');
      hand.rect(16, 16 + bob, 3, 2, '#f59e0b');
      hand.addOutline('#422006');
      // Shine rays
      if (step === 1) {
        hand.pset(7, 5, '#ffffff');
        hand.pset(16, 4, '#ffffff');
        hand.pset(21, 8, '#fde047');
      }
      buf.composite(hand, 0, 0);
      break;
    }

    case 'heart': {
      const h = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      const r = step === 1 ? 4.4 : 3.9;
      h.circle(8, 9, r, '#f43f5e');
      h.circle(16, 9, r, '#f43f5e');
      h.tri(4, 10, 20, 10, 12, step === 1 ? 21 : 20, '#e11d48');
      h.addOutline('#881337');
      // Multi-shaded interior highlight
      h.circle(7, 8, 1.5, '#fb7185');
      h.pset(6, 7, '#ffffff');
      h.pset(7, 7, '#ffffff');
      if (step === 1) {
        h.pset(3, 5, '#fda4af');
        h.pset(20, 5, '#fda4af');
      }
      buf.composite(h, 0, 0);
      break;
    }

    case 'angry': {
      const a = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Cross-vein anger mark `💢`
      // Top-left & bottom-right curved brackets
      a.line(6, 5 + bob, 10, 9 + bob, '#ef4444', 2);
      a.line(6, 9 + bob, 9, 9 + bob, '#ef4444', 2);
      a.line(14, 5 + bob, 18, 9 + bob, '#ef4444', 2);
      a.line(14, 9 + bob, 14, 5 + bob, '#ef4444', 2);
      a.line(6, 15 + bob, 10, 19 + bob, '#ef4444', 2);
      a.line(10, 15 + bob, 10, 19 + bob, '#ef4444', 2);
      a.line(14, 15 + bob, 18, 19 + bob, '#ef4444', 2);
      a.line(14, 15 + bob, 18, 15 + bob, '#ef4444', 2);
      // Inner highlight
      a.pset(8, 7 + bob, '#fca5a5');
      a.pset(16, 17 + bob, '#fca5a5');
      a.addOutline('#7f1d1d');
      // Steam puffs
      a.circle(4, 5 - bob, 1.5, '#f8fafc');
      a.circle(20, 18 + bob, 1.6, '#cbd5e1');
      buf.composite(a, 0, 0);
      break;
    }

    case 'zzz': {
      const z = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Large top-right 'Z'
      z.rect(13, 4 + bob, 7, 2, '#a78bfa');
      z.line(19, 6 + bob, 13, 10 + bob, '#818cf8', 2);
      z.rect(13, 10 + bob, 7, 2, '#a78bfa');
      // Medium middle 'z'
      z.rect(8, 11 - bob, 5, 1, '#38bdf8');
      z.line(12, 12 - bob, 8, 15 - bob, '#38bdf8', 1);
      z.rect(8, 15 - bob, 5, 1, '#38bdf8');
      // Small bottom-left 'z'
      z.rect(4, 17 + bob, 4, 1, '#bae6fd');
      z.line(7, 18 + bob, 4, 20 + bob, '#bae6fd', 1);
      z.rect(4, 20 + bob, 4, 1, '#bae6fd');
      z.addOutline('#1e1b4b');
      // Star dot
      z.pset(6, 5, '#fde047');
      buf.composite(z, 0, 0);
      break;
    }

    case 'dance': {
      const d = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Neon disco double eighth note
      d.rect(9, 5 + bob, 10, 3, '#f472b6');
      d.rect(9, 8 + bob, 2, 9, '#38bdf8');
      d.rect(17, 8 + bob, 2, 8, '#38bdf8');
      d.circle(8, 17 + bob, 2.6, '#facc15');
      d.circle(16, 16 + bob, 2.6, '#facc15');
      d.addOutline('#1e1b4b');
      // Disco sparkles
      d.stamp(2, 4 - bob, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
      d.pset(20, 14 + bob, '#38bdf8');
      d.pset(4, 19 + bob, '#f472b6');
      buf.composite(d, 0, 0);
      break;
    }

    case 'cry': {
      const c = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      c.circle(12, 10 + bob, 7.2, '#fde047');
      c.addOutline('#1e293b');
      // Shut quivering eyes
      c.rect(7, 9 + bob, 3, 1, '#1e293b');
      c.rect(14, 9 + bob, 3, 1, '#1e293b');
      // Wobbly crying mouth
      c.rect(10, 13 + bob, 4, 2, '#7f1d1d');
      // Gushing vertical cyan waterfall streams!
      c.rect(7, 10 + bob, 3, 11, '#38bdf8');
      c.rect(14, 10 + bob, 3, 11, '#38bdf8');
      c.rect(8, 11 + (step === 1 ? 2 : 0), 1, 7, '#bae6fd');
      c.rect(15, 11 + (step === 1 ? 0 : 2), 1, 7, '#bae6fd');
      // Tear puddle at bottom
      c.ellipse(12, 21, 8, 1.5, '#0284c7');
      buf.composite(c, 0, 0);
      break;
    }

    case 'clap': {
      const cl = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      const gap = step === 1 ? 0 : 2;
      // Left clapping hand
      cl.line(6 - gap, 18, 11 - gap, 9, '#fed7aa', 4);
      cl.circle(7 - gap, 18, 2.2, '#fb923c');
      // Right clapping hand
      cl.line(18 + gap, 18, 13 + gap, 9, '#fed7aa', 4);
      cl.circle(17 + gap, 18, 2.2, '#fb923c');
      cl.addOutline('#431407');
      // Impact rays at center top
      cl.line(12, 3, 12, 6, '#fde047', 1);
      cl.line(7, 5, 9, 7, '#ffffff', 1);
      cl.line(17, 5, 15, 7, '#ffffff', 1);
      buf.composite(cl, 0, 0);
      break;
    }

    case 'mindblown': {
      const m = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Shocked lower head
      m.ellipse(12, 17, 6.2, 4.5, '#fed7aa');
      m.addOutline('#431407');
      m.rect(9, 15, 2, 2, '#0f172a');
      m.rect(14, 15, 2, 2, '#0f172a');
      m.circle(12, 19, 1.4, '#7f1d1d');
      // Rainbow mushroom cloud explosion above!
      m.rect(10, 9 + bob, 4, 5, '#fde047');
      m.circle(12, 7 + bob, 5.2, '#f97316');
      m.circle(8, 8 + bob, 3.2, '#ef4444');
      m.circle(16, 8 + bob, 3.2, '#a855f7');
      m.circle(12, 5 + bob, 3.0, '#38bdf8');
      m.pset(11, 5 + bob, '#4ade80');
      m.pset(13, 6 + bob, '#ffffff');
      m.pset(4, 4 - bob, '#fde047');
      m.pset(20, 4 - bob, '#38bdf8');
      buf.composite(m, 0, 0);
      break;
    }

    case 'fire': {
      const f = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Campfire logs
      f.line(6, 19, 18, 21, '#78350f', 2);
      f.line(18, 19, 6, 21, '#92400e', 2);
      // Crimson outer flame
      f.ellipse(12, 14, 6.0, 5.5, '#dc2626');
      f.tri(7, 13, 12, 3 + bob, 17, 13, '#dc2626');
      f.tri(6, 15, 8, 8 - bob, 11, 14, '#ef4444');
      f.addOutline('#450a0a');
      // Orange mid flame
      f.ellipse(12, 15, 4.2, 4.0, '#f97316');
      f.tri(9, 14, 12, 6 + bob, 15, 14, '#f97316');
      // Blazing yellow-white core
      f.ellipse(12, 16, 2.5, 2.8, '#fde047');
      f.pset(12, 16, '#ffffff');
      // Rising ember
      f.pset(15, 5 + bob, '#fde047');
      f.pset(8, 4 - bob, '#f97316');
      buf.composite(f, 0, 0);
      break;
    }

    case 'coffee': {
      const cof = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Ceramic mug + handle
      cof.ring(17, 14, 3.0, 1.5, '#e2e8f0');
      cof.rect(6, 10, 11, 10, '#f8fafc');
      cof.rect(14, 11, 3, 9, '#cbd5e1');
      cof.ellipse(11.5, 10, 5.5, 2.0, '#e2e8f0');
      cof.ellipse(11.5, 10, 4.2, 1.4, '#78350f');
      cof.addOutline('#1e293b');
      // Heart latte dot
      cof.pset(11, 10, '#fde68a');
      // Curling aroma steam wisps
      const s = step === 1 ? 1 : -1;
      cof.pset(9, 7, '#e2e8f0');
      cof.pset(9 + s, 5, '#ffffff');
      cof.pset(9, 3, '#cbd5e1');
      cof.pset(13, 7, '#e2e8f0');
      cof.pset(13 - s, 5, '#ffffff');
      cof.pset(13, 3, '#cbd5e1');
      buf.composite(cof, 0, 0);
      break;
    }
  }

  return buf;
}

/**
 * Generates & caches a crisp 96x96 (24x24 virtual pixels) PNG data URL for each of the 12 Pixel Art Emotes.
 */
export function createPixelEmoteDataUrl(emoteId: EmoteId, frameIndex = 0): string {
  const step = Math.abs(Math.floor(frameIndex)) % 2;
  const key = `${emoteId}|${step}`;
  const cached = emoteUrlCache.get(key);
  if (cached) return cached;

  const surface = makePixelCanvas(EMOTE_CANVAS);
  if (!surface) return '';

  const buf = renderEmoteBuffer(emoteId, step);
  buf.blit(surface.ctx, EMOTE_PX, 0, 0);

  const url = surface.canvas.toDataURL('image/png');
  emoteUrlCache.set(key, url);
  return url;
}

// ============================================================================
// Public Avatar, Preview, Sticker, Micro-Event & Contact Sheet APIs
// ============================================================================

/**
 * Composes and caches a crisp Nearest-filtered pixel-art CanvasTexture for a 3D avatar billboard.
 */
export function createPixelAvatarTexture(params: AvatarSpriteKeyParams): THREE.CanvasTexture {
  const locomotion = params.locomotion ?? 'walk';
  const hat = params.hat ?? 'none';
  const glasses = params.glasses ?? 'none';
  const held = params.held ?? 'none';
  const combined = params.combinedForm ?? 'none';
  const key = `${params.characterId}|${params.frame}|${locomotion}|${hat}|${glasses}|${held}|${combined}`;

  const existing = avatarTextureCache.get(key);
  if (existing) return existing;

  const surface = makePixelCanvas(CANVAS_SIZE);
  if (!surface) {
    return new THREE.CanvasTexture(new Uint8Array([0, 0, 0, 0]) as unknown as HTMLCanvasElement);
  }

  renderAvatarToCanvas(surface.ctx, params);
  const tex = finalizePixelTexture(surface.canvas);
  avatarTextureCache.set(key, tex);
  return tex;
}

/**
 * Generates a crisp data URL preview for Lobby / Character Selector UI cards.
 */
export function createCharacterPreviewDataUrl(
  characterId: CharacterId,
  animateAction = false,
  frameIndex = 0
): string {
  const step = Math.abs(Math.floor(frameIndex)) % 2;
  const frame: PixelAnimFrame = animateAction
    ? step === 0
      ? 'action0'
      : 'action1'
    : step === 0
      ? 'idle0'
      : 'idle1';

  const key = `${characterId}|${frame}`;
  const cached = previewUrlCache.get(key);
  if (cached) return cached;

  const surface = makePixelCanvas(CANVAS_SIZE);
  if (!surface) return '';

  renderAvatarToCanvas(surface.ctx, {
    characterId,
    frame,
    locomotion: characterId === 'shiba-wheelchair' ? 'wheelchair' : 'walk',
  });

  const url = surface.canvas.toDataURL('image/png');
  previewUrlCache.set(key, url);
  return url;
}

/**
 * Creates & caches a crisp 192x192 (48x48 virtual grid) pixel Floor Sticker CanvasTexture.
 */
export function createStickerTexture(stickerId: StickerId): THREE.CanvasTexture {
  const cached = stickerTextureCache.get(stickerId);
  if (cached) return cached;

  const surface = makePixelCanvas(CANVAS_SIZE);
  if (!surface) {
    return new THREE.CanvasTexture(new Uint8Array([0, 0, 0, 0]) as unknown as HTMLCanvasElement);
  }
  const { canvas, ctx } = surface;

  const paletteMap: Record<
    StickerId,
    { bg: string; border: string; accent: string; label: string; glyph: string }
  > = {
    huh: { bg: '#0f172a', border: '#94a3b8', accent: '#fde047', label: 'HUH?', glyph: '?' },
    bonk: { bg: '#451a03', border: '#f59e0b', accent: '#fde047', label: 'BONK!', glyph: '★' },
    chill: { bg: '#064e3b', border: '#34d399', accent: '#bae6fd', label: 'CHILL', glyph: '♨' },
    stonks: { bg: '#052e16', border: '#22c55e', accent: '#4ade80', label: 'STONKS', glyph: '↗' },
    fire: { bg: '#450a0a', border: '#f97316', accent: '#fbbf24', label: 'FIRE', glyph: '▲' },
    heart10: { bg: '#500724', border: '#f472b6', accent: '#fda4af', label: '10/10', glyph: '♥' },
  };

  const cfg = paletteMap[stickerId];
  const buf = new PixelBuffer(GRID_SIZE, GRID_SIZE);

  // Octagonal pixel badge frame
  buf.rect(5, 3, 38, 42, cfg.border);
  buf.rect(3, 5, 42, 38, cfg.border);
  buf.rect(7, 5, 34, 38, cfg.bg);
  buf.rect(5, 7, 38, 34, cfg.bg);

  // Corner sparkles
  buf.rect(8, 8, 2, 2, cfg.accent);
  buf.rect(38, 8, 2, 2, cfg.accent);

  if (stickerId === 'stonks') {
    buf.rect(12, 24, 5, 3, '#4ade80');
    buf.rect(17, 21, 5, 3, '#4ade80');
    buf.rect(22, 16, 5, 3, '#4ade80');
    buf.rect(27, 12, 9, 3, '#22c55e');
    buf.rect(33, 12, 3, 9, '#22c55e');
  } else if (stickerId === 'fire') {
    buf.ellipse(24, 21, 8, 7, '#ef4444');
    buf.tri(17, 20, 24, 9, 31, 20, '#ef4444');
    buf.ellipse(24, 22, 5.5, 5, '#f97316');
    buf.ellipse(24, 23, 3.2, 3.2, '#fde047');
  } else if (stickerId === 'heart10') {
    buf.circle(18, 17, 4.5, '#f43f5e');
    buf.circle(30, 17, 4.5, '#f43f5e');
    buf.tri(13, 18, 35, 18, 24, 29, '#e11d48');
    buf.pset(16, 15, '#ffffff');
  } else if (stickerId === 'huh') {
    buf.stamp(20, 12, QUESTION_MARK_LG, { K: '#020617', Y: '#fde047', W: '#ffffff' });
  }

  // Footer banner
  buf.rect(8, 31, 32, 9, cfg.border);
  buf.blit(ctx, PX, 0, 0);

  if (stickerId === 'bonk' || stickerId === 'chill') {
    ctx.fillStyle = cfg.accent;
    ctx.font = 'bold 64px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.glyph, 96, 80);
  }

  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cfg.label, 96, 144);

  const tex = finalizePixelTexture(canvas);
  stickerTextureCache.set(stickerId, tex);
  return tex;
}

/**
 * Creates & caches crisp 192x192 pixel Micro-Event entity sprites.
 */
export function createMicroEventTexture(
  kind: ActiveMicroEvent['kind'],
  frame: 0 | 1 = 0
): THREE.CanvasTexture {
  const key = `${kind}|${frame}`;
  const cached = microEventTextureCache.get(key);
  if (cached) return cached;

  const surface = makePixelCanvas(CANVAS_SIZE);
  if (!surface) {
    return new THREE.CanvasTexture(new Uint8Array([0, 0, 0, 0]) as unknown as HTMLCanvasElement);
  }
  const { canvas, ctx } = surface;

  if (kind === 'knife_duck') {
    renderAvatarToCanvas(ctx, {
      characterId: 'vit-cam-dao',
      frame: frame === 0 ? 'action0' : 'action1',
      hat: 'crown',
      held: 'sword',
    });
  } else {
    const buf = new PixelBuffer(GRID_SIZE, GRID_SIZE);
    const bob = frame === 1 ? -2 : 0;

    if (kind === 'tangerine') {
      buf.ellipse(24, 27 + bob, 12, 10, '#f97316');
      buf.ellipse(21, 24 + bob, 6, 4.5, '#fb923c');
      buf.ellipse(20, 23 + bob, 2.5, 1.5, '#fde047');
      buf.tri(24, 16 + bob, 31, 10 + bob, 34, 15 + bob, '#22c55e');
      buf.tri(25, 15 + bob, 30, 12 + bob, 32, 14 + bob, '#4ade80');
      buf.addOutline('#7c2d12');
    } else {
      // mystery_box
      buf.rect(12, 14 + bob, 24, 24, '#f59e0b');
      buf.rect(15, 17 + bob, 18, 18, '#fde047');
      buf.addOutline('#422006');
      // Corner rivets
      buf.rect(16, 18 + bob, 2, 2, '#78350f');
      buf.rect(30, 18 + bob, 2, 2, '#78350f');
      buf.rect(16, 32 + bob, 2, 2, '#78350f');
      buf.rect(30, 32 + bob, 2, 2, '#78350f');
      buf.stamp(20, 21 + bob, QUESTION_MARK_LG, { K: '#0f172a', Y: '#0f172a', W: '#334155' });
    }

    buf.blit(ctx, PX, 0, 0);
  }

  const tex = finalizePixelTexture(canvas);
  microEventTextureCache.set(key, tex);
  return tex;
}

/**
 * Generates a labeled PNG contact sheet containing all 12 characters (`idle0` + `action1`)
 * and all 12 custom pixel art emotes for automated visual QC.
 */
export function createPixelContactSheetDataUrl(): string {
  if (typeof document === 'undefined') return '';

  const cols = 4;
  const charRows = Math.ceil(PIXEL_CHARACTERS.length / cols); // 3
  const cellW = 420;
  const cellH = 236;
  const emoteCols = 6;
  const emoteRows = Math.ceil(ACCESSORY_OPTIONS.emotes.length / emoteCols); // 2
  const emoteCellW = 280;
  const emoteCellH = 148;

  const width = cols * cellW + 48;
  const height = 80 + charRows * cellH + 70 + emoteRows * emoteCellH + 36;

  const surface = makePixelCanvas(width);
  if (!surface) return '';
  const { canvas, ctx } = surface;
  canvas.height = height;
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('DREAMERIZE 48x48 PIXEL CHARACTERS (idle0 + action1)', 24, 44);

  const spriteCanvas = makePixelCanvas(CANVAS_SIZE);
  if (spriteCanvas) {
    PIXEL_CHARACTERS.forEach((char, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = 24 + col * cellW;
      const y = 68 + row * cellH;

      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, y, cellW - 16, cellH - 16);
      ctx.strokeStyle = char.accentColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, cellW - 18, cellH - 18);

      const locomotion: LocomotionMode = char.id === 'shiba-wheelchair' ? 'wheelchair' : 'walk';

      renderAvatarToCanvas(spriteCanvas.ctx, { characterId: char.id, frame: 'idle0', locomotion });
      ctx.drawImage(spriteCanvas.canvas, x + 10, y + 8, 176, 176);

      renderAvatarToCanvas(spriteCanvas.ctx, { characterId: char.id, frame: 'action1', locomotion });
      ctx.drawImage(spriteCanvas.canvas, x + 206, y + 8, 176, 176);

      ctx.fillStyle = '#e4e4e7';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`${idx + 1}. ${char.id}`, x + 14, y + 204);
    });
  }

  const emoteSectionY = 68 + charRows * cellH + 42;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('24x24 BESPOKE PIXEL EMOTES (frame 0 + frame 1)', 24, emoteSectionY);

  const emoteCanvas = makePixelCanvas(EMOTE_CANVAS);
  if (emoteCanvas) {
    ACCESSORY_OPTIONS.emotes.forEach((emoteId, idx) => {
      const col = idx % emoteCols;
      const row = Math.floor(idx / emoteCols);
      const x = 24 + col * emoteCellW;
      const y = emoteSectionY + 24 + row * emoteCellH;

      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, y, emoteCellW - 14, emoteCellH - 14);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, emoteCellW - 16, emoteCellH - 16);

      for (let step = 0; step < 2; step++) {
        emoteCanvas.ctx.clearRect(0, 0, EMOTE_CANVAS, EMOTE_CANVAS);
        const buf = renderEmoteBuffer(emoteId, step);
        buf.blit(emoteCanvas.ctx, EMOTE_PX, 0, 0);
        ctx.drawImage(emoteCanvas.canvas, x + 16 + step * 116, y + 10, 96, 96);
      }

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(emoteId, x + 16, y + 124);
    });
  }

  return canvas.toDataURL('image/png');
}

/**
 * Disposes every cached CanvasTexture created by PixelSpriteBakery.
 */
export function disposeCachedTextures(): void {
  for (const tex of avatarTextureCache.values()) {
    tex.dispose();
  }
  avatarTextureCache.clear();

  for (const tex of stickerTextureCache.values()) {
    tex.dispose();
  }
  stickerTextureCache.clear();

  for (const tex of microEventTextureCache.values()) {
    tex.dispose();
  }
  microEventTextureCache.clear();

  previewUrlCache.clear();
  emoteUrlCache.clear();
}
