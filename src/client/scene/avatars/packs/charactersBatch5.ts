import {
  CharacterAnchor,
  CharacterRenderer,
  MUSIC_NOTE_SINGLE,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

export type Batch5CharacterId =
  | 'gau-meo-pedro'
  | 'ha-ma-moo-deng'
  | 'cho-this-is-fine'
  | 'meo-an-rau'
  | 'meo-xoay-maxwell';

export const CHARACTER_ANCHORS_BATCH_5: Record<Batch5CharacterId, CharacterAnchor> = {
  'gau-meo-pedro': {
    headTopRow: 8,
    eyeRow: 17,
    eyeCenterCol: 24,
    handCol: 36,
    handRow: 26,
    feetRow: 40,
  },
  'ha-ma-moo-deng': {
    headTopRow: 9,
    eyeRow: 16,
    eyeCenterCol: 24,
    handCol: 35,
    handRow: 30,
    feetRow: 40,
  },
  'cho-this-is-fine': {
    headTopRow: 4,
    eyeRow: 15,
    eyeCenterCol: 24,
    handCol: 34,
    handRow: 30,
    feetRow: 40,
  },
  'meo-an-rau': {
    headTopRow: 7,
    eyeRow: 17,
    eyeCenterCol: 24,
    handCol: 31,
    handRow: 30,
    feetRow: 40,
  },
  'meo-xoay-maxwell': {
    headTopRow: 10,
    eyeRow: 19,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 33,
    feetRow: 40,
  },
};

const EXCLAMATION_OFFENDED: readonly string[] = [
  '.KKK.',
  'KRRRK',
  'KRWRK',
  'KRRRK',
  '.KRK.',
  '.KRK.',
  '..K..',
  '.KRK.',
  '.KKK.',
];

/**
 * 1. Gấu Mèo Pedro (`gau-meo-pedro`)
 * Viral Pedro Raccoon in chubby slate-grey fur with dark charcoal eye mask,
 * crisp white cheeks/muzzle, striped ringed tail, and a bright spinning
 * cyan-magenta disco circle halo while waving both paws joyfully on action0/1.
 */
const drawGauMeoPedro: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const slate = '#94a3b8';
  const slateHi = '#cbd5e1';
  const slateSh = '#64748b';
  const mask = '#1e293b';
  const maskHi = '#334155';
  const white = '#f8fafc';
  const whiteSh = '#e2e8f0';
  const magenta = '#f43f5e';
  const cyan = '#38bdf8';
  const violet = '#c084fc';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headShiftX = f.isAction ? (f.isAlt ? 1 : -1) : 0;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Action0/1: Bright cyan-magenta spinning disco porthole halo behind Pedro
  if (f.isAction) {
    const cx = 24;
    const cy = 24;
    const rOutSq = 21.6 * 21.6;
    const rMidSq = 19.2 * 19.2;
    const rInSq = 17.5 * 17.5;
    for (let y = 2; y <= 46; y++) {
      const dy = y - cy;
      for (let x = 2; x <= 46; x++) {
        const dx = x - cx;
        const d2 = dx * dx + dy * dy;
        if (d2 > rOutSq || d2 < rInSq) continue;
        if (d2 >= rMidSq) {
          // Segmented rotating neon disco ring
          const angle = Math.atan2(dy, dx);
          const sector = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 8);
          const col = (sector + (f.isAlt ? 1 : 0)) % 2 === 0 ? cyan : magenta;
          root.pset(x, y, col);
        } else {
          // Crisp dark inner rim separating halo from sprite
          root.pset(x, y, out);
        }
      }
    }
    // Subtle corner disco star dots inside halo rim
    root.pset(7, 13, f.isAlt ? magenta : cyan);
    root.pset(41, 13, f.isAlt ? cyan : magenta);
    root.pset(8, 35, f.isAlt ? cyan : violet);
    root.pset(40, 35, f.isAlt ? violet : magenta);
  }

  // Bushy striped ringed tail curling behind left flank
  const tail = new PixelBuffer();
  const tailWag = f.isAction ? (f.isAlt ? -2 : 1) : f.isAlt ? -1 : 0;
  tail.circle(14.5, 34.5 + tailWag * 0.4, 3.0, slate);
  tail.circle(11.5, 31.5 + tailWag * 0.7, 3.2, mask);
  tail.circle(10.0, 27.5 + tailWag, 3.0, slateHi);
  tail.circle(11.5, 24.0 + tailWag, 2.4, mask);
  tail.addOutline(out);
  // Crisp ring stripes & highlight
  tail.pset(14, 34 + tailWag * 0.4, slateHi);
  tail.pset(11, 31 + tailWag * 0.7, maskHi);
  tail.pset(10, 27 + tailWag, whiteSh);
  tail.pset(11, 24 + tailWag, maskHi);
  root.composite(tail, 0, bodyBob);

  // Chubby raccoon torso, dark little paws & waving arms
  const body = new PixelBuffer();

  // Feet at feetRow ~40
  body.ellipse(19.5, 39.2 + stepL, 2.6, 1.5, mask);
  body.pset(19, 38.5 + stepL, maskHi);
  body.ellipse(28.5, 39.2 + stepR, 2.6, 1.5, mask);
  body.pset(28, 38.5 + stepR, maskHi);

  // Chubby slate body + pale silver belly
  body.ellipse(24, 32.0, 8.2, 6.8, slate);
  body.ellipse(21.5, 29.5, 4.4, 3.6, slateHi);
  body.ellipse(27.5, 34.0, 4.4, 3.6, slateSh);
  body.ellipse(24, 32.5, 4.8, 4.8, whiteSh);
  body.ellipse(23.5, 31.5, 3.2, 3.2, white);

  // Little raccoon paws: waving BOTH joyfully on action0/1, cozy swing otherwise
  if (f.isAction) {
    const waveL = f.isAlt ? -2 : 0;
    const waveR = f.isAlt ? 0 : -2;
    body.line(17, 29, 11.5, 23 + waveL, slate, 3);
    body.circle(11.5, 22.5 + waveL, 1.9, mask);
    body.pset(11, 22 + waveL, maskHi);

    body.line(31, 29, 36.5, 23 + waveR, slate, 3);
    body.circle(36.5, 22.5 + waveR, 1.9, mask);
    body.pset(36, 22 + waveR, maskHi);
  } else {
    const armSwing = f.isWalk ? f.stepShift : 0;
    body.ellipse(15.5, 31 + armSwing, 2.1, 3.4, slate);
    body.circle(15.5, 34 + armSwing, 1.6, mask);
    body.ellipse(32.5, 31 - armSwing, 2.1, 3.4, slateSh);
    body.circle(32.5, 34 - armSwing, 1.6, mask);
  }

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Chubby Pedro raccoon head with dark mask, white cheeks/muzzle & pointed ears
  const head = new PixelBuffer();
  const earWig = f.isAction ? (f.isAlt ? -1 : 0) : 0;

  // Pointed triangular raccoon ears
  head.tri(14.5, 16, 15.5, 8 + earWig, 20.5, 13, slate);
  head.tri(33.5, 16, 32.5, 8 + earWig, 27.5, 13, slate);

  // Wide chubby rounded head
  head.ellipse(24, 18.8, 9.6, 7.0, slate);
  head.ellipse(22, 15.5, 5.6, 3.2, slateHi);
  head.ellipse(28, 21.0, 4.6, 3.0, slateSh);

  head.addOutline(out);

  // Ear rims & pale inner ear tufts
  head.tri(16.2, 14.5, 16.5, 10 + earWig, 19.2, 13, mask);
  head.pset(17, 13 + earWig, whiteSh);
  head.tri(31.8, 14.5, 31.5, 10 + earWig, 28.8, 13, mask);
  head.pset(31, 13 + earWig, whiteSh);

  // White fluffy cheeks & rounded white muzzle
  head.ellipse(18.5, 21.5, 3.8, 2.6, white);
  head.ellipse(29.5, 21.5, 3.8, 2.6, white);
  head.ellipse(24, 21.8, 4.2, 2.9, white);
  head.ellipse(24, 23.0, 3.2, 1.8, whiteSh);

  // Iconic dark charcoal raccoon eye mask + forehead stripe
  head.ellipse(19.5, 17.6, 3.5, 2.7, mask);
  head.ellipse(28.5, 17.6, 3.5, 2.7, mask);
  head.line(24, 13, 24, 18, mask, 2);
  head.pset(18, 16, maskHi);
  head.pset(29, 16, maskHi);

  // Expressive eyes inside the mask
  for (const ex of [19.5, 28.5]) {
    if (f.isAction && f.isAlt) {
      // Happy joyful squint curve while grooving!
      head.line(ex - 1, 17.5, ex + 1, 17.5, white, 1);
      head.pset(ex, 16.5, white);
    } else {
      head.circle(ex, 17.5, 1.4, white);
      head.pset(Math.round(ex), 17.5, out);
      head.pset(Math.round(ex) - 1, 16.5, white);
    }
  }

  // Cute dark button nose & cheerful mouth
  head.ellipse(24, 21.0, 1.6, 1.0, out);
  head.pset(23, 20.5, maskHi);
  if (f.isAction) {
    head.rect(23, 22, 3, 2, magenta);
    head.pset(24, 22, out);
  } else {
    head.pset(23, 22.5, out);
    head.pset(24, 23, out);
    head.pset(25, 22.5, out);
  }

  root.composite(head, headShiftX, headBob);

  // Alternating neon magenta & cyan sparkles on action0/1
  if (f.isAction) {
    const palA = { W: '#ffffff', Y: magenta };
    const palB = { W: '#ffffff', Y: cyan };
    root.stamp(f.isAlt ? 4 : 5, f.isAlt ? 6 : 8, SPARKLE_4PT, f.isAlt ? palA : palB);
    root.stamp(f.isAlt ? 39 : 38, f.isAlt ? 8 : 6, SPARKLE_4PT, f.isAlt ? palB : palA);
  }
};

