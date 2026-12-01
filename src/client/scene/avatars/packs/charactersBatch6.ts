import {
  CharacterAnchor,
  CharacterRenderer,
  MUSIC_NOTE_SINGLE,
  PixelBuffer,
  SPARKLE_4PT,
} from '../pixelBuffer';

export type Batch6CharacterId =
  | 'meo-khoc-like'
  | 'meo-xoay-uiia'
  | 'cho-liec-mat'
  | 'ky-giong-hong'
  | 'ngong-troll';

export const CHARACTER_ANCHORS_BATCH_6: Record<Batch6CharacterId, CharacterAnchor> = {
  'meo-khoc-like': {
    headTopRow: 8,
    eyeRow: 17,
    eyeCenterCol: 24,
    handCol: 36,
    handRow: 24,
    feetRow: 40,
  },
  'meo-xoay-uiia': {
    headTopRow: 9,
    eyeRow: 18,
    eyeCenterCol: 24,
    handCol: 33,
    handRow: 31,
    feetRow: 40,
  },
  'cho-liec-mat': {
    headTopRow: 8,
    eyeRow: 17,
    eyeCenterCol: 24,
    handCol: 32,
    handRow: 31,
    feetRow: 40,
  },
  'ky-giong-hong': {
    headTopRow: 9,
    eyeRow: 18,
    eyeCenterCol: 24,
    handCol: 32,
    handRow: 31,
    feetRow: 40,
  },
  'ngong-troll': {
    headTopRow: 5,
    eyeRow: 11,
    eyeCenterCol: 27,
    handCol: 34,
    handRow: 14,
    feetRow: 40,
  },
};

/**
 * 1. Mèo Khóc Like (`meo-khoc-like`)
 * Crying Thumbs-Up Cat: adorable plump grey-beige kitty with huge shimmering watery
 * cyan-blue eyes, rosy pink cheeks, twin falling sparkling cyan tears, and a bright
 * golden thumbs-up paw raised heroically on action0/1.
 */
