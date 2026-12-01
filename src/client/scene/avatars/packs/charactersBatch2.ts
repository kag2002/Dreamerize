import {
  CharacterAnchor,
  CharacterRenderer,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

export type Batch2CharacterId =
  | 'meo-popcat'
  | 'ech-uong-tra'
  | 'gau-truc-tre'
  | 'kim-quy-than'
  | 'meo-bong-ma';

export const CHARACTER_ANCHORS_BATCH_2: Record<Batch2CharacterId, CharacterAnchor> = {
  'meo-popcat': {
    headTopRow: 8,
    eyeRow: 16,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 30,
    feetRow: 40,
  },
  'ech-uong-tra': {
    headTopRow: 9,
    eyeRow: 13,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 28,
    feetRow: 40,
  },
  'gau-truc-tre': {
    headTopRow: 8,
    eyeRow: 17,
    eyeCenterCol: 24,
    handCol: 34,
    handRow: 29,
    feetRow: 40,
  },
  'kim-quy-than': {
    headTopRow: 12,
    eyeRow: 20,
    eyeCenterCol: 32,
    handCol: 32,
    handRow: 34,
    feetRow: 40,
  },
  'meo-bong-ma': {
    headTopRow: 8,
    eyeRow: 18,
    eyeCenterCol: 24,
    handCol: 31,
    handRow: 28,
    feetRow: 40,
  },
};

/**
 * 1. Mèo Popcat (`meo-popcat`)
 * Chubby cream-ginger tabby Pop Cat with pink ears, closed `:3` mouth in idle/walk,
 * and a HUGE wide-open coral-pink `O` pop mouth with floating pop bubble & sparkles on action.
 */
const drawMeoPopcat: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const cream = '#fef3c7';
  const creamHi = '#fffbeb';
  const creamSh = '#fde68a';
  const ginger = '#f59e0b';
  const gingerHi = '#fbbf24';
  const gingerSh = '#d97706';
  const stripe = '#fb923c';
  const earPink = '#fda4af';
  const mouthOuter = '#fb7185';
  const mouthInner = '#9f1239';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Curled ginger-cream tabby tail behind left flank
  const tail = new PixelBuffer();
  const tailWag = f.isAlt ? -1 : 0;
  tail.line(17, 34, 11, 31 + tailWag, ginger, 3);
  tail.circle(10, 29 + tailWag, 2.0, cream);
  tail.pset(13, 32 + tailWag, stripe);
  tail.pset(15, 33 + tailWag, gingerSh);
  tail.addOutline(out);
  root.composite(tail, 0, bodyBob);

  // Chubby cat body + tabby flanks + cute paws
  const body = new PixelBuffer();
  body.ellipse(19, 39 + stepL, 2.3, 1.7, cream);
  body.pset(18, 39 + stepL, creamSh);
  body.ellipse(29, 39 + stepR, 2.3, 1.7, cream);
  body.pset(28, 39 + stepR, creamSh);

  body.ellipse(24, 32, 8.2, 6.8, cream);
  body.ellipse(21, 30, 5.0, 4.2, creamHi);
  body.ellipse(27, 34, 5.2, 4.0, creamSh);

  // Ginger tabby shoulder & flank markings
  body.ellipse(17.5, 31, 2.6, 4.0, ginger);
  body.ellipse(30.5, 31, 2.6, 4.0, gingerSh);
  body.rect(16, 30, 2, 1, stripe);
  body.rect(30, 30, 2, 1, stripe);
  body.rect(17, 33, 2, 1, stripe);
  body.rect(29, 33, 2, 1, stripe);

  // Chubby arms
  const armSwing = f.isWalk ? f.stepShift : 0;
  if (f.isAction) {
    const popLift = f.isAlt ? -1 : 0;
    body.ellipse(15, 29 + popLift, 2.1, 2.6, cream);
    body.pset(15, 28 + popLift, gingerHi);
    body.ellipse(33, 29 + popLift, 2.1, 2.6, cream);
    body.pset(33, 28 + popLift, ginger);
  } else {
    body.ellipse(15.5, 30 + armSwing, 2.0, 2.8, cream);
    body.pset(15.5, 29 + armSwing, ginger);
    body.ellipse(32.5, 30 - armSwing, 2.0, 2.8, creamSh);
    body.pset(32.5, 29 - armSwing, gingerSh);
  }

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Big round chubby Pop Cat head + ginger cap & tabby stripes
  const head = new PixelBuffer();
  head.ellipse(24, 18.5, 9.6, 7.6, cream);
  head.ellipse(22, 19.5, 6.4, 4.8, creamHi);
  head.ellipse(27, 22, 5.6, 3.6, creamSh);

  // Ginger tabby top patch
  head.ellipse(24, 13.5, 7.6, 3.6, ginger);
  head.ellipse(22, 12.5, 4.6, 2.4, gingerHi);

  // Pointed cute cat ears
  const earTwitch = f.isAction && f.isAlt ? -1 : 0;
  head.tri(15, 15, 16, 8 + earTwitch, 20.5, 12, ginger);
  head.tri(33, 15, 32, 8 + earTwitch, 27.5, 12, gingerSh);
  head.addOutline(out);

  // Inner pink ears
  head.tri(16.5, 13.5, 17, 10 + earTwitch, 19.5, 12.5, earPink);
  head.tri(31.5, 13.5, 31, 10 + earTwitch, 28.5, 12.5, earPink);

  // Forehead & cheek ginger tabby stripes
  head.rect(23, 11, 2, 3, stripe);
  head.pset(21, 12, stripe);
  head.pset(26, 12, stripe);
  head.rect(16, 18, 2, 1, stripe);
  head.rect(16, 20, 2, 1, ginger);
  head.rect(30, 18, 2, 1, stripe);
  head.rect(30, 20, 2, 1, ginger);

  // Big round expressive eyes
  for (const ex of [19.5, 28.5]) {
    head.circle(ex, 16.5, 1.8, '#0f172a');
    head.pset(Math.round(ex - 0.5), 15, '#ffffff');
    head.pset(Math.round(ex + 0.5), 17, '#cbd5e1');
  }

  // Tiny pink nose + cheeks
  head.rect(23, 17, 2, 1, earPink);
  head.rect(17, 19, 2, 1, earPink);
  head.rect(29, 19, 2, 1, earPink);

  if (f.isAction) {
    // HUGE wide-open round `O` coral-pink pop mouth!
    const mouthRx = f.isAlt ? 4.1 : 3.7;
    const mouthRy = f.isAlt ? 3.8 : 3.3;
    head.ellipse(24, 21.5, mouthRx + 0.8, mouthRy + 0.8, out);
    head.ellipse(24, 21.5, mouthRx, mouthRy, mouthOuter);
    head.ellipse(24, 21.5, mouthRx - 1.0, mouthRy - 0.9, mouthInner);
    head.ellipse(24, 23.2, 2.0, 1.0, earPink);
    head.pset(22, 20, '#ffffff');
  } else {
    // Classic closed `:3` Pop Cat mouth
    head.pset(21, 19, out);
    head.pset(22, 20, out);
    head.pset(23, 20, out);
    head.pset(24, 19, out);
    head.pset(25, 20, out);
    head.pset(26, 20, out);
    head.pset(27, 19, out);
  }

  root.composite(head, 0, headBob);

  // Action0/1: Floating pop bubble & SPARKLE_4PT
  if (f.isAction) {
    const bubble = new PixelBuffer();
    const by = f.isAlt ? 11 : 13;
    bubble.circle(38, by, 3.0, '#bae6fd');
    bubble.circle(37.5, by - 0.5, 2.0, '#e0f2fe');
    bubble.pset(37, by - 1, '#ffffff');
    bubble.addOutline('#0369a1');
    root.composite(bubble, 0, 0);

    const pal = { W: '#ffffff', Y: '#fde047' };
    root.stamp(f.isAlt ? 5 : 7, f.isAlt ? 10 : 13, SPARKLE_4PT, pal);
  }
};