/**
 * 2. Hà Mã Moo Deng (`ha-ma-moo-deng`)
 * Glossy chubby rosy-grey baby pygmy hippo with rosy pink belly & cheeks,
 * wet specular shine on forehead & back, tiny round ears, stubby legs, and
 * a wide-open chomping mouth with cyan splash droplets on action0/1!
 */
const drawHaMaMooDeng: CharacterRenderer = (root, f) => {
  const out = '#3b1d2e';
  const hippo = '#9f8ca6';
  const hippoHi = '#b8a6bf';
  const hippoSh = '#7a6782';
  const rose = '#fda4af';
  const roseHi = '#fecdd3';
  const roseDeep = '#f43f5e';
  const throat = '#881337';
  const shine = '#e2e8f0';
  const splash = '#38bdf8';
  const splashHi = '#bae6fd';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 1) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -2 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Chubby barrel body + stubby pygmy hippo legs
  const body = new PixelBuffer();

  // 4 stubby legs anchored at feetRow ~40
  body.ellipse(18.5, 38.6 + stepL, 2.7, 2.0, hippoSh);
  body.ellipse(29.5, 38.6 + stepR, 2.7, 2.0, hippoSh);
  body.rect(17, 39 + stepL, 3, 1, rose);
  body.rect(28, 39 + stepR, 3, 1, rose);

  // Round glossy pygmy hippo torso
  body.ellipse(24, 31.2, 9.6, 7.6, hippo);
  body.ellipse(21.5, 28.5, 5.8, 4.2, hippoHi);
  body.ellipse(28.5, 34.0, 5.2, 4.0, hippoSh);

  // Rosy `#fda4af` belly patch
  body.ellipse(24, 33.2, 5.8, 4.5, rose);
  body.ellipse(23.5, 32.0, 3.8, 2.8, roseHi);

  // Stubby little hippo arms on flanks
  const armSwing = f.isWalk ? f.stepShift : f.isAction ? (f.isAlt ? -2 : 1) : 0;
  body.ellipse(14.8, 31.2 + armSwing, 2.4, 2.6, hippo);
  body.pset(14.5, 30.2 + armSwing, hippoHi);
  body.ellipse(33.2, 31.2 - armSwing, 2.4, 2.6, hippoSh);
  body.pset(32.5, 30.2 - armSwing, hippo);

  body.addOutline(out);

  // Wet glossy sheen streaks on upper back/shoulders (`#e2e8f0` + `#ffffff`)
  const glintShift = f.isAlt ? 1 : 0;
  body.line(18 + glintShift, 26, 21 + glintShift, 25, shine, 1);
  body.pset(19 + glintShift, 25, '#ffffff');
  body.pset(28, 27 + glintShift, shine);

  root.composite(body, 0, bodyBob);

  // Broad rounded hippo head, tiny round ears, rosy cheeks & big chomp mouth
  const head = new PixelBuffer();
  const earWig = f.isAlt ? -1 : 0;

  // Tiny round hippo ears perched atop head
  head.circle(16.0, 11.2 + earWig, 2.3, hippo);
  head.circle(32.0, 11.2 + earWig, 2.3, hippo);

  // Upper cranium + wide bulbous hippo snout
  head.ellipse(24, 17.5, 8.8, 6.6, hippo);
  head.ellipse(24, 21.8, 9.8, 5.0, hippo);
  if (f.isAction) {
    // Drop lower jaw wide open for iconic Moo Deng chomp!
    const jawDrop = f.isAlt ? 1 : 2;
    head.ellipse(24, 24.5 + jawDrop, 7.6, 3.6, hippo);
  }

  head.addOutline(out);

  // 3-tier shading on head & snout
  head.ellipse(21.5, 14.2, 5.2, 2.8, hippoHi);
  head.ellipse(28.5, 22.0, 5.2, 3.0, hippoSh);

  // Tiny pink inner ear dots
  head.pset(16, 11 + earWig, rose);
  head.pset(32, 11 + earWig, rose);

  // Glossy wet highlight on forehead (`#e2e8f0` + `#ffffff`)
  head.line(21, 12, 25, 12, shine, 1);
  head.pset(22, 12, '#ffffff');
  head.pset(23, 13, shine);

  // Rosy `#fda4af` chubby cheeks
  head.ellipse(16.2, 20.5, 2.3, 1.5, rose);
  head.ellipse(31.8, 20.5, 2.3, 1.5, rose);

  // Wide-set glossy eyes + little nostrils
  for (const ex of [18.5, 29.5]) {
    head.circle(ex, 16.0, 1.6, '#0f172a');
    head.pset(Math.round(ex) - 1, 15, '#ffffff');
  }
  head.pset(21, 19.5, out);
  head.pset(27, 19.5, out);

  // Mouth: calm tiny cute smile on idle/walk, BIG chomping pink mouth on action0/1!
  if (f.isAction) {
    const openH = f.isAlt ? 3.0 : 4.2;
    head.ellipse(24, 23.6, 6.2, openH, roseDeep);
    head.ellipse(24, 22.8, 4.6, openH * 0.6, throat);
    // Pink tongue
    head.ellipse(24, 25.4, 3.6, 1.5, rose);
    head.pset(23, 25, roseHi);
    // Cute little white hippo teeth nubs
    head.pset(19.5, 21.5, '#ffffff');
    head.pset(28.5, 21.5, '#ffffff');
    head.pset(20.0, 25.5, '#ffffff');
    head.pset(28.0, 25.5, '#ffffff');
  } else {
    head.line(20.5, 22.5, 27.5, 22.5, out, 1);
    head.ellipse(24, 23.2, 2.2, 0.9, rose);
    head.pset(20, 22, out);
    head.pset(28, 22, out);
  }

  root.composite(head, 0, headBob);

  // Action0/1: Cyan (`#38bdf8` / `#bae6fd`) splash droplets flying around Moo Deng!
  if (f.isAction) {
    const dropShift = f.isAlt ? -2 : 0;
    const droplets: ReadonlyArray<readonly [number, number]> = [
      [8, 17 + dropShift],
      [10, 26 - dropShift],
      [39, 16 - dropShift],
      [38, 26 + dropShift],
      [12, 10 + dropShift],
      [35, 10 - dropShift],
    ];
    for (const [dx, dy] of droplets) {
      root.pset(dx, dy - 1, splashHi);
      root.pset(dx, dy, splash);
      root.pset(dx + 1, dy, splash);
      root.pset(dx, dy + 1, splash);
      root.pset(dx + 1, dy + 1, '#ffffff');
    }
  }
};