const drawMeoKhocLike: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const fur = '#cbd5e1';
  const furHi = '#e2e8f0';
  const furSh = '#94a3b8';
  const belly = '#f1f5f9';
  const cheek = '#fda4af';
  const nose = '#fb7185';
  const tear = '#38bdf8';
  const tearDeep = '#0284c7';
  const tearHi = '#bae6fd';
  const gold = '#facc15';
  const goldHi = '#fde047';
  const goldSh = '#ca8a04';
  const white = '#ffffff';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 1) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Curled plump kitty tail behind left flank
  const tail = new PixelBuffer();
  const tailWag = f.isAction ? (f.isAlt ? -1 : 1) : f.isAlt ? -1 : 0;
  tail.circle(15.0, 35.0 + tailWag * 0.4, 2.3, fur);
  tail.circle(12.8, 32.8 + tailWag * 0.8, 2.1, furHi);
  tail.addOutline(out);
  tail.pset(13, 32 + tailWag, white);
  root.composite(tail, 0, bodyBob);

  // Plump kitty torso + paws grounded at feetRow ~40
  const body = new PixelBuffer();
  body.ellipse(19.5, 39.2 + stepL, 2.6, 1.5, fur);
  body.ellipse(28.5, 39.2 + stepR, 2.6, 1.5, furSh);
  body.pset(19, 38.5 + stepL, furHi);
  body.pset(28, 38.5 + stepR, fur);

  body.ellipse(24, 32.0, 8.0, 6.6, fur);
  body.ellipse(21.5, 29.5, 4.4, 3.4, furHi);
  body.ellipse(27.5, 34.0, 4.4, 3.4, furSh);
  body.ellipse(23.5, 32.6, 4.4, 4.2, belly);

  const armSwing = f.isWalk ? f.stepShift : 0;
  // Left paw resting gently at side
  body.ellipse(16.0, 31.2 + armSwing, 2.0, 3.0, fur);
  body.circle(16.0, 33.8 + armSwing, 1.6, furHi);

  // Right arm: relaxed paw on idle/walk, bright golden THUMBS-UP on action0/1!
  if (!f.isAction) {
    body.ellipse(32.0, 31.2 - armSwing, 2.0, 3.0, furSh);
    body.circle(32.0, 33.8 - armSwing, 1.6, fur);
  } else {
    body.line(30, 30, 34, 26, fur, 3);
  }

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Separate outlined golden thumbs-up fist on action0/1 so silhouette is razor sharp
  if (f.isAction) {
    const thumb = new PixelBuffer();
    const ty = f.isAlt ? -1 : 0;
    // Fist palm + curled fingers
    thumb.rect(34, 23 + ty, 5, 5, gold);
    thumb.rect(34, 23 + ty, 3, 2, goldHi);
    thumb.rect(37, 25 + ty, 2, 3, goldSh);
    // Upright heroic golden thumb
    thumb.rect(35, 19 + ty, 2, 4, goldHi);
    thumb.pset(35, 19 + ty, white);
    thumb.addOutline(out);
    // Finger knuckle creases
    thumb.pset(38, 24 + ty, goldSh);
    thumb.pset(38, 26 + ty, goldSh);
    root.composite(thumb, 0, bodyBob);
  }

  // Round plump kitty head with watery eyes, pink cheeks & sad/brave ears
  const head = new PixelBuffer();
  const earDroop = f.isAction ? 1 : f.isAlt ? 0 : 0;

  head.tri(14.5, 16, 15.2, 8 + earDroop, 20.5, 12.5, fur);
  head.tri(33.5, 16, 32.8, 8 + earDroop, 27.5, 12.5, fur);
  head.ellipse(24, 18.2, 9.2, 6.8, fur);

  head.addOutline(out);

  // 3-tier fur shading + soft pink inner ears
  head.ellipse(21.5, 14.8, 5.2, 2.8, furHi);
  head.ellipse(28.0, 20.8, 4.6, 2.8, furSh);
  head.tri(16.2, 14.2, 16.4, 10 + earDroop, 19.2, 12.8, cheek);
  head.tri(31.8, 14.2, 31.6, 10 + earDroop, 28.8, 12.8, cheek);

  // Rosy pink cheeks
  head.ellipse(16.2, 20.6, 2.1, 1.3, cheek);
  head.ellipse(31.8, 20.6, 2.1, 1.3, cheek);

  // Huge shimmering watery cyan-blue eyes (`#38bdf8` / `#ffffff`)
  for (const ex of [19.5, 28.5]) {
    head.ellipse(ex, 17.2, 2.5, 2.6, out);
    head.ellipse(ex, 17.2, 2.0, 2.1, tearDeep);
    head.ellipse(ex, 17.5, 1.8, 1.7, tear);
    head.ellipse(ex, 18.0, 1.4, 0.9, tearHi);
    // Big glossy anime tear glints
    head.rect(Math.round(ex) - 1, 16, 2, 2, white);
    head.pset(Math.round(ex) + 1, 18, white);
  }

  // Sad upturned eyebrows
  head.line(17.5, 14.2, 20.5, 13.5, out, 1);
  head.line(30.5, 14.2, 27.5, 13.5, out, 1);

  // Tiny pink nose + quivering sad-brave mouth
  head.pset(23.5, 19.6, nose);
  head.pset(24.5, 19.6, nose);
  head.pset(24, 20.2, nose);
  const mouthQuiver = f.isAction && f.isAlt ? 1 : 0;
  head.pset(22, 21.8 + mouthQuiver, out);
  head.pset(23, 21.2, out);
  head.pset(24, 21.6, out);
  head.pset(25, 21.2, out);
  head.pset(26, 21.8 + mouthQuiver, out);

  // Subtle brimming lower-lid tear shimmer even on idle
  head.pset(19, 19, tearHi);
  head.pset(29, 19, tearHi);

  root.composite(head, 0, headBob);

  // Action0/1: Twin falling sparkling cyan tears & white glints + golden sparkle!
  if (f.isAction) {
    const dropA = f.isAlt ? 2 : 0;
    const dropB = f.isAlt ? 0 : 2;

    // Left & right tear streams cascading down cheeks
    root.rect(18, 20 + headBob, 2, 3, tear);
    root.pset(18, 20 + headBob, tearHi);
    root.rect(28, 20 + headBob, 2, 3, tear);
    root.pset(29, 20 + headBob, tearHi);

    // Falling tear droplets with bright white glints
    for (const [tx, ty] of [
      [17, 25 + dropA],
      [18, 29 - dropB],
      [29, 25 + dropB],
      [28, 29 - dropA],
    ]) {
      root.pset(tx, ty - 1, tearHi);
      root.pset(tx, ty, tear);
      root.pset(tx + 1, ty, tear);
      root.pset(tx, ty + 1, tearDeep);
      root.pset(tx + 1, ty + 1, white);
    }

    // Crisp sparkle beside golden thumbs-up
    root.stamp(f.isAlt ? 40 : 41, f.isAlt ? 17 : 19, SPARKLE_4PT, {
      W: white,
      Y: goldHi,
    });
  }
};

/**
 * 2. Mèo Xoay UIIA (`meo-xoay-uiia`)
 * Viral spinning tabby cat: grey-brown tabby kitty with forehead M-stripes and
 * wide emerald-yellow eyes; on action0/1 morphs into a sleek kinetic rainbow-cyan/violet
 * tornado motion-blur silhouette with alternating MUSIC_NOTE_SINGLE & lightning sparkles!
 */
