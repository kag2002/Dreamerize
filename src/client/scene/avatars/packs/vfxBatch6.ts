import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { VfxEmitterApi } from '../vfxTypes';

/**
 * Triggers Batch 6 character signature VFX using strictly zero-allocation flat emitter calls.
 * Returns true if the VFX type was handled by Batch 6, false otherwise.
 */
export function triggerVfxBatch6(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'sad_thumbs_spark': {
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.88, 0.28, 3.3, 0.86);
      api.spawnRingFlat(x, groundY, z, 0xfacc15, 0.68, 0.18, 2.4, 0.82);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const isDrop = i % 2 === 0;
        if (isDrop) {
          const r = 0.24 + (i % 3) * 0.14;
          const color =
            i % 4 === 0 ? 0x38bdf8 : i % 4 === 2 ? 0x7dd3fc : 0xbae6fd;
          api.spawnParticleFlat(
            x + Math.cos(a) * r,
            y + 0.72 + (i % 3) * 0.14,
            z + Math.sin(a) * r,
            facing * 0.18 + Math.cos(a) * 0.72,
            0.35 + (i % 3) * 0.25,
            Math.sin(a) * 0.72,
            color,
            'drop',
            -5.4,
            0.9,
            0.76 + (i % 3) * 0.1,
            0.4,
            0.08,
            0,
            true
          );
        } else {
          const r = 0.3 + (i % 3) * 0.16;
          const color =
            i % 4 === 1 ? 0xfacc15 : i % 4 === 3 ? 0xfde047 : 0xfef08a;
          api.spawnParticleFlat(
            x + Math.cos(a) * r,
            y + 0.28 + (i % 3) * 0.14,
            z + Math.sin(a) * r,
            Math.cos(a) * 0.42,
            1.45 + (i % 3) * 0.32,
            Math.sin(a) * 0.42,
            color,
            'star',
            0.25,
            0.8,
            0.88 + (i % 3) * 0.12,
            0.44,
            0.08,
            (i % 2 === 0 ? 1 : -1) * 4.2,
            true
          );
        }
      }
      return true;
    }

    case 'uiia_vortex': {
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.96, 0.3, 3.7, 0.88);
      api.spawnRingFlat(x, groundY, z, 0xec4899, 0.78, 0.2, 2.8, 0.84);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 0.26 + (i % 3) * 0.12;
        const tangent = a + facing * Math.PI * 0.54;
        const orbitSpeed = 2.15 + (i % 3) * 0.32;
        const isNote = i % 2 === 0;
        const mod6 = i % 6;
        const color =
          mod6 === 0
            ? 0x22d3ee
            : mod6 === 1
              ? 0xec4899
              : mod6 === 2
                ? 0xfacc15
                : mod6 === 3
                  ? 0xa855f7
                  : mod6 === 4
                    ? 0x4ade80
                    : 0xf97316;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.22 + (i % 4) * 0.15,
          z + Math.sin(a) * r,
          Math.cos(tangent) * orbitSpeed,
          0.95 + (i % 4) * 0.22,
          Math.sin(tangent) * orbitSpeed,
          color,
          isNote ? 'note' : 'spark',
          0.18,
          0.72,
          0.86 + (i % 3) * 0.12,
          isNote ? 0.46 : 0.36,
          0.08,
          (i % 2 === 0 ? 1 : -1) * 6.0,
          true
        );
      }
      return true;
    }

    case 'laser_glare': {
      api.spawnRingFlat(x, groundY, z, 0xef4444, 0.72, 0.26, 3.4, 0.9);
      api.spawnRingFlat(x, groundY, z, 0xf59e0b, 0.56, 0.16, 2.3, 0.84);
      for (let i = 0; i < 14; i++) {
        const isSlash = i % 2 === 0;
        const speed = 4.2 + (i % 4) * 0.65;
        const spreadZ = ((i % 5) - 2) * 0.48;
        const spreadY = ((i % 3) - 1) * 0.45;
        const color =
          i % 4 === 0
            ? 0xef4444
            : i % 4 === 1
              ? 0xf59e0b
              : i % 4 === 2
                ? 0xfca5a5
                : 0xfde047;
        api.spawnParticleFlat(
          x + facing * (0.2 + (i % 3) * 0.12),
          y + 0.55 + (i % 3) * 0.08,
          z + ((i % 5) - 2) * 0.07,
          facing * speed,
          spreadY,
          spreadZ,
          color,
          isSlash ? 'slash' : 'spark',
          -0.35,
          1.4,
          0.46 + (i % 3) * 0.08,
          isSlash ? 0.48 : 0.34,
          0.06,
          isSlash ? facing * 2.5 : (i % 2 === 0 ? 1 : -1) * 5.5,
          true
        );
      }
      return true;
    }

    case 'pink_gill_bubbles': {
      api.spawnRingFlat(x, groundY, z, 0xf472b6, 0.98, 0.24, 3.2, 0.84);
      api.spawnRingFlat(x, groundY, z, 0x38bdf8, 0.82, 0.16, 2.4, 0.78);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = 0.28 + (i % 3) * 0.16;
        const isHeart = i % 2 === 0;
        const driftSpeed = 0.35 + (i % 3) * 0.14;
        const color =
          i % 4 === 0
            ? 0xf472b6
            : i % 4 === 1
              ? 0x38bdf8
              : i % 4 === 2
                ? 0xfbcfe8
                : 0xbae6fd;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.24 + (i % 4) * 0.14,
          z + Math.sin(a) * r,
          facing * 0.1 + Math.cos(a) * driftSpeed,
          0.95 + (i % 4) * 0.22,
          Math.sin(a) * driftSpeed,
          color,
          isHeart ? 'heart' : 'drop',
          0.32,
          0.85,
          1.05 + (i % 3) * 0.16,
          isHeart ? 0.42 : 0.36,
          0.08,
          isHeart ? (i % 2 === 0 ? 1 : -1) * 2.0 : 0,
          true
        );
      }
      return true;
    }

    case 'golden_honk_bell': {
      api.spawnRingFlat(x, groundY, z, 0xfbbf24, 0.86, 0.3, 3.8, 0.9);
      api.spawnRingFlat(x, groundY, z, 0xf97316, 0.68, 0.2, 2.7, 0.84);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const isNote = i % 2 === 0;
        const speed = 1.7 + (i % 3) * 0.55;
        const color =
          i % 4 === 0
            ? 0xfbbf24
            : i % 4 === 1
              ? 0xf97316
              : i % 4 === 2
                ? 0xfde047
                : 0xfdba74;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.22,
          y + 0.34 + (i % 3) * 0.12,
          z + Math.sin(a) * 0.22,
          facing * 0.35 + Math.cos(a) * speed,
          2.3 + (i % 4) * 0.38,
          Math.sin(a) * speed,
          color,
          isNote ? 'note' : 'star',
          -5.8,
          1.1,
          0.78 + (i % 3) * 0.1,
          isNote ? 0.46 : 0.42,
          0.08,
          (i % 2 === 0 ? 1 : -1) * 4.8,
          true
        );
      }
      return true;
    }

    default:
      return false;
  }
}
