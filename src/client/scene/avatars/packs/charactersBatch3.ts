import {
  CharacterAnchor,
  CharacterRenderer,
  MUSIC_NOTE_SINGLE,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

export type Batch3CharacterId =
  | 'chuot-hamster-khoc'
  | 'canh-cut-dab'
  | 'bach-tuoc-vui'
  | 'bach-ho-than';

export const CHARACTER_ANCHORS_BATCH_3: Record<Batch3CharacterId, CharacterAnchor> = {
  'chuot-hamster-khoc': {
    headTopRow: 9,
    eyeRow: 19,
    eyeCenterCol: 24,
    handCol: 24,
    handRow: 31,
    feetRow: 40,
  },
  'canh-cut-dab': {
    headTopRow: 9,
    eyeRow: 17,
    eyeCenterCol: 24,
    handCol: 35,
    handRow: 25,
    feetRow: 40,
  },
  'bach-tuoc-vui': {
    headTopRow: 9,
    eyeRow: 20,
    eyeCenterCol: 24,
    handCol: 34,
    handRow: 32,
    feetRow: 40,
  },
  'bach-ho-than': {
    headTopRow: 8,
    eyeRow: 17,
    eyeCenterCol: 24,
    handCol: 35,
    handRow: 30,
    feetRow: 40,
  },
};

/**
 * 1. Chuột Hamster Khóc (`chuot-hamster-khoc`)
 * Viral Sad Hamster meme in warm golden-cream fur, huge glossy pleading dark eyes
 * with white sparkle reflections, tiny pink bow on ear, nervously clasped paws,
 * and a tiny brown violin + floating music note on action0/1.
 */
const drawChuotHamsterKhoc: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const gold = '#fbbf24';
  const goldHi = '#fcd34d';
  const goldSh = '#f59e0b';
  const cream = '#fef3c7';
  const creamHi = '#fffbeb';
  const creamSh = '#fde68a';
  const bow = '#f472b6';
  const bowHi = '#fbcfe8';
  const bowSh = '#db2777';
  const earPink = '#fda4af';
  const wood = '#92400e';
  const woodHi = '#b45309';
  const woodSh = '#78350f';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;
  const shiverX = !f.isWalk && !f.isAction && f.isAlt ? 1 : 0;

  // Chubby hamster body + tiny stubby feet + clasped paws
  const body = new PixelBuffer();
  // Tiny puff tail tucked at bottom-left
  body.circle(15.5, 35.5, 2.0, cream);
  body.pset(15, 35, creamHi);

  // Stubby pink-cream feet at feetRow ~40
  body.ellipse(19.5, 39 + stepL, 2.5, 1.6, earPink);
  body.pset(19, 38 + stepL, creamHi);
  body.ellipse(28.5, 39 + stepR, 2.5, 1.6, earPink);
  body.pset(28, 38 + stepR, creamHi);

  // Pear-shaped chubby golden body + soft cream tummy
  body.ellipse(24, 32, 8.2, 6.8, gold);
  body.ellipse(21.5, 30, 4.8, 4.0, goldHi);
  body.ellipse(27.5, 33.5, 4.8, 4.2, goldSh);
  body.ellipse(24, 33.2, 5.4, 4.8, cream);
  body.ellipse(23, 32, 3.6, 3.4, creamHi);
  body.ellipse(25.5, 35.5, 3.8, 2.2, creamSh);

  if (f.isAction) {
    // Arms positioned to cradle and play the tiny sad violin
    const bowSlide = f.isAlt ? -1 : 1;
    body.ellipse(17, 30, 2.2, 2.5, gold);
    body.circle(19, 31, 1.7, cream);
    body.ellipse(30, 29 + bowSlide, 2.2, 2.4, goldSh);
    body.circle(28, 31 + bowSlide, 1.7, cream);
  } else {
    // Iconic nervous paws clasped tightly together in front of chest
    const armShift = f.isWalk ? f.stepShift : 0;
    body.ellipse(17.5, 30.5 + armShift, 2.2, 2.8, gold);
    body.ellipse(30.5, 30.5 - armShift, 2.2, 2.8, goldSh);
    body.circle(22 + shiverX, 31, 1.9, cream);
    body.circle(26 + shiverX, 31, 1.9, creamHi);
  }

  body.addOutline(out);
  // Subtle clasped paw crease
  if (!f.isAction) {
    body.line(23 + shiverX, 30, 23 + shiverX, 32, wood, 1);
    body.pset(25 + shiverX, 31, creamSh);
  }
  root.composite(body, 0, bodyBob);

  // Tiny brown violin on action0/1 (drawn over chest)
  if (f.isAction) {
    const violin = new PixelBuffer();
    const vy = f.isAlt ? 0 : 1;
    // Violin neck extending toward left cheek/shoulder
    violin.line(22, 28 + vy, 16, 25 + vy, woodSh, 2);
    // Violin figure-8 wooden body
    violin.ellipse(23.5, 29.5 + vy, 3.2, 2.5, wood);
    violin.ellipse(26.5, 31 + vy, 2.6, 2.2, wood);
    violin.pset(23, 28 + vy, woodHi);
    violin.pset(26, 30 + vy, woodHi);
    violin.addOutline(out);
    // Strings & chinrest
    violin.line(17, 25 + vy, 27, 31 + vy, '#fde68a', 1);
    violin.pset(26, 31 + vy, '#451a03');
    // Tiny violin bow sliding across strings
    const bowY = f.isAlt ? 28 : 30;
    violin.line(22, bowY + 3, 31, bowY - 4, '#fef3c7', 1);
    violin.pset(31, bowY - 4, woodSh);
    root.composite(violin, 0, bodyBob);
  }

  // Big round chubby Sad Hamster head
  const head = new PixelBuffer();
  const earWiggle = f.isAction && f.isAlt ? -1 : 0;
  // Round hamster ears
  head.circle(16, 12.5 + earWiggle, 2.8, gold);
  head.circle(32, 12.5 + earWiggle, 2.8, goldSh);

  // Head silhouette with extra-plump cream cheeks
  head.ellipse(24, 19.5, 9.6, 7.6, gold);
  head.ellipse(18.5, 22, 4.8, 3.6, cream);
  head.ellipse(29.5, 22, 4.8, 3.6, cream);
  head.ellipse(24, 22.5, 6.2, 3.6, cream);
  head.addOutline(out);

  // 3-tier fur shading inside head outline
  head.ellipse(22, 15, 5.8, 3.4, goldHi);
  head.ellipse(27.5, 16, 4.8, 3.2, goldSh);
  head.ellipse(24, 22.5, 5.0, 2.8, creamHi);
  head.ellipse(28.5, 23, 3.0, 2.0, creamSh);

  // Soft pink inner ears
  head.circle(16, 12.5 + earWiggle, 1.4, earPink);
  head.circle(32, 12.5 + earWiggle, 1.4, earPink);

  // Tiny pink bow (`#f472b6`) perched on the right ear!
  const bowBuf = new PixelBuffer();
  const bx = 31;
  const by = 10 + earWiggle;
  bowBuf.tri(bx, by, bx - 3, by - 2, bx - 3, by + 2, bow);
  bowBuf.tri(bx, by, bx + 3, by - 2, bx + 3, by + 2, bowSh);
  bowBuf.pset(bx - 2, by - 1, bowHi);
  bowBuf.pset(bx + 2, by - 1, bow);
  bowBuf.circle(bx, by, 1.1, bowHi);
  bowBuf.addOutline('#831843');
  head.composite(bowBuf, 0, 0);

  // HUGE glossy pleading dark eyes with white sparkle reflections!
  for (const ex of [19.5, 28.5]) {
    head.circle(ex, 18.8, 2.8, '#020617');
    head.pset(Math.round(ex - 1), 17, '#ffffff');
    head.pset(Math.round(ex), 17, '#ffffff');
    head.pset(Math.round(ex - 1), 18, '#ffffff');
    head.pset(Math.round(ex + 1), 20, '#ffffff');
    // Watery puppy-dog tear sheen along bottom rim
    head.pset(Math.round(ex - 1), 21, '#bae6fd');
    head.pset(Math.round(ex), 21, '#93c5fd');
  }

  // Sad upturned pleading eyebrows
  head.line(17, 15, 20, 14, woodSh, 1);
  head.line(28, 14, 31, 15, woodSh, 1);

  // Rosy blush + tiny pink nose + tiny sad quivering mouth
  head.rect(16, 22, 2, 1, earPink);
  head.rect(30, 22, 2, 1, earPink);
  head.rect(23, 20, 2, 1, earPink);
  head.pset(23, 22, out);
  head.pset(24, 21, out);
  head.pset(25, 22, out);

  root.composite(head, 0, headBob);

  // Action0/1: Floating MUSIC_NOTE_SINGLE & sad violin vibes
  if (f.isAction) {
    const noteY = f.isAlt ? 7 : 9;
    root.stamp(37, noteY, MUSIC_NOTE_SINGLE, {
      K: '#451a03',
      C: '#f472b6',
    });
    root.stamp(f.isAlt ? 5 : 6, f.isAlt ? 11 : 13, SPARKLE_4PT, {
      W: '#ffffff',
      Y: '#fde68a',
    });
  }
};

