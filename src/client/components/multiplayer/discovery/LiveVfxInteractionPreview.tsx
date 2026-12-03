import React, { useEffect, useRef } from 'react';
import { getInteractionById } from '../../../../shared/data/spiritInteractions';
import type {
  CharacterId,
  InteractionId,
  SignatureVfxType,
} from '../../../../shared/types/multiplayer';
import {
  createInteractionPoseDelta,
  evaluateInteractionChoreography,
  resetInteractionPoseDelta,
} from '../../../scene/avatars/interactionChoreography';
import { emitSignatureVfx } from '../../../scene/avatars/packs/signatureVfxDispatcher';
import {
  createCharacterPreviewDataUrl,
  createPixelEmoteDataUrl,
} from '../../../scene/avatars/PixelSpriteBakery';
import { LruCache } from '../../../scene/avatars/lruCache';
import type { ParticleGlyph, VfxEmitterApi } from '../../../scene/avatars/vfxTypes';

export type VfxPreviewPattern =
  | 'ring'
  | 'flame'
  | 'rain'
  | 'orbit'
  | 'burst'
  | 'wave'
  | 'hearts'
  | 'notes'
  | 'slash'
  | 'bubbles';

export interface VfxPreviewStyle {
  accent: string;
  secondary: string;
  pattern: VfxPreviewPattern;
}

