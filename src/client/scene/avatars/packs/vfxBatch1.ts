import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { VfxEmitterApi } from '../vfxTypes';

/**
 * Triggers Batch 1 character signature VFX using strictly zero-allocation flat emitter calls.
 * Returns true if the VFX type was handled by Batch 1, false otherwise.
 */
export function triggerVfxBatch1(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'sadge_rain': {
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.9, 0.4, 2.8, 0.65);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 0.2 + (i % 4) * 0.24;
        const color = i % 3 === 0 ? 0x38bdf8 : i % 3 === 1 ? 0x94a3b8 : 0x60a5fa;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 1.4 + (i % 3) * 0.12,
          z + Math.sin(a) * r,
          Math.cos(a) * 0.25,
          -1.8 - (i % 4) * 0.45,
          Math.sin(a) * 0.25,
          color,
          'drop',
          -6.5,
          0.6,
          0.75 + (i % 3) * 0.1,
          0.42,
          0.18,
          0,
          true
        );
      }
      return true;
    }

    case 'doge_wow_burst': {
      api.spawnRingFlat(x, groundY, z, 0xfacc15, 0.6, 0.5, 4.6, 0.88);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const speed = 3.6 + (i % 3) * 0.9;
        const isStar = i % 2 === 0;
        const color = i % 3 === 0 ? 0xfde047 : i % 3 === 1 ? 0xf59e0b : 0xfef08a;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.2,
          y + 0.2,
          z + Math.sin(a) * 0.2,
          Math.cos(a) * speed,
          2.2 + (i % 4) * 0.7,
          Math.sin(a) * speed,
          color,
          isStar ? 'star' : 'spark',
          -6.0,
          1.4,
          0.75,
          isStar ? 0.56 : 0.44,
          0.1,
          isStar ? 5.0 : -6.0,
          true
        );
      }
      return true;
    }

    case 'nyan_rainbow_trail': {
      for (let i = 0; i < 18; i++) {
        const band = i % 6;
        const step = Math.floor(i / 6);
        const color =
          band === 0
            ? 0xf43f5e
            : band === 1
              ? 0xf97316
              : band === 2
                ? 0xfde047
                : band === 3
                  ? 0x22c55e
                  : band === 4
                    ? 0x38bdf8
                    : 0xa855f7;
        const isStar = i % 3 === 0;
        const bandOffset = 2.5 - band;
        api.spawnParticleFlat(
          x - facing * (0.35 + step * 0.35),
          y + 0.1 + bandOffset * 0.16,
          z + (step - 1) * 0.12 + (i % 2 === 0 ? 0.06 : -0.06),
          -facing * (3.2 + step * 0.9),
          0.4 + bandOffset * 0.25,
          (step - 1) * 0.35,
          color,
          isStar ? 'star' : 'pixel',
          -0.8,
          1.0,
          0.8 + step * 0.1,
          0.48,
          0.12,
          isStar ? 4.5 : 0,
          true
        );
      }
      return true;
    }

    case 'banana_tear_splash': {
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.65, 0.5, 3.6, 0.8);
      for (let i = 0; i < 14; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const idx = Math.floor(i / 2);
        const color = idx % 2 === 0 ? 0x38bdf8 : 0x7dd3fc;
        api.spawnParticleFlat(
          x + side * 0.22,
          y + 0.35,
          z + (idx - 3) * 0.08,
          side * (2.6 + (idx % 3) * 0.85),
          3.4 + (idx % 4) * 0.65,
          ((idx % 3) - 1) * 0.9,
          color,
          'drop',
          -10.5,
          0.9,
          0.78,
          0.45,
          0.16,
          side * 2.5,
          true
        );
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const color = i % 2 === 0 ? 0xfde047 : 0xfacc15;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.35,
          y + 0.15,
          z + Math.sin(a) * 0.35,
          Math.cos(a) * 2.2,
          2.6 + (i % 2) * 0.8,
          Math.sin(a) * 2.2,
          color,
          'pixel',
          -6.5,
          1.2,
          0.7,
          0.4,
          0.1,
          4.0,
          true
        );
      }
      return true;
    }

    case 'void_ember_vortex': {
      api.spawnRingFlat(x, groundY, z, 0xa855f7, 0.75, 0.5, 3.8, 0.85);
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.6, 0.3, 2.7, 0.75);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const radius = 0.55 + (i % 2) * 0.25;
        const isFlame = i % 2 === 0;
        const color = isFlame ? 0xa855f7 : i % 4 === 1 ? 0x22d3ee : 0xc084fc;
        api.spawnParticleFlat(
          x + Math.cos(a) * radius,
          groundY + 0.25 + (i % 4) * 0.22,
          z + Math.sin(a) * radius,
          Math.cos(a + 1.2) * 3.1,
          2.4 + (i % 4) * 0.65,
          Math.sin(a + 1.2) * 3.1,
          color,
          isFlame ? 'flame' : 'spark',
          -1.2,
          1.1,
          0.9,
          0.52,
          0.1,
          isFlame ? 5.0 : -7.0,
          true
        );
      }
      return true;
    }

    default:
      return false;
  }
}
