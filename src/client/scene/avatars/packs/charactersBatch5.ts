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
    headTopRow: 13,
    eyeRow: 20,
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
 * Glossy dark-plum/slate baby pygmy hippo with squat barrel body, bright wet-skin shine,
 * rosy pink cheeks & wide bulbous snout, hilarious chomp mouth + water droplets on action!
 */
const drawHaMaMooDeng: CharacterRenderer = (root, f) => {
  const out = '#271724';
  const hippo = '#706073';
  const hippoHi = '#8d7b90';
  const hippoSh = '#524355';
  const rose = '#fb7185';
  const roseHi = '#fda4af';
  const throat = '#881337';
  const shine = '#f1f5f9';
  const splash = '#38bdf8';
  const splashHi = '#bae6fd';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 1) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -2 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Squat plump glossy hippo body + stubby legs
  const body = new PixelBuffer();
  body.ellipse(18 + stepL, 38.5, 3.0, 2.0, hippoSh);
  body.ellipse(30 - stepR, 38.5, 3.0, 2.0, hippoSh);
  body.ellipse(24, 32, 10.6, 7.2, hippo);
  body.ellipse(21, 29, 6.2, 3.6, hippoHi);
  body.ellipse(28, 35, 5.8, 3.4, hippoSh);
  body.ellipse(24, 34.5, 5.2, 3.2, roseHi);
  // Stubby flipper legs on sides
  body.ellipse(14, 32, 2.4, 2.4, hippo);
  body.ellipse(34, 32, 2.4, 2.4, hippoSh);
  body.addOutline(out);
  // Wet glossy water sheen streaks
  body.line(17, 27, 21, 26, shine, 1);
  body.pset(18, 26, '#ffffff');
  root.composite(body, 0, bodyBob);

  // Broad shiny hippo head + wide snout + rosy cheeks + small round ears
  const head = new PixelBuffer();
  const earWig = f.isAlt ? -1 : 0;
  head.circle(16, 13 + earWig, 2.2, hippo);
  head.circle(32, 13 + earWig, 2.2, hippo);
  head.ellipse(24, 19, 9.2, 6.4, hippo);
  head.ellipse(24, 23, 10.8, 4.8, hippo);
  if (f.isAction) {
    head.ellipse(24, 26 + (f.isAlt ? 1 : 0), 8.2, 3.6, hippoSh);
  }
  head.addOutline(out);

  head.ellipse(22, 15.5, 5.6, 2.6, hippoHi);
  head.pset(16, 13 + earWig, roseHi);
  head.pset(32, 13 + earWig, roseHi);
  // Glossy wet highlight on forehead & snout
  head.line(21, 14, 26, 14, shine, 1);
  head.pset(22, 14, '#ffffff');
  head.line(21, 20, 26, 20, shine, 1);

  // Iconic Moo Deng rosy cheeks!
  head.ellipse(15.5, 22, 2.5, 1.6, roseHi);
  head.ellipse(32.5, 22, 2.5, 1.6, roseHi);

  // Shiny dark eyes + wide nostrils
  for (const ex of [18.5, 29.5]) {
    head.circle(ex, 17, 1.6, '#09090b');
    head.pset(Math.round(ex) - 1, 16, '#ffffff');
  }
  head.ellipse(20.5, 21, 1.2, 0.9, out);
  head.ellipse(27.5, 21, 1.2, 0.9, out);

  if (f.isAction) {
    const openH = f.isAlt ? 3.2 : 4.2;
    head.ellipse(24, 24.5, 6.5, openH, rose);
    head.ellipse(24, 23.8, 4.8, openH * 0.6, throat);
    head.ellipse(24, 26.2, 3.4, 1.3, roseHi);
    head.pset(19, 23, '#ffffff');
    head.pset(29, 23, '#ffffff');
  } else {
    head.line(20, 24, 28, 24, out, 1);
    head.ellipse(24, 24.5, 2.0, 0.9, roseHi);
  }
  root.composite(head, 0, headBob);

  if (f.isAction) {
    const dropShift = f.isAlt ? -2 : 0;
    for (const [dx, dy] of [[8, 17 + dropShift], [10, 27 - dropShift], [39, 16 - dropShift], [38, 27 + dropShift]] as const) {
      root.pset(dx, dy - 1, splashHi);
      root.rect(dx, dy, 2, 2, splash);
      root.pset(dx + 1, dy + 1, '#ffffff');
    }
  }
};

