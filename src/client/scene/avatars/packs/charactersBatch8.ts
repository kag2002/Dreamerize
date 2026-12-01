import {
  CharacterAnchor,
  CharacterRenderer,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

export type Batch8CharacterId =
  | 'dom-lua-be'
  | 'khuc-go-mam'
  | 'rai-ca-cute'
  | 'tinh-linh-may'
  | 'nam-phat-sang'
  | 'den-long-nho'
  | 'hai-cau-mochi'
  | 'axolotl-hong';

export const CHARACTER_ANCHORS_BATCH_8: Record<Batch8CharacterId, CharacterAnchor> = {
  'dom-lua-be': {
    headTopRow: 11,
    eyeRow: 24,
    eyeCenterCol: 24,
    handCol: 35,
    handRow: 29,
    feetRow: 40,
  },
  'khuc-go-mam': {
    headTopRow: 13,
    eyeRow: 24,
    eyeCenterCol: 24,
    handCol: 35,
    handRow: 30,
    feetRow: 40,
  },
  'rai-ca-cute': {
    headTopRow: 10,
    eyeRow: 18,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 30,
    feetRow: 40,
  },
  'tinh-linh-may': {
    headTopRow: 12,
    eyeRow: 22,
    eyeCenterCol: 24,
    handCol: 36,
    handRow: 28,
    feetRow: 40,
  },
  'nam-phat-sang': {
    headTopRow: 9,
    eyeRow: 26,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 32,
    feetRow: 40,
  },
  'den-long-nho': {
    headTopRow: 9,
    eyeRow: 21,
    eyeCenterCol: 24,
    handCol: 35,
    handRow: 25,
    feetRow: 40,
  },
  'hai-cau-mochi': {
    headTopRow: 12,
    eyeRow: 21,
    eyeCenterCol: 24,
    handCol: 35,
    handRow: 31,
    feetRow: 40,
  },
  'axolotl-hong': {
    headTopRow: 11,
    eyeRow: 19,
    eyeCenterCol: 24,
    handCol: 34,
    handRow: 30,
    feetRow: 40,
  },
};

/**
 * 1. Đốm Lửa Bé (`dom-lua-be`)
 * Cozy flickering campfire wisp spirit with layered orange-gold-cream teardrop body,
 * big sparkling anime eyes, rosy cheeks, and joyful dancing ember sparks!
 */
const drawDomLuaBe: CharacterRenderer = (root, f) => {
  const out = '#7c2d12';
  const red = '#ea580c';
  const orange = '#f97316';
  const gold = '#fbbf24';
  const yellow = '#fde047';
  const core = '#fef9c3';
  const eyeDk = '#1c1917';
  const blush = '#fb7185';

  const sway = f.isAlt ? 1 : -1;
  const bob = f.isAction ? (f.isAlt ? -2 : -1) : f.bobY;

  // Outer warm teardrop silhouette
  const flame = new PixelBuffer();
  flame.ellipse(24, 30, 10.5, 9.5, red);
  flame.ellipse(24, 27, 9.2, 8.5, orange);
  // Flickering twin flame crown tips
  flame.tri(16, 24, 22 + sway, 8 + (f.isAlt ? -1 : 0), 29, 23, orange);
  flame.tri(25, 25, 31 - sway, 13 + (f.isAlt ? 1 : -1), 33, 27, red);
  flame.tri(15, 27, 17 + sway, 14, 21, 25, red);
  // Tiny stubby waving ember arms
  const armUp = f.isAction ? -3 : 0;
  flame.ellipse(13, 29 + armUp, 2.6, 2.0, orange);
  flame.ellipse(35, 29 + armUp, 2.6, 2.0, orange);
  flame.addOutline(out);

  // Mid golden layer & bright creamy inner glow
  flame.ellipse(24, 29, 7.6, 7.2, gold);
  flame.tri(19, 25, 23 + sway, 12, 27, 25, gold);
  flame.ellipse(24, 30, 5.4, 5.2, yellow);
  flame.tri(21, 27, 24 + sway, 16, 27, 27, yellow);
  flame.ellipse(24, 32, 3.6, 3.2, core);

  // Huge glossy expressive eyes
  for (const ex of [20.5, 27.5]) {
    if (f.isAction && f.isAlt) {
      // Happy `^ ^` eyes
      flame.pset(Math.round(ex - 1), 25, eyeDk);
      flame.pset(Math.round(ex), 24, eyeDk);
      flame.pset(Math.round(ex + 1), 25, eyeDk);
    } else {
      flame.ellipse(ex, 24.5, 1.9, 2.3, eyeDk);
      flame.pset(Math.round(ex - 1), 23, '#ffffff');
      flame.pset(Math.round(ex + 1), 25, '#fde68a');
    }
  }
  // Rosy cheeks + cute happy mouth
  flame.rect(17, 27, 2, 1, blush);
  flame.rect(29, 27, 2, 1, blush);
  if (f.isAction) {
    flame.rect(23, 27, 2, 2, out);
    flame.pset(23, 28, blush);
  } else {
    flame.pset(22, 27, out);
    flame.pset(23, 28, out);
    flame.pset(24, 28, out);
    flame.pset(25, 27, out);
  }

  root.composite(flame, 0, bob);

  // Rising warm sparks
  const spY = f.isAlt ? 6 : 8;
  root.circle(13, spY + 3, 1.2, yellow);
  root.circle(35, spY, 1.3, gold);
  if (f.isAction) {
    root.stamp(20, 4 + (f.isAlt ? 0 : 1), SPARKLE_4PT, { W: '#ffffff', Y: yellow });
    root.stamp(35, 16, SPARKLE_4PT, { W: core, Y: orange });
  }
};

/**
 * 2. Khúc Gỗ Mầm (`khuc-go-mam`)
 * Cozy round oak log spirit with warm wood-bark grooves, cream tree-ring crown,
 * fresh emerald twin sprout leaves, stubby root feet, and woodland flowers on action!
 */
const drawKhucGoMam: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const bark = '#92400e';
  const barkHi = '#b45309';
  const barkDk = '#78350f';
  const woodTop = '#fde68a';
  const ring = '#d97706';
  const leaf = '#22c55e';
  const leafHi = '#86efac';
  const leafDk = '#15803d';
  const moss = '#4ade80';

  const bob = f.bobY;

  // Main chubby log cylinder + root feet
  const log = new PixelBuffer();
  const lx = 18 + f.stepShift;
  const rx = 28 - f.stepShift;
  // Stubby root feet
  log.ellipse(lx, 38, 3.0, 2.0, barkDk);
  log.ellipse(rx, 38, 3.0, 2.0, barkDk);
  // Little twig arms
  const armUp = f.isAction ? -3 : 0;
  log.line(15, 28, 10, 26 + armUp, bark, 2);
  log.line(33, 28, 38, 26 + armUp, bark, 2);
  // Trunk body
  log.rect(14, 19, 20, 19, bark);
  log.ellipse(24, 37, 10, 2.6, barkDk);
  log.ellipse(24, 19, 10, 3.4, woodTop);
  log.addOutline(out);

  // Shading & vertical bark grooves
  log.rect(15, 22, 4, 14, barkHi);
  log.rect(29, 22, 4, 14, barkDk);
  log.line(18, 23, 18, 36, barkDk, 1);
  log.line(22, 32, 22, 37, barkDk, 1);
  log.line(26, 33, 26, 37, barkDk, 1);
  log.line(30, 23, 30, 36, out, 1);

  // Mossy patch on lower left bark
  log.ellipse(17, 33, 2.4, 1.6, leafDk);
  log.pset(16, 32, moss);
  log.pset(18, 33, moss);

  // Concentric wood growth rings on crown top
  log.ellipse(24, 19, 8.2, 2.4, woodTop);
  log.ring(24, 19, 6.2, 5.2, ring);
  log.ring(24, 19, 3.2, 2.2, ring);
  log.pset(24, 19, barkHi);

  // Cozy smiling face on front bark
  for (const ex of [20, 28]) {
    log.circle(ex, 26, 1.5, '#1c1917');
    log.pset(ex - 1, 25, '#ffffff');
  }
  log.rect(17, 28, 2, 1, '#fda4af');
  log.rect(29, 28, 2, 1, '#fda4af');
  log.pset(22, 28, out);
  log.pset(23, 29, out);
  log.pset(24, 29, out);
  log.pset(25, 28, out);

  root.composite(log, 0, bob);

  // Fresh green twin sprout leaves sprouting from top
  const sprout = new PixelBuffer();
  const sway = f.isAlt ? 1 : 0;
  sprout.line(24, 18, 24, 12, leafDk, 2);
  sprout.ellipse(19 + sway, 11, 4.2, 2.2, leaf);
  sprout.ellipse(29 - sway, 10, 4.2, 2.2, leaf);
  sprout.pset(18 + sway, 10, leafHi);
  sprout.pset(28 - sway, 9, leafHi);
  sprout.addOutline('#14532d');
  root.composite(sprout, 0, bob);

  if (f.isAction) {
    // Blooming tiny white woodland flowers around log!
    for (const [fx, fy] of [[10, 21], [37, 20], [24, 8]] as const) {
      root.pset(fx, fy - 1, '#ffffff');
      root.pset(fx - 1, fy, '#ffffff');
      root.pset(fx + 1, fy, '#ffffff');
      root.pset(fx, fy + 1, '#ffffff');
      root.pset(fx, fy, '#fde047');
    }
  }
};

