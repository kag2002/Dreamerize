import { EMOTE_GRID, MUSIC_NOTE_SINGLE, PixelBuffer, SPARKLE_4PT } from '../pixelBuffer';
import type { EmoteId } from '../../../../shared/types/multiplayer';

function drawMiniHeart(buf: PixelBuffer, ox: number, oy: number, bright = false): void {
  const base = bright ? '#fb7185' : '#f43f5e';
  const hi = '#fecdd3';
  const sh = '#be123c';

  buf.pset(ox + 1, oy, base);
  buf.pset(ox + 3, oy, base);
  buf.rect(ox, oy + 1, 5, 1, base);
  buf.pset(ox + 1, oy + 1, hi);
  buf.rect(ox + 1, oy + 2, 3, 1, base);
  buf.pset(ox + 3, oy + 2, sh);
  buf.pset(ox + 2, oy + 3, sh);
}

function renderCorgi(step: number): PixelBuffer {
  const alt = step % 2 === 1;
  const hipX = alt ? 1 : 0;
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const corgi = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Pointy caramel corgi ears peeking at top of loaf
  corgi.rect(6 + hipX, 5, 2, 3, '#f59e0b');
  corgi.pset(6 + hipX, 5, '#fcd34d');
  corgi.pset(7 + hipX, 6, '#fda4af');
  corgi.pset(8 + hipX, 7, '#d97706');

  corgi.rect(15 + hipX, 5, 2, 3, '#f59e0b');
  corgi.pset(15 + hipX, 5, '#fcd34d');
  corgi.pset(16 + hipX, 6, '#fda4af');
  corgi.pset(17 + hipX, 6, '#d97706');

  // Plump caramel loaf upper back (3-tier warm golden caramel shading)
  corgi.rect(7 + hipX, 7, 10, 2, '#f59e0b');
  corgi.rect(6 + hipX, 9, 12, 4, '#f59e0b');
  corgi.rect(8 + hipX, 7, 6, 1, '#fcd34d');
  corgi.rect(7 + hipX, 8, 5, 1, '#fbbf24');
  corgi.rect(6 + hipX, 9, 3, 2, '#fbbf24');
  corgi.rect(16 + hipX, 8, 1, 4, '#d97706');
  corgi.rect(17 + hipX, 9, 1, 4, '#b45309');

  // Plump caramel hips framing the heart-shaped peach rump
  corgi.rect(5 + hipX, 12, 14, 6, '#f59e0b');
  corgi.rect(6 + hipX, 18, 12, 1, '#d97706');
  corgi.rect(5 + hipX, 13, 2, 3, '#fbbf24');
  corgi.rect(17 + hipX, 12, 2, 5, '#d97706');
  corgi.rect(18 + hipX, 14, 1, 3, '#b45309');

  // Iconic heart-shaped fluffy white-peach rump (double-lobed top & curved bottom)
  corgi.rect(7 + hipX, 13, 4, 5, '#fffbeb');
  corgi.rect(12 + hipX, 13, 4, 5, '#fffbeb');
  corgi.rect(8 + hipX, 14, 7, 4, '#fffbeb');
  corgi.rect(8 + hipX, 12, 3, 1, '#ffffff');
  corgi.rect(12 + hipX, 12, 3, 1, '#ffffff');
  corgi.pset(8 + hipX, 13, '#ffffff');
  corgi.pset(13 + hipX, 13, '#ffffff');

  // Warm peach blush & center cleft shadow for unmistakable rump silhouette
  corgi.pset(7 + hipX, 15, '#fed7aa');
  corgi.pset(8 + hipX, 15, '#fda4af');
  corgi.pset(15 + hipX, 15, '#fed7aa');
  corgi.pset(14 + hipX, 15, '#fda4af');
  corgi.rect(7 + hipX, 17, 9, 1, '#e2e8f0');
  corgi.rect(11 + hipX, 14, 1, 4, '#cbd5e1');
  corgi.pset(11 + hipX, 13, '#f59e0b'); // heart-top caramel dip

  // Cute stubby white hind paws with pink toe-bean dots
  corgi.rect(7 + hipX, 19, 3, 2, '#ffffff');
  corgi.pset(7 + hipX, 20, '#e2e8f0');
  corgi.pset(8 + hipX, 20, '#fb7185');
  corgi.pset(9 + hipX, 20, '#cbd5e1');

  corgi.rect(13 + hipX, 19, 3, 2, '#ffffff');
  corgi.pset(13 + hipX, 20, '#cbd5e1');
  corgi.pset(14 + hipX, 20, '#fb7185');
  corgi.pset(15 + hipX, 20, '#e2e8f0');

  // Wagging fluffy bobtail (tilts left on step 0, wags right on step 1)
  if (!alt) {
    corgi.rect(9, 11, 3, 2, '#fef3c7');
    corgi.pset(9, 11, '#ffffff');
    corgi.pset(11, 12, '#d97706');
  } else {
    corgi.rect(12, 11, 3, 2, '#fef3c7');
    corgi.pset(13, 11, '#ffffff');
    corgi.pset(12, 12, '#d97706');
  }

  corgi.addOutline('#0f172a');
  buf.composite(corgi, 0, 0);

  // Floating pink pixel hearts & hip-wiggle motion ticks
  if (!alt) {
    buf.pset(3, 10, '#fda4af');
    buf.pset(20, 11, '#f43f5e');
    buf.pset(2, 14, '#fde047');
  } else {
    drawMiniHeart(buf, 1, 5, true);
    drawMiniHeart(buf, 18, 4, false);
    buf.pset(3, 14, '#fda4af');
    buf.pset(21, 13, '#fda4af');
    buf.pset(21, 15, '#f43f5e');
  }

  return buf;
}

