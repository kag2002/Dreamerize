import { EMOTE_GRID, PixelBuffer, SPARKLE_4PT } from '../pixelBuffer';
import type { EmoteId } from '../../../../shared/types/multiplayer';

function renderBorzoiNose(step: number): PixelBuffer {
  const alt = step % 2 === 1;
  const stretch = alt ? 1 : 0;

  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const dog = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Silky golden-cream neck ruff on the lower left
  dog.rect(3, 15, 6, 6, '#e7d3b0');
  dog.rect(4, 15, 3, 5, '#fef3c7');
  dog.rect(7, 16, 2, 4, '#c29b61');
  dog.pset(3, 20, '#c29b61');
  dog.pset(8, 20, '#a17a43');

  // Rounded borzoi cranium on the left (3-tier warm cream fur)
  dog.rect(4, 6, 6, 10, '#f5e6c8');
  dog.rect(3, 8, 8, 7, '#f5e6c8');
  dog.rect(5, 6, 4, 2, '#fffbeb');
  dog.pset(6, 6, '#ffffff');
  dog.rect(4, 14, 6, 2, '#d6b88d');

  // Floppy silky tan ear tucked back on left cheek
  dog.rect(2, 9, 2, 7, '#d4a373');
  dog.pset(2, 9, '#e9c496');
  dog.rect(2, 14, 2, 2, '#a97142');
  dog.pset(3, 11, '#b5835a');

  // Hilariously long tapering snout stretching to the right edge (+1px on step 1)
  dog.rect(9, 10, 4, 5, '#f5e6c8');
  dog.rect(13, 11, 3, 4, '#f5e6c8');
  dog.rect(16, 11, 2 + stretch, 3, '#f5e6c8');
  dog.rect(18 + stretch, 12, 2, 2, '#fef3c7');

  // 3-tier shading along the endless snout bridge & underside
  dog.rect(10, 10, 3, 1, '#ffffff');
  dog.rect(13, 11, 5 + stretch, 1, '#fffbeb');
  dog.rect(10, 14, 6, 1, '#d6b88d');
  dog.rect(16, 13, 2 + stretch, 1, '#c29b61');
  dog.pset(12, 13, '#b08d57'); // subtle gentle smile crease

  // Glossy black nose button at the very tip
  const noseX = 19 + stretch;
  dog.rect(noseX, 11, 2, 2, '#1e293b');
  dog.pset(noseX, 11, '#475569');
  dog.pset(noseX + 1, 12, '#0f172a');

  // Big glistening borzoi puppy eyes
  dog.rect(5, 9, 2, 2, '#0f172a');
  dog.pset(5, 9, '#ffffff');
  dog.pset(6, 10, '#bae6fd');

  dog.rect(8, 9, 2, 3, '#0f172a');
  dog.pset(8, 9, '#ffffff');
  dog.pset(9, 11, '#7dd3fc');

  // Soft expressive brow tint
  dog.pset(5, 8, '#c29b61');
  dog.pset(8, 8, '#c29b61');

  dog.addOutline('#0f172a');
  buf.composite(dog, 0, 0);

  // Tiny pink/gold sparkles celebrating the snout stretch on step 1
  if (!alt) {
    buf.pset(16, 8, '#fde047');
    buf.pset(21, 9, '#f9a8d4');
  } else {
    buf.stamp(17, 5, SPARKLE_4PT, { W: '#ffffff', Y: '#f472b6' });
    buf.pset(22, 15, '#facc15');
    buf.pset(14, 8, '#fde047');
    buf.pset(12, 6, '#f9a8d4');
  }

  return buf;
}