/**
 * 3. Chó This Is Fine (`cho-this-is-fine`)
 * Warm golden-tan dog in a small brown bowler hat, big round wide blank eyes,
 * seated calmly holding a white ceramic coffee mug while bright orange/yellow
 * flames flicker around the base on action0/1.
 */
const drawChoThisIsFine: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const fur = '#f5d08a';
  const furHi = '#fde68a';
  const furSh = '#d97706';
  const muzzle = '#fef3c7';
  const hat = '#78350f';
  const hatHi = '#92400e';
  const hatBand = '#451a03';
  const mug = '#f8fafc';
  const mugSh = '#cbd5e1';
  const flameRed = '#ef4444';
  const flameOrg = '#f97316';
  const flameYel = '#fde047';

  const bodyBob = f.isAction ? 0 : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? 0 : 1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Background flames behind torso on action0/1
  if (f.isAction) {
    const flicker = f.isAlt ? 1 : -1;
    // Left & right tall background flame tongues
    root.tri(5, 42, 9, 24 + flicker, 14, 42, flameRed);
    root.tri(7, 42, 9, 28 + flicker, 12, 42, flameOrg);
    root.tri(34, 42, 39, 23 - flicker, 43, 42, flameRed);
    root.tri(36, 42, 39, 27 - flicker, 41, 42, flameOrg);
  }

  // Calm seated dog torso + paws + white ceramic coffee mug
  const body = new PixelBuffer();

  // Tail peeking calmly on left
  body.line(16, 35, 13, 32 + (f.isAlt ? -1 : 0), furSh, 2);

  // Seated feet at feetRow ~40
  body.ellipse(19.5, 39.2 + stepL, 2.8, 1.5, fur);
  body.pset(19, 38.5 + stepL, furHi);
  body.ellipse(28.5, 39.2 + stepR, 2.8, 1.5, furSh);
  body.pset(28, 38.5 + stepR, fur);

  // Golden-tan torso
  body.ellipse(24, 31.8, 7.2, 6.8, fur);
  body.ellipse(21.5, 29.5, 4.0, 3.8, furHi);
  body.ellipse(27.5, 33.8, 4.0, 3.8, furSh);

  // Left arm resting calmly at side (swings on walk)
  const armSwing = f.isWalk ? f.stepShift : 0;
  body.ellipse(16.2, 30.5 + armSwing, 2.0, 3.4, fur);
  body.circle(16.2, 33.5 + armSwing, 1.4, furHi);

  // Right arm holding white ceramic coffee mug calmly in front-right
  const mugLift = f.isAction && f.isAlt ? -1 : 0;
  body.line(29, 29, 33, 30 + mugLift, furSh, 3);
  // White coffee mug (`#f8fafc` + handle + shaded side)
  body.rect(31, 27 + mugLift, 5, 5, mug);
  body.rect(34, 27 + mugLift, 2, 5, mugSh);
  body.rect(36, 28 + mugLift, 2, 3, mug); // Mug handle

  body.addOutline(out);

  // Mug handle hollow & dark coffee line inside top of mug
  body.pset(36, 29 + mugLift, out);
  body.rect(32, 27 + mugLift, 3, 1, hat);

  root.composite(body, 0, bodyBob);

  // Gentle coffee steam wisp rising above mug
  if (!f.isWalk) {
    const sy = f.isAlt ? 23 : 24;
    root.pset(33 + (f.isAlt ? 1 : 0), sy + mugLift, '#e2e8f0');
    root.pset(34 - (f.isAlt ? 1 : 0), sy - 2 + mugLift, '#f8fafc');
  }

  // Head: rounded dog face, floppy ears, big wide blank eyes, small brown bowler hat
  const head = new PixelBuffer();

  // Floppy amber-shaded ears
  head.ellipse(15.2, 18.0, 2.3, 4.4, furSh);
  head.ellipse(32.8, 18.0, 2.3, 4.4, furSh);

  // Rounded head & snout
  head.ellipse(24, 16.5, 7.6, 6.2, fur);
  head.ellipse(21.5, 14.0, 4.4, 3.2, furHi);
  head.ellipse(24, 19.6, 4.8, 2.6, muzzle);

  // Small brown bowler hat (`#78350f`) sitting neatly on crown (headTopRow ~4)
  head.ellipse(24, 7.8, 4.8, 3.4, hat);
  head.rect(17, 9, 14, 2, hat);

  head.addOutline(out);

  // Bowler hat shading & dark hatband
  head.ellipse(22.5, 6.8, 2.6, 1.6, hatHi);
  head.rect(19, 8, 10, 1, hatBand);
  head.rect(18, 10, 12, 1, hatBand);

  // Big round wide blank eyes (`#ffffff` sclera + tiny black pupils)
  for (const ex of [20.5, 27.5]) {
    head.circle(ex, 15.2, 2.4, '#ffffff');
    head.ring(ex, 15.2, 2.6, 2.1, out);
    head.pset(Math.round(ex), 15.2, '#09090b');
    head.pset(Math.round(ex), 14.2, '#09090b');
  }

  // Nose & calm flat "This is fine" smile
  head.ellipse(24, 18.4, 1.5, 1.0, out);
  head.line(21.5, 20.5, 26.5, 20.5, out, 1);
  head.pset(21, 20, out);
  head.pset(27, 20, out);

  // Tiny nervous sweat drop on forehead only during flames
  if (f.isAction) {
    head.pset(29, 12, '#38bdf8');
    head.pset(29, 13, '#bae6fd');
  }

  root.composite(head, 0, headBob);

  // Action0/1: Foreground flickering orange/yellow flame tongues around the base!
  if (f.isAction) {
    const f1 = f.isAlt ? 0 : -2;
    const f2 = f.isAlt ? -2 : 0;
    const tongues: ReadonlyArray<readonly [number, number, number]> = [
      [10, 42, 31 + f1],
      [15, 42, 34 + f2],
      [21, 42, 36 + f1],
      [27, 42, 35 + f2],
      [33, 42, 34 + f1],
      [38, 42, 31 + f2],
    ];
    for (const [cx, baseY, tipY] of tongues) {
      root.tri(cx - 3, baseY, cx, tipY, cx + 3, baseY, flameRed);
      root.tri(cx - 2, baseY, cx, tipY + 2, cx + 2, baseY, flameOrg);
      root.tri(cx - 1, baseY, cx, tipY + 4, cx + 1, baseY, flameYel);
    }
  }
};