/**
 * 2. Chim Cánh Cụt Dab (`canh-cut-dab`)
 * Cool Chibi Penguin with navy-slate back, snowy white belly, orange beak & webbed feet,
 * cozy red/cyan winter scarf, and an unmistakable diagonal DAB pose with ice sparkles on action0/1!
 */
const drawCanhCutDab: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const navy = '#1e293b';
  const navyHi = '#334155';
  const navySh = '#020617';
  const snow = '#f8fafc';
  const snowHi = '#ffffff';
  const snowSh = '#cbd5e1';
  const orange = '#f97316';
  const orangeHi = '#fb923c';
  const orangeSh = '#ea580c';
  const scarfRed = '#ef4444';
  const scarfRedHi = '#fca5a5';
  const scarfRedSh = '#b91c1c';
  const scarfCyan = '#06b6d4';
  const scarfCyanHi = '#67e8f9';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? 0 : 1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Penguin body + webbed feet + idle/walk wings
  const body = new PixelBuffer();

  // Bright orange webbed feet at feetRow ~40
  body.ellipse(19, 39.5 + stepL, 3.1, 1.7, orange);
  body.rect(17, 39 + stepL, 3, 1, orangeHi);
  body.pset(21, 40 + stepL, orangeSh);
  body.ellipse(29, 39.5 + stepR, 3.1, 1.7, orange);
  body.rect(27, 39 + stepR, 3, 1, orangeHi);
  body.pset(31, 40 + stepR, orangeSh);

  // Plump navy-slate penguin torso
  body.ellipse(24, 31.5, 8.2, 7.2, navy);
  body.ellipse(20.5, 29, 4.5, 4.5, navyHi);
  body.ellipse(28, 34, 4.5, 4.0, navySh);

  // Snowy white belly patch
  body.ellipse(24, 32.8, 5.6, 5.4, snow);
  body.ellipse(22.5, 31, 3.5, 3.6, snowHi);
  body.ellipse(26, 35.5, 3.6, 2.2, snowSh);

  // Idle/walk side flippers (dab wings drawn over head/torso on action)
  if (!f.isAction) {
    const wingSwing = f.isWalk ? f.stepShift : 0;
    body.ellipse(15, 30 + wingSwing, 2.1, 4.0, navy);
    body.ellipse(15, 29 + wingSwing, 1.2, 2.5, navyHi);
    body.ellipse(33, 30 - wingSwing, 2.1, 4.0, navy);
    body.ellipse(33, 29 - wingSwing, 1.2, 2.5, navyHi);
  }

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Cozy red & cyan striped winter scarf around neck
  const scarf = new PixelBuffer();
  const tailWave = f.isAction ? (f.isAlt ? -1 : 1) : f.isAlt ? 1 : 0;
  if (f.isAction) {
    // Scarf tail whips backward to the left during the energetic dab!
    scarf.line(17, 25, 10, 23 + tailWave, scarfRed, 3);
    scarf.pset(13, 24 + tailWave, scarfCyan);
    scarf.pset(10, 23 + tailWave, scarfCyanHi);
  } else {
    // Cozy hanging scarf end in front
    scarf.rect(18, 25, 3, 6 + tailWave, scarfRed);
    scarf.rect(18, 27, 3, 1, scarfCyan);
    scarf.rect(18, 29, 3, 1, scarfRedSh);
    scarf.pset(18, 25, scarfRedHi);
  }
  scarf.ellipse(24, 24.5, 8.2, 2.1, scarfRed);
  scarf.rect(20, 23, 2, 3, scarfCyan);
  scarf.rect(26, 23, 2, 3, scarfCyanHi);
  scarf.rect(22, 23, 4, 1, scarfRedHi);
  scarf.addOutline(out);
  root.composite(scarf, 0, bodyBob);

  // Round Chibi Penguin Head (tilted down-left into the dab crook on action!)
  const head = new PixelBuffer();
  const hx = f.isAction ? 22 : 24;
  const hy = f.isAction ? 18 : 17.5;
  head.ellipse(hx, hy, 8.6, 7.2, navy);
  head.ellipse(hx - 2.5, hy - 2.5, 5.0, 3.8, navyHi);
  head.addOutline(out);

  // Iconic M-shaped snowy white penguin face mask
  head.ellipse(hx - 3, hy + 1, 3.6, 3.8, snow);
  head.ellipse(hx + 3, hy + 1, 3.6, 3.8, snow);
  head.ellipse(hx, hy + 2.5, 5.8, 3.2, snowHi);
  head.rect(hx - 4, hy + 4, 8, 1, snowSh);

  // Cool confident eyes
  if (f.isAction) {
    // Fierce cool squinting eyes peeking over the dabbing wing
    head.line(hx - 5, hy - 1, hx - 2, hy, out, 1);
    head.line(hx + 2, hy, hx + 5, hy - 1, out, 1);
  } else {
    for (const ex of [hx - 3.5, hx + 3.5]) {
      head.circle(ex, hy - 0.5, 1.7, '#020617');
      head.pset(Math.round(ex - 0.5), hy - 1.5, '#ffffff');
      head.pset(Math.round(ex + 0.5), hy, '#94a3b8');
    }
  }

  // Crisp orange triangular beak
  head.tri(hx - 2, hy + 1.5, hx + 2, hy + 1.5, hx, hy + 3.8, orange);
  head.pset(hx, hy + 2, orangeHi);
  head.pset(hx, hy + 3, orangeSh);
  // Subtle blush cheeks
  head.pset(hx - 6, hy + 2, '#fda4af');
  head.pset(hx + 6, hy + 2, '#fda4af');

  root.composite(head, 0, headBob);

  // Action0/1: Unmistakable diagonal DAB pose with extended wing & ice SPARKLE_4PT!
  if (f.isAction) {
    const dabWings = new PixelBuffer();
    const dabLift = f.isAlt ? -1 : 0;

    // Back wing shooting straight UP-RIGHT into a crisp diagonal dab!
    dabWings.tri(28, 25, 31, 27, 42, 13 + dabLift, navy);
    dabWings.line(30, 25, 41, 14 + dabLift, navyHi, 2);

    // Front wing bending diagonally across the lower face in the iconic dab crook!
    dabWings.line(15, 27, 25, 20 + dabLift, navy, 4);
    dabWings.line(16, 26, 25, 20 + dabLift, navyHi, 2);

    dabWings.addOutline(out);
    root.composite(dabWings, 0, bodyBob);

    // Ice sparkles around the dab wingtip & lower left
    const icePal = { W: '#ffffff', Y: '#67e8f9' };
    root.stamp(39, f.isAlt ? 6 : 8, SPARKLE_4PT, icePal);
    root.stamp(6, f.isAlt ? 14 : 16, SPARKLE_4PT, icePal);
    root.pset(35, 11, '#bae6fd');
    root.pset(11, 29, '#67e8f9');
  }
};

