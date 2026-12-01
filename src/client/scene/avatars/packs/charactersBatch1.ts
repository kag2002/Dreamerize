import {
  CharacterAnchor,
  CharacterRenderer,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

export type Batch1CharacterId =
  | 'pepe-sadge'
  | 'doge-classic'
  | 'nyan-pop'
  | 'meo-khoc-chuoi'
  | 'hac-long-nhi';

export const CHARACTER_ANCHORS_BATCH_1: Record<Batch1CharacterId, CharacterAnchor> = {
  'pepe-sadge': {
    headTopRow: 10,
    eyeRow: 16,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 29,
    feetRow: 40,
  },
  'doge-classic': {
    headTopRow: 10,
    eyeRow: 17,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 28,
    feetRow: 40,
  },
  'nyan-pop': {
    headTopRow: 11,
    eyeRow: 18,
    eyeCenterCol: 26,
    handCol: 34,
    handRow: 30,
    feetRow: 40,
  },
  'meo-khoc-chuoi': {
    headTopRow: 10,
    eyeRow: 18,
    eyeCenterCol: 24,
    handCol: 32,
    handRow: 29,
    feetRow: 40,
  },
  'hac-long-nhi': {
    headTopRow: 10,
    eyeRow: 17,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 28,
    feetRow: 40,
  },
};

/**
 * 1. Pepe Sadge (`pepe-sadge`)
 * Chubby round emerald frog in a cozy blue hoodie, heavy hooded droopy eyes
 * with glistening cyan tears, wide downturned frown, and a tiny crumpled tissue on action.
 */
const drawPepeSadge: CharacterRenderer = (root, f) => {
  const out = '#052e16';
  const skin = '#22c55e';
  const skinHi = '#4ade80';
  const skinSh = '#15803d';
  const hoodie = '#3b82f6';
  const hoodieHi = '#60a5fa';
  const hoodieSh = '#1d4ed8';
  const pocket = '#1e40af';
  const lip = '#dc2626';
  const lipSh = '#991b1b';
  const tear = '#38bdf8';
  const tearHi = '#bae6fd';

  const bodyBob = f.isAction ? 0 : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? 1 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Feet + Blue Hoodie Body
  const body = new PixelBuffer();
  // Webbed frog feet
  body.ellipse(18, 39 + stepL, 3.2, 1.8, skin);
  body.rect(16, 39 + stepL, 3, 1, skinHi);
  body.ellipse(30, 39 + stepR, 3.2, 1.8, skin);
  body.rect(28, 39 + stepR, 3, 1, skinSh);

  // Chubby hoodie torso
  body.ellipse(24, 31, 8.8, 7.2, hoodie);
  body.ellipse(21, 29, 5.2, 4.5, hoodieHi);
  body.ellipse(27, 33, 5.5, 4.5, hoodieSh);

  // Hoodie collar + hood rim behind neck
  body.ellipse(24, 25, 8.5, 2.5, hoodieSh);
  body.ellipse(24, 24.5, 7.2, 1.8, hoodie);

  // Left arm (subtle swing on walk)
  const armSwing = f.isWalk ? f.stepShift : 0;
  body.ellipse(15, 30 + armSwing, 2.3, 3.2, hoodie);
  body.ellipse(15, 29 + armSwing, 1.5, 2.0, hoodieHi);
  body.circle(15, 33 + armSwing, 1.6, skin);

  // Right arm (raises to hold tissue on action)
  if (f.isAction) {
    body.line(31, 28, 33, 24, hoodie, 3);
    body.circle(33, 23, 1.8, skinHi);
  } else {
    body.ellipse(33, 30 - armSwing, 2.3, 3.2, hoodieSh);
    body.circle(33, 33 - armSwing, 1.6, skin);
  }

  body.addOutline(out);

  // Front pocket + hoodie drawstrings (drawn inside outline)
  body.rect(19, 32, 10, 4, pocket);
  body.rect(20, 32, 8, 1, hoodieSh);
  body.rect(21, 26, 1, 4, '#f8fafc');
  body.rect(26, 26, 1, 4, '#f8fafc');
  body.pset(21, 30, '#cbd5e1');
  body.pset(26, 30, '#cbd5e1');

  root.composite(body, 0, bodyBob);

  // Chubby Frog Head with bulging eye ridges
  const head = new PixelBuffer();
  head.ellipse(24, 19, 10.5, 6.8, skin);
  head.circle(19, 13.5, 4.2, skin);
  head.circle(29, 13.5, 4.2, skin);
  // 3-tier shading on head
  head.ellipse(21, 17, 6.5, 4.2, skinHi);
  head.circle(18.5, 13, 2.5, skinHi);
  head.circle(28.5, 13, 2.5, skinHi);
  head.ellipse(27, 22.5, 6.5, 3.4, skinSh);
  head.addOutline(out);

  // Heavy drooping eyelids + big white-sclera sad eyes
  for (const [idx, ex] of ([19, 29] as const).entries()) {
    const isLeft = idx === 0;
    // Eye socket rim
    head.ellipse(ex, 16.5, 3.6, 2.6, out);
    // White sclera
    head.ellipse(ex, 16.8, 3.1, 2.1, '#ffffff');
    head.rect(ex - 2, 18, 5, 1, '#e2e8f0');
    // Drooping upper eyelid
    head.rect(ex - 3, 14, 7, 2, skin);
    head.rect(ex - 3, 15, 7, 1, skinSh);
    head.line(ex - 3, 16, ex + 3, 16, out, 1);
    // Sad glossy pupil
    const px = isLeft ? ex : ex;
    head.circle(px, 17, 1.3, '#0f172a');
    head.pset(px - 1, 16, '#ffffff');
    // Glistening tear pooled on lower lid
    head.rect(ex - 1, 18, 2, 1, tear);
    head.pset(ex, 18, tearHi);
    head.pset(isLeft ? ex - 2 : ex + 2, 19, tear);
  }

  // Tiny frog nostrils
  head.pset(23, 19, skinSh);
  head.pset(25, 19, skinSh);

  // Wide downturned Pepe Sadge lips
  const frownDip = f.isAction && f.isAlt ? 1 : 0;
  head.line(17, 23 + frownDip, 20, 21, lip, 2);
  head.line(20, 21, 28, 21, lip, 2);
  head.line(28, 21, 31, 23 + frownDip, lip, 2);
  // Lip shadow / frown crease
  head.line(18, 23 + frownDip, 21, 22, lipSh, 1);
  head.rect(21, 22, 6, 1, lipSh);
  head.line(27, 22, 30, 23 + frownDip, lipSh, 1);
  head.pset(21, 21, '#f87171');
  head.pset(26, 21, '#f87171');

  root.composite(head, 0, headBob);

  // Action0/1: Tiny white tissue in hand + floating cyan tear/raindrop
  if (f.isAction) {
    const tissue = new PixelBuffer();
    tissue.rect(32, 19, 4, 4, '#ffffff');
    tissue.pset(34, 21, '#cbd5e1');
    tissue.pset(32, 22, '#e2e8f0');
    tissue.addOutline('#334155');
    root.composite(tissue, 0, bodyBob);

    // Floating cyan raindrop / tear on left side
    const dropY = f.isAlt ? 11 : 14;
    const drop = new PixelBuffer();
    drop.pset(9, dropY, tearHi);
    drop.rect(8, dropY + 1, 3, 2, tear);
    drop.pset(9, dropY + 1, '#ffffff');
    drop.pset(9, dropY + 3, tear);
    drop.addOutline('#0c4a6e');
    root.composite(drop, 0, 0);
  }
};

/**
 * 2. Doge Classic (`doge-classic`)
 * Iconic golden-cream Shiba Inu with pointed ears, white muzzle/cheeks,
 * arched dark eyebrows, side-eye glance, tiny smirk, curled tail, and golden sparkles on action.
 */
const drawDogeClassic: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const fur = '#f59e0b';
  const furHi = '#fbbf24';
  const furSh = '#d97706';
  const cream = '#fef3c7';
  const creamSh = '#fde68a';
  const earInner = '#fed7aa';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? -1 : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Fluffy curled Shiba tail behind left flank
  const tail = new PixelBuffer();
  const wagY = f.isAlt ? -1 : 0;
  tail.circle(13, 30 + wagY, 3.6, fur);
  tail.circle(12, 29 + wagY, 2.3, furHi);
  tail.circle(14, 28 + wagY, 1.8, cream);
  tail.addOutline(out);
  root.composite(tail, 0, bodyBob);

  // Chubby Shiba body
  const body = new PixelBuffer();
  body.ellipse(24, 32, 7.8, 6.8, fur);
  body.ellipse(21, 30, 4.5, 4.2, furHi);
  body.ellipse(27, 34, 4.8, 4.0, furSh);
  // Cream chest & belly
  body.ellipse(24, 32.5, 4.6, 5.2, cream);
  body.ellipse(24, 34, 3.6, 3.2, '#ffffff');

  // Paws
  body.ellipse(19, 39 + stepL, 2.4, 1.7, cream);
  body.rect(18, 39 + stepL, 2, 1, creamSh);
  body.ellipse(29, 39 + stepR, 2.4, 1.7, cream);
  body.rect(28, 39 + stepR, 2, 1, creamSh);

  // Left arm
  const armSwing = f.isWalk ? f.stepShift : 0;
  body.ellipse(16, 29 + armSwing, 2.0, 2.8, fur);
  body.circle(16, 31 + armSwing, 1.4, cream);

  // Right arm / raised paw on action!
  if (f.isAction) {
    const pawLift = f.isAlt ? -2 : 0;
    body.line(30, 28, 34, 23 + pawLift, fur, 3);
    body.circle(35, 22 + pawLift, 2.1, cream);
    body.pset(35, 21 + pawLift, '#ffffff');
  } else {
    body.ellipse(32, 29 - armSwing, 2.0, 2.8, furSh);
    body.circle(32, 31 - armSwing, 1.4, cream);
  }

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Shiba Head + Pointed Ears
  const head = new PixelBuffer();
  head.ellipse(24, 18.5, 9.2, 7.2, fur);
  head.ellipse(21, 15.5, 6.0, 4.2, furHi);
  head.ellipse(27, 21, 5.8, 3.8, furSh);
  // Pointed triangular ears
  const earTwitch = f.isAction && f.isAlt ? -1 : 0;
  head.tri(15, 15, 15.5, 7 + earTwitch, 21, 12, fur);
  head.tri(33, 15, 32.5, 7 + earTwitch, 27, 12, fur);
  head.addOutline(out);

  // Inner ear shading
  head.tri(16.5, 14, 16.5, 9.5 + earTwitch, 19.5, 12.5, earInner);
  head.tri(31.5, 14, 31.5, 9.5 + earTwitch, 28.5, 12.5, earInner);

  // Cream Shiba cheeks & muzzle mask
  head.ellipse(24, 21.5, 7.5, 3.6, cream);
  head.ellipse(24, 20.5, 4.0, 2.6, '#ffffff');
  head.rect(20, 23, 8, 1, creamSh);

  // Signature arched dark eyebrows
  const browLift = f.isAction ? -1 : 0;
  head.rect(18, 14 + browLift, 3, 1, out);
  head.pset(19, 13 + browLift, out);
  head.rect(27, 14 + browLift, 3, 1, out);
  head.pset(28, 13 + browLift, out);

  // Iconic Doge side-eye glance!
  const lookShift = f.isAction && f.isAlt ? 0 : 1;
  for (const ex of [20, 28]) {
    head.ellipse(ex, 17, 2.2, 1.7, out);
    head.ellipse(ex, 17, 1.7, 1.2, '#ffffff');
    // Dark pupil pushed sideways
    head.rect(ex - 1 + lookShift, 16, 2, 2, '#1c1917');
    head.pset(ex - 1, 16, '#ffffff');
  }

  // Black nose + confident Doge smirk
  head.rect(23, 19, 3, 2, '#1c1917');
  head.pset(23, 19, '#57534e');
  head.pset(24, 21, out);
  head.rect(22, 22, 4, 1, out);
  head.pset(21, 21, out);
  head.pset(26, 21, out);
  head.pset(27, 20, out);

  root.composite(head, 0, headBob);

  // Action0/1: Pop golden SPARKLE_4PT stars around Doge!
  if (f.isAction) {
    const pal = { W: '#ffffff', Y: '#fde047' };
    if (f.isAlt) {
      root.stamp(6, 9, SPARKLE_4PT, pal);
      root.stamp(37, 13, SPARKLE_4PT, pal);
    } else {
      root.stamp(8, 13, SPARKLE_4PT, pal);
      root.stamp(36, 8, SPARKLE_4PT, pal);
    }
  }
};