export const VFX_PREVIEW_STYLES: Record<SignatureVfxType, VfxPreviewStyle> = {
  question: { accent: '#fde047', secondary: '#ffffff', pattern: 'orbit' },
  fire_wheelie: { accent: '#f97316', secondary: '#fde047', pattern: 'flame' },
  knife_rage: { accent: '#ef4444', secondary: '#f8fafc', pattern: 'slash' },
  tangerine_onsen: { accent: '#38bdf8', secondary: '#fb923c', pattern: 'bubbles' },
  bonk_wave: { accent: '#facc15', secondary: '#f97316', pattern: 'wave' },
  bongo_notes: { accent: '#f43f5e', secondary: '#38bdf8', pattern: 'notes' },
  rainbow_stars: { accent: '#34d399', secondary: '#f472b6', pattern: 'burst' },
  dragon_orb: { accent: '#60a5fa', secondary: '#fde047', pattern: 'orbit' },
  sakura_tails: { accent: '#f472b6', secondary: '#fbcfe8', pattern: 'orbit' },
  phoenix_flame: { accent: '#fb7185', secondary: '#fde047', pattern: 'flame' },
  gold_coins: { accent: '#fbbf24', secondary: '#fef08a', pattern: 'burst' },
  holo_scan: { accent: '#22d3ee', secondary: '#a855f7', pattern: 'ring' },
  sadge_rain: { accent: '#38bdf8', secondary: '#bae6fd', pattern: 'rain' },
  doge_wow_burst: { accent: '#facc15', secondary: '#ffffff', pattern: 'burst' },
  nyan_rainbow_trail: { accent: '#ec4899', secondary: '#38bdf8', pattern: 'wave' },
  banana_tear_splash: { accent: '#fde047', secondary: '#38bdf8', pattern: 'rain' },
  void_ember_vortex: { accent: '#a855f7', secondary: '#22d3ee', pattern: 'flame' },
  popcat_bubbles: { accent: '#fb7185', secondary: '#fde047', pattern: 'bubbles' },
  tea_steam_chill: { accent: '#4ade80', secondary: '#e2e8f0', pattern: 'bubbles' },
  bamboo_leaves: { accent: '#22c55e', secondary: '#bbf7d0', pattern: 'wave' },
  jade_lotus_ripple: { accent: '#34d399', secondary: '#fde047', pattern: 'ring' },
  ecto_spirit_wisps: { accent: '#a5b4fc', secondary: '#22d3ee', pattern: 'orbit' },
  hamster_violin_notes: { accent: '#f472b6', secondary: '#38bdf8', pattern: 'notes' },
  frost_ice_shards: { accent: '#38bdf8', secondary: '#e0f2fe', pattern: 'slash' },
  ocean_bubble_pop: { accent: '#fb7185', secondary: '#38bdf8', pattern: 'bubbles' },
  thunder_tiger_claw: { accent: '#22d3ee', secondary: '#f8fafc', pattern: 'slash' },
  deal_shades_flash: { accent: '#38bdf8', secondary: '#ffffff', pattern: 'burst' },
  heart_blush_burst: { accent: '#f472b6', secondary: '#fb7185', pattern: 'hearts' },
  moon_crescent_glow: { accent: '#fde047', secondary: '#e2e8f0', pattern: 'orbit' },
  forest_firefly_swirl: { accent: '#4ade80', secondary: '#fde047', pattern: 'orbit' },
  pedro_disco_spin: { accent: '#f43f5e', secondary: '#38bdf8', pattern: 'orbit' },
  moo_deng_splash: { accent: '#fb7185', secondary: '#38bdf8', pattern: 'bubbles' },
  fine_fire_ring: { accent: '#f97316', secondary: '#fde047', pattern: 'flame' },
  salad_nope_wave: { accent: '#22c55e', secondary: '#ffffff', pattern: 'wave' },
  maxwell_synth_spin: { accent: '#a855f7', secondary: '#22d3ee', pattern: 'notes' },
  sad_thumbs_spark: { accent: '#facc15', secondary: '#38bdf8', pattern: 'rain' },
  uiia_vortex: { accent: '#22d3ee', secondary: '#ec4899', pattern: 'orbit' },
  laser_glare: { accent: '#ef4444', secondary: '#f59e0b', pattern: 'slash' },
  pink_gill_bubbles: { accent: '#f472b6', secondary: '#38bdf8', pattern: 'hearts' },
  golden_honk_bell: { accent: '#fbbf24', secondary: '#f97316', pattern: 'notes' },
  corgi_heart_shake: { accent: '#fb923c', secondary: '#f43f5e', pattern: 'hearts' },
  cow_disco_moo: { accent: '#e879f9', secondary: '#22d3ee', pattern: 'orbit' },
  marmot_sonic_scream: { accent: '#f59e0b', secondary: '#ffffff', pattern: 'wave' },
  red_panda_pounce: { accent: '#ea580c', secondary: '#fde047', pattern: 'slash' },
  keyboard_synth_wave: { accent: '#38bdf8', secondary: '#a855f7', pattern: 'notes' },
  ember_wisp_dance: { accent: '#f97316', secondary: '#fef08a', pattern: 'flame' },
  sprout_log_bloom: { accent: '#22c55e', secondary: '#fde68a', pattern: 'wave' },
  otter_pearl_splash: { accent: '#38bdf8', secondary: '#fbcfe8', pattern: 'bubbles' },
  cloud_puff_rainbow: { accent: '#7dd3fc', secondary: '#fde047', pattern: 'bubbles' },
  glow_shroom_spores: { accent: '#22d3ee', secondary: '#fde047', pattern: 'orbit' },
  lantern_wisp_glow: { accent: '#fbbf24', secondary: '#ef4444', pattern: 'flame' },
  mochi_seal_bubbles: { accent: '#93c5fd', secondary: '#ffffff', pattern: 'bubbles' },
  axolotl_gill_sparkle: { accent: '#f472b6', secondary: '#38bdf8', pattern: 'hearts' },
  borzoi_nose_extend: { accent: '#fde68a', secondary: '#f472b6', pattern: 'wave' },
  grumpy_nope_cloud: { accent: '#94a3b8', secondary: '#ef4444', pattern: 'slash' },
  noot_trumpet_wave: { accent: '#ef4444', secondary: '#fbbf24', pattern: 'ring' },
  slime_king_bounce: { accent: '#38bdf8', secondary: '#fde047', pattern: 'bubbles' },
  stonks_arrow_boom: { accent: '#22c55e', secondary: '#fde047', pattern: 'burst' },
};