/**
 * 3. Rái Cá Cute (`rai-ca-cute`)
 * Plump cinnamon-brown sea otter hugging a glossy pink-white clam shell,
 * round cheeks, tiny button nose, whiskers, and uplifting shell sparkle on action!
 */
const drawRaiCaCute: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const fur = '#a16207';
  const furHi = '#ca8a04';
  const furDk = '#78350f';
  const cream = '#fef3c7';
  const shell = '#fbcfe8';
  const shellHi = '#ffffff';
  const shellSh = '#f472b6';

  const bob = f.bobY;

  // Wavy otter tail behind
  const tail = new PixelBuffer();
  const tw = f.isAlt ? 2 : 0;
  tail.line(31, 35, 38, 34 + tw, furDk, 4);
  tail.line(38, 34 + tw, 40, 32 + tw, fur, 3);
  tail.addOutline(out);
  root.composite(tail, 0, bob);

  // Chubby otter body + feet + head
  const otter = new PixelBuffer();
  // Feet
  otter.ellipse(18 + f.stepShift, 38, 2.8, 1.8, furDk);
  otter.ellipse(30 - f.stepShift, 38, 2.8, 1.8, furDk);
  // Plump torso
  otter.ellipse(24, 31, 8.8, 7.2, fur);
  otter.ellipse(24, 31, 5.6, 5.4, cream);
  // Head
  otter.ellipse(24, 19, 9.2, 7.2, fur);
  // Round little otter ears
  otter.circle(15.5, 13.5, 2.4, furDk);
  otter.circle(32.5, 13.5, 2.4, furDk);
  otter.addOutline(out);

  // Soft fur highlight + inner ears
  otter.ellipse(21, 15, 5.0, 3.0, furHi);
  otter.pset(15, 13, cream);
  otter.pset(32, 13, cream);

  // Cream otter face mask + chubby cheeks
  otter.ellipse(24, 20.5, 7.2, 5.0, cream);
  // Bright dark eyes with specular glint
  for (const ex of [20, 28]) {
    otter.circle(ex, 18, 1.5, '#0f172a');
    otter.pset(ex - 1, 17, '#ffffff');
  }
  // Rosy cheeks + button nose + `:3` smile
  otter.rect(17, 20, 2, 1, '#fda4af');
  otter.rect(29, 20, 2, 1, '#fda4af');
  otter.ellipse(24, 20, 1.8, 1.3, '#451a03');
  otter.pset(23, 19, '#a16207');
  otter.pset(22, 22, out);
  otter.pset(24, 22, out);
  otter.pset(26, 22, out);
  // Tiny whiskers
  otter.pset(16, 21, furDk);
  otter.pset(32, 21, furDk);

  root.composite(otter, 0, bob);

  // Pearlescent clam shell held on chest (raised & glowing on action)
  const prop = new PixelBuffer();
  const shellY = f.isAction ? 26 + (f.isAlt ? -2 : 0) : 30;
  prop.ellipse(24, shellY, 5.2, 4.0, shell);
  prop.ellipse(23, shellY - 1, 3.2, 2.0, shellHi);
  prop.rect(22, shellY + 3, 4, 2, shellSh);
  // Cute otter paws hugging sides of shell
  prop.ellipse(18, shellY, 2.2, 1.8, furDk);
  prop.ellipse(30, shellY, 2.2, 1.8, furDk);
  prop.addOutline(out);
  // Shell ribs
  prop.line(21, shellY - 2, 22, shellY + 2, shellSh, 1);
  prop.line(24, shellY - 3, 24, shellY + 2, shellSh, 1);
  prop.line(27, shellY - 2, 26, shellY + 2, shellSh, 1);
  root.composite(prop, 0, bob);

  if (f.isAction) {
    root.stamp(35, 8, SPARKLE_4PT, { W: '#ffffff', Y: '#7dd3fc' });
    root.stamp(9, 10, SPARKLE_4PT, { W: '#ffffff', Y: '#fbcfe8' });
  }
};

