import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { VfxEmitterApi } from '../vfxTypes';

/**
 * Triggers Batch 5 character signature VFX using strictly zero-allocation flat emitter calls.
 * Returns true if the VFX type was handled by Batch 5, false otherwise.
 */
export function triggerVfxBatch5(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'pedro_disco_spin': {
      api.spawnRingFlat(x, groundY, z, 0xf43f5e, 0.95, 0.32, 3.6, 0.88);
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.72, 0.2, 2.5, 0.82);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 0.34 + (i % 3) * 0.16;
        const tangent = a + facing * Math.PI * 0.52;
        const orbitSpeed = 1.45 + (i % 2) * 0.3;
        const mod3 = i % 3;
        const glyph = mod3 === 0 ? 'star' : mod3 === 1 ? 'note' : 'spark';
        const color =
          i % 4 === 0
            ? 0xf43f5e
            : i % 4 === 1
              ? 0x38bdf8
              : i % 4 === 2
                ? 0xfde047
                : 0xfb7185;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.24 + (i % 4) * 0.16,
          z + Math.sin(a) * r,
          Math.cos(tangent) * orbitSpeed,
          0.85 + (i % 4) * 0.24,
          Math.sin(tangent) * orbitSpeed,
          color,
          glyph,
          0.15,
          0.78,
          0.95 + (i % 3) * 0.14,
          mod3 === 2 ? 0.34 : 0.46,
          0.08,
          (i % 2 === 0 ? 1 : -1) * 4.2,
          true
        );
      }
      return true;
    }

    case 'moo_deng_splash': {
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.82, 0.28, 3.5, 0.88);
      api.spawnRingFlat(x, groundY, z, 0xfb7185, 0.6, 0.16, 2.3, 0.8);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const isDrop = i % 2 === 0;
        const speed = 1.45 + (i % 3) * 0.55;
        const color =
          i % 4 === 0
            ? 0x38bdf8
            : i % 4 === 1
              ? 0x7dd3fc
              : i % 4 === 2
                ? 0xe0f2fe
                : 0xfb7185;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.2,
          y + 0.3 + (i % 3) * 0.1,
          z + Math.sin(a) * 0.2,
          facing * 0.25 + Math.cos(a) * speed,
          2.6 + (i % 4) * 0.45,
          Math.sin(a) * speed,
          color,
          isDrop ? 'drop' : 'spark',
          -6.2,
          1.1,
          0.68 + (i % 3) * 0.1,
          isDrop ? 0.42 : 0.34,
          0.08,
          isDrop ? 0 : 4.0,
          true
        );
      }
      return true;
    }

    case 'fine_fire_ring': {
      api.spawnRingFlat(x, groundY, z, 0xf97316, 1.05, 0.42, 3.9, 0.88);
      api.spawnRingFlat(x, groundY, z, 0xfb923c, 0.9, 0.3, 3.2, 0.8);
      api.spawnRingFlat(x, groundY, z, 0xfde047, 0.75, 0.2, 2.5, 0.82);
      for (let i = 0; i < 16; i++) {
        if (i < 12) {
          const a = (i / 12) * Math.PI * 2;
          const r = 0.72 + (i % 3) * 0.18;
          const color =
            i % 4 === 0
              ? 0xf97316
              : i % 4 === 1
                ? 0xfde047
                : i % 4 === 2
                  ? 0xef4444
                  : 0xfb923c;
          api.spawnParticleFlat(
            x + Math.cos(a) * r,
            y + 0.14 + (i % 3) * 0.12,
            z + Math.sin(a) * r,
            Math.cos(a + 1.1) * 0.42,
            0.9 + (i % 3) * 0.28,
            Math.sin(a + 1.1) * 0.42,
            color,
            'flame',
            0.35,
            0.95,
            0.92 + (i % 3) * 0.14,
            0.44 + (i % 2) * 0.08,
            0.08,
            (i % 2 === 0 ? 1 : -1) * 1.4,
            true
          );
        } else {
          const steamIdx = i - 12;
          const a = (steamIdx / 4) * Math.PI * 2;
          const color = steamIdx % 2 === 0 ? 0xffffff : 0x67e8f9;
          api.spawnParticleFlat(
            x + Math.cos(a) * 0.16,
            y + 0.62 + steamIdx * 0.12,
            z + Math.sin(a) * 0.16,
            facing * 0.12 + Math.cos(a) * 0.22,
            1.15 + (steamIdx % 2) * 0.24,
            Math.sin(a) * 0.22,
            color,
            'drop',
            0.2,
            1.0,
            0.95 + (steamIdx % 2) * 0.15,
            0.34,
            0.08,
            0,
            true
          );
        }
      }
      return true;
    }

    case 'salad_nope_wave': {
      api.spawnRingFlat(x, groundY, z, 0x22c55e, 0.72, 0.28, 3.4, 0.88);
      api.spawnRingFlat(x, groundY, z, 0x86efac, 0.54, 0.18, 2.3, 0.8);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const isPetal = i % 2 === 0;
        const speed = 2.3 + (i % 3) * 0.75;
        const color =
          i % 4 === 0
            ? 0x22c55e
            : i % 4 === 1
              ? 0x86efac
              : i % 4 === 2
                ? 0xffffff
                : 0x4ade80;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.22,
          y + 0.36 + (i % 3) * 0.14,
          z + Math.sin(a) * 0.22,
          facing * 0.65 + Math.cos(a) * speed,
          0.75 + (i % 4) * 0.3,
          Math.sin(a) * speed,
          color,
          isPetal ? 'petal' : 'spark',
          -1.6,
          2.0,
          0.5 + (i % 3) * 0.08,
          isPetal ? 0.44 : 0.32,
          0.06,
          (i % 2 === 0 ? 1 : -1) * 5.2,
          true
        );
      }
      return true;
    }

    case 'maxwell_synth_spin': {
      api.spawnRingFlat(x, groundY, z, 0xa855f7, 0.98, 0.3, 3.6, 0.86);
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.76, 0.18, 2.5, 0.8);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = 0.34 + (i % 3) * 0.18;
        const tangent = a + facing * Math.PI * 0.5;
        const orbitSpeed = 1.35 + (i % 3) * 0.25;
        const isNote = i % 2 === 0;
        const color =
          i % 4 === 0
            ? 0xa855f7
            : i % 4 === 1
              ? 0x22d3ee
              : i % 4 === 2
                ? 0xc084fc
                : 0x67e8f9;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.26 + (i % 4) * 0.15,
          z + Math.sin(a) * r,
          Math.cos(tangent) * orbitSpeed,
          0.8 + (i % 4) * 0.22,
          Math.sin(tangent) * orbitSpeed,
          color,
          isNote ? 'note' : 'star',
          0.12,
          0.75,
          0.95 + (i % 3) * 0.15,
          isNote ? 0.46 : 0.42,
          0.08,
          (i % 2 === 0 ? 1 : -1) * 5.0,
          true
        );
      }
      return true;
    }

    default:
      return false;
  }
}
