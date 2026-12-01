import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { VfxEmitterApi } from '../vfxTypes';

const CLOUD_PUFF_RAINBOW_COLORS = [
  0xfb7185,
  0xfbbf24,
  0x4ade80,
  0x38bdf8,
  0xc084fc,
  0xffffff,
] as const;

/**
 * Triggers Batch 8 signature VFX (elemental, nature, and cozy critter spirits)
 * using zero-allocation flat emitter calls.
 */
export function triggerVfxBatch8(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'ember_wisp_dance': {
      api.spawnRingFlat(x, groundY, z, 0xf97316, 0.72, 0.25, 3.2, 0.85);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const color = i % 3 === 0 ? 0xfef08a : i % 2 === 0 ? 0xfbbf24 : 0xf97316;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.45,
          y + 0.1 + (i % 3) * 0.15,
          z + Math.sin(a) * 0.45,
          Math.cos(a + facing * 0.5) * 1.4,
          2.8 + (i % 4) * 0.45,
          Math.sin(a + facing * 0.5) * 1.4,
          color,
          i % 2 === 0 ? 'flame' : 'spark',
          -1.8,
          0.95,
          0.95,
          0.48,
          0.1,
          (i % 2 === 0 ? 1 : -1) * 3.0,
          true
        );
      }
      return true;
    }

    case 'sprout_log_bloom': {
      api.spawnRingFlat(x, groundY, z, 0x4ade80, 0.8, 0.3, 3.4, 0.82);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const color = i % 3 === 0 ? 0xfef9c3 : i % 2 === 0 ? 0x4ade80 : 0x22c55e;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.5,
          y + 0.2,
          z + Math.sin(a) * 0.5,
          Math.cos(a) * 1.6,
          2.0 + (i % 3) * 0.5,
          Math.sin(a) * 1.6,
          color,
          'petal',
          -1.4,
          0.94,
          1.1,
          0.46,
          0.14,
          3.4,
          true
        );
      }
      return true;
    }

    case 'otter_pearl_splash': {
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.78, 0.3, 3.3, 0.85);
      api.spawnRingFlat(x, groundY, z, 0xfbcfe8, 0.65, 0.2, 2.4, 0.78);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const color = i % 3 === 0 ? 0xfbcfe8 : i % 2 === 0 ? 0x7dd3fc : 0xffffff;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.35,
          y + 0.25,
          z + Math.sin(a) * 0.35,
          Math.cos(a) * 1.8,
          2.4 + (i % 3) * 0.5,
          Math.sin(a) * 1.8,
          color,
          i % 2 === 0 ? 'bubble' : 'spark',
          -2.4,
          0.94,
          0.95,
          0.45,
          0.12,
          2.0,
          true
        );
      }
      return true;
    }

    case 'cloud_puff_rainbow': {
      api.spawnRingFlat(x, groundY, z, 0xbae6fd, 0.82, 0.25, 3.2, 0.8);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.4,
          y + 0.4,
          z + Math.sin(a) * 0.4,
          Math.cos(a) * 1.5,
          2.1 + (i % 3) * 0.4,
          Math.sin(a) * 1.5,
          CLOUD_PUFF_RAINBOW_COLORS[i % CLOUD_PUFF_RAINBOW_COLORS.length],
          i % 2 === 0 ? 'bubble' : 'star',
          -0.8,
          0.95,
          1.05,
          0.48,
          0.16,
          2.2,
          true
        );
      }
      return true;
    }

    case 'glow_shroom_spores': {
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.85, 0.3, 3.1, 0.8);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const color = i % 2 === 0 ? 0x22d3ee : 0xfde047;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.6,
          y + 0.1 + (i % 3) * 0.2,
          z + Math.sin(a) * 0.6,
          Math.cos(a + 0.6) * 0.9,
          1.4 + (i % 4) * 0.35,
          Math.sin(a + 0.6) * 0.9,
          color,
          'spark',
          -0.3,
          0.96,
          1.2,
          0.38,
          0.1,
          1.8,
          true
        );
      }
      return true;
    }

    case 'lantern_wisp_glow': {
      api.spawnRingFlat(x, groundY, z, 0xfbbf24, 0.85, 0.3, 3.4, 0.88);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const color = i % 3 === 0 ? 0xef4444 : i % 2 === 0 ? 0xfbbf24 : 0xfef08a;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.45,
          y + 0.25,
          z + Math.sin(a) * 0.45,
          Math.cos(a) * 1.1,
          1.8 + (i % 4) * 0.4,
          Math.sin(a) * 1.1,
          color,
          i % 2 === 0 ? 'flame' : 'star',
          -0.5,
          0.96,
          1.15,
          0.46,
          0.14,
          2.6,
          true
        );
      }
      return true;
    }

    case 'mochi_seal_bubbles': {
      api.spawnRingFlat(x, groundY, z, 0x7dd3fc, 0.78, 0.28, 3.1, 0.82);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const color = i % 3 === 0 ? 0xffffff : i % 2 === 0 ? 0x7dd3fc : 0x38bdf8;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.4,
          y + 0.2,
          z + Math.sin(a) * 0.4,
          Math.cos(a) * 1.6,
          2.2 + (i % 3) * 0.45,
          Math.sin(a) * 1.6,
          color,
          'bubble',
          -1.2,
          0.95,
          1.05,
          0.46,
          0.18,
          1.5,
          true
        );
      }
      return true;
    }

    case 'axolotl_gill_sparkle': {
      api.spawnRingFlat(x, groundY, z, 0xf472b6, 0.8, 0.28, 3.3, 0.86);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const color = i % 3 === 0 ? 0x38bdf8 : i % 2 === 0 ? 0xf472b6 : 0xfbcfe8;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.4,
          y + 0.25,
          z + Math.sin(a) * 0.4,
          Math.cos(a) * 1.7,
          2.1 + (i % 4) * 0.4,
          Math.sin(a) * 1.7,
          color,
          i % 3 === 0 ? 'bubble' : 'heart',
          -1.4,
          0.95,
          1.05,
          0.44,
          0.14,
          2.4,
          true
        );
      }
      return true;
    }

    default:
      return false;
  }
}

export const emitVfxBatch8 = triggerVfxBatch8;
