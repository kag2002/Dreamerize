import { CharacterId } from '../../../../shared/types/multiplayer';
import {
  CharacterRenderer,
  HD_GRID_SIZE,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

function clearLayer(buf: PixelBuffer): PixelBuffer {
  buf.clear();
  return buf;
}

const layerA = new PixelBuffer(HD_GRID_SIZE, HD_GRID_SIZE);
const layerB = new PixelBuffer(HD_GRID_SIZE, HD_GRID_SIZE);

/**
 * HD 64x64: "Deal With It" Cool Pepe (`ech-pepe-deal`)
 * Matched to Pepe drawing proportions + iconic pixel MLG sunglasses: dual brow ridges,
 * emerald green frog face, rich purple hoodie, cool smug grin, and sharp pixelated black
 * shades with crisp diagonal white reflection bars dropping into place on action!
 */
const drawEchPepeDealHd: CharacterRenderer = (root, f) => {
  const out = '#092408';
  const skin = '#569738';
  const skinHi = '#72b44f';
  const lip = '#9c4e24';
  const hoodie = '#5b21b6';
  const hoodieHi = '#7c3aed';
  const bob = f.bobY;

  const pepe = clearLayer(layerA);
  // Purple VIP hoodie shoulders & frog feet
  pepe.ellipse(32, 46 + bob, 15.5, 10.5, hoodie);
  pepe.ellipse(31, 44 + bob, 12.0, 7.5, hoodieHi);
  pepe.ellipse(23 + f.stepShift, 55 + bob, 4.5, 2.5, skin);
  pepe.ellipse(41 - f.stepShift, 55 + bob, 4.5, 2.5, skin);

  // Classic asymmetric Pepe skull & dual brow ridges
  pepe.ellipse(27, 16 + bob, 7.2, 5.2, skin);
  pepe.ellipse(39, 17 + bob, 6.8, 5.0, skin);
  pepe.ellipse(32, 26 + bob, 15.0, 11.0, skin);
  pepe.ellipse(33, 22 + bob, 12.0, 7.0, skinHi);

  pepe.addOutline(out);

  // Hoodie strings + subtle chest highlight
  pepe.line(27, 41 + bob, 27, 49 + bob, '#ddd6fe', 1);
  pepe.line(37, 41 + bob, 37, 49 + bob, '#ddd6fe', 1);

  // Smug relaxed terracotta mouth (cool white teeth glint smirk on action)
  pepe.ellipse(33, 31 + bob, 9.5, 2.2, lip);
  pepe.line(24, 31 + bob, 41, 31 + bob, '#3f1d0b', 1);
  if (f.isAction) {
    pepe.line(37, 30 + bob, 41, 30 + bob, '#ffffff', 1);
  }
  pepe.pset(42, 30 + bob, '#3f1d0b');

  // Iconic pixelated "DEAL WITH IT" black sunglasses with diagonal white shine!
  const dropY = f.isAction ? (f.isAlt ? -2 : 0) : 0;
  pepe.line(18, 20 + bob + dropY, 47, 20 + bob + dropY, '#09090b', 2);
  pepe.rect(20, 20 + bob + dropY, 11, 5, '#09090b');
  pepe.rect(34, 20 + bob + dropY, 11, 5, '#09090b');
  pepe.line(22, 21 + bob + dropY, 24, 23 + bob + dropY, '#ffffff', 1);
  pepe.line(36, 21 + bob + dropY, 38, 23 + bob + dropY, '#ffffff', 1);

  root.composite(pepe, 0, 0);

  if (f.isAction) {
    root.stamp(8, 12 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
    root.stamp(49, 11 + (f.isAlt ? 0 : -2), SPARKLE_4PT, { A: '#a855f7', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Strawberry Hat Shiba Inu (`cho-shiba-hat`)
 * Matched to real Kabosu Shiba proportions wearing a plump bright-red knitted strawberry
 * beanie with green stem tuft & golden seed pips, puffy cream cheeks & pink hearts!
 */
const drawChoShibaHatHd: CharacterRenderer = (root, f) => {
  const out = '#3f2009';
  const fur = '#e5a852';
  const furHi = '#f4c77b';
  const cream = '#fef9ef';
  const hatRed = '#ef4444';
  const hatDark = '#b91c1c';
  const bob = f.bobY;

  const shiba = clearLayer(layerA);
  // Curled Shiba tail behind hip
  shiba.circle(47, 42 + bob, 4.8, fur);
  shiba.circle(48, 41 + bob, 2.5, cream);

  // Plump Shiba body, chest bib & little cream paws
  shiba.ellipse(32, 45 + bob, 14.0, 11.0, fur);
  shiba.ellipse(32, 44 + bob, 10.0, 8.5, cream);
  shiba.ellipse(23 + f.stepShift, 55 + bob, 4.0, 2.5, cream);
  shiba.ellipse(41 - f.stepShift, 55 + bob, 4.0, 2.5, cream);

  // Shiba ears peeking beside knitted strawberry hat + plump cheeks
  shiba.tri(17, 23 + bob, 16, 12 + bob, 24, 17 + bob, fur);
  shiba.tri(40, 17 + bob, 48, 12 + bob, 47, 23 + bob, fur);
  shiba.ellipse(32, 27 + bob, 13.0, 10.5, fur);
  shiba.ellipse(32, 25 + bob, 10.5, 7.5, furHi);
  // Plump knitted strawberry dome hat perched squarely on crown
  shiba.ellipse(32, 16 + bob, 12.5, 7.2, hatRed);
  shiba.ellipse(32, 18 + bob, 12.8, 3.0, hatDark);

  shiba.addOutline(out);

  // Green leafy stem on strawberry cap + crisp yellow strawberry seed pips
  shiba.tri(27, 10 + bob, 37, 10 + bob, 32, 6 + bob, '#22c55e');
  shiba.pset(32, 6 + bob, '#15803d');
  shiba.pset(24, 14 + bob, '#fef08a');
  shiba.pset(30, 13 + bob, '#fef08a');
  shiba.pset(36, 14 + bob, '#fef08a');
  shiba.pset(41, 15 + bob, '#fef08a');

  // Cream Shiba muzzle, warm blush, shiny dark eyes & happy `:3` grin
  shiba.ellipse(32, 30 + bob, 9.5, 5.8, cream);
  shiba.ellipse(23, 28 + bob, 2.5, 1.5, '#fda4af');
  shiba.ellipse(41, 28 + bob, 2.5, 1.5, '#fda4af');
  shiba.circle(26, 25 + bob, 2.1, '#09090b');
  shiba.circle(38, 25 + bob, 2.1, '#09090b');
  shiba.pset(25, 24 + bob, '#ffffff');
  shiba.pset(37, 24 + bob, '#ffffff');
  shiba.ellipse(32, 28 + bob, 2.0, 1.4, '#1c1917');
  shiba.line(29, 31 + bob, 32, 30 + bob, '#3f2009', 1);
  shiba.line(32, 30 + bob, 35, 31 + bob, '#3f2009', 1);

  root.composite(shiba, 0, 0);

  if (f.isAction) {
    const hy = 11 + (f.isAlt ? -2 : 0);
    root.circle(9, hy, 2.0, '#f43f5e');
    root.circle(13, hy, 2.0, '#f43f5e');
    root.tri(7, hy + 1, 15, hy + 1, 11, hy + 5, '#f43f5e');
    root.stamp(49, 10 - (f.isAlt ? 2 : 0), SPARKLE_4PT, { A: '#fb7185', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Giant Panda with Bamboo (`gau-truc-tre`)
 * Matched directly to real giant panda photo: pure cream-white round head & plump belly,
 * distinct black round ears, slanted oval black eye patches, black shoulder saddle band &
 * thick black legs, clasping a fresh segmented green bamboo shoot!
 */
const drawGauTrucTreHd: CharacterRenderer = (root, f) => {
  const out = '#09090b';
  const white = '#f8fafc';
  const hi = '#ffffff';
  const black = '#18181b';
  const blackHi = '#27272a';
  const bamboo = '#22c55e';
  const bambooDk = '#15803d';
  const bob = f.bobY;

  const panda = clearLayer(layerA);
  // Black shoulder saddle & stubby thick black panda legs framing plump white belly
  panda.ellipse(31, 43 + bob, 14.5, 11.5, white);
  panda.ellipse(31, 35 + bob, 15.5, 5.5, black);
  panda.rect(20 + f.stepShift, 47 + bob, 7, 9, black);
  panda.rect(35 - f.stepShift, 47 + bob, 7, 9, black);
  panda.ellipse(20, 41 + bob, 4.5, 4.0, black);
  panda.ellipse(42, 41 + bob, 4.5, 4.0, black);

  // Iconic rounded black panda ears & plump round white panda head
  panda.circle(19, 14 + bob, 5.2, black);
  panda.circle(43, 14 + bob, 5.2, black);
  panda.ellipse(31, 24 + bob, 14.0, 11.5, white);
  panda.ellipse(31, 21 + bob, 11.0, 8.0, hi);

  panda.addOutline(out);

  // Slanted teardrop black panda eye patches matching real panda photo + glossy pupils
  panda.ellipse(24, 24 + bob, 4.0, 4.8, blackHi);
  panda.ellipse(38, 24 + bob, 4.0, 4.8, blackHi);
  panda.circle(25, 24 + bob, 1.5, '#09090b');
  panda.circle(37, 24 + bob, 1.5, '#09090b');
  panda.pset(24, 23 + bob, '#ffffff');
  panda.pset(36, 23 + bob, '#ffffff');

  // Black panda nose & sweet gentle smile (munching blush when eating in action)
  panda.ellipse(31, 28 + bob, 2.5, 1.8, black);
  panda.line(28, 31 + bob, 31, 30 + bob, '#334155', 1);
  panda.line(31, 30 + bob, 34, 31 + bob, '#334155', 1);
  if (f.isAction) {
    panda.ellipse(22, 30 + bob, 2.2, 1.2, '#fda4af');
    panda.ellipse(40, 30 + bob, 2.2, 1.2, '#fda4af');
  }

  // Fresh green segmented bamboo stalk & crisp leaves held on viewer's right
  const stalk = clearLayer(layerB);
  const bx = f.isAction && f.isAlt ? 44 : 46;
  stalk.line(bx, 48 + bob, bx + 4, 18 + bob, bamboo, 4);
  stalk.tri(bx + 4, 23 + bob, bx + 11, 19 + bob, bx + 8, 26 + bob, '#4ade80');
  stalk.tri(bx + 2, 30 + bob, bx - 4, 26 + bob, bx - 1, 32 + bob, '#4ade80');
  stalk.addOutline('#052e16');
  stalk.line(bx - 1, 28 + bob, bx + 4, 28 + bob, bambooDk, 1);
  stalk.line(bx - 1, 38 + bob, bx + 3, 38 + bob, bambooDk, 1);

  root.composite(panda, 0, 0);
  root.composite(stalk, 0, 0);

  if (f.isAction) {
    root.stamp(8, 12 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#4ade80', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Sea Otter Holding Scallop Shell (`rai-ca-cute`)
 * Matched directly to real sea otter photo: creamy frosted blonde-taupe fuzzy round head
 * contrasting sleek dark chocolate-brown body & limbs, prominent black diamond sea-otter nose,
 * tiny side ears, cradling a ridged pink scallop shell on chest!
 */
const drawRaiCaCuteHd: CharacterRenderer = (root, f) => {
  const out = '#291a10';
  const body = '#5e402a';
  const bodyDk = '#3d2818';
  const headCream = '#dfd2bc';
  const headHi = '#f3ebdc';
  const shell = '#f9a8d4';
  const shellHi = '#fce7f3';
  const bob = f.bobY;

  const otter = clearLayer(layerA);
  // Thick curved wet brown otter tail behind hip & webbed hind flippers
  otter.ellipse(47, 47 + bob, 7.0, 3.2, bodyDk);
  otter.ellipse(32, 44 + bob, 14.0, 11.5, body);
  otter.ellipse(23 + f.stepShift, 55 + bob, 4.5, 2.5, bodyDk);
  otter.ellipse(41 - f.stepShift, 55 + bob, 4.5, 2.5, bodyDk);

  // Tiny dark side ears peeking from fuzzy blonde-cream sea otter head!
  otter.circle(18, 22 + bob, 2.5, bodyDk);
  otter.circle(46, 22 + bob, 2.5, bodyDk);
  otter.ellipse(32, 24 + bob, 13.0, 10.5, headCream);
  otter.ellipse(32, 22 + bob, 10.5, 7.5, headHi);

  otter.addOutline(out);

  // Prominent triangular-diamond black sea otter nose & small dark soulful eyes matching real photo
  otter.tri(29, 25 + bob, 35, 25 + bob, 32, 29 + bob, '#09090b');
  otter.pset(31, 26 + bob, '#52525b');
  otter.circle(24, 22 + bob, 2.0, '#09090b');
  otter.circle(40, 22 + bob, 2.0, '#09090b');
  otter.pset(23, 21 + bob, '#ffffff');
  otter.pset(39, 21 + bob, '#ffffff');
  otter.line(30, 31 + bob, 32, 30 + bob, bodyDk, 1);
  otter.line(32, 30 + bob, 34, 31 + bob, bodyDk, 1);

  // Ridged pink scallop shell hugged warmly by stubby otter paws
  const lift = f.isAction && f.isAlt ? -2 : 0;
  const clam = clearLayer(layerB);
  clam.ellipse(32, 42 + bob + lift, 7.0, 6.2, shell);
  clam.ellipse(32, 41 + bob + lift, 5.2, 4.5, shellHi);
  clam.addOutline('#831843');
  clam.line(29, 38 + bob + lift, 31, 46 + bob + lift, '#ec4899', 1);
  clam.line(32, 37 + bob + lift, 32, 46 + bob + lift, '#ec4899', 1);
  clam.line(35, 38 + bob + lift, 33, 46 + bob + lift, '#ec4899', 1);

  root.composite(otter, 0, 0);
  root.composite(clam, 0, 0);

  if (f.isAction) {
    root.stamp(9, 13 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#f472b6', B: '#ffffff' });
    root.stamp(49, 12 + (f.isAlt ? 0 : -2), SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Chubby Mochi Ringed Seal (`hai-cau-mochi`)
 * Matched to real ringed/harp seal photo + Yuki mochi-seal loaf: squishy round pure-white
 * & cool slate-spotted seal loaf, big dark watery puppy seal eyes, puffy muzzle dimples, and
 * flapping front flippers!
 */
const drawHaiCauMochiHd: CharacterRenderer = (root, f) => {
  const out = '#334155';
  const white = '#f8fafc';
  const hi = '#ffffff';
  const spotGrey = '#94a3b8';
  const shade = '#cbd5e1';
  const bob = f.bobY;

  const seal = clearLayer(layerA);
  // Squishy horizontal mochi-seal silhouette + little tail & front flippers
  seal.ellipse(47, 49 + bob, 6.0, 3.2, shade);
  seal.ellipse(31, 42 + bob, 17.0, 12.5, white);
  seal.ellipse(30, 32 + bob, 13.5, 11.5, white);
  seal.ellipse(29, 29 + bob, 10.5, 8.0, hi);

  // Cute stubby side flippers flapping happily on action
  const flipUp = f.isAction && f.isAlt ? -3 : 0;
  seal.ellipse(16, 46 + bob + flipUp, 4.2, 2.4, shade);
  seal.ellipse(42, 47 + bob - flipUp, 4.2, 2.4, shade);

  seal.addOutline(out);

  // Subtle natural ringed-seal dappled spots on side back matching NOAA photo
  seal.circle(41, 40 + bob, 2.0, spotGrey);
  seal.circle(37, 45 + bob, 1.5, spotGrey);
  seal.circle(43, 44 + bob, 1.2, spotGrey);

  // Large watery dark seal eyes & adorable `:3` squishy muzzle
  seal.circle(23, 28 + bob, 2.6, '#09090b');
  seal.circle(35, 28 + bob, 2.6, '#09090b');
  seal.pset(22, 27 + bob, '#ffffff');
  seal.pset(34, 27 + bob, '#ffffff');
  seal.pset(24, 29 + bob, '#bae6fd');
  seal.pset(36, 29 + bob, '#bae6fd');
  seal.ellipse(29, 32 + bob, 2.2, 1.6, '#1e293b');
  seal.line(25, 35 + bob, 29, 34 + bob, '#475569', 1);
  seal.line(29, 34 + bob, 33, 35 + bob, '#475569', 1);
  seal.ellipse(20, 32 + bob, 2.0, 1.2, '#fbcfe8');
  seal.ellipse(38, 32 + bob, 2.0, 1.2, '#fbcfe8');

  root.composite(seal, 0, 0);

  if (f.isAction) {
    root.stamp(9, 14 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
    root.stamp(49, 13 + (f.isAlt ? 0 : -2), SPARKLE_4PT, { A: '#7dd3fc', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Dabbing Emperor Penguin (`canh-cut-dab`)
 * Matched to Emperor penguin photo proportions: glossy obsidian coat, warm golden-amber
 * auricular neck patches, clean snowy belly, orange webbed feet; sweeps into dramatic DAB
 * pose (tilted head behind bent left wing, long right wing raised sharply skyward) on action!
 */
const drawCanhCutDabHd: CharacterRenderer = (root, f) => {
  const out = '#09090b';
  const black = '#1e293b';
  const hi = '#334155';
  const belly = '#f8fafc';
  const goldNeck = '#fbbf24';
  const beak = '#f97316';
  const bob = f.bobY;

  const peng = clearLayer(layerA);
  // Orange webbed feet
  peng.ellipse(25 + f.stepShift, 55 + bob, 4.8, 2.2, beak);
  peng.ellipse(39 - f.stepShift, 55 + bob, 4.8, 2.2, beak);

  // Upright penguin body
  peng.ellipse(32, 41 + bob, 13.5, 13.0, black);

  if (f.isAction) {
    // Dramatic DAB! Head tilted cleanly down-left behind tucked flipper; right wing high diag-up-right!
    peng.ellipse(27, 25 + bob, 10.5, 9.5, black);
    peng.line(22, 34 + bob, 39, 25 + bob, hi, 6);
    peng.line(41, 35 + bob, 56, 15 + bob, black, 5);
  } else {
    peng.ellipse(32, 22 + bob, 10.8, 10.0, black);
    peng.ellipse(33, 18 + bob, 8.0, 5.5, hi);
    peng.line(19, 36 + bob, 14, 46 + bob, black, 5);
    peng.line(45, 36 + bob, 50, 46 + bob, black, 5);
  }

  peng.addOutline(out);

  // Emperor penguin crisp white belly + warm golden cheek-collar accents
  peng.ellipse(32, 42 + bob, 8.8, 10.0, belly);
  peng.ellipse(24, 31 + bob, 2.8, 2.5, goldNeck);
  peng.ellipse(40, 31 + bob, 2.8, 2.5, goldNeck);

  if (f.isAction) {
    // Confident sly peeking eye over dabbing wing + sharp beak pointed down-left
    peng.circle(23, 24 + bob, 1.8, '#ffffff');
    peng.pset(22, 24 + bob, '#09090b');
    peng.tri(18, 26 + bob, 11, 29 + bob, 18, 29 + bob, beak);
  } else {
    peng.circle(27, 21 + bob, 2.5, '#ffffff');
    peng.circle(37, 21 + bob, 2.5, '#ffffff');
    peng.rect(26, 20 + bob, 2, 2, '#09090b');
    peng.rect(36, 20 + bob, 2, 2, '#09090b');
    peng.tri(29, 24 + bob, 35, 24 + bob, 32, 27 + bob, beak);
  }

  root.composite(peng, 0, 0);

  if (f.isAction) {
    root.stamp(49, 8 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
    root.stamp(8, 13, SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Pink Leucistic Axolotl (`axolotl-hong`)
 * Matched to real Axolotl anatomy: broad flat rounded amphibian skull, long aquatic
 * crested tail curving right, stubby 4-toed limbs, and iconic 3-branch feathery magenta-crimson
 * external gill stalks fanning out on each side + sweet serene smile & cyan bubbles!
 */
const drawAxolotlHongHd: CharacterRenderer = (root, f) => {
  const out = '#701a45';
  const pink = '#fbcfe8';
  const pinkHi = '#fdf2f8';
  const pinkSh = '#f472b6';
  const gill = '#e11d48';
  const gillHi = '#fb7185';
  const bob = f.bobY;

  const axo = clearLayer(layerA);
  // Long translucent crested aquatic tail sweeping smoothly behind right side
  axo.ellipse(47, 45 + bob, 9.0, 5.5, pinkSh);
  axo.ellipse(45, 45 + bob, 7.5, 3.8, pink);

  // Broad 3-branch feathery external gill stalks sticking cleanly out both sides!
  const gBob = f.isAction && f.isAlt ? -1 : 0;
  axo.line(18, 20 + bob, 10, 15 + bob + gBob, gill, 3);
  axo.line(17, 24 + bob, 8, 23 + bob + gBob, gillHi, 3);
  axo.line(18, 28 + bob, 10, 31 + bob + gBob, gill, 3);
  axo.line(42, 20 + bob, 50, 15 + bob + gBob, gill, 3);
  axo.line(43, 24 + bob, 52, 23 + bob + gBob, gillHi, 3);
  axo.line(42, 28 + bob, 50, 31 + bob + gBob, gill, 3);

  // Compact chubby torso & stubby 4-limb aquatic feet
  axo.ellipse(30, 43 + bob, 12.0, 10.5, pink);
  axo.ellipse(30, 44 + bob, 8.0, 8.0, pinkHi);
  axo.rect(20 + f.stepShift, 49 + bob, 4, 7, pink);
  axo.rect(36 - f.stepShift, 49 + bob, 4, 7, pink);
  axo.ellipse(17, 39 + bob, 4.0, 2.5, pink);
  axo.ellipse(43, 39 + bob, 4.0, 2.5, pink);

  // Broad flat oblong Axolotl head
  axo.ellipse(30, 25 + bob, 14.2, 10.5, pink);
  axo.ellipse(30, 22 + bob, 11.0, 7.0, pinkHi);

  axo.addOutline(out);

  // Rosy blushing cheeks, glossy round dark bead eyes & broad sweet salamander smile!
  axo.ellipse(20, 28 + bob, 2.5, 1.5, pinkSh);
  axo.ellipse(40, 28 + bob, 2.5, 1.5, pinkSh);
  axo.rect(22, 23 + bob, 3, 3, '#09090b');
  axo.rect(36, 23 + bob, 3, 3, '#09090b');
  axo.pset(22, 23 + bob, '#ffffff');
  axo.pset(36, 23 + bob, '#ffffff');
  axo.line(25, 29 + bob, 30, 30 + bob, out, 1);
  axo.line(30, 30 + bob, 35, 29 + bob, out, 1);

  root.composite(axo, 0, 0);

  if (f.isAction) {
    // Floating shimmering cyan aquarium bubbles
    root.circle(51, 13 + (f.isAlt ? -2 : 0), 3.0, '#38bdf8');
    root.pset(50, 12 + (f.isAlt ? -2 : 0), '#ffffff');
    root.circle(47, 7, 2.0, '#7dd3fc');
    root.stamp(9, 10, SPARKLE_4PT, { A: '#f472b6', B: '#ffffff' });
  }
};

export const ANIMAL_SET6_HD_RENDERERS: Partial<Record<CharacterId, CharacterRenderer>> = {
  'ech-pepe-deal': drawEchPepeDealHd,
  'cho-shiba-hat': drawChoShibaHatHd,
  'gau-truc-tre': drawGauTrucTreHd,
  'rai-ca-cute': drawRaiCaCuteHd,
  'hai-cau-mochi': drawHaiCauMochiHd,
  'canh-cut-dab': drawCanhCutDabHd,
  'axolotl-hong': drawAxolotlHongHd,
};
