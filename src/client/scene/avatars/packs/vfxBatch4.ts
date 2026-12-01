import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { VfxEmitterApi } from '../vfxTypes';

/**
 * Triggers Batch 4 character signature VFX using strictly zero-allocation flat emitter calls.
 * Returns true if the VFX type was handled by Batch 4, false otherwise.
 */
export function triggerVfxBatch4(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'deal_shades_flash': {
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.48, 0.35, 3.6, 0.92);
      api.spawnRingFlat(x, groundY, z, 0xffffff, 0.34, 0.2, 2.5, 0.88);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const isStar = i % 2 === 0;
        const speed = 2.4 + (i % 3) * 0.85;
        const color =
          i % 4 === 0
            ? 0xffffff
            : i % 4 === 1
              ? 0x22d3ee
              : i % 4 === 2
                ? 0x67e8f9
                : 0xe0f2fe;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.2,
          y + 0.42 + (i % 3) * 0.14,
          z + Math.sin(a) * 0.2,
          facing * 0.55 + Math.cos(a) * speed,
          0.85 + (i % 4) * 0.35,
          Math.sin(a) * speed,
          color,
          isStar ? 'star' : 'spark',
          -0.8,
          2.2,
          0.42 + (i % 3) * 0.08,
          isStar ? 0.5 : 0.36,
          0.06,
          isStar ? (i % 4 === 0 ? 7.0 : -7.0) : 4.5,
          true
        );
      }
      return true;
    }

    case 'heart_blush_burst': {
      api.spawnRingFlat(x, groundY, z, 0xfb7185, 0.92, 0.3, 3.3, 0.78);
      api.spawnRingFlat(x, groundY, z, 0xfda4af, 0.7, 0.18, 2.2, 0.72);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = 0.22 + (i % 3) * 0.18;
        const color =
          i % 4 === 0
            ? 0xf43f5e
            : i % 4 === 1
              ? 0xfb7185
              : i % 4 === 2
                ? 0xf9a8d4
                : 0xe11d48;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.25 + (i % 4) * 0.16,
          z + Math.sin(a) * r,
          facing * 0.12 + Math.cos(a + 0.4) * 0.55,
          1.05 + (i % 4) * 0.28,
          Math.sin(a + 0.4) * 0.55,
          color,
          'heart',
          0.25,
          1.05,
          0.95 + (i % 3) * 0.15,
          0.42 + (i % 3) * 0.06,
          0.12,
          (i % 2 === 0 ? 1 : -1) * 1.2,
          true
        );
      }
      return true;
    }

    case 'moon_crescent_glow': {
      api.spawnRingFlat(x, groundY, z, 0xfef08a, 1.05, 0.35, 3.7, 0.82);
      api.spawnRingFlat(x, groundY, z, 0xc4b5fd, 0.85, 0.22, 2.7, 0.76);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 0.32 + (i % 3) * 0.2;
        const isStar = i % 2 === 0;
        const color =
          i % 4 === 0
            ? 0xfef08a
            : i % 4 === 1
              ? 0xe2e8f0
              : i % 4 === 2
                ? 0xd8b4fe
                : 0xfde68a;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.26 + (i % 4) * 0.16,
          z + Math.sin(a) * r,
          facing * 0.1 + Math.cos(a + Math.PI * 0.5) * 1.25,
          0.8 + (i % 4) * 0.24,
          Math.sin(a + Math.PI * 0.5) * 1.25,
          color,
          isStar ? 'star' : 'spark',
          0.1,
          0.75,
          1.0 + (i % 3) * 0.16,
          isStar ? 0.46 : 0.32,
          0.08,
          isStar ? (i % 4 === 0 ? 3.6 : -3.6) : 2.2,
          true
        );
      }
      return true;
    }

    case 'forest_firefly_swirl': {
      api.spawnRingFlat(x, groundY, z, 0x10b981, 1.0, 0.32, 3.5, 0.82);
      api.spawnRingFlat(x, groundY, z, 0x6ee7b7, 0.78, 0.18, 2.3, 0.68);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 0.28 + (i % 3) * 0.2;
        const isSpark = i % 2 === 0;
        const color =
          i % 4 === 0
            ? 0xfef08a
            : i % 4 === 1
              ? 0xa3e635
              : i % 4 === 2
                ? 0xfde047
                : 0x4ade80;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.22 + (i % 4) * 0.15,
          z + Math.sin(a) * r,
          facing * 0.1 + Math.cos(a + 1.15) * 1.15,
          0.95 + (i % 4) * 0.26,
          Math.sin(a + 1.15) * 1.15,
          color,
          isSpark ? 'spark' : 'petal',
          0.15,
          0.85,
          1.05 + (i % 3) * 0.18,
          isSpark ? 0.34 : 0.44,
          0.08,
          isSpark ? 2.5 : i % 4 === 1 ? 3.2 : -3.2,
          true
        );
      }
      return true;
    }

    default:
      return false;
  }
}
