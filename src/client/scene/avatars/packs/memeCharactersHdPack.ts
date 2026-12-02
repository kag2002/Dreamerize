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
 * HD 64x64: Kabosu "Doge" (`doge-classic`)
 * Matched to real Kabosu photo: warm golden-ochre Shiba Inu coat, creamy-white puffy cheeks
 * & chest bib, pointed triangular Shiba ears, side-eye glance (white sclera crescents),
 * black nose angled slightly left, tiny smirk + whisker dots, curled tail.
 */
const drawDogeClassicHd: CharacterRenderer = (root, f) => {
  const out = '#3f230b';
  const fur = '#e6ad5c';
  const furHi = '#f4cb87';
  const furSh = '#c27e35';
  const cream = '#fef9ef';
  const earDark = '#5c3a21';
  const bob = f.bobY;

  const dog = clearLayer(layerA);
  // Curled Shiba tail behind right hip
  dog.circle(47, 41 + bob, 5.2, fur);
  dog.circle(48, 40 + bob, 3.0, cream);

  // Chubby Shiba torso & seated paws
  dog.ellipse(33, 45 + bob, 14.5, 11.5, fur);
  dog.ellipse(30, 44 + bob, 10.5, 8.5, cream);
  dog.ellipse(23 + f.stepShift, 55 + bob, 4.2, 2.8, cream);
  dog.ellipse(40 - f.stepShift, 55 + bob, 4.2, 2.8, cream);

  // Pointed triangular Shiba ears (left slightly further back, right closer)
  dog.tri(21, 20 + bob, 22, 10 + bob, 29, 17 + bob, fur);
  dog.tri(37, 17 + bob, 46, 10 + bob, 46, 23 + bob, furSh);
  // Round plump Shiba head (subtle 3/4 turn toward viewer's left matching Kabosu)
  dog.ellipse(33, 25 + bob, 13.5, 11.0, fur);
  dog.ellipse(32, 22 + bob, 10.5, 7.2, furHi);
  dog.tri(40, 19 + bob, 44, 13 + bob, 44, 21 + bob, earDark);

  dog.addOutline(out);

  // Cream muzzle & left cheek puff
  dog.ellipse(29, 29 + bob, 9.8, 6.2, cream);
  dog.ellipse(25, 28 + bob, 4.5, 4.0, '#ffffff');
  // Tan bridge tapering down between the eyes
  dog.tri(27, 21 + bob, 34, 21 + bob, 28, 27 + bob, furHi);

  // Kabosu's unmistakable sideways glance (big dark pupils + white sclera crescents on right side!)
  dog.circle(26, 22 + bob, 2.5, '#ffffff');
  dog.circle(36, 23 + bob, 2.6, '#ffffff');
  dog.circle(25, 22 + bob, 1.8, '#1c1208');
  dog.circle(35, 23 + bob, 1.9, '#1c1208');
  dog.pset(24, 21 + bob, '#ffffff');
  dog.pset(34, 22 + bob, '#ffffff');

  // Snout black nose + famous slight smirk + whisker freckles
  dog.ellipse(24, 28 + bob, 2.4, 1.8, '#1c1917');
  dog.pset(23, 27 + bob, '#78716c');
  dog.line(23, 31 + bob, 29, 32 + bob, '#1c1917', 1);
  dog.line(29, 32 + bob, 33, 31 + bob, '#1c1917', 1);
  dog.pset(26, 29 + bob, '#78350f');
  dog.pset(28, 30 + bob, '#78350f');

  if (f.isAction) {
    // Raised brow "much wow" expression + tongue peek
    dog.line(23, 18 + bob, 27, 17 + bob, furSh, 1);
    dog.line(34, 19 + bob, 38, 18 + bob, furSh, 1);
    dog.ellipse(29, 33 + bob, 1.8, 1.5, '#fb7185');
  }

  root.composite(dog, 0, 0);

  if (f.isAction) {
    root.stamp(8, 13 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#facc15', B: '#fef9c3' });
    root.stamp(49, 10 + (f.isAlt ? 0 : -2), SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Buff Doge (`cheems-buff`)
 * Matched to real Buff Doge meme: tiny calm golden Shiba head perched atop a MASSIVE
 * shredded bodybuilder upper torso (bulging traps, giant pecs, 6-pack abs, huge biceps),
 * tiny legs at bottom, plus giant BONK wooden bat on action!
 */
const drawCheemsBuffHd: CharacterRenderer = (root, f) => {
  const out = '#3b2009';
  const buff = '#dbb373';
  const buffHi = '#f0d39d';
  const buffSh = '#b0803f';
  const cream = '#faf3e3';
  const line = '#784e22';
  const bob = f.bobY;
  const flex = f.isAction && f.isAlt ? 1 : 0;

  const hulk = clearLayer(layerA);
  // Short stubby legs at bottom matching the hilarious meme proportions
  hulk.rect(24, 48 + bob, 5, 8, buff);
  hulk.rect(35, 48 + bob, 5, 8, buff);
  hulk.ellipse(26, 56 + bob, 4.0, 2.0, cream);
  hulk.ellipse(38, 56 + bob, 4.0, 2.0, cream);

  // Massive muscular upper torso & wide shoulders
  hulk.ellipse(32, 31 + bob, 18.5 + flex, 11.5, buff);
  hulk.ellipse(32, 41 + bob, 10.5, 9.5, buff);
  hulk.ellipse(32, 28 + bob, 14.0, 7.0, buffHi);

  // Giant flexed muscular arms + huge fists
  hulk.line(15, 25 + bob, 10, 36 + bob, buff, 6);
  hulk.line(10, 36 + bob, 14, 45 + bob, buff, 6);
  hulk.circle(15, 46 + bob, 4.5, cream);
  hulk.line(49, 25 + bob, 54, 36 + bob, buff, 6);
  hulk.line(54, 36 + bob, 50, 45 + bob, buff, 6);
  hulk.circle(49, 46 + bob, 4.5, cream);

  // Tiny iconic Doge head on thick neck
  hulk.tri(25, 16 + bob, 26, 8 + bob, 30, 13 + bob, buff);
  hulk.tri(33, 13 + bob, 37, 8 + bob, 38, 16 + bob, buff);
  hulk.ellipse(32, 17 + bob, 7.2, 6.2, buff);
  hulk.ellipse(31, 19 + bob, 5.2, 3.2, cream);

  hulk.addOutline(out);

  // Sculpted pectorals & 6-pack abs shading
  hulk.ellipse(25, 29 + bob, 5.5, 3.5, buffHi);
  hulk.ellipse(39, 29 + bob, 5.5, 3.5, buffHi);
  hulk.line(21, 32 + bob, 43, 32 + bob, line, 1);
  hulk.line(32, 26 + bob, 32, 45 + bob, line, 1);
  hulk.line(27, 36 + bob, 37, 36 + bob, line, 1);
  hulk.line(27, 40 + bob, 37, 40 + bob, line, 1);
  hulk.line(28, 44 + bob, 36, 44 + bob, line, 1);
  hulk.ellipse(15, 31 + bob, 2.5, 4.0, buffSh);
  hulk.ellipse(49, 31 + bob, 2.5, 4.0, buffSh);

  // Tiny Doge face details
  hulk.pset(29, 16 + bob, '#09090b');
  hulk.pset(34, 16 + bob, '#09090b');
  hulk.pset(30, 16 + bob, '#ffffff');
  hulk.pset(35, 16 + bob, '#ffffff');
  hulk.ellipse(31, 18 + bob, 1.5, 1.0, '#1c1917');
  hulk.line(29, 20 + bob, 33, 20 + bob, '#1c1917', 1);

  if (f.isAction) {
    // Wooden BONK baseball bat raised over shoulder
    const bat = clearLayer(layerB);
    bat.line(48, 44 + bob, 57, 14 + bob, '#b45309', 4);
    bat.line(54, 24 + bob, 57, 14 + bob, '#d97706', 5);
    bat.addOutline('#451a03');
    root.composite(hulk, 0, 0);
    root.composite(bat, 0, 0);
    root.stamp(9, 11, SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
    return;
  }

  root.composite(hulk, 0, 0);
};

/**
 * HD 64x64: Sadge Pepe (`pepe-sadge`)
 * Matched to real Pepe drawing: asymmetric twin frog brow ridges, saturated green skin,
 * bright blue shirt/hoodie collar, drooping heavy eyelids with white sclera & specular
 * pupils, and wide curved terracotta-brown frown lips.
 */
const drawPepeSadgeHd: CharacterRenderer = (root, f) => {
  const out = '#092408';
  const skin = '#569738';
  const skinHi = '#72b44f';
  const skinSh = '#3f7327';
  const lip = '#9c4e24';
  const lipHi = '#b66134';
  const shirt = '#1d4ed8';
  const shirtHi = '#3b82f6';
  const bob = f.bobY;

  const pepe = clearLayer(layerA);
  // Blue hoodie shoulders & stubby green frog feet
  pepe.ellipse(32, 46 + bob, 15.5, 10.5, shirt);
  pepe.ellipse(31, 44 + bob, 12.0, 7.5, shirtHi);
  pepe.ellipse(23 + f.stepShift, 55 + bob, 4.5, 2.5, skin);
  pepe.ellipse(41 - f.stepShift, 55 + bob, 4.5, 2.5, skin);

  // Classic asymmetric Pepe skull silhouette + two rounded eye brow humps
  pepe.ellipse(27, 16 + bob, 7.2, 5.2, skin);
  pepe.ellipse(39, 17 + bob, 6.8, 5.0, skin);
  pepe.ellipse(32, 26 + bob, 15.0, 11.0, skin);
  pepe.ellipse(33, 22 + bob, 12.0, 7.0, skinHi);

  pepe.addOutline(out);

  // Shirt hood strings & shadow under chin
  pepe.line(21, 37 + bob, 43, 37 + bob, skinSh, 2);
  pepe.line(27, 41 + bob, 27, 49 + bob, '#dbeafe', 1);
  pepe.line(37, 41 + bob, 37, 49 + bob, '#dbeafe', 1);

  // Drooping horizontal almond eyes with heavy upper lids & dual white catchlights
  pepe.ellipse(26, 22 + bob, 5.2, 2.8, '#ffffff');
  pepe.ellipse(39, 22 + bob, 5.2, 2.8, '#ffffff');
  pepe.circle(26, 22 + bob, 2.2, '#09090b');
  pepe.circle(39, 22 + bob, 2.2, '#09090b');
  pepe.pset(25, 21 + bob, '#ffffff');
  pepe.pset(27, 22 + bob, '#bae6fd');
  pepe.pset(38, 21 + bob, '#ffffff');
  pepe.pset(40, 22 + bob, '#bae6fd');

  // Heavy upper eyelid crease lines matching Sadge Pepe illustration
  pepe.line(20, 19 + bob, 32, 20 + bob, out, 1);
  pepe.line(33, 20 + bob, 45, 19 + bob, out, 1);
  pepe.line(22, 16 + bob, 31, 17 + bob, out, 1);
  pepe.line(35, 17 + bob, 43, 16 + bob, out, 1);

  // Wide downturned brown lips with crisp center crease
  pepe.ellipse(33, 31 + bob, 10.5, 2.6, lip);
  pepe.line(24, 30 + bob, 42, 30 + bob, lipHi, 1);
  pepe.line(23, 31 + bob, 43, 31 + bob, '#3f1d0b', 1);
  pepe.pset(23, 32 + bob, '#3f1d0b');
  pepe.pset(43, 32 + bob, '#3f1d0b');

  // Cyan tear streams when feeling extra Sadge on action
  if (f.isAction) {
    const tLen = f.isAlt ? 11 : 9;
    pepe.line(24, 24 + bob, 24, 24 + tLen + bob, '#38bdf8', 2);
    pepe.line(40, 24 + bob, 40, 24 + tLen + bob, '#38bdf8', 2);
    pepe.pset(24, 25 + bob, '#e0f2fe');
    pepe.pset(40, 25 + bob, '#e0f2fe');
  }

  root.composite(pepe, 0, 0);
};

/**
 * HD 64x64: "This Is Fine" Dog (`cho-this-is-fine`)
 * Matched to KC Green comic panels: golden-ochre cartoon hound with rounded floppy black ear,
 * tiny round tan bowler hat + black ribbon, huge startled white eyes with pinpoint pupils,
 * extended black nose snout, white coffee mug, and dancing orange/yellow flames!
 */
const drawChoThisIsFineHd: CharacterRenderer = (root, f) => {
  const out = '#1c1208';
  const dog = '#df9a3c';
  const dogHi = '#f3b75c';
  const earBlack = '#18181b';
  const desk = '#92400e';
  const deskHi = '#b45309';
  const bob = f.bobY;

  // Background crackling cartoon flames around the chair/desk
  const flameH = f.isAction ? (f.isAlt ? -4 : -2) : 0;
  root.tri(6, 56, 11, 27 + flameH, 18, 56, '#f97316');
  root.tri(9, 56, 12, 34 + flameH, 16, 56, '#fde047');
  root.tri(46, 56, 53, 25 - flameH, 58, 56, '#f97316');
  root.tri(49, 56, 52, 33 - flameH, 56, 56, '#fde047');
  if (f.isAction) {
    root.tri(17, 52, 22, 18 + flameH, 27, 52, '#ef4444');
    root.tri(39, 52, 44, 16 - flameH, 49, 52, '#f97316');
  }

  const scene = clearLayer(layerA);
  // Connected hound torso behind desk
  scene.ellipse(30, 39 + bob, 9.5, 11.0, dog);
  // Elongated rightward snout & head
  scene.ellipse(31, 23 + bob, 10.5, 8.8, dog);
  scene.ellipse(38, 25 + bob, 8.5, 4.8, dogHi);
  // Large teardrop floppy black ear on viewer's left
  scene.ellipse(19.5, 25.5 + bob, 4.2, 6.2, earBlack);
  // Tiny signature tan bowler hat perched neatly atop head
  scene.ellipse(30, 14 + bob, 7.2, 2.2, '#f0b15b');
  scene.ellipse(30, 10 + bob, 4.5, 3.8, '#e09b3d');

  // Wooden desk & steaming ceramic coffee mug
  scene.rect(14, 46, 36, 11, desk);
  scene.rect(14, 46, 36, 3, deskHi);
  scene.rect(40, 37, 8, 9, '#f8fafc');
  scene.rect(48, 39, 2, 5, '#cbd5e1');

  scene.addOutline(out);

  // Black ribbon around bowler hat + black dog arm reaching to mug
  scene.line(26, 12 + bob, 34, 12 + bob, '#18181b', 2);
  scene.line(34, 41 + bob, 41, 41 + bob, dog, 3);
  scene.line(34, 40 + bob, 41, 40 + bob, out, 1);

  // Huge blank cartoon white eyes + clean 2x2 pinpoint black pupils staring blankly forward
  scene.circle(26, 21 + bob, 3.8, '#ffffff');
  scene.circle(34, 21 + bob, 3.8, '#ffffff');
  scene.rect(25, 20 + bob, 2, 2, '#09090b');
  scene.rect(33, 20 + bob, 2, 2, '#09090b');

  // Black oval nose at tip of extended snout
  scene.ellipse(44, 24 + bob, 3.0, 2.2, '#09090b');
  scene.pset(43, 23 + bob, '#52525b');

  if (f.isAction) {
    // Open comic smile saying "THIS IS FINE"
    scene.ellipse(37, 29 + bob, 3.8, 2.0, '#991b1b');
    scene.line(34, 28 + bob, 39, 28 + bob, '#ffffff', 1);
  } else {
    scene.line(35, 29 + bob, 41, 28 + bob, out, 1);
  }

  // Coffee surface & animated steam wisps
  scene.rect(41, 38, 6, 2, '#1c1917');
  scene.pset(43, 33 - (f.isAlt ? 1 : 0), '#e2e8f0');
  scene.pset(45, 31 + (f.isAlt ? 1 : 0), '#f8fafc');

  root.composite(scene, 0, 0);
};

/**
 * HD 64x64: Side-Eye Dachshund Dog (`cho-liec-mat`)
 * Matched directly to the viral real dachshund photo: sleek tan short-haired dachshund
 * with white chest & white paws, bright magenta collar + silver round ID tag, folded
 * floppy ear on right, elongated snout pointing left, and unmistakable bombastic side-eye!
 */
const drawChoLiecMatHd: CharacterRenderer = (root, f) => {
  const out = '#2b1608';
  const tan = '#bd773c';
  const tanHi = '#d6955a';
  const tanSh = '#8f5222';
  const white = '#f8fafc';
  const collar = '#be185d';
  const earPink = '#d4a39c';
  const bob = f.bobY;

  const dog = clearLayer(layerA);
  // Seated dachshund chest & short stubby paws planted forward
  dog.ellipse(34, 43 + bob, 12.5, 11.5, tan);
  dog.ellipse(33, 44 + bob, 7.5, 8.5, white);
  dog.rect(23 + f.stepShift, 49 + bob, 5, 7, tan);
  dog.rect(39 - f.stepShift, 49 + bob, 5, 7, tan);

  // Smooth rounded cranium + elongated tapered snout pointing left
  dog.ellipse(35, 22 + bob, 10.5, 9.2, tan);
  dog.ellipse(23, 27 + bob, 7.5, 4.6, tanHi);
  dog.ellipse(33, 19 + bob, 7.5, 5.5, tanHi);
  // Floppy folded dachshund ear on viewer's right
  dog.ellipse(45, 21 + bob, 4.8, 6.5, tanSh);
  dog.ellipse(44, 20 + bob, 2.8, 4.2, earPink);

  dog.addOutline(out);

  // White toe tips & bright magenta collar with shiny metallic silver tag
  dog.rect(23 + f.stepShift, 54 + bob, 5, 2, white);
  dog.rect(39 - f.stepShift, 54 + bob, 5, 2, white);
  dog.line(25, 34 + bob, 42, 33 + bob, collar, 3);
  dog.circle(28, 40 + bob, 3.0, '#94a3b8');
  dog.circle(28, 40 + bob, 2.0, '#cbd5e1');
  dog.pset(27, 39 + bob, '#ffffff');

  // Shiny black nose at tip of left-angled snout & subtle skeptical lip line
  dog.ellipse(17, 29 + bob, 2.4, 2.0, '#09090b');
  dog.pset(16, 28 + bob, '#71717a');
  dog.line(20, 31 + bob, 27, 30 + bob, tanSh, 1);

  // BOMBASTIC SIDE-EYE: bright white sclera on outer edge + dark pupil glancing sharply at camera
  const eyeShift = f.isAction ? 1 : 0;
  dog.ellipse(27, 22 + bob, 2.8, 2.0, '#ffffff');
  dog.ellipse(34, 22 + bob, 3.2, 2.2, '#ffffff');
  dog.circle(26 + eyeShift, 22 + bob, 1.5, '#09090b');
  dog.circle(34 + eyeShift, 22 + bob, 1.6, '#09090b');
  // Suspicious heavy top eyelid & glint
  dog.line(24, 20 + bob, 30, 20 + bob, out, 1);
  dog.line(31, 20 + bob, 38, 20 + bob, out, 1);

  root.composite(dog, 0, 0);

  if (f.isAction) {
    // Bold suspicious glare sparks
    root.line(8, 17 + bob, 14, 19 + bob, '#f97316', 2);
    root.line(10, 12 + bob, 15, 16 + bob, '#facc15', 2);
    root.stamp(49, 10 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Stonks Man / Meme Man (`nguoi-stonks`)
 * Matched directly to the Stonks meme: surreal smooth sculpted ovoid mannequin head
 * (warm silver-alabaster skin, straight sculpted nose ridge, calm tiny blue eyes, slight
 * smug smile), crisp charcoal-black business suit + blue tie + folded arms, over a glowing
 * financial-blue grid & soaring STONKS arrow!
 */
const drawNguoiStonksHd: CharacterRenderer = (root, f) => {
  const out = '#09090b';
  const skin = '#cfc2b2';
  const skinHi = '#ece3d8';
  const skinSh = '#9b8a77';
  const suit = '#18181f';
  const suitHi = '#2c2c38';
  const tieBlue = '#2563eb';
  const arrowCol = f.isAction ? '#22c55e' : '#f97316';
  const arrowHi = f.isAction ? '#86efac' : '#fde047';
  const bob = f.bobY;

  // Financial dark-blue backdrop badge behind right shoulder for rising arrow
  root.rect(35, 18, 22, 27, '#1d4ed8');
  root.line(35, 25, 57, 25, '#3b82f6', 1);
  root.line(35, 33, 57, 33, '#3b82f6', 1);
  root.line(44, 18, 44, 45, '#3b82f6', 1);

  // Surreal sculpted Stonks Man figure in dark suit with folded arms
  const man = clearLayer(layerA);
  // Crisp suit trousers & shoes
  man.rect(20, 46 + bob, 6, 10, suit);
  man.rect(30, 46 + bob, 6, 10, suit);
  // Broad charcoal business jacket & shoulders
  man.ellipse(28, 37 + bob, 12.5, 11.5, suit);
  man.ellipse(27, 34 + bob, 10.5, 7.0, suitHi);
  // Sleek ovoid bald mannequin head & strong neck (centered around x=28 like anchor)
  man.rect(25, 22 + bob, 6, 6, skinSh);
  man.ellipse(28, 15 + bob, 7.2, 9.2, skin);
  man.ellipse(27, 13 + bob, 5.0, 6.2, skinHi);

  man.addOutline(out);

  // White collar V, bright blue necktie & folded forearms
  man.tri(24, 27 + bob, 32, 27 + bob, 28, 35 + bob, '#f8fafc');
  man.tri(27, 28 + bob, 29, 28 + bob, 28, 36 + bob, tieBlue);
  man.rect(18, 38 + bob, 19, 5, suitHi);
  man.line(18, 38 + bob, 37, 38 + bob, out, 1);
  man.line(18, 43 + bob, 37, 43 + bob, out, 1);
  man.ellipse(21, 40 + bob, 2.2, 1.5, skinHi);

  // Sculpted mannequin face: subtle nose ridge, tiny piercing blue eyes & calm surreal smirk
  man.line(29, 13 + bob, 29, 17 + bob, '#b5a592', 1);
  man.pset(30, 17 + bob, '#b5a592');
  man.pset(26, 13 + bob, '#1d4ed8');
  man.pset(31, 13 + bob, '#1d4ed8');
  man.pset(25, 13 + bob, '#f8fafc');
  man.line(27, 20 + bob, 31, 19 + bob, '#6b5a49', 1);

  root.composite(man, 0, 0);

  // Jagged ascending STONKS arrow rocketing upward on right!
  const arrowLift = f.isAction ? (f.isAlt ? -4 : -2) : 0;
  root.line(37, 41, 44, 34, arrowCol, 3);
  root.line(44, 34, 48, 36, arrowCol, 3);
  root.line(48, 36, 56, 20 + arrowLift, arrowCol, 3);
  root.tri(51, 18 + arrowLift, 58, 16 + arrowLift, 58, 24 + arrowLift, arrowHi);

  if (f.isAction) {
    root.stamp(9, 11 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#22c55e', B: '#fef08a' });
  }
};

/**
 * HD 64x64: Lucky Maneki-Neko (`meo-than-tai`)
 * Matched to real Maneki-neko photo: glossy white porcelain sitting cat with vivid
 * scarlet-red inner ears, warm amber calico forehead spot & paw patch, golden eyebrows,
 * large dark golden-rimmed eyes, red collar with gold suzu bell, raised waving paw & gold koban!
 */
const drawMeoThanTaiHd: CharacterRenderer = (root, f) => {
  const out = '#3f2014';
  const ceramic = '#fafafa';
  const hi = '#ffffff';
  const shade = '#cbd5e1';
  const red = '#ef4444';
  const calico = '#d97706';
  const calicoSh = '#78350f';
  const gold = '#facc15';
  const goldSh = '#ca8a04';
  const bob = f.bobY;

  const neko = clearLayer(layerA);
  // Sitting ceramic torso & chubby knees
  neko.ellipse(31, 44 + bob, 14.5, 11.5, ceramic);
  neko.ellipse(30, 42 + bob, 11.0, 8.5, hi);
  // Left resting paw & iconic raised beckoning right paw
  const waveLift = f.isAction && f.isAlt ? -3 : 0;
  neko.ellipse(19, 43 + bob, 4.0, 4.5, ceramic);
  neko.line(44, 40 + bob, 49, 25 + bob + waveLift, ceramic, 6);
  neko.circle(49, 23 + bob + waveLift, 4.5, hi);

  // Calico ears & round ceramic head
  neko.tri(18, 22 + bob, 17, 9 + bob, 27, 15 + bob, ceramic);
  neko.tri(35, 15 + bob, 45, 9 + bob, 44, 22 + bob, ceramic);
  neko.ellipse(31, 24 + bob, 13.5, 10.5, ceramic);
  neko.ellipse(30, 22 + bob, 10.5, 7.5, hi);

  neko.addOutline(out);

  // Vivid scarlet inner ears & calico spots on forehead + raised paw matching real photo
  neko.tri(19, 20 + bob, 19, 12 + bob, 25, 16 + bob, red);
  neko.tri(37, 16 + bob, 43, 12 + bob, 43, 20 + bob, red);
  neko.ellipse(31, 16 + bob, 3.2, 2.0, calico);
  neko.pset(31, 16 + bob, calicoSh);
  neko.ellipse(49, 31 + bob + waveLift, 2.5, 2.8, calico);
  neko.pset(49, 31 + bob + waveLift, calicoSh);

  // Tiny red paw claw lines on raised lucky paw
  neko.line(47, 20 + bob + waveLift, 47, 22 + bob + waveLift, red, 1);
  neko.line(49, 19 + bob + waveLift, 49, 22 + bob + waveLift, red, 1);
  neko.line(51, 20 + bob + waveLift, 51, 22 + bob + waveLift, red, 1);

  // Red collar bib + shiny 3D golden suzu bell at chest
  neko.line(21, 34 + bob, 41, 34 + bob, red, 3);
  neko.circle(27, 36 + bob, 3.6, gold);
  neko.pset(26, 35 + bob, '#fef9c3');
  neko.line(26, 37 + bob, 28, 37 + bob, '#78350f', 1);

  // Giant golden Koban coin held neatly on lower belly
  neko.ellipse(31, 48 + bob, 6.2, 7.2, '#fde047');
  neko.ellipse(31, 48 + bob, 5.2, 6.2, gold);
  neko.line(31, 44 + bob, 31, 52 + bob, goldSh, 1);
  neko.line(29, 46 + bob, 33, 46 + bob, goldSh, 1);
  neko.line(29, 50 + bob, 33, 50 + bob, goldSh, 1);

  // Tiny gold eyebrow dots + large dark glossy golden-rimmed eyes & cute whiskers
  neko.pset(28, 19 + bob, calico);
  neko.pset(34, 19 + bob, calico);
  neko.circle(25, 23 + bob, 2.6, '#ca8a04');
  neko.circle(37, 23 + bob, 2.6, '#ca8a04');
  neko.circle(25, 23 + bob, 2.0, '#09090b');
  neko.circle(37, 23 + bob, 2.0, '#09090b');
  neko.pset(24, 22 + bob, '#ffffff');
  neko.pset(36, 22 + bob, '#ffffff');
  neko.tri(29, 25 + bob, 33, 25 + bob, 31, 27 + bob, '#f472b6');
  neko.line(28, 28 + bob, 31, 27 + bob, red, 1);
  neko.line(31, 27 + bob, 34, 28 + bob, red, 1);
  neko.line(19, 25 + bob, 24, 26 + bob, shade, 1);
  neko.line(38, 26 + bob, 43, 25 + bob, shade, 1);

  root.composite(neko, 0, 0);

  if (f.isAction) {
    root.stamp(8, 12 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
    root.stamp(50, 9 + (f.isAlt ? 0 : -2), SPARKLE_4PT, { A: '#fde047', B: '#ffffff' });
  }
};

export const MEME_HD_CHARACTER_RENDERERS: Partial<Record<CharacterId, CharacterRenderer>> = {
  'doge-classic': drawDogeClassicHd,
  'cheems-buff': drawCheemsBuffHd,
  'pepe-sadge': drawPepeSadgeHd,
  'cho-this-is-fine': drawChoThisIsFineHd,
  'cho-liec-mat': drawChoLiecMatHd,
  'nguoi-stonks': drawNguoiStonksHd,
  'meo-than-tai': drawMeoThanTaiHd,
};