const drawMeoXoayUiia: CharacterRenderer = (root, f) => {
  const out = '#1c1917';
  const fur = '#a8a29e';
  const furHi = '#d6d3d1';
  const furSh = '#78716c';
  const stripe = '#44403c';
  const cream = '#f5f5f4';
  const pink = '#fda4af';
  const eyeYel = '#fde047';
  const eyeGrn = '#22c55e';
  const cyan = '#22d3ee';
  const sky = '#38bdf8';
  const violet = '#a855f7';
  const violetHi = '#c084fc';
  const magenta = '#f472b6';
  const white = '#ffffff';

  if (f.isAction) {
    // Action0/1: Kinetic rainbow-cyan/violet tornado motion-blur silhouette!
    const vortex = new PixelBuffer();
    const spinDir = f.isAlt ? 1 : -1;

    // Tapered spinning vortex body from y=11 down to feetRow ~40
    const bands: ReadonlyArray<readonly [number, number, number, string]> = [
      [12, 5.2, 2.0, furHi],
      [15, 8.6, 2.6, f.isAlt ? cyan : violet],
      [18, 10.6, 2.8, fur],
      [21, 9.6, 2.6, f.isAlt ? violetHi : sky],
      [24, 8.6, 2.5, furSh],
      [27, 8.0, 2.4, f.isAlt ? magenta : cyan],
      [30, 7.0, 2.2, fur],
      [33, 5.6, 2.0, f.isAlt ? sky : violet],
      [36, 4.2, 1.8, furSh],
      [39, 2.8, 1.4, f.isAlt ? cyan : violetHi],
    ];

    for (let i = 0; i < bands.length; i++) {
      const [by, rx, ry, col] = bands[i];
      const wobble = (i % 2 === 0 ? 1 : -1) * spinDir;
      vortex.ellipse(24 + wobble, by, rx, ry, col);
    }

    // Spinning ear blurs at top
    vortex.tri(15, 13, 17 + spinDir, 8, 21, 11, fur);
    vortex.tri(33, 13, 31 + spinDir, 8, 27, 11, fur);

    vortex.addOutline(out);

    // Horizontal motion-blur speed streaks & tabby-eye smear inside the tornado
    vortex.line(16, 15, 32, 15, f.isAlt ? sky : violetHi, 1);
    vortex.line(17, 17, 22, 17, eyeYel, 1);
    vortex.line(26, 17, 31, 17, eyeGrn, 1);
    vortex.pset(20 + spinDir, 17, out);
    vortex.pset(28 + spinDir, 17, out);

    vortex.line(15, 20, 31, 20, white, 1);
    vortex.line(17, 23, 31, 23, stripe, 1);
    vortex.line(16, 26, 30, 26, f.isAlt ? cyan : magenta, 1);
    vortex.line(18, 29, 30, 29, white, 1);
    vortex.line(19, 32, 28, 32, stripe, 1);
    vortex.line(20, 35, 27, 35, f.isAlt ? violetHi : cyan, 1);

    root.composite(vortex, 0, f.isAlt ? -1 : 0);

    // Outer kinetic orbit speed arcs around the tornado
    const arcColA = f.isAlt ? cyan : violetHi;
    const arcColB = f.isAlt ? magenta : sky;
    root.line(11, 16, 13, 21, arcColA, 1);
    root.line(37, 16, 35, 21, arcColB, 1);
    root.line(13, 28, 16, 33, arcColB, 1);
    root.line(35, 28, 32, 33, arcColA, 1);

    // Alternating MUSIC_NOTE_SINGLE on left & right
    root.stamp(f.isAlt ? 4 : 5, f.isAlt ? 7 : 9, MUSIC_NOTE_SINGLE, {
      K: out,
      C: f.isAlt ? cyan : violetHi,
    });
    root.stamp(f.isAlt ? 37 : 36, f.isAlt ? 10 : 8, MUSIC_NOTE_SINGLE, {
      K: out,
      C: f.isAlt ? violetHi : cyan,
    });

    // Crisp lightning bolt sparkles + 4pt sparkle
    const lx = f.isAlt ? 6 : 39;
    const ly = f.isAlt ? 26 : 24;
    root.pset(lx + 1, ly, eyeYel);
    root.pset(lx, ly + 1, eyeYel);
    root.pset(lx + 1, ly + 1, white);
    root.pset(lx + 2, ly + 2, eyeYel);
    root.pset(lx + 1, ly + 3, eyeYel);
    root.stamp(f.isAlt ? 37 : 6, f.isAlt ? 27 : 25, SPARKLE_4PT, {
      W: white,
      Y: f.isAlt ? magenta : cyan,
    });
    return;
  }

  // Idle / Walk: Crisp grey-brown tabby kitty with forehead stripes & emerald-yellow eyes
  const bodyBob = f.bobY;
  const headBob = f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Striped tabby tail curling on left
  const tail = new PixelBuffer();
  const tailWag = f.isAlt ? -1 : 0;
  tail.circle(15.5, 34.5 + tailWag * 0.4, 2.2, fur);
  tail.circle(13.0, 31.5 + tailWag * 0.7, 2.0, furSh);
  tail.circle(12.2, 28.0 + tailWag, 1.8, fur);
  tail.addOutline(out);
  tail.pset(13, 31 + tailWag * 0.7, stripe);
  tail.pset(12, 28 + tailWag, stripe);
  root.composite(tail, 0, bodyBob);

  // Compact tabby torso + white paws grounded at feetRow ~40
  const body = new PixelBuffer();
  body.ellipse(19.5, 39.2 + stepL, 2.6, 1.4, cream);
  body.ellipse(28.5, 39.2 + stepR, 2.6, 1.4, cream);

  body.ellipse(24, 32.0, 7.6, 6.4, fur);
  body.ellipse(21.5, 29.8, 4.2, 3.2, furHi);
  body.ellipse(27.5, 34.0, 4.0, 3.2, furSh);

  // White chest bib
  body.ellipse(24, 31.4, 3.6, 3.6, cream);

  const armSwing = f.isWalk ? f.stepShift : 0;
  body.ellipse(16.2, 31.4 + armSwing, 1.9, 2.8, fur);
  body.circle(16.2, 33.8 + armSwing, 1.4, cream);
  body.ellipse(31.8, 31.4 - armSwing, 1.9, 2.8, furSh);
  body.circle(31.8, 33.8 - armSwing, 1.4, cream);

  body.addOutline(out);
  // Tabby flank stripes
  body.line(18, 30, 20, 31, stripe, 1);
  body.line(28, 31, 30, 30, stripe, 1);
  root.composite(body, 0, bodyBob);

  // Round grey-brown tabby head (`headTopRow ~9`)
  const head = new PixelBuffer();
  const earWig = f.isAlt ? -1 : 0;
  head.tri(15.2, 17, 16.0, 9 + earWig, 21.0, 13.5, fur);
  head.tri(32.8, 17, 32.0, 9 + earWig, 27.0, 13.5, fur);
  head.ellipse(24, 18.6, 8.6, 6.4, fur);

  head.addOutline(out);

  head.ellipse(21.5, 15.2, 4.8, 2.6, furHi);
  head.ellipse(28.0, 20.8, 4.2, 2.6, furSh);
  head.pset(17.5, 13 + earWig, pink);
  head.pset(30.5, 13 + earWig, pink);

  // Iconic tabby forehead stripes + cheek stripes
  head.line(24, 13, 24, 16, stripe, 1);
  head.line(21.5, 13.5, 22, 16, stripe, 1);
  head.line(26.5, 13.5, 26, 16, stripe, 1);
  head.line(16.5, 19.5, 18.5, 19.5, stripe, 1);
  head.line(29.5, 19.5, 31.5, 19.5, stripe, 1);

  // Cream muzzle
  head.ellipse(24, 21.6, 3.4, 2.0, cream);

  // Wide focused emerald-yellow eyes
  for (const ex of [20.0, 28.0]) {
    head.circle(ex, 18.2, 2.0, eyeYel);
    head.circle(ex, 18.2, 1.3, eyeGrn);
    head.pset(Math.round(ex), 18.2, out);
    head.pset(Math.round(ex) - 1, 17.2, white);
  }

  // Tiny nose + classic UIIA deadpan `:3` mouth
  head.pset(24, 20.4, pink);
  head.pset(22.8, 22.0, out);
  head.pset(24, 21.5, out);
  head.pset(25.2, 22.0, out);

  root.composite(head, 0, headBob);
};

