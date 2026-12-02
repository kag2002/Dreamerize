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
 * HD 64x64: Little Qilin / Celestial Unicorn Spirit (`tieu-ky-lan`)
 * Pearlescent ivory-lavender body, glowing golden spiral horn, flowing turquoise-gold mane
 * & cloud-tuft tail, golden hooves, and shimmering stardust sparkles on action.
 */
const drawTieuKyLanHd: CharacterRenderer = (root, f) => {
  const out = '#271e3f';
  const coat = '#f8f5ff';
  const hi = '#ffffff';
  const shade = '#dcd2f2';
  const mane = '#38bdf8';
  const maneHi = '#bae6fd';
  const gold = '#facc15';
  const goldSh = '#ca8a04';
  const bob = f.bobY;

  const qilin = clearLayer(layerA);
  // Flowing celestial cyan-gold tail puff behind left hip
  qilin.ellipse(15, 41 + bob, 6.0, 5.2, mane);
  qilin.ellipse(14, 39 + bob, 3.8, 3.2, maneHi);

  // Sturdy chubby Qilin torso & 4 golden-hoofed legs
  qilin.ellipse(32, 43 + bob, 13.0, 9.5, coat);
  qilin.ellipse(30, 41 + bob, 9.5, 6.5, hi);
  qilin.ellipse(35, 48 + bob, 9.0, 3.8, shade);
  qilin.rect(21 + f.stepShift, 49 + bob, 5, 7, coat);
  qilin.rect(38 - f.stepShift, 49 + bob, 5, 7, coat);
  qilin.rect(21 + f.stepShift, 54 + bob, 5, 3, gold);
  qilin.rect(38 - f.stepShift, 54 + bob, 5, 3, gold);

  // Flowing turquoise cloud mane behind head/neck
  qilin.ellipse(24, 29 + bob, 7.2, 8.5, mane);
  qilin.ellipse(23, 27 + bob, 4.5, 5.8, maneHi);

  // Rounded Qilin head, upright deer-ears & glowing golden spiral horn
  fillTri(qilin, 21, 18 + bob, 17, 10 + bob, 25, 14 + bob, coat);
  fillTri(qilin, 43, 18 + bob, 47, 10 + bob, 39, 14 + bob, coat);
  qilin.ellipse(33, 24 + bob, 12.2, 10.2, coat);
  qilin.ellipse(32, 22 + bob, 8.8, 7.0, hi);
  fillTri(qilin, 33, 5 + bob, 29, 15 + bob, 37, 15 + bob, gold);
  qilin.line(31, 12 + bob, 35, 11 + bob, goldSh, 1);
  qilin.line(32, 9 + bob, 34, 8 + bob, '#fef08a', 1);

  qilin.addOutline(out);

  // Forehead cyan crest & sparkling amethyst-indigo eyes
  qilin.ellipse(33, 16 + bob, 4.2, 2.2, mane);
  qilin.circle(28, 25 + bob, 2.5, '#1e1b4b');
  qilin.circle(39, 25 + bob, 2.5, '#1e1b4b');
  qilin.pset(27, 24 + bob, '#ffffff');
  qilin.pset(38, 24 + bob, '#ffffff');
  qilin.pset(29, 26 + bob, '#38bdf8');
  qilin.pset(40, 26 + bob, '#38bdf8');

  // Rosy cheeks & gentle happy muzzle
  qilin.ellipse(24, 29 + bob, 2.2, 1.3, '#f9a8d4');
  qilin.ellipse(42, 29 + bob, 2.2, 1.3, '#f9a8d4');
  qilin.line(32, 29 + bob, 35, 29 + bob, '#7c3aed', 1);

  // Golden auspicious chest medallion
  qilin.circle(33, 39 + bob, 2.6, gold);
  qilin.pset(33, 39 + bob, '#fef9c3');

  root.composite(qilin, 0, 0);

  if (f.isAction) {
    const sy = f.isAlt ? 6 : 8;
    root.stamp(11, sy + 6, SPARKLE_4PT, { A: '#fde047', B: '#ffffff' });
    root.stamp(50, sy + 4, SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Little Azure Dragon (`tieu-thanh-long`)
 * Jade-emerald scales, cream ribbed belly, twin branching golden antlers, flowing whiskers,
 * crimson dorsal crest spines, and floating pearl orb on action.
 */
const drawTieuThanhLongHd: CharacterRenderer = (root, f) => {
  const out = '#063326';
  const jade = '#10b981';
  const jadeHi = '#6ee7b7';
  const jadeSh = '#047857';
  const belly = '#fef3c7';
  const gold = '#fbbf24';
  const fin = '#f43f5e';
  const bob = f.bobY;

  const dragon = clearLayer(layerA);
  // S-curved dragon tail sweeping behind with red dorsal flame tuft
  dragon.line(21, 45 + bob, 11, 39 + bob, jade, 5);
  dragon.line(11, 39 + bob, 13, 30 + bob, jade, 4);
  dragon.circle(13, 28 + bob, 3.2, fin);

  // Plump jade dragon body & cream ribbed belly
  dragon.ellipse(32, 43 + bob, 12.5, 11.2, jade);
  dragon.ellipse(32, 44 + bob, 7.6, 8.8, belly);
  dragon.line(26, 41 + bob, 38, 41 + bob, '#e2c98d', 1);
  dragon.line(26, 45 + bob, 38, 45 + bob, '#e2c98d', 1);
  dragon.line(27, 49 + bob, 37, 49 + bob, '#e2c98d', 1);

  // Little dragon claws & feet
  dragon.ellipse(22 + f.stepShift, 54 + bob, 4.2, 2.4, jadeSh);
  dragon.ellipse(42 - f.stepShift, 54 + bob, 4.2, 2.4, jadeSh);
  dragon.ellipse(20, 41 + bob, 3.4, 2.4, jadeHi);
  dragon.ellipse(44, 41 + bob, 3.4, 2.4, jadeHi);

  // Twin branching golden antlers
  dragon.line(24, 15 + bob, 19, 6 + bob, gold, 2);
  dragon.line(21, 10 + bob, 16, 9 + bob, gold, 2);
  dragon.line(40, 15 + bob, 45, 6 + bob, gold, 2);
  dragon.line(43, 10 + bob, 48, 9 + bob, gold, 2);

  // Broad adorable Eastern dragon head & cheek fins
  fillTri(dragon, 18, 22 + bob, 12, 18 + bob, 18, 27 + bob, fin);
  fillTri(dragon, 46, 22 + bob, 52, 18 + bob, 46, 27 + bob, fin);
  dragon.ellipse(32, 23 + bob, 13.5, 10.2, jade);
  dragon.ellipse(32, 20 + bob, 9.8, 6.2, jadeHi);

  dragon.addOutline(out);

  // Bright amber-gold dragon eyes & flowing golden whiskers
  dragon.circle(26, 23 + bob, 2.6, '#1c1917');
  dragon.circle(38, 23 + bob, 2.6, '#1c1917');
  dragon.pset(25, 22 + bob, '#ffffff');
  dragon.pset(37, 22 + bob, '#ffffff');
  dragon.pset(27, 24 + bob, gold);
  dragon.pset(39, 24 + bob, gold);

  // Snout nostrils & twin long golden dragon whiskers
  dragon.pset(30, 26 + bob, out);
  dragon.pset(34, 26 + bob, out);
  dragon.line(23, 27 + bob, 14, 30 + bob, gold, 1);
  dragon.line(41, 27 + bob, 50, 30 + bob, gold, 1);

  root.composite(dragon, 0, 0);

  if (f.isAction) {
    const py = f.isAlt ? 11 : 13;
    root.circle(51, py, 3.6, '#fef08a');
    root.circle(51, py, 2.0, '#ffffff');
    root.stamp(10, py, SPARKLE_4PT, { A: '#6ee7b7', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Nine-Tailed Celestial Fox (`ho-ly-chin-duoi`)
 * Snow-white kitsune with radiant crimson-tipped multi-tail fan behind back,
 * tall pointed fox ears, red shrine forehead seal, amber eyes, and foxfire wisps.
 */
const drawHoLyChinDuoiHd: CharacterRenderer = (root, f) => {
  const out = '#3b1525';
  const fur = '#fffafc';
  const hi = '#ffffff';
  const shade = '#f1dfe8';
  const tip = '#f43f5e';
  const gold = '#fbbf24';
  const bob = f.bobY;

  const fox = clearLayer(layerA);
  // Lush fan of 7 visible sweeping white-and-crimson kitsune tails behind body
  const tailCoords: Array<[number, number, number, number]> = [
    [10, 26, 6, 17],
    [13, 35, 7, 27],
    [18, 43, 10, 38],
    [54, 26, 58, 17],
    [51, 35, 57, 27],
    [46, 43, 54, 38],
    [32, 19, 32, 9],
  ];
  for (const [bx, by, tx, ty] of tailCoords) {
    fox.line(bx, by + bob, tx, ty + bob, fur, 5);
    fox.circle(tx, ty + bob, 2.8, tip);
  }

  // Graceful seated fox body, fluffy chest ruff & dainty paws
  fox.ellipse(32, 44 + bob, 11.2, 10.5, fur);
  fox.ellipse(32, 40 + bob, 8.2, 6.2, hi);
  fox.ellipse(25 + f.stepShift, 54 + bob, 3.6, 2.2, shade);
  fox.ellipse(39 - f.stepShift, 54 + bob, 3.6, 2.2, shade);

  // Tall pointed kitsune ears with crimson inner tint & sleek fox head
  fillTri(fox, 20, 21 + bob, 15, 7 + bob, 27, 15 + bob, fur);
  fillTri(fox, 44, 21 + bob, 49, 7 + bob, 37, 15 + bob, fur);
  fox.ellipse(32, 24 + bob, 12.0, 9.8, fur);
  fox.ellipse(32, 22 + bob, 9.0, 6.8, hi);

  fox.addOutline(out);

  // Inner ear crimson & mystical red kitsune forehead mark
  fillTri(fox, 20, 18 + bob, 17, 10 + bob, 24, 15 + bob, '#fda4af');
  fillTri(fox, 44, 18 + bob, 47, 10 + bob, 40, 15 + bob, '#fda4af');
  fox.line(32, 16 + bob, 32, 20 + bob, tip, 1);
  fox.line(30, 18 + bob, 34, 18 + bob, tip, 1);

  // Expressive slanted crimson-gold fox eyes & crimson eyeliner
  fox.ellipse(26, 24 + bob, 2.6, 2.0, '#1f1018');
  fox.ellipse(38, 24 + bob, 2.6, 2.0, '#1f1018');
  fox.pset(25, 23 + bob, '#ffffff');
  fox.pset(37, 23 + bob, '#ffffff');
  fox.pset(27, 25 + bob, gold);
  fox.pset(39, 25 + bob, gold);
  fox.pset(23, 23 + bob, tip);
  fox.pset(41, 23 + bob, tip);

  // Tiny pink fox nose & serene smile + red collar ribbon
  fox.pset(32, 27 + bob, tip);
  fox.line(30, 29 + bob, 34, 29 + bob, '#9f1239', 1);
  fox.line(25, 34 + bob, 39, 34 + bob, tip, 2);
  fox.circle(32, 35 + bob, 2.0, gold);

  root.composite(fox, 0, 0);

  if (f.isAction) {
    const wy = f.isAlt ? 10 : 12;
    root.circle(10, wy, 3.0, '#38bdf8');
    root.circle(10, wy, 1.5, '#e0f2fe');
    root.circle(54, wy, 3.0, '#38bdf8');
    root.circle(54, wy, 1.5, '#e0f2fe');
  }
};

/**
 * HD 64x64: Little Celestial Phoenix (`tieu-phuong-hoang`)
 * Vermilion-scarlet & sunlit-gold plumage, sweeping flame wings, triple crown crest feathers,
 * streaming golden tail ribbons, and blazing solar spark burst on action.
 */
const drawTieuPhuongHoangHd: CharacterRenderer = (root, f) => {
  const out = '#450a0a';
  const scarlet = '#ef4444';
  const orange = '#f97316';
  const gold = '#facc15';
  const cream = '#fef9c3';
  const bob = f.bobY;
  const flap = f.isAlt ? -3 : 1;

  const bird = clearLayer(layerA);
  // Streaming phoenix tail plumes behind lower body
  bird.line(28, 48 + bob, 18, 57 + bob, scarlet, 3);
  bird.line(32, 49 + bob, 32, 59 + bob, gold, 3);
  bird.line(36, 48 + bob, 46, 57 + bob, orange, 3);

  // Sweeping multi-tone fire wings
  bird.ellipse(14, 34 + bob + flap, 9.5, 6.2, scarlet);
  bird.ellipse(12, 33 + bob + flap, 6.5, 4.0, orange);
  bird.ellipse(10, 32 + bob + flap, 3.8, 2.2, gold);
  bird.ellipse(50, 34 + bob + flap, 9.5, 6.2, scarlet);
  bird.ellipse(52, 33 + bob + flap, 6.5, 4.0, orange);
  bird.ellipse(54, 32 + bob + flap, 3.8, 2.2, gold);

  // Plump fiery phoenix chest & golden belly highlight
  bird.ellipse(32, 41 + bob, 11.2, 11.5, scarlet);
  bird.ellipse(32, 42 + bob, 7.6, 8.2, orange);
  bird.ellipse(32, 43 + bob, 4.8, 5.2, gold);

  // Triple royal phoenix crown crest & rounded head
  bird.line(32, 14 + bob, 32, 6 + bob, gold, 2);
  bird.line(28, 15 + bob, 23, 8 + bob, orange, 2);
  bird.line(36, 15 + bob, 41, 8 + bob, orange, 2);
  bird.circle(32, 6 + bob, 2.2, cream);
  bird.ellipse(32, 23 + bob, 11.4, 9.8, scarlet);
  bird.ellipse(32, 21 + bob, 8.2, 6.4, orange);

  bird.addOutline(out);

  // Bright dark-ruby eyes with golden sheen & crisp golden beak
  bird.circle(27, 23 + bob, 2.4, '#1c1917');
  bird.circle(37, 23 + bob, 2.4, '#1c1917');
  bird.pset(26, 22 + bob, '#ffffff');
  bird.pset(36, 22 + bob, '#ffffff');
  fillTri(bird, 30, 26 + bob, 34, 26 + bob, 32, 30 + bob, gold);
  bird.pset(32, 27 + bob, cream);

  // Little golden bird claws
  bird.line(27, 52 + bob, 25, 56 + bob, gold, 2);
  bird.line(37, 52 + bob, 39, 56 + bob, gold, 2);

  root.composite(bird, 0, 0);

  if (f.isAction) {
    root.stamp(9, 10, SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
    root.stamp(52, 10, SPARKLE_4PT, { A: '#fb923c', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Cute Companion Pet Robot (`robot-thu-cung`)
 * Glossy porcelain-white & sky-cyan chassis, dark OLED visor screen with glowing cyan
 * digital smile/eyes, glowing antenna bulb, floating hover thrusters & heart ping on action.
 */
const drawRobotThuCungHd: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const shell = '#f1f5f9';
  const hi = '#ffffff';
  const shade = '#cbd5e1';
  const cyan = '#38bdf8';
  const screen = '#0f172a';
  const bob = f.bobY;

  const bot = clearLayer(layerA);
  // Glowing cyan antenna & receiver ears
  bot.line(32, 13 + bob, 32, 7 + bob, '#64748b', 2);
  bot.circle(32, 6 + bob, 2.6, cyan);
  bot.rect(14, 21 + bob, 4, 8, cyan);
  bot.rect(46, 21 + bob, 4, 8, cyan);

  // Rounded glossy companion robot head & chest pod
  bot.ellipse(32, 25 + bob, 14.5, 11.2, shell);
  bot.ellipse(30, 21 + bob, 10.5, 6.2, hi);
  bot.ellipse(32, 43 + bob, 11.8, 10.2, shell);
  bot.ellipse(30, 41 + bob, 8.2, 6.8, hi);
  bot.ellipse(34, 48 + bob, 8.0, 3.6, shade);

  // Articulated floating robot arms & cyan hover-thruster feet
  bot.ellipse(17, 41 + bob, 3.6, 5.2, shade);
  bot.ellipse(47, 41 + bob, 3.6, 5.2, shade);
  bot.ellipse(25 + f.stepShift, 54 + bob, 4.2, 2.5, '#64748b');
  bot.ellipse(39 - f.stepShift, 54 + bob, 4.2, 2.5, '#64748b');

  bot.addOutline(out);

  // Sleek dark glass OLED face visor with glowing cyan digital eyes & happy waveform
  bot.ellipse(32, 25 + bob, 11.2, 7.2, screen);
  if (f.isAction) {
    // Happy ^ ^ digital eyes!
    bot.line(24, 26 + bob, 27, 23 + bob, cyan, 2);
    bot.line(27, 23 + bob, 30, 26 + bob, cyan, 2);
    bot.line(34, 26 + bob, 37, 23 + bob, cyan, 2);
    bot.line(37, 23 + bob, 40, 26 + bob, cyan, 2);
  } else {
    bot.ellipse(27, 25 + bob, 2.6, 3.0, cyan);
    bot.ellipse(37, 25 + bob, 2.6, 3.0, cyan);
    bot.pset(26, 23 + bob, '#e0f2fe');
    bot.pset(36, 23 + bob, '#e0f2fe');
  }
  bot.line(30, 29 + bob, 34, 29 + bob, '#7dd3fc', 1);

  // Glowing cyan battery/core indicator on chest
  bot.circle(32, 43 + bob, 3.2, cyan);
  bot.circle(32, 43 + bob, 1.5, '#ffffff');

  root.composite(bot, 0, 0);

  // Cyan hover thruster glow under feet
  root.ellipse(25 + f.stepShift, 58 + bob, 3.0, 1.2, cyan);
  root.ellipse(39 - f.stepShift, 58 + bob, 3.0, 1.2, cyan);
  if (f.isAction) {
    root.stamp(49, 10, SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Little Obsidian Dragon (`hac-long-nhi`)
 * Velvet obsidian-indigo scales, glowing violet-amethyst belly plates, bat-like dragon wings,
 * curved silver horns, bright neon-amber slit eyes, and violet starflame sparks on action.
 */
const drawHacLongNhiHd: CharacterRenderer = (root, f) => {
  const out = '#09090b';
  const obs = '#1e1b2e';
  const obsHi = '#3b3556';
  const violet = '#a855f7';
  const violetHi = '#e9d5ff';
  const horn = '#cbd5e1';
  const amber = '#facc15';
  const bob = f.bobY;
  const flap = f.isAlt ? -2 : 1;

  const drake = clearLayer(layerA);
  // Spade-tipped obsidian tail curving behind
  drake.line(21, 46 + bob, 11, 41 + bob, obs, 4);
  fillTri(drake, 8, 41 + bob, 13, 37 + bob, 12, 45 + bob, violet);

  // Bat-like obsidian & violet-webbed dragon wings
  fillTri(drake, 22, 36 + bob, 7, 26 + bob + flap, 12, 42 + bob + flap, obs);
  fillTri(drake, 20, 37 + bob, 10, 30 + bob + flap, 14, 40 + bob + flap, violet);
  fillTri(drake, 42, 36 + bob, 57, 26 + bob + flap, 52, 42 + bob + flap, obs);
  fillTri(drake, 44, 37 + bob, 54, 30 + bob + flap, 50, 40 + bob + flap, violet);

  // Chubby obsidian drake torso & glowing violet belly scales
  drake.ellipse(32, 44 + bob, 12.0, 10.6, obs);
  drake.ellipse(32, 45 + bob, 7.2, 8.0, violet);
  drake.ellipse(32, 44 + bob, 4.6, 5.5, violetHi);
  drake.ellipse(23 + f.stepShift, 54 + bob, 4.0, 2.4, obsHi);
  drake.ellipse(41 - f.stepShift, 54 + bob, 4.0, 2.4, obsHi);

  // Swept silver-ivory horns & adorable obsidian dragon head
  fillTri(drake, 23, 17 + bob, 16, 7 + bob, 27, 13 + bob, horn);
  fillTri(drake, 41, 17 + bob, 48, 7 + bob, 37, 13 + bob, horn);
  drake.ellipse(32, 24 + bob, 13.0, 10.2, obs);
  drake.ellipse(32, 21 + bob, 9.6, 6.2, obsHi);

  drake.addOutline(out);

  // Luminous neon-amber eyes with vertical dragon slit pupils & cute fang
  drake.circle(26, 24 + bob, 2.8, amber);
  drake.circle(38, 24 + bob, 2.8, amber);
  drake.line(26, 22 + bob, 26, 26 + bob, '#09090b', 1);
  drake.line(38, 22 + bob, 38, 26 + bob, '#09090b', 1);
  drake.pset(25, 23 + bob, '#ffffff');
  drake.pset(37, 23 + bob, '#ffffff');

  // Little violet forehead crystal & tiny white fang smile
  drake.circle(32, 16 + bob, 1.8, violetHi);
  drake.line(29, 29 + bob, 35, 29 + bob, '#7c3aed', 1);
  drake.pset(30, 30 + bob, '#ffffff');
  drake.pset(34, 30 + bob, '#ffffff');

  root.composite(drake, 0, 0);

  if (f.isAction) {
    root.stamp(11, 12, SPARKLE_4PT, { A: '#c084fc', B: '#ffffff' });
    root.stamp(51, 12, SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
  }
};

export const MYTHIC_SPIRITS_HD_RENDERERS: Partial<Record<CharacterId, CharacterRenderer>> = {
  'tieu-ky-lan': drawTieuKyLanHd,
  'tieu-thanh-long': drawTieuThanhLongHd,
  'ho-ly-chin-duoi': drawHoLyChinDuoiHd,
  'tieu-phuong-hoang': drawTieuPhuongHoangHd,
  'robot-thu-cung': drawRobotThuCungHd,
  'hac-long-nhi': drawHacLongNhiHd,
};
