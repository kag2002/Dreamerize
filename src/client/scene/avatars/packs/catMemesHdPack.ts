import { CharacterId } from '../../../../shared/types/multiplayer';
import {
  CharacterRenderer,
  HD_GRID_SIZE,
  MUSIC_NOTE_DOUBLE,
  MUSIC_NOTE_SINGLE,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';
import { MEME_HD_CHARACTER_RENDERERS } from './memeCharactersHdPack';
import { ANIMAL_MEME_HD_RENDERERS } from './animalMemesHdPack';
import { MEME_SET5_HD_RENDERERS } from './memeSet5HdPack';
import { ANIMAL_SET6_HD_RENDERERS } from './animalSet6HdPack';
import { CREATURE_SET7_HD_RENDERERS } from './creatureSet7HdPack';
import { MYTHIC_SPIRITS_HD_RENDERERS } from './mythicSpiritsHdPack';
import { NATURE_SPIRITS_HD_RENDERERS } from './natureSpiritsHdPack';

function clearLayer(buf: PixelBuffer): PixelBuffer {
  buf.clear();
  return buf;
}

const subA = new PixelBuffer(HD_GRID_SIZE, HD_GRID_SIZE);
const subB = new PixelBuffer(HD_GRID_SIZE, HD_GRID_SIZE);

/**
 * HD 64x64: Oatmeal "Pop Cat" (`meo-popcat`)
 * Matched to real photo: warm cream-white fur face & chest, dark brown-grey left ear/jaw curve
 * & subtle right cheek patch, wide dark almond eyes with catchlights, broad puffy smug smile,
 * and huge open "O" mouth on action.
 */
const drawMeoPopcatHd: CharacterRenderer = (root, f) => {
  const out = '#241c17';
  const cream = '#faf6ee';
  const creamHi = '#fffdf9';
  const creamSh = '#e3d7c3';
  const patch = '#54473d';
  const patchDark = '#3a3029';
  const earPink = '#f0b6af';
  const noseCol = '#d4847a';
  const bob = f.bobY;

  const body = clearLayer(subA);
  // Plump neck & chest angled softly forward-right
  body.ellipse(32, 47 + bob, 14, 10, cream);
  body.ellipse(33, 45 + bob, 11, 7, creamHi);
  body.ellipse(23 + f.stepShift, 55 + bob, 4, 2.8, creamHi);
  body.ellipse(41 - f.stepShift, 55 + bob, 4, 2.8, creamHi);
  // Left neck brown fur shadow curve matching Oatmeal photo
  body.ellipse(21, 41 + bob, 4.5, 8.5, patch);

  // Broad rounded ears (left ear darker brown outer, right ear cream-taupe)
  const earLift = f.isAction ? -1 : 0;
  body.tri(15, 25 + bob, 14, 9 + bob + earLift, 26, 17 + bob, patch);
  body.tri(39, 17 + bob, 50, 10 + bob + earLift, 49, 25 + bob, creamSh);

  // Wide trapezoidal marshmallow head (wider lower cheeks like Oatmeal)
  body.ellipse(32, 26 + bob, 14.5, 11.5, cream);
  body.ellipse(33, 31 + bob, 16.5, 9.0, cream);
  body.ellipse(33, 25 + bob, 12.5, 8.5, creamHi);

  // Signature dark brown patches: left jaw contour + right temple edge (forehead stays clean cream)
  body.ellipse(18.5, 32.5 + bob, 3.6, 5.5, patch);
  body.ellipse(47, 29 + bob, 2.8, 3.8, patchDark);
  body.ellipse(45.5, 19 + bob, 3.2, 2.6, patch);

  // Soft pink inner ears
  body.tri(17, 22 + bob, 17, 13 + bob + earLift, 23, 18 + bob, earPink);
  body.tri(42, 18 + bob, 47, 13 + bob + earLift, 47, 22 + bob, earPink);

  body.addOutline(out);

  // Puffy lifted muzzle cheeks
  body.ellipse(34, 34 + bob, 10.5, 5.2, creamHi);
  body.ellipse(35, 36.5 + bob, 8.5, 2.8, creamSh);

  // Wide dark almond eyes with bright white catchlights
  body.ellipse(27, 25 + bob, 3.3, 2.4, '#1c1512');
  body.ellipse(41, 25 + bob, 3.1, 2.4, '#1c1512');
  body.pset(26, 24 + bob, '#ffffff');
  body.pset(40, 24 + bob, '#ffffff');
  body.pset(28, 25 + bob, '#d6c7b2');

  // Pink nose right above broad smug smile
  body.tri(32, 29 + bob, 36, 29 + bob, 34, 31 + bob, noseCol);

  if (f.isAction) {
    const openR = f.isAlt ? 6.6 : 5.4;
    body.ellipse(34.5, 39 + bob, openR, openR * 1.05, out);
    body.ellipse(34.5, 39 + bob, openR - 1.2, openR * 0.9, '#58111a');
    body.ellipse(34.5, 41 + bob, openR - 2.3, openR * 0.55, '#fb7185');
    body.rect(31.5, 34 + bob, 6, 1, '#fffdf9');
    body.stamp(52, 10, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    body.stamp(7, 14, SPARKLE_4PT, { W: '#ffffff', Y: '#fb7185' });
  } else {
    // Broad flat-smug Oatmeal grin curving up slightly at corners
    body.line(25, 33 + bob, 27, 34 + bob, '#7c6455', 1);
    body.line(27, 34 + bob, 41, 34 + bob, '#7c6455', 1);
    body.line(41, 34 + bob, 43, 33 + bob, '#7c6455', 1);
  }

  root.composite(body, 0, 0);
};

/**
 * HD 64x64: Grumpy Cat / Tardar Sauce (`meo-cau-co`)
 * Matched to real photo: cream-white coat, chocolate-brown snowshoe mask & ears with pale fluff,
 * narrow white forehead blaze widening into puffy white cheeks, piercing ice-blue irises,
 * inverted-V frown, and navy collar + round tag.
 */
const drawMeoCauCoHd: CharacterRenderer = (root, f) => {
  const out = '#1f1612';
  const cream = '#faf6f0';
  const creamHi = '#ffffff';
  const creamSh = '#dfd4c4';
  const brown = '#6e4e3d';
  const brownDark = '#4a3226';
  const earTip = '#2e1e17';
  const eyeBlue = '#38bdf8';
  const eyeIce = '#bae6fd';
  const bob = f.bobY;

  const body = clearLayer(subA);
  body.ellipse(32, 47 + bob, 14.5, 10.5, cream);
  body.ellipse(31, 46 + bob, 10, 7, creamHi);
  body.ellipse(22 + f.stepShift, 48 + bob, 4.2, 5.2, brown);
  body.ellipse(42 - f.stepShift, 48 + bob, 4.2, 5.2, brown);
  body.ellipse(22 + f.stepShift, 54 + bob, 4.2, 2.8, creamHi);
  body.ellipse(42 - f.stepShift, 54 + bob, 4.2, 2.8, creamHi);
  body.pset(21 + f.stepShift, 54 + bob, '#f9a8d4');
  body.pset(43 - f.stepShift, 54 + bob, '#f9a8d4');

  const earDrop = f.isAction ? 1 : 0;
  body.tri(13, 24 + bob, 15, 7 + bob + earDrop, 26, 17 + bob, brown);
  body.tri(51, 24 + bob, 49, 7 + bob + earDrop, 38, 17 + bob, brown);
  body.tri(15, 7 + bob + earDrop, 14, 15 + bob, 20, 14 + bob, earTip);
  body.tri(49, 7 + bob + earDrop, 50, 15 + bob, 44, 14 + bob, earTip);

  body.ellipse(32, 27 + bob, 16, 13, cream);
  body.addOutline(out);

  // Rich chocolate snowshoe mask
  body.ellipse(24, 24 + bob, 7.5, 6.5, brown);
  body.ellipse(40, 24 + bob, 7.5, 6.5, brown);
  body.ellipse(23, 23 + bob, 5.2, 4.5, brownDark);
  body.ellipse(41, 23 + bob, 5.2, 4.5, brownDark);
  // Warm cream inner ear fluff tufts
  body.tri(17, 19 + bob, 17, 13 + bob + earDrop, 22, 17 + bob, '#e7ddd0');
  body.tri(47, 19 + bob, 47, 13 + bob + earDrop, 42, 17 + bob, '#e7ddd0');

  // Narrow vertical white blaze -> puffy white cheeks
  body.rect(30, 15 + bob, 4, 14, creamHi);
  body.ellipse(26, 33 + bob, 6.2, 4.5, creamHi);
  body.ellipse(38, 33 + bob, 6.2, 4.5, creamHi);
  body.ellipse(32, 35 + bob, 8.5, 4.0, creamHi);
  body.ellipse(32, 37 + bob, 7.0, 2.0, creamSh);

  // Icy blue irises + heavy scowling upper brow lids
  body.ellipse(24, 25 + bob, 3.1, 2.5, eyeIce);
  body.ellipse(40, 25 + bob, 3.1, 2.5, eyeIce);
  body.pset(24, 25 + bob, '#0f172a');
  body.pset(40, 25 + bob, '#0f172a');
  body.pset(23, 25 + bob, eyeBlue);
  body.pset(39, 25 + bob, eyeBlue);
  body.pset(25, 24 + bob, '#ffffff');
  body.pset(41, 24 + bob, '#ffffff');
  body.line(20, 22 + bob, 28, 24 + bob, '#1f1612', 2);
  body.line(44, 22 + bob, 36, 24 + bob, '#1f1612', 2);

  // Pink nose & deep inverted-V frown
  body.tri(30, 29 + bob, 34, 29 + bob, 32, 31 + bob, '#f472b6');
  body.line(32, 31 + bob, 32, 32 + bob, out, 1);
  body.line(24, 36 + bob, 32, 32 + bob, out, 2);
  body.line(32, 32 + bob, 40, 36 + bob, out, 2);

  // Navy collar + tag
  body.rect(22, 40 + bob, 20, 3, '#1e3a8a');
  body.ellipse(34, 45 + bob, 2.6, 3.2, '#f8fafc');
  body.pset(34, 45 + bob, '#f97316');

  body.line(18, 33 + bob, 11, 32 + bob, '#f8fafc', 1);
  body.line(18, 35 + bob, 12, 36 + bob, '#e2e8f0', 1);
  body.line(46, 33 + bob, 53, 32 + bob, '#f8fafc', 1);
  body.line(46, 35 + bob, 52, 36 + bob, '#e2e8f0', 1);

  if (f.isAction) {
    const puff = f.isAlt ? -1 : 0;
    body.line(49, 12 + puff, 52, 15 + puff, '#ef4444', 1);
    body.line(54, 12 + puff, 51, 15 + puff, '#ef4444', 1);
    body.line(49, 17 + puff, 52, 14 + puff, '#ef4444', 1);
    body.line(54, 17 + puff, 51, 14 + puff, '#ef4444', 1);
  }

  root.composite(body, 0, 0);
};

/**
 * HD 64x64: Smudge the Cat ("Woman Yelling at a Cat" — `meo-an-rau`)
 * Matched to real photo: fluffy snow-white cat with broad triangular slightly-splayed ears
 * (not needle-thin), flat brow, annoyed slanted squinted eyes, scrunched pink nose, subtle
 * disgusted parted mouth, sitting behind a crisp wide white plate stacked with leafy salad.
 */
const drawMeoAnRauHd: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const white = '#ffffff';
  const creamHi = '#f8fafc';
  const furSh = '#cbd5e1';
  const earPink = '#fda4af';
  const recoilX = f.isAction ? (f.isAlt ? 2 : 1) : 0;
  const bob = f.bobY;

  const cat = clearLayer(subA);
  // Fluffy upright neck/chest sitting at table
  cat.ellipse(32 + recoilX, 37 + bob, 13.5, 9, white);
  cat.ellipse(32 + recoilX, 40 + bob, 11.5, 6.5, furSh);

  // Broad triangular ears angled ~40deg outward like real Smudge photo (sturdy base, rounded tip)
  cat.tri(17 + recoilX, 24 + bob, 11 + recoilX, 11 + bob, 26 + recoilX, 17 + bob, white);
  cat.tri(47 + recoilX, 24 + bob, 53 + recoilX, 11 + bob, 38 + recoilX, 17 + bob, white);
  cat.tri(18 + recoilX, 22 + bob, 14 + recoilX, 14 + bob, 24 + recoilX, 18 + bob, earPink);
  cat.tri(46 + recoilX, 22 + bob, 50 + recoilX, 14 + bob, 40 + recoilX, 18 + bob, earPink);

  // Wide fluffy cheek head silhouette
  cat.ellipse(32 + recoilX, 25 + bob, 15.5, 11.0, white);
  cat.ellipse(32 + recoilX, 28 + bob, 16.5, 7.5, white);
  cat.ellipse(32 + recoilX, 22 + bob, 12.0, 7.0, creamHi);
  cat.addOutline(out);

  // Subtle cheek fur shadow
  cat.ellipse(22 + recoilX, 30 + bob, 3.5, 2.0, furSh);
  cat.ellipse(42 + recoilX, 30 + bob, 3.5, 2.0, furSh);

  // Iconic annoyed squinting slanted eyes (dark almond slits)
  cat.line(21 + recoilX, 22 + bob, 27 + recoilX, 23 + bob, out, 2);
  cat.line(43 + recoilX, 22 + bob, 37 + recoilX, 23 + bob, out, 2);
  cat.pset(24 + recoilX, 24 + bob, '#334155');
  cat.pset(40 + recoilX, 24 + bob, '#334155');

  // Small scrunched pink nose & subtle disgusted open mouth (no exaggerated cartoon tongue!)
  cat.tri(30 + recoilX, 26 + bob, 34 + recoilX, 26 + bob, 32 + recoilX, 28 + bob, '#f472b6');
  const mouthDrop = f.isAction ? 1 : 0;
  cat.line(29 + recoilX, 31 + bob, 32 + recoilX, 30 + bob, '#64748b', 1);
  cat.line(32 + recoilX, 30 + bob, 35 + recoilX, 31 + bob, '#64748b', 1);
  cat.ellipse(32 + recoilX, 31.5 + bob + mouthDrop * 0.5, 2.2, 1.1 + mouthDrop * 0.5, '#9f1239');

  // Foreground dinner plate & stacked dark/bright salad greens
  const plate = clearLayer(subB);
  plate.rect(10, 42, 44, 15, '#e2e8f0');
  plate.rect(12, 44, 40, 11, '#ffffff');
  plate.addOutline('#334155');
  plate.ellipse(24, 45, 7.5, 3.8, '#15803d');
  plate.ellipse(38, 45, 8.0, 3.8, '#16a34a');
  plate.ellipse(31, 44, 7.5, 3.6, '#22c55e');
  plate.ellipse(26, 43, 4.5, 2.2, '#4ade80');
  plate.ellipse(37, 43, 4.0, 2.2, '#86efac');
  plate.ellipse(21, 46, 3.2, 2.0, '#9333ea');
  plate.circle(41, 44, 1.8, '#ef4444');
  plate.line(18, 51, 46, 51, '#cbd5e1', 1);

  root.composite(cat, 0, 0);
  root.composite(plate, 0, 0);

  if (f.isAction) {
    root.line(52, 8, 52, 14, '#ef4444', 2);
    root.pset(52, 17, '#ef4444');
    root.pset(11, 9, '#f59e0b');
  }
};

/**
 * HD 64x64: Keyboard Cat / Fatso (`meo-ban-phim`)
 * Matched to real photo: chubby golden-orange tabby wearing light sky-blue collared shirt,
 * wide puffy pale-cream cheeks, smug squinted eyes, and orange tabby arms reaching directly
 * onto the piano keys of an electronic keyboard.
 */
const drawMeoBanPhimHd: CharacterRenderer = (root, f) => {
  const out = '#1c1917';
  const orange = '#f59e0b';
  const orangeHi = '#fbbf24';
  const stripe = '#b45309';
  const cream = '#fef3c7';
  const shirt = '#38bdf8';
  const shirtHi = '#7dd3fc';
  const shirtSh = '#0284c7';
  const bob = f.bobY;

  const cat = clearLayer(subA);
  // Iconic light blue shirt body
  cat.ellipse(32, 38 + bob, 15.5, 11.5, shirt);
  cat.ellipse(28, 35 + bob, 10, 8, shirtHi);
  cat.ellipse(38, 41 + bob, 8, 6, shirtSh);

  // Chubby round tabby head + sturdy ears
  cat.tri(18, 18 + bob, 20, 6 + bob, 28, 13 + bob, orange);
  cat.tri(46, 18 + bob, 44, 6 + bob, 36, 13 + bob, orange);
  cat.ellipse(32, 21 + bob, 14.5, 11.0, orange);
  cat.ellipse(32, 24 + bob, 15.0, 8.0, orange);
  cat.ellipse(31, 18 + bob, 10.5, 6.5, orangeHi);
  cat.tri(20, 15 + bob, 21, 9 + bob, 26, 13 + bob, '#fda4af');
  cat.tri(44, 15 + bob, 43, 9 + bob, 38, 13 + bob, '#fda4af');

  cat.addOutline(out);

  // Tabby M stripes & wide puffy cream cheeks/chin like Fatso
  cat.line(29, 12 + bob, 29, 15 + bob, stripe, 1);
  cat.line(32, 12 + bob, 32, 16 + bob, stripe, 1);
  cat.line(35, 12 + bob, 35, 15 + bob, stripe, 1);
  cat.ellipse(32, 25 + bob, 10.5, 5.2, cream);

  // Shirt collar points & center placket
  cat.tri(24, 30 + bob, 31, 30 + bob, 28, 35 + bob, shirtHi);
  cat.tri(33, 30 + bob, 40, 30 + bob, 36, 35 + bob, shirtHi);
  cat.line(32, 32 + bob, 32, 43 + bob, shirtSh, 1);

  // Happy smug half-closed squinting eyes & nose
  cat.line(23, 20 + bob, 28, 19 + bob, out, 2);
  cat.line(41, 20 + bob, 36, 19 + bob, out, 2);
  cat.pset(26, 21 + bob, '#78350f');
  cat.pset(38, 21 + bob, '#78350f');
  cat.tri(30, 22 + bob, 34, 22 + bob, 32, 24 + bob, '#f472b6');
  cat.line(29, 25 + bob, 35, 25 + bob, '#78350f', 1);

  // Foreground piano keyboard + orange paws reaching directly ONTO the keys
  const synth = clearLayer(subB);
  synth.rect(8, 45, 48, 14, '#1e293b');
  synth.rect(10, 47, 44, 10, '#f8fafc');
  synth.addOutline('#0f172a');
  for (let k = 12; k < 52; k += 4) {
    synth.line(k, 47, k, 57, '#cbd5e1', 1);
    if (k % 12 !== 8) {
      synth.rect(k - 1, 47, 2, 5, '#0f172a');
    }
  }
  synth.rect(f.isAlt ? 40 : 20, 52, 4, 5, f.isAction ? '#38bdf8' : '#e0f2fe');

  // Reaching orange sleeves + cream paws touching top edge of piano keys
  const lTap = f.isAction && !f.isAlt ? 2 : 0;
  const rTap = f.isAction && f.isAlt ? 2 : 0;
  synth.line(23, 38 + bob, 22, 47 + lTap, shirt, 5);
  synth.line(41, 38 + bob, 42, 47 + rTap, shirt, 5);
  synth.line(22, 42 + bob, 22, 48 + lTap, orange, 4);
  synth.line(42, 42 + bob, 42, 48 + rTap, orange, 4);
  synth.ellipse(22, 49 + lTap, 4.0, 2.5, cream);
  synth.ellipse(42, 49 + rTap, 4.0, 2.5, cream);
  synth.line(18, 49 + lTap, 26, 49 + lTap, out, 1);
  synth.line(38, 49 + rTap, 46, 49 + rTap, out, 1);

  root.composite(cat, 0, 0);
  root.composite(synth, 0, 0);

  if (f.isAction) {
    const nOff = f.isAlt ? -2 : 0;
    root.stamp(49, 9 + nOff, MUSIC_NOTE_DOUBLE, { K: '#0f172a', C: '#38bdf8' });
    root.stamp(6, 12 - nOff, MUSIC_NOTE_SINGLE, { K: '#0f172a', C: '#fde047' });
  }
};

/**
 * HD 64x64: Nyan Cat (`nyan-pop`)
 * Matched to real PNG: crisp toasted Pop-Tart biscuit with pink icing + hot-pink sprinkles,
 * wide grey pixel cat face with catchlight eyes, rosy cheeks, `w` mouth, 4 stubby legs,
 * tail, and 6-color stepped rainbow trail.
 */
const drawNyanPopHd: CharacterRenderer = (root, f) => {
  const out = '#09090b';
  const crust = '#f6c98e';
  const crustSh = '#d99b52';
  const icing = '#ff8fe6';
  const sprinkle = '#ff2a9d';
  const grey = '#9ca3af';
  const greyHi = '#d1d5db';
  const bob = f.bobY;

  const colors = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];
  const waveShift = f.isAlt ? 1 : -1;
  for (let stripeIdx = 0; stripeIdx < colors.length; stripeIdx++) {
    const baseY = 23 + stripeIdx * 3 + bob;
    for (let x = 2; x < 24; x++) {
      const segWave = ((x >> 2) + (f.isAlt ? 1 : 0)) % 2 === 0 ? 0 : waveShift;
      root.rect(x, baseY + segWave, 1, 3, colors[stripeIdx]);
    }
  }

  const nyan = clearLayer(subA);
  const legS = f.isWalk || f.isAction ? f.stepShift : 0;
  nyan.line(18, 35 + bob, 11, 31 + bob + waveShift, grey, 3);
  nyan.rect(20 + legS, 45 + bob, 4, 6, grey);
  nyan.rect(28 - legS, 45 + bob, 4, 6, grey);
  nyan.rect(36 + legS, 45 + bob, 4, 6, grey);
  nyan.rect(44 - legS, 45 + bob, 4, 6, grey);

  nyan.rect(19, 20 + bob, 28, 25, crust);
  nyan.rect(21, 19 + bob, 24, 27, crust);

  nyan.rect(22, 22 + bob, 22, 21, icing);
  nyan.pset(25, 25 + bob, sprinkle);
  nyan.pset(31, 24 + bob, sprinkle);
  nyan.pset(28, 30 + bob, sprinkle);
  nyan.pset(24, 37 + bob, sprinkle);
  nyan.pset(33, 39 + bob, sprinkle);
  nyan.pset(36, 27 + bob, sprinkle);

  // Wider classic grey Nyan head overlapping Pop-Tart
  nyan.tri(34, 29 + bob, 36, 17 + bob, 43, 25 + bob, grey);
  nyan.tri(57, 29 + bob, 55, 17 + bob, 48, 25 + bob, grey);
  nyan.ellipse(45.5, 32 + bob, 12.2, 8.8, grey);
  nyan.ellipse(45.5, 29.5 + bob, 9.5, 5.2, greyHi);

  nyan.addOutline(out);
  nyan.line(21, 44 + bob, 38, 44 + bob, crustSh, 1);

  nyan.rect(39, 29 + bob, 3, 3, out);
  nyan.rect(50, 29 + bob, 3, 3, out);
  nyan.pset(39, 29 + bob, '#ffffff');
  nyan.pset(50, 29 + bob, '#ffffff');
  nyan.pset(46, 31 + bob, out);
  nyan.rect(36, 33 + bob, 3, 2, '#fb7185');
  nyan.rect(52, 33 + bob, 3, 2, '#fb7185');
  nyan.rect(42, 34 + bob, 7, 1, '#18181b');
  nyan.pset(42, 33 + bob, '#18181b');
  nyan.pset(45, 33 + bob, '#18181b');
  nyan.pset(48, 33 + bob, '#18181b');

  if (f.isAction) {
    root.stamp(52, 9, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    root.stamp(6, 12, SPARKLE_4PT, { W: '#ffffff', Y: '#38bdf8' });
    root.pset(28, 10 - waveShift, '#ffffff');
  }

  root.composite(nyan, 0, 0);
};

/**
 * HD 64x64: Bongo Cat (`meo-bongo`)
 * Matched to real PNG: smooth rounded marshmallow white silhouette with crisp dark outline,
 * centered triangular ears, high-set dot eyes + crisp `:3` mouth between the eyes,
 * pink toe-bean paws alternating slams on twin wooden bongo drums along a slanted white desk.
 */
const drawMeoBongoHd: CharacterRenderer = (root, f) => {
  const out = '#111827';
  const white = '#ffffff';
  const furSh = '#e2e8f0';
  const pawPink = '#fda4af';
  const drumWood = '#d97706';
  const drumDark = '#92400e';
  const drumHead = '#fef3c7';
  const bob = f.bobY;

  const bongo = clearLayer(subA);
  // Slanted white table surface spanning bottom third
  bongo.tri(4, 41, 60, 52, 60, 62, white);
  bongo.tri(4, 41, 60, 62, 4, 62, '#f1f5f9');

  // Marshmallow white head & dome body
  bongo.tri(20, 25 + bob, 24, 13 + bob, 30, 20 + bob, white);
  bongo.tri(45, 28 + bob, 44, 15 + bob, 37, 21 + bob, white);
  bongo.ellipse(32.5, 32 + bob, 16, 12.5, white);
  bongo.ellipse(33, 39 + bob, 14.5, 8.5, white);

  // Chubby raised paws with pink toe beans (alternating bongo slaps on action)
  const leftSlap = f.isAction ? (f.isAlt ? 0 : 7) : 0;
  const rightSlap = f.isAction ? (f.isAlt ? 7 : 0) : 0;
  bongo.ellipse(17, 36 + bob + leftSlap, 5.0, 4.8, white);
  bongo.ellipse(47, 41 + bob + rightSlap, 5.0, 4.8, white);

  // Twin wooden bongo drums positioned slightly right-of-center on desk edge
  bongo.ellipse(27, 50, 5.8, 4.2, drumDark);
  bongo.ellipse(27, 48, 5.6, 2.8, drumWood);
  bongo.ellipse(27, 47, 4.6, 1.8, drumHead);

  bongo.ellipse(39, 52, 5.4, 4.0, drumDark);
  bongo.ellipse(39, 50, 5.2, 2.6, drumWood);
  bongo.ellipse(39, 49, 4.2, 1.7, drumHead);

  bongo.addOutline(out);
  bongo.line(4, 40, 60, 51, out, 2);

  // Crisp dot eyes & `:3` mouth aligned cleanly like the original Bongo Cat drawing
  bongo.circle(26, 28 + bob, 1.8, out);
  bongo.circle(38, 30 + bob, 1.8, out);
  bongo.pset(25, 27 + bob, '#ffffff');
  bongo.pset(37, 29 + bob, '#ffffff');
  bongo.pset(29, 30 + bob, out);
  bongo.pset(30, 31 + bob, out);
  bongo.pset(31, 30 + bob, out);
  bongo.pset(32, 31 + bob, out);
  bongo.pset(33, 30 + bob, out);
  bongo.ellipse(33, 41 + bob, 8, 2.5, furSh);

  if (leftSlap === 0) {
    bongo.ellipse(17, 36 + bob, 2.2, 1.8, pawPink);
    bongo.pset(15, 33 + bob, pawPink);
    bongo.pset(17, 32 + bob, pawPink);
    bongo.pset(19, 33 + bob, pawPink);
  }
  if (rightSlap === 0) {
    bongo.ellipse(47, 41 + bob, 2.2, 1.8, pawPink);
    bongo.pset(45, 38 + bob, pawPink);
    bongo.pset(47, 37 + bob, pawPink);
    bongo.pset(49, 38 + bob, pawPink);
  }

  root.composite(bongo, 0, 0);

  if (f.isAction) {
    const sx = f.isAlt ? 39 : 27;
    const sy = f.isAlt ? 45 : 43;
    root.line(sx - 5, sy - 4, sx - 2, sy - 2, '#f97316', 1);
    root.line(sx + 5, sy - 4, sx + 2, sy - 2, '#f97316', 1);
    root.stamp(49, 10 + (f.isAlt ? -2 : 0), MUSIC_NOTE_SINGLE, { K: out, C: '#ec4899' });
    root.stamp(8, 12 + (f.isAlt ? 0 : -2), MUSIC_NOTE_DOUBLE, { K: out, C: '#38bdf8' });
  }
};

/**
 * HD 64x64: Ben the "Huh?" Cat (`meo-huh`)
 * Matched to real photo: chubby pure-white cat with signature dark charcoal forehead cap
 * between the ears + black fur stripe along left back flank, big round glossy eyes, soft pink
 * nose, pursed confused mouth in idle, and wide open "HUH?" mouth + floating `?` on action.
 */
const drawMeoHuhHd: CharacterRenderer = (root, f) => {
  const out = '#1f2937';
  const white = '#f8fafc';
  const hi = '#ffffff';
  const shade = '#e2e8f0';
  const blackFur = '#18181b';
  const earPink = '#eab4b4';
  const nosePink = '#e5a3a8';
  const bob = f.bobY;
  const tilt = f.isAction ? 1 : 0;

  const cat = clearLayer(subA);
  // Extra-chubby pear-shaped white torso merged seamlessly into neck like Ben's photo
  cat.ellipse(30, 45 + bob, 17.5, 12.2, white);
  cat.ellipse(32, 43 + bob, 14.0, 9.5, hi);
  cat.ellipse(21 + f.stepShift, 55 + bob, 4.4, 2.8, white);
  cat.ellipse(41 - f.stepShift, 55 + bob, 4.4, 2.8, white);
  // Signature black stripe along left back flank
  cat.ellipse(15, 44 + bob, 2.8, 7.5, blackFur);
  cat.ellipse(18, 34 + bob, 2.2, 4.2, blackFur);

  // Ears + chubby round white head
  cat.tri(19 + tilt, 25 + bob, 18 + tilt, 11 + bob, 28 + tilt, 18 + bob, shade);
  cat.tri(36 + tilt, 18 + bob, 45 + tilt, 10 + bob, 45 + tilt, 25 + bob, shade);
  cat.ellipse(32 + tilt, 26 + bob, 13.8, 11.2, white);
  cat.ellipse(33 + tilt, 25 + bob, 11.2, 8.8, hi);

  // Soft pale pink inner ears & dark crown cap right between the ears
  cat.tri(20 + tilt, 22 + bob, 20 + tilt, 14 + bob, 25 + tilt, 18 + bob, earPink);
  cat.tri(39 + tilt, 18 + bob, 43 + tilt, 13 + bob, 43 + tilt, 22 + bob, earPink);
  cat.ellipse(31.5 + tilt, 17.2 + bob, 6.8, 2.3, blackFur);
  cat.pset(24 + tilt, 18 + bob, blackFur);
  cat.pset(39 + tilt, 17 + bob, blackFur);

  cat.addOutline(out);

  // Soft cheek contour & big wide-eyed staredown expression
  cat.ellipse(32 + tilt, 31 + bob, 10.5, 4.5, hi);
  cat.circle(27 + tilt, 24 + bob, 2.8, '#4b5563');
  cat.circle(37 + tilt, 23 + bob, 2.8, '#4b5563');
  cat.circle(27 + tilt, 24 + bob, 2.0, '#09090b');
  cat.circle(37 + tilt, 23 + bob, 2.0, '#09090b');
  cat.pset(26 + tilt, 23 + bob, '#ffffff');
  cat.pset(36 + tilt, 22 + bob, '#ffffff');

  // Pale pink nose bridge
  cat.tri(30 + tilt, 27 + bob, 35 + tilt, 27 + bob, 32 + tilt, 29 + bob, nosePink);

  if (f.isAction) {
    // Open quizzical "HUH?" mouth
    cat.ellipse(32 + tilt, 32 + bob, 3.2, 2.2, '#881337');
    cat.ellipse(32 + tilt, 33 + bob, 2.0, 1.0, '#f472b6');
  } else {
    // Pursed downward confused mouth just like real photo
    cat.line(29, 30 + bob, 32, 29 + bob, '#374151', 1);
    cat.line(32, 29 + bob, 35, 30 + bob, '#374151', 1);
  }

  root.composite(cat, 0, 0);

  if (f.isAction) {
    const qy = f.isAlt ? 7 : 9;
    root.line(48, qy, 53, qy, '#facc15', 2);
    root.line(53, qy, 53, qy + 4, '#facc15', 2);
    root.line(53, qy + 4, 50, qy + 6, '#facc15', 2);
    root.pset(50, qy + 9, '#facc15');
    root.pset(51, qy + 9, '#facc15');
    root.stamp(10, qy + 2, SPARKLE_4PT, { A: '#fde047', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Crying Banana Cat (`meo-khoc-chuoi`)
 * Matched to real photo: curved yellow banana peel suit with brown top stem & bottom tip,
 * peach stubby arms/legs poking out, and tiny sad ginger-and-white crying kitten face inside
 * the oval hood with giant glassy watery eyes and twin cyan tear streams.
 */
const drawMeoKhocChuoiHd: CharacterRenderer = (root, f) => {
  const out = '#291d0e';
  const yellow = '#facc15';
  const yellowHi = '#fef08a';
  const yellowSh = '#ca8a04';
  const stemBrown = '#713f12';
  const pawTan = '#e5c1a1';
  const catGinger = '#c98a5b';
  const catCream = '#faf5f0';
  const bob = f.bobY;

  const banana = clearLayer(subA);
  // Tilted brown banana stem at tapered crown
  banana.line(28, 15 + bob, 25, 7 + bob, stemBrown, 3);
  // Curved yellow banana peel silhouette (tapered crown -> rounded mid -> stubby feet)
  banana.ellipse(31, 20 + bob, 8.5, 7.0, yellow);
  banana.ellipse(32, 33 + bob, 12.2, 16.5, yellow);
  banana.ellipse(30, 29 + bob, 8.0, 13.0, yellowHi);
  banana.ellipse(38, 34 + bob, 4.2, 13.5, yellowSh);
  // Stubby tan arms & short flat feet jutting from banana suit
  banana.line(21, 39 + bob, 14, 43 + bob, pawTan, 3);
  banana.line(43, 39 + bob, 50, 43 + bob, pawTan, 3);
  banana.rect(24 + f.stepShift, 49 + bob, 5, 5, pawTan);
  banana.rect(34 - f.stepShift, 49 + bob, 5, 5, pawTan);

  banana.addOutline('#3f2c14');

  // Banana bottom ripened brown blossom nub & front peel seam
  banana.ellipse(31, 46 + bob, 3.2, 2.2, stemBrown);
  banana.line(31, 35 + bob, 31, 45 + bob, yellowSh, 1);

  // Circular face window framed by yellow hood rim
  banana.circle(31, 25 + bob, 9.4, yellowSh);
  banana.ellipse(31, 25 + bob, 8.5, 8.0, catGinger);
  banana.ellipse(31, 27 + bob, 8.0, 6.0, catCream);
  // Ginger crown patches framing tiny white forehead triangle
  banana.ellipse(26, 20 + bob, 3.8, 2.5, catGinger);
  banana.ellipse(36, 20 + bob, 3.8, 2.5, catGinger);

  // Huge watery sad eyes with crisp tear catchlights
  banana.circle(26, 25 + bob, 2.4, '#09090b');
  banana.circle(36, 25 + bob, 2.4, '#09090b');
  banana.pset(25, 24 + bob, '#ffffff');
  banana.pset(35, 24 + bob, '#ffffff');
  banana.pset(27, 26 + bob, '#bae6fd');
  banana.pset(37, 26 + bob, '#bae6fd');

  // Sad soft pink muzzle/nose
  banana.ellipse(31, 28 + bob, 2.4, 1.8, '#e89aa9');
  banana.pset(31, 30 + bob, '#be185d');

  // Cyan tear streams (subtle in idle, gushing + floor puddle on action)
  const tearLen = f.isAction ? (f.isAlt ? 16 : 14) : 5;
  banana.line(25, 27 + bob, 24, 27 + tearLen + bob, '#38bdf8', f.isAction ? 2 : 1);
  banana.line(37, 27 + bob, 38, 27 + tearLen + bob, '#38bdf8', f.isAction ? 2 : 1);
  banana.pset(25, 28 + bob, '#e0f2fe');
  banana.pset(37, 28 + bob, '#e0f2fe');

  root.composite(banana, 0, 0);

  if (f.isAction) {
    root.ellipse(22, 57, 4.5, 1.5, '#38bdf8');
    root.ellipse(41, 57, 4.5, 1.5, '#38bdf8');
    root.pset(18, 36 + (f.isAlt ? 2 : 0), '#7dd3fc');
    root.pset(46, 35 + (f.isAlt ? 0 : 2), '#7dd3fc');
  }
};

/**
 * HD 64x64: Sad Thumbs Up Cat (`meo-khoc-like`)
 * Matched to real photo: watery-eyed crying brown-and-white tabby cat with glossy dark tears
 * and a clear foreground raised white thumbs-up paw on the left holding strong ("I'm fine").
 */
const drawMeoKhocLikeHd: CharacterRenderer = (root, f) => {
  const out = '#1f1612';
  const white = '#f8fafc';
  const hi = '#ffffff';
  const shade = '#e2e8f0';
  const brown = '#7c5338';
  const brownDark = '#4a3020';
  const earPink = '#eab0b4';
  const bob = f.bobY;

  const cat = clearLayer(subA);
  // White chest & right-shifted cat head/shoulders leaving room on left for iconic thumbs-up
  cat.ellipse(37, 45 + bob, 14.0, 11.0, white);
  cat.ellipse(38, 43 + bob, 11.0, 8.5, hi);
  cat.ellipse(31 + f.stepShift, 55 + bob, 4.0, 2.5, white);
  cat.ellipse(46 - f.stepShift, 55 + bob, 4.0, 2.5, white);

  // Ears (wide tilted left ear & right ear) + round plump white face
  cat.tri(25, 23 + bob, 24, 9 + bob, 34, 15 + bob, brown);
  cat.tri(43, 15 + bob, 50, 10 + bob, 50, 23 + bob, brown);
  cat.ellipse(38, 25 + bob, 13.0, 11.0, white);
  cat.ellipse(39, 24 + bob, 10.5, 8.5, hi);

  // Signature brown fur cap over top forehead + left jaw cheek patch like ref photo
  cat.ellipse(33, 16 + bob, 5.5, 3.0, brown);
  cat.ellipse(45, 16 + bob, 5.5, 3.2, brownDark);
  cat.ellipse(27, 29 + bob, 3.0, 4.8, brown);
  cat.tri(26, 20 + bob, 26, 13 + bob, 31, 16 + bob, earPink);
  cat.tri(45, 16 + bob, 49, 13 + bob, 49, 20 + bob, earPink);
  cat.addOutline(out);

  // Giant watery dark crying eyes + cyan tear shimmer
  cat.circle(32, 24 + bob, 3.2, '#09090b');
  cat.circle(44, 24 + bob, 3.2, '#09090b');
  cat.pset(31, 23 + bob, '#ffffff');
  cat.pset(43, 23 + bob, '#ffffff');
  cat.pset(33, 25 + bob, '#bae6fd');
  cat.pset(45, 25 + bob, '#bae6fd');
  cat.line(31, 27 + bob, 31, (f.isAction ? 34 : 29) + bob, '#38bdf8', 1);
  cat.line(44, 27 + bob, 44, (f.isAction ? 34 : 29) + bob, '#38bdf8', 1);

  // Soft pink nose + quivering sad frown
  cat.ellipse(38, 29 + bob, 2.6, 1.8, '#e89ba8');
  cat.line(35, 32 + bob, 38, 31 + bob, '#475569', 1);
  cat.line(38, 31 + bob, 41, 32 + bob, '#475569', 1);

  // Unmistakable foreground white THUMBS UP raised on left (short thick thumb on right edge of wide curled fist!)
  const thumbLayer = clearLayer(subB);
  const tLift = f.isAction && f.isAlt ? -2 : 0;
  // Arm connecting from chest to angled palm/fist
  thumbLayer.line(27, 49 + bob, 19, 43 + bob + tLift, white, 5);
  // Wide chunky curled fist (x = 9..20, y = 35..44) so fingers are on left & thumb rises from right knuckle
  thumbLayer.ellipse(14.5, 39.5 + bob + tLift, 5.8, 4.6, white);
  // Short stubby THUMB rising cleanly from the inner-right side of the fist (only ~5px above knuckles)
  thumbLayer.line(18, 37 + bob + tLift, 19, 31 + bob + tLift, hi, 3);
  thumbLayer.addOutline(out);
  // Visible folded finger creases across the LEFT front of the fist so it reads 100% as a thumbs-up
  thumbLayer.line(10, 38 + bob + tLift, 14, 38 + bob + tLift, shade, 1);
  thumbLayer.line(10, 40 + bob + tLift, 14, 40 + bob + tLift, shade, 1);
  thumbLayer.line(10, 42 + bob + tLift, 14, 42 + bob + tLift, shade, 1);
  thumbLayer.line(15, 36 + bob + tLift, 15, 43 + bob + tLift, '#94a3b8', 1);
  thumbLayer.pset(18, 31 + bob + tLift, '#fbcfe8');

  root.composite(cat, 0, 0);
  root.composite(thumbLayer, 0, 0);

  if (f.isAction) {
    root.stamp(8, 22 + tLift, SPARKLE_4PT, { A: '#fde047', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Maxwell the Cat (`meo-xoay-maxwell`)
 * Matched to real photo: iconic compact 3D tuxedo loaf cat with flat glossy charcoal-black
 * body/back, outward pointed ears, warm cream-white chest V-bib & whisker cheeks, crisp white
 * whiskers, round dark eyes, and spinning turntable arcs + notes on action.
 */
const drawMeoXoayMaxwellHd: CharacterRenderer = (root, f) => {
  const out = '#09090b';
  const fur = '#18181f';
  const furHi = '#2c2c38';
  const furSh = '#0e0e12';
  const cream = '#fae7c8';
  const creamHi = '#fff7e8';
  const bob = f.bobY;

  const loaf = clearLayer(subA);
  const spinShift = f.isAction ? (f.isAlt ? -5 : 5) : 0;

  // Compact 3D loaf body extending backward-left matching the iconic meme silhouette
  loaf.ellipse(28 - spinShift, 41 + bob, 17.5, 11.0, fur);
  loaf.ellipse(27 - spinShift, 34 + bob, 14.5, 6.0, furHi);
  loaf.ellipse(30 - spinShift, 49 + bob, 16.0, 4.0, furSh);

  // Round front cat head with crisp outward tilted pointed ears
  const hx = 36 + spinShift;
  loaf.tri(hx - 11, 23 + bob, hx - 14, 15 + bob, hx - 4, 18 + bob, fur);
  loaf.tri(hx + 3, 18 + bob, hx + 13, 13 + bob, hx + 11, 22 + bob, fur);
  loaf.ellipse(hx, 25 + bob, 12.2, 9.8, fur);
  loaf.ellipse(hx, 22 + bob, 10.0, 6.5, furHi);

  // Subtle dark slate outline so glossy black fur stays legible on dark backgrounds too
  loaf.addOutline('#334155');
  loaf.ellipse(27 - spinShift, 31 + bob, 12.0, 2.0, '#383848');

  // Iconic warm-cream tuxedo chest V-bib & lower tucked belly spot
  loaf.tri(hx - 8, 32 + bob, hx + 8, 32 + bob, hx, 44 + bob, cream);
  loaf.ellipse(hx, 45 + bob, 2.5, 3.0, creamHi);

  // Crisp white muzzle cheeks flanking dark nose bridge + tiny pink nose lip
  loaf.ellipse(hx - 6, 27 + bob, 4.0, 2.2, creamHi);
  loaf.ellipse(hx + 6, 27 + bob, 4.0, 2.2, creamHi);
  loaf.ellipse(hx, 25 + bob, 2.8, 2.2, fur);
  loaf.line(hx - 2, 28 + bob, hx + 2, 28 + bob, '#e89ba8', 1);

  // Calm shiny eyes with faint yellow-amber rim & bright white catchlights
  loaf.circle(hx - 5, 22 + bob, 2.2, '#ca8a04');
  loaf.circle(hx + 5, 22 + bob, 2.2, '#ca8a04');
  loaf.circle(hx - 5, 22 + bob, 1.5, '#09090b');
  loaf.circle(hx + 5, 22 + bob, 1.5, '#09090b');
  loaf.pset(hx - 6, 21 + bob, '#ffffff');
  loaf.pset(hx + 4, 21 + bob, '#ffffff');

  // Fanning white whiskers matching ref photo
  loaf.line(hx - 9, 27 + bob, hx - 16, 28 + bob, '#ffffff', 1);
  loaf.line(hx - 8, 29 + bob, hx - 15, 31 + bob, '#e2e8f0', 1);
  loaf.line(hx + 9, 27 + bob, hx + 16, 28 + bob, '#ffffff', 1);
  loaf.line(hx + 8, 29 + bob, hx + 15, 31 + bob, '#e2e8f0', 1);

  if (f.isAction) {
    // Spinning floor ring underneath Maxwell
    root.ellipse(32, 54, 19, 3.5, '#22d3ee');
    root.ellipse(32, 54, 15, 2.2, '#09090b');
  }

  root.composite(loaf, 0, 0);

  if (f.isAction) {
    root.stamp(8, 10 + (f.isAlt ? 2 : 0), MUSIC_NOTE_DOUBLE, { K: out, C: '#38bdf8' });
    root.stamp(49, 9 + (f.isAlt ? 0 : 2), MUSIC_NOTE_SINGLE, { K: out, C: '#f472b6' });
  }
};

/**
 * HD 64x64: OIIA OIIA Cat / Ethel (`meo-xoay-uiia`)
 * Matched to real photo: compact short-legged brown-grey striped tabby munchkin with white
 * chest bib & white socked toe tips, striped cheeks, wide dark eyes; transforms into a rapid
 * horizontal spin-blur disc with vibrant cyan/yellow/violet motion rings on action!
 */
const drawMeoXoayUiiaHd: CharacterRenderer = (root, f) => {
  const out = '#1c1917';
  const fur = '#6d6055';
  const furHi = '#8d7e70';
  const stripe = '#3b312a';
  const white = '#f5f2eb';
  const earPink = '#d69ea6';
  const bob = f.bobY;

  if (f.isAction) {
    // High-speed "OIIA OIIA" horizontal spinning cat silhouette keeping clear twin cat ears & paws
    const spin = clearLayer(subA);
    const sx = f.isAlt ? -2 : 2;
    spin.ellipse(32, 38 + bob, 18.5, 11.5, fur);
    spin.ellipse(32, 35 + bob, 16.5, 7.5, furHi);
    // Twin blurred spinning cat ears + head streaks so it unmistakably reads as a spinning cat
    spin.tri(21 + sx, 25 + bob, 20 + sx, 13 + bob, 29 + sx, 20 + bob, fur);
    spin.tri(35 + sx, 20 + bob, 44 + sx, 13 + bob, 43 + sx, 25 + bob, fur);
    spin.ellipse(32 + sx, 25 + bob, 13.0, 7.5, furHi);
    spin.addOutline(out);

    // Motion-smeared tabby stripes, white chest bib blur, blurred eye streak & white socked paws
    spin.line(16, 30 + bob, 48, 30 + bob, stripe, 2);
    spin.line(18, 35 + bob, 46, 35 + bob, white, 2);
    spin.line(16, 40 + bob, 48, 40 + bob, stripe, 2);
    spin.line(21 + sx, 25 + bob, 27 + sx, 25 + bob, '#09090b', 2);
    spin.line(37 + sx, 25 + bob, 43 + sx, 25 + bob, '#09090b', 2);
    spin.rect(20, 48 + bob, 5, 4, white);
    spin.rect(39, 48 + bob, 5, 4, white);
    root.composite(spin, 0, 0);

    // Neon cyan/amber/pink supersonic spin rings
    root.line(6, 26 + bob, 14, 24 + bob, '#22d3ee', 2);
    root.line(50, 24 + bob, 58, 26 + bob, '#f472b6', 2);
    root.line(6, 40 + bob, 14, 42 + bob, '#fde047', 2);
    root.line(50, 42 + bob, 58, 40 + bob, '#22d3ee', 2);
    root.ellipse(32, 54, 19, 2.5, '#38bdf8');
    return;
  }

  // Idle pose matching real munchkin Ethel photo
  const cat = clearLayer(subA);
  // Compact chubby striped body extending slightly left
  cat.ellipse(29, 39 + bob, 12.5, 9.5, fur);
  cat.ellipse(30, 36 + bob, 9.5, 6.5, furHi);
  // Short stubby hind leg + twin front munchkin legs
  cat.rect(20, 44 + bob, 4, 8, fur);
  cat.rect(29, 44 + bob, 4, 11, fur);
  cat.rect(38, 44 + bob, 4, 11, fur);

  // Upright tabby ears + chubby wide cheeks (centered cleanly around x=35)
  cat.tri(27, 23 + bob, 27, 11 + bob, 34, 17 + bob, fur);
  cat.tri(37, 17 + bob, 44, 11 + bob, 44, 23 + bob, fur);
  cat.ellipse(35.5, 24 + bob, 10.5, 8.8, fur);
  cat.ellipse(35.5, 25 + bob, 9.2, 6.2, furHi);
  cat.tri(28, 21 + bob, 28, 14 + bob, 32, 18 + bob, earPink);
  cat.tri(39, 18 + bob, 43, 14 + bob, 43, 21 + bob, earPink);

  cat.addOutline(out);

  // Crisp white chest bib, muzzle pads & 4 white toe tips matching Ethel photo
  cat.tri(30, 30 + bob, 41, 30 + bob, 36, 42 + bob, white);
  cat.ellipse(35.5, 27 + bob, 4.2, 2.2, white);
  cat.rect(20, 50 + bob, 4, 2, white);
  cat.rect(29, 53 + bob, 4, 2, white);
  cat.rect(38, 53 + bob, 4, 2, white);

  // Dark brown-grey tabby forehead `M` & cheek/flank stripes
  cat.line(33, 16 + bob, 33, 19 + bob, stripe, 1);
  cat.line(36, 16 + bob, 36, 20 + bob, stripe, 1);
  cat.line(39, 16 + bob, 39, 19 + bob, stripe, 1);
  cat.line(21, 35 + bob, 27, 37 + bob, stripe, 1);
  cat.line(21, 39 + bob, 26, 41 + bob, stripe, 1);

  // Wide round glossy eyes & little pink nose
  cat.circle(31, 23 + bob, 2.2, '#09090b');
  cat.circle(40, 23 + bob, 2.2, '#09090b');
  cat.pset(30, 22 + bob, '#ffffff');
  cat.pset(39, 22 + bob, '#ffffff');
  cat.pset(35, 25 + bob, '#e89ba8');
  cat.pset(36, 25 + bob, '#e89ba8');
  cat.line(34, 27 + bob, 37, 27 + bob, stripe, 1);

  root.composite(cat, 0, 0);
};

export const HD_CHARACTER_RENDERERS: Partial<Record<CharacterId, CharacterRenderer>> = {
  'meo-popcat': drawMeoPopcatHd,
  'meo-cau-co': drawMeoCauCoHd,
  'meo-an-rau': drawMeoAnRauHd,
  'meo-ban-phim': drawMeoBanPhimHd,
  'nyan-pop': drawNyanPopHd,
  'meo-bongo': drawMeoBongoHd,
  'meo-huh': drawMeoHuhHd,
  'meo-khoc-chuoi': drawMeoKhocChuoiHd,
  'meo-khoc-like': drawMeoKhocLikeHd,
  'meo-xoay-maxwell': drawMeoXoayMaxwellHd,
  'meo-xoay-uiia': drawMeoXoayUiiaHd,
  ...MEME_HD_CHARACTER_RENDERERS,
  ...ANIMAL_MEME_HD_RENDERERS,
  ...MEME_SET5_HD_RENDERERS,
  ...ANIMAL_SET6_HD_RENDERERS,
  ...CREATURE_SET7_HD_RENDERERS,
  ...MYTHIC_SPIRITS_HD_RENDERERS,
  ...NATURE_SPIRITS_HD_RENDERERS,
};
