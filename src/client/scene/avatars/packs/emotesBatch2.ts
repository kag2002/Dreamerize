import { EMOTE_GRID, PixelBuffer, SPARKLE_4PT } from '../pixelBuffer';
import type { EmoteId } from '../../../../shared/types/multiplayer';

const GG_GLYPH: readonly string[] = [
  '.HHHH.',
  'HH..HH',
  'HH....',
  'HH.BBB',
  'BB..BB',
  'SS..SS',
  '.SSSS.',
];

const GG_PALETTE: Record<string, string> = {
  H: '#fde047',
  B: '#f59e0b',
  S: '#b45309',
};

const CROWN_GLYPH: readonly string[] = [
  'T..T..T',
  'Y.YYY.Y',
  'YYYYYYY',
  'BBBBBBB',
];

const R_GLYPH: readonly string[] = [
  'XX.',
  'X.X',
  'XX.',
  'X.X',
  'X.X',
];

const I_GLYPH: readonly string[] = [
  'XXX',
  '.X.',
  '.X.',
  '.X.',
  'XXX',
];

const P_GLYPH: readonly string[] = [
  'XX.',
  'X.X',
  'XX.',
  'X..',
  'X..',
];

const RIP_PALETTE: Record<string, string> = {
  X: '#334155',
};