function renderCowDance(step: number): PixelBuffer {
  const alt = step % 2 === 1;
  const ox = alt ? 1 : 0;
  const oy = alt ? -1 : 0;
  const hpLift = alt ? -1 : 0;

  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const cow = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Cream horns poking under neon headphone arch
  cow.rect(7 + ox, 6 + oy, 2, 2, '#fde68a');
  cow.pset(7 + ox, 6 + oy, '#fef9c3');
  cow.pset(8 + ox, 7 + oy, '#d97706');

  cow.rect(14 + ox, 6 + oy, 2, 2, '#fde68a');
  cow.pset(14 + ox, 6 + oy, '#fef9c3');
  cow.pset(15 + ox, 7 + oy, '#d97706');

  // Floppy black-and-white ears
  cow.rect(5 + ox, 9 + oy, 2, 3, '#1e293b');
  cow.pset(5 + ox, 11 + oy, '#fda4af');
  cow.rect(16 + ox, 9 + oy, 2, 3, '#1e293b');
  cow.pset(17 + ox, 11 + oy, '#fda4af');

  // Rounded Polish cow cranium (3-tier crisp white & cool slate shading)
  cow.rect(7 + ox, 7 + oy, 9, 8, '#f8fafc');
  cow.rect(6 + ox, 9 + oy, 11, 5, '#f8fafc');
  cow.rect(8 + ox, 7 + oy, 5, 1, '#ffffff');
  cow.rect(15 + ox, 8 + oy, 1, 6, '#cbd5e1');
  cow.rect(16 + ox, 9 + oy, 1, 5, '#cbd5e1');

  // Iconic black cow spots (large patch over left eye + right cheek spot)
  cow.rect(7 + ox, 7 + oy, 4, 5, '#1e293b');
  cow.rect(6 + ox, 9 + oy, 4, 3, '#1e293b');
  cow.pset(8 + ox, 8 + oy, '#334155');
  cow.pset(10 + ox, 10 + oy, '#0f172a');

  cow.rect(14 + ox, 10 + oy, 3, 3, '#1e293b');
  cow.pset(15 + ox, 11 + oy, '#0f172a');

  // Wide grooving Polish cow eyes
  cow.rect(8 + ox, 10 + oy, 2, 2, '#ffffff');
  cow.pset(9 + ox, 11 + oy, '#0f172a');
  cow.rect(13 + ox, 10 + oy, 2, 2, '#0f172a');
  cow.pset(13 + ox, 10 + oy, '#ffffff');

  // Wide pink cow snout (3-tier rosy pink shading + nostrils + smile)
  cow.rect(7 + ox, 14 + oy, 9, 5, '#f472b6');
  cow.rect(6 + ox, 15 + oy, 11, 3, '#f472b6');
  cow.rect(8 + ox, 14 + oy, 7, 1, '#fbcfe8');
  cow.rect(7 + ox, 18 + oy, 9, 1, '#db2777');
  cow.rect(15 + ox, 15 + oy, 2, 3, '#db2777');
  // Nostrils & groovy grin
  cow.pset(8 + ox, 15 + oy, '#9d174d');
  cow.pset(14 + ox, 15 + oy, '#9d174d');
  cow.rect(10 + ox, 17 + oy, 3, 1, '#9d174d');

  // Neon purple & cyan disco headphones (bouncing independently on step 1)
  cow.rect(6 + ox, 4 + oy + hpLift, 11, 2, '#a855f7');
  cow.rect(7 + ox, 4 + oy + hpLift, 7, 1, '#d8b4fe');
  cow.rect(5 + ox, 5 + oy + hpLift, 2, 3, '#9333ea');
  cow.rect(16 + ox, 5 + oy + hpLift, 2, 3, '#7e22ce');

  // Glowing cyan earcups
  cow.rect(3 + ox, 8 + oy + hpLift, 3, 5, '#22d3ee');
  cow.rect(4 + ox, 8 + oy + hpLift, 1, 3, '#a5f3fc');
  cow.pset(3 + ox, 12 + oy + hpLift, '#0891b2');

  cow.rect(17 + ox, 8 + oy + hpLift, 3, 5, '#22d3ee');
  cow.rect(18 + ox, 8 + oy + hpLift, 1, 3, '#a5f3fc');
  cow.pset(19 + ox, 12 + oy + hpLift, '#0891b2');

  cow.addOutline('#1e1b4b');
  buf.composite(cow, 0, 0);

  // Neon purple/cyan disco sparkles & beat flash
  if (!alt) {
    buf.stamp(1, 2, SPARKLE_4PT, { W: '#ffffff', Y: '#22d3ee' });
    buf.pset(20, 4, '#e879f9');
    buf.pset(21, 17, '#22d3ee');
    buf.pset(2, 18, '#a855f7');
  } else {
    buf.stamp(18, 1, SPARKLE_4PT, { W: '#ffffff', Y: '#e879f9' });
    buf.pset(2, 5, '#22d3ee');
    buf.pset(1, 16, '#fde047');
    buf.pset(21, 16, '#22d3ee');
    buf.pset(22, 11, '#e879f9');
    buf.pset(1, 11, '#e879f9');
  }

  return buf;
}

