import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { ParticleGlyph, VfxEmitterApi } from '../vfxTypes';

/**
 * Triggers Batch 7 character signature VFX using strictly zero-allocation flat emitter calls.
 * Returns true if the VFX type was handled by Batch 7, false otherwise.
 */
export function triggerVfxBatch7(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'corgi_heart_shake': {
      api.spawnRingFlat(x, groundY, z, 0xfbbf24, 0.88, 0.28, 3.4, 0.86);
      api.spawnRingFlat(x, groundY, z, 0xfda4af, 0.72, 0.18, 2.5, 0.82);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 0.28 + (i % 3) * 0.12;
        const tangent = a + facing * 1.18;
        const spiralSpeed = 0.78 + (i % 3) * 0.18;
        const isHeart = i % 2 === 0;
        const mod4 = i % 4;
        const color = isHeart
          ? mod4 === 0
            ? 0xf43f5e
            : 0xfb7185
          : mod4 === 1
            ? 0xfef3c7
            : 0xf59e0b;
        const bobOffset = (i % 2 === 0 ? 0.08 : -0.06) + (i % 3) * 0.08;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.36 + bobOffset,
          z + Math.sin(a) * r,
          Math.cos(tangent) * spiralSpeed + Math.cos(a) * 0.28,
          1.35 + (i % 4) * 0.24,
          Math.sin(tangent) * spiralSpeed + Math.sin(a) * 0.28,
          color,
          isHeart ? 'heart' : 'star',
          -0.95,
          0.95,
          0.86 + (i % 3) * 0.12,
          isHeart ? 0.46 : 0.38,
          0.08,
          (i % 2 === 0 ? 1 : -1) * 3.4,
          true
        );
      }
      return true;
    }

    case 'cow_disco_moo': {
      api.spawnRingFlat(x, groundY, z, 0xec4899, 0.92, 0.3, 3.8, 0.9);
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.76, 0.2, 2.9, 0.86);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 0.34 + (i % 3) * 0.16;
        const tangent = a + facing * Math.PI * 0.52;
        const orbitSpeed = 1.95 + (i % 3) * 0.3;
        const isNote = i % 2 === 1;
        const mod3 = i % 3;
        const color =
          mod3 === 0 ? 0xffffff : mod3 === 1 ? 0xec4899 : 0x22d3ee;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.26 + (i % 4) * 0.18,
          z + Math.sin(a) * r,
          Math.cos(tangent) * orbitSpeed,
          1.05 + (i % 3) * 0.26,
          Math.sin(tangent) * orbitSpeed,
          color,
          isNote ? 'note' : 'spark',
          0.14,
          0.76,
          0.9 + (i % 3) * 0.12,
          isNote ? 0.44 : 0.38,
          0.08,
          (i % 2 === 0 ? 1 : -1) * 5.2,
          true
        );
      }
      return true;
    }

    case 'marmot_sonic_scream': {
      api.spawnRingFlat(x, groundY, z, 0xf59e0b, 0.62, 0.26, 4.4, 0.92);
      api.spawnRingFlat(x, groundY, z, 0xfacc15, 0.48, 0.18, 3.4, 0.88);
      api.spawnRingFlat(x, groundY, z, 0xffffff, 0.36, 0.12, 2.4, 0.86);
      for (let i = 0; i < 16; i++) {
        const isSlash = i % 2 === 0;
        const coneTier = i % 5;
        const spreadZ = (coneTier - 2) * 0.72;
        const spreadY = ((i % 3) - 1) * 0.56 + 0.35;
        const speed = 4.6 + (i % 4) * 0.75;
        const mod4 = i % 4;
        const color =
          mod4 === 0
            ? 0xffffff
            : mod4 === 1
              ? 0xfacc15
              : mod4 === 2
                ? 0xf59e0b
                : 0xfef08a;
        api.spawnParticleFlat(
          x + facing * (0.22 + (i % 3) * 0.14),
          y + 0.52 + ((i % 3) - 1) * 0.1,
          z + (coneTier - 2) * 0.08,
          facing * speed,
          spreadY,
          spreadZ,
          color,
          isSlash ? 'slash' : 'spark',
          -0.25,
          1.35,
          0.44 + (i % 3) * 0.08,
          isSlash ? 0.52 : 0.36,
          0.12,
          isSlash ? facing * 2.4 : (i % 2 === 0 ? 1 : -1) * 6.0,
          true
        );
      }
      return true;
    }

    case 'red_panda_pounce': {
      api.spawnRingFlat(x, groundY, z, 0xea580c, 0.82, 0.28, 3.6, 0.9);
      api.spawnRingFlat(x, groundY, z, 0xfbbf24, 0.64, 0.18, 2.5, 0.86);
      for (let i = 0; i < 16; i++) {
        const isOuterArc = i >= 8;
        const idx = i % 8;
        const arcAngle = -1.15 + (idx / 7) * 2.3;
        if (!isOuterArc) {
          const isSlash = idx % 2 === 0;
          const color =
            idx % 3 === 0 ? 0xea580c : idx % 3 === 1 ? 0xf97316 : 0xfbbf24;
          const dirX = facing * Math.cos(arcAngle * 0.45);
          const dirZ = Math.sin(arcAngle);
          api.spawnParticleFlat(
            x + dirX * 0.34,
            y + 0.46 + (idx % 3) * 0.12,
            z + dirZ * 0.34,
            dirX * 2.4,
            1.65 + (idx % 3) * 0.25,
            dirZ * 1.9,
            color,
            isSlash ? 'slash' : 'flame',
            -3.8,
            1.1,
            0.62 + (idx % 3) * 0.08,
            isSlash ? 0.48 : 0.42,
            0.08,
            facing * (isSlash ? 4.2 : -2.6),
            true
          );
        } else {
          const r = 0.42 + (idx % 2) * 0.14;
          const color =
            idx % 3 === 0 ? 0xfde047 : idx % 3 === 1 ? 0xfbbf24 : 0xfdba74;
          const dirX = facing * Math.cos(arcAngle * 0.6);
          const dirZ = Math.sin(arcAngle);
          api.spawnParticleFlat(
            x + dirX * r,
            y + 0.88 + Math.cos(arcAngle * 0.8) * 0.26,
            z + dirZ * r,
            dirX * 1.35,
            1.85 + (idx % 3) * 0.28,
            dirZ * 1.35,
            color,
            'star',
            -4.2,
            0.95,
            0.76 + (idx % 3) * 0.1,
            0.44,
            0.06,
            (idx % 2 === 0 ? 1 : -1) * 5.2,
            true
          );
        }
      }
      return true;
    }

    case 'keyboard_synth_wave': {
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.94, 0.28, 3.7, 0.9);
      api.spawnRingFlat(x, groundY, z, 0xa855f7, 0.78, 0.18, 2.8, 0.86);
      for (let i = 0; i < 18; i++) {
        const col = i % 6;
        const tier = (i - col) / 6;
        const a = (col / 6) * Math.PI * 2 + 0.35;
        const r = 0.48 + tier * 0.08;
        const glyph: ParticleGlyph = tier === 2 ? 'note' : 'pixel';
        const color =
          col === 0
            ? 0x22d3ee
            : col === 1
              ? 0x38bdf8
              : col === 2
                ? 0xa855f7
                : col === 3
                  ? 0xec4899
                  : col === 4
                    ? 0xfacc15
                    : 0x4ade80;
        api.spawnParticleFlat(
          x + Math.cos(a) * r,
          y + 0.18 + tier * 0.24,
          z + Math.sin(a) * r,
          Math.cos(a) * 0.22,
          1.35 + tier * 0.42 + (col % 2) * 0.22,
          Math.sin(a) * 0.22,
          color,
          glyph,
          -0.65,
          1.05,
          0.78 + tier * 0.12,
          glyph === 'note' ? 0.44 : 0.36,
          0.1,
          glyph === 'note' ? (col % 2 === 0 ? 1 : -1) * 3.2 : 0,
          true
        );
      }
      return true;
    }

    default:
      return false;
  }
}