function renderGg(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Royal-indigo hexagonal badge centered at x = 11.5, y = 13.5
  const badge = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const hexRows: readonly [number, number, number][] = [
    [6, 7, 16],
    [7, 5, 18],
    [8, 4, 19],
    [9, 3, 20],
    [10, 3, 20],
    [11, 3, 20],
    [12, 3, 20],
    [13, 3, 20],
    [14, 3, 20],
    [15, 3, 20],
    [16, 3, 20],
    [17, 3, 20],
    [18, 4, 19],
    [19, 5, 18],
    [20, 7, 16],
  ];

  for (const [y, x0, x1] of hexRows) {
    badge.rect(x0, y, x1 - x0 + 1, 1, '#312e81');
  }
  // 3-tier royal-indigo bevels: bright top-left rim, mid body, deep bottom-right shadow
  badge.rect(7, 6, 10, 1, '#6366f1');
  badge.rect(5, 7, 14, 1, '#4f46e5');
  badge.rect(4, 8, 3, 1, '#4f46e5');
  badge.rect(3, 9, 1, 8, '#4f46e5');
  badge.rect(20, 10, 1, 8, '#1e1b4b');
  badge.rect(17, 18, 3, 1, '#1e1b4b');
  badge.rect(6, 19, 13, 1, '#1e1b4b');
  badge.rect(7, 20, 10, 1, '#1e1b4b');
  badge.addOutline('#1e1b4b');

  // Tiny golden crown perched on top of the badge
  const crown = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  crown.stamp(8, 2, CROWN_GLYPH, {
    T: step === 1 ? '#ffffff' : '#fde047',
    Y: '#fde047',
    B: '#f59e0b',
  });
  crown.pset(11, 4, step === 1 ? '#67e8f9' : '#38bdf8');
  crown.addOutline('#451a03');

  // Bold golden-amber "GG" pixel letters
  const letters = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  letters.stamp(5, 10, GG_GLYPH, GG_PALETTE);
  letters.stamp(13, 10, GG_GLYPH, GG_PALETTE);
  // Crisp top-left specular glints on each G
  letters.pset(6, 10, '#fef9c3');
  letters.pset(14, 10, '#fef9c3');
  if (step === 1) {
    letters.pset(9, 10, '#ffffff');
    letters.pset(17, 10, '#ffffff');
  }
  letters.addOutline('#451a03');

  buf.composite(badge, 0, 0);
  buf.composite(crown, 0, 0);
  buf.composite(letters, 0, 0);

  if (step === 1) {
    const fx = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
    fx.stamp(18, 1, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    fx.pset(3, 4, '#ffffff');
    fx.pset(3, 3, '#fde047');
    fx.pset(3, 5, '#fde047');
    fx.pset(2, 4, '#fde047');
    fx.pset(4, 4, '#fde047');
    buf.composite(fx, 0, 0);
  } else {
    buf.pset(20, 3, '#fde047');
    buf.pset(3, 5, '#818cf8');
  }

  return buf;
}

function renderRip(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Cute slate-grey rounded tombstone centered at x = 11
  const stone = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  stone.rect(7, 6, 9, 1, '#cbd5e1');
  stone.rect(6, 7, 11, 1, '#cbd5e1');
  stone.rect(5, 8, 13, 1, '#94a3b8');
  stone.rect(4, 9, 15, 9, '#94a3b8');
  stone.rect(3, 18, 17, 2, '#64748b');

  // 3-tier slate shading: left/arch highlight + right/pedestal shadow
  stone.rect(5, 8, 2, 1, '#cbd5e1');
  stone.rect(4, 9, 2, 8, '#cbd5e1');
  stone.rect(3, 18, 12, 1, '#94a3b8');
  stone.rect(17, 9, 2, 9, '#475569');
  stone.rect(16, 7, 1, 2, '#64748b');
  stone.rect(4, 17, 15, 1, '#475569');
  stone.rect(17, 18, 3, 2, '#475569');
  // Subtle weathered chip & crack
  stone.pset(5, 16, '#475569');
  stone.pset(6, 17, '#334155');

  stone.addOutline('#0f172a');

  // Engraved "RIP" lettering with 1px inner stone rim highlight
  stone.stamp(6, 11, R_GLYPH, RIP_PALETTE);
  stone.stamp(10, 11, I_GLYPH, RIP_PALETTE);
  stone.stamp(14, 11, P_GLYPH, RIP_PALETTE);
  stone.pset(7, 15, '#cbd5e1');
  stone.pset(11, 16, '#cbd5e1');
  stone.pset(15, 14, '#cbd5e1');

  // Green grass turf base with pixel tufts
  const grass = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  grass.rect(2, 20, 19, 2, '#22c55e');
  grass.rect(2, 21, 19, 1, '#15803d');
  // Grass blades & highlight tufts
  grass.pset(3, 19, '#4ade80');
  grass.pset(5, 19, '#22c55e');
  grass.pset(8, 19, '#4ade80');
  grass.pset(12, 19, '#4ade80');
  grass.pset(15, 19, '#22c55e');
  grass.pset(18, 19, '#4ade80');
  grass.pset(20, 19, '#22c55e');
  grass.rect(4, 20, 3, 1, '#4ade80');
  grass.rect(11, 20, 4, 1, '#4ade80');
  grass.addOutline('#052e16');

  // Cute glowing cyan ghost wisp floating upward on step === 1
  const wisp = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  if (step === 1) {
    // Mini floating ghost rising at top-right (x = 15..20, y = 1..7)
    wisp.ellipse(17.5, 3.5, 2.3, 2.3, '#22d3ee');
    wisp.rect(15, 4, 6, 2, '#22d3ee');
    wisp.pset(15, 6, '#0891b2');
    wisp.pset(17, 6, '#0891b2');
    wisp.pset(19, 6, '#0891b2');
    wisp.pset(20, 5, '#0891b2');
    // Glow highlight
    wisp.rect(16, 2, 2, 2, '#cffafe');
    wisp.pset(18, 2, '#a5f3fc');
    wisp.addOutline('#083344');
    // Cute tiny ghost eyes
    wisp.pset(16, 4, '#083344');
    wisp.pset(19, 4, '#083344');
    // Rising wisp trail droplets
    wisp.pset(16, 8, '#a5f3fc');
    wisp.pset(18, 9, '#22d3ee');
    wisp.pset(14, 2, '#cffafe');
  } else {
    // Emerging low cyan spirit wisp hovering right behind the arch
    wisp.circle(18, 7, 1.5, '#22d3ee');
    wisp.pset(17, 6, '#cffafe');
    wisp.pset(18, 8, '#0891b2');
    wisp.addOutline('#083344');
    wisp.pset(17, 4, '#a5f3fc');
  }

  buf.composite(stone, 0, 0);
  buf.composite(grass, 0, 0);
  buf.composite(wisp, 0, 0);
  return buf;
}

function renderRocket(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const shift = step === 1 ? 1 : 0;

  // Flickering blazing orange-yellow exhaust flames behind the nozzle
  const flame = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  if (step === 1) {
    flame.tri(8, 15, 2, 21, 5, 15, '#f97316');
    flame.tri(8, 15, 2, 21, 9, 19, '#f97316');
    flame.line(8, 15, 4, 19, '#fde047', 2);
    flame.pset(7, 16, '#ffffff');
    flame.pset(6, 17, '#ffffff');
    flame.pset(5, 18, '#fef9c3');
    flame.addOutline('#7c2d12');
    // Flying sparks
    flame.pset(1, 18, '#fde047');
    flame.pset(6, 22, '#fb923c');
    flame.pset(2, 22, '#ffffff');
  } else {
    flame.tri(8, 15, 4, 20, 6, 15, '#f97316');
    flame.tri(8, 15, 4, 20, 9, 18, '#f97316');
    flame.line(8, 15, 5, 18, '#fde047', 1);
    flame.pset(7, 16, '#ffffff');
    flame.pset(6, 17, '#fef9c3');
    flame.addOutline('#7c2d12');
    flame.pset(3, 21, '#fb923c');
  }

  // Sleek tilted red-white rocket ship pointing up-right
  const ship = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const ox = shift;
  const oy = -shift;

  // Swept red wings/fins
  ship.tri(7 + ox, 12 + oy, 11 + ox, 9 + oy, 12 + ox, 13 + oy, '#ef4444');
  ship.tri(12 + ox, 17 + oy, 15 + ox, 13 + oy, 11 + ox, 12 + oy, '#ef4444');
  ship.pset(8 + ox, 12 + oy, '#fca5a5');
  ship.pset(12 + ox, 16 + oy, '#b91c1c');
  ship.pset(13 + ox, 15 + oy, '#b91c1c');

  // Engine nozzle bell
  ship.line(8 + ox, 14 + oy, 10 + ox, 16 + oy, '#475569', 1);
  ship.pset(8 + ox, 15 + oy, '#334155');
  ship.pset(9 + ox, 16 + oy, '#334155');

  // White fuselage body
  ship.line(10 + ox, 14 + oy, 16 + ox, 8 + oy, '#f8fafc', 4);
  // 3-tier fuselage shading: upper-left shine + lower-right cool slate shadow
  ship.line(9 + ox, 13 + oy, 14 + ox, 8 + oy, '#ffffff', 1);
  ship.line(11 + ox, 15 + oy, 16 + ox, 10 + oy, '#cbd5e1', 1);

  // Red pointed nose cone
  ship.tri(14 + ox, 7 + oy, 19 + ox, 4 + oy, 17 + ox, 10 + oy, '#ef4444');
  ship.line(15 + ox, 7 + oy, 18 + ox, 5 + oy, '#fca5a5', 1);
  ship.pset(17 + ox, 9 + oy, '#b91c1c');

  ship.addOutline('#0f172a');

  // Round cyan porthole window on fuselage
  ship.circle(13 + ox, 11 + oy, 1.8, '#0f172a');
  ship.circle(13 + ox, 11 + oy, 1.2, '#38bdf8');
  ship.pset(12 + ox, 10 + oy, '#e0f2fe');
  ship.pset(14 + ox, 12 + oy, '#0284c7');

  // Twinkling space stars in opposite corners
  if (step === 1) {
    buf.pset(4, 5, '#ffffff');
    buf.pset(4, 4, '#bae6fd');
    buf.pset(4, 6, '#bae6fd');
    buf.pset(3, 5, '#bae6fd');
    buf.pset(5, 5, '#bae6fd');
    buf.pset(19, 17, '#fde047');
  } else {
    buf.pset(4, 5, '#bae6fd');
    buf.pset(19, 17, '#ffffff');
    buf.pset(19, 16, '#fde047');
    buf.pset(19, 18, '#fde047');
    buf.pset(18, 17, '#fde047');
    buf.pset(20, 17, '#fde047');
  }

  buf.composite(flame, 0, 0);
  buf.composite(ship, 0, 0);
  return buf;
}

function renderMusic(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const noteBob = step === 1 ? -1 : 0;

  // Neon pink-cyan double musical note in upper area
  const note = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Connecting double beams (pink -> purple -> cyan gradient)
  note.rect(8, 3 + noteBob, 4, 2, '#ec4899');
  note.rect(12, 3 + noteBob, 2, 2, '#a855f7');
  note.rect(14, 2 + noteBob, 5, 2, '#22d3ee');
  note.rect(8, 3 + noteBob, 4, 1, '#f9a8d4');
  note.rect(14, 2 + noteBob, 5, 1, '#a5f3fc');
  // Lower parallel beam
  note.rect(8, 6 + noteBob, 4, 1, '#db2777');
  note.rect(12, 6 + noteBob, 2, 1, '#9333ea');
  note.rect(14, 5 + noteBob, 5, 1, '#06b6d4');

  // Left pink stem + oval notehead
  note.rect(8, 4 + noteBob, 2, 8, '#ec4899');
  note.rect(8, 4 + noteBob, 1, 7, '#f472b6');
  note.ellipse(6.8, 11.2 + noteBob, 2.4, 1.8, '#ec4899');
  note.pset(6, 10 + noteBob, '#fbcfe8');
  note.pset(8, 12 + noteBob, '#be185d');

  // Right cyan stem + oval notehead
  note.rect(17, 3 + noteBob, 2, 8, '#06b6d4');
  note.rect(17, 3 + noteBob, 1, 7, '#67e8f9');
  note.ellipse(15.8, 10.2 + noteBob, 2.4, 1.8, '#22d3ee');
  note.pset(15, 9 + noteBob, '#cffafe');
  note.pset(17, 11 + noteBob, '#0e7490');

  note.addOutline('#0f172a');

  // 3 colorful pixel equalizer bars underneath bouncing between step 0 and step 1
  const eq = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const hLeft = step === 0 ? 4 : 6;
  const hMid = step === 0 ? 6 : 3;
  const hRight = step === 0 ? 3 : 5;

  const drawEqBar = (
    x: number,
    height: number,
    topCol: string,
    midCol: string,
    botCol: string
  ): void => {
    const yTop = 22 - height;
    eq.rect(x, yTop, 4, height, midCol);
    eq.rect(x, yTop, 4, 1, topCol);
    eq.rect(x, 21, 4, 1, botCol);
    // Subtle 1px specular left edge
    eq.pset(x, yTop + 1, topCol);
  };

  drawEqBar(4, hLeft, '#f9a8d4', '#ec4899', '#be185d');
  drawEqBar(10, hMid, '#fef08a', '#f59e0b', '#b45309');
  drawEqBar(16, hRight, '#a5f3fc', '#06b6d4', '#0e7490');
  eq.addOutline('#0f172a');

  buf.composite(note, 0, 0);
  buf.composite(eq, 0, 0);

  // Beat pulse accents flanking the note
  if (step === 1) {
    buf.pset(3, 5, '#f472b6');
    buf.pset(21, 4, '#67e8f9');
    buf.pset(21, 7, '#fde047');
  } else {
    buf.pset(3, 7, '#ec4899');
    buf.pset(21, 6, '#22d3ee');
  }

  return buf;
}

function renderPopcorn(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Classic red-and-white striped cinema popcorn bucket (tapered y = 10..21)
  const bucket = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  for (let y = 10; y <= 21; y++) {
    const inset = y >= 21 ? 3 : y >= 17 ? 2 : y >= 13 ? 1 : 0;
    const xLeft = 4 + inset;
    const xRight = 18 - inset;
    for (let x = xLeft; x <= xRight; x++) {
      // 5 balanced vertical stripes: Red, White, Red, White, Red
      const isWhite = (x >= 7 && x <= 9) || (x >= 13 && x <= 15);
      let color: string;
      if (isWhite) {
        if (x === 7 && y < 20) color = '#ffffff';
        else if (x >= 14 || y === 21) color = '#cbd5e1';
        else color = '#f8fafc';
      } else {
        if (x === xLeft && y < 20) color = '#f87171';
        else if (x >= 16 || y === 21) color = '#b91c1c';
        else color = '#ef4444';
      }
      bucket.pset(x, y, color);
    }
  }
  // Rim highlight along y = 10
  bucket.rect(5, 10, 2, 1, '#fca5a5');
  bucket.rect(7, 10, 3, 1, '#ffffff');
  bucket.rect(10, 10, 3, 1, '#fca5a5');
  bucket.rect(13, 10, 3, 1, '#ffffff');
  bucket.addOutline('#450a0a');

  // Overflowing fluffy golden-butter popcorn puffs
  const puffs = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const drawKernel = (cx: number, cy: number, r: number): void => {
    puffs.circle(cx, cy, r, '#fde047');
    puffs.circle(cx - 0.5, cy - 0.5, Math.max(1, r - 0.7), '#fef9c3');
    puffs.pset(Math.round(cx + r * 0.5), Math.round(cy + r * 0.5), '#f59e0b');
    puffs.pset(Math.round(cx), Math.round(cy + r * 0.6), '#f59e0b');
  };

  drawKernel(6, 9, 2.2);
  drawKernel(17, 9, 2.2);
  drawKernel(9, 7, 2.4);
  drawKernel(14, 7, 2.4);
  drawKernel(11.5, 6, 2.6);
  drawKernel(8, 10, 2.0);
  drawKernel(15, 10, 2.0);
  drawKernel(11.5, 9.5, 2.3);

  // Butter shading creases between overflowing kernels
  puffs.pset(10, 8, '#f59e0b');
  puffs.pset(13, 8, '#f59e0b');
  puffs.pset(7, 10, '#d97706');
  puffs.pset(16, 10, '#d97706');
  puffs.pset(11, 11, '#f59e0b');
  puffs.pset(12, 11, '#f59e0b');

  // One lively kernel popping higher on step === 1
  if (step === 1) {
    puffs.circle(15, 2.5, 1.8, '#fde047');
    puffs.pset(14, 2, '#ffffff');
    puffs.pset(15, 2, '#fef9c3');
    puffs.pset(16, 3, '#f59e0b');
  } else {
    puffs.circle(14, 5, 1.6, '#fde047');
    puffs.pset(13, 4, '#ffffff');
    puffs.pset(15, 6, '#f59e0b');
  }

  puffs.addOutline('#451a03');

  buf.composite(bucket, 0, 0);
  buf.composite(puffs, 0, 0);

  // Tiny popping motion sparks when kernel flies up
  if (step === 1) {
    buf.pset(19, 3, '#fde047');
    buf.pset(12, 1, '#fef9c3');
    buf.pset(19, 6, '#f59e0b');
  }

  return buf;
}

/**
 * Renders Batch 2 pixel-art emotes (`gg`, `rip`, `rocket`, `music`, `popcorn`).
 * Returns `null` for any emote ID handled by other batches or the core bakery.
 */
export function renderEmoteBatch2(emoteId: EmoteId, step: number): PixelBuffer | null {
  switch (emoteId) {
    case 'gg':
      return renderGg(step);
    case 'rip':
      return renderRip(step);
    case 'rocket':
      return renderRocket(step);
    case 'music':
      return renderMusic(step);
    case 'popcorn':
      return renderPopcorn(step);
    default:
      return null;
  }
}
