import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { VfxEmitterApi } from '../vfxTypes';

/**
 * Triggers Batch 2 character signature VFX using strictly zero-allocation flat emitter calls.
 * Returns true if the VFX type was handled by Batch 2, false otherwise.
 */
export function triggerVfxBatch2(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'popcat_bubbles': {
      const originX = x + facing * 0.35;
      const originY = y + 0.35;
      api.spawnRingFlat(x, groundY, z, 0xfb7185, 0.55, 0.4, 3.4, 0.85);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const isStar = i % 4 === 0;
        const color =
          i % 3 === 0 ? 0xfda4af : i % 3 === 1 ? 0x67e8f9 : 0xfef08a;
        const forwardSpeed = 1.8 + (i % 3) * 0.85;
        api.spawnParticleFlat(
          originX + Math.cos(a) * 0.1,
          originY + Math.sin(a) * 0.08,
          z + Math.sin(a) * 0.1,
          facing * forwardSpeed + Math.cos(a) * 1.15,
          1.6 + (i % 4) * 0.65,
          Math.sin(a) * 1.7,
          color,
          isStar ? 'star' : 'bubble',
          -2.2,
          1.6,
          0.72 + (i % 3) * 0.1,
          isStar ? 0.48 : 0.44,
          isStar ? 0.08 : 0.18,
          isStar ? 5.5 : 1.5,
          true
        );
      }
      return true;
    }

    case 'tea_steam_chill': {
      api.spawnRingFlat(x, groundY, z, 0x2dd4bf, 1.0, 0.4, 2.9, 0.65);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = 0.22 + (i % 3) * 0.18;
        const isBubble = i % 2 === 0;
        const color =
          i % 3 === 0 ? 0xfef3c7 : i % 3 === 1 ? 0x99f6e4 : 0x6ee7b7;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.15 + (i % 3) * 0.16,
          z + Math.sin(a) * r,
          Math.cos(a + 0.6) * 0.35,
          0.9 + (i % 3) * 0.25,
          Math.sin(a + 0.6) * 0.35,
          color,
          isBubble ? 'bubble' : 'drop',
          0.4,
          0.8,
          1.15 + (i % 3) * 0.15,
          0.36,
          0.14,
          isBubble ? 1.0 : -1.2,
          true
        );
      }
      return true;
    }

    case 'bamboo_leaves': {
      api.spawnRingFlat(x, groundY, z, 0x4ade80, 0.85, 0.45, 3.4, 0.72);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 0.45 + (i % 3) * 0.28;
        const color =
          i % 3 === 0 ? 0x10b981 : i % 3 === 1 ? 0x22c55e : 0x84cc16;
        const dir = i % 2 === 0 ? 1 : -1;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.5 + (i % 4) * 0.28,
          z + Math.sin(a) * r,
          facing * 1.1 + Math.cos(a + 1.0) * 0.9,
          0.75 + (i % 3) * 0.35,
          Math.sin(a + 1.0) * 0.9,
          color,
          'petal',
          -1.6,
          1.3,
          1.05 + (i % 3) * 0.15,
          0.46,
          0.14,
          dir * (3.2 + (i % 3) * 1.1),
          true
        );
      }
      return true;
    }

    case 'jade_lotus_ripple': {
      api.spawnRingFlat(x, groundY, z, 0x10b981, 0.9, 0.4, 4.2, 0.85);
      api.spawnRingFlat(x, groundY, z, 0xfacc15, 0.7, 0.25, 2.8, 0.8);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = 0.35 + (i % 3) * 0.25;
        const mod = i % 3;
        const glyph = mod === 0 ? 'spark' : mod === 1 ? 'coin' : 'star';
        const color =
          mod === 0
            ? i % 2 === 0
              ? 0x10b981
              : 0x34d399
            : mod === 1
              ? 0xfacc15
              : 0xfde047;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          groundY + 0.18 + (i % 3) * 0.14,
          z + Math.sin(a) * r,
          Math.cos(a) * 0.85,
          2.0 + (i % 4) * 0.45,
          Math.sin(a) * 0.85,
          color,
          glyph,
          -1.8,
          1.0,
          0.9 + (i % 3) * 0.12,
          mod === 0 ? 0.42 : 0.48,
          0.12,
          mod === 0 ? 3.5 : 5.0,
          true
        );
      }
      return true;
    }

    case 'ecto_spirit_wisps': {
      api.spawnRingFlat(x, groundY, z, 0x818cf8, 0.9, 0.45, 3.6, 0.85);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const radius = 0.55 + (i % 3) * 0.22;
        const isFlame = i % 2 === 0;
        const color = isFlame
          ? i % 4 === 0
            ? 0x22d3ee
            : 0xc4b5fd
          : i % 4 === 1
            ? 0x67e8f9
            : 0xa78bfa;
        api.spawnParticleFlat(
          x + Math.cos(a) * radius,
          y + 0.1 + (i % 4) * 0.25,
          z + Math.sin(a) * radius,
          Math.cos(a + 1.45) * 2.4,
          1.1 + (i % 3) * 0.45,
          Math.sin(a + 1.45) * 2.4,
          color,
          isFlame ? 'flame' : 'spark',
          -0.6,
          0.9,
          1.0 + (i % 3) * 0.12,
          isFlame ? 0.48 : 0.4,
          0.1,
          isFlame ? 4.0 : -5.5,
          true
        );
      }
      return true;
    }

    default:
      return false;
  }
}