/**
 * 3. Chó This Is Fine (`cho-this-is-fine`)
 * KC Green "This Is Fine" cartoon hound: CONNECTED head-neck-torso (no floating gap!),
 * small round black bowler hat, huge blank white eyes + pinpoint pupils, floppy ears,
 * seated behind a brown wooden desk holding a steaming white coffee mug amidst flames!
 */
const drawChoThisIsFine: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const fur = '#f5d08a';
  const furHi = '#fde68a';
  const furSh = '#d97706';
  const desk = '#92400e';
  const deskHi = '#b45309';
  const deskDk = '#78350f';
  const mug = '#ffffff';
  const mugSh = '#cbd5e1';
  const flameRed = '#ef4444';
  const flameOrg = '#f97316';
  const flameYel = '#fde047';

  const bodyBob = f.isAction ? 0 : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? 0 : 1) : f.bobY;

  if (f.isAction) {
    const flicker = f.isAlt ? 1 : -1;
    root.tri(4, 42, 9, 20 + flicker, 14, 42, flameRed);
    root.tri(6, 42, 9, 25 + flicker, 12, 42, flameOrg);
    root.tri(34, 42, 39, 19 - flicker, 44, 42, flameRed);
    root.tri(36, 42, 39, 24 - flicker, 42, 42, flameOrg);
  }

  // Connected hound neck + torso + wooden desk + steaming mug!
  const body = new PixelBuffer();
  // Sturdy connected neck & shoulders bridging cleanly up to y=19!
  body.rect(19, 19, 10, 12, fur);
  body.ellipse(24, 28, 7.8, 6.2, fur);
  body.ellipse(22, 27, 4.5, 3.8, furHi);
  // Arm holding mug over desk
  const mugLift = f.isAction && f.isAlt ? -1 : 0;
  body.line(29, 27, 33, 28 + mugLift, furSh, 3);
  // Wooden table surface in front of torso
  body.rect(10, 32, 28, 8, desk);
  body.rect(11, 32, 26, 2, deskHi);
  body.rect(12, 35, 24, 5, deskDk);
  // White coffee mug sitting clearly on the desk!
  body.rect(30, 26 + mugLift, 6, 6, mug);
  body.rect(34, 27 + mugLift, 2, 5, mugSh);
  body.rect(36, 27 + mugLift, 2, 4, mug);
  body.addOutline(out);
  body.pset(36, 29 + mugLift, out);
  body.rect(31, 26 + mugLift, 4, 1, '#451a03');
  root.composite(body, 0, bodyBob);

  // Steam rising from mug
  const sy = f.isAlt ? 21 : 22;
  root.pset(32 + (f.isAlt ? 1 : 0), sy + mugLift, '#f8fafc');
  root.pset(33 - (f.isAlt ? 1 : 0), sy - 2 + mugLift, '#e2e8f0');

  // Hound head overlapping cleanly onto neck + classic black bowler hat!
  const head = new PixelBuffer();
  // Floppy ears
  head.ellipse(15.5, 19.5, 2.5, 4.5, furSh);
  head.ellipse(32.5, 19.5, 2.5, 4.5, furSh);
  // Head oval
  head.ellipse(24, 17, 7.6, 6.2, fur);
  // Iconic round black bowler hat!
  head.ellipse(24, 9.5, 4.6, 3.4, '#18181b');
  head.rect(17, 10, 14, 2, '#18181b');
  head.addOutline(out);

  head.ellipse(22, 14, 4.4, 3.0, furHi);
  head.rect(19, 10, 10, 1, '#52525b');
  // Big round wide blank white eyes with pinpoint black pupils!
  for (const ex of [20.5, 27.5]) {
    head.circle(ex, 16, 2.4, '#09090b');
    head.circle(ex, 16, 1.9, '#ffffff');
    head.pset(Math.round(ex), 16, '#09090b');
  }
  head.ellipse(24, 19, 1.6, 1.1, '#09090b');
  head.line(21.5, 21, 26.5, 21, out, 1);
  head.pset(21, 20.5, out);
  head.pset(27, 20.5, out);
  if (f.isAction) {
    head.pset(29, 13, '#38bdf8');
    head.pset(29, 14, '#bae6fd');
  }
  root.composite(head, 0, headBob);

  if (f.isAction) {
    const f1 = f.isAlt ? 0 : -2;
    const f2 = f.isAlt ? -2 : 0;
    for (const [cx, baseY, tipY] of [[10, 42, 31 + f1], [16, 42, 35 + f2], [24, 42, 36 + f1], [32, 42, 35 + f2], [38, 42, 31 + f1]] as const) {
      root.tri(cx - 3, baseY, cx, tipY, cx + 3, baseY, flameRed);
      root.tri(cx - 2, baseY, cx, tipY + 2, cx + 2, baseY, flameOrg);
      root.tri(cx - 1, baseY, cx, tipY + 4, cx + 1, baseY, flameYel);
    }
  }
};

