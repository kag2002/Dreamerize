import * as THREE from 'three';
import { getCharacterById, PIXEL_CHARACTERS } from '../../../shared/data/pixelCharacters';
import {
  ACCESSORY_OPTIONS,
  ActiveMicroEvent,
  CharacterId,
  CombineFormId,
  EmoteId,
  GlassesId,
  HatId,
  HeldId,
  LocomotionMode,
  StickerId,
} from '../../../shared/types/multiplayer';
import { LruCache } from './lruCache';
import {
  CANVAS_SIZE,
  CharacterAnchor,
  CharacterRenderer,
  EMOTE_CANVAS,
  EMOTE_GRID,
  EMOTE_PX,
  FrameFlags,
  getFrameFlags,
  GRID_SIZE,
  HD_GRID_SIZE,
  HD_PX,
  MUSIC_NOTE_DOUBLE,
  MUSIC_NOTE_SINGLE,
  PixelAnimFrame,
  PixelBuffer,
  PX,
  QUESTION_MARK_LG,
  SPARKLE_4PT,
} from './pixelBuffer';
import {
  CHARACTER_ANCHORS_BATCH_1,
  CHARACTER_RENDERERS_BATCH_1,
} from './packs/charactersBatch1';
import {
  CHARACTER_ANCHORS_BATCH_2,
  CHARACTER_RENDERERS_BATCH_2,
} from './packs/charactersBatch2';
import {
  CHARACTER_ANCHORS_BATCH_3,
  CHARACTER_RENDERERS_BATCH_3,
} from './packs/charactersBatch3';
import {
  CHARACTER_ANCHORS_BATCH_4,
  CHARACTER_RENDERERS_BATCH_4,
} from './packs/charactersBatch4';
import {
  CHARACTER_ANCHORS_BATCH_5,
  CHARACTER_RENDERERS_BATCH_5,
} from './packs/charactersBatch5';
import { drawBackMount, drawFrontMount } from './packs/mountsPack';
import {
  CHARACTER_ANCHORS_BATCH_6,
  CHARACTER_RENDERERS_BATCH_6,
} from './packs/charactersBatch6';
import {
  CHARACTER_ANCHORS_BATCH_7,
  CHARACTER_RENDERERS_BATCH_7,
} from './packs/charactersBatch7';
import {
  CHARACTER_ANCHORS_BATCH_8,
  CHARACTER_RENDERERS_BATCH_8,
} from './packs/charactersBatch8';
import {
  CHARACTER_ANCHORS_BATCH_9,
  CHARACTER_RENDERERS_BATCH_9,
} from './packs/charactersBatch9';
import { HD_CHARACTER_RENDERERS } from './packs/catMemesHdPack';
import { renderEmoteBatch1 } from './packs/emotesBatch1';
import { renderEmoteBatch2 } from './packs/emotesBatch2';
import { renderEmoteBatch3 } from './packs/emotesBatch3';
import { renderEmoteBatch4 } from './packs/emotesBatch4';
import { renderEmoteBatch5 } from './packs/emotesBatch5';
import { renderEmoteBatch6 } from './packs/emotesBatch6';
import { renderEmoteBatch7 } from './packs/emotesBatch7';
import { renderEmoteBatch8 } from './packs/emotesBatch8';

export type { PixelAnimFrame };

export interface AvatarSpriteKeyParams {
  characterId: CharacterId;
  frame: PixelAnimFrame;
  locomotion?: LocomotionMode;
  hat?: HatId;
  glasses?: GlassesId;
  held?: HeldId;
  combinedForm?: CombineFormId | null;
}

const CHARACTER_ANCHORS: Record<CharacterId, CharacterAnchor> = {
  'meo-huh': { headTopRow: 11, eyeRow: 18, eyeCenterCol: 23, handCol: 32, handRow: 29, feetRow: 40 },
  'shiba-wheelchair': { headTopRow: 10, eyeRow: 16, eyeCenterCol: 25, handCol: 31, handRow: 26, feetRow: 40 },
  'vit-cam-dao': { headTopRow: 10, eyeRow: 16, eyeCenterCol: 24, handCol: 33, handRow: 27, feetRow: 40 },
  'capybara-chill': { headTopRow: 11, eyeRow: 17, eyeCenterCol: 24, handCol: 34, handRow: 28, feetRow: 41 },
  'cheems-buff': { headTopRow: 8, eyeRow: 13, eyeCenterCol: 23, handCol: 36, handRow: 25, feetRow: 41 },
  'meo-bongo': { headTopRow: 9, eyeRow: 16, eyeCenterCol: 24, handCol: 34, handRow: 27, feetRow: 40 },
  'tieu-ky-lan': { headTopRow: 10, eyeRow: 18, eyeCenterCol: 24, handCol: 34, handRow: 29, feetRow: 40 },
  'tieu-thanh-long': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 32, handRow: 28, feetRow: 40 },
  'ho-ly-chin-duoi': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 32, handRow: 29, feetRow: 40 },
  'tieu-phuong-hoang': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 36, handRow: 26, feetRow: 40 },
  'meo-than-tai': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 34, handRow: 27, feetRow: 40 },
  'robot-thu-cung': { headTopRow: 10, eyeRow: 17, eyeCenterCol: 24, handCol: 34, handRow: 28, feetRow: 40 },
  ...CHARACTER_ANCHORS_BATCH_1,
  ...CHARACTER_ANCHORS_BATCH_2,
  ...CHARACTER_ANCHORS_BATCH_3,
  ...CHARACTER_ANCHORS_BATCH_4,
  ...CHARACTER_ANCHORS_BATCH_5,
  ...CHARACTER_ANCHORS_BATCH_6,
  ...CHARACTER_ANCHORS_BATCH_7,
  ...CHARACTER_ANCHORS_BATCH_8,
  ...CHARACTER_ANCHORS_BATCH_9,
};

const disposedTextures = new WeakSet<THREE.Texture>();

function disposeTrackedTexture(_key: unknown, tex: THREE.CanvasTexture): void {
  disposedTextures.add(tex);
  tex.dispose();
}

export function isPixelTextureDisposed(tex: THREE.Texture | null | undefined): boolean {
  return !tex || disposedTextures.has(tex);
}

const avatarTextureCache = new LruCache<string, THREE.CanvasTexture>(1536, disposeTrackedTexture);
const stickerTextureCache = new LruCache<StickerId, THREE.CanvasTexture>(48, disposeTrackedTexture);
const microEventTextureCache = new LruCache<string, THREE.CanvasTexture>(24, disposeTrackedTexture);
const previewUrlCache = new LruCache<string, string>(768);
const emoteUrlCache = new LruCache<string, string>(256);

export function getSpriteCacheStats(): {
  avatarTextures: number;
  avatarCapacity: number;
  previewUrls: number;
  previewCapacity: number;
  emoteUrls: number;
  emoteCapacity: number;
  stickerTextures: number;
} {
  return {
    avatarTextures: avatarTextureCache.size,
    avatarCapacity: avatarTextureCache.capacity,
    previewUrls: previewUrlCache.size,
    previewCapacity: previewUrlCache.capacity,
    emoteUrls: emoteUrlCache.size,
    emoteCapacity: emoteUrlCache.capacity,
    stickerTextures: stickerTextureCache.size,
  };
}

function makePixelCanvas(size = CANVAS_SIZE): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

let scratchPreviewSurface: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
let scratchEmoteSurface: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
const scratchCompositeBuf = new PixelBuffer(GRID_SIZE, GRID_SIZE);
const scratchCharBuf = new PixelBuffer(GRID_SIZE, GRID_SIZE);
const scratchHdCharBuf = new PixelBuffer(HD_GRID_SIZE, HD_GRID_SIZE);
const scratchRiderAnchor: CharacterAnchor = {
  headTopRow: 0,
  eyeRow: 0,
  eyeCenterCol: 0,
  handCol: 0,
  handRow: 0,
  feetRow: 0,
};

function getScratchSurface(kind: 'preview' | 'emote'): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  const size = kind === 'preview' ? CANVAS_SIZE : EMOTE_CANVAS;
  let surface = kind === 'preview' ? scratchPreviewSurface : scratchEmoteSurface;
  if (!surface) {
    surface = makePixelCanvas(size);
    if (!surface) return null;
    if (kind === 'preview') scratchPreviewSurface = surface;
    else scratchEmoteSurface = surface;
  }
  surface.ctx.clearRect(0, 0, size, size);
  surface.ctx.imageSmoothingEnabled = false;
  return surface;
}

function finalizePixelTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// High-Resolution 48x48 Bespoke Pixel Character Renderers
// ============================================================================

/**
 * 1. Mèo Huh? (`meo-huh`)
 * Ben the "Huh?" Cat: chubby rounded grey-brown mackerel tabby with wide soft cheeks,
 * low rounded ears, huge glistening dark startled eyes (no yellow glasses!), pale muzzle,
 * tabby forehead stripes, and confused head tilt + golden `?` on action.
 */