/**
 * 3. Nyan Pop (`nyan-pop`)
 * Grey tabby kitten head peeking out of a pink-frosted sprinkle Pop-Tart body,
 * trailing a wavy 6-band rainbow pixel tail that ripples between isAlt frames.
 */
const drawNyanPop: CharacterRenderer = (root, f) => {
  const out = '#1e1b18';
  const fur = '#94a3b8';
  const furHi = '#cbd5e1';
  const furSh = '#64748b';
  const stripe = '#475569';
  const crust = '#f59e0b';
  const crustHi = '#fbbf24';
  const crustSh = '#d97706';
  const frost = '#f472b6';
  const frostHi = '#f9a8d4';
  const frostSh = '#db2777';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 1) : f.bobY;
  const headBob = f.isAction ? -1 : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Wavy 6-band rainbow pixel trail behind on the left
  const rainbowBands = [
    '#ef4444',
    '#f97316',
    '#fde047',
    '#22c55e',
    '#38bdf8',
    '#a855f7',
  ] as const;
  const rainbow = new PixelBuffer();
  const trailLen = f.isAction || f.isWalk ? 15 : 13;
  const startX = 16 - trailLen;
  for (let cx = 0; cx < trailLen; cx++) {
    const phase = (cx + (f.isAlt ? 2 : 0)) % 4;
    const waveY = phase < 2 ? 0 : 1;
    const px = startX + cx;
    for (let b = 0; b < rainbowBands.length; b++) {
      const py = 23 + b * 2 + waveY;
      rainbow.rect(px, py, 1, 2, rainbowBands[b]);
    }
  }
  root.composite(rainbow, 0, bodyBob);

  // Pop-Tart Pastry Body + Cute Kitten Paws
  const body = new PixelBuffer();
  // Little grey kitten paws under Pop-Tart
  body.ellipse(18, 39 + stepL, 2.2, 1.7, fur);
  body.pset(17, 39 + stepL, furHi);
  body.ellipse(29, 39 + stepR, 2.2, 1.7, fur);
  body.pset(28, 39 + stepR, furSh);

  // Grey kitten tail poking out left edge above rainbow
  const tailWag = f.isAlt ? -1 : 1;
  body.line(14, 30, 9, 27 + tailWag, fur, 2);
  body.pset(9, 27 + tailWag, furHi);

  // Rectangular Pop-Tart crust
  body.rect(14, 21, 20, 16, crust);
  body.rect(14, 21, 20, 2, crustHi);
  body.rect(14, 35, 20, 2, crustSh);
  body.addOutline(out);

  // Pink frosting interior with rounded corners
  body.rect(16, 23, 16, 12, frost);
  body.pset(16, 23, crust);
  body.pset(31, 23, crust);
  body.pset(16, 34, crust);
  body.pset(31, 34, crust);
  body.rect(17, 23, 14, 1, frostHi);
  body.rect(17, 34, 14, 1, frostSh);

  // Colorful pixel sprinkles on frosting
  body.rect(18, 25, 2, 1, '#38bdf8');
  body.rect(21, 29, 1, 2, '#fde047');
  body.rect(25, 26, 2, 1, '#4ade80');
  body.rect(28, 30, 1, 2, '#ef4444');
  body.rect(19, 31, 2, 1, '#a855f7');
  body.rect(24, 32, 2, 1, '#38bdf8');
  body.pset(29, 25, '#fde047');
  body.pset(17, 28, '#ef4444');

  root.composite(body, 0, bodyBob);

  // Grey Tabby Kitten Head peeking out at front-right (center x=26)
  const head = new PixelBuffer();
  head.ellipse(26, 18.5, 8.2, 6.2, fur);
  head.ellipse(24, 16, 5.2, 3.6, furHi);
  head.ellipse(28, 21, 4.8, 3.2, furSh);
  // Pointed cat ears
  const earBob = f.isAction && f.isAlt ? -1 : 0;
  head.tri(18, 15, 19, 9 + earBob, 23, 13, fur);
  head.tri(34, 15, 33, 9 + earBob, 29, 13, fur);
  head.addOutline(out);

  // Inner pink ears + tabby stripes
  head.pset(20, 12 + earBob, '#fda4af');
  head.pset(32, 12 + earBob, '#fda4af');
  head.rect(25, 13, 2, 2, stripe);
  head.pset(23, 13, stripe);
  head.pset(28, 13, stripe);
  head.rect(19, 18, 2, 1, stripe);
  head.rect(31, 18, 2, 1, stripe);

  // Shiny eyes
  for (const ex of [22, 30]) {
    head.circle(ex, 18, 1.5, '#0f172a');
    head.pset(ex - 1, 17, '#ffffff');
  }

  // Rosy pixel cheeks + cute nose & mouth
  head.rect(19, 20, 2, 1, '#fda4af');
  head.rect(31, 20, 2, 1, '#fda4af');
  head.rect(25, 19, 2, 1, '#f472b6');
  if (f.isAction) {
    // Singing "Nyan~" open mouth
    head.rect(25, 21, 3, 2, '#fb7185');
    head.rect(25, 21, 3, 1, out);
  } else {
    head.pset(24, 21, out);
    head.pset(25, 22, out);
    head.pset(26, 21, out);
    head.pset(27, 22, out);
    head.pset(28, 21, out);
  }

  root.composite(head, 0, headBob);

  // Action0/1: Pixel stars twinkling behind rainbow
  if (f.isAction) {
    const sy = f.isAlt ? 14 : 17;
    root.pset(5, sy, '#ffffff');
    root.pset(4, sy, '#fde047');
    root.pset(6, sy, '#fde047');
    root.pset(5, sy - 1, '#fde047');
    root.pset(5, sy + 1, '#fde047');
    root.pset(10, 10 + (f.isAlt ? 1 : -1), '#ffffff');
  }
};