/**
 * 3. Chó Liếc Mắt (`cho-liec-mat`)
 * Bombastic Side-Eye Dog: sleek white/cream meme dog with floppy tan ears,
 * iconic exaggerated sideways-glancing eyes locked hard right, and fiery
 * crimson/gold glint beams radiating right on action0/1.
 */
const drawChoLiecMat: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const fur = '#f8fafc';
  const furHi = '#ffffff';
  const furMid = '#e2e8f0';
  const furSh = '#cbd5e1';
  const ear = '#d97706';
  const earHi = '#f59e0b';
  const earSh = '#92400e';
  const eyeDark = '#0f172a';
  const crimson = '#ef4444';
  const crimsonDeep = '#dc2626';
  const gold = '#fde047';
  const goldDeep = '#facc15';

  const bodyBob = f.isAction ? 0 : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? 0 : -1) : f.bobY;
  const headShiftX = f.isAction ? -1 : 0;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Tail peeking cleanly on left
  const tail = new PixelBuffer();
  const tailWag = f.isAction ? (f.isAlt ? 1 : -1) : f.isAlt ? -1 : 0;
  tail.line(17, 35, 13, 31 + tailWag, furMid, 2);
  tail.addOutline(out);
  tail.pset(13, 31 + tailWag, furHi);
  root.composite(tail, 0, bodyBob);

  // Sleek white/cream meme dog body
  const body = new PixelBuffer();
  body.ellipse(19.5, 39.2 + stepL, 2.5, 1.4, fur);
  body.ellipse(28.5, 39.2 + stepR, 2.5, 1.4, furSh);
  body.pset(19, 38.5 + stepL, furHi);

  body.ellipse(24, 32.0, 6.8, 6.8, fur);
  body.ellipse(21.5, 29.5, 3.8, 3.6, furHi);
  body.ellipse(27.5, 33.8, 3.8, 3.6, furSh);
  body.ellipse(24.5, 31.5, 3.6, 4.2, furMid);

  // Neat forelegs / arms at flanks
  const armSwing = f.isWalk ? f.stepShift : 0;
  body.ellipse(16.6, 31.2 + armSwing, 1.9, 3.2, fur);
  body.ellipse(31.4, 31.2 - armSwing, 1.9, 3.2, furSh);

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Sleek head with floppy tan ears & iconic Bombastic Side-Eye
  const head = new PixelBuffer();
  const earFlop = f.isWalk ? (f.isAlt ? 1 : -1) : 0;

  // Rounded dog cranium + sleek protruding snout
  head.ellipse(23.5, 16.5, 7.6, 6.2, fur);
  head.ellipse(26.5, 19.2, 5.2, 3.2, fur);

  // Floppy tan ears (`#d97706`) framing head
  head.ellipse(15.2, 17.5 + earFlop, 2.4, 4.8, ear);
  head.ellipse(31.8, 17.5 - earFlop, 2.2, 4.6, ear);

  head.addOutline(out);

  // 3-tier shading on head & tan ears
  head.ellipse(21.5, 13.8, 4.4, 2.6, furHi);
  head.ellipse(23.5, 21.5, 4.0, 1.6, furSh);
  head.ellipse(14.8, 15.8 + earFlop, 1.2, 2.4, earHi);
  head.ellipse(15.6, 20.0 + earFlop, 1.2, 1.8, earSh);
  head.ellipse(31.4, 15.8 - earFlop, 1.1, 2.2, earHi);
  head.ellipse(32.2, 19.8 - earFlop, 1.1, 1.8, earSh);

  // Iconic exaggerated sideways-glancing eyes (white sclera LEFT, sharp dark iris RIGHT)
  for (const ex of [20.5, 27.0]) {
    // Crisp eye outline & white sclera stretching leftward
    head.rect(ex - 3, 15, 5, 3, furHi);
    head.line(ex - 3, 14, ex + 1, 14, eyeDark, 1);
    head.line(ex - 3, 18, ex + 1, 18, eyeDark, 1);
    head.pset(ex - 4, 16, eyeDark);
    head.pset(ex + 2, 16, eyeDark);

    // Sharp dark iris locked HARD RIGHT!
    head.rect(ex, 15, 2, 3, eyeDark);
    head.pset(ex, 15, furHi); // tiny glint on inner edge of dark iris

    // Judgemental angled eyebrow locked low over the right-side iris
    const browDrop = f.isAction ? 1 : 0;
    head.line(ex - 2, 13 + browDrop, ex + 2, 14 + browDrop, eyeDark, 1);
  }

  // Sleek dark dog nose & flat deadpan suspicious smirk
  head.ellipse(28.0, 19.2, 1.5, 1.0, eyeDark);
  head.pset(27.5, 18.7, furSh);
  head.line(23.5, 21.4, 28.0, 21.0, eyeDark, 1);

  root.composite(head, headShiftX, headBob);

  // Action0/1: Fiery crimson & gold glint beams radiating right!
  if (f.isAction) {
    const pulse = f.isAlt ? 2 : 0;
    // Sharp horizontal & diagonal laser-glint beams shooting right from eye level
    root.line(33, 16, 45 - pulse, 16, gold, 1);
    root.line(34, 15, 43 - pulse, 15, crimson, 1);
    root.line(34, 17, 43 - pulse, 17, crimson, 1);

    root.line(34, 13, 44, 9 + pulse, crimsonDeep, 1);
    root.line(34, 14, 42, 11 + pulse, goldDeep, 1);
    root.line(34, 19, 44, 23 - pulse, crimsonDeep, 1);
    root.line(34, 18, 42, 21 - pulse, goldDeep, 1);

    // Razor-sharp 4-point glint star right beside the side-eye
    root.stamp(32, 13, SPARKLE_4PT, { W: furHi, Y: gold });
    root.pset(45 - pulse, 16, furHi);
  }
};