export const VFX_ACCENTS: Record<SignatureVfxType, string> = Object.fromEntries(
  (Object.keys(VFX_PREVIEW_STYLES) as SignatureVfxType[]).map((k) => [k, VFX_PREVIEW_STYLES[k].accent])
) as Record<SignatureVfxType, string>;

export interface LiveVfxInteractionPreviewProps {
  mode: 'vfx' | 'interaction';
  vfxId: SignatureVfxType;
  interactionId?: InteractionId;
  characterId: CharacterId;
  size?: number;
}

const GRID = 58;
const MAX_PREVIEW_PARTICLES = 96;
const MAX_PREVIEW_RINGS = 12;
const FLOOR_Y = 47;

interface PreviewParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  age: number;
  ttl: number;
  startScale: number;
  endScale: number;
  colorHex: string;
  glyph: ParticleGlyph;
}

interface PreviewRing {
  active: boolean;
  x: number;
  y: number;
  z: number;
  colorHex: string;
  age: number;
  ttl: number;
  startRadius: number;
  endRadius: number;
  baseOpacity: number;
}

const HEX_COLOR_CACHE = new Map<number, string>();

function toHexColor(color: number): string {
  const key = color >>> 0;
  let hex = HEX_COLOR_CACHE.get(key);
  if (!hex) {
    hex = `#${key.toString(16).padStart(6, '0')}`;
    if (HEX_COLOR_CACHE.size < 256) {
      HEX_COLOR_CACHE.set(key, hex);
    }
  }
  return hex;
}

const PREVIEW_IMAGE_LRU = new LruCache<string, HTMLImageElement>(72);

/** Reuses decoded HTMLImageElement instances across VFX/interaction hovers without flicker. */
function getCachedPreviewImage(url: string): HTMLImageElement | null {
  if (!url || typeof Image === 'undefined') return null;
  const cached = PREVIEW_IMAGE_LRU.get(url);
  if (cached) return cached;
  const img = new Image();
  img.src = url;
  PREVIEW_IMAGE_LRU.set(url, img);
  return img;
}

/** O(1) amortized circular pool slot claim with oldest-age fallback when saturated. */
function claimPooledSlot<T extends { active: boolean; age: number }>(
  pool: T[],
  cursor: { index: number }
): T {
  const len = pool.length;
  const start = cursor.index % len;
  let oldest = pool[start];
  for (let n = 0; n < len; n++) {
    const idx = (start + n) % len;
    const item = pool[idx];
    if (!item.active) {
      cursor.index = (idx + 1) % len;
      return item;
    }
    if (item.age > oldest.age) {
      oldest = item;
    }
  }
  cursor.index = (start + 1) % len;
  return oldest;
}

function drawGlyphPixel(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  scaleFactor: number,
  colorHex: string,
  glyph: ParticleGlyph
): void {
  const rx = Math.round(px);
  const ry = Math.round(py);
  const big = scaleFactor >= 0.48;
  ctx.fillStyle = colorHex;

  switch (glyph) {
    case 'heart': {
      ctx.fillRect(rx - 1, ry - 1, 1, 1);
      ctx.fillRect(rx + 1, ry - 1, 1, 1);
      ctx.fillRect(rx - 1, ry, 3, 1);
      ctx.fillRect(rx, ry + 1, 1, 1);
      return;
    }
    case 'note': {
      ctx.fillRect(rx, ry - 2, 1, 3);
      ctx.fillRect(rx - 1, ry, 2, 2);
      ctx.fillRect(rx + 1, ry - 2, 1, 1);
      return;
    }
    case 'slash': {
      ctx.fillRect(rx - 1, ry - 1, 2, 1);
      ctx.fillRect(rx, ry, 2, 1);
      if (big) ctx.fillRect(rx + 1, ry + 1, 1, 1);
      return;
    }
    case 'drop': {
      ctx.fillRect(rx, ry - 1, 1, 3);
      if (big) ctx.fillRect(rx - 1, ry + 1, 2, 1);
      return;
    }
    case 'flame': {
      ctx.fillRect(rx - 1, ry, 2, 2);
      ctx.fillRect(rx, ry - 1, 1, 2);
      return;
    }
    case 'bubble': {
      ctx.fillRect(rx - 1, ry - 1, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 1, ry - 1, 1, 1);
      return;
    }
    case 'coin': {
      ctx.fillRect(rx - 1, ry - 1, 3, 3);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(rx, ry - 1, 1, 2);
      return;
    }
    case 'petal': {
      ctx.fillRect(rx - 1, ry, 2, 1);
      ctx.fillRect(rx, ry + 1, 2, 1);
      return;
    }
    case 'question': {
      ctx.fillRect(rx - 1, ry - 2, 2, 1);
      ctx.fillRect(rx, ry - 1, 1, 1);
      ctx.fillRect(rx, ry + 1, 1, 1);
      return;
    }
    case 'star':
    case 'spark': {
      if (big) {
        ctx.fillRect(rx - 1, ry, 3, 1);
        ctx.fillRect(rx, ry - 1, 1, 3);
      } else {
        ctx.fillRect(rx, ry, 2, 2);
      }
      return;
    }
    case 'pixel':
    default: {
      ctx.fillRect(rx, ry, big ? 2 : 1, big ? 2 : 1);
      return;
    }
  }
}