function renderGrumpyNo(step: number): PixelBuffer {
  const alt = step % 2 === 1;
  const frownShift = alt ? 1 : 0;

  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const cat = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Seal-point dark cocoa ears
  cat.rect(4, 5, 3, 4, '#4a2c1d');
  cat.pset(5, 5, '#6b4423');
  cat.pset(5, 7, '#29150c');

  cat.rect(14, 5, 3, 4, '#4a2c1d');
  cat.pset(15, 5, '#6b4423');
  cat.pset(15, 7, '#29150c');

  // Round cream Siamese head with fluffy cheek tufts (3-tier cream shading)
  cat.rect(4, 8, 13, 12, '#f5ebe0');
  cat.rect(3, 10, 15, 8, '#f5ebe0');
  cat.rect(2, 13, 17, 3, '#ede0d4');
  // Top highlight & lower cheek shadow
  cat.rect(7, 8, 7, 2, '#ffffff');
  cat.rect(5, 19, 11, 1, '#d5bdaf');
  cat.rect(4, 18, 13, 1, '#e3d5ca');

  // Seal-point dark cocoa eye patches & grumpy brow mask
  cat.rect(4, 9, 5, 6, '#4a2c1d');
  cat.rect(12, 9, 5, 6, '#4a2c1d');
  cat.rect(9, 10, 3, 2, '#5c3a21');
  cat.pset(5, 9, '#6b4423');
  cat.pset(15, 9, '#6b4423');
  cat.pset(4, 14, '#29150c');
  cat.pset(16, 14, '#29150c');

  // Icy blue eyes under heavy slanted grumpy eyelids
  cat.rect(6, 11, 3, 3, '#38bdf8');
  cat.pset(6, 11, '#bae6fd');
  cat.pset(7, 12, '#0f172a');
  cat.pset(8, 13, '#0284c7');

  cat.rect(12, 11, 3, 3, '#38bdf8');
  cat.pset(14, 11, '#bae6fd');
  cat.pset(13, 12, '#0f172a');
  cat.pset(12, 13, '#0284c7');

  // Heavy angry slanted brow ridge (sloping inward)
  cat.pset(5, 10, '#29150c');
  cat.rect(6, 10, 2, 1, '#29150c');
  cat.pset(8, 11, '#29150c');
  cat.pset(12, 11, '#29150c');
  cat.rect(13, 10, 2, 1, '#29150c');
  cat.pset(16, 10, '#29150c');

  // Dark cocoa muzzle & tiny nose
  cat.rect(8, 14, 5, 2, '#d5bdaf');
  cat.rect(9, 14, 3, 1, '#4a2c1d');
  cat.pset(10, 14, '#29150c');

  // Iconic deep inverted-U grumpy frown (shakes & flashes red on step 1)
  const frownColor = alt ? '#dc2626' : '#29150c';
  const fx = 7 + frownShift;
  cat.rect(fx + 1, 16, 5, 1, frownColor);
  cat.rect(fx, 17, 1, 2, frownColor);
  cat.rect(fx + 6, 17, 1, 2, frownColor);
  if (alt) {
    cat.pset(fx + 2, 15, '#ef4444');
    cat.pset(fx + 4, 15, '#ef4444');
    cat.pset(fx + 3, 17, '#991b1b');
  }

  cat.addOutline('#0f172a');
  buf.composite(cat, 0, 0);

  // Pulsing red comic X / anger mark at top-right + dark grump puff on step 1
  if (!alt) {
    const mark = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
    mark.pset(18, 2, '#ef4444');
    mark.pset(20, 2, '#ef4444');
    mark.pset(19, 3, '#fca5a5');
    mark.pset(18, 4, '#dc2626');
    mark.pset(20, 4, '#dc2626');
    mark.addOutline('#0f172a');
    buf.composite(mark, 0, 0);
  } else {
    // Larger pulsing red comic X / anger cross mark
    const mark = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
    mark.pset(17, 1, '#fca5a5');
    mark.pset(21, 1, '#fca5a5');
    mark.pset(18, 2, '#ef4444');
    mark.pset(20, 2, '#ef4444');
    mark.pset(19, 3, '#ffffff');
    mark.pset(18, 4, '#ef4444');
    mark.pset(20, 4, '#ef4444');
    mark.pset(17, 5, '#dc2626');
    mark.pset(21, 5, '#dc2626');
    mark.addOutline('#0f172a');
    buf.composite(mark, 0, 0);

    // Dark storm/grump puff on top-left
    const puff = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
    puff.rect(2, 2, 3, 2, '#334155');
    puff.pset(2, 2, '#64748b');
    puff.pset(1, 3, '#1e293b');
    puff.pset(4, 3, '#1e293b');
    puff.addOutline('#0f172a');
    buf.composite(puff, 0, 0);
  }

  return buf;
}

