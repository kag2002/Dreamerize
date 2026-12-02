import { CharacterId } from '../../../../shared/types/multiplayer';
import {
  CharacterRenderer,
  HD_GRID_SIZE,
  MUSIC_NOTE_DOUBLE,
  MUSIC_NOTE_SINGLE,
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
 * HD 64x64: Duck With Knife / "Peace Was Never An Option" (`vit-cam-dao`)
 * Matched to real meme ref: crisp snowy-white plump duck/goose with vivid orange bill & webbed
 * feet, holding a gleaming steel kitchen knife with wood/dark handle gripped cleanly!
 */
const drawVitCamDaoHd: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const white = '#ffffff';
  const shade = '#dbe4ee';
  const orange = '#f97316';
  const blade = '#e2e8f0';
  const bladeHi = '#ffffff';
  const bladeSh = '#94a3b8';
  const handle = '#b45309';
  const bob = f.bobY;

  const duck = clearLayer(layerA);
  // Orange webbed duck feet
  duck.line(25, 49 + bob, 25 + f.stepShift, 55 + bob, orange, 2);
  duck.rect(22 + f.stepShift, 54 + bob, 7, 2, orange);
  duck.line(37, 49 + bob, 37 - f.stepShift, 55 + bob, orange, 2);
  duck.rect(35 - f.stepShift, 54 + bob, 7, 2, orange);

  // Plump pure-white Pekin duck torso & rounded head
  duck.ellipse(30, 40 + bob, 14.0, 11.0, white);
  duck.ellipse(31, 21 + bob, 10.5, 9.5, white);
  duck.ellipse(27, 44 + bob, 10.0, 5.5, shade);

  duck.addOutline(out);

  // Gleaming steel kitchen knife ("Peace Was Never An Option" silhouette)
  const knife = clearLayer(layerB);
  if (f.isAction) {
    // Gripped menacingly in orange beak thrusting outward cleanly BELOW eyes!
    knife.line(37, 26 + bob, 44, 27 + bob, handle, 3);
    knife.tri(43, 24 + bob, 57, 25 + bob, 43, 28 + bob, blade);
    knife.line(44, 25 + bob, 56, 25 + bob, bladeHi, 1);
  } else {
    // Upright gleaming kitchen knife held cleanly in right wing
    knife.rect(44, 30 + bob, 4, 8, handle);
    knife.tri(43, 30 + bob, 48, 30 + bob, 48, 12 + bob, blade);
    knife.rect(44, 15 + bob, 3, 15, blade);
    knife.line(46, 15 + bob, 46, 29 + bob, bladeHi, 1);
    knife.line(44, 18 + bob, 44, 29 + bob, bladeSh, 1);
  }
  knife.addOutline('#0f172a');

  // Orange duck bill & sharp intense bead eyes
  duck.ellipse(36, 23 + bob, 6.2, 2.8, orange);
  duck.line(33, 23 + bob, 41, 23 + bob, '#c2410c', 1);
  duck.circle(26, 20 + bob, 1.8, '#09090b');
  duck.circle(35, 19 + bob, 1.8, '#09090b');
  duck.pset(25, 19 + bob, '#ffffff');
  duck.pset(34, 18 + bob, '#ffffff');
  if (f.isAction) {
    // Angry slanted brows
    duck.line(23, 16 + bob, 28, 18 + bob, out, 1);
    duck.line(38, 16 + bob, 33, 17 + bob, out, 1);
  }

  root.composite(duck, 0, 0);
  root.composite(knife, 0, 0);

  if (f.isAction) {
    root.stamp(49, 10 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#f8fafc', B: '#38bdf8' });
  }
};

/**
 * HD 64x64: Ghost Sheet Cat (`meo-bong-ma`)
 * Matched to real ghost sheet cat photo: draped peaked pure-white Halloween bedsheet
 * falling in soft bell-shaped pleats to the floor, round cutout opening showing cute cat face
 * (black forehead tuft, chartreuse-yellow eyes, pink nose), glowing violet spook aura on action!
 */
const drawMeoBongMaHd: CharacterRenderer = (root, f) => {
  const out = '#312e81';
  const sheet = '#f8fafc';
  const sheetHi = '#ffffff';
  const fold = '#cbd5e1';
  const foldDeep = '#94a3b8';
  const floatY = f.isAction ? (f.isAlt ? -3 : -1) : f.bobY;

  const ghost = clearLayer(layerA);
  // Peaked ghost hood & solid bell-shaped draped Halloween sheet (solid interior avoids diagonal tri seams!)
  ghost.tri(32, 8 + floatY, 17, 29 + floatY, 47, 29 + floatY, sheet);
  ghost.ellipse(32, 40 + floatY, 15.5, 13.5, sheet);
  ghost.tri(18, 26 + floatY, 46, 26 + floatY, 51, 53 + floatY, sheet);
  ghost.tri(18, 26 + floatY, 13, 53 + floatY, 49, 53 + floatY, sheet);
  // Scalloped soft ghost sheet hem ripples
  ghost.ellipse(19, 53 + floatY, 6.0, 2.8, sheet);
  ghost.ellipse(32, 54 + floatY, 7.0, 3.0, sheet);
  ghost.ellipse(45, 53 + floatY, 6.0, 2.8, sheet);

  ghost.addOutline(out);

  // Soft vertical fabric pleat shadows kept cleanly within white cloth bounds
  ghost.line(22, 34 + floatY, 19, 50 + floatY, fold, 2);
  ghost.line(32, 34 + floatY, 32, 51 + floatY, foldDeep, 1);
  ghost.line(42, 34 + floatY, 45, 50 + floatY, fold, 2);
  ghost.line(28, 12 + floatY, 25, 22 + floatY, sheetHi, 1);

  // Oval face hole cut out of ghost sheet showing real white cat peeking out!
  ghost.ellipse(32, 24 + floatY, 7.8, 7.2, '#1e1b4b');
  ghost.ellipse(32, 24 + floatY, 7.0, 6.5, '#f1f5f9');
  // Signature tiny dark cap fur tuft at crown of face cutout matching photo
  ghost.ellipse(32, 19 + floatY, 4.2, 2.0, '#18181b');
  // Chartreuse-amber cat eyes + soft pink triangle nose + tiny mouth
  ghost.ellipse(28, 23 + floatY, 2.0, 1.5, '#bef264');
  ghost.ellipse(36, 23 + floatY, 2.0, 1.5, '#bef264');
  ghost.pset(28, 23 + floatY, '#09090b');
  ghost.pset(36, 23 + floatY, '#09090b');
  ghost.tri(31, 26 + floatY, 33, 26 + floatY, 32, 27 + floatY, '#e11d48');
  ghost.line(30, 28 + floatY, 34, 28 + floatY, '#64748b', 1);

  if (f.isAction) {
    // Eerie spooky indigo ground shadow & floating orb sparkles
    root.ellipse(32, 56, 16, 2.5, '#6366f1');
    root.composite(ghost, 0, 0);
    root.stamp(9, 14 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#a5b4fc', B: '#ffffff' });
    root.stamp(49, 12 + (f.isAlt ? 0 : -2), SPARKLE_4PT, { A: '#c4b5fd', B: '#ffffff' });
    return;
  }

  root.composite(ghost, 0, 0);
};

/**
 * HD 64x64: Long-Nose Borzoi ("Let Me Do It For You") (`cho-mui-dai`)
 * Matched to real Borzoi photo: silky cream-white sighthound sitting left with soulful
 * huge dark puppy-dog eyes, swept-back ears, and an absurdly long smoothly tapering snout
 * stretching across to the right with a big round black nose tip!
 */
const drawChoMuiDaiHd: CharacterRenderer = (root, f) => {
  const out = '#3f362c';
  const white = '#fbf8f1';
  const cream = '#efe6d5';
  const creamSh = '#d6c7b0';
  const bob = f.bobY;
  const stretch = f.isAction ? (f.isAlt ? 4 : 3) : 0;

  const dog = clearLayer(layerA);
  // Lean Borzoi body, CONNECTED thick silky neck, & slender cream legs on left
  dog.ellipse(22, 43 + bob, 11.0, 11.5, cream);
  dog.ellipse(24, 41 + bob, 8.0, 9.0, white);
  dog.ellipse(23, 30 + bob, 8.2, 8.0, white);
  dog.rect(15 + f.stepShift, 49 + bob, 4, 7, cream);
  dog.rect(25 - f.stepShift, 49 + bob, 4, 7, white);

  // Swept-back silky Borzoi ear & rounded cranium
  dog.ellipse(15, 22 + bob, 4.5, 7.5, creamSh);
  dog.ellipse(24, 20 + bob, 9.5, 8.5, white);

  // Iconic absurdly LONG tapering snoot stretching far right!
  dog.tri(23, 15 + bob, 23, 27 + bob, 54 + stretch, 24 + bob, white);
  dog.ellipse(42 + stretch * 0.5, 22 + bob, 12.0 + stretch * 0.5, 3.6, white);
  dog.ellipse(44 + stretch * 0.5, 24 + bob, 10.0, 2.0, cream);

  dog.addOutline(out);

  // Big round shiny black nose at the very tip of the extra-long snoot
  dog.circle(55 + stretch, 23 + bob, 3.0, '#09090b');
  dog.pset(54 + stretch, 22 + bob, '#71717a');

  // Soulful giant glossy Borzoi puppy eyes ("Didn't I do it for you~")
  dog.circle(22, 18 + bob, 2.6, '#271a11');
  dog.circle(30, 18 + bob, 2.6, '#271a11');
  dog.pset(21, 17 + bob, '#ffffff');
  dog.pset(29, 17 + bob, '#ffffff');
  dog.pset(23, 19 + bob, '#bae6fd');
  dog.pset(31, 19 + bob, '#bae6fd');

  root.composite(dog, 0, 0);

  if (f.isAction) {
    // Floating pink meme heart over long snoot
    const hx = 47;
    const hy = 10 + (f.isAlt ? -2 : 0);
    root.circle(hx - 2, hy, 2.0, '#f43f5e');
    root.circle(hx + 2, hy, 2.0, '#f43f5e');
    root.tri(hx - 4, hy + 1, hx + 4, hy + 1, hx, hy + 5, '#f43f5e');
  }
};

/**
 * HD 64x64: Threatening Red Panda (`gau-truc-do`)
 * Matched to real leaping/T-posing Red Panda photos: rich burnt-orange chestnut coat,
 * pitch-black legs/belly/outstretched paws, crisp white inner ears, white eyebrow spots &
 * muzzle cheeks, and fluffy striped orange-russet tail!
 */
const drawGauTrucDoHd: CharacterRenderer = (root, f) => {
  const out = '#291206';
  const fur = '#dc5916';
  const furHi = '#f97316';
  const dark = '#1c1412';
  const white = '#faf6f0';
  const bob = f.bobY;

  const rp = clearLayer(layerA);
  // Bushy ringed orange-russet tail curling up behind left hip
  rp.ellipse(15, 42 + bob, 6.5, 4.2, fur);
  rp.ellipse(11, 35 + bob, 5.2, 5.5, furHi);
  rp.line(10, 38 + bob, 16, 40 + bob, dark, 2);
  rp.line(8, 32 + bob, 14, 34 + bob, dark, 2);

  // Upright black belly & chunky dark panda legs
  rp.ellipse(32, 44 + bob, 11.5, 10.5, dark);
  rp.ellipse(32, 37 + bob, 9.5, 5.0, fur);
  rp.rect(22 + f.stepShift, 49 + bob, 5, 7, dark);
  rp.rect(37 - f.stepShift, 49 + bob, 5, 7, dark);

  // Threatening raised T-POSE dark arms! (higher & wider in action!)
  const armUp = f.isAction ? (f.isAlt ? -6 : -4) : -1;
  rp.line(23, 37 + bob, 10, 26 + bob + armUp, dark, 5);
  rp.circle(10, 25 + bob + armUp, 3.5, dark);
  rp.line(41, 37 + bob, 54, 26 + bob + armUp, dark, 5);
  rp.circle(54, 25 + bob + armUp, 3.5, dark);

  // Wide fluffy red panda ears & round chestnut head
  rp.tri(17, 23 + bob, 15, 11 + bob, 26, 16 + bob, furHi);
  rp.tri(38, 16 + bob, 49, 11 + bob, 47, 23 + bob, furHi);
  rp.ellipse(32, 23 + bob, 12.2, 9.5, fur);
  rp.ellipse(32, 20 + bob, 9.5, 6.5, furHi);

  rp.addOutline(out);

  // Signature crisp white ear fuzz, eyebrow pips, white cheeks & dark tear-bands
  rp.tri(18, 20 + bob, 18, 14 + bob, 23, 17 + bob, white);
  rp.tri(41, 17 + bob, 46, 14 + bob, 46, 20 + bob, white);
  rp.ellipse(26, 19 + bob, 1.8, 1.2, white);
  rp.ellipse(38, 19 + bob, 1.8, 1.2, white);
  rp.ellipse(23, 26 + bob, 3.5, 2.5, white);
  rp.ellipse(41, 26 + bob, 3.5, 2.5, white);
  rp.ellipse(32, 27 + bob, 4.5, 3.2, white);
  // Dark chestnut tear-mark lines under each eye
  rp.line(27, 24 + bob, 26, 29 + bob, '#7c2d12', 2);
  rp.line(37, 24 + bob, 38, 29 + bob, '#7c2d12', 2);

  // Shiny eyes, black nose & intimidating tiny pink mouth
  rp.circle(27, 23 + bob, 1.8, '#09090b');
  rp.circle(37, 23 + bob, 1.8, '#09090b');
  rp.pset(26, 22 + bob, '#ffffff');
  rp.pset(36, 22 + bob, '#ffffff');
  rp.ellipse(32, 26 + bob, 1.8, 1.4, '#09090b');
  if (f.isAction) {
    rp.ellipse(32, 29 + bob, 2.8, 2.0, '#881337');
    rp.pset(31, 28 + bob, '#ffffff');
    rp.pset(33, 28 + bob, '#ffffff');
  }

  root.composite(rp, 0, 0);

  if (f.isAction) {
    root.stamp(49, 9 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Corgi Butt Shake (`corgi-lac-mong`)
 * Matched to real Pembroke Welsh Corgi photo: warm golden-fawn coat, huge upright fox-like
 * ears, white facial blaze & fluffy white chest ruff, and fluffy rounded Corgi butt wiggle
 * with floating pink hearts on action!
 */
const drawCorgiLacMongHd: CharacterRenderer = (root, f) => {
  const out = '#3f2209';
  const fur = '#e08b36';
  const furHi = '#f3aa58';
  const furSh = '#b45c17';
  const white = '#faf8f4';
  const earPink = '#f4b6bc';
  const bob = f.bobY;

  const corgi = clearLayer(layerA);
  if (f.isAction) {
    // Classic viral Corgi looking back while wiggling its fluffy heart-shaped loaf butt!
    const wig = f.isAlt ? -3 : 3;
    corgi.ellipse(27 - wig * 0.5, 41 + bob, 14.5, 11.5, fur);
    corgi.ellipse(24 - wig, 43 + bob, 10.5, 8.5, furHi);
    // Fluffy white peach-heart Corgi butt cheeks!
    corgi.circle(20 - wig, 44 + bob, 4.5, white);
    corgi.circle(28 - wig, 44 + bob, 4.5, white);
    corgi.ellipse(24 - wig, 38 + bob, 2.5, 2.0, furSh);
    corgi.rect(19, 50 + bob, 4, 6, white);
    corgi.rect(28, 50 + bob, 4, 6, white);

    // Cute Corgi head turning back over shoulder toward viewer
    corgi.tri(28, 21 + bob, 27, 8 + bob, 37, 15 + bob, fur);
    corgi.tri(40, 15 + bob, 50, 8 + bob, 49, 21 + bob, fur);
    corgi.ellipse(38, 23 + bob, 11.2, 9.2, fur);
    corgi.ellipse(38, 27 + bob, 9.5, 5.0, white);
    corgi.addOutline(out);
    corgi.tri(30, 19 + bob, 30, 12 + bob, 35, 16 + bob, earPink);
    corgi.tri(42, 16 + bob, 47, 12 + bob, 47, 19 + bob, earPink);
    corgi.line(38, 16 + bob, 38, 25 + bob, white, 2);
    corgi.circle(34, 22 + bob, 1.8, '#09090b');
    corgi.circle(43, 22 + bob, 1.8, '#09090b');
    corgi.pset(33, 21 + bob, '#ffffff');
    corgi.pset(42, 21 + bob, '#ffffff');
    corgi.ellipse(39, 26 + bob, 1.8, 1.4, '#09090b');
    corgi.ellipse(39, 29 + bob, 2.0, 1.8, '#fb7185');
  } else {
    // Real front/3-4 Pembroke Corgi loaf standing with big upright ears, white blaze & collar ruff
    corgi.ellipse(34, 44 + bob, 13.5, 10.5, fur);
    corgi.ellipse(33, 42 + bob, 9.0, 9.0, white);
    corgi.ellipse(24 + f.stepShift, 54 + bob, 4.0, 2.5, white);
    corgi.ellipse(42 - f.stepShift, 54 + bob, 4.0, 2.5, white);

    // Big signature Pembroke Welsh Corgi upright fox ears + round golden head
    corgi.tri(21, 21 + bob, 19, 8 + bob, 30, 15 + bob, fur);
    corgi.tri(38, 15 + bob, 49, 8 + bob, 47, 21 + bob, fur);
    corgi.ellipse(34, 23 + bob, 12.0, 9.8, fur);
    corgi.ellipse(34, 27 + bob, 10.5, 5.5, white);
    corgi.addOutline(out);

    corgi.tri(23, 19 + bob, 22, 12 + bob, 28, 16 + bob, earPink);
    corgi.tri(40, 16 + bob, 46, 12 + bob, 45, 19 + bob, earPink);
    // Crisp white Corgi facial blaze rising between eyes
    corgi.tri(31, 23 + bob, 37, 23 + bob, 34, 15 + bob, white);
    corgi.circle(29, 22 + bob, 2.0, '#09090b');
    corgi.circle(39, 22 + bob, 2.0, '#09090b');
    corgi.pset(28, 21 + bob, '#ffffff');
    corgi.pset(38, 21 + bob, '#ffffff');
    corgi.ellipse(34, 26 + bob, 2.0, 1.5, '#09090b');
    corgi.ellipse(34, 30 + bob, 2.0, 1.8, '#fb7185');
  }

  root.composite(corgi, 0, 0);

  if (f.isAction) {
    const hy = 11 + (f.isAlt ? -2 : 0);
    root.circle(11, hy, 2.0, '#f43f5e');
    root.circle(15, hy, 2.0, '#f43f5e');
    root.tri(9, hy + 1, 17, hy + 1, 13, hy + 5, '#f43f5e');
  }
};

/**
 * HD 64x64: Dancing Polish Cow (`bo-sua-nhay`)
 * Matched to real Polish Cow 3D model: predominantly jet-black Holstein cow torso with two
 * clean white rib patches, bright white oblong cow head + short horns facing slightly right,
 * rosy snout & long dancing legs with disco notes on action!
 */
const drawBoSuaNhayHd: CharacterRenderer = (root, f) => {
  const out = '#09090b';
  const white = '#f8fafc';
  const shade = '#cbd5e1';
  const black = '#18181b';
  const pink = '#f4a3b5';
  const bob = f.bobY;
  const sway = f.isAction ? (f.isAlt ? -3 : 3) : 0;

  const cow = clearLayer(layerA);
  // Long slender cow legs dancing cleanly
  cow.rect(17, 44 + bob, 3, 12 + (f.isAlt ? -2 : 0), shade);
  cow.rect(24, 44 + bob, 3, 11, white);
  cow.rect(34, 44 + bob, 3, 11, white);
  cow.rect(41, 44 + bob, 3, 12 + (f.isAlt ? 0 : -2), shade);
  // Swishing tail on back left
  cow.line(14, 34 + bob, 9, 43 + bob + sway, black, 2);

  // Iconic predominantly BLACK rectangular Holstein cow torso
  cow.ellipse(27, 36 + bob, 14.5, 9.5, black);
  // Crisp white oblong Polish Cow head tilted playfully right
  cow.ellipse(41 + sway, 22 + bob, 8.8, 7.8, white);
  cow.ellipse(46 + sway, 26 + bob, 5.5, 4.2, pink);
  // Floppy black ears & stubby curved pale-grey cow horns
  cow.ellipse(34 + sway, 17 + bob, 4.0, 2.2, black);
  cow.ellipse(46 + sway, 17 + bob, 4.0, 2.2, black);
  cow.line(35 + sway, 15 + bob, 33 + sway, 10 + bob, shade, 2);
  cow.line(45 + sway, 15 + bob, 47 + sway, 10 + bob, shade, 2);

  cow.addOutline(out);

  // Signature asymmetric white patches on black Holstein cow flank + pink udder
  cow.ellipse(22, 35 + bob, 3.2, 4.5, white);
  cow.ellipse(32, 34 + bob, 2.5, 3.5, white);
  cow.ellipse(25, 45 + bob, 4.0, 2.0, pink);

  // Cool deadpan cow eyes & snout nostrils
  cow.circle(38 + sway, 20 + bob, 1.8, '#09090b');
  cow.circle(44 + sway, 20 + bob, 1.8, '#09090b');
  cow.pset(37 + sway, 19 + bob, '#ffffff');
  cow.pset(43 + sway, 19 + bob, '#ffffff');
  cow.pset(45 + sway, 26 + bob, '#881337');
  cow.pset(48 + sway, 26 + bob, '#881337');

  root.composite(cow, 0, 0);

  if (f.isAction) {
    root.stamp(8, 10 + (f.isAlt ? -2 : 0), MUSIC_NOTE_DOUBLE, { K: out, C: '#a855f7' });
    root.stamp(50, 9 + (f.isAlt ? 0 : -2), MUSIC_NOTE_SINGLE, { K: out, C: '#22d3ee' });
    root.ellipse(30, 56, 17, 2.2, '#38bdf8');
  }
};

/**
 * HD 64x64: Screaming Alpine Marmot (`soc-het-to`)
 * Matched directly to the viral screaming marmot photo: chunky frosted grey-brown furry
 * marmot standing tall upright on two feet, tiny ears, dark brow & white snout band, tiny dark
 * paws held at belly, and jaw dropped WIDE OPEN screaming "AAAHHH!!" showing buck teeth!
 */
const drawSocHetToHd: CharacterRenderer = (root, f) => {
  const out = '#241e18';
  const fur = '#9c8a78';
  const furHi = '#bfb09e';
  const darkFur = '#4a3d33';
  const muzzle = '#ebe3d8';
  const bob = f.bobY;

  const marmot = clearLayer(layerA);
  // Fluffy pear-shaped standing marmot body & short stubby hind paws
  marmot.ellipse(32, 42 + bob, 13.5, 13.5, fur);
  marmot.ellipse(31, 40 + bob, 9.5, 10.0, furHi);
  marmot.rect(22 + f.stepShift, 52 + bob, 5, 5, darkFur);
  marmot.rect(36 - f.stepShift, 52 + bob, 5, 5, darkFur);

  // Thick furry shoulders seamlessly supporting round marmot head + tiny rounded crown ears
  marmot.ellipse(32, 22 + bob, 10.5, 9.5, fur);
  marmot.ellipse(25, 13 + bob, 2.5, 2.2, darkFur);
  marmot.ellipse(39, 13 + bob, 2.5, 2.2, darkFur);

  marmot.addOutline(out);

  // Crown stripe neatly above eyes + frosted white muzzle bridge
  marmot.ellipse(32, 14 + bob, 6.8, 2.2, darkFur);
  marmot.ellipse(34, 21 + bob, 3.6, 2.5, muzzle);
  // Shaggy alpine shoulders curving inward to small dark marmot forepaws
  marmot.line(22, 34 + bob, 27, 40 + bob, '#786655', 4);
  marmot.line(42, 34 + bob, 37, 40 + bob, '#786655', 4);
  marmot.ellipse(27, 41 + bob, 2.5, 2.2, darkFur);
  marmot.ellipse(37, 41 + bob, 2.5, 2.2, darkFur);

  // Clear crisp marmot dark eyes & nose tip
  marmot.circle(27, 19 + bob, 2.0, '#09090b');
  marmot.circle(37, 19 + bob, 2.0, '#09090b');
  marmot.pset(26, 18 + bob, '#ffffff');
  marmot.pset(36, 18 + bob, '#ffffff');
  marmot.ellipse(34, 21 + bob, 2.0, 1.5, '#1c1917');

  if (f.isAction) {
    // UNMISTAKABLE WIDE-OPEN SCREAMING MOUTH ("AAAHHH!!") + tiny white buck teeth!
    marmot.ellipse(33, 27 + bob, 5.2, 4.6, '#7f1d1d');
    marmot.ellipse(33, 29 + bob, 3.2, 2.0, '#fb7185');
    marmot.rect(31, 23 + bob, 2, 2, '#ffffff');
    marmot.rect(34, 23 + bob, 2, 2, '#ffffff');
  } else {
    marmot.line(31, 25 + bob, 36, 25 + bob, darkFur, 1);
  }

  root.composite(marmot, 0, 0);

  if (f.isAction) {
    // Loud acoustic scream rings bursting outward!
    root.line(9, 20 + bob, 16, 22 + bob, '#fde047', 2);
    root.line(7, 27 + bob, 15, 27 + bob, '#f97316', 2);
    root.line(48, 22 + bob, 55, 20 + bob, '#fde047', 2);
    root.line(49, 27 + bob, 57, 27 + bob, '#f97316', 2);
  }
};

export const MEME_SET5_HD_RENDERERS: Partial<Record<CharacterId, CharacterRenderer>> = {
  'vit-cam-dao': drawVitCamDaoHd,
  'meo-bong-ma': drawMeoBongMaHd,
  'cho-mui-dai': drawChoMuiDaiHd,
  'gau-truc-do': drawGauTrucDoHd,
  'corgi-lac-mong': drawCorgiLacMongHd,
  'bo-sua-nhay': drawBoSuaNhayHd,
  'soc-het-to': drawSocHetToHd,
};