export const LiveVfxInteractionPreview = React.memo<LiveVfxInteractionPreviewProps>(({
  mode,
  vfxId,
  interactionId,
  characterId,
  size = 116,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof Image === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const interSpec =
      mode === 'interaction' && interactionId ? getInteractionById(interactionId) : null;
    const activeVfxId = interSpec ? interSpec.defaultVfx : vfxId;
    const style = VFX_PREVIEW_STYLES[activeVfxId] ?? {
      accent: '#38bdf8',
      secondary: '#f8fafc',
      pattern: 'burst',
    };

    let cancelled = false;
    const idleImg0 = getCachedPreviewImage(createCharacterPreviewDataUrl(characterId, false, 0));
    const idleImg1 = getCachedPreviewImage(createCharacterPreviewDataUrl(characterId, false, 1));
    const actionImg0 = getCachedPreviewImage(createCharacterPreviewDataUrl(characterId, true, 0));
    const actionImg1 = getCachedPreviewImage(createCharacterPreviewDataUrl(characterId, true, 1));
    const emoteImg0 = interSpec?.autoEmote
      ? getCachedPreviewImage(createPixelEmoteDataUrl(interSpec.autoEmote, 0))
      : null;
    const emoteImg1 = interSpec?.autoEmote
      ? getCachedPreviewImage(createPixelEmoteDataUrl(interSpec.autoEmote, 1))
      : null;

    // Lightweight fixed-size 2D pools implementing VfxEmitterApi for 1:1 preview parity
    const particles: PreviewParticle[] = Array.from({ length: MAX_PREVIEW_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: -4,
      drag: 1,
      age: 0,
      ttl: 1,
      startScale: 0.4,
      endScale: 0.1,
      colorHex: '#ffffff',
      glyph: 'pixel',
    }));

    const rings: PreviewRing[] = Array.from({ length: MAX_PREVIEW_RINGS }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      colorHex: '#38bdf8',
      age: 0,
      ttl: 0.7,
      startRadius: 0.4,
      endRadius: 3.2,
      baseOpacity: 0.85,
    }));
    const particleCursor = { index: 0 };
    const ringCursor = { index: 0 };

    const previewApi: VfxEmitterApi = {
      spawnParticleFlat: (
        x,
        y,
        z,
        vx,
        vy,
        vz,
        color,
        glyph,
        gravity,
        drag,
        ttl,
        startScale,
        endScale
      ) => {
        const slot = claimPooledSlot(particles, particleCursor);
        slot.active = true;
        slot.x = x;
        slot.y = y;
        slot.z = z;
        slot.vx = vx;
        slot.vy = vy;
        slot.vz = vz;
        slot.gravity = gravity;
        slot.drag = drag;
        slot.age = 0;
        slot.ttl = Math.max(0.2, ttl);
        slot.startScale = startScale;
        slot.endScale = endScale;
        slot.colorHex = toHexColor(color);
        slot.glyph = glyph;
      },
      spawnRingFlat: (x, y, z, color, ttl, startRadius, endRadius, baseOpacity) => {
        const slot = claimPooledSlot(rings, ringCursor);
        slot.active = true;
        slot.x = x;
        slot.y = y;
        slot.z = z;
        slot.colorHex = toHexColor(color);
        slot.age = 0;
        slot.ttl = Math.max(0.2, ttl);
        slot.startRadius = startRadius;
        slot.endRadius = endRadius;
        slot.baseOpacity = baseOpacity;
      },
    };

    const choreo = createInteractionPoseDelta();
    const startMs = performance.now();
    let prevMs = startMs;
    let lastDrawMs = 0;
    let nextBurstSec = 0;
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)')?.matches) ||
        (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));
    const minFrameIntervalMs = isCoarsePointer ? 34 : 0;

    let rafId = 0;

    const renderFrame = (nowMs: number) => {
      if (cancelled) return;
      if (minFrameIntervalMs > 0 && nowMs - lastDrawMs < minFrameIntervalMs) {
        if (typeof document === 'undefined' || !document.hidden) {
          rafId = window.requestAnimationFrame(renderFrame);
        } else {
          rafId = 0;
        }
        return;
      }
      lastDrawMs = nowMs;
      const dt = Math.min(0.05, Math.max(0, (nowMs - prevMs) / 1000));
      prevMs = nowMs;
      const elapsedSec = (nowMs - startMs) / 1000;

      // Trigger true signature VFX periodically (mirrors sustained in-game aura)
      if (elapsedSec >= nextBurstSec) {
        emitSignatureVfx(activeVfxId, 0, 1.2, 0, 0, 1, previewApi);
        nextBurstSec = elapsedSec + 0.85;
      }

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, GRID, GRID);

      // 1. Update & render true floor shockwave rings
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        if (!r.active) continue;
        r.age += dt;
        if (r.age >= r.ttl) {
          r.active = false;
          continue;
        }
        const rt = r.age / r.ttl;
        const eased = 1 - Math.pow(1 - rt, 2);
        const radius = (r.startRadius + (r.endRadius - r.startRadius) * eased) * 5.6;
        const cx = GRID / 2 + r.x * 11;
        const cy = FLOOR_Y - r.y * 11 + r.z * 3.5;

        ctx.strokeStyle = r.colorHex;
        ctx.globalAlpha = Math.max(0, r.baseOpacity * (1 - rt));
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(2, radius), Math.max(1, radius * 0.4), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 2. Evaluate true interaction choreography or idle bounce for VFX tab
      resetInteractionPoseDelta(choreo);
      if (interSpec) {
        const durSec = Math.max(0.8, interSpec.durationMs / 1000);
        const progress = (elapsedSec % durSec) / durSec;
        evaluateInteractionChoreography(interSpec.id, progress, elapsedSec, choreo);
      } else {
        choreo.offsetY = Math.abs(Math.sin(elapsedSec * 4.5)) * 0.16;
        choreo.frameMode = 'dance';
        choreo.frameRateHz = 3.8;
      }

      // Dynamic contact shadow matching visual altitude
      const shadowShrink = Math.max(0.45, Math.min(1.12, 1 - choreo.offsetY * 0.28));
      ctx.fillStyle = style.accent;
      ctx.globalAlpha = Math.max(0.08, 0.24 - Math.max(0, choreo.offsetY) * 0.08);
      ctx.beginPath();
      ctx.ellipse(
        GRID / 2 + choreo.offsetX * 10,
        FLOOR_Y,
        10 * shadowShrink,
        3.2 * shadowShrink,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.globalAlpha = 1;

      // 3. Draw active pixel character sprite with exact choreography transform
      const frameStep = Math.floor(elapsedSec * choreo.frameRateHz) % 2;
      let activeChar: HTMLImageElement | null;
      if (choreo.frameMode === 'calm') {
        activeChar = frameStep === 1 ? idleImg1 : idleImg0;
      } else if (choreo.frameMode === 'hop') {
        activeChar = choreo.offsetY > 0.22 ? actionImg1 : frameStep === 1 ? idleImg1 : actionImg0;
      } else {
        activeChar = frameStep === 1 ? actionImg1 : actionImg0;
      }

      if (activeChar && activeChar.complete && activeChar.naturalWidth > 0) {
        const ox = choreo.offsetX * 11;
        const oy = -choreo.offsetY * 11;
        const sx = choreo.squashX * choreo.spinSign;
        const sy = choreo.stretchY;
        const sprW = 34;
        const sprH = 34;

        ctx.save();
        if (choreo.pivotCenter) {
          ctx.translate(GRID / 2 + ox, FLOOR_Y - sprH / 2 + oy);
          if (choreo.tiltZ !== 0) ctx.rotate(-choreo.tiltZ);
          ctx.scale(sx, sy);
          ctx.drawImage(activeChar, -sprW / 2, -sprH / 2, sprW, sprH);
        } else {
          // Rotate around feet matching Three.js +Z CCW coordinates
          ctx.translate(GRID / 2 + ox, FLOOR_Y + oy);
          if (choreo.tiltZ !== 0) ctx.rotate(-choreo.tiltZ);
          ctx.scale(sx, sy);
          ctx.drawImage(activeChar, -sprW / 2, -sprH, sprW, sprH);
        }
        ctx.restore();
      }

      // 4. Update & draw projected 3D particles from emitSignatureVfx
      const dampDt = dt;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.active) continue;
        p.age += dampDt;
        if (p.age >= p.ttl) {
          p.active = false;
          continue;
        }

        const dragFactor = Math.exp(-p.drag * dampDt);
        p.vx *= dragFactor;
        p.vz *= dragFactor;
        p.vy += p.gravity * dampDt;

        p.x += p.vx * dampDt;
        p.y += p.vy * dampDt;
        p.z += p.vz * dampDt;
        if (p.y < 0.04) {
          p.y = 0.04;
          p.vy = Math.max(0, -p.vy * 0.25);
        }

        const pt = p.age / p.ttl;
        const scale = p.startScale + (p.endScale - p.startScale) * pt;
        const alpha = pt > 0.65 ? Math.max(0, 1 - (pt - 0.65) / 0.35) : 1;
        const px = GRID / 2 + p.x * 11;
        const py = FLOOR_Y - p.y * 11.5 + p.z * 3.4;

        if (px >= -2 && px <= GRID + 2 && py >= -2 && py <= GRID + 2) {
          ctx.globalAlpha = alpha;
          drawGlyphPixel(ctx, px, py, scale, p.colorHex, p.glyph);
        }
      }
      ctx.globalAlpha = 1;

      // 5. Floating overhead 2-frame autoEmote for interactions
      const emoteStep = Math.floor(elapsedSec * 3.8) % 2;
      const activeEmote = emoteStep === 1 ? emoteImg1 : emoteImg0;
      if (activeEmote && activeEmote.complete && activeEmote.naturalWidth > 0) {
        const bob = Math.sin(elapsedSec * 5) * 1.2;
        ctx.drawImage(activeEmote, GRID / 2 - 7, Math.round(1 + bob), 14, 14);
      }

      if (typeof document === 'undefined' || !document.hidden) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        rafId = 0;
      }
    };

    const handleVisibilityChange = () => {
      if (cancelled) return;
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        prevMs = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof document === 'undefined' || !document.hidden) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
    return () => {
      cancelled = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [mode, vfxId, interactionId, characterId]);

  return (
    <canvas
      ref={canvasRef}
      width={GRID}
      height={GRID}
      data-testid={`live-preview-canvas-${mode}-${interactionId ?? vfxId}`}
      style={{
        width: size,
        height: size,
        imageRendering: 'pixelated',
        display: 'block',
      }}
    />
  );
});
