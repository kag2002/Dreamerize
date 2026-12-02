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
 * HD 64x64: White Bengal Tiger Spirit (`bach-ho-than`)
 * Matched to Standing White Tiger photo: pure frost-white fur, dark chocolate-charcoal
 * Bengal stripes curving across forehead ("wang" royal mark), cheeks, flanks & tail,
 * pale ice-blue tiger eyes, pink nose, and glowing cyan spirit claw slash on action!
 */
const drawBachHoThanHd: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const fur = '#f8fafc';
  const hi = '#ffffff';
  const shade = '#cbd5e1';
  const stripe = '#3f2e26';
  const iceBlue = '#38bdf8';
  const bob = f.bobY;

  const tiger = clearLayer(layerA);
  // Sweeping striped white tiger tail curling behind left hip
  tiger.line(19, 44 + bob, 11, 35 + bob, fur, 4);
  tiger.circle(11, 34 + bob, 2.2, stripe);

  // Muscular white tiger chest, fluffy cheek ruffs & sturdy tiger paws
  tiger.ellipse(32, 44 + bob, 13.5, 11.5, fur);
  tiger.ellipse(32, 44 + bob, 9.0, 9.0, hi);
  tiger.ellipse(22 + f.stepShift, 55 + bob, 4.5, 2.5, hi);
  tiger.ellipse(42 - f.stepShift, 55 + bob, 4.5, 2.5, hi);

  // Rounded Bengal tiger ears & broad striped feline skull
  tiger.circle(19, 14 + bob, 4.2, fur);
  tiger.circle(45, 14 + bob, 4.2, fur);
  tiger.ellipse(32, 23 + bob, 13.8, 10.5, fur);
  tiger.ellipse(21, 27 + bob, 4.5, 4.0, shade);
  tiger.ellipse(43, 27 + bob, 4.5, 4.0, shade);

  tiger.addOutline(out);

  // Authentic dark Bengal stripes on ears, crown `wang` mark, cheeks, tail & shoulders!
  tiger.circle(19, 14 + bob, 2.0, stripe);
  tiger.circle(45, 14 + bob, 2.0, stripe);
  tiger.line(29, 14 + bob, 35, 14 + bob, stripe, 1);
  tiger.line(28, 16 + bob, 36, 16 + bob, stripe, 1);
  tiger.line(32, 13 + bob, 32, 18 + bob, stripe, 1);
  tiger.line(19, 23 + bob, 23, 24 + bob, stripe, 1);
  tiger.line(41, 24 + bob, 45, 23 + bob, stripe, 1);
  tiger.line(19, 38 + bob, 26, 40 + bob, stripe, 2);
  tiger.line(38, 40 + bob, 45, 38 + bob, stripe, 2);
  tiger.line(20, 44 + bob, 25, 45 + bob, stripe, 1);
  tiger.line(39, 45 + bob, 44, 44 + bob, stripe, 1);
  tiger.pset(13, 37 + bob, stripe);
  tiger.pset(16, 40 + bob, stripe);

  // Icy Bengal tiger eyes (crisp 2x2 dark pupils inside glacier-blue iris), pink nose & smile
  tiger.circle(26, 22 + bob, 2.4, iceBlue);
  tiger.circle(38, 22 + bob, 2.4, iceBlue);
  tiger.rect(25, 21 + bob, 2, 2, '#09090b');
  tiger.rect(37, 21 + bob, 2, 2, '#09090b');
  tiger.pset(24, 21 + bob, '#ffffff');
  tiger.pset(36, 21 + bob, '#ffffff');
  tiger.tri(30, 25 + bob, 34, 25 + bob, 32, 27 + bob, '#f472b6');
  tiger.line(29, 28 + bob, 32, 27 + bob, stripe, 1);
  tiger.line(32, 27 + bob, 35, 28 + bob, stripe, 1);

  root.composite(tiger, 0, 0);

  if (f.isAction) {
    // Spectral cyan claw slash + spirit flame sparkles
    const sl = f.isAlt ? -2 : 0;
    root.line(48, 18 + sl, 56, 30 + sl, '#38bdf8', 2);
    root.line(51, 16 + sl, 58, 27 + sl, '#e0f2fe', 1);
    root.stamp(9, 12 - sl, SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Happy Ocean Octopus (`bach-tuoc-vui`)
 * Matched to real Octopus photo anatomy: smooth bulbous rounded mantle dome with dappled
 * coral highlights, wriggling multi-tentacle skirt studded with pale circular suckers,
 * big bright cheerful eyes & happy grin!
 */
const drawBachTuocVuiHd: CharacterRenderer = (root, f) => {
  const out = '#4c0519';
  const coral = '#e11d48';
  const coralHi = '#fb7185';
  const coralSh = '#be123c';
  const sucker = '#fecdd3';
  const bob = f.bobY;

  const octo = clearLayer(layerA);
  // Bulbous smooth rounded octopus head mantle
  octo.ellipse(32, 23 + bob, 14.5, 13.5, coral);
  octo.ellipse(30, 18 + bob, 10.0, 8.5, coralHi);

  // Splayed waving tentacles radiating outward with alternating action wiggle!
  const w = f.isAction && f.isAlt ? -3 : 2;
  octo.line(21, 34 + bob, 11, 44 + bob + w, coral, 5);
  octo.line(27, 36 + bob, 20, 52 + bob - w, coral, 5);
  octo.line(37, 36 + bob, 44, 52 + bob + w, coral, 5);
  octo.line(43, 34 + bob, 53, 44 + bob - w, coral, 5);
  octo.line(32, 36 + bob, 32 + f.stepShift, 53 + bob, coralSh, 5);

  octo.addOutline(out);

  // Dappled oceanic mantle spots & pale pink suction-cup circles under tentacles
  octo.circle(23, 14 + bob, 2.0, coralSh);
  octo.circle(40, 15 + bob, 2.5, coralSh);
  octo.circle(43, 21 + bob, 1.5, coralHi);
  octo.circle(13, 44 + bob + w, 1.4, sucker);
  octo.circle(21, 50 + bob - w, 1.4, sucker);
  octo.circle(43, 50 + bob + w, 1.4, sucker);
  octo.circle(51, 44 + bob - w, 1.4, sucker);

  // Bright expressive happy eyes & cute rosy cheeks + joyful smile
  octo.circle(25, 25 + bob, 3.0, '#ffffff');
  octo.circle(39, 25 + bob, 3.0, '#ffffff');
  octo.rect(24, 24 + bob, 2, 2, '#09090b');
  octo.rect(38, 24 + bob, 2, 2, '#09090b');
  octo.pset(24, 24 + bob, '#ffffff');
  octo.pset(38, 24 + bob, '#ffffff');
  octo.ellipse(20, 29 + bob, 2.0, 1.2, sucker);
  octo.ellipse(44, 29 + bob, 2.0, 1.2, sucker);

  if (f.isAction) {
    octo.ellipse(32, 31 + bob, 3.5, 2.5, '#881337');
    octo.ellipse(32, 32 + bob, 2.0, 1.2, '#fda4af');
  } else {
    octo.line(29, 30 + bob, 32, 31 + bob, out, 1);
    octo.line(32, 31 + bob, 35, 30 + bob, out, 1);
  }

  root.composite(octo, 0, 0);

  if (f.isAction) {
    root.circle(51, 13 + (f.isAlt ? -2 : 0), 2.5, '#38bdf8');
    root.stamp(9, 12, SPARKLE_4PT, { A: '#fb7185', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Sacred Golden Sea Turtle (`kim-quy-than`)
 * Matched to swimming Sea Turtle photo (`eyeCenterCol: 32 -> 43`): ornate domed
 * golden-bronze carapace with sculpted scute plates, swimming olive-gold flippers,
 * head reaching right with calm wise eyes, and sacred glowing sword aura on action!
 */
const drawKimQuyThanHd: CharacterRenderer = (root, f) => {
  const out = '#291e09';
  const skin = '#65a30d';
  const skinHi = '#84cc16';
  const shell = '#eab308';
  const shellHi = '#fef08a';
  const shellRib = '#854d0e';
  const bob = f.bobY;

  const turtle = clearLayer(layerA);
  // Swimming paddle flippers (front long sea-turtle flipper & rear hind flippers)
  const paddle = f.isAction && f.isAlt ? -3 : 0;
  turtle.ellipse(13, 47 + bob, 5.5, 2.8, skin);
  turtle.ellipse(34, 49 + bob + paddle, 7.2, 3.5, skinHi);
  turtle.ellipse(22 + f.stepShift, 51 + bob, 4.5, 2.8, skin);

  // Wise sea-turtle head & neck reaching cleanly right (aligned near eyeCenterCol=32 -> 43)
  turtle.line(36, 36 + bob, 45, 28 + bob, skin, 6);
  turtle.ellipse(46, 26 + bob, 6.8, 5.6, skinHi);

  // Ornate domed golden hexagonal carapace shell on left/center
  turtle.ellipse(25, 36 + bob, 16.0, 12.0, shell);
  turtle.ellipse(24, 31 + bob, 12.0, 7.0, shellHi);
  turtle.ellipse(25, 44 + bob, 16.5, 3.5, shellRib);

  turtle.addOutline(out);

  // Sculpted turtle carapace scute plate lines & olive rim
  turtle.line(18, 27 + bob, 21, 41 + bob, shellRib, 1);
  turtle.line(32, 27 + bob, 29, 41 + bob, shellRib, 1);
  turtle.line(14, 34 + bob, 36, 34 + bob, shellRib, 1);

  // Sea-turtle wise eye & gentle beak smile
  turtle.circle(47, 25 + bob, 2.2, '#ffffff');
  turtle.rect(47, 24 + bob, 2, 2, '#09090b');
  turtle.pset(47, 24 + bob, '#ffffff');
  turtle.line(47, 29 + bob, 52, 28 + bob, out, 1);

  root.composite(turtle, 0, 0);

  if (f.isAction) {
    // Floating sacred golden Thuan Thien light aura above shell!
    const sLift = f.isAlt ? -2 : 0;
    root.line(25, 19 + sLift, 25, 7 + sLift, '#38bdf8', 2);
    root.line(22, 16 + sLift, 28, 16 + sLift, '#facc15', 2);
    root.stamp(49, 10 - sLift, SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
  }
};

/**
 * HD 64x64: White Jade Moon Rabbit (`tho-ngoc-trang`)
 * Matched to real rabbit ears & crouched proportions + Jade Moon Rabbit festive tunic:
 * tall crisp white bunny ears with pale pink interiors, ruby eyes, pink twitching nose,
 * golden mooncake lantern/pestle & crimson robes!
 */
const drawThoNgocTrangHd: CharacterRenderer = (root, f) => {
  const out = '#3b1c2e';
  const fur = '#ffffff';
  const furSh = '#e2e8f0';
  const earPink = '#f9a8d4';
  const tunic = '#dc2626';
  const gold = '#facc15';
  const bob = f.bobY;

  const bunny = clearLayer(layerA);
  // Fluffy cotton rabbit tail & hopping paws
  bunny.circle(46, 47 + bob, 4.2, furSh);
  bunny.ellipse(24 + f.stepShift, 55 + bob, 4.5, 2.4, fur);
  bunny.ellipse(40 - f.stepShift, 55 + bob, 4.5, 2.4, fur);

  // Festive crimson & jade tunic body
  bunny.ellipse(32, 44 + bob, 12.5, 11.0, tunic);
  bunny.ellipse(32, 44 + bob, 7.0, 9.0, '#10b981');

  // Tall sculpted European rabbit ears (`headTopRow: 4 -> 5..17`)
  bunny.ellipse(25, 12 + bob, 3.6, 8.5, fur);
  bunny.ellipse(39, 12 + bob, 3.6, 8.5, fur);
  // Chubby plush white bunny head
  bunny.ellipse(32, 25 + bob, 12.0, 9.8, fur);
  bunny.ellipse(32, 28 + bob, 12.5, 6.2, fur);

  bunny.addOutline(out);

  // Soft pink inner ears & festive gold collar trim
  bunny.ellipse(25, 12 + bob, 1.8, 5.5, earPink);
  bunny.ellipse(39, 12 + bob, 1.8, 5.5, earPink);
  bunny.line(23, 35 + bob, 41, 35 + bob, gold, 2);

  // Glossy ruby-garnet Moon Rabbit eyes, pink nose & cute Y-mouth
  bunny.rect(25, 23 + bob, 3, 3, '#be123c');
  bunny.rect(36, 23 + bob, 3, 3, '#be123c');
  bunny.pset(25, 23 + bob, '#ffffff');
  bunny.pset(36, 23 + bob, '#ffffff');
  bunny.ellipse(32, 26 + bob, 2.0, 1.5, '#fb7185');
  bunny.line(29, 29 + bob, 32, 28 + bob, out, 1);
  bunny.line(32, 28 + bob, 35, 29 + bob, out, 1);

  if (f.isAction) {
    // Swinging golden Jade Elixir pestle held forward-right
    const lift = f.isAlt ? -3 : 0;
    const pestle = clearLayer(layerB);
    pestle.line(42, 42 + bob + lift, 53, 24 + bob + lift, gold, 4);
    pestle.circle(53, 23 + bob + lift, 3.2, '#fef08a');
    pestle.addOutline(out);
    root.composite(bunny, 0, 0);
    root.composite(pestle, 0, 0);
    root.stamp(9, 12 - lift, SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
    return;
  }

  root.composite(bunny, 0, 0);
};

/**
 * HD 64x64: Slime King with Royal Crown (`vua-slime`)
 * Matched to ornate Imperial Royal Crown photo atop iconic squishy ocean-blue waterdrop
 * slime boss: crimson velvet inside 5-point jewelled gold crown (emerald/ruby/sapphire
 * gems), glossy translucent azure slime jelly with bright white highlights & happy eyes!
 */
const drawVuaSlimeHd: CharacterRenderer = (root, f) => {
  const out = '#0c4a6e';
  const slime = '#0ea5e9';
  const slimeHi = '#7dd3fc';
  const slimeSh = '#0369a1';
  const gold = '#facc15';
  const goldDk = '#b45309';
  const squashX = f.isAction ? (f.isAlt ? 3 : -2) : 0;
  const squashY = f.isAction ? (f.isAlt ? -3 : 2) : 0;
  const bob = f.bobY;

  const king = clearLayer(layerA);
  // Squishy plump waterdrop-dome blue slime body (wider at base!)
  king.ellipse(32, 44 + bob - squashY * 0.4, 18.0 + squashX, 11.5 - squashY, slime);
  king.ellipse(32, 34 + bob + squashY * 0.3, 13.5 + squashX * 0.5, 11.0, slime);
  king.ellipse(32, 51 + bob, 16.5 + squashX, 4.0, slimeSh);

  // Regal St. Edward-inspired 5-point gold crown + purple velvet cushion on slime peak
  const cy = 14 + bob + squashY;
  king.ellipse(32, cy + 1, 9.5, 5.5, '#7e22ce');
  king.tri(21, cy + 7, 20, cy - 3, 27, cy + 4, gold);
  king.tri(28, cy + 5, 32, cy - 6, 36, cy + 5, gold);
  king.tri(37, cy + 4, 44, cy - 3, 43, cy + 7, gold);
  king.rect(21, cy + 3, 22, 6, gold);

  king.addOutline(out);

  // Translucent glossy white jelly sheen blobs + ermine crown band + royal jewels!
  king.ellipse(25, 30 + bob, 4.5, 2.4, slimeHi);
  king.pset(22, 34 + bob, '#ffffff');
  king.line(21, cy + 8, 43, cy + 8, '#f8fafc', 2);
  king.line(21, cy + 6, 43, cy + 6, goldDk, 1);
  // Emerald center gem + ruby & sapphire side gems
  king.rect(31, cy + 3, 2, 3, '#10b981');
  king.rect(24, cy + 3, 2, 2, '#ef4444');
  king.rect(38, cy + 3, 2, 2, '#3b82f6');

  // Huge cute Slime eyes + wide goofy smile (wide astonished smile on action bounce!)
  king.circle(25, 36 + bob, 2.8, '#09090b');
  king.circle(39, 36 + bob, 2.8, '#09090b');
  king.pset(24, 35 + bob, '#ffffff');
  king.pset(38, 35 + bob, '#ffffff');
  if (f.isAction) {
    king.ellipse(32, 42 + bob, 5.5, 3.0, '#7f1d1d');
    king.ellipse(32, 43 + bob, 3.5, 1.5, '#fb7185');
  } else {
    king.line(27, 41 + bob, 32, 42 + bob, '#0c4a6e', 2);
    king.line(32, 42 + bob, 37, 41 + bob, '#0c4a6e', 2);
  }

  root.composite(king, 0, 0);

  if (f.isAction) {
    // Blue slime splash droplets around bounce base
    root.pset(10, 52, '#38bdf8');
    root.pset(54, 51, '#7dd3fc');
    root.stamp(49, 10 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Determined Shiba in Wheelchair (`shiba-wheelchair`)
 * Matched to Kabosu Shiba face + sleek silver-sky wheelchair chassis: courageous golden
 * Shiba wearing a red victory headband, rolling bravely in a spoked racing wheelchair
 * with speed sparks on action!
 */
const drawShibaWheelchairHd: CharacterRenderer = (root, f) => {
  const out = '#3f2009';
  const fur = '#e5a852';
  const cream = '#fef9ef';
  const chair = '#0284c7';
  const metal = '#cbd5e1';
  const bob = f.bobY;

  const rider = clearLayer(layerA);
  // Chair frame & backrest handles behind rider
  rider.line(18, 29 + bob, 18, 46 + bob, metal, 2);
  rider.line(14, 29 + bob, 18, 29 + bob, '#0f172a', 2);

  // Golden Shiba chest, outstretched paw & happy face facing right
  rider.ellipse(30, 39 + bob, 10.5, 9.0, fur);
  rider.ellipse(32, 39 + bob, 7.0, 6.5, cream);
  rider.tri(23, 18 + bob, 22, 9 + bob, 29, 14 + bob, fur);
  rider.tri(35, 14 + bob, 42, 9 + bob, 41, 18 + bob, fur);
  rider.ellipse(32, 22 + bob, 11.2, 9.2, fur);
  rider.ellipse(33, 25 + bob, 9.2, 4.8, cream);

  // Vibrant sky-blue racing wheelchair seat & big spoked rear wheel
  rider.rect(20, 44, 20, 4, chair);
  rider.line(39, 44, 44, 52, metal, 2);
  rider.circle(44, 53, 3.2, '#1e293b');
  rider.circle(25, 47, 9.2, '#0f172a');
  rider.circle(25, 47, 7.2, chair);

  rider.addOutline(out);

  // Crisp wheel hub & rotating spokes
  rider.circle(25, 47, 5.2, '#0f172a');
  rider.circle(25, 47, 2.2, metal);
  if (f.isAlt) {
    rider.line(20, 47, 30, 47, metal, 1);
    rider.line(25, 42, 25, 52, metal, 1);
  } else {
    rider.line(21, 43, 29, 51, metal, 1);
    rider.line(21, 51, 29, 43, metal, 1);
  }

  // Heroic crimson headband + determined happy Shiba smile!
  rider.line(22, 16 + bob, 42, 16 + bob, '#ef4444', 3);
  rider.line(17, 18 + bob, 22, 17 + bob, '#dc2626', 2);
  rider.rect(26, 20 + bob, 3, 3, '#09090b');
  rider.rect(36, 20 + bob, 3, 3, '#09090b');
  rider.pset(26, 20 + bob, '#ffffff');
  rider.pset(36, 20 + bob, '#ffffff');
  rider.ellipse(33, 24 + bob, 2.0, 1.4, '#1c1917');
  rider.line(30, 27 + bob, 33, 26 + bob, out, 1);
  rider.line(33, 26 + bob, 36, 27 + bob, out, 1);

  root.composite(rider, 0, 0);

  if (f.isAction) {
    // Turbo wheelchair speed streaks behind wheel
    root.line(7, 45, 13, 45, '#38bdf8', 2);
    root.line(5, 50, 12, 50, '#facc15', 2);
    root.stamp(49, 10 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Bubble-Blowing Pink Axolotl (`ky-giong-hong`)
 * Matched to real Axolotl silhouette with vivid hot-pink gill stalks, cheeky derpy stare,
 * crested aquatic tail, and blowing a big iridescent soap bubble popping in action!
 */
const drawKyGiongHongHd: CharacterRenderer = (root, f) => {
  const out = '#831843';
  const pink = '#f9a8d4';
  const hi = '#fbcfe8';
  const gill = '#db2777';
  const bob = f.bobY;

  const sal = clearLayer(layerA);
  // Sweeping left swimming tail
  sal.ellipse(15, 45 + bob, 8.5, 5.2, '#f472b6');
  sal.ellipse(17, 45 + bob, 6.5, 3.5, pink);

  // Feathery external crimson-magenta gill plumes on sides of broad head
  sal.line(18, 19 + bob, 11, 14 + bob, gill, 3);
  sal.line(17, 24 + bob, 9, 23 + bob, '#f43f5e', 3);
  sal.line(18, 28 + bob, 11, 31 + bob, gill, 3);
  sal.line(44, 19 + bob, 51, 14 + bob, gill, 3);
  sal.line(45, 24 + bob, 53, 23 + bob, '#f43f5e', 3);
  sal.line(44, 28 + bob, 51, 31 + bob, gill, 3);

  // Chubby torso & 4 little aquatic salamander feet
  sal.ellipse(31, 43 + bob, 12.0, 10.5, pink);
  sal.ellipse(31, 44 + bob, 8.5, 8.0, hi);
  sal.rect(21 + f.stepShift, 49 + bob, 4, 7, pink);
  sal.rect(37 - f.stepShift, 49 + bob, 4, 7, pink);
  sal.ellipse(31, 24 + bob, 13.8, 10.2, pink);
  sal.ellipse(31, 21 + bob, 10.5, 6.8, hi);

  sal.addOutline(out);

  // Derpy wide-apart glazed pupils (`o   o`) & tiny kissing `o` mouth blowing big cyan bubble!
  sal.circle(23, 23 + bob, 2.2, '#09090b');
  sal.circle(39, 23 + bob, 2.2, '#09090b');
  sal.pset(22, 22 + bob, '#ffffff');
  sal.pset(38, 22 + bob, '#ffffff');
  sal.circle(31, 28 + bob, 1.5, '#9d174d');

  // Iridescent soap bubble floating cleanly beside cheek!
  const bRad = f.isAction ? (f.isAlt ? 6.5 : 5.5) : 3.2;
  const bx = f.isAction ? 43 : 38;
  const by = f.isAction ? 26 + bob : 28 + bob;
  sal.circle(bx, by, bRad, '#38bdf8');
  sal.circle(bx, by, Math.max(1.5, bRad - 1.2), '#bae6fd');
  sal.pset(bx - 2, by - 2, '#ffffff');

  root.composite(sal, 0, 0);

  if (f.isAction) {
    root.stamp(49, 11 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
  }
};

export const CREATURE_SET7_HD_RENDERERS: Partial<Record<CharacterId, CharacterRenderer>> = {
  'bach-ho-than': drawBachHoThanHd,
  'bach-tuoc-vui': drawBachTuocVuiHd,
  'kim-quy-than': drawKimQuyThanHd,
  'tho-ngoc-trang': drawThoNgocTrangHd,
  'vua-slime': drawVuaSlimeHd,
  'shiba-wheelchair': drawShibaWheelchairHd,
  'ky-giong-hong': drawKyGiongHongHd,
};
