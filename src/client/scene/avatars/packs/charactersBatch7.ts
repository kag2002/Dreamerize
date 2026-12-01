import {
  CharacterAnchor,
  CharacterRenderer,
  MUSIC_NOTE_DOUBLE,
  MUSIC_NOTE_SINGLE,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

export type Batch7CharacterId =
  | 'corgi-lac-mong'
  | 'bo-sua-nhay'
  | 'soc-het-to'
  | 'gau-truc-do'
  | 'meo-ban-phim';

export const CHARACTER_ANCHORS_BATCH_7: Record<Batch7CharacterId, CharacterAnchor> = {
  'corgi-lac-mong': {
    headTopRow: 8,
    eyeRow: 17,
    eyeCenterCol: 26,
    handCol: 34,
    handRow: 28,
    feetRow: 40,
  },
  'bo-sua-nhay': {
    headTopRow: 7,
    eyeRow: 16,
    eyeCenterCol: 24,
    handCol: 35,
    handRow: 27,
    feetRow: 40,
  },
  'soc-het-to': {
    headTopRow: 7,
    eyeRow: 14,
    eyeCenterCol: 24,
    handCol: 31,
    handRow: 29,
    feetRow: 40,
  },
  'gau-truc-do': {
    headTopRow: 8,
    eyeRow: 16,
    eyeCenterCol: 24,
    handCol: 37,
    handRow: 13,
    feetRow: 40,
  },
  'meo-ban-phim': {
    headTopRow: 7,
    eyeRow: 16,
    eyeCenterCol: 24,
    handCol: 31,
    handRow: 32,
    feetRow: 40,
  },
};

function drawPixelHeart(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  color: string,
  hi: string,
  outline: string
): void {
  const heart = new PixelBuffer(9, 8);
  heart.stamp(
    1,
    1,
    [
      '.RR.RR.',
      'RHRRRHR',
      'RRRRRRR',
      'RRRRRRR',
      '.RRRRR.',
      '..RRR..',
      '...R...',
    ],
    { R: color, H: hi }
  );
  heart.addOutline(outline);
  buf.composite(heart, ox, oy);
}

/**
 * 1. Corgi Lắc Mông (`corgi-lac-mong`)
 * Chibi Pembroke Welsh Corgi looking cheerfully back over shoulder with big pointy
 * fox-ears, fluffy cream collar bib, stubby paws, and an iconic toasted-caramel &
 * cream heart-shaped booty (`X` mark + fluffy tail nub) that wiggles & twerks with
 * floating pixel hearts on action0/1!
 */
const drawCorgiLacMong: CharacterRenderer = (root, f) => {
  const out = '#291d14';
  const coatHi = '#fcd34d';
  const coat = '#f59e0b';
  const coatSh = '#d97706';
  const cream = '#fefce8';
  const creamSh = '#fde68a';
  const earPink = '#fda4af';
  const heart = '#f43f5e';
  const heartHi = '#fda4af';
  const white = '#ffffff';

  const buttX = f.isAction
    ? f.isAlt
      ? 2
      : -2
    : f.isWalk
      ? f.stepShift
      : f.isAlt
        ? 1
        : 0;
  const buttY = f.isAction ? (f.isAlt ? -2 : 1) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : f.isAction && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : f.isAction && f.isAlt ? -1 : 0;

  // 1) Upper shoulder & fluffy cream collar bib connecting head to booty
  const torso = new PixelBuffer();
  torso.ellipse(24, 24, 7.2, 5.2, coat);
  torso.ellipse(22, 22.5, 4.5, 3.0, coatHi);
  torso.ellipse(27, 25.5, 4.0, 2.8, coatSh);
  // Fluffy white collar bib peeking around front-right shoulder
  torso.ellipse(29.5, 24.8, 3.2, 3.2, cream);
  torso.ellipse(30.5, 26.2, 2.2, 1.8, creamSh);
  torso.addOutline(out);
  root.composite(torso, 0, Math.round(buttY * 0.5));

  // 2) Stubby legs & plump loaf-of-bread booty (foreground wiggle!)
  const booty = new PixelBuffer();
  // Stubby hind paws grounded at feetRow ~40
  booty.ellipse(18.5, 39.0 + stepL, 2.5, 1.8, coat);
  booty.ellipse(18.5, 39.8 + stepL, 2.2, 1.0, cream);
  booty.ellipse(27.5, 39.0 + stepR, 2.5, 1.8, coatSh);
  booty.ellipse(27.5, 39.8 + stepR, 2.2, 1.0, cream);

  // Iconic twin-lobed loaf-of-bread Corgi booty
  booty.ellipse(20.0, 32.0, 5.8, 5.6, coat);
  booty.ellipse(26.0, 32.0, 5.8, 5.6, coat);
  booty.ellipse(19.0, 29.5, 3.8, 2.8, coatHi);
  booty.ellipse(27.5, 34.0, 4.2, 3.4, coatSh);

  // Heart-shaped peach/cream inner booty cheeks
  booty.ellipse(20.5, 33.4, 3.2, 3.4, cream);
  booty.ellipse(25.5, 33.4, 3.2, 3.4, cream);
  booty.ellipse(25.8, 35.0, 2.4, 1.8, creamSh);

  // Fluffy cream Corgi tail nub perched above the cheeks
  booty.ellipse(23.0, 27.6, 2.6, 2.0, cream);
  booty.pset(22, 27, white);

  booty.addOutline(out);

  // Crisp Corgi booty crease & iconic 'X' mark
  booty.pset(23, 30, coatSh);
  booty.pset(22, 31, out);
  booty.pset(24, 31, out);
  booty.pset(23, 32, out);
  booty.pset(22, 33, out);
  booty.pset(24, 33, out);
  booty.line(23, 34, 23, 37, coatSh, 1);

  // Tiny pink paw pads peeking when a foot lifts
  if (stepL < 0) booty.pset(18, 39, earPink);
  if (stepR < 0) booty.pset(27, 39, earPink);

  root.composite(booty, buttX, buttY);

  // 3) Happy Corgi head looking back over right shoulder (`eyeCenterCol: 26`)
  const head = new PixelBuffer();
  const earTwitch = f.isAction ? (f.isAlt ? -1 : 1) : f.isAlt ? -1 : 0;

  // Big pointy triangular Corgi fox-ears
  head.tri(17.5, 16, 17.5, 8 + earTwitch, 23.0, 12.8, coat);
  head.tri(34.5, 16, 35.5, 8 - earTwitch, 29.0, 12.8, coat);
  // Head dome + plump fluffy cheeks
  head.ellipse(26.0, 17.6, 8.8, 6.2, coat);
  head.ellipse(23.5, 15.0, 4.8, 2.8, coatHi);
  head.ellipse(30.0, 19.6, 4.2, 2.8, coatSh);

  head.addOutline(out);

  // Pink inner ears
  head.tri(18.8, 14.5, 18.8, 10 + earTwitch, 21.8, 13.0, earPink);
  head.tri(33.2, 14.5, 34.0, 10 - earTwitch, 30.2, 13.0, earPink);

  // Iconic Corgi cream forehead blaze & lower muzzle/cheeks
  head.tri(25.0, 14.2, 26.5, 14.2, 26.0, 18.0, cream);
  head.ellipse(26.2, 20.0, 5.6, 3.0, cream);
  head.ellipse(29.8, 20.5, 2.2, 1.8, creamSh);

  // Rosy cheek blush
  head.pset(21, 19, earPink);
  head.pset(22, 19, earPink);
  head.pset(31, 19, earPink);
  head.pset(32, 19, earPink);

  // Happy squinty `^ ^` eyes looking back cheerfully
  head.pset(22, 17, out);
  head.pset(23, 16, out);
  head.pset(24, 17, out);
  head.pset(28, 17, out);
  head.pset(29, 16, out);
  head.pset(30, 17, out);

  // Cute shiny dark nose & happy smile / blep tongue on action
  head.rect(26, 18, 2, 2, out);
  head.pset(26, 18, white);
  head.pset(25, 20, out);
  head.pset(28, 20, out);
  if (f.isAction) {
    head.rect(26, 20, 2, 2, heart);
    head.pset(26, 20, earPink);
  } else {
    head.pset(26, 21, out);
    head.pset(27, 21, out);
  }

  root.composite(head, Math.round(buttX * 0.3), headBob);

  // 4) Action0/1: Rapid twerk wiggle arcs & floating pink pixel hearts!
  if (f.isAction) {
    // Hip wiggle motion lines
    const wy = 32 + buttY;
    root.line(9 + buttX, wy - 2, 11 + buttX, wy + 2, coatHi, 1);
    root.line(37 + buttX, wy - 2, 35 + buttX, wy + 2, coatHi, 1);

    // Floating pink pixel hearts
    const hyA = f.isAlt ? 16 : 19;
    const hyB = f.isAlt ? 24 : 21;
    drawPixelHeart(root, 4, hyA, heart, heartHi, out);
    drawPixelHeart(root, 36, hyB, heart, heartHi, out);
    root.pset(8, hyA - 3, white);
    root.pset(39, hyB - 3, heartHi);
  }
};

/**
 * 2. Bò Sữa Nhảy (`bo-sua-nhay`)
 * Dancing Polish Cow: glossy black-and-white spotted chibi cow with stubby cream
 * horns, cool teal/magenta DJ headphones, wide pink snout muzzle, side-to-side
 * grooving hooves, and spinning disco arms + music notes on action0/1!
 */
const drawBoSuaNhay: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const white = '#f8fafc';
  const whiteHi = '#ffffff';
  const whiteSh = '#cbd5e1';
  const spot = '#0f172a';
  const spotHi = '#334155';
  const snout = '#fda4af';
  const snoutHi = '#fecdd3';
  const snoutSh = '#fb7185';
  const horn = '#fde68a';
  const hornSh = '#d97706';
  const cyan = '#22d3ee';
  const teal = '#14b8a6';
  const mag = '#ec4899';
  const magHi = '#f472b6';

  const hipX = f.isAction
    ? f.isAlt
      ? 2
      : -2
    : f.isWalk
      ? f.stepShift
      : f.isAlt
        ? 1
        : 0;
  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : f.isAction && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : f.isAction && f.isAlt ? -1 : 0;

  // 1) Cute cow tail swishing behind right flank
  const tail = new PixelBuffer();
  const tailSwing = f.isAlt ? 1 : -1;
  tail.line(31, 33, 35, 31 + tailSwing, whiteSh, 1);
  tail.ellipse(36, 31 + tailSwing, 1.5, 1.5, spot);
  tail.addOutline(out);
  root.composite(tail, hipX, bodyBob);

  // 2) Plump spotted cow body + grooving hooves + disco arms
  const body = new PixelBuffer();

  // Hooves grounded at feetRow ~40
  body.rect(18, 36 + stepL, 4, 4, white);
  body.rect(18, 39 + stepL, 4, 2, spot);
  body.rect(26, 36 + stepR, 4, 4, whiteSh);
  body.rect(26, 39 + stepR, 4, 2, spot);

  // Rounded chubby cow torso
  body.ellipse(24, 30.5, 8.2, 6.8, white);
  body.ellipse(21.5, 28.0, 4.4, 3.2, whiteHi);
  body.ellipse(28.0, 33.0, 4.4, 3.4, whiteSh);

  // Asymmetrical iconic black cow spots on torso
  body.ellipse(19.5, 29.0, 3.0, 2.8, spot);
  body.ellipse(27.5, 32.5, 2.8, 2.2, spot);
  body.pset(19, 28, spotHi);
  body.pset(27, 32, spotHi);

  // Grooving arms
  if (f.isAction) {
    if (f.isAlt) {
      // Disco arm UP-RIGHT, left hand on hip
      body.line(30, 28, 36, 21, white, 3);
      body.circle(36.5, 20.5, 1.8, spot);
      body.line(17, 29, 13, 32, white, 3);
      body.circle(13, 32.5, 1.8, spot);
    } else {
      // Disco arm UP-LEFT, right hand out
      body.line(18, 28, 12, 21, white, 3);
      body.circle(11.5, 20.5, 1.8, spot);
      body.line(31, 29, 35, 32, white, 3);
      body.circle(35, 32.5, 1.8, spot);
    }
  } else {
    const sway = f.isWalk ? f.stepShift : f.isAlt ? 1 : -1;
    body.line(17, 28, 13, 31 + sway, white, 3);
    body.circle(13, 31.5 + sway, 1.6, spot);
    body.line(31, 28, 35, 31 - sway, whiteSh, 3);
    body.circle(35, 31.5 - sway, 1.6, spot);
  }

  body.addOutline(out);
  root.composite(body, hipX, bodyBob);

  // 3) Cow head with horns, asymmetrical spot, DJ headphones & wide pink muzzle
  const head = new PixelBuffer();
  const hx = Math.round(hipX * 0.5);

  // Stubby golden-cream horns
  head.tri(17.5, 11.5, 16.0, 7.0, 20.2, 10.5, horn);
  head.tri(30.5, 11.5, 32.0, 7.0, 27.8, 10.5, horn);
  head.pset(17, 9, hornSh);
  head.pset(31, 9, hornSh);

  // Floppy cow ears sticking out
  head.ellipse(13.5, 14.5, 2.8, 1.7, white);
  head.ellipse(34.5, 14.5, 2.8, 1.7, spot);

  // Main chibi cow cranium
  head.ellipse(24, 15.8, 8.6, 6.2, white);
  head.ellipse(22, 13.0, 4.5, 2.5, whiteHi);
  head.ellipse(28, 16.5, 3.8, 2.5, whiteSh);

  // Asymmetrical black eye-patch spot on right side of face
  head.ellipse(28.5, 14.8, 3.2, 2.8, spot);
  head.pset(29, 13, spotHi);

  // DJ Headphone arc & glowing teal/magenta ear cups
  head.ring(24, 15.5, 10.0, 8.6, teal);
  head.rect(13, 13, 3, 5, cyan);
  head.rect(32, 13, 3, 5, mag);
  head.pset(13, 14, whiteHi);
  head.pset(33, 14, magHi);

  // Wide glossy pink cow snout muzzle
  head.ellipse(24, 19.6, 6.2, 3.4, snout);
  head.ellipse(22.5, 18.2, 3.8, 1.6, snoutHi);
  head.ellipse(26.5, 21.2, 3.6, 1.5, snoutSh);

  head.addOutline(out);

  // Expressive groovy eyes
  head.rect(18, 14, 2, 2, out);
  head.pset(18, 14, whiteHi);
  head.rect(28, 14, 2, 2, whiteHi);
  head.pset(29, 15, cyan);

  // Cute nostrils & singing/smiling mouth on snout
  head.pset(21, 19, out);
  head.pset(27, 19, out);
  if (f.isAction) {
    head.ellipse(24, 21.2, 1.6, 1.1, out);
    head.pset(24, 21.5, snoutSh);
  } else {
    head.line(22, 21, 26, 21, out, 1);
  }

  root.composite(head, hx, headBob);

  // 4) Action0/1: Floating magenta & cyan music notes + disco sparkles!
  if (f.isAction) {
    const noteY1 = f.isAlt ? 6 : 8;
    const noteY2 = f.isAlt ? 11 : 9;
    root.stamp(4, noteY1, MUSIC_NOTE_SINGLE, { K: out, C: cyan });
    root.stamp(38, noteY2, MUSIC_NOTE_SINGLE, { K: out, C: magHi });
    root.stamp(f.isAlt ? 39 : 4, f.isAlt ? 21 : 22, SPARKLE_4PT, {
      W: whiteHi,
      Y: cyan,
    });
  }
};

