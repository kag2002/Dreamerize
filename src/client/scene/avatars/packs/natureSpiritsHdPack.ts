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

function fillTri(
  buf: PixelBuffer,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  color: string
): void {
  const minX = Math.floor(Math.min(x1, x2, x3));
  const maxX = Math.ceil(Math.max(x1, x2, x3));
  const minY = Math.floor(Math.min(y1, y2, y3));
  const maxY = Math.ceil(Math.max(y1, y2, y3));
  const denom = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3);
  if (Math.abs(denom) < 1e-5) return;
  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const a = ((y2 - y3) * (px - x3) + (x3 - x2) * (py - y3)) / denom;
      const b = ((y3 - y1) * (px - x3) + (x1 - x3) * (py - y3)) / denom;
      const c = 1 - a - b;
      if (a >= -0.02 && b >= -0.02 && c >= -0.02) {
        buf.pset(px, py, color);
      }
    }
  }
}

const layerA = new PixelBuffer(HD_GRID_SIZE, HD_GRID_SIZE);

/**
 * HD 64x64: Forest Leaf Spirit (`tinh-linh-cay`)
 * Lush emerald-jade leafy crown with twin sprouting clover leaves, dewy cheek highlights,
 * wooden seed-pod feet, and fluttering blossom sparkles on action.
 */