/**
 * 4. Mèo Ăn Rau (`meo-an-rau`)
 * Smudge the Cat at the dinner table: crisp white tablecloth below y=30, fluffy white cat
 * shoulders & flat-eared glaring face clearly above table, and clean white salad plate with
 * bright green lettuce & cherry tomatoes sitting ON the table!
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
  const tomato = '#ef4444';

  const bodyBob = f.isAction ? 0 : f.bobY;
  const leanX = f.isAction ? (f.isAlt ? -2 : -1) : 0;
  const leanY = f.isAction ? -1 : f.bobY;

  // Cat shoulders sitting BEHIND table
  const shoulders = new PixelBuffer();
  shoulders.ellipse(24 + leanX * 0.4, 28, 7.6, 5.5, white);
  shoulders.ellipse(27 + leanX * 0.4, 29, 4.5, 3.8, whiteSh);
  shoulders.addOutline(out);
  root.composite(shoulders, 0, bodyBob);

  // Flared white cat head with flat annoyed ears & iconic scrunched Smudge expression!
  const head = new PixelBuffer();
  head.tri(14, 16, 11, 11, 20, 13, white);
  head.tri(34, 16, 37, 11, 28, 13, white);
  head.ellipse(24, 18.5, 9.2, 6.2, white);
  head.ellipse(16, 20, 2.8, 2.0, white);
  head.ellipse(32, 20, 2.8, 2.0, white);
  head.addOutline(out);

  head.ellipse(28, 20, 4.4, 2.8, whiteSh);
  head.tri(14.5, 14.5, 13, 12.2, 18.5, 13.5, pinkHi);
  head.tri(33.5, 14.5, 35, 12.2, 29.5, 13.5, pink);

  // Heavy furrowed squinting offended eyes
  head.line(16, 16, 21, 17, out, 1);
  head.rect(17, 17, 3, 1, '#fef08a');
  head.pset(19, 17, out);
  head.line(32, 16, 27, 17, out, 1);
  head.rect(28, 17, 3, 1, '#fef08a');
  head.pset(29, 17, out);
  // Scrunched pink nose + open disgusted cat grimace!
  head.rect(23, 19, 2, 1, pink);
  head.ellipse(24, 22, 2.4, 1.2, '#991b1b');
  head.rect(23, 21, 2, 1, '#ffffff');
  root.composite(head, leanX, leanY);

  // Foreground clean white dining table + ceramic plate of salad!
  const table = new PixelBuffer();
  // Crisp rectangular dining table top
  table.rect(9, 31, 30, 9, white);
  table.rect(9, 36, 30, 4, whiteSh);
  // Salad plate sitting on top of table
  table.ellipse(24, 34, 9.5, 3.2, white);
  table.ellipse(24, 33, 7.2, 2.4, green);
  table.ellipse(21, 32, 3.2, 1.8, greenHi);
  table.ellipse(27, 32.5, 3.2, 1.8, greenHi);
  table.addOutline(out);
  table.line(15, 34, 33, 34, whiteDeep, 1);
  // Bright cherry tomatoes resting on greens
  table.circle(21, 32, 1.4, tomato);
  table.pset(20, 31, '#fca5a5');
  table.circle(27, 32, 1.4, tomato);
  table.pset(26, 31, '#fca5a5');
  table.circle(24, 33, 1.2, tomato);
  root.composite(table, 0, bodyBob);

  if (f.isAction) {
    const exPal = { K: out, R: tomato, W: white };
    root.stamp(36, f.isAlt ? 5 : 6, EXCLAMATION_OFFENDED, exPal);
  }
};

/**
 * 5. Mèo Xoay Maxwell (`meo-xoay-maxwell`)
 * Iconic horizontal low black-and-white tuxedo CAT LOAF ("Maxwell"):
 * long flat rounded charcoal-black loaf capsule hugging the ground, tucked white paws,
 * tuxedo head tucked cleanly at the front-left/center, spinning playfully on action!
 */