/**
 * 4. Mèo Khóc Chuối (`meo-khoc-chuoi`)
 * White/cream chibi kitten face nestled inside a bright yellow peeled banana costume
 * with splayed banana peel petals, giant watery crying eyes, and twin cyan tear streams on action.
 */
const drawMeoKhocChuoi: CharacterRenderer = (root, f) => {
  const out = '#422006';
  const peel = '#facc15';
  const peelHi = '#fde047';
  const peelSh = '#ca8a04';
  const innerPeel = '#fef9c3';
  const fur = '#f8fafc';
  const furSh = '#e2e8f0';
  const tear = '#38bdf8';
  const tearHi = '#bae6fd';

  const bodyBob = f.isAction ? (f.isAlt ? 1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? 1 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Banana Body + Splayed Peel Petals + White Kitten Paws
  const body = new PixelBuffer();
  // Cute white kitten feet
  body.ellipse(19, 39 + stepL, 2.3, 1.7, fur);
  body.pset(18, 39 + stepL, furSh);
  body.ellipse(29, 39 + stepR, 2.3, 1.7, fur);
  body.pset(28, 39 + stepR, furSh);

  // Main curved banana torso
  body.ellipse(24, 30, 7.6, 8.2, peel);
  body.ellipse(21, 28, 4.5, 5.5, peelHi);
  body.ellipse(27, 32, 4.5, 5.5, peelSh);

  // Splayed outer banana peel petals flaring out on both sides
  const petalFlap = f.isAction && f.isAlt ? -1 : 0;
  body.tri(17, 25, 10, 32 + petalFlap, 17, 35, peel);
  body.tri(17, 26, 12, 31 + petalFlap, 17, 33, innerPeel);
  body.tri(31, 25, 38, 32 + petalFlap, 31, 35, peel);
  body.tri(31, 26, 36, 31 + petalFlap, 31, 33, innerPeel);

  // Little white cat paws poking out beside petals
  const pawY = f.isAction ? 26 : 29;
  body.circle(16, pawY, 1.8, fur);
  body.circle(32, pawY, 1.8, fur);

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Banana Hood + Top Splayed Peel + White Kitten Head
  const head = new PixelBuffer();
  // Banana hood outer shell
  head.ellipse(24, 17.5, 9.8, 8.2, peel);
  head.ellipse(21, 14.5, 6.0, 4.8, peelHi);
  head.ellipse(27, 20, 5.5, 4.5, peelSh);
  // Top banana stem nub
  head.rect(23, 8, 3, 2, '#78350f');
  // Splayed top side peel flaps
  head.tri(15, 15, 11, 11, 17, 11, peelHi);
  head.tri(33, 15, 37, 11, 31, 11, peel);
  head.addOutline(out);

  // Inner pale banana rim + white kitten face oval
  head.ellipse(24, 18.5, 7.6, 5.8, innerPeel);
  head.ellipse(24, 18.5, 6.8, 5.2, fur);
  head.ellipse(24, 21, 5.5, 2.5, furSh);
  // Tiny white cat ears peeking inside hood
  head.tri(18, 15, 18.5, 11.5, 21, 14, fur);
  head.tri(30, 15, 29.5, 11.5, 27, 14, fur);
  head.pset(19, 13, '#fda4af');
  head.pset(29, 13, '#fda4af');

  // Giant shiny watery crying eyes!
  for (const ex of [20.5, 27.5]) {
    head.circle(ex, 18, 2.3, '#0f172a');
    // Watery cyan reflection pool at bottom of eye
    head.rect(Math.round(ex - 1.5), 19, 3, 1, tear);
    head.pset(Math.round(ex), 19, tearHi);
    // Big bright specular highlights
    head.rect(Math.round(ex - 1), 16, 2, 1, '#ffffff');
    head.pset(Math.round(ex + 1), 18, '#ffffff');
    // Worried curved eyebrows
    head.pset(Math.round(ex), 14, '#64748b');
  }

  // Rosy cheeks + tiny pink nose + quivering crying mouth
  head.rect(17, 20, 2, 1, '#fda4af');
  head.rect(29, 20, 2, 1, '#fda4af');
  head.rect(23, 20, 2, 1, '#f472b6');
  if (f.isAction) {
    head.ellipse(24, 22, 1.5, 1.0, '#fb7185');
    head.pset(23, 21, '#1e293b');
    head.pset(24, 21, '#1e293b');
  } else {
    head.pset(23, 22, '#334155');
    head.pset(24, 21, '#334155');
    head.pset(25, 22, '#334155');
  }

  root.composite(head, 0, headBob);

  // Twin cyan tear streams pouring down on action0/1 (and glistening droplets on idle/walk)
  if (f.isAction) {
    const streamShift = f.isAlt ? 1 : 0;
    for (const tx of [20, 27]) {
      root.rect(tx, 20 + headBob, 2, 15, tear);
      root.rect(tx, 21 + headBob + streamShift, 1, 12, tearHi);
      root.pset(tx + 1, 23 + headBob + streamShift, '#ffffff');
      root.pset(tx, 29 + headBob + streamShift, '#ffffff');
      // Splash drops at bottom
      root.pset(tx - 1, 35 + streamShift, tearHi);
      root.pset(tx + 2, 36 - streamShift, tear);
    }
  } else {
    root.pset(20, 20 + headBob, tear);
    root.pset(27, 20 + headBob, tear);
    if (f.isAlt) {
      root.pset(20, 21 + headBob, tearHi);
      root.pset(27, 21 + headBob, tearHi);
    }
  }
};

/**
 * 5. Hắc Long Nhi (`hac-long-nhi`)
 * Chibi midnight-indigo shadow dragon with glowing violet curved horns,
 * bright cyan chest/belly scales, spiked tail, flapping bat wings, and violet-cyan breath spark.
 */
const drawHacLongNhi: CharacterRenderer = (root, f) => {
  const out = '#09051a';
  const scale = '#312e81';
  const scaleHi = '#4338ca';
  const scaleSh = '#1e1b4b';
  const wingMem = '#5b21b6';
  const wingHi = '#7c3aed';
  const horn = '#a855f7';
  const hornHi = '#e879f9';
  const hornSh = '#6b21a8';
  const belly = '#22d3ee';
  const bellyHi = '#67e8f9';
  const bellySh = '#0891b2';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? -1 : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Bat Wings behind shoulders (flap up on walk/action)
  const wingLift = f.isAction ? (f.isAlt ? -4 : -2) : f.isWalk ? (f.isAlt ? -3 : -1) : f.isAlt ? -1 : 0;
  const wings = new PixelBuffer();
  // Left wing
  wings.tri(19, 27, 7, 20 + wingLift, 11, 31 + Math.round(wingLift * 0.5), wingMem);
  wings.tri(18, 26, 9, 21 + wingLift, 14, 28 + Math.round(wingLift * 0.5), wingHi);
  wings.line(19, 27, 7, 20 + wingLift, scale, 1);
  // Right wing
  wings.tri(29, 27, 41, 20 + wingLift, 37, 31 + Math.round(wingLift * 0.5), wingMem);
  wings.tri(30, 26, 39, 21 + wingLift, 34, 28 + Math.round(wingLift * 0.5), wingHi);
  wings.line(29, 27, 41, 20 + wingLift, scale, 1);
  wings.addOutline(out);
  root.composite(wings, 0, bodyBob);

  // Spiked Shadow Dragon Tail curving left
  const tail = new PixelBuffer();
  const tailWag = f.isAlt ? -2 : 0;
  tail.line(18, 35, 11, 34 + tailWag, scale, 3);
  tail.line(11, 34 + tailWag, 8, 29 + tailWag, scaleSh, 2);
  tail.tri(6, 28 + tailWag, 10, 27 + tailWag, 8, 31 + tailWag, horn);
  tail.pset(8, 28 + tailWag, hornHi);
  // Glowing spikes along tail
  tail.pset(14, 33 + Math.round(tailWag * 0.5), belly);
  tail.pset(10, 31 + tailWag, hornHi);
  tail.addOutline(out);
  root.composite(tail, 0, bodyBob);

  // Chibi Dragon Body + Bright Cyan Belly Scales
  const body = new PixelBuffer();
  // Clawed feet
  body.ellipse(19, 39 + stepL, 2.5, 1.8, scale);
  body.pset(17, 40 + stepL, bellyHi);
  body.pset(19, 40 + stepL, bellyHi);
  body.ellipse(29, 39 + stepR, 2.5, 1.8, scale);
  body.pset(28, 40 + stepR, bellyHi);
  body.pset(30, 40 + stepR, bellyHi);

  // Torso
  body.ellipse(24, 31, 7.5, 7.0, scale);
  body.ellipse(21, 29, 4.5, 4.2, scaleHi);
  body.ellipse(27, 33, 4.5, 4.5, scaleSh);

  // Little dragon arms
  const armSwing = f.isWalk ? f.stepShift : 0;
  body.ellipse(16, 29 + armSwing, 2.0, 2.6, scale);
  body.pset(15, 31 + armSwing, hornHi);
  body.ellipse(32, 29 - armSwing, 2.0, 2.6, scaleSh);
  body.pset(33, 31 - armSwing, hornHi);

  body.addOutline(out);

  // Bright cyan chest/belly scales inside outline
  body.ellipse(24, 31.5, 4.2, 4.8, belly);
  body.rect(21, 28, 5, 2, bellyHi);
  body.rect(20, 30, 8, 1, bellySh);
  body.rect(20, 33, 8, 1, bellySh);
  body.rect(21, 35, 6, 1, bellySh);

  root.composite(body, 0, bodyBob);

  // Chibi Dragon Head + Curved Glowing Violet Horns
  const head = new PixelBuffer();
  head.ellipse(24, 18.5, 8.8, 6.8, scale);
  head.ellipse(21, 16, 5.5, 4.0, scaleHi);
  head.ellipse(27, 21, 5.2, 3.6, scaleSh);
  // Little side cheek fins
  head.tri(15, 19, 12, 17, 16, 22, scaleSh);
  head.tri(33, 19, 36, 17, 32, 22, scaleSh);

  // Glowing curved violet horns
  head.line(19, 13, 15, 8, horn, 2);
  head.line(15, 8, 17, 6, hornHi, 1);
  head.pset(18, 12, hornSh);

  head.line(29, 13, 33, 8, horn, 2);
  head.line(33, 8, 31, 6, hornHi, 1);
  head.pset(30, 12, hornSh);

  head.addOutline(out);

  // Cute dragon ridge crest between horns
  head.pset(24, 12, belly);
  head.pset(24, 13, horn);

  // Glowing cyan dragon eyes with slit pupils
  for (const ex of [20, 28]) {
    head.ellipse(ex, 18, 2.2, 1.8, out);
    head.ellipse(ex, 18, 1.6, 1.2, belly);
    head.pset(ex, 17, bellyHi);
    head.rect(ex, 17, 1, 2, out);
    head.pset(ex - 1, 17, '#ffffff');
  }

  // Snout nostrils + tiny toothy smirk
  head.pset(23, 20, scaleSh);
  head.pset(25, 20, scaleSh);
  if (f.isAction) {
    head.rect(22, 22, 5, 2, '#4c1d95');
    head.pset(23, 22, '#ffffff');
    head.pset(26, 22, '#ffffff');
    head.rect(24, 22, 2, 1, hornHi);
  } else {
    head.rect(22, 22, 4, 1, out);
    head.pset(22, 21, '#ffffff');
    head.pset(25, 21, '#ffffff');
  }

  root.composite(head, 0, headBob);

  // Action0/1: Glowing violet-cyan breath spark!
  if (f.isAction) {
    const breath = new PixelBuffer();
    const sx = f.isAlt ? 31 : 30;
    const sy = 21 + headBob;
    breath.ellipse(sx + 3, sy, 3.2, 2.0, horn);
    breath.ellipse(sx + 2, sy, 2.0, 1.2, belly);
    breath.pset(sx + 1, sy, '#ffffff');
    breath.pset(sx + 5, sy - 1, hornHi);
    breath.pset(sx + 7, sy + (f.isAlt ? -2 : 1), bellyHi);
    breath.pset(sx + 9, sy + (f.isAlt ? 1 : -1), '#ffffff');
    breath.pset(sx + 6, sy + 2, hornHi);
    root.composite(breath, 0, 0);
  }
};

export const CHARACTER_RENDERERS_BATCH_1: Record<Batch1CharacterId, CharacterRenderer> = {
  'pepe-sadge': drawPepeSadge,
  'doge-classic': drawDogeClassic,
  'nyan-pop': drawNyanPop,
  'meo-khoc-chuoi': drawMeoKhocChuoi,
  'hac-long-nhi': drawHacLongNhi,
};