/**
 * 3. Sóc Hét To (`soc-het-to`)
 * Screaming Alpine Marmot: plump chestnut-amber & sandy-tan marmot standing upright
 * on chunky paws atop a small alpine stone ledge (`feetRow = 40`), chubby cheeks,
 * buck teeth inside a HUGE wide-open screaming oval mouth on action0/1 with expanding
 * yellow-white-orange acoustic shockwave arcs & sonic rays!
 */
const drawSocHetTo: CharacterRenderer = (root, f) => {
  const out = '#27170e';
  const furHi = '#f59e0b';
  const fur = '#d97706';
  const furSh = '#b45309';
  const furDeep = '#78350f';
  const belly = '#fef3c7';
  const bellySh = '#fde68a';
  const rockHi = '#94a3b8';
  const rock = '#64748b';
  const rockSh = '#475569';
  const mouth = '#7f1d1d';
  const tongue = '#ef4444';
  const white = '#ffffff';
  const shockYel = '#fde047';
  const shockOrg = '#fb923c';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? -1 : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // 1) Low alpine stone ledge beneath marmot paws (grounded cleanly around y=39..42)
  const rockBuf = new PixelBuffer();
  rockBuf.ellipse(24, 41.0, 12.5, 2.2, rock);
  rockBuf.ellipse(21, 40.0, 7.0, 1.2, rockHi);
  rockBuf.ellipse(28, 41.8, 6.5, 1.2, rockSh);
  rockBuf.addOutline(out);
  root.composite(rockBuf, 0, 0);

  // 2) Fluffy bushy marmot tail & plump upright body
  const body = new PixelBuffer();

  // Bushy tail curling behind right hip
  body.ellipse(32.5, 34.5, 4.0, 3.2, furDeep);
  body.ellipse(31.5, 33.5, 2.8, 2.0, furSh);

  // Chunky marmot hind paws at feetRow ~40
  body.ellipse(19.0, 39.2 + stepL, 3.0, 1.6, furDeep);
  body.ellipse(29.0, 39.2 + stepR, 3.0, 1.6, furDeep);
  body.pset(18, 39 + stepL, fur);
  body.pset(28, 39 + stepR, fur);

  // Plump pear-shaped marmot torso
  body.ellipse(24, 31.5, 8.8, 7.6, fur);
  body.ellipse(21.5, 28.5, 4.8, 3.6, furHi);
  body.ellipse(28.0, 34.0, 4.6, 4.2, furSh);

  // Warm sandy-cream belly patch
  body.ellipse(24.0, 32.5, 5.2, 5.4, belly);
  body.ellipse(25.5, 35.0, 3.6, 2.8, bellySh);

  // Little front paws: tucked on belly in idle/walk, raised trembling in action!
  if (f.isAction) {
    const tremor = f.isAlt ? -1 : 1;
    body.ellipse(15.5, 27.5 + tremor, 2.4, 2.0, fur);
    body.ellipse(32.5, 27.5 - tremor, 2.4, 2.0, furSh);
    body.pset(14, 26 + tremor, furDeep);
    body.pset(34, 26 - tremor, furDeep);
  } else {
    const armShift = f.isWalk ? f.stepShift : 0;
    body.ellipse(18.5, 30.0 + armShift, 2.2, 2.0, fur);
    body.ellipse(29.5, 30.0 - armShift, 2.2, 2.0, furSh);
    body.pset(19, 31 + armShift, furDeep);
    body.pset(29, 31 - armShift, furDeep);
  }

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // 3) Marmot head with tiny rounded ears, chubby cheeks & HUGE screaming mouth!
  const head = new PixelBuffer();

  // Tiny rounded marmot ears
  head.circle(16.2, 10.2, 2.4, fur);
  head.circle(31.8, 10.2, 2.4, furSh);

  // Chubby round marmot head + cheeks
  head.ellipse(24.0, 16.5, 9.2, 6.8, fur);
  head.ellipse(18.2, 18.8, 4.6, 3.8, furHi);
  head.ellipse(29.8, 18.8, 4.6, 3.8, fur);
  head.ellipse(22.0, 12.2, 5.0, 2.6, furHi);
  head.ellipse(28.5, 19.5, 4.2, 3.2, furSh);

  head.addOutline(out);

  // Ear hollows & dark marmot crown stripe
  head.pset(16, 10, furDeep);
  head.pset(32, 10, furDeep);
  head.ellipse(24, 11.2, 4.2, 1.4, furDeep);

  // Sandy-cream cheek muzzle pads
  head.ellipse(19.5, 19.0, 2.8, 2.0, belly);
  head.ellipse(28.5, 19.0, 2.8, 2.0, belly);

  if (f.isAction) {
    // Screaming intense squeezed-wide eyes tilted upward
    head.ellipse(19.0, 13.5, 2.0, 1.8, white);
    head.ellipse(29.0, 13.5, 2.0, 1.8, white);
    head.pset(19, 13, out);
    head.pset(29, 13, out);
    head.line(17, 11, 20, 12, out, 1);
    head.line(31, 11, 28, 12, out, 1);

    // Tiny nose scrunched up at top of huge mouth
    head.rect(23, 14, 2, 1, furDeep);

    // HUGE wide-open oval screaming mouth (`#7f1d1d` + `#ef4444` tongue + white buck teeth!)
    const mouthStretch = f.isAlt ? 0.8 : 0;
    head.ellipse(24.0, 19.4, 4.4, 4.0 + mouthStretch, out);
    head.ellipse(24.0, 19.4, 3.6, 3.2 + mouthStretch, mouth);
    head.ellipse(24.0, 21.4 + mouthStretch * 0.5, 2.2, 1.3, tongue);
    // Iconic marmot buck teeth!
    head.rect(22, 16, 2, 2, white);
    head.rect(25, 16, 2, 2, white);
  } else {
    // Wide round dark marmot eyes
    head.circle(19.0, 14.5, 1.8, out);
    head.circle(29.0, 14.5, 1.8, out);
    head.pset(18, 14, white);
    head.pset(28, 14, white);

    // Nose & small open "ahh?" mouth with buck teeth
    head.rect(23, 16, 2, 2, furDeep);
    head.ellipse(24.0, 19.8, 2.4, 1.8, mouth);
    head.rect(23, 18, 1, 2, white);
    head.rect(25, 18, 1, 2, white);
  }

  root.composite(head, 0, headBob);

  // 4) Action0/1: Expanding yellow-white-orange acoustic shockwave arcs & sonic rays!
  if (f.isAction) {
    const waveShift = f.isAlt ? 2 : 0;
    // Left & right concentric sonic shockwave arcs
    root.line(10 - waveShift, 10, 8 - waveShift, 15, shockYel, 1);
    root.line(8 - waveShift, 15, 10 - waveShift, 20, shockOrg, 1);
    root.line(6 - waveShift, 8, 3 - waveShift, 15, shockOrg, 1);
    root.line(3 - waveShift, 15, 6 - waveShift, 22, shockYel, 1);

    root.line(38 + waveShift, 10, 40 + waveShift, 15, shockYel, 1);
    root.line(40 + waveShift, 15, 38 + waveShift, 20, shockOrg, 1);
    root.line(42 + waveShift, 8, 45 + waveShift, 15, shockOrg, 1);
    root.line(45 + waveShift, 15, 42 + waveShift, 22, shockYel, 1);

    // Upward acoustic scream rays + crisp `!` energy burst
    root.line(17, 5, 14, 1, white, 1);
    root.line(31, 5, 34, 1, white, 1);
    root.rect(23, 1, 2, 3, shockYel);
    root.pset(23, 5, white);
    root.pset(24, 5, shockOrg);
  }
};