const drawMeoHuh: CharacterRenderer = (root, f) => {
  const out = '#1c1917';
  const fur = '#a8a29e';
  const furHi = '#d6d3d1';
  const furSh = '#78716c';
  const stripe = '#44403c';
  const cream = '#f5f5f4';
  const pink = '#fda4af';
  const nosePink = '#f472b6';

  const bodyBob = f.isAction ? 0 : f.bobY;
  const headTiltX = f.frame === 'action0' ? -1 : f.frame === 'action1' ? 1 : 0;
  const headBob = f.isAction ? -1 : f.bobY;

  // Tail behind body
  const tail = new PixelBuffer();
  const tailWag = f.isAlt ? -2 : 0;
  tail.line(31, 35, 37, 33 + tailWag, fur, 3);
  tail.line(37, 33 + tailWag, 39, 28 + tailWag, furHi, 2);
  tail.rect(34, 33 + Math.round(tailWag * 0.5), 2, 2, stripe);
  tail.rect(37, 29 + tailWag, 2, 2, stripe);
  tail.addOutline(out);
  root.composite(tail, 0, bodyBob);

  // Chubby cat torso
  const body = new PixelBuffer();
  body.ellipse(24, 32.5, 8.8, 7.0, fur);
  body.ellipse(21, 30, 5.2, 4.2, furHi);
  body.ellipse(27, 34, 5.2, 4.0, furSh);
  body.ellipse(24, 32, 4.8, 4.6, cream);
  // Subtle tabby stripes
  body.rect(16, 30, 3, 1, stripe);
  body.rect(16, 33, 3, 1, stripe);
  body.rect(29, 30, 3, 1, stripe);
  body.rect(29, 33, 3, 1, stripe);
  // Paws
  const leftPawY = 39 + (f.isWalk && !f.isAlt ? -1 : 0);
  const rightPawY = 39 + (f.isWalk && f.isAlt ? -1 : 0);
  body.ellipse(19, leftPawY, 2.5, 1.6, cream);
  body.ellipse(29, rightPawY, 2.5, 1.6, cream);
  body.addOutline(out);
  root.composite(body, 0, bodyBob);

  // Wide rounded Ben cat head & thick cheeks
  const head = new PixelBuffer();
  const earPerk = f.isAction ? -1 : 0;
  head.tri(14, 16, 15, 10 + earPerk, 20, 13, fur);
  head.tri(34, 16, 33, 10 + earPerk, 28, 13, fur);
  head.ellipse(24, 20, 10.6, 7.6, fur);
  head.ellipse(24, 22, 11.0, 5.2, fur);
  head.addOutline(out);

  head.ellipse(21, 16, 6.2, 3.6, furHi);
  head.ellipse(27, 23, 5.8, 3.0, furSh);
  head.tri(15.5, 15, 16, 12 + earPerk, 18.5, 13.5, pink);
  head.tri(32.5, 15, 32, 12 + earPerk, 29.5, 13.5, pink);

  // Classic tabby "M" & cheek markings
  head.rect(21, 14, 1, 2, stripe);
  head.rect(23, 13, 2, 2, stripe);
  head.rect(26, 14, 1, 2, stripe);
  head.rect(14, 20, 2, 1, stripe);
  head.rect(14, 22, 2, 1, stripe);
  head.rect(32, 20, 2, 1, stripe);
  head.rect(32, 22, 2, 1, stripe);

  // Pale fluffy muzzle
  head.ellipse(24, 23.5, 4.4, 2.4, cream);

  // HUGE dark glistening startled eyes (warm hazel rim + big dark pupil + bright catchlights)
  const r = f.isAction ? 3.0 : 2.7;
  for (const ex of [19, 29]) {
    head.circle(ex, 19.5, r, '#78350f');
    head.circle(ex, 19.5, r - 0.6, '#09090b');
    // Glossy white catchlights
    head.rect(Math.round(ex - 1.5), 18, 2, 1, '#ffffff');
    head.pset(Math.round(ex + 1), 20, '#e2e8f0');
  }

  // Tiny pink nose + bewildered "Huh?" mouth
  head.rect(23, 22, 2, 1, nosePink);
  if (f.isAction) {
    head.rect(23, 24, 2, 2, out);
    head.pset(23, 24, '#fb7185');
  } else {
    head.pset(22, 24, out);
    head.pset(23, 25, out);
    head.pset(25, 25, out);
    head.pset(26, 24, out);
  }

  root.composite(head, headTiltX, headBob);

  if (f.isAction) {
    const qy = f.isAlt ? 4 : 6;
    root.stamp(35, qy, QUESTION_MARK_LG, {
      K: out,
      Y: '#fde047',
      W: '#ffffff',
    });
    if (f.isAlt) {
      root.stamp(7, 8, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    }
  }
};

/**
 * 2. Đua Xe Lăn (`shiba-wheelchair`)
 * Golden Shiba Inu with cool black sunglasses, knotted red headband + red scarf,
 * sleek metallic silver spoked wheelchair + rear exhaust pipes shooting animated flames!
 */
const drawShibaWheelchair: CharacterRenderer = (root, f) => {
  const out = '#1e1b18';
  const fur = '#f59e0b';
  const furHi = '#fbbf24';
  const furSh = '#d97706';
  const cream = '#fef3c7';
  const red = '#ef4444';
  const redDk = '#b91c1c';
  const silver = '#cbd5e1';
  const silverDk = '#64748b';
  const slate = '#334155';
  const tire = '#0f172a';

  const wheelieY = f.frame === 'action1' ? -1 : 0;
  const bob = f.isWalk ? f.bobY : 0;

  // Rear exhaust flames (roaring on walk/action, flickering on idle!)
  const flameLen = f.isAction ? (f.isAlt ? 11 : 9) : f.isWalk ? (f.isAlt ? 9 : 7) : f.isAlt ? 5 : 4;
  const flame = new PixelBuffer();
  for (const ey of [29, 32]) {
    // Exhaust pipe
    flame.rect(9, ey, 5, 2, silverDk);
    flame.rect(10, ey, 3, 1, silver);
    // Outer red/orange flame tongue
    flame.line(8, ey, 8 - flameLen, ey + (f.isAlt ? -1 : 1), '#ef4444', 2);
    flame.line(8, ey + 1, 9 - Math.round(flameLen * 0.8), ey + 1, '#f97316', 2);
    // Blazing yellow inner core
    flame.line(8, ey, 8 - Math.round(flameLen * 0.55), ey, '#fde047', 1);
    if (f.isAction) {
      flame.pset(7 - flameLen, ey - 1, '#fde047');
      flame.pset(6 - flameLen, ey + 2, '#f97316');
    }
  }
  root.composite(flame, 0, bob + wheelieY);

  // Wheelchair back frame & seat
  const chairBack = new PixelBuffer();
  // Push handle & backrest
  chairBack.line(13, 21, 15, 32, silver, 2);
  chairBack.rect(11, 20, 3, 2, tire);
  chairBack.rect(15, 24, 3, 9, slate);
  // Seat cushion
  chairBack.rect(16, 30, 14, 3, slate);
  chairBack.rect(17, 30, 12, 1, silverDk);
  // Front leg rest
  chairBack.line(29, 31, 33, 37, silver, 2);
  chairBack.rect(31, 37, 4, 1, silverDk);
  chairBack.addOutline(out);
  root.composite(chairBack, 0, bob + wheelieY);

  // Shiba character sitting in chair
  const shiba = new PixelBuffer();
  // Torso
  shiba.ellipse(23, 27, 6.5, 5.2, fur);
  shiba.ellipse(25, 28, 4, 4, cream);
  // Arm leaning on armrest
  shiba.line(23, 25, 29, 27, furHi, 2);
  shiba.ellipse(30, 27, 1.8, 1.5, cream);
  // Legs forward
  shiba.rect(25, 29, 6, 3, furSh);
  shiba.ellipse(31, 31, 1.8, 1.5, cream);

  // Head
  shiba.ellipse(23.5, 17, 8, 6.5, fur);
  shiba.ellipse(22, 15, 5.5, 4, furHi);
  // Cream shiba cheeks & muzzle
  shiba.ellipse(25.5, 19.5, 5.5, 3.5, cream);
  shiba.ellipse(29, 18.5, 2.8, 2.2, cream);
  // Pointed shiba ears
  shiba.tri(16, 14, 17, 8, 21, 12, fur);
  shiba.tri(25, 12, 28, 8, 30, 14, fur);
  shiba.addOutline(out);

  // Inner ears
  shiba.tri(17.5, 13, 18, 10, 19.5, 12.5, cream);
  shiba.tri(26.5, 12.5, 28, 10, 28.5, 13, cream);

  // Knotted RED headband + trailing ribbons
  shiba.rect(15, 13, 16, 2, red);
  shiba.rect(16, 13, 12, 1, '#f87171');
  shiba.rect(13, 12, 3, 2, redDk);
  const ribShift = f.isAlt ? -1 : 0;
  shiba.line(13, 13, 9, 11 + ribShift, red, 1);
  shiba.line(13, 14, 8, 15 - ribShift, redDk, 1);

  // Cool BLACK sunglasses with cyan/white diagonal glint
  shiba.rect(19, 15, 5, 3, '#0f172a');
  shiba.rect(24, 15, 2, 1, '#1e293b');
  shiba.rect(25, 15, 6, 3, '#0f172a');
  // Glint streaks
  shiba.pset(20, 16, '#38bdf8');
  shiba.pset(21, 15, '#ffffff');
  shiba.pset(26, 16, '#38bdf8');
  shiba.pset(27, 15, '#ffffff');

  // Nose & cool smirk
  shiba.rect(29, 18, 2, 1, out);
  shiba.pset(27, 20, out);
  shiba.pset(28, 20, out);
  shiba.pset(29, 19, out);

  // Red scarf around neck
  shiba.rect(17, 22, 12, 3, red);
  shiba.rect(18, 22, 9, 1, '#f87171');
  shiba.line(18, 24, 13, 27 + (f.isAlt ? -1 : 0), redDk, 2);

  root.composite(shiba, 0, bob + wheelieY);

  // Foreground wheelchair wheels & silver spokes
  const wheels = new PixelBuffer();
  // Front caster wheel
  const fy = 39 + wheelieY;
  wheels.circle(34, fy, 3.2, tire);
  wheels.circle(34, fy, 1.5, silver);
  wheels.pset(34, fy, slate);

  // Large rear spoked wheel
  const wx = 19;
  const wy = 34;
  wheels.ring(wx, wy, 7.2, 5.2, tire);
  wheels.ring(wx, wy, 5.5, 4.4, silver);
  // Rotating spokes
  if (f.isAlt) {
    wheels.line(wx - 4, wy - 3, wx + 4, wy + 3, silverDk, 1);
    wheels.line(wx - 4, wy + 3, wx + 4, wy - 3, silverDk, 1);
    wheels.line(wx - 5, wy, wx + 5, wy, silver, 1);
  } else {
    wheels.line(wx, wy - 5, wx, wy + 5, silver, 1);
    wheels.line(wx - 5, wy, wx + 5, wy, silverDk, 1);
    wheels.line(wx - 3, wy - 3, wx + 3, wy + 3, silverDk, 1);
  }
  wheels.circle(wx, wy, 1.6, silver);
  wheels.pset(wx, wy, '#f97316');

  // Armrest bar over arm
  wheels.rect(17, 27 + wheelieY, 13, 2, silver);
  wheels.rect(18, 27 + wheelieY, 10, 1, '#f8fafc');
  wheels.addOutline(out);
  root.composite(wheels, 0, bob);

  if (f.isAction) {
    root.stamp(37, 10, SPARKLE_4PT, { W: '#ffffff', Y: '#fb923c' });
  }
};

/**
 * 3. Vịt Cầm Dao (`vit-cam-dao`)
 * Chubby pure white duck, bright orange bill & webbed feet, fierce angled eyebrows,
 * crimson rage eyes on action, wing gripping large gleaming SILVER CHEF KNIFE!
 */
const drawVitCamDao: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const white = '#ffffff';
  const shade = '#e2e8f0';
  const deep = '#cbd5e1';
  const bill = '#f97316';
  const billHi = '#fb923c';
  const billGlow = '#fde047';

  const bob = f.bobY;

  // Webbed orange feet
  const feet = new PixelBuffer();
  const lx = 17 + f.stepShift;
  const rx = 25 - f.stepShift;
  feet.rect(lx, 36, 2, 3, bill);
  feet.rect(lx - 1, 39, 5, 2, bill);
  feet.rect(rx, 36, 2, 3, bill);
  feet.rect(rx - 1, 39, 5, 2, bill);
  feet.addOutline(out);
  root.composite(feet, 0, 0);

  // Chubby duck body + head
  const duck = new PixelBuffer();
  // Tail tuft
  duck.tri(11, 29, 16, 26, 16, 33, shade);
  // Plump oval torso
  duck.ellipse(22, 29, 8.8, 7.8, white);
  duck.ellipse(24, 32, 6.5, 4.5, shade);
  duck.ellipse(20, 26, 5, 4, white);
  // Head
  duck.ellipse(22, 16, 7.2, 6.4, white);
  duck.ellipse(24, 18, 5, 4, shade);
  // Head feather tuft
  duck.tri(19, 10, 21, 7, 23, 10, white);
  duck.tri(21, 10, 24, 8, 25, 11, shade);
  duck.addOutline(out);

  // Flat orange-yellow duck bill
  const billBuf = new PixelBuffer();
  billBuf.ellipse(28.5, 18.5, 4.2, 2.0, bill);
  billBuf.rect(25, 17, 6, 1, billHi);
  billBuf.pset(27, 17, billGlow);
  billBuf.addOutline(out);
  duck.composite(billBuf, 0, 0);

  // Fierce angled eyebrows & intense eye
  const eyeColor = f.isAction ? '#dc2626' : '#0f172a';
  duck.circle(23, 15, 1.8, eyeColor);
  if (f.isAction) {
    duck.pset(23, 15, '#fca5a5');
    duck.pset(22, 14, '#ffffff');
  } else {
    duck.pset(22, 14, '#ffffff');
  }
  // Fierce V-shaped brow!
  duck.line(20, 12, 25, 14, out, 1);
  duck.line(20, 11, 25, 13, out, 1);

  // Back left wing
  duck.ellipse(15, 28, 2.5, 4.2, deep);

  root.composite(duck, 0, bob);

  // Gleaming Silver Chef Knife + gripping wing
  const knife = new PixelBuffer();
  if (f.frame === 'action0') {
    // Raised high ready to chop!
    // Wing gripping handle
    knife.ellipse(30, 22, 3.2, 2.4, white);
    knife.rect(31, 18, 3, 5, '#78350f');
    knife.pset(32, 19, '#fbbf24');
    knife.pset(32, 21, '#fbbf24');
    // Broad gleaming blade pointing up-right
    knife.tri(31, 18, 34, 5, 40, 13, '#e2e8f0');
    knife.tri(32, 17, 34, 6, 37, 15, '#f8fafc');
    knife.line(31, 17, 34, 5, '#94a3b8', 1);
    knife.addOutline(out);
    // Red anger aura sparkle
    knife.stamp(13, 8, SPARKLE_4PT, { W: '#ffffff', Y: '#ef4444' });
  } else if (f.frame === 'action1') {
    // Slashing forward/down with crimson slash arc!
    knife.ellipse(30, 27, 3.2, 2.4, white);
    knife.rect(31, 25, 4, 2, '#78350f');
    knife.pset(32, 26, '#fbbf24');
    // Blade extended forward
    knife.tri(34, 24, 44, 24, 42, 30, '#e2e8f0');
    knife.line(34, 24, 44, 24, '#f8fafc', 1);
    knife.line(35, 29, 42, 29, '#94a3b8', 1);
    knife.addOutline(out);
    // Crimson slash glare arc
    knife.line(37, 13, 44, 21, '#ef4444', 2);
    knife.line(39, 15, 45, 23, '#fca5a5', 1);
  } else {
    // Idle / walk holding large upright chef knife
    const sway = f.isAlt ? 1 : 0;
    knife.ellipse(29, 27, 3.0, 2.4, white);
    knife.rect(31, 24 + sway, 3, 5, '#78350f');
    knife.pset(32, 25 + sway, '#fbbf24');
    knife.pset(32, 27 + sway, '#fbbf24');
    // Large silver chef blade
    knife.rect(31, 13 + sway, 5, 11, '#e2e8f0');
    knife.tri(31, 13 + sway, 31, 10 + sway, 36, 13 + sway, '#e2e8f0');
    knife.line(35, 13 + sway, 35, 23 + sway, '#f8fafc', 1);
    knife.line(31, 11 + sway, 31, 23 + sway, '#94a3b8', 1);
    knife.addOutline(out);
  }

  root.composite(knife, 0, bob);
};

/**
 * 4. Capybara Chill (`capybara-chill`)
 * Warm cocoa-brown zen capybara sitting inside slatted wooden onsen tub
 * with glowing cyan water & ripples, balancing orange tangerine + leaf on head!
 */