function renderNootHorn(step: number): PixelBuffer {
  const alt = step % 2 === 1;

  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const penguin = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Glossy black penguin head on the left (3-tier obsidian/slate sheen)
  penguin.rect(4, 5, 7, 2, '#1e293b');
  penguin.rect(2, 7, 10, 11, '#1e293b');
  penguin.rect(3, 18, 8, 2, '#0f172a');
  // Glossy crown highlight & dark rear shadow
  penguin.rect(5, 5, 4, 1, '#475569');
  penguin.rect(4, 6, 3, 2, '#334155');
  penguin.pset(5, 6, '#94a3b8');
  penguin.rect(2, 11, 2, 6, '#0f172a');

  // Iconic snowy white Pingu cheek/chin patch
  penguin.rect(4, 13, 6, 6, '#f8fafc');
  penguin.rect(5, 13, 4, 2, '#ffffff');
  penguin.rect(4, 18, 5, 1, '#cbd5e1');

  // Wide expressive eye
  penguin.rect(7, 8, 3, 3, '#ffffff');
  penguin.pset(8, 9, '#0f172a');
  penguin.pset(7, 8, '#f8fafc');
  if (alt) {
    penguin.rect(7, 8, 3, 1, '#334155'); // intense noot squint!
  }

  // Bright red-orange megaphone beak flaring wide to the right
  if (!alt) {
    penguin.rect(9, 11, 3, 3, '#f97316');
    penguin.rect(12, 10, 3, 5, '#ef4444');
    penguin.rect(15, 9, 2, 7, '#ef4444');
    // Highlights & shadows on flared cone
    penguin.rect(10, 11, 3, 1, '#fb923c');
    penguin.rect(13, 10, 3, 1, '#fde047');
    penguin.rect(10, 13, 4, 1, '#b91c1c');
    penguin.rect(14, 15, 2, 1, '#991b1b');
    // Deep megaphone bell mouth
    penguin.rect(16, 10, 1, 5, '#450a0a');
    penguin.pset(15, 12, '#7f1d1d');
  } else {
    penguin.rect(9, 11, 3, 3, '#f97316');
    penguin.rect(12, 9, 3, 7, '#ef4444');
    penguin.rect(15, 8, 3, 9, '#ef4444');
    // Extra-wide flared horn rim & 3-tier fire highlights
    penguin.rect(10, 11, 2, 1, '#fb923c');
    penguin.rect(12, 9, 4, 1, '#fde047');
    penguin.pset(16, 8, '#fef08a');
    penguin.rect(10, 13, 3, 1, '#b91c1c');
    penguin.rect(14, 16, 3, 1, '#991b1b');
    // Deep hollow megaphone bell opening
    penguin.rect(16, 10, 2, 5, '#450a0a');
    penguin.rect(15, 11, 1, 3, '#7f1d1d');
    penguin.pset(17, 9, '#facc15');
    penguin.pset(17, 15, '#f97316');
  }

  penguin.addOutline('#0f172a');
  buf.composite(penguin, 0, 0);

  // Red-gold sound-wave arcs pulsing on step 1
  if (!alt) {
    buf.pset(19, 10, '#facc15');
    buf.pset(19, 14, '#f97316');
  } else {
    // Inner bright gold sound-wave arc
    buf.pset(19, 8, '#fde047');
    buf.rect(20, 9, 1, 7, '#facc15');
    buf.pset(19, 16, '#fde047');

    // Outer fiery red-orange sound-wave arc
    buf.pset(21, 6, '#f97316');
    buf.pset(22, 7, '#ef4444');
    buf.rect(22, 8, 1, 9, '#ef4444');
    buf.pset(22, 17, '#ef4444');
    buf.pset(21, 18, '#f97316');

    // Tiny blast accents
    buf.pset(18, 5, '#facc15');
    buf.pset(18, 19, '#f97316');
  }

  return buf;
}

