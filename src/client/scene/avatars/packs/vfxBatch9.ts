import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { ParticleGlyph, VfxEmitterApi } from '../vfxTypes';

/**
 * Triggers Batch 9 signature VFX (Wave 2 Meme Legends — items 54–58)
 * using strictly zero-allocation flat emitter calls.
 * Returns true if the VFX type was handled by Batch 9, false otherwise.
 */
export function triggerVfxBatch9(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  switch (type) {
    case 'borzoi_nose_extend': {
      api.spawnRingFlat(x, groundY, z, 0xf59e0b, 0.88, 0.24, 3.3, 0.88);
      api.spawnRingFlat(x, groundY, z, 0xfef3c7, 0.72, 0.16, 2.3, 0.82);
      for (let i = 0; i < 18; i++) {
        const isHeart = i % 2 === 1;
        const t = i / 17;
        const forwardOffset = 0.24 + t * 2.15;
        const speedForward = 1.35 + t * 3.1;
        const mod3 = i % 3;
        const color =
          mod3 === 0 ? 0xfbbf24 : mod3 === 1 ? 0xfef3c7 : 0xfde68a;
        const jitterZ = ((i % 3) - 1) * (0.14 - t * 0.08);
        const jitterY = ((i % 2 === 0 ? 1 : -1) * 0.06) + t * 0.16;
        const glyph: ParticleGlyph = isHeart ? 'heart' : 'star';
        api.spawnParticleFlat(
          x + facing * forwardOffset,
          y + 0.52 + jitterY,
          z + jitterZ,
          facing * speedForward,
          0.32 + (i % 3) * 0.14,
          jitterZ * 1.4,
          color,
          glyph,
          -0.45,
          1.15,
          0.74 + t * 0.22,
          i >= 15 ? 0.52 : isHeart ? 0.4 : 0.36,
          0.08,
          (i % 2 === 0 ? 1 : -1) * 3.4,
          true
        );
      }
      return true;
    }

    case 'grumpy_nope_cloud': {
      api.spawnRingFlat(x, groundY, z, 0x475569, 0.9, 0.26, 3.4, 0.88);
      api.spawnRingFlat(x, groundY, z, 0x6366f1, 0.72, 0.18, 2.5, 0.8);
      for (let i = 0; i < 16; i++) {
        const isCloudPuff = i < 10;
        if (isCloudPuff) {
          const a = (i / 10) * Math.PI * 2;
          const r = 0.24 + (i % 3) * 0.14;
          const mod3 = i % 3;
          const color =
            mod3 === 0 ? 0x334155 : mod3 === 1 ? 0x475569 : 0x64748b;
          api.spawnParticleFlat(
            x + Math.cos(a) * r,
            y + 0.82 + (i % 3) * 0.12,
            z + Math.sin(a) * r,
            Math.cos(a) * 0.65,
            0.85 + (i % 3) * 0.22,
            Math.sin(a) * 0.65,
            color,
            'drop',
            -0.35,
            1.1,
            0.92 + (i % 3) * 0.12,
            0.48,
            0.14,
            (i % 2 === 0 ? 1 : -1) * 1.6,
            true
          );
        } else {
          const idx = i - 10;
          const a = (idx / 6) * Math.PI * 2 + 0.25;
          const color =
            idx % 3 === 0 ? 0xef4444 : idx % 3 === 1 ? 0xdc2626 : 0xfb7185;
          api.spawnParticleFlat(
            x + Math.cos(a) * 0.36,
            y + 0.72 + (idx % 2) * 0.18,
            z + Math.sin(a) * 0.36,
            Math.cos(a) * 2.25,
            1.15 + (idx % 3) * 0.3,
            Math.sin(a) * 2.25,
            color,
            'slash',
            -1.1,
            1.2,
            0.58 + (idx % 2) * 0.1,
            0.5,
            0.1,
            (idx % 2 === 0 ? 1 : -1) * 6.4,
            true
          );
        }
      }
      return true;
    }

    case 'noot_trumpet_wave': {
      api.spawnRingFlat(x, groundY, z, 0xef4444, 0.72, 0.24, 4.2, 0.92);
      api.spawnRingFlat(x, groundY, z, 0xfbbf24, 0.56, 0.16, 3.1, 0.88);
      for (let i = 0; i < 18; i++) {
        const isSlash = i % 2 === 0;
        const ringBand = i % 6;
        const coneSpread = (ringBand - 2.5) * 0.62;
        const pitchSpread = ((i % 3) - 1) * 0.52 + 0.22;
        const speed = 3.9 + (i % 4) * 0.72;
        const mod3 = i % 3;
        const color =
          mod3 === 0 ? 0xef4444 : mod3 === 1 ? 0xfbbf24 : 0xffffff;
        const glyph: ParticleGlyph = isSlash ? 'slash' : 'spark';
        api.spawnParticleFlat(
          x + facing * (0.26 + (i % 3) * 0.16),
          y + 0.54 + ((i % 3) - 1) * 0.08,
          z + (ringBand - 2.5) * 0.07,
          facing * speed,
          pitchSpread,
          coneSpread,
          color,
          glyph,
          -0.2,
          1.28,
          0.48 + (i % 3) * 0.09,
          isSlash ? 0.52 : 0.38,
          0.12,
          isSlash ? facing * 2.8 : (i % 2 === 0 ? 1 : -1) * 5.6,
          true
        );
      }
      return true;
    }

    case 'slime_king_bounce': {
      api.spawnRingFlat(x, groundY, z, 0x22d3ee, 0.86, 0.28, 3.8, 0.9);
      api.spawnRingFlat(x, groundY, z, 0xfacc15, 0.68, 0.16, 2.4, 0.84);
      for (let i = 0; i < 18; i++) {
        const isJellyDrop = i < 10;
        if (isJellyDrop) {
          const a = (i / 10) * Math.PI * 2;
          const r = 0.32 + (i % 2) * 0.14;
          const mod3 = i % 3;
          const color =
            mod3 === 0 ? 0x22d3ee : mod3 === 1 ? 0x06b6d4 : 0x67e8f9;
          api.spawnParticleFlat(
            x + Math.cos(a) * r,
            y + 0.26 + (i % 3) * 0.1,
            z + Math.sin(a) * r,
            Math.cos(a) * (1.55 + (i % 2) * 0.45),
            2.75 + (i % 3) * 0.4,
            Math.sin(a) * (1.55 + (i % 2) * 0.45),
            color,
            'drop',
            -6.4,
            0.96,
            0.78 + (i % 3) * 0.08,
            0.48,
            0.12,
            (i % 2 === 0 ? 1 : -1) * 2.8,
            true
          );
        } else {
          const idx = i - 10;
          const a = (idx / 8) * Math.PI * 2 + 0.2;
          const r = 0.24 + (idx % 2) * 0.12;
          const mod3 = idx % 3;
          const color =
            mod3 === 0 ? 0xfacc15 : mod3 === 1 ? 0xfbbf24 : 0xfef08a;
          api.spawnParticleFlat(
            x + Math.cos(a) * r,
            y + 0.92 + (idx % 3) * 0.12,
            z + Math.sin(a) * r,
            Math.cos(a) * 1.35,
            1.75 + (idx % 3) * 0.32,
            Math.sin(a) * 1.35,
            color,
            'star',
            -4.4,
            0.94,
            0.84 + (idx % 2) * 0.1,
            0.44,
            0.08,
            (idx % 2 === 0 ? 1 : -1) * 5.2,
            true
          );
        }
      }
      return true;
    }

    case 'stonks_arrow_boom': {
      api.spawnRingFlat(x, groundY, z, 0x22c55e, 0.88, 0.26, 3.6, 0.9);
      api.spawnRingFlat(x, groundY, z, 0xfbbf24, 0.72, 0.18, 2.6, 0.86);
      for (let i = 0; i < 18; i++) {
        if (i < 10) {
          // Ascending stair-stepped emerald zigzag chart trail
          const t = i / 9;
          const zigDip = i === 3 ? -0.14 : i === 4 ? -0.04 : 0;
          const stepX = facing * (0.14 + t * 0.92);
          const stepY = 0.16 + t * 1.36 + zigDip;
          const stepZ = ((i % 2 === 0 ? 1 : -1) * 0.08) * (1 - t * 0.5);
          const glyph: ParticleGlyph = i % 2 === 0 ? 'pixel' : 'spark';
          const mod3 = i % 3;
          const color =
            mod3 === 0 ? 0x22c55e : mod3 === 1 ? 0x4ade80 : 0x16a34a;
          api.spawnParticleFlat(
            x + stepX,
            y + stepY,
            z + stepZ,
            facing * (0.85 + t * 0.65),
            1.35 + t * 1.15,
            stepZ * 0.6,
            color,
            glyph,
            -0.8,
            1.12,
            0.66 + t * 0.18,
            glyph === 'pixel' ? 0.38 : 0.42,
            0.09,
            glyph === 'spark' ? (i % 2 === 0 ? 1 : -1) * 4.5 : 0,
            true
          );
        } else {
          // Apex crown of gold coin & star profit bursts
          const idx = i - 10;
          const a = (idx / 8) * Math.PI * 2;
          const isCoin = idx % 2 === 0;
          const apexX = x + facing * 1.05;
          const apexY = y + 1.54;
          const mod3 = idx % 3;
          const color =
            mod3 === 0 ? 0xfbbf24 : mod3 === 1 ? 0xfacc15 : 0xfef08a;
          api.spawnParticleFlat(
            apexX + Math.cos(a) * 0.16,
            apexY + (idx % 2) * 0.1,
            z + Math.sin(a) * 0.16,
            Math.cos(a) * 1.85 + facing * 0.45,
            1.65 + (idx % 3) * 0.36,
            Math.sin(a) * 1.85,
            color,
            isCoin ? 'coin' : 'star',
            -3.9,
            0.94,
            0.88 + (idx % 2) * 0.12,
            isCoin ? 0.46 : 0.42,
            0.1,
            (idx % 2 === 0 ? 1 : -1) * 5.6,
            true
          );
        }
      }
      return true;
    }

    default:
      return false;
  }
}