/**
 * 2. Ếch Uống Trà (`ech-uong-tra`)
 * Cozy emerald Kermit-style Tea Frog with bulging white oval eyes & horizontal pupils,
 * beige/cream collar scarf, and warm ceramic teacup with rising curling steam wisps.
 */
const drawEchUongTra: CharacterRenderer = (root, f) => {
  const out = '#052e16';
  const skin = '#22c55e';
  const skinHi = '#4ade80';
  const skinSh = '#15803d';
  const scarf = '#fef3c7';
  const scarfHi = '#fffbeb';
  const scarfSh = '#d6d3d1';
  const cup = '#f8fafc';
  const cupSh = '#cbd5e1';
  const tea = '#78350f';

  const bodyBob = f.isAction ? 0 : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? 1 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Emerald frog body + webbed feet + cozy collar scarf
  const body = new PixelBuffer();
  body.ellipse(18.5, 39 + stepL, 3.0, 1.7, skin);
  body.rect(17, 39 + stepL, 3, 1, skinHi);
  body.ellipse(29.5, 39 + stepR, 3.0, 1.7, skin);
  body.rect(28, 39 + stepR, 3, 1, skinSh);

  // Frog torso
  body.ellipse(24, 31.5, 7.6, 6.8, skin);
  body.ellipse(21.5, 29.5, 4.6, 4.2, skinHi);
  body.ellipse(26.5, 33.5, 4.8, 4.2, skinSh);

  // Left arm resting cozily
  const armSwing = f.isWalk ? f.stepShift : 0;
  body.ellipse(16, 30 + armSwing, 2.0, 3.0, skin);
  body.ellipse(16, 29 + armSwing, 1.2, 2.0, skinHi);
  body.circle(16, 33 + armSwing, 1.6, skin);

  // Right arm holding warm teacup (lifts up to sip on action!)
  const cupX = f.isAction ? 32 : 34;
  const cupY = f.isAction ? (f.isAlt ? 24 : 25) : 29 - armSwing;
  if (f.isAction) {
    body.line(29, 29, cupX - 2, cupY + 1, skin, 3);
  } else {
    body.ellipse(31.5, 30 - armSwing, 2.0, 2.8, skinSh);
  }
  body.circle(cupX - 1, cupY + 1, 1.5, skinHi);

  body.addOutline(out);

  // Cozy beige/cream jagged Kermit collar scarf around neck
  const collar = new PixelBuffer();
  collar.ellipse(24, 24.5, 8.2, 2.2, scarf);
  collar.tri(16, 24, 18, 28, 20, 25, scarf);
  collar.tri(20, 25, 22, 29, 24, 25, scarfHi);
  collar.tri(24, 25, 26, 29, 28, 25, scarf);
  collar.tri(28, 25, 30, 28, 32, 24, scarfSh);
  collar.addOutline('#57534e');
  body.composite(collar, 0, 0);

  root.composite(body, 0, bodyBob);

  // Frog head with big expressive oval white eyes perched on top
  const head = new PixelBuffer();
  head.ellipse(24, 19, 9.4, 5.6, skin);
  head.ellipse(21, 17.5, 6.0, 3.6, skinHi);
  head.ellipse(27, 21, 5.8, 3.0, skinSh);
  // Eye ridges on top of head
  head.ellipse(19.5, 13, 3.8, 3.2, skin);
  head.ellipse(28.5, 13, 3.8, 3.2, skin);
  head.addOutline(out);

  // Big oval white eyes + horizontal Kermit pupils
  for (const ex of [19.5, 28.5]) {
    head.ellipse(ex, 13, 3.0, 2.5, out);
    head.ellipse(ex, 13, 2.5, 2.0, '#ffffff');
    head.rect(Math.round(ex - 1.5), 13, 4, 1, '#0f172a');
    head.pset(Math.round(ex), 12, '#0f172a');
    head.pset(Math.round(ex - 1), 12, '#ffffff');
  }

  // Nostrils + serene knowing Kermit smile
  head.pset(23, 17, skinSh);
  head.pset(25, 17, skinSh);
  head.line(18, 20, 21, 21, out, 1);
  head.rect(21, 21, 6, 1, out);
  head.line(27, 21, 30, 20, out, 1);

  root.composite(head, 0, headBob);

  // Warm ceramic teacup + tea surface
  const teacup = new PixelBuffer();
  teacup.rect(cupX, cupY, 6, 5, cup);
  teacup.rect(cupX + 4, cupY + 1, 2, 4, cupSh);
  teacup.rect(cupX, cupY + 4, 6, 1, cupSh);
  // Cup handle on right
  teacup.pset(cupX + 6, cupY + 1, cup);
  teacup.pset(cupX + 7, cupY + 2, cupSh);
  teacup.pset(cupX + 6, cupY + 3, cupSh);
  teacup.addOutline('#334155');
  // Hot dark tea surface inside rim
  teacup.rect(cupX + 1, cupY + 1, 4, 1, tea);
  teacup.pset(cupX + 2, cupY + 1, '#b45309');
  root.composite(teacup, 0, bodyBob);

  // Curling steam wisps (rise much higher on action0/1!)
  const steamX = cupX + 2;
  const steamTopY = cupY + bodyBob - 1;
  if (f.isAction) {
    const s = f.isAlt ? 1 : -1;
    root.pset(steamX, steamTopY - 1, '#f8fafc');
    root.pset(steamX + s, steamTopY - 3, '#e2e8f0');
    root.pset(steamX, steamTopY - 5, '#ffffff');
    root.pset(steamX - s, steamTopY - 7, '#e2e8f0');
    root.pset(steamX, steamTopY - 9, '#f8fafc');
    root.pset(steamX + 2, steamTopY - 4, '#cbd5e1');
    root.pset(steamX + 2 + s, steamTopY - 6, '#ffffff');
    root.pset(steamX + 2, steamTopY - 8, '#bae6fd');
  } else {
    const shift = f.isAlt ? 1 : 0;
    root.pset(steamX + shift, steamTopY - 1, '#f8fafc');
    root.pset(steamX + 1 - shift, steamTopY - 3, '#e2e8f0');
    root.pset(steamX + 3, steamTopY - 2 - shift, '#cbd5e1');
  }
};

