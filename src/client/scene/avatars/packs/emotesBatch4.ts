import { EMOTE_GRID, PixelBuffer, SPARKLE_4PT } from '../pixelBuffer';
import type { EmoteId } from '../../../../shared/types/multiplayer';

function renderShades(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const shades = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const bob = step === 1 ? -1 : 0;

  // Top frame rim & bridge (3-tier dark slate shading: #334155 highlight, #1e293b base, #09090b shadow)
  shades.rect(2, 7 + bob, 20, 2, '#1e293b');
  shades.rect(2, 7 + bob, 20, 1, '#334155');
  shades.rect(3, 7 + bob, 5, 1, '#475569');
  shades.rect(14, 7 + bob, 5, 1, '#475569');
  shades.rect(11, 8 + bob, 2, 1, '#09090b');

  // Outer temple tabs
  shades.rect(2, 9 + bob, 1, 2, '#1e293b');
  shades.rect(21, 9 + bob, 1, 2, '#1e293b');
  shades.pset(2, 9 + bob, '#334155');
  shades.pset(21, 9 + bob, '#09090b');

  // Iconic stepped "Deal With It" pixel lenses
  // Left lens (x = 3..10, y = 9..13)
  shades.rect(3, 9 + bob, 8, 2, '#09090b');
  shades.rect(3, 11 + bob, 7, 1, '#09090b');
  shades.rect(4, 12 + bob, 5, 1, '#09090b');
  shades.rect(5, 13 + bob, 3, 1, '#1e293b');
  shades.pset(9, 11 + bob, '#1e293b');
  shades.pset(8, 12 + bob, '#1e293b');

  // Right lens (x = 13..20, y = 9..13)
  shades.rect(13, 9 + bob, 8, 2, '#09090b');
  shades.rect(14, 11 + bob, 7, 1, '#09090b');
  shades.rect(15, 12 + bob, 5, 1, '#09090b');
  shades.rect(16, 13 + bob, 3, 1, '#1e293b');
  shades.pset(20, 10 + bob, '#1e293b');
  shades.pset(19, 11 + bob, '#1e293b');
  shades.pset(19, 12 + bob, '#1e293b');

  // Animated diagonal white lens shine sweeping across between step 0 and step 1
  const shift = step === 1 ? 2 : 0;
  const drawDiagonalShine = (baseX: number): void => {
    // Primary crisp white diagonal streak
    shades.pset(baseX + 1, 9 + bob, '#ffffff');
    shades.pset(baseX, 10 + bob, '#ffffff');
    shades.pset(baseX - 1, 11 + bob, '#e2e8f0');

    // Secondary wider diagonal streak
    shades.pset(baseX + 3, 9 + bob, '#ffffff');
    shades.pset(baseX + 2, 10 + bob, '#ffffff');
    shades.pset(baseX + 1, 11 + bob, '#ffffff');
    shades.pset(baseX, 12 + bob, '#e2e8f0');
  };

  drawDiagonalShine(4 + shift);
  drawDiagonalShine(14 + shift);

  shades.addOutline('#020617');
  buf.composite(shades, 0, 0);

  // Sparkling glint alternating corners
  if (step === 0) {
    buf.stamp(1, 1, SPARKLE_4PT, { W: '#ffffff', Y: '#bae6fd' });
    buf.pset(20, 16, '#e2e8f0');
  } else {
    buf.stamp(18, 1, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    buf.pset(3, 16, '#bae6fd');
  }

  return buf;
}

function renderGhost(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const ghost = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const bob = step === 1 ? -1 : 0;

  // Chibi rounded ghost head & body dome
  ghost.rect(9, 4 + bob, 6, 1, '#f8fafc');
  ghost.rect(7, 5 + bob, 10, 1, '#f8fafc');
  ghost.rect(6, 6 + bob, 12, 1, '#f8fafc');
  ghost.rect(5, 7 + bob, 14, 9, '#f8fafc');

  // Stubby floating side arms (wiggling slightly upward on step 1)
  const armLift = step === 1 ? -1 : 0;
  ghost.rect(3, 11 + bob + armLift, 2, 3, '#f8fafc');
  ghost.pset(4, 10 + bob + armLift, '#f8fafc');
  ghost.rect(19, 11 + bob + armLift, 2, 3, '#e0f2fe');
  ghost.pset(19, 10 + bob + armLift, '#e0f2fe');

  // Wavy floating bottom tail (rippling wave phase between step 0 and step 1)
  ghost.rect(5, 16 + bob, 14, 1, '#e0f2fe');
  if (step === 0) {
    ghost.rect(5, 17 + bob, 4, 1, '#e0f2fe');
    ghost.rect(10, 17 + bob, 4, 1, '#e0f2fe');
    ghost.rect(15, 17 + bob, 4, 1, '#a5b4fc');
    ghost.rect(6, 18 + bob, 2, 1, '#a5b4fc');
    ghost.rect(11, 18 + bob, 2, 1, '#a5b4fc');
    ghost.rect(16, 18 + bob, 2, 1, '#a5b4fc');
  } else {
    ghost.rect(6, 17 + bob, 4, 1, '#e0f2fe');
    ghost.rect(11, 17 + bob, 4, 1, '#e0f2fe');
    ghost.rect(16, 17 + bob, 3, 1, '#a5b4fc');
    ghost.rect(7, 18 + bob, 2, 1, '#a5b4fc');
    ghost.rect(12, 18 + bob, 2, 1, '#a5b4fc');
    ghost.pset(17, 18 + bob, '#a5b4fc');
  }

  // 3-tier pastel cyan-white shading: pure white crown highlight, #e0f2fe mid, #a5b4fc shadow
  ghost.rect(9, 4 + bob, 4, 1, '#ffffff');
  ghost.rect(7, 5 + bob, 5, 1, '#ffffff');
  ghost.rect(6, 6 + bob, 3, 3, '#ffffff');
  ghost.pset(3, 11 + bob + armLift, '#ffffff');

  ghost.rect(15, 6 + bob, 3, 9, '#e0f2fe');
  ghost.rect(14, 14 + bob, 4, 2, '#e0f2fe');
  ghost.rect(5, 15 + bob, 9, 1, '#e0f2fe');
  ghost.pset(3, 13 + bob + armLift, '#e0f2fe');

  ghost.rect(17, 8 + bob, 2, 8, '#a5b4fc');
  ghost.pset(16, 6 + bob, '#a5b4fc');
  ghost.rect(19, 13 + bob + armLift, 2, 1, '#a5b4fc');
  ghost.pset(20, 12 + bob + armLift, '#a5b4fc');

  // Big cheerful eyes (right eye winks on step === 1)
  ghost.rect(8, 9 + bob, 2, 3, '#1e1b4b');
  ghost.pset(8, 9 + bob, '#ffffff');

  if (step === 0) {
    ghost.rect(14, 9 + bob, 2, 3, '#1e1b4b');
    ghost.pset(14, 9 + bob, '#ffffff');
  } else {
    ghost.pset(13, 10 + bob, '#312e81');
    ghost.pset(14, 9 + bob, '#312e81');
    ghost.pset(15, 9 + bob, '#312e81');
    ghost.pset(16, 10 + bob, '#312e81');
  }

  // Rosy cheeks & cute expression
  ghost.rect(6, 12 + bob, 2, 1, '#fda4af');
  ghost.rect(16, 12 + bob, 2, 1, '#fda4af');
  if (step === 0) {
    ghost.rect(11, 12 + bob, 2, 1, '#312e81');
  } else {
    ghost.pset(11, 12 + bob, '#312e81');
    ghost.pset(12, 12 + bob, '#312e81');
    ghost.pset(11, 13 + bob, '#fb7185');
    ghost.pset(12, 13 + bob, '#fb7185');
  }

  ghost.addOutline('#312e81');
  buf.composite(ghost, 0, 0);

  // Floating spirit wisps
  if (step === 0) {
    buf.pset(2, 6, '#bae6fd');
    buf.pset(21, 9, '#ffffff');
    buf.pset(12, 21, '#a5b4fc');
  } else {
    buf.pset(2, 4, '#ffffff');
    buf.pset(21, 7, '#bae6fd');
    buf.pset(10, 20, '#ffffff');
  }

  return buf;
}

function renderBulb(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const bulb = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Golden glass bulb dome (x = 6..17, y = 4..15)
  bulb.rect(9, 4, 6, 1, '#facc15');
  bulb.rect(8, 5, 8, 1, '#facc15');
  bulb.rect(7, 6, 10, 1, '#facc15');
  bulb.rect(6, 7, 12, 4, '#facc15');
  bulb.rect(7, 11, 10, 2, '#facc15');
  bulb.rect(8, 13, 8, 1, '#facc15');
  bulb.rect(9, 14, 6, 2, '#facc15');

  // 3-tier golden glass shading: warm #eab308 shadow, bright #fde047 mid, #fef9c3 glow core
  bulb.rect(15, 7, 2, 5, '#eab308');
  bulb.rect(14, 12, 2, 2, '#eab308');
  bulb.rect(13, 14, 2, 2, '#eab308');
  bulb.pset(16, 6, '#eab308');
  bulb.pset(17, 9, '#ca8a04');
  bulb.pset(17, 10, '#ca8a04');

  bulb.rect(9, 4, 4, 1, '#fde047');
  bulb.rect(8, 5, 6, 1, '#fde047');
  bulb.rect(7, 6, 7, 5, '#fde047');
  bulb.rect(8, 11, 6, 2, '#fde047');
  bulb.rect(9, 13, 4, 2, '#fde047');

  // Glass specular & inner brightness (intensifies on step === 1)
  if (step === 1) {
    bulb.rect(9, 5, 5, 2, '#fef9c3');
    bulb.rect(8, 7, 7, 4, '#fef9c3');
    bulb.rect(10, 11, 4, 2, '#fef9c3');
    bulb.rect(8, 6, 2, 2, '#ffffff');
    bulb.pset(7, 8, '#ffffff');
  } else {
    bulb.rect(8, 5, 3, 2, '#fef9c3');
    bulb.rect(7, 7, 2, 3, '#fef9c3');
    bulb.pset(8, 6, '#ffffff');
  }

  // Glowing filament inside glass bulb
  const filamentGlow = step === 1 ? '#ffffff' : '#fef08a';
  const filamentStem = step === 1 ? '#f59e0b' : '#b45309';
  bulb.rect(10, 11, 1, 4, filamentStem);
  bulb.rect(13, 11, 1, 4, filamentStem);
  bulb.pset(10, 10, filamentGlow);
  bulb.pset(11, 9, filamentGlow);
  bulb.pset(12, 9, filamentGlow);
  bulb.pset(13, 10, filamentGlow);
  bulb.pset(11, 10, '#fde047');
  bulb.pset(12, 10, '#fde047');

  // Metallic screw base (y = 16..20, x = 9..14)
  bulb.rect(9, 16, 6, 4, '#94a3b8');
  bulb.rect(9, 16, 2, 4, '#cbd5e1');
  bulb.rect(13, 16, 2, 4, '#64748b');
  bulb.rect(9, 17, 6, 1, '#64748b');
  bulb.rect(9, 19, 6, 1, '#64748b');
  bulb.pset(9, 17, '#94a3b8');
  bulb.pset(9, 19, '#94a3b8');
  bulb.rect(10, 20, 4, 1, '#475569');

  bulb.addOutline('#451a03');
  buf.composite(bulb, 0, 0);

  // Radiant yellow rays flashing outward on step === 1
  if (step === 0) {
    buf.pset(11, 1, '#fde047');
    buf.pset(12, 1, '#fde047');
    buf.pset(4, 4, '#fde047');
    buf.pset(19, 4, '#fde047');
    buf.pset(3, 9, '#fef08a');
    buf.pset(20, 9, '#fef08a');
  } else {
    // Top ray
    buf.rect(11, 0, 2, 1, '#ffffff');
    buf.rect(11, 1, 2, 1, '#fde047');
    // Upper-left & upper-right diagonal rays
    buf.pset(3, 2, '#ffffff');
    buf.pset(4, 3, '#fef08a');
    buf.pset(5, 4, '#fde047');
    buf.pset(20, 2, '#ffffff');
    buf.pset(19, 3, '#fef08a');
    buf.pset(18, 4, '#fde047');
    // Horizontal side rays
    buf.pset(1, 9, '#ffffff');
    buf.rect(2, 9, 2, 1, '#fde047');
    buf.pset(22, 9, '#ffffff');
    buf.rect(20, 9, 2, 1, '#fde047');
    // Lower-left & lower-right diagonal rays
    buf.pset(3, 15, '#fef08a');
    buf.pset(4, 14, '#fde047');
    buf.pset(20, 15, '#fef08a');
    buf.pset(19, 14, '#fde047');
  }

  return buf;
}

function renderConfetti(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const cone = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const rx = step === 1 ? -1 : 0;
  const ry = step === 1 ? 1 : 0;

  // Party popper cone pointing from bottom-left (3, 20) to mouth rim (6, 11)..(13, 18)
  const tipX = 3 + rx;
  const tipY = 20 + ry;
  cone.tri(tipX, tipY, 6 + rx, 11 + ry, 13 + rx, 18 + ry, '#f97316');

  // Apply colorful diagonal stripes (#f97316 / #fde047 / #ec4899) with 3-tier shading
  for (let y = 0; y < EMOTE_GRID; y++) {
    for (let x = 0; x < EMOTE_GRID; x++) {
      if (cone.pget(x, y) === null) continue;
      const along = x - tipX + (tipY - y);
      const cross = x - tipX - (tipY - y);
      const stripe = Math.floor(along / 2) % 3;

      let col: string;
      if (stripe === 0) {
        col = cross <= -2 ? '#fb923c' : cross >= 2 ? '#c2410c' : '#f97316';
      } else if (stripe === 1) {
        col = cross <= -2 ? '#fef08a' : cross >= 2 ? '#eab308' : '#fde047';
      } else {
        col = cross <= -2 ? '#f9a8d4' : cross >= 2 ? '#be185d' : '#ec4899';
      }
      cone.pset(x, y, col);
    }
  }

  // Hollow dark cone mouth rim
  cone.line(7 + rx, 12 + ry, 12 + rx, 17 + ry, '#7c2d12', 1);
  cone.pset(7 + rx, 13 + ry, '#451a03');
  cone.pset(9 + rx, 15 + ry, '#451a03');
  cone.pset(11 + rx, 17 + ry, '#451a03');

  cone.addOutline('#451a03');
  buf.composite(cone, 0, 0);

  if (step === 0) {
    // Rainbow streamers bursting from the cone mouth
    buf.pset(10, 12, '#ef4444');
    buf.pset(11, 10, '#ef4444');
    buf.pset(12, 9, '#ef4444');
    buf.pset(14, 8, '#fca5a5');

    buf.pset(12, 13, '#38bdf8');
    buf.pset(14, 12, '#38bdf8');
    buf.pset(16, 12, '#38bdf8');
    buf.pset(17, 13, '#bae6fd');

    buf.pset(11, 15, '#4ade80');
    buf.pset(13, 15, '#4ade80');
    buf.pset(15, 16, '#4ade80');
    buf.pset(17, 16, '#bbf7d0');

    buf.pset(8, 10, '#fde047');
    buf.pset(8, 8, '#fde047');
    buf.pset(9, 6, '#fef08a');

    // Pixel confetti squares & sparks
    buf.rect(12, 5, 2, 2, '#fde047');
    buf.rect(15, 9, 2, 2, '#ef4444');
    buf.pset(10, 4, '#38bdf8');
    buf.pset(17, 6, '#38bdf8');
    buf.pset(6, 7, '#4ade80');
    buf.pset(19, 10, '#4ade80');
    buf.pset(19, 15, '#ef4444');
    buf.pset(13, 11, '#ffffff');
    buf.pset(15, 7, '#ffffff');
  } else {
    // Higher & wider rainbow streamers on step === 1
    buf.pset(10, 10, '#ef4444');
    buf.pset(12, 8, '#ef4444');
    buf.pset(14, 6, '#ef4444');
    buf.pset(16, 4, '#fca5a5');

    buf.pset(12, 12, '#38bdf8');
    buf.pset(14, 11, '#38bdf8');
    buf.pset(17, 10, '#38bdf8');
    buf.pset(19, 10, '#bae6fd');
    buf.pset(20, 11, '#38bdf8');

    buf.pset(12, 15, '#4ade80');
    buf.pset(15, 15, '#4ade80');
    buf.pset(17, 16, '#4ade80');
    buf.pset(19, 17, '#4ade80');
    buf.pset(21, 17, '#bbf7d0');

    buf.pset(8, 8, '#fde047');
    buf.pset(8, 5, '#fde047');
    buf.pset(9, 3, '#fef08a');

    // Higher confetti explosion pieces
    buf.rect(12, 2, 2, 2, '#ef4444');
    buf.rect(15, 1, 2, 1, '#fde047');
    buf.rect(19, 6, 2, 2, '#ef4444');
    buf.rect(6, 4, 2, 1, '#4ade80');
    buf.rect(18, 2, 2, 2, '#38bdf8');
    buf.pset(11, 1, '#38bdf8');
    buf.pset(22, 9, '#4ade80');
    buf.pset(21, 14, '#38bdf8');
    buf.pset(18, 13, '#fde047');
    buf.pset(14, 19, '#fde047');
    buf.pset(21, 4, '#ec4899');
    buf.pset(14, 4, '#ffffff');
    buf.pset(17, 8, '#ffffff');
    buf.pset(11, 11, '#ffffff');
  }

  return buf;
}

/**
 * Renders Batch 4 pixel-art emotes (`shades`, `ghost`, `bulb`, `confetti`).
 * Returns `null` for any emote ID handled by other batches or the core bakery.
 */
export function renderEmoteBatch4(emoteId: EmoteId, step: number): PixelBuffer | null {
  switch (emoteId) {
    case 'shades':
      return renderShades(step);
    case 'ghost':
      return renderGhost(step);
    case 'bulb':
      return renderBulb(step);
    case 'confetti':
      return renderConfetti(step);
    default:
      return null;
  }
}
