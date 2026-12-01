import { EMOTE_GRID, PixelBuffer, SPARKLE_4PT } from '../pixelBuffer';
import type { EmoteId } from '../../../../shared/types/multiplayer';

function renderSadLike(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const cat = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const thumb = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Tearful cat face on the left (x=2..13, y=5..18)
  // Pointed cat ears with soft pink insides
  cat.rect(3, 5, 2, 3, '#cbd5e1');
  cat.pset(3, 5, '#e2e8f0');
  cat.pset(4, 6, '#e2e8f0');
  cat.pset(5, 7, '#cbd5e1');
  cat.pset(4, 7, '#fda4af');

  cat.rect(11, 5, 2, 3, '#cbd5e1');
  cat.pset(11, 5, '#e2e8f0');
  cat.pset(12, 6, '#94a3b8');
  cat.pset(10, 7, '#cbd5e1');
  cat.pset(11, 7, '#fda4af');

  // Round cat cranium & plump cheeks (3-tier cool grey/silver shading)
  cat.rect(4, 8, 8, 1, '#e2e8f0');
  cat.rect(3, 9, 10, 3, '#cbd5e1');
  cat.rect(2, 12, 12, 4, '#cbd5e1');
  cat.rect(3, 16, 10, 2, '#cbd5e1');
  cat.rect(5, 18, 6, 1, '#94a3b8');

  // Top-left forehead highlight & right/chin shadow
  cat.rect(4, 8, 5, 2, '#e2e8f0');
  cat.rect(3, 9, 3, 2, '#e2e8f0');
  cat.pset(5, 8, '#f8fafc');
  cat.pset(6, 8, '#f8fafc');
  cat.rect(2, 12, 2, 3, '#e2e8f0');
  cat.rect(12, 10, 1, 6, '#94a3b8');
  cat.rect(13, 12, 1, 4, '#94a3b8');
  cat.rect(4, 17, 8, 1, '#94a3b8');

  // Big pleading watery eyes
  cat.rect(4, 10, 2, 3, '#0f172a');
  cat.pset(4, 10, '#ffffff');
  cat.pset(5, 11, '#e0f2fe');
  cat.pset(4, 12, '#38bdf8');

  cat.rect(10, 10, 2, 3, '#0f172a');
  cat.pset(10, 10, '#ffffff');
  cat.pset(11, 11, '#e0f2fe');
  cat.pset(10, 12, '#38bdf8');

  // Tiny pink nose & trembling sad mouth
  cat.rect(7, 13, 2, 1, '#fb7185');
  cat.pset(6, 15, '#475569');
  cat.rect(7, 14, 2, 1, '#475569');
  cat.pset(9, 15, '#475569');

  // Shimmering cyan tear streams (animating down on step 1)
  if (step === 0) {
    cat.rect(4, 13, 2, 4, '#38bdf8');
    cat.pset(4, 13, '#e0f2fe');
    cat.pset(5, 14, '#7dd3fc');
    cat.pset(4, 15, '#ffffff');
    cat.pset(5, 16, '#0284c7');

    cat.rect(10, 13, 2, 4, '#38bdf8');
    cat.pset(11, 13, '#e0f2fe');
    cat.pset(10, 14, '#7dd3fc');
    cat.pset(11, 15, '#ffffff');
    cat.pset(10, 16, '#0284c7');
  } else {
    cat.rect(4, 13, 2, 5, '#38bdf8');
    cat.pset(5, 13, '#7dd3fc');
    cat.pset(4, 14, '#e0f2fe');
    cat.pset(5, 15, '#ffffff');
    cat.pset(4, 16, '#7dd3fc');
    cat.pset(5, 17, '#0284c7');

    cat.rect(10, 13, 2, 5, '#38bdf8');
    cat.pset(10, 13, '#7dd3fc');
    cat.pset(11, 14, '#e0f2fe');
    cat.pset(10, 15, '#ffffff');
    cat.pset(11, 16, '#7dd3fc');
    cat.pset(10, 17, '#0284c7');
  }

  cat.addOutline('#0f172a');
  buf.composite(cat, 0, 0);

  // Bright golden pixel thumbs-up (#facc15), raising 1px on step 1
  const lift = step === 1 ? -1 : 0;

  // Extended thumb
  thumb.rect(17, 8 + lift, 2, 4, '#facc15');
  thumb.pset(17, 8 + lift, '#fef08a');
  thumb.pset(18, 8 + lift, '#fde047');
  thumb.rect(17, 9 + lift, 1, 3, '#fde047');
  thumb.pset(18, 11 + lift, '#eab308');

  // Fist / curled fingers (x=15..21, y=12..17 + lift)
  thumb.rect(16, 12 + lift, 5, 6, '#facc15');
  thumb.rect(15, 13 + lift, 1, 4, '#eab308');
  thumb.pset(15, 13 + lift, '#fde047');

  // 3-tier golden highlights & knuckle creases
  thumb.rect(16, 12 + lift, 4, 1, '#fde047');
  thumb.pset(16, 12 + lift, '#fef08a');
  thumb.rect(20, 13 + lift, 1, 5, '#ca8a04');
  thumb.rect(16, 17 + lift, 5, 1, '#ca8a04');
  // Curled finger separation ticks
  thumb.rect(18, 13 + lift, 2, 1, '#ca8a04');
  thumb.rect(18, 15 + lift, 2, 1, '#ca8a04');
  thumb.pset(20, 12 + lift, '#eab308');
  thumb.pset(20, 14 + lift, '#fde047');
  thumb.pset(20, 16 + lift, '#fde047');

  thumb.addOutline('#1e293b');
  buf.composite(thumb, 0, 0);

  // Sparkle accents & falling tear droplet
  if (step === 0) {
    buf.stamp(17, 1, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    buf.pset(1, 15, '#7dd3fc');
    buf.pset(13, 3, '#e0f2fe');
  } else {
    buf.stamp(18, 0, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    buf.pset(1, 17, '#ffffff');
    buf.pset(2, 18, '#38bdf8');
    buf.pset(12, 19, '#7dd3fc');
    buf.pset(14, 9, '#fde047');
  }

  return buf;
}

function inClockwiseArc(angle: number, start: number, end: number): boolean {
  const twoPi = Math.PI * 2;
  const span = (end - start + twoPi) % twoPi;
  const rel = (angle - start + twoPi) % twoPi;
  return rel <= span;
}

function renderUiia(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const arcs = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const cat = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  const cx = 11.5;
  const cy = 11.5;
  const twoPi = Math.PI * 2;
  const phase = step === 1 ? Math.PI : 0;

  // Three curved neon motion speed arcs (cyan, magenta, yellow) shifting 180 deg
  const arcSpecs: ReadonlyArray<{
    start: number;
    end: number;
    base: string;
    hi: string;
    sh: string;
  }> = [
    { start: -2.85, end: -1.35, base: '#22d3ee', hi: '#cffafe', sh: '#0284c7' },
    { start: -0.75, end: 0.75, base: '#ec4899', hi: '#fbcfe8', sh: '#9d174d' },
    { start: 1.35, end: 2.85, base: '#facc15', hi: '#fef9c3', sh: '#ca8a04' },
  ];

  for (let y = 1; y <= 22; y++) {
    const dy = y - cy;
    for (let x = 1; x <= 22; x++) {
      const dx = x - cx;
      const r = Math.hypot(dx, dy);
      if (r < 8.1 || r > 10.6) continue;

      const angle = Math.atan2(dy, dx);
      for (let i = 0; i < arcSpecs.length; i++) {
        const spec = arcSpecs[i];
        const s = spec.start + phase;
        const e = spec.end + phase;
        if (!inClockwiseArc(angle, s, e)) continue;

        const progress = ((angle - s + twoPi) % twoPi) / ((e - s + twoPi) % twoPi);
        // Taper the trailing tail slightly thinner for kinetic motion feel
        if (progress < 0.28 && r < 8.9) continue;
        if (progress > 0.9 && r > 9.9) continue;

        let col = spec.base;
        if (progress > 0.72) {
          col = spec.hi;
        } else if (progress < 0.25) {
          col = spec.sh;
        }
        arcs.pset(x, y, col);
      }
    }
  }

  arcs.addOutline('#0f172a');
  buf.composite(arcs, 0, 0);

  // Kinetic spinning pixel tabby silhouette in center
  if (step === 0) {
    // Ears
    cat.rect(8, 6, 2, 2, '#a8a29e');
    cat.pset(8, 6, '#e7e5e4');
    cat.pset(9, 7, '#fda4af');
    cat.rect(13, 6, 2, 2, '#a8a29e');
    cat.pset(13, 6, '#e7e5e4');
    cat.pset(14, 7, '#57534e');

    // Tabby head & compact spinning body (x=8..15, y=8..16)
    cat.rect(8, 8, 8, 4, '#a8a29e');
    cat.rect(9, 8, 5, 1, '#e7e5e4');
    cat.rect(14, 8, 2, 4, '#57534e');
    // Tabby forehead M-stripes
    cat.pset(10, 8, '#44403c');
    cat.pset(12, 8, '#44403c');
    cat.pset(11, 9, '#57534e');

    // Focused spinning eyes & tiny pink nose
    cat.pset(9, 10, '#0f172a');
    cat.pset(13, 10, '#0f172a');
    cat.pset(11, 11, '#fda4af');

    // Plump tabby body + cream chest patch + whirling tail left
    cat.rect(8, 12, 8, 5, '#a8a29e');
    cat.rect(10, 12, 3, 4, '#e7e5e4');
    cat.rect(11, 13, 1, 2, '#f5f5f4');
    cat.rect(14, 12, 2, 4, '#57534e');
    cat.rect(9, 16, 6, 1, '#57534e');
    // Tail whipping left
    cat.rect(6, 14, 2, 2, '#78716c');
    cat.pset(6, 14, '#e7e5e4');
  } else {
    // Mid-spin turned silhouette with kinetic blur streaks
    cat.rect(9, 6, 2, 2, '#a8a29e');
    cat.pset(9, 6, '#e7e5e4');
    cat.rect(13, 6, 2, 2, '#78716c');
    cat.pset(14, 6, '#57534e');

    // Narrower whirling torso + horizontal blur lines
    cat.rect(9, 8, 6, 8, '#a8a29e');
    cat.rect(9, 8, 2, 8, '#57534e');
    cat.rect(12, 8, 2, 2, '#e7e5e4');
    cat.rect(11, 12, 3, 4, '#e7e5e4');
    cat.pset(12, 13, '#ffffff');
    cat.rect(10, 16, 4, 1, '#57534e');

    // Side-blurred eyes & tabby stripe
    cat.pset(10, 10, '#44403c');
    cat.pset(13, 10, '#0f172a');
    cat.pset(14, 11, '#fda4af');

    // Motion blur whisker/body streaks + tail flipped right
    cat.rect(7, 10, 2, 1, '#e7e5e4');
    cat.rect(15, 13, 3, 1, '#e7e5e4');
    cat.rect(15, 14, 2, 2, '#78716c');
    cat.pset(17, 14, '#a8a29e');
  }

  cat.addOutline('#0f172a');
  buf.composite(cat, 0, 0);

  // Corner kinetic sparks alternating 180 degrees
  if (step === 0) {
    buf.pset(2, 5, '#22d3ee');
    buf.pset(21, 18, '#facc15');
    buf.pset(19, 4, '#ec4899');
  } else {
    buf.pset(21, 18, '#22d3ee');
    buf.pset(2, 5, '#facc15');
    buf.pset(4, 19, '#ec4899');
  }

  return buf;
}

function renderSideEye(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const eye = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Bold oval meme sclera (x=3..20, y=9..17)
  eye.ellipse(11.5, 13, 8.6, 4.4, '#ffffff');

  // 3-tier sclera shading: cool slate shadow under upper brow and along bottom rim
  for (let x = 4; x <= 19; x++) {
    for (let y = 9; y <= 17; y++) {
      if (eye.pget(x, y) === null) continue;
      if (y === 9 || (y === 10 && (x < 7 || x > 15))) {
        eye.pset(x, y, '#cbd5e1');
      } else if (y === 10) {
        eye.pset(x, y, '#e2e8f0');
      } else if (y === 17 || (y === 16 && (x < 6 || x > 17))) {
        eye.pset(x, y, '#cbd5e1');
      }
    }
  }

  // Gleaming #1e293b / #ef4444 iris glaring sharply to the right side (x=14..18, y=10..15)
  eye.rect(14, 10, 5, 5, '#ef4444');
  eye.pset(14, 10, '#dc2626');
  eye.pset(18, 10, '#dc2626');
  eye.pset(14, 14, '#b91c1c');
  eye.pset(18, 14, '#b91c1c');
  eye.pset(15, 15, '#dc2626');
  eye.pset(16, 15, '#ef4444');
  eye.pset(17, 15, '#dc2626');

  // Deep slate/black pupil core
  eye.rect(15, 11, 3, 3, '#1e293b');
  eye.pset(16, 12, '#0f172a');
  // Sharp white specular glint + subtle amber pulse on step 1
  eye.pset(15, 11, '#ffffff');
  if (step === 1) {
    eye.pset(17, 13, '#fbbf24');
    eye.pset(14, 12, '#f87171');
    eye.pset(18, 12, '#f87171');
  } else {
    eye.pset(17, 13, '#ef4444');
  }

  // Heavy dark furrowed brow angling sharply down over the eye (suspicious glare)
  // Left brow starts higher (y=6..8) and presses down flat/angled across top lid (y=8..9)
  eye.rect(3, 6, 5, 2, '#334155');
  eye.rect(8, 7, 6, 2, '#334155');
  eye.rect(14, 8, 7, 2, '#1e293b');

  // 3-tier brow shading: top slate highlight, mid brow, dark crease shadow
  eye.rect(4, 6, 4, 1, '#475569');
  eye.rect(8, 7, 5, 1, '#475569');
  eye.rect(14, 8, 5, 1, '#334155');
  eye.rect(4, 8, 10, 1, '#1e293b');
  eye.rect(3, 9, 17, 1, '#0f172a');
  // Furrowed inner brow crease on right
  eye.pset(16, 6, '#334155');
  eye.pset(17, 7, '#1e293b');

  eye.addOutline('#0f172a');
  buf.composite(eye, 0, 0);

  // Subtle pulsing red/amber dramatic glint on step 1
  if (step === 0) {
    buf.pset(19, 4, '#f59e0b');
    buf.pset(22, 11, '#ef4444');
  } else {
    // 4-point red/amber dramatic glint above glaring corner
    buf.pset(19, 1, '#ef4444');
    buf.pset(19, 2, '#f59e0b');
    buf.pset(19, 3, '#ffffff');
    buf.pset(19, 4, '#f59e0b');
    buf.pset(19, 5, '#ef4444');
    buf.pset(17, 3, '#ef4444');
    buf.pset(18, 3, '#fde047');
    buf.pset(20, 3, '#fde047');
    buf.pset(21, 3, '#ef4444');

    // Dramatic outer corner pulse accents
    buf.pset(22, 10, '#f59e0b');
    buf.pset(23, 11, '#ef4444');
    buf.pset(22, 12, '#fde047');
    buf.pset(1, 12, '#ef4444');
  }

  return buf;
}

function renderAxolotl(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const axo = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const gillShift = step === 1 ? -1 : 0;

  // Three feathery magenta gills (#ec4899) per side with 3-tier shading
  // Left gills
  axo.rect(3, 7 + gillShift, 3, 2, '#ec4899');
  axo.pset(2, 7 + gillShift, '#f472b6');
  axo.pset(5, 8, '#be185d');

  axo.rect(2, 11, 4, 2, '#ec4899');
  axo.pset(2, 11, '#f472b6');
  axo.pset(5, 12, '#be185d');

  axo.rect(3, 15 - gillShift, 3, 2, '#ec4899');
  axo.pset(2, 16 - gillShift, '#f472b6');
  axo.pset(5, 15, '#be185d');

  // Right gills
  axo.rect(18, 7 + gillShift, 3, 2, '#ec4899');
  axo.pset(21, 7 + gillShift, '#f472b6');
  axo.pset(18, 8, '#be185d');

  axo.rect(18, 11, 4, 2, '#ec4899');
  axo.pset(21, 11, '#f472b6');
  axo.pset(18, 12, '#be185d');

  axo.rect(18, 15 - gillShift, 3, 2, '#ec4899');
  axo.pset(21, 16 - gillShift, '#f472b6');
  axo.pset(18, 15, '#be185d');

  // Sweet pastel-pink chibi axolotl head (x=6..17, y=6..18)
  axo.rect(8, 6, 8, 1, '#fbcfe8');
  axo.rect(6, 7, 12, 3, '#f9a8d4');
  axo.rect(5, 10, 14, 5, '#f9a8d4');
  axo.rect(6, 15, 12, 3, '#f9a8d4');
  axo.rect(8, 18, 8, 1, '#f472b6');

  // 3-tier pastel-pink highlights & bottom/right cheek shadow
  axo.rect(7, 7, 7, 2, '#fbcfe8');
  axo.pset(9, 7, '#fdf2f8');
  axo.pset(10, 7, '#fdf2f8');
  axo.rect(6, 9, 2, 3, '#fbcfe8');
  axo.rect(17, 9, 2, 6, '#f472b6');
  axo.rect(16, 15, 2, 2, '#f472b6');
  axo.rect(7, 17, 10, 1, '#f472b6');

  // Shiny dark wide-set chibi eyes
  axo.rect(8, 10, 2, 2, '#1e1b4b');
  axo.pset(8, 10, '#ffffff');
  axo.rect(14, 10, 2, 2, '#1e1b4b');
  axo.pset(14, 10, '#ffffff');

  // Soft rosy cheeks
  axo.rect(6, 13, 2, 1, '#f472b6');
  axo.rect(16, 13, 2, 1, '#f472b6');

  // Smile (gentle on step 0, smiling wider & cheerful on step 1!)
  if (step === 0) {
    axo.pset(9, 13, '#831843');
    axo.rect(10, 14, 4, 1, '#831843');
    axo.pset(14, 13, '#831843');
  } else {
    axo.pset(8, 13, '#831843');
    axo.rect(9, 14, 6, 1, '#831843');
    axo.pset(15, 13, '#831843');
    axo.rect(10, 15, 4, 1, '#be185d');
    axo.rect(11, 15, 2, 1, '#fb7185');
  }

  axo.addOutline('#1e1b4b');
  buf.composite(axo, 0, 0);

  // Floating aqua bubbles (expanding & rising on step 1)
  if (step === 0) {
    buf.pset(20, 4, '#38bdf8');
    buf.pset(21, 4, '#bae6fd');
    buf.pset(3, 19, '#7dd3fc');
    buf.pset(19, 19, '#38bdf8');
  } else {
    // 3x3 shimmering aqua bubble top-right
    buf.rect(19, 1, 3, 3, '#38bdf8');
    buf.pset(20, 2, '#bae6fd');
    buf.pset(19, 1, '#ffffff');
    buf.pset(21, 3, '#0284c7');

    // Smaller aqua bubbles rising left & bottom-right
    buf.rect(2, 2, 2, 2, '#7dd3fc');
    buf.pset(2, 2, '#ffffff');
    buf.pset(3, 3, '#38bdf8');

    buf.pset(20, 19, '#bae6fd');
    buf.pset(21, 20, '#38bdf8');
    buf.pset(2, 19, '#38bdf8');
  }

  return buf;
}

function renderHonk(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const bell = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  if (step === 0) {
    // Red ribbon bow & mounting loop (top center)
    bell.rect(8, 3, 3, 2, '#ef4444');
    bell.pset(8, 3, '#fca5a5');
    bell.pset(9, 4, '#dc2626');
    bell.rect(12, 3, 3, 2, '#ef4444');
    bell.pset(12, 3, '#fca5a5');
    bell.pset(14, 4, '#b91c1c');
    bell.rect(10, 4, 3, 2, '#dc2626');
    bell.pset(11, 4, '#fca5a5');
    bell.pset(9, 5, '#b91c1c');
    bell.pset(13, 5, '#b91c1c');

    // Gleaming golden brass bell (centered at x=11)
    bell.rect(9, 6, 5, 2, '#fbbf24');
    bell.rect(8, 8, 7, 4, '#fbbf24');
    bell.rect(7, 12, 9, 3, '#fbbf24');
    bell.rect(6, 15, 11, 2, '#fbbf24');

    // 3-tier brass highlights (#fef9c3 / #fde047) & deep bronze right shadow (#d97706 / #b45309)
    bell.rect(9, 6, 2, 2, '#fde047');
    bell.rect(9, 8, 2, 4, '#fde047');
    bell.rect(8, 12, 2, 3, '#fde047');
    bell.rect(7, 15, 2, 1, '#fde047');
    bell.pset(9, 9, '#fef9c3');
    bell.pset(9, 10, '#fef9c3');
    bell.pset(8, 13, '#fef9c3');

    bell.rect(13, 6, 1, 2, '#d97706');
    bell.rect(13, 8, 2, 4, '#d97706');
    bell.rect(14, 12, 2, 3, '#d97706');
    bell.rect(15, 15, 2, 1, '#b45309');
    bell.rect(6, 16, 11, 1, '#b45309');
    bell.rect(7, 16, 3, 1, '#d97706');

    // Bottom clapper ball
    bell.rect(10, 17, 3, 2, '#d97706');
    bell.pset(10, 17, '#fde047');
    bell.pset(12, 18, '#b45309');
  } else {
    // Swinging right on step 1! Ribbon flutters left, bell tilts right
    bell.rect(7, 3, 3, 2, '#ef4444');
    bell.pset(7, 3, '#fca5a5');
    bell.rect(11, 3, 3, 2, '#ef4444');
    bell.pset(12, 3, '#fca5a5');
    bell.pset(13, 4, '#b91c1c');
    bell.rect(9, 4, 3, 2, '#dc2626');
    bell.pset(10, 4, '#fca5a5');
    bell.pset(7, 5, '#ef4444');

    // Tilted brass bell swinging rightward
    bell.rect(9, 6, 5, 2, '#fbbf24');
    bell.rect(9, 8, 7, 4, '#fbbf24');
    bell.rect(8, 12, 9, 3, '#fbbf24');
    bell.rect(7, 15, 11, 2, '#fbbf24');

    // 3-tier gleaming brass highlights & warm right shadow
    bell.rect(10, 6, 2, 2, '#fde047');
    bell.rect(10, 8, 2, 4, '#fde047');
    bell.rect(9, 12, 2, 3, '#fde047');
    bell.rect(8, 15, 2, 1, '#fde047');
    bell.pset(10, 9, '#fef9c3');
    bell.pset(10, 10, '#fef9c3');
    bell.pset(9, 13, '#fef9c3');

    bell.rect(13, 6, 1, 2, '#d97706');
    bell.rect(14, 8, 2, 4, '#d97706');
    bell.rect(15, 12, 2, 3, '#d97706');
    bell.rect(16, 15, 2, 1, '#b45309');
    bell.rect(7, 16, 11, 1, '#b45309');
    bell.rect(8, 16, 3, 1, '#d97706');

    // Clapper swung to the right!
    bell.rect(13, 17, 3, 2, '#d97706');
    bell.pset(13, 17, '#fde047');
    bell.pset(15, 18, '#b45309');
  }

  bell.addOutline('#1c1917');
  buf.composite(bell, 0, 0);

  // #f97316 & #ffffff honk sound-wave lines!
  if (step === 0) {
    buf.pset(4, 13, '#ffffff');
    buf.pset(3, 14, '#f97316');
    buf.pset(19, 13, '#ffffff');
  } else {
    // Inner white sound-wave arc on the right
    buf.pset(19, 8, '#ffffff');
    buf.rect(20, 9, 1, 5, '#ffffff');
    buf.pset(19, 14, '#ffffff');

    // Outer bold orange honk sound-wave arc on the right
    buf.pset(21, 7, '#f97316');
    buf.rect(22, 8, 1, 7, '#f97316');
    buf.pset(21, 15, '#f97316');

    // Upper-left clang wave lines
    buf.pset(4, 7, '#ffffff');
    buf.rect(3, 8, 1, 4, '#ffffff');
    buf.pset(4, 12, '#ffffff');

    buf.pset(2, 6, '#f97316');
    buf.rect(1, 7, 1, 6, '#f97316');
    buf.pset(2, 13, '#f97316');
  }

  return buf;
}

/**
 * Renders Batch 6 pixel-art emotes (`sad_like`, `uiia`, `side_eye`, `axolotl`, `honk`).
 * Returns `null` for any emote ID handled by other batches or the core bakery.
 */
export function renderEmoteBatch6(emoteId: EmoteId, step: number): PixelBuffer | null {
  switch (emoteId) {
    case 'sad_like':
      return renderSadLike(step);
    case 'uiia':
      return renderUiia(step);
    case 'side_eye':
      return renderSideEye(step);
    case 'axolotl':
      return renderAxolotl(step);
    case 'honk':
      return renderHonk(step);
    default:
      return null;
  }
}