/**
 * 3. Gấu Trúc Tre (`gau-truc-tre`)
 * Chubby sitting Giant Panda with white fur, charcoal ears/eye patches/limbs,
 * rosy pink cheeks, holding a segmented green bamboo stalk with fluttering leaves on action.
 */
const drawGauTrucTre: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const white = '#f8fafc';
  const whiteHi = '#ffffff';
  const whiteSh = '#e2e8f0';
  const dark = '#1e293b';
  const darkHi = '#334155';
  const cheek = '#fda4af';
  const bamboo = '#22c55e';
  const bambooHi = '#86efac';
  const bambooSh = '#15803d';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Chubby panda body + charcoal limbs
  const body = new PixelBuffer();
  // Round charcoal panda legs/paws
  body.ellipse(18.5, 38.5 + stepL, 3.0, 2.0, dark);
  body.ellipse(29.5, 38.5 + stepR, 3.0, 2.0, dark);

  // Chubby round white belly
  body.ellipse(24, 31.5, 8.2, 6.8, white);
  body.ellipse(22, 30, 5.0, 4.2, whiteHi);
  body.ellipse(26.5, 34, 5.2, 3.6, whiteSh);

  // Iconic dark charcoal shoulder band
  body.ellipse(24, 26.5, 8.0, 2.6, dark);
  body.ellipse(22, 26, 4.5, 1.5, darkHi);

  // Charcoal arms
  const armSwing = f.isWalk ? f.stepShift : 0;
  body.ellipse(15.5, 30 + armSwing, 2.3, 3.2, dark);
  body.ellipse(15.5, 29 + armSwing, 1.3, 2.0, darkHi);
  if (f.isAction) {
    body.ellipse(32.5, 28 + (f.isAlt ? -1 : 0), 2.4, 2.8, dark);
  } else {
    body.ellipse(32.5, 30 - armSwing, 2.3, 3.2, dark);
  }

  body.addOutline(out);

  // Cute pale pink/slate paw pads on feet
  body.pset(18, 39 + stepL, whiteSh);
  body.pset(29, 39 + stepR, whiteSh);

  root.composite(body, 0, bodyBob);

  // Segmented green bamboo stalk held on the right
  const stalk = new PixelBuffer();
  const stalkLift = f.isAction ? (f.isAlt ? -2 : -1) : 0;
  const bx = f.isAction ? 33 : 34;
  // Vertical segmented stalk
  stalk.rect(bx, 18 + stalkLift, 3, 19, bamboo);
  stalk.rect(bx, 18 + stalkLift, 1, 19, bambooHi);
  stalk.rect(bx + 2, 18 + stalkLift, 1, 19, bambooSh);
  // Segment nodes
  for (const ny of [22, 27, 32]) {
    stalk.rect(bx - 1, ny + stalkLift, 5, 1, bambooSh);
  }
  // Bamboo leaves at top & mid-stalk (flutter on action!)
  const leafFlutter = f.isAction && f.isAlt ? -1 : 0;
  stalk.tri(bx + 2, 19 + stalkLift, bx + 8, 15 + stalkLift + leafFlutter, bx + 6, 20 + stalkLift, bamboo);
  stalk.pset(bx + 6, 17 + stalkLift + leafFlutter, bambooHi);
  stalk.tri(bx + 2, 23 + stalkLift, bx + 7, 21 + stalkLift - leafFlutter, bx + 5, 25 + stalkLift, bambooHi);
  stalk.addOutline('#052e16');
  root.composite(stalk, 0, bodyBob);

  // Big round chubby Panda Head + round charcoal ears
  const head = new PixelBuffer();
  const earTwitch = f.isAction && f.isAlt ? -1 : 0;
  head.circle(16, 11 + earTwitch, 3.2, dark);
  head.circle(15.5, 10.5 + earTwitch, 1.5, darkHi);
  head.circle(32, 11 + earTwitch, 3.2, dark);
  head.circle(31.5, 10.5 + earTwitch, 1.5, darkHi);

  head.ellipse(24, 18, 9.5, 7.2, white);
  head.ellipse(21.5, 15.5, 6.0, 4.2, whiteHi);
  head.ellipse(26.5, 21, 5.5, 3.2, whiteSh);
  head.addOutline(out);

  // Iconic slanted charcoal oval eye patches
  head.ellipse(19.5, 17.5, 2.7, 2.4, dark);
  head.pset(18, 16, darkHi);
  head.ellipse(28.5, 17.5, 2.7, 2.4, dark);
  head.pset(28, 16, darkHi);

  // Bright glossy eyes inside patches
  for (const ex of [19.5, 28.5]) {
    head.circle(ex, 17.5, 1.1, '#020617');
    head.pset(Math.round(ex - 0.5), 16.5, '#ffffff');
    head.pset(Math.round(ex + 0.5), 18, '#94a3b8');
  }

  // Rosy pink cheeks + dark nose + panda mouth
  head.rect(16, 20, 2, 1, cheek);
  head.rect(30, 20, 2, 1, cheek);
  head.rect(23, 19, 3, 2, dark);
  head.pset(23, 19, darkHi);

  if (f.isAction) {
    // Happy munching mouth
    head.rect(23, 22, 3, 2, '#fb7185');
    head.rect(23, 22, 3, 1, out);
  } else {
    head.pset(22, 22, out);
    head.pset(23, 22, out);
    head.pset(24, 21, out);
    head.pset(25, 22, out);
    head.pset(26, 22, out);
  }

  root.composite(head, 0, headBob);

  // Action0/1: Fluttering loose bamboo leaf & happy sparkle
  if (f.isAction) {
    const leafY = f.isAlt ? 11 : 14;
    const leaf = new PixelBuffer();
    leaf.line(40, leafY + 1, 43, leafY, bambooHi, 2);
    leaf.pset(42, leafY + 1, bamboo);
    leaf.addOutline('#052e16');
    root.composite(leaf, 0, 0);

    root.stamp(6, f.isAlt ? 11 : 14, SPARKLE_4PT, { W: '#ffffff', Y: '#86efac' });
  }
};