const drawCapybaraChill: CharacterRenderer = (root, f) => {
  const out = '#292524';
  const fur = '#a16207';
  const furHi = '#ca8a04';
  const furSh = '#713f12';
  const snout = '#78350f';
  const wood = '#b45309';
  const woodDk = '#78350f';
  const hoop = '#fde68a';
  const hoopSh = '#eab308';
  const water = '#38bdf8';
  const waterHi = '#bae6fd';
  const waterDk = '#0284c7';

  const capyBob = f.isAlt ? 1 : 0;
  const tangBounce = f.isAction ? (f.isAlt ? -2 : 0) : f.isAlt ? -1 : 0;

  // Back wooden tub rim + cyan bath water
  const tubBack = new PixelBuffer();
  tubBack.ellipse(24, 27, 14, 3.8, woodDk);
  tubBack.ellipse(24, 27, 12.5, 2.8, water);
  tubBack.addOutline(out);
  root.composite(tubBack, 0, 0);

  // Capybara emerging from the bath
  const capy = new PixelBuffer();
  capy.ellipse(24, 24, 8, 5.5, fur);
  // Head
  capy.ellipse(24, 17, 7.6, 5.4, fur);
  capy.ellipse(22, 15, 5, 3, furHi);
  // Rounded capybara ears
  capy.circle(18, 12, 2.0, furSh);
  capy.circle(30, 12, 2.0, furSh);
  capy.addOutline(out);

  // Snout shading
  capy.ellipse(24, 19.5, 4.2, 2.5, snout);
  // Calm nostrils & zen line mouth
  capy.pset(22, 19, '#451a03');
  capy.pset(26, 19, '#451a03');
  capy.line(23, 21, 25, 21, '#451a03', 1);
  // Peaceful half-closed horizontal eyes `--`
  capy.rect(18, 16, 3, 1, '#1c1917');
  capy.rect(27, 16, 3, 1, '#1c1917');
  // Rosy warm bath cheeks
  capy.rect(17, 18, 2, 1, '#fb923c');
  capy.rect(29, 18, 2, 1, '#fb923c');

  root.composite(capy, 0, capyBob);

  // Tangerine with green leaf balanced on top of head!
  const tang = new PixelBuffer();
  tang.ellipse(24, 9, 3.2, 2.6, '#f97316');
  tang.ellipse(23, 8, 1.6, 1.2, '#fb923c');
  tang.pset(22, 8, '#fde047');
  // Green leaf
  tang.tri(24, 6, 27, 4, 28, 6, '#22c55e');
  tang.pset(26, 5, '#4ade80');
  tang.addOutline(out);
  root.composite(tang, 0, capyBob + tangBounce);

  // Foreground cyan water ripples + slatted wooden onsen tub
  const tubFront = new PixelBuffer();
  // Water surface in front of chest
  tubFront.rect(12, 26, 24, 3, water);
  tubFront.rect(14, 26, 20, 1, waterDk);
  // Animated cyan/white water ripples
  const rShift = f.isAlt ? 2 : 0;
  tubFront.rect(14 + rShift, 27, 5, 1, waterHi);
  tubFront.rect(27 - rShift, 28, 6, 1, waterHi);
  tubFront.pset(23, 27, '#ffffff');

  // Wooden tub front wall
  tubFront.rect(10, 29, 28, 11, wood);
  tubFront.ellipse(24, 40, 14, 2.2, woodDk);
  // Vertical wooden stave lines
  for (let sx = 13; sx <= 35; sx += 4) {
    tubFront.rect(sx, 29, 1, 12, woodDk);
  }
  // Golden-cream metal hoops wrapping tub
  tubFront.rect(10, 31, 28, 2, hoop);
  tubFront.rect(10, 32, 28, 1, hoopSh);
  tubFront.rect(10, 37, 28, 2, hoop);
  tubFront.rect(10, 38, 28, 1, hoopSh);
  // Hoop rivets
  for (const rx of [13, 21, 27, 35]) {
    tubFront.pset(rx, 31, '#78350f');
    tubFront.pset(rx, 37, '#78350f');
  }
  tubFront.addOutline(out);
  root.composite(tubFront, 0, 0);

  // Rising steam puffs on action / idle1
  if (f.isAction || f.isAlt) {
    const steamOff = f.isAlt ? -2 : 0;
    const steamColor = '#f0f9ff';
    const steamShade = '#bae6fd';
    // Left steam curl
    root.circle(10, 18 + steamOff, 1.5, steamShade);
    root.circle(11, 14 + steamOff, 1.8, steamColor);
    if (f.isAction) {
      root.circle(9, 9 + steamOff, 2.0, steamColor);
    }
    // Right steam curl
    root.circle(38, 17 - steamOff, 1.5, steamShade);
    root.circle(37, 12 + steamOff, 1.8, steamColor);
    if (f.isAction) {
      root.circle(39, 8 + steamOff, 2.0, steamColor);
    }
  }
};

/**
 * 5. Cheems Cơ Bắp (`cheems-buff`)
 * Iconic golden Cheems head perched on a HUGE hilariously ripped muscular upper body
 * (pecs, 6-pack abs, bulging biceps), holding upright wooden BONK baseball bat!
 */