/**
 * 4. Mèo Ăn Rau (`meo-an-rau`)
 * Smudge the Salad Cat: pure white fluffy cat with squinting offended eyes,
 * tiny pink nose & flat frowning mouth, front paws resting above a foreground
 * leafy green salad bowl with red cherry tomatoes; leans back annoyed on action0/1.
 */
const drawMeoAnRau: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const white = '#ffffff';
  const whiteSh = '#e2e8f0';
  const whiteDeep = '#cbd5e1';
  const pink = '#fb7185';
  const pinkHi = '#fda4af';
  const green = '#22c55e';
  const greenHi = '#4ade80';
  const greenSh = '#15803d';
  const tomato = '#ef4444';
  const tomatoHi = '#fca5a5';

  const bodyBob = f.isAction ? 0 : f.bobY;
  const leanX = f.isAction ? (f.isAlt ? -2 : -1) : 0;
  const leanY = f.isAction ? -1 : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Fluffy white cat shoulders/torso behind the foreground salad bowl
  const body = new PixelBuffer();

  // Hind paws grounded at feetRow ~40
  body.ellipse(19.0, 39.2 + stepL, 2.5, 1.4, whiteSh);
  body.ellipse(29.0, 39.2 + stepR, 2.5, 1.4, whiteSh);

  // Fluffy white torso
  body.ellipse(24 + leanX * 0.5, 31.0, 8.2, 6.8, white);
  body.ellipse(27.5 + leanX * 0.5, 33.0, 4.8, 4.4, whiteSh);
  body.ellipse(20.5 + leanX * 0.5, 29.0, 4.0, 3.4, white);

  // Raised/leaning-back front paws on action, or resting right above plate on idle
  if (f.isAction) {
    body.ellipse(16.5, 28.5, 2.2, 2.6, white);
    body.ellipse(30.5, 28.5, 2.2, 2.6, whiteSh);
  } else {
    const pawBob = f.isWalk ? f.stepShift : 0;
    body.ellipse(18.5, 30.2 + pawBob, 2.3, 2.0, white);
    body.ellipse(29.5, 30.2 - pawBob, 2.3, 2.0, white);
  }

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Pure white fluffy cat head with pointy ears & iconic offended squinting face
  const head = new PixelBuffer();

  // Pointy cat ears (`headTopRow ~7`)
  head.tri(14.5, 16, 15.5, 7, 21.0, 12.5, white);
  head.tri(33.5, 16, 32.5, 7, 27.0, 12.5, white);

  // Fluffy cat cheeks & rounded face
  head.ellipse(24, 17.8, 8.8, 6.4, white);
  head.ellipse(16.2, 19.2, 2.6, 2.2, white);
  head.ellipse(31.8, 19.2, 2.6, 2.2, white);

  head.addOutline(out);

  // Subtle 3-tier cool slate shading along right cheek & chin
  head.ellipse(28.5, 19.8, 4.2, 3.0, whiteSh);
  head.ellipse(24, 22.8, 5.4, 1.4, whiteDeep);
  // Pink inner ears
  head.tri(16.2, 14.2, 16.5, 9.5, 19.4, 12.6, pinkHi);
  head.tri(31.8, 14.2, 31.5, 9.5, 28.6, 12.6, pink);

  // Iconic squinting offended half-lidded eyes (`#1e293b`)
  // Left eye: heavy angled upper lid + glaring slit
  head.line(17, 16, 21, 17, out, 1);
  head.rect(18, 17, 3, 1, '#fef08a');
  head.pset(19, 17, out);
  head.line(18, 18, 21, 18, whiteDeep, 1);

  // Right eye: heavy angled upper lid + glaring slit
  head.line(31, 16, 27, 17, out, 1);
  head.rect(27, 17, 3, 1, '#fef08a');
  head.pset(29, 17, out);
  head.line(27, 18, 30, 18, whiteDeep, 1);

  // Tiny pink nose + flat offended frowning mouth
  head.pset(23, 19.5, pink);
  head.pset(24, 19.5, pink);
  head.pset(24, 20.5, pink);
  head.line(22, 22, 26, 22, out, 1);
  head.pset(21, 22.5, pink);
  head.pset(27, 22.5, pink);

  // Crisp subtle whisker marks
  head.pset(13, 19, whiteDeep);
  head.pset(13, 21, whiteDeep);
  head.pset(35, 19, whiteDeep);
  head.pset(35, 21, whiteDeep);

  root.composite(head, leanX, leanY);

  // Foreground green leafy salad bowl/plate with cherry tomatoes (`y ~ 31..39`)
  const bowl = new PixelBuffer();
  // Salad leaves piled in bowl
  bowl.ellipse(24, 33.8, 7.6, 3.0, green);
  bowl.ellipse(20, 33.0, 3.6, 2.2, greenHi);
  bowl.ellipse(28, 33.4, 3.6, 2.0, greenSh);
  bowl.ellipse(24, 32.4, 3.4, 2.0, greenHi);

  // Crisp ceramic bowl/plate base
  bowl.ellipse(24, 36.2, 9.2, 2.6, white);
  bowl.ellipse(24, 37.2, 7.2, 1.8, whiteSh);

  bowl.addOutline(out);

  // Bowl rim detail & bright red cherry tomatoes nestled in the greens
  bowl.line(16, 35.5, 32, 35.5, whiteDeep, 1);
  bowl.circle(20.5, 33.2, 1.5, tomato);
  bowl.pset(20, 32.5, tomatoHi);
  bowl.circle(26.5, 32.8, 1.5, tomato);
  bowl.pset(26, 32.0, tomatoHi);
  bowl.circle(23.5, 34.0, 1.3, tomato);
  bowl.pset(23, 33.5, tomatoHi);

  root.composite(bowl, 0, bodyBob);

  // Action0/1: Red `!` offended mark & anger cross pop beside Smudge's head
  if (f.isAction) {
    const exPal = { K: out, R: tomato, W: white };
    root.stamp(35, f.isAlt ? 6 : 7, EXCLAMATION_OFFENDED, exPal);
    // Small anger vein cross at top-left
    const vx = f.isAlt ? 9 : 10;
    const vy = f.isAlt ? 9 : 10;
    root.pset(vx, vy, tomato);
    root.pset(vx + 2, vy, tomato);
    root.pset(vx + 1, vy + 1, tomato);
    root.pset(vx, vy + 2, tomato);
    root.pset(vx + 2, vy + 2, tomato);
  }
};

