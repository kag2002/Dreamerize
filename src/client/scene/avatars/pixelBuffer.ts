export type PixelAnimFrame = 'idle0' | 'idle1' | 'walk0' | 'walk1' | 'action0' | 'action1';

export interface CharacterAnchor {
  headTopRow: number;
  eyeRow: number;
  eyeCenterCol: number;
  handCol: number;
  handRow: number;
  feetRow: number;
}

export interface FrameFlags {
  frame: PixelAnimFrame;
  isAlt: boolean;
  isWalk: boolean;
  isAction: boolean;
  bobY: number;
  stepShift: number;
}

export type CharacterRenderer = (root: PixelBuffer, flags: FrameFlags) => void;

export const GRID_SIZE = 48;
export const PX = 4;
export const CANVAS_SIZE = GRID_SIZE * PX; // 192x192

export const HD_GRID_SIZE = 64;
export const HD_PX = 3; // 64 * 3 === 192 === CANVAS_SIZE (zero extra GPU memory)

export const EMOTE_GRID = 24;
export const EMOTE_PX = 4;
export const EMOTE_CANVAS = EMOTE_GRID * EMOTE_PX; // 96x96

function buildFrameFlags(frame: PixelAnimFrame): FrameFlags {
  const isAlt = frame === 'idle1' || frame === 'walk1' || frame === 'action1';
  const isWalk = frame === 'walk0' || frame === 'walk1';
  const isAction = frame === 'action0' || frame === 'action1';
  const bobY = isWalk ? (isAlt ? -1 : 0) : isAction ? (isAlt ? -1 : 1) : isAlt ? -1 : 0;
  const stepShift = isWalk ? (isAlt ? 1 : -1) : 0;
  return { frame, isAlt, isWalk, isAction, bobY, stepShift };
}

const FRAME_FLAGS_TABLE: Record<PixelAnimFrame, FrameFlags> = {
  idle0: buildFrameFlags('idle0'),
  idle1: buildFrameFlags('idle1'),
  walk0: buildFrameFlags('walk0'),
  walk1: buildFrameFlags('walk1'),
  action0: buildFrameFlags('action0'),
  action1: buildFrameFlags('action1'),
};

export function getFrameFlags(frame: PixelAnimFrame): FrameFlags {
  return FRAME_FLAGS_TABLE[frame];
}

export const SPARKLE_4PT: readonly string[] = [
  '..W..',
  '..Y..',
  'WYYYW',
  '..Y..',
  '..W..',
];

export const QUESTION_MARK_LG: readonly string[] = [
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

export const MUSIC_NOTE_SINGLE: readonly string[] = [
  '..KKK.',
  '..KCCK',
  '..KCK.',
  'KKKCK.',
  'KCCCK.',
  'KCCCK.',
  '.KKK..',
];

export const MUSIC_NOTE_DOUBLE: readonly string[] = [
  '..KKKKKK.',
  '..KCCCCCK',
  '..KCKKKCK',
  'KKKCK.KCK',
  'KCCCKKCCK',
  'KCCCKKCCK',
  '.KKK..KK.',
];

/**
 * Crisp integer-snapped 2D pixel buffer supporting 48x48 avatars and 24x24 emotes.
 */
export class PixelBuffer {
  public readonly width: number;
  public readonly height: number;
  public readonly data: (string | null)[];

  constructor(width = GRID_SIZE, height = GRID_SIZE) {
    this.width = width;
    this.height = height;
    this.data = new Array<string | null>(width * height).fill(null);
  }

  public clear(): void {
    this.data.fill(null);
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

  /** Recolors only existing opaque pixels within a region. */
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
    const w = this.width;
    const h = this.height;
    const copy = this.data.slice();

    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      for (let x = 0; x < w; x++) {
        const idx = rowOffset + x;
        if (copy[idx] !== null) continue;
        const touchesCardinal =
          (x > 0 && copy[idx - 1] !== null) ||
          (x + 1 < w && copy[idx + 1] !== null) ||
          (y > 0 && copy[idx - w] !== null) ||
          (y + 1 < h && copy[idx + w] !== null);
        if (touchesCardinal) {
          this.data[idx] = outlineColor;
          continue;
        }
        if (eightWay) {
          const touchesDiag =
            (x > 0 && y > 0 && copy[idx - w - 1] !== null) ||
            (x + 1 < w && y > 0 && copy[idx - w + 1] !== null) ||
            (x > 0 && y + 1 < h && copy[idx + w - 1] !== null) ||
            (x + 1 < w && y + 1 < h && copy[idx + w + 1] !== null);
          if (touchesDiag) {
            this.data[idx] = outlineColor;
          }
        }
      }
    }
  }

  public composite(src: PixelBuffer, ox = 0, oy = 0): void {
    const ix = Math.round(ox);
    const iy = Math.round(oy);
    const w = this.width;
    const sw = src.width;
    const yStart = Math.max(0, -iy);
    const yEnd = Math.min(src.height, this.height - iy);
    const xStart = Math.max(0, -ix);
    const xEnd = Math.min(sw, w - ix);

    for (let y = yStart; y < yEnd; y++) {
      const srcRow = y * sw;
      const dstRow = (y + iy) * w + ix;
      for (let x = xStart; x < xEnd; x++) {
        const col = src.data[srcRow + x];
        if (col !== null) {
          this.data[dstRow + x] = col;
        }
      }
    }
  }

  /** Run-length blits onto CanvasRenderingContext2D with exact integer pixel snapping. */
  public blit(ctx: CanvasRenderingContext2D, scale: number, pixelOffsetX = 0, pixelOffsetY = 0): void {
    const ox = Math.round(pixelOffsetX);
    const oy = Math.round(pixelOffsetY);
    const w = this.width;
    let lastColor: string | null = null;

    for (let y = 0; y < this.height; y++) {
      const rowOffset = y * w;
      let x = 0;
      while (x < w) {
        const color = this.data[rowOffset + x];
        if (color === null) {
          x++;
          continue;
        }
        let runEnd = x + 1;
        while (runEnd < w && this.data[rowOffset + runEnd] === color) {
          runEnd++;
        }
        if (color !== lastColor) {
          ctx.fillStyle = color;
          lastColor = color;
        }
        ctx.fillRect((ox + x) * scale, (oy + y) * scale, (runEnd - x) * scale, scale);
        x = runEnd;
      }
    }
  }
}