/**
 * 4. Bé Mây Bồng Bềnh (`tinh-linh-may`)
 * Fluffy white-ice cumulus cloud sprite with gold star hairpin, rosy cheeks,
 * sparkling eyes, and a pastel rainbow halo when excited!
 */
const drawTinhLinhMay: CharacterRenderer = (root, f) => {
  const out = '#334155';
  const white = '#ffffff';
  const ice = '#e0f2fe';
  const skySh = '#bae6fd';
  const blush = '#fda4af';

  const floatY = f.isAlt ? -2 : -1;

  // Pastel rainbow arc strictly in the upper sky behind cloud (y < 22, no box artifact!)
  if (f.isAction) {
    const rb = new PixelBuffer();
    const cols = ['#fb7185', '#fb923c', '#fde047', '#4ade80', '#38bdf8'];
    for (let i = 0; i < cols.length; i++) {
      const r = 17.5 - i;
      for (let deg = 180; deg <= 360; deg += 4) {
        const rad = (deg * Math.PI) / 180;
        const px = Math.round(24 + Math.cos(rad) * r);
        const py = Math.round(22 + Math.sin(rad) * r);
        if (py < 22) rb.pset(px, py, cols[i]);
      }
    }
    root.composite(rb, 0, floatY);
  }

  // Fluffy overlapping cloud puffs
  const cloud = new PixelBuffer();
  cloud.ellipse(14, 29, 6.2, 5.2, white);
  cloud.ellipse(34, 29, 6.2, 5.2, white);
  cloud.ellipse(18, 21, 7.2, 6.5, white);
  cloud.ellipse(30, 21, 7.0, 6.0, white);
  cloud.ellipse(24, 17, 7.5, 6.5, white);
  cloud.ellipse(24, 30, 12.5, 6.5, white);
  cloud.addOutline(out);

  // Soft ice-blue belly shading
  cloud.ellipse(24, 32, 11.2, 3.8, ice);
  cloud.ellipse(24, 34, 9.5, 2.2, skySh);

  // Cute starry eyes + blush + smile
  for (const ex of [20, 28]) {
    cloud.circle(ex, 24, 1.7, '#0f172a');
    cloud.pset(ex - 1, 23, '#ffffff');
  }
  cloud.rect(16, 26, 2, 1, blush);
  cloud.rect(30, 26, 2, 1, blush);
  cloud.pset(22, 26, out);
  cloud.pset(23, 27, out);
  cloud.pset(24, 27, out);
  cloud.pset(25, 26, out);

  // Tiny golden star hairpin on upper left puff
  cloud.rect(16, 15, 3, 3, '#fde047');
  cloud.pset(17, 14, '#fde047');
  cloud.pset(17, 18, '#fde047');
  cloud.pset(15, 16, '#fde047');
  cloud.pset(19, 16, '#fde047');
  cloud.pset(17, 16, '#ffffff');

  root.composite(cloud, 0, floatY);

  // Floating mini raindrop/star puffs below
  root.circle(18, 39 + (f.isAlt ? 1 : 0), 1.4, '#7dd3fc');
  root.circle(30, 39 - (f.isAlt ? 1 : 0), 1.4, '#7dd3fc');
  if (f.isAction) {
    root.stamp(8, 12, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    root.stamp(37, 11, SPARKLE_4PT, { W: '#ffffff', Y: '#7dd3fc' });
  }
};

/**
 * 5. Nấm Phát Sáng (`nam-phat-sang`)
 * Adorable bioluminescent forest mushroom spirit with spotted crimson cap,
 * creamy stem face, stubby legs, and glowing cyan-gold magic spores on action!
 */
const drawNamPhatSang: CharacterRenderer = (root, f) => {
  const out = '#4c0519';
  const cap = '#ef4444';
  const capHi = '#fb7185';
  const capDk = '#be123c';
  const spot = '#fef9c3';
  const stem = '#fef3c7';
  const stemSh = '#fde68a';

  const bob = f.bobY;

  // Cream stem body + stubby mushroom legs & arms
  const shroom = new PixelBuffer();
  shroom.ellipse(20 + f.stepShift, 37, 2.5, 2.2, stemSh);
  shroom.ellipse(28 - f.stepShift, 37, 2.5, 2.2, stemSh);
  const armUp = f.isAction ? -2 : 0;
  shroom.ellipse(15, 31 + armUp, 2.2, 1.8, stemSh);
  shroom.ellipse(33, 31 + armUp, 2.2, 1.8, stemSh);
  shroom.ellipse(24, 30, 7.2, 6.8, stem);
  shroom.addOutline(out);

  // Cute stem face peeking under cap brim
  for (const ex of [21, 27]) {
    shroom.circle(ex, 28, 1.4, '#1c1917');
    shroom.pset(ex - 1, 27, '#ffffff');
  }
  shroom.rect(18, 30, 2, 1, '#fda4af');
  shroom.rect(28, 30, 2, 1, '#fda4af');
  shroom.pset(23, 30, out);
  shroom.pset(24, 31, out);
  shroom.pset(25, 30, out);

  // Plump rounded fairy mushroom cap
  const dome = new PixelBuffer();
  dome.ellipse(24, 18, 13.5, 8.2, cap);
  dome.ellipse(24, 21, 13.8, 4.2, capDk);
  dome.ellipse(21, 15, 8.0, 4.5, capHi);
  dome.addOutline(out);

  // Glowing cream-gold cap spots
  dome.circle(17, 17, 2.2, spot);
  dome.circle(25, 13, 2.6, spot);
  dome.circle(32, 18, 2.0, spot);
  dome.circle(23, 21, 1.5, spot);
  dome.pset(25, 12, '#ffffff');

  root.composite(shroom, 0, bob);
  root.composite(dome, 0, bob + (f.isAction ? -1 : 0));

  // Bioluminescent spores floating around
  const spOff = f.isAlt ? -2 : 0;
  root.circle(10, 15 + spOff, 1.3, '#67e8f9');
  root.circle(38, 16 - spOff, 1.3, '#fde047');
  if (f.isAction) {
    root.stamp(9, 25, SPARKLE_4PT, { W: '#ffffff', Y: '#22d3ee' });
    root.stamp(37, 24, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
  }
};

/**
 * 6. Đèn Lồng Hội An (`den-long-nho`)
 * Glowing octagonal Hội An silk lantern spirit with ribbed red-amber-gold body,
 * dark wooden caps, swaying gold tassel, happy glowing eyes & warm firefly sparks!
 */
const drawDenLongNho: CharacterRenderer = (root, f) => {
  const out = '#450a0a';
  const silk = '#ef4444';
  const silkGlow = '#f97316';
  const silkCore = '#fde047';
  const wood = '#451a03';
  const gold = '#fbbf24';

  const floatY = f.isAlt ? -2 : 0;
  const tasselSway = f.isAlt ? 1 : -1;

  const lantern = new PixelBuffer();
  // Top hanging cord + brass ring
  lantern.line(24, 5, 24, 10, gold, 1);
  lantern.ring(24, 7, 2.0, 1.0, gold);

  // Swaying golden silk tassel below
  lantern.line(24, 33, 24 + tasselSway, 39, gold, 2);
  lantern.pset(23 + tasselSway, 40, '#fde047');
  lantern.pset(25 + tasselSway, 40, '#f59e0b');

  // Plump ribbed octagonal silk lantern body
  lantern.ellipse(24, 22, 10.8, 9.8, silk);
  lantern.ellipse(24, 22, 7.6, 8.6, silkGlow);
  lantern.ellipse(24, 22, 4.6, 6.2, silkCore);
  // Dark lacquered wooden top & bottom caps
  lantern.rect(18, 11, 12, 3, wood);
  lantern.rect(19, 31, 10, 3, wood);
  // Little golden lotus hands
  const armUp = f.isAction ? -2 : 0;
  lantern.ellipse(12, 23 + armUp, 2.0, 1.8, gold);
  lantern.ellipse(36, 23 + armUp, 2.0, 1.8, gold);
  lantern.addOutline(out);

  // Vertical bamboo lantern ribs
  lantern.line(18, 14, 18, 31, '#b91c1c', 1);
  lantern.line(30, 14, 30, 31, '#b91c1c', 1);
  // Gold cap trim
  lantern.rect(19, 13, 10, 1, gold);
  lantern.rect(20, 31, 8, 1, gold);

  // Cozy happy lantern spirit face
  for (const ex of [20.5, 27.5]) {
    if (f.isAction) {
      lantern.pset(Math.round(ex - 1), 22, out);
      lantern.pset(Math.round(ex), 21, out);
      lantern.pset(Math.round(ex + 1), 22, out);
    } else {
      lantern.circle(ex, 21.5, 1.4, out);
      lantern.pset(Math.round(ex - 1), 20.5, '#ffffff');
    }
  }
  lantern.rect(17, 23, 2, 1, '#fda4af');
  lantern.rect(29, 23, 2, 1, '#fda4af');
  lantern.pset(22, 24, out);
  lantern.pset(23, 25, out);
  lantern.pset(24, 25, out);
  lantern.pset(25, 24, out);

  root.composite(lantern, 0, floatY);

  // Warm floating fireflies
  root.circle(10, 13 + (f.isAlt ? 1 : -1), 1.2, silkCore);
  root.circle(38, 15 - (f.isAlt ? 1 : -1), 1.2, gold);
  if (f.isAction) {
    root.stamp(8, 28, SPARKLE_4PT, { W: '#ffffff', Y: silkCore });
    root.stamp(37, 27, SPARKLE_4PT, { W: '#ffffff', Y: gold });
  }
};

/**
 * 7. Hải Cẩu Mochi (`hai-cau-mochi`)
 * Ultra-squishy round white mochi baby seal with glossy black boba-pearl eyes,
 * `:3` whisker muzzle, rosy cheeks, clapping flippers, and aqua water bubbles!
 */
const drawHaiCauMochi: CharacterRenderer = (root, f) => {
  const out = '#334155';
  const snow = '#ffffff';
  const ice = '#f1f5f9';
  const shadow = '#cbd5e1';
  const blush = '#fda4af';

  const squishY = f.isAlt ? 1 : 0;
  const bob = f.isAction ? -1 : f.bobY;

  const seal = new PixelBuffer();
  // Cute back flippers
  seal.ellipse(15 + f.stepShift, 37, 3.6, 2.0, shadow);
  seal.ellipse(33 - f.stepShift, 37, 3.6, 2.0, shadow);
  // Mochi round oval body + domed head merged smoothly
  seal.ellipse(24, 30 + squishY, 10.8, 7.6, snow);
  seal.ellipse(24, 20 + squishY, 8.6, 7.2, snow);
  // Front flippers (clapping inward on action!)
  const flipX = f.isAction && f.isAlt ? 2 : 0;
  seal.ellipse(14 + flipX, 30, 3.2, 2.2, ice);
  seal.ellipse(34 - flipX, 30, 3.2, 2.2, ice);
  seal.addOutline(out);

  // Soft cool underside shadow
  seal.ellipse(24, 35, 9.0, 2.5, ice);
  seal.ellipse(24, 36, 7.2, 1.5, shadow);

  // Giant glistening rounded boba eyes!
  for (const ex of [20, 28]) {
    seal.rect(ex - 1, 19, 3, 3, '#0f172a');
    seal.pset(ex - 1, 19, '#ffffff');
  }
  // Rosy mochi cheeks + tiny black button nose + `:3` smile
  seal.rect(16, 22, 3, 2, blush);
  seal.rect(29, 22, 3, 2, blush);
  seal.rect(23, 21, 2, 1, '#0f172a');
  seal.pset(22, 23, out);
  seal.pset(24, 23, out);
  seal.pset(26, 23, out);
  // Whisker dots
  seal.pset(18, 21, shadow);
  seal.pset(30, 21, shadow);

  root.composite(seal, 0, bob);

  if (f.isAction) {
    root.circle(10, 14 + (f.isAlt ? -1 : 1), 1.8, '#7dd3fc');
    root.circle(38, 13 - (f.isAlt ? -1 : 1), 2.1, '#38bdf8');
    root.pset(37, 12, '#ffffff');
    root.stamp(34, 22, SPARKLE_4PT, { W: '#ffffff', Y: '#38bdf8' });
  }
};

/**
 * 8. Axolotl Hồng (`axolotl-hong`)
 * Chubby bubblegum-pink axolotl water sprite with 6 fluffy magenta feathery gills,
 * wide cheerful smile, glossy eyes, wavy aquatic tail, and sparkling bubbles!
 */
const drawAxolotlHong: CharacterRenderer = (root, f) => {
  const out = '#831843';
  const skin = '#fbcfe8';
  const skinHi = '#fdf2f8';
  const skinSh = '#f9a8d4';
  const gill = '#ec4899';
  const gillDk = '#db2777';

  const bob = f.bobY;

  // Wavy aquatic tail behind
  const tail = new PixelBuffer();
  const wag = f.isAlt ? -2 : 1;
  tail.line(30, 34, 38, 33 + wag, skinSh, 4);
  tail.line(37, 32 + wag, 40, 29 + wag, gill, 2);
  tail.addOutline(out);
  root.composite(tail, 0, bob);

  // Feathery external gills fanning out left & right
  const gills = new PixelBuffer();
  const flare = f.isAction && f.isAlt ? 1 : 0;
  for (const gy of [14, 18, 22]) {
    gills.line(15, gy, 9 - flare, gy - 2, gill, 2);
    gills.circle(9 - flare, gy - 2, 1.3, gillDk);
    gills.line(33, gy, 39 + flare, gy - 2, gill, 2);
    gills.circle(39 + flare, gy - 2, 1.3, gillDk);
  }
  gills.addOutline(out);
  root.composite(gills, 0, bob);

  // Chubby pink salamander body + oval head
  const axo = new PixelBuffer();
  axo.ellipse(19 + f.stepShift, 38, 2.3, 1.7, skinSh);
  axo.ellipse(29 - f.stepShift, 38, 2.3, 1.7, skinSh);
  axo.ellipse(24, 31, 6.8, 6.2, skin);
  axo.ellipse(16, 30, 2.2, 1.7, skinSh);
  axo.ellipse(32, 30, 2.2, 1.7, skinSh);
  // Wide rounded axolotl head
  axo.ellipse(24, 19, 9.6, 6.8, skin);
  axo.ellipse(22, 16, 6.0, 3.5, skinHi);
  axo.addOutline(out);

  // Pastel belly patch
  axo.ellipse(24, 31, 4.2, 4.2, skinHi);

  // Glossy dark eyes + cute wide axolotl smile!
  for (const ex of [19.5, 28.5]) {
    axo.circle(ex, 19, 1.6, '#0f172a');
    axo.pset(Math.round(ex - 1), 18, '#ffffff');
  }
  axo.rect(16, 21, 2, 1, gill);
  axo.rect(30, 21, 2, 1, gill);
  axo.line(21, 22, 27, 22, out, 1);
  axo.pset(20, 21, out);
  axo.pset(28, 21, out);

  root.composite(axo, 0, bob);

  if (f.isAction) {
    root.circle(12, 8 + (f.isAlt ? 1 : -1), 1.6, '#38bdf8');
    root.circle(36, 9 - (f.isAlt ? 1 : -1), 1.8, '#fbcfe8');
    root.stamp(35, 11, SPARKLE_4PT, { W: '#ffffff', Y: '#f472b6' });
  }
};

export const CHARACTER_RENDERERS_BATCH_8: Record<Batch8CharacterId, CharacterRenderer> = {
  'dom-lua-be': drawDomLuaBe,
  'khuc-go-mam': drawKhucGoMam,
  'rai-ca-cute': drawRaiCaCute,
  'tinh-linh-may': drawTinhLinhMay,
  'nam-phat-sang': drawNamPhatSang,
  'den-long-nho': drawDenLongNho,
  'hai-cau-mochi': drawHaiCauMochi,
  'axolotl-hong': drawAxolotlHong,
};
