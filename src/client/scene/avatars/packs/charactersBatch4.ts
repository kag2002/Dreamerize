import {
  CharacterAnchor,
  CharacterRenderer,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

export type Batch4CharacterId =
  | 'ech-pepe-deal'
  | 'cho-shiba-hat'
  | 'tho-ngoc-trang'
  | 'tinh-linh-cay';

export const CHARACTER_ANCHORS_BATCH_4: Record<Batch4CharacterId, CharacterAnchor> = {
  'ech-pepe-deal': {
    headTopRow: 10,
    eyeRow: 16,
    eyeCenterCol: 24,
    handCol: 35,
    handRow: 27,
    feetRow: 40,
  },
  'cho-shiba-hat': {
    headTopRow: 7,
    eyeRow: 18,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 29,
    feetRow: 40,
  },
  'tho-ngoc-trang': {
    headTopRow: 4,
    eyeRow: 18,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 30,
    feetRow: 40,
  },
  'tinh-linh-cay': {
    headTopRow: 5,
    eyeRow: 18,
    eyeCenterCol: 24,
    handCol: 34,
    handRow: 28,
    feetRow: 40,
  },
};

const HEART_SM: readonly string[] = [
  '.K.K.',
  'KPKPK',
  'KPHPK',
  '.KPK.',
  '..K..',
];

/**
 * 1. Ếch Pepe Ngầu (`ech-pepe-deal`)
 * Cool Deal-With-It Sunglasses Frog in emerald green with sleek black stepped
 * pixel shades + white shine glints, purple/gold streetwear jacket & gold chain,
 * smug smirk, and raised peace-sign hand + cyan/white SPARKLE_4PT on action0/1.
 */
const drawEchPepeDeal: CharacterRenderer = (root, f) => {
  const out = '#052e16';
  const frogHi = '#4ade80';
  const frog = '#22c55e';
  const frogSh = '#15803d';
  const frogChin = '#bbf7d0';
  const jacket = '#7e22ce';
  const jacketHi = '#a855f7';
  const jacketSh = '#581c87';
  const gold = '#fde047';
  const goldSh = '#eab308';
  const shade = '#020617';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Streetwear torso, gold chain, sneakers/frog feet, and peace-sign arm
  const body = new PixelBuffer();

  // Webbed/streetwear frog feet at feetRow ~40
  body.ellipse(19, 39.5 + stepL, 3.0, 1.6, frog);
  body.rect(17, 39 + stepL, 3, 1, frogHi);
  body.ellipse(29, 39.5 + stepR, 3.0, 1.6, frogSh);
  body.rect(27, 39 + stepR, 3, 1, frog);

  // Cool purple streetwear jacket torso
  body.ellipse(24, 31.5, 8.2, 6.8, jacket);
  body.ellipse(21, 29.5, 4.2, 4.2, jacketHi);
  body.ellipse(28, 33.5, 4.4, 4.0, jacketSh);

  // Open V-neck green frog chest inside jacket
  body.tri(21, 25, 27, 25, 24, 31, frog);
  body.tri(22, 25, 26, 25, 24, 29, frogHi);

  // Jacket collar flaps & gold hem trim
  body.rect(18, 36, 12, 2, gold);
  body.rect(22, 37, 6, 1, goldSh);

  // Left arm (chill at side / walking swing)
  const armSwing = f.isWalk ? f.stepShift : 0;
  body.ellipse(15.5, 30 + armSwing, 2.3, 3.6, jacket);
  body.ellipse(15.5, 29 + armSwing, 1.3, 2.2, jacketHi);
  body.circle(15.5, 33.5 + armSwing, 1.7, frog);

  // Right arm: relaxed/sway on idle/walk, raised peace-sign V hand on action0/1!
  if (f.isAction) {
    const lift = f.isAlt ? -1 : 0;
    body.line(30, 29, 35, 24 + lift, jacket, 4);
    body.line(30, 28, 34, 24 + lift, jacketHi, 2);
    // Gold sleeve cuff
    body.rect(33, 24 + lift, 3, 1, gold);
    // Frog palm + crisp 2-finger V peace sign!
    body.circle(35.5, 22.5 + lift, 2.0, frog);
    body.line(34, 21 + lift, 33, 17 + lift, frogHi, 1);
    body.line(37, 21 + lift, 38, 17 + lift, frogHi, 1);
    body.pset(34, 22 + lift, frogHi);
  } else {
    body.ellipse(32.5, 30 - armSwing, 2.3, 3.6, jacketSh);
    body.circle(32.5, 33.5 - armSwing, 1.7, frog);
  }

  body.addOutline(out);

  // Jacket zipper seam & gold chain over chest (added post-outline for crisp shine)
  body.line(24, 31, 24, 36, jacketSh, 1);
  body.pset(21, 26, gold);
  body.pset(22, 27, gold);
  body.pset(23, 28, gold);
  body.pset(24, 28, goldSh);
  body.pset(25, 28, gold);
  body.pset(26, 27, gold);
  body.pset(27, 26, gold);
  body.pset(24, 29, gold); // Gold medallion pendant

  // Gold cuffs on idle/walk sleeves
  if (!f.isAction) {
    body.rect(14, 32 + armSwing, 3, 1, gold);
    body.rect(31, 32 - armSwing, 3, 1, goldSh);
  }

  root.composite(body, 0, bodyBob);

  // Iconic wide Pepe frog head with upper eye bumps
  const head = new PixelBuffer();
  head.circle(18.5, 13.5, 3.4, frog);
  head.circle(29.5, 13.5, 3.4, frog);
  head.ellipse(24, 19.2, 9.8, 6.2, frog);
  head.ellipse(24, 22.2, 7.6, 3.0, frogChin);

  head.addOutline(out);

  // 3-tier emerald shading
  head.ellipse(21, 16, 5.5, 3.2, frogHi);
  head.pset(18, 12, frogHi);
  head.pset(29, 12, frogHi);
  head.ellipse(29, 20.5, 4.6, 2.6, frogSh);
  head.ellipse(24, 22.3, 6.2, 2.0, frogChin);

  // Smug Pepe smirk (extra cheeky lift on action0/1)
  head.line(19, 21, 27, 21, out, 1);
  head.pset(28, 20, out);
  head.pset(29, f.isAction ? 19 : 20, out);
  // Subtle nostrils
  head.pset(22, 19, frogSh);
  head.pset(26, 19, frogSh);

  // Sleek black stepped Deal-With-It pixel shades!
  const shadeDrop = f.isAction && !f.isAlt ? 1 : 0;
  const sy = 14 + shadeDrop;
  // Bridge & top frame bar
  head.rect(14, sy, 20, 2, shade);
  // Left & right stepped lenses
  head.rect(15, sy + 2, 7, 2, shade);
  head.rect(16, sy + 4, 5, 1, shade);
  head.rect(26, sy + 2, 7, 2, shade);
  head.rect(27, sy + 4, 5, 1, shade);
  // Temple arm hint on side
  head.pset(13, sy + 1, shade);
  head.pset(34, sy + 1, shade);

  // Crisp white pixel shine glints on both lenses
  const glintShift = f.isAction && f.isAlt ? 1 : 0;
  head.pset(16 + glintShift, sy + 1, '#ffffff');
  head.pset(17 + glintShift, sy + 2, '#ffffff');
  head.pset(18 + glintShift, sy + 3, '#cbd5e1');
  head.pset(27 + glintShift, sy + 1, '#ffffff');
  head.pset(28 + glintShift, sy + 2, '#ffffff');
  head.pset(29 + glintShift, sy + 3, '#cbd5e1');

  root.composite(head, 0, headBob);

  // Action0/1: Gleaming cyan/white SPARKLE_4PT around shades & peace hand!
  if (f.isAction) {
    const cyanPal = { W: '#ffffff', Y: '#22d3ee' };
    root.stamp(f.isAlt ? 8 : 9, f.isAlt ? 10 : 12, SPARKLE_4PT, cyanPal);
    root.stamp(f.isAlt ? 38 : 37, f.isAlt ? 11 : 13, SPARKLE_4PT, cyanPal);
    root.pset(34, 15, '#ffffff');
    root.pset(12, 16, '#67e8f9');
  }
};

/**
 * 2. Chó Shiba Đội Mũ Dâu (`cho-shiba-hat`)
 * Cozy Strawberry-Hat Shiba Inu in warm amber-gold & cream fur, wearing a
 * pink knit strawberry beanie with green leaf top & tiny cream seeds, rosy cheeks,
 * fluffy curled tail, and blowing floating pink hearts + SPARKLE_4PT on action0/1.
 */
const drawChoShibaHat: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const amber = '#f59e0b';
  const amberHi = '#fbbf24';
  const amberSh = '#d97706';
  const cream = '#fef3c7';
  const creamHi = '#fffbeb';
  const creamSh = '#fde68a';
  const berry = '#fb7185';
  const berryHi = '#fda4af';
  const berrySh = '#e11d48';
  const leaf = '#22c55e';
  const leafHi = '#4ade80';
  const leafSh = '#15803d';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Fluffy curled Shiba tail behind left flank
  const tail = new PixelBuffer();
  const tailWag = f.isAction ? (f.isAlt ? -2 : 1) : f.isAlt ? -1 : 0;
  tail.circle(15, 33 + tailWag * 0.5, 3.0, amber);
  tail.circle(13.5, 30 + tailWag, 2.8, amberHi);
  tail.circle(15.5, 28.5 + tailWag, 2.2, cream);
  tail.addOutline(out);
  tail.pset(15, 28 + tailWag, creamHi);
  root.composite(tail, 0, bodyBob);

  // Chubby Shiba body, stubby paws & arms
  const body = new PixelBuffer();

  // Cream Shiba paws at feetRow ~40
  body.ellipse(19.5, 39 + stepL, 2.6, 1.6, cream);
  body.pset(19, 38 + stepL, creamHi);
  body.ellipse(28.5, 39 + stepR, 2.6, 1.6, cream);
  body.pset(28, 38 + stepR, creamHi);

  // Cozy round Shiba torso + cream tummy
  body.ellipse(24, 32, 8.0, 6.6, amber);
  body.ellipse(21.5, 30, 4.4, 3.8, amberHi);
  body.ellipse(27.5, 34, 4.6, 3.8, amberSh);
  body.ellipse(24, 33, 5.2, 4.6, cream);
  body.ellipse(23, 31.5, 3.4, 3.2, creamHi);
  body.ellipse(25.5, 35.5, 3.4, 2.0, creamSh);

  // Arms: raised toward cheeks when blowing hearts on action0/1
  if (f.isAction) {
    const lift = f.isAlt ? -1 : 0;
    body.ellipse(17, 29 + lift, 2.2, 2.8, amber);
    body.circle(19, 28 + lift, 1.7, cream);
    body.ellipse(31, 29 + lift, 2.2, 2.8, amber);
    body.circle(29, 28 + lift, 1.7, cream);
  } else {
    const armSwing = f.isWalk ? f.stepShift : 0;
    body.ellipse(16, 30.5 + armSwing, 2.2, 3.2, amber);
    body.circle(16, 33 + armSwing, 1.5, cream);
    body.ellipse(32, 30.5 - armSwing, 2.2, 3.2, amberSh);
    body.circle(32, 33 - armSwing, 1.5, cream);
  }

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Shiba Inu head + adorable pink knit strawberry beanie
  const head = new PixelBuffer();

  // Shiba ears poking slightly out from beneath the beanie sides
  head.tri(14, 17, 15, 12, 18.5, 14.5, amber);
  head.tri(34, 17, 33, 12, 29.5, 14.5, amberSh);

  // Plump Shiba cheeks & face
  head.ellipse(24, 19.8, 9.2, 6.8, amberHi);
  head.ellipse(19, 21.8, 4.6, 3.6, cream);
  head.ellipse(29, 21.8, 4.6, 3.6, cream);
  head.ellipse(24, 22.5, 5.8, 3.4, creamHi);

  // Pink knit strawberry beanie dome sitting snug on head
  head.ellipse(24, 13.2, 8.8, 5.2, berry);
  head.rect(15, 13, 18, 3, berrySh);
  // Green leafy strawberry calyx & stem on top (headTopRow ~7)
  head.rect(23, 7, 2, 2, leafSh);
  head.tri(19, 10, 24, 8, 23, 12, leaf);
  head.tri(29, 10, 24, 8, 25, 12, leaf);
  head.tri(21, 11, 24, 9, 27, 11, leafHi);

  head.addOutline(out);

  // 3-tier shading on strawberry beanie + knit brim + tiny cream seeds
  head.ellipse(21.5, 11.5, 4.8, 2.4, berryHi);
  head.rect(16, 14, 16, 2, berryHi);
  for (let kx = 17; kx <= 31; kx += 2) {
    head.pset(kx, 14, berrySh);
    head.pset(kx, 15, berry);
  }
  // Tiny cream strawberry seeds dotted across knit hat
  head.pset(18, 12, creamHi);
  head.pset(22, 11, creamHi);
  head.pset(26, 11, creamHi);
  head.pset(29, 12, creamHi);
  head.pset(20, 13, cream);
  head.pset(24, 12, cream);
  head.pset(28, 13, cream);

  // Shiba face details: cream eyebrow dots, bright dark eyes, rosy cheeks, muzzle
  head.pset(19, 16, creamHi);
  head.pset(29, 16, creamHi);

  if (f.isAction) {
    // Happy curved winking eyes while blowing kisses/hearts!
    head.line(18, 18, 20, 17, out, 1);
    head.pset(21, 18, out);
    head.line(27, 18, 29, 17, out, 1);
    head.pset(30, 18, out);
  } else {
    for (const ex of [19.5, 28.5]) {
      head.circle(ex, 18.2, 1.7, '#020617');
      head.pset(Math.round(ex - 0.5), 17, '#ffffff');
    }
  }

  // Rosy cheeks
  head.rect(16, 20, 3, 2, berryHi);
  head.rect(29, 20, 3, 2, berryHi);

  // Shiba nose & sweet mouth
  head.rect(23, 20, 2, 1, out);
  if (f.isAction) {
    // Cute kissy 'o' mouth blowing hearts!
    head.circle(24, 22.5, 1.1, berrySh);
    head.pset(24, 22, berryHi);
  } else {
    head.pset(22, 22, out);
    head.pset(23, 22, out);
    head.pset(24, 21, out);
    head.pset(25, 22, out);
    head.pset(26, 22, out);
  }

  root.composite(head, 0, headBob);

  // Action0/1: Floating pink hearts + SPARKLE_4PT!
  if (f.isAction) {
    const heartPal = { K: '#881337', P: berry, H: '#ffffff' };
    const shift = f.isAlt ? -2 : 0;
    root.stamp(35, 15 + shift, HEART_SM, heartPal);
    root.stamp(39, 9 - shift, HEART_SM, heartPal);
    root.stamp(7, 12 + shift, HEART_SM, heartPal);

    root.stamp(f.isAlt ? 6 : 7, f.isAlt ? 20 : 22, SPARKLE_4PT, {
      W: '#ffffff',
      Y: berryHi,
    });
  }
};