/**
 * 4. Kim Quy Thần (`kim-quy-than`)
 * Sacred Golden Turtle (Thần Kim Quy) with a carved hexagonal golden dome shell,
 * glowing cyan-jade rune gem on shell top, emerald jade head & flippers,
 * gentle water ripple base, and glowing jade aura sparkles on action.
 */
const drawKimQuyThan: CharacterRenderer = (root, f) => {
  const shellOut = '#451a03';
  const jadeOut = '#064e3b';
  const gold = '#f59e0b';
  const goldHi = '#fde047';
  const goldSh = '#b45309';
  const jade = '#34d399';
  const jadeHi = '#6ee7b7';
  const jadeSh = '#059669';
  const rune = '#22d3ee';
  const runeHi = '#a5f3fc';
  const water = '#38bdf8';
  const waterHi = '#bae6fd';

  const hoverBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Gentle water ripple base at feetRow ~40
  const rippleShift = f.isAlt ? 1 : 0;
  root.ellipse(24, 40, 14 + rippleShift, 2.2, water);
  root.ellipse(24, 40, 11 + rippleShift, 1.5, '#0c4a6e');
  root.ellipse(24, 40, 8 + rippleShift, 1.0, waterHi);
  root.rect(14 - rippleShift, 40, 3, 1, '#ffffff');
  root.rect(31 + rippleShift, 40, 3, 1, '#ffffff');

  // Emerald jade flippers & small turtle tail underneath shell
  const limbs = new PixelBuffer();
  // Small curved tail on left
  limbs.tri(11, 34, 7, 35, 11, 37, jade);
  limbs.pset(9, 35, jadeHi);
  // Back-left flipper
  limbs.ellipse(15, 37 + stepL, 3.4, 2.0, jade);
  limbs.rect(13, 36 + stepL, 3, 1, jadeHi);
  // Mid-belly flipper
  limbs.ellipse(23, 37.5, 3.0, 1.8, jadeSh);
  // Front-right flipper (handCol ~32, handRow ~34)
  const flipperLift = f.isAction ? (f.isAlt ? -2 : -1) : 0;
  limbs.ellipse(32, 35.5 + stepR + flipperLift, 3.6, 2.2, jade);
  limbs.rect(30, 34 + stepR + flipperLift, 3, 1, jadeHi);
  limbs.addOutline(jadeOut);
  root.composite(limbs, 0, hoverBob);

  // Carved hexagonal golden dome shell
  const shell = new PixelBuffer();
  shell.ellipse(21, 27, 11.2, 10.0, gold);
  shell.ellipse(18, 23, 6.8, 5.5, goldHi);
  shell.ellipse(25, 30, 6.8, 5.2, goldSh);
  // Flatten lower rim into warm cream-gold plastron edge
  for (let py = 34; py < 39; py++) {
    for (let px = 9; px < 33; px++) {
      shell.pset(px, py, null);
    }
  }
  shell.ellipse(21, 34, 11.0, 2.3, '#fef3c7');
  shell.ellipse(21, 34.5, 9.6, 1.4, goldSh);
  shell.addOutline(shellOut);

  // Carved hexagonal scute lines & bevels on the golden dome
  // Central hexagon around (21, 25)
  shell.rect(18, 22, 6, 1, goldSh);
  shell.rect(18, 29, 6, 1, goldSh);
  shell.line(18, 22, 15, 25.5, goldSh, 1);
  shell.line(15, 25.5, 18, 29, goldSh, 1);
  shell.line(24, 22, 27, 25.5, goldSh, 1);
  shell.line(27, 25.5, 24, 29, goldSh, 1);
  // Radiating hex ridges
  shell.line(15, 25.5, 11, 27, goldSh, 1);
  shell.line(27, 25.5, 31, 27, goldSh, 1);
  shell.line(18, 29, 15, 32, goldSh, 1);
  shell.line(24, 29, 27, 32, goldSh, 1);
  shell.line(18, 22, 16, 19, goldSh, 1);
  shell.line(24, 22, 26, 19, goldSh, 1);
  // Gold bevel highlights inside scutes
  shell.rect(19, 23, 4, 1, goldHi);
  shell.pset(13, 25, goldHi);
  shell.pset(28, 24, goldHi);

  // Glowing cyan-jade rune gem mounted on shell top!
  const gem = new PixelBuffer();
  gem.circle(21, 15.5, 3.0, gold);
  gem.circle(21, 15.5, 2.2, rune);
  gem.pset(21, 14, runeHi);
  gem.pset(20, 15, '#ffffff');
  if (f.isAction) {
    gem.pset(21, 15, '#ffffff');
    gem.pset(22, 16, runeHi);
  }
  gem.addOutline(shellOut);
  shell.composite(gem, 0, 0);

  root.composite(shell, 0, hoverBob);

  // Wise & cute emerald jade turtle head extending front-right
  const head = new PixelBuffer();
  // Neck & head
  head.ellipse(32, 22.5, 5.8, 5.0, jade);
  head.ellipse(30.5, 20.5, 3.6, 3.0, jadeHi);
  head.ellipse(34, 25, 3.2, 2.4, jadeSh);
  // Tiny sacred golden crest horn/whisker on turtle brow
  head.tri(28, 18, 26, 15, 30, 17, goldHi);
  head.addOutline(jadeOut);

  // Wise expressive turtle eye + serene smile
  head.circle(32.5, 20.5, 1.7, '#0f172a');
  head.pset(32, 19, '#ffffff');
  head.pset(33, 21, runeHi);
  // Golden cheek scale & calm sage smile
  head.pset(29, 23, gold);
  head.line(32, 25, 36, 24, jadeOut, 1);

  root.composite(head, 0, headBob);

  // Action0/1: Glowing jade & cyan aura sparkles orbiting Thần Kim Quy!
  if (f.isAction) {
    const pal = { W: '#ffffff', Y: runeHi };
    if (f.isAlt) {
      root.stamp(6, 12, SPARKLE_4PT, pal);
      root.stamp(37, 10, SPARKLE_4PT, pal);
      root.pset(9, 26, jadeHi);
      root.pset(39, 29, rune);
    } else {
      root.stamp(7, 16, SPARKLE_4PT, pal);
      root.stamp(35, 12, SPARKLE_4PT, pal);
      root.pset(10, 22, runeHi);
      root.pset(40, 25, jadeHi);
    }
  }
};

