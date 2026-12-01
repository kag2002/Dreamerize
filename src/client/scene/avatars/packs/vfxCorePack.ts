import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { VfxEmitterApi } from '../vfxTypes';

const BONGO_NOTE_COLORS = [0xf43f5e, 0x38bdf8, 0xfde047, 0x4ade80] as const;
const RAINBOW_STAR_COLORS = [0xf43f5e, 0xf97316, 0xfde047, 0x22c55e, 0x38bdf8, 0xa855f7] as const;

/**
 * Triggers the 12 core Signature VFX bursts using strictly zero-allocation flat emitter calls.
 * Shared 1:1 between the 3D scene pool and the live Discovery UI preview canvas.
 */
export function triggerVfxCore(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'question': {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.4,
          y + 0.9,
          z + Math.sin(a) * 0.4,
          Math.cos(a) * 1.4,
          2.6 + (i % 3) * 0.45,
          Math.sin(a) * 1.4,
          i % 2 === 0 ? 0xf8fafc : 0x94a3b8,
          'question',
          -1.5,
          1.2,
          1.05,
          0.55,
          0.25,
          0,
          true
        );
      }
      return true;
    }

    case 'fire_wheelie': {
      api.spawnRingFlat(x, groundY, z, 0xf97316, 0.5, 0.5, 3.0, 0.85);
      for (let i = 0; i < 14; i++) {
        const jitter = ((i * 7) % 11) / 11 - 0.5;
        api.spawnParticleFlat(
          x - facing * 0.4,
          groundY + 0.4,
          z,
          -facing * (2.2 + (i % 4) * 0.9) + jitter * 1.5,
          1.8 + (i % 5) * 0.6,
          jitter * 2.5,
          i % 3 === 0 ? 0xfde047 : i % 2 === 0 ? 0xf97316 : 0xef4444,
          'flame',
          -3.5,
          1.2,
          0.65,
          0.55,
          0.1,
          0,
          true
        );
      }
      return true;
    }

    case 'knife_rage': {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        api.spawnParticleFlat(
          x + facing * 0.5,
          y,
          z,
          Math.cos(a) * 4.5 + facing * 2.0,
          1.5 + (i % 4) * 0.65,
          Math.sin(a) * 4.5,
          i % 2 === 0 ? 0xf8fafc : 0xef4444,
          'slash',
          -2.0,
          1.2,
          0.5,
          0.65,
          0.2,
          8,
          true
        );
      }
      return true;
    }

    case 'tangerine_onsen': {
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.85, 0.7, 3.4, 0.85);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.9,
          groundY + 0.5,
          z + Math.sin(a) * 0.9,
          Math.cos(a) * 0.8,
          2.2 + (i % 4) * 0.45,
          Math.sin(a) * 0.8,
          i % 3 === 0 ? 0xf97316 : 0xe0f2fe,
          i % 3 === 0 ? 'pixel' : 'drop',
          -0.6,
          1.2,
          1.15,
          0.45,
          0.15,
          0,
          true
        );
      }
      return true;
    }

    case 'bonk_wave': {
      api.spawnRingFlat(x, groundY, z, 0xfacc15, 0.55, 0.6, 5.2, 0.85);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        api.spawnParticleFlat(
          x,
          y + 0.2,
          z,
          Math.cos(a) * 5.0,
          3.2 + (i % 3) * 0.55,
          Math.sin(a) * 5.0,
          i % 2 === 0 ? 0xfacc15 : 0xf97316,
          'star',
          -10,
          1.2,
          0.65,
          0.55,
          0.1,
          0,
          true
        );
      }
      return true;
    }

    case 'bongo_notes': {
      for (let i = 0; i < 10; i++) {
        const jx = ((i * 5) % 9) / 9 - 0.5;
        const jz = ((i * 7) % 9) / 9 - 0.5;
        api.spawnParticleFlat(
          x + jx * 1.2,
          y + 0.4,
          z + jz * 1.2,
          jx * 2.2,
          2.8 + (i % 4) * 0.5,
          jz * 2.2,
          BONGO_NOTE_COLORS[i % BONGO_NOTE_COLORS.length],
          'note',
          -1.2,
          1.2,
          1.0,
          0.5,
          0.2,
          0,
          true
        );
      }
      return true;
    }

    case 'rainbow_stars': {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const speed = 2.6 + (i % 4) * 0.5;
        api.spawnParticleFlat(
          x,
          y + 0.3,
          z,
          Math.cos(a) * speed,
          3.0 + (i % 5) * 0.5,
          Math.sin(a) * speed,
          RAINBOW_STAR_COLORS[i % RAINBOW_STAR_COLORS.length],
          'star',
          -5.5,
          1.2,
          0.95,
          0.52,
          0.08,
          0,
          true
        );
      }
      return true;
    }

    case 'dragon_orb': {
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.7, 0.5, 4.0, 0.85);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.6,
          y + 0.2,
          z + Math.sin(a) * 0.6,
          Math.cos(a + 0.8) * 3.5,
          2.5 + (i % 4) * 0.5,
          Math.sin(a + 0.8) * 3.5,
          i % 2 === 0 ? 0x38bdf8 : 0xfef08a,
          'pixel',
          -2.0,
          1.2,
          0.85,
          0.45,
          0.1,
          0,
          true
        );
      }
      return true;
    }

    case 'sakura_tails': {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.8,
          y + 0.5 + (i % 4) * 0.22,
          z + Math.sin(a) * 0.8,
          Math.cos(a) * 1.8,
          1.6 + (i % 4) * 0.4,
          Math.sin(a) * 1.8,
          i % 2 === 0 ? 0xf472b6 : 0xfbcfe8,
          'petal',
          -1.4,
          1.2,
          1.25,
          0.48,
          0.18,
          3.5,
          true
        );
      }
      return true;
    }

    case 'phoenix_flame': {
      api.spawnRingFlat(x, groundY, z, 0xfb7185, 0.65, 0.5, 4.2, 0.85);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        api.spawnParticleFlat(
          x,
          groundY + 0.6,
          z,
          Math.cos(a) * 2.8,
          4.2 + (i % 5) * 0.6,
          Math.sin(a) * 2.8,
          i % 3 === 0 ? 0xfde047 : i % 2 === 0 ? 0xf97316 : 0xef4444,
          'flame',
          -3.2,
          1.2,
          0.85,
          0.58,
          0.1,
          0,
          true
        );
      }
      return true;
    }

    case 'gold_coins': {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const speed = 1.6 + (i % 4) * 0.6;
        api.spawnParticleFlat(
          x,
          y + 0.6,
          z,
          Math.cos(a) * speed,
          4.5 + (i % 4) * 0.65,
          Math.sin(a) * speed,
          0xfbbf24,
          'coin',
          -11.0,
          1.2,
          0.95,
          0.48,
          0.25,
          6.0,
          true
        );
      }
      return true;
    }

    case 'holo_scan': {
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.6, 0.4, 4.5, 0.85);
      api.spawnRingFlat(x, groundY + 0.5, z, 0xa855f7, 0.55, 0.6, 3.2, 0.85);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        api.spawnParticleFlat(
          x + Math.cos(a) * 1.1,
          groundY + 0.2,
          z + Math.sin(a) * 1.1,
          0,
          3.6 + (i % 4) * 0.4,
          0,
          i % 2 === 0 ? 0x22d3ee : 0xa855f7,
          'pixel',
          0,
          1.2,
          0.75,
          0.35,
          0.08,
          0,
          true
        );
      }
      return true;
    }

    default:
      return false;
  }
}