/**
 * 3. Bạch Tuộc Vui (`bach-tuoc-vui`)
 * Cute Coral-Pink Dumbo Octopus with squishy round dome head, floppy ear-fins,
 * big cheerful eyes, 5 stubby curling tentacles at feetRow ~40, and floating cyan bubbles on action0/1!
 */
const drawBachTuocVui: CharacterRenderer = (root, f) => {
  const out = '#881337';
  const coral = '#fb7185';
  const coralHi = '#fda4af';
  const coralSh = '#e11d48';
  const belly = '#ffe4e6';
  const cheek = '#fecdd3';

  const bodyBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const finFlap = f.isAction ? (f.isAlt ? -2 : 1) : f.isAlt ? -1 : 0;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  const octo = new PixelBuffer();

  // 5 stubby curling tentacles along the bottom (feetRow ~40)
  // 1. Far-left tentacle curling outward
  octo.line(16, 29, 11, 35 + stepL, coral, 3);
  octo.circle(10.5, 37.5 + stepL, 1.8, coralHi);
  // 2. Mid-left tentacle
  octo.line(20, 30, 17, 38 + stepR, coral, 3);
  octo.circle(16.5, 39.5 + stepR, 1.8, coral);
  // 3. Center tentacle
  octo.line(24, 30, 24, 38 + stepL, coralSh, 3);
  octo.circle(24.5, 39.5 + stepL, 1.8, coral);
  // 4. Mid-right tentacle
  octo.line(28, 30, 31, 38 + stepR, coral, 3);
  octo.circle(31.5, 39.5 + stepR, 1.8, coralSh);
  // 5. Far-right tentacle (waves cheerfully upward on action0/1!)
  if (f.isAction) {
    const waveY = f.isAlt ? -2 : 0;
    octo.line(32, 29, 37, 31 + waveY, coral, 3);
    octo.circle(38, 30 + waveY, 1.8, coralHi);
  } else {
    octo.line(32, 29, 37, 35 + stepL, coralSh, 3);
    octo.circle(37.5, 37.5 + stepL, 1.8, coral);
  }

  // Floppy Dumbo Octopus ear-fins on upper sides of dome
  octo.ellipse(13, 16 + finFlap * 0.5, 4.2, 2.3, coral);
  octo.tri(14, 15, 8.5, 13 + finFlap, 10.5, 18 + finFlap, coralHi);
  octo.ellipse(35, 16 + finFlap * 0.5, 4.2, 2.3, coralSh);
  octo.tri(34, 15, 39.5, 13 + finFlap, 37.5, 18 + finFlap, coral);

  // Squishy round coral-pink dome head
  octo.ellipse(24, 20.5, 10.2, 9.2, coral);
  octo.ellipse(24, 28, 8.4, 3.8, coralSh);

  octo.addOutline(out);

  // 3-tier glossy dome shading + squishy shine highlights
  octo.ellipse(21, 16, 6.2, 4.8, coralHi);
  octo.ellipse(28, 25, 5.5, 3.6, coralSh);
  octo.rect(18, 13, 2, 2, '#ffffff');
  octo.pset(20, 12, '#ffffff');
  octo.pset(17, 15, belly);

  // Suction cup dots along underside of curled tentacles
  octo.pset(11, 37 + stepL, belly);
  octo.pset(17, 39 + stepR, belly);
  octo.pset(24, 39 + stepL, belly);
  octo.pset(31, 39 + stepR, belly);
  if (f.isAction) {
    octo.pset(37, 30 + (f.isAlt ? -2 : 0), belly);
  } else {
    octo.pset(37, 37 + stepL, belly);
  }

  // Big cheerful sparkling eyes
  for (const ex of [19.5, 28.5]) {
    octo.circle(ex, 20.5, 2.2, '#0f172a');
    octo.pset(Math.round(ex - 1), 19, '#ffffff');
    octo.pset(Math.round(ex), 19, '#ffffff');
    octo.pset(Math.round(ex + 1), 21, '#fda4af');
  }

  // Rosy Dumbo cheeks
  octo.rect(15, 23, 3, 1, cheek);
  octo.rect(30, 23, 3, 1, cheek);

  // Cheerful smile (excited bubble-blowing 'O' mouth on action0/1!)
  if (f.isAction) {
    octo.ellipse(24, 24, 1.8, 1.6, '#881337');
    octo.circle(24, 24, 1.0, '#fda4af');
  } else {
    octo.pset(22, 23, out);
    octo.pset(23, 24, out);
    octo.pset(24, 24, out);
    octo.pset(25, 24, out);
    octo.pset(26, 23, out);
  }

  root.composite(octo, 0, bodyBob);

  // Action0/1: Floating cyan bubbles rising around the happy Dumbo Octopus!
  if (f.isAction) {
    const bubbles = new PixelBuffer();
    const bShift = f.isAlt ? -2 : 0;

    // Bubble 1 (right-mid)
    bubbles.circle(36, 17 + bShift, 2.3, '#67e8f9');
    // Bubble 2 (upper-right)
    bubbles.circle(40, 10 - bShift, 1.8, '#a5f3fc');
    // Bubble 3 (upper-left)
    bubbles.circle(9, 13 + bShift, 2.0, '#67e8f9');

    bubbles.addOutline('#0284c7');

    // Glossy white bubble highlights inside
    bubbles.pset(35, 16 + bShift, '#ffffff');
    bubbles.pset(39, 9 - bShift, '#ffffff');
    bubbles.pset(8, 12 + bShift, '#ffffff');

    root.composite(bubbles, 0, 0);
  }
};