const drawTinhLinhCayHd: CharacterRenderer = (root, f) => {
  const out = '#14532d';
  const leaf = '#22c55e';
  const leafHi = '#86efac';
  const leafSh = '#15803d';
  const body = '#4ade80';
  const bodyHi = '#bbf7d0';
  const wood = '#854d0e';
  const bob = f.bobY;

  const spr = clearLayer(layerA);
  // Twin lush sprouting crown leaves on stem
  spr.line(32, 16 + bob, 32, 9 + bob, leafSh, 2);
  spr.ellipse(24, 11 + bob, 6.2, 3.6, leaf);
  spr.ellipse(23, 10 + bob, 3.8, 2.0, leafHi);
  spr.ellipse(40, 11 + bob, 6.2, 3.6, leaf);
  spr.ellipse(41, 10 + bob, 3.8, 2.0, leafHi);

  // Leafy mantle & plump dewy forest spirit body
  spr.ellipse(20, 26 + bob, 7.5, 6.5, leaf);
  spr.ellipse(44, 26 + bob, 7.5, 6.5, leaf);
  spr.ellipse(32, 24 + bob, 13.5, 10.5, leaf);
  spr.ellipse(32, 21 + bob, 9.5, 6.2, leafHi);
  spr.ellipse(32, 40 + bob, 12.6, 12.2, body);
  spr.ellipse(30, 38 + bob, 8.6, 8.2, bodyHi);
  spr.ellipse(34, 47 + bob, 9.0, 4.0, leafSh);

  // Little sprout arms & acorn-wood feet
  spr.ellipse(18, 41 + bob, 3.6, 2.6, leaf);
  spr.ellipse(46, 41 + bob, 3.6, 2.6, leaf);
  spr.ellipse(25 + f.stepShift, 54 + bob, 4.0, 2.6, wood);
  spr.ellipse(39 - f.stepShift, 54 + bob, 4.0, 2.6, wood);

  spr.addOutline(out);

  // Sparkling dewdrop eyes, rosy cheeks & joyful smile
  spr.circle(27, 36 + bob, 2.6, '#052e16');
  spr.circle(37, 36 + bob, 2.6, '#052e16');
  spr.pset(26, 35 + bob, '#ffffff');
  spr.pset(36, 35 + bob, '#ffffff');
  spr.ellipse(22, 39 + bob, 2.2, 1.3, '#f9a8d4');
  spr.ellipse(42, 39 + bob, 2.2, 1.3, '#f9a8d4');
  spr.line(30, 40 + bob, 34, 40 + bob, '#052e16', 1);

  // Little golden flower bud pinned in leafy hair
  spr.circle(41, 20 + bob, 2.5, '#fde047');
  spr.pset(41, 20 + bob, '#ffffff');

  root.composite(spr, 0, 0);

  if (f.isAction) {
    root.stamp(11, 13, SPARKLE_4PT, { A: '#86efac', B: '#ffffff' });
    root.stamp(50, 15, SPARKLE_4PT, { A: '#fde047', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Little Flame Spirit (`dom-lua-be`)
 * Multi-layered incandescent ember teardrop (crimson outer aura -> tangerine body ->
 * golden solar heart -> white-hot core), dancing flame wisps & playful ember eyes.
 */
const drawDomLuaBeHd: CharacterRenderer = (root, f) => {
  const out = '#450a0a';
  const red = '#ef4444';
  const orange = '#f97316';
  const gold = '#facc15';
  const core = '#fef9c3';
  const bob = f.bobY;
  const sway = f.isAlt ? 2 : -2;

  const flame = clearLayer(layerA);
  // Dancing flickering outer flame crown & side wisps
  fillTri(flame, 32 + sway, 6 + bob, 20, 27 + bob, 44, 27 + bob, red);
  fillTri(flame, 21 - sway, 15 + bob, 14, 34 + bob, 28, 34 + bob, red);
  fillTri(flame, 43 + sway, 15 + bob, 36, 34 + bob, 50, 34 + bob, red);

  // Plump teardrop ember body with layered thermal gradient
  flame.ellipse(32, 39 + bob, 15.0, 14.5, red);
  fillTri(flame, 32 + sway, 13 + bob, 22, 33 + bob, 42, 33 + bob, orange);
  flame.ellipse(32, 41 + bob, 12.2, 11.6, orange);
  flame.ellipse(32, 43 + bob, 8.8, 8.4, gold);
  flame.ellipse(32, 45 + bob, 5.2, 4.8, core);

  flame.addOutline(out);

  // Expressive fiery eyes & cheerful grin
  flame.circle(26, 39 + bob, 2.8, '#290808');
  flame.circle(38, 39 + bob, 2.8, '#290808');
  flame.pset(25, 38 + bob, '#ffffff');
  flame.pset(37, 38 + bob, '#ffffff');
  flame.pset(27, 40 + bob, gold);
  flame.pset(39, 40 + bob, gold);
  if (f.isAction) {
    flame.ellipse(32, 45 + bob, 3.4, 2.6, '#7f1d1d');
    flame.line(30, 44 + bob, 34, 44 + bob, '#fca5a5', 1);
  } else {
    flame.line(30, 44 + bob, 34, 44 + bob, '#450a0a', 1);
  }

  root.composite(flame, 0, 0);

  // Floating ember sparks around the flame spirit
  root.circle(13, 21 + (f.isAlt ? -2 : 1), 1.6, gold);
  root.circle(51, 24 + (f.isAlt ? 1 : -2), 1.6, orange);
  if (f.isAction) {
    root.stamp(11, 10, SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
    root.stamp(50, 12, SPARKLE_4PT, { A: '#fb923c', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Sprout Log Spirit (`khuc-go-mam`)
 * Cozy textured oak-bark stump mascot with ringed cut top, vibrant twin green leaf sprout,
 * mossy patch, stubby root feet, and cheerful woodland eyes.
 */
const drawKhucGoMamHd: CharacterRenderer = (root, f) => {
  const out = '#271408';
  const bark = '#854d0e';
  const barkHi = '#a16207';
  const barkSh = '#5c3308';
  const woodTop = '#fde68a';
  const woodRing = '#d97706';
  const leaf = '#22c55e';
  const leafHi = '#86efac';
  const bob = f.bobY;

  const log = clearLayer(layerA);
  // Twin vibrant leaf sprout growing from center of stump top
  log.line(32, 20 + bob, 32, 11 + bob, '#15803d', 2);
  log.ellipse(25, 11 + bob, 5.5, 3.2, leaf);
  log.ellipse(24, 10 + bob, 3.2, 1.8, leafHi);
  log.ellipse(39, 11 + bob, 5.5, 3.2, leaf);
  log.ellipse(40, 10 + bob, 3.2, 1.8, leafHi);

  // Cylindrical oak stump body & stubby root arms/feet
  log.rect(19, 23 + bob, 26, 28, bark);
  log.ellipse(32, 50 + bob, 13.5, 5.0, bark);
  log.rect(22, 25 + bob, 10, 24, barkHi);
  log.rect(39, 25 + bob, 5, 24, barkSh);
  log.ellipse(16, 38 + bob, 3.8, 2.4, bark);
  log.ellipse(48, 38 + bob, 3.8, 2.4, bark);
  log.ellipse(24 + f.stepShift, 54 + bob, 4.4, 2.6, barkSh);
  log.ellipse(40 - f.stepShift, 54 + bob, 4.4, 2.6, barkSh);

  // Cut pale wood top with annual growth ring
  log.ellipse(32, 23 + bob, 13.2, 4.6, woodTop);

  log.addOutline(out);

  // Wood ring detail, vertical bark crevices & soft moss patch
  log.ellipse(32, 23 + bob, 7.6, 2.2, woodRing);
  log.ellipse(32, 23 + bob, 4.6, 1.2, woodTop);
  log.line(23, 29 + bob, 23, 47 + bob, barkSh, 1);
  log.line(41, 30 + bob, 41, 48 + bob, out, 1);
  log.ellipse(22, 46 + bob, 4.0, 2.4, leaf);
  log.ellipse(21, 45 + bob, 2.2, 1.2, leafHi);

  // Cute glossy woodland eyes & rosy cheeks
  log.circle(27, 36 + bob, 2.5, '#1c0f06');
  log.circle(37, 36 + bob, 2.5, '#1c0f06');
  log.pset(26, 35 + bob, '#ffffff');
  log.pset(36, 35 + bob, '#ffffff');
  log.ellipse(23, 40 + bob, 2.0, 1.2, '#fda4af');
  log.ellipse(41, 40 + bob, 2.0, 1.2, '#fda4af');
  log.line(30, 40 + bob, 34, 40 + bob, '#1c0f06', 1);

  root.composite(log, 0, 0);

  if (f.isAction) {
    root.stamp(11, 16, SPARKLE_4PT, { A: '#86efac', B: '#ffffff' });
    root.stamp(50, 14, SPARKLE_4PT, { A: '#fde047', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Cloud Rainbow Spirit (`tinh-linh-may`)
 * Fluffy multi-lobed sunlit snow-white cumulus puff with cerulean bottom shading,
 * vibrant pastel rainbow arc crowning the head, tiny floating raindrop/star charms.
 */
const drawTinhLinhMayHd: CharacterRenderer = (root, f) => {
  const out = '#334155';
  const cloud = '#f8fafc';
  const hi = '#ffffff';
  const shade = '#cbd5e1';
  const bob = f.bobY;

  // Pastel rainbow arc behind cloud crown
  const rColors = ['#f43f5e', '#fb923c', '#facc15', '#4ade80', '#38bdf8'];
  for (let ci = 0; ci < rColors.length; ci++) {
    const rad = 18 - ci * 2;
    for (let deg = 195; deg <= 345; deg += 4) {
      const a = (deg * Math.PI) / 180;
      const rx = 32 + Math.cos(a) * rad;
      const ry = 28 + bob + Math.sin(a) * rad;
      root.pset(rx, ry, rColors[ci]);
      root.pset(rx, ry + 1, rColors[ci]);
    }
  }

  const puff = clearLayer(layerA);
  // Plush multi-lobe cumulus cloud silhouette
  puff.circle(20, 38 + bob, 10.2, cloud);
  puff.circle(44, 38 + bob, 10.2, cloud);
  puff.circle(26, 28 + bob, 10.5, cloud);
  puff.circle(38, 28 + bob, 10.5, cloud);
  puff.ellipse(32, 38 + bob, 16.5, 11.5, cloud);
  puff.ellipse(31, 31 + bob, 12.0, 8.2, hi);
  puff.ellipse(32, 46 + bob, 15.0, 4.2, shade);

  puff.addOutline(out);

  // Sweet sleepy-cute eyes, blush cheeks & happy smile
  puff.circle(26, 37 + bob, 2.4, '#0f172a');
  puff.circle(38, 37 + bob, 2.4, '#0f172a');
  puff.pset(25, 36 + bob, '#ffffff');
  puff.pset(37, 36 + bob, '#ffffff');
  puff.ellipse(21, 40 + bob, 2.5, 1.4, '#f9a8d4');
  puff.ellipse(43, 40 + bob, 2.5, 1.4, '#f9a8d4');
  puff.line(30, 40 + bob, 34, 40 + bob, '#0f172a', 1);

  root.composite(puff, 0, 0);

  // Little shimmering sky-blue dewdrops / stars below cloud
  root.circle(22, 54 + (f.isAlt ? 1 : -1), 1.8, '#38bdf8');
  root.circle(42, 54 + (f.isAlt ? -1 : 1), 1.8, '#fde047');
  if (f.isAction) {
    root.stamp(10, 14, SPARKLE_4PT, { A: '#fde047', B: '#ffffff' });
    root.stamp(51, 14, SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Glowing Mushroom Spirit (`nam-phat-sang`)
 * Luminescent crimson-coral toadstool cap dotted with glowing cream-gold bioluminescent spots,
 * creamy gills underneath, plump ivory stem body, and drifting glowing spores on action.
 */
const drawNamPhatSangHd: CharacterRenderer = (root, f) => {
  const out = '#450a0a';
  const cap = '#ef4444';
  const capHi = '#f87171';
  const capSh = '#b91c1c';
  const spot = '#fef9c3';
  const stem = '#fef3c7';
  const stemHi = '#ffffff';
  const stemSh = '#fde68a';
  const bob = f.bobY;

  const mush = clearLayer(layerA);
  // Plump ivory mushroom stem torso & stubby feet
  mush.ellipse(32, 43 + bob, 11.2, 11.2, stem);
  mush.ellipse(30, 41 + bob, 7.6, 8.0, stemHi);
  mush.ellipse(34, 49 + bob, 8.2, 3.6, stemSh);
  mush.ellipse(25 + f.stepShift, 54 + bob, 4.0, 2.4, stemSh);
  mush.ellipse(39 - f.stepShift, 54 + bob, 4.0, 2.4, stemSh);

  // Wide glowing coral-red mushroom cap dome
  mush.ellipse(32, 26 + bob, 19.5, 12.2, cap);
  mush.ellipse(30, 22 + bob, 13.5, 7.4, capHi);
  mush.ellipse(32, 32 + bob, 18.2, 4.2, capSh);

  mush.addOutline(out);

  // Bioluminescent cream-gold spots across cap
  mush.circle(21, 24 + bob, 3.2, spot);
  mush.circle(32, 18 + bob, 3.6, spot);
  mush.circle(43, 24 + bob, 3.0, spot);
  mush.circle(27, 29 + bob, 2.0, spot);
  mush.circle(38, 29 + bob, 2.2, spot);

  // Adorable round eyes & rosy cheeks on stem
  mush.circle(27, 42 + bob, 2.5, '#1c1917');
  mush.circle(37, 42 + bob, 2.5, '#1c1917');
  mush.pset(26, 41 + bob, '#ffffff');
  mush.pset(36, 41 + bob, '#ffffff');
  mush.ellipse(23, 45 + bob, 2.0, 1.2, '#fda4af');
  mush.ellipse(41, 45 + bob, 2.0, 1.2, '#fda4af');
  mush.line(30, 45 + bob, 34, 45 + bob, '#450a0a', 1);

  root.composite(mush, 0, 0);

  if (f.isAction) {
    root.stamp(10, 12, SPARKLE_4PT, { A: '#fef08a', B: '#ffffff' });
    root.stamp(52, 16, SPARKLE_4PT, { A: '#f472b6', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Little Festive Lantern Spirit (`den-long-nho`)
 * Warm Hoi-An vermilion-and-gold ribbed silk lantern with ornate gilded top/bottom caps,
 * glowing amber inner candlelight core, swaying silk tassel, and golden spark glow.
 */
const drawDenLongNhoHd: CharacterRenderer = (root, f) => {
  const out = '#450a0a';
  const silk = '#dc2626';
  const orange = '#f97316';
  const glow = '#fef08a';
  const gold = '#facc15';
  const goldSh = '#b45309';
  const bob = f.bobY;
  const sway = f.isAlt ? 1 : -1;

  const lant = clearLayer(layerA);
  // Hanging golden loop & top wooden-gold finial cap
  lant.circle(32, 9 + bob, 3.2, gold);
  lant.rect(24, 12 + bob, 16, 4, gold);

  // Ribbed vermilion-amber glowing lantern body
  lant.ellipse(32, 31 + bob, 15.2, 15.6, silk);
  lant.ellipse(32, 31 + bob, 11.4, 13.6, orange);
  lant.ellipse(32, 31 + bob, 7.2, 10.0, glow);

  // Bottom gilded cap & swaying red-gold silk tassel
  lant.rect(25, 46 + bob, 14, 4, gold);
  lant.line(32, 50 + bob, 32 + sway, 58 + bob, silk, 3);
  lant.line(32, 50 + bob, 32 + sway, 54 + bob, gold, 2);

  lant.addOutline(out);

  // Curved golden silk lantern ribs framing the glowing core
  lant.line(23, 18 + bob, 23, 44 + bob, goldSh, 1);
  lant.line(41, 18 + bob, 41, 44 + bob, goldSh, 1);
  lant.line(25, 14 + bob, 39, 14 + bob, goldSh, 1);
  lant.line(26, 48 + bob, 38, 48 + bob, goldSh, 1);

  // Cozy smiling lantern face glowing warmly in center
  lant.circle(27, 30 + bob, 2.4, '#290808');
  lant.circle(37, 30 + bob, 2.4, '#290808');
  lant.pset(26, 29 + bob, '#ffffff');
  lant.pset(36, 29 + bob, '#ffffff');
  lant.ellipse(23, 34 + bob, 2.2, 1.3, '#fb7185');
  lant.ellipse(41, 34 + bob, 2.2, 1.3, '#fb7185');
  lant.line(30, 34 + bob, 34, 34 + bob, '#450a0a', 1);

  root.composite(lant, 0, 0);

  if (f.isAction) {
    root.stamp(10, 14, SPARKLE_4PT, { A: '#fde047', B: '#ffffff' });
    root.stamp(52, 18, SPARKLE_4PT, { A: '#fb923c', B: '#ffffff' });
  }
};

export const NATURE_SPIRITS_HD_RENDERERS: Partial<Record<CharacterId, CharacterRenderer>> = {
  'tinh-linh-cay': drawTinhLinhCayHd,
  'dom-lua-be': drawDomLuaBeHd,
  'khuc-go-mam': drawKhucGoMamHd,
  'tinh-linh-may': drawTinhLinhMayHd,
  'nam-phat-sang': drawNamPhatSangHd,
  'den-long-nho': drawDenLongNhoHd,
};
