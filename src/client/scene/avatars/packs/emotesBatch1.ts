import { EMOTE_GRID, PixelBuffer, SPARKLE_4PT } from '../pixelBuffer';
import type { EmoteId } from '../../../../shared/types/multiplayer';

function renderBonk(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const dy = step === 1 ? 2 : -1;

  // Diagonal wooden meme bat (handle top-right -> heavy barrel bottom-left)
  const bat = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  bat.circle(19, 4 + dy, 1.4, '#92400e');
  bat.line(18, 5 + dy, 14, 9 + dy, '#78350f', 2);
  bat.line(14, 9 + dy, 11, 11 + dy, '#d97706', 3);
  bat.line(11, 11 + dy, 8, 13 + dy, '#d97706', 4);
  bat.circle(8, 13 + dy, 2.3, '#d97706');

  // 3-tier wood shading: bright upper highlight + darker lower edge
  bat.line(13, 8 + dy, 8, 12 + dy, '#fbbf24', 1);
  bat.pset(10, 10 + dy, '#fef3c7');
  bat.pset(9, 11 + dy, '#fef3c7');
  bat.line(14, 10 + dy, 9, 14 + dy, '#92400e', 1);
  bat.pset(18, 5 + dy, '#b45309');
  bat.addOutline('#451a03');

  // Impact starburst below/under the strike point
  const burst = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  if (step === 1) {
    // Big fiery yellow/orange comic impact burst
    burst.line(3, 16, 11, 18, '#f97316', 1);
    burst.line(7, 13, 7, 21, '#f97316', 1);
    burst.line(4, 14, 10, 20, '#f97316', 1);
    burst.line(4, 20, 10, 14, '#f97316', 1);
    burst.circle(7, 17, 2.2, '#fde047');
    burst.addOutline('#7c2d12');
    // Re-punch bright yellow/white inner rays & core
    burst.pset(7, 14, '#fde047');
    burst.pset(7, 20, '#fde047');
    burst.pset(4, 17, '#fde047');
    burst.pset(10, 17, '#fde047');
    burst.pset(7, 17, '#ffffff');
    burst.pset(6, 17, '#ffffff');
    burst.pset(7, 16, '#ffffff');
    // Flying impact sparks
    burst.pset(2, 14, '#fde047');
    burst.pset(13, 21, '#ffffff');
    burst.pset(3, 21, '#f97316');
  } else {
    // Pre-strike target twinkle + swing motion lines
    burst.stamp(4, 15, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    burst.line(15, 2, 17, 2, '#fde047', 1);
    burst.line(20, 6, 21, 8, '#fb923c', 1);
  }

  buf.composite(bat, 0, 0);
  buf.composite(burst, 0, 0);
  return buf;
}

function renderStonks(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const pulse = step === 1 ? -1 : 0;

  // Subtle dark green chart axes & grid backdrop
  const grid = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  grid.rect(3, 5, 1, 16, '#14532d');
  grid.rect(3, 20, 17, 1, '#14532d');
  grid.pset(5, 10, '#166534');
  grid.pset(8, 10, '#166534');
  grid.pset(11, 10, '#166534');
  grid.pset(5, 15, '#166534');
  grid.pset(14, 15, '#166534');
  grid.pset(17, 15, '#166534');
  grid.addOutline('#052e16');

  // Crisp emerald-green stepped upward arrow
  const arrow = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  // Step 1
  arrow.rect(5, 17, 4, 2, '#22c55e');
  arrow.rect(5, 17, 4, 1, '#4ade80');
  // Riser 1
  arrow.rect(8, 13, 2, 6, '#22c55e');
  arrow.pset(8, 13, '#86efac');
  // Step 2
  arrow.rect(8, 13, 5, 2, '#22c55e');
  arrow.rect(8, 13, 4, 1, '#4ade80');
  // Riser 2
  arrow.rect(12, 9, 2, 6, '#22c55e');
  arrow.pset(12, 9, '#86efac');
  // Final surge + bold arrowhead pointing up-right
  arrow.rect(12, 9 + pulse, 4, 2 - pulse, '#4ade80');
  arrow.tri(13, 6 + pulse, 18, 6 + pulse, 18, 11 + pulse, '#22c55e');
  arrow.line(14, 6 + pulse, 18, 6 + pulse, '#86efac', 1);
  arrow.pset(17, 7 + pulse, '#4ade80');
  arrow.pset(17, 8 + pulse, '#4ade80');
  arrow.addOutline('#052e16');

  // Glowing gold coin & sparkle at arrow tip
  const coin = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  coin.circle(19, 4 + pulse, 2.2, '#f59e0b');
  coin.circle(18.7, 3.7 + pulse, 1.5, '#fde047');
  coin.pset(18, 3 + pulse, '#ffffff');
  coin.addOutline('#422006');
  if (step === 1) {
    coin.stamp(13, 1, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
  } else {
    coin.pset(15, 3, '#fde047');
    coin.pset(21, 7, '#86efac');
  }

  buf.composite(grid, 0, 0);
  buf.composite(arrow, 0, 0);
  buf.composite(coin, 0, 0);
  return buf;
}

function renderSparkle(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const star = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Big radiant 4-point golden-cyan magic star centered at (12, 12)
  const reach = step === 1 ? 9 : 8;
  // Base golden 4-point diamond/star
  star.tri(12, 12 - reach, 10, 12, 14, 12, '#f59e0b');
  star.tri(12, 12 + reach, 10, 12, 14, 12, '#f59e0b');
  star.tri(12 - reach, 12, 12, 10, 12, 14, '#f59e0b');
  star.tri(12 + reach, 12, 12, 10, 12, 14, '#f59e0b');
  star.circle(12, 12, 3.1, '#fde047');

  // Cyan magic rim highlights & crisp white core
  star.line(12, 12 - reach + 1, 12, 12 + reach - 1, '#fde047', 1);
  star.line(12 - reach + 1, 12, 12 + reach - 1, 12, '#fde047', 1);
  star.pset(12, 12 - reach, '#67e8f9');
  star.pset(12, 12 + reach, '#67e8f9');
  star.pset(12 - reach, 12, '#67e8f9');
  star.pset(12 + reach, 12, '#67e8f9');
  star.pset(10, 10, '#38bdf8');
  star.pset(14, 10, '#38bdf8');
  star.pset(10, 14, '#38bdf8');
  star.pset(14, 14, '#38bdf8');

  // White hot inner cross
  star.rect(11, 11, 3, 3, '#ffffff');
  star.pset(12, 9, '#ffffff');
  star.pset(12, 15, '#ffffff');
  star.pset(9, 12, '#ffffff');
  star.pset(15, 12, '#ffffff');
  if (step === 1) {
    star.pset(12, 8, '#ffffff');
    star.pset(12, 16, '#ffffff');
    star.pset(8, 12, '#ffffff');
    star.pset(16, 12, '#ffffff');
  }
  star.addOutline('#1e1b4b');

  // Flanking twin twinkling stars alternating size/glow between steps
  const twins = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  if (step === 0) {
    twins.stamp(2, 3, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    // Smaller cyan twinkle bottom-right
    twins.pset(19, 18, '#ffffff');
    twins.pset(19, 17, '#38bdf8');
    twins.pset(19, 19, '#38bdf8');
    twins.pset(18, 18, '#38bdf8');
    twins.pset(20, 18, '#38bdf8');
    twins.pset(19, 5, '#fde047');
  } else {
    // Smaller cyan twinkle top-left
    twins.pset(4, 5, '#ffffff');
    twins.pset(4, 4, '#38bdf8');
    twins.pset(4, 6, '#38bdf8');
    twins.pset(3, 5, '#38bdf8');
    twins.pset(5, 5, '#38bdf8');
    twins.stamp(17, 16, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    twins.pset(5, 19, '#67e8f9');
  }
  twins.addOutline('#1e1b4b');

  buf.composite(star, 0, 0);
  buf.composite(twins, 0, 0);
  return buf;
}

function renderSkull(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const jitterY = step === 1 ? -1 : 0;

  const sk = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  // Chibi rounded cranium + jaw centered at x = 12
  sk.ellipse(12, 9.5 + jitterY, 6.8, 5.5, '#f8fafc');
  sk.rect(8, 14 + jitterY, 9, 5, '#f8fafc');

  // 3-tier bone shading (#ffffff highlight, #e2e8f0 mid, #94a3b8 shadow)
  sk.ellipse(10, 7 + jitterY, 2.8, 1.5, '#ffffff');
  sk.rect(16, 7 + jitterY, 2, 6, '#e2e8f0');
  sk.rect(15, 14 + jitterY, 2, 5, '#e2e8f0');
  sk.rect(8, 18 + jitterY, 9, 1, '#94a3b8');
  sk.pset(6, 12 + jitterY, '#94a3b8');
  sk.pset(18, 12 + jitterY, '#94a3b8');
  sk.addOutline('#0f172a');

  // Big dark hollow eye sockets
  sk.rect(7, 9 + jitterY, 3, 3, '#0f172a');
  sk.rect(8, 12 + jitterY, 2, 1, '#0f172a');
  sk.pset(7, 11 + jitterY, '#1e293b');
  sk.rect(15, 9 + jitterY, 3, 3, '#0f172a');
  sk.rect(15, 12 + jitterY, 2, 1, '#0f172a');
  sk.pset(17, 11 + jitterY, '#1e293b');

  // Tiny nose triangle
  sk.pset(12, 12 + jitterY, '#0f172a');
  sk.rect(11, 13 + jitterY, 3, 1, '#0f172a');

  // Toothy grin (4 distinct teeth across x = 8..16)
  sk.rect(8, 15 + jitterY, 9, 1, '#0f172a');
  sk.pset(8, 14 + jitterY, '#94a3b8');
  sk.pset(16, 14 + jitterY, '#94a3b8');
  for (let x = 8; x <= 16; x += 2) {
    sk.rect(x, 16 + jitterY, 1, 2, '#0f172a');
  }
  for (let x = 9; x <= 15; x += 2) {
    sk.pset(x, 16 + jitterY, '#f8fafc');
    sk.pset(x, 17 + jitterY, '#e2e8f0');
  }

  // Comic sweat drop & sparkle jitter
  const fx = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  if (step === 1) {
    // Comic cyan sweat droplet sliding down right side
    fx.pset(20, 7, '#bae6fd');
    fx.rect(19, 8, 2, 2, '#38bdf8');
    fx.pset(20, 8, '#ffffff');
    fx.addOutline('#0f172a');
    // Jitter sparkle at top-left
    fx.pset(3, 5, '#fde047');
    fx.pset(3, 4, '#ffffff');
    fx.pset(2, 5, '#ffffff');
  } else {
    fx.pset(20, 6, '#38bdf8');
    fx.pset(20, 7, '#bae6fd');
    fx.pset(3, 6, '#94a3b8');
  }

  buf.composite(sk, 0, 0);
  buf.composite(fx, 0, 0);
  return buf;
}

function renderBoba(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const bob = step === 1 ? -1 : 0;

  const cup = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Pink striped straw sticking out top
  cup.rect(13, 3 + bob, 2, 1, '#ec4899');
  cup.rect(13, 4 + bob, 2, 1, '#fbcfe8');
  cup.rect(12, 5 + bob, 2, 1, '#ec4899');
  cup.rect(12, 6 + bob, 2, 1, '#ffffff');
  cup.rect(12, 7 + bob, 2, 1, '#ec4899');

  // Dome lid (#f8fafc base, #e2e8f0 shadow, #ffffff shine)
  cup.ellipse(12, 10 + bob, 5.2, 3.2, '#f8fafc');
  cup.rect(14, 8 + bob, 3, 2, '#e2e8f0');
  cup.pset(9, 8 + bob, '#ffffff');
  cup.pset(10, 8 + bob, '#ffffff');
  // Lid rim
  cup.rect(6, 10 + bob, 13, 2, '#e2e8f0');
  cup.rect(6, 10 + bob, 9, 1, '#ffffff');

  // Milk tea body + caramel gradient
  cup.rect(7, 12 + bob, 11, 4, '#fef3c7');
  cup.rect(15, 12 + bob, 3, 4, '#fde68a');
  cup.rect(7, 16 + bob, 11, 2, '#f59e0b');
  cup.rect(15, 16 + bob, 3, 2, '#d97706');
  cup.rect(8, 18 + bob, 9, 3, '#d97706');
  cup.rect(14, 18 + bob, 3, 3, '#b45309');

  // Left glass reflection
  cup.rect(8, 12 + bob, 1, 7, '#ffffff');

  cup.addOutline('#292524');

  // Tapioca pearls at bottom (#1c1917 with subtle #57534e specular dot)
  const pearls: readonly [number, number][] = [
    [9, 19],
    [12, 19],
    [15, 19],
  ];
  for (const [px, py] of pearls) {
    cup.rect(px, py + bob, 2, 2, '#1c1917');
    cup.pset(px, py + bob, '#57534e');
  }
  cup.pset(11, 18 + bob, '#1c1917');

  // Tiny adorable face on cup
  cup.pset(10, 14 + bob, '#1c1917');
  cup.pset(14, 14 + bob, '#1c1917');
  cup.pset(9, 15 + bob, '#f472b6');
  cup.pset(15, 15 + bob, '#f472b6');
  cup.pset(12, 15 + bob, '#78350f');

  // Rising happy sparkles
  if (step === 1) {
    cup.stamp(1, 4, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    cup.pset(19, 6, '#f472b6');
    cup.pset(20, 5, '#fbcfe8');
    cup.pset(18, 4, '#ffffff');
  } else {
    cup.pset(4, 9, '#fde047');
    cup.pset(20, 10, '#f472b6');
  }

  buf.composite(cup, 0, 0);
  return buf;
}

/**
 * Renders Batch 1 pixel-art emotes (`bonk`, `stonks`, `sparkle`, `skull`, `boba`).
 * Returns `null` for any emote ID handled by other batches or the core bakery.
 */
export function renderEmoteBatch1(emoteId: EmoteId, step: number): PixelBuffer | null {
  switch (emoteId) {
    case 'bonk':
      return renderBonk(step);
    case 'stonks':
      return renderStonks(step);
    case 'sparkle':
      return renderSparkle(step);
    case 'skull':
      return renderSkull(step);
    case 'boba':
      return renderBoba(step);
    default:
      return null;
  }
}