/**
 * 3. Thỏ Ngọc Trăng (`tho-ngoc-trang`)
 * Jade Moon Rabbit in snow-white fur, soft pink inner ears & cheeks, ruby eyes,
 * tall upright bunny ears, jade-gold robe trim, holding a golden mooncake & pestle,
 * with a glowing crescent moon halo behind/above on action0/1.
 */
const drawThoNgocTrang: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const fur = '#f8fafc';
  const furHi = '#ffffff';
  const furSh = '#e2e8f0';
  const pink = '#fbcfe8';
  const pinkSh = '#f9a8d4';
  const ruby = '#f43f5e';
  const rubyDeep = '#9f1239';
  const jade = '#34d399';
  const jadeHi = '#6ee7b7';
  const jadeSh = '#059669';
  const gold = '#fde047';
  const goldSh = '#eab308';
  const cake = '#f59e0b';
  const cakeSh = '#b45309';

  const bodyBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Action0/1: Glowing golden crescent moon halo drawn behind head & ears!
  if (f.isAction) {
    const halo = new PixelBuffer();
    const hy = f.isAlt ? 12 : 13;
    // Outer golden crescent arc centered behind upper body/head
    halo.circle(24, hy + 2, 13.5, gold);
    // Carve inner offset circle to form a luminous crescent moon silhouette
    halo.circle(26.5, hy, 10.5, '#000000');
    // Remove temporary carve pixels cleanly
    for (let i = 0; i < halo.data.length; i++) {
      if (halo.data[i] === '#000000') halo.data[i] = null;
    }
    halo.addOutline('#b45309');
    // Inner luminous white-gold crescent shine
    halo.ring(24, hy + 2, 12.2, 10.8, '#fef9c3');
    // Re-clear carved side
    for (let y = 0; y < halo.height; y++) {
      for (let x = 0; x < halo.width; x++) {
        const dx = x - 26.5;
        const dy = y - hy;
        if (dx * dx + dy * dy <= 10.5 * 10.5) {
          halo.pset(x, y, null);
        }
      }
    }
    root.composite(halo, 0, 0);
  }

  // Jade-gold robe, fluffy bunny tail, feet, and golden mooncake/pestle
  const body = new PixelBuffer();

  // Fluffy round bunny tail peeking on left
  body.circle(15.5, 34.5, 2.3, fur);
  body.pset(15, 34, furHi);

  // Snow-white bunny feet at feetRow ~40
  body.ellipse(19.5, 39.5 + stepL, 2.5, 1.5, fur);
  body.pset(19, 39 + stepL, furHi);
  body.ellipse(28.5, 39.5 + stepR, 2.5, 1.5, furSh);
  body.pset(28, 39 + stepR, fur);

  // Jade-and-gold celestial robe torso
  body.tri(16, 38, 32, 38, 24, 24, jade);
  body.ellipse(24, 32, 7.2, 6.2, jade);
  body.ellipse(21.5, 30, 3.8, 4.0, jadeHi);
  body.ellipse(27.5, 34, 3.8, 3.8, jadeSh);

  // Flowing sleeves & paws holding golden mooncake / jade pestle
  if (f.isAction) {
    const lift = f.isAlt ? -1 : 0;
    body.ellipse(16.5, 29 + lift, 2.4, 3.0, jade);
    body.circle(18.5, 28 + lift, 1.7, fur);
    body.ellipse(31.5, 29 + lift, 2.4, 3.0, jadeSh);
    body.circle(32.5, 27 + lift, 1.7, furHi);
  } else {
    const armSwing = f.isWalk ? f.stepShift : 0;
    body.ellipse(16.5, 30 + armSwing, 2.3, 3.3, jade);
    body.circle(17, 32.5 + armSwing, 1.5, fur);
    body.ellipse(31.5, 30 - armSwing, 2.3, 3.3, jadeSh);
    body.circle(31, 31.5 - armSwing, 1.5, furHi);
  }

  body.addOutline(out);

  // Golden celestial robe trim: crossed collar, waist sash & bottom hem
  body.line(21, 25, 24, 28, gold, 1);
  body.line(27, 25, 24, 28, gold, 1);
  body.rect(19, 31, 10, 2, gold);
  body.rect(23, 31, 2, 2, goldSh);
  body.rect(17, 37, 14, 1, gold);

  root.composite(body, 0, bodyBob);

  // Golden mooncake & pestle prop held in hands
  const prop = new PixelBuffer();
  const py = f.isAction ? (f.isAlt ? -2 : -1) : 0;
  // Golden pestle held by right paw
  prop.line(30, 31 + py, 36, 24 + py, gold, 2);
  prop.circle(36, 23.5 + py, 1.6, '#fef9c3');
  prop.pset(31, 30 + py, goldSh);
  // Warm golden mooncake cradled in front
  prop.circle(24, 30 + py, 2.6, cake);
  prop.addOutline('#78350f');
  prop.pset(23, 29 + py, gold);
  prop.pset(24, 30 + py, gold);
  prop.pset(25, 31 + py, cakeSh);
  root.composite(prop, 0, bodyBob);

  // Tall upright Moon Rabbit ears & round snow-white head
  const head = new PixelBuffer();
  const earSway = f.isAction ? (f.isAlt ? -1 : 0) : f.isAlt ? 1 : 0;

  // Tall upright ears (headTopRow ~4)
  head.ellipse(19.5, 9.5 + earSway * 0.5, 2.4, 5.5, fur);
  head.ellipse(28.5, 9.5 - earSway * 0.5, 2.4, 5.5, fur);

  // Plump bunny head
  head.ellipse(24, 18.5, 8.6, 6.6, fur);
  head.addOutline(out);

  // 3-tier snow-white fur shading
  head.ellipse(21.5, 16, 4.8, 3.4, furHi);
  head.ellipse(27.5, 21.5, 4.4, 2.6, furSh);

  // Soft pink inner ears
  head.ellipse(19.5, 9.8 + earSway * 0.5, 1.1, 3.4, pink);
  head.pset(19.5, 11 + earSway * 0.5, pinkSh);
  head.ellipse(28.5, 9.8 - earSway * 0.5, 1.1, 3.4, pink);
  head.pset(28.5, 11 - earSway * 0.5, pinkSh);

  // Little gold hair-ornament pin at base of right ear
  head.pset(26, 13, gold);
  head.pset(27, 13, goldSh);

  // Ruby eyes (`#f43f5e`) with crisp white shine glints
  for (const ex of [19.5, 28.5]) {
    head.ellipse(ex, 18.2, 1.8, 2.0, rubyDeep);
    head.ellipse(ex, 18.2, 1.3, 1.5, ruby);
    head.pset(Math.round(ex - 0.5), 17, '#ffffff');
    head.pset(Math.round(ex + 0.5), 19, pink);
  }

  // Soft pink blush & cute Y bunny mouth
  head.rect(16, 20, 2, 1, pink);
  head.rect(30, 20, 2, 1, pink);
  head.pset(24, 19, pinkSh);
  head.pset(23, 21, out);
  head.pset(24, 20, out);
  head.pset(25, 21, out);

  root.composite(head, 0, headBob);

  // Action0/1: Celestial moon sparkles
  if (f.isAction) {
    const moonPal = { W: '#ffffff', Y: gold };
    root.stamp(f.isAlt ? 6 : 7, f.isAlt ? 7 : 9, SPARKLE_4PT, moonPal);
    root.stamp(f.isAlt ? 37 : 38, f.isAlt ? 11 : 13, SPARKLE_4PT, moonPal);
    root.pset(13, 5, '#fef9c3');
  }
};