/**
 * 4. Gấu Trúc Đỏ (`gau-truc-do`)
 * Red Panda Threat Pose: fiery-russet & cinnamon Red Panda with iconic white cheek
 * patches & brow spots, dark chocolate paws/belly, ringed striped tail curving behind,
 * standing on hind legs with BOTH front paws raised wide overhead in the viral
 * "trying to look scary" T-pose threat stance!
 */
const drawGauTrucDo: CharacterRenderer = (root, f) => {
  const out = '#1c1412';
  const russetHi = '#fb923c';
  const russet = '#ea580c';
  const russetSh = '#c2410c';
  const peach = '#fdba74';
  const choc = '#292524';
  const chocHi = '#44403c';
  const cream = '#fff7ed';
  const auraYel = '#fde047';
  const auraOrg = '#fb923c';
  const white = '#ffffff';

  const hopY = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // 1) Fluffy ringed striped Red Panda tail curving out behind left flank
  const tail = new PixelBuffer();
  const tailWag = f.isAlt ? -1 : 1;
  tail.ellipse(15.0, 35.0, 4.0, 2.8, russet);
  tail.ellipse(11.0, 32.5 + tailWag * 0.5, 3.8, 2.8, choc);
  tail.ellipse(9.0, 28.5 + tailWag, 3.4, 2.8, russetHi);
  tail.ellipse(11.0, 25.0 + tailWag, 2.8, 2.4, choc);
  tail.ellipse(13.5, 22.8 + tailWag, 2.2, 1.8, russetSh);
  tail.addOutline(out);
  tail.pset(10, 28 + tailWag, peach);
  tail.pset(11, 32 + tailWag * 0.5, chocHi);
  root.composite(tail, 0, hopY);

  // 2) Upright body, dark chocolate hind legs/belly & BOTH front arms raised overhead!
  const body = new PixelBuffer();

  // Dark chocolate hind legs & paws grounded at feetRow ~40
  body.ellipse(19.5, 38.5 + stepL, 2.8, 2.2, choc);
  body.ellipse(28.5, 38.5 + stepR, 2.8, 2.2, choc);
  body.pset(19, 37 + stepL, chocHi);
  body.pset(28, 37 + stepR, chocHi);

  // Fluffy russet torso with iconic dark chocolate chest/belly
  body.ellipse(24.0, 30.5, 7.6, 6.6, russet);
  body.ellipse(21.5, 28.0, 4.2, 3.0, russetHi);
  body.ellipse(24.0, 31.5, 5.2, 5.2, choc);
  body.ellipse(23.5, 30.2, 3.2, 2.8, chocHi);

  // BOTH front arms raised wide overhead in the viral threat T-pose!
  const armReach = f.isAction ? -2 : f.isWalk ? f.stepShift : 0;
  // Left raised arm & dark chocolate paw
  body.line(18, 25, 11, 15 + armReach, russet, 4);
  body.line(17, 25, 11, 16 + armReach, choc, 2);
  body.circle(10.5, 13.5 + armReach, 2.4, choc);
  // Right raised arm & dark chocolate paw
  body.line(30, 25, 37, 15 - armReach, russetSh, 4);
  body.line(31, 25, 37, 16 - armReach, choc, 2);
  body.circle(37.5, 13.5 - armReach, 2.4, choc);

  body.addOutline(out);

  // Tiny cream claws flexed on both raised threat paws!
  body.pset(9, 11 + armReach, cream);
  body.pset(11, 10 + armReach, cream);
  body.pset(39, 11 - armReach, cream);
  body.pset(37, 10 - armReach, cream);

  root.composite(body, 0, hopY);

  // 3) Fluffy Red Panda head with white ear rims, brow dots & cheek patches
  const head = new PixelBuffer();

  // Pointy rounded Red Panda ears
  head.tri(15.0, 15.0, 15.5, 8.0, 21.0, 12.0, russet);
  head.tri(33.0, 15.0, 32.5, 8.0, 27.0, 12.0, russet);

  // Round fluffy cheeks & cranium
  head.ellipse(24.0, 16.5, 8.4, 5.8, russet);
  head.ellipse(21.5, 13.5, 4.6, 2.6, russetHi);
  head.ellipse(28.0, 18.8, 4.0, 2.6, russetSh);

  head.addOutline(out);

  // Cream/white ear rims & warm peach inner ear tint
  head.line(16, 12, 16, 9, cream, 1);
  head.line(17, 9, 19, 11, cream, 1);
  head.line(32, 12, 32, 9, cream, 1);
  head.line(31, 9, 29, 11, cream, 1);
  head.pset(17, 11, peach);
  head.pset(31, 11, peach);

  // Iconic Red Panda white cheek patches, eyebrow spots & muzzle!
  head.ellipse(18.0, 18.2, 2.4, 1.8, cream);
  head.ellipse(30.0, 18.2, 2.4, 1.8, cream);
  head.rect(19, 13, 2, 1, cream);
  head.rect(27, 13, 2, 1, cream);
  head.ellipse(24.0, 19.2, 3.0, 2.0, cream);

  // Cute "trying to look fierce" dark eyes + russet tear-stripes under eyes
  head.rect(20, 15, 2, 2, out);
  head.rect(26, 15, 2, 2, out);
  head.pset(20, 15, white);
  head.pset(26, 15, white);
  head.line(20, 17, 19, 20, russetSh, 1);
  head.line(28, 17, 29, 20, russetSh, 1);

  // Tiny dark nose & fierce/tiny roar mouth
  head.rect(23, 18, 2, 1, out);
  if (f.isAction) {
    head.rect(23, 20, 2, 2, out);
    head.pset(24, 20, '#ef4444');
  } else {
    head.pset(22, 20, out);
    head.pset(23, 20, out);
    head.pset(25, 20, out);
  }

  root.composite(head, 0, hopY);

  // 4) Action0/1: Fiery amber-gold dramatic anime aura sparks around threat pose!
  if (f.isAction) {
    const sy = f.isAlt ? -1 : 1;
    // Crackling flame-like anime threat aura flares
    root.line(6, 20 + sy, 4, 14 + sy, auraOrg, 1);
    root.line(4, 14 + sy, 7, 9 + sy, auraYel, 1);
    root.line(42, 20 - sy, 44, 14 - sy, auraOrg, 1);
    root.line(44, 14 - sy, 41, 9 - sy, auraYel, 1);

    root.stamp(3, f.isAlt ? 24 : 26, SPARKLE_4PT, { W: white, Y: auraYel });
    root.stamp(40, f.isAlt ? 26 : 24, SPARKLE_4PT, { W: white, Y: auraOrg });
    root.pset(24, 3 + sy, auraYel);
    root.pset(21, 5 - sy, auraOrg);
    root.pset(27, 5 - sy, auraOrg);
  }
};