/**
 * 4. Kỳ Nhông Hồng (`ky-giong-hong`)
 * Pink Axolotl: bright sakura-pink rounded chibi axolotl with 3 prominent hot-pink
 * feathery frill gills on EACH side, sweet derpy dot eyes + wide smiling mouth,
 * swishing pink finned tail & blowing cyan-pink water bubbles on action0/1.
 */
const drawKyGiongHong: CharacterRenderer = (root, f) => {
  const out = '#500724';
  const pink = '#f9a8d4';
  const pinkHi = '#fbcfe8';
  const pinkSh = '#f472b6';
  const gill = '#ec4899';
  const gillDeep = '#be185d';
  const eye = '#0f172a';
  const bubCyan = '#38bdf8';
  const bubHi = '#bae6fd';
  const white = '#ffffff';

  const bodyBob = f.isAction ? (f.isAlt ? -1 : 1) : f.bobY;
  const headBob = f.isAction ? (f.isAlt ? -1 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Cute swishing pink finned tail curling out to left flank
  const tail = new PixelBuffer();
  const tailSwish = f.isAction ? (f.isAlt ? -3 : 2) : f.isAlt ? -1 : 1;
  // Translucent dorsal tail fin edge
  tail.ellipse(12.0, 32.5 + tailSwish * 0.6, 4.4, 2.8, gill);
  // Solid pink tail core
  tail.ellipse(13.5, 33.5 + tailSwish * 0.5, 4.2, 2.0, pink);
  tail.ellipse(10.5, 32.0 + tailSwish * 0.8, 2.6, 1.5, pink);
  tail.addOutline(out);
  tail.pset(10, 31 + tailSwish * 0.8, pinkHi);
  tail.pset(13, 33 + tailSwish * 0.5, pinkHi);
  root.composite(tail, 0, bodyBob);

  // Plump chibi sakura-pink axolotl body + stubby webbed feet at feetRow ~40
  const body = new PixelBuffer();
  body.ellipse(19.5, 39.2 + stepL, 2.6, 1.4, pink);
  body.ellipse(28.5, 39.2 + stepR, 2.6, 1.4, pinkSh);

  body.ellipse(24, 32.0, 7.4, 6.2, pink);
  body.ellipse(21.5, 29.8, 4.0, 3.2, pinkHi);
  body.ellipse(27.5, 34.2, 4.0, 3.0, pinkSh);
  // Soft pale sakura tummy patch
  body.ellipse(24, 32.8, 4.2, 3.8, pinkHi);

  // Cute stubby arms waving gently
  const armSwing = f.isAction ? (f.isAlt ? -2 : 1) : f.isWalk ? f.stepShift : 0;
  body.ellipse(16.2, 31.0 + armSwing, 2.2, 2.0, pink);
  body.ellipse(31.8, 31.0 - armSwing, 2.2, 2.0, pinkSh);

  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Rounded chibi axolotl head + 3 prominent hot-pink feathery frill gills per side!
  const head = new PixelBuffer();
  const gillFlutter = f.isAlt ? -1 : 0;

  // 3 prominent feathery frill gill stalks on LEFT side (`#ec4899` / `#be185d`)
  head.line(16, 15, 10, 11 + gillFlutter, gill, 2);
  head.circle(10, 11 + gillFlutter, 1.4, gillDeep);
  head.line(15, 18, 8, 17 + gillFlutter, gill, 2);
  head.circle(8, 17 + gillFlutter, 1.4, gillDeep);
  head.line(16, 21, 10, 22 + gillFlutter, gill, 2);
  head.circle(10, 22 + gillFlutter, 1.4, gillDeep);

  // 3 prominent feathery frill gill stalks on RIGHT side (`#ec4899` / `#be185d`)
  head.line(32, 15, 38, 11 - gillFlutter, gill, 2);
  head.circle(38, 11 - gillFlutter, 1.4, gillDeep);
  head.line(33, 18, 40, 17 - gillFlutter, gill, 2);
  head.circle(40, 17 - gillFlutter, 1.4, gillDeep);
  head.line(32, 21, 38, 22 - gillFlutter, gill, 2);
  head.circle(38, 22 - gillFlutter, 1.4, gillDeep);

  // Wide rounded sakura-pink chibi axolotl head (`headTopRow ~9`)
  head.ellipse(24, 18.2, 8.8, 6.2, pink);

  head.addOutline(out);

  // 3-tier shading + gill feather highlights
  head.ellipse(21.5, 14.8, 5.0, 2.6, pinkHi);
  head.ellipse(28.2, 21.0, 4.4, 2.6, pinkSh);
  head.pset(10, 11 + gillFlutter, pinkSh);
  head.pset(8, 17 + gillFlutter, pinkSh);
  head.pset(10, 22 + gillFlutter, pinkSh);
  head.pset(38, 11 - gillFlutter, pinkSh);
  head.pset(40, 17 - gillFlutter, pinkSh);
  head.pset(38, 22 - gillFlutter, pinkSh);

  // Rosy blushes
  head.ellipse(17.5, 20.5, 1.6, 1.0, gill);
  head.ellipse(30.5, 20.5, 1.6, 1.0, gill);

  // Sweet derpy wide-set dot eyes (`#0f172a` + white dot)
  for (const ex of [19.2, 28.8]) {
    head.circle(ex, 17.8, 1.4, eye);
    head.pset(Math.round(ex) - 1, 17, white);
  }

  // Wide sweet smiling axolotl mouth (puckered cute `"o"` blowing bubbles on action0/1!)
  if (f.isAction) {
    head.circle(26.0, 21.0, 1.4, gillDeep);
    head.pset(26, 21, pinkSh);
  } else {
    head.line(21, 20.5, 27, 20.5, out, 1);
    head.pset(20, 20, out);
    head.pset(28, 20, out);
    head.ellipse(24, 21.2, 1.8, 0.7, gill);
  }

  root.composite(head, 0, headBob);

  // Action0/1: Shimmering cyan-pink water bubbles floating up & right!
  if (f.isAction) {
    const bShift = f.isAlt ? -2 : 0;
    const bubbles: ReadonlyArray<readonly [number, number, number, string]> = [
      [33, 19 + bShift, 1.5, bubCyan],
      [37, 14 - bShift, 2.2, pink],
      [41, 9 + bShift, 2.6, bubCyan],
      [34, 7 - bShift, 1.5, pinkHi],
    ];
    for (const [bx, by, br, rimCol] of bubbles) {
      root.circle(bx, by, br, rimCol);
      root.circle(bx, by, Math.max(0.6, br - 0.8), bubHi);
      root.pset(Math.round(bx - br * 0.4), Math.round(by - br * 0.4), white);
    }
  }
};

/**
 * 5. Ngỗng Troll (`ngong-troll`)
 * Untitled Goose: long-necked pure white goose with orange beak & webbed feet,
 * cute red neck ribbon, and a gleaming golden brass bell dangling from its beak;
 * lunges forward honking with bell swinging & gold/red HONK shock sparks on action0/1.
 */
const drawNgongTroll: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const white = '#ffffff';
  const whiteMid = '#e2e8f0';
  const whiteSh = '#cbd5e1';
  const orange = '#f97316';
  const orangeHi = '#fb923c';
  const orangeSh = '#c2410c';
  const red = '#ef4444';
  const redHi = '#fca5a5';
  const redSh = '#b91c1c';
  const bell = '#fbbf24';
  const bellHi = '#fde047';
  const bellSh = '#b45309';
  const eye = '#0f172a';

  const bodyBob = f.isAction ? (f.isAlt ? 0 : 1) : f.bobY;
  const lungeX = f.isAction ? 3 : 0;
  const lungeY = f.isAction ? (f.isAlt ? 1 : 0) : f.bobY;
  const stepL = f.isWalk && !f.isAlt ? -1 : 0;
  const stepR = f.isWalk && f.isAlt ? -1 : 0;

  // Goose body, folded wing, upturned tail & orange webbed feet grounded at feetRow ~40
  const body = new PixelBuffer();

  // Orange goose legs & webbed feet at feetRow ~40
  body.line(19, 34, 19, 39 + stepL, orange, 2);
  body.ellipse(20.0, 39.6 + stepL, 2.8, 1.2, orange);
  body.line(25, 34, 25, 39 + stepR, orangeSh, 2);
  body.ellipse(26.0, 39.6 + stepR, 2.8, 1.2, orange);

  // Sleek plump horizontal goose body + upturned tail feathers
  body.tri(10, 27, 15, 29, 14, 33, white);
  body.ellipse(21.0, 31.2, 8.2, 5.2, white);

  // Raised flapping wing on action0/1, cozy folded wing on idle/walk
  if (f.isAction) {
    const wingLift = f.isAlt ? -2 : 0;
    body.ellipse(19.0, 26.5 + wingLift, 5.2, 3.0, white);
  }

  body.addOutline(out);

  // 3-tier shading on goose body & orange feet
  body.ellipse(22.0, 33.8, 6.2, 2.2, whiteMid);
  body.ellipse(24.0, 34.8, 4.2, 1.2, whiteSh);
  body.ellipse(20.5, 30.8, 5.2, 2.8, white);
  body.line(17, 32, 24, 32, whiteSh, 1);
  body.pset(20, 39 + stepL, orangeHi);
  body.pset(26, 39 + stepR, orangeHi);

  root.composite(body, 0, bodyBob);

  // Long white goose neck, red ribbon, head, orange beak & gleaming golden brass bell
  const head = new PixelBuffer();

  // Long graceful S-curved neck (tilts forward on action lunge!)
  head.line(25, 29, 26 + lungeX * 0.5, 21, white, 4);
  head.line(26 + lungeX * 0.5, 21, 26 + lungeX, 12 + lungeY, white, 4);

  // Sleek white goose head (`headTopRow ~5`)
  const hx = 26.5 + lungeX;
  const hy = 10.5 + lungeY;
  head.ellipse(hx, hy, 4.4, 3.6, white);

  // Prominent orange goose beak
  if (f.isAction) {
    // Wide-open honking upper & lower orange mandibles!
    head.tri(hx + 3, hy - 1.5, hx + 10, hy - 3, hx + 4, hy + 0.5, orange);
    head.tri(hx + 3, hy + 0.5, hx + 9.5, hy + 3, hx + 4, hy + 2.2, orange);
  } else {
    head.tri(hx + 3, hy - 1.5, hx + 9.5, hy + 0.2, hx + 3, hy + 1.8, orange);
  }

  // Cute red neck ribbon (`#ef4444`) wrapped around neck + trailing bow tails
  const rx = Math.round(25.5 + lungeX * 0.6);
  const ry = Math.round(21 + lungeY * 0.5);
  head.rect(rx - 2, ry, 5, 2, red);
  head.tri(rx - 2, ry + 1, rx - 5, ry - 1, rx - 5, ry + 3, red);

  // Gleaming golden brass bell dangling from the beak!
  const bellSwing = f.isAction ? (f.isAlt ? 2 : -1) : f.isAlt ? 1 : 0;
  const bx = Math.round(hx + 8 + bellSwing);
  const by = Math.round(hy + (f.isAction ? 5 : 3));
  head.line(hx + 7, hy + 1, bx, by, bellSh, 1);
  head.tri(bx, by, bx - 3, by + 5, bx + 3, by + 5, bell);
  head.rect(bx - 3, by + 4, 7, 2, bell);
  head.pset(bx, by + 6, bellSh); // bell clapper

  head.addOutline(out);

  // Shading details on neck, beak, ribbon & golden bell
  head.line(27 + lungeX * 0.5, 20, 27 + lungeX, 14 + lungeY, whiteMid, 1);
  head.pset(hx + 5, hy - 1, orangeHi);
  head.pset(hx + 6, hy + 1, orangeSh);
  // Mischievous smug goose eye
  head.pset(hx + 1, hy - 1, eye);
  head.pset(hx + 2, hy - 1, eye);
  head.pset(hx, hy - 2, out); // tiny angry brow pixel

  // Ribbon shading & bow knot highlight
  head.pset(rx, ry, redHi);
  head.pset(rx - 4, ry + 2, redSh);

  // Gleaming golden brass bell highlights (`#fde047` + `#ffffff`)
  head.line(bx - 1, by + 1, bx - 2, by + 4, bellHi, 1);
  head.pset(bx - 1, by + 2, white);
  head.line(bx + 1, by + 2, bx + 2, by + 4, bellSh, 1);

  root.composite(head, 0, 0);

  // Action0/1: Gold & red HONK shock sparks erupting from open beak!
  if (f.isAction) {
    const sx = f.isAlt ? 1 : 0;
    // Radial HONK shockwave rays
    root.line(39, 7, 44 + sx, 4, bellHi, 1);
    root.line(40, 10, 46 - sx, 10, red, 1);
    root.line(39, 13, 44 + sx, 16, bell, 1);
    // Crisp spark glints
    root.pset(45 + sx, 4, white);
    root.pset(46 - sx, 10, bellHi);
    root.pset(44 + sx, 16, redHi);
    root.stamp(41, f.isAlt ? 1 : 2, SPARKLE_4PT, { W: white, Y: bellHi });
  }
};

export const CHARACTER_RENDERERS_BATCH_6: Record<Batch6CharacterId, CharacterRenderer> = {
  'meo-khoc-like': drawMeoKhocLike,
  'meo-xoay-uiia': drawMeoXoayUiia,
  'cho-liec-mat': drawChoLiecMat,
  'ky-giong-hong': drawKyGiongHong,
  'ngong-troll': drawNgongTroll,
};