function renderSlimeCrown(step: number): PixelBuffer {
  const alt = step % 2 === 1;
  const hopY = alt ? -1 : 0;
  const crownLift = alt ? -1 : 0;

  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const slime = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Bouncy aqua-cyan jelly slime dome (squishes taller & hops +1px on step 1)
  if (!alt) {
    slime.rect(6, 10, 12, 3, '#06b6d4');
    slime.rect(4, 13, 16, 7, '#06b6d4');
    slime.rect(5, 20, 14, 1, '#0891b2');
    // 3-tier jelly highlights & deep cyan bottom shadow
    slime.rect(7, 10, 8, 2, '#22d3ee');
    slime.rect(5, 13, 4, 3, '#22d3ee');
    slime.rect(6, 11, 3, 2, '#a5f3fc');
    slime.pset(6, 11, '#ffffff');
    slime.rect(17, 14, 2, 5, '#0891b2');
    slime.rect(6, 19, 12, 1, '#0e7490');
  } else {
    slime.rect(7, 9 + hopY, 10, 3, '#06b6d4');
    slime.rect(5, 12 + hopY, 14, 8, '#06b6d4');
    slime.rect(6, 20 + hopY, 12, 1, '#0891b2');
    // 3-tier bouncy jelly highlights & shadow
    slime.rect(8, 9 + hopY, 7, 2, '#22d3ee');
    slime.rect(6, 12 + hopY, 3, 4, '#22d3ee');
    slime.rect(7, 10 + hopY, 3, 2, '#a5f3fc');
    slime.pset(7, 10 + hopY, '#ffffff');
    slime.rect(16, 13 + hopY, 2, 6, '#0891b2');
    slime.rect(7, 19 + hopY, 10, 1, '#0e7490');
  }

  // Cute glossy slime face
  const eyeY = alt ? 14 + hopY : 15;
  slime.rect(8, eyeY, 2, 2, '#0f172a');
  slime.pset(8, eyeY, '#ffffff');
  slime.rect(14, eyeY, 2, 2, '#0f172a');
  slime.pset(14, eyeY, '#ffffff');
  // Rosy jelly blush & tiny happy smile
  slime.pset(7, eyeY + 2, '#fb7185');
  slime.pset(16, eyeY + 2, '#fb7185');
  slime.rect(11, eyeY + 2, 2, 1, '#0e7490');

  // Gleaming ruby-jeweled golden crown perched on top
  const cy = 5 + hopY + crownLift;
  // Crown base band
  slime.rect(7, cy + 3, 10, 2, '#eab308');
  slime.rect(8, cy + 3, 6, 1, '#facc15');
  slime.rect(7, cy + 4, 10, 1, '#ca8a04');
  // 3 crown peaks
  slime.rect(7, cy + 1, 2, 2, '#facc15');
  slime.pset(7, cy, '#fef08a');
  slime.rect(11, cy, 2, 3, '#facc15');
  slime.pset(11, cy - 1, '#ffffff');
  slime.pset(12, cy - 1, '#fef08a');
  slime.rect(15, cy + 1, 2, 2, '#eab308');
  slime.pset(16, cy, '#fef08a');
  // Gleaming ruby jewels
  slime.rect(11, cy + 2, 2, 2, '#e11d48');
  slime.pset(11, cy + 2, '#fda4af');
  slime.pset(12, cy + 3, '#9f1239');
  slime.pset(8, cy + 3, '#f43f5e');
  slime.pset(15, cy + 3, '#f43f5e');

  slime.addOutline('#0f172a');
  buf.composite(slime, 0, 0);

  // Step 1 extras: gold crown sparkle & bouncy cyan jelly droplet
  if (!alt) {
    buf.pset(18, 5, '#fde047');
    buf.pset(3, 11, '#22d3ee');
  } else {
    buf.stamp(17, 1, SPARKLE_4PT, { W: '#ffffff', Y: '#facc15' });
    // Outlined cyan jelly droplet flying off left side
    const drop = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
    drop.rect(2, 14, 2, 2, '#22d3ee');
    drop.pset(2, 14, '#a5f3fc');
    drop.pset(3, 15, '#0891b2');
    drop.addOutline('#0f172a');
    buf.composite(drop, 0, 0);
    // Ground hop shadow tick
    buf.rect(8, 22, 8, 1, '#0891b2');
  }

  return buf;
}