const drawMeoXoayMaxwell: CharacterRenderer = (root, f) => {
  const out = '#020617';
  const fur = '#18181b';
  const furHi = '#3f3f46';
  const white = '#ffffff';
  const whiteSh = '#e2e8f0';
  const pink = '#fb7185';
  const eyeGold = '#facc15';
  const violet = '#c084fc';
  const cyan = '#38bdf8';

  const flipDir = f.isAction && f.isAlt ? -1 : 1;
  const spinLift = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;

  // Low horizontal Maxwell tuxedo loaf body!
  const loaf = new PixelBuffer();
  const tailX = flipDir === 1 ? 37 : 11;
  loaf.line(flipDir === 1 ? 32 : 16, 34, tailX, 31, fur, 3);
  // Flat long capsule cat-loaf body (wider horizontally than tall!)
  loaf.ellipse(24 + flipDir * 2, 32, 12.2, 6.2, fur);
  loaf.rect(14, 33, 20, 5, fur);
  // Tucked little white front mittens under chest
  loaf.ellipse(20, 38.5, 2.8, 1.4, white);
  loaf.ellipse(27, 38.5, 2.8, 1.4, white);
  loaf.addOutline(out);

  // Back highlight + crisp white chest bib peeking under chin
  loaf.ellipse(24 + flipDir * 3, 29, 7.0, 2.2, furHi);
  loaf.ellipse(24 - flipDir * 2, 35, 3.6, 2.2, white);

  // Maxwell tuxedo head set low & snugly into loaf shoulders (`y ~ 22`)!
  const hx = 24 - flipDir * 3;
  loaf.tri(hx - 7, 21, hx - 6, 13, hx - 2, 18, fur);
  loaf.tri(hx + 7, 21, hx + 6, 13, hx + 2, 18, fur);
  loaf.ellipse(hx, 22.5, 8.0, 5.8, fur);
  loaf.addOutline(out);

  loaf.ellipse(hx, 19.5, 4.2, 2.0, furHi);
  loaf.pset(hx - 5, 16, pink);
  loaf.pset(hx + 5, 16, pink);

  // Signature inverted-V white tuxedo cheek/muzzle mask
  loaf.tri(hx, 21.5, hx - 5.5, 27, hx + 5.5, 27, white);
  loaf.ellipse(hx, 25.5, 4.2, 2.0, white);
  loaf.ellipse(hx, 26.8, 3.0, 0.9, whiteSh);

  // Large golden-green cat eyes + white catchlights
  for (const ex of [hx - 3.6, hx + 3.6]) {
    loaf.circle(ex, 21.8, 1.8, eyeGold);
    loaf.circle(ex, 21.8, 1.0, out);
    loaf.pset(Math.round(ex - 1), 21, white);
  }
  loaf.rect(hx - 1, 24, 2, 1, pink);
  loaf.line(hx - 11, 24, hx - 6, 24, white, 1);
  loaf.line(hx + 6, 24, hx + 11, 24, white, 1);

  root.composite(loaf, 0, spinLift);

  if (f.isAction) {
    const notePalA = { K: out, C: violet };
    const notePalB = { K: out, C: cyan };
    root.stamp(f.isAlt ? 6 : 5, f.isAlt ? 8 : 10, MUSIC_NOTE_SINGLE, notePalA);
    root.stamp(f.isAlt ? 36 : 37, f.isAlt ? 10 : 8, MUSIC_NOTE_SINGLE, notePalB);
    root.stamp(f.isAlt ? 37 : 35, f.isAlt ? 20 : 22, SPARKLE_4PT, { W: white, Y: violet });
  }
};

export const CHARACTER_RENDERERS_BATCH_5: Record<Batch5CharacterId, CharacterRenderer> = {
  'gau-meo-pedro': drawGauMeoPedro,
  'ha-ma-moo-deng': drawHaMaMooDeng,
  'cho-this-is-fine': drawChoThisIsFine,
  'meo-an-rau': drawMeoAnRau,
  'meo-xoay-maxwell': drawMeoXoayMaxwell,
};