/**
 * 4. Tinh Linh Cây (`tinh-linh-cay`)
 * Forest Leaf Sprite with bright emerald leaf face mask & glowing golden eyes,
 * warm wood-brown chubby acorn body, sprouting twin emerald clover leaves on head,
 * and floating golden fireflies + SPARKLE_4PT on action0/1.
 */
const drawTinhLinhCay: CharacterRenderer = (root, f) => {
  const out = '#1a2e05';
  const bark = '#a16207';
  const barkHi = '#ca8a04';
  const barkSh = '#78350f';
  const leaf = '#22c55e';
  const leafHi = '#86efac';
  const leafMid = '#4ade80';
  const leafSh = '#15803d';
  const glow = '#fde047';
  const glowHi = '#fef9c3';
  const fireflyWarm = '#f59e0b';

  const bodyBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Chubby warm wood-brown acorn body + leaf shoulder collar + stubby root feet
  const body = new PixelBuffer();

  // Stubby wood-root feet at feetRow ~40
  body.ellipse(19.5, 39 + stepL, 2.4, 1.6, bark);
  body.pset(19, 38 + stepL, barkHi);
  body.ellipse(28.5, 39 + stepR, 2.4, 1.6, barkSh);
  body.pset(28, 38 + stepR, bark);

  // Chubby acorn torso
  body.ellipse(24, 32, 7.6, 6.8, bark);
  body.ellipse(21.5, 30, 4.2, 4.2, barkHi);
  body.ellipse(27.5, 34, 4.4, 3.8, barkSh);

  // Cute leaf shoulder collar
  body.tri(17, 26, 24, 30, 31, 26, leaf);
  body.tri(19, 26, 24, 29, 29, 26, leafMid);

  // Twig/wood arms (raised joyfully summoning fireflies on action0/1)
  if (f.isAction) {
    const lift = f.isAlt ? -2 : 0;
    body.line(17, 28, 12, 22 + lift, bark, 3);
    body.circle(12, 22 + lift, 1.6, barkHi);
    body.line(31, 28, 36, 22 + lift, bark, 3);
    body.circle(36, 22 + lift, 1.6, barkHi);
  } else {
    const armSwing = f.isWalk ? f.stepShift : 0;
    body.ellipse(15.5, 30 + armSwing, 2.0, 3.2, bark);
    body.pset(15, 29 + armSwing, barkHi);
    body.ellipse(32.5, 30 - armSwing, 2.0, 3.2, barkSh);
    body.pset(32, 29 - armSwing, bark);
  }

  body.addOutline(out);

  // Subtle vertical wood-bark texture streaks
  body.line(21, 31, 21, 36, barkSh, 1);
  body.line(26, 32, 26, 37, barkSh, 1);
  body.pset(24, 28, leafHi);

  root.composite(body, 0, bodyBob);

  // Acorn head + bright emerald leaf face mask + twin clover leaves sprout
  const head = new PixelBuffer();
  const sproutBob = f.isAction ? (f.isAlt ? -1 : 0) : f.isAlt ? 1 : 0;

  // Twin emerald clover leaves sprouting from a central stem (headTopRow ~5)
  head.line(24, 12, 24, 8 + sproutBob, leafSh, 1);
  head.ellipse(19.5, 7.5 + sproutBob, 3.4, 2.2, leafMid);
  head.ellipse(28.5, 7.5 + sproutBob, 3.4, 2.2, leaf);

  // Rounded acorn head cap
  head.ellipse(24, 18.2, 8.8, 7.0, bark);
  head.ellipse(21.5, 14, 5.2, 2.6, barkHi);

  head.addOutline(out);

  // Clover leaf highlights & midribs
  head.ellipse(19, 7 + sproutBob, 2.0, 1.2, leafHi);
  head.ellipse(28, 7 + sproutBob, 2.0, 1.2, leafMid);
  head.pset(20, 8 + sproutBob, leafSh);
  head.pset(28, 8 + sproutBob, leafSh);

  // Bright leaf face mask (`#86efac` / `#22c55e`) set cleanly into the wooden head
  const mask = new PixelBuffer();
  mask.ellipse(24, 18.8, 6.8, 5.2, leaf);
  // Subtle leaf-crown notches at top & bottom of mask
  mask.tri(21, 14, 24, 11.5, 27, 14, leaf);
  mask.tri(21.5, 23, 24, 25, 26.5, 23, leafSh);
  mask.addOutline(out);
  mask.ellipse(22, 16.8, 4.4, 3.0, leafHi);
  mask.ellipse(26.5, 20.5, 3.6, 2.4, leafSh);
  // Subtle leaf vein along forehead
  mask.line(24, 13, 24, 15, leafSh, 1);

  // Glowing `#fde047` sprite eyes!
  for (const ex of [20.5, 27.5]) {
    mask.ellipse(ex, 18.4, 1.9, 1.6, out);
    mask.ellipse(ex, 18.4, 1.3, 1.1, glow);
    mask.pset(Math.round(ex), 18.4, f.isAction ? '#ffffff' : glowHi);
  }

  // Tiny serene leaf smile
  mask.pset(23, 21, out);
  mask.pset(24, 21, out);
  mask.pset(25, 21, out);

  head.composite(mask, 0, 0);
  root.composite(head, 0, headBob);

  // Action0/1: Floating golden fireflies + SPARKLE_4PT!
  if (f.isAction) {
    const flyShift = f.isAlt ? -2 : 0;
    const fireflies: ReadonlyArray<readonly [number, number]> = [
      [9, 14 + flyShift],
      [39, 13 - flyShift],
      [7, 28 - flyShift],
      [40, 26 + flyShift],
    ];
    for (const [fx, fy] of fireflies) {
      root.pset(fx - 1, fy, fireflyWarm);
      root.pset(fx + 1, fy, fireflyWarm);
      root.pset(fx, fy - 1, glow);
      root.pset(fx, fy + 1, glow);
      root.pset(fx, fy, '#ffffff');
    }

    const firePal = { W: '#ffffff', Y: glow };
    root.stamp(f.isAlt ? 34 : 35, f.isAlt ? 5 : 7, SPARKLE_4PT, firePal);
    root.stamp(f.isAlt ? 6 : 7, f.isAlt ? 8 : 10, SPARKLE_4PT, firePal);
  }
};

export const CHARACTER_RENDERERS_BATCH_4: Record<Batch4CharacterId, CharacterRenderer> = {
  'ech-pepe-deal': drawEchPepeDeal,
  'cho-shiba-hat': drawChoShibaHat,
  'tho-ngoc-trang': drawThoNgocTrang,
  'tinh-linh-cay': drawTinhLinhCay,
};