const drawCheemsBuff: CharacterRenderer = (root, f) => {
  const out = '#422006';
  const fur = '#eab308';
  const furHi = '#facc15';
  const muscle = '#ca8a04';
  const cream = '#fef9c3';
  const batWood = '#d97706';
  const batDk = '#92400e';
  const batHi = '#fde68a';

  const bob = f.bobY;

  // Tiny meme legs!
  const legs = new PixelBuffer();
  const lStep = f.isWalk ? (f.isAlt ? -1 : 1) : 0;
  legs.rect(17, 33, 4, 7 + lStep, fur);
  legs.rect(25, 33, 4, 7 - lStep, fur);
  legs.ellipse(18, 40 + lStep, 2.5, 1.4, cream);
  legs.ellipse(28, 40 - lStep, 2.5, 1.4, cream);
  legs.addOutline(out);
  root.composite(legs, 0, bob);

  // Huge ripped muscular torso & flexing arms
  const body = new PixelBuffer();
  // Broad V-taper torso
  body.tri(12, 18, 34, 18, 27, 34, fur);
  body.tri(12, 18, 27, 34, 19, 34, fur);
  body.ellipse(23, 21, 11.5, 5.2, furHi);
  // Left bulging bicep & forearm
  body.circle(10.5, 22, 4.2, furHi);
  body.circle(9.5, 27, 3.6, fur);
  body.circle(12, 29, 2.4, cream);
  // Right bulging bicep & forearm
  const rightArmLift = f.frame === 'action0' ? -3 : f.frame === 'action1' ? 2 : 0;
  body.circle(35.5, 22 + rightArmLift, 4.2, furHi);
  body.circle(36.5, 26 + rightArmLift, 3.5, fur);
  body.circle(36, 25 + rightArmLift, 2.4, cream);

  body.addOutline(out);

  // Sculpted pecs & 6-pack abs shading!
  body.line(15, 23, 22, 23, muscle, 1);
  body.line(24, 23, 31, 23, muscle, 1);
  body.line(23, 20, 23, 23, muscle, 1);
  // Highlight on top of pecs
  body.rect(16, 20, 5, 1, cream);
  body.rect(25, 20, 5, 1, cream);
  // 6-pack abs
  body.rect(20, 25, 2, 2, muscle);
  body.rect(24, 25, 2, 2, muscle);
  body.rect(20, 28, 2, 2, muscle);
  body.rect(24, 28, 2, 2, muscle);
  body.rect(20, 31, 2, 2, muscle);
  body.rect(24, 31, 2, 2, muscle);
  // Bicep vein/crease
  body.line(10, 21, 12, 24, muscle, 1);
  body.line(34, 21 + rightArmLift, 36, 24 + rightArmLift, muscle, 1);

  root.composite(body, 0, bob);

  // Iconic compact Cheems head on top of huge traps
  const head = new PixelBuffer();
  head.ellipse(23, 13, 6.2, 5.0, fur);
  head.ellipse(21, 11.5, 4, 3, furHi);
  // Small shiba ears
  head.tri(17, 10, 18, 6, 21, 9, fur);
  head.tri(25, 9, 28, 6, 29, 10, fur);
  head.addOutline(out);
  // Cream muzzle
  head.ellipse(24.5, 14.5, 3.8, 2.4, cream);
  // Squinted dark Cheems meme eyes
  head.rect(19, 11, 2, 1, '#1c1917');
  head.pset(20, 12, '#1c1917');
  head.rect(25, 11, 2, 1, '#1c1917');
  head.pset(26, 12, '#1c1917');
  // Tiny dark nose & smirk
  head.rect(25, 13, 2, 1, out);
  head.line(23, 15, 26, 15, out, 1);
  root.composite(head, 0, bob);

  // Wooden BONK Baseball Bat
  const bat = new PixelBuffer();
  if (f.frame === 'action0') {
    // Wound back behind right shoulder
    bat.line(36, 22, 28, 7, batWood, 3);
    bat.line(35, 20, 29, 8, batHi, 1);
    bat.line(37, 24, 39, 27, batDk, 2);
    bat.addOutline(out);
  } else if (f.frame === 'action1') {
    // Swung forward hard with golden BONK shockwave!
    bat.line(34, 26, 45, 21, batWood, 3);
    bat.line(35, 25, 44, 21, batHi, 1);
    bat.line(31, 27, 34, 26, batDk, 2);
    bat.addOutline(out);
    // Golden BONK shock glint
    bat.stamp(41, 14, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    bat.line(43, 18, 46, 16, '#fde047', 1);
    bat.line(44, 25, 47, 27, '#fde047', 1);
  } else {
    // Upright wooden bat held proudly
    const sway = f.isAlt ? -1 : 0;
    bat.line(37, 24, 39 + sway, 6, batWood, 3);
    bat.line(37, 22, 39 + sway, 7, batHi, 1);
    bat.rect(36, 24, 2, 4, batDk);
    bat.addOutline(out);
  }
  root.composite(bat, 0, bob);
};

/**
 * 6. Mèo Bongo (`meo-bongo`)
 * Plump white round cat with rosy cheeks behind a crisp desk,
 * alternating paws slamming a pair of wooden bongo drums + floating pixel musical notes!
 */
const drawMeoBongo: CharacterRenderer = (root, f) => {
  const out = '#1e293b';
  const white = '#ffffff';
  const shade = '#e2e8f0';
  const cheek = '#fda4af';
  const drumShell = '#d97706';
  const drumRim = '#92400e';
  const drumHead = '#fef3c7';
  const deskTop = '#f8fafc';
  const deskFront = '#cbd5e1';

  const catBob = f.isAlt ? 1 : 0;

  // Cat head & plump shoulders behind desk
  const cat = new PixelBuffer();
  cat.ellipse(24, 25, 9.5, 6, white);
  cat.ellipse(24, 17, 9.2, 7.2, white);
  cat.ellipse(26, 20, 6.5, 4, shade);
  // Cat ears
  cat.tri(15, 14, 16, 8, 21, 11, white);
  cat.tri(33, 14, 32, 8, 27, 11, white);
  cat.addOutline(out);
  // Pink inner ears
  cat.tri(16.5, 13, 17, 10, 19.5, 12, cheek);
  cat.tri(31.5, 13, 31, 10, 28.5, 12, cheek);
  // Rosy cheeks
  cat.rect(16, 18, 3, 2, cheek);
  cat.rect(29, 18, 3, 2, cheek);
  // Cheerful eyes
  cat.circle(20, 16, 1.5, out);
  cat.circle(28, 16, 1.5, out);
  cat.pset(19, 15, '#ffffff');
  cat.pset(27, 15, '#ffffff');
  // Cute ':3' cat mouth
  cat.pset(22, 19, out);
  cat.pset(23, 20, out);
  cat.pset(24, 19, out);
  cat.pset(25, 20, out);
  cat.pset(26, 19, out);
  root.composite(cat, 0, catBob);

  // Crisp Desk
  const desk = new PixelBuffer();
  desk.rect(6, 29, 36, 4, deskTop);
  desk.rect(6, 33, 36, 7, deskFront);
  desk.rect(7, 33, 34, 1, '#94a3b8');
  desk.addOutline(out);
  root.composite(desk, 0, 0);

  // Pair of Wooden Bongo Drums on the desk
  const bongos = new PixelBuffer();
  const leftHit = f.isAlt;
  const rightHit = !f.isAlt;

  // Left bongo (slightly larger)
  const ly = leftHit ? 28 : 27;
  bongos.rect(10, ly, 9, 8, drumShell);
  bongos.rect(12, ly + 2, 2, 6, '#b45309');
  bongos.rect(16, ly + 2, 2, 6, '#b45309');
  bongos.rect(10, ly + 1, 9, 1, drumRim);
  bongos.ellipse(14.5, ly, 4.5, 2.0, drumHead);

  // Right bongo (slightly smaller)
  const ry = rightHit ? 28 : 27;
  bongos.rect(29, ry, 8, 8, drumShell);
  bongos.rect(31, ry + 2, 2, 6, '#b45309');
  bongos.rect(35, ry + 2, 1, 6, '#b45309');
  bongos.rect(29, ry + 1, 8, 1, drumRim);
  bongos.ellipse(33, ry, 4.0, 1.8, drumHead);

  bongos.addOutline(out);
  root.composite(bongos, 0, 0);

  // Alternating drumming paws!
  const paws = new PixelBuffer();
  const lpY = leftHit ? 26 : 21;
  const rpY = rightHit ? 26 : 21;

  // Left paw
  paws.line(18, 25, 14, lpY, white, 3);
  paws.circle(14, lpY, 2.2, white);
  // Right paw
  paws.line(30, 25, 34, rpY, white, 3);
  paws.circle(34, rpY, 2.2, white);
  paws.addOutline(out);
  // Pink paw pads when raised!
  if (!leftHit) paws.pset(14, lpY, cheek);
  if (!rightHit) paws.pset(34, rpY, cheek);
  root.composite(paws, 0, 0);

  // Impact burst on slammed drum
  if (leftHit) {
    root.pset(11, 24, '#facc15');
    root.pset(17, 24, '#facc15');
  } else {
    root.pset(30, 24, '#facc15');
    root.pset(36, 24, '#facc15');
  }

  // Floating colorful pixel musical notes!
  if (f.isAction || f.isWalk || f.isAlt) {
    const floatY = f.isAlt ? -1 : 0;
    root.stamp(6, 5 + floatY, MUSIC_NOTE_SINGLE, { K: out, C: '#f43f5e' });
    root.stamp(35, 4 - floatY, MUSIC_NOTE_DOUBLE, { K: out, C: '#38bdf8' });
    if (f.isAction) {
      root.stamp(21, 1 + floatY, MUSIC_NOTE_SINGLE, { K: out, C: '#facc15' });
    }
  }
};

/**
 * 7. Tiểu Kỳ Lân (`tieu-ky-lan`)
 * Majestic jade-mint chibi Qilin with branching golden dragon antlers,
 * cream-gold lion mane collar, dark-emerald sparkling eyes, golden hooves & auspicious tail!
 */
const drawTieuKyLan: CharacterRenderer = (root, f) => {
  const out = '#064e3b';
  const jade = '#6ee7b7';
  const jadeHi = '#a7f3d0';
  const jadeSh = '#10b981';
  const belly = '#fef9c3';
  const gold = '#fde047';
  const goldSh = '#f59e0b';
  const maneGold = '#fef08a';

  const bob = f.bobY;

  // Flowing lion-Qilin tail with golden tuft behind
  const tail = new PixelBuffer();
  const wag = f.isAlt ? -2 : 0;
  tail.line(17, 33, 11, 29 + wag, jadeSh, 2);
  tail.circle(10, 26 + wag, 2.8, gold);
  tail.circle(11, 25 + wag, 1.8, maneGold);
  tail.addOutline(out);
  root.composite(tail, 0, bob);

  // Qilin body, collar mane & golden cloven hooves
  const body = new PixelBuffer();
  const lStep = f.isWalk ? (f.isAlt ? -1 : 1) : 0;
  body.rect(18, 34, 3, 5 + lStep, jade);
  body.rect(18, 38 + lStep, 3, 2, gold);
  body.rect(27, 34, 3, 5 - lStep, jadeSh);
  body.rect(27, 38 - lStep, 3, 2, goldSh);
  body.ellipse(24, 31, 7.2, 5.8, jade);
  body.ellipse(24, 32, 4.4, 4.2, belly);
  // Fluffy golden-cream mane tufts around chest/neck
  for (const [mx, my] of [[18, 24], [22, 25], [26, 25], [30, 24]] as const) {
    body.circle(mx, my, 2.5, maneGold);
  }
  body.addOutline(out);
  // Auspicious jade scale glints
  body.pset(19, 30, gold);
  body.pset(28, 30, gold);
  root.composite(body, 0, bob);

  // Noble Qilin dragon-stag head + branching golden antlers
  const head = new PixelBuffer();
  // Branching golden antlers
  head.line(18, 12, 14, 5, goldSh, 2);
  head.line(15, 8, 12, 7, gold, 1);
  head.line(16, 6, 18, 4, gold, 1);
  head.line(30, 12, 34, 5, goldSh, 2);
  head.line(33, 8, 36, 7, gold, 1);
  head.line(32, 6, 30, 4, gold, 1);
  // Pointed stag ears & flowing mane tufts
  head.tri(15, 16, 12, 11, 18, 13, jade);
  head.tri(33, 16, 36, 11, 30, 13, jade);
  head.ellipse(24, 17.5, 8.2, 6.2, jade);
  // Distinct sculpted Qilin muzzle/snout
  head.ellipse(24, 21.5, 5.2, 2.8, jadeHi);
  head.addOutline(out);

  head.ellipse(22, 15, 5.2, 3.2, jadeHi);
  // Flowing golden whiskers
  head.line(17, 21, 12, 23, gold, 1);
  head.line(31, 21, 36, 23, gold, 1);
  // Bright sparkling eyes
  for (const ex of [20, 28]) {
    head.ellipse(ex, 17, 1.9, 2.2, '#064e3b');
    head.pset(ex - 1, 16, '#ffffff');
    head.pset(ex + 1, 18, '#a7f3d0');
  }
  head.pset(22, 20, out);
  head.pset(26, 20, out);
  head.line(22, 22, 26, 22, out, 1);

  root.composite(head, 0, bob);

  if (f.isAction) {
    root.stamp(6, 7, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    root.stamp(37, 7, SPARKLE_4PT, { W: '#ffffff', Y: '#6ee7b7' });
  }
};

/**
 * 8. Tiểu Thanh Long (`tieu-thanh-long`)
 * Serpentine Eastern Azure Dragon (Thanh Long) — distinct S-curved coiling dragon body
 * (no bat wings!), flowing crimson-gold dorsal mane, deer horns, golden whiskers, & jade orb!
 */
const drawTieuThanhLong: CharacterRenderer = (root, f) => {
  const out = '#1e3a8a';
  const sky = '#0ea5e9';
  const skyHi = '#7dd3fc';
  const skySh = '#0369a1';
  const belly = '#e0f2fe';
  const gold = '#fde047';
  const mane = '#f43f5e';

  const bob = f.bobY;
  const sway = f.isAlt ? 1 : -1;

  // Serpentine S-coil Eastern dragon body + crimson dorsal crest
  const coil = new PixelBuffer();
  coil.line(11, 34 + sway, 17, 38, sky, 5);
  coil.line(17, 38, 29, 38, skySh, 5);
  coil.line(29, 38, 37, 31 - sway, sky, 4);
  coil.line(37, 31 - sway, 39, 25 - sway, skyHi, 2);
  // Crimson flame dorsal fins along coil & tail tip
  coil.tri(10, 33 + sway, 6, 30 + sway, 11, 37 + sway, mane);
  coil.tri(37, 29 - sway, 42, 25 - sway, 39, 32 - sway, gold);
  // Torso neck rising smoothly to head
  coil.ellipse(24, 30, 6.2, 6.8, sky);
  coil.ellipse(24, 31, 3.8, 5.2, belly);
  coil.addOutline(out);
  coil.line(21, 29, 27, 29, skySh, 1);
  coil.line(21, 32, 27, 32, skySh, 1);
  root.composite(coil, 0, bob);

  // Eastern Dragon Head + Crimson Mane + Stag Horns + Long Whiskers
  const head = new PixelBuffer();
  // Branching golden antlers
  head.line(19, 12, 15, 5, gold, 2);
  head.line(16, 7, 13, 6, gold, 1);
  head.line(29, 12, 33, 5, gold, 2);
  head.line(32, 7, 35, 6, gold, 1);
  // Swept crimson dragon mane
  head.tri(16, 15, 11, 11, 16, 19, mane);
  head.tri(32, 15, 37, 11, 32, 19, mane);
  head.ellipse(24, 16, 8.2, 6.0, sky);
  head.ellipse(24, 19.5, 6.2, 3.0, skyHi);
  head.addOutline(out);

  head.ellipse(22, 14, 5.2, 3.2, skyHi);
  // Bright dragon eyes
  for (const ex of [20, 28]) {
    head.circle(ex, 16, 1.8, '#0f172a');
    head.pset(ex - 1, 15, '#ffffff');
    head.pset(ex + 1, 16, '#fde047');
  }
  // Flowing golden dragon whiskers!
  head.line(17, 19, 10, 18 + sway, gold, 1);
  head.line(31, 19, 38, 18 - sway, gold, 1);
  head.pset(22, 19, out);
  head.pset(26, 19, out);
  root.composite(head, 0, bob);

  // Glowing Jade-Cyan Dragon Pearl floated/held at chest!
  const orb = new PixelBuffer();
  const pulse = f.isAction && f.isAlt ? 0.6 : 0;
  orb.circle(24, 29, 4.2 + pulse, '#2dd4bf');
  orb.circle(24, 29, 3.2, '#ccfbf1');
  orb.circle(23, 28, 1.8, '#ffffff');
  orb.ellipse(18.5, 29, 2.2, 1.8, skyHi);
  orb.ellipse(29.5, 29, 2.2, 1.8, sky);
  orb.addOutline(out);
  root.composite(orb, 0, bob);

  if (f.isAction) {
    root.stamp(22, 2, SPARKLE_4PT, { W: '#ffffff', Y: '#5eead4' });
    root.stamp(37, 10, SPARKLE_4PT, { W: '#ffffff', Y: gold });
  }
};

/**
 * 9. Hồ Ly Chín Đuôi (`ho-ly-chin-duoi`)
 * Snow-white mystical Kitsune fox, tall pink-tipped ears, smiling `^ ^` eyes,
 * red ribbon bow collar + golden bell, grand fan of NINE fluffy white-and-pink-tipped tails!
 */
const drawHoLyChinDuoi: CharacterRenderer = (root, f) => {
  const out = '#831843';
  const white = '#ffffff';
  const pinkSoft = '#ffe4e6';
  const pinkTip = '#f472b6';
  const red = '#ef4444';
  const gold = '#facc15';

  const bob = f.bobY;

  // Grand fan of NINE fluffy tails behind!
  const tails = new PixelBuffer();
  const spread = f.isAction ? 1.12 : 1.0;
  const sway = f.isAlt ? 1 : 0;
  const angles = [-1.25, -0.95, -0.65, -0.32, 0, 0.32, 0.65, 0.95, 1.25];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i] * spread;
    const len = i === 4 ? 17 : i % 2 === 0 ? 16 : 15;
    const tx = 24 + Math.sin(a) * len + (i % 2 === 0 ? sway : -sway);
    const ty = 31 - Math.cos(a) * len;
    tails.line(24, 31, tx, ty, i % 2 === 0 ? white : pinkSoft, 3);
    tails.circle(tx, ty, 2.4, pinkTip);
    tails.circle(tx - Math.sin(a) * 1.5, ty + Math.cos(a) * 1.5, 2.2, white);
  }
  tails.addOutline(out);
  root.composite(tails, 0, bob);

  // Graceful seated white fox body
  const body = new PixelBuffer();
  body.ellipse(24, 32, 6.2, 6.5, white);
  body.ellipse(24, 33, 4.2, 4.5, pinkSoft);
  // Front paws
  body.ellipse(20.5, 38, 2.2, 1.8, white);
  body.ellipse(27.5, 38, 2.2, 1.8, white);
  body.addOutline(out);
  // Red ribbon bow collar + golden bell
  body.rect(19, 24, 10, 2, red);
  body.tri(18, 23, 22, 25, 18, 27, red);
  body.tri(30, 23, 26, 25, 30, 27, red);
  body.circle(24, 26, 1.6, gold);
  body.pset(23, 25, '#ffffff');
  root.composite(body, 0, bob);

  // Kitsune Head + Tall Ears
  const head = new PixelBuffer();
  head.ellipse(24, 18, 7.6, 5.8, white);
  head.ellipse(25, 20, 5.5, 3.5, pinkSoft);
  // Tall pointed fox ears
  head.tri(16, 15, 16, 6, 21, 12, white);
  head.tri(32, 15, 32, 6, 27, 12, white);
  // Pink ear tips
  head.tri(16, 9, 16, 6, 18.5, 9, pinkTip);
  head.tri(32, 9, 32, 6, 29.5, 9, pinkTip);
  head.addOutline(out);
  // Inner ear pink
  head.tri(17.5, 14, 17.5, 10, 19.8, 13, '#fbcfe8');
  head.tri(30.5, 14, 30.5, 10, 28.2, 13, '#fbcfe8');

  // Happy smiling pink-lashed crescent eyes `^ ^`
  for (const ex of [20, 28]) {
    head.pset(ex - 1, 17, '#be185d');
    head.pset(ex, 16, '#be185d');
    head.pset(ex + 1, 17, '#be185d');
  }
  // Rosy blush & tiny pink nose
  head.rect(17, 18, 2, 1, '#fda4af');
  head.rect(29, 18, 2, 1, '#fda4af');
  head.rect(23, 19, 2, 1, '#fb7185');
  head.pset(24, 20, out);

  root.composite(head, 0, bob);

  if (f.isAction) {
    // Floating sakura petals
    root.rect(7, f.isAlt ? 11 : 13, 2, 2, pinkTip);
    root.rect(39, f.isAlt ? 14 : 11, 2, 2, '#fbcfe8');
    root.pset(13, 5, '#fbcfe8');
    root.pset(34, 6, pinkTip);
  }
};

/**
 * 10. Tiểu Phượng Hoàng (`tieu-phuong-hoang`)
 * Graceful crested crimson-gold Phoenix with 3 sweeping crest plumes,
 * arched layered flame wings, sleek chest, and long flowing golden-red tail ribbons!
 */
