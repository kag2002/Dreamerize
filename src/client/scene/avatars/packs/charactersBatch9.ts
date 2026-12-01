import {
  CharacterAnchor,
  CharacterRenderer,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

export type Batch9CharacterId =
  | 'cho-mui-dai'
  | 'meo-cau-co'
  | 'chim-noot-noot'
  | 'vua-slime'
  | 'nguoi-stonks';

export const CHARACTER_ANCHORS_BATCH_9: Record<Batch9CharacterId, CharacterAnchor> = {
  'cho-mui-dai': {
    headTopRow: 8,
    eyeRow: 14,
    eyeCenterCol: 19,
    handCol: 27,
    handRow: 28,
    feetRow: 40,
  },
  'meo-cau-co': {
    headTopRow: 9,
    eyeRow: 18,
    eyeCenterCol: 24,
    handCol: 31,
    handRow: 31,
    feetRow: 40,
  },
  'chim-noot-noot': {
    headTopRow: 7,
    eyeRow: 15,
    eyeCenterCol: 24,
    handCol: 34,
    handRow: 27,
    feetRow: 40,
  },
  'vua-slime': {
    headTopRow: 8,
    eyeRow: 24,
    eyeCenterCol: 24,
    handCol: 36,
    handRow: 30,
    feetRow: 40,
  },
  'nguoi-stonks': {
    headTopRow: 5,
    eyeRow: 13,
    eyeCenterCol: 21,
    handCol: 31,
    handRow: 29,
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
 * 1. Chó Mũi Dài (`cho-mui-dai`)
 * Long-Nose Borzoi ("Let Me Do It For You"): sleek cream/ivory & soft-gold sighthound
 * with silky ear tufts, huge soulful glistening eyes, fluffy white neck bib, slender
 * stepping legs, and a hilariously long tapering snout that stretches EXTRA long in
 * action0/1 toward a tiny red snack cylinder & floating pixel heart!
 */
const drawChoMuiDai: CharacterRenderer = (root, f) => {
  const out = '#291d14';
  const ivoryHi = '#fffbeb';
  const ivory = '#fef3c7';
  const ivorySh = '#fde68a';
  const goldHi = '#fbbf24';
  const gold = '#f59e0b';
  const goldSh = '#d97706';
  const white = '#ffffff';
  const bibSh = '#e2e8f0';
  const nose = '#1c1917';
  const noseHi = '#57534e';
  const canRed = '#ef4444';
  const canDark = '#b91c1c';
  const canLid = '#fde047';
  const heart = '#f43f5e';
  const heartHi = '#fda4af';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 1) : f.bobY;
  const stepA = f.isWalk ? f.stepShift : 0;
  const stepB = f.isWalk ? -f.stepShift : 0;
  const tailWag = f.isAlt ? -1 : 1;

  // 1) Slender sighthound torso, feathery Borzoi tail & stepping legs grounded at feetRow 40
  const body = new PixelBuffer();

  // Far legs (back-left & front-left)
  body.line(14, 31, 13 + stepB, 39, ivorySh, 2);
  body.pset(13 + stepB, 40, ivorySh);
  body.pset(14 + stepB, 40, ivorySh);
  body.line(21, 31, 21 + stepA, 39, ivorySh, 2);
  body.pset(21 + stepA, 40, ivorySh);
  body.pset(22 + stepA, 40, ivorySh);

  // Feathery curved Borzoi tail on the left
  body.line(12, 26, 9, 31 + tailWag, gold, 2);
  body.line(9, 31 + tailWag, 10, 35 + tailWag, ivory, 2);

  // Sleek sighthound body (deep chest tapering to narrow waist)
  body.ellipse(17.5, 27.5, 6.2, 4.4, ivory);
  body.ellipse(21.5, 26.2, 4.5, 4.8, ivory);
  // Silky soft-gold saddle shading along back
  body.ellipse(16.2, 25.0, 4.8, 2.4, gold);
  body.ellipse(15.2, 24.4, 3.0, 1.4, goldHi);
  body.ellipse(18.5, 29.8, 4.2, 1.8, ivorySh);

  // Fluffy white neck bib down chest
  body.ellipse(22.6, 24.8, 3.0, 4.6, white);
  body.ellipse(23.5, 27.2, 2.0, 2.4, bibSh);

  // Near legs (back-right & front-right)
  body.line(16, 30, 16 + stepA, 39, ivory, 2);
  body.pset(16 + stepA, 40, ivory);
  body.pset(17 + stepA, 40, white);
  body.line(23, 30, 24 + stepB, 39, ivory, 2);
  body.pset(24 + stepB, 40, ivory);
  body.pset(25 + stepB, 40, white);

  body.addOutline(out);
  root.composite(body, 0, Math.round(bodyBob * 0.5));

  // 2) Borzoi head, soulful eyes, silky drooping ears & hilariously long tapering snout
  const head = new PixelBuffer();
  const snoutTipX = f.isAction ? (f.isAlt ? 40 : 38) : f.isAlt ? 34 : 33;
  const snoutTipY = f.isAction ? (f.isAlt ? 16 : 17) : 17;

  // Sleek cranium & upper neck
  head.ellipse(18.5, 19.5, 3.8, 4.2, ivory);
  head.ellipse(18.5, 14.2, 4.6, 4.8, ivory);
  head.ellipse(17.6, 11.4, 3.0, 2.2, ivoryHi);

  // Hilariously long tapering sighthound snout extending to the right!
  head.tri(19, 12.6, 19, 18.8, snoutTipX, snoutTipY, ivory);
  head.tri(19, 12.6, 23, 13.8, snoutTipX, snoutTipY - 0.8, ivoryHi);
  head.line(20, 17.8, snoutTipX - 1, snoutTipY + 0.5, ivorySh, 1);
  // Subtle golden bridge stripe down the long snout
  head.line(21, 14, snoutTipX - 4, snoutTipY - 1, goldHi, 1);

  // Silky soft-gold drooping ear tufts framing the back of head
  head.ellipse(13.8, 15.5, 2.3, 4.8, gold);
  head.ellipse(13.2, 13.8, 1.3, 2.4, goldHi);
  head.ellipse(14.5, 17.8, 1.5, 2.6, goldSh);

  // Fluffy cheek ruff
  head.ellipse(18.5, 19.8, 3.0, 2.4, white);

  head.addOutline(out);

  // Glossy black button nose at the very tip of the snout
  head.ellipse(snoutTipX, snoutTipY, 1.6, 1.3, nose);
  head.pset(snoutTipX - 1, snoutTipY - 1, noseHi);
  head.pset(snoutTipX, snoutTipY - 1, white);

  // Huge soulful glistening Borzoi eyes ("didn't I do it for you?")
  head.rect(16, 13, 2, 3, nose);
  head.rect(20, 13, 2, 3, nose);
  head.pset(16, 13, white);
  head.pset(20, 13, white);
  head.pset(17, 15, noseHi);
  head.pset(21, 15, noseHi);

  // Tiny pleading raised eyebrows
  head.pset(16, 11, goldSh);
  head.pset(17, 11, goldSh);
  head.pset(20, 11, goldSh);
  head.pset(21, 11, goldSh);

  root.composite(head, 0, headBob);

  // 3) Action0/1: Tiny red snack cylinder & floating pink pixel heart!
  if (f.isAction) {
    const snack = new PixelBuffer();
    const canX = 41;
    const canY = f.isAlt ? 14 : 15;
    snack.rect(canX, canY, 4, 8, canRed);
    snack.rect(canX + 3, canY, 1, 8, canDark);
    snack.rect(canX, canY, 4, 2, canLid);
    snack.addOutline(out);
    snack.pset(canX + 1, canY + 4, white);
    snack.pset(canX + 2, canY + 4, white);
    root.composite(snack, 0, 0);

    drawPixelHeart(root, 27, f.isAlt ? 4 : 6, heart, heartHi, out);
    root.stamp(34, f.isAlt ? 7 : 9, SPARKLE_4PT, { W: white, Y: goldHi });
  }
};

/**
 * 2. Mèo Cáu Có (`meo-cau-co`)
 * Grumpy Cat (Tardar Sauce): creamy-ivory & toasted cocoa seal-point cat with
 * dark chocolate ear tips and eye-mask patches, piercing grumpy ice-blue eyes,
 * heavy downturned frown mouth, plump seated paws, and comic grumpy storm puff &
 * crimson anger cross-vein in action0/1!
 */
const drawMeoCauCo: CharacterRenderer = (root, f) => {
  const out = '#271710';
  const creamHi = '#fffbeb';
  const cream = '#fef3c7';
  const creamSh = '#fde68a';
  const toast = '#d6b89c';
  const toastSh = '#b08968';
  const cocoa = '#78350f';
  const cocoaDark = '#451a03';
  const iceBlue = '#38bdf8';
  const iceHi = '#bae6fd';
  const pinkNose = '#f472b6';
  const stormHi = '#64748b';
  const storm = '#475569';
  const stormSh = '#334155';
  const anger = '#ef4444';
  const angerHi = '#fca5a5';
  const white = '#ffffff';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headShakeX = f.isAction ? (f.isAlt ? 1 : -1) : 0;
  const headBob = f.isAction ? 0 : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // 1) Plump seated seal-point body, curled cocoa tail & grounded paws at feetRow 40
  const body = new PixelBuffer();

  // Curled dark-cocoa tail on the left
  body.ellipse(13.5, 36.0 + (f.isAlt ? -1 : 0), 3.6, 2.2, cocoa);
  body.ellipse(12.2, 35.6 + (f.isAlt ? -1 : 0), 2.0, 1.4, cocoaDark);

  // Plump seated torso
  body.ellipse(24.0, 31.5, 8.6, 7.2, toast);
  body.ellipse(21.5, 29.0, 5.0, 3.6, cream);
  body.ellipse(28.5, 33.5, 4.6, 4.0, toastSh);
  // Fluffy cream chest bib
  body.ellipse(24.0, 31.2, 4.8, 5.2, cream);
  body.ellipse(24.0, 33.8, 3.6, 2.4, creamSh);

  // Grounded hind/front seated paws at feetRow 40
  body.ellipse(17.5, 38.8 + stepL, 3.0, 1.8, cream);
  body.ellipse(17.5, 39.6 + stepL, 2.4, 1.0, toast);
  body.ellipse(30.5, 38.8 + stepR, 3.0, 1.8, cream);
  body.ellipse(30.5, 39.6 + stepR, 2.4, 1.0, toastSh);

  body.addOutline(out);

  // Grumpy front paws (planted firmly or crossed tightly across chest in action!)
  const paws = new PixelBuffer();
  if (f.isAction) {
    paws.ellipse(21.5, 32.5, 3.4, 2.0, toast);
    paws.ellipse(26.5, 32.5, 3.4, 2.0, cocoa);
    paws.ellipse(20.5, 32.0, 1.8, 1.2, cream);
    paws.ellipse(27.5, 32.0, 1.8, 1.2, toast);
  } else {
    paws.ellipse(20.5, 36.2 + stepR, 2.4, 2.0, cream);
    paws.ellipse(27.5, 36.2 + stepL, 2.4, 2.0, cream);
    paws.pset(20, 37 + stepR, toast);
    paws.pset(28, 37 + stepL, toast);
  }
  paws.addOutline(out);
  body.composite(paws, 0, 0);

  root.composite(body, 0, bodyBob);

  // 2) Iconic Grumpy Cat head with seal-point ear tips, eye-masks, ice-blue eyes & heavy frown
  const head = new PixelBuffer();

  // Wide triangular cat ears
  head.tri(14.0, 17.0, 14.5, 8.5, 20.5, 12.5, cocoa);
  head.tri(34.0, 17.0, 33.5, 8.5, 27.5, 12.5, cocoa);
  // Chubby cream/toast face
  head.ellipse(24.0, 18.2, 9.6, 6.8, cream);
  head.ellipse(21.5, 14.8, 5.2, 2.8, creamHi);
  head.ellipse(29.0, 20.2, 4.6, 3.2, toast);
  head.ellipse(19.0, 20.2, 4.2, 2.8, toast);

  head.addOutline(out);

  // Inner ear shading & dark cocoa tips
  head.tri(15.6, 15.0, 15.8, 10.6, 18.8, 13.0, toast);
  head.tri(32.4, 15.0, 32.2, 10.6, 29.2, 13.0, toast);
  head.pset(15, 10, cocoaDark);
  head.pset(33, 10, cocoaDark);

  // Iconic dark-cocoa seal-point eye-mask patches
  head.ellipse(19.0, 18.0, 3.3, 2.8, cocoa);
  head.ellipse(29.0, 18.0, 3.3, 2.8, cocoa);
  head.ellipse(24.0, 14.2, 2.6, 1.4, toastSh);

  // Cream muzzle puff & downturned grumpy cheeks
  head.ellipse(24.0, 21.6, 4.8, 2.6, creamHi);
  head.ellipse(24.0, 22.8, 3.6, 1.6, creamSh);

  // Piercing grumpy ice-blue eyes with heavy slanted brow lids
  head.ellipse(19.2, 18.2, 1.7, 1.5, iceBlue);
  head.ellipse(28.8, 18.2, 1.7, 1.5, iceBlue);
  head.pset(19, 18, out);
  head.pset(29, 18, out);
  head.pset(18, 17, iceHi);
  head.pset(28, 17, iceHi);
  // Heavy scowling eyelids angled inward
  head.line(17, 16, 21, 17, cocoaDark, 1);
  head.line(31, 16, 27, 17, cocoaDark, 1);

  // Tiny pink nose + unmistakable heavy downturned Tardar Sauce frown!
  head.pset(24, 20, pinkNose);
  head.line(21, 22, 23, 21, out, 1);
  head.line(24, 21, 27, 22, out, 1);
  head.pset(20, 23, out);
  head.pset(28, 23, out);

  root.composite(head, headShakeX, headBob);

  // 3) Action0/1: Dark grumpy storm puff cloud & comic crimson anger cross-vein!
  if (f.isAction) {
    const cloud = new PixelBuffer();
    const cx = f.isAlt ? 9 : 8;
    const cy = f.isAlt ? 6 : 7;
    cloud.ellipse(cx, cy, 4.2, 2.4, storm);
    cloud.ellipse(cx - 2.2, cy + 0.6, 2.4, 1.8, stormSh);
    cloud.ellipse(cx + 2.4, cy + 0.4, 2.6, 1.8, stormSh);
    cloud.ellipse(cx - 0.5, cy - 1.0, 2.5, 1.4, stormHi);
    cloud.addOutline(out);
    cloud.pset(cx, cy + 3, '#facc15');
    cloud.pset(cx - 1, cy + 4, '#facc15');
    root.composite(cloud, 0, 0);

    // Comic crimson anger cross-vein (top-right)
    const ax = f.isAlt ? 38 : 37;
    const ay = f.isAlt ? 7 : 8;
    root.stamp(
      ax,
      ay,
      [
        '.R...R.',
        '..R.R..',
        'R.....R',
        '..R.R..',
        '.R...R.',
      ],
      { R: anger }
    );
    root.pset(ax + 3, ay, angerHi);
    root.pset(ax + 3, ay + 4, angerHi);
    root.pset(ax + 6, ay + 2, white);
  }
};

/**
 * 3. Chim Noot Noot (`chim-noot-noot`)
 * Noot Noot Penguin (Pingu): smooth tuxedo-black chibi penguin with crisp round white
 * belly, stubby flapping flippers, orange webbed feet, and bright vermilion-red trumpet
 * beak! In action0/1, tilts head up with dramatic wide-open dark ring pupils and flares
 * its red beak HUGE like a megaphone horn blasting crimson-gold "NOOT!" sonic waves!
 */
const drawChimNootNoot: CharacterRenderer = (root, f) => {
  const out = '#090d16';
  const tuxHi = '#334155';
  const tux = '#1e293b';
  const tuxSh = '#0f172a';
  const white = '#ffffff';
  const bellySh = '#cbd5e1';
  const beak = '#ef4444';
  const beakHi = '#f97316';
  const beakSh = '#b91c1c';
  const beakIn = '#7f1d1d';
  const feetHi = '#fdba74';
  const feet = '#f97316';
  const feetSh = '#c2410c';
  const sonicGold = '#facc15';
  const sonicRed = '#f87171';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // 1) Orange webbed feet grounded at feetRow 40 + smooth tuxedo body + white belly
  const body = new PixelBuffer();

  // Orange webbed feet
  body.ellipse(18.5, 39.0 + stepL, 3.2, 1.5, feet);
  body.ellipse(17.8, 38.4 + stepL, 1.6, 0.8, feetHi);
  body.ellipse(27.5, 39.0 + stepR, 3.2, 1.5, feet);
  body.ellipse(27.8, 39.6 + stepR, 2.0, 0.8, feetSh);

  // Smooth plump tuxedo-black body
  body.ellipse(23.0, 29.5, 9.2, 9.2, tux);
  body.ellipse(20.0, 26.0, 5.2, 4.8, tuxHi);
  body.ellipse(27.5, 33.5, 4.8, 4.6, tuxSh);

  // Stubby flippers (flapping excitedly upward in action0/1!)
  if (f.isAction) {
    const flapY = f.isAlt ? 21.5 : 23.0;
    body.tri(15, 25, 9, flapY, 13, 28, tux);
    body.tri(31, 25, 37, flapY, 33, 28, tuxSh);
  } else {
    const swing = f.isWalk ? f.stepShift : f.isAlt ? 1 : 0;
    body.ellipse(13.2, 28.5 + swing, 2.2, 4.2, tux);
    body.ellipse(32.8, 28.5 - swing, 2.2, 4.2, tuxSh);
  }

  body.addOutline(out);

  // Crisp round snow-white belly
  body.ellipse(23.0, 30.2, 6.2, 7.2, white);
  body.ellipse(24.5, 34.4, 4.4, 2.6, bellySh);

  root.composite(body, 0, bodyBob);

  // 2) Smooth penguin head, eyes & vermilion-red trumpet beak!
  const head = new PixelBuffer();

  head.ellipse(23.0, 15.0, 8.4, 7.2, tux);
  head.ellipse(20.5, 11.6, 4.8, 3.2, tuxHi);
  head.ellipse(27.0, 18.0, 4.4, 3.2, tuxSh);
  head.addOutline(out);

  // Eyes: cute glossy eyes in idle/walk vs. dramatic wide-open ring pupils in action0/1!
  if (f.isAction) {
    // Iconic shell-shocked Noot Noot wide white eyes with pinpoint pupils
    head.circle(18.5, 13.5, 2.4, white);
    head.circle(25.5, 13.5, 2.4, white);
    head.pset(19, 13, out);
    head.pset(26, 13, out);
  } else {
    head.circle(19.0, 14.5, 1.9, white);
    head.circle(26.5, 14.5, 1.9, white);
    head.pset(19, 14, out);
    head.pset(20, 15, out);
    head.pset(26, 14, out);
    head.pset(27, 15, out);
    head.pset(18, 13, white);
    head.pset(25, 13, white);
  }

  // Vermilion-red trumpet beak (cute pointed horn vs. HUGE flared megaphone NOOT horn!)
  const beakBuf = new PixelBuffer();
  if (f.isAction) {
    const flare = f.isAlt ? 1 : 0;
    // Huge flared megaphone horn pointing right-upward!
    beakBuf.tri(23, 17, 36 + flare, 11, 36 + flare, 22 + flare, beak);
    beakBuf.tri(23, 17, 36 + flare, 11, 32, 14, beakHi);
    beakBuf.tri(24, 19, 36 + flare, 22 + flare, 32, 20, beakSh);
    beakBuf.ellipse(36 + flare, 16.5 + flare * 0.5, 2.6, 5.4, beak);
    beakBuf.addOutline(out);
    // Dark crimson open horn interior
    beakBuf.ellipse(36 + flare, 16.5 + flare * 0.5, 1.4, 3.8, beakIn);
    beakBuf.pset(28, 15, beakHi);
    beakBuf.pset(30, 14, beakHi);
  } else {
    // Cute rounded trumpet horn pointing slightly right
    beakBuf.tri(21, 16, 21, 20, 29, 18, beak);
    beakBuf.ellipse(23.0, 18.0, 2.4, 2.0, beak);
    beakBuf.ellipse(22.5, 17.2, 1.4, 1.0, beakHi);
    beakBuf.addOutline(out);
    beakBuf.pset(28, 18, beakSh);
  }
  head.composite(beakBuf, 0, 0);

  root.composite(head, f.isAction ? -1 : 0, headBob);

  // 3) Action0/1: Blasting crimson-gold "NOOT!" sonic shockwave arcs!
  if (f.isAction) {
    const waveX = f.isAlt ? 40 : 39;
    // Inner gold shockwave arc
    root.line(waveX, 11, waveX + 2, 15, sonicGold, 1);
    root.line(waveX + 2, 15, waveX, 20, sonicGold, 1);
    // Outer crimson shockwave arc
    root.line(waveX + 3, 9, waveX + 5, 15, sonicRed, 1);
    root.line(waveX + 5, 15, waveX + 3, 22, sonicRed, 1);
    root.stamp(40, f.isAlt ? 4 : 5, SPARKLE_4PT, { W: white, Y: sonicGold });
  }
};

/**
 * 4. Vua Slime (`vua-slime`)
 * Slime King: gleaming translucent-shaded RPG royal slime wearing an ornate
 * gleaming 3-point golden crown inlaid with ruby & violet gems! Happy squishy eyes,
 * rosy blush cheeks, jelly squash/stretch animation, and bouncing cyan mini-droplets
 * + royal gold crown sparkles in action0/1!
 */
const drawVuaSlime: CharacterRenderer = (root, f) => {
  const out = '#083344';
  const slimeSpec = '#a5f3fc';
  const slimeHi = '#22d3ee';
  const slime = '#06b6d4';
  const slimeSh = '#0e7490';
  const slimeDeep = '#155e75';
  const goldHi = '#fde047';
  const gold = '#fbbf24';
  const goldSh = '#d97706';
  const ruby = '#f43f5e';
  const violet = '#a855f7';
  const blush = '#fda4af';
  const white = '#ffffff';

  // Squash & stretch kinematics grounded at feetRow 40 (leaps upward on action1!)
  let rx = 13.5;
  let ry = 10.5;
  let jumpY = 0;

  if (f.isAction) {
    if (f.isAlt) {
      rx = 11.8;
      ry = 12.0;
      jumpY = -4;
    } else {
      rx = 14.8;
      ry = 9.0;
      jumpY = 0;
    }
  } else if (f.isWalk) {
    if (f.isAlt) {
      rx = 14.4;
      ry = 9.6;
      jumpY = 0;
    } else {
      rx = 12.4;
      ry = 11.4;
      jumpY = -2;
    }
  } else if (f.isAlt) {
    rx = 14.2;
    ry = 9.8;
    jumpY = 0;
  }

  const baseBottom = 40 + jumpY;
  const cy = baseBottom - ry;
  const cx = 24;

  // Subtle shadow puddle beneath Slime King when airborne
  if (jumpY < 0) {
    root.ellipse(24, 40, 9.5, 1.2, slimeDeep);
  }

  // 1) Translucent-shaded RPG royal slime body
  const body = new PixelBuffer();

  // Main rounded dome + wide squishy jelly base
  body.ellipse(cx, cy + 1.2, rx, ry - 0.8, slime);
  body.ellipse(cx, cy - ry * 0.25, rx * 0.72, ry * 0.72, slime);
  // Subtle lower jelly cheeks resting on ground
  body.ellipse(cx - rx * 0.52, baseBottom - 3.0, 4.2, 3.0, slime);
  body.ellipse(cx + rx * 0.52, baseBottom - 3.0, 4.2, 3.0, slime);

  // 3-tier translucent cel shading (bottom pool shadow + upper dome glow + specular highlight)
  body.ellipse(cx + 1.5, baseBottom - 2.6, rx * 0.82, 2.8, slimeSh);
  body.ellipse(cx + 2.5, baseBottom - 1.8, rx * 0.65, 1.5, slimeDeep);
  body.ellipse(cx - 2.2, cy - ry * 0.25, rx * 0.56, ry * 0.48, slimeHi);
  body.ellipse(cx - 4.5, cy - ry * 0.35, 3.2, 2.0, slimeSpec);
  body.pset(Math.round(cx - 6), Math.round(cy - ry * 0.45), white);
  body.pset(Math.round(cx - 5), Math.round(cy - ry * 0.5), white);

  body.addOutline(out);

  // Rosy blush cheeks + happy squishy dark eyes + cute smile
  const eyeY = Math.round(cy + 1.5);
  body.ellipse(cx - 5.5, eyeY + 2, 1.8, 1.0, blush);
  body.ellipse(cx + 5.5, eyeY + 2, 1.8, 1.0, blush);

  if (f.isAction) {
    // Cheerful `^ ^` happy leaping arcs
    body.pset(cx - 5, eyeY, out);
    body.pset(cx - 4, eyeY - 1, out);
    body.pset(cx - 3, eyeY, out);
    body.pset(cx + 3, eyeY, out);
    body.pset(cx + 4, eyeY - 1, out);
    body.pset(cx + 5, eyeY, out);
    // Open happy smile
    body.rect(cx - 2, eyeY + 2, 5, 2, out);
    body.rect(cx - 1, eyeY + 3, 3, 1, ruby);
  } else {
    // Gleaming round dark eyes with white specular glints
    body.rect(cx - 5, eyeY - 1, 2, 3, out);
    body.rect(cx + 3, eyeY - 1, 2, 3, out);
    body.pset(cx - 5, eyeY - 1, white);
    body.pset(cx + 3, eyeY - 1, white);
    // Cute `:3` royal smile
    body.pset(cx - 2, eyeY + 2, out);
    body.pset(cx - 1, eyeY + 3, out);
    body.pset(cx, eyeY + 2, out);
    body.pset(cx + 1, eyeY + 3, out);
    body.pset(cx + 2, eyeY + 2, out);
  }

  root.composite(body, 0, 0);

  // 2) Ornate gleaming 3-point golden crown inlaid with ruby & violet gems!
  const crown = new PixelBuffer();
  const crownLift = f.isAction && f.isAlt ? -2 : 0;
  const crownBaseY = Math.round(cy - ry + 1) + crownLift;

  // 3 golden prongs + royal band
  crown.rect(cx - 6, crownBaseY - 3, 13, 4, gold);
  crown.tri(cx - 6, crownBaseY - 2, cx - 7, crownBaseY - 8, cx - 3, crownBaseY - 3, gold);
  crown.tri(cx - 2, crownBaseY - 3, cx, crownBaseY - 9, cx + 2, crownBaseY - 3, goldHi);
  crown.tri(cx + 3, crownBaseY - 3, cx + 7, crownBaseY - 8, cx + 6, crownBaseY - 2, goldSh);

  // Shading along crown rim
  crown.rect(cx - 5, crownBaseY - 2, 4, 2, goldHi);
  crown.rect(cx + 3, crownBaseY - 1, 3, 2, goldSh);
  crown.addOutline(out);

  // Ruby center gem + flanking violet gems
  crown.rect(cx - 1, crownBaseY - 2, 2, 2, ruby);
  crown.pset(cx - 1, crownBaseY - 2, white);
  crown.pset(cx - 4, crownBaseY - 2, violet);
  crown.pset(cx + 4, crownBaseY - 2, violet);
  // Crown prong tip glints
  crown.pset(cx, crownBaseY - 8, white);
  crown.pset(cx - 6, crownBaseY - 7, goldHi);

  root.composite(crown, 0, 0);

  // 3) Action0/1: Bouncing cyan mini-droplets & royal gold crown sparkles!
  if (f.isAction) {
    const drop = new PixelBuffer();
    const dropY = f.isAlt ? 30 : 35;
    drop.ellipse(8, dropY, 2.2, 2.0, slime);
    drop.pset(7, dropY - 1, slimeSpec);
    drop.ellipse(40, dropY + (f.isAlt ? 2 : -2), 2.2, 2.0, slimeHi);
    drop.pset(39, dropY + (f.isAlt ? 1 : -3), white);
    drop.addOutline(out);
    root.composite(drop, 0, 0);

    root.stamp(6, f.isAlt ? 8 : 11, SPARKLE_4PT, { W: white, Y: goldHi });
    root.stamp(37, f.isAlt ? 9 : 6, SPARKLE_4PT, { W: white, Y: goldHi });
  }
};

/**
 * 5. Người Stonks (`nguoi-stonks`)
 * Stonks Man (Meme Man): surrealist smooth pale-silver/alabaster mannequin head
 * with crisp sculpted shading, calm straight nose & faint confident smirk, wearing a
 * sharp charcoal navy-black business suit, white shirt triangle & crimson necktie!
 * Next to/behind him rises a jagged ascending neon emerald-green zig-zag STONKS arrow
 * that rockets sharply upward in action0/1 with bright green glow & gold glints!
 */
const drawNguoiStonks: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const manHi = '#f8fafc';
  const man = '#e2e8f0';
  const manMid = '#cbd5e1';
  const manSh = '#94a3b8';
  const suitHi = '#334155';
  const suit = '#1e293b';
  const suitSh = '#0f172a';
  const white = '#ffffff';
  const shirtSh = '#e2e8f0';
  const tieHi = '#f87171';
  const tie = '#ef4444';
  const tieSh = '#b91c1c';
  const stonkGlow = '#bbf7d0';
  const stonkHi = '#4ade80';
  const stonk = '#22c55e';
  const stonkSh = '#15803d';
  const gold = '#facc15';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const stepL = f.isWalk ? f.stepShift : 0;
  const stepR = f.isWalk ? -f.stepShift : 0;

  // 1) Jagged ascending neon emerald-green STONKS arrow rising behind & right of Meme Man!
  const arrow = new PixelBuffer();
  const arrowPeakY = f.isAction ? (f.isAlt ? 6 : 8) : f.isAlt ? 13 : 14;
  const arrowPeakX = f.isAction ? 42 : 40;

  // Ascending zig-zag chart line (lower-left behind suit -> sharp surge top-right)
  arrow.line(5, 36, 11, 31, stonkSh, 2);
  arrow.line(11, 31, 14, 33, stonk, 2);
  arrow.line(25, 29, 31, 24, stonk, 2);
  arrow.line(31, 24, 34, 26, stonkHi, 2);
  arrow.line(34, 26, arrowPeakX - 1, arrowPeakY + 2, stonk, 3);

  // Crisp big ascending arrowhead pointing top-right
  arrow.tri(
    arrowPeakX + 2,
    arrowPeakY - 1,
    arrowPeakX - 6,
    arrowPeakY + 1,
    arrowPeakX + 1,
    arrowPeakY + 7,
    stonkHi
  );
  arrow.addOutline(out);

  // Neon emerald core highlights along the surging chart line
  arrow.line(34, 26, arrowPeakX, arrowPeakY + 1, f.isAction ? stonkGlow : stonkHi, 1);
  arrow.pset(arrowPeakX + 1, arrowPeakY, f.isAction ? white : stonkGlow);
  root.composite(arrow, 0, 0);

  // 2) Sharp charcoal navy-black business suit, slacks grounded at feetRow 40 & crimson tie
  const body = new PixelBuffer();
  const cx = 20;

  // Dress slacks & polished shoes grounded at feetRow 40
  body.rect(cx - 4, 33, 3, 6 + stepL, suit);
  body.rect(cx + 1, 33, 3, 6 + stepR, suitSh);
  body.rect(cx - 5, 39 + stepL, 4, 2, suitSh);
  body.rect(cx + 1, 39 + stepR, 4, 2, suitSh);

  // Tailored charcoal suit torso
  body.rect(cx - 7, 22, 14, 12, suit);
  body.ellipse(cx, 23.0, 7.6, 2.6, suit);
  body.rect(cx - 6, 22, 4, 10, suitHi);
  body.rect(cx + 4, 23, 3, 10, suitSh);

  // Left arm resting cleanly by side
  body.rect(cx - 9, 23, 3, 8, suit);
  body.ellipse(cx - 8, 32, 1.5, 1.4, man);

  // Right arm: resting in idle/walk, or raised in confident "STONKS!" presenter gesture in action!
  if (f.isAction) {
    body.line(cx + 6, 25, cx + 11, 21 - (f.isAlt ? 1 : 0), suitHi, 3);
    body.ellipse(cx + 12, 20 - (f.isAlt ? 1 : 0), 1.8, 1.6, manHi);
  } else {
    body.rect(cx + 6, 23, 3, 8, suitSh);
    body.ellipse(cx + 7.5, 32, 1.5, 1.4, manMid);
  }

  body.addOutline(out);

  // Crisp white dress shirt V-triangle & bold crimson necktie
  body.tri(cx - 3, 21, cx + 3, 21, cx, 29, white);
  body.pset(cx + 2, 22, shirtSh);
  // Crimson tie knot & blade
  body.rect(cx - 1, 22, 2, 2, tieHi);
  body.line(cx, 24, cx, 30, tie, 2);
  body.pset(cx, 31, tieSh);
  body.pset(cx - 1, 24, tieHi);

  root.composite(body, 0, bodyBob);

  // 3) Surrealist smooth pale-silver / alabaster mannequin head
  const head = new PixelBuffer();
  head.ellipse(cx, 13.0, 6.2, 7.4, man);
  // Crisp 3D-sculpt cel shading
  head.ellipse(cx - 1.8, 10.2, 3.4, 3.6, manHi);
  head.ellipse(cx + 2.6, 15.2, 3.2, 4.4, manMid);
  head.ellipse(cx + 3.5, 16.5, 2.0, 3.2, manSh);
  // Smooth mannequin neck
  head.rect(cx - 2, 19, 4, 3, manMid);

  head.addOutline(out);

  // Calm surrealist mannequin eyes, straight sculpted nose ridge & confident Meme Man smirk
  head.pset(cx - 3, 12, manSh);
  head.pset(cx - 2, 12, out);
  head.pset(cx - 1, 12, manSh);
  head.pset(cx + 1, 12, manSh);
  head.pset(cx + 2, 12, out);
  head.pset(cx + 3, 12, manSh);

  // Straight sculpted nose bridge
  head.line(cx, 12, cx, 15, manMid, 1);
  head.pset(cx + 1, 15, manSh);

  // Faint confident Meme Man smirk
  head.pset(cx - 2, 17, manSh);
  head.pset(cx - 1, 17, out);
  head.pset(cx, 17, out);
  head.pset(cx + 1, 17, out);
  head.pset(cx + 2, 16, manSh);

  root.composite(head, 0, headBob);

  // 4) Action0/1: Gold profit glints & emerald surge sparkles!
  if (f.isAction) {
    root.stamp(32, f.isAlt ? 4 : 6, SPARKLE_4PT, { W: white, Y: gold });
    root.stamp(39, f.isAlt ? 15 : 17, SPARKLE_4PT, { W: stonkGlow, Y: stonkHi });
    root.pset(45, f.isAlt ? 10 : 12, gold);
  }
};

export const CHARACTER_RENDERERS_BATCH_9: Record<Batch9CharacterId, CharacterRenderer> = {
  'cho-mui-dai': drawChoMuiDai,
  'meo-cau-co': drawMeoCauCo,
  'chim-noot-noot': drawChimNootNoot,
  'vua-slime': drawVuaSlime,
  'nguoi-stonks': drawNguoiStonks,
};
