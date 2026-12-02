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
 * HD 64x64: Kermit Sipping Tea (`ech-uong-tra`)
 * Matched to real photo: lime-green felt frog in crisp left 3/4 profile with pointed
 * olive-lime 5-tip collar ruff, white top-bulge eyeballs with horizontal Kermit bar-pupils,
 * long bendy green arm raising a glass tea mug glowing amber-red with yellow Lipton tag!
 */
const drawEchUongTraHd: CharacterRenderer = (root, f) => {
  const out = '#14330c';
  const green = '#65a332';
  const greenHi = '#84c245';
  const greenSh = '#44781f';
  const ruff = '#98b449';
  const bob = f.bobY;

  const frog = clearLayer(layerA);
  // Seated lime-green torso & legs
  frog.ellipse(35, 44 + bob, 12.5, 11.5, green);
  frog.ellipse(34, 42 + bob, 9.5, 8.5, greenHi);
  frog.ellipse(27 + f.stepShift, 55 + bob, 4.5, 2.5, green);
  frog.ellipse(42 - f.stepShift, 55 + bob, 4.5, 2.5, green);

  // Iconic Kermit head facing cleanly LEFT + twin top dome eye sockets
  frog.ellipse(36, 25 + bob, 10.5, 9.5, green);
  frog.tri(19, 21 + bob, 33, 16 + bob, 31, 29 + bob, greenHi);
  frog.circle(32, 16 + bob, 4.2, '#ffffff');
  frog.circle(39, 16 + bob, 4.2, '#ffffff');

  // Long thin green right arm reaching down-left then straight up to lift teacup!
  const cupLift = f.isAction ? -2 : 0;
  frog.line(30, 41 + bob, 19, 43 + bob, green, 4);
  frog.line(19, 43 + bob, 16, 30 + bob + cupLift, green, 4);

  frog.addOutline(out);

  // Signature pointed 5-tip olive-lime Kermit collar ruff across chest
  frog.tri(25, 34 + bob, 31, 34 + bob, 27, 42 + bob, ruff);
  frog.tri(30, 34 + bob, 36, 34 + bob, 33, 44 + bob, ruff);
  frog.tri(35, 34 + bob, 41, 34 + bob, 39, 43 + bob, ruff);
  frog.tri(40, 34 + bob, 46, 34 + bob, 45, 41 + bob, ruff);
  frog.line(25, 34 + bob, 45, 34 + bob, greenSh, 1);

  // Horizontal black Kermit bar-pupils (dot + tiny cross-tick inside huge white eyeballs)
  frog.rect(31, 15 + bob, 3, 2, '#09090b');
  frog.pset(32, 14 + bob, '#09090b');
  frog.rect(38, 15 + bob, 3, 2, '#09090b');
  frog.pset(39, 14 + bob, '#09090b');

  // Calm smug closed frog smile angling down-right from left snout tip
  frog.line(20, 21 + bob, 33, 26 + bob, '#1e3f0f', 1);

  // Glowing clear glass mug filled with amber-red black tea + yellow Lipton tea bag tag
  const cup = clearLayer(layerB);
  const cx = f.isAction ? 18 : 15;
  const cy = (f.isAction ? 21 : 23) + bob + cupLift;
  cup.ellipse(cx, cy, 6.2, 6.5, '#fed7aa');
  cup.ellipse(cx, cy + 1, 5.5, 5.2, '#c2410c');
  cup.ellipse(cx - 2, cy + 1, 2.2, 2.2, '#fb923c');
  cup.addOutline('#451a03');
  // Rim highlight & signature bright yellow/red Lipton label dangling on mug front
  cup.line(cx - 5, cy - 4, cx + 5, cy - 4, '#ffffff', 1);
  cup.rect(cx - 1, cy - 2, 4, 4, '#facc15');
  cup.line(cx, cy - 1, cx + 2, cy - 1, '#dc2626', 1);

  root.composite(frog, 0, 0);
  root.composite(cup, 0, 0);

  if (f.isAction) {
    root.pset(13, 13 + (f.isAlt ? -1 : 0), '#e2e8f0');
    root.pset(17, 11 + (f.isAlt ? 0 : -1), '#f8fafc');
    root.stamp(49, 11 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#a3e635', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Pingu "Noot Noot" (`chim-noot-noot`)
 * Matched to real Pingu claymation frame: matte charcoal clay penguin head & body,
 * crisp white belly bordered by warm gold-yellow band, startled white-ringed eyes,
 * stubby orange webbed feet, and red clay beak flaring into wide NOOT trumpet on action!
 */
const drawChimNootNootHd: CharacterRenderer = (root, f) => {
  const out = '#09090b';
  const black = '#212228';
  const hi = '#383a44';
  const cream = '#f8fafc';
  const beak = '#dc2626';
  const beakHi = '#ef4444';
  const beakInner = '#7f1d1d';
  const foot = '#f59e0b';
  const bob = f.bobY;

  const pingu = clearLayer(layerA);
  // Orange clay flipper feet planted neatly at bottom
  pingu.ellipse(24 + f.stepShift, 55 + bob, 5.5, 2.5, foot);
  pingu.ellipse(40 - f.stepShift, 55 + bob, 5.5, 2.5, foot);

  // Matte black clay penguin body + wide resting/raised flippers
  const flap = f.isAction ? -5 : 0;
  pingu.ellipse(32, 42 + bob, 14.5, 13.0, black);
  pingu.line(19, 36 + bob, 13, 44 + bob + flap, black, 5);
  pingu.line(45, 36 + bob, 51, 44 + bob + flap, black, 5);

  // Spherical wide clay head
  pingu.ellipse(32, 21 + bob, 12.2, 11.2, black);
  pingu.ellipse(33, 17 + bob, 9.0, 6.0, hi);

  pingu.addOutline(out);

  // Crisp white belly patch with subtle Pingu-yellow side rim matching frame
  pingu.ellipse(32, 43 + bob, 9.5, 10.0, cream);
  pingu.line(23, 36 + bob, 23, 50 + bob, '#eab308', 1);
  pingu.line(41, 36 + bob, 41, 50 + bob, '#eab308', 1);

  // Bug-eyed round white sclera rings + pitch black pupils
  pingu.circle(26, 19 + bob, 3.2, cream);
  pingu.circle(38, 19 + bob, 3.2, cream);
  pingu.circle(26, 19 + bob, 1.8, out);
  pingu.circle(38, 19 + bob, 1.8, out);
  pingu.pset(25, 18 + bob, '#ffffff');
  pingu.pset(37, 18 + bob, '#ffffff');

  root.composite(pingu, 0, 0);

  // Clay red beak (compact oval in IDLE -> huge flared trumpet megaphone in NOOT ACTION!)
  const horn = clearLayer(layerB);
  if (f.isAction) {
    horn.line(31, 24 + bob, 23, 29 + bob, beak, 6);
    horn.ellipse(20, 30 + bob, 4.8, 5.8, beakHi);
    horn.addOutline(out);
    horn.ellipse(19, 30 + bob, 3.0, 4.0, beakInner);
    root.composite(horn, 0, 0);

    // Sonic NOOT honk waves blasting leftward
    root.line(8, 25 + bob, 13, 27 + bob, '#facc15', 2);
    root.line(6, 31 + bob, 12, 31 + bob, '#38bdf8', 2);
    root.line(8, 37 + bob, 13, 35 + bob, '#facc15', 2);
  } else {
    horn.ellipse(31, 25 + bob, 5.0, 3.5, beak);
    horn.ellipse(30, 24 + bob, 3.5, 2.0, beakHi);
    horn.addOutline(out);
    root.composite(horn, 0, 0);
  }
};

/**
 * HD 64x64: Sad Hamster (`chuot-hamster-khoc`)
 * Matched to real viral hamster photo: fluffy taupe-grey & creamy-white Syrian/dwarf
 * hamster sitting tiny and vulnerable, folded stubby rounded ears, HUGE pitch-black
 * watery teardrop eyes with sparkling white highlights, pink tucked paws & cyan tears!
 */
const drawChuotHamsterKhocHd: CharacterRenderer = (root, f) => {
  const out = '#29221f';
  const fur = '#918378';
  const furHi = '#b3a69b';
  const cream = '#f5f1ec';
  const pawPink = '#f4b6c2';
  const bob = f.bobY;

  const ham = clearLayer(layerA);
  // Tiny pear-shaped fuzzy torso & little hind toes
  ham.ellipse(32, 45 + bob, 13.5, 10.5, fur);
  ham.ellipse(32, 45 + bob, 9.5, 9.0, cream);
  ham.ellipse(24 + f.stepShift, 55 + bob, 3.5, 2.0, pawPink);
  ham.ellipse(40 - f.stepShift, 55 + bob, 3.5, 2.0, pawPink);

  // Small floppy-rounded ears & extra-wide puffy cheeks
  ham.circle(19, 17 + bob, 4.2, fur);
  ham.circle(45, 17 + bob, 4.2, fur);
  ham.ellipse(32, 26 + bob, 14.5, 11.2, fur);
  ham.ellipse(32, 22 + bob, 11.0, 7.5, furHi);
  ham.ellipse(32, 30 + bob, 12.0, 6.2, cream);

  ham.addOutline(out);

  // Fluffy inner ears + creamy white muzzle bridge
  ham.circle(19, 17 + bob, 2.2, pawPink);
  ham.circle(45, 17 + bob, 2.2, pawPink);
  ham.ellipse(32, 28 + bob, 5.2, 4.5, cream);

  // MASSIVE glossy black puppy-dog eyes with twin watery catchlights (signature sad hamster!)
  ham.circle(25, 24 + bob, 3.8, '#09090b');
  ham.circle(39, 24 + bob, 3.8, '#09090b');
  ham.pset(24, 22 + bob, '#ffffff');
  ham.pset(23, 23 + bob, '#ffffff');
  ham.pset(38, 22 + bob, '#ffffff');
  ham.pset(37, 23 + bob, '#ffffff');
  ham.pset(26, 26 + bob, '#bae6fd');
  ham.pset(40, 26 + bob, '#bae6fd');

  // Tiny soft pink nose + pathetic little frown
  ham.ellipse(32, 28 + bob, 2.0, 1.5, '#d9778b');
  ham.line(30, 31 + bob, 32, 30 + bob, '#574c47', 1);
  ham.line(32, 30 + bob, 34, 31 + bob, '#574c47', 1);

  // Tiny shy pink front paws clasped anxiously together in front of belly
  ham.ellipse(27, 42 + bob, 2.6, 2.2, pawPink);
  ham.ellipse(37, 42 + bob, 2.6, 2.2, pawPink);
  ham.line(29, 42 + bob, 35, 42 + bob, '#be185d', 1);

  // Optional cute girly pink hair bow on head on action + shimmering teardrops!
  if (f.isAction) {
    ham.line(23, 28 + bob, 23, 35 + bob, '#38bdf8', 2);
    ham.line(41, 28 + bob, 41, 35 + bob, '#38bdf8', 2);
    ham.tri(40, 13 + bob, 46, 10 + bob, 46, 16 + bob, '#ec4899');
    ham.tri(52, 13 + bob, 46, 10 + bob, 46, 16 + bob, '#f472b6');
    ham.circle(46, 13 + bob, 1.6, '#be185d');
  }

  root.composite(ham, 0, 0);

  if (f.isAction) {
    root.stamp(8, 15 + (f.isAlt ? -2 : 0), MUSIC_NOTE_DOUBLE, { K: out, C: '#f472b6' });
  }
};

/**
 * HD 64x64: Moo Deng Baby Pygmy Hippo (`ha-ma-moo-deng`)
 * Matched to real Khao Kheow zoo photo: wet glistening charcoal-chocolate upper hide with
 * bright specular water shine fading into rosy salmon-pink cheeks/throat, tiny side ears,
 * bulbous nostrils, stubby shiny grey legs, and iconic wide open rosy-pink chomp in action!
 */
const drawHaMaMooDengHd: CharacterRenderer = (root, f) => {
  const out = '#1c1514';
  const dark = '#3e3230';
  const mid = '#614a44';
  const rosy = '#c97b6d';
  const rosyHi = '#e5988a';
  const bob = f.bobY;

  const hippo = clearLayer(layerA);
  // Plump rounded shiny potato body & stubby wet grey-brown hippo legs
  hippo.ellipse(32, 41 + bob, 15.5, 11.5, dark);
  hippo.ellipse(32, 34 + bob, 12.5, 6.0, mid);
  hippo.rect(20 + f.stepShift, 48 + bob, 5, 8, dark);
  hippo.rect(28, 49 + bob, 5, 7, mid);
  hippo.rect(39 - f.stepShift, 48 + bob, 5, 8, dark);

  // Rounded chubby pygmy hippo head & puffy snout
  hippo.ellipse(32, 23 + bob, 12.0, 9.8, dark);
  hippo.ellipse(32, 28 + bob, 13.5, 7.2, rosy);
  // Tiny cute rounded pygmy hippo ears sticking slightly sideways like photo
  hippo.ellipse(19, 17 + bob, 3.0, 2.2, dark);
  hippo.ellipse(45, 17 + bob, 3.0, 2.2, dark);

  hippo.addOutline(out);

  // Signature Moo Deng rosy salmon cheek/throat sheen + wet white specular gloss highlights
  hippo.ellipse(26, 29 + bob, 5.5, 4.0, rosyHi);
  hippo.ellipse(38, 29 + bob, 5.5, 4.0, rosyHi);
  hippo.ellipse(32, 42 + bob, 7.5, 4.0, rosy);
  // Wet glossy water shine streaks on top forehead & outer shoulder shoulders cleanly clear of mouth
  hippo.line(25, 17 + bob, 33, 16 + bob, '#d6d3d1', 1);
  hippo.ellipse(21, 38 + bob, 2.2, 1.2, '#a8a29e');
  hippo.ellipse(43, 38 + bob, 2.2, 1.2, '#a8a29e');

  // Shiny dark bead eyes & twin cute hippo nostrils
  hippo.circle(25, 21 + bob, 2.0, '#09090b');
  hippo.circle(39, 21 + bob, 2.0, '#09090b');
  hippo.pset(24, 20 + bob, '#ffffff');
  hippo.pset(38, 20 + bob, '#ffffff');
  hippo.pset(29, 27 + bob, '#451a03');
  hippo.pset(35, 27 + bob, '#451a03');

  if (f.isAction) {
    // Iconic spicy MOO DENG wide chomping mouth with tiny stubby hippo teeth!
    hippo.ellipse(32, 31 + bob, 7.0, 4.2, '#7f1d1d');
    hippo.ellipse(32, 32 + bob, 4.5, 2.2, '#fb7185');
    hippo.pset(27, 29 + bob, '#ffffff');
    hippo.pset(37, 29 + bob, '#ffffff');
    hippo.pset(28, 34 + bob, '#ffffff');
    hippo.pset(36, 34 + bob, '#ffffff');
  } else {
    hippo.line(28, 31 + bob, 36, 31 + bob, '#572820', 1);
  }

  root.composite(hippo, 0, 0);

  if (f.isAction) {
    // Splashing water droplets
    root.pset(13, 25 + (f.isAlt ? 2 : 0), '#38bdf8');
    root.pset(51, 24 + (f.isAlt ? 0 : 2), '#7dd3fc');
    root.stamp(49, 10, SPARKLE_4PT, { A: '#38bdf8', B: '#ffffff' });
  }
};

/**
 * HD 64x64: Pedro Raccoon (`gau-meo-pedro`)
 * Matched directly to the viral circular vignette Pedro meme: wide baby raccoon head
 * with pitch-black eye-mask bands, fluffy white-grey cheek fur, small black snout nose,
 * tiny grey five-fingered paw waving playfully, surrounded by circular disco ring on action!
 */
const drawGauMeoPedroHd: CharacterRenderer = (root, f) => {
  const out = '#18181b';
  const fur = '#78716c';
  const furHi = '#a8a29e';
  const mask = '#18181b';
  const white = '#f5f5f4';
  const bob = f.bobY;
  const rock = f.isAction ? (f.isAlt ? -3 : 3) : 0;

  if (f.isAction) {
    // Iconic circular porthole/disco backdrop ring behind dancing Pedro!
    root.circle(32, 32, 27, '#0ea5e9');
    root.circle(32, 32, 24, '#fef3c7');
  }

  const pedro = clearLayer(layerA);
  // Chubby round raccoon torso & striped paws
  pedro.ellipse(32 - rock, 45 + bob, 13.5, 10.5, fur);
  pedro.ellipse(32 - rock, 45 + bob, 8.0, 7.5, '#57534e');
  pedro.ellipse(23 + f.stepShift, 54 + bob, 4.0, 2.5, mask);
  pedro.ellipse(41 - f.stepShift, 54 + bob, 4.0, 2.5, mask);

  // Cute waving baby raccoon paw raised cleanly like the iconic PNG!
  const pawLift = f.isAction && f.isAlt ? -3 : 0;
  pedro.line(21, 41 + bob, 14, 34 + bob + pawLift, mask, 4);
  pedro.circle(13, 33 + bob + pawLift, 3.0, mask);
  pedro.line(43, 41 + bob, 50, 34 + bob - pawLift, mask, 4);
  pedro.circle(51, 33 + bob - pawLift, 3.0, mask);

  // Fluffy rounded ears + wide circular baby raccoon face
  pedro.circle(20 + rock, 16 + bob, 4.8, fur);
  pedro.circle(44 + rock, 16 + bob, 4.8, fur);
  pedro.ellipse(32 + rock, 26 + bob, 14.5, 11.2, fur);
  pedro.ellipse(32 + rock, 28 + bob, 12.8, 7.5, white);

  pedro.addOutline(out);

  // Inner pale ears + grey forehead stripe + iconic wide black raccoon mask
  pedro.circle(20 + rock, 16 + bob, 2.5, '#e7e5e4');
  pedro.circle(44 + rock, 16 + bob, 2.5, '#e7e5e4');
  pedro.ellipse(26 + rock, 24 + bob, 4.8, 4.0, mask);
  pedro.ellipse(38 + rock, 24 + bob, 4.8, 4.0, mask);
  pedro.ellipse(32 + rock, 20 + bob, 3.2, 3.5, furHi);
  // Crisp white muzzle bridge separating eyes down to small black nose
  pedro.tri(32 + rock, 21 + bob, 27 + rock, 30 + bob, 37 + rock, 30 + bob, white);
  pedro.ellipse(32 + rock, 29 + bob, 2.4, 1.8, mask);
  pedro.pset(31 + rock, 28 + bob, '#57534e');

  // Glossy round black eyes inside the black mask with bright white catchlights
  pedro.circle(26 + rock, 24 + bob, 1.8, '#09090b');
  pedro.circle(38 + rock, 24 + bob, 1.8, '#09090b');
  pedro.pset(25 + rock, 23 + bob, '#ffffff');
  pedro.pset(37 + rock, 23 + bob, '#ffffff');
  pedro.pset(27 + rock, 25 + bob, '#bae6fd');
  pedro.pset(39 + rock, 25 + bob, '#bae6fd');

  // Little raccoon fingers on raised waving paw
  pedro.pset(11, 31 + bob + pawLift, furHi);
  pedro.pset(13, 30 + bob + pawLift, furHi);
  pedro.pset(15, 31 + bob + pawLift, furHi);

  root.composite(pedro, 0, 0);

  if (f.isAction) {
    root.stamp(8, 9 + (f.isAlt ? -2 : 0), MUSIC_NOTE_DOUBLE, { K: out, C: '#f43f5e' });
    root.stamp(49, 10 + (f.isAlt ? 0 : -2), MUSIC_NOTE_SINGLE, { K: out, C: '#22d3ee' });
  }
};

/**
 * HD 64x64: Untitled Goose (`ngong-troll`)
 * Matched to Untitled Goose Game / HONK meme: crisp clean pure-white S-curved goose body
 * & long slender neck, small dark bead eyes, vivid orange webbed feet + flat orange beak
 * holding stolen golden brass bell in IDLE, flaring open orange beak screaming HONK on action!
 */
const drawNgongTrollHd: CharacterRenderer = (root, f) => {
  const out = '#334155';
  const white = '#ffffff';
  const shade = '#dbe4ee';
  const orange = '#f97316';
  const orangeDk = '#c2410c';
  const gold = '#facc15';
  const bob = f.bobY;

  const goose = clearLayer(layerA);
  // Orange webbed feet
  goose.line(26, 49 + bob, 26 + f.stepShift, 55 + bob, orange, 2);
  goose.rect(23 + f.stepShift, 54 + bob, 7, 2, orange);
  goose.line(36, 49 + bob, 36 - f.stepShift, 55 + bob, orange, 2);
  goose.rect(34 - f.stepShift, 54 + bob, 7, 2, orange);

  // Sleek tilted pure-white goose oval body + crisp tail feather point on left
  goose.ellipse(27, 42 + bob, 13.5, 8.8, white);
  goose.tri(11, 37 + bob, 18, 36 + bob, 17, 44 + bob, white);

  // Flapping goose wing during HONK rampage
  if (f.isAction) {
    const wLift = f.isAlt ? -5 : -2;
    goose.ellipse(22, 34 + bob + wLift, 9.0, 4.5, shade);
  }

  // Graceful upright white neck + small rounded goose head facing right
  goose.line(35, 40 + bob, 35, 16 + bob, white, 7);
  goose.ellipse(36, 15 + bob, 6.2, 5.2, white);

  goose.addOutline(out);

  // Clean subtle flat-design neck shadow arc matching Untitled Goose art style
  goose.ellipse(26, 45 + bob, 10.0, 4.5, shade);

  // Small sharp black bead eye
  goose.circle(37, 14 + bob, 1.5, '#09090b');

  // Vibrant orange goose beak (idle carrying shiny brass bell -> roaring wide HONK beak!)
  const beakLayer = clearLayer(layerB);
  if (f.isAction) {
    beakLayer.tri(40, 13 + bob, 52, 9 + bob, 44, 17 + bob, orange);
    beakLayer.tri(40, 17 + bob, 52, 21 + bob, 44, 15 + bob, orange);
    beakLayer.tri(41, 14 + bob, 49, 15 + bob, 41, 17 + bob, orangeDk);
    beakLayer.addOutline(out);
    root.composite(goose, 0, 0);
    root.composite(beakLayer, 0, 0);

    // Classic Untitled Goose comic HONK sound lines!
    root.line(53, 11 + bob, 59, 8 + bob, '#ffffff', 2);
    root.line(54, 15 + bob, 60, 15 + bob, '#fde047', 2);
    root.line(53, 19 + bob, 59, 22 + bob, '#ffffff', 2);
  } else {
    beakLayer.ellipse(45, 15 + bob, 5.2, 2.4, orange);
    // Swinging stolen golden brass bell gripped in beak!
    beakLayer.line(48, 17 + bob, 48, 22 + bob, '#ca8a04', 1);
    beakLayer.ellipse(48, 25 + bob, 4.2, 4.5, gold);
    beakLayer.rect(43, 28 + bob, 10, 2, '#fde047');
    beakLayer.addOutline(out);
    beakLayer.pset(47, 23 + bob, '#ffffff');
    root.composite(goose, 0, 0);
    root.composite(beakLayer, 0, 0);
  }
};

/**
 * HD 64x64: Chill Capybara (`capybara-chill`)
 * Matched to real capybara photo + iconic Japanese onsen meme: calm boxy-snouted warm
 * brown capybara with half-closed zen squinted dark eyes, tiny rounded back ears, bright
 * orange yuzu fruit balanced cleanly on crown, soaking inside a steaming wooden onsen tub!
 */
const drawCapybaraChillHd: CharacterRenderer = (root, f) => {
  const out = '#2b1808';
  const fur = '#b0783c';
  const furHi = '#c99152';
  const furSh = '#825222';
  const wood = '#92400e';
  const woodHi = '#b45309';
  const woodDark = '#5c2808';
  const bob = f.bobY;

  const capy = clearLayer(layerA);
  // Wide wooden Japanese cedar onsen soaking tub at bottom
  capy.ellipse(32, 43, 21.0, 5.5, '#7dd3fc');
  capy.rect(12, 42, 40, 14, wood);
  capy.ellipse(32, 42, 20.5, 4.5, woodHi);
  capy.ellipse(32, 42, 17.5, 3.0, '#bae6fd');

  // Calm brown capybara shoulders sitting inside warm water
  capy.ellipse(32, 39 + bob, 12.5, 7.5, fur);
  // Iconic boxy oblong capybara head & squared dark snout facing slightly right
  capy.ellipse(27, 25 + bob, 8.8, 7.5, fur);
  capy.ellipse(37, 26 + bob, 8.5, 6.2, furHi);
  // Tiny rounded ears tucked cleanly near crown back
  capy.ellipse(22, 18 + bob, 2.5, 2.2, furSh);
  capy.ellipse(29, 17 + bob, 2.5, 2.2, fur);

  // Iconic bright orange YUZU fruit nestled flush atop capybara head!
  const yLift = f.isAction && f.isAlt ? -2 : 0;
  capy.circle(31, 15 + bob + yLift, 4.2, '#f97316');
  capy.circle(30, 14 + bob + yLift, 2.0, '#fb923c');
  capy.pset(32, 10 + bob + yLift, '#22c55e');
  capy.pset(33, 10 + bob + yLift, '#4ade80');

  capy.addOutline(out);

  // Onsen tub wooden slat planks & iron hoops
  capy.rect(12, 48, 40, 2, woodDark);
  capy.rect(12, 53, 40, 2, woodDark);
  for (let x = 18; x < 50; x += 7) {
    capy.line(x, 45, x, 56, woodDark, 1);
  }
  capy.line(15, 43, 49, 43, '#e0f2fe', 1);

  // Half-closed squinting ZEN eyes + dark squared nostril snout
  capy.line(25, 23 + bob, 29, 23 + bob, '#1c1208', 2);
  capy.line(35, 23 + bob, 39, 23 + bob, '#1c1208', 2);
  capy.ellipse(42, 26 + bob, 2.6, 2.0, furSh);
  capy.pset(41, 25 + bob, '#1c1208');
  capy.pset(43, 25 + bob, '#1c1208');
  capy.line(37, 30 + bob, 42, 29 + bob, furSh, 1);

  root.composite(capy, 0, 0);

  // Peaceful onsen steam curls
  const st = f.isAlt ? -1 : 1;
  root.line(14, 34 + st, 15, 29 + st, '#e2e8f0', 1);
  root.line(50, 33 - st, 51, 28 - st, '#f8fafc', 1);
  if (f.isAction) {
    root.stamp(9, 13 + (f.isAlt ? -2 : 0), SPARKLE_4PT, { A: '#facc15', B: '#ffffff' });
    root.stamp(49, 11 + (f.isAlt ? 0 : -2), SPARKLE_4PT, { A: '#fb923c', B: '#ffffff' });
  }
};

export const ANIMAL_MEME_HD_RENDERERS: Partial<Record<CharacterId, CharacterRenderer>> = {
  'ech-uong-tra': drawEchUongTraHd,
  'chim-noot-noot': drawChimNootNootHd,
  'chuot-hamster-khoc': drawChuotHamsterKhocHd,
  'ha-ma-moo-deng': drawHaMaMooDengHd,
  'gau-meo-pedro': drawGauMeoPedroHd,
  'ngong-troll': drawNgongTrollHd,
  'capybara-chill': drawCapybaraChillHd,
};