const drawTieuPhuongHoang: CharacterRenderer = (root, f) => {
  const out = '#7c2d12';
  const crimson = '#dc2626';
  const orange = '#f97316';
  const gold = '#fde047';
  const amber = '#fbbf24';

  const bob = f.bobY;
  const wave = f.isAlt ? 1 : -1;

  // Sweeping flowing triple Phoenix tail ribbons behind!
  const tail = new PixelBuffer();
  tail.line(22, 34, 15, 42 + wave, crimson, 2);
  tail.circle(14, 42 + wave, 1.8, gold);
  tail.line(24, 34, 24, 43, orange, 2);
  tail.circle(24, 43, 1.8, gold);
  tail.line(26, 34, 33, 42 - wave, crimson, 2);
  tail.circle(34, 42 - wave, 1.8, gold);
  tail.addOutline(out);
  root.composite(tail, 0, bob);

  // Graceful arched Phoenix fire-wings
  const wings = new PixelBuffer();
  const lift = f.isAction ? -3 : f.isAlt ? -1 : 0;
  wings.tri(18, 26, 4, 13 + lift, 11, 24 + lift, crimson);
  wings.tri(18, 27, 7, 17 + lift, 14, 26 + lift, orange);
  wings.tri(18, 28, 11, 21 + lift, 16, 27 + lift, gold);
  wings.tri(30, 26, 44, 13 + lift, 37, 24 + lift, crimson);
  wings.tri(30, 27, 41, 17 + lift, 34, 26 + lift, orange);
  wings.tri(30, 28, 37, 21 + lift, 32, 27 + lift, gold);
  wings.addOutline(out);
  root.composite(wings, 0, bob);

  // Sleek Phoenix torso + talons + noble crested head
  const bird = new PixelBuffer();
  bird.rect(20, 35, 2, 3, amber);
  bird.rect(19, 38, 3, 1, amber);
  bird.rect(26, 35, 2, 3, amber);
  bird.rect(26, 38, 3, 1, amber);
  bird.ellipse(24, 29, 6.2, 6.4, crimson);
  bird.ellipse(24, 30, 4.0, 4.6, orange);
  bird.ellipse(24, 30, 2.4, 3.0, gold);
  bird.ellipse(24, 18.5, 6.2, 5.2, orange);
  bird.ellipse(24, 16.5, 5.2, 3.2, crimson);
  // Swept-back triple royal crest plumes!
  bird.line(23, 14, 17, 6, gold, 2);
  bird.line(24, 13, 24, 4, gold, 2);
  bird.line(25, 14, 31, 6, crimson, 2);
  bird.pset(24, 4, '#ffffff');
  bird.addOutline(out);

  // Fierce amber eyes & curved golden beak
  bird.ellipse(20.5, 18, 1.5, 1.8, '#0f172a');
  bird.ellipse(27.5, 18, 1.5, 1.8, '#0f172a');
  bird.pset(20, 17, '#ffffff');
  bird.pset(27, 17, '#ffffff');
  bird.tri(22.5, 20, 25.5, 20, 24, 23, gold);
  bird.pset(24, 23, amber);

  root.composite(bird, 0, bob);

  if (f.isAction) {
    root.stamp(6, 7, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    root.stamp(37, 7, SPARKLE_4PT, { W: '#ffffff', Y: '#f97316' });
  }
};

/**
 * 11. Mèo Thần Tài (`meo-than-tai`)
 * Cute Calico Maneki-Neko (cream-white with orange & dark chocolate patches),
 * red collar + big golden bell, white angel wings on back, waving raised lucky paw!
 */
const drawMeoThanTai: CharacterRenderer = (root, f) => {
  const out = '#451a03';
  const cream = '#fffbeb';
  const creamSh = '#fef3c7';
  const orange = '#f97316';
  const choco = '#57534e';
  const red = '#ef4444';
  const gold = '#fbbf24';
  const wingSky = '#e0f2fe';

  const bob = f.bobY;

  // Cute White Angel Wings behind shoulders
  const wings = new PixelBuffer();
  const flap = f.isAlt ? -2 : 0;
  wings.ellipse(11, 25 + flap, 5.2, 3.2, '#ffffff');
  wings.ellipse(10, 26 + flap, 4.0, 2.0, wingSky);
  wings.ellipse(37, 25 + flap, 5.2, 3.2, '#ffffff');
  wings.ellipse(38, 26 + flap, 4.0, 2.0, wingSky);
  wings.addOutline(out);
  root.composite(wings, 0, bob);

  // Plump Maneki-Neko body & raised waving paw
  const cat = new PixelBuffer();
  cat.ellipse(24, 31, 8.2, 7.2, cream);
  cat.ellipse(24, 33, 6.2, 4.5, creamSh);
  // Bottom seated paws
  cat.ellipse(19, 38, 2.6, 1.8, cream);
  cat.ellipse(29, 38, 2.6, 1.8, cream);
  // Left resting paw
  cat.ellipse(17, 30, 2.3, 3.0, cream);
  // Right raised waving lucky paw!
  const waveY = f.isAction ? (f.isAlt ? 16 : 19) : f.isAlt ? 18 : 20;
  cat.line(30, 28, 34, waveY, cream, 4);
  cat.circle(34, waveY, 2.6, cream);

  // Head + ears
  cat.ellipse(24, 18, 8.6, 6.6, cream);
  cat.tri(15, 15, 16, 8, 21, 12, orange);
  cat.tri(33, 15, 32, 8, 27, 12, choco);
  cat.addOutline(out);

  // Calico forehead patches!
  cat.ellipse(18, 14, 3.5, 2.2, orange);
  cat.ellipse(30, 14, 3.5, 2.2, choco);
  // Inner pink ears
  cat.tri(16.5, 14, 17, 10, 19, 13, '#fda4af');
  cat.tri(31.5, 14, 31, 10, 29, 13, '#fda4af');

  // Red collar & big golden bell
  cat.rect(18, 24, 12, 2, red);
  cat.circle(24, 26, 2.2, gold);
  cat.pset(23, 25, '#ffffff');
  cat.pset(24, 27, out);

  // Happy eyes, pink blush cheeks & `:3` mouth
  for (const ex of [20, 28]) {
    cat.circle(ex, 17, 1.4, out);
    cat.pset(ex - 1, 16, '#ffffff');
  }
  cat.rect(17, 19, 2, 1, '#fda4af');
  cat.rect(29, 19, 2, 1, '#fda4af');
  cat.pset(24, 18, '#fb7185');
  cat.pset(22, 20, out);
  cat.pset(24, 20, out);
  cat.pset(26, 20, out);
  // Pink paw pad on raised lucky paw
  cat.pset(34, waveY, '#fda4af');

  root.composite(cat, 0, bob);

  if (f.isAction) {
    root.stamp(35, 7, SPARKLE_4PT, { W: '#ffffff', Y: '#fbbf24' });
    root.stamp(8, 10, SPARKLE_4PT, { W: '#ffffff', Y: '#fbbf24' });
  }
};

/**
 * 12. Robot Thú Cưng (`robot-thu-cung`)
 * Sleek white-silver chibi robo-kitty, cat ears with cyan LED accents,
 * glossy dark navy face screen displaying glowing cyan `^w^` eyes, cyan heart chest core!
 */
const drawRobotThuCung: CharacterRenderer = (root, f) => {
  const out = '#0f172a';
  const armor = '#e2e8f0';
  const armorHi = '#f8fafc';
  const armorSh = '#94a3b8';
  const joint = '#334155';
  const screen = '#0f172a';
  const cyan = '#22d3ee';
  const cyanHi = '#a5f3fc';

  const bob = f.bobY;

  // Metallic tail with glowing cyan tip
  const tail = new PixelBuffer();
  const tailY = f.isAlt ? -2 : 0;
  tail.line(31, 34, 37, 30 + tailY, armorSh, 2);
  tail.circle(38, 28 + tailY, 2.0, cyan);
  tail.addOutline(out);
  root.composite(tail, 0, bob);

  // Articulated robo-kitty torso & limbs
  const body = new PixelBuffer();
  const lStep = f.isWalk ? (f.isAlt ? -1 : 1) : 0;
  // Legs + joints
  body.rect(19, 34, 3, 2, joint);
  body.rect(18, 36 + lStep, 4, 4, armor);
  body.rect(26, 34, 3, 2, joint);
  body.rect(26, 36 - lStep, 4, 4, armorSh);
  // Rounded silver torso
  body.ellipse(24, 30, 7.2, 6.0, armor);
  body.ellipse(22, 28, 4.5, 3.5, armorHi);
  // Arms with dark joints
  body.rect(15, 26, 2, 2, joint);
  body.ellipse(14, 30, 2.0, 2.8, armorHi);
  body.rect(31, 26, 2, 2, joint);
  body.ellipse(34, 30, 2.0, 2.8, armor);
  body.addOutline(out);

  // Glowing cyan heart/chest reactor core!
  const coreColor = f.isAction && f.isAlt ? cyanHi : cyan;
  body.rect(22, 29, 2, 2, coreColor);
  body.rect(25, 29, 2, 2, coreColor);
  body.rect(22, 30, 5, 2, coreColor);
  body.rect(23, 32, 3, 1, coreColor);
  body.pset(24, 33, coreColor);
  body.pset(23, 30, '#ffffff');
  root.composite(body, 0, bob);

  // Sleek robo-kitty helmet + cat ears + cyan LED accents
  const head = new PixelBuffer();
  head.ellipse(24, 17, 9.2, 7.2, armor);
  head.ellipse(21, 14, 6.0, 4.0, armorHi);
  // Cat ears
  head.tri(15, 14, 15, 7, 20, 11, armor);
  head.tri(33, 14, 33, 7, 28, 11, armorSh);
  // Top antenna
  head.rect(23, 7, 2, 3, joint);
  head.circle(24, 6, 1.4, cyan);
  head.addOutline(out);

  // Cyan LED bars inside robo-ears
  head.line(16, 12, 17, 9, cyan, 1);
  head.line(32, 12, 31, 9, cyan, 1);

  // Glossy DARK NAVY FACE SCREEN
  head.ellipse(24, 17.5, 6.8, 4.4, screen);
  head.rect(18, 14, 12, 7, screen);
  // Subtle screen glass glint
  head.pset(19, 15, '#1e293b');
  head.pset(20, 14, '#334155');

  // Bright glowing CYAN PIXEL `^w^` EYES!
  const eyeC = f.isAction && f.isAlt ? '#ffffff' : cyan;
  // Left `^`
  head.pset(19, 17, eyeC);
  head.pset(20, 16, eyeC);
  head.pset(21, 17, eyeC);
  // Right `^`
  head.pset(27, 17, eyeC);
  head.pset(28, 16, eyeC);
  head.pset(29, 17, eyeC);
  // Center `w`
  head.pset(22, 18, cyanHi);
  head.pset(23, 19, cyanHi);
  head.pset(24, 18, cyanHi);
  head.pset(25, 19, cyanHi);
  head.pset(26, 18, cyanHi);

  root.composite(head, 0, bob);

  if (f.isAction) {
    // Holo scan pixels & sparkle
    root.line(11, f.isAlt ? 15 : 22, 13, f.isAlt ? 15 : 22, cyan, 1);
    root.line(35, f.isAlt ? 22 : 15, 37, f.isAlt ? 22 : 15, cyan, 1);
    root.stamp(35, 6, SPARKLE_4PT, { W: '#ffffff', Y: cyan });
  }
};

const CHARACTER_RENDERERS: Record<CharacterId, CharacterRenderer> = {
  'meo-huh': drawMeoHuh,
  'shiba-wheelchair': drawShibaWheelchair,
  'vit-cam-dao': drawVitCamDao,
  'capybara-chill': drawCapybaraChill,
  'cheems-buff': drawCheemsBuff,
  'meo-bongo': drawMeoBongo,
  'tieu-ky-lan': drawTieuKyLan,
  'tieu-thanh-long': drawTieuThanhLong,
  'ho-ly-chin-duoi': drawHoLyChinDuoi,
  'tieu-phuong-hoang': drawTieuPhuongHoang,
  'meo-than-tai': drawMeoThanTai,
  'robot-thu-cung': drawRobotThuCung,
  ...CHARACTER_RENDERERS_BATCH_1,
  ...CHARACTER_RENDERERS_BATCH_2,
  ...CHARACTER_RENDERERS_BATCH_3,
  ...CHARACTER_RENDERERS_BATCH_4,
  ...CHARACTER_RENDERERS_BATCH_5,
  ...CHARACTER_RENDERERS_BATCH_6,
  ...CHARACTER_RENDERERS_BATCH_7,
  ...CHARACTER_RENDERERS_BATCH_8,
  ...CHARACTER_RENDERERS_BATCH_9,
};

// ============================================================================
// High-Resolution 48x48 Accessories, Locomotion Props & Combined Forms
// ============================================================================

function drawBackCombineAndLocomotion(
  root: PixelBuffer,
  locomotion: LocomotionMode,
  combinedForm: CombineFormId | null | undefined,
  anchor: CharacterAnchor,
  flags: FrameFlags
): void {
  if (combinedForm === 'dragon-lord') {
    const wings = new PixelBuffer();
    wings.tri(15, 22, 2, 11, 5, 27, '#581c87');
    wings.tri(14, 24, 5, 16, 9, 28, '#3b0764');
    wings.line(2, 11, 13, 21, '#dc2626', 1);
    wings.tri(33, 22, 46, 11, 43, 27, '#581c87');
    wings.tri(34, 24, 43, 16, 39, 28, '#3b0764');
    wings.line(46, 11, 35, 21, '#dc2626', 1);
    wings.addOutline('#0f172a');
    root.composite(wings, 0, 0);
  } else if (combinedForm === 'zen-capybara') {
    const aura = new PixelBuffer();
    const fy = anchor.feetRow - 2;
    aura.ellipse(24, fy, 17, 4, '#22c55e');
    aura.ellipse(24, fy - 1, 14, 3, '#86efac');
    // Lotus petals flanking
    aura.tri(9, fy, 5, fy - 6, 13, fy - 2, '#f472b6');
    aura.tri(39, fy, 43, fy - 6, 35, fy - 2, '#f472b6');
    aura.addOutline('#14532d');
    root.composite(aura, 0, 0);
  }

  drawBackMount(root, locomotion, anchor, flags);
}

function drawFrontCombineOverlay(
  root: PixelBuffer,
  combinedForm: CombineFormId | null | undefined,
  anchor: CharacterAnchor
): void {
  if (!combinedForm) return;
  const layer = new PixelBuffer();

  if (combinedForm === 'loaf-cat') {
    // Hollow toasted bread slice collar framing cleanly AROUND the spirit's face!
    const cy = anchor.eyeRow + 1;
    const cx = Math.round(anchor.eyeCenterCol);
    // Draw outer bread crust + warm golden slice ONLY around the perimeter, keeping center transparent
    for (let py = cy - 10; py <= cy + 9; py++) {
      for (let px = cx - 12; px <= cx + 12; px++) {
        const dx = (px - cx) / 12.2;
        const dyTop = py < cy ? (py - cy) / 10.2 : 0;
        const insideOuter =
          py < cy ? dx * dx + dyTop * dyTop <= 1.0 : Math.abs(px - cx) <= 11 && py <= cy + 8;
        if (!insideOuter) continue;
        // Clear inner face oval cutout (rx=7.2, ry=6.0)
        const ix = (px - cx) / 7.2;
        const iy = (py - cy) / 6.0;
        if (ix * ix + iy * iy <= 1.0) continue;
        const isCrust =
          py < cy
            ? dx * dx + dyTop * dyTop >= 0.72
            : Math.abs(px - cx) >= 9 || py >= cy + 6;
        layer.pset(px, py, isCrust ? '#b45309' : '#fde68a');
      }
    }
    layer.addOutline('#451a03');
  } else if (combinedForm === 'knight-duck') {
    const hy = anchor.headTopRow;
    const cx = Math.round(anchor.eyeCenterCol);
    // Medieval visored steel knight helm with dark T-slit visor & sweeping cyan crest plume
    layer.ellipse(cx, hy + 2, 9.8, 5.0, '#94a3b8');
    layer.rect(cx - 8, hy + 2, 16, 4, '#64748b');
    layer.rect(cx - 6, hy - 1, 12, 3, '#e2e8f0');
    // Sweeping cyan crest plume
    layer.tri(cx - 2, hy - 1, cx - 5, hy - 7, cx + 4, hy - 2, '#38bdf8');
    layer.tri(cx, hy - 2, cx + 6, hy - 6, cx + 7, hy - 1, '#0ea5e9');
    layer.addOutline('#0f172a');
    // Dark T-visor slit
    layer.rect(cx - 6, hy + 3, 12, 1, '#0f172a');
    layer.rect(cx - 1, hy + 3, 2, 3, '#0f172a');
  } else if (combinedForm === 'zen-capybara') {
    const hy = anchor.headTopRow - 2;
    const cx = anchor.eyeCenterCol;
    // Floating blooming lotus blossom crown
    layer.rect(cx - 5, hy, 10, 2, '#22c55e');
    layer.tri(cx - 5, hy, cx - 7, hy - 4, cx - 2, hy, '#f472b6');
    layer.tri(cx + 5, hy, cx + 7, hy - 4, cx + 2, hy, '#f472b6');
    layer.tri(cx - 3, hy, cx, hy - 5, cx + 3, hy, '#fbcfe8');
    layer.pset(cx, hy - 2, '#fde047');
    layer.addOutline('#14532d');
  } else if (combinedForm === 'dragon-lord') {
    const hy = anchor.headTopRow - 1;
    const cx = anchor.eyeCenterCol;
    // Obsidian horned crown
    layer.rect(cx - 7, hy, 14, 3, '#3b0764');
    layer.tri(cx - 7, hy, cx - 9, hy - 6, cx - 4, hy, '#a855f7');
    layer.tri(cx + 7, hy, cx + 9, hy - 6, cx + 4, hy, '#a855f7');
    layer.rect(cx - 1, hy, 2, 2, '#f43f5e');
    layer.addOutline('#0f172a');
  }

  root.composite(layer, 0, 0);
}

function drawFrontLocomotion(
  root: PixelBuffer,
  locomotion: LocomotionMode,
  characterId: CharacterId,
  anchor: CharacterAnchor,
  flags: FrameFlags
): void {
  drawFrontMount(root, locomotion, characterId, anchor, flags);
}

function drawGlasses(root: PixelBuffer, glasses: GlassesId, anchor: CharacterAnchor): void {
  if (glasses === 'none') return;
  const layer = new PixelBuffer();
  const cx = Math.round(anchor.eyeCenterCol);
  const y0 = anchor.eyeRow;

  if (glasses === 'shades') {
    layer.rect(cx - 8, y0 - 1, 7, 4, '#09090b');
    layer.rect(cx - 1, y0, 2, 1, '#18181b');
    layer.rect(cx + 1, y0 - 1, 7, 4, '#09090b');
    // Gloss reflection
    layer.pset(cx - 6, y0, '#e2e8f0');
    layer.pset(cx - 5, y0 + 1, '#38bdf8');
    layer.pset(cx + 3, y0, '#e2e8f0');
    layer.pset(cx + 4, y0 + 1, '#38bdf8');
  } else if (glasses === 'pixel') {
    // Classic Deal-With-It stepped pixel shades
    layer.rect(cx - 9, y0 - 1, 18, 2, '#020617');
    layer.rect(cx - 8, y0 + 1, 6, 2, '#020617');
    layer.rect(cx + 2, y0 + 1, 6, 2, '#020617');
    layer.rect(cx - 6, y0, 2, 1, '#ffffff');
    layer.rect(cx + 4, y0, 2, 1, '#ffffff');
  }

  root.composite(layer, 0, 0);
}

function drawHat(root: PixelBuffer, hat: HatId, anchor: CharacterAnchor): void {
  if (hat === 'none') return;
  const layer = new PixelBuffer();
  const cx = Math.round(anchor.eyeCenterCol);
  const top = anchor.headTopRow;

  if (hat === 'party') {
    layer.tri(cx - 5, top, cx, top - 9, cx + 5, top, '#f43f5e');
    layer.rect(cx - 3, top - 3, 6, 1, '#fde047');
    layer.rect(cx - 2, top - 6, 4, 1, '#38bdf8');
    layer.circle(cx, top - 9, 1.5, '#ffffff');
    layer.addOutline('#1e293b');
  } else if (hat === 'crown') {
    layer.rect(cx - 6, top - 3, 12, 3, '#f59e0b');
    layer.tri(cx - 6, top - 3, cx - 6, top - 7, cx - 2, top - 3, '#fbbf24');
    layer.tri(cx - 2, top - 3, cx, top - 8, cx + 2, top - 3, '#fde047');
    layer.tri(cx + 2, top - 3, cx + 6, top - 7, cx + 6, top - 3, '#fbbf24');
    layer.addOutline('#451a03');
    layer.pset(cx, top - 2, '#ef4444');
    layer.pset(cx - 4, top - 2, '#38bdf8');
    layer.pset(cx + 4, top - 2, '#38bdf8');
  } else if (hat === 'wizard') {
    layer.ellipse(cx, top, 8.5, 1.5, '#312e81');
    layer.tri(cx - 5, top - 1, cx + 1, top - 9, cx + 5, top - 1, '#4338ca');
    layer.line(cx + 1, top - 9, cx + 5, top - 7, '#4f46e5', 2);
    layer.rect(cx - 5, top - 2, 10, 1, '#fbbf24');
    layer.addOutline('#0f172a');
  } else if (hat === 'tangerine') {
    layer.ellipse(cx, top - 3, 3.2, 2.5, '#f97316');
    layer.pset(cx - 1, top - 4, '#fde047');
    layer.tri(cx, top - 6, cx + 3, top - 8, cx + 4, top - 6, '#22c55e');
    layer.addOutline('#451a03');
  }

  root.composite(layer, 0, 0);
}

function drawHeldItem(root: PixelBuffer, held: HeldId, anchor: CharacterAnchor): void {
  if (held === 'none') return;
  const layer = new PixelBuffer();
  const hx = anchor.handCol;
  const hy = anchor.handRow;

  if (held === 'boba') {
    layer.rect(hx + 1, hy - 8, 2, 5, '#ec4899');
    layer.rect(hx - 2, hy - 4, 7, 8, '#fef3c7');
    layer.rect(hx - 2, hy + 1, 7, 3, '#d97706');
    layer.rect(hx - 3, hy - 5, 9, 2, '#f8fafc');
    layer.addOutline('#292524');
    // Tapioca pearls
    layer.pset(hx, hy + 2, '#1c1917');
    layer.pset(hx + 2, hy + 3, '#1c1917');
    layer.pset(hx + 4, hy + 2, '#1c1917');
  } else if (held === 'keyboard') {
    // Wider angled RGB mechanical keyboard with multi-row keycaps!
    layer.rect(hx - 6, hy - 3, 14, 7, '#0f172a');
    layer.rect(hx - 5, hy - 2, 12, 5, '#1e293b');
    layer.addOutline('#020617');
    layer.rect(hx - 4, hy - 2, 2, 1, '#38bdf8');
    layer.rect(hx - 1, hy - 2, 2, 1, '#f472b6');
    layer.rect(hx + 2, hy - 2, 2, 1, '#4ade80');
    layer.rect(hx + 5, hy - 2, 2, 1, '#facc15');
    layer.rect(hx - 4, hy, 2, 1, '#a855f7');
    layer.rect(hx - 1, hy, 2, 1, '#38bdf8');
    layer.rect(hx + 2, hy, 2, 1, '#f43f5e');
    layer.rect(hx + 5, hy, 2, 1, '#22c55e');
    layer.rect(hx - 3, hy + 2, 8, 1, '#f8fafc');
  } else if (held === 'sword') {
    // Authentic WOODEN sword ("Kiếm Gỗ"): warm carved oak blade, walnut crossguard, red leather wrap!
    layer.rect(hx + 1, hy - 12, 3, 11, '#d97706');
    layer.tri(hx + 1, hy - 12, hx + 2, hy - 15, hx + 3, hy - 12, '#fde68a');
    layer.line(hx + 1, hy - 11, hx + 1, hy - 2, '#f59e0b', 1);
    layer.line(hx + 3, hy - 11, hx + 3, hy - 2, '#92400e', 1);
    layer.rect(hx - 2, hy - 1, 9, 2, '#78350f');
    layer.rect(hx + 1, hy + 1, 3, 4, '#dc2626');
    layer.rect(hx + 1, hy + 4, 3, 1, '#78350f');
    layer.addOutline('#451a03');
  } else if (held === 'pencil') {
    // Classic diagonal #2 yellow wooden pencil with pink eraser, silver ferrule & sharpened graphite tip
    layer.line(hx - 1, hy - 11, hx + 4, hy - 1, '#facc15', 3);
    layer.line(hx - 2, hy - 13, hx - 1, hy - 11, '#fb7185', 3); // pink eraser
    layer.line(hx - 1, hy - 11, hx, hy - 9, '#cbd5e1', 3); // silver ferrule
    layer.tri(hx + 3, hy - 1, hx + 6, hy - 1, hx + 6, hy + 2, '#fed7aa'); // wood cone
    layer.addOutline('#1e293b');
    layer.pset(hx + 6, hy + 2, '#0f172a'); // graphite tip
  }

  root.composite(layer, 0, 0);
}

function getRiderVerticalOffset(locomotion: LocomotionMode): number {
  switch (locomotion) {
    case 'superman':
      return -7;
    case 'flying-slipper':
    case 'toilet-jet':
      return -4;
    case 'plastic-chair':
      return -3;
    case 'rocket-wheelchair':
    case 'skateboard':
      return -2;
    case 'ufo-abduct':
      return 3;
    default:
      return 0;
  }
}

function renderAvatarToCanvas(
  ctx: CanvasRenderingContext2D,
  params: AvatarSpriteKeyParams,
  pixelOffsetX = 0,
  pixelOffsetY = 0
): void {
  const spec = getCharacterById(params.characterId);
  const anchor = CHARACTER_ANCHORS[spec.id] ?? CHARACTER_ANCHORS['meo-huh'];
  const locomotion = params.locomotion ?? 'walk';
  const hat = params.hat ?? 'none';
  const glasses = params.glasses ?? 'none';
  const held = params.held ?? 'none';
  const combinedForm = params.combinedForm ?? null;

  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.imageSmoothingEnabled = false;

  const buf = scratchCompositeBuf;
  buf.clear();
  const flags = getFrameFlags(params.frame);
  const riderOffsetY = getRiderVerticalOffset(locomotion);
  let riderAnchor: CharacterAnchor;
  if (riderOffsetY === 0) {
    riderAnchor = anchor;
  } else {
    scratchRiderAnchor.headTopRow = anchor.headTopRow + riderOffsetY;
    scratchRiderAnchor.eyeRow = anchor.eyeRow + riderOffsetY;
    scratchRiderAnchor.eyeCenterCol = anchor.eyeCenterCol;
    scratchRiderAnchor.handCol = anchor.handCol;
    scratchRiderAnchor.handRow = anchor.handRow + riderOffsetY;
    scratchRiderAnchor.feetRow = anchor.feetRow + riderOffsetY;
    riderAnchor = scratchRiderAnchor;
  }

  drawBackCombineAndLocomotion(buf, locomotion, combinedForm, anchor, flags);
  const drawHdChar = HD_CHARACTER_RENDERERS[spec.id];
  if (drawHdChar) {
    buf.blit(ctx, PX, pixelOffsetX, pixelOffsetY);
    scratchHdCharBuf.clear();
    drawHdChar(scratchHdCharBuf, flags);
    scratchHdCharBuf.blit(
      ctx,
      HD_PX,
      Math.round((pixelOffsetX * PX) / HD_PX),
      Math.round(((pixelOffsetY + riderOffsetY) * PX) / HD_PX)
    );
    buf.clear();
  } else {
    const charBuf = scratchCharBuf;
    charBuf.clear();
    const drawChar = CHARACTER_RENDERERS[spec.id] ?? drawMeoHuh;
    drawChar(charBuf, flags);
    buf.composite(charBuf, 0, riderOffsetY);
  }
  drawFrontCombineOverlay(buf, combinedForm, riderAnchor);
  drawFrontLocomotion(buf, locomotion, spec.id, anchor, flags);
  drawGlasses(buf, glasses, riderAnchor);
  drawHat(buf, hat, riderAnchor);
  drawHeldItem(buf, held, riderAnchor);

  buf.blit(ctx, PX, pixelOffsetX, pixelOffsetY);
}

// ============================================================================
// 12 Bespoke 24x24 Pixel Art Emotes (`96x96` PNG Data URLs)
// ============================================================================

function renderEmoteBuffer(emoteId: EmoteId, step: number): PixelBuffer {
  const batch1 = renderEmoteBatch1(emoteId, step);
  if (batch1) return batch1;
  const batch2 = renderEmoteBatch2(emoteId, step);
  if (batch2) return batch2;
  const batch3 = renderEmoteBatch3(emoteId, step);
  if (batch3) return batch3;
  const batch4 = renderEmoteBatch4(emoteId, step);
  if (batch4) return batch4;
  const batch5 = renderEmoteBatch5(emoteId, step);
  if (batch5) return batch5;
  const batch6 = renderEmoteBatch6(emoteId, step);
  if (batch6) return batch6;
  const batch7 = renderEmoteBatch7(emoteId, step);
  if (batch7) return batch7;
  const batch8 = renderEmoteBatch8(emoteId, step);
  if (batch8) return batch8;

  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const bob = step === 1 ? -1 : 0;

  switch (emoteId) {
    case 'question': {
      const q = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Bold gold/amber `?`
      q.rect(8, 4 + bob, 8, 3, '#fde047');
      q.rect(7, 5 + bob, 3, 3, '#f59e0b');
      q.rect(14, 5 + bob, 3, 5, '#fde047');
      q.rect(11, 9 + bob, 4, 3, '#f59e0b');
      q.rect(10, 12 + bob, 3, 3, '#fde047');
      q.rect(10, 17 + bob, 3, 3, '#fde047');
      q.pset(9, 5 + bob, '#ffffff');
      q.pset(11, 17 + bob, '#ffffff');
      q.addOutline('#422006');
      // Cyan & white pixel sparkles
      q.pset(4, 6 - bob, '#38bdf8');
      q.pset(19, 12 + bob, '#38bdf8');
      q.pset(18, 4 - bob, '#ffffff');
      q.pset(5, 16 + bob, '#fde047');
      buf.composite(q, 0, 0);
      break;
    }

    case 'laugh': {
      const face = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      face.circle(12, 12 + bob, 8.2, '#facc15');
      face.circle(10, 10 + bob, 5.0, '#fde047');
      face.addOutline('#422006');
      // Squeezed `> <` laughing eyes
      face.pset(7, 9 + bob, '#1c1917');
      face.pset(8, 10 + bob, '#1c1917');
      face.pset(7, 11 + bob, '#1c1917');
      face.pset(17, 9 + bob, '#1c1917');
      face.pset(16, 10 + bob, '#1c1917');
      face.pset(17, 11 + bob, '#1c1917');
      // Big open laughing mouth
      face.rect(8, 13 + bob, 8, 4, '#7f1d1d');
      face.rect(9, 13 + bob, 6, 1, '#ffffff');
      face.rect(10, 15 + bob, 4, 2, '#ef4444');
      // Gushing cyan-blue tears left & right!
      face.line(6, 11 + bob, 2, 14 + bob, '#38bdf8', 2);
      face.pset(3, 13 + bob, '#bae6fd');
      face.line(18, 11 + bob, 22, 14 + bob, '#38bdf8', 2);
      face.pset(21, 13 + bob, '#bae6fd');
      buf.composite(face, 0, 0);
      break;
    }

    case 'thumbsup': {
      const hand = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Blue sleeve cuff
      hand.rect(4, 13 + bob, 4, 7, '#38bdf8');
      hand.rect(4, 13 + bob, 4, 2, '#7dd3fc');
      // Thumb pointing up
      hand.rect(10, 4 + bob, 4, 7, '#fde047');
      hand.rect(11, 5 + bob, 2, 4, '#fef9c3');
      // Palm & curled fingers
      hand.rect(8, 10 + bob, 11, 9, '#facc15');
      hand.rect(17, 10 + bob, 3, 2, '#f59e0b');
      hand.rect(17, 13 + bob, 3, 2, '#f59e0b');
      hand.rect(16, 16 + bob, 3, 2, '#f59e0b');
      hand.addOutline('#422006');
      // Shine rays
      if (step === 1) {
        hand.pset(7, 5, '#ffffff');
        hand.pset(16, 4, '#ffffff');
        hand.pset(21, 8, '#fde047');
      }
      buf.composite(hand, 0, 0);
      break;
    }

    case 'heart': {
      const h = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      const r = step === 1 ? 4.4 : 3.9;
      h.circle(8, 9, r, '#f43f5e');
      h.circle(16, 9, r, '#f43f5e');
      h.tri(4, 10, 20, 10, 12, step === 1 ? 21 : 20, '#e11d48');
      h.addOutline('#881337');
      // Multi-shaded interior highlight
      h.circle(7, 8, 1.5, '#fb7185');
      h.pset(6, 7, '#ffffff');
      h.pset(7, 7, '#ffffff');
      if (step === 1) {
        h.pset(3, 5, '#fda4af');
        h.pset(20, 5, '#fda4af');
      }
      buf.composite(h, 0, 0);
      break;
    }

    case 'angry': {
      const a = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Cross-vein anger mark `💢`
      // Top-left & bottom-right curved brackets
      a.line(6, 5 + bob, 10, 9 + bob, '#ef4444', 2);
      a.line(6, 9 + bob, 9, 9 + bob, '#ef4444', 2);
      a.line(14, 5 + bob, 18, 9 + bob, '#ef4444', 2);
      a.line(14, 9 + bob, 14, 5 + bob, '#ef4444', 2);
      a.line(6, 15 + bob, 10, 19 + bob, '#ef4444', 2);
      a.line(10, 15 + bob, 10, 19 + bob, '#ef4444', 2);
      a.line(14, 15 + bob, 18, 19 + bob, '#ef4444', 2);
      a.line(14, 15 + bob, 18, 15 + bob, '#ef4444', 2);
      // Inner highlight
      a.pset(8, 7 + bob, '#fca5a5');
      a.pset(16, 17 + bob, '#fca5a5');
      a.addOutline('#7f1d1d');
      // Steam puffs
      a.circle(4, 5 - bob, 1.5, '#f8fafc');
      a.circle(20, 18 + bob, 1.6, '#cbd5e1');
      buf.composite(a, 0, 0);
      break;
    }

    case 'zzz': {
      const z = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Large top-right 'Z'
      z.rect(13, 4 + bob, 7, 2, '#a78bfa');
      z.line(19, 6 + bob, 13, 10 + bob, '#818cf8', 2);
      z.rect(13, 10 + bob, 7, 2, '#a78bfa');
      // Medium middle 'z'
      z.rect(8, 11 - bob, 5, 1, '#38bdf8');
      z.line(12, 12 - bob, 8, 15 - bob, '#38bdf8', 1);
      z.rect(8, 15 - bob, 5, 1, '#38bdf8');
      // Small bottom-left 'z'
      z.rect(4, 17 + bob, 4, 1, '#bae6fd');
      z.line(7, 18 + bob, 4, 20 + bob, '#bae6fd', 1);
      z.rect(4, 20 + bob, 4, 1, '#bae6fd');
      z.addOutline('#1e1b4b');
      // Star dot
      z.pset(6, 5, '#fde047');
      buf.composite(z, 0, 0);
      break;
    }

    case 'dance': {
      const d = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Neon disco double eighth note
      d.rect(9, 5 + bob, 10, 3, '#f472b6');
      d.rect(9, 8 + bob, 2, 9, '#38bdf8');
      d.rect(17, 8 + bob, 2, 8, '#38bdf8');
      d.circle(8, 17 + bob, 2.6, '#facc15');
      d.circle(16, 16 + bob, 2.6, '#facc15');
      d.addOutline('#1e1b4b');
      // Disco sparkles
      d.stamp(2, 4 - bob, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
      d.pset(20, 14 + bob, '#38bdf8');
      d.pset(4, 19 + bob, '#f472b6');
      buf.composite(d, 0, 0);
      break;
    }

    case 'cry': {
      const c = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      c.circle(12, 10 + bob, 7.2, '#fde047');
      c.addOutline('#1e293b');
      // Shut quivering eyes
      c.rect(7, 9 + bob, 3, 1, '#1e293b');
      c.rect(14, 9 + bob, 3, 1, '#1e293b');
      // Wobbly crying mouth
      c.rect(10, 13 + bob, 4, 2, '#7f1d1d');
      // Gushing vertical cyan waterfall streams!
      c.rect(7, 10 + bob, 3, 11, '#38bdf8');
      c.rect(14, 10 + bob, 3, 11, '#38bdf8');
      c.rect(8, 11 + (step === 1 ? 2 : 0), 1, 7, '#bae6fd');
      c.rect(15, 11 + (step === 1 ? 0 : 2), 1, 7, '#bae6fd');
      // Tear puddle at bottom
      c.ellipse(12, 21, 8, 1.5, '#0284c7');
      buf.composite(c, 0, 0);
      break;
    }

    case 'clap': {
      const cl = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      const gap = step === 1 ? 0 : 2;
      // Left clapping hand
      cl.line(6 - gap, 18, 11 - gap, 9, '#fed7aa', 4);
      cl.circle(7 - gap, 18, 2.2, '#fb923c');
      // Right clapping hand
      cl.line(18 + gap, 18, 13 + gap, 9, '#fed7aa', 4);
      cl.circle(17 + gap, 18, 2.2, '#fb923c');
      cl.addOutline('#431407');
      // Impact rays at center top
      cl.line(12, 3, 12, 6, '#fde047', 1);
      cl.line(7, 5, 9, 7, '#ffffff', 1);
      cl.line(17, 5, 15, 7, '#ffffff', 1);
      buf.composite(cl, 0, 0);
      break;
    }

    case 'mindblown': {
      const m = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Shocked lower head
      m.ellipse(12, 17, 6.2, 4.5, '#fed7aa');
      m.addOutline('#431407');
      m.rect(9, 15, 2, 2, '#0f172a');
      m.rect(14, 15, 2, 2, '#0f172a');
      m.circle(12, 19, 1.4, '#7f1d1d');
      // Rainbow mushroom cloud explosion above!
      m.rect(10, 9 + bob, 4, 5, '#fde047');
      m.circle(12, 7 + bob, 5.2, '#f97316');
      m.circle(8, 8 + bob, 3.2, '#ef4444');
      m.circle(16, 8 + bob, 3.2, '#a855f7');
      m.circle(12, 5 + bob, 3.0, '#38bdf8');
      m.pset(11, 5 + bob, '#4ade80');
      m.pset(13, 6 + bob, '#ffffff');
      m.pset(4, 4 - bob, '#fde047');
      m.pset(20, 4 - bob, '#38bdf8');
      buf.composite(m, 0, 0);
      break;
    }

    case 'fire': {
      const f = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Campfire logs
      f.line(6, 19, 18, 21, '#78350f', 2);
      f.line(18, 19, 6, 21, '#92400e', 2);
      // Crimson outer flame
      f.ellipse(12, 14, 6.0, 5.5, '#dc2626');
      f.tri(7, 13, 12, 3 + bob, 17, 13, '#dc2626');
      f.tri(6, 15, 8, 8 - bob, 11, 14, '#ef4444');
      f.addOutline('#450a0a');
      // Orange mid flame
      f.ellipse(12, 15, 4.2, 4.0, '#f97316');
      f.tri(9, 14, 12, 6 + bob, 15, 14, '#f97316');
      // Blazing yellow-white core
      f.ellipse(12, 16, 2.5, 2.8, '#fde047');
      f.pset(12, 16, '#ffffff');
      // Rising ember
      f.pset(15, 5 + bob, '#fde047');
      f.pset(8, 4 - bob, '#f97316');
      buf.composite(f, 0, 0);
      break;
    }

    case 'coffee': {
      const cof = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
      // Ceramic mug + handle
      cof.ring(17, 14, 3.0, 1.5, '#e2e8f0');
      cof.rect(6, 10, 11, 10, '#f8fafc');
      cof.rect(14, 11, 3, 9, '#cbd5e1');
      cof.ellipse(11.5, 10, 5.5, 2.0, '#e2e8f0');
      cof.ellipse(11.5, 10, 4.2, 1.4, '#78350f');
      cof.addOutline('#1e293b');
      // Heart latte dot
      cof.pset(11, 10, '#fde68a');
      // Curling aroma steam wisps
      const s = step === 1 ? 1 : -1;
      cof.pset(9, 7, '#e2e8f0');
      cof.pset(9 + s, 5, '#ffffff');
      cof.pset(9, 3, '#cbd5e1');
      cof.pset(13, 7, '#e2e8f0');
      cof.pset(13 - s, 5, '#ffffff');
      cof.pset(13, 3, '#cbd5e1');
      buf.composite(cof, 0, 0);
      break;
    }
  }

  return buf;
}

/**
 * Generates & caches a crisp 96x96 (24x24 virtual pixels) PNG data URL for each of the 12 Pixel Art Emotes.
 */
export function createPixelEmoteDataUrl(emoteId: EmoteId, frameIndex = 0): string {
  const step = Math.abs(Math.floor(frameIndex)) % 2;
  const key = `${emoteId}|${step}`;
  const cached = emoteUrlCache.get(key);
  if (cached) return cached;

  const surface = getScratchSurface('emote');
  if (!surface) return '';

  const buf = renderEmoteBuffer(emoteId, step);
  buf.blit(surface.ctx, EMOTE_PX, 0, 0);

  const url = surface.canvas.toDataURL('image/png');
  emoteUrlCache.set(key, url);
  return url;
}

// ============================================================================
// Public Avatar, Preview, Sticker, Micro-Event & Contact Sheet APIs
// ============================================================================

/**
 * Composes and caches a crisp Nearest-filtered pixel-art CanvasTexture for a 3D avatar billboard.
 */
export function createPixelAvatarTexture(params: AvatarSpriteKeyParams): THREE.CanvasTexture {
  const locomotion = params.locomotion ?? 'walk';
  const hat = params.hat ?? 'none';
  const glasses = params.glasses ?? 'none';
  const held = params.held ?? 'none';
  const combined = params.combinedForm ?? 'none';
  const key = `${params.characterId}|${params.frame}|${locomotion}|${hat}|${glasses}|${held}|${combined}`;

  const existing = avatarTextureCache.get(key);
  if (existing && !disposedTextures.has(existing)) return existing;

  const surface = makePixelCanvas(CANVAS_SIZE);
  if (!surface) {
    return new THREE.CanvasTexture(new Uint8Array([0, 0, 0, 0]) as unknown as HTMLCanvasElement);
  }

  renderAvatarToCanvas(surface.ctx, params);
  const tex = finalizePixelTexture(surface.canvas);
  avatarTextureCache.set(key, tex);
  return tex;
}

/**
 * Generates a crisp data URL preview for Lobby / Character Selector UI cards.
 */
export function createCharacterPreviewDataUrl(
  characterId: CharacterId,
  animateAction = false,
  frameIndex = 0
): string {
  const step = Math.abs(Math.floor(frameIndex)) % 2;
  const frame: PixelAnimFrame = animateAction
    ? step === 0
      ? 'action0'
      : 'action1'
    : step === 0
      ? 'idle0'
      : 'idle1';

  const key = `${characterId}|${frame}`;
  const cached = previewUrlCache.get(key);
  if (cached) return cached;

  const surface = getScratchSurface('preview');
  if (!surface) return '';

  renderAvatarToCanvas(surface.ctx, {
    characterId,
    frame,
    locomotion: characterId === 'shiba-wheelchair' ? 'wheelchair' : 'walk',
  });

  const url = surface.canvas.toDataURL('image/png');
  previewUrlCache.set(key, url);
  return url;
}

/**
 * Generates a live 2-frame animated data URL preview of a character riding a mount/flight style.
 */
export function createMountPreviewDataUrl(
  characterId: CharacterId,
  locomotion: LocomotionMode,
  frameIndex = 0
): string {
  const step = Math.abs(Math.floor(frameIndex)) % 2;
  const frame: PixelAnimFrame =
    locomotion === 'walk' || locomotion === 'skateboard' || locomotion === 'shopping-cart'
      ? step === 0
        ? 'walk0'
        : 'walk1'
      : step === 0
        ? 'action0'
        : 'action1';

  const key = `${characterId}|mount|${locomotion}|${frame}`;
  const cached = previewUrlCache.get(key);
  if (cached) return cached;

  const surface = getScratchSurface('preview');
  if (!surface) return '';

  renderAvatarToCanvas(surface.ctx, {
    characterId,
    frame,
    locomotion,
  });

  const url = surface.canvas.toDataURL('image/png');
  previewUrlCache.set(key, url);
  return url;
}

export const STICKER_IMAGE_URLS: Record<StickerId, string> = {
  huh: '/stickers/huh.png',
  bonk: '/stickers/bonk.png',
  chill: '/stickers/chill.svg',
  stonks: '/stickers/stonks.png',
  fire: '/stickers/fire.svg',
  heart10: '/stickers/heart10.svg',
  sadge: '/stickers/sadge.svg',
  smudge: '/stickers/smudge.svg',
  doge: '/stickers/doge.svg',
  pedro: '/stickers/pedro.svg',
};

export function getStickerImageUrl(stickerId: StickerId): string {
  return STICKER_IMAGE_URLS[stickerId] ?? '/stickers/huh.png';
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Creates & caches a crisp 256x256 glossy die-cut meme Floor Sticker CanvasTexture.
 */
export function createStickerTexture(stickerId: StickerId): THREE.CanvasTexture {
  const cached = stickerTextureCache.get(stickerId);
  if (cached && !disposedTextures.has(cached)) return cached;

  const size = 256;
  const surface = makePixelCanvas(size);
  if (!surface) {
    return new THREE.CanvasTexture(new Uint8Array([0, 0, 0, 0]) as unknown as HTMLCanvasElement);
  }
  const { canvas, ctx } = surface;
  ctx.imageSmoothingEnabled = true;

  const fallbackMeta: Record<
    StickerId,
    { bg: string; accent: string; label: string }
  > = {
    huh: { bg: '#1e293b', accent: '#fde047', label: 'HUH?!' },
    bonk: { bg: '#7c2d12', accent: '#fb923c', label: 'BONK!' },
    chill: { bg: '#064e3b', accent: '#34d399', label: 'JUST CHILL' },
    stonks: { bg: '#052e16', accent: '#4ade80', label: 'STONKS' },
    fire: { bg: '#7f1d1d', accent: '#f97316', label: 'THIS IS FINE' },
    heart10: { bg: '#831843', accent: '#f472b6', label: '10/10' },
    sadge: { bg: '#0f172a', accent: '#38bdf8', label: 'SADGE' },
    smudge: { bg: '#7c2d12', accent: '#fdba74', label: 'WTF?!' },
    doge: { bg: '#78350f', accent: '#fbbf24', label: 'MUCH WOW' },
    pedro: { bg: '#312e81', accent: '#22d3ee', label: 'PEDRO!' },
  };

  const cfg = fallbackMeta[stickerId] ?? fallbackMeta.huh;

  // Immediate die-cut fallback badge (renders instantly on frame 0 and in headless tests)
  ctx.clearRect(0, 0, size, size);
  drawRoundedRectPath(ctx, 10, 10, 236, 236, 34);
  ctx.fillStyle = cfg.bg;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.fillStyle = cfg.accent;
  ctx.font = '900 34px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cfg.label, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposedTextures.has(tex)) return;
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      drawRoundedRectPath(ctx, 10, 10, 236, 236, 34);
      ctx.clip();
      ctx.drawImage(img, 10, 10, 236, 236);
      ctx.restore();

      // Glossy vinyl die-cut border
      drawRoundedRectPath(ctx, 10, 10, 236, 236, 34);
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      tex.needsUpdate = true;
    };
    img.src = getStickerImageUrl(stickerId);
  }

  stickerTextureCache.set(stickerId, tex);
  return tex;
}

/**
 * Creates & caches crisp 192x192 pixel Micro-Event entity sprites.
 */
export function createMicroEventTexture(
  kind: ActiveMicroEvent['kind'],
  frame: 0 | 1 = 0
): THREE.CanvasTexture {
  const key = `${kind}|${frame}`;
  const cached = microEventTextureCache.get(key);
  if (cached && !disposedTextures.has(cached)) return cached;

  const surface = makePixelCanvas(CANVAS_SIZE);
  if (!surface) {
    return new THREE.CanvasTexture(new Uint8Array([0, 0, 0, 0]) as unknown as HTMLCanvasElement);
  }
  const { canvas, ctx } = surface;

  if (kind === 'knife_duck') {
    renderAvatarToCanvas(ctx, {
      characterId: 'vit-cam-dao',
      frame: frame === 0 ? 'action0' : 'action1',
      hat: 'crown',
      held: 'sword',
    });
  } else {
    const buf = new PixelBuffer(GRID_SIZE, GRID_SIZE);
    const bob = frame === 1 ? -2 : 0;

    if (kind === 'tangerine') {
      buf.ellipse(24, 27 + bob, 12, 10, '#f97316');
      buf.ellipse(21, 24 + bob, 6, 4.5, '#fb923c');
      buf.ellipse(20, 23 + bob, 2.5, 1.5, '#fde047');
      buf.tri(24, 16 + bob, 31, 10 + bob, 34, 15 + bob, '#22c55e');
      buf.tri(25, 15 + bob, 30, 12 + bob, 32, 14 + bob, '#4ade80');
      buf.addOutline('#7c2d12');
    } else {
      // mystery_box
      buf.rect(12, 14 + bob, 24, 24, '#f59e0b');
      buf.rect(15, 17 + bob, 18, 18, '#fde047');
      buf.addOutline('#422006');
      // Corner rivets
      buf.rect(16, 18 + bob, 2, 2, '#78350f');
      buf.rect(30, 18 + bob, 2, 2, '#78350f');
      buf.rect(16, 32 + bob, 2, 2, '#78350f');
      buf.rect(30, 32 + bob, 2, 2, '#78350f');
      buf.stamp(20, 21 + bob, QUESTION_MARK_LG, { K: '#0f172a', Y: '#0f172a', W: '#334155' });
    }

    buf.blit(ctx, PX, 0, 0);
  }

  const tex = finalizePixelTexture(canvas);
  microEventTextureCache.set(key, tex);
  return tex;
}

/**
 * Generates a labeled PNG contact sheet containing all 12 characters (`idle0` + `action1`)
 * and all 12 custom pixel art emotes for automated visual QC.
 */
export function createPixelContactSheetDataUrl(): string {
  if (typeof document === 'undefined') return '';

  const cols = 4;
  const charRows = Math.ceil(PIXEL_CHARACTERS.length / cols); // 3
  const cellW = 420;
  const cellH = 236;
  const emoteCols = 6;
  const emoteRows = Math.ceil(ACCESSORY_OPTIONS.emotes.length / emoteCols); // 2
  const emoteCellW = 280;
  const emoteCellH = 148;

  const width = cols * cellW + 48;
  const height = 80 + charRows * cellH + 70 + emoteRows * emoteCellH + 36;

  const surface = makePixelCanvas(width);
  if (!surface) return '';
  const { canvas, ctx } = surface;
  canvas.height = height;
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`DREAMERIZE 64x64 HD PIXEL CHARACTERS (${PIXEL_CHARACTERS.length}) (idle0 + action1)`, 24, 44);

  const spriteCanvas = makePixelCanvas(CANVAS_SIZE);
  if (spriteCanvas) {
    PIXEL_CHARACTERS.forEach((char, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = 24 + col * cellW;
      const y = 68 + row * cellH;

      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, y, cellW - 16, cellH - 16);
      ctx.strokeStyle = char.accentColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, cellW - 18, cellH - 18);

      const locomotion: LocomotionMode = char.id === 'shiba-wheelchair' ? 'wheelchair' : 'walk';

      renderAvatarToCanvas(spriteCanvas.ctx, { characterId: char.id, frame: 'idle0', locomotion });
      ctx.drawImage(spriteCanvas.canvas, x + 10, y + 8, 176, 176);

      renderAvatarToCanvas(spriteCanvas.ctx, { characterId: char.id, frame: 'action1', locomotion });
      ctx.drawImage(spriteCanvas.canvas, x + 206, y + 8, 176, 176);

      ctx.fillStyle = '#e4e4e7';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`${idx + 1}. ${char.id}`, x + 14, y + 204);
    });
  }

  const emoteSectionY = 68 + charRows * cellH + 42;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`24x24 BESPOKE PIXEL EMOTES (${ACCESSORY_OPTIONS.emotes.length}) (frame 0 + frame 1)`, 24, emoteSectionY);

  const emoteCanvas = makePixelCanvas(EMOTE_CANVAS);
  if (emoteCanvas) {
    ACCESSORY_OPTIONS.emotes.forEach((emoteId, idx) => {
      const col = idx % emoteCols;
      const row = Math.floor(idx / emoteCols);
      const x = 24 + col * emoteCellW;
      const y = emoteSectionY + 24 + row * emoteCellH;

      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, y, emoteCellW - 14, emoteCellH - 14);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, emoteCellW - 16, emoteCellH - 16);

      for (let step = 0; step < 2; step++) {
        emoteCanvas.ctx.clearRect(0, 0, EMOTE_CANVAS, EMOTE_CANVAS);
        const buf = renderEmoteBuffer(emoteId, step);
        buf.blit(emoteCanvas.ctx, EMOTE_PX, 0, 0);
        ctx.drawImage(emoteCanvas.canvas, x + 16 + step * 116, y + 10, 96, 96);
      }

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(emoteId, x + 16, y + 124);
    });
  }

  return canvas.toDataURL('image/png');
}

/**
 * Disposes every cached CanvasTexture created by PixelSpriteBakery.
 */
export function disposeCachedTextures(): void {
  avatarTextureCache.clear(true);
  stickerTextureCache.clear(true);
  microEventTextureCache.clear(true);
  previewUrlCache.clear(false);
  emoteUrlCache.clear(false);
  scratchPreviewSurface = null;
  scratchEmoteSurface = null;
}