/**
 * 4. Bạch Hổ Thần (`bach-ho-than`)
 * Sacred White Tiger (Bạch Hổ) in snow-white fur, bold dark tiger stripes on forehead & flanks,
 * glowing ice-blue eyes & cyan chest crest, spiked white-striped tail,
 * and a leaping tiger slash + cyan lightning SPARKLE_4PT on action0/1!
 */
const drawBachHoThan: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const fur = '#f8fafc';
  const furHi = '#ffffff';
  const furSh = '#cbd5e1';
  const stripe = '#0f172a';
  const stripeMid = '#334155';
  const ice = '#38bdf8';
  const iceHi = '#bae6fd';
  const iceDeep = '#0284c7';

  // Leaping pounce lift on action0/1!
  const bodyBob = f.isAction ? (f.isAlt ? -3 : -2) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -3 : -2) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Spiked white-striped tail curling up behind left flank
  const tail = new PixelBuffer();
  const tailWag = f.isAction ? (f.isAlt ? -2 : 1) : f.isAlt ? -1 : 0;
  tail.line(17, 34, 11, 29 + tailWag, fur, 3);
  tail.line(11, 29 + tailWag, 9, 23 + tailWag, fur, 3);
  // Spiked tail tip
  tail.tri(8, 24 + tailWag, 10, 19 + tailWag, 12, 24 + tailWag, furHi);
  tail.addOutline(out);
  // Bold black tiger rings along the white tail
  tail.rect(13, 30 + Math.round(tailWag * 0.5), 2, 2, stripe);
  tail.rect(10, 26 + tailWag, 3, 2, stripe);
  tail.pset(9, 22 + tailWag, stripeMid);
  root.composite(tail, 0, bodyBob);

  // Sacred White Tiger body + paws + cyan chest crest
  const body = new PixelBuffer();
  // Sturdy tiger hind paws at feetRow ~40 (tucked slightly during leap)
  const hindOffset = f.isAction ? -1 : 0;
  body.ellipse(19, 39 + stepL + hindOffset, 2.7, 1.7, fur);
  body.ellipse(29, 39 + stepR + hindOffset, 2.7, 1.7, furSh);

  // Muscular chibi tiger torso
  body.ellipse(24, 31.5, 7.8, 6.8, fur);
  body.ellipse(21.5, 29.5, 4.6, 4.0, furHi);
  body.ellipse(27.5, 34, 4.6, 3.8, furSh);

  // Fluffy chest ruff
  body.tri(20, 26, 28, 26, 24, 32, furHi);

  // Tiger forepaws (leaping tiger slash pose on action!)
  if (f.isAction) {
    // Left paw braced back, right paw slashing boldly forward-up!
    body.ellipse(14.5, 28, 2.4, 2.2, fur);
    body.line(29, 28, 36, 24 + (f.isAlt ? -1 : 0), fur, 3);
    body.circle(36.5, 24 + (f.isAlt ? -1 : 0), 2.3, furHi);
  } else {
    const armSwing = f.isWalk ? f.stepShift : 0;
    body.ellipse(15.5, 30 + armSwing, 2.2, 3.2, fur);
    body.ellipse(32.5, 30 - armSwing, 2.2, 3.2, furSh);
  }

  body.addOutline(out);

  // Bold flank & arm tiger stripes
  body.rect(17, 29, 2, 1, stripe);
  body.rect(17, 32, 3, 1, stripe);
  body.rect(29, 29, 2, 1, stripe);
  body.rect(28, 32, 3, 1, stripe);
  if (!f.isAction) {
    const armSwing = f.isWalk ? f.stepShift : 0;
    body.pset(15, 29 + armSwing, stripe);
    body.pset(32, 29 - armSwing, stripe);
  } else {
    body.pset(33, 25, stripe);
  }

  // Toe claw dividers on paws
  body.pset(18, 40 + stepL + hindOffset, stripeMid);
  body.pset(20, 40 + stepL + hindOffset, stripeMid);
  body.pset(28, 40 + stepR + hindOffset, stripeMid);
  body.pset(30, 40 + stepR + hindOffset, stripeMid);

  // Glowing cyan chest crest diamond!
  body.pset(24, 27, iceDeep);
  body.pset(23, 28, iceDeep);
  body.pset(25, 28, iceDeep);
  body.pset(24, 29, iceDeep);
  body.pset(24, 28, '#ffffff');
  body.pset(24, 27, ice);
  body.pset(23, 28, iceHi);
  body.pset(25, 28, ice);

  root.composite(body, 0, bodyBob);

  // Noble Sacred White Tiger Head with spiky cheek ruffs
  const head = new PixelBuffer();
  const earTwitch = f.isAction && f.isAlt ? -1 : 0;

  // Rounded-pointed tiger ears
  head.tri(14.5, 14, 15.5, 8 + earTwitch, 20, 11.5, fur);
  head.tri(33.5, 14, 32.5, 8 + earTwitch, 28, 11.5, fur);

  // Head + spiky cheek ruffs for fierce tiger silhouette
  head.ellipse(24, 17.8, 9.2, 7.0, fur);
  head.tri(15, 16, 11.5, 19.5, 16, 21.5, fur);
  head.tri(33, 16, 36.5, 19.5, 32, 21.5, fur);

  head.addOutline(out);

  // 3-tier white fur shading
  head.ellipse(22, 15, 5.5, 3.6, furHi);
  head.ellipse(27, 21, 5.2, 3.0, furSh);
  head.ellipse(24, 20.5, 4.2, 2.5, furHi);

  // Ear inner ice-tint & dark outer rim stripe
  head.pset(16, 10 + earTwitch, stripe);
  head.pset(32, 10 + earTwitch, stripe);
  head.pset(17, 11 + earTwitch, iceHi);
  head.pset(31, 11 + earTwitch, iceHi);

  // Bold sacred forehead stripes (classic royal 王 mark!)
  head.rect(21, 11, 6, 1, stripe);
  head.rect(22, 13, 4, 1, stripe);
  head.rect(21, 15, 6, 1, stripe);
  head.rect(23, 11, 2, 5, stripe);

  // Cheek tiger stripes
  head.rect(14, 18, 2, 1, stripe);
  head.rect(14, 20, 3, 1, stripe);
  head.rect(32, 18, 2, 1, stripe);
  head.rect(31, 20, 3, 1, stripe);

  // Glowing ice-blue eyes!
  for (const ex of [19.5, 28.5]) {
    head.ellipse(ex, 17, 2.1, 1.7, out);
    head.ellipse(ex, 17, 1.5, 1.2, ice);
    head.pset(Math.round(ex), 17, iceHi);
    head.pset(Math.round(ex - 0.5), 16.5, '#ffffff');
  }

  // Tiger nose & fierce expression
  head.rect(23, 19, 2, 1, stripeMid);
  if (f.isAction) {
    // Roaring tiger mouth with tiny white fangs!
    head.rect(22, 21, 4, 2, '#991b1b');
    head.pset(22, 21, '#ffffff');
    head.pset(25, 21, '#ffffff');
  } else {
    head.pset(22, 21, out);
    head.pset(23, 21, out);
    head.pset(24, 20, out);
    head.pset(25, 21, out);
    head.pset(26, 21, out);
  }

  root.composite(head, 0, headBob);

  // Action0/1: Leaping cyan lightning claw slash & SPARKLE_4PT!
  if (f.isAction) {
    const slash = new PixelBuffer();
    const sy = f.isAlt ? -2 : 0;
    // Three glowing curved tiger claw-slash streaks on the right
    slash.line(35, 19 + sy, 42, 25 + sy, iceDeep, 1);
    slash.line(35, 20 + sy, 41, 25 + sy, ice, 1);
    slash.line(36, 22 + sy, 43, 28 + sy, ice, 1);
    slash.line(37, 23 + sy, 42, 27 + sy, '#ffffff', 1);
    slash.line(35, 25 + sy, 41, 31 + sy, iceDeep, 1);
    slash.line(36, 26 + sy, 40, 30 + sy, iceHi, 1);
    root.composite(slash, 0, 0);

    const boltPal = { W: '#ffffff', Y: ice };
    root.stamp(f.isAlt ? 5 : 6, f.isAlt ? 9 : 11, SPARKLE_4PT, boltPal);
    root.stamp(f.isAlt ? 38 : 37, f.isAlt ? 8 : 10, SPARKLE_4PT, boltPal);
  }
};

export const CHARACTER_RENDERERS_BATCH_3: Record<Batch3CharacterId, CharacterRenderer> = {
  'chuot-hamster-khoc': drawChuotHamsterKhoc,
  'canh-cut-dab': drawCanhCutDab,
  'bach-tuoc-vui': drawBachTuocVui,
  'bach-ho-than': drawBachHoThan,
};
