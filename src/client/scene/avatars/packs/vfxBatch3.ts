import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { VfxEmitterApi } from '../vfxTypes';

/**
 * Triggers Batch 3 character signature VFX using strictly zero-allocation flat emitter calls.
 * Returns true if the VFX type was handled by Batch 3, false otherwise.
 */
export function triggerVfxBatch3(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'hamster_violin_notes': {
      api.spawnRingFlat(x, groundY, z, 0xa5b4fc, 0.95, 0.35, 3.2, 0.72);
      api.spawnRingFlat(x, groundY, z, 0xf9a8d4, 0.75, 0.2, 2.2, 0.65);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = 0.24 + (i % 3) * 0.18;
        const isNote = i % 3 !== 2;
        const color =
          i % 4 === 0
            ? 0xa5b4fc
            : i % 4 === 1
              ? 0x93c5fd
              : i % 4 === 2
                ? 0xc4b5fd
                : 0xfbcfe8;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.25 + (i % 4) * 0.16,
          z + Math.sin(a) * r,
          facing * 0.15 + Math.cos(a + 0.5) * 0.45,
          0.85 + (i % 4) * 0.22,
          Math.sin(a + 0.5) * 0.45,
          color,
          isNote ? 'note' : 'drop',
          isNote ? 0.18 : -0.65,
          0.9,
          1.08 + (i % 3) * 0.15,
          isNote ? 0.44 : 0.34,
          isNote ? 0.14 : 0.08,
          isNote ? (i % 2 === 0 ? 1.4 : -1.4) : 0.2,
          true
        );
      }
      return true;
    }

    case 'frost_ice_shards': {
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.65, 0.35, 3.8, 0.88);
      api.spawnRingFlat(x, groundY, z, 0xe0f2fe, 0.48, 0.2, 2.5, 0.82);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const isSlash = i % 2 === 0;
        const speed = 2.5 + (i % 3) * 0.85;
        const color =
          i % 4 === 0
            ? 0x38bdf8
            : i % 4 === 1
              ? 0xffffff
              : i % 4 === 2
                ? 0x7dd3fc
                : 0xe0f2fe;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.22,
          y + 0.32 + (i % 3) * 0.15,
          z + Math.sin(a) * 0.22,
          facing * 0.45 + Math.cos(a) * speed,
          1.05 + (i % 4) * 0.45,
          Math.sin(a) * speed,
          color,
          isSlash ? 'slash' : 'spark',
          -1.6,
          1.8,
          0.58 + (i % 3) * 0.08,
          isSlash ? 0.52 : 0.38,
          0.08,
          isSlash ? (i % 4 === 0 ? 7.5 : -7.5) : 4.0,
          true
        );
      }
      return true;
    }

    case 'ocean_bubble_pop': {
      api.spawnRingFlat(x, groundY, z, 0x0ea5e9, 0.95, 0.35, 3.9, 0.82);
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.72, 0.2, 2.6, 0.78);
      for (let i = 0; i < 15; i++) {
        const a = (i / 15) * Math.PI * 2;
        const r = 0.25 + (i % 3) * 0.2;
        const color =
          i % 5 === 0
            ? 0xfb7185
            : i % 5 === 1
              ? 0x22d3ee
              : i % 5 === 2
                ? 0x67e8f9
                : i % 5 === 3
                  ? 0xfda4af
                  : 0x38bdf8;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.2 + (i % 4) * 0.16,
          z + Math.sin(a) * r,
          facing * 0.2 + Math.cos(a + 0.4) * 0.95,
          1.25 + (i % 4) * 0.35,
          Math.sin(a + 0.4) * 0.95,
          color,
          'bubble',
          0.45,
          1.1,
          0.95 + (i % 3) * 0.14,
          0.42 + (i % 3) * 0.06,
          0.16,
          (i % 2 === 0 ? 1 : -1) * 1.4,
          true
        );
      }
      return true;
    }

    case 'thunder_tiger_claw': {
      api.spawnRingFlat(x, groundY, z, 0x06b6d4, 0.52, 0.45, 4.4, 0.95);
      api.spawnRingFlat(x, groundY, z, 0xecfeff, 0.38, 0.25, 2.9, 0.9);
      const originX = x + facing * 0.4;
      const originY = y + 0.42;
      for (let i = 0; i < 9; i++) {
        const clawIdx = (i % 3) - 1;
        const tier = Math.floor(i / 3);
        const color = i % 3 === 1 ? 0xffffff : i % 2 === 0 ? 0x22d3ee : 0x67e8f9;
        api.spawnParticleFlat(
          originX + facing * tier * 0.18,
          originY + clawIdx * 0.22,
          z + clawIdx * 0.24,
          facing * (3.2 + tier * 0.55),
          0.75 + clawIdx * 0.65,
          clawIdx * 0.85,
          color,
          'slash',
          -0.5,
          2.1,
          0.42 + tier * 0.06,
          0.62,
          0.14,
          facing * 9.0,
          true
        );
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const speed = 2.8 + (i % 3) * 0.9;
        const color =
          i % 3 === 0 ? 0x06b6d4 : i % 3 === 1 ? 0xffffff : 0x67e8f9;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.25,
          y + 0.35 + (i % 3) * 0.18,
          z + Math.sin(a) * 0.25,
          facing * 0.9 + Math.cos(a) * speed,
          1.4 + (i % 4) * 0.45,
          Math.sin(a) * speed,
          color,
          'spark',
          -1.8,
          1.9,
          0.46 + (i % 3) * 0.07,
          0.44,
          0.06,
          (i % 2 === 0 ? 1 : -1) * 8.0,
          true
        );
      }
      return true;
    }

    default:
      return false;
  }
}