/**
 * 5. Mèo Bóng Ma (`meo-bong-ma`)
 * Cute Pastel Spirit Ghost Cat with icy translucent-looking pixel body tapering
 * into a wavy floating ghost tail, pastel-violet cat ears, glowing cyan/violet star eyes,
 * and floating ectoplasm wisps on action.
 */
const drawMeoBongMa: CharacterRenderer = (root, f) => {
  const out = '#4338ca';
  const bodyTop = '#e0f2fe';
  const bodyMid = '#bae6fd';
  const bodyLow = '#a5b4fc';
  const ear = '#c4b5fd';
  const earHi = '#ddd6fe';
  const earIn = '#f5d0fe';
  const eyeGlow = '#22d3ee';
  const eyeCore = '#a5f3fc';
  const eyeDeep = '#4f46e5';

  // Gentle ethereal float across all frames, lifting higher on action
  const floatY = f.isAction ? (f.isAlt ? -2 : -1) : f.isAlt ? -1 : 0;
  const tailSway = f.isWalk ? f.stepShift : f.isAlt ? 1 : -1;

  // Soft ghostly ectoplasm floor shadow at feetRow ~40
  root.ellipse(24 + tailSway, 41, 6, 1.2, '#a5b4fc');

  const ghost = new PixelBuffer();

  // Pastel-violet cat ears
  const earTwitch = f.isAction && f.isAlt ? -1 : 0;
  ghost.tri(15.5, 15, 16.5, 8 + earTwitch, 20.5, 12.5, ear);
  ghost.tri(32.5, 15, 31.5, 8 + earTwitch, 27.5, 12.5, ear);

  // Seamless ghost head & tapering spirit cloak body
  ghost.ellipse(24, 18.5, 8.8, 7.0, bodyTop);
  ghost.ellipse(24, 27, 7.6, 7.5, bodyMid);
  // Translucent-looking pastel gradient toward lower cloak
  ghost.ellipse(21.5, 15.5, 5.5, 4.0, '#ffffff');
  ghost.ellipse(24, 30, 6.4, 4.5, bodyLow);

  // Tapered wavy floating ghost tail at bottom (y=34..39)
  ghost.tri(18, 32, 22, 39, 25, 34, bodyLow);
  ghost.tri(23, 33, 27 + tailSway, 40, 29, 32, bodyLow);
  ghost.tri(17, 30, 15 + tailSway, 36, 20, 34, bodyMid);
  ghost.tri(28, 30, 32 + tailSway, 36, 28, 34, bodyMid);

  // Cute tiny floating ghost paws (raised `"Boo!"` pose on action!)
  if (f.isAction) {
    ghost.ellipse(14.5, 24 + (f.isAlt ? -1 : 0), 2.0, 2.2, bodyTop);
    ghost.ellipse(33.5, 24 + (f.isAlt ? -1 : 0), 2.0, 2.2, bodyTop);
  } else {
    const pawShift = f.isWalk ? f.stepShift : 0;
    ghost.ellipse(17, 27 + pawShift, 1.8, 2.0, '#ffffff');
    ghost.ellipse(31, 27 - pawShift, 1.8, 2.0, bodyMid);
  }

  ghost.addOutline(out);

  // Recolor ears & inner ears cleanly inside outline
  ghost.tri(16.5, 14, 17, 9.5 + earTwitch, 20, 12.5, earHi);
  ghost.tri(31.5, 14, 31, 9.5 + earTwitch, 28, 12.5, ear);
  ghost.pset(18, 12 + earTwitch, earIn);
  ghost.pset(30, 12 + earTwitch, earIn);

  // Ethereal dither shimmer pixels near lower ghost wisps
  ghost.pset(19, 34, bodyTop);
  ghost.pset(24, 35, bodyMid);
  ghost.pset(28, 33, '#ffffff');

  // Glowing cyan/violet star eyes!
  for (const ex of [20, 28]) {
    ghost.circle(ex, 18, 2.1, eyeDeep);
    // 4-point cyan star sparkle inside each eye
    ghost.pset(ex, 18, '#ffffff');
    ghost.pset(ex - 1, 18, eyeGlow);
    ghost.pset(ex + 1, 18, eyeGlow);
    ghost.pset(ex, 17, eyeCore);
    ghost.pset(ex, 19, eyeCore);
  }

  // Soft pastel blush + tiny ghost cat nose & mouth
  ghost.rect(17, 20, 2, 1, earIn);
  ghost.rect(29, 20, 2, 1, earIn);
  ghost.rect(23, 19, 2, 1, ear);

  if (f.isAction) {
    // Playful `"Nya~Boo!"` happy open mouth
    ghost.ellipse(24, 21.5, 1.6, 1.3, '#818cf8');
    ghost.pset(24, 21, '#f5d0fe');
  } else {
    ghost.pset(22, 21, eyeDeep);
    ghost.pset(23, 22, eyeDeep);
    ghost.pset(24, 21, eyeDeep);
    ghost.pset(25, 22, eyeDeep);
    ghost.pset(26, 21, eyeDeep);
  }

  root.composite(ghost, 0, floatY);

  // Action0/1: Tiny floating ectoplasm wisps & sparkles swirling around!
  if (f.isAction) {
    const wisp = new PixelBuffer();
    const wyL = f.isAlt ? 14 : 17;
    const wyR = f.isAlt ? 18 : 15;
    // Left cyan ectoplasm orb + tail
    wisp.circle(9, wyL, 1.8, eyeGlow);
    wisp.pset(9, wyL, '#ffffff');
    wisp.pset(8, wyL + 2, bodyLow);
    wisp.pset(7, wyL + 3, ear);
    // Right violet-cyan ectoplasm orb + tail
    wisp.circle(39, wyR, 1.8, ear);
    wisp.pset(39, wyR, eyeCore);
    wisp.pset(40, wyR + 2, bodyLow);
    wisp.pset(41, wyR + 3, eyeGlow);
    wisp.addOutline(out);
    root.composite(wisp, 0, 0);

    root.stamp(f.isAlt ? 34 : 36, f.isAlt ? 8 : 10, SPARKLE_4PT, {
      W: '#ffffff',
      Y: '#67e8f9',
    });
  }
};

export const CHARACTER_RENDERERS_BATCH_2: Record<Batch2CharacterId, CharacterRenderer> = {
  'meo-popcat': drawMeoPopcat,
  'ech-uong-tra': drawEchUongTra,
  'gau-truc-tre': drawGauTrucTre,
  'kim-quy-than': drawKimQuyThan,
  'meo-bong-ma': drawMeoBongMa,
};