/**
 * 5. Mèo Xoay Maxwell (`meo-xoay-maxwell`)
 * Iconic black & white tuxedo loaf cat with white chest bib, chin muzzle,
 * tucked white paws, pink nose, crisp white whiskers, and energetic tilting/spinning
 * loaf dance with `MUSIC_NOTE_SINGLE` & violet-cyan sparkles on action0/1.
 */
const drawMeoXoayMaxwell: CharacterRenderer = (root, f) => {
  const out = '#020617';
  const fur = '#18181b';
  const furHi = '#3f3f46';
  const furSh = '#09090b';
  const white = '#ffffff';
  const whiteSh = '#e2e8f0';
  const pink = '#fb7185';
  const eyeGold = '#fde047';
  const violet = '#c084fc';
  const cyan = '#38bdf8';

  // Energetic loaf spin/tilt offsets on action0/1
  const spinTilt = f.isAction ? (f.isAlt ? 2 : -2) : 0;
  const bodyBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Curled black tuxedo tail wrapping around loaf flank (flips side during spin!)
  const tail = new PixelBuffer();
  const tailSide = f.isAction && f.isAlt ? 1 : -1;
  const tailX = 24 + tailSide * 11;
  tail.ellipse(tailX, 34.5, 2.8, 3.6, fur);
  tail.ellipse(tailX - tailSide, 31.0, 2.0, 2.4, fur);
  tail.addOutline(out);
  tail.pset(tailX, 33.5, furHi);
  root.composite(tail, spinTilt * 0.5, bodyBob);

  // Compact rounded cat loaf body + white chest bib + white tucked paws
  const body = new PixelBuffer();

  // Loaf body silhouette (wider & cozy, flat bottom near feetRow ~40)
  const loafRx = f.isAction ? 9.2 : 10.2;
  body.ellipse(24, 32.5, loafRx, 6.2, fur);
  body.rect(15, 34, 19, 5, fur);

  // Tucked white front paws at feetRow ~40
  body.ellipse(19.5, 38.6 + stepL, 2.7, 1.5, white);
  body.ellipse(28.5, 38.6 + stepR, 2.7, 1.5, white);

  body.addOutline(out);

  // 3-tier dark charcoal sheen along back/shoulder
  body.ellipse(20.5, 29.5, 5.0, 2.4, furHi);
  body.ellipse(29.0, 34.5, 4.2, 2.6, furSh);

  // Crisp white tuxedo chest bib
  body.tri(19.5, 27, 28.5, 27, 24, 36.5, white);
  body.ellipse(24, 30.5, 4.0, 3.2, white);
  body.pset(24, 34.5, whiteSh);

  // Re-sharpen white paw highlights post-outline
  body.ellipse(19.5, 38.6 + stepL, 2.3, 1.2, white);
  body.pset(20, 39.2 + stepL, whiteSh);
  body.ellipse(28.5, 38.6 + stepR, 2.3, 1.2, white);
  body.pset(28, 39.2 + stepR, whiteSh);

  root.composite(body, spinTilt, bodyBob);

  // Round black tuxedo cat head with white muzzle, pink nose, bright eyes & whiskers
  const head = new PixelBuffer();

  // Pointed triangular black cat ears (`headTopRow ~10`)
  head.tri(15.5, 18, 16.5, 10, 21.5, 15, fur);
  head.tri(32.5, 18, 31.5, 10, 26.5, 15, fur);

  // Rounded tuxedo head
  head.ellipse(24, 20.2, 8.2, 6.2, fur);

  head.addOutline(out);

  // Crown & ear highlights (`#3f3f46`) + soft pink inner ears
  head.ellipse(21.5, 16.5, 4.2, 2.2, furHi);
  head.pset(17.5, 13.5, pink);
  head.pset(30.5, 13.5, pink);

  // Iconic inverted-V white tuxedo muzzle & chin (`#ffffff`)
  head.tri(24, 19.5, 18.5, 25.2, 29.5, 25.2, white);
  head.ellipse(24, 23.6, 4.2, 2.2, white);
  head.ellipse(24, 24.8, 3.0, 1.0, whiteSh);

  // Bright expressive golden cat eyes with white catchlights
  for (const ex of [20.2, 27.8]) {
    head.circle(ex, 19.4, 1.8, eyeGold);
    head.circle(ex, 19.4, 1.0, out);
    head.pset(Math.round(ex) - 1, 18.4, white);
  }

  // Cute pink nose & `:3` cat mouth
  head.pset(23.5, 21.5, pink);
  head.pset(24.5, 21.5, pink);
  head.pset(24, 22.0, pink);
  head.pset(22.5, 23.2, out);
  head.pset(24, 22.8, out);
  head.pset(25.5, 23.2, out);

  // Crisp white whiskers extending cleanly across both cheeks
  head.line(12, 21, 16, 22, white, 1);
  head.line(12, 23.5, 16, 23.5, white, 1);
  head.line(32, 22, 36, 21, white, 1);
  head.line(32, 23.5, 36, 23.5, white, 1);

  root.composite(head, spinTilt * 1.2, headBob);

  // Action0/1: Floating `MUSIC_NOTE_SINGLE` & violet-cyan sparkles as Maxwell spins!
  if (f.isAction) {
    const notePalA = { K: out, C: violet };
    const notePalB = { K: out, C: cyan };
    root.stamp(f.isAlt ? 6 : 5, f.isAlt ? 9 : 11, MUSIC_NOTE_SINGLE, notePalA);
    root.stamp(f.isAlt ? 36 : 37, f.isAlt ? 11 : 9, MUSIC_NOTE_SINGLE, notePalB);

    const sparkViolet = { W: white, Y: violet };
    const sparkCyan = { W: white, Y: cyan };
    root.stamp(f.isAlt ? 37 : 35, f.isAlt ? 24 : 26, SPARKLE_4PT, sparkViolet);
    root.stamp(f.isAlt ? 6 : 8, f.isAlt ? 25 : 23, SPARKLE_4PT, sparkCyan);
  }
};

export const CHARACTER_RENDERERS_BATCH_5: Record<Batch5CharacterId, CharacterRenderer> = {
  'gau-meo-pedro': drawGauMeoPedro,
  'ha-ma-moo-deng': drawHaMaMooDeng,
  'cho-this-is-fine': drawChoThisIsFine,
  'meo-an-rau': drawMeoAnRau,
  'meo-xoay-maxwell': drawMeoXoayMaxwell,
};
