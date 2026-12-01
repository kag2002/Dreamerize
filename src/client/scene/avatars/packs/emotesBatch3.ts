import { EMOTE_GRID, PixelBuffer, SPARKLE_4PT } from '../pixelBuffer';
import type { EmoteId } from '../../../../shared/types/multiplayer';

function renderTrophy(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const cup = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Dual curved championship handles (with clear interior cutouts)
  // Left handle
  cup.rect(3, 6, 4, 1, '#fde047');
  cup.rect(2, 7, 1, 4, '#f59e0b');
  cup.rect(3, 11, 5, 1, '#b45309');
  cup.pset(2, 7, '#fde047');
  cup.pset(2, 10, '#b45309');

  // Right handle
  cup.rect(17, 6, 4, 1, '#f59e0b');
  cup.rect(21, 7, 1, 4, '#b45309');
  cup.rect(16, 11, 5, 1, '#b45309');
  cup.pset(21, 7, '#f59e0b');

  // Main golden cup bowl (y = 5..14, centered at x = 11..12)
  cup.rect(6, 5, 12, 2, '#f59e0b');
  cup.rect(7, 7, 10, 3, '#f59e0b');
  cup.rect(8, 10, 8, 3, '#f59e0b');
  cup.rect(9, 13, 6, 1, '#f59e0b');
  cup.rect(10, 14, 4, 1, '#b45309');

  // 3-tier golden bowl shading: bright left/rim highlights + deep amber right shadow
  cup.rect(6, 5, 11, 1, '#fde047');
  cup.rect(7, 5, 4, 1, '#fef9c3');
  cup.rect(7, 6, 2, 4, '#fde047');
  cup.rect(8, 6, 1, 3, '#fef9c3');
  cup.rect(8, 10, 2, 2, '#fde047');
  cup.pset(9, 12, '#fde047');

  // Right & lower bowl shadow
  cup.rect(16, 6, 1, 4, '#b45309');
  cup.rect(14, 10, 2, 3, '#b45309');
  cup.rect(13, 13, 2, 1, '#b45309');
  cup.pset(17, 6, '#b45309');

  // Animated specular glint sweeping on the cup
  if (step === 1) {
    cup.pset(11, 5, '#ffffff');
    cup.pset(8, 7, '#ffffff');
    cup.pset(11, 8, '#fef9c3');
    cup.pset(11, 9, '#fde047');
  } else {
    cup.pset(7, 5, '#ffffff');
    cup.pset(12, 9, '#fde047');
  }

  // Stem + decorative collar knop
  cup.rect(11, 15, 2, 3, '#f59e0b');
  cup.rect(11, 15, 1, 3, '#fde047');
  cup.rect(12, 15, 1, 3, '#b45309');
  cup.rect(10, 16, 4, 1, '#fde047');
  cup.pset(13, 16, '#b45309');

  // Stepped pedestal base
  cup.rect(8, 18, 8, 2, '#f59e0b');
  cup.rect(8, 18, 5, 1, '#fde047');
  cup.rect(14, 18, 2, 2, '#b45309');
  cup.rect(8, 19, 8, 1, '#b45309');

  cup.rect(6, 20, 12, 2, '#b45309');
  cup.rect(6, 20, 8, 1, '#f59e0b');
  cup.rect(6, 20, 3, 1, '#fde047');
  cup.rect(10, 20, 4, 1, '#fef08a');
  cup.rect(15, 20, 3, 2, '#92400e');

  cup.addOutline('#451a03');
  buf.composite(cup, 0, 0);

  // Twinkling 4-point sparkle alternating left/right
  if (step === 0) {
    buf.stamp(0, 0, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    buf.pset(20, 14, '#fde047');
  } else {
    buf.stamp(19, 0, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    buf.pset(3, 14, '#fde047');
  }

  return buf;
}

function renderCrown(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const bob = step === 1 ? -1 : 0;

  const crown = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Three regal spires (left flared, tall center, right flared)
  // Center spire
  crown.rect(11, 5 + bob, 2, 2, '#fde047');
  crown.rect(10, 6 + bob, 4, 3, '#fde047');
  crown.rect(9, 9 + bob, 6, 3, '#fde047');

  // Left spire
  crown.rect(3, 6 + bob, 2, 2, '#fde047');
  crown.rect(3, 7 + bob, 3, 2, '#fde047');
  crown.rect(4, 9 + bob, 3, 2, '#fde047');
  crown.rect(4, 11 + bob, 4, 1, '#fde047');

  // Right spire
  crown.rect(19, 6 + bob, 2, 2, '#f59e0b');
  crown.rect(18, 7 + bob, 3, 2, '#f59e0b');
  crown.rect(17, 9 + bob, 3, 2, '#f59e0b');
  crown.rect(16, 11 + bob, 4, 1, '#f59e0b');

  // Crown body + royal band (y = 12..19)
  crown.rect(4, 12 + bob, 16, 8, '#f59e0b');

  // 3-tier gold shading: bright top/left highlights + deep right/bottom trim
  crown.rect(4, 12 + bob, 10, 3, '#fde047');
  crown.rect(11, 5 + bob, 1, 2, '#fef08a');
  crown.rect(3, 6 + bob, 1, 2, '#fef08a');
  crown.rect(4, 9 + bob, 2, 5, '#fef08a');
  crown.rect(10, 6 + bob, 1, 5, '#fef08a');

  // Raised trim ridge along the band
  crown.rect(4, 15 + bob, 16, 1, '#fde047');
  crown.rect(4, 15 + bob, 8, 1, '#fef08a');
  crown.rect(17, 15 + bob, 3, 1, '#d97706');

  // Right-side & bottom shadow
  crown.rect(18, 12 + bob, 2, 7, '#d97706');
  crown.rect(19, 7 + bob, 2, 2, '#d97706');
  crown.rect(13, 9 + bob, 2, 3, '#f59e0b');
  crown.rect(4, 19 + bob, 16, 1, '#b45309');
  crown.rect(5, 19 + bob, 6, 1, '#d97706');

  // Studded ruby (#ef4444) and sapphire (#38bdf8) gems
  // Upper center sapphire
  crown.rect(11, 8 + bob, 2, 2, '#38bdf8');
  crown.pset(11, 8 + bob, '#e0f2fe');
  crown.pset(12, 9 + bob, '#0284c7');

  // Center band ruby
  crown.rect(11, 16 + bob, 2, 2, '#ef4444');
  crown.pset(11, 16 + bob, '#fecaca');
  crown.pset(12, 17 + bob, '#991b1b');

  // Left band sapphire
  crown.rect(6, 16 + bob, 2, 2, '#38bdf8');
  crown.pset(6, 16 + bob, '#e0f2fe');
  crown.pset(7, 17 + bob, '#0284c7');

  // Right band sapphire
  crown.rect(16, 16 + bob, 2, 2, '#38bdf8');
  crown.pset(16, 16 + bob, '#e0f2fe');
  crown.pset(17, 17 + bob, '#0284c7');

  // Gem glint brightening on step === 1
  if (step === 1) {
    crown.pset(11, 5 + bob, '#ffffff');
    crown.pset(11, 16 + bob, '#ffffff');
    crown.pset(6, 16 + bob, '#ffffff');
  }

  crown.addOutline('#451a03');
  buf.composite(crown, 0, 0);

  // Sparkle on step === 1
  if (step === 1) {
    buf.stamp(6, 0, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    buf.pset(20, 3, '#fde047');
    buf.pset(2, 13, '#bae6fd');
  } else {
    buf.pset(8, 2, '#fde047');
    buf.pset(21, 11, '#bae6fd');
  }

  return buf;
}

const RAINBOW_BANDS: readonly { min: number; max: number; base: string; shine: string }[] = [
  { min: 8.75, max: 9.8, base: '#ef4444', shine: '#fca5a5' },
  { min: 7.7, max: 8.75, base: '#f97316', shine: '#fdba74' },
  { min: 6.65, max: 7.7, base: '#fde047', shine: '#fef9c3' },
  { min: 5.6, max: 6.65, base: '#22c55e', shine: '#86efac' },
  { min: 4.55, max: 5.6, base: '#38bdf8', shine: '#bae6fd' },
  { min: 3.5, max: 4.55, base: '#a855f7', shine: '#d8b4fe' },
];

function renderRainbow(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Curved 6-band rainbow arc centered at (11.5, 15.5)
  const arc = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const cx = 11.5;
  const cy = 15.5;

  for (let py = 5; py <= 15; py++) {
    const dy = py - cy;
    for (let px = 1; px <= 22; px++) {
      const dx = px - cx;
      const dist = Math.hypot(dx, dy);
      for (let i = 0; i < RAINBOW_BANDS.length; i++) {
        const band = RAINBOW_BANDS[i];
        if (dist >= band.min && dist < band.max) {
          // Animated shimmer sweeping across the upper arch on step === 1
          const shimmerCol = step === 1 ? 13 : 9;
          const isShimmer = py <= 9 && Math.abs(px - shimmerCol) <= 1 && (px + py + i) % 2 === 0;
          arc.pset(px, py, isShimmer ? band.shine : band.base);
          break;
        }
      }
    }
  }
  arc.addOutline('#1e1b4b');

  // Two fluffy white pixel clouds flanking the rainbow ends
  const clouds = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Left cloud (x = 1..9, y = 14..19)
  clouds.circle(3.8, 17.2, 2.2, '#f8fafc');
  clouds.circle(6.2, 16.0, 2.5, '#f8fafc');
  clouds.circle(8.3, 17.5, 1.9, '#f8fafc');
  clouds.rect(3, 17, 6, 3, '#f8fafc');
  // Left cloud 3-tier highlights & bottom shadow
  clouds.rect(5, 14, 2, 1, '#ffffff');
  clouds.rect(3, 15, 2, 1, '#ffffff');
  clouds.rect(2, 16, 1, 2, '#ffffff');
  clouds.rect(3, 19, 6, 1, '#cbd5e1');
  clouds.pset(9, 18, '#cbd5e1');

  // Right cloud (x = 14..22, y = 14..19)
  clouds.circle(15.2, 17.5, 1.9, '#f8fafc');
  clouds.circle(17.3, 16.0, 2.5, '#f8fafc');
  clouds.circle(19.7, 17.2, 2.2, '#f8fafc');
  clouds.rect(14, 17, 6, 3, '#f8fafc');
  // Right cloud 3-tier highlights & bottom shadow
  clouds.rect(16, 14, 2, 1, '#ffffff');
  clouds.rect(19, 15, 2, 1, '#ffffff');
  clouds.pset(15, 16, '#ffffff');
  clouds.rect(14, 19, 6, 1, '#cbd5e1');
  clouds.pset(21, 18, '#cbd5e1');

  clouds.addOutline('#334155');

  buf.composite(arc, 0, 0);
  buf.composite(clouds, 0, 0);

  // Twinkling star dots around the rainbow
  if (step === 0) {
    // Top-left bright plus twinkle
    buf.pset(3, 3, '#ffffff');
    buf.pset(3, 2, '#fde047');
    buf.pset(3, 4, '#fde047');
    buf.pset(2, 3, '#fde047');
    buf.pset(4, 3, '#fde047');

    buf.pset(20, 4, '#bae6fd');
    buf.pset(11, 15, '#fde047');
    buf.pset(12, 21, '#ffffff');
  } else {
    // Top-right bright plus twinkle
    buf.pset(20, 4, '#ffffff');
    buf.pset(20, 3, '#fde047');
    buf.pset(20, 5, '#fde047');
    buf.pset(19, 4, '#fde047');
    buf.pset(21, 4, '#fde047');

    buf.pset(3, 3, '#fde047');
    buf.pset(11, 15, '#ffffff');
    buf.pset(12, 14, '#bae6fd');
    buf.pset(6, 21, '#bae6fd');
  }

  return buf;
}

function renderPizza(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const slice = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Golden baked crust arch (y = 3..6, x = 4..19)
  slice.rect(7, 3, 10, 1, '#f59e0b');
  slice.rect(5, 4, 14, 1, '#d97706');
  slice.rect(4, 5, 16, 2, '#d97706');

  // 3-tier crust shading: upper-left toasted highlight + underside seam shadow
  slice.rect(8, 3, 6, 1, '#fbbf24');
  slice.rect(6, 4, 8, 1, '#f59e0b');
  slice.rect(4, 5, 4, 1, '#f59e0b');
  slice.rect(16, 5, 4, 1, '#b45309');
  slice.rect(4, 6, 16, 1, '#b45309');
  slice.rect(15, 6, 5, 1, '#92400e');

  // Triangular golden cheese body (y = 7..19)
  slice.tri(5, 7, 18, 7, 11.5, 19, '#facc15');

  // 3-tier cheese shading: melted bright highlight on left + warm shadow on right
  slice.line(6, 7, 11, 18, '#fde047', 1);
  slice.line(7, 7, 11, 16, '#fde047', 1);
  slice.rect(6, 7, 6, 1, '#fde047');
  slice.pset(7, 7, '#fef08a');
  slice.pset(11, 8, '#fef08a');
  slice.pset(10, 12, '#fef08a');
  slice.line(17, 7, 12, 18, '#eab308', 1);

  // Savory pepperoni rounds (#ef4444) with highlight & shadow
  const drawPepperoni = (cx: number, cy: number, r: number): void => {
    slice.circle(cx, cy, r, '#ef4444');
    slice.pset(Math.floor(cx), Math.floor(cy), '#fca5a5');
    slice.pset(Math.ceil(cx), Math.ceil(cy), '#b91c1c');
  };

  drawPepperoni(8.5, 9.5, 1.6);
  drawPepperoni(14.5, 9.5, 1.6);
  drawPepperoni(11.5, 14.0, 1.5);

  // Melting cheese drips pulsing between step === 0 and step === 1
  if (step === 1) {
    // Stretchy gooey main tip drip (y = 19..22)
    slice.pset(11, 19, '#fde047');
    slice.pset(12, 19, '#facc15');
    slice.pset(11, 20, '#fde047');
    slice.pset(12, 20, '#facc15');
    slice.pset(11, 21, '#fef08a');
    slice.pset(12, 21, '#fde047');
    slice.pset(11, 22, '#facc15');

    // Side cheese oozes stretching down
    slice.pset(16, 11, '#facc15');
    slice.pset(16, 12, '#fde047');
    slice.pset(16, 13, '#fef08a');
    slice.pset(6, 12, '#fde047');
    slice.pset(6, 13, '#facc15');
  } else {
    // Compact resting tip bead & side ooze
    slice.pset(11, 19, '#fde047');
    slice.pset(12, 19, '#facc15');
    slice.pset(11, 20, '#fde047');
    slice.pset(16, 11, '#facc15');
    slice.pset(16, 12, '#fde047');
    slice.pset(7, 12, '#fde047');
  }

  slice.addOutline('#451a03');
  buf.composite(slice, 0, 0);

  // Hot aroma steam wisps above the crust
  if (step === 1) {
    buf.pset(9, 0, '#ffffff');
    buf.pset(10, 1, '#cbd5e1');
    buf.pset(15, 0, '#f8fafc');
  } else {
    buf.pset(9, 1, '#f8fafc');
    buf.pset(14, 1, '#cbd5e1');
  }

  return buf;
}

/**
 * Renders Batch 3 pixel-art emotes (`trophy`, `crown`, `rainbow`, `pizza`).
 * Returns `null` for any emote ID handled by other batches or the core bakery.
 */
export function renderEmoteBatch3(emoteId: EmoteId, step: number): PixelBuffer | null {
  switch (emoteId) {
    case 'trophy':
      return renderTrophy(step);
    case 'crown':
      return renderCrown(step);
    case 'rainbow':
      return renderRainbow(step);
    case 'pizza':
      return renderPizza(step);
    default:
      return null;
  }
}