function renderStonksChart(step: number): PixelBuffer {
  const alt = step % 2 === 1;

  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Pale silver Meme Man profile silhouette on the left
  const man = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  // Dark tailored suit & crisp collar + red tie
  man.rect(2, 17, 8, 5, '#1e293b');
  man.rect(2, 17, 3, 4, '#334155');
  man.rect(5, 17, 3, 2, '#f8fafc');
  man.rect(6, 19, 1, 3, '#ef4444');
  // Smooth mannequin neck
  man.rect(4, 13, 4, 4, '#cbd5e1');
  man.pset(4, 14, '#e2e8f0');
  man.rect(7, 14, 1, 3, '#94a3b8');
  // Smooth oval Meme Man cranium facing right + sharp nose profile
  man.rect(3, 6, 7, 8, '#cbd5e1');
  man.rect(4, 5, 5, 2, '#e2e8f0');
  man.rect(5, 5, 3, 1, '#ffffff');
  man.rect(4, 7, 2, 5, '#e2e8f0');
  man.rect(3, 10, 2, 4, '#94a3b8');
  man.rect(6, 12, 3, 2, '#94a3b8');
  // Pointed nose & calm intense gaze
  man.rect(10, 9, 2, 2, '#e2e8f0');
  man.pset(11, 10, '#cbd5e1');
  man.rect(8, 8, 2, 1, '#0f172a');
  man.pset(8, 7, '#64748b');
  man.rect(8, 12, 2, 1, '#64748b');

  man.addOutline('#0f172a');
  buf.composite(man, 0, 0);

  // Ascending neon emerald-green jagged stock arrow shooting to top-right
  const arrow = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  // Segment 1: surge up-right
  arrow.line(8, 20, 12, 14, '#10b981', 2);
  arrow.line(8, 19, 12, 13, '#4ade80', 1);
  // Segment 2: sharp dip
  arrow.line(12, 14, 14, 16, '#059669', 2);
  arrow.pset(13, 14, '#22c55e');
  // Segment 3: moon shot diagonally up-right
  arrow.line(14, 16, 19, 6, '#10b981', 2);
  arrow.line(14, 15, 19, 5, alt ? '#86efac' : '#4ade80', 1);
  arrow.line(15, 16, 19, 7, '#047857', 1);

  // Crisp arrowhead pointing top-right (tip at 20, 5)
  arrow.tri(16, 5, 20, 5, 20, 9, '#10b981');
  arrow.rect(17, 5, 3, 1, alt ? '#bbf7d0' : '#4ade80');
  arrow.pset(20, 5, '#ffffff');
  arrow.pset(19, 8, '#047857');

  arrow.addOutline('#0f172a');
  buf.composite(arrow, 0, 0);

  // Highlight arrow tip with gold SPARKLE_4PT on step 1
  if (!alt) {
    buf.pset(21, 3, '#4ade80');
    buf.pset(11, 11, '#86efac');
  } else {
    buf.stamp(18, 3, SPARKLE_4PT, { W: '#ffffff', Y: '#facc15' });
    buf.pset(14, 7, '#fde047');
    buf.pset(10, 12, '#86efac');
  }

  return buf;
}

/**
 * Renders Batch 8 pixel-art emotes (`borzoi_nose`, `grumpy_no`, `noot_horn`, `slime_crown`, `stonks_chart`).
 * Returns `null` for any emote ID handled by other batches or the core bakery.
 */
export function renderEmoteBatch8(emoteId: EmoteId, step: number): PixelBuffer | null {
  switch (emoteId) {
    case 'borzoi_nose':
      return renderBorzoiNose(step);
    case 'grumpy_no':
      return renderGrumpyNo(step);
    case 'noot_horn':
      return renderNootHorn(step);
    case 'slime_crown':
      return renderSlimeCrown(step);
    case 'stonks_chart':
      return renderStonksChart(step);
    default:
      return null;
  }
}