function renderScreamAaa(step: number): PixelBuffer {
  const alt = step % 2 === 1;
  const shakeY = alt ? -1 : 0;
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const marmot = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Small rounded marmot ears
  marmot.rect(5, 5 + shakeY, 3, 3, '#8d6e4c');
  marmot.pset(6, 6 + shakeY, '#5c4028');
  marmot.rect(16, 5 + shakeY, 3, 3, '#8d6e4c');
  marmot.pset(17, 6 + shakeY, '#5c4028');

  // Chubby screaming marmot head (3-tier warm earthy taupe-brown fur)
  marmot.rect(7, 4 + shakeY, 10, 2, '#b08968');
  marmot.rect(5, 6 + shakeY, 14, 12, '#b08968');
  marmot.rect(6, 18 + shakeY, 12, 3, '#b08968');
  // Top highlight & right/bottom shadow
  marmot.rect(8, 4 + shakeY, 7, 1, '#ddb892');
  marmot.rect(7, 5 + shakeY, 6, 1, '#ddb892');
  marmot.rect(5, 7 + shakeY, 2, 7, '#ddb892');
  marmot.rect(17, 7 + shakeY, 2, 10, '#7f5539');
  marmot.rect(7, 19 + shakeY, 10, 2, '#7f5539');

  // Cream-tan fluffy cheek/muzzle highlights
  marmot.rect(6, 10 + shakeY, 3, 4, '#e6ccb2');
  marmot.rect(15, 10 + shakeY, 3, 4, '#e6ccb2');
  marmot.rect(8, 9 + shakeY, 8, 2, '#e6ccb2');

  // Wide panicked eyes with pinpoint pupils
  marmot.rect(7, 7 + shakeY, 3, 3, '#ffffff');
  marmot.pset(8, 8 + shakeY, '#0f172a');
  marmot.pset(7, 7 + shakeY, '#e2e8f0');

  marmot.rect(14, 7 + shakeY, 3, 3, '#ffffff');
  marmot.pset(15, 8 + shakeY, '#0f172a');
  marmot.pset(16, 7 + shakeY, '#e2e8f0');

  // Tiny dark marmot nose
  marmot.rect(11, 10 + shakeY, 2, 1, '#3e2723');

  // Giant dark-red/coral screaming mouth (opens even wider on step 1)
  const mouthTop = 12 + shakeY;
  const mouthH = alt ? 7 : 6;
  marmot.rect(8, mouthTop, 8, mouthH, '#7f1d1d');
  marmot.rect(9, mouthTop + 1, 6, mouthH - 2, '#450a0a');
  // Vibrant coral-red tongue at bottom of screaming mouth
  marmot.rect(9, mouthTop + mouthH - 2, 6, 2, '#f43f5e');
  marmot.rect(10, mouthTop + mouthH - 2, 4, 1, '#fb7185');
  // Iconic tiny white marmot buck teeth at top center
  marmot.rect(11, mouthTop, 2, 2, '#ffffff');
  marmot.pset(11, mouthTop + 1, '#e2e8f0');

  marmot.addOutline('#0f172a');
  buf.composite(marmot, 0, 0);

  // Pulsing yellow-orange sound-wave arcs radiating outward on step 1
  if (!alt) {
    buf.pset(3, 12, '#facc15');
    buf.pset(20, 12, '#facc15');
    buf.pset(11, 2, '#f97316');
  } else {
    // Inner bright yellow arcs
    buf.pset(4, 10, '#facc15');
    buf.rect(3, 11, 1, 5, '#facc15');
    buf.pset(4, 16, '#facc15');

    buf.pset(19, 10, '#facc15');
    buf.rect(20, 11, 1, 5, '#facc15');
    buf.pset(19, 16, '#facc15');

    // Outer fiery orange sound-wave arcs
    buf.pset(2, 9, '#f97316');
    buf.rect(1, 10, 1, 7, '#f97316');
    buf.pset(2, 17, '#f97316');

    buf.pset(21, 9, '#f97316');
    buf.rect(22, 10, 1, 7, '#f97316');
    buf.pset(21, 17, '#f97316');

    // Top shock rays
    buf.pset(9, 1, '#facc15');
    buf.pset(12, 1, '#f97316');
    buf.pset(15, 1, '#facc15');
  }

  return buf;
}

