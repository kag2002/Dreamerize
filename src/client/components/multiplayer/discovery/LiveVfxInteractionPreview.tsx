import React, { useEffect, useRef } from 'react';
import { getInteractionById } from '../../../../shared/data/spiritInteractions';
import type {
  CharacterId,
  InteractionId,
  SignatureVfxType,
} from '../../../../shared/types/multiplayer';
import {
  createCharacterPreviewDataUrl,
  createPixelEmoteDataUrl,
} from '../../../scene/avatars/PixelSpriteBakery';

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

export const LiveVfxInteractionPreview: React.FC<LiveVfxInteractionPreviewProps> = ({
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

    const style = VFX_PREVIEW_STYLES[vfxId] ?? {
      accent: '#38bdf8',
      secondary: '#f8fafc',
      pattern: 'burst',
    };
    const interSpec = mode === 'interaction' && interactionId ? getInteractionById(interactionId) : null;
    const accent = interSpec?.accentColor ?? style.accent;
    const secondary = style.secondary;

    let cancelled = false;
    const loadImg = (url: string): HTMLImageElement | null => {
      if (!url) return null;
      const img = new Image();
      img.src = url;
      return img;
    };

    const charImg0 = loadImg(createCharacterPreviewDataUrl(characterId, true, 0));
    const charImg1 = loadImg(createCharacterPreviewDataUrl(characterId, true, 1));
    const emoteImg0 = interSpec?.autoEmote ? loadImg(createPixelEmoteDataUrl(interSpec.autoEmote, 0)) : null;
    const emoteImg1 = interSpec?.autoEmote ? loadImg(createPixelEmoteDataUrl(interSpec.autoEmote, 1)) : null;

    let rafId = 0;
    const startMs = performance.now();

    const drawPixelParticle = (px: number, py: number, color: string, kind: VfxPreviewPattern, idx: number) => {
      const rx = Math.round(px);
      const ry = Math.round(py);
      ctx.fillStyle = color;
      if (kind === 'hearts') {
        ctx.fillRect(rx - 1, ry - 1, 1, 1);
        ctx.fillRect(rx + 1, ry - 1, 1, 1);
        ctx.fillRect(rx - 1, ry, 3, 1);
        ctx.fillRect(rx, ry + 1, 1, 1);
      } else if (kind === 'notes') {
        ctx.fillRect(rx, ry - 2, 1, 3);
        ctx.fillRect(rx - 1, ry, 2, 2);
        ctx.fillRect(rx + 1, ry - 2, 1, 1);
      } else if (kind === 'slash') {
        ctx.fillRect(rx - 1, ry - 1, 2, 1);
        ctx.fillRect(rx, ry, 2, 1);
        ctx.fillRect(rx + 1, ry + 1, 1, 1);
      } else if (kind === 'rain') {
        ctx.fillRect(rx, ry - 1, 1, 3);
      } else if (kind === 'flame') {
        ctx.fillRect(rx - 1, ry, 2, 2);
        ctx.fillRect(rx, ry - 1, 1, 2);
      } else if (kind === 'bubbles') {
        ctx.fillRect(rx - 1, ry - 1, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(rx - 1, ry - 1, 1, 1);
      } else if (idx % 3 === 0) {
        ctx.fillRect(rx - 1, ry, 3, 1);
        ctx.fillRect(rx, ry - 1, 1, 3);
      } else {
        ctx.fillRect(rx, ry, 2, 2);
      }
    };

    const renderFrame = (nowMs: number) => {
      if (cancelled) return;
      const t = (nowMs - startMs) / 1000;
      const stepIdx = Math.floor(t * 3.8) % 2;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, GRID, GRID);

      // Floor shockwave rings
      const ringProgress = (t * 0.95) % 1;
      const ringR = 6 + ringProgress * 19;
      ctx.strokeStyle = accent;
      ctx.globalAlpha = Math.max(0.1, (1 - ringProgress) * 0.85);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(GRID / 2, 47, ringR, ringR * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      const ring2Progress = (ringProgress + 0.5) % 1;
      const ring2R = 5 + ring2Progress * 16;
      ctx.strokeStyle = secondary;
      ctx.globalAlpha = Math.max(0.1, (1 - ring2Progress) * 0.65);
      ctx.beginPath();
      ctx.ellipse(GRID / 2, 47, ring2R, ring2R * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Active character transform reflecting the real VFX or Interaction motion
      let ox = 0;
      let oy = 0;
      let sx = 1;
      let sy = 1;
      let rot = 0;

      if (interSpec) {
        switch (interSpec.visualMotion) {
          case 'spin':
          case 'twirl': {
            const wave = Math.cos(t * 7.5);
            sx = (wave >= 0 ? 1 : -1) * Math.max(0.28, Math.abs(wave));
            oy = -Math.abs(Math.sin(t * 5.0)) * 4;
            break;
          }
          case 'flip': {
            const p = (t * 0.85) % 1;
            oy = -Math.sin(p * Math.PI) * 10;
            rot = -p * Math.PI * 2;
            break;
          }
          case 'launch':
          case 'jump': {
            oy = -Math.abs(Math.sin(t * 4.4)) * 9;
            sy = 1.08;
            break;
          }
          case 'levitate': {
            oy = -5 - Math.sin(t * 3.0) * 2.5;
            break;
          }
          case 'sit': {
            sy = 0.84;
            sx = 1.1;
            oy = 2.5;
            break;
          }
          case 'bonk': {
            rot = Math.sin(t * 14) * 0.16;
            sy = 0.92;
            sx = 1.08;
            break;
          }
          default: {
            oy = -Math.abs(Math.sin(t * 6)) * 3;
            ox = Math.sin(t * 5) * 1.5;
            break;
          }
        }
      } else {
        oy = -Math.abs(Math.sin(t * 5.2)) * 2.5;
      }

      const activeChar = stepIdx === 1 ? charImg1 : charImg0;
      if (activeChar && activeChar.complete && activeChar.naturalWidth > 0) {
        ctx.save();
        ctx.translate(GRID / 2 + ox, 31 + oy);
        if (rot !== 0) ctx.rotate(rot);
        ctx.scale(sx, sy);
        ctx.drawImage(activeChar, -17, -17, 34, 34);
        ctx.restore();
      }

      // Draw animated particles matched to VFX pattern
      for (let i = 0; i < 16; i++) {
        const phase = (t * 0.9 + i / 16) % 1;
        const angle = (i / 16) * Math.PI * 2 + t * 2.6;
        const pColor = i % 2 === 0 ? accent : secondary;
        let px = GRID / 2;
        let py = 30;

        switch (style.pattern) {
          case 'orbit':
          case 'notes':
            px = GRID / 2 + Math.cos(angle) * (15 + (i % 3) * 3);
            py = 29 + Math.sin(angle) * 10 - (style.pattern === 'notes' ? phase * 10 : 0);
            break;
          case 'flame':
            px = GRID / 2 + Math.cos(angle) * (13 - phase * 4);
            py = 44 - phase * 24;
            break;
          case 'rain':
            px = 10 + ((i * 11) % 38);
            py = 8 + phase * 38;
            break;
          case 'bubbles':
          case 'hearts':
            px = GRID / 2 + Math.cos(i * 1.9 + t * 2.0) * 14;
            py = 44 - phase * 30;
            break;
          case 'slash':
            px = GRID / 2 - 12 + phase * 24 + (i % 3) * 3;
            py = 20 + Math.sin(i * 1.4) * 10;
            break;
          case 'wave':
          case 'ring':
            px = GRID / 2 + Math.cos(angle) * (8 + phase * 16);
            py = 40 + Math.sin(angle) * (4 + phase * 7);
            break;
          case 'burst':
          default:
            px = GRID / 2 + Math.cos(angle) * (5 + phase * 19);
            py = 29 + Math.sin(angle) * (5 + phase * 14);
            break;
        }
        ctx.globalAlpha = Math.sin(phase * Math.PI);
        drawPixelParticle(px, py, pColor, style.pattern, i);
      }
      ctx.globalAlpha = 1;

      // Floating overhead 2-frame autoEmote for interactions
      const activeEmote = stepIdx === 1 ? emoteImg1 : emoteImg0;
      if (activeEmote && activeEmote.complete && activeEmote.naturalWidth > 0) {
        const bob = Math.sin(t * 5) * 1.2;
        ctx.drawImage(activeEmote, GRID / 2 - 7, Math.round(1 + bob), 14, 14);
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      cancelled = true;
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
};