/**
 * 5. Mèo Bàn Phim (`meo-ban-phim`)
 * Keyboard Cat: iconic plump orange tabby cat wearing a crisp sky-blue collared
 * shirt, sitting behind a retro pixel synthesizer keyboard tray (`feetRow = 40`).
 * Left & right tabby paws alternate mashing piano keys between frames 0 & 1, with
 * rainbow synth equalizer bars & floating cyan/gold music notes on action0/1!
 */
const drawMeoBanPhim: CharacterRenderer = (root, f) => {
  const out = '#1e1b18';
  const furHi = '#fb923c';
  const fur = '#f97316';
  const furSh = '#c2410c';
  const cream = '#fef3c7';
  const shirtHi = '#7dd3fc';
  const shirt = '#38bdf8';
  const shirtSh = '#0284c7';
  const kbBody = '#1e293b';
  const kbHi = '#334155';
  const kbDark = '#0f172a';
  const keyW = '#f8fafc';
  const pink = '#fda4af';
  const cyan = '#22d3ee';
  const gold = '#facc15';
  const mag = '#f472b6';
  const green = '#4ade80';
  const white = '#ffffff';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 1) : f.bobY;

  // 1) Orange tabby torso wearing the iconic sky-blue collared shirt
  const body = new PixelBuffer();
  body.ellipse(24, 27.5, 8.2, 6.2, shirt);
  body.ellipse(21.5, 25.5, 4.4, 3.0, shirtHi);
  body.ellipse(28.0, 29.0, 4.4, 3.2, shirtSh);
  // Sleeves extending forward toward the keyboard
  body.ellipse(15.5, 28.0, 2.8, 2.6, shirt);
  body.ellipse(32.5, 28.0, 2.8, 2.6, shirtSh);
  body.addOutline(out);

  // Crisp shirt collar V-neck & cream cat chest tuft
  body.tri(20, 22, 24, 26, 22, 21, shirtHi);
  body.tri(28, 22, 24, 26, 26, 21, shirtHi);
  body.line(20, 22, 24, 26, out, 1);
  body.line(28, 22, 24, 26, out, 1);
  body.pset(24, 24, cream);
  body.pset(24, 25, cream);
  body.line(24, 26, 24, 31, shirtSh, 1);
  root.composite(body, 0, bodyBob);

  // 2) Crisp retro pixel synthesizer keyboard tray & stand grounded at feetRow ~40
  const kb = new PixelBuffer();
  // Keyboard stand legs down to feetRow 40
  kb.rect(12, 38, 3, 3, kbDark);
  kb.rect(33, 38, 3, 3, kbDark);
  // Synthesizer chassis
  kb.rect(9, 30, 30, 8, kbBody);
  kb.rect(10, 31, 28, 2, kbHi);
  kb.addOutline(out);

  // Control knobs on top bezel of synth
  kb.pset(12, 31, cyan);
  kb.pset(15, 31, gold);
  kb.pset(32, 31, mag);
  kb.pset(35, 31, green);

  // Alternating white & black piano keys across front tray
  kb.rect(11, 33, 26, 4, keyW);
  for (let kx = 12; kx <= 36; kx += 2) {
    // Black sharp keys on top half (2-3 pattern)
    const mod = ((kx - 12) / 2) % 6;
    if (mod !== 2 && mod !== 5) {
      kb.rect(kx, 33, 1, 2, kbDark);
    }
    // Subtle key dividers on bottom
    kb.pset(kx, 36, '#cbd5e1');
  }

  // Highlight depressed piano keys matching the active paw mash!
  const leftMash = f.isAlt;
  const activeKeyX = leftMash ? 17 : 29;
  kb.rect(activeKeyX, 34, 3, 3, f.isAction ? cyan : gold);

  root.composite(kb, 0, 0);

  // 3) Tabby paws alternating mashing different piano keys!
  const paws = new PixelBuffer();
  const pawLY = leftMash ? 33 : 30;
  const pawRY = leftMash ? 30 : 33;
  const pawLX = leftMash ? 18 : 16;
  const pawRX = leftMash ? 32 : 30;

  paws.ellipse(pawLX, pawLY, 2.5, 2.0, fur);
  paws.ellipse(pawLX, pawLY + 0.8, 2.0, 1.2, cream);
  paws.ellipse(pawRX, pawRY, 2.5, 2.0, fur);
  paws.ellipse(pawRX, pawRY + 0.8, 2.0, 1.2, cream);
  paws.addOutline(out);
  paws.pset(pawLX - 1, pawLY - 1, furHi);
  paws.pset(pawRX - 1, pawRY - 1, furHi);
  root.composite(paws, 0, Math.round(bodyBob * 0.5));

  // 4) Iconic plump orange tabby cat head with forehead 'M' stripes
  const head = new PixelBuffer();
  head.tri(15.0, 15.0, 15.5, 7.5, 21.0, 12.0, fur);
  head.tri(33.0, 15.0, 32.5, 7.5, 27.0, 12.0, fur);
  head.ellipse(24.0, 16.5, 8.8, 6.2, fur);
  head.addOutline(out);

  // 3-tier fur shading + pink inner ears
  head.ellipse(21.5, 13.5, 4.8, 2.6, furHi);
  head.ellipse(28.5, 18.8, 4.2, 2.8, furSh);
  head.tri(16.6, 13.5, 16.8, 9.6, 19.6, 12.2, pink);
  head.tri(31.4, 13.5, 31.2, 9.6, 28.4, 12.2, pink);

  // Tabby forehead 'M' stripes & side cheek stripes
  head.line(22, 11, 22, 13, furSh, 1);
  head.pset(23, 12, furSh);
  head.pset(24, 13, furSh);
  head.pset(25, 12, furSh);
  head.line(26, 11, 26, 13, furSh, 1);
  head.line(16, 17, 18, 17, furSh, 1);
  head.line(30, 17, 32, 17, furSh, 1);

  // Cream cat muzzle & plump chin
  head.ellipse(24.0, 19.4, 4.4, 2.5, cream);

  // Cool focused vibing eyes (happy musical squints in action!)
  if (f.isAction) {
    head.pset(19, 16, out);
    head.pset(20, 15, out);
    head.pset(21, 16, out);
    head.pset(27, 16, out);
    head.pset(28, 15, out);
    head.pset(29, 16, out);
  } else {
    head.circle(20.0, 16.0, 1.5, out);
    head.circle(28.0, 16.0, 1.5, out);
    head.pset(19, 15, white);
    head.pset(27, 15, white);
  }

  // Tiny pink nose & cat `:3` mouth
  head.pset(24, 18, pink);
  head.pset(22, 20, out);
  head.pset(23, 20, out);
  head.pset(25, 20, out);
  head.pset(26, 20, out);

  root.composite(head, 0, headBob);

  // 5) Action0/1: Rainbow synth equalizer bars & floating cyan/gold musical notes!
  if (f.isAction) {
    const eqHeights = f.isAlt ? [3, 5, 2, 4] : [5, 2, 4, 3];
    const eqCols = [cyan, green, gold, mag];
    for (let i = 0; i < 4; i++) {
      const bx = 3 + i;
      const bh = eqHeights[i];
      root.rect(bx, 37 - bh, 1, bh, eqCols[i]);
    }
    for (let i = 0; i < 4; i++) {
      const bx = 41 + i;
      const bh = eqHeights[3 - i];
      root.rect(bx, 37 - bh, 1, bh, eqCols[3 - i]);
    }

    root.stamp(3, f.isAlt ? 6 : 8, MUSIC_NOTE_DOUBLE, { K: out, C: cyan });
    root.stamp(38, f.isAlt ? 9 : 7, MUSIC_NOTE_SINGLE, { K: out, C: gold });
    root.stamp(f.isAlt ? 39 : 4, f.isAlt ? 19 : 21, SPARKLE_4PT, {
      W: white,
      Y: gold,
    });
  }
};

export const CHARACTER_RENDERERS_BATCH_7: Record<Batch7CharacterId, CharacterRenderer> = {
  'corgi-lac-mong': drawCorgiLacMong,
  'bo-sua-nhay': drawBoSuaNhay,
  'soc-het-to': drawSocHetTo,
  'gau-truc-do': drawGauTrucDo,
  'meo-ban-phim': drawMeoBanPhim,
};