function renderPandaBoo(step: number): PixelBuffer {
  const alt = step % 2 === 1;
  const hopY = alt ? -1 : 0;
  const pawLift = alt ? -1 : 0;

  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const panda = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Fluffy striped russet tail curving out on the right
  panda.rect(16, 17 + hopY, 4, 3, '#ea580c');
  panda.pset(17, 17 + hopY, '#fb923c');
  panda.pset(18, 18 + hopY, '#9a3412');
  panda.pset(19, 17 + hopY, '#fed7aa');

  // Chunky russet & espresso red-panda body
  panda.rect(8, 15 + hopY, 8, 5, '#431407');
  panda.rect(9, 15 + hopY, 6, 2, '#ea580c');
  panda.rect(10, 16 + hopY, 4, 3, '#292524');
  // Stubby dark hind feet
  panda.rect(8, 20 + hopY, 3, 1, '#292524');
  panda.rect(13, 20 + hopY, 3, 1, '#292524');

  // Pointy white-rimmed red-panda ears
  panda.rect(5, 4 + hopY, 3, 4, '#ffffff');
  panda.pset(6, 5 + hopY, '#ea580c');
  panda.pset(7, 6 + hopY, '#c2410c');

  panda.rect(16, 4 + hopY, 3, 4, '#ffffff');
  panda.pset(17, 5 + hopY, '#ea580c');
  panda.pset(16, 6 + hopY, '#c2410c');

  // Fiery orange-russet head (3-tier shading)
  panda.rect(7, 6 + hopY, 10, 9, '#ea580c');
  panda.rect(6, 8 + hopY, 12, 6, '#ea580c');
  panda.rect(8, 6 + hopY, 7, 2, '#fb923c');
  panda.rect(9, 6 + hopY, 4, 1, '#fdba74');
  panda.rect(16, 8 + hopY, 2, 5, '#c2410c');
  panda.rect(7, 14 + hopY, 10, 1, '#c2410c');

  // Iconic white cheek tufts, eyebrow dots & muzzle
  panda.rect(7, 8 + hopY, 2, 1, '#ffffff');
  panda.rect(15, 8 + hopY, 2, 1, '#ffffff');
  panda.rect(6, 11 + hopY, 3, 2, '#fff7ed');
  panda.pset(6, 11 + hopY, '#ffffff');
  panda.rect(15, 11 + hopY, 3, 2, '#fff7ed');
  panda.pset(17, 11 + hopY, '#ffffff');
  panda.rect(10, 11 + hopY, 4, 3, '#fff7ed');

  // Dark russet-espresso teardrop bands & fierce-cute eyes
  panda.rect(8, 9 + hopY, 2, 3, '#431407');
  panda.pset(8, 10 + hopY, '#0f172a');
  panda.pset(8, 9 + hopY, '#ffffff');

  panda.rect(14, 9 + hopY, 2, 3, '#431407');
  panda.pset(15, 10 + hopY, '#0f172a');
  panda.pset(14, 9 + hopY, '#ffffff');

  // Cute tiny nose & open "rawr/boo" mouth
  panda.rect(11, 11 + hopY, 2, 1, '#1c1917');
  panda.rect(11, 13 + hopY, 2, 1, '#fb7185');

  // Both dark espresso paws raised in adorable "rawr/boo!" threat pose
  panda.rect(3, 9 + hopY + pawLift, 3, 5, '#431407');
  panda.pset(3, 10 + hopY + pawLift, '#78350f');
  panda.rect(5, 13 + hopY, 2, 2, '#292524');
  // Tiny white claw tips
  panda.pset(3, 8 + hopY + pawLift, '#ffffff');
  panda.pset(5, 8 + hopY + pawLift, '#ffffff');

  panda.rect(18, 9 + hopY + pawLift, 3, 5, '#431407');
  panda.pset(19, 10 + hopY + pawLift, '#78350f');
  panda.rect(17, 13 + hopY, 2, 2, '#292524');
  // Tiny white claw tips
  panda.pset(18, 8 + hopY + pawLift, '#ffffff');
  panda.pset(20, 8 + hopY + pawLift, '#ffffff');

  panda.addOutline('#0f172a');
  buf.composite(panda, 0, 0);

  // Orange-gold `!` & claw-sparkle pixels on step 1
  if (!alt) {
    buf.pset(3, 5, '#facc15');
    buf.pset(20, 5, '#f97316');
  } else {
    // Crisp orange-gold `!` mark top-right
    buf.rect(20, 1, 2, 3, '#facc15');
    buf.pset(20, 1, '#ffffff');
    buf.pset(21, 3, '#f97316');
    buf.rect(20, 5, 2, 1, '#f97316');

    // Claw-sparkle accents around raised paws
    buf.pset(2, 4, '#facc15');
    buf.pset(4, 3, '#f97316');
    buf.pset(1, 6, '#ffffff');
    buf.pset(17, 4, '#facc15');
  }

  return buf;
}

function renderSynthKeys(step: number): PixelBuffer {
  const alt = step % 2 === 1;
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const synth = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Retro dark-slate synthesizer chassis (x=2..21, y=10..19)
  synth.rect(2, 10, 20, 10, '#334155');
  synth.rect(2, 10, 20, 1, '#64748b');
  synth.rect(2, 19, 20, 1, '#1e293b');
  synth.rect(21, 11, 1, 8, '#1e293b');

  // Top synth control panel: retro knobs & glowing cyan/magenta/gold LEDs
  synth.rect(4, 11, 2, 1, '#22d3ee');
  synth.pset(7, 11, '#ec4899');
  synth.pset(9, 11, '#facc15');
  synth.rect(12, 11, 2, 1, '#94a3b8');
  synth.rect(15, 11, 2, 1, '#94a3b8');
  synth.pset(19, 11, alt ? '#22d3ee' : '#ec4899');

  // 5 crisp white synthesizer keys (width 3px with 1px dark dividers: x=3..21)
  const keyStarts = [3, 7, 11, 15, 19];
  for (let i = 0; i < keyStarts.length; i++) {
    const kx = keyStarts[i];
    const isPressed = (!alt && i === 1) || (alt && i === 3);
    const topCol = isPressed ? (alt ? '#a5f3fc' : '#fef08a') : '#ffffff';
    const midCol = isPressed ? (alt ? '#67e8f9' : '#fde047') : '#e2e8f0';
    const shCol = isPressed ? '#64748b' : '#94a3b8';

    synth.rect(kx, 13, 3, 5, midCol);
    synth.rect(kx, 13, 2, 3, topCol);
    synth.rect(kx, 17, 3, 1, shCol);
    if (i < keyStarts.length - 1) {
      synth.rect(kx + 3, 13, 1, 5, '#475569');
    }
  }

  // Black sharp/flat keys sitting over key gaps
  const blackKeys = [5, 9, 17];
  for (let i = 0; i < blackKeys.length; i++) {
    const bx = blackKeys[i];
    synth.rect(bx, 13, 2, 3, '#0f172a');
    synth.pset(bx, 13, '#334155');
  }

  synth.addOutline('#0f172a');
  buf.composite(synth, 0, 0);

  // Cute orange tabby cat paws pressing keys from the front/bottom
  const paws = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const leftY = !alt ? 16 : 18;
  const rightY = alt ? 16 : 18;

  // Left tabby paw (aligned over key 1 at x=6..9)
  paws.rect(6, leftY, 3, 22 - leftY, '#f97316');
  paws.rect(6, leftY, 3, 2, '#fff7ed');
  paws.pset(7, leftY, '#ffffff');
  paws.pset(7, leftY + 1, '#fda4af');
  paws.pset(6, leftY + 2, '#9a3412');
  paws.pset(8, leftY + 2, '#c2410c');

  // Right tabby paw (aligned over key 3 at x=15..18)
  paws.rect(15, rightY, 3, 22 - rightY, '#f97316');
  paws.rect(15, rightY, 3, 2, '#fff7ed');
  paws.pset(16, rightY, '#ffffff');
  paws.pset(16, rightY + 1, '#fda4af');
  paws.pset(15, rightY + 2, '#9a3412');
  paws.pset(17, rightY + 2, '#c2410c');

  paws.addOutline('#0f172a');
  buf.composite(paws, 0, 0);

  // Cyan / gold pixel music note popping up alternating left/right
  if (!alt) {
    buf.stamp(3, 2, MUSIC_NOTE_SINGLE, { K: '#0f172a', C: '#22d3ee' });
    buf.pset(17, 4, '#facc15');
    buf.pset(19, 6, '#ffffff');
  } else {
    buf.stamp(15, 2, MUSIC_NOTE_SINGLE, { K: '#0f172a', C: '#facc15' });
    buf.pset(5, 4, '#22d3ee');
    buf.pset(3, 6, '#ffffff');
  }

  return buf;
}

/**
 * Renders Batch 7 pixel-art emotes (`corgi`, `cow_dance`, `scream_aaa`, `panda_boo`, `synth_keys`).
 * Returns `null` for any emote ID handled by other batches or the core bakery.
 */
export function renderEmoteBatch7(emoteId: EmoteId, step: number): PixelBuffer | null {
  switch (emoteId) {
    case 'corgi':
      return renderCorgi(step);
    case 'cow_dance':
      return renderCowDance(step);
    case 'scream_aaa':
      return renderScreamAaa(step);
    case 'panda_boo':
      return renderPandaBoo(step);
    case 'synth_keys':
      return renderSynthKeys(step);
    default:
      return null;
  }
}
